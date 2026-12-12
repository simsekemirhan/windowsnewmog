'use strict';
// Kalıcı bir PowerShell süreci: yerel Windows API çağrıları (user32) için köprü.
//  - bottom <hwnd>  : pencereyi masaüstü kabuğunun hemen üstüne (diğer uygulamaların arkasına) yerleştirir
//  - icons hide|show|query : Windows masaüstü simgelerini gizler/gösterir (Explorer'a dokunmadan)
//  - fs <pid>       : ön plandaki pencere tam ekran (oyun) mu?
// Ana süreç ölürse stdin kapanır ve yardımcı süreç simgeleri OTOMATİK geri getirir.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const log = require('./log.cjs');

const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class MogW {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  public static IntPtr DefView() {
    IntPtr p = FindWindow("Progman", null);
    IntPtr d = FindWindowEx(p, IntPtr.Zero, "SHELLDLL_DefView", null);
    if (d != IntPtr.Zero) return d;
    IntPtr res = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      IntPtr x = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
      if (x != IntPtr.Zero) { res = x; return false; }
      return true;
    }, IntPtr.Zero);
    return res;
  }
  public static bool IconsVisible() {
    IntPtr d = DefView(); if (d == IntPtr.Zero) return true;
    IntPtr lv = FindWindowEx(d, IntPtr.Zero, "SysListView32", null);
    return lv != IntPtr.Zero && IsWindowVisible(lv);
  }
  public static void SetIcons(bool v) {
    if (IconsVisible() == v) return;
    IntPtr d = DefView();
    if (d != IntPtr.Zero) SendMessage(d, 0x111, (IntPtr)0x7402, IntPtr.Zero);
  }
  public static void Bottom(long h) {
    IntPtr d = DefView();
    IntPtr holder = d == IntPtr.Zero ? IntPtr.Zero : GetParent(d);
    // 0x0001 NOSIZE | 0x0002 NOMOVE | 0x0010 NOACTIVATE
    IntPtr after = holder != IntPtr.Zero ? holder : (IntPtr)(-2);
    SetWindowPos((IntPtr)h, after, 0, 0, 0, 0, 0x0013);
  }
  public static bool IsFullscreen(uint mypid) {
    IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return false;
    StringBuilder sb = new StringBuilder(256); GetClassName(h, sb, 256);
    string c = sb.ToString();
    if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd") return false;
    uint pid; GetWindowThreadProcessId(h, out pid); if (pid == mypid) return false;
    int style = GetWindowLong(h, -16);
    if ((style & 0x00C00000) != 0) return false; // başlık çubuğu var: normal pencere
    RECT r; GetWindowRect(h, out r);
    System.Drawing.Rectangle b = System.Windows.Forms.Screen.FromHandle(h).Bounds;
    return r.L <= b.Left && r.T <= b.Top && r.R >= b.Right && r.B >= b.Bottom;
  }
}
"@ -ReferencedAssemblies System.Windows.Forms, System.Drawing
$script:hidden = $false
[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()
$run = $true
while ($run) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null) { break }
  $a = $line.Trim().Split(' ')
  switch ($a[0]) {
    'bottom' { [MogW]::Bottom([long]$a[1]) }
    'icons' {
      if ($a[1] -eq 'hide') { [MogW]::SetIcons($false); $script:hidden = $true }
      elseif ($a[1] -eq 'show') { [MogW]::SetIcons($true); $script:hidden = $false }
      [Console]::Out.WriteLine('icons ' + [MogW]::IconsVisible())
    }
    'fs' { [Console]::Out.WriteLine('fs ' + [MogW]::IsFullscreen([uint32]$a[1])) }
    'quit' { $run = $false }
  }
  [Console]::Out.Flush()
}
if ($script:hidden) { [MogW]::SetIcons($true) }
`;

let proc = null;
let buf = '';
let ready = false;
const waiters = []; // {prefix, resolve, timer}
let iconsHiddenByUs = false;

function isWin() { return process.platform === 'win32'; }

function start(dir) {
  if (!isWin() || proc) return;
  try {
    const file = path.join(dir, 'winhelper.ps1');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, '\ufeff' + SCRIPT, 'utf8');
    proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line === 'ready') { ready = true; continue; }
        const w = waiters.findIndex((x) => line.startsWith(x.prefix));
        if (w >= 0) { const [x] = waiters.splice(w, 1); clearTimeout(x.timer); x.resolve(line); }
      }
    });
    proc.stderr.on('data', (d) => log.warn('winhelper stderr:', String(d).slice(0, 400)));
    proc.on('exit', (c) => { log.warn('winhelper çıktı', c); proc = null; ready = false; });
    proc.on('error', (e) => { log.error('winhelper başlatılamadı', e); proc = null; });
    proc.stdin.on('error', () => { /* yoksay */ });
  } catch (e) { log.error('winhelper hata', e); proc = null; }
}

function send(cmd) {
  if (!proc || !proc.stdin.writable) return false;
  try { proc.stdin.write(cmd + '\n'); return true; } catch { return false; }
}

function request(cmd, prefix, timeout = 3000) {
  return new Promise((resolve) => {
    if (!send(cmd)) return resolve(null);
    const w = { prefix, resolve, timer: setTimeout(() => {
      const i = waiters.indexOf(w); if (i >= 0) waiters.splice(i, 1);
      resolve(null);
    }, timeout) };
    waiters.push(w);
  });
}

function hwndOf(win) {
  const b = win.getNativeWindowHandle();
  return b.length >= 8 ? b.readBigUInt64LE(0).toString() : String(b.readUInt32LE(0));
}

module.exports = {
  start,
  isReady: () => ready,
  bottom(win) { if (isWin() && win && !win.isDestroyed()) send('bottom ' + hwndOf(win)); },
  async hideIcons() {
    if (!isWin()) return true;
    iconsHiddenByUs = true;
    const r = await request('icons hide', 'icons ');
    return r !== null;
  },
  async showIcons() {
    if (!isWin()) return true;
    const r = await request('icons show', 'icons ');
    iconsHiddenByUs = false;
    return r !== null;
  },
  async iconsVisible() {
    const r = await request('icons query', 'icons ');
    return r ? r.endsWith('True') : null;
  },
  hiddenByUs: () => iconsHiddenByUs,
  async fullscreenActive(pid) {
    const r = await request('fs ' + pid, 'fs ', 2000);
    return r ? r.endsWith('True') : false;
  },
  stop() {
    return new Promise((resolve) => {
      if (!proc) return resolve();
      const p = proc;
      const t = setTimeout(() => { try { p.kill(); } catch { /* yoksay */ } resolve(); }, 2500);
      p.once('exit', () => { clearTimeout(t); resolve(); });
      send('quit');
      try { p.stdin.end(); } catch { /* yoksay */ }
    });
  },
};

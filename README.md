# MOG Desktop

Windows 10/11 için modern, hafif ve kişiselleştirilebilir masaüstü katmanı (Electron + React + TypeScript + Vite + Tailwind).

## Mimari

| Katman | Dosya |
| --- | --- |
| Ana süreç, katmanlar, tepsi, kurtarma | `electron/main.cjs` |
| Güvenli köprü (contextIsolation) | `electron/preload.cjs` |
| Windows API köprüsü (kalıcı PowerShell: z-sırası, simge gizleme, tam ekran algısı) | `electron/lib/winhelper.cjs` |
| Uygulama / oyun / dosya tarayıcısı | `electron/lib/scanner.cjs` |
| Akıllı sınıflandırma (ZIP içeriği, proje türü, sürüm gruplama) | `electron/lib/classifier.cjs` |
| Gerçek Windows simgeleri + önbellek | `electron/lib/icons.cjs` |
| Arayüz (Vite derler → `dist/index.html`, tek dosya) | `src/` |

* Her monitör için çerçevesiz bir pencere açılır; pencereler masaüstü kabuğunun hemen üstünde, diğer uygulamaların **arkasında** durur. Explorer ve görev çubuğuna müdahale edilmez; Win+D, Alt+Tab çalışmaya devam eder.
* Arayüz tamamen yüklenip `ready` sinyali gönderilmeden Windows simgeleri **gizlenmez**. Yükleme hatası, süreç çökmesi veya 25 sn zaman aşımında katmanlar kapatılır, simgeler geri getirilir ve kurtarma penceresi açılır. Ana süreç ölürse yardımcı süreç simgeleri kendiliğinden geri getirir.
* **Ctrl+Alt+D** veya tepsi simgesi: klasik masaüstü ⇄ MOG Desktop.
* Dosyalar fiziksel olarak taşınmaz/silinmez; gruplama sanaldır.
* Günlükler: `%APPDATA%/mog-desktop/logs/mog.log` (kurtarma penceresi ve tepsiden açılır).

## Geliştirme

```bash
npm install
npm run build        # arayüzü dist/index.html olarak derler
npm run app:dev      # Electron ile çalıştırır (Windows)
npm run dev          # yalnızca tarayıcıda önizleme (demo veri)
```

## Kurulum paketi (Windows x64, NSIS)

```bash
npm run dist         # release/MOG-Desktop-Setup-<sürüm>.exe
```

`v*` etiketi gönderildiğinde `.github/workflows/release.yml` derler, GitHub Release oluşturur ve `latest.yml` ile otomatik güncellemeyi (electron-updater) besler. Depo sahibi/adı `GITHUB_REPOSITORY` ortam değişkeninden alınır; değişken yoksa yayın adımı atlanır ve derleme hata vermez.

## Kurtarma

Kurtarma penceresi: yeniden dene, güvenli mod (GPU kapalı, tek monitör, simgeler gizlenmez), düzeni sıfırla, simgeleri geri getir, günlükleri aç. Art arda 3 başarısız açılışta güvenli mod otomatik devreye girer. Elle: `MOG Desktop.exe --safe-mode`.

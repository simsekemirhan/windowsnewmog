import type { ReactNode } from "react";

/** Marka simgeleri (yalnızca tarayıcı önizlemesi) ve ortak çizimler: klasör, belge türleri, hava durumu, logo. */
type P = { className?: string };
const S = ({ children, className, vb = "0 0 64 64" }: { children: ReactNode; className?: string; vb?: string }) => (
  <svg viewBox={vb} className={className} xmlns="http://www.w3.org/2000/svg">{children}</svg>
);

export function Logo({ className }: P) {
  return (
    <S className={className} vb="0 0 64 56">
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a78bfa" /><stop offset=".55" stopColor="#c084fc" /><stop offset="1" stopColor="#60a5fa" /></linearGradient>
      </defs>
      <path d="M4 52V10c0-3 3-5 6-3l22 19L54 7c3-2 6 0 6 3v42h-11V30L36 42c-2.200 1.800-4.800 1.800-7 0L15 30v22z" fill="url(#lg1)" />
    </S>
  );
}

export function FolderIcon({ className }: P) {
  return (
    <S className={className}>
      <defs>
        <linearGradient id="fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd66b" /><stop offset="1" stopColor="#f2a81f" /></linearGradient>
        <linearGradient id="ff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe9a3" /><stop offset="1" stopColor="#ffc23d" /></linearGradient>
      </defs>
      <path d="M4 15c0-2.200 1.800-4 4-4h14c1.600 0 2.500.6 3.500 1.800L28 16h28c2.200 0 4 1.800 4 4v30c0 2.200-1.800 4-4 4H8c-2.200 0-4-1.800-4-4z" fill="url(#fb)" />
      <path d="M4 24c0-2.200 1.800-4 4-4h48c2.200 0 4 1.800 4 4v26c0 2.200-1.800 4-4 4H8c-2.200 0-4-1.800-4-4z" fill="url(#ff)" />
      <path d="M8 20h48c2.200 0 4 1.800 4 4v1H4v-1c0-2.200 1.800-4 4-4z" fill="#fff" opacity=".35" />
    </S>
  );
}

function Doc({ color, dark, letter, className, small }: { color: string; dark: string; letter: string; className?: string; small?: boolean }) {
  return (
    <S className={className}>
      <defs><linearGradient id={"d" + letter} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      <path d="M12 4h28l14 14v38a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#f4f4fb" />
      <path d="M40 4l14 14H44a4 4 0 0 1-4-4z" fill="#c9c7e6" />
      <rect x="4" y="22" width="40" height="28" rx="5" fill={`url(#d${letter})`} />
      <text x="24" y={small ? 41 : 43} textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif" fontWeight="800" fontSize={small ? 12 : 20} fill="#fff">{letter}</text>
    </S>
  );
}

const Brands: Record<string, (p: P) => ReactNode> = {
  vscode: ({ className }) => (
    <S className={className}>
      <path d="M46 6 24 27 12 18l-5 3v22l5 3 12-9 22 21 11-5V11z" fill="#1f9cf0" />
      <path d="M46 6 24 32l22 26 11-5V11z" fill="#0b76c6" />
      <path d="M45 20 31 32l14 12z" fill="#0a1020" opacity=".55" />
      <path d="M7 21 24 32 7 43z" fill="#33b1ff" />
    </S>
  ),
  chrome: ({ className }) => (
    <S className={className}>
      <defs><clipPath id="cc"><circle cx="32" cy="32" r="28" /></clipPath></defs>
      <g clipPath="url(#cc)">
        <polygon points="32,32 -2.600,12 32,-8 66.600,12" fill="#ea4335" />
        <polygon points="32,32 -2.600,12 -2.600,52 32,72" fill="#34a853" />
        <polygon points="32,32 32,72 66.600,52 66.600,12" fill="#fbbc05" />
      </g>
      <circle cx="32" cy="32" r="13" fill="#fff" />
      <circle cx="32" cy="32" r="10" fill="#4285f4" />
    </S>
  ),
  discord: ({ className }) => (
    <S className={className}>
      <defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7983f5" /><stop offset="1" stopColor="#4752c4" /></linearGradient></defs>
      <rect x="3" y="3" width="58" height="58" rx="15" fill="url(#dg)" />
      <path d="M20 21c4-2 8-3 12-3s8 1 12 3c3 5 5 11 5 18-3 3-7 4-10 5l-2-4c2-.6 3-1.300 4-2.300-6 3-14 3-20 0 1 1 2 1.700 4 2.300l-2 4c-3-1-7-2-10-5 0-7 2-13 7-18z" fill="#fff" />
      <ellipse cx="25" cy="33" rx="3.200" ry="3.800" fill="#5865f2" /><ellipse cx="39" cy="33" rx="3.200" ry="3.800" fill="#5865f2" />
    </S>
  ),
  spotify: ({ className }) => (
    <S className={className}>
      <circle cx="32" cy="32" r="29" fill="#1ed760" />
      <g fill="none" stroke="#0a1a10" strokeLinecap="round">
        <path d="M14 24c12-3.500 26-2.500 36 3.500" strokeWidth="5" />
        <path d="M16 34c10-3 21-2 30 3" strokeWidth="4.200" />
        <path d="M18 43c8-2.200 16-1.500 23 2.500" strokeWidth="3.400" />
      </g>
    </S>
  ),
  photoshop: ({ className }) => (
    <S className={className}>
      <rect x="3" y="3" width="58" height="58" rx="13" fill="#001e36" stroke="#31a8ff" strokeWidth="2.500" />
      <text x="32" y="43" textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif" fontWeight="700" fontSize="28" fill="#31a8ff">Ps</text>
    </S>
  ),
  capcut: ({ className }) => (
    <S className={className}>
      <rect x="3" y="3" width="58" height="58" rx="13" fill="#fff" />
      <path d="M17 21h27l-18 11M47 43H20l18-11" fill="none" stroke="#0b0b10" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 21l4 4M21 43l-4-4" stroke="#0b0b10" strokeWidth="6" strokeLinecap="round" />
    </S>
  ),
  blender: ({ className }) => (
    <S className={className}>
      <path d="M8 40c0-4 3-7 6-9l12-10c2-2 4-3 7-3h8c3 0 4 3 2 5l-7 6H16c-3 0-4 4-2 6l3 3c1 1 .5 3-1 3H10c-1.500 0-2-.8-2-2z" fill="#f5792a" />
      <path d="M10 50c0-2 1-3 3-3h26c8 0 14-4 14-10s-4-9-8-10l5-5c8 3 12 9 12 15 0 11-9 19-22 19H13c-2 0-3-2-3-6z" fill="#f5792a" opacity=".9" />
      <circle cx="42" cy="36" r="12" fill="#265787" /><circle cx="42" cy="36" r="8.500" fill="#fff" /><circle cx="42" cy="36" r="5" fill="#265787" />
    </S>
  ),
  notion: ({ className }) => (
    <S className={className}>
      <rect x="6" y="5" width="52" height="54" rx="9" fill="#fff" stroke="#111" strokeWidth="3.500" />
      <path d="M20 46V19l3-1 17 21V19l4-1v26l-3 1-17-21v22z" fill="#111" />
    </S>
  ),
  steam: ({ className }) => (
    <S className={className}>
      <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a8bd8" /><stop offset=".6" stopColor="#14355e" /><stop offset="1" stopColor="#0a1828" /></linearGradient></defs>
      <circle cx="32" cy="32" r="29" fill="url(#sg)" />
      <circle cx="39.500" cy="27" r="9" fill="none" stroke="#fff" strokeWidth="3.500" />
      <circle cx="39.500" cy="27" r="4.500" fill="#fff" />
      <path d="M10 37l14 5" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="25" cy="43" r="7" fill="#fff" /><circle cx="25" cy="43" r="3.500" fill="#14355e" />
      <path d="m32 38 4-6" stroke="#fff" strokeWidth="4" />
    </S>
  ),
  valorant: ({ className }) => (
    <S className={className}>
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#1b1b24" />
      <rect x="3" y="3" width="58" height="58" rx="14" fill="none" stroke="#ff4655" strokeOpacity=".35" strokeWidth="1.500" />
      <path d="M9 19h12l22 27H29z" fill="#ff4655" />
      <path d="M32 19h23v8L40 45 32 36z" fill="#ff4655" opacity=".92" />
    </S>
  ),
  cs2: ({ className }) => (
    <S className={className}>
      <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb347" /><stop offset="1" stopColor="#e0701b" /></linearGradient></defs>
      <rect x="3" y="3" width="58" height="58" rx="13" fill="url(#cg)" />
      <circle cx="31" cy="19" r="6.500" fill="#1c2430" />
      <path d="M21 30c3-4 14-4 18 0l5 14-8 3v9H24v-9l-6-3z" fill="#1c2430" />
      <path d="m38 36 14-9" stroke="#1c2430" strokeWidth="4" strokeLinecap="round" />
      <text x="50" y="58" textAnchor="end" fontFamily="Arial" fontWeight="800" fontSize="11" fill="#fff" opacity=".9">2</text>
    </S>
  ),
  ea: ({ className }) => (
    <S className={className}>
      <defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6b6b" /><stop offset="1" stopColor="#e11d2e" /></linearGradient></defs>
      <circle cx="32" cy="32" r="29" fill="url(#eg)" />
      <circle cx="32" cy="32" r="25" fill="none" stroke="#111" strokeWidth="3" />
      <text x="32" y="40" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontStyle="italic" fontWeight="900" fontSize="23" fill="#111">EA</text>
    </S>
  ),
};

export function BrandIcon({ name, className }: { name: string; className?: string }) {
  if (name === "folder") return <FolderIcon className={className} />;
  if (name === "pdf") return <DocIcon type="pdf" className={className} />;
  const R = Brands[name];
  return R ? <>{R({ className })}</> : null;
}

export function DocIcon({ type, className }: { type: string; className?: string }) {
  if (type === "pdf")
    return (
      <S className={className}>
        <path d="M12 4h28l14 14v38a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#f4f4fb" />
        <path d="M40 4l14 14H44a4 4 0 0 1-4-4z" fill="#c9c7e6" />
        <rect x="4" y="26" width="42" height="22" rx="4" fill="#e5322d" />
        <text x="25" y="42" textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif" fontWeight="800" fontSize="14" fill="#fff">PDF</text>
      </S>
    );
  if (type === "word") return <Doc color="#2b7cd3" dark="#1a56a6" letter="W" className={className} />;
  if (type === "excel") return <Doc color="#21a366" dark="#107c41" letter="X" className={className} />;
  if (type === "ppt") return <Doc color="#ee6a3c" dark="#c43e1c" letter="P" className={className} />;
  return <Doc color="#8b8fb5" dark="#5b5f86" letter="T" className={className} />;
}

export function WeatherIcon({ code, isDay, className }: { code: number; isDay: boolean; className?: string }) {
  const sun = (
    <g>
      <circle cx="26" cy="24" r="10" fill="#ffc933" />
      <g stroke="#ffc933" strokeWidth="3" strokeLinecap="round">
        <path d="M26 6v5M26 37v5M8 24h5M39 24h5M13 11l3.500 3.500M36.500 33.500 40 37M13 37l3.500-3.500M36.500 14.500 40 11" />
      </g>
    </g>
  );
  const moon = <path d="M34 10a16 16 0 1 0 14 24 13 13 0 0 1-14-24z" fill="#e4e1ff" />;
  const cloud = (fill = "#f1f3ff") => (
    <path d="M20 54h28a10 10 0 0 0 1.500-19.900A14 14 0 0 0 22 32a11 11 0 0 0-2 22z" fill={fill} />
  );
  let body: ReactNode;
  if (code === 0 || code === 1) body = isDay ? <g transform="translate(6 6) scale(1.200)">{sun}</g> : <g transform="translate(2 0) scale(1.100)">{moon}</g>;
  else if (code === 2) body = (<>{isDay ? <g transform="translate(-4 -4)">{sun}</g> : <g transform="translate(-6 -4) scale(.9)">{moon}</g>}{cloud()}</>);
  else if (code === 3) body = (<>{cloud("#b9bfe0")}<g transform="translate(-8 -8) scale(.9)">{cloud()}</g></>);
  else if (code >= 45 && code <= 48) body = (<>{cloud("#b9bfe0")}<g stroke="#cfd4f5" strokeWidth="3" strokeLinecap="round"><path d="M14 52h36M20 58h28" /></g></>);
  else if (code >= 71 && code <= 77) body = (<>{cloud("#d5d9f2")}<g fill="#fff"><circle cx="24" cy="54" r="2.500" /><circle cx="34" cy="58" r="2.500" /><circle cx="44" cy="54" r="2.500" /></g></>);
  else if (code >= 95) body = (<>{cloud("#9aa0c8")}<path d="m34 44-8 12h7l-3 8 11-14h-7z" fill="#ffd23f" /></>);
  else body = (<>{cloud("#cfd4f5")}<g stroke="#58a6ff" strokeWidth="3.500" strokeLinecap="round"><path d="M22 56l-3 7M33 56l-3 7M44 56l-3 7" /></g></>);
  return <S className={className} vb="0 0 64 64">{body}</S>;
}

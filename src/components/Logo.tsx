export function LogoMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden>
      <defs>
        <linearGradient id="rdMarkBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2A56E8" />
          <stop offset="1" stopColor="#0E2577" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#rdMarkBg)" />
      <path d="M7 41h7M5 47h9" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 47c9 0 9-12 16-14s7-10 11-13" fill="none" stroke="#FFC83D" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="19" cy="47" r="5" fill="#fff" />
      <circle cx="19" cy="47" r="2" fill="#1739A8" />
      <path d="M47 9.5c-5.2 0-9 3.9-9 8.8 0 6.4 9 14.2 9 14.2s9-7.8 9-14.2c0-4.9-3.8-8.8-9-8.8z" fill="#fff" />
      <circle cx="47" cy="18.4" r="3.4" fill="#F5B000" />
    </svg>
  );
}

export function Logo({ size = 34, light = false, className = "" }: { size?: number; light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} aria-label="Rydnow">
      <LogoMark size={size} />
      <span className="relative font-extrabold tracking-tight" style={{ fontSize: size * 0.62 }} aria-hidden>
        <span className={light ? "text-white" : "text-brand-900"}>Ryd</span>
        <span className={light ? "text-gold-300" : "text-brand-600"}>now</span>
        <svg viewBox="0 0 60 8" className="absolute -bottom-1.5 right-0 w-[52%]" aria-hidden>
          <path d="M2 3c15 4 33 4 56-1" fill="none" stroke="#F5B000" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  );
}

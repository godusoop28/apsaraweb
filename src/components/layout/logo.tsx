export function Monogram({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <defs>
        <linearGradient id="apsara-g" x1="8" y1="40" x2="40" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor="#087F65" />
          <stop offset="1" stopColor="#2fb08f" />
        </linearGradient>
      </defs>
      <path d="M24 5 6.5 40h7.2L24 18.6 34.3 40h7.2L24 5Z" fill="url(#apsara-g)" />
      <path d="M14.5 31.5c6.5-3.6 13.2-3.9 19-1.2" stroke="#C9A76D" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ collapsed, light = true }: { collapsed?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Monogram size={collapsed ? 32 : 34} />
      {!collapsed && (
        <div className="leading-none">
          <span className={`font-serif text-[24px] font-semibold tracking-[0.01em] ${light ? "text-white" : "text-ink"}`}>Apsara</span>
          <span className={`mt-1 block text-[10px] font-medium uppercase tracking-[0.18em] ${light ? "text-white/45" : "text-muted"}`}>Gestión financiera</span>
        </div>
      )}
    </div>
  );
}

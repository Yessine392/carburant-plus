// Logo Carburant + : goutte stylisée dans le dégradé « aurore ».
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="aurore-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e3a8a" />
          <stop offset="0.55" stopColor="#0f766e" />
          <stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#aurore-logo)" />
      <path d="M32 12c7 9 13 16 13 24a13 13 0 0 1-26 0c0-8 6-15 13-24Z" fill="#fff" opacity=".95" />
      <path d="M32 31v12M26 37h12" stroke="#0f766e" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

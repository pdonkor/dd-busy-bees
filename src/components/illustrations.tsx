/** Hand-drawn style SVG artwork for the public pages. Pure SVG, no external images. */

export function Bee({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <ellipse cx="24" cy="12" rx="11" ry="14" fill="#e0f2fe" stroke="#1c1917" strokeWidth="2" transform="rotate(-20 24 12)" opacity="0.9" />
      <ellipse cx="38" cy="11" rx="9" ry="12" fill="#e0f2fe" stroke="#1c1917" strokeWidth="2" transform="rotate(18 38 11)" opacity="0.9" />
      <ellipse cx="30" cy="34" rx="20" ry="15" fill="#fbbf24" stroke="#1c1917" strokeWidth="2.5" />
      <path d="M22 20.5c-2.5 8-2.5 19 0 27M32 19c-2.5 9-2.5 21 0 30" stroke="#1c1917" strokeWidth="5" fill="none" />
      <circle cx="51" cy="31" r="9" fill="#1c1917" />
      <circle cx="54" cy="29" r="2.2" fill="#fff" />
      <path d="M50 23c1-5 4-9 8-10M54 24c2-4 5-6 8-6" stroke="#1c1917" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M10 34l-6 2 6 2" fill="#1c1917" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function Flower({ className = "", petal = "#f472b6" }: { className?: string; petal?: string }) {
  return (
    <svg viewBox="0 0 60 90" className={className} aria-hidden="true">
      <path d="M30 40c0 18-2 32 0 50" stroke="#65a30d" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M30 70c-10-2-16-10-16-16 8 0 14 6 16 16zM30 62c10-2 16-10 16-16-8 0-14 6-16 16z" fill="#84cc16" />
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <ellipse key={r} cx="30" cy="16" rx="8" ry="12" fill={petal} transform={`rotate(${r} 30 28)`} />
      ))}
      <circle cx="30" cy="28" r="8" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
    </svg>
  );
}

/** A faint honeycomb texture used as a section background. */
export function HoneycombBackground({ className = "" }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id="honeycomb" width="56" height="97" patternUnits="userSpaceOnUse" patternTransform="scale(0.8)">
          <path
            d="M28 0l28 16v32L28 64 0 48V16zM28 64l28 16v32M28 64L0 80v32"
            fill="none"
            stroke="#f59e0b"
            strokeOpacity="0.18"
            strokeWidth="2"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#honeycomb)" />
    </svg>
  );
}

/** Small icons for the "why families choose us" cards. */
export function FeatureIcon({ name }: { name: "hands" | "heart" | "meal" | "shield" }) {
  const common = { viewBox: "0 0 48 48", className: "h-10 w-10", "aria-hidden": true } as const;
  switch (name) {
    case "hands":
      return (
        <svg {...common}>
          <rect x="6" y="26" width="12" height="12" rx="2" fill="#f87171" />
          <rect x="18" y="26" width="12" height="12" rx="2" fill="#60a5fa" />
          <rect x="30" y="26" width="12" height="12" rx="2" fill="#4ade80" />
          <rect x="12" y="14" width="12" height="12" rx="2" fill="#facc15" />
          <rect x="24" y="14" width="12" height="12" rx="2" fill="#c084fc" />
          <rect x="18" y="2" width="12" height="12" rx="2" fill="#fb923c" />
        </svg>
      );
    case "heart":
      return (
        <svg {...common}>
          <path d="M24 42S5 30 5 17a9.5 9.5 0 0 1 19-3 9.5 9.5 0 0 1 19 3c0 13-19 25-19 25z" fill="#fb7185" />
          <path d="M14 15a5 5 0 0 1 5-4" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "meal":
      return (
        <svg {...common}>
          <path d="M4 24h40a20 16 0 0 1-40 0z" fill="#fbbf24" />
          <circle cx="16" cy="20" r="5" fill="#ef4444" />
          <circle cx="26" cy="18" r="6" fill="#22c55e" />
          <circle cx="34" cy="21" r="4" fill="#f97316" />
          <rect x="4" y="22" width="40" height="4" rx="2" fill="#d97706" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z" fill="#38bdf8" />
          <path d="M16 24l6 6 11-12" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

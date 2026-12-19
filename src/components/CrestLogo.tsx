export function CrestLogo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="flex items-center gap-4">
        <svg
          viewBox="0 0 64 74"
          className="w-12 h-14 shrink-0"
          aria-hidden="true"
        >
          {/* Outer tactical shield silhouette */}
          <path
            d="M32 3L59 13V34C59 51 47.5 64.5 32 71C16.5 64.5 5 51 5 34V13L32 3Z"
            fill="#141920"
            stroke="#d99b43"
            strokeWidth="2.4"
          />
          {/* Subtle tricolor top band inspired by Azerbaijani flag */}
          <path d="M10 16.2L32 8L54 16.2V20H10V16.2Z" fill="#00b5e2" opacity="0.9" />
          <rect x="10" y="20" width="44" height="4" fill="#ef3340" opacity="0.9" />
          <rect x="10" y="24" width="44" height="4" fill="#509e2f" opacity="0.9" />
          {/* Inner chevron crest */}
          <path
            d="M32 33L47 41.5V47L32 38.5L17 47V41.5L32 33Z"
            fill="#e8ecf0"
          />
          <path
            d="M32 45L42 50.5V55L32 49.5L22 55V50.5L32 45Z"
            fill="#d99b43"
          />
          {/* Eight-pointed star emblem */}
          <polygon
            points="32,20.5 32.8,22.2 34.7,22.2 33.2,23.3 33.8,25 32,24 30.2,25 30.8,23.3 29.3,22.2 31.2,22.2"
            fill="#ffffff"
          />
        </svg>
        <div className="flex flex-col leading-none">
          <span className="font-display text-6xl sm:text-7xl font-bold tracking-[0.06em] text-[#f4f6f8] hud-text-shadow">
            QALXAN
          </span>
          <span className="font-display text-lg sm:text-xl font-semibold tracking-[0.26em] text-[#d99b43] mt-1 hud-text-shadow">
            VƏTƏN NAMİNƏ
          </span>
        </div>
      </div>
    </div>
  );
}

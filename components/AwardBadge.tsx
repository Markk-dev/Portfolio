/**
 * Monochrome laurel-wreath award emblem matching the portfolio's editorial dark/light palette.
 * Renders symmetrical curved laurel sprigs framing a compact two-line honor.
 */
function LaurelSprig({ flip = false, compact = false }: { flip?: boolean; compact?: boolean }) {
  // 7 paired pointed teardrop leaves + 1 terminal tip leaf along a smooth "(" curve
  const pairs: [cx: number, cy: number, deg: number, scale: number][] = [
    [13.4, 9.2, 24, 0.82],
    [10.2, 13.8, 16, 0.92],
    [8.2, 19.0, 6, 1.0],
    [7.6, 24.4, -4, 1.02],
    [8.5, 29.8, -14, 0.96],
    [10.8, 34.8, -26, 0.88],
    [14.4, 38.8, -40, 0.78],
  ];

  return (
    <svg
      aria-hidden
      viewBox="0 0 22 44"
      className={`${compact ? "h-[28px] w-[14px]" : "h-[38px] w-[19px]"} shrink-0 text-ink/85 ${flip ? "-scale-x-100" : ""}`}
      fill="currentColor"
    >
      {/* Delicate stem spine */}
      <path
        d="M17.5 41.2C9.4 36.2 6.8 28.4 7.6 20.6C8.3 13.6 11.4 8.2 16.2 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Terminal tip leaf */}
      <path d="M16.2 4.6C17.2 2.4 19.2 1.8 20.6 2.1C19.6 3.9 18.2 5.2 16.2 4.6Z" />
      {/* Paired outer and inner laurel leaves along the arc */}
      {pairs.map(([cx, cy, deg, s], i) => (
        <g key={i} transform={`translate(${cx} ${cy}) rotate(${deg}) scale(${s})`}>
          {/* Outer leaf */}
          <path d="M-0.4 0.5C-3.6 -0.2 -5.8 -2.4 -6.0 -5.2C-3.4 -4.6 -1.1 -2.7 -0.4 0.5Z" />
          {/* Inner leaf */}
          <path d="M0.4 0.5C1.3 -2.5 3.3 -4.5 5.9 -5.0C5.7 -2.3 3.6 -0.2 0.4 0.5Z" />
        </g>
      ))}
    </svg>
  );
}

export function AwardBadge({
  title,
  subtitle,
  compact = false,
  className = "",
}: {
  title: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}) {
  const cleanTitle = title.replace(/\s+/g, " ").trim();
  return (
    <span
      className={`inline-flex select-none items-center ${compact ? "gap-1" : "gap-1.5 py-0.5"} ${className}`}
      aria-label={subtitle ? `${cleanTitle} — ${subtitle}` : cleanTitle}
    >
      <LaurelSprig compact={compact} />
      <span className="flex min-w-0 flex-col items-center text-center leading-tight">
        <span className={`${compact ? "whitespace-pre-line text-[10px] leading-[12.5px]" : "text-[11px]"} font-medium tracking-[-0.01em] text-ink`}>
          {title}
        </span>
        {subtitle && (
          <span className={`mt-0.5 font-mono uppercase tracking-[0.06em] text-dim ${compact ? "text-[8px] leading-[10px]" : "text-[9px]"}`}>
            {subtitle}
          </span>
        )}
      </span>
      <LaurelSprig flip compact={compact} />
    </span>
  );
}

import type { Testimonial } from "@/lib/site";

/**
 * Boxy pixel double-quote mark on a 25×18 pixel grid whose pixels progressively
 * drop out via an ordered 4×4 Bayer dither from top to bottom so it blends subtly
 * into the card background.
 */
const QUOTE_GLYPH = [
  "0111111110",
  "1111111111",
  "1111111111",
  "1111111111",
  "1111111111",
  "1111111111",
  "1111111111",
  "1111111111",
  "1111111111",
  "0111111111",
  "0000011111",
  "0000011110",
  "0000111100",
  "0001111000",
  "0011110000",
  "0011100000",
  "0011000000",
];

// 4×4 Bayer threshold matrix normalized to 0..15
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function buildDitheredQuotePaths(): { hi: string; mid: string; lo: string } {
  const hi: string[] = [];
  const mid: string[] = [];
  const lo: string[] = [];
  const H = QUOTE_GLYPH.length;

  for (const xOff of [0, 14]) {
    for (let y = 0; y < H; y++) {
      const row = QUOTE_GLYPH[y];
      // Density smoothly fades downward + slightly toward edges for a soft pixel dither dissolve into bg
      const v = y / (H - 1);
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== "1") continue;
        const gx = xOff + x;
        const threshold = (BAYER4[y & 3][gx & 3] + 0.5) / 16;
        // Keep top ~92% solid, tapering down through classic ordered dither bands to ~30% at the tail tip
        const density = Math.max(0.28, 1.08 - v * 0.82);
        if (threshold > density) continue;

        const rect = `M${gx} ${y}h1v1h-1z`;
        // Subtle 3-step pixel tone ramp so the quote gently sinks into the card background
        if (v < 0.36 && threshold < 0.65) hi.push(rect);
        else if (v < 0.74) mid.push(rect);
        else lo.push(rect);
      }
    }
  }
  return { hi: hi.join(""), mid: mid.join(""), lo: lo.join("") };
}

const QUOTE_PATHS = buildDitheredQuotePaths();

function DitherQuoteIcon({ detailed }: { detailed: boolean }) {
  const scale = detailed ? 1.25 : 1.05;
  const w = Math.round(24 * scale);
  const h = Math.round(17 * scale);
  return (
    <svg
      aria-hidden
      focusable={false}
      viewBox="0 0 24 17"
      width={w}
      height={h}
      shapeRendering="crispEdges"
      className="shrink-0 select-none text-dim"
    >
      <path d={QUOTE_PATHS.hi} fill="currentColor" fillOpacity={0.34} />
      <path d={QUOTE_PATHS.mid} fill="currentColor" fillOpacity={0.23} />
      <path d={QUOTE_PATHS.lo} fill="currentColor" fillOpacity={0.14} />
    </svg>
  );
}

export function Testimonials({ items, detailed = false }: { items: Testimonial[]; detailed?: boolean }) {
  return (
    <ul className={detailed ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
      {items.map((t) => (
        <li
          key={t.id}
          id={detailed ? t.id : undefined}
          className={`card flex flex-col justify-between rounded-2xl scroll-mt-20 ${detailed ? "px-6 py-4 sm:px-7 sm:py-5" : "px-5 py-4 sm:px-6 sm:py-4.5"}`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <DitherQuoteIcon detailed={detailed} />
              {t.href && (
                <a
                  href={t.href}
                  target="_blank"
                  rel="noopener"
                  className="link caps shrink-0 text-[10px]!"
                >
                  {t.hrefLabel ?? "Source"} <i>↗</i>
                </a>
              )}
            </div>
            <blockquote className={`mt-3 text-soft ${detailed ? "text-[15px] leading-[25px]" : "text-[13.5px] leading-[22px]"}`}>
              {t.quote}
            </blockquote>
          </div>
          <div className="mt-4 flex items-center gap-3.5 border-t border-line pt-3.5">
            <img
              src={`/testimonials/${t.id}.webp`}
              alt={t.name}
              width={detailed ? 52 : 44}
              height={detailed ? 52 : 44}
              loading="lazy"
              className={`${detailed ? "size-[52px]" : "size-11"} shrink-0 rounded-xl border border-edge object-cover`}
            />
            <div className="min-w-0">
              <p className={`pixel truncate leading-5 text-ink ${detailed ? "text-[17px]" : "text-[15px]"}`}>{t.name}</p>
              <p className="truncate font-mono text-[11px] leading-4 text-dim">{t.role}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

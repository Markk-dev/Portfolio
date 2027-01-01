import type * as React from "react";
import { DottedMap, type HighlightDots } from "@/components/DottedMap";

/**
 * Geographically aligned 10-dot Philippines silhouette anchored at North Luzon (18.5°N, 121.3°E),
 * surrounded by open ocean (South China Sea, Bashi Channel, Sulu/Celebes Sea) with plain green dots.
 */
const PHILIPPINES: HighlightDots = {
  anchor: { lat: 18.5, lng: 121.3 },
  offsets: [
    [0, 0],                    // North Luzon (~19°N, 121°E)
    [0, 1],                    // Central Luzon (~17°N, 121°E)
    [0, 2], [1, 2],            // Quezon/Manila & Bicol (~14.5°N)
    [1, 3], [2, 3],            // Visayas (~12°N)
    [-1, 4], [1, 4], [2, 4],   // Palawan (~9.5°N) + Mindanao
    [2, 5],                    // South Mindanao / Davao (~6.7°N)
  ],
  replaceArea: (lng, lat) =>
    lng >= 118.0 && lng <= 126.9 && lat >= 5.5 && lat <= 20.5,
  color: "var(--gh-4)",
  radiusScale: 1.04,
};

/** Subtle 4-sided fade (top, bottom, left, right) keeping both Americas and Philippines crisp. */
const FADE_MASK: React.CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0%, #000 14%, #000 88%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 18%, #000 80%, transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, #000 14%, #000 88%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 18%, #000 80%, transparent 100%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

/**
 * Compact 2:1 MagicUI DottedMap sitting quietly behind the upper hero band,
 * with North America framing the left of the portrait, a 4-sided fade, and plain green Philippines dots.
 */
export function HeroMap() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-[53px] -z-10 hidden overflow-hidden sm:block lg:top-0"
    >
      <div className="mx-auto max-w-[908px] px-5 lg:grid lg:grid-cols-[168px_minmax(0,1fr)] lg:gap-[76px]">
        <div className="hidden lg:block" />
        <div className="min-w-0">
          <div
            style={FADE_MASK}
            className="-mx-4 mt-1 aspect-[142/47] lg:-ml-10 lg:-mr-[124px] lg:mt-2"
          >
            <DottedMap
              width={150}
              height={75}
              viewBox="4 6 142 47"
              mapSamples={8500}
              dotRadius={0.26}
              dotColor="color-mix(in srgb, var(--color-edge) 82%, transparent)"
              highlightDots={PHILIPPINES}
              pulse={false}
              preserveAspectRatio="xMidYMid meet"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

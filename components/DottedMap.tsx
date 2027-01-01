import * as React from "react";
import { createMap } from "svg-dotted-map";

export interface Marker {
  lat: number;
  lng: number;
  size?: number;
  pulse?: boolean;
}

/** addMarkers returns markers with lat/lng removed; only x, y and other props (e.g. size) remain */
type MapMarker<M extends Marker> = Omit<M, "lat" | "lng"> & {
  x: number;
  y: number;
};

export interface HighlightRegion {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  color?: string;
  radiusScale?: number;
}

export interface HighlightDots {
  /** Geographic anchor snapped onto the map dot grid. */
  anchor: { lat: number; lng: number };
  /** Grid-cell `[dCol, dRow]` offsets relative to the anchor. */
  offsets: readonly (readonly [number, number])[];
  /** Optional predicate to omit coarse library dots inside the replaced area. */
  replaceArea?: (lng: number, lat: number) => boolean;
  color?: string;
  radiusScale?: number;
}

export interface DottedMapProps<M extends Marker = Marker> extends React.SVGProps<SVGSVGElement> {
  /** Width of the SVG map. */
  width?: number;
  /** Height of the SVG map. */
  height?: number;
  /** Optional custom viewBox override (defaults to `0 0 width height`). */
  viewBox?: string;
  /** Number of sample points for map generation. */
  mapSamples?: number;
  /** Array of markers to display on the map. */
  markers?: M[];
  /** Optional geographic bounding box whose dots are highlighted. */
  highlightRegion?: HighlightRegion;
  /** Optional minimal grid-aligned dot cluster (e.g. a clean archipelago silhouette). */
  highlightDots?: HighlightDots;
  /** Color of the map dots (uses currentColor if not set). */
  dotColor?: string;
  /** Color of the markers. */
  markerColor?: string;
  /** Radius of the map dots. */
  dotRadius?: number;
  /** Whether to stagger dots in alternating rows for visual effect. */
  stagger?: boolean;
  /** Enables built-in pulse animation for markers. */
  pulse?: boolean;
  /** Custom render function for marker overlays. */
  renderMarkerOverlay?: (args: {
    marker: MapMarker<M>;
    index: number;
    x: number;
    y: number;
    r: number;
  }) => React.ReactNode;
}

const MERC_MAX = 20037508.34;
const GRID_RADIUS = 0.3;

function projectMercator(lng: number, lat: number): [number, number] {
  const x = (lng * MERC_MAX) / 180;
  const y =
    ((Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) * MERC_MAX) / 180;
  return [x, y];
}

function unprojectMercator(mx: number, my: number): [number, number] {
  const lng = (mx * 180) / MERC_MAX;
  const lat = (Math.atan(Math.exp((my * Math.PI) / MERC_MAX)) * 360) / Math.PI - 90;
  return [lng, lat];
}

type CachedMap = {
  points: ReturnType<typeof createMap>["points"];
  addMarkers: ReturnType<typeof createMap>["addMarkers"];
  yToRowIndex: Map<number, number>;
  stepX: number;
  stepY: number;
  pad: number;
  xMin: number;
  yMax: number;
  xRange: number;
  yRange: number;
};

const mapCache = new Map<string, CachedMap>();

function getCachedMap(width: number, height: number, mapSamples: number): CachedMap {
  const key = `${width}:${height}:${mapSamples}`;
  const hit = mapCache.get(key);
  if (hit) return hit;

  const { points, addMarkers } = createMap({ width, height, mapSamples, radius: GRID_RADIUS });
  const ratio = width / height;
  const rows = Math.round(Math.sqrt(mapSamples / ratio));
  const cols = Math.round(rows * ratio);
  const pad = GRID_RADIUS * 1.25;
  const stepX = (width - 2 * pad) / (cols - 1);
  const stepY = (height - 2 * pad) / (rows - 1);
  const [xMin, yMin] = projectMercator(-179, -56);
  const [xMax, yMax] = projectMercator(179, 71);

  const yToRowIndex = new Map<number, number>();
  for (const p of points) {
    if (!yToRowIndex.has(p.y)) yToRowIndex.set(p.y, Math.round((p.y - pad) / stepY));
  }

  const entry: CachedMap = {
    points,
    addMarkers,
    yToRowIndex,
    stepX,
    stepY,
    pad,
    xMin,
    yMax,
    xRange: xMax - xMin,
    yRange: yMax - yMin,
  };
  mapCache.set(key, entry);
  return entry;
}

/** MagicUI DottedMap (@magicui/dotted-map) rendered as pure SVG with zero client runtime overhead. */
export function DottedMap<M extends Marker = Marker>({
  width = 150,
  height = 75,
  viewBox,
  mapSamples = 5000,
  markers = [],
  highlightRegion,
  highlightDots,
  dotColor = "currentColor",
  markerColor = "var(--color-ink)",
  dotRadius = 0.2,
  stagger = true,
  pulse = false,
  renderMarkerOverlay,
  className,
  style,
  ...svgProps
}: DottedMapProps<M>) {
  const map = getCachedMap(width, height, mapSamples);
  const { points, addMarkers, yToRowIndex, stepX, stepY, pad } = map;
  const processedMarkers = addMarkers(markers);

  const basePoints = highlightDots?.replaceArea
    ? points.filter((p) => {
        const mx = (p.x / width) * map.xRange + map.xMin;
        const my = map.yMax - (p.y / height) * map.yRange;
        const [lng, lat] = unprojectMercator(mx, my);
        return !highlightDots.replaceArea!(lng, lat);
      })
    : points;

  const customDots = highlightDots
    ? (() => {
        const [anchor] = addMarkers([highlightDots.anchor]);
        const c0 = Math.round((anchor.x - pad) / stepX);
        const r0 = Math.round((anchor.y - pad) / stepY);
        return highlightDots.offsets.map(([dc, dr]) => {
          const col = c0 + dc;
          const row = r0 + dr;
          const offsetX = stagger && row % 2 === 1 ? stepX / 2 : 0;
          return { x: pad + col * stepX + offsetX, y: pad + row * stepY };
        });
      })()
    : [];

  const highlightBox = highlightRegion
    ? (() => {
        const [nw, se] = addMarkers([
          { lat: highlightRegion.maxLat, lng: highlightRegion.minLng },
          { lat: highlightRegion.minLat, lng: highlightRegion.maxLng },
        ]);
        return {
          minX: Math.min(nw.x, se.x),
          maxX: Math.max(nw.x, se.x),
          minY: Math.min(nw.y, se.y),
          maxY: Math.max(nw.y, se.y),
          color: highlightRegion.color ?? markerColor,
          radiusScale: highlightRegion.radiusScale ?? 1.25,
        };
      })()
    : null;

  return (
    <svg
      viewBox={viewBox ?? `0 0 ${width} ${height}`}
      className={className ?? "text-dim"}
      style={{ width: "100%", height: "100%", ...style }}
      {...svgProps}
    >
      {basePoints.map((point, index) => {
        const rowIndex = yToRowIndex.get(point.y) ?? 0;
        const offsetX = stagger && rowIndex % 2 === 1 ? stepX / 2 : 0;
        const inHighlight =
          highlightBox !== null &&
          point.x >= highlightBox.minX &&
          point.x <= highlightBox.maxX &&
          point.y >= highlightBox.minY &&
          point.y <= highlightBox.maxY;
        return (
          <circle
            cx={point.x + offsetX}
            cy={point.y}
            r={inHighlight ? dotRadius * highlightBox.radiusScale : dotRadius}
            fill={inHighlight ? highlightBox.color : dotColor}
            key={`${point.x}-${point.y}-${index}`}
          />
        );
      })}

      {customDots.map((dot, index) => (
        <circle
          cx={dot.x}
          cy={dot.y}
          r={dotRadius * (highlightDots?.radiusScale ?? 1)}
          fill={highlightDots?.color ?? markerColor}
          key={`hl-${dot.x}-${dot.y}-${index}`}
        />
      ))}

      {processedMarkers.map((marker, index) => {
        const rowIndex = yToRowIndex.get(marker.y) ?? 0;
        const offsetX = stagger && rowIndex % 2 === 1 ? stepX / 2 : 0;
        const x = marker.x + offsetX;
        const y = marker.y;
        const r = marker.size ?? dotRadius;
        const shouldPulse = pulse ? marker.pulse !== false : marker.pulse === true;
        const pulseTo = r * 3.4;

        return (
          <g key={`${marker.x}-${marker.y}-${index}`}>
            <circle cx={x} cy={y} r={r} fill={markerColor} />

            {shouldPulse ? (
              <g pointerEvents="none" className="motion-reduce:hidden">
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill="none"
                  stroke={markerColor}
                  strokeOpacity={0.95}
                  strokeWidth={Math.max(0.28, r * 0.48)}
                >
                  <animate
                    attributeName="r"
                    values={`${r};${pulseTo}`}
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.95;0"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill="none"
                  stroke={markerColor}
                  strokeOpacity={0.8}
                  strokeWidth={Math.max(0.24, r * 0.42)}
                >
                  <animate
                    attributeName="r"
                    values={`${r};${pulseTo}`}
                    dur="1.8s"
                    begin="0.9s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.8;0"
                    dur="1.8s"
                    begin="0.9s"
                    repeatCount="indefinite"
                  />
                </circle>
              </g>
            ) : null}

            {renderMarkerOverlay?.({
              marker: { ...marker, x, y },
              index,
              x,
              y,
              r,
            })}
          </g>
        );
      })}
    </svg>
  );
}

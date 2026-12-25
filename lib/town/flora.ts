// Everything that grows: firs, leafy trees, saplings, shrubs and the grass. Drawn in code, leaf by leaf, in the town's greys.
import { noise, type Easel, type Shape } from "./brush";

export type Clump = readonly [x: number, y: number, radius: number];

type Piece = readonly [w: number, h: number, by: (e: Easel) => void];
const keep = (n: number) => Math.max(1, Math.min(5, n));

/** Paints a shape with a dark outline that turns softer where the light falls on it. */
const grown = (e: Easel, w: number, h: number, f: Shape, light = 0.45) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); if (v === null) continue; const rim = f(x - 1, y) === null || f(x + 1, y) === null || f(x, y - 1) === null || f(x, y + 1) === null; e.px(x, y, rim ? (y < h * light && x < w * 0.7 ? 1 : 0) : keep(v)); }
};
/** The dark round patch a tree stands on, with its trunk. */
const foot = (e: Easel, cx: number, y: number, rx: number, ry: number, trunk: number) => {
  e.shape((px, py) => { const r = Math.hypot((px + 0.5 - cx) / rx, (py + 0.5 - y) / ry); return r > 1 ? null : r > 0.8 && (px + py) % 2 ? null : 1; }, false);
  e.px(Math.round(cx - trunk / 2), Math.round(y - 5), 0, trunk, 7); e.px(Math.round(cx - trunk / 2) + 1, Math.round(y - 5), 3, 1, 6); e.px(Math.round(cx - trunk / 2) + 2, Math.round(y - 5), 2, Math.max(1, trunk - 4), 6);
};

/**
 * A fir: rows of drooping leaves, the upper row over the lower one. "wide" is how far each row reaches to the side.
 * The top is in the light and every row below it a little darker.
 */
const fir = (w: number, top: number, gap: number, wide: number[], leaf: number): Shape => {
  const mid = w / 2; return (px, py) => {
    const dx = px + 0.5 - mid, side = dx / mid;
    for (let i = 0; i < wide.length; i++) {
      const half = wide[i], edge = Math.abs(dx) / half; if (edge > 1) continue;
      const u = dx / leaf + (i % 2 ? 0.5 : 0), k = Math.round(u), v = Math.abs(u - k) * 2, tip = top + i * gap + 3.4 - v ** 1.5 * 3.2 - edge ** 2 * 2.6 + noise(k + 20, i) * 1.2, down = tip - py;
      if (down < 0) continue; if (down > gap + 4.5 - edge ** 2 * 2.6 || (i === 0 && Math.abs(dx) > 0.6 + (py - top + gap + 2) * 0.42)) return null;
      const base = 4.7 - (i / (wide.length - 1)) * 3.1 - side * 0.7;
      return down < 1 ? base - 1.7 : down < 2.2 && v > 0.55 ? base - 1.1 : v < 0.26 && down < 4 ? base + 0.7 : base;
    }
    return null;
  };
};
/** A leafy crown: round clumps, the upper ones over the lower ones, each with a dark scalloped rim. Every clump is x, y and radius. */
const crown = (clumps: readonly Clump[], h: number, light = 4.9): Shape => (px, py) => {
  for (const [i, [cx, cy, r]] of clumps.entries()) {
    const u = (px + 0.5 - cx) / r, v = (py + 0.5 - cy) / (r * 0.86), turn = Math.atan2(v, u), d = Math.hypot(u, v) + Math.abs(Math.sin(turn * 4.5 + i)) * 0.09; if (d > 1.04) continue;
    const base = light - (cy / h) * 3.6 - u * 0.5 - v * 0.9, dab = noise((px + i * 5) >> 1, (py + i * 3) >> 1);
    return d > 0.86 && v > -0.1 ? base - 1.5 : dab > 0.84 ? base + 0.8 : dab < 0.13 ? base - 0.9 : base;
  }
  return null;
};

/** A few clumps of leaves on something that is already drawn: a bush at a wall, or ivy climbing it. */
export const sprout = (e: Easel, clumps: readonly Clump[], light = 4.6) => { const f = crown(clumps, 1e9, light); e.shape((x, y) => { const v = f(x, y); return v === null ? null : keep(v); }); };

type Blade = readonly [foot: number, tip: number, top: number];
/** The blades of one plant: where each one stands, where its tip leans to and how high it gets. First the row at the back, then the lighter one in front. */
const PLANTS: [back: Blade[], front: Blade[]][] = [
  [[[5, 0, 5], [6, 3, 1], [8, 7, 2], [9, 11, 0], [10, 14, 4]], [[6, 1, 11], [7, 5, 7], [9, 9, 9], [10, 13, 9]]],
  [[[5, 1, 3], [6, 4, 4], [7, 7, 0], [9, 11, 3], [10, 14, 2]], [[6, 0, 10], [7, 5, 9], [8, 9, 7], [10, 13, 11]]],
  [[[5, 0, 4], [6, 3, 0], [8, 7, 3], [9, 10, 1], [10, 14, 5]], [[6, 2, 9], [7, 6, 8], [9, 10, 10], [10, 14, 10]]],
  [[[5, 0, 6], [6, 4, 2], [7, 8, 1], [9, 11, 2], [10, 14, 3]], [[6, 1, 9], [7, 5, 10], [8, 8, 8], [10, 12, 8]]],
];
/** One tile of tall grass: 16 by 18, its foot at the bottom. */
const tuft = (e: Easel, ox: number, kind: number, wind: number) => {
  const spot = (x: number, y: number, tone: number) => { if (x >= 0 && x < 16 && y >= 0 && y < 18) e.px(ox + x, y, tone); };
  for (let y = 7; y < 18; y++) for (let x = 0; x < 16; x++) { const side = Math.min(x, 15 - x); if (y > 9 || side > 9 - y + 1) if (y < 17 || side) spot(x, y, y > 14 ? 1 : 2); }
  for (const [row, blades] of PLANTS[kind].entries()) for (const [foot, tip, top] of blades) {
    const from = row ? 17 : 13, at = (y: number) => { const t = (from - y) / (from - top); return [Math.round(foot + (tip - foot) * t ** 0.85 + wind * t * t), t] as const; };
    for (let y = from; y >= top; y--) { const [x, t] = at(y), thin = t > 0.86; if (row || t > 0.35) { if (row) spot(x - 1, y, 1); spot(x + (thin ? 1 : 2), y, 1); } if (y === top && row) spot(x, y - 1, 1); }
    for (let y = from; y >= top; y--) { const [x, t] = at(y), tone = row ? (t < 0.2 ? 2 : t < 0.5 ? 3 : 4) : t < 0.45 ? 2 : t < 0.75 ? 3 : 4; spot(x, y, row && t > 0.72 ? 5 : tone); if (t <= 0.86) spot(x + 1, y, Math.max(1, tone - 1)); }
  }
};

/** Flowers, four kinds in a row each: blossoms with their leaves. The heads move with the wind, "sway" pixels to the side. */
const HEAD: Record<string, string[]> = {
  big: ["..00.00..", ".0550550.", ".0555540.", "005515400", "055111550", "045515540", ".0554450.", ".0440440.", "..00.00.."],
  daisy: [".000.", "05550", "05154", "04550", ".000."], tulip: ["0.0.0", "05054", "05544", "05440", ".000."], bell: [".00.", "0550", "0440", ".00."],
};
const LEAFY = [[".00....00....00.", "0430..0430..0340", ".0432.0320.2340.", "..04320320.2320.", "...033232323200.", "....0011222100.."], ["......0.....00..", "00...040...0430.", "0430.0430.0430..", ".0432.0320320...", "..033232320.....", "...00111100....."]];
const bloom = (e: Easel, ox: number, oy: number, kind: number, sway: number) => {
  const head = (name: string, x: number, y: number, by = sway) => e.rows(HEAD[name].map((r) => r), ox + x + by, oy + y), stem = (x: number, y: number, to: number) => { for (let j = y; j < to; j++) e.px(ox + x, oy + j, 1); };
  if (kind === 0) { e.rows(LEAFY[0], ox, oy + 10); head("big", 0, 4); head("big", 7, 0); }
  else if (kind === 1) { e.rows(LEAFY[1], ox, oy + 10); stem(4, 8, 12); stem(11, 6, 12); stem(8, 12, 14); head("daisy", 1, 4); head("daisy", 9, 1); head("daisy", 7, 8, 0); }
  else if (kind === 2) { e.rows(LEAFY[1], ox, oy + 10); stem(3, 7, 12); stem(8, 5, 12); stem(13, 8, 12); head("tulip", 1, 3); head("tulip", 6, 0); head("tulip", 11, 4); }
  else { e.rows(LEAFY[0], ox, oy + 10); stem(4, 2, 12); stem(11, 4, 12); for (const [x, y] of [[2, 1], [1, 4], [4, 4], [2, 7], [10, 3], [8, 6], [11, 6], [10, 9]]) head("bell", x, y, y > 5 ? 0 : sway); }
};

/** Stones piled on each other: each is x, y and how far it reaches to the side and up. The first ones lie in front. */
export type Lump = readonly [x: number, y: number, rx: number, ry: number];
export const pile = (e: Easel, w: number, h: number, lumps: readonly Lump[], ground = true) => {
  const last = Math.max(...lumps.map(([, y, , ry]) => y + ry)), all = lumps.reduce((n, [x, , rx]) => [Math.min(n[0], x - rx), Math.max(n[1], x + rx)], [1e9, 0]), mid = (all[0] + all[1]) / 2, half = (all[1] - all[0]) / 2;
  if (ground) for (let x = 0; x < w; x++) for (let y = Math.floor(last - 4); y < h; y++) { const r = Math.hypot((x + 0.5 - mid - 2) / (half + 1.5), (y + 0.5 - last + 1) / 3.6); if (r < 1 && (r < 0.8 || (x + y) % 2)) e.px(x, y, 1); }
  const own = (x: number, y: number) => lumps.findIndex(([cx, cy, rx, ry], i) => { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, turn = Math.atan2(v, u); return Math.abs(u) ** 2.5 + Math.abs(v) ** 2.5 < 1 - (noise(Math.round(turn * 2.2) + 9, i) > 0.6 ? 0.22 : 0); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = own(x, y); if (i < 0) continue; const [cx, cy, rx, ry] = lumps[i], u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, bend = (noise(i, 4) - 0.5) * 0.4;
    const beside = [own(x - 1, y), own(x + 1, y), own(x, y - 1), own(x, y + 1)]; if (beside.includes(-1)) { e.px(x, y, 0); continue; } if (beside.some((n) => n !== i && n < i)) { e.px(x, y, 1); continue; }
    const top = v < -0.18 - u * 0.35 + bend, left = u < 0.1 + v * 0.25 + bend, line = Math.abs(v + 0.18 + u * 0.35 - bend) < 0.6 / ry;
    e.px(x, y, keep(top ? (u < 0 ? 5 : 4) : line ? 5 : left ? 3 : v > 0.45 ? 1 : 2));
  }
};

export const FLORA: Record<string, Piece> = {
  spruce: [34, 50, (e) => { foot(e, 17, 43.5, 15.5, 6, 7); grown(e, 34, 44, fir(34, 8, 4.7, [4.5, 8.5, 11.5, 13.8, 15.4, 16.2, 15.6], 5.4)); }],
  slim: [22, 42, (e) => { foot(e, 11, 36.5, 9, 4.5, 5); grown(e, 22, 37, fir(22, 7, 4.5, [3.6, 6, 7.6, 8.8, 9.6, 9.2], 4.6)); }],
  round: [40, 48, (e) => { foot(e, 20, 41.5, 16, 6, 7); grown(e, 40, 42, crown([[20, 9.5, 9.5], [10.5, 17.5, 8.6], [29.5, 17.5, 8.6], [20, 20, 9.4], [7.6, 26.5, 7.2], [32.4, 26.5, 7.2], [20, 29.5, 9], [12.5, 32, 7], [27.5, 32, 7]], 42), 0.4); }],
  shrub: [20, 18, (e) => { e.shape((x, y) => (y > 13 && Math.hypot((x - 9.5) / 9.5, (y - 14.5) / 3) < 1 ? 1 : null), false); grown(e, 20, 16, crown([[10, 6, 5.6], [5.4, 9.6, 5], [14.6, 9.6, 5], [10, 11, 5]], 20), 0.4); }],
  stoneL: [40, 32, (e) => pile(e, 40, 32, [[9, 23, 7.5, 6], [30, 23.5, 7, 5.5], [19.5, 21, 8.5, 8], [13, 13, 8, 9], [26, 14, 8, 8.5], [19, 8.5, 7, 7.5]])],
  stoneM: [26, 24, (e) => pile(e, 26, 24, [[7.5, 16.5, 5.5, 5], [17, 15.5, 6.5, 6], [11.5, 9, 7, 7.5]])],
  stoneS: [18, 15, (e) => pile(e, 18, 15, [[12, 9, 4, 3.5], [6.5, 7, 5, 5.5]])],
  flower: [80, 64, (e) => { for (let kind = 0; kind < 4; kind++) for (let i = 0; i < 5; i++) bloom(e, i * 16, kind * 16, kind, [0, 0, 1, 1, 0][i]); }],
  tall: [192, 18, (e) => { for (let kind = 0; kind < 4; kind++) for (let wind = 0; wind < 3; wind++) tuft(e, kind * 48 + wind * 16, kind, wind - 1); }],
};

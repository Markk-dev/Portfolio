// The homes, lived in and a little overgrown. The parts that lights and decorations hang on (windows, doors, eaves) keep
// their places, so everything else in the town finds them where it always did.
import { noise, type Easel, type Shape } from "./brush";
import { sprout } from "./flora";

/** Copies a part of the original sheet. */
type Old = (x: number, y: number, w: number, h: number, dx: number, dy: number) => void;
type Home = readonly [w: number, h: number, by: (e: Easel, old: Old) => void];

/** A roof of rounded shingles that flares at the eaves. "half" gives half its width at a height from 0 (ridge) to 1 (eaves). */
const roof = (e: Easel, cx: number, top: number, foot: number, half: (t: number) => number, dark = 0) => {
  const shape: Shape = (x, y) => {
    const t = (y - top) / (foot - top), u = (x + 0.5 - cx) / half(t); if (t < 0 || t > 1 || Math.abs(u) > 1) return null;
    const row = Math.floor((y - top) / 6), r = (y - top) % 6, k = (x - cx + 200 + (row % 2) * 4) % 8, tile = Math.floor((x - cx + 200 + (row % 2) * 4) / 8), base = 4.1 - (u + 1) * 0.95 - dark + (noise(tile, row) - 0.5) * 0.9;
    const drop = 5 - (k < 1 || k > 6 ? 1.6 : 0); return r >= drop ? base - 1.7 : k === 0 && r > 1 ? base - 1.2 : r === 0 ? base - 0.7 : base;
  };
  e.shape((x, y) => { const v = shape(x, y); return v === null ? null : Math.max(1, Math.min(5, v)); });
};
/** The lit board along the bottom of a roof, and the shade it throws on the wall. */
const eaves = (e: Easel, l: number, r: number, y: number, wl: number, wr: number) => { e.px(l, y, 0, r - l, 4); e.px(l + 1, y + 1, 5, r - l - 2, 1); e.px(l + 1, y + 2, 3, r - l - 2, 1); e.px(wl + 1, y + 4, 1, wr - wl - 2, 1); for (let x = wl + 1; x < wr - 1; x++) if (x % 2) e.px(x, y + 5, 2); };
const pane = (e: Easel, x: number, y: number, w: number, h: number, bars = true) => {
  e.px(x - 2, y - 2, 0, w + 4, h + 4); e.px(x - 1, y - 1, 5, w + 2, h + 2); e.px(x, y, 3, w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 9 < 3) e.px(x + i, y + j, 4); if (bars) { e.px(x + (w >> 1), y, 0, 1, h); e.px(x, y + (h >> 1), 0, w, 1); }
};
/** A door with a round top. */
const door = (e: Easel, x: number, y: number, w: number, h: number) => {
  const arch = (px: number, py: number, m: number) => { const u = (px + 0.5 - (x + w / 2)) / (w / 2 + m), top = y - m + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 7; return Math.abs(u) <= 1 && py >= top && py < y + h; };
  e.shape((px, py) => (arch(px, py, 2) ? 4 : null)); e.shape((px, py) => (arch(px, py, 0) ? ((px - x) % 5 === 4 ? 0 : px < x + w / 2 ? 2 : 1) : null)); e.px(x + w - 5, y + Math.round(h * 0.58), 5, 2, 2); e.px(x - 3, y + h - 1, 0, w + 6, 2); e.px(x - 2, y + h - 1, 3, w + 4, 1);
};
/** Rough stones along the foot of a wall. */
const stones = (e: Easel, l: number, r: number, y: number, h: number) => { e.px(l, y, 0, r - l, h); let x = l + 1, i = 0; while (x < r - 1) { const w = Math.min(r - 1 - x, 5 + Math.floor(noise(i, l) * 5)); e.px(x, y + 1, 1 + Math.floor(noise(i, 4) * 3), w - 1, h - 2); e.px(x, y + 1, 3, w - 2, 1); x += w; i++; } };

export const HOMES: Record<string, Home> = {
  houseA: [80, 92, (e) => {
    e.px(57, 0, 0, 12, 22); e.px(58, 3, 3, 10, 18); for (let y = 4; y < 20; y += 4) { e.px(58, y + 2, 1, 10, 1); e.px(58 + ((y / 4) % 2 ? 3 : 7), y - 1, 1, 1, 3); } e.px(56, 0, 0, 14, 4); e.px(57, 1, 4, 12, 2); // the chimney
    e.px(5, 48, 0, 70, 44); e.px(6, 48, 4, 68, 43); for (let y = 50; y < 84; y++) for (let x = 6; x < 74; x++) if (y % 6 === 3) e.px(x, y, 3); else if (x > 48 && (x + y) % 4 === 0) e.px(x, y, 3);
    for (const x of [5, 71]) { e.px(x, 48, 0, 4, 38); e.px(x + 1, 48, 2, 2, 38); } stones(e, 5, 75, 83, 9);
    roof(e, 40, 8, 47, (t) => 25 + t * 11 + t ** 5 * 4.5); eaves(e, 0, 80, 46, 5, 75); e.px(14, 6, 0, 52, 4); e.px(15, 7, 5, 50, 1); e.px(15, 8, 3, 50, 1);
    // a gable over the door
    e.shape((x, y) => (y < 20 || y > 48 || Math.abs(x + 0.5 - 40) > (y - 17) * 0.62 + 1 ? null : y % 5 === 2 ? 3 : 4)); for (const s of [-1, 1]) for (let y = 16; y < 50; y++) { const x = Math.round(40 + s * ((y - 17) * 0.66 + 2)) - 2; e.px(x, y, 0, 5, 1); e.px(x + 1, y, s < 0 ? 5 : 3, 3, 1); } e.px(38, 14, 0, 4, 3); e.px(39, 15, 5, 2, 1);
    e.shape((x, y) => (Math.hypot(x + 0.5 - 40, y + 0.5 - 36) < 5.6 ? 4 : null)); e.shape((x, y) => (Math.hypot(x + 0.5 - 40, y + 0.5 - 36) < 4 ? ((x + y) % 7 < 3 ? 5 : 3) : null)); e.px(39, 33, 0, 1, 7); e.px(37, 36, 0, 6, 1); e.px(19, 48, 0, 42, 2);
    for (const x of [11, 56]) { pane(e, x, 59, 13, 11); e.px(x - 3, 73, 0, 19, 5); e.px(x - 2, 74, 2, 17, 3); sprout(e, [[x, 72, 2.6], [x + 5, 71.4, 2.9], [x + 10, 72, 2.6], [x + 13.5, 72, 2.4]], 3.6); for (const f of [0, 5, 11]) e.px(x + f, 70, 5, 2, 2); }
    door(e, 32, 61, 16, 29);
    sprout(e, [[75, 39, 4], [71, 44, 4.4], [77, 46, 4.2], [74, 51, 4.6], [77, 57, 3.8], [73.5, 60, 3.4], [76.5, 65, 3.4], [75, 70, 2.8]], 3.7); // ivy
    sprout(e, [[7, 82, 5.6], [14, 86, 4.8], [4, 87, 4.6], [10, 88, 4.4]]); sprout(e, [[70, 84, 5.4], [64, 88, 4], [75.5, 87.5, 4.4], [70, 89, 4]]);
  }],
  houseB: [80, 92, (e, old) => {
    e.shape((x, y) => (Math.hypot((x - 19) / 7.6, (y - 9.5) / 5.8) < 1 ? 5 - Math.hypot(x - 16, y - 7) * 0.22 : null)); e.px(18, 9, 0, 3, 1); e.px(18, 14, 0, 3, 5); // the dish and the antenna
    e.px(60, 1, 0, 1, 16); e.px(54, 4, 0, 13, 1); e.px(56, 8, 0, 9, 1); e.px(54, 2, 0, 1, 5); e.px(66, 2, 0, 1, 5);
    e.px(4, 48, 0, 72, 44); e.px(5, 48, 3, 70, 43); for (let x = 5; x < 75; x += 6) { e.px(x, 50, 2, 1, 33); if (x > 38) for (let y = 51; y < 83; y += 2) e.px(x + 2 + (y % 4 ? 1 : 0), y, 2); } for (const x of [4, 72]) { e.px(x, 48, 0, 4, 38); e.px(x + 1, 48, 1, 2, 38); } stones(e, 4, 76, 84, 8);
    roof(e, 40, 16, 47, (t) => 33 + t * 5 + t ** 6 * 2.5, 1.1); eaves(e, 0, 80, 46, 4, 76); e.px(6, 14, 0, 68, 4); e.px(7, 15, 4, 66, 1); e.px(7, 16, 2, 66, 1);
    pane(e, 10, 58, 22, 13); e.px(7, 74, 0, 28, 3); e.px(8, 75, 4, 26, 1); pane(e, 64, 62, 6, 10, false); door(e, 42, 62, 16, 28); old(111, 49, 34, 9, 31, 49);
    sprout(e, [[5, 40, 4], [9, 44, 4.2], [4, 47, 4.2], [6, 53, 4], [3.6, 59, 3.4], [6, 64, 3.2], [4, 69, 2.8]], 3.5);
    sprout(e, [[70, 82, 5.8], [63, 87, 4.4], [75.5, 87, 4.4], [69, 88.5, 4.4]]); sprout(e, [[7, 86, 4.6], [13, 88.5, 3.6], [24, 88.8, 3.4]]);
  }],
  cafe: [80, 84, (e, old) => { old(160, 0, 80, 84, 0, 0); sprout(e, [[7, 74, 5.6], [14, 79, 4.4], [3.8, 80, 4]]); sprout(e, [[73, 76, 5], [66, 80, 3.8]]); sprout(e, [[76, 6, 3.8], [73, 10, 4], [77, 14, 3.8], [75, 20, 3.4], [77, 26, 3]], 3.5); }],
  lab: [80, 66, (e, old) => { old(240, 0, 80, 66, 0, 0); sprout(e, [[6, 57, 5.2], [12.5, 61.5, 4]]); sprout(e, [[70, 60, 4.6], [76, 62, 3.6]]); sprout(e, [[4, 14, 4], [8, 18, 3.8], [4, 22, 3.8], [6, 28, 3.4], [4, 34, 3]], 3.5); }],
  hut: [56, 60, (e) => {
    e.px(40, 2, 0, 8, 14); e.px(41, 4, 3, 6, 12); e.px(39, 2, 0, 10, 3); e.px(40, 3, 4, 8, 1);
    e.px(5, 30, 0, 46, 30); for (let y = 31; y < 54; y++) for (let x = 6; x < 50; x++) e.px(x, y, y % 5 === 4 ? 1 : y % 5 === 0 ? 4 : x > 32 ? 2 : 3); for (let y = 33; y < 54; y += 5) for (const x of [4, 50]) { e.px(x - 1, y - 1, 0, 4, 4); e.px(x, y, 4, 2, 2); } // logs
    stones(e, 5, 51, 54, 6); roof(e, 28, 6, 29, (t) => 17 + t * 8 + t ** 5 * 3, 0.4); eaves(e, 0, 56, 28, 5, 51); e.px(10, 4, 0, 36, 4); e.px(11, 5, 5, 34, 1); e.px(11, 6, 3, 34, 1);
    pane(e, 11, 38, 9, 8); door(e, 28, 38, 13, 20);
    sprout(e, [[7, 52, 5], [13, 56, 3.8], [3.8, 56.5, 3.6]]); sprout(e, [[51, 28, 3.8], [47, 32, 4], [52, 35, 3.8], [50, 41, 3.4], [52, 46, 3]], 3.5); sprout(e, [[49, 56, 4]]);
  }],
};

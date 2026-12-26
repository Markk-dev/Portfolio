// The pieces that came with the beach, the lookout and the camp. Drawn in code and added below the sprite sheet,
// so the rest of the town can treat them like any other piece.
import { ball, paint, type Easel } from "./brush";
import { FLORA, pile } from "./flora";
import { BUILDING_NAMES, HOMES } from "./homes";

type Box = readonly [number, number, number, number];
type Piece = readonly [w: number, h: number, by: (e: Easel, old: (x: number, y: number, w: number, h: number, dx: number, dy: number) => void) => void];

const PIECES: Record<string, Piece> = {
  ...HOMES, ...FLORA, // these take the place of the ones in the sheet
  rail: [16, 18, (e) => {
    for (let x = 0; x < 16; x++) if (x % 8 > 1) e.px(x, 16, 1, 1, 2);
    for (const y of [5, 10]) { e.px(0, y, 0, 16, 4); e.px(0, y + 1, 4, 16, 1); e.px(0, y + 2, 2, 16, 1); }
    for (const x of [1, 9]) { e.px(x, 1, 0, 6, 16); e.px(x + 1, 0, 0, 4, 1); e.px(x + 1, 1, 5, 4, 3); e.px(x + 1, 4, 4, 2, 12); e.px(x + 3, 4, 3, 1, 12); e.px(x + 4, 3, 2, 1, 13); e.px(x + 1, 4, 3, 4, 1); }
  }],
  viewer: [16, 24, (e) => { e.px(6, 11, 0, 4, 12); e.px(7, 11, 3, 2, 11); e.px(3, 21, 0, 10, 3); e.px(4, 22, 2, 8, 1); e.px(1, 1, 0, 14, 11); e.px(2, 2, 3, 12, 9); e.px(2, 2, 5, 12, 1); for (const x of [3, 9]) { e.px(x, 4, 0, 4, 5); e.px(x + 1, 5, 2, 2, 3); e.px(x + 1, 5, 5); } }],
  searock: [36, 27, (e) => pile(e, 36, 27, [[27, 20, 7, 6], [8, 21, 6, 5], [17, 13, 10, 12]], false)],
  parasol: [42, 46, (e) => {
    e.shape((x, y) => (Math.abs(x - 20.5) < 2 && y > 24 && y < 45 ? (x < 21 ? 4 : 2) : null));
    e.shape((x, y) => { const u = (x + 0.5 - 21) / 20.5, v = (y + 0.5 - 16) / 15.5, r = Math.hypot(u, v), a = ((Math.atan2(v, u) / (Math.PI * 2)) * 10 + 10.5) % 10; return r > 1 - Math.abs(Math.sin(a * Math.PI)) * -0.0 - (Math.abs((a % 1) - 0.5) > 0.4 && r > 0.94 ? 0.06 : 0) ? null : Math.floor(a) % 2 ? (v > 0.35 ? 2 : 3) : v > 0.35 ? 4 : 5; });
    e.px(19, 13, 0, 4, 4); e.px(20, 14, 5, 2, 2);
  }],
  boat: [66, 30, (e) => { // a bangka with its outriggers
    for (const x of [20, 43]) { e.px(x, 9, 0, 3, 17); e.px(x + 1, 10, 3, 1, 15); }
    e.shape((x, y) => { const u = (x - 32.5) / 32, deck = 9 - Math.abs(u) ** 5 * 9, keel = 20 - Math.abs(u) ** 2.4 * 12; return y < deck || y > keel ? null : y < deck + 2.5 ? 5 : y < deck + 5 ? 1 : y > keel - 3 ? 2 : 4; });
    e.shape((x, y) => (y > 7 && y < 11 && Math.abs(x - 32) < 21 ? 1 : null)); for (const x of [20, 43]) e.px(x, 8, 4, 3, 3);
    e.px(6, 25, 0, 54, 4); e.px(7, 26, 4, 52, 1); e.px(7, 27, 3, 52, 1); for (let x = 14; x < 58; x += 9) e.px(x, 26, 1, 1, 2);
  }],
  tent: [52, 46, (e) => {
    const wide = (y: number) => 2 + (y - 3) * 0.56;
    e.shape((x, y) => (y < 3 || y > 43 || Math.abs(x - 25.5) > wide(y) ? null : x < 25.5 - wide(y) * 0.45 ? 5 : x < 25.5 ? 4 : x < 25.5 + wide(y) * 0.5 ? 3 : 2));
    e.shape((x, y) => (y < 19 || y > 43 || Math.abs(x - 25.5) > (y - 18) * 0.36 ? null : 1)); e.shape((x, y) => (y < 22 || y > 43 || x < 25.5 + (y - 22) * 0.16 || x - 25.5 > (y - 18) * 0.36 ? null : 4));
    e.px(25, 0, 0, 2, 20); for (const x of [0, 48]) e.px(x, 41, 0, 3, 4);
  }],
  fire: [18, 12, (e) => { for (const [x, y] of [[1, 6], [4, 8], [8, 9], [12, 8], [14, 6]]) { e.px(x - 1, y - 1, 0, 5, 4); e.px(x, y, 3, 3, 2); e.px(x, y, 5, 2, 1); } e.px(4, 4, 0, 10, 4); e.px(5, 5, 2, 8, 1); e.px(5, 6, 1, 8, 1); }],
  palm: [58, 66, (e) => {
    const lean = (y: number) => 29 + Math.sin(((64 - y) / 44) * 1.7) * 5 - 2; // the trunk bends a little
    e.shape((x, y) => (y > 19 && y < 65 && Math.abs(x - lean(y)) < 2.6 + (y > 60 ? 1.2 : 0) ? (y % 5 === 0 ? 1 : x < lean(y) ? 4 : 2) : null));
    const cx = Math.round(lean(20)), cy = 20, leaf = (dir: number, long: number, lift: number, fall: number, tone: number) => {
      const top = (i: number) => { const t = i / long; return Math.round(cy - Math.sin(t * Math.PI * 0.62) * lift + t * t * fall); };
      for (const line of [true, false]) for (let i = 0; i <= long; i++) { const t = i / long, deep = Math.max(1, Math.round((1 - t) * 3 + (i % 3 ? 3 : 1) * Math.min(1, (1 - t) * 3))), x = cx + dir * i, y = top(i); if (line) e.px(x - 1, y - 1, 0, 3, deep + 2); else { e.px(x, y, tone, 1, deep); e.px(x, y, Math.min(5, tone + 1)); } }
    };
    leaf(-1, 17, 17, 4, 2); leaf(1, 17, 17, 4, 1); leaf(-1, 26, 11, 16, 3); leaf(1, 25, 11, 16, 2); leaf(-1, 19, 3, 21, 3); leaf(1, 19, 3, 21, 2); leaf(1, 7, 19, 0, 3); leaf(-1, 8, 2, 14, 2);
    for (const [x, y] of [[-4, 3], [1, 4], [-1, 0]]) e.shape(ball(cx + x + 1, cy + y + 1, 3, 3, 2.4));
  }],
};

/** Where each new piece sits once it is added below a sheet this tall. */
export function places(from: number): Record<string, Box> {
  const out: Record<string, Box> = {}; let x = 0, y = from, row = 0;
  for (const [name, [w, h]] of Object.entries(PIECES)) { if (x + w > 320) { x = 0; y += row + 2; row = 0; } out[name] = [x, y, w, h]; x += w + 2; row = Math.max(row, h); }
  return out;
}
/** The sprite sheet with the new pieces below it. */
export function* extend(tiles: HTMLImageElement, buildings: HTMLImageElement[]): Generator<void, HTMLCanvasElement> {
  const spot = places(tiles.height), c = document.createElement("canvas"); c.width = Math.max(320, tiles.width); c.height = Math.max(...Object.values(spot).map(([, y, , h]) => y + h));
  const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(tiles, 0, 0); for (const [name, [w, h, by]] of Object.entries(PIECES)) {
    const building = BUILDING_NAMES.indexOf(name as (typeof BUILDING_NAMES)[number]);
    if (building >= 0) g.drawImage(buildings[building], spot[name][0], spot[name][1], w, h);
    else g.drawImage(paint(w, h, (e) => by(e, (x, y, ow, oh, dx, dy) => e.c.getContext("2d")!.drawImage(tiles, x, y, ow, oh, dx, dy, ow, oh))), spot[name][0], spot[name][1]);
    yield;
  }
  return c;
}

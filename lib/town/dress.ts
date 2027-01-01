// What the town puts up for a festival. Everything here is drawn in code, in the town's own greys.
import { calmly } from "../calm";
import { at, loadArt, onCard, type Art } from "./art";
import { LEFT, RIGHT, SNOW, festivalOn, newYearBoard, spots, type Festival } from "./calendar";
import { townTime } from "./clock";
import { TONE, ball, heart, noise, paint, soft, star, type Shape } from "./brush";
import { TILE, W, closed, ground, things } from "./map";
import { SNOWMEN, scarf, snowman } from "./snowmen";

type G = CanvasRenderingContext2D;
export type View = { x: number; y: number; w: number; h: number };
type Prop = { x: number; y: number; w: number; h: number; draw: (g: G, now: number) => void }; // x, y is the middle of the foot
type Light = readonly [x: number, y: number, radius: number, strength: number];
export type Outfit = {
  ground: CanvasImageSource; tiles: CanvasImageSource; props: Prop[]; glow: Light[];
  /** Strings between the lamps and along the roofs, over everyone's heads. */
  over: (g: G, now: number, feet: readonly [number, number] | null, view?: View) => void;
  /** What still shines once it is dark. */
  lit: (g: G, now: number, night: number, view?: View) => void;
};

/* ── the small hanging things ── */
const small: Record<string, string[]> = {
  flag: ["0000000", "0aaaaa0", ".0aaa0.", ".0aaa0.", "..0a0..", "...0..."],
  heart: [".00.00.", "0aa0aa0", "0aaaaa0", ".0aaa0.", "..0a0..", "...0..."],
  leaf: ["...0...", "..0a0..", ".0a4a0.", ".0a4a0.", ".0a4a0.", ".0aaa0.", "..0a0..", "...0..."],
  pumpkin: ["...0...", ".00000.", "0a3a3a0", "0a3a3a0", ".00000."],
  egg: ["..00..", ".0aa0.", "0a44a0", "044aa0", "0aaaa0", ".0000."],
  bulb: [".00.", "0aa0", "0aa0", ".00."],
  star: ["...0...", "..0a0..", "000a000", "0aaaaa0", ".0aaa0.", "0a0.0a0", "00...00"],
};
const cut = new Map<string, HTMLCanvasElement>();
/** One of the small hanging things, with "a" filled in the tone asked for. */
const charm = (name: string, tone: number) => { const k = name + tone; let c = cut.get(k); if (!c) { const r = small[name].map((s) => s.replaceAll("a", String(tone))); cut.set(k, (c = paint(r[0].length, r.length, (e) => e.rows(r, 0, 0)))); } return c; };

/* ── the larger pieces ── each is made once, when a festival needs it ── */
const DOTS: [number, number][] = [[21, 15], [15, 20], [27, 21], [20, 25], [11, 31], [23, 32], [32, 33], [17, 37], [28, 39], [8, 47], [15, 50], [24, 48], [34, 49], [38, 54], [5, 55], [29, 55]];
const make: Record<string, () => HTMLCanvasElement> = {
  tree: () => paint(44, 72, (e) => {
    e.shape((x, y) => (Math.abs(x - 21.5) < 3 && y > 56 && y < 64 ? 1 : null));
    e.shape((x, y) => (y > 61 && y < 72 && Math.abs(x - 21.5) < 9 - (y - 62) * 0.25 ? (x < 17 ? 4 : x < 25 ? 3 : 2) : null));
    for (const [top, foot, half] of [[34, 59, 21], [21, 43, 16], [9, 27, 11]]) e.shape((x, y) => { const t = (y - top) / (foot - top), u = Math.abs(x - 21.5) / (1.5 + (half - 1.5) * t); return t < 0 || y > foot - (x % 5 > 1 ? 0 : 2) || u > 1 ? null : 3.1 - (x - 21.5) / half - t * 1.1; });
    for (const [y0, half] of [[20, 7], [35, 11], [51, 16]]) for (let x = -half; x <= half; x++) e.px(22 + x, Math.round(y0 + (1 - (x / half) ** 2) * 4), x % 3 ? 4 : 5);
    for (const [x, y] of DOTS) { e.px(x - 1, y, 0, 4, 2); e.px(x, y - 1, 0, 2, 4); e.px(x, y, 5, 2, 2); }
    e.shape(star(22, 8, 8));
  }),
  parol: () => paint(30, 58, (e) => {
    e.shape((x, y) => (Math.abs(x - 14.5) < 2 && y > 20 ? 3 : null)); e.shape((x, y) => (y > 53 && Math.abs(x - 14.5) < 7 ? 2 : null));
    for (const s of [-1, 1]) e.shape((x, y) => { const c = 14.5 + s * (6 + (y - 22) * 0.12); return y > 21 && y < 38 && Math.abs(x - c) < 2 ? (y % 4 < 2 ? 4 : 2) : null; });
    e.shape(star(15, 15, 15)); for (const [x, y] of [[14, 5], [6, 12], [23, 12], [9, 21], [20, 21]]) e.px(x, y, 1, 2, 2); e.shape(ball(15, 15.5, 4, 4, 4));
  }),
  parolette: () => paint(17, 22, (e) => { for (const s of [-1, 1]) for (let y = 12; y < 21; y++) e.px(8 + s * 4, y, y % 3 ? 4 : 0); e.shape(star(8.5, 8.5, 8.4, 0.48)); e.px(8, 8, 1, 2, 2); }),
  wreath: () => paint(15, 15, (e) => { e.shape((x, y) => { const r = Math.hypot(x - 7, y - 6); return r > 6.4 || r < 2.6 ? null : noise(x, y) > 0.6 ? 3 : 2; }); for (const [x, y] of [[3, 3], [10, 3], [2, 7], [11, 8]]) e.px(x, y, 5); e.rows([".00.00.", "0550550", ".05050.", "050.050", "00...00"], 4, 10); }),
  gifts: () => paint(32, 18, (e) => { const box = (x: number, y: number, w: number, h: number, a: number, b: number) => { e.px(x, y, 0, w, h); e.px(x + 1, y + 1, a, w - 2, h - 2); e.px(x + 1, y + 4, 0, w - 2, 1); e.px(x + Math.floor(w / 2) - 1, y + 1, b, 2, h - 2); e.rows(["00.00", "0" + b + "0" + b + "0", ".000."], x + Math.floor(w / 2) - 2, y - 2); }; box(17, 3, 13, 14, 3, 5); box(1, 6, 12, 11, 4, 1); box(10, 10, 10, 8, 1, 5); }),
  ...Object.fromEntries(Object.keys(SNOWMEN).map((name) => [name, () => snowman(name)])),
  board: () => paint(46, 40, (e) => { for (const x of [5, 37]) { e.px(x, 24, 0, 4, 16); e.px(x + 1, 24, 2, 2, 15); } e.px(0, 7, 0, 46, 21); e.px(1, 8, 4, 44, 19); e.px(3, 10, 0, 40, 15); e.px(4, 11, 1, 38, 13); for (let x = 3; x < 45; x += 6) e.px(x, 8, x % 4 ? 1 : 5, 2, 1); e.shape(star(23, 5, 5.5, 0.5)); }),
  fruits: () => paint(40, 34, (e) => { e.shape((x, y) => (y > 17 && y < 33 && x > 1 && x < 38 ? (y < 21 ? 5 : (x + Math.floor(y / 9)) % 9 < 4 ? 3 : 4) : null)); for (const [x, y, r, b] of [[11, 14, 5, 2], [29, 14, 5, 3], [20, 13, 6, 4], [15, 8, 4.5, 3], [25, 8, 4.5, 2], [20, 5, 4, 4], [6, 17, 3.5, 4], [34, 17, 3.5, 2]] as const) e.shape(ball(x, y, r, r, b)); e.px(20, 0, 0, 1, 2); }),
  bush: () => paint(36, 46, (e) => { e.shape((x, y) => (Math.abs(x - 17.5) < 2 && y > 30 && y < 38 ? 1 : null)); e.shape((x, y) => (y > 34 && y < 46 && Math.abs(x - 17.5) < 9.5 - (y - 35) * 0.3 ? (y < 38 ? 5 : x < 15 ? 4 : x < 23 ? 3 : 2) : null)); e.shape((x, y) => { const v = heart(18, 17, 14.5, 2.6)(x, y); return v === null ? null : v + (noise(x >> 1, y >> 1) > 0.72 ? 0.9 : 0); }); for (const [x, y] of [[10, 10], [24, 9], [17, 17], [26, 18], [11, 20], [19, 26]]) { e.px(x, y - 1, 0, 2, 4); e.px(x - 1, y, 0, 4, 2); e.px(x, y, 5, 2, 2); } }),
  bigegg: () => paint(30, 38, (e) => { const egg: Shape = (x, y) => { const v = (y + 0.5 - 21) / (y < 21 ? 20 : 16), u = (x + 0.5 - 15) / 14; return u * u + v * v > 1 ? null : Math.max(2, Math.min(5, 4.2 - u * 1.3 - v * 0.6)); }; e.shape(egg); for (let x = 1; x < 29; x++) { const z = Math.abs((x % 8) - 4); for (const [y, t] of [[12 + z, 1], [13 + z, 1], [26 - z, 1], [27 - z, 1]]) if (egg(x - 1, y) !== null && egg(x + 1, y) !== null && egg(x, y + 1) !== null) e.px(x, y, t); if (x % 6 === 2) for (const y of [20]) if (egg(x - 1, y) !== null && egg(x + 3, y) !== null) e.px(x, y, 2, 2, 2); } }),
  basket: () => paint(34, 32, (e) => { e.shape((x, y) => { const r = Math.hypot((x - 16.5) / 13, (y - 17) / 16); return y > 17 || r > 1 || r < 0.84 ? null : 3; }); for (const [x, y, b] of [[9, 16, 5], [17, 14, 3], [25, 16, 4], [13, 18, 2], [21, 18, 5]] as const) e.shape(ball(x, y, 4.5, 5.5, b)); e.shape((x, y) => (y > 17 && y < 31 && Math.abs(x - 16.5) < 14.5 - (y - 18) * 0.35 ? (y < 21 ? 4 : (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 3 : 2) : null)); }),
  harvest: () => paint(38, 40, (e) => { for (const [x, y, r, b] of [[19, 9, 5, 4], [12, 14, 5.5, 3], [26, 14, 5.5, 2], [19, 16, 5.5, 4], [7, 21, 5, 4], [31, 21, 5, 3], [14, 22, 5.5, 2], [24, 22, 5.5, 4]] as const) e.shape(ball(x, y, r, r, b)); for (const [x, y] of [[17, 0], [6, 11], [27, 5]]) e.rows([".0.0.", "02020", "02220", ".020."], x, y); e.shape((x, y) => (y > 23 && y < 39 && Math.abs(x - 18.5) < 16.5 - (y - 24) * 0.4 ? (y < 27 ? 4 : (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 3 : 2) : null)); }),
  kiping: () => paint(38, 64, (e) => { e.shape((x, y) => (Math.abs(x - 18.5) < 2 && y > 8 ? 2 : null)); e.shape((x, y) => (y > 59 && Math.abs(x - 18.5) < 8 ? 1 : null)); for (const [y, n, wide] of [[38, 5, 7], [24, 4, 7], [11, 3, 7]]) { e.px(18 - Math.floor((n * wide) / 2), y, 0, n * wide + 1, 2); for (let i = 0; i < n; i++) e.rows(small.leaf.map((r) => r.replaceAll("a", String([5, 3, 4, 2, 5][(i + y) % 5]))), 18 - Math.floor((n * wide) / 2) + i * wide, y + 2); } e.shape(star(19, 6, 6, 0.5)); }),
  pumpkin: () => paint(28, 24, (e) => { e.shape((x, y) => (y < 6 && Math.abs(x - 14 + (5 - y) * 0.3) < 2 ? 1 : null)); for (const [cx, rx] of [[7, 6.5], [21, 6.5], [14, 7]]) e.shape(ball(cx, 14, rx, 9.5, 2.7)); }),
  heap: () => paint(44, 34, (e) => { for (const [ox, oy, s] of [[22, 11, 0.86], [11, 23, 1], [32, 23, 1]]) { e.shape((x, y) => (y > oy - 12 * s && y < oy - 6 * s && Math.abs(x - ox) < 2 ? 1 : null)); for (const [d, rx] of [[-6, 5.5], [6, 5.5], [0, 6.5]]) e.shape(ball(ox + d * s, oy, rx * s, 9 * s, 2.7)); } }),
  candles: () => paint(18, 14, (e) => { for (const [x, y] of [[2, 6], [8, 3], [13, 7]]) { e.px(x - 1, y, 0, 5, 14 - y); e.px(x, y + 1, 5, 2, 12 - y); e.px(x + 2, y + 1, 3, 1, 12 - y); e.px(x + 1, y - 1, 0); } }),
  balloon: () => paint(15, 15, (e) => { e.shape(heart(7.5, 7, 6.2, 3)); e.px(7, 13, 0, 1, 2); }),
};
const made = new Map<string, HTMLCanvasElement>();
const piece = (name: string) => { let c = made.get(name); if (!c) made.set(name, (c = make[name]())); return c; };

/** A face cut into a pumpkin. Bright when a candle burns inside. */
const grin = (g: G, x: number, y: number, tone: number) => { g.fillStyle = TONE[tone]; for (const [dx, dy, w] of [[-5, -2, 1], [-6, -1, 3], [-6, 0, 3], [4, -2, 1], [3, -1, 3], [3, 0, 3], [-6, 3, 12], [-5, 4, 3], [-1, 4, 2], [2, 4, 3], [-4, 5, 8]]) g.fillRect(x + dx, y + dy, w, 1); };
/** Three pixels wide and five tall, row by row. */
const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001010010010", "111101111101111", "111101111001111"];
const digits = (g: G, text: string, cx: number, y: number) => {
  const wide = [...text].reduce((n, k) => n + (k === ":" ? 4 : 8), -2); let x = Math.round(cx - wide / 2); g.fillStyle = TONE[5];
  for (const k of text) { if (k === ":") { g.fillRect(x, y + 2, 2, 2); g.fillRect(x, y + 6, 2, 2); x += 4; continue; } [...DIGITS[+k]].forEach((on, i) => { if (on === "1") g.fillRect(x + (i % 3) * 2, y + Math.floor(i / 3) * 2, 2, 2); }); x += 8; }
};
/** The Philippine flag on a pole, moving with the wind. */
const flag = (g: G, x: number, y: number, now: number) => {
  g.fillStyle = TONE[0]; g.fillRect(x - 2, y - 58, 4, 58); g.fillRect(x - 6, y - 3, 12, 3); g.fillStyle = TONE[4]; g.fillRect(x - 1, y - 57, 1, 55); g.fillStyle = TONE[5]; g.fillRect(x - 1, y - 60, 2, 2);
  for (let i = 0; i < 32; i++) {
    const dy = Math.round(Math.sin(i * 0.3 - now / 260) * 2 * (i / 32)), top = y - 56 + dy, a = Math.max(0, Math.round(9 - i * 0.62)), fold = Math.cos(i * 0.3 - now / 260) > 0.75 && i > 9;
    g.fillStyle = TONE[0]; g.fillRect(x + 2 + i, top - 1, 1, 20); if (i === 31) continue;
    g.fillStyle = TONE[fold ? 2 : 1]; g.fillRect(x + 2 + i, top, 1, 9); g.fillStyle = TONE[fold ? 4 : 3]; g.fillRect(x + 2 + i, top + 9, 1, 9);
    if (a) { g.fillStyle = TONE[5]; g.fillRect(x + 2 + i, top + 9 - a, 1, a * 2); }
    if (i > 2 && i < 7) { g.fillStyle = TONE[2]; g.fillRect(x + 2 + i, top + (i === 3 || i === 6 ? 8 : 7), 1, i === 3 || i === 6 ? 2 : 4); }
  }
};

/* ── where it hangs ── */
type Line = { from: [number, number]; to: [number, number]; sag: number };
const roof = (art: string, y: number, l: number, r: number): Line[] => things.filter((t) => t.art === art).map((t) => { const top = (t.y + t.h) * TILE - at[art][3]; return { from: [t.x * TILE + l, top + y], to: [t.x * TILE + r, top + y], sag: 2 }; });
/** Only the house where I live dresses its roof. At Pahiyas the one across the street joins in, because that is the whole point of Pahiyas. */
const EAVES = (all: boolean) => [...roof("houseA", 49, 2, 78), ...(all ? [...roof("houseB", 49, 2, 29), ...roof("houseB", 49, 67, 79)] : [])];
const lampTop = (x: number, y: number): [number, number] => [x * TILE + 8, (y + 1) * TILE - 30];
const ACROSS: Line = { from: lampTop(24, 23), to: lampTop(34, 23), sag: 6 };
/** Letters for the line over the square, five tall. */
const LETTERS: Record<string, string[]> = Object.fromEntries("A:.1.,1.1,111,1.1,1.1 C:111,1..,1..,1..,111 E:111,1..,11.,1..,111 G:111,1..,1.1,1.1,111 H:1.1,1.1,111,1.1,1.1 I:111,.1.,.1.,.1.,111 K:1.1,1.1,11.,1.1,1.1 L:1..,1..,1..,1..,111 M:1...1,11.11,1.1.1,1...1,1...1 N:1..1,11.1,1.11,1..1,1..1 O:111,1.1,1.1,1.1,111 P:111,1.1,111,1..,1.. R:11.,1.1,11.,1.1,1.1 S:111,1..,111,..1,111 T:111,.1.,.1.,.1.,.1. V:1.1,1.1,1.1,1.1,.1. W:1...1,1...1,1.1.1,11.11,1...1 Y:1.1,1.1,.1.,.1.,.1.".split(" ").map((s) => [s[0], s.slice(2).split(",")]));
const DOOR: Record<string, [number, number]> = { houseA: [40, 72], houseB: [50, 72], cafe: [46, 66], lab: [40, 47] };
const doors = () => things.filter((t) => DOOR[t.art]).map((t) => ({ art: t.art, x: t.x * TILE + DOOR[t.art][0], y: (t.y + t.h) * TILE - at[t.art][3] + DOOR[t.art][1], foot: (t.y + t.h) * TILE }));
/** The points along a hanging string, one every "gap" pixels. */
const along = ({ from: [ax, ay], to: [bx, by], sag }: Line, gap: number) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap)); return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return [Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t + Math.sin(t * Math.PI) * sag)] as const; }); };
const rope = (g: G, l: Line) => { g.fillStyle = TONE[0]; for (const [x, y] of along(l, 1)) g.fillRect(x, y, 1, 1); };


type Wear = { says: string; charm: string; tones: number[]; gap: number; door?: string };
const wear: Record<Festival, Wear> = {
  christmas: { says: "MERRY CHRISTMAS", charm: "bulb", tones: [5, 3, 5, 2], gap: 8, door: "wreath" },
  newyear: { says: "HAPPY NEW YEAR", charm: "star", tones: [5, 3], gap: 13 },
  valentine: { says: "HAPPY VALENTINES", charm: "heart", tones: [5, 3], gap: 13, door: "balloon" },
  easter: { says: "HAPPY EASTER", charm: "egg", tones: [5, 3, 1], gap: 13 },
  pahiyas: { says: "PAHIYAS", charm: "leaf", tones: [5, 3, 4, 2], gap: 7 },
  independence: { says: "KALAYAAN", charm: "flag", tones: [1, 5, 3], gap: 10 },
  halloween: { says: "HALLOWEEN", charm: "pumpkin", tones: [3, 2], gap: 16, door: "pumpkins" },
};

/** Snow on whatever faces the sky: rooftops, treetops, lamps and signs. */
function* snowy(art: Art): Generator<void, HTMLCanvasElement> {
  const c = document.createElement("canvas"); c.width = art.raw.tiles.width; c.height = art.raw.tiles.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(art.raw.tiles, 0, 0);
  const deep: Record<string, number> = { tent: 14, crag: 16, viewer: 3, rail: 3, houseA: 48, houseB: 48, cafe: 6, lab: 14, truck: 7, spruce: 26, round: 20, slim: 20, shrub: 8, hut: 28,  lamp: 4, rock: 9, stump: 6, bench: 5, fence: 4, sign: 4, mailbox: 4, flower: 0 };
  for (const [name, most] of Object.entries(deep)) if (at[name] && most) {
    const [bx, by, w, h] = at[name], p = g.getImageData(bx, by, w, h), roofed = name.startsWith("house");
    for (let x = 0; x < w; x++) {
      let top = 0; while (top < h && !p.data[(top * w + x) * 4 + 3]) top++;
      const drift = 2 + Math.round(soft(x + bx, 7, 5) * (most > 12 ? 5 : 1.6));
      for (let y = top + 1; y < Math.min(h, most); y++) {
        const i = (y * w + x) * 4, n = p.data[i]; if (!p.data[i + 3] || n < 60) continue;
        const cap = y <= top + drift, patch = roofed ? soft(x + bx, y * 1.6, 11) > 0.5 : most > 12 && n > 170 && soft(x + bx, y, 6) > 0.3;
        if (cap || patch) { const v = y === top + drift && most > 12 ? 200 : 232 - (roofed && y % 6 === 4 ? 24 : 0); p.data.set([v, v, v + 4], i); }
      }
    }
    g.putImageData(p, bx, by);
    yield;
  }
  return onCard(c);
}
/** One even cover of snow on the grass, with the paths swept. Only here and there does the grass still show. */
function* drifts(src: HTMLCanvasElement): Generator<void, HTMLCanvasElement> {
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(src, 0, 0);
  const p = g.getImageData(0, 0, c.width, c.height), w = c.width, lies = (x: number, y: number) => soft(x, y, 64) * 0.86 + soft(x + 50, y + 9, 15) * 0.14 > 0.2;
  for (let y = 0; y < c.height; y++, yield) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, n = p.data[i], kind = ground[Math.floor(y / TILE)][Math.floor(x / TILE)];
    if (n === 214 || n === 209) { if (kind !== "s") p.data.set([n - 20, n - 20, n - 15], i); }
    else if (!",sb=".includes(kind) && (n === 182 || n === 176)) { if (lies(x, y)) { const v = lies(x, y + 2) ? (n === 176 ? 218 : 222) : 200; p.data.set([v, v, v + 5], i); } else if (lies(x, y - 1)) p.data.set([150, 150, 156], i); }
  }
  g.putImageData(p, 0, 0); yield; return onCard(c);
}
let snow: { ground: HTMLCanvasElement; tiles: HTMLCanvasElement } | null = null;
/** The town under snow. It is painted once. */
function* winter(art: Art) { snow ??= { ground: yield* drifts(art.raw.ground), tiles: yield* snowy(art) }; return snow; }
const atOnce = <T,>(work: Generator<void, T>): T => { for (;;) { const r = work.next(); if (r.done) return r.value; } };

/** Loads the town, and in the Christmas season its snow as well. None of it holds up the page. */
export async function loadTown(): Promise<Art> {
  const art = await loadArt();
  if (festivalOn(townTime())?.id === "christmas") await calmly(winter(art));
  return art;
}

const none: Omit<Outfit, "ground" | "tiles"> = { props: [], glow: [], over: () => {}, lit: () => {} };
const kept = new Map<string, Outfit>();
/** Everything the engine needs to draw the town as it looks today. */
export function outfit(art: Art, f: Festival | null, snowmen = false): Outfit {
  closed.clear(); for (const [x, y] of spots(f, snowmen)) closed.add(y * W + x);
  const key = `${f}${snowmen ? " with snowmen" : ""}`; let o = kept.get(key); if (o) return o;
  if (!f) { kept.set(key, (o = { ...none, ground: art.ground, tiles: art.tiles })); return o; }
  const w = wear[f], props: Prop[] = [], glow: Light[] = [];
  const shine: { x: number; y: number; w: number; h: number; draw: (g: G, now: number) => void }[] = [];
  const hang: { x: number; y: number; w: number; h: number; draw: (g: G, now: number) => void }[] = [];
  const visible = (v: View | undefined, x: number, y: number, bw: number, bh: number) =>
    !v || (x < v.x + v.w && y < v.y + v.h && x + bw > v.x && y + bh > v.y);
  const stand = (name: string, x: number, y: number, extra?: (g: G, now: number, top: number) => void) => { const c = piece(name); props.push({ x, y, w: c.width, h: c.height, draw: (g, now) => { const top = Math.round(y - c.height), l = Math.round(x - c.width / 2); g.fillStyle = "rgb(43 43 48 / .28)"; g.fillRect(l + 3, y - 2, c.width - 4, 3); g.drawImage(c, l, top); extra?.(g, now, top); } }); };
  const foot = ([x, y]: readonly [number, number], tiles = 2) => [(x + tiles / 2) * TILE, (y + (tiles > 1 ? 2 : 1)) * TILE - 2] as const;
  const [lx, ly] = foot(LEFT), [rx, ry] = foot(RIGHT);

  // the letters, each on a small cloth of its own that moves with the wind
  const path = along(ACROSS, 1), signs = [...w.says].map((k) => ({ k, wide: k === " " ? 5 : (LETTERS[k]?.[0].length ?? 3) + 4 })), full = signs.reduce((n, s) => n + s.wide + 1, -1); let at0 = Math.round((path.length - full) / 2);
  const cloths = signs.flatMap((s, i) => { const x = at0; at0 += s.wide + 1; if (s.k === " ") return []; const dark = i % 2 === 0, c = paint(s.wide, 11, (e) => { e.px(0, 0, 0, s.wide, 10); e.px(1, 1, dark ? 1 : 5, s.wide - 2, 8); e.px(1, 9, 0, s.wide - 2, 2); e.px(2, 9, dark ? 1 : 5, s.wide - 4, 1); LETTERS[s.k]?.forEach((r, y) => [...r].forEach((on, j) => { if (on === "1") e.px(2 + j, 2 + y, dark ? 5 : 0); })); }); return [{ c, x: path[Math.max(0, Math.min(path.length - 1, x))][0], y: path[Math.max(0, Math.min(path.length - 1, x + (s.wide >> 1)))][1] + 1, i }]; });
  const bannerBox = { x: ACROSS.from[0] - 4, y: ACROSS.from[1] - 4, w: ACROSS.to[0] - ACROSS.from[0] + 8, h: ACROSS.sag + 24 };
  let clear = 1, before = 0; // the letters step aside while you stand behind them
  const say = (g: G, now: number) => { rope(g, ACROSS); for (const { c, x, y, i } of cloths) g.drawImage(c, x, y + (Math.sin(now / 420 - i * 0.7) > 0.55 ? 1 : 0)); };
  const glowing = (g: G, now: number) => { g.globalAlpha = 0.72 * clear; for (const { c, x, y, i } of cloths) g.drawImage(c, x, y + (Math.sin(now / 420 - i * 0.7) > 0.55 ? 1 : 0)); g.globalAlpha = 1; }; glow.push([(ACROSS.from[0] + ACROSS.to[0]) / 2 - 38, ACROSS.from[1] + 12, 46, 0.8], [(ACROSS.from[0] + ACROSS.to[0]) / 2 + 38, ACROSS.from[1] + 12, 46, 0.8]);
  // and what hangs along the eaves
  const lines = EAVES(f === "pahiyas"), bulbs = w.charm === "bulb", beads = lines.flatMap((l, k) => along(l, w.gap).map(([x, y], i) => ({ x, y, tone: w.tones[(i + k) % w.tones.length], i })));
  if (lines.length) {
    const minX = Math.min(...lines.map((l) => l.from[0])) - 8, maxX = Math.max(...lines.map((l) => l.to[0])) + 8;
    const minY = Math.min(...lines.map((l) => l.from[1])) - 4, maxY = Math.max(...lines.map((l) => l.to[1])) + 18;
    hang.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY, draw: (g, now) => { lines.forEach((l) => rope(g, l)); for (const b of beads) { const c = charm(w.charm, b.tone); g.drawImage(c, b.x - (c.width >> 1), b.y + (!bulbs && Math.sin(now / 700 + b.x * 0.06) > 0.6 ? 1 : 0)); } } });
    if (bulbs) shine.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY, draw: (g, now) => { for (const b of beads) { const on = (Math.floor(now / 520) + b.i) % 3; g.fillStyle = on === 0 ? "#ffffff" : on === 1 ? "#dcdce2" : "#8f8f98"; g.fillRect(b.x - 1, b.y + 1, 2, 2); if (on === 0) { g.globalAlpha = 0.34; g.fillRect(b.x - 2, b.y, 4, 4); g.globalAlpha = 1; } } } });
  }
  for (const d of doors()) if (d.art === "houseA") {
    if (w.door === "wreath" || w.door === "balloon") { const c = piece(w.door); props.push({ x: d.x, y: d.foot, w: 16, h: 90, draw: (g) => g.drawImage(c, d.x - 8, d.y - 8) }); }
    if (w.door === "pumpkins") for (const s of [-1, 1]) { const c = piece("pumpkin"), x = d.x + s * 19, y = d.foot + 1; props.push({ x, y, w: 22, h: 24, draw: (g) => { g.drawImage(c, x - 9, y - 16, 19, 16); } }); shine.push({ x: x - 8, y: y - 14, w: 16, h: 14, draw: (g, now) => { g.fillStyle = Math.sin(now / 130 + x) > 0.9 ? TONE[3] : "#ffffff"; g.fillRect(x - 4, y - 9, 2, 2); g.fillRect(x + 2, y - 9, 2, 2); g.fillRect(x - 3, y - 5, 6, 1); } }); glow.push([x, y - 6, 20, 0.8]); }
    if (f === "christmas" && d.art === "houseA") { const c = piece("parolette"), x = d.x, y = d.foot - 58; hang.push({ x: x - 12, y: y - 2, w: 24, h: 26, draw: (g, now) => g.drawImage(c, x - 8 + Math.round(Math.sin(now / 900 + x) * 0.6), y) }); shine.push({ x: x - 12, y: y - 2, w: 24, h: 26, draw: (g, now) => { g.globalAlpha = 0.75 + Math.sin(now / 480 + x) * 0.25; g.drawImage(c, x - 8 + Math.round(Math.sin(now / 900 + x) * 0.6), y); g.globalAlpha = 1; } }); glow.push([x, y + 8, 26, 0.9]); }
  }

  // the square
  if (f === "christmas") {
    stand("tree", lx, ly + 1); stand("gifts", lx + 1, ly + 3); stand("parol", rx, ry);
    if (snowmen) for (const [name, x, y] of SNOW) { const c = piece(name), px = x * TILE + 8, py = (y + 1) * TILE + 2; props.push({ x: px, y: py - 3, w: c.width, h: c.height, draw: (g, now) => { g.drawImage(c, px - (c.width >> 1), py - c.height); if (name === "snowman2") scarf(g, px + 5, py - 35, now); } }); glow.push([px, py - 22, 24, 0.42]); }
    shine.push({ x: lx - 26, y: Math.min(ly - 74, ry - 60), w: rx - lx + 56, h: 80, draw: (g, now) => { const top = ly + 1 - 72, l = lx - 22; DOTS.forEach(([x, y], i) => { const on = (Math.floor(now / 430) + i) % 3; g.fillStyle = on ? "#d8d8de" : "#ffffff"; g.fillRect(l + x, top + y, 2, 2); if (!on) { g.globalAlpha = 0.25; g.fillRect(l + x - 1, top + y - 1, 4, 4); g.globalAlpha = 1; } }); g.globalAlpha = 0.8 + Math.sin(now / 400) * 0.2; g.drawImage(piece("tree"), 12, 0, 20, 17, l + 12, top, 20, 17); g.drawImage(piece("parol"), 0, 0, 30, 32, rx - 15, ry - 58, 30, 32); g.globalAlpha = 1; } });
    glow.push([lx, ly - 34, 60, 1.25], [rx, ry - 42, 44, 1.2]);
  } else if (f === "newyear") {
    const show = (g: G) => digits(g, newYearBoard(townTime()), lx, ly - 27);
    stand("board", lx, ly, show); stand("fruits", rx, ry); shine.push({ x: lx - 24, y: ly - 40, w: 48, h: 24, draw: show }); glow.push([lx, ly - 20, 40, 1], [rx, ry - 12, 30, 0.8]);
  } else if (f === "valentine") {
    stand("bush", lx, ly);
    const c = piece("balloon"), knot = [rx, ry - 6] as const, set = [[-14, -44], [0, -56], [13, -46], [-6, -34], [8, -32]];
    props.push({ x: rx, y: ry, w: 48, h: 74, draw: (g, now) => { g.fillStyle = TONE[0]; g.fillRect(rx - 6, ry - 7, 12, 8); g.fillStyle = TONE[4]; g.fillRect(rx - 5, ry - 6, 10, 6); g.fillStyle = TONE[1]; g.fillRect(rx - 1, ry - 6, 2, 6);
      set.forEach(([dx, dy], i) => { const sway = Math.sin(now / 900 + i * 1.3) * 2, x = Math.round(rx + dx + sway), y = Math.round(ry + dy + Math.sin(now / 1200 + i) * 1.5); g.fillStyle = TONE[0]; for (let k = 0; k <= 14; k++) g.fillRect(Math.round(x + (knot[0] - x) * (k / 14)), Math.round(y + 6 + (knot[1] - y - 6) * (k / 14)), 1, 2); g.drawImage(c, x - 7, y - 7); }); } });
    glow.push([lx, ly - 24, 34, 0.8], [rx, ry - 40, 34, 0.7]);
  } else if (f === "easter") {
    stand("bigegg", lx, ly); stand("basket", rx, ry);
    for (const [i, [x, y]] of [[22, 26], [37, 25], [26, 31], [13, 22], [34, 32], [32, 10], [6, 23], [49, 27]].entries()) if (ground[y][x] === ".") { const c = charm("egg", w.tones[i % 3]); props.push({ x: x * TILE + 8, y: y * TILE + 13, w: 8, h: 8, draw: (g) => g.drawImage(c, x * TILE + 5, y * TILE + 7) }); }
    glow.push([lx, ly - 16, 30, 0.7], [rx, ry - 14, 30, 0.7]);
  } else if (f === "pahiyas") {
    stand("harvest", lx, ly); stand("kiping", rx, ry); glow.push([lx, ly - 16, 34, 0.9], [rx, ry - 30, 40, 0.9]);
  } else if (f === "independence") {
    for (const [x, y] of [[lx - 8, ly], [rx - 6, ry]]) { props.push({ x: x + 14, y, w: 48, h: 62, draw: (g, now) => flag(g, x, y, now) }); glow.push([x + 12, y - 44, 40, 1.1]); }
  } else {
    stand("heap", lx, ly, (g, _, top) => { grin(g, lx, top + 11, 0); grin(g, lx - 11, top + 24, 0); }); stand("pumpkin", rx, ry, (g, _, top) => grin(g, rx, top + 14, 0));
    const flick = (now: number, k: number) => (Math.sin(now / 90 + k) + Math.sin(now / 37 + k) > 1.6 ? 4 : 5);
    shine.push({ x: lx - 26, y: ly - 36, w: rx - lx + 46, h: 40, draw: (g, now) => { grin(g, lx, ly - 34 + 11, flick(now, 1)); grin(g, lx - 11, ly - 34 + 24, flick(now, 3)); grin(g, rx, ry - 24 + 14, flick(now, 5)); } }); glow.push([lx, ly - 14, 42, 1.2], [rx, ry - 10, 32, 1.1]);
    for (const [x, y] of [[27, 23], [33, 28], [36, 28]]) { const c = piece("candles"), px = x * TILE + 8, py = y * TILE + 15; props.push({ x: px, y: py, w: 18, h: 16, draw: (g) => g.drawImage(c, px - 9, py - 14) }); shine.push({ x: px - 10, y: py - 16, w: 20, h: 16, draw: (g, now) => { g.fillStyle = "#ffffff"; for (const [i, [dx, dy]] of [[2, 6], [8, 3], [13, 7]].entries()) { const up = flick(now, i + x) - 2; g.fillRect(px - 9 + dx, py - 14 + dy - up, 2, up); } } }); glow.push([px, py - 10, 24, 1]); }
  }
  o = { props, glow, ...(f === "christmas" ? atOnce(winter(art)) : { ground: art.ground, tiles: art.tiles }),
    over: (g, now, feet, view) => {
      const behind = feet && feet[1] > ACROSS.from[1] && feet[1] < ACROSS.from[1] + 48 && feet[0] > cloths[0].x - 8 && feet[0] < cloths[cloths.length - 1].x + 16; clear += ((behind ? 0.22 : 1) - clear) * Math.min(1, Math.max(0, now - before) / 160); before = now;
      for (const h of hang) if (visible(view, h.x, h.y, h.w, h.h)) h.draw(g, now);
      if (visible(view, bannerBox.x, bannerBox.y, bannerBox.w, bannerBox.h)) { g.globalAlpha = clear; say(g, now); g.globalAlpha = 1; }
    },
    lit: (g, now, night, view) => {
      if (night <= 0.3) return;
      for (const s of shine) if (visible(view, s.x, s.y, s.w, s.h)) s.draw(g, now);
      if (visible(view, bannerBox.x, bannerBox.y, bannerBox.w, bannerBox.h)) glowing(g, now);
    } };
  kept.set(key, o); return o;
}

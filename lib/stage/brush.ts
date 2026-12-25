// Draws the scenes from scenes.ts with the town's own sheets: the people from public/NPC, the Pokémon, the ball and the small signs.
import { DRAWN, at, bitArt } from "../town/art";
import { monsters } from "../town/cast";
import { ROW } from "../town/cats";
import { GREY } from "../town/ground";
import { SHEET, drawn } from "../town/walkers";
import { beat, breathe, sizeOf, step, wayOf } from "./gait";
import { PROPS, type Prop } from "./props";
import type { Brush, Dir } from "./scenes";
import { slim, trim, type Tones } from "./trim";

/** How high the stage is, in its own pixels. */
export const HIGH = 78;
const FRAME = 48; // a Pokémon on followers.png
const WHITE = "#ececef";
const TONE: Readonly<Record<string, number>> = { "#": 43, x: 92, o: 140, "-": 182, ".": 219 };
const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const load = (name: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `/town/${name}.png?v=${DRAWN}`; });
export type Sheets = Awaited<ReturnType<typeof loadSheets>>;
/** The browser already has these if the town was open, and keeps them for it if not. */
export const loadSheets = async () => { const [walkers, followers, pokeball, cats, tiles] = await Promise.all(["walkers", "followers", "pokeball", "cats", "tiles"].map(load)); return { walkers, followers, pokeball, cats, tiles }; };

type Mon = { steps: HTMLCanvasElement[]; still: HTMLCanvasElement[]; poses: HTMLCanvasElement[]; foot: number; feet: number[]; way: ReturnType<typeof wayOf> };
/** Rows of greys as a picture. */
const picture = (t: Tones) => { const c = sheet(t[0].length, t.length), g = c.getContext("2d")!, out = g.createImageData(c.width, c.height); t.forEach((r, y) => r.forEach((k, x) => { if (k < 0) return; const o = (y * c.width + x) * 4; out.data[o] = out.data[o + 1] = k; out.data[o + 2] = k + Math.round(5 - (k - 43) / 176); out.data[o + 3] = 255; })); g.putImageData(out, 0, 0); return c; };
/** The same picture in one color. */
const lit = (c: HTMLCanvasElement, glow: string) => { const l = sheet(c.width, c.height), h = l.getContext("2d")!; h.drawImage(c, 0, 0); h.globalCompositeOperation = "source-in"; h.fillStyle = glow; h.fillRect(0, 0, c.width, c.height); return l; };
/** All pictures of a Pokémon: its steps or wing beats, standing still, and its other poses. Everybody is smaller than in town: those who have not evolved are a bit smaller than people, and final evolutions stand a little above them. Each new pixel takes the tone that fills most of it, so their outline stays whole. */
function prepare(src: HTMLImageElement, n: number): Mon {
  const from = sheet(FRAME * 4, FRAME), f = from.getContext("2d", { willReadFrequently: true })!; f.drawImage(src, (n % 8) * FRAME * 4, Math.floor(n / 8) * FRAME, FRAME * 4, FRAME, 0, 0, FRAME * 4, FRAME);
  const old = f.getImageData(0, 0, FRAME * 4, FRAME).data, way = wayOf(monsters[n].name); let top = FRAME, low = 0, left = FRAME, right = 0;
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) if (old[(y * FRAME * 4 + way.stand * FRAME + x) * 4 + 3]) { top = Math.min(top, y); low = Math.max(low, y); left = Math.min(left, x); right = Math.max(right, x); }
  const size = sizeOf(way, low - top + 1, right - left + 1), k = FRAME / size;
  const all: Tones[] = [0, 1, 2, 3].map((i) => Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
    const votes = new Map<number, number>();
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { const o = (Math.floor((y + (a + 0.5) / 6) * k) * FRAME * 4 + i * FRAME + Math.floor((x + (b + 0.5) / 6) * k)) * 4, tone = old[o + 3] ? old[o] : -1; votes.set(tone, (votes.get(tone) ?? 0) + (tone >= 0 && tone < 60 ? 1.35 : 1)); }
    return [...votes].sort((p, q) => q[1] - p[1])[0][0];
  })));
  const body = all[way.stand], foot = (t: Tones) => t.findLastIndex((r) => r.some((v) => v >= 0)) + 1, wings = way.level ?? way.raised ?? way.puff;
  return { steps: [0, 1, 2, 3].map((m) => picture(wings ? beat(body, all[way.raised?.folded ?? 0], way, m, size / FRAME) : step(body, way, m, size / FRAME))), still: [picture(body), picture(breathe(body, true))], poses: all.map(picture), foot: foot(body), feet: all.map(foot), way };
}

const FACE: [number, number] = [0.3, 0.62], SIDE: Record<Dir, [number, number] | null> = { 0: null, 1: [0, 0.45], 2: [0.55, 1], 3: null }; // where the face is, from 0 to 1
/** The three pictures of someone facing one way, a twentieth smaller than in town: one row and one column less, taken where nobody would miss them. */
function lessen(src: HTMLImageElement, i: number, dir: Dir) {
  const { wide, high, across } = SHEET, from = sheet(wide * 3, high), f = from.getContext("2d", { willReadFrequently: true })!; f.drawImage(src, (i % across) * 3 * wide, (Math.floor(i / across) * 4 + dir) * high, wide * 3, high, 0, 0, wide * 3, high);
  const old = f.getImageData(0, 0, wide * 3, high).data, all: Tones[] = [0, 1, 2].map((n) => Array.from({ length: high }, (_, y) => Array.from({ length: wide }, (_, x) => { const o = (y * wide * 3 + n * wide + x) * 4; return old[o + 3] ? old[o] : -1; })));
  const short = trim(all, 1, FACE), side = SIDE[dir], used = short[1][0].map((_, x) => short[1].some((r) => r[x] >= 0)), mid = Math.floor((used.indexOf(true) + used.lastIndexOf(true)) / 2);
  // from the front both halves stay alike, so there it is the column in the middle
  return (side ? slim(short, 1, side) : short.map((p) => p.map((r) => r.filter((_, x) => x !== mid)))).map(picture);
}

/** A brush for one canvas. "glow" is the color of a Pokémon while it comes out of its ball: light on a dark page, dark on a light one. */
export function brush(g: CanvasRenderingContext2D, art: Sheets, glow: string): Brush {
  const floor = HIGH, mons = new Map<string, Mon>(), folk = new Map<string, HTMLCanvasElement[]>(), lights = new Map<HTMLCanvasElement, HTMLCanvasElement>(), props = new Map<Prop, HTMLCanvasElement>(), number = new Map(monsters.map((m, i) => [m.name, i])), r = Math.round;
  const mon = (name: string) => { let m = mons.get(name); if (!m) mons.set(name, (m = prepare(art.followers, number.get(name) ?? 0))); return m; };
  const person = (from: string, dir: Dir) => { const key = `${from} ${dir}`; let p = folk.get(key); if (!p) folk.set(key, (p = lessen(art.walkers, Math.max(0, drawn.indexOf(from)), dir))); return p; };
  const dot = (x: number, y: number, w = 1, h = 1) => g.fillRect(r(x), r(y), w, h);
  return {
    who(from, x, dir, step, up, alpha) { g.globalAlpha = alpha; g.drawImage(person(from, dir)[step], r(x) - SHEET.wide / 2, floor - SHEET.feet - r(up)); g.globalAlpha = 1; },
    mon(name, x, dir, act, n, up, look) {
      const m = mon(name), at = ((Math.floor(n) % 4) + 4) % 4, high = act === "step" && m.way.hop ? Math.abs(Math.sin((n * Math.PI) / 2)) : 0;
      let c = act === "pose" ? m.poses[at] : act === "still" || m.way.hop ? m.still[(act === "still" ? at % 2 : high < 0.3) ? 1 : 0] : m.steps[at]; if (look.glow) { let l = lights.get(c); if (!l) lights.set(c, (l = lit(c, glow))); c = l; }
      const size = look.size ?? 1, w = r(c.width * size), h = r(c.height * size), foot = act === "pose" ? m.feet[at] : m.foot;
      g.save(); g.globalAlpha = look.alpha ?? 1; g.translate(r(x), floor - r(up + high * (m.way.hop ?? 0))); if (look.tilt) { g.translate(0, -h / 2); g.rotate(look.tilt); g.translate(0, h / 2); } if ((dir === 2) !== Boolean(m.way.right)) g.scale(-1, 1); g.drawImage(c, -(w >> 1), -r(foot * size), w, h); g.restore();
    },
    cat(n, x, dir, act, k, up) { const [row, column] = act === "walk" ? [[ROW.down, ROW.left, ROW.right, ROW.up][dir], k % 4] : act === "wash" ? [ROW.wash, k % 4] : [ROW.sit, k % 26 === 25 ? 3 : 2]; g.drawImage(art.cats, (n * 4 + column) * 32, row * 32, 32, 32, r(x) - 16, floor - 32 - r(up), 32, 32); },
    prop(name, x, up, alpha = 1) { let c = props.get(name); if (!c) props.set(name, (c = picture(PROPS[name].map((line) => [...line].map((k) => TONE[k] ?? -1))))); g.globalAlpha = alpha; g.drawImage(c, r(x) - (c.width >> 1), floor - c.height - r(up)); g.globalAlpha = 1; },
    ball(frame, x, up) { g.drawImage(art.pokeball, frame * 16, 0, 16, 16, r(x) - 5, floor - r(up) - 6, 11, 11); },
    bit(name, x, up, alpha, size = 1) { if (alpha <= 0.02) return; const c = bitArt(name), w = c.width * size, h = c.height * size; g.globalAlpha = Math.min(1, alpha); g.drawImage(c, r(x) - (w >> 1), floor - r(up) - (h >> 1), w, h); g.globalAlpha = 1; },
    sign(name, x, up) { const [sx, sy, w, h] = at[name]; g.drawImage(art.tiles, sx, sy, w, h, r(x) - 7, floor - r(up) - h, w, h); },
    bolt(x, up, seed) {
      const points: [number, number][] = []; for (let y = 0, i = 0; y <= HIGH - up + 6; y += 7, i++) points.push([x + (i % 2 ? 5 : -4) * (seed === 1 ? 1 : -1) + ((i * 7 + seed * 3) % 4), y]);
      for (const [color, wide] of [[GREY[0], 5], [WHITE, 2]] as const) { g.fillStyle = color; for (let i = 1; i < points.length; i++) { const [x0, y0] = points[i - 1], [x1, y1] = points[i]; for (let q = 0; q < 7; q++) dot(x0 + ((x1 - x0) * q) / 7 - wide / 2, y0 + ((y1 - y0) * q) / 7, wide, 2); } }
    },
    beam(from, to, up, wide, bit, t) {
      const a = Math.min(from, to), n = Math.abs(to - from), side = to > from ? 1 : -1; if (n < 2) return;
      for (let i = 0; i < n; i++) { const w = wide + Math.sin(i * 0.5 - side * t * 26) * 1.3, y = floor - up; g.fillStyle = GREY[0]; dot(a + i, y - w / 2 - 1, 1, r(w) + 2); g.fillStyle = GREY[2]; dot(a + i, y - w / 2, 1, r(w)); g.fillStyle = WHITE; dot(a + i, y - w / 4, 1, Math.max(1, r(w / 2))); }
      for (let i = 0; i < 4; i++) { const q = (t * 2.4 + i / 4) % 1, c = bitArt(bit); g.drawImage(c, r(from + (to - from) * q) - (c.width >> 1), r(floor - up + Math.sin(i * 2 + t * 9) * 5) - (c.height >> 1)); }
    },
    ring(x, up, radius, alpha) { if (alpha <= 0.02) return; g.globalAlpha = alpha; for (const [color, more] of [[GREY[0], 1], [WHITE, 0]] as const) { g.fillStyle = color; const n = r(radius * 5); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; dot(x + Math.cos(a) * (radius + more), floor - up + Math.sin(a) * (radius + more) * 0.8, 1, 1); } } g.globalAlpha = 1; },
    snore(x, up, q) { const big = q > 0.45 ? 5 : 4, X = r(x + q * 10 + Math.sin(q * 7) * 2), Y = r(floor - up - q * 16); g.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; for (const [color, o] of [[GREY[0], 1], [WHITE, 0]] as const) { g.fillStyle = color; for (let i = 0; i < big; i++) { for (const [a, b] of [[i, 0], [i, big - 1], [big - 1 - i, i]]) g.fillRect(X + a - o, Y + b - o, 1 + o * 2, 1 + o * 2); } } g.globalAlpha = 1; },
  };
}
/** The color of that light. */
export const glowOn = (light: boolean) => (light ? GREY[2] : WHITE);

// What passes right in front of the camera: out of focus, dark, and moving faster than the town behind it. That difference
// in speed is the parallax. It stays at the sides, so it never gets in the way of whoever you are looking at.
import { at, type Art } from "./art";
import { noise, paint } from "./brush";
import type { Festival } from "./calendar";
import { RIVER, TILE, nudge, things } from "./map";
import { breaking } from "./shore";

type G = CanvasRenderingContext2D;
/** The camera: its corner on the map, how much it sees, and how many real pixels one of the town's pixels takes. */
type Camera = { x: number; y: number; w: number; h: number; scale: number };
const NEAR = 1.7; // how much faster than the ground
const INK = "#17171b", PALE = "#f4f4f6";
const clamp = (n: number) => Math.max(0, Math.min(1, n)), ease = (n: number) => { const q = clamp(n); return q * q * (3 - 2 * q); };

/** A dark copy of a picture whose outline still reads as leaves, only a touch out of focus. */
function blurred(src: CanvasImageSource, [sx, sy, sw, sh]: readonly number[], colour: string): HTMLCanvasElement {
  const pad = 5, half = document.createElement("canvas"); half.width = sw * 2 + pad * 2; half.height = sh * 2 + pad * 2;
  const g = half.getContext("2d")!; g.imageSmoothingEnabled = false; g.drawImage(src, sx, sy, sw, sh, pad, pad, half.width - pad * 2, half.height - pad * 2);
  g.globalCompositeOperation = "source-in"; g.fillStyle = colour; g.fillRect(0, 0, half.width, half.height);
  const c = document.createElement("canvas"); c.width = half.width; c.height = half.height; const f = c.getContext("2d")!;
  for (const [dx, dy, a] of [[0, 0, 0.3], [-1, 0, 0.24], [1, 0, 0.24], [0, -1, 0.24], [0, 1, 0.24], [-2, 0, 0.12], [2, 0, 0.12], [0, -2, 0.12], [0, 2, 0.12]]) { f.globalAlpha = a; f.drawImage(half, dx, dy); }
  return c;
}
/* Branches that hang in front of the camera. Each is drawn once, large, reaching in from the top left corner. */
type Pen = CanvasRenderingContext2D;
const WIDE = 440, HIGH = 300;
const draft = (by: (g: Pen) => void) => { const c = document.createElement("canvas"); c.width = WIDE; c.height = HIGH; const g = c.getContext("2d")!; g.lineCap = g.lineJoin = "round"; by(g); return c; };
type Way = readonly [x0: number, y0: number, x1: number, y1: number, x2: number, y2: number];
/** A place on a curved stem, and which way it points there. */
const on = ([x0, y0, x1, y1, x2, y2]: Way, t: number) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2, Math.atan2(u * (y1 - y0) + t * (y2 - y1), u * (x1 - x0) + t * (x2 - x1))] as const; };
const stem = (g: Pen, w: Way, thick: number, thin = 1.5) => { for (let i = 0; i < 40; i++) { const [x, y] = on(w, i / 40), [u, v] = on(w, (i + 1) / 40); g.lineWidth = thick + (thin - thick) * (i / 40); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } };
/** One leaf: round near its stalk, pointed at the end, with a fine line of light along the middle. */
const leaf = (g: Pen, x: number, y: number, turn: number, long: number, wide: number, vein: string) => {
  g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(long * 0.18, -wide, long * 0.62, -wide * 0.92, long, long * 0.05); g.bezierCurveTo(long * 0.66, wide * 0.8, long * 0.2, wide, 0, 0); g.fill();
  g.globalCompositeOperation = "source-atop"; g.strokeStyle = vein; g.lineWidth = 1.4; g.beginPath(); g.moveTo(long * 0.08, 0); g.quadraticCurveTo(long * 0.5, -wide * 0.08, long * 0.9, long * 0.03); g.stroke(); g.restore();
};
const branch = (seed: number) => draft((g) => {
  g.fillStyle = g.strokeStyle = INK; const main: Way = [-20, 24, 170, 14, 372, 132], arms: Way[] = [[70, 22, 120, 96, 214, 142], [30, 24, 44, 110, 104, 196], [190, 40, 270, 34, 352, 52]];
  stem(g, main, 9, 2); for (const w of arms) stem(g, w, 4.5);
  for (const [k, w] of [main, ...arms].entries()) { const many = [15, 10, 10, 8][k]; for (let i = 1; i <= many; i++) { const t = 0.12 + (i / many) * 0.88, [x, y, a] = on(w, t), last = i === many, side = i % 2 ? 1 : -1, n = noise(i + seed, k + 3); leaf(g, x, y, a + (last ? 0 : side * (0.62 + n * 0.5)) + 0.12, (last ? 44 : 34 + n * 20) * (1 - t * 0.12), 10 + noise(i, k + seed) * 4, "#3a3a43"); } }
});
/** A bough of a fir: fine needles along drooping twigs. */
const bough = (seed: number) => draft((g) => {
  g.fillStyle = g.strokeStyle = INK; const main: Way = [-20, 30, 190, 10, 380, 118], arms: Way[] = [[50, 26, 96, 96, 176, 150], [120, 26, 190, 74, 286, 156], [14, 28, 30, 112, 74, 188], [214, 38, 300, 40, 392, 66]];
  const needles = (w: Way, thick: number, long: number) => { stem(g, w, thick); for (let i = 0; i < 58; i++) { const t = i / 57, [x, y, a] = on(w, t); for (const s of [-1, 1]) { const n = noise(i + seed, s + 5), r = long * (0.72 + n * 0.4) * (1 - t * 0.35), d = a + s * (0.72 + n * 0.18); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(d) * r * 0.6, y + Math.sin(d) * r * 0.6, x + Math.cos(d) * r, y + Math.sin(d) * r + 3); g.stroke(); } } };
  needles(main, 8, 27); for (const w of arms) needles(w, 4, 23);
});
/** The leaves of a palm: long narrow blades on both sides of a bent rib. */
const frond = (seed: number) => draft((g) => {
  g.fillStyle = g.strokeStyle = INK; for (const w of [[-30, 10, 190, -10, 390, 150], [-30, 16, 110, 60, 206, 236], [-20, 6, 220, -26, 420, 40]] as Way[]) { stem(g, w, 6); for (let i = 2; i < 30; i++) { const t = i / 30, [x, y, a] = on(w, t), long = 74 * Math.sin(Math.min(1, 0.25 + t * 0.85) * Math.PI * 0.86) + 12; for (const s of [-1, 1]) leaf(g, x, y, a + s * (0.78 - t * 0.35 + noise(i + seed, s + 2) * 0.12), long, 4.6, INK); } }
});
/** The same picture for the layer further from the eye: a little lighter, and sharp. "snow" leaves a white line on whatever faces up. */
const tinted = (src: HTMLCanvasElement, colour: string, blur: number, snow: boolean) => {
  const flat = (c: string) => { const e = document.createElement("canvas"); e.width = WIDE; e.height = HIGH; const g = e.getContext("2d")!; g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-in"; g.globalAlpha = 1; g.fillStyle = c; g.fillRect(0, 0, WIDE, HIGH); return e; };
  const sharp = document.createElement("canvas"); sharp.width = WIDE; sharp.height = HIGH; const g = sharp.getContext("2d")!; if (snow) g.drawImage(flat("#c9c9d1"), 0, -3.5); g.drawImage(flat(colour), 0, 0); if (!blur) { g.globalAlpha = 0.5; g.drawImage(src, 0, 0); return sharp; }
  const out = document.createElement("canvas"); out.width = WIDE; out.height = HIGH; const f = out.getContext("2d")!; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? blur : blur * 0.5; f.globalAlpha = 1 / (i + 1); f.drawImage(sharp, Math.cos(a) * r, Math.sin(a) * r); } return out;
};
/** A snowflake with six arms. */
const FLAKE = () => paint(44, 44, (e) => { for (let a = 0; a < 6; a++) { const u = Math.cos((a * Math.PI) / 3 + 0.26), v = Math.sin((a * Math.PI) / 3 + 0.26); for (let k = 0; k < 19; k += 0.5) e.px(Math.round(21 + u * k), Math.round(21 + v * k), 5, 2, 2); for (const k of [9, 14]) for (const s of [-1, 1]) { const b = (a * Math.PI) / 3 + 0.26 + s * 0.9; for (let j = 0; j < (k === 9 ? 7 : 4); j += 0.5) e.px(Math.round(21 + u * k + Math.cos(b) * j), Math.round(21 + v * k + Math.sin(b) * j), 5, 2, 2); } } });
function dot(colour: string, tall = 1): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!; g.translate(16, 16); g.scale(1, tall);
  const r = g.createRadialGradient(0, 0, 2, 0, 0, 15); r.addColorStop(0, colour); r.addColorStop(0.45, colour); r.addColorStop(1, `${colour}00`); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill(); return c;
}

export function openLens(art: Art) {
  const trees = things.filter((t) => ["spruce", "round", "palm", "slim"].includes(t.art)).map((t) => { const [i, j] = nudge(t); return { art: t.art, x: (t.x + t.w / 2) * TILE + i, y: (t.y + t.h) * TILE + j }; });
  const whole = (c: HTMLCanvasElement, colour: string) => blurred(c, [0, 0, c.width, c.height], colour), flake = whole(FLAKE(), PALE), shown = [0, 0], kind = ["round", "round"], slide = [0, 0], drop = [0, 0];
  const hung = new Map<string, [far: HTMLCanvasElement, near: HTMLCanvasElement]>();
  /** The two layers of a branch, made the first time that kind of tree is near. */
  const layers = (of: string, snow: boolean) => { const key = of + snow; let two = hung.get(key); if (!two) { const make = of === "palm" ? frond : of === "round" ? branch : bough; hung.set(key, (two = [tinted(make(1), "#2c2c34", 0, snow && of !== "palm"), tinted(make(7), "#121216", 5, false)])); } return two; };
  const light = dot(PALE), petal = dot(PALE, 0.5), leaf = dot(INK, 0.4);
  const fall = { x: (RIVER[0] + 1.5) * TILE, y: 15.4 * TILE };
  let calm = 1; // fades everything out while something important is on screen

  return {
    draw(g: G, now: number, v: Camera, night: number, day: Festival | null, busy: boolean, feet: readonly [number, number], fresh: number) {
      const cx = v.x + v.w / 2, cy = v.y + v.h / 2, s = v.scale, t = now / 1000; calm += ((busy ? 0 : 1) - calm) * (1 - Math.exp(-fresh / 260)); if (calm < 0.02) return;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      /** Draws a soft shape at a place on the screen, measured in the town's pixels. */
      const put = (c: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number, turn = 0) => {
        if (a < 0.02 || x + w / 2 < 0 || y + h / 2 < 0 || x - w / 2 > v.w || y - h / 2 > v.h) return; g.globalAlpha = Math.min(1, a) * calm;
        if (turn) { g.save(); g.translate(x * s, y * s); g.rotate(turn); g.drawImage(c, (-w / 2) * s, (-h / 2) * s, w * s, h * s); g.restore(); } else g.drawImage(c, (x - w / 2) * s, (y - h / 2) * s, w * s, h * s);
      };
      // close to a tree, one of its branches hangs into the upper corner on that side, in two layers. Both slide past faster
      // than the ground as you walk, the nearer one most of all. Only ever one tree at a time
      let near = 1e9, side = 0, by = trees[0]; for (const tree of trees) { const far = Math.hypot(tree.x - feet[0], (tree.y - 6 - feet[1]) * 1.1); if (far < near) { near = far; side = tree.x < feet[0] ? 0 : 1; by = tree; } }
      const other = shown[1 - side] > 0.05; for (const i of [0, 1]) {
        const want = i === side && !other ? ease((74 - near) / 34) : 0; if (shown[i] < 0.02) { kind[i] = by.art; slide[i] = by.x - feet[0]; drop[i] = by.y - feet[1]; }
        shown[i] += (want - shown[i]) * (1 - Math.exp(-fresh / 320)); if (shown[i] < 0.02) continue;
        if (i === side) { const q = 1 - Math.exp(-fresh / 180); slide[i] += (by.x - feet[0] - slide[i]) * q; drop[i] += (by.y - feet[1] - drop[i]) * q; }
        const past = Math.abs(slide[i]) - 26, down = Math.max(-30, Math.min(40, drop[i]));
        for (const [n, c] of layers(kind[i], day === "christmas").entries()) {
          const size = n ? 0.36 : 0.27, w = c.width * size, h = c.height * size, sway = Math.sin(t * (n ? 0.62 : 0.8) + i * 2 + n) * (n ? 0.02 : 0.014), out = (1 - shown[i]) * (n ? 70 : 40) + past * (n ? 0.72 : 0.34), x = (n ? -8 : 10) - out, y = (n ? -20 : 4) + down * (n ? 0.3 : 0.13) - (1 - shown[i]) * 20;
          g.globalAlpha = (n ? 0.86 : 0.78) * shown[i] * calm; g.save(); if (i) { g.translate(v.w * s, 0); g.scale(-1, 1); } g.translate(x * s, y * s); g.rotate(sway); g.drawImage(c, 0, 0, w * s, h * s); g.restore();
        }
      }
      // mist from the waterfall
      const damp = ease(1 - Math.hypot(feet[0] - fall.x, (feet[1] - fall.y) * 1.2) / 120); if (damp) for (let i = 0; i < 5; i++) { const q = (t * 0.07 + i * 0.2) % 1; put(light, v.w * (0.05 + ((i * 0.37 + q * 0.4) % 1) * 0.9), v.h * (0.96 - q * 0.5), 130, 74, 0.26 * damp * Math.sin(q * Math.PI)); }
      // drops on the lens when a wave breaks beside you
      const wave = feet[1] > 37.5 * TILE ? breaking(feet[0], now) : null; if (wave) for (let i = 0; i < 9; i++) { const x = noise(i, wave[0]) * v.w, y = v.h * (0.5 + noise(i, wave[0] + 7) * 0.5), r = 5 + noise(i, wave[0] + 3) * 8, q = clamp((wave[1] - i * 0.02) / 0.5); if (Math.abs(x - v.w / 2) < 34 && y < v.h * 0.66) continue; put(light, x, y + q * 9, r, r * 1.15, 0.5 * Math.sin(q * Math.PI)); }
      // and what the season carries past: snow, confetti, petals, leaves
      const air = ({ christmas: [8, 24, flake], newyear: [7, 34, petal], valentine: [9, 20, petal], easter: [7, 18, petal], pahiyas: [8, 24, leaf], halloween: [6, 20, leaf], independence: [0, 0, light] } as const)[day ?? "independence"];
      for (let i = 0; i < air[0]; i++) {
        const [, speed, c] = air, wide = v.w + 60, high = v.h + 60, size = 7 + noise(i, 1) * 11, pace = 0.75 + noise(i, 2) * 0.6;
        const x = ((((noise(i, 3) * wide + t * 11 * pace + Math.sin(t * 0.7 + i) * 9 - cx * NEAR * pace) % wide) + wide) % wide) - 30, y = ((((noise(i, 4) * high + t * speed * pace - cy * NEAR * pace) % high) + high) % high) - 30;
        const middle = ease((Math.hypot((x - v.w / 2) / (v.w / 2), (y - v.h / 2) / (v.h / 2)) - 0.12) / 0.5), flat = c === light || (c === flake && i % 3 === 0), big = c === flake ? size * 1.5 : size; put(flat ? light : c, x, y, flat ? size * 0.6 : big, flat ? size * 0.6 : big * (flat ? 1 : 1.2), (c === leaf ? 0.55 : 0.62 - night * 0.12) * (0.25 + middle * 0.75), flat ? 0 : t * pace + i);
      }
      g.restore();
    },
  };
}

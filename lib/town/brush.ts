// Drawing in code: small pictures made pixel by pixel in the town's own greys.
import { GREY } from "./ground";

export const TONE = [...GREY, "#ececef"];
export const noise = (x: number, y: number) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const soft = (x: number, y: number, size: number) => { const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j); return (noise(i, j) * (1 - a) + noise(i + 1, j) * a) * (1 - b) + (noise(i, j + 1) * (1 - a) + noise(i + 1, j + 1) * a) * b; };

export type Shape = (x: number, y: number) => number | null; // a tone from 0 to 5, or null where there is nothing
export type Easel = { c: HTMLCanvasElement; shape: (f: Shape, line?: boolean) => void; px: (x: number, y: number, tone: number, w?: number, h?: number) => void; rows: (rows: string[], x: number, y: number) => void };
export function paint(w: number, h: number, by: (e: Easel) => void): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!;
  const px = (x: number, y: number, tone: number, pw = 1, ph = 1) => { g.fillStyle = TONE[Math.max(0, Math.min(5, Math.round(tone)))]; g.fillRect(x, y, pw, ph); };
  by({ c, px,
    shape: (f, line = true) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); if (v !== null) px(x, y, line && [f(x - 1, y), f(x + 1, y), f(x, y - 1), f(x, y + 1)].includes(null) ? 0 : v); } },
    rows: (rows, ox, oy) => rows.forEach((r, y) => [...r].forEach((k, x) => { if (k >= "0" && k <= "5") px(ox + x, oy + y, +k); })) });
  return c;
}
/** A round thing lit from the top left. */
export const ball = (cx: number, cy: number, rx: number, ry: number, base = 3): Shape => (x, y) => { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; return u * u + v * v > 1 ? null : Math.max(1, Math.min(5, base - (u * 0.8 + v) * 1.3)); };
/** Five points, each with a light and a dark side. "inner" is how deep the valleys go. */
export const star = (cx: number, cy: number, r: number, inner = 0.42): Shape => (x, y) => {
  const u = x + 0.5 - cx, v = y + 0.5 - cy, turn = ((Math.atan2(u, -v) / (Math.PI * 2)) * 5 + 10) % 1, a = (Math.min(turn, 1 - turn) * Math.PI * 2) / 5, half = Math.PI / 5;
  return Math.hypot(u, v) > (r * inner * Math.sin(half)) / (Math.sin(a) + inner * Math.sin(half - a)) ? null : turn < 0.5 ? 3 : 5;
};
export const heart = (cx: number, cy: number, r: number, base = 3): Shape => (x, y) => { const u = (x + 0.5 - cx) / r, v = -(y + 0.5 - cy) / r + 0.1; return (u * u + v * v - 1) ** 3 - u * u * v ** 3 > 0 ? null : Math.max(1, Math.min(5, base - (u * 0.7 - v) * 1.4)); };

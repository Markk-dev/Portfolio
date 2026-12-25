// Three snowmen for December, each with a hat and scarf of its own. They are shaded like real balls of snow: lit from the
// top left, darker away from the light, with a little of it coming back up from the ground.
import { noise, paint, type Easel, type Shape } from "./brush";
import { BAYER } from "./ground";

/** A tone between two of the greys becomes a mix of both. */
const mixed = (v: number, x: number, y: number) => Math.max(0, Math.min(5, Math.floor(v + BAYER[(y & 3) * 4 + (x & 3)] * 0.9 + 0.05)));
/** A ball of snow. "under" is how far down the shade of whatever sits on top of it reaches. */
const orb = (e: Easel, cx: number, cy: number, rx: number, ry: number, under = 0) => {
  for (let y = Math.floor(cy - ry) - 1; y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx) - 1; x <= cx + rx + 1; x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, r = u * u + v * v; if (r > 1) continue;
    const z = Math.sqrt(1 - r), light = -u * 0.56 - v * 0.6 + z * 0.58, back = Math.max(0, u * 0.5 + v * 0.7 - 0.66) * 2.6, rim = (x + 0.5 + Math.sign(u) - cx) ** 2 / rx ** 2 + v * v > 1 || u * u + (y + 0.5 + Math.sign(v) - cy) ** 2 / ry ** 2 > 1;
    if (rim) { e.px(x, y, u + v < -0.5 ? 1 : 0); continue; }
    e.px(x, y, Math.max(2, mixed(3.35 + light * 2.9 + back - (under && y < cy - ry + under ? 1.6 : 0), x, y)));
  }
};
const shade = (e: Easel, cx: number, cy: number, rx: number, ry: number) => e.shape((x, y) => { const r = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry); return r > 1 || (r > 0.78 && (x + y) % 2) ? null : 1; }, false);
/** Loose snow pushed up against the foot: a low mound with an uneven top that thins out to both sides. */
const heap = (e: Easel, cx: number, y: number, rx: number) => e.shape((px, py) => {
  const u = (px + 0.5 - cx) / rx; if (Math.abs(u) >= 1) return null;
  const top = y + 2 - Math.sqrt(1 - u * u) * (3 + noise(Math.floor(px / 3), 5) * 1.8) - (Math.abs(u) > 0.45 ? 0.8 : 0); if (py + 0.5 < top || py > y + 1) return null;
  return py - top < 1 ? 5 : u > 0.25 && py - top > 2 ? 3 : 4;
}, false);
const twig = (e: Easel, x: number, y: number, dx: number, dy: number, long: number) => {
  const line = (x0: number, y0: number, u: number, v: number, n: number) => { for (let i = 0; i <= n; i++) { const px = Math.round(x0 + u * i), py = Math.round(y0 + v * i); e.px(px, py, 0, 2, 2); } for (let i = 1; i < n; i += 1) e.px(Math.round(x0 + u * i), Math.round(y0 + v * i), i % 3 ? 2 : 3); };
  line(x, y, dx, dy, long); line(x + dx * long * 0.6, y + dy * long * 0.6, dx * 0.3, dy < 0 ? -1 : -0.9, Math.round(long * 0.45)); line(x + dx * long * 0.75, y + dy * long * 0.75, dx, 0.25, Math.round(long * 0.35));
};
/** A band of cloth around a neck: a curved strip, lit in the middle, with a pattern of its own. */
const wrap = (e: Easel, cx: number, y: number, rx: number, tall: number, pattern: (x: number, y: number) => number) => e.shape((px, py) => { const u = (px + 0.5 - cx) / rx, top = y + (1 - u * u) * 2.6 - 1; return Math.abs(u) > 1 || py < top || py > top + tall ? null : Math.max(1, Math.min(5, pattern(px, Math.round(py - top)) - (u > 0.5 ? 1 : 0) - (py > top + tall - 1.6 ? 1 : 0))); });
const check = (x: number, y: number) => (x % 5 === 0 || y % 4 === 2 ? (x % 5 === 0 && y % 4 === 2 ? 1 : 2) : 4), stripe = (x: number) => (Math.floor(x / 4) % 2 ? 4 : 2);
const eye = (e: Easel, x: number, y: number) => { e.px(x, y, 0, 3, 4); e.px(x, y, 5); e.px(x + 1, y + 3, 1); };
const smile = (e: Easel, cx: number, y: number, half: number) => { for (let i = -half; i <= half; i++) if (half < 4 || i % 2 === 0) e.px(cx + i, y - Math.round((i / half) ** 2 * 2), 0); };
/** A carrot that points at you and a little to the side. */
const carrot = (e: Easel, x: number, y: number) => { e.rows([".000....", "0443000.", "03332220", "0222000.", ".000...."], x, y); };
const button = (e: Easel, x: number, y: number) => { e.px(x, y, 0, 3, 3); e.px(x, y, 3); };

/** 1: a round one with a knitted hat and a checked scarf. 2: a tall one with a straw hat and a long scarf. 3: a small one with a pointed hat. */
export const SNOWMEN: Record<string, readonly [w: number, h: number, by: (e: Easel) => void]> = {
  snowman1: [44, 50, (e) => {
    shade(e, 25, 45, 17, 2.4); orb(e, 21, 34, 14, 12, 6); orb(e, 21, 17.5, 11.5, 10.5, 5); heap(e, 21, 46, 13.5);
    twig(e, 8, 30, -0.8, -0.55, 8); twig(e, 34, 30, 0.8, -0.65, 8);
    eye(e, 13, 14); eye(e, 23, 14); carrot(e, 17, 17); smile(e, 18, 24, 5); for (const x of [10, 27]) for (let i = 0; i < 6; i++) e.px(x + (i % 3), 20 + Math.floor(i / 3), (x + i) % 2 ? 3 : 4);
    wrap(e, 21, 25, 12, 6, check); e.shape((x, y) => (x > 24 && x < 32 && y > 28 && y < 42 - (x % 2) ? Math.max(1, check(x, y) - (x > 29 ? 1 : 0)) : null)); button(e, 18, 35); button(e, 18, 40);
    e.shape((x, y) => { const u = (x + 0.5 - 21) / 10.5, v = (y + 0.5 - 11) / 9.5; return y > 9 || u * u + v * v > 1 ? null : Math.max(1, Math.min(5, (Math.abs(((x + (y >> 1)) % 6) - 3) === 0 ? 2 : (y >> 2) % 2 ? 3 : 4) - u * 0.9)); });
    e.shape((x, y) => { const u = (x + 0.5 - 21) / 12; return Math.abs(u) > 1 || y < 8 - (1 - u * u) * 0.5 || y > 12 + (1 - u * u) * 1.2 ? null : (x % 3 === 0 ? 3 : 5) - (u > 0.5 ? 1 : 0); });
    const puff: Shape = (x, y) => { const u = (x + 0.5 - 21) / 4.4, v = (y + 0.5 - 4) / 4; return u * u + v * v > 1 ? null : noise(x, y) > 0.65 ? 3 : u + v > 0.5 ? 4 : 5; }; e.shape(puff);
  }],
  snowman2: [44, 58, (e) => {
    shade(e, 25, 53, 16, 2.4); orb(e, 21, 42.5, 13.5, 11.5, 6); orb(e, 21, 28, 10.5, 9, 5); orb(e, 21, 15.5, 8.5, 8, 4); heap(e, 21, 54, 13);
    twig(e, 11, 27, -0.85, -0.7, 9); twig(e, 31, 28, 0.85, -0.35, 9);
    eye(e, 14, 12); eye(e, 22, 12); carrot(e, 17, 15); wrap(e, 21, 20.5, 10, 5, stripe); button(e, 19, 29); button(e, 19, 34); button(e, 19, 42);
    e.shape((x, y) => { const u = (x + 0.5 - 21) / 15, v = (y + 0.5 - 8.5) / 3; return u * u + v * v > 1 ? null : v < -0.1 ? 4 : u > 0.3 ? 2 : 3; });
    e.shape((x, y) => (y < 0 || y > 8 || Math.abs(x + 0.5 - 21) > 6.4 + y * 0.28 || (y < 2 && Math.abs(x + 0.5 - 21) > 5) ? null : y > 4 && y < 8 ? 1 : Math.max(2, 5 - Math.floor((x - 14) / 5) - (y === 1 && Math.abs(x - 20) < 4 ? 1 : 0)))); for (let x = 9; x < 33; x += 3) e.px(x, 9, x < 24 ? 5 : 3);
  }],
  snowman3: [36, 38, (e) => {
    shade(e, 20, 34, 12, 2.2); orb(e, 17, 27, 9.5, 8, 4); orb(e, 17, 17, 10, 7.8, 4); heap(e, 17, 35, 9.5);
    twig(e, 8, 25, -0.85, -0.5, 6); twig(e, 25, 25, 0.85, -0.6, 6);
    e.px(11, 15, 0, 2, 3); e.px(11, 15, 5); e.px(20, 15, 0, 2, 3); e.px(20, 15, 5); smile(e, 16, 21, 5); button(e, 15, 27);
    e.shape((x, y) => { const t = (12 - y) / 12, mid = 17 + t * t * 5, half = 8.6 * (1 - t) ** 0.85 + 0.6; return y > 11 || y < 0 || Math.abs(x + 0.5 - mid) > half ? null : Math.max(1, Math.min(3, 3 - Math.round((x - mid) / half + 0.2))); });
    e.shape((x, y) => { const z = Math.abs((x % 6) - 3); return x < 7 || x > 26 || y < 9 || y > 11 + z ? null : x < 14 ? 5 : x < 21 ? 4 : 3; }); e.shape((x, y) => (Math.hypot(x + 0.5 - 23.5, y + 0.5 - 2.5) < 2.4 ? 5 : null));
  }],
};
/** The end of the long scarf, moving with the wind. x, y is where it leaves the neck. */
export function scarf(g: CanvasRenderingContext2D, x: number, y: number, now: number) {
  for (let i = 0; i < 17; i++) { const t = i / 16, dy = Math.round(Math.sin(i * 0.42 - now / 260) * 2.2 * t + t * t * 7), px = x + i, top = y + dy, band = Math.floor(i / 4) % 2; g.fillStyle = "#2b2b30"; g.fillRect(px, top - 1, 1, 7); if (i === 16) continue; g.fillStyle = band ? "#dbdbdf" : "#8c8c93"; g.fillRect(px, top, 1, 5); g.fillStyle = band ? "#b6b6bc" : "#5c5c63"; g.fillRect(px, top + 3, 1, 2); }
}
export const snowman = (name: string) => { const [w, h, by] = SNOWMEN[name]; return paint(w, h, by); };

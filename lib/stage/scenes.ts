// The little plays on the edge of the footer. Every scene is a plain function of time, so it can be paused, repeated and tested.
// Places are in the stage's own pixels from the left, heights ("up") are above the edge, and below 0 someone is hidden behind it.
// No imports of code, so the tests can read it.
import type { Prop } from "./props";

export type Dir = 0 | 1 | 2 | 3; // towards you, left, right, away
export type Bit = "star" | "heart" | "note" | "drop" | "flame" | "bolt" | "spark" | "dust" | "leaf" | "petal" | "bowl" | "steam" | "smoke";
export type Sign = "alert" | "heart" | "note" | "dots";
/** What a Pokémon does: walk or fly, stand still, or strike one of its other poses. The number that comes with it says which moment of that. */
export type Act = "step" | "still" | "pose";
type MonLook = { alpha?: number; size?: number; glow?: boolean; tilt?: number };
/** What a scene draws with. brush.ts draws on a canvas, and the tests only take notes. */
export interface Brush {
  who(from: string, x: number, dir: Dir, step: number, up: number, alpha: number): void;
  mon(name: string, x: number, dir: Dir, act: Act, n: number, up: number, look: MonLook): void;
  cat(n: number, x: number, dir: Dir, act: "walk" | "sit" | "wash", k: number, up: number): void;
  prop(name: Prop, x: number, up: number, alpha?: number): void;
  ball(frame: number, x: number, up: number): void;
  bit(name: Bit, x: number, up: number, alpha: number, size?: number): void;
  sign(name: Sign, x: number, up: number): void;
  bolt(x: number, up: number, seed: number): void;
  beam(from: number, to: number, up: number, wide: number, bit: Bit, t: number): void;
  ring(x: number, up: number, r: number, alpha: number): void;
  snore(x: number, up: number, q: number): void;
}

/** Where someone is over time: [second, place]. They are on stage from the first entry to the last, and walk whenever the place changes. */
type Track = [number, number][];
type Life = { dir?: Dir; up?: number; alpha?: number };
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const soft = (q: number) => q * q * (3 - 2 * q);
/** 0, then 1 between the two moments, then 0 again, with a short way up and down. */
const hold = (t: number, from: number, to: number, rise = 0.22) => soft(part(t, from, from + rise)) * (1 - soft(part(t, to, to + rise)));
const within = (t: number, from: number, to: number) => t >= from && t < to;
/** Little jumps for joy. */
const hops = (t: number, from: number, times: number, high = 6, each = 0.3) => (within(t, from, from + times * each) ? Math.abs(Math.sin(((t - from) / each) * Math.PI)) * high : 0);
const BEAT = [0, 1, 2, 1];

/** Where they are on their track at this moment, and how far they have walked. */
export function where(track: Track, t: number) {
  if (t < track[0][0] || t > track[track.length - 1][0]) return null;
  let far = 0, dir: Dir = 0, i = 1;
  for (; i < track.length && t > track[i][0]; i++) { const d = track[i][1] - track[i - 1][1]; far += Math.abs(d); if (d) dir = d > 0 ? 2 : 1; }
  if (i >= track.length) return { x: track[track.length - 1][1], dir, moving: false, far };
  const [t0, x0] = track[i - 1], [t1, x1] = track[i], q = t1 > t0 ? (t - t0) / (t1 - t0) : 1, d = x1 - x0;
  if (d) dir = d > 0 ? 2 : 1;
  return { x: x0 + d * q, dir, moving: d !== 0 && q < 1, far: far + Math.abs(d) * q };
}

const FULL = 24; // how tall people are
const HEAD = -11; // just the head looks over the edge

function stage(b: Brush, wide: number, t: number) {
  // Mark stands at the right end. Everybody else plays in the room beside him.
  const mark = wide - 27, room = wide - 46, mid = room / 2, far = Math.min(76, mid - 9), near = Math.max(27, Math.min(45, far - 27));
  const s = {
    t, wide, mark, room, mid, out: -20, end: wide + 20,
    /** Where two trainers stand, and where their Pokémon stand in front of them. */
    L: mid - far, R: mid + far, l: mid - near, r: mid + near,
    /** A run from one place to another at an even pace. */
    pass: (from: number, a: number, z: number, pace: number): Track => [[from, a], [from + Math.abs(z - a) / pace, z]],
    who(from: string, track: Track, o: Life = {}) {
      const p = where(track, t); if (!p) return null;
      b.who(from, p.x, p.moving ? p.dir : o.dir ?? p.dir, p.moving ? BEAT[Math.floor(p.far / 6) % 4] : 1, o.up ?? 0, o.alpha ?? 1); return p.x;
    },
    /** Somebody at one spot who comes up from behind the edge and goes down again. */
    peek(from: string, x: number, height: number, dir: Dir = 0) { if (height > 0.02) b.who(from, x, dir, 1, Math.round(-FULL - 2 + (FULL + 2 + HEAD) * height), 1); },
    /** A Pokémon on its way: "pace" is how many pixels one step takes, "wings" how many beats it makes in a second when it flies, and "pose" one of its other poses. */
    mon(name: string, track: Track, o: Life & MonLook & { pose?: number; pace?: number; wings?: number } = {}) {
      const p = where(track, t); if (!p) return null; const dir = p.moving ? p.dir : o.dir ?? p.dir, up = o.up ?? 0;
      if (o.pose !== undefined) b.mon(name, p.x, dir, "pose", o.pose, up, o); else if (o.wings) b.mon(name, p.x, dir, "step", t * o.wings, up, o); else if (p.moving) b.mon(name, p.x, dir, "step", p.far / (o.pace ?? 5), up, o); else b.mon(name, p.x, dir, "still", t * 1.7, up, o); return p.x;
    },
    cat(n: number, track: Track, o: Life & { wash?: boolean } = {}) { const p = where(track, t); if (p) { if (p.moving) b.cat(n, p.x, p.dir, "walk", Math.floor(p.far / 5), 0); else b.cat(n, p.x, 0, o.wash ? "wash" : "sit", Math.floor(t * (o.wash ? 6 : 9)), 0); } return p?.x ?? null; },
    /** Dust behind someone who runs. */
    dust(track: Track, every = 0.16) { for (let k = Math.floor(t / every), i = 0; i < 3; i++, k--) { const p = where(track, k * every), age = (t - k * every) / 0.42; if (p?.moving && age < 1) b.bit("dust", p.x + (p.dir === 2 ? -8 : 8) * (1 + age * 0.5), 2 + age * 5, 0.75 * (1 - age)); } },
    /** A ball on its way through the air. */
    toss(from: number, x0: number, x1: number, up1 = 4, long = 0.55, up0 = 15) { const q = (t - from) / long; if (q >= 0 && q < 1) b.ball(Math.floor(t / 0.06) % 4, x0 + (x1 - x0) * q, up0 + (up1 - up0) * q + Math.sin(q * Math.PI) * 17); },
    /** A Pokémon coming out of a ball that opens here, or going back in: it is light first. */
    flash(name: string, from: number, x: number, dir: Dir, back = false, up = 0) {
      const q = (t - from) / 0.42; if (q < 0 || q >= 1) return; const k = soft(back ? 1 - q : q);
      if (!back && q < 0.6) b.ball(q < 0.25 ? 4 : 5, x, 5 + up * 0.5); b.mon(name, x, dir, "still", 0, up * k, { size: 0.15 + 0.85 * k, glow: true }); if (q < 0.7) b.ring(x, up + 11, 5 + q * 22, 1 - q / 0.7);
    },
    /** Things that fly from one place to another: an attack. */
    spray(bit: Bit, from: number, long: number, x0: number, up0: number, x1: number, up1: number, many = 7) { for (let i = 0; i < many; i++) { const q = (t - from - (i / many) * (long - 0.38)) / 0.38; if (q > 0 && q < 1) b.bit(bit, x0 + (x1 - x0) * q, up0 + (up1 - up0) * q + Math.sin(i * 2.4 + q * 5) * 3.6, q > 0.85 ? (1 - q) / 0.15 : 1, i % 3 === 2 || q < 0.12 ? 1 : 2); } },
    burst(bit: Bit, from: number, x: number, up: number, r = 18, many = 6, long = 0.6) { const q = (t - from) / long; if (q < 0 || q >= 1) return; for (let i = 0; i < many; i++) { const a = (i / many) * Math.PI * 2 + 0.5, d = r * (1 - (1 - q) ** 2.2); b.bit(bit, x + Math.cos(a) * d, up + Math.sin(a) * d * 0.8 - q * q * 5, q > 0.6 ? (1 - q) / 0.4 : 1); } },
    ring(from: number, x: number, up = 8) { const q = (t - from) / 0.45; if (q >= 0 && q < 1) b.ring(x, up, 5 + q * 22, 1 - q); },
    /** Stars going round the head of someone who has had enough. */
    dizzy(from: number, to: number, x: number, up: number) { if (within(t, from, to)) for (let i = 0; i < 3; i++) { const a = t * 5 + (i * Math.PI * 2) / 3; b.bit("star", x + Math.cos(a) * 11, up + Math.sin(a) * 3, 1); } },
    sign(name: Sign, from: number, to: number, x: number, up = 27) { if (within(t, from, to)) b.sign(name, x, up + Math.round(Math.sin(part(t, from, from + 0.24) * Math.PI) * 3)); },
    /** Mark, at his own place. */
    me(dir: Dir = 0, up = 0) { b.who("lime-hair", mark, dir, up > 2 ? 0 : 1, up, 1); },
  };
  return s;
}
export type Play = ReturnType<typeof stage>;
export type Scene = { id: string; /** How long it lasts, in seconds. Runs across the whole stage take longer on a wide one. */ long: (s: Play) => number; play: (s: Play, b: Brush) => void };

/** Rain over the whole stage, except under an umbrella at this place. */
const rain = (s: Play, b: Brush, from: number, to: number, dry: number | null) => { const { t, wide } = s, much = hold(t, from, to, 0.7); if (much > 0.02) for (let i = 0; i < Math.round(wide / 11); i++) { const odd = (k: number) => { const v = Math.sin((i + 1) * k) * 4375.85; return v - Math.floor(v); }, q = (t * (1.35 + odd(12.9) * 0.5) + odd(78.2)) % 1, x = ((i + odd(37.7)) / Math.round(wide / 11)) * wide - q * 5, up = 74 - q * 74; if (dry === null || Math.abs(x - dry) > 14 || up > 36) b.bit("drop", x, up, much * (q > 0.94 ? 0.3 : 0.75)); } };
/** How long it takes to cross the whole stage. */
const cross = (s: Play, pace: number) => (s.wide + 40) / pace;

export const scenes: readonly Scene[] = [
  { id: "hide and seek", long: () => 6.9, play(s) {
    const { t, l, r, mid } = s, seen = within(t, 2.7, 3.9);
    s.peek("blue-shirt", l - 8, hold(t, 0.4, 2.85, 0.24) + hold(t, 4.1, 4.4, 0.2) * 0.45 + hold(t, 4.9, 6.4, 0.18), t < 1.2 ? 1 : t < 2 ? 2 : 0);
    s.peek("red-hood", r + 8, hold(t, 1, 2.95, 0.24) + hold(t, 4.9, 6.45, 0.18), t < 1.8 ? 2 : t < 2.3 ? 1 : 0);
    s.peek("orange-visor", mid, hold(t, 1.7, 2.9, 0.24) + hold(t, 4.9, 6.5, 0.18) , t < 2.3 ? 1 : 0);
    s.sign("alert", 2.6, 3.1, s.mark); s.sign("note", 5.2, 6.3, mid, 16); s.me(seen || t > 5.1 ? 1 : 0, hops(t, 5.3, 2, 5));
  } },
  { id: "a good throw", long: () => 8.1, play(s, b) {
    const { t, r, L, out } = s, hit = 2.25, down = 2.95, caught = 4.7;
    if (t < hit) s.mon("Zigzagoon", [[0, s.end], [1.2, r], [3, r]], { dir: 1, pace: 4 }); else if (t < hit + 0.42) s.flash("Zigzagoon", hit, r, 1, true, 0);
    if (within(t, hit, hit + 0.4)) b.ball(t < hit + 0.2 ? 5 : 4, r, 14); else if (within(t, hit + 0.4, down)) b.ball(0, r, 14 - 10 * part(t, hit + 0.4, down - 0.1) ** 2 + hops(t, down - 0.1, 1, 2, 0.1));
    else if (within(t, down, 6.35)) { const w = (t - 3.15) / 0.5, turn = w > 0 && w < 3 && w % 1 < 0.45 ? (Math.floor(w) % 2 ? 7 : 6) : 0; b.ball(within(t, caught, caught + 0.22) ? 8 : turn, r + (turn === 6 ? -1 : turn === 7 ? 1 : 0), 4); }
    s.toss(1.7, L + 6, r, 14); s.burst("star", caught, r, 8, 17); s.ring(caught, r);
    const jek: Track = [[0, out], [1.3, L], [5.75, L], [6.35, r - 5], [6.7, r - 5], [8, out]]; s.dust(jek); s.who("red-cap", jek, { dir: t > 6.35 ? 0 : 2, up: hops(t, 4.85, 3) }); s.sign("note", 4.85, 5.7, L); s.me(t > 1.6 && t < 6 ? 1 : 0, hops(t, 5, 2, 4));
  } },
  { id: "he only wanted to say hello", long: (s) => 5 + (s.end - s.mid) / 62, play(s) {
    const { t, mid, r, out, end } = s, stop = mid - 12, meet = mid + 12, go = 4.5, post: Track = [[1.2, out], [2.8, stop], [go, stop], [go + (end - stop) / 62, end]], dog: Track = [[0, end], [1.3, r + 6], [2.6, r + 6], [3, meet], [go, meet], [go + 0.01, meet], [go + (end - meet) / 62, end]];
    s.who("cyclist", post, { dir: 2 }); s.dust(within(t, 2.6, 3) ? dog : [[99, 0], [100, 0]]); s.mon("Poochyena", dog, { dir: 1, pace: t < 2.6 || t > go ? 5 : 8, up: hops(t, 3.15, 3, 6, 0.32) }); s.sign("alert", 2.2, 2.75, r + 6, 26); s.sign("heart", 3.45, 4.35, meet, 28); s.me(t > 1 && t < 5 ? 1 : 0);
  } },
  { id: "fire and water", long: () => 8.6, play(s) {
    const { t, L, R, l, r, out, end } = s, gone = 6.5;
    s.who("blue-hair", [[0, out], [1.2, L], [gone + 0.5, L], [8.5, out]], { dir: 2, up: hops(t, 5.2, 2) }); s.who("red-hair", [[0, end], [1.2, R], [gone + 0.5, R], [8.5, end]], { dir: 1 });
    s.toss(1.45, L + 5, l); s.toss(1.55, R - 5, r); s.flash("Mudkip", 2, l, 2); s.flash("Torchic", 2.1, r, 1);
    const jump = Math.sin(part(t, 3.2, 3.85) * Math.PI) * 19, push = 7 * soft(part(t, 4.45, 4.9)); if (within(t, 2.42, gone)) s.mon("Mudkip", [[0, l], [9, l]], { dir: 2, up: jump, pose: within(t, 4.1, 5) ? 1 : undefined }); if (within(t, 2.52, gone)) s.mon("Torchic", [[0, r + push], [9, r + push]], { dir: 1, pose: within(t, 2.95, 3.75) ? 3 : undefined });
    s.spray("flame", 3, 0.85, r - 12, 14, l - 4, 9, 12); s.spray("drop", 4.15, 0.95, l + 12, 13, r + 2, 11, 14); s.dizzy(5, 6.3, r + 7, 24); s.sign("note", 5.15, 5.75, L); s.sign("dots", 6.2, 6.85, R);
    s.flash("Mudkip", gone, l, 2, true); s.flash("Torchic", gone, r + 7, 1, true); s.me(t > 1 && t < 6.8 ? 1 : 0);
  } },
  { id: "high five", long: (s) => 1.4 + ((s.end - s.mid) * 2) / 92, play(s, b) {
    const { mid, out, end, t } = s, near = 9, there = (end - mid - near) / 92, on = there + 0.75, a: Track = [[0, mid - near - there * 92], [there, mid - near], [on, mid - near], [on + (end - mid + near) / 92, end]], c: Track = [[0, end], [there, mid + near], [on, mid + near], [on + (mid + near - out) / 92, out]], jump = Math.sin(part(t, there, there + 0.5) * Math.PI) * 10;
    s.dust(a); s.dust(c); s.who("green-cap", c, { dir: 1, up: jump }); s.who("red-yellow-cap", a, { dir: 2, up: jump }); s.burst("star", there + 0.2, mid, 25, 15, 6, 0.5); if (within(t, there + 0.2, there + 0.32)) b.ring(mid, 24, 5, 0.9); s.me(t > there * 0.6 && t < on + 0.4 ? 1 : 0, hops(t, there + 0.3, 2, 4));
  } },
  { id: "lightning", long: () => 7.4, play(s, b) {
    const { t, L, l, r, out, end } = s, strike = 3.4, fall = part(t, strike + 0.45, strike + 0.95) ** 2, basti: Track = [[0, out - 26], [1.7, L], [5.9, L], [7.3, out - 26]], pika: Track = [[0, out], [1.7, l], [5.9, l], [7.3, out]];
    s.who("grey-hair", basti, { dir: 2, up: hops(t, 4.6, 3) }); s.mon("Pikachu", pika, { dir: 2, pace: 5, pose: within(t, 2.75, 3.5) ? 3 : undefined, up: Math.sin(part(t, 2.75, 3.5) * Math.PI) * 9 + hops(t, 4.7, 3, 5) });
    if (t < strike + 0.95) s.mon("Wingull", [[0.6, end], [2.3, r], [9, r]], { dir: 1, up: 27 + Math.sin(t * 5) * 2 - fall * 74, wings: t > strike ? 0.01 : 8, tilt: fall * 1.2 });
    if (within(t, 2.8, strike)) for (let i = 0; i < 3; i++) b.bit("spark", l + Math.sin(t * 17 + i * 2) * 13, 14 + ((t * 30 + i * 9) % 18), 0.9);
    if (within(t, strike, strike + 0.14) || within(t, strike + 0.24, strike + 0.4)) b.bolt(r, 34, t < strike + 0.2 ? 1 : 2); s.burst("spark", strike + 0.05, r, 34, 19, 7, 0.55); s.burst("drop", strike + 0.95, r, 3, 14, 5, 0.5); s.sign("heart", 4.8, 5.8, l, 31); s.me(t > 2 && t < 6 ? 1 : 0);
  } },
  { id: "up in the air", long: (s) => 1.2 + cross(s, 66), play(s, b) {
    const { t, out, end } = s, sky = s.pass(0, end + 10, out - 10, 66), ground = s.pass(0.9, end, out, 66), up = 23 + Math.sin(t * 2.1) * 4, x = s.mon("Altaria", sky, { up, wings: 5 });
    if (x !== null) { s.who("leaf-hat", [[0, x], [99, x]], { dir: 1, up: up + 11 }); for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i / 4) % 1; b.bit("leaf", x + 20 + q * 26, up + 14 - q * 12 + Math.sin(q * 9 + i) * 3, 1 - q); } }
    s.dust(ground); const y = s.who("blond-overalls", ground, { up: hops(t % 1.3, 0.7, 1, 6) }); if (y !== null) s.sign("note", 1.8, 3, y); s.me(t > 0.6 ? 1 : 0);
  } },
  { id: "an even match", long: () => 8.6, play(s, b) {
    const { t, mid, L, R, l, r, out, end } = s, one = 2.2, two = 3.6, blast = 5.1, go = 7, sway = Math.sin(t * 5) * 4;
    s.who("brown-spikes", [[0, out], [1.5, L], [go, L], [go + 1.5, out]], { dir: 2 }); s.who("red-beret", [[0, end], [1.5, R], [go, R], [go + 1.5, end]], { dir: 1 });
    // both walk up to each other once, then attack from their own side, and nobody wins
    const back = 7 * soft(part(t, blast, blast + 0.3)) * (1 - soft(part(t, 6, 6.5))), fighter = (name: string, home: number, near: number, from: number, dir: Dir, side: number) => s.mon(name, ([[0, from], [1.6, home], [one, home], [one + 0.35, near], [one + 0.7, near], [one + 1.1, home], [go, home], [go + 1.5, from]] as Track).map(([a, x]) => [a, x + (a > one + 1 && a <= go ? side * back : 0)]), { dir, pace: 8, pose: within(t, two, blast) ? 1 : undefined, up: hops(t, 6.3, 2, 4) });
    fighter("Sceptile", r, mid + 12, end + 20, 1, 1); fighter("Blaziken", l, mid - 12, out - 20, 2, -1); s.burst("star", one + 0.36, mid, 14, 13, 5, 0.45);
    if (within(t, two, blast)) { const grow = part(t, two, two + 0.25), meet = mid + sway; b.beam(l + 11, l + 11 + (meet - l - 11) * grow, 15, 4, "flame", t); b.beam(r - 11, r - 11 + (meet - r + 11) * grow, 15, 4, "leaf", t + 0.3); if (grow === 1) b.ring(meet, 15, 5 + ((t * 20) % 5), 0.9); }
    s.burst("star", blast, mid, 15, 22, 8, 0.7); s.ring(blast, mid, 15); s.sign("heart", 6.3, go + 0.1, mid, 26); s.me(t > 1.2 && t < 7.2 ? 1 : 0, hops(t, 6.3, 2, 4));
  } },
  { id: "right behind you", long: (s) => 7.2 + (s.end - s.mid) / 112, play(s, b) {
    const { t, out, end, mid } = s, a = mid - 26, c = mid + 10, scare = 6.1, run = 6.6, gil: Track = [[0, out], [1.6, a], [2.5, a], [3.8, c], [run, c], [run + (end - c) / 112, end]], p = where(gil, t);
    const back = within(t, 1.75, 2.35) || within(t, 4, 4.8), ghost = 1 - hold(t, 1.62, 2.3, 0.14) - hold(t, 3.87, 4.75, 0.14); // it is gone whenever he turns round
    if (p && t > 0.9 && t < 8) { const x = (where(gil, t - 0.45)?.x ?? out) - 25 + (t > run ? 0 : 9 * part(t, 5, 5.7)), shown = t > run ? 1 - soft(part(t, 7.1, 7.6)) : ghost; if (shown > 0.03) b.mon("Dusclops", t > run ? c - 16 : x, 2, "still", t * 1.4, Math.round(-44 * (1 - shown) + 2 + Math.sin(t * 3) * 2), {}); }
    if (t > run) s.dust(gil, 0.12); s.who("blue-spikes", gil, { dir: back ? 1 : t > 5.7 ? 1 : 2, up: hops(t, scare, 1, 8) }); if (within(t, 1.8, 2.4)) s.sign("dots", 1.8, 2.4, a); if (within(t, 4.1, 4.8)) s.sign("dots", 4.1, 4.8, c); s.sign("alert", scare, run + 0.1, c, 30); s.me(t > 1 && t < 7 ? 1 : 0);
  } },
  { id: "the one that got away", long: (s) => 5.6 + (s.end - s.L) / 100, play(s, b) {
    const { t, L, r, out, end } = s, hit = 2.35, free = 3.9, high = 20 + Math.sin(t * 6) * 2, nina: Track = [[0, out], [1.3, L], [4.9, L], [4.9 + (end - L) / 100, end]];
    if (t < hit) s.mon("Taillow", [[0.2, out], [1.7, r], [9, r]], { dir: 1, up: high, wings: 9 }); else s.flash("Taillow", hit, r, 1, true, high);
    s.toss(1.8, L + 6, r, 24); if (within(t, hit, hit + 0.4)) b.ball(5, r, 24); else if (within(t, hit + 0.4, free)) { const w = (t - 3.15) / 0.36; b.ball(w > 0 && w % 1 < 0.5 ? (Math.floor(w) % 2 ? 7 : 6) : 0, r, 24 - 20 * part(t, hit + 0.4, 3.05) ** 2); }
    s.flash("Taillow", free, r, 2, false, 16); s.burst("star", free, r, 12, 20); if (t > free + 0.42) { const q = t - free - 0.42; if (q < 1.6) b.mon("Taillow", r + q * q * 46 + q * 18, 2, "step", t * 10, 16 + q * 26, { alpha: 1 - part(q, 0.9, 1.6) }); }
    s.dust(nina); s.who("green-bandana", nina, { dir: 2, up: hops(t, free + 0.1, 1, 6) }); s.sign("alert", free + 0.1, 4.8, L); s.me(t > 1.5 && t < 5 ? 1 : t < 6.6 && t > 5 ? 2 : 0);
  } },
  { id: "wrong cave", long: (s) => 2.2 + cross(s, 92), play(s) {
    const { t, out, end } = s, tonyo = s.pass(0, end, out, 104), big = s.pass(0.7, end + 14, out - 14, 92), small = s.pass(2, end, out, 96);
    s.dust(big, 0.2); s.mon("Aggron", big, { pace: 11 }); s.dust(small); s.mon("Aron", small, { pace: 6 }); s.dust(tonyo, 0.12); const x = s.who("brown-helmet", tonyo); if (x !== null) s.sign("alert", 0.2, 3, x); s.me(t < 0.5 ? 0 : 1, hops(t, 0.75, 2, 4));
  } },
  { id: "fetch", long: () => 8.2, play(s, b) {
    const { t, L, l, r, out } = s, x = r + 8, pal: Track = [[0, out], [1.6, l - 8], [2.45, l - 8], [3.2, x - 9], [3.7, x - 9], [4.7, l - 8], [6.7, l - 8], [8.1, out - 24]], p = where(pal, t);
    s.who("white-hat", [[0, out - 24], [1.6, L], [6.7, L], [8.1, out]], { dir: 2, up: hops(t, 4.9, 2, 5) }); s.toss(2, L + 6, x - 14, 4, 0.6); if (within(t, 2.6, 3.4)) b.ball(t < 3 ? Math.floor(t * 12) % 4 : 0, x - 14 + 14 * part(t, 2.6, 3.05), 4 + hops(t, 2.6, 2, 6, 0.22));
    s.dust(pal); s.mon("Electrike", pal, { dir: t < 4.7 ? 2 : 1, pace: 7, up: hops(t, 5.4, 3, 5) }); if (p && within(t, 3.4, 5.1)) b.ball(0, p.x + (t < 3.7 ? 11 : -11), 9); s.sign("heart", 5.1, 6.6, l - 8, 25); s.me(t > 1.8 && t < 6.8 ? 1 : 0);
  } },
  { id: "something in the water", long: () => 9.2, play(s, b) {
    const { t, L, l, r, out, end } = s, leap = 5.2, q = part(t, leap, leap + 1), x0 = r + 14, x1 = l - 4;
    s.who("blue-bandana", [[0, out], [1.4, L], [7.6, L], [9.1, out]], { dir: t < 3.1 ? 2 : t < 4 ? 0 : 2, up: hops(t, leap + 0.1, 1, 6) + hops(t, 6.7, 2, 5) });
    const fin: Track = [[1.4, end], [3.2, l], [3.7, l], [4.9, x0]], f = where(fin, t); if (f) { b.mon("Sharpedo", f.x, f.dir, "pose", 3, Math.round(-17 - 18 * (1 - hold(t, 1.5, 4.65, 0.25))), {}); if (f.moving) for (let i = 0; i < 3; i++) { const k = (t * 2.4 + i / 3) % 1; b.bit("drop", f.x + (f.dir === 2 ? -1 : 1) * (7 + k * 12), 1 + Math.sin(k * Math.PI) * 5, 1 - k); } }
    if (q > 0 && q < 1) b.mon("Sharpedo", x0 + (x1 - x0) * q, 1, "pose", 3, -30 + Math.sin(q * Math.PI) * 54, { tilt: (0.5 - q) * -1.5 }); s.burst("drop", leap, x0 - 4, 3, 20, 8, 0.6); s.burst("drop", leap + 0.88, x1, 3, 20, 8, 0.6);
    s.sign("dots", 2, 3, L); s.sign("alert", leap, leap + 0.8, L); s.sign("heart", 6.6, 7.5, L); s.me(t > 2 && t < 6.8 ? 1 : 0, hops(t, 6.7, 2, 4));
  } },
  { id: "a small detour", long: (s) => 7.4 + (s.end - s.r) / 52, play(s, b) {
    const { t, R, l, r, out, end } = s, lift = 2.6, land = 5.6, k = soft(part(t, lift, lift + 0.7)) * (1 - soft(part(t, land - 0.6, land))), move = soft(part(t, lift + 0.6, land - 0.5)), x = l + (r - 8 - l) * move, spell = within(t, 2.2, land);
    s.who("white-beanie", [[0, end], [1.5, R + 3], [land + 0.7, R + 3], [land + 2, end]], { dir: 1, up: hops(t, land, 2, 5) }); if (within(t, 0, land + 2)) s.mon("Ralts", [[0, end + 18], [1.6, r + 14], [land + 0.7, r + 14], [land + 2, end + 18]], { dir: 1, pose: spell ? 2 : undefined, pace: 7 });
    const oka: Track = [[0.2, out], [2.2, l], [lift, l], [land, l], [land + 0.7, x], [land + 0.7 + (end - r) / 52, end]]; if (t < lift || t > land + 0.7) s.who("red-headband", t < lift ? oka : [[land + 0.7, r - 8], [land + 0.7 + (end - r + 8) / 52, end]]); else { b.who("red-headband", x, k > 0.05 ? ([0, 1, 3, 2] as const)[Math.floor(t * 2.5) % 4] : 0, k > 0.05 ? BEAT[Math.floor(t * 9) % 4] : 1, 22 * k + Math.sin(t * 4) * k * 2, 1); if (k > 0.05) for (let i = 0; i < 6; i++) { const a = t * 3 + (i * Math.PI) / 3; b.bit("spark", x + Math.cos(a) * 17, 22 * k + 12 + Math.sin(a) * 7, k); } }
    s.sign("alert", lift, lift + 0.8, l, 34); s.sign("dots", land, land + 0.7, r - 8); s.me(t > 1.8 && t < 6 ? 1 : 0);
  } },
  { id: "coffee to go", long: () => 8.8, play(s, b) {
    const { t, l, out, end } = s, give = 3.2, x = l + 10, y = l + 34, doc: Track = [[0.3, end], [2.6, y], [6.6, y], [8.7, end]], cafe: Track = [[0, out], [2.4, x], [6.6, x], [8.6, out]], p = where(cafe, t), q = where(doc, t);
    s.who("long-brown-hair", cafe, { dir: 2, up: hops(t, 4.6, 1, 4) }); s.who("white-shirt", doc, { dir: 1, up: hops(t, 4.5, 2, 5) }); s.cat(0, [[0.7, out], [3.4, l - 14], [6.9, l - 14], [8.7, out - 6]], { wash: within(t, 4.6, 6.2) });
    const cup = t < give ? p && p.x + (p.dir === 2 ? 8 : -8) : q && t < give + 0.4 ? x + 8 + (y - x - 16) * soft(part(t, give, give + 0.4)) : q && q.x + (q.dir === 2 ? 8 : -8); if (typeof cup === "number") { b.bit("bowl", cup, 9, 1); b.bit("steam", cup + Math.round(Math.sin(t * 4)), 15 + ((t * 5) % 3), 0.7); }
    s.sign("heart", 4.3, 5.05, y); s.sign("note", 5.65, 6.4, x); s.me(t > 2.6 && t < 6.6 ? 1 : 0);
  } },
  { id: "make a wish", long: () => 11.4, play(s, b) {
    const { t, mid, mark, l, r } = s, out = 1.7, back = 9.4, up = 19 + Math.sin(t * 2.2) * 3, fans = [["green-band", l - 22, 2.9], ["red-beret", l - 2, 3.3], ["red-yellow-cap", r + 2, 3.1], ["green-robe", r + 22, 3.6], ["green-beret", mid - 1, 4]] as const;
    if (within(t, out + 0.42, back)) { b.mon("Jirachi", mid, 1, "pose", within(t, 4.6, 8.2) ? 2 : 0, up + 10, {}); for (let i = 0; i < 3; i++) { const a = t * 1.7 + (i * Math.PI * 2) / 3; b.bit("spark", mid + Math.cos(a) * 21, up + 24 + Math.sin(a) * 9, 0.9); } }
    if (within(t, 4.4, 9.2)) for (let i = 0; i < 11; i++) { const k = (t * 0.42 + i * 0.37) % 1, fade = hold(t, 4.5, 8.6, 0.5); b.bit(i % 3 ? "spark" : "star", ((i * 0.618) % 1) * s.room + 6 - k * 14, 62 - k * 60, fade * (k > 0.75 ? (1 - k) * 4 : k < 0.12 ? k * 8 : 1)); }
    for (const [who, x, from] of fans) s.peek(who, x, hold(t, from, 9.9 + (from % 1) * 0.5), x < mid - 4 ? 2 : x > mid + 4 ? 1 : 3);
    s.toss(0.9, mark - 6, mid, 5, 0.8); s.flash("Jirachi", out, mid, 1, false, up + 10); s.flash("Jirachi", back, mid, 1, true, up + 10); s.toss(back + 0.42, mid, mark - 4, 12, 0.7, 6); s.me(t > 0.5 && t < 10.6 ? 1 : 0, hops(t, 0.75, 1, 5) + hops(t, 10.6, 2, 5));
  } },
  { id: "a flower for you", long: (s) => 8.6 + (s.mark - s.l) / 62, play(s, b) {
    const { t, l, mark, out, end } = s, bed = l + 13, pick = 5.5, give = pick + (mark - 17 - l) / 62, benji: Track = [[0, out], [1.4, l], [pick, l], [give, mark - 17], [give + 1.7, mark - 17], [give + 3, end]], kip: Track = [[0.9, out], [2.2, l - 22], [2.3, l - 22], [pick, l - 22], [pick + 1.5, out]], x = where(benji, t)?.x ?? out;
    s.burst("dust", 1.7, bed, 3, 8, 5, 0.5); if (within(t, 1.95, 3.8)) b.prop("sprout", bed, 0); else if (within(t, 3.8, 4.5)) b.prop("bud", bed, 0); else if (within(t, 4.5, pick)) b.prop("flower", bed, 0); s.burst("spark", 4.5, bed, 11, 14, 6, 0.6);
    s.mon("Mudkip", kip, { dir: 2, pace: 5, pose: within(t, 2.75, 3.9) ? 1 : undefined, up: hops(t, 4.6, 2, 4) }); s.spray("drop", 2.8, 1, l - 14, 9, bed, 5, 9); s.who("blond-overalls", benji, { dir: 2, up: hops(t, 1.5, 1, 3) + hops(t, 4.6, 2, 5) });
    if (within(t, pick, give + 0.3)) b.prop("flower", x + 9, 5); else if (within(t, give + 0.3, give + 2.5)) b.prop("flower", mark - 10, 5, 1 - part(t, give + 2, give + 2.5)); s.sign("note", 4.6, pick, l); s.sign("heart", give + 0.4, give + 1.7, mark); s.me(t > give - 1.6 && t < give + 1.7 ? 1 : 0, hops(t, give + 0.4, 3, 5));
  } },
  { id: "say cheese", long: (s) => 5.2 + (s.mark - 71 - s.L) / 95 + Math.max((s.mark - 71 - s.L) / 90 + 1.2, 1.9), play(s, b) {
    const { t, L, mark, out, end } = s, eye = L + 13, spot = mark - 71, run = 2.1, back = run + (spot - L) / 95, click = back + 1.3, bye = click + 1.3, home = bye + (spot - L) / 90, ilya: Track = [[0, out], [1.4, L], [run, L], [back, spot], [bye, spot], [home, L], [home + 0.3, L], [home + 1.1, out]];
    for (const [i, who] of ["green-jacket", "red-hood", "blue-shirt", "brown-pigtails"].entries()) { const x = mark - 15 - i * 14; s.who(who, [[0.2 + (3 - i) * 0.3, end], [1.6 + (3 - i) * 0.3, x], [bye + i * 0.15, x], [bye + 0.9 + i * 0.25, end]], { dir: 1, up: hops(t, click + 0.15 + i * 0.05, 2, 6) }); }
    s.dust(ilya); s.who("red-beret", ilya, { dir: t > back ? 1 : 2, up: hops(t, click + 0.2, 2, 6) }); const zig: Track = [[click - 1.3, out], [click - 0.1, spot - 17], [bye, spot - 17], [bye + 1.4, out]]; s.dust(zig); s.mon("Zigzagoon", zig, { dir: 1, pace: 5, up: hops(t, click + 0.15, 2, 5) });
    if (within(t, 1.5, home + 0.3)) b.prop("camera", eye, 0); if (within(t, back + 0.2, click) && t % 0.44 < 0.2) b.bit("spark", eye + 3, 18, 0.9); if (within(t, click, click + 0.5)) { const q = part(t, click, click + 0.5); b.ring(eye + 7, 11, 4 + q * 26, 1 - q); s.burst("spark", click, eye + 7, 11, 24, 9, 0.5); } s.sign("heart", click + 0.3, bye, mark - 43, 30); s.me(t > back && t < bye ? 1 : 0, hops(t, click + 0.2, 2, 6));
  } },
  { id: "room for two", long: (s) => 1 + (s.mid - 7 - s.out) / 52 + (s.end - s.mid + 7) / 46, play(s, b) {
    const { t, mid, out, end } = s, meet = (mid - 7 - out) / 52, on = meet + 1, off = on + (end - mid + 7) / 46, lia: Track = [[0, out], [meet, mid - 7], [on, mid - 7], [off, end]], eli: Track = [[0.3, end], [Math.max(0.9, meet - 0.35), mid + 8], [on, mid + 8], [off, end + 15]];
    // she holds it beside her, wide enough for two
    const x = where(lia, t)?.x ?? null, over = x === null ? null : x + 8; s.dust(t < meet ? eli : [[99, 0], [100, 0]]);
    s.who("white-beanie", lia, { dir: 2 }); s.who("green-hair", eli, { dir: 1, up: hops(t, meet + 0.4, 1, 5) }); if (over !== null) b.prop("umbrella", over, 14);
    rain(s, b, 0.1, off - 0.5, over); s.sign("alert", 0.5, Math.min(meet - 0.45, 1.35), where(eli, t)?.x ?? end); s.sign("heart", meet + 0.5, on + 0.35, over ?? mid, 38); s.sign("note", on + 1.25, on + 2.05, over ?? mid, 38); s.me(t > meet && t < off - 1 ? 1 : 0, hops(t, off - 0.5, 2, 4));
  } },
  { id: "a ball of yarn", long: () => 10.6, play(s, b) {
    const { t, L, l, r, mid, out, end } = s, yarn: Track = [[0, out], [1.7, mid], [2.4, mid], [3.4, r - 8], [4, r - 8], [5.2, l], [7.4, l]], p = where(yarn, t), mango: Track = [[0.15, out], [1.9, mid - 15], [2.4, mid - 15], [3.5, r - 23], [4.1, r - 23], [5.5, l + 14], [8.2, l + 14], [10.3, out]], mocha: Track = [[1.4, end], [3.3, r + 7], [4.4, r + 7], [6, l + 40], [8.4, l + 40], [10.4, out]];
    if (p && t < 7.4) b.prop("yarn", p.x, p.moving ? Math.abs(Math.sin(p.far / 9)) * 2 : 0); s.cat(0, mango, { wash: within(t, 6.6, 7.8) }); s.cat(1, mocha, { wash: within(t, 6.9, 8) }); const kaz: Track = [[5, out], [6.8, l - 14], [8, l - 14], [9.8, out]]; s.who("green-band", kaz, { dir: 2, up: hops(t, 7.35, 1, 4) }); const k = where(kaz, t); if (k && t >= 7.4) b.prop("yarn", k.x + (k.dir === 1 && t > 8 ? -7 : 7), 6);
    s.sign("heart", 5.8, 6.65, l + 27, 24); s.sign("note", 7.3, 8, l - 14); s.me(t > 1.4 && t < 9 ? 1 : 0, hops(t, 5.9, 2, 4)); void L;
  } },
  { id: "dance lesson", long: () => 9.6, play(s, b) {
    const { t, mid, out } = s, beat = 0.46, from = 2.2, to = from + beat * 11, face = (late: number): Dir => (t < from || t > to ? 0 : ([0, 2, 0, 1] as const)[Math.floor((t - from) / (beat * 2) + 4 - late) % 4]), jump = (late: number) => (t > from + late && t < to ? Math.abs(Math.sin(((t - from - late) / beat) * Math.PI)) * 6 : 0);
    s.who("orange-visor", [[0, out], [1.8, mid - 30], [7.6, mid - 30], [9.1, out]], { dir: face(0), up: jump(0) }); s.mon("Ralts", [[0.2, out - 4], [2, mid - 4], [7.7, mid - 4], [9.3, out]], { dir: face(0.25) === 2 ? 2 : 1, up: jump(beat / 2), pace: 7 }); s.mon("Whismur", [[0, out + 0], [2.1, mid + 24], [7.8, mid + 24], [9.5, out]], { dir: face(0.5) === 2 ? 2 : 1, up: jump(beat), pace: 7 });
    if (within(t, from, to)) { const slot = 1.65, dt = t - from, k = Math.floor(dt / slot), q = (dt % slot) / 1.05, xs = [mid - 30, mid - 4, mid + 24]; if (q < 1) b.bit("note", xs[k % 3] + Math.sin(q * 5 + k) * 3, 28 + q * 22, q < 0.15 ? q / 0.15 : q > 0.7 ? (1 - q) / 0.3 : 1); } s.sign("heart", to + 0.45, to + 1.25, mid - 4, 26); s.me(t > 1.6 && t < 8 ? (t > from && t < to ? face(0.5) : 1) : 0, jump(beat * 1.5));
  } },
  { id: "a heavy box", long: (s) => 4.7 + (s.end + 40 - s.mid) / 58, play(s, b) {
    const { t, mid, out, end } = s, stuck = mid - 14, help = 4.2, go = 4.7, box: Track = [[0, out], [2.4, stuck], [go, stuck], [go + (end + 20 - stuck) / 58, end + 20]], x = where(box, t)?.x ?? null, aron: Track = [[2.6, out], [help, stuck - 27], [go, stuck - 27], [go + (end + 47 - stuck) / 58, end + 20]];
    const push: Track = box.map(([a, v]) => [a, v - 14]); if (x !== null) b.prop("crate", x + (within(t, 2.9, 3.5) ? Math.sin(t * 40) * 0.6 : 0), 0); s.who("brown-helmet", push.map(([a, v], i) => [a, i ? v : out - 14]), { dir: t > 3.5 && t < help ? 0 : 2 }); s.mon("Aron", aron.map(([a, v], i) => [a, i === 3 ? stuck - 27 + (end + 20 - stuck) : v]), { dir: 2, pace: 4 });
    s.burst("dust", 2.9, stuck - 6, 3, 10, 5, 0.5); s.sign("dots", 2.9, 3.6, stuck - 14); s.sign("alert", help, go - 0.05, stuck - 14); if (x !== null && t > go) { s.dust(box); s.sign("heart", go + 0.55, go + 1.4, x - 27, 24); } s.me(t > 1.6 && t < go + 2 ? 1 : 0, hops(t, go + 0.2, 2, 4));
  } },
  { id: "a present", long: (s) => 3.4 + ((s.mark - 18 - s.out) / 96) * 2.1, play(s, b) {
    const { t, mark, out } = s, there = (mark - 18 - out) / 96, stay = there + 2.9, pia: Track = [[0, out - 14], [there, mark - 18], [stay, mark - 18], [stay + there, out]], x = where(pia, t)?.x ?? out, open = there + 1.2;
    s.dust(pia); s.who("brown-pigtails", pia, { dir: 2, up: hops(t, there + 0.1, 1, 4) + hops(t, open + 0.5, 3, 5) }); if (t < there + 0.4) b.prop("gift", x + 9, 5); else if (t < open + 0.1) b.prop("gift", mark - 9, 5); s.burst("star", open, mark - 9, 14, 20, 8, 0.8); s.flash("Skitty", open, mark - 36, 2); const cat: Track = [[open + 0.42, mark - 36], [stay + 0.3, mark - 36], [stay + 0.3 + there * 1.1, out]]; s.mon("Skitty", cat, { dir: 2, pace: 9, up: t < stay ? hops(t, open + 0.6, 3, 5) : 0 });
    s.sign("dots", there + 0.45, open - 0.15, mark); s.sign("heart", open + 0.55, stay - 0.2, mark); s.me(t > there * 0.5 && t < stay + 0.5 ? 1 : 0, hops(t, open + 0.4, 3, 5));
  } },
];

/** All scenes in a random order, never starting with the one that played last. Each comes up once before any comes back. */
export function shuffled(count: number, last = -1, random: () => number = Math.random): number[] {
  const all = Array.from({ length: count }, (_, i) => i); for (let i = count - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; }
  if (count > 1 && all[0] === last) { const k = 1 + Math.floor(random() * (count - 1)); [all[0], all[k]] = [all[k], all[0]]; }
  return all;
}

/** Draws one moment of a scene. */
export function play(b: Brush, scene: Scene, wide: number, t: number) { scene.play(stage(b, wide, t), b); }
/** How long a scene lasts, with a moment for the last dust to settle. */
export const lasts = (scene: Scene, wide: number) => scene.long(stage(null as unknown as Brush, wide, 0)) + 0.45;
/** Nobody on stage but Mark. */
export const rest = (b: Brush, wide: number, dir: Dir = 0) => stage(b, wide, 0).me(dir);

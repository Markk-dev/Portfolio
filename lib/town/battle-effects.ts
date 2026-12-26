import type { BattleEvent } from "./battle";
import { HIT, motionFor, weightOf } from "./battle-motion";

export type Point = { x: number; y: number };
type Pen = CanvasRenderingContext2D;
export const clamp = (q: number) => Math.max(0, Math.min(1, q));
export const part = (q: number, a: number, b: number) => clamp((q - a) / (b - a));
export const mix = (a: Point, b: Point, q: number) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q });
const { sin, cos, PI, round } = Math;
export const ink = "#17171b",
  dark = "#2b2b30",
  mid = "#8c8c93",
  pale = "#dbdbdf",
  white = "#fafafa";

export function block(g: Pen, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(round(x), round(y), round(w), round(h));
}
export function line(g: Pen, a: Point, b: Point, w: number, color: string) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  g.fillStyle = color;
  for (let i = 0; i <= n; i++) g.fillRect(round(a.x + (dx * i) / n), round(a.y + (dy * i) / n), w, w);
}
function disc(g: Pen, p: Point, r: number, color: string) {
  for (let y = -round(r); y <= r; y++) {
    const w = round(Math.sqrt(Math.max(0, r * r - y * y)));
    block(g, p.x - w, p.y + y, w * 2 + 1, 1, color);
  }
}
function ring(g: Pen, p: Point, r: number, color: string, flat = 1) {
  for (let i = 0; i < r * 6; i++) {
    const a = (i * PI) / (3 * r);
    block(g, p.x + cos(a) * r, p.y + sin(a) * r * flat, 2, 2, color);
  }
}
function star(g: Pen, p: Point, r: number) {
  block(g, p.x - r, p.y, 2 * r + 1, 1, white);
  block(g, p.x, p.y - r, 1, 2 * r + 1, white);
  block(g, p.x - 1, p.y - 1, 3, 3, white);
}
export function burst(g: Pen, p: Point, q: number, power = 1) {
  if (q <= 0 || q >= 1) return;
  g.save();
  g.globalAlpha = 1 - q * q;
  for (let i = 0; i < 18; i++) {
    const a = (i * PI) / 9 + 0.16,
      speed = (i % 2 ? 27 : 53) * power;
    const point = (r: number) => ({ x: p.x + cos(a) * r, y: p.y + sin(a) * r });
    line(g, point(q * q * speed), point(Math.sqrt(q) * speed), i % 2 ? 2 : 3, i % 3 ? white : ink);
  }
  ring(g, p, Math.sqrt(q) * 22 * power, pale);
  g.restore();
}
export function streaks(g: Pen, tick: number, dir: number, amount: number) {
  g.save();
  g.globalAlpha = amount;
  for (let i = 0; i < 44; i++) {
    const x = ((i * 71 + tick * 43) % 432) - 80;
    block(g, dir > 0 ? x : 320 - x, (i * 39) % 193, 9 + (i % 7) * 12, 1 + Number(i % 4 === 0), i % 4 ? pale : ink);
  }
  g.restore();
}
export function shockLines(g: Pen, p: Point, tick: number) {
  for (let i = 0; i < 32; i++) {
    const a = (i * PI) / 16 + 0.05 * tick,
      r = 38 + (i % 5) * 5;
    const at = (d: number) => ({ x: p.x + cos(a) * d, y: p.y + sin(a) * d });
    line(g, at(r), at(r + 33 + (i % 6) * 19), 1 + (i % 3), i % 2 ? white : ink);
  }
}

function fire(g: Pen, p: Point, r: number, phase: number) {
  disc(g, p, r, ink);
  disc(g, p, r * 0.85, pale);
  for (let i = 0; i < 4; i++) {
    const x = p.x + r * sin(i * 18 + phase) * 0.75;
    line(
      g,
      { x, y: p.y },
      { x: x + 3 * sin(phase), y: p.y - r * (1.3 + 0.6 * cos(i + phase)) },
      Math.max(2, round(r / 3)),
      i % 2 ? mid : white,
    );
  }
  disc(g, p, r * 0.48, white);
}
function lightning(g: Pen, from: Point, to: Point, phase: number) {
  let a = from;
  for (let i = 1; i <= 12; i++) {
    const b = mix(from, to, i / 12);
    if (i < 12) {
      b.y += 8 * sin(i * 12.02 + phase);
      b.x += 9 * cos(i * 4 + phase);
    }
    line(g, a, b, 5, ink);
    line(g, a, b, 3, pale);
    line(g, a, b, 1, white);
    if (i % 3 === 0) line(g, b, { x: b.x + 19 * cos(i), y: b.y - 14 }, 1, white);
    a = b;
  }
}
function rock(g: Pen, p: Point, r: number) {
  block(g, p.x - r, p.y - r * 0.6, r * 2, r * 1.6, ink);
  block(g, p.x - r * 0.7, p.y - r, r * 1.5, r * 1.65, dark);
  block(g, p.x - r * 0.55, p.y - r, r * 0.9, r * 0.45, pale);
}
export function dust(g: Pen, p: Point, q: number) {
  if (q <= 0 || q >= 1) return;
  g.save();
  g.globalAlpha = 1 - q;
  for (let i = 0; i < 15; i++) {
    const x = p.x + (i % 2 ? 1 : -1) * Math.sqrt(q) * (9 + i * 3);
    const y = p.y - 2 - Math.sin(PI * q) * (5 + (i % 4) * 5);
    disc(g, { x, y }, (1 - q) * (4 + (i % 6)), i % 3 ? pale : mid);
  }
  g.restore();
}
export function waves(g: Pen, p: Point, dir: number, tick: number) {
  for (let i = 0; i < 4; i++) {
    const r = 7 + ((tick * 5 + i * 20) % 80);
    for (let j = -r; j <= r; j++) {
      const a = j / r;
      const x = p.x + dir * cos(a) * r,
        y = p.y + sin(a) * r;
      block(g, x, y, 5, 5, ink);
      block(g, x + 1, y, 3, 3, white);
    }
  }
}

/** Projectile trajectories and secondary effects are drawn on the same pixel grid as the poses. */
export function effects(g: Pen, e: BattleEvent, src: Point, target: Point, q: number, tick: number) {
  const kind = motionFor(e),
    name = e.move!,
    dir = src.x < target.x ? 1 : -1;
  const dst = e.miss ? { x: target.x + dir * 34, y: target.y - 26 } : target;
  const travel = part(q, 0.36, HIT),
    contact = part(q, HIT, 0.74),
    heavy = weightOf(e) === "heavy";
  const ranged = ["mind", "flame", "jet", "bolt", "volley", "drain"].includes(kind);
  if (ranged && q > 0.07 && q < 0.37) {
    const r = (1 - part(q, 0.07, 0.37)) * 32;
    for (let i = 0; i < 10; i++) star(g, { x: src.x + cos(i * 2.4) * r, y: src.y + sin(i * 2.4) * r }, (i % 3) + 1);
    disc(g, src, 2 + q * 14, white);
  }
  if (kind === "cry" && q > 0.32 && q < 0.72) {
    waves(g, src, dir, tick);
    for (let i = 0; i < 4; i++) {
      const u = part(q, 0.33 + i * 0.046, 0.51 + i * 0.046);
      if (u > 0 && u < 1) ring(g, mix(src, dst, u), 5 + u * 16, i % 2 ? white : dark, 1.5);
    }
  }
  if (kind === "dance" || kind === "heal") {
    for (let i = 0; i < 13; i++) {
      const u = (q + i / 13) % 1,
        x = src.x + cos(7 * u + i * 3) * 29,
        y = src.y + 32 - u * 73;
      if (name.includes("Dance")) line(g, { x, y }, { x: x + 5, y: y - 13 }, 2, white);
      else star(g, { x, y }, 1 + round(4 * sin(PI * u)));
    }
    ring(g, src, 14 + q * 28, white, 0.32);
    if (/Iron Defense|Harden/.test(name))
      line(g, { x: src.x - 36, y: src.y - 24 + q * 50 }, { x: src.x + 36, y: src.y - 46 + q * 50 }, 3, white);
  }
  if (kind === "tremor" && q > 0.3 && q < 0.8) {
    for (let i = 0; i <= 14; i++) {
      const a = mix(src, dst, i / 14),
        u = part(q, 0.3 + i * 0.012, 0.56 + i * 0.014);
      a.y += 24 + (i % 2) * 6;
      if (u <= 0 || u >= 1) continue;
      const lift = sin(PI * u) * (12 + (i % 3) * 7);
      if (/Edge|Blades/.test(name)) {
        for (let j = 0; j < lift * 2; j++) {
          const w = (lift * 2 - j) * 0.26;
          block(g, a.x - w + dir * j * 0.26, a.y - j, w * 2, 1, ink);
          block(g, a.x - w + dir * j * 0.26, a.y - j, w * 0.65, 1, pale);
        }
      } else rock(g, { x: a.x, y: a.y - lift }, 3 + (i % 5));
    }
  }
  if (travel && q < 0.71) {
    if (kind === "bolt") {
      const p = name === "Thunder" ? { x: dst.x - 26, y: -8 } : src;
      lightning(g, p, mix(p, dst, travel), tick);
      if (contact) lightning(g, { x: dst.x + 28, y: -4 }, dst, tick + 1);
    }
    if (kind === "flame") {
      const torch = name === "Flamethrower";
      for (let i = 0; i < (torch ? 23 : 7); i++) {
        const u = part(q, 0.36 + i * 0.007, 0.5 + i * 0.007);
        if (!u || u === 1) continue;
        const p = mix(src, dst, u);
        p.y += sin(u * PI) * (torch ? sin(i + tick) * 6 : -26);
        fire(g, p, torch ? 4 + u * 9 : 3 + (i % 4), tick + i);
      }
      if (contact && !e.miss && !e.immune)
        for (let i = 0; i < 4; i++)
          fire(g, { x: dst.x + sin(i * 4) * 16, y: dst.y - contact * 17 + sin(tick + i) * 5 }, 9 + i, tick + i);
    }
    if (kind === "jet") {
      const end = mix(src, dst, travel);
      if (name === "Surf") {
        for (let i = 0; i < 18; i++) {
          const p = mix(src, end, i / 17);
          const r = 8 + i * 1.3;
          disc(g, p, r, mid);
          disc(g, { x: p.x, y: p.y - r * 0.8 }, r * 0.54, white);
        }
      } else if (name !== "Bubble Beam") {
        const width = name === "String Shot" ? 2 : name === "Origin Pulse" ? 17 : 8;
        line(g, src, end, width + 2, dark);
        line(g, src, end, width, white);
        line(g, src, end, Math.ceil(width / 3), mid);
      }
      for (let i = 0; i < 13; i++) {
        const p = mix(src, end, (i / 13 + q * 6) % 1);
        p.y += sin(i + tick * 0.5) * 9;
        if (name === "Ice Beam") star(g, p, 4);
        else ring(g, p, 2 + (i % 6), white);
      }
    }
    if (kind === "drain")
      for (let i = 0; i < 10; i++) {
        const u = (q * 4 + i / 10) % 1,
          p = mix(dst, src, u);
        p.y -= sin(u * PI) * (16 + i * 3);
        disc(g, p, 4, dark);
        disc(g, p, 2, white);
      }
    if (kind === "volley")
      for (let i = 0; i < 8; i++) {
        const u = part(q, 0.36 + i * 0.018, 0.5 + i * 0.018);
        if (!u || u === 1) continue;
        const p = mix(src, dst, u);
        if (/Rock/.test(name)) rock(g, { x: dst.x - 31 + i * 9, y: dst.y * u }, 6 + (i % 4));
        else if (name === "Swift") star(g, { x: p.x, y: p.y + sin(i) * 16 }, 7);
        else {
          p.y += sin(u * PI) * (sin(i) * 24 - 9);
          if (/Pin|Sting/.test(name)) line(g, p, { x: p.x - 9 * dir, y: p.y + dir * 4 }, 2, white);
          else {
            disc(g, p, 4, dark);
            disc(g, p, 2, pale);
          }
        }
      }
    if (kind === "mind") {
      const gaze = /Leer|Charm|Eyes/.test(name);
      const p = mix(src, dst, travel);
      if (/Moonblast|Mist Ball/.test(name)) {
        disc(g, p, 18, ink);
        disc(g, p, 16, pale);
        disc(g, p, 10, white);
      }
      if (gaze) star(g, src, 9);
      for (let i = 0; i < 4; i++) ring(g, p, 5 + ((tick * 3 + i * 7) % 29), i % 2 ? ink : white, gaze ? 0.42 : 1);
    }
  }
  if ((kind === "strike" || kind === "cut") && q > 0.435 && q < 0.59) {
    const swing = part(q, 0.435, 0.545);
    const tail = name === "Iron Tail" || name === "Blaze Kick";
    const radius = tail ? 40 : 30;
    for (let i = 0; i < 30; i++) {
      const p = swing - i / 56;
      if (p <= 0) break;
      const a = p * PI * 1.2 - PI * 0.77;
      const x = dst.x + dir * (radius * cos(a) - radius * 0.82),
        y = dst.y + radius * sin(a);
      const width = Math.ceil((1 - i / 30) * (tail ? 7 : 4));
      block(g, x - 1, y - 1, width + 2, width + 2, dark);
      block(g, x, y, width, width, white);
      if (name === "Blaze Kick" && i % 5 === 0) fire(g, { x, y }, 5, tick + i);
    }
  }
  if (name === "Aqua Jet" && q > 0.43 && q < 0.58) {
    for (let i = 0; i < 16; i++) {
      const p = mix(src, dst, Math.max(0, part(q, 0.43, 0.5) - i * 0.06));
      p.y += sin(i * 3.47 + tick) * 12;
      ring(g, p, 2 + (i % 5), pale);
    }
  }
  if (!contact || contact >= 1 || e.miss || e.immune || e.failed) return;
  if (name === "Ice Punch" || name === "Ice Fang" || name === "Ice Beam") {
    for (let i = 0; i < 8; i++) {
      const x = dst.x + cos((i * PI) / 4) * 24,
        y = dst.y + sin((i * PI) / 4) * 19;
      for (let j = -7; j < 8; j++) {
        const w = Math.ceil((8 - Math.abs(j)) * 0.6);
        block(g, x - w, y + j, w * 2, 1, dark);
        block(g, x - w, y + j, w, 1, white);
      }
    }
  }
  if (kind === "fall" || name === "Meteor Mash") {
    for (let i = 0; i < 9; i++) {
      const p = { x: dst.x, y: dst.y + 24 };
      for (let j = 0; j < 5; j++) {
        const b = { x: p.x + cos(i * 2.4 + (j % 2)) * 11, y: p.y + sin(i * 2.4 + (j % 2)) * 5 };
        line(g, p, b, 2, ink);
        p.x = b.x;
        p.y = b.y;
      }
    }
  }
  if (kind === "cut")
    for (let i = -1; i <= 1; i++) {
      const d = name === "X-Scissor" && i === 1 ? -1 : 1,
        offset = i * 8;
      const a = { x: dst.x - 32 + offset, y: dst.y + d * 32 },
        b = { x: dst.x + 32 + offset, y: dst.y - d * 32 };
      line(g, mix(a, b, contact), b, 5, ink);
      line(g, mix(a, b, contact), b, 3, white);
    }
  if (kind === "bite")
    for (let i = -2; i <= 2; i++)
      for (const sign of [-1, 1]) {
        const y = dst.y + sign * (8 + 22 * contact);
        for (let j = 0; j < 10; j++) block(g, dst.x + i * 10 + j / 2, y - sign * j, 10 - j, 1, white);
      }
  if (name === "V-create")
    for (const d of [-1, 1]) line(g, { x: dst.x + 32 * d, y: dst.y - 48 }, { x: dst.x, y: dst.y + 12 }, 7, white);
  if (name === "Blaze Kick" || name === "Fire Punch") fire(g, dst, 17, tick);
  if (e.type === "Electric" && kind === "ram") lightning(g, { x: dst.x - 15, y: dst.y - 40 }, dst, tick);
  if (weightOf(e) !== "none") burst(g, dst, contact, heavy ? 1.55 : weightOf(e) === "light" ? 0.55 : 1);
}

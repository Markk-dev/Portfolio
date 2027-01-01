// Moving water: waves that run up the beach and slide back, the open sea, the river and its waterfall. And footprints,
// which last until they fade or a wave takes them.
import { TONE, noise } from "./brush";
import { compactInPlace, inFrustum, pointInFrustum } from "./cull";
import { H, RIVER, TILE, W, bend, coast, ground, inWater, onSand, things, type Dir } from "./map";

type G = CanvasRenderingContext2D;
type View = { x: number; y: number; w: number; h: number };
const BEAT = 5200, OUT = 66, END = W * TILE, LEFT = RIVER[0] * TILE, RIGHT = RIVER[1] * TILE, MOUTH = (LEFT + RIGHT) / 2, SPRING = 47 * TILE + 2;
const ease = (q: number) => q * q * (3 - 2 * q);
/** Precomputed coastline profile so sea() never evaluates four trig calls per column every frame. */
const COAST_LUT = Float32Array.from({ length: END + 1 }, (_, x) => coast(x));
const coastAt = (x: number) => COAST_LUT[x < 0 ? 0 : x > END ? END : x | 0];

/** Reusable flat Int16 buffer for wave bars (zero per-frame array/tuple GC) with horizontal run-length merging. */
class BarPool {
  private buf = new Int16Array(512 * 3);
  private len = 0;

  clear() {
    this.len = 0;
  }

  push(x: number, y: number, h: number) {
    if (this.len + 3 > this.buf.length) {
      const next = new Int16Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.len++] = x;
    this.buf[this.len++] = y;
    this.buf[this.len++] = h;
  }

  flush(g: G, tone: string, colW: number) {
    if (!this.len) return;
    g.fillStyle = tone;
    let i = 0;
    while (i < this.len) {
      const x0 = this.buf[i], y0 = this.buf[i + 1], h0 = this.buf[i + 2];
      let w = colW;
      i += 3;
      while (i < this.len && this.buf[i] === x0 + w && this.buf[i + 1] === y0 && this.buf[i + 2] === h0) {
        w += colW;
        i += 3;
      }
      g.fillRect(x0, y0, w, h0);
    }
  }
}

/** Which wave a column is on, and how far through it is. Neighbouring columns are a little apart, so the line bends. */
const beat = (x: number, now: number) => { const p = now / BEAT + Math.sin(x / 83) * 0.13 + Math.sin(x / 34 + 1) * 0.05, n = Math.floor(p); return [n, p - n] as const; };
/** How far this wave reaches up the sand. */
const reach = (x: number, n: number) => (15 + Math.sin(x * 0.041 + n * 2.1) * 5 + Math.sin(x * 0.12 + n * 1.3) * 2.5) * Math.min(1, Math.max(0, Math.abs(x - MOUTH) - 58) / 40);
const swash = (s: number) => (s < 0.3 ? ease(s / 0.3) : 1 - ease((s - 0.3) / 0.7));
/** Which wave is coming in at this spot and how far it is, from 0 (it breaks) to 1. */
export const breaking = (x: number, now: number) => beat(x, now);
/** The edge of the water just now, in pixels from the top. */
export const tide = (x: number, now: number) => { const [n, s] = beat(x, now); return coastAt(x) - reach(x, n) * swash(s); };

/**
 * How far somebody sinks in at this spot, in pixels: ankles at the edge, and up to the chest where the shallows end.
 * "tall" is their height, because the same water covers less of a big Pokémon.
 */
export function sinks(x: number, y: number, tall: number): number {
  if (!inWater(Math.floor(x / TILE), Math.floor((y - 5) / TILE)) && !inWater(Math.floor(x / TILE), Math.floor(y / TILE))) return 0;
  const out = Math.max(y - coastAt(x), Math.abs(x - MOUTH) < 66 && y > 37 * TILE ? 12 : 0), deep = Math.max(0, Math.min(14, (out + 3) * 0.42));
  return Math.min(tall * 0.5, Math.max(4, deep * (0.62 + tall / 80)));
}

export function openShore() {
  const prints: { x: number; y: number; dir: Dir; foot: number; at: number }[] = [];
  const rocks = things.filter((t) => t.art === "searock");
  const wet = new BarPool(), sheet = new BarPool(), foam = new BarPool(), lace = new BarPool();
  const shade = new BarPool(), crest = new BarPool(), back = new BarPool(), spray = new BarPool();

  const river = (g: G, now: number, v: View) => {
    if (v.x > RIGHT + 60 || v.x + v.w < LEFT - 60) return;
    const top = 15 * TILE, foot = 39 * TILE, over = [33 * TILE - 2, 35 * TILE + 5];
    g.fillStyle = "rgb(226 226 231 / .5)";
    for (let i = 0; i < 34; i++) {
      const speed = 20 + noise(i, 1) * 14, y = top + ((noise(i, 2) * 400 + (now / 1000) * speed) % (foot - top)), long = 3 + Math.floor(noise(i, 3) * 5);
      if (y + long < v.y || y > v.y + v.h || (y + long > over[0] && y < over[1])) continue;
      const x = LEFT + 6 + Math.floor(noise(i, 4) * 35 + Math.sin(y / 17 + i) * 1.5 + bend(y));
      if (x < v.x - 2 || x > v.x + v.w + 2) continue;
      g.fillRect(x, Math.round(y), 1, long);
    }
    // the spring that comes down the mountain into the pond
    if (v.y < 9 * TILE && v.x + v.w > SPRING - 8 && v.x < SPRING + 20) {
      for (let x = SPRING; x < SPRING + 12; x += 2) for (let y = 0; y < 8 * TILE - 2; y += 13) {
        if (y + 13 < v.y || y > v.y + v.h) continue;
        const a = y + ((now / 1000) * (46 + noise(x, 5) * 26) + noise(x, 6) * 40) % 13, wide = x === SPRING || x === SPRING + 10; g.fillStyle = wide ? TONE[3] : TONE[4]; g.fillRect(x, y, 2, 13); g.fillStyle = TONE[5]; g.fillRect(x, Math.round(a), 2, wide ? 3 : 7);
      }
      for (let i = 0; i < 4; i++) { const q = (now / 800 + i * 0.3) % 1, r = 2 + Math.sin(q * Math.PI) * 2; g.fillStyle = TONE[5]; g.fillRect(Math.round(SPRING + 1 + i * 3 - r), Math.round(8 * TILE - 2 - r / 2), Math.round(r * 2), Math.round(r)); }
    }
    // the fall: long strands, each at its own speed
    const from = 13 * TILE - 3, fall = 35;
    if (inFrustum(v, LEFT - 6, from - 4, RIGHT - LEFT + 12, fall + 24)) {
      for (let x = LEFT; x < RIGHT; x += 2) {
        const speed = 58 + noise(x, 1) * 34, shift = noise(x, 2) * 60; g.fillStyle = noise(x, 4) > 0.6 ? TONE[3] : TONE[4]; g.fillRect(x, from, 2, fall); g.fillStyle = TONE[5];
        for (let y = -20; y < fall; y += 17) { const a = y + ((now / 1000) * speed + shift) % 17, t = Math.max(0, a), b = Math.min(fall, a + 9); if (b > t) g.fillRect(x, Math.round(from + t), 2, Math.round(b - t)); }
      }
      g.fillStyle = TONE[1]; g.fillRect(LEFT - 1, from + 2, 2, fall - 2); g.fillRect(RIGHT - 1, from + 2, 2, fall - 2); g.fillStyle = TONE[5]; g.fillRect(LEFT + 1, from, RIGHT - LEFT - 2, 2);
      for (let i = 0; i < 9; i++) { const q = (now / 900 + i * 0.37) % 1, x = LEFT + 3 + i * 5, r = 3 + Math.sin(q * Math.PI) * 2.4, y = from + fall + Math.sin(i * 2) * 1.5; g.fillStyle = TONE[5]; g.globalAlpha = 0.95; g.fillRect(Math.round(x - r), Math.round(y - r / 2), Math.round(r * 2), Math.round(r)); g.fillRect(Math.round(x - r / 2), Math.round(y - r), Math.round(r), Math.round(r * 2)); g.globalAlpha = 0.34 * (1 - q); g.fillRect(Math.round(x - 3 + Math.sin(i + now / 900) * 2), Math.round(y - 4 - q * 13), 6, 3); }
      g.globalAlpha = 1;
    }
  };
  const sea = (g: G, now: number, v: View, step: 1 | 2) => {
    if (v.y + v.h < 38 * TILE) return;
    const x0 = Math.max(0, Math.floor(v.x / step) * step), x1 = Math.min(END - 1, Math.ceil(v.x + v.w));
    const j0 = Math.max(Math.floor((41.5 * TILE) / 12), Math.floor((v.y - 8) / 12));
    const j1 = Math.min(Math.ceil((H * TILE) / 12), Math.ceil((v.y + v.h + 8) / 12));
    // short glints further out (frustum-culled vertically & horizontally)
    for (let j = j0; j < j1; j++) for (let i = Math.floor(x0 / 26); i <= x1 / 26 + 2; i++) {
      const k = noise(i, j), t = (now / (2600 + k * 1800) + k * 7) % 1, x = Math.round(i * 26 + k * 18 + (j % 2) * 13 - t * 5), y = Math.round(j * 12 + noise(j, i) * 7), a = Math.sin(t * Math.PI), long = 3 + Math.round(a * 5);
      if (y < v.y - 2 || y > v.y + v.h + 2 || y < coastAt(x) + 26 || y > H * TILE - 3 || !"~s".includes(ground[Math.min(H - 1, y >> 4)][Math.max(0, Math.min(W - 1, x >> 4))])) continue;
      g.fillStyle = `rgb(232 232 236 / ${a * 0.5})`; g.fillRect(x, y, long, 1); g.fillRect(x - 2, y - 1, 2, 1); g.fillRect(x + long, y - 1, 2, 1);
    }
    wet.clear(); sheet.clear(); foam.clear(); lace.clear(); shade.clear(); crest.clear(); back.clear(); spray.clear();
    let faint = 0;
    const vBottom = v.y + v.h + 4;
    for (let x = x0; x <= x1; x += step) {
      const c = coastAt(x), [n, s] = beat(x, now), far = reach(x, n), line = Math.round(c - far * swash(s)), open = Math.abs(x - MOUTH) > 60, thin = Math.min(1, (Math.abs(x - MOUTH) - 60) / 30); // the surf dies down beside the river mouth
      if (open) {
        if (s > 0.3) { const y = Math.round(c - far); if (line > y) wet.push(x, y, line - y); faint = Math.max(faint, 1 - ease((s - 0.3) / 0.7) * 0.75); }
        // the front is a row of round lumps of foam. It is thick when the wave breaks and thins out on its way back
        const full = s < 0.34 ? 1 : 1 - ((s - 0.34) / 0.66) * 0.75, lump = Math.abs(Math.sin(x * 0.17 + n * 2.3 + Math.sin(x * 0.05) * 1.4)), up = Math.round(lump * 3 * full), thick = Math.round(Math.max(1, (2.4 + lump * 2.6) * full) * thin);
        sheet.push(x, line, Math.round(c + 5 * thin) - line); if (thick) { foam.push(x, line - up, thick); shade.push(x, line - up - 1, 1); }
        for (const [j, gap] of [[0, 0.1], [1, 0.45]]) if (Math.sin(x * (0.23 + j * 0.08) + n * 2.4 + j) + Math.sin(x * 0.61 + n + j) * 0.6 > gap) lace.push(x, line + 5 + j * 4 + Math.round(Math.sin(x * 0.21 + n + j * 2) * 1.6), 1);
        // spray, just as it breaks
        if (s < 0.3 && noise(x, n) > 0.8) { const q = s / 0.3, high = 4 + noise(x, n + 5) * 9; spray.push(x + Math.round((noise(x, n + 9) - 0.5) * 8 * q), Math.round(line - up - Math.sin(q * Math.PI) * high), noise(x, n + 2) > 0.5 ? 2 : 1); }
      }
      // three crests on their way in. The nearer they are, the fuller they get
      for (let j = 0; j < 3; j++) {
        const id = n + 1 + j, d = (OUT * (j + 1 - s)) / 3;
        if (c + d - 4 > vBottom) continue;
        const full = Math.sin(x * 0.043 + id * 2.3) + Math.sin(x * 0.13 + id) * 0.45; const more = full + 1 - (d / OUT) * 1.9; if (more < 0 || (!open && d < 12)) continue;
        const y = Math.round(c + d + Math.sin(x * 0.075 + id * 1.7) * 2.2), thick = Math.max(1, Math.round(Math.min(1, more * 1.6) * (d < 24 ? 4 : d < 46 ? 3 : 2) - Math.abs(Math.sin(x * 0.2 + id)) * 1.1));
        crest.push(x, y, thick); shade.push(x, y - 1, 1); back.push(x, y + thick, d < 40 ? 2 : 1);
      }
    }
    wet.flush(g, `rgb(96 96 106 / ${0.26 * faint})`, step);
    sheet.flush(g, "rgb(186 186 193 / .86)", step);
    back.flush(g, "rgb(200 200 206 / .5)", step);
    shade.flush(g, "rgb(72 72 80 / .3)", step);
    crest.flush(g, TONE[5], step);
    lace.flush(g, "rgb(240 240 243 / .75)", step);
    foam.flush(g, "#f4f4f6", step);
    spray.flush(g, "#f8f8fa", step);
    // the sea breaks on the rocks (frustum-culled per rock)
    g.fillStyle = "#f0f0f3";
    for (const [i, t] of rocks.entries()) {
      const rx = t.x * TILE + 16, y = (t.y + 1) * TILE;
      if (!inFrustum(v, rx - 22, y - 8, 44, 14)) continue;
      const wide = 18 + Math.round(Math.sin(now / 640 + i) * 2);
      for (let x = -wide; x <= wide; x += step) if (noise(x + Math.floor(now / 420) * 3, i) > 0.22) g.fillRect(rx + x, Math.round(y - 3 + Math.sin(x * 0.5 + now / 300) * 0.9 + (Math.abs(x) > 15 ? -2 : 0)), step, 2);
    }
  };
  return {
    /** Somebody has put a foot down. */
    step(x: number, y: number, dir: Dir, foot: number, now: number) { if (!onSand(x, y)) return; prints.push({ x: x * TILE + 8, y: y * TILE + 13, dir, foot, at: now }); if (prints.length > 90) prints.shift(); },
    /** Everything that moves on the ground, before anybody stands on it. */
    draw(g: G, now: number, v: View, lite = false) {
      compactInPlace(prints, (p) => now - p.at < 9000 && tide(p.x, now) > p.y + 1);
      for (const p of prints) {
        if (!pointInFrustum(v, p.x, p.y, 10)) continue;
        g.fillStyle = `rgb(70 70 78 / ${0.34 * (1 - (now - p.at) / 9000)})`;
        const flat = p.dir === 1 || p.dir === 2, s = p.foot ? 1 : -1;
        if (flat) { g.fillRect(p.x - 5, p.y + s, 3, 2); g.fillRect(p.x + 3, p.y - s, 3, 2); }
        else { g.fillRect(p.x - 3, p.y - 3 * s, 2, 3); g.fillRect(p.x + 2, p.y + 3 * s, 2, 3); }
      }
      river(g, now, v);
      sea(g, now, v, lite ? 2 : 1);
    },
  };
}

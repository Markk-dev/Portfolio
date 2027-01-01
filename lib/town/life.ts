// The small things that make the town feel lived in. None of it matters to the game.
import { at, type Art } from "./art";
import type { Festival } from "./calendar";
import { GREY } from "./ground";
import { H, PATCHES, TILE, W, flowers, things } from "./map";

type G = CanvasRenderingContext2D;
type View = { x: number; y: number; w: number; h: number };
type Item = { y: number; draw: () => void };
type Point = readonly [number, number];

const TONE = [...GREY, "#ececef"], WIDE = W * TILE, HIGH = H * TILE, TURN = Math.PI * 2;
const chance = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = (q: number) => q * q * (3 - 2 * q);

const sheets = new Map<string, HTMLCanvasElement>();
/** Draws a small picture made of rows. Digits are the five greys and white, and "left" turns it around. */
function stamp(g: G, rows: string[], x: number, y: number, left = false) {
  const k = rows.join("") + left; let c = sheets.get(k);
  if (!c) { c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length; const p = c.getContext("2d")!; rows.forEach((r, j) => [...r].forEach((t, i) => { if (t !== ".") { p.fillStyle = TONE[+t]; p.fillRect(left ? r.length - 1 - i : i, j, 1, 1); } })); sheets.set(k, c); }
  g.drawImage(c, Math.round(x), Math.round(y));
}

// every one faces right
const BIRD = { stand: ["..000..", ".04440.", "0344400", "033330.", ".0000..", "..0.0.."], peck: [".......", "..000..", ".034440", "0333400", ".0000.0", "..0.0.."], up: ["0...0..", "040.040", ".044440", ".033400", "..000.."], down: ["..000..", ".044440", "0333400", "030030.", "0..0..."] };
const DUCK = [["......000..", ".....05550.", ".....050520", "0....05550.", "05000455500", "05544455550", ".034444440.", "..0000000.."], ["......000..", ".....05550.", ".....050520", ".0...05550.", "05500455500", "05544455550", ".034444440.", "..0000000.."]];
const DUCKLING = ["...00..", "..0440.", "0.04010", "044440.", ".0000.."];
const RABBIT = { sit: ["....0.0.", "....0505", "....0505", "..000550", ".0555050", "05555550", "0555550.", "0000000."], hop: ["....00..", "....0550", "..000550", ".0555050", "05555550", "055550..", "00..00.."] };
const PASSING = [["0.......0", "50.....05", ".550.055.", "..05550..", "...000..."], [".........", "...000...", "055555550", "000555000", "...000..."], ["...000...", "..05550..", ".5505055.", "50.000.05", "0.......0"]];
const WINGS = [["55.55", "55055", ".505."], [".5.5.", ".505.", "..0.."], ["..5..", "..0..", "..0.."]];
const BAT = [["00.....00", "000.0.000", ".0000000.", "..00000..", "...0.0..."], ["...0.0...", ".0000000.", "000000000", "00..0..00", "0.......0"]];
const FISH = ["..000..", ".04440.0", "0404440", ".03330.0", "..000.."].map((r) => r.padEnd(8, "."));

const CRAB = [["0.......0", "00.0.0.00", ".0033300.", "..03330..", ".0.0.0.0."], [".........", "00.0.0.00", "000333000", "..03330..", "0..0.0..0"]];
const FLAME = [["...5...", "..05...", "..0550.", ".05350.", ".053350", "0533350", ".00000."], ["....5..", "...50..", ".0550..", ".05350.", "053350.", "0533350", ".00000."], ["..5....", "..050..", "..0550.", ".053350", "0533350", "0533350", ".00000."]];
/** Leans a tree by one pixel as a gust passes over the town. */
export const gust = (x: number, y: number, now: number) => (Math.sin(now / 1300 - x * 0.42 - y * 0.24) + Math.sin(now / 5200 + x * 0.07) * 0.5 > 1.12 ? 1 : 0);

export function openLife(art: Art) {
  // sparrows on the paths. They leave when somebody comes close, and come back later
  const birds = ([[20, 22], [31, 27], [33, 27], [37, 34], [28, 11], [10, 21]] as Point[]).map(([x, y], i) => ({ x: x * TILE + 4 + chance(i) * 8, y: y * TILE + 6 + chance(i + 9) * 8, home: [x, y] as Point, left: i % 2 === 0, gone: 0, back: 0, away: 1, seed: i }));
  const patches = flowers.filter((_, i) => i % 4 === 0).map(([x, y]) => [x * TILE + 8, y * TILE + 4] as Point);
  const chimney = things.find((t) => t.art === "houseA"), mast = things.find((t) => t.art === "houseB"), camp = things.find((t) => t.art === "fire");
  const flame = (g: G, now: number) => { if (!camp) return; const x = camp.x * TILE + 8, y = (camp.y + 1) * TILE - 7; stamp(g, FLAME[Math.floor(now / 130) % 3], x - 3, y - 6); };
  const corner = (t: { art: string; x: number; y: number; h: number }) => [t.x * TILE, (t.y + t.h) * TILE - at[t.art][3]] as const;
  const near = (v: View, x: number, y: number, r = 24) => x > v.x - r && y > v.y - r && x < v.x + v.w + r && y < v.y + v.h + r;
  /** Precomputed deterministic seeds for falling leaves/snow so above() avoids 800+ Math.sin calls per frame. */
  const driftSeeds = Array.from({ length: 210 }, (_, i) => ({
    speed: 0.7 + chance(i) * 0.6,
    x0: chance(i + 40) * WIDE,
    y0: chance(i + 80) * HIGH,
    kind: chance(i + 200),
  }));

  return {
    /** What lies flat on the grass: a picnic blanket near Tess. */
    under(g: G, v: View) {
      const x = 52 * TILE + 6, y = 35 * TILE + 5; if (!near(v, x, y, 40)) return;
      g.fillStyle = TONE[0]; g.fillRect(x, y + 1, 32, 15); g.fillRect(x + 1, y, 30, 17);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { g.fillStyle = TONE[(i + j) % 2 ? 5 : i % 2 ? 3 : 2]; g.fillRect(x + 1 + i * 3, y + 1 + j * 3, 3, 3); }
      stamp(g, ["..0000..", ".0....0.", "00000000", "04343430", "03434340", "00000000"], x + 18, y + 2); stamp(g, [".000.", "05550", "04440", ".000."], x + 7, y + 8);
    },
    /** Ducks, sparrows and, at Easter, rabbits. They stand among people, so they are sorted with them. */
    among(g: G, now: number, v: View, night: number, people: Point[], day: Festival | null): Item[] {
      const list: Item[] = [], late = night > 0.6;
      // a family of ducks going round the pond
      for (let i = 0; i < 3; i++) {
        const a = now / 6400 - i * (i > 1 ? 0.72 : 0.84), x = 47.5 * TILE + Math.cos(a) * 34, y = 9.6 * TILE + Math.sin(a) * 11; if (!near(v, x, y)) continue;
        const left = Math.sin(a) > 0, sit = Math.round(Math.sin(now / 520 + i) * 0.6);
        list.push({ y, draw: () => { g.fillStyle = "rgb(219 219 223 / .6)"; const back = left ? 1 : -1; g.fillRect(Math.round(x + back * 9) - 2, Math.round(y), 4, 1); if (Math.sin(now / 300 + i) > 0) g.fillRect(Math.round(x + back * 12) - 1, Math.round(y) - 2, 3, 1); if (i < 2) stamp(g, DUCK[Math.floor(now / 380 + i) % 2], x - 5, y - 7 + sit, left); else stamp(g, DUCKLING, x - 3, y - 4 + sit, left); } });
      }
      for (const b of birds) {
        const scared = people.some(([x, y]) => Math.hypot(x - b.x, y - b.y) < 24);
        if (late && !b.gone) continue; // asleep somewhere
        if (!b.gone && scared) { b.gone = now; b.away = people.some(([x]) => x < b.x) ? 1 : -1; b.left = b.away < 0; }
        const q = b.gone ? (now - b.gone) / 1100 : 0;
        if (b.gone && q >= 1) { if (now - b.gone > 9000 + chance(b.seed) * 6000 && !scared && !late) { b.gone = 0; b.back = now; b.x = b.home[0] * TILE + 3 + chance(now) * 10; b.y = b.home[1] * TILE + 5 + chance(now + 1) * 9; } continue; }
        const land = Math.max(0, 1 - (now - b.back) / 900), fly = b.gone ? q : land; if (!near(v, b.x, b.y, 60)) continue;
        const beat = Math.floor(now / 90 + b.seed) % 2 ? BIRD.up : BIRD.down, x = b.x + (b.gone ? b.away : -1) * fly * fly * 74, y = b.y - fly * 58;
        const turn = Math.floor(now / 760 + b.seed * 3.7), mood = chance(turn + b.seed * 50); if (!fly && turn % 5 === 0) b.left = mood > 0.5;
        const pecks = mood > 0.55 && Math.floor(now / 190) % 2 === 0, hop = mood < 0.2 ? Math.abs(Math.sin(now / 95)) * 2 : 0;
        list.push({ y: b.y + 1, draw: () => { if (!b.gone || q < 0.8) { g.fillStyle = "rgb(43 43 48 / .25)"; g.fillRect(Math.round(x) - 2, Math.round(b.y), 5, 1); } stamp(g, fly ? beat : pecks ? BIRD.peck : BIRD.stand, x - 3, y - 6 - hop, b.gone ? b.away < 0 : b.left); } });
      }
      if (camp && near(v, camp.x * TILE, camp.y * TILE)) list.push({ y: (camp.y + 1) * TILE - 1, draw: () => { flame(g, now); for (let i = 0; i < 4; i++) { const q = (now / 1700 + i / 4) % 1; g.globalAlpha = 1 - q; g.fillStyle = TONE[5]; g.fillRect(Math.round(camp.x * TILE + 8 + Math.sin(q * 7 + i * 2) * 4), Math.round(camp.y * TILE + 4 - q * 18), 1, 1); } g.globalAlpha = 1; } });
      // two crabs that never walk straight ahead
      for (const [i, hx] of [430, 610].entries()) {
        const beat = now / 2600 + i * 0.5, k = Math.floor(beat), q = Math.min(1, (beat - k) * 2.4), spot = (n: number) => hx + (chance(n * 7 + i) - 0.5) * 46, x = spot(k) + (spot(k + 1) - spot(k)) * ease(q), y = 37.7 * TILE + i * 5; if (!near(v, x, y)) continue;
        list.push({ y: y + 1, draw: () => stamp(g, CRAB[q < 1 ? Math.floor(now / 110) % 2 : 0], x - 4, y - 5) });
      }
      if (day === "easter") for (const [i, [hx, hy]] of ([[23, 28], [35, 29], [11, 12]] as Point[]).entries()) {
        const beat = now / 1500 + i * 0.37, k = Math.floor(beat), q = Math.min(1, (beat - k) * 3.2), spot = (n: number) => [hx * TILE + 8 + (chance(n + i * 91) - 0.5) * 34, hy * TILE + 8 + (chance(n * 3 + i * 17) - 0.5) * 16] as const, [ax, ay] = spot(k), [bx, by] = spot(k + 1);
        const x = ax + (bx - ax) * ease(q), y = ay + (by - ay) * ease(q); if (!near(v, x, y)) continue;
        list.push({ y: y + 2, draw: () => { g.fillStyle = "rgb(43 43 48 / .28)"; g.fillRect(Math.round(x) - 3, Math.round(y), 7, 1); stamp(g, q < 1 ? RABBIT.hop : RABBIT.sit, x - 4, y - 8 - Math.sin(q * Math.PI) * 6, bx < ax); } });
      }
      return list;
    },

    /** Over the rooftops: smoke, butterflies, birds passing by, and whatever the wind carries. Drawn before it gets dark. */
    above(g: G, now: number, v: View, night: number, day: Festival | null, lite = false) {
      if (chimney) {
        const [x, y] = corner(chimney);
        if (near(v, x + 68, y - 14, 48)) {
          for (let i = 0; i < 5; i++) { const q = (now / 5200 + i / 5) % 1, r = 1.5 + q * 4, px = x + 62 + q * q * 20 + Math.sin(now / 900 + i) * 1.4, py = y + 1 - q * 30; g.globalAlpha = (1 - q) * 0.62; g.fillStyle = TONE[5]; g.fillRect(Math.round(px - r), Math.round(py - r / 2), Math.round(r * 2), Math.round(r)); g.fillRect(Math.round(px - r / 2), Math.round(py - r), Math.round(r), Math.round(r * 2)); }
          g.globalAlpha = 1;
        }
      }
      // a fish jumps out of the sea now and then
      if (v.y + v.h > 41 * TILE) {
        const k = Math.floor(now / 7600), q = (now - k * 7600) / 850, x = v.x + v.w * (0.2 + chance(k) * 0.6), y = 43 * TILE + 4 + chance(k + 3) * 18, side = chance(k + 5) > 0.5 ? 1 : -1;
        if (q < 1.7 && near(v, x, y) && x < 56 * TILE) { if (q < 1) stamp(g, FISH, x - 4 + side * (q - 0.5) * 20, y - 6 - Math.sin(q * Math.PI) * 15, side < 0); g.fillStyle = TONE[5]; for (const [from, dx] of [[0, -9], [0.95, 9]]) { const r = (q - from) / 0.7; if (r > 0 && r < 1) { g.globalAlpha = 1 - r; const cx = Math.round(x + side * dx), s = Math.round(3 + r * 7); g.fillRect(cx - s, y, 3, 1); g.fillRect(cx + s - 3, y, 3, 1); g.fillRect(cx - s + 3, y - 2, s * 2 - 6, 1); g.fillRect(cx - s + 3, y + 2, s * 2 - 6, 1); } } g.globalAlpha = 1; }
      }
      if (night < 0.5) {
        for (const [i, [x, y]] of patches.entries()) {
          if (!near(v, x, y, 32)) continue;
          const t = now / 1000 + i * 7.3, away = Math.max(0, Math.sin(t * 0.33)), px = x + Math.sin(t * 0.9) * 22 * away + Math.sin(t * 2.3) * 5 * away, py = y - 3 + Math.cos(t * 0.7) * 11 * away - Math.abs(Math.sin(t * 3.1)) * 4 * away; if (!near(v, px, py, 6)) continue;
          stamp(g, WINGS[away ? [0, 1, 2, 1][Math.floor(now / 85 + i) % 4] : Math.floor(now / 900 + i) % 2 ? 0 : 2], px - 2, py - 1);
        }
        // a few birds cross the sky, with their shadows on the ground
        const k = Math.floor(now / 21_000), q = (now - k * 21_000) / 9000;
        if (q < 1) { const right = chance(k) > 0.5, y0 = v.y + v.h * (0.12 + chance(k + 2) * 0.45); for (let i = 0; i < 5; i++) { const lag = Math.abs(i - 2) * 11, p = (v.w + 120) * q - 60 - lag, x = v.x + (right ? p : v.w - p), y = y0 + (i - 2) * 9 - q * 16; if (!near(v, x, y + 20, 32)) continue; const up = Math.floor(now / 170 + i * 1.7) % 3; g.fillStyle = "rgb(43 43 48 / .16)"; g.fillRect(Math.round(x) - 3, Math.round(y) + 46, 7, 2); stamp(g, PASSING[up], x - 4, y - 2); } }
      }
      // leaves on an ordinary day, and what suits the festival on the others. They live on the map, so they stay put when you walk
      const [baseMany, fall, side] = day === "christmas" ? [210, 15, 5] : day === "newyear" ? [150, 17, 6] : day === "valentine" ? [84, 9, 10] : day === "pahiyas" || day === "easter" ? [60, 9, 11] : [22, 8, 13];
      const many = lite ? Math.ceil(baseMany * 0.55) : baseMany;
      const s = now / 1000;
      for (let i = 0; i < many; i++) {
        const d = driftSeeds[i], x = (d.x0 + s * side * d.speed + Math.sin(s * 0.8 + i) * 6) % WIDE, y = (d.y0 + s * fall * d.speed) % HIGH; if (!near(v, x, y, 3) || (!day && (y > 37 * TILE || y < 7 * TILE))) continue;
        const px = Math.round(x), py = Math.round(y), turn = Math.floor(s * 3 + i) % 4, kind = d.kind;
        if (day === "christmas") { if (kind > 0.72) { g.fillStyle = "rgb(43 43 48 / .16)"; g.fillRect(px, py + 2, 2, 1); } g.fillStyle = "#f4f4f6"; g.globalAlpha = kind > 0.4 ? 0.95 : 0.7; g.fillRect(px, py, kind > 0.72 ? 2 : 1, kind > 0.72 ? 2 : 1); g.globalAlpha = 1; }
        else if (day === "newyear") { g.fillStyle = TONE[kind > 0.6 ? 5 : kind > 0.3 ? 0 : 2]; g.fillRect(px, py, turn % 2 ? 2 : 1, turn % 2 ? 1 : 2); }
        else if (day === "valentine" && kind > 0.62) stamp(g, ["5.5", "555", ".5."], px, py);
        else { g.fillStyle = TONE[0]; g.fillRect(px - (turn % 2), py + 1, 3, 1); g.fillStyle = TONE[day ? 5 : kind > 0.5 ? 4 : 3]; if (turn % 2) g.fillRect(px - 1, py, 3, 1); else { g.fillRect(px, py - 1, 2, 2); } }
      }
    },

    /** After dark: fireflies, the light on the studio's mast, bats on Halloween and fireworks. "shells" is how many of those may be up at once, and 1 means a small one now and then. */
    after(g: G, now: number, v: View, night: number, day: Festival | null, shells = 0) {
      if (night < 0.35) return;
      if (mast) { const [x, y] = corner(mast); if (near(v, x + 60, y, 16) && Math.floor(now / 900) % 2) { g.fillStyle = "#ffffff"; g.fillRect(x + 60, y, 1, 2); g.globalAlpha = 0.3; g.fillRect(x + 59, y - 1, 3, 4); g.globalAlpha = 1; } }
      if (camp && near(v, camp.x * TILE, camp.y * TILE)) flame(g, now);
      if (day !== "christmas") for (const [p, [x, y, w, h]] of PATCHES.entries()) {
        if (x * TILE + w * TILE + 14 < v.x || x * TILE - 14 > v.x + v.w || y * TILE + h * TILE + 14 < v.y || y * TILE - 14 > v.y + v.h) continue;
        for (let i = 0; i < 5; i++) {
          const t = now / 1000 + i * 3.1 + p * 1.7, px = Math.round((x + chance(i + p * 9) * w) * TILE + Math.sin(t * 0.5) * 9), py = Math.round((y + chance(i + p * 9 + 4) * h) * TILE + Math.cos(t * 0.7) * 6 - 4), glow = Math.sin(t * 1.4); if (glow < 0.1 || !near(v, px, py, 3)) continue;
          g.fillStyle = "#ffffff"; g.globalAlpha = glow * 0.28; g.fillRect(px - 1, py - 1, 3, 3); g.globalAlpha = glow; g.fillRect(px, py, 1, 1); g.globalAlpha = 1;
        }
      }
      if (day === "halloween") for (let i = 0; i < 4; i++) { const t = now / 1000 + i * 2.6, x = v.x + v.w * (0.5 + Math.sin(t * 0.31 + i) * 0.44), y = v.y + v.h * (0.3 + Math.sin(t * 0.53 + i * 2) * 0.2) + Math.sin(t * 5) * 3, f = BAT[Math.floor(now / 110 + i) % 2]; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.globalAlpha = 0.5; stamp(g, f.map((r) => r.replaceAll("0", "3")), x + dx, y + dy); } g.globalAlpha = 1; stamp(g, f, x, y); }
      if (shells) for (let i = 0; i < shells; i++) {
        const few = shells === 1, span = few ? 18_000 : 2700 + i * 370, k = Math.floor(now / span), t = (now - k * span) / 1000 - (few ? chance(k * 3 + 1) * 14 : 0), seed = k * 7 + i * 131; if (t < 0) continue;
        const x = v.x + v.w * (0.1 + chance(seed) * 0.8), y = v.y + v.h * (0.12 + chance(seed + 1) * 0.36), rise = 0.65;
        if (t < rise) { const q = t / rise, py = y + (1 - q) * (1 - q) * v.h * 0.6; g.fillStyle = "#ffffff"; g.fillRect(Math.round(x), Math.round(py), 1, 3); g.globalAlpha = 0.4; g.fillRect(Math.round(x), Math.round(py) + 3, 1, 5); g.globalAlpha = 1; continue; }
        const q = (t - rise) / (few ? 0.95 : 1.8); if (q >= 1) continue;
        const rings = few ? [1] : chance(seed + 2) > 0.4 ? [1, 0.66, 0.34] : [1, 0.55], out = 1 - (1 - q) ** 3, size = few ? 12 + chance(seed + 3) * 6 : 32 + chance(seed + 3) * 16;
        if (q < 0.12 && !few && i === 0) { g.fillStyle = "rgb(255 255 255 / .1)"; g.fillRect(v.x, v.y, v.w, v.h); }
        for (const ring of rings) { const n = few ? 12 : ring === 1 ? 24 : ring > 0.5 ? 16 : 8; for (let j = 0; j < n; j++) for (const [lag, a] of [[0, 1], [0.05, 0.5], [0.1, 0.22]]) { const o = Math.max(0, out - lag), px = Math.round(x + Math.cos((j / n) * TURN) * size * ring * o), py = Math.round(y + Math.sin((j / n) * TURN) * size * ring * o + q * q * 12); if (q > 0.6 && (j + Math.floor(now / 70)) % 3 === 0) continue; g.globalAlpha = a * (1 - q * q); g.fillStyle = j % 3 ? "#ffffff" : "#c4c4cc"; g.fillRect(px, py, lag ? 1 : 2, lag ? 1 : 2); } }
        g.globalAlpha = 1;
      }
    },
  };
}
export type Life = ReturnType<typeof openLife>;

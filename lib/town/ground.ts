import { CAVE, H, HALF, RIVER, SQUARE, TIERS, TILE, W, bend, brow, coast, dune, ground, hill, paths, things, tier, toe } from "./map";

/** The five soft greys everything in the town is drawn with, from dark to light. */
export const GREY = ["#2b2b30", "#5c5c63", "#8c8c93", "#b6b6bc", "#dbdbdf"] as const;
// the same five, then the surfaces: shaded grass, shaded path, tall grass floor, a free one,
// sand, shaded sand, marks in the sand, wet sand, water from the edge to the deep (13 to 17), a glint,
// rock from light to dark (19 to 22), grass in the shade of a cliff, the lit lip of a cliff, and a ledge on the mountain
const LEVEL = [43, 92, 140, 182, 214, 176, 209, 132, 162, 222, 215, 200, 194, 190, 172, 156, 139, 126, 178, 198, 168, 134, 82, 152, 230, 186];
const KINDS = ".#,g=bs~w^M", [GRASS, PATH, SAND, TALL, STAIRS, BRIDGE, SHALLOW, DEEP, FALL, ROCK, MOUNT] = [...KINDS].map((_, i) => i);
/** An ordered dither, from 0 to 1. Repeats every four pixels. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const speck = (x: number, y: number) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Soft hills of noise, from 0 to 1. "size" is how wide they are, "wrap" how many until they repeat. */
const hills = (x: number, y: number, size: number, wrap = 4096) => {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), at = (p: number, q: number) => speck(((p % wrap) + wrap) % wrap, ((q % wrap) + wrap) % wrap);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
};

// what grows in the short grass: tufts, clover, a daisy, pebbles. 0 is dark and 4 light
const GROWS = [["4...4", ".4.4.", ".222."], [".4..", "4.4.", ".22."], ["4..4", ".44.", ".22."], [".4.", "424", ".4.", ".2."], ["4..", ".4.", ".2."], [".44.", "4332", ".22."]];

/** Small things lying on the beach: shells, starfish and a towel. */
const LYING: [number, number, string[]][] = [
  [166, 618, ["..0..", ".050.", "05350", ".050.", "0...0"]], [470, 626, ["..0..", ".050.", "05350", ".050.", "0...0"]], [872, 622, ["..0..", ".050.", "05350", ".050.", "0...0"]],
  [286, 628, [".00.", "0530", "0350", ".00."]], [668, 624, [".00.", "0530", "0350", ".00."]], [404, 592, [".000.", "05350", "03530", ".0.0."]], [92, 606, [".000.", "05350", "03530", ".0.0."]],
  [362, 592, ["00000000000000", ...Array.from({ length: 22 }, (_, i) => (i < 5 ? "05555555555550" : i % 4 < 2 ? "02222222222220" : "04444444444440")), "00000000000000"]],
];

/** Where feet have worn the grass away: the paths and the square, as one soft shape. */
function trodden(w: number, h: number): Uint8ClampedArray {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!; g.lineWidth = HALF * 2; g.lineCap = g.lineJoin = "round";
  for (const way of paths) { g.beginPath(); for (const [x, y] of way) g.lineTo(x, y); g.stroke(); }
  g.beginPath(); g.ellipse(...SQUARE, 0, 0, Math.PI * 2); g.fill(); return g.getImageData(0, 0, w, h).data;
}

/** Paints everything that lies flat, and the rock faces: grass, paths, cliffs, the mountain, sand and water. It pauses after every few rows, so the page never has to wait for it. */
export function* floor(): Generator<void, HTMLCanvasElement> {
  const w = W * TILE, h = H * TILE, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!, px = g.createImageData(w, h), tone = new Uint8Array(w * h), kind = new Uint8Array(w * h);
  const raw = ground.map((r) => r.map((k) => KINDS.indexOf(k)));
  const tile = (x: number, y: number) => raw[Math.max(0, Math.min(H - 1, Math.floor(y / TILE)))][Math.max(0, Math.min(W - 1, Math.floor(x / TILE)))];
  // edges wander by a pixel or two, so nothing looks ruled. Stairs and the bridge are built, so theirs are straight
  const wob = (n: number, k: number) => Math.round(Math.sin(n * 0.42 + k) * 1.1 + Math.sin(n * 0.17 + k * 2) * 1.2);
  const dx = Float32Array.from({ length: h }, (_, y) => wob(y, 1)), dy = Float32Array.from({ length: w }, (_, x) => wob(x, 4)), sea = Float32Array.from({ length: w }, (_, x) => coast(x)), slope = Float32Array.from({ length: w }, (_, x) => hill(x)), edge = Float32Array.from({ length: w }, (_, x) => brow(x)), base = Float32Array.from({ length: w }, (_, x) => toe(x));
  const mid = ((RIVER[0] + RIVER[1]) / 2) * TILE, shoreTop = 37 * TILE, worn = trodden(w, h);
  /** Half the width of the river, which opens as it nears the sea. */
  const bay = (y: number) => { const q = Math.max(0, Math.min(1, (y - shoreTop) / 52)); return 24 + q * q * 40; };
  /** Below 1 in the pond under the mountain and in the stream that leaves it. */
  const pond = (x: number, y: number) => Math.min(Math.hypot((x - 47.4 * TILE) / 57, (y - 9.7 * TILE) / 29) + (hills(x, y, 19) - 0.5) * 0.3, y > 10 * TILE ? Math.abs(x - mid + dx[y]) / 24 : 9);
  for (let y = 0; y < h; y++, yield) for (let x = 0; x < w; x++) {
    const own = tile(x, y); let k = tile(x + dx[y], y + dy[x]);
    if (own === STAIRS || own === BRIDGE) k = own; else if (k === STAIRS || k === BRIDGE) k = own;
    if (y >= shoreTop && (k === SAND || k === SHALLOW || k === DEEP)) k = y >= sea[x] || Math.abs(x - mid + dx[y]) < bay(y) ? DEEP : SAND;
    if (y < slope[x]) k = MOUNT; else if (own !== STAIRS && k !== FALL) { if (y >= edge[x] && y < base[x]) k = ROCK; else if (k === ROCK) k = GRASS; }
    // paths, grass and beach meet along soft lines of their own, and the river takes its own bends
    if (k === GRASS || k === PATH || k === TALL || (k === SAND && y < shoreTop)) { const i = Math.round(x + (hills(x, y, 17) - 0.5) * 7), j = Math.round(y + (hills(x + 70, y + 31, 17) - 0.5) * 7); k = y >= dune(x) ? SAND : worn[(j * w + Math.max(0, Math.min(w - 1, i))) * 4 + 3] > 127 ? PATH : GRASS; }
    if (y > 7 * TILE && y < 13 * TILE && Math.abs(x - 47.5 * TILE) < 80 && k !== MOUNT) { const shore = pond(x, y); k = shore < 1 ? DEEP : k === DEEP || k === SHALLOW ? GRASS : k; }
    if (y >= 15 * TILE && y < shoreTop && own !== BRIDGE && k !== ROCK) k = Math.abs(x - mid - bend(y) + dx[y]) < 24 ? DEEP : k === DEEP ? GRASS : k;
    kind[y * w + x] = k;
  }
  const at = (x: number, y: number) => kind[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  const cave = (CAVE[0] + 1) * TILE;
  // the mountain, step by step: which step every column shows at which height
  const top = 13 * TILE, step = new Int8Array(w * top).fill(TIERS), rise = Array.from({ length: w }, (_, x) => Array.from({ length: TIERS }, (_, i) => tier(i, x)));
  yield;
  for (let x = 0; x < w; x++) for (let y = 0; y < top; y++) for (let i = 0; i < TIERS; i++) if (y >= rise[x][i].top) { step[y * w + x] = i; break; }
  /**
   * Weathered rock: blocks of every size, each with a lit top, a side and a side in the shade. "t" is how far down the
   * face this is, "tall" the height of the face, and "lean" above 0 where it turns away from the light.
   */
  const crag = (x: number, t: number, tall: number, lean: number, seed: number) => {
    const lip = 2 + Math.floor(hills(x + seed * 60, 9, 5) * 3.4); if (t === 0) return 24; if (t < lip) return t === 1 ? 4 : 3; if (t === lip) return 22; if (t >= tall - 1) return 22;
    const u = x + seed * 131 + t * 0.22, v = t + seed * 57 + hills(x, seed * 90, 31) * 16, i0 = Math.floor(u / 15), j0 = Math.floor(v / 21); let d1 = 1e9, d2 = 1e9, a = 0, b = 0, h = 0;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const cx = (i + 0.5 + (speck(i, j) - 0.5) * 0.95 + (j & 1 ? 0.25 : -0.25)) * 15, cy = (j + 0.5 + (speck(j + 50, i) - 0.5) * 0.8) * 21, n = Math.hypot(u - cx, (v - cy) * 0.66) - speck(i + 9, j + 3) * 6;
      if (n < d1) { d2 = d1; d1 = n; a = (u - cx) / 15; b = (v - cy) / 21; h = speck(i * 3 + 1, j * 7 + 2); } else if (n < d2) d2 = n;
    }
    const gap = d2 - d1; if (gap < 1.1 && (a > 0 || b > 0.1)) return speck(x >> 2, t >> 2) > 0.3 ? 22 : 21; // a joint, open in some places and closed in others
    const plane = b < -0.24 - a * 0.5 + (h - 0.5) * 0.3 ? 1 : a < 0.02 + (h - 0.5) * 0.4 ? 2 : 3, lit = gap < 2.3 && a + b < -0.25 ? -0.8 : 0;
    return [24, 19, 20, 21, 22][Math.max(lit ? 0 : 1, Math.min(3, Math.round(plane + lit + (h < 0.25 ? 0.5 : 0) + lean + (t / tall) ** 2 * 0.9)))];
  };
  const turned = (line: (x: number) => number, x: number) => Math.max(-0.6, Math.min(0.6, (line(Math.max(0, x - 7)) - line(Math.min(w - 1, x + 7))) / 14));
  /** The mountain: its faces, and the grass on the ledges between them. */
  const ledges = (x: number, y: number) => {
    const cx = x + 0.5 - cave, cy = slope[x] - y - 0.5; // the mouth of the cave
    if (Math.abs(cx) < 17 && cy < 27) { const arch = Math.hypot(cx / 14, Math.max(0, cy - 11) / 13); if (arch < 1) return arch > 0.84 && cy > 4 ? 21 : 0; if (arch < 1.24) return Math.floor((Math.atan2(cy - 8, cx) + 4) * 3.2) % 2 ? 19 : 20; }
    const i = step[Math.max(0, y) * w + x]; if (i === TIERS) return 20; const { top: t0, foot } = rise[x][i];
    if (y < foot) return crag(x, y - t0, foot - t0, turned((u) => rise[u][i].top, x), i + 1);
    const under = y - foot; return under < 2 ? 2 : under < 5 && (x + y) % 2 ? 23 : hills(x, y, 30) > 0.55 ? 5 : 3;
  };
  const wet = (k: number) => k === DEEP || k === SHALLOW || k === FALL, land = (k: number) => k === GRASS || k === PATH || k === TALL;
  const steps = (n: number, values: number[]) => { const i = Math.max(0, Math.min(values.length - 1.001, n)); return values[Math.floor(i)]; };
  for (let y = 0; y < h; y++, yield) for (let x = 0; x < w; x++) {
    const t = at(x, y), grain = (BAYER[(y & 3) * 4 + (x & 3)] - 0.5), near = t === DEEP || t === MOUNT ? 0 : hills(x, y, 46) * 0.8 + hills(x + 99, y, 13) * 0.2; let v = 0;
    if (t === MOUNT) { tone[y * w + x] = ledges(x, y); continue; }
    if (t === PATH) v = near > 0.6 ? 6 : 4;
    else if (t === SAND) { const d = y - sea[x]; v = d > -9 + grain * 7 ? 12 : near > 0.58 ? 10 : 9; }
    else if (t === TALL) v = 7;
    else if (t === GRASS) v = near > 0.54 ? 5 : 3;
    else if (t === FALL) v = speck(x, 3) > 0.5 ? 4 : 13;
    else if (t === DEEP) {
      const d = y - sea[x];
      let bank = 7; for (let r = 1; r < 7 && bank === 7; r++) if (!wet(at(x - r, y)) || !wet(at(x + r, y)) || !wet(at(x, y - r)) || !wet(at(x, y + r))) bank = r;
      const swell = Math.sin((x * 0.5 + y) * 0.36 + Math.sin(x * 0.09) * 1.6) + Math.sin((x - y * 1.7) * 0.1) * 0.5;
      if (y >= shoreTop - 8) {
        // the sea: pale at the edge, deeper with every step
        const out = Math.max(0, d) / 13, stream = Math.abs(x - mid) < bay(y) + 4 ? Math.max(0, 2.6 - Math.max(0, y - shoreTop) / 26) : 0; v = steps(Math.max(out, stream) + grain * 0.9, [14, 14, 15, 16, 17, 17]); if (bank < 3 && d < 0) v = bank === 1 ? 24 : 13; else if ((d > 34 || stream > 1.4) && swell > 1.12) v -= 1;
      } else v = bank === 1 ? 22 : bank < 4 ? 17 : swell > 1.1 ? 15 : 16;
    } else if (t === ROCK) v = crag(x, y - edge[x], base[x] - edge[x], turned((u) => edge[u], x), 7);
    else if (t === STAIRS) {
      let l = 0; while (tile(x - l - 1, y) === STAIRS) l++; let r = 0; while (tile(x + r + 1, y) === STAIRS) r++; let u = 0; while (tile(x, y - u - 1) === STAIRS) u++;
      const side = Math.min(l, r); v = side === 0 ? 22 : side === 1 ? (l < r ? 24 : 20) : side === 2 ? 22 : [24, 4, 4, 3, 21][u % 5];
    } else if (t === BRIDGE) {
      let u = 0; while (tile(x, y - u - 1) === BRIDGE) u++; let d = 0; while (tile(x, y + d + 1) === BRIDGE) d++; const e = Math.min(u, d), post = (x - RIVER[0] * TILE + 2) % 15 < 4;
      v = e === 0 ? 22 : e === 1 ? 24 : e === 2 ? 20 : e === 3 ? 22 : post && e < 6 ? (e === 5 ? 22 : 21) : (x + 2) % 6 === 0 ? 21 : speck(Math.floor((x + 2) / 6), 5) > 0.5 ? 4 : 19;
    }
    tone[y * w + x] = v;
  }
  for (let y = 0; y < h; y += 9, yield) for (let x = 0; x < w; x += 11) {
    const r = speck(x, y), ox = x + Math.floor(speck(x + 1, y) * 6), oy = y + Math.floor(speck(x, y + 1) * 5), t = at(ox + 1, oy + 1);
    const put = (i: number, j: number, v: number, only: number) => { if (i < w && j < h && at(i, j) === only) tone[j * w + i] = v; };
    if (t === PATH) { if (r < 0.14) { put(ox, oy, 3, PATH); if (r < 0.07) put(ox + 1, oy, 3, PATH); } }
    else if (t === SAND && r < 0.3 && oy < sea[ox] - 12) { put(ox, oy + 1, 11, SAND); put(ox + 1, oy, 11, SAND); put(ox + 2, oy, 11, SAND); put(ox + 3, oy + 1, 11, SAND); }
    else if (t === GRASS && r < 0.045) GROWS[Math.floor(speck(x + 5, y + 3) ** 1.5 * GROWS.length)].forEach((row, j) => [...row].forEach((k, i) => { if (k !== ".") put(ox + i, oy + j, Number(k), GRASS); }));
  }
  // where grass meets a path or the sand: a broken dark line, with the odd blade leaning over
  const bare = (k: number) => k === PATH || k === SAND;
  for (let y = 1; y < h; y++, yield) for (let x = 0; x < w; x++) {
    const k = at(x, y), i = y * w + x;
    if (k === GRASS || k === TALL) {
      if (bare(at(x, y - 1)) || bare(at(x + 1, y)) || bare(at(x - 1, y)) || bare(at(x, y + 1))) { tone[i] = 2; if (at(x, y - 1) === PATH && speck(x, y) < 0.3) { tone[i - w] = 2; if (speck(y, x) < 0.5) tone[i - 2 * w] = 2; } if (at(x, y + 1) === SAND && speck(x, y) < 0.35) tone[i + w] = 2; }
    }
    // the shade at the foot of a cliff
    if (land(k)) {
      const rock = (n: number) => { const a = at(x, y - n); return a === ROCK || a === MOUNT; }, under = rock(1) ? 1 : rock(3) ? 3 : rock(6) ? 6 : at(x - 4, y) === ROCK ? 6 : 0;
      if (under && (under < 6 || (x + y) % 2)) tone[i] = k === PATH ? 3 : under === 1 ? 2 : 23;
    }
    // stones around the pond
    if (k === GRASS && y < 13 * TILE && y > 7 * TILE && Math.abs(x - 47.5 * TILE) < 84) { let far = 9; for (let r = 1; r < 6 && far === 9; r++) if ([[-r, 0], [r, 0], [0, -r], [0, r], [-r + 1, -r + 1], [r - 1, -r + 1], [-r + 1, r - 1], [r - 1, r - 1]].some(([i, j]) => at(x + i, y + j) === DEEP)) far = r; const own = speck(Math.floor((x + y * 0.4) / 6), Math.floor((y - x * 0.3) / 6)); if (far < 4 + own * 2) tone[i] = far >= 3 + own * 2 || (x + Math.floor(y * 0.4)) % 6 === 0 ? 22 : far === 1 ? 21 : own > 0.6 ? 24 : own > 0.25 ? 19 : 20; }
    if (wet(k) && at(x, y - 1) === BRIDGE) for (let j = 0; j < 6; j++) if (j < 4 || (x + j) % 2) tone[i + j * w] = 22;
  }
  const dots = new Uint32Array(px.data.buffer), shades = LEVEL.map((n) => ((255 << 24) | ((n + 5) << 16) | (n << 8) | n) >>> 0);
  for (let i = 0; i < tone.length; i++) dots[i] = shades[tone[i]];
  // Dark, shallow shelves around the sea rocks, retaining the water's pixel texture.
  for (const rock of things.filter((t) => t.art === "searock")) {
    const cx = (rock.x + rock.w / 2) * TILE, cy = (rock.y + rock.h) * TILE - 5;
    for (let y = Math.max(0, cy - 15); y < Math.min(h, cy + 13); y++) {
      for (let x = Math.max(0, cx - 22); x < Math.min(w, cx + 22); x++) {
        const i = y * w + x;
        if (kind[i] !== DEEP && kind[i] !== SHALLOW) continue;
        const distance = Math.pow(Math.abs((x - cx) / 22), 4) + Math.pow(Math.abs((y - cy) / 14), 4);
        if (distance >= 1) continue;
        const strength = Math.min(1, (1 - distance) * 4);
        const n = Math.max(0, Math.round(LEVEL[tone[i]] - 24 * strength));
        dots[i] = ((255 << 24) | ((n + 2) << 16) | (n << 8) | n) >>> 0;
      }
    }
  }
  yield;
  g.putImageData(px, 0, 0);
  yield;
  const picture = (rows: string[], x: number, y: number) => rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== ".") { const n = LEVEL[k === "5" ? 24 : +k]; g.fillStyle = `rgb(${n} ${n} ${n + 5})`; g.fillRect(x + i, y + j, 1, 1); } }));
  for (let x = 4; x < w - 12; x += 9) for (let i = 0; i < TIERS - 1; i++) { const k = speck(x, i + 40); if (k > 0.13) continue; const a = rise[x][i].top, b = rise[x][i + 1].foot, a2 = rise[x + 7][i].top, [rows, tall] = PERCHED[k < 0.07 ? 0 : k < 0.11 ? 1 : 2]; if (a === a2 && a - b > tall + 4 && a > 12) picture(rows, x, a - tall - 1 - Math.floor(speck(i, x) * Math.min(8, a - b - tall - 4))); }
  for (let y = 0; y < h; y += 10, yield) for (let x = 0; x < w; x += 11) { // sprouts of short grass, close together in some places and rare in others
    const ox = x + Math.floor(speck(x, y + 5) * 7), oy = y + Math.floor(speck(x + 5, y) * 6), close = hills(x + 300, y + 80, 58); if (speck(x + 9, y + 9) > (close > 0.7 ? 0.24 : close > 0.58 ? 0.05 : 0.008)) continue;
    if ([[0, 0], [8, 0], [0, 7], [8, 7]].every(([i, j]) => at(ox + i, oy + j) === GRASS && tile(ox + i, oy + j) === GRASS)) picture(SPROUT[Math.floor(speck(y, x) * SPROUT.length)], ox, oy);
  }
  for (const [x, y, rows] of LYING) picture(rows, x, y);
  return c;
}
/** Short grass: a few broad blades that open like a V. */
const SPROUT = [["...4...", "4..4..4", ".4.4.4.", ".24342.", "..222.."], ["..4....", "..4.4..", "4.4.4.4", ".43434.", "..222.."], [".4.4..", ".4.4.4", "4.434.", ".2322.", "..22.."], ["..4..", "4.4.4", ".434.", ".222."]];
/** Tufts and loose stones on the ledges. */
const PERCHED: [string[], number][] = [[["1.1.1", "11211", ".121."], 3], [[".000.", "04430", "03320", "00000"], 4], [["..0000.", ".044430", "0443320", "0332210", "0000000"], 5]];


/** The faint shade of passing clouds. It repeats on every side. */
export const CLOUDS = 256;
export function clouds(): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = CLOUDS; const g = c.getContext("2d")!, px = g.createImageData(CLOUDS, CLOUDS);
  for (let y = 0; y < CLOUDS; y++) for (let x = 0; x < CLOUDS; x++) if ((hills(x, y, 64, 4) * 0.75 + hills(x, y, 16, 16) * 0.25 - 0.58) > 0) px.data.set([43, 43, 48, 12], (y * CLOUDS + x) * 4);
  g.putImageData(px, 0, 0);
  return c;
}

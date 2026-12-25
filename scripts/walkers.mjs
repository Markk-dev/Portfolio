// Puts the people and cats from public/NPC on two sheets in the five greys of the town.
// public/town/walkers.png: ten people across, each 96x160 (step, stand, step by down, left, right, up), and below them everyone down to the waist, and everyone's head.
// public/town/cats.png: the two cats side by side, each four pictures of 32x32 across. The rows are in lib/town/cats.ts.
// Run with: node --experimental-strip-types scripts/walkers.mjs
import sharp from "sharp";
import { SHEET, cats, drawn } from "../lib/town/walkers.ts";
const { across, wide: F, high, feet, bust, head, rows } = SHEET, GREY = [43, 92, 140, 182, 219];
/** Light, as the eye sees it, to one of the greys. The darkest is kept for outlines. */
const tone = (r, g, b, ink = 34) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return l < ink ? 0 : l < 92 ? 1 : l < 142 ? 2 : l < 196 ? 3 : 4; };
const read = async (from) => { const { data, info } = await sharp(`public/NPC/${from}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height, on: (x, y) => x >= 0 && y >= 0 && x < info.width && y < info.height && data[(y * info.width + x) * 4 + 3] > 0 }; };
/** The sheets come in different sizes: some people were drawn 17 pixels high, others 32. Standing, everybody ends up about this high and wide. */
const TALL = 24, WIDE = 17, FINE = [23, 26], LARGE = { tall: 25, wide: 0.91 };
/** One frame in greys as rows of numbers from 0 to 4, and -1 where there is nothing. */
const frame = (p, left, top, high) => Array.from({ length: high }, (_, y) => Array.from({ length: F }, (_, x) => { if (!p.on(left + x, top + y)) return -1; const o = ((top + y) * p.w + left + x) * 4; return tone(p.data[o], p.data[o + 1], p.data[o + 2]); }));
const turned = (rows) => rows[0].map((_, x) => rows.map((r) => r[x])), solid = (r) => r.some((k) => k >= 0);
const span = (rows) => [rows.findIndex(solid), rows.findLastIndex(solid)];
/** Twice as large, with round corners in place of blocks (the Scale2x rule). */
const twice = (rows) => { const at = (x, y) => rows[y]?.[x] ?? -1; return rows.flatMap((r, y) => { const pairs = r.map((e, x) => { const b = at(x, y - 1), d = at(x - 1, y), f = at(x + 1, y), v = at(x, y + 1), real = b !== v && d !== f; return [real && d === b ? d : e, real && b === f ? f : e, real && d === v ? d : e, real && v === f ? f : e]; }); return [pairs.flatMap((q) => [q[0], q[1]]), pairs.flatMap((q) => [q[2], q[3]])]; }); };
/** A small figure made larger: eight times as large first, then the tone that fills most of each new pixel. Dark counts a little less, so lines stay thin. */
const grow = (f, w, h) => {
  const big = twice(twice(twice(f))), n = 6;
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    const votes = new Map(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = big[Math.floor(((y + (j + 0.5) / n) / h) * big.length)][Math.floor(((x + (i + 0.5) / n) / w) * big[0].length)]; votes.set(k, (votes.get(k) ?? 0) + (k === 0 ? INK : 1)); }
    return [...votes].sort((p, q) => q[1] - p[1])[0][0];
  }));
};
const INK = 0.78;
/** The rows with the face, on every sheet, and the columns with it, for each of the four directions. */
const FACE = [0.38, 0.6], SIDE = [[0.3, 0.7], [0, 0.42], [0.58, 1], [0.3, 0.7]];
/**
 * A large figure made smaller without touching its lines and eyes: a row is only taken out where it looks like the next one, and seldom near the feet.
 * "frames" are the pictures of one direction, cut to the figure, so the same rows leave all of them. "keep" is where the face is, from 0 to 1, and "even" keeps both sides alike.
 */
const shrink = (frames, by, keep, even = false) => {
  const n = Math.max(...frames.map((f) => f.length)), apart = (a, b) => (a === b ? 0 : a < 0 || b < 0 ? 3.2 : a === 0 || b === 0 ? 2.4 : 0.5 + Math.abs(a - b) * 0.6), gone = new Array(n - 1).fill(0);
  const cost = gone.map((_, i) => frames.reduce((sum, f) => sum + (f[i + 1] ? f[i].reduce((t, k, x) => t + apart(k, f[i + 1][x]), 0) : 0), 0) / frames.length + (i >= n * keep[0] - 1 && i < n * keep[1] ? 40 : 0) + (i > n * 0.72 && !even && keep === FACE ? 14 : 0) + (i === 0 || i === n - 2 ? 6 : 0));
  for (let left = by; left > 0; ) {
    const near = (i) => ((gone[i - 1] ?? 0) + (gone[i + 1] ?? 0)) * 3 + gone[i] * 1e6;
    const best = cost.map((c, i) => { const j = n - 2 - i, pair = even && i !== j; return pair && (i > j || left < 2) ? [Infinity, i] : [pair ? (c + cost[j]) / 2 + near(i) : c + near(i) + (even ? 1.5 : 0), i]; }).sort((p, q) => p[0] - q[0])[0][1], twin = n - 2 - best;
    gone[best]++; left--; if (even && twin !== best) { gone[twin]++; left--; }
  }
  return frames.map((f) => f.filter((_, i) => (i > (n - 1) / 2 ? !gone[i - 1] : !gone[i])));
};
/** All twelve pictures of one person at the size everybody has. */
const fit = (p, tall) => {
  const all = Array.from({ length: 12 }, (_, i) => frame(p, (i % 3) * F, Math.floor(i / 3) * tall, tall)), [top, foot] = span(all[1]), [l, r] = span(turned(all[1])), size = foot - top + 1, own = r - l + 1;
  if (size >= FINE[0] && size <= FINE[1]) return { all, size: 1 };
  const wider = size < TALL ? (WIDE + (own % 2 ? 0 : 1)) / own : LARGE.wide;
  for (let d = 0; d < 4; d++) {
    const three = [0, 1, 2].map((i) => all[d * 3 + i]), spans = three.map(span), [a, b] = spans.reduce(([a, b], _, i) => { const [x, y] = span(turned(three[i])); return [Math.min(a, x), Math.max(b, y)]; }, [F, 0]);
    const cut = three.map((f, i) => f.slice(spans[i][0], spans[i][1] + 1).map((row) => row.slice(a, b + 1)));
    const both = d === 0 || d === 3, wide = b - a + 1, stood = span(turned(cut[1])), w = stood[1] - stood[0] + 1; let more = Math.round(w * wider) - w; if (both && more % 2) more += Math.sign(more);
    const done = size < TALL ? cut.map((f) => grow(f, wide + more, Math.round((f.length * TALL) / size))) : shrink(shrink(cut, size - LARGE.tall, FACE).map(turned), -more, SIDE[d], both).map(turned), left = Math.round((a + b + 1 - done[0][0].length) / 2);
    done.forEach((f, i) => { const out = Array.from({ length: high }, () => new Array(F).fill(-1)), from = high - 3 - (foot - spans[i][1]) - (f.length - 1); f.forEach((row, y) => row.forEach((k, x) => { if (out[from + y] && left + x >= 0 && left + x < F) out[from + y][left + x] = k; })); all[d * 3 + i] = out; });
  }
  return { all, size: (size < TALL ? TALL : LARGE.tall) / size };
};
const paper = (w, h) => { const out = Buffer.alloc(w * h * 4); return { w, h, out, dot(tone, x, y) { if (tone < 0) return; const o = (y * w + x) * 4, k = GREY[tone]; out[o] = out[o + 1] = k; out[o + 2] = k + Math.round(5 - (k - 43) / 176); out[o + 3] = 255; }, put(p, sx, sy, x, y, ink) { const i = (sy * p.w + sx) * 4; this.dot(tone(p.data[i], p.data[i + 1], p.data[i + 2], ink), x, y); }, save: (file) => sharp(out, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(file) }; };

const top = rows * high * 4, people = paper(across * F * 3, top + bust + head), pets = paper(cats.length * F * 4, F * 8);
for (const [n, from] of drawn.entries()) {
  const p = await read(from), tall = p.h / 4; if (p.w !== F * 3 || (tall !== 32 && tall !== 40)) throw new Error(`${from} is ${p.w} by ${p.h}`);
  // whoever stands has their feet on the same line, so nobody floats
  const { all, size } = fit(p, tall), stand = all[1], [first, last] = span(stand), down = feet - last, left = (n % across) * F * 3, above = Math.floor(n / across) * high * 4; let lost = 0;
  for (const [i, f] of all.entries()) f.forEach((row, y) => row.forEach((k, x) => { if (k < 0) return; const to = y + down; if (to < 0 || to >= high) lost++; else people.dot(k, left + (i % 3) * F + x, above + Math.floor(i / 3) * high + to); }));
  const on = (x, y) => stand[y]?.[x] ?? -1, start = last - first + 1 < bust ? last + 1 - bust : first - 1;
  for (let y = 0; y < bust; y++) for (let x = 0; x < bust; x++) people.dot(on(3 + x, start + y), n * bust + x, top + y);
  // the head, in the middle of its own square
  const columns = span(turned(stand.slice(first, first + 15))), mid = Math.round((columns[0] + columns[1] + 1 - head) / 2);
  for (let y = 0; y < head; y++) for (let x = 0; x < head; x++) people.dot(on(mid + x, first - 1 + y), n * head + x, top + bust + y);
  const wide = [1, 4].map((i) => { const [a, b] = span(turned(all[i])); return b - a + 1; }); console.log(from.padEnd(16), size === 1 ? "as drawn" : `x${size.toFixed(2)}   `, `${last - first + 1} high, ${wide[0]} wide, ${wide[1]} from the side`, lost ? `lost ${lost} pixels` : "");
}
for (const [n, c] of cats.entries()) {
  const p = await read(c.from); if (p.w !== F * 4) throw new Error(`${c.from} is ${p.w} by ${p.h}`);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.on(x, y)) pets.put(p, x, y, n * F * 4 + x, y, 60);
  for (let y = 0; y < bust; y++) for (let x = 0; x < bust; x++) { const sx = F * 2 + 3 + x, sy = F * 4 + 7 + y; if (y < 24 && p.on(sx, sy)) people.put(p, sx, sy, (drawn.length + n) * bust + x, top + y, 60); }
}
await people.save("public/town/walkers.png"); await pets.save("public/town/cats.png"); console.log(`${drawn.length} people on ${people.w}x${people.h}, ${cats.length} cats on ${pets.w}x${pets.h}`);

// Makes a drawing a little smaller without stretching it: whole rows and columns are taken out where they look like the next one, so every pixel left stays as large as the others.
// No imports, so the tests can read it.

/** A drawing as rows of greys, with -1 where there is nothing. */
export type Tones = number[][];
export const turned = (rows: Tones): Tones => rows[0].map((_, x) => rows.map((r) => r[x]));
/** How much it shows when one of these two is gone. Outlines count the most. */
const apart = (a: number, b: number) => (a === b ? 0 : a < 0 || b < 0 ? 3.2 : a < 60 || b < 60 ? 2.4 : 0.5 + Math.abs(a - b) / 75);

/**
 * Takes "by" rows out of every picture in "frames", the same ones in each, so nothing trembles when it moves.
 * "keep" is a part that stays whole, such as a face, from 0 to 1 of the drawing's height.
 */
export function trim(frames: Tones[], by: number, keep: [number, number] = [2, 2]): Tones[] {
  const used = frames[0].map((_, y) => frames.some((f) => f[y].some((k) => k >= 0))), top = used.indexOf(true), foot = used.lastIndexOf(true), n = foot - top + 1; if (n < 3) return frames;
  const gone = new Set<number>(), cost = (y: number) => { const q = (y - top) / n; return frames.reduce((sum, f) => sum + f[y].reduce((s, k, x) => s + apart(k, f[y + 1][x]), 0), 0) / frames.length + (q >= keep[0] && q < keep[1] ? 60 : 0) + (y === top || y === foot - 1 ? 8 : 0); };
  const costs = Array.from({ length: n - 1 }, (_, i) => cost(top + i));
  for (let left = Math.min(by, n - 2); left > 0; left--) {
    let best = -1, least = Infinity;
    // two rows close together would show, so the ones near a missing row cost more
    for (let i = 0; i < n - 1; i++) { const y = top + i; if (gone.has(y)) continue; let near = 0; for (const g of gone) near += Math.max(0, 5 - Math.abs(g - y)) * 5; if (costs[i] + near < least) { least = costs[i] + near; best = y; } }
    gone.add(best);
  }
  return frames.map((f) => f.filter((_, y) => !gone.has(y)));
}
/** The same for columns. */
export const slim = (frames: Tones[], by: number, keep?: [number, number]) => trim(frames.map(turned), by, keep).map(turned);

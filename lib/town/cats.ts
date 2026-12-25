// Which picture of a cat to show. No imports, so the tests can read it too.

/** Rows on cats.png, four pictures each. Only the ginger cat has the last two. */
export const ROW = { down: 0, right: 1, up: 2, left: 3, sit: 4, wash: 5, lie: 6, sleep: 7 } as const;
const WAY = [ROW.down, ROW.left, ROW.right, ROW.up] as const; // by direction, as in map.ts
export type Cat = { cat: number; dir: number; t: number; foot: number; rest: number; settled: number };

/** Can this cat curl up? */
export const naps = (cat: number) => cat === 0;
/** Row and column of the picture. "nap" is whether this is a place to sleep, and "settled" is when the cat got there. */
export function picture(c: Cat, nap: boolean, now: number): readonly [row: number, column: number] {
  if (c.t < 1) return [WAY[c.dir], (c.foot ? 0 : 2) + (c.t < 0.5 ? 0 : 1)];
  const at = now - c.settled;
  if (at < 0) return [ROW.sit, 2]; // somebody is talking to it
  if (at < 420) return [WAY[c.dir], 0];
  if (nap && naps(c.cat)) {
    if (c.rest < 1000) return [ROW.sleep, c.rest < 500 ? 3 : 2]; // a good stretch before it goes
    return at < 1900 ? [ROW.lie, Math.floor((at - 420) / 370)] : [ROW.sleep, Math.floor(now / 1100) % 2];
  }
  if (at < 1000) return [ROW.sit, Math.floor((at - 420) / 145)];
  const turn = (at - 1000) % 6400;
  return turn < 4000 ? [ROW.sit, turn % 2600 < 160 ? 3 : 2] : [ROW.wash, [0, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 0][Math.floor((turn - 4000) / 200)]];
}
/** How long it stays, in milliseconds. "luck" is a random number from 0 to 1. */
export const stay = (nap: boolean, luck: number) => (nap ? 26_000 + luck * 26_000 : 8_000 + luck * 12_000);

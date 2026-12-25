// What one browser tells the others about its visitor. No imports from the site, so the tests can read it.
export const SEEN = 12; // tiles of the walk sent each time
/** p: the last tiles walked, newest last. n: steps so far. d: direction. a: actions so far. s: startled. t: Pokémon following. */
export type Wire = { p: number[]; n: number; d: number; a: number; s: 0 | 1; t: number[] };
export type Player = Wire & { id: string; name: string; face: number; age: number };

const whole = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < most;

/** Reads what a browser sent, or refuses it. */
export function unpack(raw: unknown, w: number, h: number, kinds: number): Wire | null {
  if (!raw || typeof raw !== "object") return null;
  const { p, n, d, a, s, t } = raw as Record<string, unknown>;
  if (!Array.isArray(p) || p.length < 2 || p.length > SEEN * 2 || p.length % 2 || !p.every((v, i) => whole(v, i % 2 ? h : w))) return null;
  if (!whole(n, 1e9) || !whole(d, 4) || !whole(a, 1e9) || !Array.isArray(t)) return null;
  return { p, n, d, a, s: s ? 1 : 0, t: t.slice(0, 6).filter((v) => whole(v, kinds)) };
}

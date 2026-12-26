import { monsters } from "./cast.ts";

/** Each companion grows while it travels with its trainer. */
export const STEPS_PER_LEVEL = 18;
const finalForms = new Map<number, [number, number]>([
  [252, [254, 36]], [255, [257, 36]], [258, [260, 36]],
  [280, [282, 30]], [304, [306, 42]],
]);
export const startingLevel = (species: number) => monsters[species]?.level ?? 1;
export function grow(species: number, level: number, progress: number, steps = 1) {
  const total = progress + steps, nextLevel = Math.min(100, level + Math.floor(total / STEPS_PER_LEVEL));
  const next = finalForms.get(monsters[species]?.dex);
  const evolved = next && nextLevel >= next[1] ? monsters.findIndex((m) => m.dex === next[0]) : -1;
  return { species: evolved >= 0 ? evolved : species, level: nextLevel, progress: total % STEPS_PER_LEVEL, evolved: evolved >= 0 };
}

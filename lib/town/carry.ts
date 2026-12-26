import { isWaterMon, monsters } from "./cast.ts";

/** Grounded land companions can ride a Water partner while crossing water. */
export function carrierFor(team: number[], slot: number): number {
  const passenger = monsters[team[slot]];
  if (!passenger || passenger.flies || isWaterMon(passenger)) return -1;
  const carriers = team.flatMap((m, i) => monsters[m] && isWaterMon(monsters[m]) && !monsters[m].flies ? [i] : []);
  if (!carriers.length) return -1;
  const passengers = team.slice(0, slot).filter((m) => monsters[m] && !monsters[m].flies && !isWaterMon(monsters[m])).length;
  return carriers[passengers % carriers.length];
}

/** Shared surface anchor for the swimmer and anything riding on it. */
export function surfaceAnchor(x: number, y: number, now: number, slot: number) {
  const phase = now / 560 + slot * 1.7;
  return { x: x + Math.sin(phase) * 2, y: y + Math.sin(phase * 2) * 1.25 };
}

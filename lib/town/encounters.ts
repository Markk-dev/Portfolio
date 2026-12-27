import { CATCH, LUCKY, isWaterMon, luckOf, monsters, oddsAt } from "./cast.ts";
import { townTime } from "./clock.ts";

export type Sightings = Record<string, number>;
export type EncounterPlace = "land" | "shore" | "surf";
/** One-day Legendary Day override (2026-12-27): removes all legendary encounter restrictions, makes them common (50%), and adds +50% to legendary catch odds with no 35% cap. */
export const LEGENDARY_DAY = [2026, 12, 27] as const;
export const isLegendaryDay = (now: Date = townTime()) =>
  now.getFullYear() === LEGENDARY_DAY[0] && now.getMonth() + 1 === LEGENDARY_DAY[1] && now.getDate() === LEGENDARY_DAY[2];
export const canSurf = (team: number[]) => team.filter((i) => monsters[i] && isWaterMon(monsters[i])).length >= 2;
// The game stores a primary type; these species also have Flying as a type.
const flyingDex = new Set([276, 278, 334, 373, 384, 380]);
const canFly = (team: number[]) => team.filter((i) => flyingDex.has(monsters[i]?.dex)).length >= 2;
const legends = monsters.flatMap((m, i) => m.rarity === 3 ? [i] : []);
/** Coordinates are tiles. The northern grass patches and the offshore cove are distinct habitats. */
export function eligibleLegend(i: number, team: number[], luck: number, x: number, y: number, place: EncounterPlace, now: Date = townTime()) {
  if (monsters[i]?.rarity !== 3) return false;
  if (isLegendaryDay(now)) return true;
  if (luck < LUCKY) return false;
  switch (monsters[i].dex) {
    case 382: return place === "surf" && x >= 48 && x <= 54 && y >= 41 && y <= 44 && canSurf(team);
    case 384: return place === "land" && x >= 10 && x <= 15 && y >= 9 && y <= 12 && canFly(team);
    case 385: return place === "land" && x >= 39 && x <= 42 && y >= 10 && y <= 12 && team.filter((n) => monsters[n]?.rarity === 3).length >= 3;
    case 383: return true;
    case 380: return place === "land";
    case 494: return place === "land" && x >= 38 && x <= 43 && y >= 22 && y <= 27;
    default: return false;
  }
}
/** Each sighting raises that species' capture chance by ten percentage points, capped at 35% (boosted by +50% with no 35% cap on Legendary Day). */
export const legendaryCatch = (seen: number, now: Date = townTime()) => {
  const base = 0.10 + Math.max(0, seen - 1) * 0.10;
  return isLegendaryDay(now) ? Math.min(1, Math.round((base + 0.50) * 100) / 100) : Math.min(0.35, base);
};
export function encounter(team: number[], steps: number, x: number, y: number, place: EncounterPlace, random = Math.random, now: Date = townTime()) {
  const eligible = legends.filter((i) => eligibleLegend(i, team, steps, x, y, place, now));
  // On Legendary Day, make legendaries common (50% of encounters) with no rules/restrictions; otherwise 1.25% when eligible.
  const legendRate = isLegendaryDay(now) ? 0.50 : 0.0125;
  if (eligible.length && random() < legendRate) return eligible[Math.floor(random() * eligible.length)];
  const luck = Math.min(1, Math.max(0, steps / LUCKY)), weights = oddsAt(luck);
  const pools = [0, 1, 2].map((r) => monsters.flatMap((m, i) => m.rarity === r && isWaterMon(m) === (place !== "land") ? [i] : []));
  const total = pools.reduce((n, p, r) => n + (p.length ? weights[r] : 0), 0);
  let roll = random() * total;
  let pool = pools[0];
  for (let r = 0; r < pools.length; r++) {
    if (!pools[r].length) continue;
    pool = pools[r];
    if ((roll -= weights[r]) < 0) break;
  }
  return pool[Math.floor(random() * pool.length)];
}
export const captureOdds = (i: number, sightings: Sightings = {}, steps = 0, now: Date = townTime()) => monsters[i].rarity === 3
  ? legendaryCatch(sightings[monsters[i].dex] ?? 1, now)
  : Math.round(100 * CATCH[monsters[i].rarity] + 20 * luckOf(steps)) / 100;

import { monsters, TEAM } from "./cast.ts";
import { STEPS_PER_LEVEL } from "./progression.ts";

export type Partner = { slot: number; species: number; level: number; progress: number };
export type Gift = Partner & {
  id: string;
  from: string;
  sender: string;
  to: string;
  recipient: string;
  until: number;
  accepted: boolean;
};
export type Party = { team: number[]; levels: number[]; growth: number[]; lastGift?: string };

export function partnerAt(party: Pick<Party, "team" | "levels">, slot: number, progress: number): Partner | null {
  if (!Number.isInteger(slot) || slot < 0 || slot >= TEAM) return null;
  const species = party.team[slot],
    level = party.levels[slot];
  if (
    !Number.isInteger(species) ||
    !monsters[species] ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > 100 ||
    !Number.isInteger(progress) ||
    progress < 0 ||
    progress >= STEPS_PER_LEVEL
  )
    return null;
  return { slot, species, level, progress };
}

// The save and receipt go to localStorage together. Replaying an unacknowledged
// delivery after a lost response must not remove a second copy or award another.
export function deliveredParty(current: Party, gift: Gift, you: string): Party | null {
  if (!gift.accepted || (gift.from !== you && gift.to !== you)) return null;
  if (current.lastGift === gift.id) return current;
  const team = [...current.team],
    levels = [...current.levels],
    growth = [...current.growth];
  if (gift.from === you) {
    if (team[gift.slot] !== gift.species || levels[gift.slot] !== gift.level) return null;
    for (const list of [team, levels, growth]) list.splice(gift.slot, 1);
  } else {
    if (team.length >= TEAM) return null;
    team.push(gift.species);
    levels.push(gift.level);
    growth.push(gift.progress);
  }
  return { team, levels, growth, lastGift: gift.id };
}

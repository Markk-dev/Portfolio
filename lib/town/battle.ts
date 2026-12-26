import { monsters } from "./cast.ts";

export type Move = { kind: "move"; slot: 0 | 1 };
export type Switch = { kind: "switch"; slot: number };
export type BattleChoice = Move | Switch;
export type BattleMember = { species: number; level: number; hp: number; maxHp: number };
export type BattleSide = { id: string; name: string; team: BattleMember[]; active: number; choice: BattleChoice | null };
export type Battle = { id: string; a: BattleSide; b: BattleSide; turn: number; log: string[]; winner: string | null; at: number };

type Type = "NORMAL" | "FIRE" | "WATER" | "ELECTRIC" | "GRASS" | "ICE" | "FIGHTING" | "POISON" | "GROUND" | "FLYING" | "PSYCHIC" | "BUG" | "ROCK" | "GHOST" | "DRAGON" | "DARK" | "STEEL" | "FAIRY";
type Matchup = { strong?: Type[]; weak?: Type[]; immune?: Type[] };
const chart: Record<Type, Matchup> = {
  NORMAL: { weak: ["ROCK", "STEEL"], immune: ["GHOST"] },
  FIRE: { strong: ["GRASS", "ICE", "BUG", "STEEL"], weak: ["FIRE", "WATER", "ROCK", "DRAGON"] },
  WATER: { strong: ["FIRE", "GROUND", "ROCK"], weak: ["WATER", "GRASS", "DRAGON"] },
  ELECTRIC: { strong: ["WATER", "FLYING"], weak: ["ELECTRIC", "GRASS", "DRAGON"], immune: ["GROUND"] },
  GRASS: { strong: ["WATER", "GROUND", "ROCK"], weak: ["FIRE", "GRASS", "POISON", "FLYING", "BUG", "DRAGON", "STEEL"] },
  ICE: { strong: ["GRASS", "GROUND", "FLYING", "DRAGON"], weak: ["FIRE", "WATER", "ICE", "STEEL"] },
  FIGHTING: { strong: ["NORMAL", "ICE", "ROCK", "DARK", "STEEL"], weak: ["POISON", "FLYING", "PSYCHIC", "BUG", "FAIRY"], immune: ["GHOST"] },
  POISON: { strong: ["GRASS", "FAIRY"], weak: ["POISON", "GROUND", "ROCK", "GHOST"], immune: ["STEEL"] },
  GROUND: { strong: ["FIRE", "ELECTRIC", "POISON", "ROCK", "STEEL"], weak: ["GRASS", "BUG"], immune: ["FLYING"] },
  FLYING: { strong: ["GRASS", "FIGHTING", "BUG"], weak: ["ELECTRIC", "ROCK", "STEEL"] },
  PSYCHIC: { strong: ["FIGHTING", "POISON"], weak: ["PSYCHIC", "STEEL"], immune: ["DARK"] },
  BUG: { strong: ["GRASS", "PSYCHIC", "DARK"], weak: ["FIRE", "FIGHTING", "POISON", "FLYING", "GHOST", "STEEL", "FAIRY"] },
  ROCK: { strong: ["FIRE", "ICE", "FLYING", "BUG"], weak: ["FIGHTING", "GROUND", "STEEL"] },
  GHOST: { strong: ["PSYCHIC", "GHOST"], weak: ["DARK"], immune: ["NORMAL"] },
  DRAGON: { strong: ["DRAGON"], weak: ["STEEL"], immune: ["FAIRY"] },
  DARK: { strong: ["PSYCHIC", "GHOST"], weak: ["FIGHTING", "DARK", "FAIRY"] },
  STEEL: { strong: ["ICE", "ROCK", "FAIRY"], weak: ["FIRE", "WATER", "ELECTRIC", "STEEL"] },
  FAIRY: { strong: ["FIGHTING", "DRAGON", "DARK"], weak: ["FIRE", "POISON", "STEEL"] },
};
const secondary: Record<number, Type> = { 260: "GROUND", 276: "NORMAL", 278: "WATER", 282: "FAIRY", 292: "BUG", 306: "ROCK", 319: "DARK", 330: "GROUND", 334: "FLYING", 373: "FLYING", 376: "PSYCHIC", 380: "PSYCHIC", 384: "FLYING", 385: "PSYCHIC", 494: "PSYCHIC" };
export const typesOf = (species: number): Type[] => { const m = monsters[species]; return m ? [m.type as Type, ...(secondary[m.dex] && secondary[m.dex] !== m.type ? [secondary[m.dex]] : [])] : []; };
export const effectiveness = (attack: Type, defend: Type[]) => defend.reduce((n, type) => n * (chart[attack].immune?.includes(type) ? 0 : chart[attack].strong?.includes(type) ? 2 : chart[attack].weak?.includes(type) ? 0.5 : 1), 1);
export const maxHp = (species: number, level: number) => Math.round(36 + level * 1.65 + monsters[species].rarity * 8);
const member = (species: number, level: number): BattleMember => ({ species, level, hp: maxHp(species, level), maxHp: maxHp(species, level) });
export const validTeam = (team: number[], levels: number[]) => Array.isArray(team) && Array.isArray(levels) && team.length >= 3 && team.length <= 6 && team.every((n, i) => Number.isInteger(n) && monsters[n] && Number.isInteger(levels[i]) && levels[i] >= 1 && levels[i] <= 100);
export const makeBattle = (id: string, a: { id: string; name: string; team: number[]; levels: number[] }, b: { id: string; name: string; team: number[]; levels: number[] }, now = Date.now()): Battle => {
  if (a.id === b.id || !validTeam(a.team, a.levels) || !validTeam(b.team, b.levels)) throw new Error("Each trainer needs at least three Pokémon.");
  const side = (p: typeof a): BattleSide => ({ id: p.id, name: p.name, team: p.team.map((n, i) => member(n, p.levels[i])), active: 0, choice: null });
  return { id, a: side(a), b: side(b), turn: 1, log: [`${a.name} and ${b.name} are ready to battle.`], winner: null, at: now };
};
const speed = (m: BattleMember) => m.level + monsters[m.species].rarity * 5 + monsters[m.species].height * 0.5;
export const moveName = (species: number, slot: number) => slot ? "Quick Attack" : `${monsters[species].type.toLowerCase()} pulse`;

/** Resolve one simultaneous turn after both trainers have chosen. Switching goes first, then move priority and speed. */
export function chooseBattle(battle: Battle, id: string, choice: BattleChoice, random = Math.random): Battle {
  if (battle.winner) throw new Error("This battle has ended.");
  const next = structuredClone(battle), side = next.a.id === id ? next.a : next.b.id === id ? next.b : null;
  if (!side) throw new Error("This trainer is not in the battle.");
  if (side.choice) throw new Error("Already waiting for the other trainer.");
  if (choice.kind === "switch" && (!Number.isInteger(choice.slot) || !side.team[choice.slot]?.hp || choice.slot === side.active)) throw new Error("Choose a healthy reserve Pokémon.");
  if (choice.kind === "move" && choice.slot !== 0 && choice.slot !== 1) throw new Error("Unknown move.");
  side.choice = choice;
  if (!next.a.choice || !next.b.choice) return next;
  const priority = (s: BattleSide) => s.choice!.kind === "switch" ? 2 : s.choice!.slot === 1 ? 1 : 0;
  const order = [next.a, next.b].sort((x, y) => priority(y) - priority(x) || speed(y.team[y.active]) - speed(x.team[x.active]) || random() - 0.5);
  const skipped = new Set<string>();
  for (const actor of order) {
    const target = actor === next.a ? next.b : next.a, action = actor.choice!;
    if (skipped.has(actor.id) || !actor.team[actor.active].hp) continue;
    if (action.kind === "switch") {
      actor.active = action.slot;
      next.log.push(`${actor.name} sent out ${monsters[actor.team[actor.active].species].name}.`);
      continue;
    }
    const attacker = actor.team[actor.active], defender = target.team[target.active];
    const type = (action.slot === 1 ? "NORMAL" : monsters[attacker.species].type) as Type;
    const effect = effectiveness(type, typesOf(defender.species));
    const stab = typesOf(attacker.species).includes(type) ? 1.5 : 1;
    const critical = random() < 1 / 16;
    const power = action.slot ? 40 : 60;
    const attack = 40 + attacker.level * 1.2 + monsters[attacker.species].rarity * 8;
    const defense = 40 + defender.level * 1.1 + monsters[defender.species].rarity * 8;
    const damage = effect ? Math.max(1, Math.floor((((2 * attacker.level / 5 + 2) * power * attack / defense) / 50 + 2) * stab * effect * (critical ? 1.5 : 1) * (0.85 + random() * 0.15))) : 0;
    defender.hp = Math.max(0, defender.hp - damage);
    next.log.push(`${monsters[attacker.species].name} used ${moveName(attacker.species, action.slot)}. ${effect === 0 ? "It had no effect." : effect >= 2 ? "Super effective!" : effect < 1 ? "Not very effective." : ""}${critical ? " Critical hit!" : ""} ${damage} damage.`);
    if (!defender.hp) {
      next.log.push(`${monsters[defender.species].name} fainted.`);
      const reserve = target.team.findIndex((m) => m.hp > 0);
      if (reserve < 0) { next.winner = actor.id; break; }
      skipped.add(target.id);
      target.active = reserve;
      next.log.push(`${target.name} sent out ${monsters[target.team[reserve].species].name}.`);
    }
  }
  next.a.choice = next.b.choice = null;
  next.turn++; next.at = Date.now(); next.log = next.log.slice(-12);
  return next;
}
export const surrender = (battle: Battle, loser: string): Battle => ({ ...battle, winner: battle.a.id === loser ? battle.b.id : battle.a.id, log: [...battle.log, `${battle.a.id === loser ? battle.a.name : battle.b.name} forfeited.`].slice(-12), at: Date.now() });

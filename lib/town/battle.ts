import { Battle as Simulator, Dex, extractChannelMessages, toID, type Side } from "@pkmn/sim";
import { monsters } from "./cast.ts";
import { abilityFor, movesets } from "./moves.ts";

export type BattleChoice = { kind: "move" | "switch"; slot: number };
export type Trainer = { id: string; name: string; face?: number; team: number[]; levels: number[] };
export type BattleMember = { species: number; level: number; hp: number; maxHp: number; status: string; ability: string };
export type Technique = { name: string; type: string; category: string; pp: number; maxpp: number; disabled: boolean; power: number };
export type BattleSide = {
  id: string; name: string; face: number; team: BattleMember[]; active: number; moves: Technique[];
  need: "move" | "switch" | "wait"; trapped: boolean; choice: BattleChoice | null;
};
export type Seat = "a" | "b";
export type BattleEvent = {
  kind: "move" | "switch" | "damage" | "heal" | "faint" | "message";
  actor: Seat; slot: number; text: string; hp?: number; move?: string; type?: string; category?: string;
  miss?: boolean; immune?: boolean; critical?: boolean; effectiveness?: number;
  power?: number; loss?: number; knockout?: boolean; failed?: boolean;
};
export type Battle = {
  id: string; a: BattleSide; b: BattleSide; turn: number; revision: number;
  events: BattleEvent[]; preceding?: BattleEvent[]; winner: string | null; at: number; terrain: "grass" | "water" | "rock";
};
export type Match = Battle & { simulation: string };

export const validTeam = (team: number[], levels: number[]) =>
  Array.isArray(team) && Array.isArray(levels) && levels.length === team.length &&
  team.length >= 3 && team.length <= 6 && team.every((n, i) => Number.isInteger(n) &&
    monsters[n] && Number.isInteger(levels[i]) && levels[i] >= 1 && levels[i] <= 100);

export function typesOf(species: number) {
  const m = monsters[species];
  return [...new Set([m.type, ...Dex.species.get(m.name).types.map(type => type.toUpperCase())])];
}
export function effectiveness(attack: string, defend: string[]) {
  const type = Dex.types.get(attack).name;
  return defend.reduce((n, t) => {
    const target = Dex.types.get(t).name;
    return Dex.getImmunity(type, target) ? n * 2 ** Dex.getEffectiveness(type, target) : 0;
  }, 1);
}

// Simulator positions change on switching. Nicknames keep duplicate species tied to their original slots.
const slotOf = (name: string) => Number(name.at(-1));
function teamFor(trainer: Trainer) {
  return trainer.team.map((species, slot) => {
    const { name, dex } = monsters[species];
    return { name: "m" + slot, species: name, level: trainer.levels[slot], moves: movesets[dex],
      item: "", nature: "Hardy", gender: "",
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      ability: abilityFor(dex, Dex.species.get(name).abilities[0]) };
  });
}
function snapshot(side: Side, trainer: Pick<Trainer, "id" | "name" | "face">): BattleSide {
  const team: BattleMember[] = [];
  for (const mon of side.pokemon) {
    team[slotOf(mon.name)] = {
      species: monsters.findIndex(m => m.dex === mon.baseSpecies.num), level: mon.level,
      hp: mon.hp, maxHp: mon.maxhp, ability: Dex.abilities.get(mon.ability).name, status: mon.status,
    };
  }
  const req = side.activeRequest;
  const active = req && "active" in req ? req.active[0] : null;
  const moves = (active?.moves ?? []).map(m => {
    const move = Dex.moves.get(m.id);
    return { name: move.name, type: move.type, category: move.category, power: move.basePower,
      pp: m.pp ?? 1, maxpp: m.maxpp ?? 1, disabled: Boolean(m.disabled) || m.pp === 0 };
  });
  return { id: trainer.id, name: trainer.name, face: trainer.face ?? 0, team, active: slotOf(side.active[0].name),
    need: !req || req.wait ? "wait" : req.forceSwitch ? "switch" : "move", moves, trapped: Boolean(active?.trapped), choice: null };
}

export function makeBattle(id: string, a: Trainer, b: Trainer, now = Date.now(), terrain: Battle["terrain"] = "grass"): Match {
  if (a.id === b.id || !validTeam(a.team, a.levels) || !validTeam(b.team, b.levels)) throw new Error("Each trainer needs at least three Pokémon.");
  const sim = new Simulator({ formatid: toID("gen9customgame"), strictChoices: true });
  sim.setPlayer("p1", { name: "p1", team: teamFor(a) });
  sim.setPlayer("p2", { name: "p2", team: teamFor(b) });
  for (const side of sim.sides) for (const mon of side.pokemon) {
    for (const move of mon.moveSlots) move.pp = move.maxpp = Dex.moves.get(move.id).pp;
  }
  sim.makeChoices("default", "default");
  const sides = { a: snapshot(sim.p1, a), b: snapshot(sim.p2, b) };
  return { id, ...sides, turn: sim.turn, revision: 0, terrain, winner: null, at: now,
    events: describe(sim.log, sides).filter(e => e.kind !== "switch"), simulation: JSON.stringify(sim.toJSON()) };
}

const stats: Record<string, string> = { atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed", accuracy: "accuracy", evasion: "evasion" };
const ailments: Record<string, string> = { slp: "asleep", psn: "poisoned", tox: "badly poisoned", brn: "burned", frz: "frozen", par: "paralyzed" };
/** One ordered timeline for both screens. Split records contain both public and exact HP. */
function describe(log: string[], sides: Pick<Battle, Seat>, before = sides) {
  const hpBySlot = { a: before.a.team.map(m => m.hp), b: before.b.team.map(m => m.hp) };
  const events: BattleEvent[] = [];
  let attack: BattleEvent | undefined;
  for (const line of extractChannelMessages(log.join("\n"), [-1])[-1]) {
    const [, tag, who = "", value, amount] = line.split("|");
    const actor: Seat = who.startsWith("p2") ? "b" : "a";
    const side = sides[actor], slot = who.includes(": m") ? slotOf(who) : side.active;
    const name = monsters[side.team[slot].species].name;
    const push = (text: string, kind: BattleEvent["kind"] = "message", data: Partial<BattleEvent> = {}) => {
      const event = { kind, actor, slot, text, ...data };
      events.push(event);
      return event;
    };
    switch (tag) {
      case "move": {
        const m = Dex.moves.get(value);
        attack = push(name + " used " + m.name + "!", "move", { move: m.name, type: m.type, category: m.category, power: m.basePower });
        break;
      }
      case "switch": case "drag":
        attack = undefined;
        push(side.name + " sent out " + name + "!", "switch", { hp: parseInt(amount) }); break;
      case "-heal": case "-damage": {
        const heal = tag === "-heal", hp = parseInt(value);
        const cause = amount?.replace("[from] ", "");
        if (!heal && !cause && attack && attack.actor !== actor) {
          attack.loss = (attack.loss ?? 0) + (hpBySlot[actor][slot] - hp) / side.team[slot].maxHp;
          attack.knockout = hp === 0;
        }
        hpBySlot[actor][slot] = hp;
        push(heal ? name + " regained health!" : cause ? name + " took damage from " + cause + "." : "", heal ? "heal" : "damage", { hp });
        break;
      }
      case "faint": push(name + " fainted!", "faint"); break;
      case "-crit": if (attack) attack.critical = true; break;
      case "-supereffective": if (attack) attack.effectiveness = 2; break;
      case "-resisted": if (attack) attack.effectiveness = 0.5; break;
      case "-miss": if (attack) attack.miss = true; push("The attack missed!"); break;
      case "-immune": if (attack) attack.immune = true; push("It had no effect on " + name + "."); break;
      case "-fail": if (attack) attack.failed = true; push("But it failed!"); break;
      case "cant": push(name + (value === "flinch" ? " flinched!" : " couldn't move!")); break;
      case "-status": push(name + " is " + (ailments[value] ?? value) + "!"); break;
      case "-curestatus": push(name + " recovered!"); break;
      case "-boost": case "-unboost":
        push(name + "’s " + (stats[value] ?? value) + (+amount > 1 ? " sharply" : "") + (tag === "-boost" ? " rose!" : " fell!")); break;
      case "-ability": push(name + " activated " + value + "!"); break;
      case "-weather":
        if (value !== "[upkeep]") push(({ RainDance: "Rain began to fall.", SunnyDay: "Sunlight intensified.", none: "The weather cleared." } as Record<string, string>)[who] ?? who);
        break;
      case "-start": if (value === "confusion") push(name + " became confused!"); break;
      case "-hitcount": push("Hit " + value + " times!"); break;
    }
  }
  return events;
}

/** Only resolve after every side with a decision has submitted. Forced replacements get their own request. */
export function chooseBattle(battle: Match, id: string, choice: BattleChoice): Match {
  if (battle.winner) throw new Error("This battle has ended.");
  const seat = battle.a.id === id ? "a" : battle.b.id === id ? "b" : null;
  if (!seat) throw new Error("This trainer is not in the battle.");
  const side = battle[seat];
  if (side.choice || side.need === "wait") throw new Error("Waiting for the other trainer.");
  if (!Number.isInteger(choice?.slot)) throw new Error("Invalid choice.");
  if (choice.kind === "switch") {
    if (side.trapped || choice.slot === side.active || !side.team[choice.slot]?.hp) throw new Error("Choose a healthy reserve Pokémon.");
  } else if (choice.kind !== "move" || side.need !== "move" || !side.moves[choice.slot] || side.moves[choice.slot].disabled) {
    throw new Error("That move is unavailable.");
  }
  const next = { ...battle, [seat]: { ...side, choice: { kind: choice.kind, slot: choice.slot } }, at: Date.now() };
  if ([next.a, next.b].some(s => !s.choice && s.need !== "wait")) return next;

  const sim = Simulator.fromJSON(battle.simulation), start = sim.log.length;
  for (const [player, selected] of [[sim.p1, next.a.choice], [sim.p2, next.b.choice]] as const) {
    if (!selected) continue;
    const position = selected.kind === "switch"
      ? player.pokemon.findIndex(p => slotOf(p.name) === selected.slot) : selected.slot;
    sim.choose(player.id, selected.kind + " " + (position + 1));
  }
  const sides = { a: snapshot(sim.p1, next.a), b: snapshot(sim.p2, next.b) };
  const events = describe(sim.log.slice(start), sides, battle);
  const winner = sim.ended ? sim.winner === "p1" ? next.a.id : sim.winner === "p2" ? next.b.id : "draw" : null;
  // Only the simulator's current state needs to survive between turns.
  const state = sim.toJSON();
  state.log = [];
  state.inputLog = [];
  // A trainer can send a replacement faster than the other client polls.
  const preceding = battle.a.need === "switch" || battle.b.need === "switch" ? battle.events : undefined;
  return { ...next, ...sides, preceding, turn: sim.turn, revision: next.revision + 1, winner, events, simulation: JSON.stringify(state) };
}

export function surrender(battle: Match, loser: string): Match {
  const actor = battle.a.id === loser ? "a" : "b";
  return { ...battle, winner: actor === "a" ? battle.b.id : battle.a.id, revision: battle.revision + 1,
    events: [{ kind: "message", actor, slot: battle[actor].active, text: battle[actor].name + " forfeited." }], at: Date.now() };
}

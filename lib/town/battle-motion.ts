import type { Battle, BattleEvent } from "./battle.ts";

export const hasMotion = (move: string) => motions.has(move);
export type Cue = BattleEvent | { kind: "intro" | "entry"; text: string };
export function pendingEvents(previous: number, next: Battle): Cue[] {
  if (next.revision === previous && previous !== 0) return [];
  const missed = next.revision === previous + 2 ? next.preceding : undefined;
  return [...(missed ?? []), ...next.events];
}
export type Weight = "none" | "light" | "solid" | "heavy";
const groups = {
  cry: ["Growl", "Howl", "Echoed Voice", "Disarming Voice", "Roar", "Hyper Voice"],
  rush: ["Quick Attack", "Extreme Speed", "Aqua Jet", "Bullet Punch", "Shadow Sneak", "Aerial Ace", "Fake Out"],
  ram: ["Tackle", "Headbutt", "Zen Headbutt", "Iron Head", "Spark", "Nuzzle", "Struggle"],
  fall: ["Body Slam", "Slam", "Dragon Ascent", "V-create", "Waterfall", "Hammer Arm"],
  strike: [
    "Brick Break",
    "Blaze Kick",
    "Meteor Mash",
    "Shadow Punch",
    "Ice Punch",
    "Fire Punch",
    "Pound",
    "Wing Attack",
    "Iron Tail",
    "Peck",
  ],
  bite: ["Bug Bite", "Bite", "Fire Fang", "Ice Fang", "Crunch"],
  cut: ["Metal Claw", "Dragon Claw", "Shadow Claw", "Scratch", "Leaf Blade", "Psycho Cut", "X-Scissor", "Night Slash"],
  tremor: ["Earthquake", "Bulldoze", "Precipice Blades", "Stone Edge"],
  bolt: ["Thunder", "Thunderbolt", "Thunder Wave"],
  flame: ["Flamethrower", "Ember", "Searing Shot", "Will-O-Wisp"],
  jet: ["Ice Beam", "Bubble Beam", "Water Gun", "Origin Pulse", "Surf", "String Shot"],
  drain: ["Absorb", "Mega Drain", "Giga Drain", "Draining Kiss"],
  volley: [
    "Rock Slide",
    "Rock Tomb",
    "Bullet Seed",
    "Pin Missile",
    "Poison Sting",
    "Swift",
    "Sand Attack",
    "Mud-Slap",
    "Stun Spore",
  ],
  mind: ["Psychic", "Confusion", "Dragon Pulse", "Mist Ball", "Moonblast", "Astonish", "Charm", "Baby-Doll Eyes", "Leer"],
  dance: ["Dragon Dance", "Swords Dance", "Double Team", "Bulk Up", "Iron Defense", "Harden", "Calm Mind"],
  heal: ["Recover", "Slack Off", "Roost"],
};
export type Motion = keyof typeof groups;
const motions = new Map(
  Object.entries(groups).flatMap(([key, moves]) => moves.map((name) => [name, key as Motion] as const)),
);
export function motionFor(e: BattleEvent): Motion {
  return motions.get(e.move!) ?? (e.category === "Physical" ? "ram" : "mind");
}
export function weightOf(e: BattleEvent): Weight {
  if (e.miss || e.immune || e.category === "Status" || e.failed) return "none";
  if (e.critical || e.knockout || (e.loss ?? 0) >= 0.42) return "heavy";
  if (e.effectiveness === 0.5 || (e.loss ?? 1) < 0.13) return "light";
  if (e.effectiveness === 2 || (e.power ?? 0) >= 90) return "heavy";
  return (e.power ?? 0) <= 40 ? "light" : "solid";
}

// The hit frame is shared by the camera, sound, recoil and the HP meter.
export const HIT = 0.5;
export function cueDuration(cue: Cue) {
  switch (cue.kind) {
    case "intro":
      return 2150;
    case "entry":
      return 1050;
    case "move": {
      const motion = motionFor(cue);
      if (weightOf(cue) === "heavy") return cue.critical || cue.knockout ? 4650 : 4110;
      if (motion === "cry") return 2780;
      if (motion === "rush") return 1630;
      if (motion === "dance" || motion === "heal") return 1820;
      if (["flame", "jet", "bolt", "tremor", "fall"].includes(motion)) return 2900;
      return weightOf(cue) === "light" ? 1900 : 2310;
    }
    case "switch":
      return 950;
    case "faint":
      return 990;
    case "damage":
      return cue.text ? 750 : 410;
    default:
      return 920;
  }
}
export function frameRate(cue: Cue | null) {
  if (cue?.kind !== "move") return cue ? 20 : 12;
  return ["rush", "cut", "bite", "strike", "ram"].includes(motionFor(cue)) ? 14 : 18;
}
export function closeUp(e: BattleEvent) {
  return motionFor(e) === "cry" || e.move === "Flamethrower" || weightOf(e) === "heavy";
}

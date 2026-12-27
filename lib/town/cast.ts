// Who lives in the town. No imports, so the tests and the server can read it too.

export type Motion = "jump" | "spin" | "dance" | "shake" | "vanish" | "dash" | "float" | "sway" | "look" | "bow" | "stomp" | "slide" | "dig";
export type Bit = "star" | "heart" | "note" | "drop" | "flame" | "petal" | "coin" | "snow" | "bolt" | "smoke" | "bubble" | "gem" | "fish" | "ball" | "steam" | "leaf" | "spark" | "moon" | "bowl" | "shell" | "paw" | "dust" | "wave" | "shield";
export type Path = "burst" | "up" | "orbit" | "fall" | "throw";
/** A character's own action: how they move, what flies out, how it flies, and what they say. */
export type Act = { name: string; motion: Motion; bit: Bit; path: Path; say: string };
const act = (name: string, motion: Motion, bit: Bit, path: Path, say: string): Act => ({ name, motion, bit, path, say });

/** The characters of the visitors: the first ones in walkers.ts, in the same order. Mark is one of them, but the chat never offers him. */
export const PLAYABLE = 26;
export const acts: Act[] = [
  act("Traveler", "jump", "star", "burst", "Ready when you are!"), // blue shirt
  act("Hero", "jump", "flame", "burst", "Never fear!"), // red hair
  act("Magician", "vanish", "spark", "burst", "Ta-da!"), // red hood
  act("Florist", "sway", "petal", "fall", "These are for you."), // blond, overalls
  act("Artist", "spin", "spark", "orbit", "What do you think?"), // red beret
  act("Dancer", "spin", "note", "burst", "One, two, three!"), // blue hair
  act("Explorer", "look", "leaf", "fall", "Which way now?"), // green bandana
  act("Courier", "dash", "star", "throw", "Express delivery!"), // green jacket
  act("Boxer", "stomp", "dust", "burst", "Stand back!"), // brown spikes
  act("Singer", "dance", "note", "orbit", "La, la, la."), // blue spikes
  act("Ball player", "jump", "ball", "throw", "Your serve!"), // green cap
  act("Miner", "dig", "gem", "burst", "A gem!"), // brown helmet
  act("Runner", "dash", "bolt", "burst", "Catch me!"), // orange visor
  act("Professor", "shake", "bubble", "up", "It works!"), // white shirt
  act("Monk", "float", "spark", "orbit", "Breathe in. Breathe out."), // green robe
  act("Kite flyer", "float", "leaf", "orbit", "The wind is good today."), // red and yellow cap
  act("Healer", "bow", "heart", "up", "All better!"), // leaf hat
  act("Challenger", "look", "spark", "burst", "Easy."), // red cap
  act("Ninja", "dash", "smoke", "burst", "Too slow."), // red headband
  act("Baker", "bow", "steam", "up", "Fresh from the oven!"), // white hat
  act("Chemist", "shake", "smoke", "up", "That was not supposed to happen."), // green hair
  act("Swimmer", "dance", "drop", "burst", "Jump in!"), // green band
  act("Cat fan", "jump", "paw", "up", "Mrrp!"), // brown pigtails
  act("Captain", "sway", "wave", "up", "All aboard!"), // blue bandana
  act("Mark", "look", "spark", "orbit", "Welcome to my town!"), // lime hair
  act("Mountaineer", "slide", "snow", "burst", "Brrr!"), // grey hair
];

/** The locals: Mark, and four who come right after the visitors' characters. "roam" is how far they wander from home. */
export const folk = [
  { id: "mark", name: "Mark", face: 24, x: 30, y: 22, roam: 0 },
  { id: "girl", name: "Lia", face: 26, x: 24, y: 37, roam: 2 },
  { id: "post", name: "Postman", face: 27, x: 17, y: 22, roam: 4 },
  { id: "picnic", name: "Tess", face: 28, x: 51, y: 34, roam: 2 },
  { id: "barista", name: "Barista", face: 29, x: 40, y: 34, roam: 2 },
] as const;
const localActs: Act[] = [
  act("Lia", "jump", "heart", "up", "Nice catch!"),
  act("Postman", "stomp", "star", "throw", "Special delivery!"),
  act("Tess", "sway", "petal", "fall", "Watch the tall grass!"),
  act("Barista", "bow", "steam", "up", "Fresh kapeng barako!"),
];
/** What a visitor or a local does when they act. */
export const actFor = (face: number): Act | undefined => acts[face] ?? localActs[face - PLAYABLE];

export type Rarity = 0 | 1 | 2 | 3;
export const RARITY = ["common", "rare", "pseudo-legendary", "legendary"] as const;
/** Species-accurate overworld locomotion style matching how each Pokémon moves in-game. */
export type Gait =
  | "serpent_fly" // Rayquaza: swirling sky-serpent S-wave coil & figure-8 weave
  | "soar_glide"  // Wingull, Altaria, Latias: graceful banking thermal glides
  | "dart_flap"   // Taillow, Flygon, Salamence: rhythmic winged flapping flight
  | "levitate"    // Shedinja, Metagross, Jirachi: quiet aerial hover/levitation
  | "ghost_float" // Gardevoir, Dusclops: eerie ground-following levitation glide
  | "slither"     // Milotic: fluid serpentine ground/water S-wave slither
  | "swim_glide"  // Sharpedo, Kyogre: smooth tail-fin undulating swim-glide
  | "heavy_stomp" // Slaking, Aggron, Swampert, Groudon: weighty footfall stomps
  | "bounce_hop"  // Azurill, Torchic, Seedot, Shroomish, Plusle, Treecko, Pikachu: springy hops
  | "zigzag"      // Zigzagoon: signature brisk zigzagging scurry
  | "crawl"       // Wurmple, Trapinch: inchworm stretch-crawl / low sand-scurry
  | "waddle"      // Mudkip, Lotad, Aron, Whismur, Ralts: sturdy little waddle/toddle
  | "gallop";     // Poochyena, Skitty, Electrike, Absol, Sceptile, Blaziken: fluid trot/bound

export type Monster = { dex: number; name: string; type: string; level: number; height: number; rarity: Rarity; flies: boolean; gait: Gait; about: string };

/**
 * Species visual size overrides (in overworld cell px) so legendary/mythical sprites with smaller Pokédex heights
 * or extra GIF padding still read with authentic presence on screen (Latias close to Groudon's ~34px visible size;
 * Jirachi & Victini clearly legible at ~23-28px visible size instead of tiny 12px sprites).
 */
const VISUAL_SIZE: Partial<Record<number, number>> = {
  380: 46, // Latias: 33/48 fill -> ~31.6px visible (close to Groudon's 33.8x31.5px!)
  385: 39, // Jirachi: 30/48 fill -> ~24.4x22.8px visible (clearly legible mythical!)
  494: 31, // Victini: 43/48 fill -> ~28px tall incl. V-ears / ~21px wide (balanced with Jirachi!)
};

/** Maps real Pokédex height (in meters) to crisp overworld sprite pixels (relative to the 20px chibi trainer). */
export const overworldSize = (height: number, dex?: number): number =>
  dex !== undefined && VISUAL_SIZE[dex] !== undefined
    ? VISUAL_SIZE[dex]!
    : Math.round(Math.max(19, Math.min(44, 13 + Math.pow(Math.max(0.2, height), 0.46) * 13)));

const M = (rarity: Rarity, entries: [number, string, string, number, number, Gait, string][]): Monster[] =>
  entries.map(([dex, raw, type, level, height, gait, about]) => ({
    dex,
    name: raw.replace(/\W/g, ""),
    type,
    level,
    height,
    rarity,
    flies: raw.includes("^"),
    gait,
    about,
  }));

/** Append new species at the end. Existing saves and town packets use these indices. */
export const monsters: Monster[] = [
  ...M(0, [
    [252, "Treecko", "GRASS", 5, 0.5, "bounce_hop", "Climbs sheer walls with tiny hooks on its feet."],
    [255, "Torchic", "FIRE", 5, 0.4, "bounce_hop", "Hugs close to its trainer; a warm flame burns inside."],
    [258, "Mudkip", "WATER", 5, 0.4, "waddle", "Senses water currents with the fin on its head."],
    [261, "Poochyena", "DARK", 4, 0.5, "gallop", "Chases anything that moves until it gets tired."],
    [263, "Zigzagoon", "NORMAL", 4, 0.4, "zigzag", "Wanders in zigzags hunting shiny trinkets in grass."],
    [265, "Wurmple", "BUG", 4, 0.3, "crawl", "Peels bark off trees to sip sweet sap."],
    [270, "Lotad", "WATER", 5, 0.5, "waddle", "Carries small Pokémon across ponds on its wide leaf."],
    [273, "Seedot", "GRASS", 5, 0.5, "bounce_hop", "Hangs from branches and startles walkers by dropping."],
    [276, "Taillow^", "FLYING", 6, 0.3, "dart_flap", "Small and fearless, it challenges foes twice its size."],
    [278, "Wingull^", "FLYING", 6, 0.6, "soar_glide", "Glides high on sea breezes without flapping its wings."],
    [280, "Ralts", "PSYCHIC", 6, 0.4, "waddle", "Senses warm feelings and peeks out from tall grass."],
    [285, "Shroomish", "GRASS", 7, 0.4, "bounce_hop", "Scatters damp spores whenever it gets startled."],
    [293, "Whismur", "NORMAL", 7, 0.6, "waddle", "Usually whispers softly, unless startled into a cry."],
    [298, "Azurill", "NORMAL", 6, 0.2, "bounce_hop", "Bounces around on its big springy tail."],
    [300, "Skitty", "NORMAL", 8, 0.6, "gallop", "Gets dizzy chasing its own spinning tail."],
    [304, "Aron", "STEEL", 10, 0.4, "waddle", "Eats iron ore and leaves shiny tracks behind."],
    [309, "Electrike", "ELECTRIC", 12, 0.6, "gallop", "Stores static in its fur and dashes like lightning."],
    [311, "Plusle", "ELECTRIC", 12, 0.4, "bounce_hop", "Cheers on teammates with crackling sparks of light."],
    [328, "Trapinch", "GROUND", 14, 0.7, "crawl", "Digs neat cone-shaped pits in sand and waits patiently."],
    [25, "Pikachu", "ELECTRIC", 15, 0.4, "bounce_hop", "Stores electricity in its cheeks and perks its ears."],
  ]),
  ...M(1, [
    [282, "Gardevoir", "PSYCHIC", 32, 1.6, "ghost_float", "Protects its trainer with all its psychic power."],
    [289, "Slaking", "NORMAL", 36, 2.0, "heavy_stomp", "Lounges all day, yet hides tremendous strength."],
    [306, "Aggron", "STEEL", 42, 2.1, "heavy_stomp", "Claims a whole mountain and patrols it in iron armor."],
    [319, "Sharpedo", "WATER", 34, 1.8, "swim_glide", "Cuts through waves like a torpedo of the sea."],
    [330, "Flygon^", "DRAGON", 45, 2.0, "dart_flap", "Its flapping wings hum like a song in the desert wind."],
    [334, "Altaria^", "DRAGON", 35, 1.1, "soar_glide", "Hums a gentle melody while gliding through clouds."],
    [350, "Milotic", "WATER", 38, 6.2, "slither", "Calms restless hearts with its shimmering scales."],
    [359, "Absol", "DARK", 35, 1.2, "gallop", "Descends from mountain peaks to warn towns of storms."],
    [356, "Dusclops", "GHOST", 37, 1.6, "ghost_float", "Waves its hands like a drifting twilight lantern."],
    [292, "Shedinja^", "GHOST", 28, 0.8, "levitate", "Hovers silently without ever moving its wings."],
  ]),
  ...M(2, [
    [254, "Sceptile", "GRASS", 48, 1.7, "gallop", "Leaps nimbly through jungle canopies with leaf blades."],
    [257, "Blaziken", "FIRE", 48, 1.9, "gallop", "Clears thirty-story buildings in a single fiery leap."],
    [260, "Swampert", "WATER", 48, 1.5, "heavy_stomp", "Predicts storms and hauls boulders effortlessly."],
    [373, "Salamence^", "DRAGON", 52, 1.5, "dart_flap", "Longed for wings so fiercely that it finally grew them."],
    [376, "Metagross^", "STEEL", 55, 1.6, "levitate", "Four linked brains outthink any supercomputer."],
  ]),
  ...M(3, [
    [384, "Rayquaza^", "DRAGON", 70, 7.0, "serpent_fly", "Dwells in the ozone layer and calms warring skies."],
    [382, "Kyogre", "WATER", 70, 4.5, "swim_glide", "Expanded the ancient seas with torrential rain."],
    [383, "Groudon", "GROUND", 70, 3.5, "heavy_stomp", "Raised the continents under a blazing sun."],
    [380, "Latias^", "DRAGON", 65, 1.4, "soar_glide", "Refracts light in its feathers to vanish from sight."],
    [385, "Jirachi^", "STEEL", 60, 0.3, "levitate", "Wakes once every thousand years to grant a wish."],
    [494, "Victini", "FIRE", 60, 0.4, "bounce_hop", "Shares its boundless energy with brave friends."],
  ]),
  ...M(1, [
    [133, "Eevee", "NORMAL", 12, 0.3, "gallop", "Its ears twitch at every rustle in the tall grass."],
  ]),
];

/* ── luck ── change the game's odds here ── */
export const BALLS = 10, TEAM = 6;
/** Chance of catching, by rarity. The rarer it is, the easier it is to catch once you have found it. */
export const CATCH = [0.35, 0.42, 0.5, 0.6];
/** Chance that one step in tall grass finds something. The very first search is kinder. */
export const FIND = 0.03, FIRST = 0.09;
/** Steps in tall grass, since your last catch, until luck is full. */
export const LUCKY = 240;
const START = [74, 20, 5, 1], FULL = [50, 30, 13, 7]; // out of 100, by rarity

export type Habitat = "all" | "land" | "water";
export const isWaterMon = (m: Monster): boolean => m.type === "WATER";
export const luckOf = (steps: number) => Math.max(0, Math.min(1, steps / LUCKY));
export const oddsAt = (luck: number) => START.map((s, i) => s + (FULL[i] - s) * luck);
export function draw(luck: number, random = Math.random, habitat: Habitat = "all"): number {
  let roll = random() * 100, rarity = 0;
  for (const [i, share] of oddsAt(luck).entries()) { rarity = i; if ((roll -= share) < 0) break; }
  const match = (m: Monster) => habitat === "all" ? true : habitat === "water" ? isWaterMon(m) : !isWaterMon(m);
  const pool = monsters.flatMap((m, i) => (m.rarity === rarity && match(m) ? [i] : []));
  return pool[Math.floor(random() * pool.length)];
}

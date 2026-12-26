// The town, in tiles of 16 by 16. No imports, so the tests and the server can read it too.
//
// An open valley between a mountain and the sea: a square in the middle, four houses around it at some distance, and wide
// grass to run across. One low cliff with stairs leads up to the lookout, and a river on the right leaves room for a small
// camp behind it. Nothing walls the town in. Towards its borders it fades away, and nobody walks further than EDGE tiles from them.
export const TILE = 16, W = 60, H = 46, EDGE = 3;
export type Dir = 0 | 1 | 2 | 3; // down, left, right, up
export const STEP: Record<Dir, [number, number]> = { 0: [0, 1], 1: [-1, 0], 2: [1, 0], 3: [0, -1] };
const chance = (x: number, y: number) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/* ── the mountain and the cliff ── */
type Line = readonly (readonly [x: number, y: number])[];
const hold = (n: number) => Math.max(0, Math.min(1, n));
/** A soft line through uneven places, given in tiles: how far down it runs at this many pixels from the left. */
const through = (line: Line, px: number) => { const x = px / TILE; let i = 0; while (i < line.length - 2 && line[i + 1][0] <= x) i++; const [a, v] = line[i], [b, n] = line[i + 1], t = hold((x - a) / (b - a)); return (v + (n - v) * t * t * (3 - 2 * t)) * TILE; };
/** Bumps that never repeat, from -1 to 1. */
const bumps = (px: number, size: number, seed: number) => { const u = px / size, i = Math.floor(u), t = u - i, s = t * t * (3 - 2 * t); return (chance(i, seed) * (1 - s) + chance(i + 1, seed) * s) * 2 - 1; };
/** 0 beside something that was built, like the stairs or the cave, and 1 a little further away, where the rock does as it likes. */
const wild = (px: number, from: number, to: number) => hold(Math.max(from * TILE - px, px - to * TILE) / 30);

/** The foot of the mountain. It steps forward and back, and leaves room for the cave. */
const FOOT: Line = [[0, 8.7], [4, 7.3], [9, 8], [14, 5.9], [19, 6.4], [23, 5], [33, 5], [37, 6.6], [42, 5.9], [48, 7.3], [53, 6.7], [60, 9]];
/** The foot in pixels, for a place this many pixels from the left. */
export const hill = (px: number) => Math.round(through(FOOT, px) + (bumps(px, 23, 1) * 6 + bumps(px, 8, 2) * 2.2) * wild(px, 25.6, 30.4));
/** The way into the mountain: the two tiles of the cave. */
export const CAVE = [27, 4] as const;
export const TIERS = 4;
/** One step of the mountain at this place, counted from the bottom: "top" is where its face begins and "foot" where it ends. The ledges between the steps widen, narrow and run out. */
export function tier(i: number, px: number): { top: number; foot: number } {
  let foot = hill(px), top = foot;
  for (let k = 0; k <= i; k++) {
    top = foot - Math.round(Math.max(k ? 0 : 38 * (1 - wild(px, 25.8, 30.2)), 23 - k + bumps(px, 71, 10 + k) * 9 + bumps(px, 13, 20 + k) * 2.6)); if (k === i) break;
    foot = top - Math.round(Math.max(0, 21 + bumps(px + k * 90, 118, 30 + k) * 34 + bumps(px, 29, 40 + k) * 5));
  }
  return { top, foot };
}
/** The cliff north of the town: where it breaks off, and where its foot stands. Straight only at the stairs and the waterfall. */
const BROW: Line = [[0, 15.4], [4, 14.4], [8.5, 13], [13, 14.1], [18, 12.9], [23, 13], [33, 13], [36, 12.6], [40, 13.7], [44, 13], [50, 13], [53, 14.3], [57, 13.3], [60, 14.9]];
const TOE: Line = [[0, 17.9], [4, 16.2], [8, 15.7], [12, 16.6], [17, 14.8], [21, 15.3], [24, 15], [32, 15], [36, 14.8], [40, 15.9], [44, 15], [50, 15], [54, 16.9], [58, 15.5], [60, 16.6]];
const free = (px: number) => Math.min(wild(px, 24.4, 32.6), wild(px, 44.8, 50.2));
export const brow = (px: number) => Math.round(through(BROW, px) + (bumps(px, 27, 3) * 5 + bumps(px, 9, 4) * 2) * free(px));
export const toe = (px: number) => Math.round(through(TOE, px) + (bumps(px, 19, 5) * 6 + bumps(px, 8, 6) * 2) * free(px));

/* ── the water ── */
/** The tiles the river runs through where it is straight, from the first to the one after the last. */
export const RIVER = [46, 49] as const;
/** How far the river has wandered to the side at this height, in pixels. It is straight at the fall and under the bridge. */
export const bend = (py: number) => (py < 246 || py > 516 ? 0 : Math.sin(((py - 246) / 270) * Math.PI * 2) * -15);
/** Where the sea begins, in pixels from the top, for a place this many pixels from the left. It bends into small bays. */
export const coast = (px: number) => 634 + Math.sin(px / 74 + 0.6) * 12 + Math.sin(px / 33 + 2) * 4 + Math.sin(px / 171 + 1) * 5;
/** Where the grass ends and the beach begins. */
export const dune = (px: number) => 578 + Math.sin(px / 67 + 1) * 7 + Math.sin(px / 27) * 2;

/**
 * To walk on: "." grass, "#" path, "," sand, "g" tall grass, "s" the shallows (Water Pokémon), "=" stairs, "b" bridge.
 * In the way: "~" deep water, "w" waterfall, "^" rock, both the cliff and the mountain.
 */
export const ground: string[][] = Array.from({ length: H }, () => Array<string>(W).fill("."));
const fill = (t: string, x: number, y: number, w: number, h: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) ground[j][i] = t; };
const across = (x: number, f: (px: number) => number) => [0, 3, 6, 8, 10, 13, 15].map((i) => f(x * TILE + i));
for (let x = 0; x < W; x++) fill("^", x, 0, 1, Math.ceil(Math.max(...across(x, hill)) / TILE - 0.2));

/** The first row the cliff takes, for each column. */
const cliff = Array.from({ length: W }, (_, x) => { const from = Math.floor((Math.min(...across(x, brow)) + 3) / TILE), to = Math.ceil((Math.max(...across(x, toe)) - 9) / TILE); fill("^", x, from, 1, Math.max(1, to - from)); return from; });
/** Whether a tile is up on the high ground. */
export const high = (x: number, y: number) => y < cliff[Math.max(0, Math.min(W - 1, x))];
// the coast, then the river from its pond to the sea
for (let x = 0; x < W; x++) { const edge = Math.round(coast(x * TILE + 8) / TILE); fill(",", x, 36, 1, edge - 36); fill("s", x, edge, 1, 2); fill("~", x, edge + 2, 1, H - edge - 2); }
fill("~", 44, 8, 7, 3); fill("~", 45, 11, 5, 1); fill("~", 46, 12, 3, 1); fill("w", 46, 13, 3, 2); fill("s", 46, 38, 3, 3);
for (let y = 15; y < 38; y++) for (let x = 43; x < 53; x++) if (Math.abs(x * TILE + 8 - (((RIVER[0] + RIVER[1]) / 2) * TILE + bend(y * TILE + 8))) < 26) ground[y][x] = "~";

/* ── the ways ── */
type Spot = readonly [x: number, y: number];
/** The paths, as the places they pass, in tiles. They run through them in one soft line. */
const WAYS: Spot[][] = [
  [[18.4, 21.4], [22, 22.3], [28, 22.6], [33.5, 21.9], [37.2, 20.6]], // past the two houses
  [[28, 23], [28, 19], [28, 15]], [[28, 13], [28, 9.5], [28, 5]], // up the stairs, to the lookout and the cave
  [[29.4, 27], [28.6, 31], [28, 34], [27.4, 37]], // down to the beach
  [[16.6, 33.4], [20, 34.2], [28, 33.9], [36, 34.3], [41, 33.9], [46, 34], [50, 34], [53, 33.4]], // the lower street, over the bridge to the camp
];
/** Half the width of a path, in pixels, and the square around the fountain: its middle and how far it reaches. */
export const HALF = 15, SQUARE = [29.5 * TILE, 25.5 * TILE, 5.7 * TILE, 4.1 * TILE] as const;
/** The same paths as points close together, in pixels. */
export const paths: Spot[][] = WAYS.map((way) => {
  const at = (i: number) => way[Math.max(0, Math.min(way.length - 1, i))], out: Spot[] = [];
  for (let i = 0; i < way.length - 1; i++) for (let k = 0; k < 24; k++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = k / 24, f = (n: 0 | 1) => (0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)) * TILE;
    out.push([f(0), f(1)]);
  }
  out.push([way[way.length - 1][0] * TILE, way[way.length - 1][1] * TILE]); return out;
});
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ground[y][x] === ".") {
  const px = x * TILE + 8, py = y * TILE + 8;
  if (Math.hypot((px - SQUARE[0]) / SQUARE[2], (py - SQUARE[1]) / SQUARE[3]) < 1 || paths.some((way) => way.some(([a, b]) => Math.hypot(a - px, b - py) < HALF))) ground[y][x] = "#";
}
fill("=", 27, 13, 2, 2); fill("b", 46, 33, 3, 2);

/** Something that stands on the ground. x and y are the top left of the tiles it blocks, w and h how many. */
export type Thing = { art: string; x: number; y: number; w: number; h: number };
export const things: Thing[] = [];
const put = (art: string, x: number, y: number, w = 1, h = 1) => { things.push({ art, x, y, w, h }); };
put("houseA", 16, 17, 5, 4); put("houseB", 34, 16, 5, 4); put("lab", 14, 30, 5, 3); put("cafe", 38, 29, 5, 4);
put("hut", 4, 23, 3, 3); put("clocktower", 54, 20, 3, 5);
put("truck", 22, 19, 5, 2); put("fountain", 28, 24, 3, 3); put("bench", 24, 30, 3); put("mailbox", 21, 20); put("sign", 33, 20); put("sign", 25, 35);
for (const [x, y] of [[24, 23], [34, 23], [31, 32], [44, 32]]) put("lamp", x, y);
// the lookout, the beach and the camp
for (const x of [25, 26, 29, 30, 31, 32]) put("rail", x, 12);
for (const x of [9, 10, 11, 12]) put("rail", x, 32); // the little garden beside the lab
// what has come down from the rock over the years, and a few stones along the water
for (const [art, x, y, w] of [["stoneL", 30, 15, 2], ["stoneM", 23, 6, 1], ["stoneL", 4, 19, 2], ["stoneS", 6, 19, 1], ["stoneM", 43, 11, 1], ["stoneS", 52, 10, 1], ["stoneL", 52, 22, 2], ["stoneM", 44, 25, 1], ["stoneM", 6, 37, 1], ["stoneS", 38, 14, 1]] as const) if (ground[y][x] !== "^") put(art, x, y, w);
put("viewer", 24, 12); put("bench", 31, 8, 3);
put("parasol", 21, 36); put("boat", 36, 37, 4); put("palm", 12, 38); put("palm", 43, 37); put("searock", 8, 42, 2); put("searock", 52, 42, 2);
put("tent", 53, 30, 3, 2); put("fire", 51, 31);
// A few trees, in small groups with plenty of room between them
for (const [art, x, y] of [["spruce", 12, 17], ["round", 9, 18], ["spruce", 41, 16], ["round", 34, 29], ["spruce", 5, 30], ["round", 54, 17], ["spruce", 51, 19], ["spruce", 17, 8], ["round", 38, 9], ["round", 7, 10]] as const) put(art, x, y, 2, 2);
for (const [x, y] of [[14, 19], [43, 18], [8, 30], [19, 10], [36, 31], [55, 26], [23, 16]]) put("slim", x, y);
for (const [x, y] of [[13, 31], [24, 28], [39, 20], [50, 29], [32, 18]]) put("shrub", x, y);
/** How far a plant stands from the middle of its tiles, in pixels, so no two stand in line. */
export const nudge = (t: Thing): readonly [number, number] => ("spruce round slim shrub".includes(t.art) ? [Math.round((chance(t.x, t.y + 90) - 0.5) * 9), -Math.round(chance(t.x + 90, t.y) * 5)] : [0, 0]);
/** The trees up on the mountain. Nobody gets there, so they only need a place in pixels: the middle of their foot. */
export const perched: { art: string; x: number; y: number }[] = ([["spruce", 5, 0], ["slim", 7.4, 0], ["round", 20.3, 0], ["spruce", 40.5, 0], ["slim", 55.5, 0], ["spruce", 57.4, 0], ["spruce", 11.6, 1], ["slim", 33, 1], ["round", 51.4, 1]] as const).map(([art, x, i]) => ({ art, x: x * TILE, y: tier(i, x * TILE).top - 3 }));

/** Flowers can be walked on. The last number picks the colour. */
export const flowers = [[31, 20, 0], [32, 20, 1], [15, 22, 0], [15, 21, 2], [37, 32, 0], [36, 32, 1], [19, 32, 3], [31, 9, 1], [32, 9, 3], [50, 27, 2], [51, 27, 0], [9, 31, 0], [10, 31, 1], [11, 31, 2], [12, 31, 0], [51, 12, 1], [44, 7, 3]] as const;
export const lilies = [[45, 9], [49, 10], [48, 8]] as const;

/** Tiles that are taken only while the town is dressed up. dress.ts fills it in. */
export const closed = new Set<number>();
const solid = new Set<number>();
for (const t of things) for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) solid.add((t.y + j) * W + t.x + i);
/** Where Land & Air Pokémon hide: the box around each patch. What grows in it has a round shape of its own. */
export const PATCHES = [[5, 22, 9, 6], [38, 22, 6, 5], [51, 23, 6, 4], [10, 9, 6, 4], [39, 10, 4, 3], [21, 7, 5, 3], [18, 26, 5, 3]] as const;
for (const [n, [x, y, w, h]] of PATCHES.entries()) for (let j: number = y; j < y + h; j++) for (let i: number = x; i < x + w; i++) {
  const far = Math.hypot((i + 0.5 - x - w / 2) / (w / 2), (j + 0.5 - y - h / 2) / (h / 2)) + (chance(i + n, j) - 0.5) * 0.3;
  if (far < 1.06 && ground[j][i] === "." && !solid.has(j * W + i) && !flowers.some(([a, b]) => a === i && b === j)) ground[j][i] = "g";
}
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
export const blocked = (x: number, y: number) => x < EDGE || x >= W - EDGE || y < 0 || y >= H || "~w^".includes(ground[y][x]) || solid.has(y * W + x) || closed.has(y * W + x);
export const inTall = (x: number, y: number) => inside(x, y) && ground[y][x] === "g";
export const inShore = (x: number, y: number) => inside(x, y) && ground[y][x] === "s";
export const inWater = (x: number, y: number) => inside(x, y) && (ground[y][x] === "s" || ground[y][x] === "~");
/** Where feet leave prints. */
export const onSand = (x: number, y: number) => inside(x, y) && ground[y][x] === ",";

/** Places beside the tall grass where a Pokéball may lie: two for every patch, a few steps apart. */
export const HIDEOUTS: readonly (readonly [number, number])[] = PATCHES.flatMap(([x, y, w, h]) => {
  const rim: [number, number][] = []; for (let j: number = y - 1; j <= y + h; j++) for (let i: number = x - 1; i <= x + w; i++) if (i > EDGE + 2 && i < W - EDGE - 3 && ground[j][i] === "." && !blocked(i, j) && !flowers.some(([a, b]) => a === i && b === j) && Object.values(STEP).some(([a, b]) => inTall(i + a, j + b))) rim.push([i, j]);
  rim.sort((a, b) => chance(a[0] + 7, a[1]) - chance(b[0] + 7, b[1])); const one = rim[0], two = rim.find(([i, j]) => Math.hypot(i - one[0], j - one[1]) > 3); return two ? [one, two] : [one];
});
/** Pokéball spots include grass edges and a few walkable, partly submerged shallows. */
export const BALL_SPOTS: readonly (readonly [number, number])[] = [
  ...HIDEOUTS,
  ...Array.from({ length: (H - 39) * (W - EDGE * 2) }, (_, n) => [EDGE + n % (W - EDGE * 2), 39 + Math.floor(n / (W - EDGE * 2))] as const)
    .filter(([x, y], i) => i % 7 === 0 && inShore(x, y) && !blocked(x, y)).slice(0, 12),
];
/** Three visible finds at a time; occupied spots refill three minutes after pickup. */
export const hiddenOn = (day: number): number[] => BALL_SPOTS.map((_, i) => i).sort((a, b) => chance(a + 3, day) - chance(b + 3, day)).slice(0, 3);

/** The tile behind the truck, where everyone arrives. */
export const ARRIVE = [27, 20] as const;

/** Things to read, by the tile they are on. */
export const readable = new Map<string, string>([["33,20", "town"], ["37,19", "studio"], ["16,32", "lab"], ["40,32", "cafe"], ["41,32", "cafe"], ["25,35", "shore"], ["21,20", "mail"], ["18,20", "home"], ["24,12", "lookout"], ["27,4", "north"], ["28,4", "north"], ["22,20", "truck"], ["23,20", "truck"], ["24,20", "truck"], ["25,20", "truck"], ["26,20", "truck"], ["26,19", "truck"]]);

/** The shortest walk between two tiles, without the first. If the goal is blocked, it ends beside it. */
export function route(from: readonly [number, number], to: readonly [number, number], shut: (x: number, y: number) => boolean = blocked): [number, number][] {
  const key = (x: number, y: number) => y * W + x, came = new Map<number, number>([[key(...from), -1]]), queue = [key(...from)], goal = inside(...to) ? key(...to) : -1;
  if (goal < 0) return [];
  const near = shut(...to);
  let end = -1;
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q], x = at % W, y = Math.floor(at / W);
    if (at === goal || (near && Math.abs(x - to[0]) + Math.abs(y - to[1]) === 1)) { end = at; break; }
    for (const [dx, dy] of Object.values(STEP)) { const nx = x + dx, ny = y + dy; if (!shut(nx, ny) && !came.has(key(nx, ny))) { came.set(key(nx, ny), at); queue.push(key(nx, ny)); } }
  }
  const path: [number, number][] = [];
  while (end >= 0 && end !== queue[0]) { path.unshift([end % W, Math.floor(end / W)]); end = came.get(end)!; }
  return path;
}

/** Where people out for a stroll like to stop, and which way they look there. */
export const HANGOUTS: readonly (readonly [x: number, y: number, dir: Dir])[] = [
  [27, 26, 2], [31, 24, 1], [29, 28, 3], [26, 31, 0], [33, 9, 0], [43, 8, 2], [36, 11, 0], [30, 11, 0], [26, 11, 0], [16, 11, 1], [11, 20, 0], [39, 21, 3], [37, 33, 3],
  [20, 35, 0], [18, 34, 3], [30, 38, 0], [14, 38, 0], [10, 33, 3], [54, 33, 3], [45, 28, 2], [48, 20, 1], [38, 38, 0], [9, 12, 2], [36, 29, 2],
];
/** The doors people from town go in and out of. For visitors they stay shut: they read the sign in front of them. */
export const DOORS: readonly (readonly [x: number, y: number])[] = [[18, 20], [37, 19], [16, 32], [40, 32]];
/** Where the cats like to be. The first two are the middle of a bench, which only a cat can get to. */
export const NOOKS: readonly (readonly [x: number, y: number, dir: Dir])[] = [[25, 30, 0], [32, 8, 0], [52, 32, 1], [43, 32, 0], [15, 20, 2], [31, 27, 1], [21, 34, 0], [35, 21, 0], [28, 36, 0], [43, 10, 2]];
export const perch = (x: number, y: number) => (x === 25 && y === 30) || (x === 32 && y === 8);
/** The way someone on a stroll takes: along the paths where there are any, and never through tall grass or water. */
export function stroll(from: readonly [number, number], to: readonly [number, number], shut: (x: number, y: number) => boolean = blocked): [number, number][] {
  const start = from[1] * W + from[0], goal = to[1] * W + to[0], cost = new Map<number, number>([[start, 0]]), came = new Map<number, number>(), rings: number[][] = [[start]];
  for (let c = 0; c < rings.length; c++) for (const at of rings[c] ?? []) {
    if (cost.get(at) !== c) continue; if (at === goal) { rings.length = 0; break; }
    const x = at % W, y = Math.floor(at / W);
    for (const [dx, dy] of Object.values(STEP)) {
      const nx = x + dx, ny = y + dy, to = ny * W + nx; if (shut(nx, ny) || inTall(nx, ny) || inShore(nx, ny)) continue;
      const all = c + ("#=b".includes(ground[ny][nx]) ? 2 : 3); if (all < (cost.get(to) ?? Infinity)) { cost.set(to, all); came.set(to, at); (rings[all] ??= []).push(to); }
    }
  }
  const way: [number, number][] = []; for (let at = goal; at !== start; ) { const back = came.get(at); if (back === undefined) return []; way.unshift([at % W, Math.floor(at / W)]); at = back; }
  return way;
}

const DIRS8: readonly [number, number, number][] = [
  [0, 1, 10], [-1, 0, 10], [1, 0, 10], [0, -1, 10],
  [-1, -1, 14], [1, -1, 14], [-1, 1, 14], [1, 1, 14],
];

/** Checks whether a padded foot footprint at world pixel (wx, wy) sits strictly on walkable tiles. */
export function pointClear(wx: number, wy: number, shut: (x: number, y: number) => boolean = blocked, pad = 4): boolean {
  const cy = wy - 4;
  return (
    !shut(Math.floor((wx - pad) / TILE), Math.floor((cy - 2) / TILE)) &&
    !shut(Math.floor((wx + pad) / TILE), Math.floor((cy - 2) / TILE)) &&
    !shut(Math.floor((wx - pad) / TILE), Math.floor((cy + 2) / TILE)) &&
    !shut(Math.floor((wx + pad) / TILE), Math.floor((cy + 2) / TILE))
  );
}

/** True when a straight 2D pixel segment (diagonal, horizontal, or vertical) is completely free of obstacles. */
export function clearLine(ax: number, ay: number, bx: number, by: number, shut: (x: number, y: number) => boolean = blocked, pad = 4): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(dist / 4));
  for (let i = 1; i <= steps; i++) {
    const q = i / steps;
    if (!pointClear(ax + (bx - ax) * q, ay + (by - ay) * q, shut, pad)) return false;
  }
  return true;
}

/** Snaps a desired world pixel (wx, wy) to the nearest walkable spot that stays clear of an avoid point (the trainer). */
export function nearestOpen(wx: number, wy: number, avoidX: number, avoidY: number, shut: (x: number, y: number) => boolean = blocked, pad = 4): [number, number] {
  if (pointClear(wx, wy, shut, pad) && Math.hypot(wx - avoidX, wy - avoidY) >= 14) return [wx, wy];
  const bx = Math.floor(wx / TILE), by = Math.floor((wy - 4) / TILE);
  let best: [number, number] | null = null;
  let bestScore = Infinity;
  for (let r = 0; r <= 4; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = bx + dx, ty = by + dy;
        if (!inside(tx, ty) || shut(tx, ty)) continue;
        const cx = tx * TILE + 8, cy = ty * TILE + 12;
        if (!pointClear(cx, cy, shut, Math.min(3, pad))) continue;
        const dAvoid = Math.hypot(cx - avoidX, cy - avoidY);
        const penalty = dAvoid < 15 ? 80 : 0;
        const score = Math.hypot(cx - wx, cy - wy) + penalty;
        if (score < bestScore) { bestScore = score; best = [cx, cy]; }
      }
    }
    if (best && bestScore < 60) break;
  }
  return best ?? [avoidX, avoidY];
}

/**
 * 8-directional A* pathfinder for companions (supports natural diagonal + cardinal paths without corner-clipping!).
 * If `to` is blocked, automatically routes to the closest reachable walkable tile adjacent to `to`.
 */
export function routeFree(from: readonly [number, number], to: readonly [number, number], shut: (x: number, y: number) => boolean = blocked): [number, number][] {
  if (!inside(from[0], from[1]) || !inside(to[0], to[1])) return [];
  const total = W * H;
  const key = (x: number, y: number) => y * W + x;
  let sx = from[0], sy = from[1];
  if (shut(sx, sy)) {
    // Recover cleanly if a start tile is momentarily against a wall corner
    const open = DIRS8.map(([dx, dy]) => [sx + dx, sy + dy] as const).find(([nx, ny]) => inside(nx, ny) && !shut(nx, ny));
    if (!open) return [];
    [sx, sy] = open;
  }
  let gx = to[0], gy = to[1];
  if (shut(gx, gy)) {
    let found: [number, number] | null = null, bestD = Infinity;
    for (let r = 1; r <= 4 && !found; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = gx + dx, ny = gy + dy;
        if (!inside(nx, ny) || shut(nx, ny)) continue;
        const d = Math.hypot(nx - sx, ny - sy);
        if (d < bestD) { bestD = d; found = [nx, ny]; }
      }
    }
    if (!found) return [];
    [gx, gy] = found;
  }
  const start = key(sx, sy), goal = key(gx, gy);
  if (start === goal) return [];

  const gScore = new Int32Array(total).fill(1e9);
  const fScore = new Int32Array(total).fill(1e9);
  const came = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);
  const open: number[] = [start];

  const heur = (x: number, y: number) => {
    const dx = Math.abs(x - gx), dy = Math.abs(y - gy);
    return 10 * (dx + dy) - 6 * Math.min(dx, dy);
  };
  gScore[start] = 0;
  fScore[start] = heur(sx, sy);
  inOpen[start] = 1;

  while (open.length) {
    // Pop node with lowest fScore (open list on a 44x34 map stays tiny, typically < 60 nodes)
    let bestI = 0;
    for (let i = 1; i < open.length; i++) if (fScore[open[i]] < fScore[open[bestI]]) bestI = i;
    const cur = open[bestI];
    open[bestI] = open[open.length - 1];
    open.pop();
    if (cur === goal) break;
    closed[cur] = 1;
    const cx = cur % W, cy = Math.floor(cur / W);
    for (const [dx, dy, cost] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (!inside(nx, ny) || shut(nx, ny)) continue;
      // Strict anti-corner-clipping: diagonals require BOTH adjacent cardinal tiles to be clear!
      if (dx !== 0 && dy !== 0 && (shut(cx + dx, cy) || shut(cx, cy + dy))) continue;
      const nk = key(nx, ny);
      if (closed[nk]) continue;
      const tent = gScore[cur] + cost;
      if (tent < gScore[nk]) {
        came[nk] = cur;
        gScore[nk] = tent;
        fScore[nk] = tent + heur(nx, ny);
        if (!inOpen[nk]) { inOpen[nk] = 1; open.push(nk); }
      }
    }
  }

  if (came[goal] < 0) return [];
  const out: [number, number][] = [];
  let p = goal;
  while (p !== start && p >= 0) {
    out.push([p % W, Math.floor(p / W)]);
    p = came[p];
  }
  out.reverse();
  return out;
}

/** String-pulls an A* tile route into smooth minimal diagonal/straight 2D world waypoints around obstacles. */
export function smoothWaypoints(sx: number, sy: number, tiles: readonly [number, number][], gx: number, gy: number, shut: (x: number, y: number) => boolean = blocked, pad = 3): [number, number][] {
  if (!tiles.length) return [];
  const raw: [number, number][] = tiles.map(([tx, ty]) => [tx * TILE + 8, ty * TILE + 12]);
  if (pointClear(gx, gy, shut, pad)) raw[raw.length - 1] = [gx, gy];
  const out: [number, number][] = [];
  let cx = sx, cy = sy, idx = 0;
  while (idx < raw.length) {
    let far = idx;
    for (let j = raw.length - 1; j > idx; j--) {
      if (clearLine(cx, cy, raw[j][0], raw[j][1], shut, pad)) { far = j; break; }
    }
    const wp = raw[far];
    out.push(wp);
    cx = wp[0]; cy = wp[1];
    idx = far + 1;
  }
  return out;
}

import { calmly } from "../calm";
import { EMERALD_ANIMS, type EmeraldAnim } from "./anims";
import { monsters, overworldSize, type Bit, type Motion, type Path } from "./cast";
import { GREY, clouds, floor } from "./ground";
import { BUILDING_NAMES } from "./homes";
import { TILE, flowers, lilies } from "./map";
import { extend, places } from "./scenery";
import { SHEET } from "./walkers";

type Box = readonly [number, number, number, number];
/** Where each piece sits in tiles.png: x, y, width, height. */
export const at: Record<string, Box> = {
  houseA: [0, 0, 80, 92], houseB: [80, 0, 80, 92], cafe: [160, 0, 80, 84], lab: [240, 0, 80, 66], flower: [0, 92, 80, 64],
  fountain: [80, 92, 48, 46], truck: [224, 92, 72, 46], spruce: [0, 156, 32, 46], round: [32, 156, 32, 42], teal: [64, 156, 32, 42],
  lamp: [96, 156, 12, 32], tarp: [108, 156, 42, 30], rock: [150, 156, 32, 26], stump: [182, 156, 32, 24], carton0: [214, 156, 18, 21],
  carton1: [232, 156, 18, 21], carton2: [250, 156, 18, 21], bench: [268, 156, 48, 20], tall: [0, 202, 192, 16], fence: [192, 202, 16, 16],
  lily: [208, 202, 16, 16], sign: [224, 202, 16, 16], mailbox: [240, 202, 14, 16], alert: [254, 202, 14, 13], heart: [268, 202, 14, 13],
  note: [282, 202, 14, 13], dots: [296, 202, 14, 13], star: [0, 218, 14, 13], ball: [14, 218, 12, 12],
};
/** The windows of each building, measured from its top left. They stay bright at night. */
export const panes: Record<string, Box[]> = {
  houseA: [[5, 64, 14, 13], [57, 64, 15, 13]],
  houseB: [[28, 43, 20, 13], [5, 70, 13, 11], [56, 70, 14, 11]],
  cafe: [[26, 55, 12, 12], [55, 55, 12, 12]],
  lab: [[18, 42, 13, 11], [48, 42, 13, 11]],
};

const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export type LoadedEmeraldAnim = { img: HTMLImageElement; meta: EmeraldAnim; total: number };
export type Art = {
  tiles: HTMLCanvasElement;
  walkers: HTMLImageElement;
  cats: HTMLImageElement;
  monsters: HTMLImageElement;
  followers: HTMLImageElement;
  victini: HTMLImageElement;
  victiniShade: HTMLCanvasElement;
  eeveeShade: HTMLCanvasElement;
  wild: Record<string, HTMLImageElement>;
  pokeball: HTMLImageElement;
  ground: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  clouds: HTMLCanvasElement;
  /** The same two pictures in memory, where they can be read and painted over quickly. */
  raw: { tiles: HTMLCanvasElement; ground: HTMLCanvasElement };
};

/** Bump this whenever sprite sheets change so browsers immediately pull fresh PNGs. */
export const DRAWN = 24;
let ready: Promise<Art> | null = null;
const animCache = new Map<number, LoadedEmeraldAnim>();
const animPending = new Map<number, Promise<LoadedEmeraldAnim | null>>();

/** Loads the town's sprite sheets once, shared across any mounted canvases. */
export function loadArt(): Promise<Art> {
  ready ??= Promise.all(
    [
      ...["tiles", "monsters", "followers", "pokeball", "walkers", "cats"].map((n) => image(`/town/${n}.png?v=${DRAWN}`)),
      image(`/town/wild/victini.png?v=${DRAWN}`),
      ...["pikachu", "treecko", "torchic", "mudkip", "eevee"].map((n) => image(`/town/wild/${n}.png?v=${DRAWN}`)),
      ...BUILDING_NAMES.map((n) => image(`/town/buildings/${n}.png?v=${DRAWN}`)),
    ]
  ).then((sheets) => calmly(draw(sheets)));
  ready.catch(() => { ready = null; });
  return ready;
}

/** Loads a Pokémon's authentic multi-frame Emerald animation strip on demand for dialogue & partner boxes. */
export function loadEmeraldAnim(dex: number): Promise<LoadedEmeraldAnim | null> {
  const hit = animCache.get(dex);
  if (hit) return Promise.resolve(hit);
  const existing = animPending.get(dex);
  if (existing) return existing;
  const meta = EMERALD_ANIMS[dex];
  if (!meta) return Promise.resolve(null);
  const p = image(`/town/anim/${dex}.png?v=${DRAWN}`)
    .then((img) => {
      const total = meta.d.reduce((a, b) => a + b, 0);
      const entry: LoadedEmeraldAnim = { img, meta, total };
      animCache.set(dex, entry);
      animPending.delete(dex);
      return entry;
    })
    .catch(() => {
      animPending.delete(dex);
      return null;
    });
  animPending.set(dex, p);
  return p;
}

/** Resolves the authentic Emerald frame index at a given elapsed millisecond time. */
export function emeraldFrameAt(anim: LoadedEmeraldAnim, elapsedMs: number, loop = false): number {
  const { d, n } = anim.meta;
  if (n <= 1 || elapsedMs <= 0) return 0;
  let t = loop ? elapsedMs % anim.total : elapsedMs;
  if (!loop && t >= anim.total) return n - 1;
  for (let i = 0; i < n; i++) {
    t -= d[i];
    if (t < 0) return i;
  }
  return n - 1;
}

/** A copy that lives on the graphics card, for pictures drawn in every frame. */
export function onCard(src: HTMLCanvasElement) {
  const c = sheet(src.width, src.height); c.getContext("2d")!.drawImage(src, 0, 0); return c;
}

/** Everything the town draws for itself, in small steps. */
function* draw([sheet, monsters, followers, pokeball, walkers, cats, victini, pikachu, treecko, torchic, mudkip, eevee, ...buildings]: HTMLImageElement[]): Generator<void, Art> {
  const tiles = yield* extend(sheet, buildings);
  Object.assign(at, places(sheet.height));
  const ground = yield* plant(tiles), shade = outline(followers);
  yield;
  const clear = clouds();
  yield;
  return { tiles: onCard(tiles), walkers, cats, monsters, followers, victini, victiniShade: outline(victini), eeveeShade: outline(eevee), wild: { pikachu, treecko, torchic, mudkip, eevee }, pokeball, ground: onCard(ground), shade, clouds: clear, raw: { tiles, ground } };
}

/** The town floor with its lilies. */
function* plant(tiles: HTMLCanvasElement): Generator<void, HTMLCanvasElement> {
  const c = yield* floor(), g = c.getContext("2d")!;
  for (const [x, y] of lilies) g.drawImage(tiles, ...at.lily, x * TILE, y * TILE, TILE, TILE);
  return c;
}

/** Plain white silhouette of any sprite sheet, for Emerald's capture / breakout flash. */
function outline(src: HTMLImageElement) {
  const c = sheet(src.width, src.height), g = c.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#ececef";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** One tile of tall grass. "wind" is 0, 1 or 2: leaning left, upright or leaning right. "front" is only the blades in front of someone's feet. */
export const grass = (g: CanvasRenderingContext2D, art: Art, x: number, y: number, wind: number, front = false) => {
  const tall = at.tall[3], cut = front ? tall - 9 : 0;
  g.drawImage(art.tiles, at.tall[0] + ((x * 5 + y * 3 + x * y) & 3) * 48 + wind * 16, at.tall[1] + cut, 16, tall - cut, x * TILE, (y + 1) * TILE - tall + cut, 16, tall - cut);
};

/** Anybody in town, from walkers.png: each has 3 steps by 4 directions of 32x40, with their feet 36 pixels down. */
export function person(g: CanvasRenderingContext2D, art: Art, face: number, dir: number, frame: number, x: number, y: number, tall = 1) {
  const { across, wide, high, feet } = SHEET, h = high * tall;
  g.drawImage(art.walkers, ((face % across) * 3 + frame) * wide, (Math.floor(face / across) * 4 + dir) * high, wide, high, x - 8, y + 15 - feet * tall, wide, h);
}

/** One of the two cats, from cats.png. x, y is the top left of the tile, as for people. */
export const pussycat = (g: CanvasRenderingContext2D, art: Art, cat: number, row: number, column: number, x: number, y: number) => g.drawImage(art.cats, (cat * 4 + column) * 32, row * 32, 32, 32, x - 8, y - 14, 32, 32);

/** Real-time pixel-slice sprite articulation for swirling serpents, flapping wings, swimming tails, and inchworm crawls. */
export type BeastDeform = {
  kind: "serpent" | "flap" | "swim" | "inch";
  phase: number;
  amp: number; // pixel amplitude (e.g. 3..5px for Rayquaza coil / wing-flap sweep)
  /** Optional slice count override (e.g. 6-8 on low-power devices vs 12-16 default). */
  slices?: number;
};

/**
 * Overworld animated Pokémon sprite from followers.png (8x5 grid of 4 distinct 48x48 poses from Emerald Animations).
 * Rendered proportionally to each Pokémon's real Pokédex height via overworldSize(mon.height), with optional species
 * tilt, squash/stretch, AND crisp real-time pixel-slice articulation (`deform`) for swirling snakes, flapping wings,
 * swimming fins/tails, and inchworm crawls.
 * Sprites face left by default and mirror cleanly when traveling right (dir === 2).
 * x, y is the center of the Pokémon's feet.
 */
/** Their drawings look to the right. All others look to the left. */
const RIGHTWARD = new Set(["Gardevoir", "Absol", "Skitty"]);
export function beast(
  g: CanvasRenderingContext2D,
  art: Art,
  n: number,
  dir: number,
  frame: number,
  x: number,
  y: number,
  size = 1,
  white = false,
  stretchY = 1,
  tilt = 0,
  stretchX = 1,
  deform?: BeastDeform,
) {
  const mon = monsters[n];
  if (!mon) return;
  if (mon.dex === 133) {
    const base = Math.round(overworldSize(mon.height, mon.dex) * size * 1.4);
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(stretchX, stretchY);
    g.drawImage(white ? art.eeveeShade : art.wild.eevee, (Math.trunc(frame) & 3) * 32, dir * 32, 32, 32, -base / 2, -base * 0.78, base, base);
    g.restore();
    return;
  }
  if (mon.dex === 494) {
    const base = overworldSize(mon.height, mon.dex) * size;
    const w = base * stretchX, h = base * stretchY;
    g.save();
    g.translate(x, y);
    if (tilt) g.rotate(tilt);
    if (dir === 2) g.scale(-1, 1);
    g.drawImage(white ? art.victiniShade : art.victini, (Math.trunc(frame) & 3) * 48, 0, 48, 48, -w / 2, -h + 2 * size, w, h);
    g.restore();
    return;
  }
  const src = white ? art.shade : art.followers;
  const f = ((Math.trunc(frame) % 4) + 4) % 4;
  const sx = (n % 8) * 192 + f * 48;
  const sy = Math.floor(n / 8) * 48;
  const base = overworldSize(mon.height, mon.dex) * size;
  const w = base * stretchX;
  const h = base * stretchY;
  const flip = (dir === 2) !== RIGHTWARD.has(mon.name);
  const drawSliced = () => {
    const ox = -w / 2, oy = -h + 2 * size;
    if (!deform || deform.amp <= 0.05) {
      g.drawImage(src, sx, sy, 48, 48, ox, oy, w, h);
      return;
    }
    const SLICES = deform.slices ?? 12;
    if (deform.kind === "serpent") {
      // Classic GBA HBlank horizontal-strip traveling S-wave (zero vertical gap!). Makes Rayquaza & Milotic visibly coil & slither.
      const N = deform.slices ?? 16, sh = 48 / N, dh = h / N;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const dx = Math.sin(u * Math.PI * 2.35 - deform.phase) * deform.amp;
        g.drawImage(src, sx, sy + i * sh, 48, sh, ox + dx, oy + i * dh, w, dh + 0.75);
      }
    } else if (deform.kind === "flap") {
      // Articulated vertical-column wing-stroke: center torso stays solid while left & right wings actively beat UP & DOWN!
      const sw = 48 / SLICES, dw = w / SLICES;
      const stroke = Math.sin(deform.phase); // +1 upstroke, -1 downstroke
      for (let i = 0; i < SLICES; i++) {
        const u = (i + 0.5) / SLICES - 0.5; // -0.5 (left tip) .. 0 (body core) .. +0.5 (right tip)
        const dist = Math.max(0, Math.abs(u) - 0.14) / 0.36; // 0 inside body, 1 at wingtips
        const lever = dist * dist * 0.65 + dist * 0.35;
        const dy = -stroke * lever * deform.amp;
        const tipScale = 1 - Math.abs(stroke) * lever * 0.14;
        const sh2 = h * tipScale;
        g.drawImage(src, sx + i * sw, sy, sw, 48, ox + i * dw, oy + dy + (h - sh2) * 0.5, dw + 0.35, sh2);
      }
    } else if (deform.kind === "swim") {
      // Front head stays locked steady while rear tail/pectoral fins sweep smoothly in a swimming stroke (Kyogre & Sharpedo)!
      const sw = 48 / SLICES, dw = w / SLICES;
      for (let i = 0; i < SLICES; i++) {
        const u = i / (SLICES - 1); // 0 = front (left in source sprite), 1 = tail (right in source sprite)
        const weight = Math.max(0, (u - 0.22) / 0.78);
        const dy = Math.sin(u * Math.PI * 1.9 - deform.phase) * weight * deform.amp;
        g.drawImage(src, sx + i * sw, sy, sw, 48, ox + i * dw, oy + dy, dw + 0.35, h);
      }
    } else {
      // Inchworm caterpillar crawl (Wurmple): traveling arch hump lifts mid-body while ends ripple forward!
      const sw = 48 / SLICES, dw = w / SLICES;
      const arch = Math.max(0, Math.sin(deform.phase));
      for (let i = 0; i < SLICES; i++) {
        const u = i / (SLICES - 1);
        const hump = Math.sin(u * Math.PI) * arch;
        const dy = -hump * deform.amp;
        const pullX = (0.5 - u) * arch * deform.amp * 0.55;
        g.drawImage(src, sx + i * sw, sy, sw, 48, ox + i * dw + pullX, oy + dy, dw + 0.4, h);
      }
    }
  };
  if (flip || tilt !== 0 || deform) {
    g.save();
    g.translate(x, y);
    if (tilt !== 0) g.rotate(tilt);
    if (flip) g.scale(-1, 1);
    drawSliced();
    g.restore();
  } else {
    g.drawImage(src, sx, sy, 48, 48, x - w / 2, y - h + 2 * size, w, h);
  }
}

/**
 * Draws one of the 10 crisp 16x16 Pokémon Emerald Pokéball animation frames from pokeball.png.
 * Frames: 0 closed, 1..3 spin, 4 half-open, 5 wide-open flash, 6 wobble-left, 7 wobble-right, 8 glow, 9 caught-dim.
 */
export function pokeball(g: CanvasRenderingContext2D, art: Art, frame: number, x: number, y: number, size = 13) {
  const f = Math.max(0, Math.min(9, Math.floor(frame)));
  const r = size / 2;
  g.drawImage(art.pokeball, f * 16, 0, 16, 16, Math.round(x - r), Math.round(y - r), size, size);
}

/** A soft patch of shade under someone. */
export function shadow(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  g.fillStyle = "rgb(43 43 48 / .32)";
  const l = x - w / 2;
  g.fillRect(l + 2, y, w - 4, 1);
  g.fillRect(l, y + 1, w, 1);
  g.fillRect(l + 2, y + 2, w - 4, 1);
}

/** Crisp 4-point Gen 3 Emerald star sparkle (capture stars & rare entry shimmer). */
export function sparkStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, bright = true) {
  const cx = Math.round(x), cy = Math.round(y), s = Math.max(1, Math.round(r));
  g.fillStyle = GREY[0];
  g.fillRect(cx - s - 1, cy - 1, (s + 1) * 2 + 1, 3);
  g.fillRect(cx - 1, cy - s - 1, 3, (s + 1) * 2 + 1);
  if (s >= 3) g.fillRect(cx - 2, cy - 2, 5, 5);
  g.fillStyle = bright ? "#f4f4f5" : GREY[4];
  g.fillRect(cx - s, cy, s * 2 + 1, 1);
  g.fillRect(cx, cy - s, 1, s * 2 + 1);
  if (s >= 2) g.fillRect(cx - 1, cy - 1, 3, 3);
}

/** Crisp Pokémon Emerald twin-leaf rustle burst when stepping through tall grass. */
export function grassLeaf(g: CanvasRenderingContext2D, x: number, y: number, flip = false) {
  const px = Math.round(x), py = Math.round(y), s = flip ? -1 : 1;
  g.fillStyle = GREY[0];
  g.fillRect(px - 1, py, 4, 3);
  g.fillRect(px + (flip ? -2 : 2), py - 1, 2, 2);
  g.fillStyle = GREY[2];
  g.fillRect(px, py + 1, 2, 1);
  g.fillStyle = GREY[4];
  g.fillRect(px + (s > 0 ? 1 : 0), py, 2, 1);
}

/** Crisp pixel dust puff for Emerald Running Shoes and Pokéball ground bounces. */
export function dustCloud(g: CanvasRenderingContext2D, x: number, y: number, q: number) {
  const px = Math.round(x), py = Math.round(y - q * 3);
  const w = q < 0.4 ? 4 : q < 0.75 ? 3 : 2;
  g.globalAlpha = Math.max(0, 1 - q);
  g.fillStyle = GREY[0];
  g.fillRect(px - 1, py, w + 2, 2);
  g.fillStyle = GREY[4];
  g.fillRect(px, py, w, 1);
  g.fillStyle = GREY[3];
  g.fillRect(px, py + 1, Math.max(1, w - 1), 1);
  g.globalAlpha = 1;
}

/** Expanding crisp pixel water ripple ring for Pokémon Emerald shallow-shore wading & water encounters. */
export function waterRipple(g: CanvasRenderingContext2D, x: number, y: number, q: number, big = false) {
  const rx = Math.round((big ? 5 : 3) + q * (big ? 11 : 7));
  const ry = Math.max(2, Math.round(rx * 0.48));
  const cx = Math.round(x), cy = Math.round(y);
  g.globalAlpha = Math.max(0, (1 - q) * 0.85);
  g.fillStyle = "#ececef";
  g.fillRect(cx - rx + 1, cy - ry, rx * 2 - 2, 1);
  g.fillRect(cx - rx + 1, cy + ry, rx * 2 - 2, 1);
  g.fillRect(cx - rx, cy - ry + 1, 1, ry * 2 - 1);
  g.fillRect(cx + rx - 1, cy - ry + 1, 1, ry * 2 - 1);
  g.fillStyle = GREY[1];
  g.fillRect(cx - rx + 2, cy + ry + 1, Math.max(1, rx * 2 - 4), 1);
  g.globalAlpha = 1;
}

/** Crisp pixel air/ozone wisp & swirling eddy ring trailing behind Rayquaza's swirling snake flight or winged downstrokes. */
export function windWisp(g: CanvasRenderingContext2D, x: number, y: number, q: number, wide = false) {
  const px = Math.round(x), py = Math.round(y);
  const len = Math.max(2, Math.round((wide ? 8 : 5) * (1 - q * 0.55)));
  g.globalAlpha = Math.max(0, (1 - q) * 0.82);
  if (wide) {
    // Swirling dragon-wind vortex curl for Rayquaza!
    const rx = Math.round(3 + q * 5), ry = Math.max(2, Math.round(2 + q * 2.5));
    g.fillStyle = GREY[0];
    g.fillRect(px - rx, py - ry, rx * 2, 1);
    g.fillRect(px - rx, py + ry, rx * 2, 1);
    g.fillStyle = "#ececef";
    g.fillRect(px - rx + 1, py - ry + 1, Math.max(2, rx * 2 - 2), 1);
    g.fillRect(px - Math.floor(len / 2), py, len, 1);
  } else {
    g.fillStyle = GREY[0];
    g.fillRect(px - Math.floor(len / 2) - 1, py, len + 2, 2);
    g.fillStyle = "#ececef";
    g.fillRect(px - Math.floor(len / 2), py, len, 1);
  }
  g.globalAlpha = 1;
}

/** Crisp pixel wing-beat downstroke air-puff ring beneath flapping flyers (Taillow, Flygon, Salamence, Wingull, Altaria). */
export function flapPuff(g: CanvasRenderingContext2D, x: number, y: number, q: number, span = 10) {
  const spread = Math.round(span * (0.45 + q * 0.65));
  const drop = Math.round(q * 5);
  const cx = Math.round(x), cy = Math.round(y + drop);
  g.globalAlpha = Math.max(0, (1 - q) * 0.78);
  for (const s of [-1, 1]) {
    const px = cx + s * spread;
    g.fillStyle = GREY[0];
    g.fillRect(px - 2, cy, 5, 2);
    g.fillStyle = "#ececef";
    g.fillRect(px - 1, cy, 3, 1);
  }
  g.globalAlpha = 1;
}

/** Subtle rising psychic/ghost levitation ring underneath levitating Pokémon (Gardevoir, Dusclops, Shedinja, Metagross, Jirachi). */
export function levitateRing(g: CanvasRenderingContext2D, x: number, y: number, q: number, radius = 8) {
  const rx = Math.round(radius * (0.55 + q * 0.5));
  const ry = Math.max(1, Math.round(rx * 0.35));
  const cx = Math.round(x), cy = Math.round(y - q * 5);
  g.globalAlpha = Math.max(0, Math.sin(q * Math.PI) * 0.58);
  g.fillStyle = "#ececef";
  g.fillRect(cx - rx, cy, rx * 2, 1);
  g.fillStyle = GREY[0];
  g.fillRect(cx - rx + 1, cy + ry, Math.max(1, rx * 2 - 2), 1);
  g.globalAlpha = 1;
}

/** Crisp tiny monochrome spark/mote for sprinting Electric Pokémon or drifting Ghost/Psychic Pokémon. */
export function auraMote(g: CanvasRenderingContext2D, x: number, y: number, q: number, bolt = false) {
  const px = Math.round(x), py = Math.round(y - q * 4);
  g.globalAlpha = Math.max(0, (1 - q) * 0.85);
  if (bolt) {
    g.fillStyle = GREY[0];
    g.fillRect(px - 1, py - 1, 3, 3);
    g.fillStyle = "#f4f4f5";
    g.fillRect(px, py - 1, 1, 2);
    g.fillRect(px - 1, py, 2, 1);
  } else {
    g.fillStyle = GREY[0];
    g.fillRect(px - 1, py, 3, 2);
    g.fillStyle = GREY[4];
    g.fillRect(px, py, 1, 1);
  }
  g.globalAlpha = 1;
}

/** Crisp pixel water droplet burst for splashing through shallow water or Water Pokémon surfacing. */
export function waterSplash(g: CanvasRenderingContext2D, x: number, y: number, q: number, wide = false) {
  const spread = wide ? 11 : 7;
  const peak = wide ? 11 : 7;
  g.globalAlpha = q > 0.65 ? Math.max(0, (1 - q) / 0.35) : 1;
  for (const dir of [-1, 1]) {
    const dx = Math.round(x + dir * (2 + q * spread));
    const dy = Math.round(y - Math.sin(q * Math.PI) * peak + q * 2);
    g.fillStyle = GREY[0];
    g.fillRect(dx - 1, dy, 3, 2);
    g.fillStyle = "#ececef";
    g.fillRect(dx, dy, 1, 1);
  }
  if (wide) {
    const dy = Math.round(y - 2 - Math.sin(q * Math.PI) * (peak + 3));
    g.fillStyle = GREY[0];
    g.fillRect(Math.round(x) - 1, dy, 3, 2);
    g.fillStyle = "#ececef";
    g.fillRect(Math.round(x), dy, 1, 1);
  }
  g.globalAlpha = 1;
}

/* ── the small things that fly out of a character's action ── */
// a is white, b grey and c black. Each gets a black outline, so it reads on any ground.
const bits: Record<Bit, string[]> = {
  star: ["  a  ", " aaa ", "aabaa", " aaa ", " a a "],
  heart: ["aa aa", "abaaa", "aaaaa", " aaa ", "  a  "],
  note: ["  aaa", "  a a", "  a a", "aaaaa", "aa aa"],
  drop: ["  a  ", " aaa ", " baa ", " aaa "],
  flame: ["  a  ", " aa  ", " aaaa", "aabba", " bbb "],
  petal: [" aa ", "abba", " aa "],
  coin: [" aa ", "abaa", "abaa", " aa "],
  snow: ["a b a", " aaa ", "baaab", " aaa ", "a b a"],
  bolt: ["  aa", " aa ", "aaaa", "  a ", " a  "],
  smoke: [" bb  ", "bbbba", "bbaaa", " aaa "],
  bubble: [" aa ", "a ba", "a  a", " aa "],
  gem: [" aaa ", "abaaa", " aaa ", "  a  "],
  fish: [" aaa  a", "acaaaaa", "abbbaaa", " bbb  a"],
  ball: ["  bb  ", " bbbb ", "ccacc ", " aaaa ", "  aa  "],
  steam: [" a  ", "  b ", " a  ", "  b "],
  leaf: ["  aa", " aba", "aba ", "aa  "],
  spark: ["  a  ", "  a  ", "aabaa", "  a  ", "  a  "],
  moon: [" aa ", "aa  ", "ab  ", " aa "],
  bowl: [" aaa ", "aaaaa", "bbbbb", " ccc "],
  shell: [" aba ", "ababa", "ababa", " aaa "],
  paw: ["a a a", "     ", " aaa ", "aaaaa"],
  dust: [" a b ", "a a  ", "  b a"],
  wave: ["  bb   ", " a  b  ", "aa    a", "aaaaaaa"],
  shield: ["ccccc", "cbaac", "cbaac", " cac ", "  c  "],
};
const INK: Record<string, string> = { a: "#ececef", b: GREY[2], c: GREY[0] };
const drawn = new Map<Bit, HTMLCanvasElement>();
export function bitArt(name: Bit) {
  let c = drawn.get(name);
  if (!c) {
    const rows = bits[name]; c = sheet(Math.max(...rows.map((r) => r.length)) + 2, rows.length + 2); const g = c.getContext("2d")!;
    const each = (put: (x: number, y: number, k: string) => void) => rows.forEach((r, y) => [...r].forEach((k, x) => { if (INK[k]) put(x + 1, y + 1, k); }));
    g.fillStyle = INK.c; each((x, y) => { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); });
    each((x, y, k) => { g.fillStyle = INK[k]; g.fillRect(x, y, 1, 1); });
    drawn.set(name, c);
  }
  return c;
}

const TURN = Math.PI * 2;
/** Draws the flying bits of an action at time p (0 to 1) around x, y, the middle of the character. */
export function flyBits(g: CanvasRenderingContext2D, bit: Bit, path: Path, p: number, x: number, y: number, face: number, art?: Art) {
  const many = path === "up" ? 4 : path === "throw" ? 5 : 7, side = face === 1 ? -1 : 1;
  const c = bit === "ball" && art ? null : bitArt(bit);
  for (let i = 0; i < many; i++) {
    const s = i / many, q = path === "burst" ? p : Math.min(1, Math.max(0, p * 1.7 - s * 0.7));
    if (q <= 0 || (q >= 1 && path !== "burst")) continue;
    let dx = 0, dy = 0;
    if (path === "burst") { const a = s * TURN - 1.2, r = 24 * (1 - (1 - q) ** 2.4); dx = Math.cos(a) * r; dy = Math.sin(a) * r * 0.8 + q * q * 7; }
    else if (path === "up") { dx = (i - 1.5) * 6 + Math.sin(q * 6 + i) * 2; dy = -8 - q * 26; }
    else if (path === "orbit") { const a = (s + p * 1.6) * TURN; dx = Math.cos(a) * 16; dy = Math.sin(a) * 7 - 3; }
    else if (path === "fall") { dx = (i - 3) * 5.5 + Math.sin(q * 7 + i * 2) * 3; dy = -27 + q * 40; }
    else { dx = side * (8 + q * 46); dy = -4 - Math.sin(q * Math.PI) * 13 + q * 11; }
    g.globalAlpha = q > 0.72 ? (1 - q) / 0.28 : 1;
    if (c) g.drawImage(c, Math.round(x + dx - c.width / 2), Math.round(y + dy - c.height / 2));
    else if (art) pokeball(g, art, Math.floor(q * 8 + i) % 4, x + dx, y + dy, 9);
  }
  g.globalAlpha = 1;
}

/** How a character moves during their own action, at time p (0 to 1). */
export function pose(motion: Motion, p: number, dir: number): { x: number; y: number; dir: number; alpha: number; tall: number; frame: number } {
  const o = { x: 0, y: 0, dir, alpha: 1, tall: 1, frame: 1 }, side = dir === 1 ? -1 : 1, beat = Math.floor(p * 10);
  if (motion === "jump") { o.y = -Math.abs(Math.sin(p * Math.PI * 3)) * 9; o.frame = o.y < -2 ? 0 : 1; }
  else if (motion === "spin") o.dir = p > 0.92 ? dir : [0, 1, 3, 2][Math.floor(p * 14) % 4];
  else if (motion === "dance") { o.dir = [1, 0, 2, 0][beat % 4]; o.y = beat % 2 ? -3 : 0; o.frame = beat % 2 ? 0 : 2; }
  else if (motion === "shake") o.x = Math.round(Math.sin(p * 70));
  else if (motion === "vanish") o.alpha = p < 0.12 ? 1 - p / 0.12 : p < 0.6 ? 0 : Math.min(1, (p - 0.6) / 0.2);
  else if (motion === "dash") { const q = p < 0.5 ? p * 2 : 2 - p * 2; o.x = side * 34 * q; o.alpha = q > 0.15 && q < 0.85 ? 0.35 : 1; o.dir = p < 0.5 ? dir : dir === 1 ? 2 : dir === 2 ? 1 : dir; o.frame = 0; }
  else if (motion === "float") o.y = -Math.sin(p * Math.PI) * 11;
  else if (motion === "sway") { o.x = Math.round(Math.sin(p * Math.PI * 6) * 2.5); o.frame = beat % 3; }
  else if (motion === "look") o.dir = p > 0.9 ? dir : [1, 1, 2, 2, 3, 0][Math.floor(p * 6)] ?? dir;
  else if (motion === "bow") o.tall = 1 - Math.sin(Math.min(1, p * 1.6) * Math.PI) * 0.12;
  else if (motion === "stomp") { o.frame = beat % 2 ? 0 : 2; o.y = beat % 2 ? -3 : 0; }
  else if (motion === "slide") { o.x = side * Math.sin(p * Math.PI) * 26; o.tall = 1 - Math.sin(p * Math.PI) * 0.3; }
  else if (motion === "dig") { o.y = beat % 2 ? 2 : -1; o.frame = beat % 2 ? 2 : 0; }
  return o;
}

export const FLOWERS = flowers;

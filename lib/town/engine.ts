import { canSurf, captureOdds, encounter, type Sightings } from "./encounters";
import { carrierFor, surfaceAnchor } from "./carry";
import { BALLS, FIND, FIRST, LUCKY, TEAM, actFor, folk, isWaterMon, luckOf, monsters, overworldSize } from "./cast";
import { openLens } from "./lens";
import { openMarker } from "./marker";
import { openFarewell } from "./farewell";
import { openShore, sinks } from "./shore";
import { FrameBudget, SpatialGrid, compactInPlace, detectDeviceProfile, inFrustum, pointInFrustum, type Frustum } from "./cull";
import { ARRIVE, BALL_SPOTS, CAVE, DOORS, EDGE, H, HANGOUTS, STEP, TILE, W, blocked, clearLine, ground, hill, inShore, inTall, inWater, lilies, NOOKS, nudge, perch, perched, pointClear, readable, route, routeFree, smoothWaypoints, stroll, things, type Dir } from "./map";
import {
  FLOWERS,
  at,
  auraMote,
  beast,
  dustCloud,
  flapPuff,
  flyBits,
  grass,
  grassLeaf,
  levitateRing,
  loadEmeraldAnim,
  panes,
  person,
  pokeball,
  pose,
  pussycat,
  shadow,
  sparkStar,
  waterRipple,
  waterSplash,
  windWisp,
  type Art,
  type BeastDeform,
} from "./art";
import { BAYER, CLOUDS, GREY } from "./ground";
import { SEEN, type Player, type Wire } from "./wire";
import { deliveredParty, partnerAt, type Gift } from "./gifts";
import { grow, startingLevel } from "./progression";
import { openAmbient } from "./ambient";
import { SNOW, type Festival } from "./calendar";
import { outfit } from "./dress";
import { gust, openLife } from "./life";
import { townTime } from "./clock";
import { cats, drawn, outOn, walkers } from "./walkers";
import { ROW, naps, picture, stay } from "./cats";

/** "found" are the hidden Pokéballs already picked up on that day. */
export type Save = { lastGift?: string; balls: number; team: number[]; levels: number[]; growth: number[]; luck: number; x: number; y: number; first: boolean; sightings?: Sightings; found: { day: number; at: number[] } };
export const NEW: Save = { balls: BALLS, team: [], levels: [], growth: [], luck: 0, x: ARRIVE[0], y: ARRIVE[1] + 1, first: true, found: { day: 0, at: [] } };
/** The most Pokéballs a bag holds. */
export const BAG = 99;
export type Meet = { monster: number; phase: "choose" | "throw" | "won" | "lost"; shakes: number };
/** "night" runs from 0 (day) to 1, "day" is the festival if there is one, and "dim" takes the glare off daylight on a dark page. */
export type Look = { night: number; day: Festival | null; snowmen: boolean; shells: number; dim: boolean; font: string; ink: string; bg: string };
type Hooks = {
  look: () => Look;
  read?: (id: string) => void;
  pet?: (slot: number) => void;
  meet?: (m: Meet | null) => void;
  save?: (s: Save, delivery?: boolean) => boolean | void;
  scene?: (s: "truck" | "town") => void;
  /** The visitor took a step or did something, so the others should hear of it. */
  stir?: () => void;
  claimBall?: (spot: number, x: number, y: number) => Promise<boolean>;
};

const TREES = new Set(["spruce", "round", "slim", "palm"]);
type StandingProp = {
  art: string;
  x: number;
  y: number;
  drawX: number;
  drawY: number;
  a: readonly [number, number, number, number];
  isTree: boolean;
  isFountain: boolean;
};
/** Everything that stands around, with the middle of its foot in pixels. */
const rawStanding = [
  ...things.map((t) => { const [i, j] = nudge(t); return { art: t.art, x: (t.x + t.w / 2) * TILE + i, y: (t.y + t.h) * TILE + j }; }),
  ...perched.map((p) => ({ ...p })),
];
let cachedStandingGrid: SpatialGrid<StandingProp> | null = null;
/** Lazily builds the 128px spatial grid once `at` has been populated by `loadArt()`. */
function getStandingGrid(): SpatialGrid<StandingProp> {
  if (cachedStandingGrid) return cachedStandingGrid;
  const grid = new SpatialGrid<StandingProp>(W * TILE, H * TILE, 128);
  for (const t of rawStanding) {
    const a = at[t.art];
    if (!a) continue;
    const drawX = Math.round(t.x - a[2] / 2);
    const drawY = t.y - a[3];
    grid.insert({ ...t, a, drawX, drawY, isTree: TREES.has(t.art), isFountain: t.art === "fountain" }, drawX - 2, drawY, a[2] + 4, a[3]);
  }
  cachedStandingGrid = grid;
  return grid;
}

const flowerGrid = new SpatialGrid<(typeof FLOWERS)[number]>(W * TILE, H * TILE, 128);
for (const f of FLOWERS) flowerGrid.insert(f, f[0] * TILE, f[1] * TILE, TILE, TILE);

type IndexedLily = readonly [i: number, x: number, y: number];
const lilyGrid = new SpatialGrid<IndexedLily>(W * TILE, H * TILE, 128);
for (const [i, [x, y]] of lilies.entries()) lilyGrid.insert([i, x, y], x * TILE - 10, y * TILE, 16, 8);
const WALK = 235, RUN = 135, ACT = 1500, SAY = 6500, ALOUD = 4, IDLE_WAIT = 8000;
type Spot = [number, number];
/** How long somebody takes to disappear into a house, in milliseconds. */
const DOORWAY = 260;
type MateState = {
  x: number; y: number; vx: number; vy: number; phase: number; moving: number;
  lastFx: number; lastWake: number; lastFlap: number;
  wake: { x: number; y: number; at: number }[];
  path: [number, number][]; pathGoal: string; pathAt: number;
  /** How far behind the trainer it is, along the way they walked, and how far to the side of that way. */
  back: number; lx: number; ly: number;
  carry?: number; carryLift?: number;
};
type Someone = {
  id: string; name: string; /** Which drawing on walkers.png. */ face: number; x: number; y: number; fx: number; fy: number; t: number; pace: number; dir: Dir; foot: number;
  hx: number; hy: number; lookX: Dir; act: number; acts: number; alert: number; team: number[]; px?: number; py?: number; trail: Spot[]; mates: MateState[]; queue: Spot[]; steps: number; say: { text: string; at: number } | null; far: boolean; side: Dir[];
  /** Which cat, if it is one. */
  cat?: number;
  /** Only passing through: their name shows when you are near. */
  passing?: boolean;
  /** The bubble over their head, since when it is there, and since when it is on its way out. */
  puff?: { text: string; at: number; gone: number };
  /** How much of their name shows, from 0 to 1. */
  tag?: number;
  /** Another visitor: when they came, and when they left. */
  met?: number; left?: number;
};
type Place = readonly [x: number, y: number, dir: Dir];
type Local = Someone & { home: { x: number; y: number; roam: number }; rest: number; way: Spot[]; aim: Place | null; there: boolean; waits: number; settled: number;
  /** The door they are walking to, since when they are behind it, and when they came out again. */
  door: Spot | null; inside: number; came: number };
type Wild = {
  phase: "shock" | "calm" | "rise" | "choose" | "throw" | "drop" | "shake" | "won" | "lost";
  at: number; monster: number; x: number; y: number; dir: Dir; water: boolean; win: boolean; shakes: number; told: number;
};
type Social = {
  phase: "gather" | "chat" | "return" | "shock" | "settle";
  at: number;
  a: number;
  b: number; // -1 if solo curiosity with 1 Pokémon
  sxA: number; syA: number; // start/snapshot world pos of A
  sxB: number; syB: number; // start/snapshot world pos of B
  txA: number; tyA: number; // meeting pos of A
  txB: number; tyB: number; // meeting pos of B
  kind: "chat" | "sing" | "play";
  duration: number;
};

const born = (id: string, name: string, face: number, x: number, y: number, dir: Dir = 0): Someone => {
  const [hx, hy] = STEP[dir];
  return { id, name, face, x, y, fx: x, fy: y, t: 1, pace: WALK, dir, foot: 0, hx, hy, lookX: dir === 2 ? 2 : 1, act: -1e9, acts: 0, alert: -1e9, team: [], trail: [], mates: [], queue: [], steps: 0, say: null, far: false, side: [] };
};
/** The visitor's own day, counted in days. */
const dayOf = (t: Date) => Math.floor((t.getTime() - t.getTimezoneOffset() * 60_000) / 86_400_000);
const towards = (ax: number, ay: number, bx: number, by: number): Dir => (Math.abs(bx - ax) > Math.abs(by - ay) ? (bx > ax ? 2 : 1) : by > ay ? 0 : 3);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const smooth = (t: number) => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q); };
/** Goes a little too far and settles, like something that pops up. */
const spring = (t: number) => { const q = clamp(t, 0, 1) - 1; return 1 + 2.9 * q * q * q + 1.9 * q * q; };
const POP_IN = 300, POP_OUT = 220, NAME_FADE = 220, COME = 420; // milliseconds

/** Runs the town on a canvas. Without a visitor it is a quiet view that drifts from place to place. */
// Only the open sea is navigable by the visitor. Rivers and ponds remain closed.
// Boarding starts on the first shallow tile, not only once the trainer reaches deep water.
const surfTile = (x: number, y: number) => y >= 38 && x >= 3 && x < W - 3 && inWater(x, y);

export function openTown(canvas: HTMLCanvasElement, art: Art, hooks: Hooks, visitor?: { name: string; face: number; save: Save; truck: boolean }) {
  const g = canvas.getContext("2d")!, dark = document.createElement("canvas"), d = dark.getContext("2d")!;
  let cachedLook = hooks.look(), lookAt = 0;
  const currentLook = () => { const now = performance.now(); if (now - lookAt > 1000) { cachedLook = hooks.look(); lookAt = now; } return cachedLook; };
  let { day: today, snowmen } = cachedLook, worn = outfit(art, today, snowmen); const life = openLife(art), shore = openShore(), lens = openLens(art), marker = openMarker(), ambient = openAmbient(art);
  const save: Save = visitor ? { ...visitor.save, team: [...visitor.save.team], levels: [...visitor.save.levels], growth: [...visitor.save.growth] } : { ...NEW, team: [], levels: [], growth: [] };
  if (blocked(save.x, save.y) && !(canSurf(save.team) && surfTile(save.x, save.y))) { save.x = NEW.x; save.y = NEW.y; }
  const me = visitor ? born("me", visitor.name, visitor.face, save.x, save.y) : null;
  if (me) {
    me.team = save.team;
    if (me.team.length) {
      let cx = me.x, cy = me.y;
      for (let i = 0; i < TEAM; i++) {
        const next = ([3, 1, 2, 0] as Dir[]).map((k) => [cx + STEP[k][0], cy + STEP[k][1]] as Spot).find(([nx, ny]) => !blocked(nx, ny) && !me.trail.some(([tx, ty]) => tx === nx && ty === ny) && !(nx === me.x && ny === me.y));
        if (!next) break;
        me.trail.push(next);
        [cx, cy] = next;
      }
    }
  }
  const idle = { way: [], there: true, waits: 0, settled: -1e6, door: null, inside: 0, came: -1e6 };
  const locals: Local[] = folk.map((f) => ({ ...born(f.id, f.name, f.face, f.x, f.y, f.id === "mark" ? 1 : 0), ...idle, home: f, rest: 1500 + Math.random() * 4000, aim: null }));
  { // today's people start out spread over the places they like
    const spots = HANGOUTS.map((_, i) => i).filter((i) => !blocked(HANGOUTS[i][0], HANGOUTS[i][1])).sort(() => Math.random() - 0.5);
    for (const [n, look] of outOn(dayOf(townTime()), (i) => i === me?.face).entries()) { const [x, y, dir] = HANGOUTS[spots[n]], w = walkers[look]; locals.push({ ...born(w.id, w.name, look, x, y, dir), ...idle, passing: true, home: { x, y, roam: 0 }, rest: 600 + n * 1300 + Math.random() * 2500, aim: HANGOUTS[spots[n]] }); }
    // one cat starts the day asleep on the bench by the fountain, the other near the café
    for (const [cat, c] of cats.entries()) { const spot = NOOKS[cat ? 3 : 0], [x, y, dir] = spot; if (cat && blocked(x, y)) continue; locals.push({ ...born(c.id, c.name, -1, x, y, dir), ...idle, cat, passing: true, home: { x, y, roam: 0 }, rest: stay(!cat, Math.random()), aim: spot }); }
  }
  const others = new Map<string, Someone>();
  let scene: "truck" | "town" = visitor?.truck ? "truck" : "town", sceneAt = performance.now(), leaving = 0, arrive = 0, changed = -1e9;
  let held: Dir | null = null, run = false, turned = 0, goal: Spot | null = null, reading = false;
  let cheered: { slot: number; at: number } | null = null, relieved = 0;
  let evolution: { slot: number; at: number } | null = null;
  let idleSince = performance.now(), pairTurn = 0, social: Social | null = null;
  let wild: Wild | null = null;
  const puffs: { x: number; y: number; at: number; seed: number }[] = [];
  const dusts: { x: number; y: number; dx: number; dy: number; at: number }[] = [];
  const ripples: { x: number; y: number; at: number; splash: boolean }[] = [];
  const motes: { x: number; y: number; at: number; bolt: boolean }[] = [];
  const farewell = openFarewell((x, y, dx, now) => { if (!inShore(Math.floor(x / TILE), Math.floor((y - 4) / TILE))) dusts.push({ x, y: y - 1, dx, dy: -1, at: now }); });
  const flaps: { x: number; y: number; at: number; span: number }[] = [];
  const device = detectDeviceProfile();
  const budget = new FrameBudget(device.initialLite || !visitor);
  const standingGrid = getStandingGrid();
  const visibleStanding: StandingProp[] = [];
  const visibleFlowers: (typeof FLOWERS)[number][] = [];
  const visibleLilies: IndexedLily[] = [];
  const renderList: Item[] = [];
  let nearBuf = new Float32Array(0);
  let skyImg: ImageData | null = null;
  let nightKey = "";
  let nightStep = 1;
  let paused = false;
  let veil: CanvasPattern | null = null, edge: HTMLCanvasElement | null = null, rim = [1, 1], sharp = 1;
  let scale = 2, vw = 0, vh = 0, camX = 0, camY = 0, dip = 0, last = 0, frame = 0, stopped = false, tourTime = 0;

  const melt = (w: number, h: number, round: number, deep: number) => {
    const e = document.createElement("canvas"); e.width = w; e.height = h;
    const f = e.getContext("2d")!, gone = f.createImageData(w, h), rim = Math.ceil(Math.max(round, deep)), turn = (Math.PI * 2) / Math.max(3, Math.round(4 * sharp));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (i === rim && j >= rim && j < h - rim) i = Math.max(i, w - rim);
      const x = Math.min(i, w - 1 - i) + 0.5, y = Math.min(j, h - 1 - j) + 0.5, far = x < round && y < round ? round - Math.hypot(round - x, round - y) : Math.min(x, y);
      const q = clamp(far / deep, 0, 1), a = q * q * q * (q * (q * 6 - 15) + 10);
      gone.data[(j * w + i) * 4 + 3] = 255 * (1 - clamp(a + Math.cos(i * turn) * Math.cos(j * turn) * 0.42 * a * (1 - a), 0, 1));
    }
    f.putImageData(gone, 0, 0); return e;
  };
  /** Eases a gradient from solid to see-through, or the other way round, so that no line shows where it starts. */
  const soften = (s: CanvasGradient, from = 0, to = 1, back = false) => { for (let i = 0; i <= 10; i++) { const q = i / 10, a = q * q * (3 - 2 * q); s.addColorStop(from + (to - from) * q, `rgb(0 0 0 / ${back ? 1 - a : a})`); } return s; };
  /** How much of a spot near the panel's border is still there, from 0 to 1. */
  const kept = (x: number, y: number) => { const s = (n: number) => { const q = clamp(n, 0, 1); return q * q * (3 - 2 * q); }; return s(Math.min(x, canvas.width - x) / rim[0]) * s(Math.min(y, canvas.height - y) / rim[1]); };
  /** The picture has no frame. It melts into the page on all four sides, a long way in. */
  const frameless = (w: number, h: number) => {
    const e = document.createElement("canvas"); e.width = w; e.height = h; const f = e.getContext("2d")!;
    f.fillStyle = soften(soften(f.createLinearGradient(0, 0, w, 0), 0, rim[0] / w), 1 - rim[0] / w, 1, true); f.fillRect(0, 0, w, h);
    f.globalCompositeOperation = "destination-in"; f.fillStyle = soften(soften(f.createLinearGradient(0, 0, 0, h), 0, rim[1] / h), 1 - rim[1] / h, 1, true); f.fillRect(0, 0, w, h); return e;
  };
  /** The town ends the same way: towards the borders of the map there is simply less and less of it. */
  const horizon = () => {
    const far = (EDGE * TILE + 4) * scale; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-out";
    for (const [line, dx] of [[-camX * scale, 1], [(W * TILE - camX) * scale, -1]]) { if (dx > 0 ? line + far <= 0 : line - far >= canvas.width) continue; g.fillStyle = soften(g.createLinearGradient(line, 0, line + far * dx, 0), 0, 1, true); g.fillRect(0, 0, canvas.width, canvas.height); }
    g.globalCompositeOperation = "source-over";
  };
  let roomEdge: HTMLCanvasElement | null = null;

  const resize = (wanted?: number) => {
    const box = canvas.getBoundingClientRect(), across = wanted ?? (box.width < 520 ? 240 : visitor ? 290 : 330), dpr = Math.min(device.dprCap, devicePixelRatio || 1), w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const tall = vh; scale = Math.max(1, Math.round(w / across)); vw = w / scale; vh = h / scale;
    if (scene === "town" && me && tall) dip += (vh - tall) / 2; // when the keyboard opens the view stays where it is, and then glides
    const dw = Math.ceil(vw) + 1, dh = Math.ceil(vh) + 1;
    if (dark.width !== dw || dark.height !== dh) {
      dark.width = dw; dark.height = dh;
      nearBuf = new Float32Array(dw * dh);
      skyImg = d.createImageData(dw, dh);
      nightKey = "";
    }
    const n = Math.max(3, Math.round(4 * dpr)), dot = document.createElement("canvas"); dot.width = dot.height = n;
    const v = dot.getContext("2d")!, px = v.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = 128 + 127 * Math.cos((i / n) * Math.PI * 2) * Math.cos((j / n) * Math.PI * 2); px.data.set([k, k, k, 255], (j * n + i) * 4); }
    v.putImageData(px, 0, 0); veil = g.createPattern(dot, "repeat");
    sharp = dpr; rim = [Math.min(w * 0.17, 118 * dpr), Math.min(h * 0.2, 92 * dpr)]; edge = frameless(w, h); roomEdge = null;
  };
  const dots = (x: number, y: number, w: number, h: number) => { if (!veil) return; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "overlay"; g.globalAlpha = 0.12; g.fillStyle = veil; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; };
  const wind = (x: number, y: number, now: number) => { const k = Math.sin(now / 620 - x * 0.62 - y * 0.35) + Math.sin(now / 1900 + x * 0.2) * 0.5; return k > 0.55 ? 2 : k < -0.55 ? 0 : 1; };

  const place = (s: Someone) => ({ x: (s.fx + (s.x - s.fx) * s.t) * TILE, y: (s.fy + (s.y - s.fy) * s.t) * TILE });
  const taken = (x: number, y: number) => (blocked(x, y) && !(canSurf(save.team) && surfTile(x, y))) || locals.some((l) => (l.x === x && l.y === y) || (l.t < 1 && l.fx === x && l.fy === y));

  /** Base following world position (center of feet) for slot `i` of someone's party. */
  const baseMatePos = (s: Someone, slot: number): { x: number; y: number } | null => {
    const st = s.mates[slot];
    return st ? { x: st.x, y: st.y } : null;
  };

  /** Current interpolated world position of an interacting Pokémon during `social`. */
  const socialPos = (soc: Social, isA: boolean, now: number): { x: number; y: number } => {
    const sx = isA ? soc.sxA : soc.sxB, sy = isA ? soc.syA : soc.syB;
    const tx = isA ? soc.txA : soc.txB, ty = isA ? soc.tyA : soc.tyB;
    const t = now - soc.at;
    if (soc.phase === "gather") {
      const e = smooth(t / 850);
      return { x: sx + (tx - sx) * e, y: sy + (ty - sy) * e };
    }
    if (soc.phase === "chat" || soc.phase === "shock") return { x: tx, y: ty };
    if (soc.phase === "return") {
      const e = smooth(t / 580);
      const base = me ? baseMatePos(me, isA ? soc.a : soc.b) : null;
      const bx = base?.x ?? sx, by = base?.y ?? sy;
      return { x: tx + (bx - tx) * e, y: ty + (by - ty) * e };
    }
    // settle: smoothly scampers/glides from shocked spot straight back into live following position!
    const e = smooth(t / 380);
    const base = me ? baseMatePos(me, isA ? soc.a : soc.b) : null;
    const bx = base?.x ?? sx, by = base?.y ?? sy;
    return { x: sx + (bx - sx) * e, y: sy + (by - sy) * e };
  };

  /** Startles any Pokémon currently mid-interaction when the trainer moves! */
  const startleSocial = (now: number) => {
    idleSince = now;
    if (!social) return;
    if (social.phase === "gather" || social.phase === "chat") {
      const pA = socialPos(social, true, now);
      const pB = social.b >= 0 ? socialPos(social, false, now) : { x: pA.x, y: pA.y };
      social.sxA = pA.x; social.syA = pA.y;
      social.sxB = pB.x; social.syB = pB.y;
      social.txA = pA.x; social.tyA = pA.y;
      social.txB = pB.x; social.tyB = pB.y;
      social.phase = "shock";
      social.at = now;
    } else if (social.phase === "return") {
      const pA = socialPos(social, true, now);
      const pB = social.b >= 0 ? socialPos(social, false, now) : { x: pA.x, y: pA.y };
      social.sxA = pA.x; social.syA = pA.y;
      social.sxB = pB.x; social.syB = pB.y;
      social.phase = "settle";
      social.at = now;
    }
  };

  /** Drives the idle Pokémon-to-Pokémon social interaction loop & shock-to-follow recovery. */
  const tickSocial = (now: number) => {
    if (!me || scene !== "town") return;
    if (busy() || !me.team.length) {
      idleSince = now;
      if (social && (wild || reading)) social = null;
      return;
    }
    if (social) {
      // If team changed (e.g. released a Pokémon), cancel cleanly
      if (me.team[social.a] === undefined || (social.b >= 0 && me.team[social.b] === undefined)) { social = null; return; }
      const t = now - social.at;
      if (social.phase === "gather" && t >= 850) { social.phase = "chat"; social.at = now; }
      else if (social.phase === "chat" && t >= social.duration) { social.phase = "return"; social.at = now; }
      else if (social.phase === "return" && t >= 580) { social = null; idleSince = now; }
      else if (social.phase === "shock" && t >= 540) { social.phase = "settle"; social.at = now; }
      else if (social.phase === "settle" && t >= 380) { social = null; idleSince = now; }
      return;
    }
    // Only trigger when trainer has been calmly idle for IDLE_WAIT
    if (held !== null || me.t < 1 || me.queue.length > 0 || now - me.act < ACT) { idleSince = now; return; }
    if (now - idleSince < IDLE_WAIT) return;

    const count = me.team.length;
    const a = pairTurn % count;
    const b = count >= 2 ? (a + 1 + (Math.floor(pairTurn / count) % (count - 1))) % count : -1;
    pairTurn++;

    const pA = baseMatePos(me, a);
    if (!pA) { idleSince = now; return; }
    const pB = b >= 0 ? baseMatePos(me, b) : null;
    if (b >= 0 && !pB) { idleSince = now; return; }

    const kinds: Social["kind"][] = ["chat", "sing", "play"];
    const kind = kinds[pairTurn % kinds.length];

    if (b >= 0 && pB) {
      // Nudge clear of the trainer's body so chatting Pokémon never cover the trainer
      const meP = place(me);
      const tcx = meP.x + 8, tcy = meP.y + 12;
      let mx = (pA.x + pB.x) / 2;
      let my = (pA.y + pB.y) / 2;
      const dMe = Math.hypot(mx - tcx, my - tcy);
      if (dMe < 24) {
        const ux = dMe > 0.1 ? (mx - tcx) / dMe : (pA.x >= tcx ? 1 : -1);
        const uy = dMe > 0.1 ? (my - tcy) / dMe : -0.4;
        mx = tcx + ux * 26;
        my = tcy + uy * 24;
      }
      // Keep meeting tiles unblocked if possible
      const tileX = Math.floor(mx / TILE), tileY = Math.floor((my - 6) / TILE);
      if (blocked(tileX, tileY)) { mx = pA.x; my = pA.y; }
      const leftIsA = pA.x <= pB.x;
      // Space interacting pairs cleanly based on their real Pokédex sizes so giants never overlap!
      const monA = monsters[me.team[a]], monB = monsters[me.team[b]];
      const szA = overworldSize(monA.height, monA.dex), szB = overworldSize(monB.height, monB.dex);
      const halfGap = Math.max(9, Math.round((szA + szB) * 0.28 + 3));
      social = {
        phase: "gather",
        at: now,
        a,
        b,
        sxA: pA.x, syA: pA.y,
        sxB: pB.x, syB: pB.y,
        txA: mx + (leftIsA ? -halfGap : halfGap),
        tyA: my,
        txB: mx + (leftIsA ? halfGap : -halfGap),
        tyB: my,
        kind,
        duration: 5800 + (pairTurn % 3) * 900,
      };
    } else {
      // Single Pokémon in party: gently steps ~11px aside to sniff/hum calmly until trainer moves
      const offset = pairTurn % 2 ? 11 : -11;
      const tx = pA.x + offset, ty = pA.y + 2;
      const safe = !blocked(Math.floor(tx / TILE), Math.floor((ty - 6) / TILE));
      social = {
        phase: "gather",
        at: now,
        a,
        b: -1,
        sxA: pA.x, syA: pA.y,
        sxB: pA.x, syB: pA.y,
        txA: safe ? tx : pA.x,
        tyA: safe ? ty : pA.y,
        txB: pA.x, tyB: pA.y,
        kind,
        duration: 5200,
      };
    }
  };

  const step = (s: Someone, x: number, y: number, pace: number, now = performance.now()) => {
    const prevX = s.x, prevY = s.y;
    s.trail.unshift([s.x, s.y]); if (s.trail.length > 14) s.trail.length = 14;
    s.dir = towards(s.x, s.y, x, y);
    if (s.dir === 1 || s.dir === 2) s.lookX = s.dir;
    s.fx = s.x; s.fy = s.y; s.x = x; s.y = y; s.t = 0; s.pace = pace; s.foot ^= 1; s.steps++;
    if (s === me) {
      startleSocial(now); hooks.stir?.();
      for (let i = 0; i < save.team.length; i++) {
        const grown = grow(save.team[i], save.levels[i] ?? startingLevel(save.team[i]), save.growth[i] ?? 0);
        save.team[i] = grown.species; save.levels[i] = grown.level; save.growth[i] = grown.progress;
        if (grown.evolved) {
          evolution = { slot: i, at: now }; cheered = { slot: i, at: now };
          me.say = { text: `${monsters[grown.species].name} evolved!`, at: now };
          social = null;
        }
        if (grown.evolved || grown.progress === 0) store();
      }
    }
    if (pace <= RUN && !inTall(prevX, prevY) && !inShore(prevX, prevY)) {
      const [dx, dy] = STEP[s.dir];
      dusts.push({ x: prevX * TILE + 8 - dx * 3, y: prevY * TILE + 13 - dy * 2, dx: -dx * 4, dy: -dy * 2, at: now });
    }
  };
  const rustle = (s: Someone, now: number) => {
    if (inTall(s.x, s.y)) puffs.push({ x: s.x, y: s.y, at: now, seed: s.steps });
    shore.step(s.x, s.y, s.dir, s.foot, now);
    if (inShore(s.x, s.y)) ripples.push({ x: s.x * TILE + 8, y: s.y * TILE + 13, at: now, splash: s.pace <= RUN });
  };
  /* ── Pokéballs somebody dropped beside the tall grass ── */
  let hidden: number[] = [], gains: { x: number; y: number; at: number }[] = [];
  const pendingBalls = new Set<number>();
  const pickUp = (x: number, y: number, now: number) => {
    const i = hidden.find((n) => BALL_SPOTS[n][0] === x && BALL_SPOTS[n][1] === y); if (i === undefined || !me || pendingBalls.has(i)) return false;
    hidden = hidden.filter((n) => n !== i); pendingBalls.add(i);
    void hooks.claimBall?.(i, x, y).then((claimed) => {
      pendingBalls.delete(i);
      if (!claimed || !me) return;
      save.balls = Math.min(BAG, save.balls + 1);
      gains.push({ x: x * TILE + 8, y: y * TILE + 8, at: performance.now() });
      me.say = { text: "A hidden Pokéball!", at: performance.now() };
      idleSince = performance.now(); store();
    });
    return true;
  };
  const store = () => { if (me) { save.x = me.x; save.y = me.y; hooks.save?.({ ...save, team: [...save.team], levels: [...save.levels], growth: [...save.growth] }); } };
  let choosingGift = false;
  const busy = () => choosingGift || Boolean(wild) || reading || scene !== "town" || arrive > 0;

  const mateSpots = (s: Someone, now = performance.now()): { slot: number; x: number; y: number; tileX: number; tileY: number }[] => {
    const out: { slot: number; x: number; y: number; tileX: number; tileY: number }[] = [];
    s.team.forEach((m, i) => {
      if (!monsters[m]) return;
      let pos: { x: number; y: number } | null = null;
      if (s === me && social && (social.a === i || social.b === i)) pos = socialPos(social, social.a === i, now);
      else pos = baseMatePos(s, i);
      if (pos) out.push({ slot: i, x: pos.x, y: pos.y, tileX: Math.floor(pos.x / TILE), tileY: Math.floor((pos.y - 6) / TILE) });
    });
    return out;
  };

  /* ── direct overworld wild encounter: tall grass = land/air Pokémon, shallow shore = Water Pokémon ── */
  const search = (now: number) => {
    if (!me || choosingGift || save.balls < 1 || save.team.length >= TEAM) return;
    const onShore = inShore(me.x, me.y);
    const surfing = surfTile(me.x, me.y);
    const onGrass = inTall(me.x, me.y);
    const openGround = !onShore && !onGrass && !surfing;
    // Groudon can appear on any walkable ground once luck is full.
    if (openGround && save.luck < LUCKY) return;
    if (!openGround) save.luck++;
    // Shore cove is smaller than all grass patches combined, so give shore searches a friendly encounter rate
    const rate = openGround ? FIND * 0.01 : save.first ? FIRST : (onShore || surfing) ? FIND * 1.6 : FIND;
    if (Math.random() >= rate) return;
    const dirs = [me.dir, ...([0, 2, 1, 3] as Dir[])].map((k) => STEP[k]);
    // On the water shore, prefer spawning the Water Pokémon on an adjacent deep-water or shore tile!
    const spots = (onShore || surfing)
      ? [...dirs.filter(([dx, dy]) => inWater(me.x + dx, me.y + dy) && !locals.some((l) => l.x === me.x + dx && l.y === me.y + dy)), ...dirs.filter(([dx, dy]) => !taken(me.x + dx, me.y + dy))]
      : dirs.filter(([dx, dy]) => !taken(me.x + dx, me.y + dy));
    const [dx, dy] = spots[0] ?? [0, 0];
    const monster = openGround ? monsters.findIndex((m) => m.dex === 383) : encounter(save.team, save.luck, me.x, me.y, surfing ? "surf" : onShore ? "shore" : "land");
    if (monsters[monster].rarity === 3) {
      const dex = monsters[monster].dex;
      save.sightings = { ...save.sightings, [dex]: (save.sightings?.[dex] ?? 0) + 1 };
    }
    // Publish the same luck and sighting count the throw will use.
    store();
    void loadEmeraldAnim(monsters[monster].dex);
    wild = { phase: "shock", at: now, monster, x: me.x + dx, y: me.y + dy, dir: towards(me.x + dx, me.y + dy, me.x, me.y), water: onShore || surfing, win: false, shakes: 0, told: 0 };
    save.first = false; me.alert = now; goal = null; me.queue = []; me.dir = towards(me.x, me.y, wild.x, wild.y);
    if (me.dir === 1 || me.dir === 2) me.lookX = me.dir;
    social = null;
    if (onShore || surfing) ripples.push({ x: wild.x * TILE + 8, y: wild.y * TILE + 11, at: now, splash: true });
    else puffs.push({ x: wild.x, y: wild.y, at: now, seed: 7 });
  };
  const phase = (p: Wild["phase"], now: number) => { if (wild) { wild.phase = p; wild.at = now; } };
  const hunt = (now: number) => {
    if (!wild || !me) return;
    const t = now - wild.at;
    if (wild.phase === "shock" && t > 850) phase("calm", now);
    else if (wild.phase === "calm" && t > 380) phase("rise", now);
    else if (wild.phase === "rise" && t > 420) { phase("choose", now); hooks.meet?.({ monster: wild.monster, phase: "choose", shakes: 0 }); }
    else if (wild.phase === "throw" && t > 860) phase("drop", now);
    else if (wild.phase === "drop" && t > 500) phase("shake", now);
    else if (wild.phase === "shake" && t <= 320 + wild.shakes * 720) {
      const n = Math.min(wild.shakes, Math.floor((t - 320) / 720) + 1);
      if (t >= 320 && n > wild.told) { wild.told = n; hooks.meet?.({ monster: wild.monster, phase: "throw", shakes: n }); }
    } else if (wild.phase === "shake") {
      if (wild.win) {
        save.team.push(wild.monster);
        save.levels.push(startingLevel(wild.monster)); save.growth.push(0);
        // Spawn newly caught Pokémon right at its catch spot so it naturally walks/glides into formation behind you!
        me.mates[save.team.length - 1] = { x: wild.x * TILE + 8, y: wild.y * TILE + 14, vx: 0, vy: 0, phase: 0, moving: 0, lastFx: now, lastWake: now, lastFlap: now, wake: [], path: [], pathGoal: "", pathAt: 0, back: 0, lx: 0, ly: 0 };
        save.luck = 0; store();
      }
      phase(wild.win ? "won" : "lost", now);
      hooks.meet?.({ monster: wild.monster, phase: wild.win ? "won" : "lost", shakes: wild.shakes });
    } else if ((wild.phase === "won" && t > 2200) || (wild.phase === "lost" && t > 1900)) {
      const caught = wild.phase === "won";
      wild = null;
      hooks.meet?.(null);
      idleSince = now;
      if (caught) { me.act = now; cheered = { slot: save.team.length - 1, at: now }; }
    }
  };

  /* ── moving ── */
  const inviteAmbient = (x: number, y: number, now: number) => {
    if (!me || save.team.length >= TEAM) return false;
    const species = ambient.invite(x, y, now);
    if (species < 0) return false;
    save.team.push(species); save.levels.push(startingLevel(species)); save.growth.push(0);
    evolution = { slot: save.team.length - 1, at: now };
    me.say = { text: `${monsters[species].name} joined you!`, at: now };
    store(); return true;
  };
  const act = (now = performance.now()) => {
    if (!me || busy() || me.t < 1) return;
    startleSocial(now);
    const [dx, dy] = STEP[me.dir], x = me.x + dx, y = me.y + dy, friend = locals.find((l) => !l.inside && l.x === x && l.y === y), id = friend?.id ?? readable.get(`${x},${y}`);
    if (inviteAmbient(x * TILE + 8, y * TILE + 12, now)) return;
    if (friend) { friend.dir = towards(friend.x, friend.y, me.x, me.y); if (friend.dir === 1 || friend.dir === 2) friend.lookX = friend.dir; friend.alert = now; friend.rest = 6000; if (friend.cat !== undefined) friend.settled = now + 5000; }
    if (id && hooks.read) { reading = true; goal = null; hooks.read(id); return; }
    const partner = mateSpots(me, now).find((m) => {
      const mon = monsters[me.team[m.slot]];
      const sz = overworldSize(mon.height, mon.dex);
      return Math.hypot(m.x - (x * TILE + 8), m.y - (y * TILE + 12)) < Math.max(14, sz * 0.55);
    });
    if (partner && hooks.pet) {
      cheered = { slot: partner.slot, at: now };
      goal = null;
      hooks.pet(partner.slot);
      return;
    }
    if (pickUp(x, y, now)) return;
    if (now - me.act < ACT) return;
    me.act = now; me.acts++; hooks.stir?.();
    for (const l of locals) if (l.cat === undefined && !l.inside && Math.abs(l.x - me.x) + Math.abs(l.y - me.y) < 5) { l.dir = towards(l.x, l.y, me.x, me.y); if (l.dir === 1 || l.dir === 2) l.lookX = l.dir; l.act = now + 380; l.rest = 3200; }
  };
  const steer = (dt: number, now: number) => {
    if (!me) return;
    if (me.t < 1) { me.t = Math.min(1, me.t + dt / me.pace); if (me.t < 1) return; rustle(me, now); pickUp(me.x, me.y, now); if (arrive) { if (--arrive === 0) { me.dir = 2; me.lookX = 2; store(); } } else { search(now); if (me.steps % 6 === 0) store(); } }
    if (arrive) { step(me, me.x, me.y + 1, WALK * 1.25, now); return; }
    if (busy()) return;
    if (held !== null) {
      goal = null; me.queue = []; marker.lift(now);
      if (me.dir !== held && now - turned > 240) { me.dir = held; if (held === 1 || held === 2) me.lookX = held; turned = now; startleSocial(now); return; }
      if (now - turned < 75) return;
      const [dx, dy] = STEP[held]; turned = Math.min(turned, now - 80);
      me.dir = held;
      if (held === 1 || held === 2) me.lookX = held;
      if (!taken(me.x + dx, me.y + dy)) { step(me, me.x + dx, me.y + dy, run ? RUN : WALK, now); turned = now - 200; }
      return;
    }
    const next = me.queue.shift();
    if (next) { if (taken(...next)) { me.queue = goal ? route([me.x, me.y], goal, taken) : []; } else step(me, next[0], next[1], me.queue.length > 6 ? RUN : WALK, now); return; }
    if (goal) { marker.lift(now); const [x, y] = goal; goal = null; if (Math.abs(x - me.x) + Math.abs(y - me.y) === 1) { me.dir = towards(me.x, me.y, x, y); if (me.dir === 1 || me.dir === 2) me.lookX = me.dir; if (taken(x, y)) act(now); } }
  };
  const mineAt = (x: number, y: number) => Boolean(me) && ((me!.x === x && me!.y === y) || (me!.t < 1 && me!.fx === x && me!.fy === y));
  /** The people who are only passing through: they rest at a place they like, choose another one nearby, and walk there along the paths. */
  /** Where each of them may not go. Cats can jump on a bench, and the postman stays on the flat with the bicycle. */
  const barred = (l: Local) => (l.cat !== undefined ? (x: number, y: number) => blocked(x, y) && !perch(x, y) : l.id === "post" ? (x: number, y: number) => blocked(x, y) || "=,".includes(ground[y][x]) : blocked);
  /** Somebody goes indoors for a while. Only a few at a time, so the streets are never empty. */
  const enter = (l: Local) => {
    if (locals.filter((o) => o.door).length > 2) return false;
    const far = ([x, y]: readonly [number, number]) => Math.abs(x - l.x) + Math.abs(y - l.y), near = DOORS.filter(([x, y]) => far([x, y]) < (l.passing ? 30 : 5) && !barred(l)(x, y + 1) && !locals.some((o) => o.door?.[0] === x && o.door[1] === y)).sort((p, q) => far(p) - far(q)).slice(0, l.passing ? 3 : 1);
    const door = near[Math.floor(Math.random() * near.length)]; if (!door) return false;
    const way = stroll([l.x, l.y], [door[0], door[1] + 1], barred(l)); if (!way.length && (l.x !== door[0] || l.y !== door[1] + 1)) return false;
    l.door = [door[0], door[1]]; l.way = [...way, l.door]; l.aim = null; l.there = false; l.waits = 0; l.rest = 0; return true;
  };
  const amble = (l: Local, now: number) => {
    const shuts = barred(l), full = (x: number, y: number) => shuts(x, y) || locals.some((o) => o !== l && ((o.x === x && o.y === y) || (o.t < 1 && o.fx === x && o.fy === y)));
    const look = (dir: Dir) => { l.dir = dir; if (dir === 1 || dir === 2) l.lookX = dir; };
    if (l.inside) { // time to come out, unless somebody stands in front of the door
      if (mineAt(l.x, l.y + 1) || full(l.x, l.y + 1)) { l.rest = 900; return; }
      l.inside = 0; l.door = null; l.came = now; step(l, l.x, l.y + 1, 330, now); l.settled = now; l.rest = 1100; return;
    }
    if (!l.way.length && l.door) { l.there = true; l.inside = now; l.rest = 7000 + Math.random() * 11000; return; }
    if (!l.way.length && !l.there) { l.there = true; look(l.aim![2]); l.settled = now; l.rest = l.cat === undefined ? 4500 + Math.random() * 8000 : stay(naps(l.cat) && perch(l.x, l.y), Math.random()); return; }
    if (!l.way.length) {
      if (l.cat === undefined && l.id !== "post" && Math.random() < 0.3 && enter(l)) return;
      const far = (h: Place) => Math.abs(h[0] - l.x) + Math.abs(h[1] - l.y), free = (l.cat === undefined ? HANGOUTS : NOOKS).filter((h) => far(h) > 3 && !shuts(h[0], h[1]) && !locals.some((o) => o !== l && o.aim === h)).sort((p, q) => far(p) - far(q)).slice(0, l.id === "post" ? 12 : 6);
      const next = free[Math.floor(Math.random() * free.length)]; l.rest = 1500; if (!next) return;
      l.way = stroll([l.x, l.y], [next[0], next[1]], shuts); if (l.way.length) { l.aim = next; l.there = false; l.waits = 0; l.rest = 0; }
      return;
    }
    // whoever faces them from right in front gets a moment to say something
    const [x, y] = l.way[0], home = l.door !== null && l.way.length === 1, shut = !home && (mineAt(x, y) || full(x, y)), met = Boolean(me) && me!.t === 1 && l.waits < 4 && me!.x + STEP[me!.dir][0] === l.x && me!.y + STEP[me!.dir][1] === l.y;
    if (!shut && !met) { l.way.shift(); l.waits = 0; step(l, x, y, l.id === "post" ? 215 : l.cat === undefined ? 330 : 285, now); return; }
    l.rest = 420; l.waits++; look(met ? towards(l.x, l.y, me!.x, me!.y) : towards(l.x, l.y, x, y)); if (!shut || l.waits < 3) return;
    // somebody stays in the way: walk around them, or stop here and think of another place
    const [gx, gy] = l.door ? [l.door[0], l.door[1] + 1] : l.aim!; l.way = stroll([l.x, l.y], [gx, gy], (i, j) => full(i, j) || mineAt(i, j)); l.waits = 0; if (l.way.length && l.door) l.way.push(l.door); if (!l.way.length) { l.door = null; l.there = true; l.settled = now; l.rest = 1800; }
  };
  /** Nobody on a stroll looks like a visitor who is here. Out of sight, or while the door is still shut, somebody else takes their place. */
  const relieve = () => {
    const taken = new Set([...(me ? [me.face] : []), ...[...others.values()].map((s) => s.face)]);
    for (const l of locals) {
      if (!l.passing || l.cat !== undefined || !taken.has(l.face)) continue; const p = place(l);
      if (scene === "town" && !leaving && !l.inside && p.x > camX - 40 && p.y > camY - 48 && p.x < camX + vw + 24 && p.y < camY + vh + 40) continue;
      const free = outOn(dayOf(townTime()) + 1, (i) => taken.has(i) || locals.some((o) => o.passing && o.cat === undefined && o.face === i)), next = free[0]; if (next === undefined) return;
      l.face = next; l.id = walkers[next].id; l.name = walkers[next].name;
    }
  };
  const wander = (l: Local, dt: number, now: number) => {
    const roams = l.passing || l.id === "post";
    if (l.t < 1) { l.t = Math.min(1, l.t + dt / l.pace); if (l.t < 1 || !roams || l.rest > 0) return; }
    if (roams) { if (l.rest > 0) l.rest -= dt; if (l.rest > 0 || now - l.act < ACT || (reading && me && Math.abs(l.x - me.x) + Math.abs(l.y - me.y) < 3)) return; amble(l, now); return; }
    l.rest -= dt;
    if (l.rest > 0 || reading || now - l.act < ACT) return;
    if (l.door || (l.id === "barista" && Math.random() < 0.16 && enter(l))) { amble(l, now); return; } // the barista looks after the café
    if (!l.home.roam) {
      l.rest = 2600 + Math.random() * 4400;
      l.dir = ([0, 1, 2, 1] as Dir[])[Math.floor(Math.random() * 4)];
      if (l.dir === 1 || l.dir === 2) l.lookX = l.dir;
      return;
    }
    l.rest = 700 + Math.random() * 4200;
    const k = Math.floor(Math.random() * 4) as Dir, x = l.x + STEP[k][0], y = l.y + STEP[k][1];
    if (taken(x, y) || inTall(x, y) || inShore(x, y) || (me && ((me.x === x && me.y === y) || (me.fx === x && me.fy === y))) || Math.abs(x - l.home.x) + Math.abs(y - l.home.y) > l.home.roam || readable.has(`${x},${y - 1}`)) { l.dir = k; if (k === 1 || k === 2) l.lookX = k; return; }
    step(l, x, y, 330, now);
  };
  const follow = (s: Someone, dt: number, now: number) => {
    if (s.t < 1) { s.t = Math.min(1, s.t + dt / s.pace); if (s.t === 1) rustle(s, now); else return; }
    const next = s.queue.shift();
    if (next) step(s, next[0], next[1], [225, 180, 130][s.queue.length] ?? 90, now); // whoever is behind catches up
  };
  const airOffset = (..._args: unknown[]) => ({ ox: 0, oy: 0, vx: 0, vy: 0 });

  /**
   * Everyone on the ground follows the way their trainer walked, two by two, like in the games: no shortcuts through walls,
   * no pushing, and no jumps. Flyers keep beside the trainer. Whoever strays (after playing, say) finds the way back on foot.
   */
  const followMates = (s: Someone, dt: number, now: number) => {
    const p = place(s);
    const px = p.x + 8, py = p.y + 14;
    const [sdx, sdy] = STEP[s.dir];
    const turnRate = 1 - Math.exp(-dt / 185);
    s.hx += (sdx - s.hx) * turnRate;
    s.hy += (sdy - s.hy) * turnRate;
    const hLen = Math.hypot(s.hx, s.hy) || 1;
    const hx = s.hx / hLen, hy = s.hy / hLen;
    const bx = -hx, by = -hy;
    const rx = -hy, ry = hx;
    const upBias = clamp(-hy, 0, 1);
    const trainerMoving = s.t < 1;

    if (s.mates.length > s.team.length) s.mates.length = s.team.length;

    const landShut = (x: number, y: number) => blocked(x, y);
    const waterShut = (x: number, y: number) => blocked(x, y) && !inWater(x, y);

    // the way the trainer walked, from here backwards. Followers keep to it, so there is always a way and it is never through a wall
    const way: [number, number][] = [[px, py], ...s.trail.map(([x, y]) => [x * TILE + 8, y * TILE + 14] as [number, number])];
    const walked = Math.min(24, Math.hypot(px - (s.px ?? px), py - (s.py ?? py))); s.px = px; s.py = py;
    const behind = (d: number): [number, number] => { let left = Math.max(0, d); for (let k = 1; k < way.length; k++) { const [ax, ay] = way[k - 1], [cx, cy] = way[k], long = Math.hypot(cx - ax, cy - ay); if (left <= long && long > 0) return [ax + ((cx - ax) * left) / long, ay + ((cy - ay) * left) / long]; left -= long; } return way[way.length - 1]; };
    let gIdx = 0, fIdx = 0, rowBack = 0, rowDeep = 0;
    const targets: { tx: number; ty: number; side: number; sz: number; flies: boolean; airLag: number; shut: (x: number, y: number) => boolean }[] = [];

    // 1. Compute desired walkable offset formation target for each companion
    s.team.forEach((m, i) => {
      const mon = monsters[m];
      if (!mon) { targets.push({ tx: px, ty: py, side: 1, sz: 18, flies: false, airLag: 240, shut: landShut }); return; }
      const sz = overworldSize(mon.height, mon.dex);
      if (mon.flies) {
        const side = fIdx % 2 === 0 ? 1 : -1;
        const tier = Math.floor(fIdx / 2);
        fIdx++;
        const clearance = 22 + sz * 0.52 + tier * 18;
        const lift = 8 + Math.max(0, sz - 18) * 0.28 + tier * 9;
        const tx = px + side * clearance + bx * (8 + tier * 7);
        const ty = Math.min(py - 4, p.y - lift - 2 + by * 4);
        const st = (s.mates[i] ??= { x: tx, y: ty, vx: 0, vy: 0, phase: i * 1.9, moving: 0, lastFx: now, lastWake: now, lastFlap: now, wake: [], path: [], pathGoal: "", pathAt: 0, back: 0, lx: 0, ly: 0 });
        if (mon.gait === "serpent_fly") st.phase += dt * (trainerMoving ? 0.002 : 0.0013);
        else if (mon.gait === "soar_glide") st.phase += dt * (mon.dex === 380 ? 0.002 : 0.0016);
        else if (mon.gait === "dart_flap") st.phase += dt * (mon.dex === 276 ? 0.003 : 0.0022);
        else st.phase += dt * (mon.dex === 292 ? 0.0014 : 0.0022);
        const airLag = mon.dex === 276 || mon.dex === 380 ? 170 : mon.gait === "serpent_fly" ? 195 : 230;
        targets.push({ tx, ty, side, sz, flies: true, airLag, shut: landShut });
      } else {
        const side = gIdx % 2 === 0 ? -1 : 1, shut = isWaterMon(mon) ? waterShut : landShut;
        if (gIdx % 2 === 0) { rowBack += gIdx ? rowDeep * 0.5 + 9 : 0; rowDeep = sz; } else rowDeep = Math.max(rowDeep, sz);
        gIdx++;
        const wish = rowBack + 13 + sz * 0.45, born = !s.mates[i];
        const st = (s.mates[i] ??= { x: px, y: py, vx: 0, vy: 0, phase: i * 1.7, moving: 0, lastFx: now, lastWake: now, lastFlap: now, wake: [], path: [], pathGoal: "", pathAt: 0, back: wish, lx: 0, ly: 0 });
        // the trainer walks on, and it catches up a moment later. The bigger they are, the longer the moment
        st.back = Math.min(260, st.back + walked); st.back += (wish - st.back) * (1 - Math.exp(-dt / (170 + sz * 4)));
        const [wx, wy] = behind(st.back), [ax, ay] = behind(st.back - 10), [cx, cy] = behind(st.back + 10), long = Math.hypot(ax - cx, ay - cy) || 1, nx = -(ay - cy) / long, ny = (ax - cx) / long;
        const close = Math.hypot(wx - px, wy - py) < 14 + sz * 0.4, wide = [close ? 13 + sz * 0.42 : 7 + sz * 0.3, 7, 0].find((o) => o === 0 || pointClear(wx + nx * o * side, wy + ny * o * side, shut, 4)) ?? 0, ease = born ? 1 : 1 - Math.exp(-dt / 210);
        st.lx += (nx * wide * side - st.lx) * ease; st.ly += (ny * wide * side - st.ly) * ease;
        const tx = wx + st.lx, ty = wy + st.ly; if (born) { st.x = tx; st.y = ty; }
        targets.push({ tx, ty, side, sz, flies: false, airLag: 200, shut });
      }
    });

    // 2. Steer every companion (free-2D when unobstructed, 8-directional A* + string-pulling around obstacles!)
    const invDt = dt > 0 ? 16 / dt : 1;
    const stepScale = dt / 16;
    s.team.forEach((m, i) => {
      const mon = monsters[m];
      const st = s.mates[i];
      if (!mon || !st) return;
      const carrierIndex = carrierFor(s.team, i);
      const carrier = carrierIndex >= 0 ? s.mates[carrierIndex] : undefined;
      const riding = !!carrier && inWater(s.x, s.y);
      if (riding && carrier) {
        const oldX = st.x, oldY = st.y;
        const offset = (i % 2 ? 1 : -1) * 3;
        const pull = 1 - Math.exp(-dt / 130);
        st.x += (carrier.x + offset - st.x) * pull;
        st.y += (carrier.y + 0.5 - st.y) * pull;
        st.vx = (st.x - oldX) * invDt; st.vy = (st.y - oldY) * invDt;
        st.carry = Math.min(1, (st.carry ?? 0) + dt / 300);
        const carrierMon = monsters[s.team[carrierIndex]];
        st.carryLift = overworldSize(carrierMon.height, carrierMon.dex) * 0.58;
        st.moving = 0; st.path = [];
        return;
      }
      st.carry = Math.max(0, (st.carry ?? 0) - dt / 350);
      if (s === me && social && (social.a === i || social.b === i) && !(st.carry ?? 0)) {
        const sp = socialPos(social, social.a === i, now);
        st.vx = (sp.x - st.x) * invDt;
        st.vy = (sp.y - st.y) * invDt;
        st.x = sp.x; st.y = sp.y;
        st.path = [];
        return;
      }

      const tgt = targets[i];
      const dx = tgt.tx - st.x, dy = tgt.ty - st.y;
      const dist = Math.hypot(dx, dy);
      const ox = st.x, oy = st.y;

      if (tgt.flies) {
        const pull = s === me ? 1 : 1 - Math.exp(-dt / tgt.airLag);
        st.x += dx * pull;
        st.y += dy * pull;
        st.vx = (st.x - ox) * invDt;
        st.vy = (st.y - oy) * invDt;
        const live = airOffset(mon, st, hx, hy, rx, ry, trainerMoving);
        const liveX = st.x + live.ox, liveY = st.y + live.oy;
        const spd = Math.hypot(st.vx + live.vx, st.vy + live.vy);
        st.moving += (clamp(spd / 0.85, 0, 1) - st.moving) * (1 - Math.exp(-dt / 95));

        const wakeGap = mon.gait === "serpent_fly" ? 95 : 145;
        const wantsWake = mon.gait === "serpent_fly" || ((mon.dex === 380 || mon.dex === 330) && spd > 0.6);
        if (wantsWake && now - st.lastWake >= wakeGap) {
          st.lastWake = now;
          st.wake.push({ x: liveX, y: liveY - tgt.sz * 0.36, at: now });
          if (st.wake.length > 8) st.wake.shift();
        }
        if (st.wake.length) st.wake = st.wake.filter((w) => now - w.at < 680);

        if (mon.gait === "dart_flap" || (mon.gait === "soar_glide" && mon.dex === 278 && (now % 3400) < 1350)) {
          const flapGap = mon.dex === 276 ? 380 : mon.dex === 373 ? 560 : 460;
          if (now - st.lastFlap >= flapGap) {
            st.lastFlap = now;
            flaps.push({ x: liveX, y: liveY - 2, at: now, span: Math.max(7, Math.round(tgt.sz * 0.42)) });
          }
        }
        return;
      }

      // On foot or in the water: it stays on its place along the way. If something led it elsewhere, it walks back, around whatever stands between
      const shut = tgt.shut, reach = (1.1 + Math.min(1.5, dist / 46)) * stepScale + walked * 1.2;
      let nx = tgt.tx, ny = tgt.ty;
      if (dist > reach) {
        let [gx, gy] = [tgt.tx, tgt.ty];
        if (dist > 20 && !clearLine(st.x, st.y, gx, gy, shut, 3)) {
          const key = `${Math.floor(gx / TILE)},${Math.floor((gy - 4) / TILE)}`;
          if (!st.path.length || (key !== st.pathGoal && now - st.pathAt > 220)) { st.path = smoothWaypoints(st.x, st.y, routeFree([Math.floor(st.x / TILE), Math.floor((st.y - 4) / TILE)], [Math.floor(gx / TILE), Math.floor((gy - 4) / TILE)], shut), gx, gy, shut, 3); st.pathGoal = key; st.pathAt = now; }
          while (st.path.length > 1 && Math.hypot(st.path[0][0] - st.x, st.path[0][1] - st.y) < 5) st.path.shift();
          if (st.path.length) [gx, gy] = st.path[0];
        } else st.path = [];
        const far = Math.hypot(gx - st.x, gy - st.y) || 1, go = Math.min(far, reach); nx = st.x + ((gx - st.x) / far) * go; ny = st.y + ((gy - st.y) / far) * go;
      } else st.path = [];
      st.x = nx; st.y = ny;
      const even = 1 - Math.exp(-dt / 80); st.vx += ((nx - ox) * invDt - st.vx) * even; st.vy += ((ny - oy) * invDt - st.vy) * even;
      const spd = Math.hypot(st.vx, st.vy);
      st.moving += (clamp((spd - 0.06) / 0.7, 0, 1) - st.moving) * (1 - Math.exp(-dt / 120));
      st.phase += Math.hypot(nx - ox, ny - oy) * (mon.gait === "heavy_stomp" ? 0.12 : 0.19); // big ones take long steps

      const fxGap = mon.gait === "heavy_stomp" ? 270 : 210;
      if (spd > 0.25 && now - st.lastFx >= fxGap) {
        st.lastFx = now;
        const tx = Math.floor(st.x / TILE), ty = Math.floor((st.y - 4) / TILE);
        if (inTall(tx, ty)) puffs.push({ x: tx, y: ty, at: now, seed: Math.floor(st.phase) + i });
        if (inShore(tx, ty)) {
          const bigSplash = mon.gait === "swim_glide" || mon.gait === "slither" || mon.gait === "heavy_stomp";
          ripples.push({ x: st.x, y: st.y - 1, at: now, splash: bigSplash });
        } else if (mon.gait === "heavy_stomp") {
          dusts.push({ x: st.x - 5, y: st.y - 1, dx: -4, dy: -1, at: now });
          if (mon.height >= 2.0) dusts.push({ x: st.x + 5, y: st.y - 1, dx: 4, dy: -1, at: now + 20 });
        } else if (mon.type === "ELECTRIC" && spd > 0.95) {
          motes.push({ x: st.x + ((Math.floor(st.phase) & 1) ? 4 : -4), y: st.y - 6, at: now, bolt: true });
        } else if (mon.gait === "crawl" && mon.dex === 328 && spd > 0.85) {
          dusts.push({ x: st.x, y: st.y - 1, dx: 0, dy: -1, at: now });
        }
      }
    });
  };

  /* ── drawing ── */
  const snap = (n: number) => Math.round(n * scale) / scale;
  const facing = (s: Someone, i: number, dir: Dir): Dir => {
    if (dir === 1 || dir === 2) s.side[i] = dir;
    return s.side[i] ?? 1;
  };
  /** Draws somebody standing at x, y with the water over their feet, or higher the deeper they are. What is under water still shows faintly. */
  const wade = (x: number, y: number, tall: number, now: number, body: () => void) => {
    const deep = snap(sinks(x, y, tall)); if (deep < 0.5) { body(); return; }
    const line = snap(y - 1), wide = Math.max(5, tall * 0.3);
    for (const under of [true, false]) { g.save(); g.beginPath(); g.rect(x - 60, under ? line : line - 140, 120, 140); g.clip(); g.translate(0, deep); if (under) g.globalAlpha *= 0.45; body(); g.restore(); }
    const breath = Math.sin(now / 330 + x * 0.2) * 1.2; g.fillStyle = "rgb(240 240 243 / .85)"; g.fillRect(snap(x - wide - breath), line, snap(wide * 2 + breath * 2), 1); g.fillStyle = "rgb(240 240 243 / .4)"; g.fillRect(snap(x - wide - 3 - breath), line + 1, 4, 1); g.fillRect(snap(x + wide - 1 + breath), line + 1, 4, 1);
  };
  /** How high a cat is above the ground: on a bench, or jumping on or off it. */
  const lifted = (s: Someone) => { if (s.cat === undefined) return 0; const to = perch(s.x, s.y), from = perch(s.fx, s.fy); return s.t < 1 ? (to || from ? (to ? s.t * 7 : 0) + (from ? (1 - s.t) * 7 : 0) + Math.sin(s.t * Math.PI) * 6 : 0) : to ? 7 : 0; };
  /** How far above their tile the top of someone's head is. */
  const head = (s: Someone) => (s.cat !== undefined ? 8 + lifted(s) : 17);
  /** What they do when they act. Whoever is only passing through keeps still. */
  const doing = (s: Someone) => (s.passing ? undefined : actFor(s.face));
  const curl = (s: Local, now: number) => {
    const p = place(s), up = snap(lifted(s)), [row, column] = picture({ ...s, cat: s.cat! }, naps(s.cat!) && perch(s.x, s.y), now), shock = now - s.alert, x = snap(p.x), y = snap(p.y - 2 - up - (shock >= 0 && shock < 220 ? Math.sin((shock / 220) * Math.PI) * 3 : 0));
    if (up < 1) shadow(g, x + 8, snap(p.y) + 12, 11);
    pussycat(g, art, s.cat!, row, column, x, y);
    if (row === ROW.sleep && column < 2) { const q = (now % 3800) / 3800; if (q < 0.62) { const zx = Math.round(x + 15 + Math.sin(q * 9) * 2), zy = Math.round(y - 1 - q * 15); g.globalAlpha = 1 - q / 0.62; g.fillStyle = "#ececef"; for (const [i, j, w] of [[0, 0, 3], [2, 1, 1], [1, 2, 1], [0, 3, 3]]) g.fillRect(zx + i, zy + j, w, 1); g.globalAlpha = 1; } }
  };
  let surfOn = false, surfAt = -1e9, inBattle = false;
  /** A small pointed board, with a stripe and a moving wake. */
  const board = (x: number, y: number, dir: number, now: number, alpha: number) => {
    const vertical = dir === 0 || dir === 3;
    g.save(); g.globalAlpha *= alpha;
    for (let v = -9; v <= 9; v++) {
      const half = Math.max(0, Math.round(4 * Math.sin((v + 10) / 20 * Math.PI)));
      for (let u = -half; u <= half; u++) {
        const edge = Math.abs(u) === half || Math.abs(v) === 9;
        g.fillStyle = edge ? "#303747" : u === 0 ? "#dedee5" : u < 0 ? "#a9afbc" : "#747d90";
        g.fillRect(Math.round(x + (vertical ? u : v)), Math.round(y + (vertical ? v * 0.55 : u * 0.65)), 1, 1);
      }
    }
    g.fillStyle = "rgb(222 231 242 / .7)";
    const wake = Math.floor(now / 110) % 3;
    if (vertical) { g.fillRect(x - 6 - wake, y + 3, 2, 1); g.fillRect(x + 5 + wake, y + 3, 2, 1); }
    else { g.fillRect(x - 7, y - 4 - wake, 3, 1); g.fillRect(x - 7, y + 4 + wake, 3, 1); }
    g.restore();
  };
  const stand = (s: Someone, now: number, seen = 1) => {
    if (s.cat !== undefined) { curl(s as Local, now); return; }
    const p = place(s), q = (now - s.act) / ACT, acting = q >= 0 && q < 1, a = doing(s), shock = now - s.alert;
    const hop = shock >= 0 && shock < 260 ? -Math.sin((shock / 260) * Math.PI) * 6 : 0;
    const sprintBob = s.t < 1 && s.pace <= RUN ? -Math.sin(s.t * Math.PI) * 1.5 : 0;
    const o = acting && s.t === 1 && a
      ? pose(a.motion, q, s.dir)
      : { x: 0, y: sprintBob, dir: s.dir, alpha: 1, tall: 1, frame: s.t < 0.62 ? (s.foot ? 0 : 2) : 1 };
    const surfing = canSurf(s.team) && surfTile(s.x, s.y);
    const inShallows = sinks(p.x + 8, p.y + 15, 24) > 0;
    // A slow, small drift while resting in water. Walking and poses keep their own motion.
    const drifting = (surfing || inShallows) && s.t === 1 && !acting && shock >= 260;
    const wave = now / 740 + s.face * 0.7;
    const swayX = drifting ? Math.sin(wave) * 0.7 : 0;
    const swayY = drifting ? Math.sin(wave * 2) * 0.35 : 0;
    const x = snap(p.x + o.x + swayX), y = snap(p.y - 2 + o.y + hop + swayY);
    if (s === me && surfing !== surfOn) { surfOn = surfing; surfAt = now; }
    const surfQ = s === me ? clamp((now - surfAt) / 550, 0, 1) : 1;
    if (seen === 1 && !surfing && !sinks(p.x + 8, p.y + 15, 24)) shadow(g, x + 8, snap(p.y) + 12, s.id === "post" && (o.dir === 1 || o.dir === 2) ? 21 : 13);
    if (surfing || (s === me && surfQ < 1)) {
      const water = s.team.find((i) => isWaterMon(monsters[i]));
      const boardAlpha = surfing ? surfQ : 1 - surfQ;
      // The trainer's feet and the board share the same ground anchor.
      if (water !== undefined && boardAlpha > 0) board(snap(p.x + swayX) + 8, snap(p.y + swayY) + 11, o.dir, now, boardAlpha);
      g.globalAlpha *= o.alpha * seen;
      const leap = Math.sin(surfQ * Math.PI) * 10;
      person(g, art, s.face, o.dir, o.frame, x, y - boardAlpha - leap, o.tall);
    } else wade(p.x + 8, p.y + 15, 24, now, () => { g.globalAlpha *= o.alpha * seen; person(g, art, s.face, o.dir, o.frame, x, y, o.tall); }); g.globalAlpha = 1;
    if (inTall(s.x, s.y) || (s.t < 0.5 && inTall(s.fx, s.fy))) grass(g, art, Math.round(p.x / TILE), Math.round(p.y / TILE), s.t < 1 ? (s.foot ? 0 : 2) : 1, true);
  };
  type Item = { y: number; draw: () => void };
  const mates = (s: Someone, now: number, list: Item[], view: Frustum, lite: boolean) => {
    const joy = (now - s.act) / ACT, talking = s === me && reading;
    const PING_PONG = [0, 1, 2, 1] as const;
    const CHEER_SEQ = [0, 1, 2, 3, 2, 1] as const;

    s.team.forEach((m, i) => {
      const mon = monsters[m];
      if (!mon) return;
      const flies = mon.flies;
      const sz = overworldSize(mon.height, mon.dex);
      const shadeW = Math.max(8, Math.round(sz * 0.56));
      const bubbleOff = Math.round(sz * 0.92 + 7);
      const isCheered = s === me && cheered?.slot === i && now - cheered.at < 1200;
      const cheerQ = isCheered ? (now - cheered!.at) / 1200 : -1;
      const acting = joy >= 0 && joy < 1;

      // ── Handle Pokémon currently in an idle social interaction or startled shock return! ──
      const soc = s === me && social && (social.a === i || social.b === i) ? social : null;
      if (soc) {
        const isA = soc.a === i;
        const pos = socialPos(soc, isA, now);
        if (!inFrustum(view, pos.x - sz, pos.y - sz - 24, sz * 2, sz * 2 + 32)) return;
        const st = now - soc.at;
        let dx = 0, dy = 0, animFrame = 0, bubble: readonly [number, number, number, number] | null = null;
        let dir: Dir = isA ? (soc.b >= 0 ? (soc.txA <= soc.txB ? 2 : 1) : 1) : (soc.txB <= soc.txA ? 2 : 1);

        if (soc.phase === "gather") {
          const sx = isA ? soc.sxA : soc.sxB, tx = isA ? soc.txA : soc.txB;
          dir = tx >= sx ? 2 : 1;
          animFrame = flies ? PING_PONG[Math.floor(now / 260 + i) % 4] : (Math.floor(now / 180 + i) % 2);
          dy = flies ? Math.sin(now / 360 + i) * 1.5 : -Math.abs(Math.sin((st / 850) * Math.PI * 3)) * 1.5;
        } else if (soc.phase === "chat") {
          // Calm, cute turn-taking interaction with breathing space between emote bubbles
          const turnLen = 1900;
          const turn = Math.floor(st / turnLen) % 4;
          const myTurn = soc.b < 0 ? turn % 2 === 0 : (turn === 0 && isA) || (turn === 1 && !isA) || (turn === 2 && isA) || turn === 3;
          const localQ = (st % turnLen) / turnLen;
          const showBubble = localQ >= 0.12 && localQ < 0.65;
          if (myTurn) {
            animFrame = soc.kind === "play" && turn >= 2 ? (localQ < 0.5 ? 2 : 1) : (localQ < 0.55 ? 1 : 0);
            if (soc.kind === "chat") {
              if (showBubble) bubble = turn === 0 ? at.dots : turn === 1 ? at.heart : turn === 2 ? at.dots : at.heart;
              if (turn === 1 || turn === 3) dy = -Math.abs(Math.sin(localQ * Math.PI)) * 2.2;
            } else if (soc.kind === "sing") {
              if (showBubble) bubble = at.note;
              dx = Math.sin(localQ * Math.PI * 2) * 1.2;
              dy = flies ? Math.sin(now / 360 + i) * 1.8 : -Math.abs(Math.sin(localQ * Math.PI * 2)) * 1.4;
            } else {
              if (showBubble) bubble = turn === 0 ? at.dots : at.star;
              dx = (dir === 2 ? 1 : -1) * Math.sin(localQ * Math.PI) * 2.2;
              dy = -Math.abs(Math.sin(localQ * Math.PI * 2)) * 2.4;
            }
          } else {
            animFrame = flies ? Math.floor(now / 480 + i) % 2 : 0;
            dy = flies ? Math.sin(now / 520 + i) * 1.2 : 0;
          }
        } else if (soc.phase === "shock") {
          // Trainer moved mid-interaction: startled hop + iconic '!' alert bubble!
          const meP = place(me!);
          dir = meP.x + 8 >= pos.x ? 2 : 1;
          animFrame = st < 260 ? 2 : 0;
          dy = st < 240 ? -Math.sin((st / 240) * Math.PI) * 4.5 : 0;
          bubble = at.alert;
        } else {
          // return or settle: smoothly scampering/gliding back into follow formation
          const base = baseMatePos(me!, i);
          if (base) dir = base.x >= pos.x ? 2 : 1;
          animFrame = flies ? PING_PONG[Math.floor(now / 210 + i) % 4] : (Math.floor(now / 130 + i) % 2 ? 1 : 2);
          dy = flies ? Math.sin(now / 300 + i) * 1.5 : -Math.abs(Math.sin(now / 110)) * 2;
        }

        const drawX = snap(pos.x + dx), drawY = snap(pos.y + dy);
        list.push({
          y: pos.y + (flies ? 8 : -1),
          draw: () => {
            if (flies || !sinks(pos.x, pos.y, sz)) shadow(g, drawX, snap(pos.y) + (flies ? 6 : -2), flies ? Math.max(7, shadeW - 2) : shadeW);
            if (flies) beast(g, art, m, dir, animFrame, drawX, drawY); else wade(pos.x, pos.y, sz, now, () => beast(g, art, m, dir, animFrame, drawX, drawY));
            if (!flies && inTall(Math.floor(pos.x / TILE), Math.floor((pos.y - 6) / TILE))) {
              grass(g, art, Math.floor(pos.x / TILE), Math.floor((pos.y - 6) / TILE), 1, true);
            }
            if (bubble) {
              const popY = soc.phase === "shock" && st < 150 ? Math.round(Math.sin((st / 150) * Math.PI) * 3) : 0;
              g.drawImage(art.tiles, ...bubble, drawX - 7, drawY - bubbleOff - popY, 14, 13);
            }
          },
        });
        return;
      }

      const st = s.mates[i];
      if (!st) return;
      const spd = Math.hypot(st.vx, st.vy);
      const moveAmt = st.moving;
      const moving = moveAmt > 0.16;
      const sprinting = spd > 1.05 || s.pace <= RUN;

      // ── Species-accurate gait animation frames + REAL-TIME articulated pixel-slice motion! ──
      const pickFrame = (): number => {
        if (isCheered) return CHEER_SEQ[Math.floor(cheerQ * CHEER_SEQ.length) % CHEER_SEQ.length];
        if (acting) return PING_PONG[Math.floor(now / 190 + i) % 4];
        if (mon.dex === 292) return 0; // Shedinja: dead-still wings!
        if (mon.gait === "serpent_fly") return PING_PONG[Math.floor(now / (moving ? 190 : 280) + i) % 4];
        if (mon.gait === "soar_glide") {
          if (mon.dex === 278) return (now % 3400) < 1350 ? PING_PONG[Math.floor(now / 135) % 4] : 0;
          return PING_PONG[Math.floor(now / (moving ? 220 : 320) + i) % 4];
        }
        if (mon.gait === "dart_flap") {
          const speed = mon.dex === 276 ? 130 : mon.dex === 373 ? 210 : 155;
          return PING_PONG[Math.floor(now / speed + i) % 4];
        }
        if (mon.gait === "levitate") return (now + i * 600) % 2000 > 1500 ? 1 : 0;
        if (mon.gait === "slither" || mon.gait === "swim_glide") {
          return moving ? PING_PONG[Math.floor(now / (mon.dex === 319 ? 160 : 210) + i) % 4] : ((now + i * 700) % 1600 > 1150 ? 2 : 0);
        }
        if (mon.gait === "ghost_float") return Math.floor(now / 520 + i) % 2;
        if (moving) return PING_PONG[Math.floor(st.phase * 1.65) % 4];
        if (talking) return Math.floor(now / 540 + i) % 2;
        return (now + i * 700) % 1800 > 1350 ? 1 : 0;
      };
      const animFrame = pickFrame();

      if (flies) {
        const p = place(s);
        const hLen = Math.hypot(s.hx, s.hy) || 1;
        const hx = s.hx / hLen, hy = s.hy / hLen, rx = -hy, ry = hx;
        const live = airOffset(mon, st, hx, hy, rx, ry, s.t < 1);
        let bob = 0, tilt = 0, deform: BeastDeform | undefined;

        if (mon.gait === "serpent_fly") {
          // Rayquaza: REAL serpentine body S-wave + bold undamped swirling aerial coil + banking pitch!
          bob = Math.sin(st.phase * 2) * 1.8;
          tilt = clamp(st.vy * 0.03, -0.07, 0.07);
          deform = { kind: "serpent", phase: now / 520 + i * 2, amp: 0.9 };
        } else if (mon.gait === "soar_glide") {
          // Wingull: 3 crisp active wing-flaps then a banked thermal glide; Altaria & Latias: active gliding wing sweeps!
          const wingullFlapping = mon.dex === 278 ? (now % 3400) < 1350 : true;
          const flapSpeed = mon.dex === 278 ? 120 : 210;
          const flapPhase = now / flapSpeed + i * 2;
          const flapAmp = mon.dex === 278 ? (wingullFlapping ? 3.6 : 0.6) : 2.6;
          bob = wingullFlapping ? -Math.sin(flapPhase - 0.6) * (mon.dex === 334 ? 2.8 : 2.2) : Math.sin(st.phase) * 2.5;
          tilt = clamp(st.vx * 0.04, -0.09, 0.09);
          deform = { kind: "flap", phase: flapPhase, amp: flapAmp };
        } else if (mon.gait === "dart_flap") {
          // Taillow, Flygon, Salamence: unmistakable articulated wing-flaps synced with real downstroke lift!
          const flapSpeed = mon.dex === 276 ? 115 : mon.dex === 330 ? 130 : 210;
          const flapPhase = now / flapSpeed + i * 2;
          const flapAmp = mon.dex === 373 ? 3.4 : 3;
          bob = -Math.sin(flapPhase - 0.65) * (mon.dex === 373 ? 1.8 : 1.5);
          tilt = clamp(st.vx * 0.035, -0.08, 0.08);
          deform = { kind: "flap", phase: flapPhase, amp: flapAmp };
        } else {
          // levitate (Shedinja, Metagross, Jirachi): eerie/psychic hover with pulsing levitation ring underneath!
          bob = Math.sin(now / (mon.dex === 292 ? 780 : mon.dex === 385 ? 460 : 620) + i * 2.1) * (mon.dex === 385 ? 2.8 : 1.7);
          tilt = mon.dex === 376 ? clamp(st.vx * 0.04, -0.12, 0.12) : 0;
        }
        if (isCheered) bob = -Math.abs(Math.sin(cheerQ * Math.PI * 2)) * 4;

        const x = st.x + live.ox, y = st.y + live.oy + bob;
        if (!inFrustum(view, x - sz - 18, y - sz - 24, sz * 2 + 36, sz * 2 + 48)) return;
        if (lite && deform) deform = { ...deform, slices: deform.kind === "serpent" ? 8 : 6 };
        const velDir: Dir = st.vx > 0.35 ? 2 : st.vx < -0.35 ? 1 : s.dir;
        const dir = facing(s, i, velDir);
        const wakeSnap = st.wake;
        const groundY = Math.round(st.y + live.oy + 9 + Math.max(0, sz - 18) * 0.24);
        list.push({
          y: Math.min(p.y + 15.5, groundY),
          draw: () => {
            for (const w of wakeSnap) {
              const wq = (now - w.at) / 680;
              if (wq >= 0 && wq < 1) windWisp(g, w.x, w.y, wq, mon.gait === "serpent_fly");
            }
            shadow(g, snap(x), snap(groundY), Math.max(7, Math.round(shadeW - 2 - bob * 0.35)));
            if (mon.gait === "levitate") {
              levitateRing(g, snap(x), snap(groundY - 1), ((now + i * 330) % 900) / 900, Math.max(5, Math.round(sz * 0.28)));
            }
            beast(g, art, m, dir, animFrame, snap(x), snap(y), 1, false, 1, tilt, 1, deform);
            if (mon.dex === 385 && Math.sin(now / 420 + i) > 0.82) {
              sparkStar(g, snap(x + Math.cos(now / 280) * 8), snap(y - 6 - sz * 0.45), 1, true);
            } else if (mon.dex === 292 && Math.sin(now / 680 + i) > 0.85) {
              auraMote(g, snap(x + Math.sin(now / 300) * 5), snap(y - 8), ((now % 500) / 500), false);
            }
            if (isCheered) {
              const bx = snap(x) - 7, by = snap(y - bubbleOff) - Math.round(Math.sin(cheerQ * Math.PI) * 3);
              g.drawImage(art.tiles, ...at.heart, bx, by, 14, 13);
            } else if (acting && joy < 0.7) {
              sparkStar(g, snap(x), snap(y - sz), 2, true);
            }
          },
        });
        return;
      }

      // Ground/Water/Levitating follower: real 2D velocity heading works seamlessly for diagonal, horizontal & vertical paths!
      const p = place(s);
      const velDir: Dir = Math.abs(st.vx) > 0.22 ? (st.vx > 0 ? 2 : 1) : moving ? s.side[i] ?? 2 : p.x + 8 > st.x + 6 ? 2 : p.x + 8 < st.x - 6 ? 1 : s.side[i] ?? 2;
      const dir = facing(s, i, velDir);
      const vLen = spd > 0.08 ? spd : 1;
      const hx = spd > 0.08 ? st.vx / vLen : (dir === 2 ? 1 : -1);
      const hy = spd > 0.08 ? st.vy / vLen : 0;
      const perpX = -hy, perpY = hx;

      const stepWave = Math.abs(Math.sin(st.phase)) * moveAmt;
      const altWave = Math.sin(st.phase) * moveAmt;

      let offX = 0, offY = 0, hop = 0, tilt = 0, stretchX = 1, stretchY = 1;
      let deform: BeastDeform | undefined;
      if (mon.gait === "slither") { // a long body that sways
        const sw = Math.sin(now / (moving ? 190 : 460) + i * 2);
        const amp = (sprinting ? 6.2 : 5.0) * moveAmt + 1.0 * (1 - moveAmt);
        offX = perpX * sw * amp;
        offY = perpY * sw * amp * 0.6;
        tilt = Math.cos(now / (moving ? 190 : 460) + i * 2) * (0.12 * moveAmt + 0.03);
        deform = { kind: "serpent", phase: now / (moving ? 130 : 280) + i * 2, amp: 1.5 + 2.6 * moveAmt };
      } else if (mon.gait === "swim_glide") {
        const period = mon.dex === 319 ? (moving ? 140 : 320) : (moving ? 230 : 460);
        const sw = Math.sin(now / period + i * 1.7);
        const amp = (mon.dex === 319 ? 4.8 : 3.8) * moveAmt + 0.9 * (1 - moveAmt);
        offX = perpX * sw * amp;
        offY = perpY * sw * amp * 0.55;
        hop = 1.8 + Math.sin(now / (period * 1.2) + i) * 1.4;
        tilt = Math.cos(now / period + i * 1.7) * (0.10 * moveAmt + 0.03);
        deform = { kind: "swim", phase: now / (mon.dex === 319 ? 110 : 175) + i * 2, amp: 2.0 + 3.0 * moveAmt };
      } else if (mon.gait === "ghost_float") {
        offX = Math.sin(now / 620 + i * 2.3) * (1.2 + 0.9 * moveAmt);
        hop = 3.6 + Math.sin(now / 460 + i * 1.5) * 1.8;
        tilt = (dir === 2 ? 0.08 : -0.08) * moveAmt;
      } else if (mon.gait === "heavy_stomp") {
        hop = Math.pow(stepWave, 0.7) * (mon.dex === 289 ? 1.2 : 1.7);
        tilt = altWave * (mon.dex === 289 ? 0.13 : 0.095);
        if (moveAmt > 0.2 && stepWave < 0.25) { stretchY = 0.90; stretchX = 1.08; }
      } else if (mon.gait === "bounce_hop") {
        if (mon.dex === 298) {
          const idleBoing = Math.max(0, Math.sin(now / 400 + i) - 0.5) / 0.5;
          const b = Math.max(stepWave, idleBoing * (1 - moveAmt));
          hop = b * (moving ? (sprinting ? 6.8 : 5.6) : 2.8);
          stretchY = b > 0.25 ? 1 + b * 0.14 : 0.88;
          stretchX = b > 0.25 ? 1 - b * 0.09 : 1.10;
        } else {
          const isChirp = mon.dex === 255 || mon.dex === 273 || mon.dex === 285;
          hop = stepWave * (sprinting ? (isChirp ? 5.4 : 4.6) : (isChirp ? 4.0 : 3.2));
          if (moveAmt > 0.2 && stepWave < 0.22) { stretchY = 0.90; stretchX = 1.08; }
          else {
            stretchY = 1 + stepWave * 0.08;
            if (!isChirp) tilt = (dir === 2 ? 0.10 : -0.10) * stepWave;
          }
        }
      } else if (mon.gait === "zigzag") {
        const zig = altWave * (sprinting ? 7.5 : 6.2);
        offX = perpX * zig;
        offY = perpY * zig * 0.7;
        hop = stepWave * 2.2;
        tilt = altWave * 0.18;
      } else if (mon.gait === "crawl") {
        if (mon.dex === 265) {
          hop = 0;
          deform = { kind: "inch", phase: st.phase * 1.4, amp: 5.2 * moveAmt };
        } else {
          hop = stepWave * 0.9;
          tilt = altWave * 0.10;
        }
      } else if (mon.gait === "waddle") {
        hop = stepWave * (mon.dex === 280 || mon.dex === 293 ? 1.1 : 1.6);
        tilt = altWave * (mon.dex === 270 || mon.dex === 258 ? 0.16 : 0.12);
      } else {
        const leaper = mon.dex === 257 || mon.dex === 254;
        hop = stepWave * (sprinting ? (leaper ? 5.6 : 4.0) : (leaper ? 3.2 : 2.4));
        tilt = (dir === 2 ? 1 : -1) * stepWave * (sprinting ? 0.14 : 0.09);
        if (stepWave > 0.45) { stretchX = 1.06; stretchY = 0.96; }
      }

      const soft = mon.gait === "heavy_stomp" ? 0.45 : 0.55; // lively, but never a show
      hop *= soft; tilt *= 0.4; offX *= 0.32; offY *= 0.32; stretchX = 1 + (stretchX - 1) * 0.5; stretchY = 1 + (stretchY - 1) * 0.5; if (deform) deform = { ...deform, phase: deform.kind === "inch" ? deform.phase : deform.phase * 0.5, amp: deform.amp * 0.34, ...(lite ? { slices: deform.kind === "serpent" ? 8 : 6 } : {}) };
      if (isCheered) { hop += Math.abs(Math.sin(cheerQ * Math.PI * 2)) * 3; tilt = 0; }
      else if (acting) { hop += Math.abs(Math.sin(joy * Math.PI * 3)) * 2; }

      const x = st.x + offX, y = st.y + offY, carried = st.carry ?? 0;
      const lift = (st.carryLift ?? 0) * carried;
      const carrierIndex = carried > 0 ? carrierFor(s.team, i) : -1;
      const carrier = carrierIndex >= 0 ? s.mates[carrierIndex] : undefined;
      if (!inFrustum(view, x - sz - 10, y - sz - 18, sz * 2 + 20, sz * 2 + 26) && (!carrier || !inFrustum(view, carrier.x - sz - 10, carrier.y - sz - 18, sz * 2 + 20, sz * 2 + 26))) return;
      const surface = isWaterMon(mon) && inWater(Math.floor(st.x / TILE), Math.floor((st.y - 4) / TILE))
        ? surfaceAnchor(st.x, st.y, now, i) : null;
      const ride = carrier ? surfaceAnchor(carrier.x, carrier.y, now, carrierIndex) : null;
      list.push({
        y: ride ? carrier!.y + 1 : surface ? st.y - 1 : y - 1,
        draw: () => {
          if (ride && carried > 0) {
            const rx = x + (ride.x - x) * carried, ry = y + (ride.y - y) * carried;
            beast(g, art, m, dir, animFrame, snap(rx), snap(ry - lift), 1, false, stretchY, tilt, stretchX, deform);
            return;
          }
          if (surface) {
            waterRipple(g, snap(surface.x), snap(surface.y), ((now + i * 260) % 1300) / 1300, false);
            const swimFrame = PING_PONG[Math.floor(now / 260 + i) % 4];
            const line = snap(surface.y), bodyY = snap(surface.y + 3);
            for (const underwater of [false, true]) {
              g.save();
              g.beginPath();
              g.rect(surface.x - 50, underwater ? line : line - 80, 100, 80);
              g.clip();
              if (underwater) g.globalAlpha *= 0.45;
              beast(g, art, m, dir, swimFrame, snap(surface.x), bodyY, 1, false, stretchY, tilt, stretchX);
              g.restore();
            }
            return;
          }
          if (!sinks(x, y, sz)) shadow(g, snap(x), snap(y) - 2, Math.max(7, Math.round(shadeW - hop * 0.45)));
          if (mon.gait === "ghost_float") {
            levitateRing(g, snap(x), snap(y - 2), ((now + i * 310) % 900) / 900, Math.max(5, Math.round(sz * 0.28)));
          }
          wade(x, y, sz, now, () => beast(g, art, m, dir, animFrame, snap(x), snap(y - hop), 1, false, stretchY, tilt, stretchX, deform));
          if (mon.gait === "ghost_float" && Math.sin(now / 540 + i) > 0.84) {
            auraMote(g, snap(x + Math.sin(now / 260) * 5), snap(y - hop - 4), (now % 450) / 450, false);
          }
          if (inTall(Math.round((x - 8) / TILE), Math.round((y - 14) / TILE))) grass(g, art, Math.round((x - 8) / TILE), Math.round((y - 14) / TILE), 1, true);
          if (isCheered) {
            const bx = snap(x) - 7, by = snap(y - hop - bubbleOff);
            g.drawImage(art.tiles, ...at.heart, bx, by, 14, 13);
          }
        },
      });
    });
  };

  /** Direct overworld wild encounter & Pokémon Emerald Pokéball capture effects (no separate 1v1 fight scene). */
  const found = (w: Wild, now: number) => {
    const t = now - w.at, x = w.x * TILE + 8, y = w.y * TILE + 14;
    const mon = monsters[w.monster];
    const sz = overworldSize(mon.height);
    const shadeW = Math.max(9, Math.round(sz * 0.58));
    const look: Dir = w.dir === 2 ? 2 : 1;
    const from = me ? place(me) : { x, y };
    const idleFrame = Math.floor(now / 380) % 2;

    if (w.phase === "shock" || w.phase === "calm") {
      if (w.water) {
        // Bubbling water ripples where a wild Water Pokémon is about to surface!
        const pulse = (now % 420) / 420;
        waterRipple(g, x, y - 2, pulse, true);
        if (pulse < 0.5) waterSplash(g, x, y - 4, pulse * 2, false);
      } else {
        grass(g, art, w.x, w.y, Math.floor(now / 100) % 3);
      }
      return;
    }
    if (w.phase === "rise") {
      const q = clamp(t / 340, 0, 1);
      if (w.water) {
        waterRipple(g, x, y - 1, q, true);
        waterSplash(g, x, y - 4, q, true);
      } else {
        shadow(g, x, y - 2, Math.round(shadeW * q));
      }
      beast(g, art, w.monster, look, q < 0.6 ? 2 : 0, x, Math.round(y - Math.sin(q * Math.PI) * 13), 1, t < 110);
      if (mon.rarity >= 1) {
        const count = mon.rarity === 3 ? 5 : 3;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + q * 3;
          sparkStar(g, x + Math.cos(a) * (sz * 0.4 + q * 8), y - sz * 0.5 + Math.sin(a) * (sz * 0.3), i % 2 ? 1 : 2, true);
        }
      }
      return;
    }
    if (w.phase === "choose") {
      const floatY = mon.flies || w.water ? Math.round(Math.sin(now / 420) * 1.5) : 0;
      if (w.water) waterRipple(g, x, y - 1, (now % 1100) / 1100, false);
      else shadow(g, x, y - 2, shadeW);
      const body = () => beast(g, art, w.monster, look, idleFrame, x, y + floatY, 1); if (w.water) wade(x, y, sz, now, body); else body();
      if (inTall(w.x, w.y)) grass(g, art, w.x, w.y, 1, true);
      return;
    }
    if (w.phase === "throw") {
      const hoverX = x, hoverY = y - Math.max(18, Math.round(sz * 0.9 + 4));
      if (t < 440) {
        const q = t / 440;
        shadow(g, x, y - 2, shadeW);
        beast(g, art, w.monster, look, 0, x, y, 1);
        const sx = from.x + 8, sy = from.y + 4;
        const bx = sx + (hoverX - sx) * q;
        const by = sy + (hoverY - sy) * q - Math.sin(q * Math.PI) * 24;
        for (let i = 1; i <= 2; i++) {
          const pq = clamp(q - i * 0.08, 0, 1);
          g.fillStyle = GREY[4];
          g.globalAlpha = 0.6 - i * 0.2;
          g.fillRect(Math.round(sx + (hoverX - sx) * pq), Math.round(sy + (hoverY - sy) * pq - Math.sin(pq * Math.PI) * 24), 2, 2);
        }
        g.globalAlpha = 1;
        pokeball(g, art, Math.floor(t / 55) % 4, bx, by, 13);
      } else if (t < 800) {
        const q = (t - 440) / 360;
        const beamW = Math.round(Math.max(11, sz * 0.52) * (1 - q * 0.6));
        g.fillStyle = "#ececef";
        g.globalAlpha = 0.48 * (1 - q * 0.35);
        g.beginPath();
        g.moveTo(hoverX - 2, hoverY + 2);
        g.lineTo(hoverX + 2, hoverY + 2);
        g.lineTo(x + beamW, y);
        g.lineTo(x - beamW, y);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;

        const absorb = clamp((t - 490) / 280, 0, 1);
        if (absorb < 1) {
          shadow(g, x, y - 2, Math.round(shadeW * (1 - absorb)));
          beast(g, art, w.monster, look, 0, x, y - absorb * (y - hoverY - 2), Math.max(0.1, 1 - absorb * 0.9), true, 1 + absorb * 0.35);
        }
        pokeball(g, art, t < 500 ? 4 : 5, hoverX, hoverY, 14);
        if (t < 560) {
          const bq = (t - 440) / 120;
          g.strokeStyle = "#f4f4f5";
          g.lineWidth = 1;
          g.globalAlpha = 1 - bq;
          g.beginPath();
          g.arc(hoverX, hoverY + 1, 4 + bq * 12, 0, Math.PI * 2);
          g.stroke();
          g.globalAlpha = 1;
        }
      } else {
        pokeball(g, art, 8, hoverX, hoverY, 13);
        sparkStar(g, hoverX, hoverY, 2, true);
      }
      return;
    }
    if (w.phase === "drop") {
      const q = clamp(t / 500, 0, 1);
      const dropH = Math.max(15, Math.round(sz * 0.85));
      let h = 0;
      if (q < 0.45) { const u = q / 0.45; h = dropH * (1 - u * u); }
      else if (q < 0.74) { const u = (q - 0.45) / 0.29; h = Math.sin(u * Math.PI) * 7; }
      else { const u = (q - 0.74) / 0.26; h = Math.sin(u * Math.PI) * 2.5; }
      const groundY = y - 5;
      shadow(g, x, y - 1, Math.max(6, Math.round(11 - h * 0.2)));
      if (q >= 0.45 && q < 0.78) {
        const dq = (q - 0.45) / 0.33;
        if (w.water) {
          waterRipple(g, x, y - 1, dq, false);
          waterSplash(g, x, y - 3, dq, false);
        } else {
          dustCloud(g, x - 5 - dq * 4, y - 2, dq);
          dustCloud(g, x + 3 + dq * 4, y - 2, dq);
        }
      }
      pokeball(g, art, 0, x, groundY - h, 13);
      return;
    }
    if (w.phase === "shake") {
      const groundY = y - 5;
      const k = Math.floor((t - 320) / 720), q = ((t - 320) % 720) / 720;
      let ballFrame = 0, dx = 0, tickSide = 0;
      if (t >= 320 && k >= 0 && k < w.shakes) {
        if (q < 0.15) { ballFrame = 6; dx = -1.5; tickSide = -1; }
        else if (q < 0.25) { ballFrame = 0; dx = 0; }
        else if (q < 0.40) { ballFrame = 7; dx = 1.5; tickSide = 1; }
        else if (q < 0.48) { ballFrame = 8; dx = 0.5; }
      }
      shadow(g, x + dx, y - 1, 11);
      pokeball(g, art, ballFrame, x + dx, groundY, 13);
      if (tickSide !== 0) {
        const tx = Math.round(x + dx + tickSide * 9), ty = Math.round(groundY - 4);
        g.fillStyle = GREY[0];
        g.fillRect(tx, ty, 2, 1);
        g.fillRect(tx + tickSide, ty + 2, 2, 1);
        g.fillStyle = "#f4f4f5";
        g.fillRect(tx, ty - 1, 2, 1);
      }
      return;
    }
    if (w.phase === "won") {
      const groundY = y - 5;
      shadow(g, x, y - 1, 11);
      pokeball(g, art, t < 160 ? 8 : 9, x, groundY, 13);
      if (t >= 100 && t < 1300) {
        const sq = clamp((t - 100) / 1000, 0, 1);
        for (const a of [{ vx: -13, peak: 20, d: 0 }, { vx: 0, peak: 25, d: 0.08 }, { vx: 13, peak: 20, d: 0.16 }]) {
          const u = clamp((sq - a.d) / (1 - a.d), 0, 1);
          if (u <= 0 || u >= 1) continue;
          g.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
          sparkStar(g, x + a.vx * u, groundY - 4 - Math.sin(u * Math.PI) * a.peak + u * u * 5, u < 0.55 ? 2 : 1, true);
        }
        g.globalAlpha = 1;
      }
      return;
    }
    const groundY = y - 5;
    if (t < 200) {
      shadow(g, x, y - 1, 11);
      pokeball(g, art, t < 80 ? 4 : 5, x, groundY, 14);
      const rq = t / 200;
      g.strokeStyle = "#f4f4f5";
      g.lineWidth = 1.5;
      g.globalAlpha = 1 - rq;
      g.beginPath();
      g.arc(x, groundY, 4 + rq * 16, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    } else {
      const pop = clamp((t - 200) / 240, 0, 1);
      const gone = clamp((t - 780) / 720, 0, 1);
      if (gone < 1) {
        g.globalAlpha = 1 - gone;
        const away: Dir = w.dir === 2 ? 1 : 2;
        const fx = Math.round(x + (away === 1 ? -1 : 1) * gone * 44);
        const fy = Math.round(y - Math.abs(Math.sin(gone * 9)) * 6);
        beast(g, art, w.monster, gone > 0 ? away : look, Math.floor(now / 180) % 3, fx, fy, (0.25 + pop * 0.85) * 1.1, pop < 0.55);
        g.globalAlpha = 1;
        if (gone > 0.05 && gone < 0.55) {
          const lq = (gone - 0.05) / 0.5;
          if (w.water) {
            waterRipple(g, x, y - 1, lq, true);
            waterSplash(g, x, y - 4, lq, true);
          } else {
            grassLeaf(g, x - 4 - lq * 8, y - 6 - Math.sin(lq * Math.PI) * 7, false);
            grassLeaf(g, x + 4 + lq * 8, y - 5 - Math.sin(lq * Math.PI) * 6, true);
          }
        }
      }
    }
  };

  const lamps = things.filter((t) => t.art === "lamp" || t.art === "fire"), homes = things.filter((t) => panes[t.art]);
  let glow: Float32Array | null = null;
  const shine = (to: Float32Array, wide: number, high: number, x: number, y: number, r: number, s: number) => {
    const r2 = r * r, invR = 1 / r;
    const j0 = Math.max(0, Math.ceil(y - r)), j1 = Math.min(high, y + r);
    const i0 = Math.max(0, Math.ceil(x - r)), i1 = Math.min(wide, x + r);
    for (let j = j0; j < j1; j++) {
      const dy = j - y, dy2 = dy * dy, row = j * wide;
      for (let i = i0; i < i1; i++) {
        const dx = i - x, d2 = dx * dx + dy2;
        if (d2 < r2) to[row + i] += (1 - Math.sqrt(d2) * invR) * s;
      }
    }
  };
  const evening = (deep: number, view: Frustum, lite: boolean) => {
    const step = lite || !visitor ? 2 : 1;
    const rawW = Math.ceil(vw) + 1, rawH = Math.ceil(vh) + 1;
    const w = Math.ceil(rawW / step), h = Math.ceil(rawH / step);
    const ox = Math.floor(camX / step) * step, oy = Math.floor(camY / step) * step, wide = W * TILE, high = H * TILE;
    if (dark.width !== w || dark.height !== h || nightStep !== step) {
      dark.width = w; dark.height = h; nightStep = step;
      nearBuf = new Float32Array(w * h); skyImg = d.createImageData(w, h); nightKey = "";
    }
    if (!glow) { glow = new Float32Array(wide * high); for (const l of lamps) shine(glow, wide, high, l.x * TILE + 8, l.y * TILE + 2, 58, 1.5); for (const b of homes) shine(glow, wide, high, (b.x + b.w / 2) * TILE, (b.y + b.h) * TILE - 6, 58, 1); for (const l of worn.glow) shine(glow, wide, high, ...l); nightKey = ""; }
    if (!skyImg || nearBuf.length !== w * h) { nearBuf = new Float32Array(w * h); skyImg = d.createImageData(w, h); nightKey = ""; }
    // Collect only players whose 40px glow radius intersects the active frustum
    const lights: [number, number][] = [];
    let sig = `${ox},${oy},${step},${Math.round(deep * 100)}`;
    if (me) {
      const p = place(me), lx = p.x + 8, ly = p.y + 6;
      if (pointInFrustum(view, lx, ly, 44)) { lights.push([(lx - ox) / step, (ly - oy) / step]); sig += `|${Math.round(lx)},${Math.round(ly)}`; }
    }
    for (const s of others.values()) {
      const p = place(s), lx = p.x + 8, ly = p.y + 6;
      if (pointInFrustum(view, lx, ly, 44)) { lights.push([(lx - ox) / step, (ly - oy) / step]); sig += `|${Math.round(lx)},${Math.round(ly)}`; }
    }
    if (sig !== nightKey) {
      nearBuf.fill(0);
      for (const [lx, ly] of lights) shine(nearBuf, w, h, lx, ly, 40 / step, 0.95);
      const a = skyImg.data;
      const gMap = glow;
      for (let j = 0; j < h; j++) {
        const y = j * step + oy, yOk = y >= 0 && y < high, bRow = ((y >> (step - 1)) & 3) * 4, gRow = y * wide, nRow = j * w;
        for (let i = 0; i < w; i++) {
          const x = i * step + ox;
          const light = nearBuf[nRow + i] + (yOk && x >= 0 && x < wide ? gMap[gRow + x] : 0) + (BAYER[bRow + ((x >> (step - 1)) & 3)] - 0.5) * 0.12;
          a[(nRow + i) * 4 + 3] = deep * (light > 0.66 ? 0 : light > 0.44 ? 48 : light > 0.24 ? 96 : 140);
        }
      }
      d.putImageData(skyImg, 0, 0);
      nightKey = sig;
    }
    g.drawImage(dark, ox, oy, w * step, h * step);
    for (const b of homes) {
      const t = at[b.art], x = b.x * TILE + (b.w * TILE - t[2]) / 2, y = (b.y + b.h) * TILE - t[3];
      if (!inFrustum(view, x, y, t[2], t[3])) continue;
      for (const [px, py, pw, ph] of panes[b.art]) g.drawImage(art.tiles, t[0] + px, t[1] + py, pw, ph, x + px, y + py, pw, ph);
    }
  };

  let seenAt = 0; // when the last picture was drawn
  let drawn = 0; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let boxes: number[][] = []; // the speech drawn in this frame, so two people side by side stay readable
  /** How far a bubble has come out: its size and how solid it is. Null when there is nothing to show. */
  const popping = (s: Someone, line: string, now: number) => {
    if (line && (!s.puff || s.puff.gone || s.puff.text !== line)) s.puff = { text: line, at: now, gone: 0 };
    if (!line && s.puff && !s.puff.gone) s.puff.gone = now;
    if (s.puff?.gone && now - s.puff.gone >= POP_OUT) s.puff = undefined;
    if (!s.puff) return null;
    const out = s.puff.gone ? (now - s.puff.gone) / POP_OUT : 0, q = (now - s.puff.at) / POP_IN;
    return calm ? { size: 1, solid: 1 } : { size: (0.4 + 0.6 * spring(q)) * (1 - 0.45 * out * out), solid: clamp(q * 2.4, 0, 1) * (1 - out * out) };
  };
  const words = (text: string, x: number, y: number, box: boolean, pop = { size: 1, solid: 1 }) => {
    const px = Math.max(1, Math.round(scale / 2)), dpr = canvas.width / Math.max(1, canvas.clientWidth), size = Math.round((box ? 13 : 11) * dpr);
    g.font = `${size}px ${currentLook().font}`; g.textAlign = "center"; g.textBaseline = "middle";
    if (!box) { g.lineWidth = 3 * dpr; g.lineJoin = "round"; g.strokeStyle = "rgb(12 12 15 / .8)"; g.strokeText(text, x, y); g.fillStyle = "#f1f1f3"; g.fillText(text, x, y); return; }
    const lines: string[] = []; let row = "";
    const most = 170 * dpr, wide = (t: string) => g.measureText(t).width;
    for (const word of text.split(" ")) {
      const next = row ? `${row} ${word}` : word; if (wide(next) <= most) { row = next; continue; }
      if (row) lines.push(row); row = "";
      for (const k of word) { if (row && wide(row + k) > most) { lines.push(row); row = ""; } row += k; } // a word too long for one line is broken up
    }
    lines.push(row); if (lines.length > 3) { lines.length = 3; lines[2] += "…"; }
    const lh = Math.round(size * 1.35), w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 14 * dpr, h = lh * lines.length + 8 * dpr, l = Math.round(clamp(x - w / 2, 4 * px, canvas.width - w - 4 * px)), t = boxes.reduce((up, [bl, bt, bw, bh]) => (l < bl + bw + 3 * px && l + w + 3 * px > bl && up < bt + bh + 4 * px && up + h + 4 * px > bt ? bt - h - 5 * px : up), Math.round(y - h - 4 * px));
    if (pop.solid > 0.5) boxes.push([l, t, w, h]);
    // corners in two steps and a stepped tail, like the bubbles in the chat
    const tip = Math.round(clamp(x, l + 6 * px, l + w - 6 * px)), step = (o: number) => { g.fillRect(l - o, t + 2 * px, w + 2 * o, h - 4 * px); g.fillRect(l + px - o, t + px, w - 2 * px + 2 * o, h - 2 * px); g.fillRect(l + 2 * px - o, t - o, w - 4 * px + 2 * o, h + 2 * o); g.fillRect(tip - 3 * px - o, t + h - px, 6 * px + 2 * o, px + o); g.fillRect(tip - 2 * px - o, t + h, 4 * px + 2 * o, px + o); g.fillRect(tip - px - o, t + h + px, 2 * px + 2 * o, px + o); };
    // it grows out of the tip of its tail, and goes back into it
    const foot = t + h + 2 * px; g.globalAlpha = pop.solid; g.setTransform(pop.size, 0, 0, pop.size, tip * (1 - pop.size), foot * (1 - pop.size));
    g.fillStyle = GREY[0]; step(px); g.fillStyle = "#f1f1f3"; step(0);
    g.fillStyle = GREY[0]; lines.forEach((s, i) => g.fillText(s, l + w / 2, t + 4 * dpr + lh * (i + 0.5)));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  };

  const load: [string, number, number][] = [["carton0", 4, 8], ["carton1", 22, 6], ["tarp", 43, 3], ["carton2", 104, 7], ["carton1", 4, 25], ["carton2", 4, 42], ["carton0", 22, 48], ["carton1", 4, 59], ["carton0", 88, 76], ["carton2", 4, 76], ["carton1", 23, 77], ["carton2", 42, 80]];
  const cab = { z: 0, x: 0, y: 0 }; let under = 0, truckWidth = 0; // the truck's size and place on the picture
  const truck = (now: number) => {
    const t = now - sceneAt, out = leaving ? now - leaving : 0, bump = !out && (Math.sin(now / 97) > 0.82 || Math.sin(now / 61) > 0.93) ? 1 : 0, dt = Math.min(80, now - (drawn || now)); drawn = now;
    // On a phone, keep the truck near the top while the form and keyboard
    // occupy the space below it. Larger screens have room for a bigger scene.
    const typing = Boolean(canvas.closest("dialog[data-keyboard]"));
    const free = Math.max(canvas.height * 0.3, canvas.height - (under || canvas.clientHeight * 0.42) * sharp);
    const fill = canvas.clientWidth >= 500 ? 1.02 : 0.88;
    const big = Math.max(1, Math.min(Math.floor(canvas.width / 146), Math.floor((free * fill) / 118)));
    const width = Math.round(138 * big / sharp);
    if (width !== truckWidth) {
      truckWidth = width;
      canvas.parentElement?.style.setProperty("--truck-width", `${width}px`);
    }
    const top = typing && cab.z ? Math.min(cab.y, free - 108 * big) : free / 2 - 51 * big;
    const to = { z: big, x: Math.round(canvas.width / 2 - 64 * big), y: Math.round(Math.max(6 * big, top)) };
    if (!cab.z || calm) Object.assign(cab, calm ? to : { z: big * 0.9, x: canvas.width / 2 - 57.6 * big, y: to.y + 9 * big });
    const near = Math.abs(to.z - cab.z) < 0.004 && Math.abs(to.y - cab.y) < 0.5, k = near ? 1 : 1 - Math.exp(-dt / 120); cab.z += (to.z - cab.z) * k; cab.x += (to.x - cab.x) * k; cab.y += (to.y - cab.y) * k;
    const z = cab.z, L = 0, T = 0, open = clamp((out - 250) / 700, 0, 1), room = [cab.x - 5 * z, cab.y + (bump - 5) * z, 138 * z, 112 * z] as const;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(z, 0, 0, z, cab.x, cab.y + bump * z);
    g.fillStyle = GREY[2]; g.fillRect(L - 5, T - 5, 138, 112); g.fillStyle = GREY[0]; g.fillRect(L - 4, T - 4, 136, 110); g.fillStyle = GREY[1]; g.fillRect(L - 3, T - 3, 134, 108);
    for (let x = 0; x < 128; x += 8) { g.fillStyle = GREY[2]; g.fillRect(L + x, T - 3, 2, 17); g.fillStyle = GREY[0]; g.fillRect(L + x + 7, T - 3, 1, 17); }
    g.fillStyle = GREY[0]; g.fillRect(L, T + 13, 128, 1);
    for (let y = 14; y < 102; y += 6) { g.fillStyle = GREY[3]; g.fillRect(L, T + y, 128, 6); g.fillStyle = GREY[2]; g.fillRect(L, T + y + 5, 128, 1); for (let x = (y * 3) % 4; x < 128; x += 4) g.fillRect(L + x, T + y + 2, 1, 1); g.fillStyle = GREY[1]; g.fillRect(L + ((y * 23) % 118) + 4, T + y, 1, 5); }
    g.fillStyle = GREY[0]; g.fillRect(L + 126, T + 34, 7, 44); g.fillStyle = GREY[4]; const up = Math.round(42 * open); g.fillRect(L + 127, T + 77 - up, 6, up);
    if (open) { g.fillStyle = GREY[4]; for (let y = 0; y < 62; y++) for (let x = 0; x < 70; x++) if (Math.abs(y - 31) < 21 + (70 - x) * 0.14 && BAYER[((T + y) & 3) * 4 + ((L + x) & 3)] < open * (0.1 + (x / 70) * 0.7)) g.fillRect(L + 57 + x, T + 25 + y, 1, 1); }
    const go = clamp((out - 1000) / 900, 0, 1), x = L + 60 + Math.round(go * 58), y = T + 48, beat = Math.floor(now / 150) % 4, hello = clamp((now - changed) / 260, 0, 1);
    for (const [k, bx, by] of load) { const a = at[k]; g.drawImage(art.tiles, ...a, L + bx, T + by - (bump && bx % 4 === 2 ? 1 : 0), a[2], a[3]); }
    if (me) {
      shadow(g, x + 8, y + 14, 13); person(g, art, me.face, out > 500 ? 2 : 0, go > 0 && go < 1 ? [0, 1, 2, 1][beat] : 1, x, y - Math.round(Math.sin(hello * Math.PI) * 5));
      if (out > 260 && out < 1000) g.drawImage(art.tiles, ...at.alert, x + 1, y - 20, 14, 13);
    }
    dots(...room);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!roomEdge || (near && roomEdge.width !== 138 * big)) roomEdge = melt(138 * big, 112 * big, 26 * sharp, 16 * sharp);
    g.globalCompositeOperation = "destination-out"; g.drawImage(roomEdge, ...room); g.globalCompositeOperation = "source-over";
    if (me?.name && !out) words(me.name, cab.x + (x + 8) * z, cab.y + (y - 14) * z, false);
    const paper = currentLook().bg;
    if (t < 650) { g.globalAlpha = 1 - smooth(t / 650); g.fillStyle = paper; g.fillRect(0, 0, canvas.width, canvas.height); }
    if (out > 1650) { g.globalAlpha = smooth((out - 1650) / 600); g.fillStyle = paper; g.fillRect(0, 0, canvas.width, canvas.height); }
    g.globalAlpha = 1;
    if (out > 2300) { scene = "town"; sceneAt = now; idleSince = now; if (me) { Object.assign(me, born("me", me.name, me.face, ARRIVE[0], ARRIVE[1]), { team: save.team }); arrive = 2; } hooks.scene?.("town"); }
  };

  const BEYOND = 44; // how far the camera may look past the borders of the map, so whoever stands there is not in the fade
  // Starts at [19.5, 20.6] (Mark's house & moving truck) to match the static preview WebP seamlessly.
  const tour: Spot[] = [[19.5, 20.6], [29, 25], [38, 31], [47, 34], [37, 38], [22, 38], [17, 32], [11, 24], [28, 8], [45, 11], [36, 19]];
  const draw_ = (now: number) => {
    const look = currentLook(); g.imageSmoothingEnabled = false;
    if (scene === "truck") return truck(now);
    let fx: number, fy: number;
    if (me) { const p = place(me); fx = p.x + 8; fy = p.y + 2 + dip; }
    else { const k = (tourTime / 9000) % tour.length, i = Math.floor(k), q = clamp((k - i - 0.2) / 0.8, 0, 1), e = q * q * (3 - 2 * q), a = tour[i], b = tour[(i + 1) % tour.length]; fx = (a[0] + (b[0] - a[0]) * e) * TILE; fy = (a[1] + (b[1] - a[1]) * e) * TILE; }
    camX = vw > W * TILE ? snap((W * TILE - vw) / 2) : clamp(snap(fx) - snap(vw / 2), -BEYOND, snap(W * TILE - vw) + BEYOND); camY = vh > H * TILE ? snap((H * TILE - vh) / 2) : clamp(snap(fy) - snap(vh / 2), 0, snap(H * TILE - vh));
    const view: Frustum = { x: camX, y: camY, w: vw, h: vh };
    const lite = budget.lite;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = GREY[1]; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, -Math.round(camX * scale), -Math.round(camY * scale));
    const sees = (x: number, y: number, w: number, h: number) => inFrustum(view, x, y, w, h);
    const sx = Math.max(0, Math.floor(camX)), sy = Math.max(0, Math.floor(camY)), sw = Math.min(W * TILE - sx, Math.ceil(camX + vw) + 2 - sx), sh = Math.min(H * TILE - sy, Math.ceil(vh) + 2);
    if (look.day !== today || look.snowmen !== snowmen) {
      if (snowmen && !look.snowmen) for (const [, x, y] of SNOW) for (let i = -2; i < 3; i++) dusts.push({ x: x * TILE + 8 + i * 5, y: (y + 1) * TILE - (i & 1) * 9, dx: i * 3, dy: -3, at: now + Math.abs(i) * 40 }); // it is midnight, and they are off
      today = look.day; snowmen = look.snowmen; worn = outfit(art, today, snowmen); glow = null; nightKey = "";
    }
    g.drawImage(worn.ground, sx, sy, sw, sh, sx, sy, sw, sh); shore.draw(g, now, view, lite); life.under(g, view);
    const caveX = (CAVE[0] + 1) * TILE, caveY = hill(caveX) - 12;
    if (sees(caveX - 8, caveY, 16, 4) && (!me || (me.t === 1 && held === null && !goal))) {
      const blink = now % 5600;
      if (blink > 1100 && blink < 4200 || blink > 4380 && blink < 5200) {
        g.fillStyle = "#b6a9a0";
        g.fillRect(caveX - 6, caveY, 3, 2); g.fillRect(caveX + 3, caveY, 3, 2);
        g.fillStyle = "#6c5550"; g.fillRect(caveX - 4, caveY + 1, 1, 1); g.fillRect(caveX + 3, caveY + 1, 1, 1);
      }
    }
    const ty0 = Math.max(0, Math.floor(camY / TILE)), ty1 = Math.min(H - 1, Math.floor((camY + vh) / TILE));
    const tx0 = Math.max(0, Math.floor(camX / TILE)), tx1 = Math.min(W - 1, Math.floor((camX + vw) / TILE));
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      if (inTall(x, y)) grass(g, art, x, y, wind(x, y, now));
      else if (inShore(x, y) && Math.sin(now / 850 + x * 1.3 + y * 2.1) > 0.65) {
        // Gentle animated shimmer glints along the walkable water shore
        g.fillStyle = "rgb(236 236 239 / .55)";
        g.fillRect(x * TILE + 3 + ((x * 5 + y * 3) % 6), y * TILE + 6 + ((x + y * 4) % 6), 5, 1);
      }
    }
    flowerGrid.query(view, visibleFlowers);
    for (const [x, y, k] of visibleFlowers) g.drawImage(art.tiles, at.flower[0] + (Math.floor(now / 260 + x) % 5) * 16, at.flower[1] + k * 16, 16, 16, x * TILE, y * TILE, 16, 16);
    // the hidden Pokéballs, half covered by a tuft of their own
    for (const i of hidden) { const [x, y] = BALL_SPOTS[i]; if (!sees(x * TILE, y * TILE, 16, 16)) continue;
      if (inShore(x, y)) { waterRipple(g, x * TILE + 8, y * TILE + 11, ((now + i * 91) % 1600) / 1600, false); g.save(); g.beginPath(); g.rect(x * TILE, y * TILE, TILE, 9); g.clip(); pokeball(g, art, 0, x * TILE + 8, y * TILE + 9, 11); g.restore(); }
      else { shadow(g, x * TILE + 8, y * TILE + 13, 11); pokeball(g, art, 0, x * TILE + 8, y * TILE + 7, 11); grass(g, art, x, y, wind(x, y, now), true); }
    }
    lilyGrid.query(view, visibleLilies, 12);
    for (const [i, x, y] of visibleLilies) if (Math.sin(now / 1400 + i * 2) > 0.7) { g.fillStyle = "rgb(240 240 244 / .5)"; g.fillRect(x * TILE - 9, y * TILE + 3, 7, 1); g.fillRect(x * TILE - 5, y * TILE + 5, 4, 1); }

    // Expanding pixel water ripple rings when wading through the shallow shoreline (zero-alloc compact + frustum-culled)
    compactInPlace(ripples, (r) => now - r.at < 520);
    for (const r of ripples) {
      const q = (now - r.at) / 520;
      if (q < 0 || !pointInFrustum(view, r.x, r.y, 20)) continue;
      waterRipple(g, r.x, r.y, q, false);
      if (r.splash) waterSplash(g, r.x, r.y - 2, q, false);
    }

    compactInPlace(dusts, (p) => now - p.at < 320);
    for (const p of dusts) {
      const q = (now - p.at) / 320;
      if (q < 0) continue;
      const px = p.x + p.dx * q, py = p.y + p.dy * q;
      if (!pointInFrustum(view, px, py, 10)) continue;
      dustCloud(g, px, py, q);
    }

    compactInPlace(motes, (m) => now - m.at < 360);
    for (const m of motes) {
      const q = (now - m.at) / 360;
      if (q < 0 || !pointInFrustum(view, m.x, m.y, 12)) continue;
      auraMote(g, m.x, m.y, q, m.bolt);
    }

    compactInPlace(flaps, (f) => now - f.at < 340);
    for (const f of flaps) {
      const q = (now - f.at) / 340;
      if (q < 0 || !pointInFrustum(view, f.x, f.y, 18)) continue;
      flapPuff(g, f.x, f.y, q, f.span);
    }

    marker.draw(g, now);
    ambient.draw(g, now, (x, y) => sees(x - 16, y - 30, 32, 32));
    renderList.length = 0;
    const list = renderList;
    standingGrid.query(view, visibleStanding);
    for (const t of visibleStanding) {
      const a = t.a, x = t.drawX, y = t.drawY;
      const lean = t.isTree ? gust(t.x / TILE, t.y / TILE, now) : 0, crown = a[3] - 10;
      list.push({ y: t.y - 2, draw: () => {
        if (!lean) { g.drawImage(worn.tiles, a[0] + (t.isFountain ? (Math.floor(now / 170) % 3) * 48 : 0), a[1], a[2], a[3], x, y, a[2], a[3]); return; }
        g.drawImage(worn.tiles, a[0], a[1] + crown, a[2], 10, x, y + crown, a[2], 10); g.drawImage(worn.tiles, a[0], a[1], a[2], crown, x + lean, y, a[2], crown);
      } });
    }
    for (const p of worn.props) if (sees(p.x - p.w, p.y - p.h, p.w * 2, p.h + 4)) list.push({ y: p.y, draw: () => p.draw(g, now) });
    const everyone: Someone[] = [...locals.filter((l) => !l.inside || now - l.inside < DOORWAY), ...others.values(), ...(me ? [me] : [])];
    for (const s of everyone) {
      const p = place(s);
      if (sees(p.x - 24, p.y - 36, 64, 64)) {
        list.push({ y: p.y + 16 + (s === me ? 0.5 : 0), draw: () => { const l = s as Partial<Local>, seen = s.left ? clamp(1 - (now - s.left) / COME, 0, 1) : s.met ? clamp((now - s.met) / COME, 0, 1) : l.inside ? 1 - (now - l.inside) / DOORWAY : l.came ? clamp((now - l.came) / DOORWAY, 0, 1) : 1; stand(s, now, seen); } });
      }
      if (s.team.length && sees(p.x - 160, p.y - 160, 336, 336)) mates(s, now, list, view, lite);
    }
    if (wild) { const w = wild; list.push({ y: w.y * TILE + 15.8, draw: () => found(w, now) }); }
    for (const l of farewell.now(now)) {
      const lMon = monsters[l.monster], sz = overworldSize(lMon.height, lMon.dex);
      if (!sees(l.x - sz, l.y - l.high - sz - 8, sz * 2, sz * 2 + 16)) continue;
      list.push({ y: l.y, draw: () => {
        const body = () => beast(g, art, l.monster, l.dir, l.frame, snap(l.x), snap(l.y - l.high), 1);
        g.globalAlpha = l.alpha; if (l.flies || !sinks(l.x, l.y, sz)) shadow(g, snap(l.x), snap(l.y) - 2, Math.max(7, Math.round(sz * 0.56 - l.high * 0.1))); if (l.flies) body(); else wade(l.x, l.y, sz, now, body); g.globalAlpha = 1;
      } });
    }
    list.push(...life.among(g, now, view, look.night, everyone.map((s) => { const p = place(s); return [p.x + 8, p.y + 14] as const; }), today));
    list.sort((a, b) => a.y - b.y); for (const i of list) i.draw();
    const mine = me && place(me); worn.over(g, now, mine && [mine.x + 8, mine.y + 14], view); life.above(g, now, view, look.night, today, lite);

    compactInPlace(puffs, (p) => now - p.at < 460);
    for (const p of puffs) {
      const q = (now - p.at) / 460;
      const cx = p.x * TILE + 7, cy = p.y * TILE + 9;
      if (q < 0 || !pointInFrustum(view, cx, cy, 18)) continue;
      g.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
      grassLeaf(g, cx - 2 - q * 7, cy - Math.sin(q * Math.PI) * 8 + q * 2, false);
      grassLeaf(g, cx + 2 + q * 7, cy - Math.sin(q * Math.PI) * 7 + q * 3, true);
      if ((p.seed & 1) === 0) grassLeaf(g, cx + Math.sin(q * 5) * 3, cy - 2 - Math.sin(q * Math.PI) * 10, q > 0.5);
      g.globalAlpha = 1;
    }

    if (look.dim && look.night < 1) { g.fillStyle = `rgb(12 12 15 / ${0.22 * (1 - look.night)})`; g.fillRect(camX, camY, vw, vh); }
    if (look.night) evening(look.night, view, lite);
    else { const ox = Math.floor(now / 90) % CLOUDS, oy = Math.floor(now / 260) % CLOUDS; for (let y = Math.floor((camY - oy) / CLOUDS) * CLOUDS + oy; y < camY + vh; y += CLOUDS) for (let x = Math.floor((camX - ox) / CLOUDS) * CLOUDS + ox; x < camX + vw; x += CLOUDS) g.drawImage(art.clouds, x, y); }
    worn.lit(g, now, look.night, view); life.after(g, now, view, look.night, today, look.shells);

    for (const i of hidden) { const [x, y] = BALL_SPOTS[i], sx0 = x * TILE + 11, sy0 = y * TILE + 4; if (!pointInFrustum(view, sx0, sy0, 8)) continue; const q = (now / 2600 + i * 0.37) % 1; if (q < 0.16) sparkStar(g, sx0, sy0, q < 0.05 || q > 0.11 ? 1 : 2); }
    compactInPlace(gains, (p) => now - p.at < 760);
    for (const p of gains) { const q = (now - p.at) / 760, up = Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.5) * 22; if (!pointInFrustum(view, p.x, p.y - 8 - up, 28)) continue; g.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; pokeball(g, art, Math.floor(q * 12) % 4, p.x, p.y - 8 - up, 13); for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2) + 0.8, r = 6 + q * 12; sparkStar(g, p.x + Math.cos(a) * r, p.y - 8 - up + Math.sin(a) * r, q < 0.5 ? 2 : 1); } g.globalAlpha = 1; }
    if (evolution && me && now - evolution.at < 2100) {
      const pos = mateSpots(me, now).find((m) => m.slot === evolution!.slot);
      if (pos && pointInFrustum(view, pos.x, pos.y - 17, 36)) for (let i = 0; i < 12; i++) {
        const q = (now - evolution.at) / 2100, a = i * Math.PI / 6 + q * Math.PI * 3;
        const radius = 5 + 23 * Math.sin(q * Math.PI);
        sparkStar(g, pos.x + Math.cos(a) * radius, pos.y - 17 + Math.sin(a) * radius, q < 0.55 ? 2 : 1);
      }
    }

    for (const s of everyone) {
      const p = place(s);
      if (!sees(p.x - 28, p.y - 48, 72, 72)) continue;
      const q = (now - s.act) / ACT, a = doing(s), shock = now - s.alert, x = Math.round(p.x + 1), y = Math.round(p.y - head(s) - 10);
      if (q >= 0 && q < 1 && a) flyBits(g, a.bit, a.path, q, p.x + 8, p.y, s.dir === 1 ? 1 : s.dir === 2 ? 2 : s.lookX, art);
      if (shock >= 0 && shock < 1250) {
        const bounce = shock < 180 ? Math.round(Math.sin((shock / 180) * Math.PI) * 5) : 0, k = shock < 140 ? spring(shock / 140) : shock > 1090 ? 1 - ((shock - 1090) / 160) ** 2 : 1;
        g.drawImage(art.tiles, ...(s.cat === undefined ? at.alert : at.heart), x + 7 - 7 * k, y + 13 - 13 * k - bounce, 14 * k, 13 * k);
      }
    }

    if (me && !lite) { const p = place(me); lens.draw(g, now, { ...view, scale }, look.night, today, Boolean(wild) || reading, [p.x + 8, p.y + 14], now - seenAt); }
    seenAt = now;
    if (!lite) dots(0, 0, canvas.width, canvas.height);
    horizon();
    if (edge) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(edge, 0, 0); g.globalCompositeOperation = "source-over"; }

    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    // a busy chat never covers the town: only the newest few are shown at once
    const speaking = new Set(everyone.filter((s) => s.say && now - s.say.at < SAY).sort((a, b) => b.say!.at - a.say!.at).slice(0, ALOUD));
    boxes = [];
    if (me) for (const s of everyone) {
      const p = place(s), x = (p.x + 8 - camX) * scale, y = (p.y - head(s) - camY) * scale, q = now - s.act, a = doing(s), shock = now - s.alert < 1250;
      if (x < -80 || y < -40 || x > canvas.width + 80 || y > canvas.height + 80) continue;
      const line = speaking.has(s) ? s.say!.text : q >= 0 && q < ACT + 500 && a ? a.say : "", pop = popping(s, shock ? "" : line, now);
      const close = !s.passing || Math.abs(s.x - me.x) + Math.abs(s.y - me.y) < 4; // passers-by only show their name when you are near
      s.tag = clamp((s.tag ?? 0) + ((!pop && !shock && s !== me && !wild && close && !s.left ? 1 : -1) * Math.min(80, now - drawn)) / NAME_FADE, 0, 1);
      if (s.tag) { g.globalAlpha = kept(x, y) * s.tag; words(s.name, x, y - 7 * dpr, false); g.globalAlpha = 1; }
      if (pop) words(s.puff!.text, x, y - 4 * dpr, true, pop);
    }
    for (const offer of ambient.offers(now)) {
      const x = (offer.x - camX) * scale, y = (offer.y - camY) * scale;
      if (x >= 0 && x <= canvas.width && y >= 0 && y <= canvas.height) words(`${offer.name}: take me?`, x, y - 12 * (canvas.width / Math.max(1, canvas.clientWidth)), true);
    }
    // A distant visitor's new message points toward their place in the town.
    if (me) for (const s of [...others.values()].filter((p) => p.say && now - p.say.at < SAY).sort((a, b) => b.say!.at - a.say!.at).slice(0, 2)) {
      const p = place(s), x = (p.x + 8 - camX) * scale, y = (p.y - head(s) - camY) * scale;
      if (x >= 0 && x <= canvas.width && y >= 0 && y <= canvas.height) continue;
      const dpr = canvas.width / Math.max(1, canvas.clientWidth);
      const arrow = Math.abs(x - canvas.width / 2) > Math.abs(y - canvas.height / 2) ? (x < 0 ? "←" : "→") : (y < 0 ? "↑" : "↓");
      words(`${arrow} ${s.name}: ${s.say!.text}`, clamp(x, 100 * dpr, canvas.width - 100 * dpr), clamp(y, 90 * dpr, canvas.height - 20 * dpr), true);
    }
    drawn = now;
    const fade = 1 - (now - sceneAt) / 900; if (fade > 0 && visitor) { g.globalAlpha = smooth(fade); g.fillStyle = look.bg; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }
  };

  const tick = (now: number) => {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden || inBattle || paused) { last = now; return; }
    const rawDt = now - (last || now);
    const dt = Math.min(80, rawDt); last = now;
    if (!visitor) tourTime += dt;
    else budget.sample(rawDt);
    if (scene === "town") {
      steer(dt, now); hunt(now); tickSocial(now); ambient.update(me, now);
      const room = wild && wild.phase !== "shock" ? 24 : 0;
      dip += (room - dip) * (1 - Math.exp(-dt / 170));
      if (Math.abs(room - dip) < 0.1) dip = room;
      for (const l of locals) wander(l, dt, now);
      if (now - relieved > 900 && !reading) { relieved = now; relieve(); }
      for (const s of others.values()) { if (s.left && now - s.left > COME) { others.delete(s.id); continue; } follow(s, dt, now); followMates(s, dt, now); }
      if (me) followMates(me, dt, now);
    }
    draw_(now);
  };
  const sendOff = (m: number, from: { x: number; y: number }, who: Someone | null) => { const mon = monsters[m]; if (!mon) return; const p = who ? place(who) : { x: from.x - 24, y: from.y }; farewell.send(m, { x: from.x, y: from.y }, { x: p.x + 8, y: p.y + 14 }, mon.flies, isWaterMon(mon), performance.now()); };
  resize(); frame = requestAnimationFrame(tick);

  return {
    resize: (across?: number) => { resize(across); if (last && !stopped) draw_(performance.now()); }, // drawn at once, so there is never an empty frame
    /** How many pixels at the foot of the picture the form in the truck covers. The truck stays in what is left. */
    under: (px: number) => { under = px; },
    battle(active: boolean) {
      inBattle = active;
      if (active) { goal = null; held = null; run = false; if (me) me.queue = []; }
    },
    pause(active: boolean) {
      if (paused === active) return;
      paused = active;
      if (paused) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!stopped && !frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    },
    stop: () => { stopped = true; cancelAnimationFrame(frame); ambient.stop(); if (scene === "town" && !arrive) store(); },
    press: (dir: Dir | null) => { held = dir; if (dir !== null) startleSocial(performance.now()); },
    run: (on: boolean) => { run = on; },
    act: () => act(),
    done: () => { reading = false; idleSince = performance.now(); },
    cheer(slot: number) { cheered = { slot, at: performance.now() }; idleSince = performance.now(); },
    refillBalls() {
      if (!me) return;
      save.balls = BALLS;
      me.act = performance.now();
      store();
    },
    ballSpots(spots: number[]) { hidden = spots.filter((i) => Number.isInteger(i) && BALL_SPOTS[i] && !pendingBalls.has(i)); },
    tap(clientX: number, clientY: number) {
      if (!me || busy()) return;
      const now = performance.now();
      const b = canvas.getBoundingClientRect();
      const wx = ((clientX - b.left) / b.width) * vw + camX;
      const wy = ((clientY - b.top) / b.height) * vh + camY;
      if (inviteAmbient(wx, wy, now)) return;
      const partner = mateSpots(me, now).find((m) => {
        const mon = monsters[me.team[m.slot]];
      const sz = overworldSize(mon.height, mon.dex);
        return Math.hypot(wx - m.x, wy - (m.y - sz * 0.45)) < Math.max(13, sz * 0.52);
      });
      if (partner && hooks.pet) {
        me.dir = towards(me.x, me.y, partner.tileX, partner.tileY);
        if (me.dir === 1 || me.dir === 2) me.lookX = me.dir;
        cheered = { slot: partner.slot, at: now };
        idleSince = now;
        hooks.pet(partner.slot);
        return;
      }
      startleSocial(now);
      const x = Math.floor(wx / TILE), y = Math.floor(wy / TILE);
      // a fingertip is wider than a person or a sign, so whatever stands closest to it is meant
      const aimed = locals.filter((l) => !l.inside).map((l) => { const p = place(l); return { l, d: Math.hypot(wx - p.x - 8, (wy - p.y - 4) * 0.8) }; }).filter((o) => o.d < 15).sort((a, b) => a.d - b.d)[0];
      const who = locals.find((l) => !l.inside && l.x === x && (l.y === y || l.y === y + 1)) ?? aimed?.l;
      const sign = who || readable.has(`${x},${y}`) ? undefined : [...readable.keys()].map((k) => k.split(",").map(Number) as Spot).map((s) => ({ s, d: Math.hypot(wx - s[0] * TILE - 8, wy - s[1] * TILE - 6) })).filter((o) => o.d < 15).sort((a, b) => a.d - b.d)[0]?.s;
      if (who) who.rest = Math.max(who.rest, 9000); // they wait for you
      const to: Spot = who ? [who.x, who.y] : sign ?? [x, y];
      if (to[0] === me.x && (to[1] === me.y || (!who && !sign && to[1] === me.y - 1 && wy > me.y * TILE - 9))) { act(); return; }
      goal = to; me.queue = route([me.x, me.y], to, taken);
      if (!me.queue.length && Math.abs(to[0] - me.x) + Math.abs(to[1] - me.y) > 1) { // out of reach: go as near as possible
        const near: Spot[] = []; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (!taken(to[0] + i, to[1] + j)) near.push([to[0] + i, to[1] + j]);
        near.sort((a, b) => Math.hypot(a[0] - to[0], a[1] - to[1]) - Math.hypot(b[0] - to[0], b[1] - to[1]));
        for (const spot of near.slice(0, 24)) { const way = route([me.x, me.y], spot, taken); if (way.length) { goal = spot; me.queue = way; break; } }
      }
      if (me.queue.length) marker.drop(...(who ? goal : me.queue[me.queue.length - 1]), now);
    },
    leaveTruck(name: string, face: number) { if (me && scene === "truck" && !leaving) { me.name = name; me.face = face; relieve(); leaving = performance.now(); } },
    become(name: string, face: number) { if (me) { if (me.face !== face) changed = performance.now(); me.name = name; me.face = face; } },
    throwBall() {
      if (!wild || wild.phase !== "choose" || save.balls < 1) return;
      save.balls--; wild.win = Math.random() < captureOdds(wild.monster, save.sightings, save.luck); wild.shakes = wild.win ? 3 : Math.floor(Math.random() * 3);
      phase("throw", performance.now());
      store(); hooks.meet?.({ monster: wild.monster, phase: "throw", shakes: 0 });
    },
    leave() { if (wild?.phase === "choose") { sendOff(wild.monster, { x: wild.x * TILE + 8, y: wild.y * TILE + 14 }, me); wild = null; hooks.meet?.(null); idleSince = performance.now(); store(); } },
    holdParty(active: boolean) {
      choosingGift = active;
      if (active && me) { goal = null; held = null; run = false; me.queue = []; }
    },
    giftPartner(slot: number) {
      if (!me || wild || inBattle || (surfTile(me.x, me.y) && canSurf(save.team) && !canSurf(save.team.filter((_, i) => i !== slot)))) return null;
      store(); // Include any steps since the last periodic save.
      return partnerAt(save, slot, save.growth[slot]);
    },
    deliver(gift: Gift, you: string): string | null {
      if (save.lastGift === gift.id) return null;
      if (!me || wild) return "Finish your encounter to receive your gift.";
      const next = deliveredParty(save, gift, you);
      if (!next) return gift.to === you ? "Make room in your party to receive your gift." : "Your party changed. Reopen town to retry the gift.";
      if (surfTile(me.x, me.y) && canSurf(save.team) && !canSurf(next.team)) return "Return to shore to finish giving your surfing partner.";
      const persisted = { ...save, ...next, x: me.x, y: me.y };
      if (hooks.save?.(persisted, true) !== true) return "Gift pending. Allow browser storage to save your party.";
      social = null; evolution = null; cheered = null;
      if (gift.from === you) {
        if (me.mates[gift.slot]) sendOff(gift.species, me.mates[gift.slot], me);
        me.mates.splice(gift.slot, 1);
      } else {
        cheered = { slot: next.team.length - 1, at: performance.now() };
        me.act = performance.now();
      }
      save.team = me.team = [...next.team];
      save.levels = [...next.levels]; save.growth = [...next.growth]; save.lastGift = gift.id;
      hooks.stir?.();
      return null;
    },
    letGo(i: number) {
      if (!me || wild || choosingGift) return false;
      if (surfTile(me.x, me.y) && !canSurf(save.team.filter((_, slot) => slot !== i))) return false;
      if (me.mates[i]) sendOff(save.team[i], me.mates[i], me);
      save.team.splice(i, 1); save.levels.splice(i, 1); save.growth.splice(i, 1); me.mates.splice(i, 1); social = null; store(); return true;
    },
    hear(players: Player[]) {
      const here = new Set(players.map((p) => p.id)), now = performance.now();
      for (const [id, s] of others) if (!here.has(id) && !s.left) { s.left = now; s.team.forEach((m, i) => { if (s.mates[i]) sendOff(m, s.mates[i], s); }); s.team = []; s.mates = []; }
      for (const p of players) {
        const path: Spot[] = []; for (let i = 0; i < p.p.length; i += 2) path.push([p.p[i], p.p[i + 1]]);
        const end = path[path.length - 1], s = others.get(p.id), fresh = s ? p.n - s.steps - s.queue.length : 0;
        if (!s || fresh < 0 || fresh >= path.length) { const n = { ...born(p.id, p.name, p.face, end[0], end[1], p.d as Dir), far: true, steps: p.n, acts: p.a, trail: path.slice(0, -1).reverse(), met: now }; n.team = p.t; if (s) Object.assign(n, { say: s.say, puff: s.puff, tag: s.tag }); others.set(p.id, n); continue; }
        s.left = undefined;
        if (fresh > 0) s.queue.push(...path.slice(-fresh)); else if (!s.queue.length && s.t === 1) { s.dir = p.d as Dir; if (s.dir === 1 || s.dir === 2) s.lookX = s.dir; }
        if (p.a !== s.acts) { s.acts = p.a; s.act = now; }
        if (p.s && now - s.alert > 4000) s.alert = now;
        if (p.t.join() !== s.team.join()) { // whoever stays keeps their place, and whoever is gone runs off
          const rest = s.team.map((m, i) => ({ m, mate: s.mates[i] }));
          s.mates = p.t.map((m) => { const i = rest.findIndex((r) => r.m === m); return i < 0 ? undefined : rest.splice(i, 1)[0].mate; }) as MateState[];
          for (const r of rest) if (r.mate) sendOff(r.m, r.mate, s); s.team = p.t;
        }
        s.name = p.name; s.face = p.face;
      }
    },
    /** Shows what somebody wrote over their head. "you" is this visitor's own public id. */
    say(m: { by?: string; name: string; face: number; text: string }, you: string) {
      const who = m.by && you ? (m.by === you ? me : others.get(m.by)) : [me, ...others.values()].find((s) => s && s.name === m.name && s.face === m.face);
      if (who) who.say = { text: m.text, at: performance.now() };
    },
    pack(): Wire | null {
      if (!me || scene !== "town" || arrive) return null;
      const p = [...me.trail.slice(0, SEEN - 1).reverse(), [me.x, me.y]].flat();
      return { p, n: me.steps, d: me.dir, a: me.acts, s: performance.now() - me.alert < 1200 ? 1 : 0, t: me.team };
    },
  };
}
export type Town = ReturnType<typeof openTown>;

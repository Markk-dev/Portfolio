// How the Pokémon on the footer move. Their drawings are single poses, so the steps are made here, from the pose in which they stand:
// legs swing and lift one after the other while the body rises a little, and wings beat. Whole pixels only, so everything stays crisp.
// No imports, so the tests can read it.
type Tones = number[][];

/** A leg on the 48 by 48 drawing: from x to x, from where it leaves the body, and which legs move together. */
type Leg = readonly [from: number, to: number, top: number, pair: 0 | 1];
type Way = {
  /** How far they have evolved: not yet, once, or as far as they can. They are taller each time. */
  grown?: 1 | 2;
  /** The pose they stand in, from 0 to 3. */
  stand: number;
  legs?: readonly Leg[];
  /** How far a foot swings, in pixels of the drawing. */
  swing?: number;
  /** They hop instead of walking: how high, in pixels of the stage. */
  hop?: number;
  /** Wings: "level" is a straight pair, seen from the front, and "raised" is a pair held up, with this row where they begin. */
  level?: { body: readonly [from: number, to: number]; tips: readonly [left: number, right: number] };
  raised?: { from: number; folded: number };
  /** A cloud that swells and sinks between these rows. */
  puff?: readonly [from: number, to: number];
  /** Their drawing looks to the right. All others look to the left. */
  right?: true;
};
export const WAYS: Readonly<Record<string, Way>> = {
  Zigzagoon: { stand: 1, swing: 3, legs: [[9, 16, 41, 0], [17, 24, 41, 1], [25, 33, 41, 0]] },
  Poochyena: { stand: 2, swing: 4, legs: [[9, 21, 36, 0], [22, 34, 37, 1], [35, 47, 37, 0]] },
  Electrike: { stand: 1, swing: 4, legs: [[9, 17, 35, 0], [18, 24, 35, 1], [25, 33, 35, 0], [34, 42, 35, 1]] },
  Mudkip: { stand: 2, swing: 3, legs: [[17, 27, 41, 0], [28, 38, 41, 1]] },
  Pikachu: { stand: 1, swing: 3, legs: [[5, 17, 42, 0], [18, 33, 42, 1]] },
  Aron: { stand: 1, swing: 3, legs: [[17, 27, 36, 0], [28, 38, 38, 1]] },
  Aggron: { grown: 2, stand: 1, swing: 4, legs: [[11, 25, 38, 0], [28, 43, 39, 1]] },
  Sceptile: { grown: 2, stand: 1, swing: 4, legs: [[2, 18, 36, 0], [24, 36, 38, 1]] },
  Blaziken: { grown: 2, stand: 1, swing: 6, legs: [[8, 23, 28, 0], [24, 41, 28, 1]] },
  Torchic: { stand: 1, hop: 4 }, Ralts: { stand: 0, hop: 3 }, Whismur: { stand: 0, hop: 4 }, Skitty: { stand: 0, hop: 5, right: true },
  Wingull: { stand: 1, level: { body: [16, 30], tips: [-2, 12] } }, Taillow: { stand: 1, raised: { from: 21, folded: 0 } }, Altaria: { grown: 2, stand: 1, puff: [21, 38] },
  Dusclops: { grown: 1, stand: 0 }, Sharpedo: { grown: 2, stand: 3 },
};
export const wayOf = (name: string): Way => WAYS[name] ?? { stand: 1 };

/** People are 24 pixels tall on the stage. Pokémon start out a little smaller, and a final evolution is a tenth taller than they are. */
export const TALL = [19, 22, 26.5] as const;
const BROAD = [25, 27, 33] as const;
/** How large the 48 by 48 drawing becomes, so that the body in it is as tall as it should be, and never too broad. */
export const sizeOf = (way: Way, high: number, wide: number) => Math.floor(48 * Math.min((TALL[way.grown ?? 0] + 0.49) / high, (BROAD[way.grown ?? 0] + 0.49) / wide));

const empty = (like: Tones): Tones => like.map((r) => r.map(() => -1));
const set = (out: Tones, x: number, y: number, k: number) => { if (k >= 0 && y >= 0 && y < out.length && x >= 0 && x < out[0].length) out[y][x] = k; };

/** One of the four moments of a walk. "scale" is how large the drawing is now, next to its 48 pixels. */
export function step(body: Tones, way: Way, moment: number, scale: number): Tones {
  if (!way.legs) return body;
  const legs = way.legs.map(([a, b, top, pair]) => ({ a: Math.round(a * scale), b: Math.round((b + 1) * scale) - 1, top: Math.round(top * scale), pair })), out = empty(body), hip = Math.min(...legs.map((l) => l.top)), foot = body.findLastIndex((r) => r.some((k) => k >= 0));
  const leg = (x: number, y: number) => legs.find((l) => x >= l.a && x <= l.b && y >= l.top), passing = moment % 2, rise = passing ? 1 : 0, reach = Math.max(1, Math.round(((way.swing ?? 3) * scale) / 2)), high = Math.max(1, Math.round(3 * scale));
  // the body, one pixel higher while a leg passes. The row at the hips is there twice then, so nothing tears
  body.forEach((r, y) => r.forEach((k, x) => { if (leg(x, y)) return; if (y < hip) { set(out, x, y - rise, k); if (rise && y === hip - 1) set(out, x, y, k); } else set(out, x, y, k); }));
  for (const l of legs) {
    // the legs of a pair are in front while the others are behind. On the way forward they are off the ground
    const ahead = (moment === 0) === (l.pair === 0) ? -1 : 1, lifted = passing && (moment === 1) === (l.pair === 1), swing = passing ? 0 : ahead * reach, up = lifted ? high : 0;
    for (let y = l.top; y <= foot; y++) { const along = (y - l.top) / Math.max(1, foot - l.top), dx = Math.round(swing * along); for (let x = l.a; x <= l.b; x++) set(out, x + dx, y - Math.round(up * Math.min(1, along * 1.6)), body[y][x]); }
  }
  return out;
}

/** Standing still, breathing in and out: the feet stay where they are, and what is above the middle sinks by one pixel. */
export function breathe(body: Tones, out: boolean): Tones {
  if (!out) return body; const top = body.findIndex((r) => r.some((k) => k >= 0)), foot = body.findLastIndex((r) => r.some((k) => k >= 0)), cut = Math.round(top + (foot - top) * 0.62);
  return body.map((r, y) => (y > cut ? r : y === top ? r.map(() => -1) : y < top ? r : body[y - 1]));
}

/** One of the four moments of a wing beat: up, on the way, down, on the way. */
export function beat(body: Tones, folded: Tones, way: Way, moment: number, scale: number): Tones {
  const lift = [1, 0.3, -0.35, 0.3][moment]; // 1 is as high as the wings go
  if (way.level) {
    const { body: [a, b], tips } = way.level, left = a * scale, right = b * scale, out = empty(body), used = body[0].map((_, x) => body.some((r) => r[x] >= 0)), first = used.indexOf(true), last = used.lastIndexOf(true), high = 11 * scale;
    body.forEach((r, y) => r.forEach((k, x) => { const side = x < left ? (left - x) / (left - first) : x > right ? (x - right) / (last - right) : 0, was = (x < left ? tips[0] : tips[1]) * scale; set(out, x, Math.round(y - side * was - side ** 1.15 * high * lift), k); })); return out;
  }
  if (way.raised) {
    if (moment === 2) return folded; if (moment === 0) return body;
    // half way: the raised part is only half as high
    const from = Math.round(way.raised.from * scale), out = empty(body); body.forEach((r, y) => { if (y >= from) r.forEach((k, x) => set(out, x, y, k)); }); for (let y = 0; y < from; y++) { const to = from - 1 - y, src = from - 1 - Math.round(to * 1.9); if (src >= 0) body[src].forEach((k, x) => { if (out[y][x] < 0) set(out, x, y, k); }); } return out;
  }
  if (way.puff) {
    const [a, b] = way.puff.map((n) => Math.round(n * scale)), more = [1, 0, -1, 0][moment], out = empty(body);
    // the head stays with the neck: only what is right of it swells
    const neck = Math.round(18 * scale); body.forEach((r, y) => r.forEach((k, x) => { if (y > b) set(out, x, y, k); else if (x <= neck || y < a) set(out, x, y, k); })); for (let y = a - 1; y <= b; y++) for (let x = neck + 1; x < body[0].length; x++) { const q = (b - y) / (b - a), src = Math.round(b - q * (b - a) + q * more); if (src >= a - 1 && src <= b && body[src][x] >= 0) out[y][x] = body[src][x]; } return out;
  }
  return body;
}

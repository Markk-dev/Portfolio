import assert from "node:assert/strict";
import { test } from "node:test";
import { lasts, play, scenes, shuffled, where, type Brush } from "../lib/stage/scenes.ts";
import { TALL, WAYS, breathe, sizeOf, step, wayOf } from "../lib/stage/gait.ts";
import { PROPS } from "../lib/stage/props.ts";
import { slim, trim } from "../lib/stage/trim.ts";
import { monsters } from "../lib/town/cast.ts";
import { LOCALS, drawn } from "../lib/town/walkers.ts";

type Note = { what: string; name: string; x: number; up: number; alpha: number };
/** Takes notes of everything a scene draws at one moment. */
const notes = (n: number, wide: number, t: number) => {
  const list: Note[] = [], add = (what: string, name: string, x: number, up: number, alpha = 1) => { list.push({ what, name, x, up, alpha }); };
  const b: Brush = { who: (name, x, _d, _s, up, alpha) => add("who", name, x, up, alpha), mon: (name, x, _d, _act, _n, up, look) => add("mon", name, x, up, look.alpha ?? 1), cat: (k, x, _d, _act, _k, up) => add("cat", String(k), x, up), ball: (f, x, up) => add("ball", String(f), x, up), bit: (name, x, up, alpha) => add("bit", name, x, up, alpha), sign: (name, x, up) => add("sign", name, x, up), bolt: (x, up) => add("bolt", "", x, up), beam: (a, _z, up) => add("beam", "", a, up), ring: (x, up, _r, alpha) => add("ring", "", x, up, alpha), prop: (name, x, up, alpha) => add("prop", name, x, up, alpha), snore: (x, up) => add("snore", "", x, up) };
  play(b, scenes[n], wide, t); return list;
};
const WIDTHS = [160, 179, 267, 330, 400];
/** Can this be seen on a stage this wide? */
const shows = (o: Note, wide: number) => o.alpha > 0.03 && o.x > -12 && o.x < wide + 12 && o.up > (o.what === "mon" ? -40 : -24);

test("at least ten scenes, and everybody from public/NPC has a part", () => {
  assert.ok(scenes.length >= 10); assert.equal(new Set(scenes.map((s) => s.id)).size, scenes.length);
  const people = new Set<string>(), mons = new Set<string>();
  for (const [n, s] of scenes.entries()) for (let t = 0; t < lasts(s, 267); t += 0.1) for (const o of notes(n, 267, t)) { if (o.what === "who") people.add(o.name); if (o.what === "mon") mons.add(o.name); }
  assert.deepEqual([...people].sort(), [...drawn].sort()); assert.ok(mons.size >= 15);
  for (const name of mons) assert.ok(monsters.some((m) => m.name === name), name);
});

test("every scene starts and ends with only Mark on stage, at any width, so the loop never jumps", () => {
  for (const wide of WIDTHS) for (const [n, s] of scenes.entries()) for (const t of [0, lasts(s, wide)]) {
    const left = notes(n, wide, t).filter((o) => shows(o, wide) && o.name !== LOCALS.mark); assert.deepEqual(left, [], `${s.id} at ${t.toFixed(1)} on ${wide}`);
  }
});

test("Mark is always there exactly once, and nothing is ever drawn at a place that is not a number", () => {
  for (const wide of WIDTHS) for (const [n, s] of scenes.entries()) { const long = lasts(s, wide); assert.ok(long > 4 && long < 15, `${s.id} lasts ${long}`); for (let t = 0; t <= long; t += 0.07) { const list = notes(n, wide, t); assert.equal(list.filter((o) => o.name === LOCALS.mark).length, 1, s.id); for (const o of list) assert.ok(Number.isFinite(o.x) && Number.isFinite(o.up) && Number.isFinite(o.alpha), `${s.id} ${o.what} ${o.name} at ${t}`); } }
});

test("nobody jumps from one place to another", () => {
  for (const wide of WIDTHS) for (const [n, s] of scenes.entries()) { let before = new Map<string, Note>(); for (let t = 0; t <= lasts(s, wide); t += 1 / 60) { const now = new Map(notes(n, wide, t).filter((o) => o.what === "who").map((o) => [o.name, o])); for (const [name, o] of now) { const b = before.get(name); if (b && shows(o, wide)) assert.ok(Math.abs(o.x - b.x) < 5 && Math.abs(o.up - b.up) < 8, `${s.id}: ${name} at ${t.toFixed(2)} on ${wide}`); else if (!b && t > 0.05) assert.ok(!shows(o, wide) || o.up < -9, `${s.id}: ${name} appears at ${t.toFixed(2)} on ${wide}`); } before = now; } }
});

test("someone on a track walks between its places and stands in between", () => {
  const track: [number, number][] = [[1, 0], [2, 40], [3, 40], [4, 10]];
  assert.equal(where(track, 0.9), null); assert.equal(where(track, 4.1), null); assert.deepEqual(where(track, 1.5), { x: 20, dir: 2, moving: true, far: 20 }); assert.equal(where(track, 2.5)?.moving, false); assert.equal(where(track, 3.5)?.dir, 1);
});

test("a drawing gets smaller by whole rows, the same ones in every picture, and its face stays", () => {
  const body = (step: number) => [[-1, 40, 40, -1], [40, 200, 200, 40], [40, 200, 200, 40], [40, 40, 200, 40], [40, 120, 120, 40], [40, 120, 120, 40], [40, 120, 120, 40], [-1, 40, step, -1], [-1, 40, 40, -1]];
  const [a, b] = trim([body(40), body(90)], 1, [0.1, 0.45]); assert.equal(a.length, 8); assert.equal(b.length, 8);
  assert.deepEqual(a.slice(0, 4), body(40).slice(0, 4)); assert.equal(b.filter((r) => r[2] === 90).length, 1); // the face and the step are both still there
  assert.deepEqual(slim([body(40)], 1)[0].map((r) => r.length), new Array(9).fill(3));
  assert.deepEqual(trim([[[-1, -1], [40, 40]]], 1), [[[-1, -1], [40, 40]]]); // nothing left to take
});

test("Pokémon grow with each evolution: a little smaller than people at first, a little taller in the end", () => {
  assert.ok(TALL[0] < TALL[1] && TALL[1] < 24 && TALL[2] > 24 && TALL[2] < 28); for (const name of Object.keys(WAYS)) assert.ok(monsters.some((m) => m.name === name), name);
  for (const name of ["Sceptile", "Blaziken", "Aggron", "Altaria", "Sharpedo"]) assert.equal(wayOf(name).grown, 2, name); assert.equal(wayOf("Dusclops").grown, 1); assert.equal(wayOf("Mudkip").grown, undefined);
  for (const high of [28, 38, 43, 46]) { const small = (sizeOf(wayOf("Mudkip"), high, 20) * high) / 48, large = (sizeOf(wayOf("Aggron"), high, 20) * high) / 48; assert.ok(small > 18 && small < 20 && large > 25 && large < 27.1, `${high}: ${small} ${large}`); }
});

test("scenes come in a random order: all of them once, and never the same one twice in a row", () => {
  const seen = new Set<string>(); let last = -1; for (let i = 0; i < 300; i++) { const order = shuffled(scenes.length, last); assert.deepEqual([...order].sort((a, b) => a - b), scenes.map((_, n) => n)); assert.notEqual(order[0], last); last = order.at(-1)!; seen.add(order.join()); }
  assert.ok(seen.size > 290); assert.deepEqual(shuffled(1, 0), [0]);
});

test("a step moves the legs and keeps the body whole, and breathing keeps the feet on the ground", () => {
  const way = { stand: 0, swing: 4, legs: [[0, 1, 5, 0], [4, 5, 5, 1]] } as const, body = Array.from({ length: 10 }, (_, y) => Array.from({ length: 8 }, (_, x) => (y < 5 && y > 0 && x > 0 && x < 7 ? 140 : y >= 5 && y < 9 && (x === 1 || x === 5) ? 43 : -1))), count = (t: number[][], tone: number) => t.flat().filter((v) => v === tone).length;
  const all = [0, 1, 2, 3].map((m) => step(body, way, m, 1)); assert.notDeepEqual(all[0], all[2]); assert.notDeepEqual(all[1], all[3]);
  for (const t of all) { assert.ok(count(t, 140) >= count(body, 140)); assert.ok(t[8].some((v) => v >= 0), "one foot is always on the ground"); }
  const low = breathe(body, true); assert.deepEqual(low.slice(8), body.slice(8)); assert.deepEqual(breathe(body, false), body); assert.ok(low[1].every((v) => v < 0));
});

test("the small things people carry are drawn with even rows", () => {
  for (const [name, rows] of Object.entries(PROPS)) { assert.ok(rows.every((r) => r.length === rows[0].length), name); assert.ok(rows.join("").split("").every((k) => " #xo-.".includes(k)), name); }
});

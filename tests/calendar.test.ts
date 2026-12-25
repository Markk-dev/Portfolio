import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarOf, easter, festivalOn, fireworksAt, newYearBoard, nextFestival, SNOW, snowmenOn, spots, type Festival } from "../lib/town/calendar.ts";
import { folk } from "../lib/town/cast.ts";
import { ARRIVE, HANGOUTS, STEP, W, blocked, closed, flowers, readable, things } from "../lib/town/map.ts";

const on = (y: number, m: number, d: number) => festivalOn(new Date(y, m - 1, d, 12))?.id ?? null;

test("each festival starts and ends on its own days", () => {
  const days: [number, number, number, Festival | null][] = [
    [2026, 12, 25, "christmas"], [2026, 12, 1, "christmas"], [2026, 11, 30, null], [2026, 12, 29, "christmas"], [2026, 12, 30, "newyear"], [2026, 12, 31, "newyear"], [2027, 1, 1, "newyear"], [2027, 1, 2, "newyear"], [2027, 1, 3, null],
    [2027, 2, 9, null], [2027, 2, 14, "valentine"], [2027, 2, 16, null], [2027, 5, 15, "pahiyas"], [2027, 6, 12, "independence"], [2027, 7, 4, null], [2027, 10, 31, "halloween"], [2027, 11, 2, "halloween"], [2027, 11, 3, null]];
  for (const [y, m, d, id] of days) assert.equal(on(y, m, d), id, `${y}-${m}-${d}`);
});

test("Easter is found for every year", () => {
  for (const [y, m, d] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2030, 4, 21], [2038, 4, 25]]) { assert.deepEqual(easter(y), [m, d], String(y)); assert.equal(on(y, m, d), "easter"); }
});

test("no two festivals share a day, and there is always a next one", () => {
  for (let y = 2026; y < 2040; y++) for (let d = 0; d < 365; d++) {
    const date = new Date(y, 0, 1 + d), at = (date.getMonth() + 1) * 100 + date.getDate();
    const all = calendarOf(date.getFullYear()).filter(({ from, to }) => { const a = from[0] * 100 + from[1], b = to[0] * 100 + to[1]; return a <= b ? at >= a && at <= b : at >= a || at <= b; });
    assert.ok(all.length < 2, `${date.toDateString()} ${all.map((f) => f.id)}`);
    const next = nextFestival(date); assert.ok(next.on > date && +next.on - +date < 200 * 86_400_000, date.toDateString());
  }
  assert.equal(nextFestival(new Date(2026, 11, 25)).name, "New Year"); assert.equal(nextFestival(new Date(2027, 0, 1)).name, "Valentine's Day");
});

test("the New Year board counts down on the last day", () => {
  assert.equal(newYearBoard(new Date(2026, 11, 30, 9)), "2027"); assert.equal(newYearBoard(new Date(2026, 11, 31, 21, 30)), "02:30");
  assert.equal(newYearBoard(new Date(2026, 11, 31, 23, 59)), "00:01"); assert.equal(newYearBoard(new Date(2027, 0, 1, 0, 0)), "2027");
});

test("decorations never shut anybody in, and everyone has something to say", () => {
  for (const f of calendarOf(2027)) {
    closed.clear(); for (const [x, y] of spots(f.id)) { assert.ok(!blocked(x, y), `${f.id} at ${x},${y}`); assert.ok(!flowers.some(([a, b]) => a === x && b === y)); closed.add(y * W + x); }
    const reach = new Set<string>([ARRIVE.join()]);
    for (const at of reach) { const [x, y] = at.split(",").map(Number); for (const [dx, dy] of Object.values(STEP)) if (!blocked(x + dx, y + dy)) reach.add(`${x + dx},${y + dy}`); }
    const near = (x: number, y: number) => Object.values(STEP).some(([dx, dy]) => reach.has(`${x + dx},${y + dy}`));
    for (const [x, y] of HANGOUTS) assert.ok(!blocked(x, y) && near(x, y), `${f.id} resting place ${x},${y}`);
    for (const p of folk) { assert.ok(!blocked(p.x, p.y) && near(p.x, p.y), `${f.id} ${p.id}`); assert.ok(f.says[p.id]?.length > 10 && f.says[p.id].length < 120, `${f.id} ${p.id}`); }
    for (const id of new Set(readable.values())) assert.ok([...readable].some(([at, k]) => k === id && near(...(at.split(",").map(Number) as [number, number]))), `${f.id} ${id}`);
  }
  closed.clear(); assert.ok(things.length > 0);
});

test("the snowmen leave at midnight after Christmas Day, and the decorations stay", () => {
  const last = new Date(2026, 11, 25, 23, 59, 59), next = new Date(2026, 11, 26, 0, 0, 0);
  assert.ok(snowmenOn(new Date(2026, 11, 1)) && snowmenOn(last)); for (const d of [next, new Date(2026, 11, 29), new Date(2027, 0, 1), new Date(2027, 6, 1)]) assert.ok(!snowmenOn(d), String(d));
  assert.equal(festivalOn(next)?.id, "christmas"); assert.equal(spots("christmas", true).length - spots("christmas", false).length, SNOW.length);
});

test("a few small fireworks before New Year, and the show from midnight on January 1", () => {
  for (const d of [new Date(2026, 11, 25, 22), new Date(2026, 11, 28, 20), new Date(2026, 11, 31, 23, 59, 59), new Date(2027, 0, 1, 21), new Date(2027, 0, 2, 23)]) assert.equal(fireworksAt(d), 1, String(d));
  assert.equal(fireworksAt(new Date(2027, 0, 1, 0, 0, 0)), 7); assert.equal(fireworksAt(new Date(2027, 0, 1, 0, 30)), 4); assert.equal(fireworksAt(new Date(2027, 0, 1, 5, 59)), 4);
  for (const d of [new Date(2026, 11, 24, 23, 59), new Date(2027, 0, 3), new Date(2027, 6, 1, 0, 0)]) assert.equal(fireworksAt(d), 0, String(d));
});

import sharp from "sharp";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { EMERALD_ANIMS } from "../lib/town/anims.ts";
import { BALLS, CATCH, LUCKY, PLAYABLE, RARITY, TEAM, actFor, acts, draw, folk, isWaterMon, luckOf, monsters, oddsAt, overworldSize } from "../lib/town/cast.ts";
import { ARRIVE, DOORS, EDGE, H, HANGOUTS, HIDEOUTS, NOOKS, PATCHES, STEP, TILE, W, blocked, clearLine, flowers, ground, high, hiddenOn, hill, inShore, inTall, inWater, lilies, nearestOpen, perch, readable, route, routeFree, smoothWaypoints, stroll, things } from "../lib/town/map.ts";
import { nightAt } from "../lib/town/clock.ts";
import { LOCALS, MINE, OUT, SHEET, cats, drawn, outOn, walkers } from "../lib/town/walkers.ts";
import { FACES, TAKEN, anyFace, offered } from "../lib/chat/sizes.ts";
import { ROW, naps, picture, stay } from "../lib/town/cats.ts";
import { SEEN, unpack } from "../lib/town/wire.ts";

/** Every tile a visitor can walk to from the truck. */
const reach = new Set<string>([ARRIVE.join()]);
for (const at of reach) { const [x, y] = at.split(",").map(Number); for (const [dx, dy] of Object.values(STEP)) if (!blocked(x + dx, y + dy)) reach.add(`${x + dx},${y + dy}`); }
const beside = (x: number, y: number) => Object.values(STEP).some(([dx, dy]) => reach.has(`${x + dx},${y + dy}`));

test("a visitor can be any of the people from public/NPC, each with an action of their own, but not one of the five locals", () => {
  assert.equal(PLAYABLE, walkers.length); assert.equal(acts.length, PLAYABLE); assert.equal(FACES, PLAYABLE); assert.equal(TAKEN, MINE); assert.equal(drawn[MINE], LOCALS.mark);
  assert.ok(!offered().includes(TAKEN) && !offered(3).includes(TAKEN) && offered(TAKEN).includes(TAKEN)); assert.equal(offered().length, FACES - 1); for (let i = 0; i < 400; i++) assert.ok(offered().includes(anyFace()));
  assert.equal(new Set(acts.map((a) => a.say)).size, PLAYABLE); assert.equal(new Set(acts.map((a) => a.name)).size, PLAYABLE);
  assert.equal(new Set(acts.map((a) => `${a.motion} ${a.bit} ${a.path}`)).size, PLAYABLE);
  for (const f of folk) { assert.equal(drawn[f.face], LOCALS[f.id], f.id); assert.equal(actFor(f.face)?.name, f.name); }
});

test("forty-two Pokémon include the supplied sprites alongside the Emerald animations", () => {
  assert.deepEqual(RARITY.map((_, r) => monsters.filter((m) => m.rarity === r).length), [20, 11, 5, 6]);
  assert.equal(new Set(monsters.map((m) => m.name)).size, 42);
  assert.equal(new Set(monsters.map((m) => m.dex)).size, 42);
  assert.ok(monsters.filter((m) => m.flies).length >= 8);
  assert.ok(monsters.every((m) => /^[A-Z][a-z]+$/.test(m.name)));
  assert.equal(new Set(monsters.map((m) => m.about)).size, 42);
  assert.ok(monsters.every((m) => m.about.length > 8 && m.about.length < 64));
  for (const m of monsters) {
    if (m.dex === 494 || m.dex === 133) { assert.ok(fs.existsSync(path.join(process.cwd(), "public", "town", "wild", m.name.toLowerCase() + ".png"))); continue; }
    const anim = EMERALD_ANIMS[m.dex];
    assert.ok(anim && anim.n >= 2 && anim.d.length === anim.n, `Emerald animation manifest for ${m.name} (#${m.dex})`);
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", "town", "anim", `${m.dex}.png`)), `anim/${m.dex}.png exists`);
  }
  for (const sheet of ["walkers.png", "cats.png", "monsters.png", "followers.png", "monster-faces.png", "pokeball.png", "tiles.png"]) {
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", "town", sheet)), `${sheet} exists`);
  }
  assert.equal(BALLS, 10);
  assert.equal(TEAM, 6);
  // Real Pokédex height scaling & legendary visual sizing (Victini, Jirachi enlarged; Latias close to Groudon)
  const byName = (name: string) => monsters.find((m) => m.name === name)!;
  assert.ok(overworldSize(byName("Rayquaza").height, 384) >= overworldSize(byName("Azurill").height, 298) + 20);
  assert.ok(overworldSize(byName("Victini").height, 494) > overworldSize(byName("Pikachu").height, 25));
  assert.ok(overworldSize(byName("Jirachi").height, 385) > overworldSize(byName("Pikachu").height, 25));
  assert.ok(overworldSize(byName("Latias").height, 380) >= overworldSize(byName("Groudon").height, 383));
  const vicHeader = fs.readFileSync(path.join(process.cwd(), "public", "town", "wild", "victini.png"));
  assert.equal(vicHeader.readUInt32BE(16), 192);
  assert.equal(vicHeader.readUInt32BE(20), 48);
  assert.equal(byName("Rayquaza").gait, "serpent_fly");
  assert.equal(byName("Milotic").gait, "slither");
  assert.equal(byName("Kyogre").gait, "swim_glide");
  assert.equal(byName("Sharpedo").gait, "swim_glide");
  assert.equal(byName("Groudon").gait, "heavy_stomp");
  assert.equal(byName("Zigzagoon").gait, "zigzag");
  assert.equal(byName("Wurmple").gait, "crawl");
  assert.equal(byName("Shedinja").gait, "levitate");
  assert.equal(byName("Gardevoir").gait, "ghost_float");
  assert.equal(byName("Wingull").gait, "soar_glide");
  const airGaits = new Set(["serpent_fly", "soar_glide", "dart_flap", "levitate"]);
  for (const m of monsters) assert.equal(airGaits.has(m.gait), m.flies, `${m.name} gait matches flies flag`);
  // the sheet of people is as large as the code that reads it expects
  const people = fs.readFileSync(path.join("public", "town", "walkers.png"));
  assert.equal(people.readUInt32BE(16), SHEET.across * SHEET.wide * 3);
  assert.equal(people.readUInt32BE(20), SHEET.rows * SHEET.high * 4 + SHEET.bust + SHEET.head);
});

test("everything in town can be reached on foot, and nobody can leave it", () => {
  for (const [x, y, w, h] of PATCHES) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) assert.ok(blocked(i, j) || reach.has(`${i},${j}`), `grass ${i},${j}`);
  for (const f of folk) { assert.ok(!blocked(f.x, f.y), f.id); assert.ok(beside(f.x, f.y), f.id); }
  for (const id of new Set(readable.values())) assert.ok([...readable].some(([at, k]) => k === id && beside(...(at.split(",").map(Number) as [number, number]))), id);
  for (const at of reach) { const [x, y] = at.split(",").map(Number); assert.ok(x >= EDGE && x < W - EDGE && y > 0 && y < H - 1, `edge ${at}`); }
  for (const t of things) assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.w <= W && t.y + t.h <= H, t.art);
  for (const [x, y] of flowers) assert.ok(!blocked(x, y) && ground[y][x] === ".", `flower ${x},${y}`);
  for (const [x, y] of lilies) assert.equal(ground[y][x], "~");
  assert.ok(PATCHES.length >= 5); for (const [x, y, w, h] of PATCHES) assert.ok(Array.from({ length: w * h }, (_, i) => inTall(x + (i % w), y + Math.floor(i / w))).filter(Boolean).length > 3, `patch ${x},${y}`);
  // Walkable shallow shoreline exists, is reachable on foot, and touches deep water
  let shoreTiles = 0;
  for (let y = 0; y < H; y++) for (let x = EDGE; x < W - EDGE; x++) if (inShore(x, y)) { shoreTiles++; assert.ok(!blocked(x, y) && reach.has(`${x},${y}`), `shore ${x},${y}`); }
  assert.ok(shoreTiles >= 16, `expected >= 16 walkable shore tiles, got ${shoreTiles}`);
});

test("the high ground is only reached by the stairs, and the meadow over the bridge or through the shallows", () => {
  for (const at of reach) { const [x, y] = at.split(",").map(Number); for (const [dx, dy] of Object.values(STEP)) if (reach.has(`${x + dx},${y + dy}`) && high(x, y) !== high(x + dx, y + dy)) assert.ok(ground[y][x] === "=" || ground[y + dy][x + dx] === "=", `cliff at ${at}`); }
  const spots = { lookout: [28, 8], field: [5, 20], beach: [30, 38], meadow: [53, 28], waves: [20, 40] }; for (const [name, [x, y]] of Object.entries(spots)) assert.ok(reach.has(`${x},${y}`), name);
  const up = route([28, 22], [28, 8]); assert.ok(up.some(([x, y]) => ground[y][x] === "=")); assert.ok(route([28, 34], [53, 33]).some(([x, y]) => ground[y][x] === "b"));
  for (let x = 0; x < W; x++) for (let y = 0; y * 16 + 8 < hill(x * 16 + 8); y++) assert.ok(blocked(x, y), `mountain ${x},${y}`);
  assert.ok(reach.has("27,5") && blocked(27, 4), "the cave can be looked into, not entered");
});

test("the valley is open: most of it can be walked on, and trees leave room to run", () => {
  assert.ok(reach.size > 1400, `only ${reach.size} tiles to walk on`);
  assert.ok(things.filter((t) => ["spruce", "round", "slim"].includes(t.art)).length <= 20);
});

test("hidden Pokéballs lie beside the tall grass, within reach, and in new places every day", () => {
  assert.ok(HIDEOUTS.length >= 10); assert.equal(new Set(HIDEOUTS.map(String)).size, HIDEOUTS.length);
  for (const [x, y] of HIDEOUTS) { assert.ok(reach.has(`${x},${y}`), `ball ${x},${y}`); assert.ok(!inTall(x, y) && Object.values(STEP).some(([dx, dy]) => inTall(x + dx, y + dy)), `beside grass ${x},${y}`); assert.ok(!flowers.some(([a, b]) => a === x && b === y)); }
  assert.equal(hiddenOn(20812).length, 3); assert.deepEqual(hiddenOn(20812), hiddenOn(20812)); assert.notDeepEqual([...hiddenOn(20812)].sort(), [...hiddenOn(20813)].sort());
});

test("people out for a stroll: short names, something to say, and everybody has their turn", () => {
  assert.equal(new Set(walkers.map((w) => w.id)).size, walkers.length); assert.equal(new Set(walkers.map((w) => w.name)).size, walkers.length);
  for (const [i, w] of walkers.entries()) { if (i === MINE) continue; assert.ok(w.name.length <= 10, w.name); assert.ok(!folk.some((f) => f.name === w.name)); assert.ok(w.says.length >= 2 && w.says.flat().every((l) => l.length > 10 && l.length < 120), w.name); assert.ok(fs.existsSync(path.join("public/NPC", `${w.from}.png`)), w.from); }
  for (const day of [0, 20812, 20813]) { assert.equal(new Set(outOn(day)).size, OUT); for (const me of walkers.keys()) { const out = outOn(day, (i) => i === me); assert.equal(new Set(out).size, OUT); assert.ok(!out.includes(me) && !out.includes(MINE), "nobody meets their double, and Mark does not stroll"); } }
  assert.equal(new Set([0, 1, 2, 3].flatMap((d) => outOn(20812 + d))).size, walkers.length - 1);
});

test("locals and cats are drawn from public/NPC, and everybody is on the sheet once", () => {
  assert.deepEqual(Object.keys(LOCALS).sort(), folk.map((f) => f.id).sort()); assert.equal(new Set(drawn).size, drawn.length); assert.ok(drawn.length <= SHEET.across * SHEET.rows);
  for (const from of [...drawn, ...cats.map((c) => c.from)]) assert.ok(fs.existsSync(path.join("public/NPC", `${from}.png`)), from);
  for (const file of ["walkers.png", "cats.png"]) assert.ok(fs.existsSync(path.join("public/town", file)), file);
  for (const c of cats) assert.ok(c.name.length <= 10 && c.says.flat().every((l) => l.length > 10 && l.length < 120), c.name);
});

test("cats reach every place they like, and only show pictures they have", () => {
  const shut = (x: number, y: number) => blocked(x, y) && !perch(x, y); assert.equal(NOOKS.filter(([x, y]) => perch(x, y)).length, 2);
  for (const [x, y] of NOOKS) { assert.ok(!shut(x, y) && !inTall(x, y) && !inShore(x, y) && !readable.has(`${x},${y}`) && !readable.has(`${x},${y - 1}`), `${x},${y}`); for (const [i, j] of NOOKS) if (i !== x || j !== y) assert.deepEqual(stroll([x, y], [i, j], shut).at(-1), [i, j], `${x},${y} to ${i},${j}`); }
  for (const [cat] of cats.entries()) for (const nap of [true, false]) for (const t of [0.2, 0.8, 1]) for (const foot of [0, 1]) for (const rest of [200, 700, 9000]) for (let at = -3000; at < 20_000; at += 70) {
    const [row, column] = picture({ cat, dir: 2, t, foot, rest, settled: 1e6 }, nap, 1e6 + at); assert.ok(Number.isInteger(column) && column >= 0 && column < 4 && row >= 0 && row <= (naps(cat) ? ROW.sleep : ROW.wash), `${cat} ${row},${column}`);
  }
  assert.ok(stay(true, 0) > stay(false, 1));
});

test("the postman rides from home to other places without taking the stairs", () => {
  const post = folk.find((f) => f.id === "post")!, flat = (x: number, y: number) => blocked(x, y) || "=,".includes(ground[y][x]);
  assert.ok(HANGOUTS.filter(([x, y]) => !flat(x, y) && stroll([post.x, post.y], [x, y], flat).length > 3).length >= 6);
});

test("strolls lead from every resting place to every other, off the grass and out of the water", () => {
  assert.ok(HANGOUTS.length > OUT * 2); assert.equal(new Set(HANGOUTS.map(([x, y]) => `${x},${y}`)).size, HANGOUTS.length);
  for (const [x, y] of HANGOUTS) assert.ok(reach.has(`${x},${y}`) && !inTall(x, y) && !inShore(x, y) && !readable.has(`${x},${y}`) && !readable.has(`${x},${y - 1}`) && (x !== ARRIVE[0] || y > 25), `${x},${y}`);
  for (const [ax, ay] of HANGOUTS) for (const [bx, by] of HANGOUTS) {
    if (ax === bx && ay === by) continue; const way = stroll([ax, ay], [bx, by]); assert.deepEqual(way.at(-1), [bx, by], `${ax},${ay} to ${bx},${by}`); let [x, y] = [ax, ay];
    for (const [nx, ny] of way) { assert.equal(Math.abs(nx - x) + Math.abs(ny - y), 1); assert.ok(!blocked(nx, ny) && !inTall(nx, ny) && !inShore(nx, ny)); [x, y] = [nx, ny]; }
  }
});

test("people from town can go through every door, and visitors through none", () => {
  for (const [x, y] of DOORS) { assert.ok(blocked(x, y) && !reach.has(`${x},${y}`), `${x},${y} is shut`); assert.ok(readable.has(`${x},${y}`)); assert.ok(!blocked(x, y + 1) && reach.has(`${x},${y + 1}`)); for (const [i, j] of HANGOUTS) if (i !== x || j !== y + 1) assert.deepEqual(stroll([i, j], [x, y + 1]).at(-1), [x, y + 1], `from ${i},${j}`); }
});

test("nothing stands on top of anything else", () => {
  const seen = new Map<string, string>();
  for (const t of things) for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) { const k = `${t.x + i},${t.y + j}`; assert.ok(!seen.has(k), `${t.art} on ${seen.get(k)} at ${k}`); seen.set(k, t.art); }
});

test("a tap finds the shortest way, and stops beside what cannot be walked on", () => {
  const walk = route([27, 22], [16, 32]); let [x, y] = [27, 22];
  for (const [nx, ny] of walk) { assert.equal(Math.abs(nx - x) + Math.abs(ny - y), 1); assert.ok(!blocked(nx, ny)); [x, y] = [nx, ny]; }
  assert.equal(Math.abs(x - 16) + Math.abs(y - 32), 1);
  assert.deepEqual(route([27, 22], [0, 0]), []); assert.deepEqual(route([27, 22], [-4, 900]), []);
});

test("companion 8-directional A* pathfinding routes around houses, cliffs, and rivers without clipping or teleporting", () => {
  // Route around houseA (tiles x=16..20, y=17..20) from left (15,19) to right (21,19)
  const tiles = routeFree([15, 19], [21, 19]);
  assert.ok(tiles.length > 0, "finds valid route around houseA");
  let px = 15, py = 19;
  for (const [nx, ny] of tiles) {
    const dx = nx - px, dy = ny - py;
    assert.ok(Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0), "each step is adjacent 8-way");
    assert.ok(!blocked(nx, ny), `step (${nx},${ny}) is walkable`);
    if (dx !== 0 && dy !== 0) {
      assert.ok(!blocked(px + dx, py) && !blocked(px, py + dy), "diagonal step never clips blocked corner");
    }
    px = nx; py = ny;
  }
  assert.equal(px, 21); assert.equal(py, 19);

  // Diagonal cornering across the open square around the fountain (x=28..30, y=24..26)
  const sq = routeFree([25, 23], [33, 27]);
  let sx = 25, sy = 23, diagonals = 0;
  for (const [nx, ny] of sq) {
    const dx = nx - sx, dy = ny - sy;
    assert.ok(!blocked(nx, ny), `square step (${nx},${ny}) is walkable`);
    if (dx !== 0 && dy !== 0) {
      diagonals++;
      assert.ok(!blocked(sx + dx, sy) && !blocked(sx, sy + dy), "square diagonal step never clips fountain corner");
    }
    sx = nx; sy = ny;
  }
  assert.equal(sx, 33); assert.equal(sy, 27);
  assert.ok(diagonals > 0, "uses natural diagonal cornering across open square");

  // String-pulled waypoints around houseA are each connected by an obstacle-free clearLine
  const wps = smoothWaypoints(15 * TILE + 8, 19 * TILE + 12, tiles, 21 * TILE + 8, 19 * TILE + 12);
  assert.ok(wps.length > 0 && wps.length <= tiles.length);
  let cx = 15 * TILE + 8, cy = 19 * TILE + 12;
  for (const [wx, wy] of wps) {
    assert.ok(clearLine(cx, cy, wx, wy, blocked, 3), `waypoint segment (${cx},${cy})->(${wx},${wy}) is obstacle-free`);
    cx = wx; cy = wy;
  }

  // Navigating up the northern cliff routes cleanly via the stairs ("="), never through cliff face ("^")
  const climb = routeFree([28, 22], [28, 8]);
  assert.ok(climb.length > 0 && climb.some(([tx, ty]) => ground[ty][tx] === "="), "routes up stairs to lookout");
  assert.ok(climb.every(([tx, ty]) => !blocked(tx, ty)), "never clips cliff face");

  // Land Pokémon cross the river via bridge/shallows, while Water Pokémon can swim straight across
  const landRiver = routeFree([44, 24], [50, 24], blocked);
  assert.ok(landRiver.length > 0 && landRiver.every(([lx, ly]) => !blocked(lx, ly)), "land path avoids deep river");
  const waterShut = (x: number, y: number) => blocked(x, y) && !inWater(x, y);
  const waterRiver = routeFree([44, 24], [50, 24], waterShut);
  assert.ok(waterRiver.length > 0 && waterRiver.length < landRiver.length, "water Pokémon swim straight across river");

  // nearestOpen never places a target inside a building (center of houseA at tile 18,19)
  const [ox, oy] = nearestOpen(18 * TILE + 8, 19 * TILE + 12, 15 * TILE + 8, 21 * TILE + 12);
  assert.ok(!blocked(Math.floor(ox / TILE), Math.floor((oy - 4) / TILE)), "nearestOpen returns walkable tile outside houseA");
});

test("a longer search brings rarer Pokémon, and rarer ones are easier to catch", () => {
  const [low, high] = [oddsAt(0), oddsAt(1)];
  for (const o of [low, high]) assert.ok(Math.abs(o.reduce((a, b) => a + b) - 100) < 1e-9);
  assert.ok(high[0] < low[0]); for (const r of [1, 2, 3]) assert.ok(high[r] > low[r] && CATCH[r] > CATCH[r - 1]);
  assert.equal(luckOf(0), 0); assert.equal(luckOf(LUCKY), 1); assert.equal(luckOf(LUCKY * 50), 1);
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const share = [0, 0, 0, 0]; for (let i = 0; i < 40_000; i++) share[monsters[draw(1, random)].rarity]++;
  share.forEach((n, r) => assert.ok(Math.abs(n / 400 - high[r]) < 1, `${RARITY[r]} ${n / 400}`));
  for (const r of [0, 0.999999]) assert.ok(monsters[draw(0, () => r)]);
  // Habitat separation: tall grass only yields Land/Air Pokémon, shallow water shore only yields Water Pokémon
  for (let i = 0; i < 400; i++) {
    const r = i / 400;
    assert.ok(!isWaterMon(monsters[draw(1, () => r, "land")]), "land draw never returns Water Pokémon");
    assert.ok(isWaterMon(monsters[draw(1, () => r, "water")]), "water shore draw only returns Water Pokémon");
  }
});

test("what a browser sends is checked before anyone else sees it", () => {
  const good = { p: [20, 11, 20, 12], n: 5, d: 0, a: 1, s: 0, t: [3, 39] };
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(good)), W, H, 40), good);
  for (const bad of [null, 5, "x", [], {}, { ...good, p: [] }, { ...good, p: [1] }, { ...good, p: [W, 1] }, { ...good, p: [1, H] }, { ...good, p: [1.5, 2] }, { ...good, p: new Array(SEEN * 2 + 2).fill(1) }, { ...good, n: -1 }, { ...good, d: 4 }, { ...good, a: "1" }, { ...good, t: "x" }]) assert.equal(unpack(bad, W, H, 40), null);
  assert.deepEqual(unpack({ ...good, t: [1, 99, -1, 2, 3, 4, 5], extra: "<b>" }, W, H, 40), { ...good, t: [1, 2, 3, 4] });
});

test("day and night follow the clock", () => {
  const at = (h: number, m = 0) => nightAt(new Date(2026, 11, 25, h, m));
  for (const h of [6, 9, 12, 15, 17]) assert.equal(at(h), 0, `${h}:00 is day`);
  for (const h of [0, 3, 5, 19, 23]) assert.equal(at(h), 1, `${h}:00 is night`);
  assert.equal(at(18), 0.5); assert.equal(at(5, 30), 0.5);
});

test("everybody in town is about the same height and width, and stands on the same line", async () => {
  const { data, info } = await sharp(path.join("public", "town", "walkers.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [n, name] of drawn.entries()) {
    const left = ((n % SHEET.across) * 3 + 1) * SHEET.wide, top = Math.floor(n / SHEET.across) * SHEET.high * 4, xs: number[] = [], ys: number[] = [];
    for (let y = 0; y < SHEET.high; y++) for (let x = 0; x < SHEET.wide; x++) if (data[((top + y) * info.width + left + x) * 4 + 3]) { xs.push(x); ys.push(y); }
    const wide = Math.max(...xs) - Math.min(...xs) + 1, tall = Math.max(...ys) - Math.min(...ys) + 1;
    assert.ok(tall >= 23 && tall <= 26, `${name} is ${tall} high`); assert.ok(wide >= 17 && wide <= 21, `${name} is ${wide} wide`); assert.equal(Math.max(...ys), SHEET.feet, name);
  }
});

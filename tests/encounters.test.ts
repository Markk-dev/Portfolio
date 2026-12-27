import test from "node:test";
import assert from "node:assert/strict";
import { LUCKY, monsters } from "../lib/town/cast.ts";
import { LEGENDARY_DAY, canSurf, captureOdds, eligibleLegend, encounter, isLegendaryDay, legendaryCatch } from "../lib/town/encounters.ts";
import { inTall, inWater } from "../lib/town/map.ts";

const mon = (dex: number) => monsters.findIndex((m) => m.dex === dex);
const water = [mon(258), mon(270)], flying = [mon(276), mon(278)], legends = [mon(382), mon(383), mon(384)];
const TODAY = new Date(LEGENDARY_DAY[0], LEGENDARY_DAY[1] - 1, LEGENDARY_DAY[2], 12, 0);
const NORMAL_DAY = new Date(LEGENDARY_DAY[0], LEGENDARY_DAY[1] - 1, LEGENDARY_DAY[2] + 1, 12, 0);

test("legendary encounters require full luck and their own conditions on normal days", () => {
  assert.equal(isLegendaryDay(NORMAL_DAY), false);
  assert.equal(canSurf(water), true);
  assert.equal(canSurf([water[0]]), false);
  assert.equal(eligibleLegend(mon(382), water, LUCKY - 1, 50, 42, "surf", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(382), water, LUCKY, 50, 42, "surf", NORMAL_DAY), true);
  assert.equal(eligibleLegend(mon(382), water, LUCKY, 45, 42, "surf", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(382), [], LUCKY, 50, 42, "surf", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(384), flying, LUCKY, 12, 11, "land", NORMAL_DAY), true);
  assert.equal(eligibleLegend(mon(384), [mon(292), mon(385)], LUCKY, 12, 11, "land", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(384), flying, LUCKY, 40, 11, "land", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(385), legends, LUCKY, 40, 11, "land", NORMAL_DAY), true);
  assert.equal(eligibleLegend(mon(385), legends.slice(0, 2), LUCKY, 40, 11, "land", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(383), [], LUCKY, 20, 25, "land", NORMAL_DAY), true);
  assert.equal(eligibleLegend(mon(383), [], 0, 20, 25, "land", NORMAL_DAY), false);
  assert.equal(eligibleLegend(mon(494), [], LUCKY, 40, 24, "land", NORMAL_DAY), true);
});

test("special areas contain searchable tiles", () => {
  const any = (x0: number, x1: number, y0: number, y1: number, check: (x: number, y: number) => boolean) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (check(x, y)) return true;
    return false;
  };
  assert.ok(any(10, 15, 9, 12, inTall));
  assert.ok(any(39, 42, 10, 12, inTall));
  assert.ok(any(48, 54, 41, 44, inWater));
});

test("legendary capture rises per species and never exceeds 35 percent on normal days", () => {
  assert.deepEqual([1, 2, 3, 4, 20].map((s) => legendaryCatch(s, NORMAL_DAY)), [0.1, 0.2, 0.30000000000000004, 0.35, 0.35]);
  assert.equal(captureOdds(mon(382), { 382: 2 }, 0, NORMAL_DAY), 0.2);
  assert.equal(captureOdds(mon(383), { 382: 4 }, 0, NORMAL_DAY), 0.1);
});

test("ordinary encounters never yield a legendary on normal days", () => {
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10000; i++) assert.notEqual(monsters[encounter([], LUCKY - 1, 20, 25, "land", random, NORMAL_DAY)].rarity, 3);
});

test("luck increases ordinary catch rates independently of legendary sightings", () => {
  for (const [dex, base] of [[252, 35], [133, 42], [254, 50]]) {
    assert.deepEqual([0, LUCKY / 2, LUCKY, 5000].map(steps => captureOdds(mon(dex), {}, steps, NORMAL_DAY)), [base, base + 10, base + 20, base + 20].map(n => n / 100));
  }
  assert.equal(captureOdds(mon(382), { 382: 2 }, LUCKY, NORMAL_DAY), 0.2);
});

test("today (Legendary Day) removes all legendary restrictions, makes them common, and boosts catch odds by +50%", () => {
  assert.equal(isLegendaryDay(TODAY), true);
  // Every legendary is eligible anywhere with 0 luck and empty team
  for (const dex of [382, 383, 384, 380, 385, 494]) {
    for (const place of ["land", "shore", "surf"] as const) {
      assert.equal(eligibleLegend(mon(dex), [], 0, 20, 25, place, TODAY), true, `dex ${dex} unrestricted on ${place}`);
    }
  }
  // Catch rate boosted by +50 percentage points with the 35% cap removed
  assert.deepEqual([1, 2, 3, 4, 5, 10].map((s) => legendaryCatch(s, TODAY)), [0.6, 0.7, 0.8, 0.9, 1, 1]);
  assert.equal(captureOdds(mon(384), {}, 0, TODAY), 0.6);
  assert.equal(captureOdds(mon(382), { 382: 2 }, 0, TODAY), 0.7);
  // Common (~50%) legendary spawn share with 0 luck and empty team
  let seed = 1337, hit = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) if (monsters[encounter([], 0, 20, 25, "land", random, TODAY)].rarity === 3) hit++;
  assert.ok(hit > 1800 && hit < 2200, `expected ~50% legendary rate today, got ${hit}/4000`);
});

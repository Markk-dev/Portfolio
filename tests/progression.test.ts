import test from "node:test";
import assert from "node:assert/strict";
import { monsters } from "../lib/town/cast.ts";
import { grow, STEPS_PER_LEVEL } from "../lib/town/progression.ts";

test("travelling companions gain levels and evolve at their milestone", () => {
  const treecko = monsters.findIndex((m) => m.dex === 252);
  const start = grow(treecko, 5, 0, STEPS_PER_LEVEL);
  assert.equal(start.level, 6);
  assert.equal(start.evolved, false);
  const final = grow(treecko, 35, STEPS_PER_LEVEL - 1);
  assert.equal(monsters[final.species].dex, 254);
  assert.equal(final.level, 36);
  assert.equal(final.evolved, true);
  assert.equal(grow(final.species, 36, 0, STEPS_PER_LEVEL).evolved, false);
});

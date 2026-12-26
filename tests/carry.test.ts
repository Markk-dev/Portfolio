import test from "node:test";
import assert from "node:assert/strict";
import { carrierFor } from "../lib/town/carry.ts";
import { monsters } from "../lib/town/cast.ts";

const slot = (dex: number) => monsters.findIndex((m) => m.dex === dex);
test("land companions ride Water partners, while flying and Water companions do not", () => {
  const team = [252, 258, 328, 270, 276].map(slot);
  assert.equal(carrierFor(team, 0), 1);
  assert.equal(carrierFor(team, 2), 3);
  assert.equal(carrierFor(team, 1), -1);
  assert.equal(carrierFor(team, 4), -1);
  assert.equal(carrierFor([slot(328)], 0), -1);
});

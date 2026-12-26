import test from "node:test";
import assert from "node:assert/strict";
import { advanceBalls, BALL_WAIT } from "../lib/town/ball-room.ts";
import { BALL_SPOTS, inShore } from "../lib/town/map.ts";

test("three shared Pokéballs refill at new spots three minutes after a claim", () => {
  const start = advanceBalls(null, 20812, 1000, BALL_SPOTS.length);
  assert.equal(start.spots.length, 3);
  assert.equal(new Set(start.spots).size, 3);
  const taken = start.spots[0];
  const claim = advanceBalls(start.room, 20812, 1000, BALL_SPOTS.length, taken);
  assert.equal(claim.claimed, true);
  assert.equal(claim.spots.length, 2);
  assert.equal(advanceBalls(claim.room, 20812, 1001, BALL_SPOTS.length, taken).claimed, false);
  assert.equal(advanceBalls(claim.room, 20812, 1000 + BALL_WAIT - 1, BALL_SPOTS.length).spots.length, 2);
  const returnToTown = advanceBalls(claim.room, 20812, 1000 + BALL_WAIT, BALL_SPOTS.length);
  assert.equal(returnToTown.spots.length, 3);
  assert.equal(new Set(returnToTown.spots).size, 3);
  assert.notEqual(returnToTown.spots[0], taken);
  assert.ok(BALL_SPOTS.some(([x, y]) => inShore(x, y)));
});

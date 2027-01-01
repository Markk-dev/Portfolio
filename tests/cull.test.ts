import assert from "node:assert/strict";
import test from "node:test";
import { FrameBudget, SpatialGrid, compactInPlace, inFrustum, pointInFrustum, type Frustum } from "../lib/town/cull.ts";
import { H, TILE, W, things } from "../lib/town/map.ts";

test("inFrustum and pointInFrustum accurately clip boxes outside the camera viewport", () => {
  const view: Frustum = { x: 100, y: 80, w: 300, h: 200 };
  assert.equal(inFrustum(view, 120, 100, 32, 32), true);
  assert.equal(inFrustum(view, 80, 90, 24, 24), true); // overlaps left edge
  assert.equal(inFrustum(view, 60, 90, 40, 24), false); // touches right at x=100, strictly outside
  assert.equal(inFrustum(view, 405, 100, 32, 32), false);
  assert.equal(inFrustum(view, 405, 100, 32, 32, 10), true); // inside padded frustum
  assert.equal(pointInFrustum(view, 250, 180), true);
  assert.equal(pointInFrustum(view, 90, 180), false);
  assert.equal(pointInFrustum(view, 90, 180, 12), true);
});

test("SpatialGrid returns the exact same visible town props as a full scan, without duplicates", () => {
  const grid = new SpatialGrid<number>(W * TILE, H * TILE, 128);
  const boxes = things.map((t, i) => {
    const x = t.x * TILE, y = t.y * TILE, w = t.w * TILE, h = t.h * TILE;
    grid.insert(i, x, y, w, h);
    return { i, x, y, w, h };
  });

  const out: number[] = [];
  const cameras: Frustum[] = [
    { x: 0, y: 0, w: 280, h: 220 },
    { x: 260, y: 180, w: 300, h: 240 },
    { x: 520, y: 420, w: 320, h: 260 },
    { x: -40, y: 300, w: 240, h: 200 },
  ];

  for (const cam of cameras) {
    grid.query(cam, out);
    const expected = boxes.filter((b) => inFrustum(cam, b.x, b.y, b.w, b.h)).map((b) => b.i).sort((a, b) => a - b);
    const actual = [...out].sort((a, b) => a - b);
    assert.deepEqual(actual, expected);
    assert.equal(new Set(actual).size, actual.length, "multi-chunk props must never be returned twice");
    assert.ok(actual.length < boxes.length, "frustum query must cull off-screen world props");
  }
});

test("compactInPlace filters transient particles in place without losing order", () => {
  const pool = [1, 2, 3, 4, 5, 6];
  compactInPlace(pool, (n) => n % 2 === 0);
  assert.deepEqual(pool, [2, 4, 6]);
});

test("FrameBudget ignores tab-background spikes, steps into lite mode under load, and recovers cleanly", () => {
  const budget = new FrameBudget(false);
  // Tab background spikes (>120ms) must not trigger lite mode
  for (let i = 0; i < 10; i++) budget.sample(500);
  assert.equal(budget.lite, false);

  // Sustained slow frames (~40ms = 25fps) step down to lite mode after ~1.5s
  for (let i = 0; i < 70; i++) budget.sample(40);
  assert.equal(budget.lite, true);

  // Sustained smooth 60fps (~16ms) recovers back to full quality after ~4s
  for (let i = 0; i < 320; i++) budget.sample(16);
  assert.equal(budget.lite, false);
});

import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { monsters } from "../lib/town/cast.ts";
import type { BattleEvent } from "../lib/town/battle.ts";
import { movesets } from "../lib/town/moves.ts";
import { joints } from "../lib/town/battle-rig.ts";
import { closeUp, cueDuration, frameRate, hasMotion, motionFor, weightOf } from "../lib/town/battle-motion.ts";

const move: BattleEvent = { kind: "move", actor: "a", slot: 0, text: "", category: "Physical", move: "Tackle", power: 40 };
test("every selected move has explicit choreography and stepped timing", () => {
  for (const name of new Set(Object.values(movesets).flat())) {
    assert.ok(hasMotion(name), name);
    assert.ok(frameRate({ ...move, move: name }) <= 24);
  }
  const quick = { ...move, move: "Quick Attack" },
    growl = { ...move, category: "Status", move: "Growl" };
  assert.notEqual(motionFor(move), motionFor(quick));
  assert.ok(cueDuration(quick) < cueDuration(move));
  assert.ok(closeUp(growl));
  assert.equal(weightOf(growl), "none");
  assert.equal(weightOf({ ...move, immune: true }), "none");
  assert.equal(weightOf({ ...move, miss: true, critical: true }), "none");
  assert.equal(weightOf({ ...move, power: 90, effectiveness: 0.5 }), "light");
  assert.equal(weightOf({ ...move, loss: 0.21, power: 65 }), "solid");
  for (const heavy of [
    { ...move, critical: true },
    { ...move, loss: 0.61 },
    { ...move, knockout: true },
  ]) {
    assert.equal(weightOf(heavy), "heavy");
    assert.ok(cueDuration(heavy) >= 4000 && cueDuration(heavy) <= 5000);
  }
});
test("the complete roster has monochrome front, rear, breathing and contact frames", async () => {
  for (const { dex, name } of monsters) {
    assert.equal(joints[dex].length, 2);
    const { data, info } = await sharp("public/town/battle/" + dex + ".png")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [15 * 112, 224], name);
    const frames = Array.from({ length: 30 }, () => [] as number[]);
    for (let y = 0; y < 224; y++)
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 4;
        if (!data[i + 3]) continue;
        if (data[i] !== data[i + 1] || Math.abs(data[i] - data[i + 2]) > 8) assert.fail("Colored pixel in " + name);
        frames[Math.floor(y / 112) * 15 + Math.floor(x / 112)].push((y % 112) * 112 + (x % 112));
      }
    assert.ok(
      frames.every((frame) => frame.length > 80),
      name,
    );
    for (const i of [0, 15]) {
      assert.notDeepEqual(frames[i], frames[i + 2], name + " breath");
      assert.notDeepEqual(frames[i + 5], frames[i + 7], name + " strike");
    }
    assert.notDeepEqual(frames[0], frames[15], name + " back");
  }
});

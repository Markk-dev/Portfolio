import test from "node:test";
import assert from "node:assert/strict";
import { monsters } from "../lib/town/cast.ts";
import { chooseBattle, effectiveness, makeBattle, typesOf, validTeam } from "../lib/town/battle.ts";

const mon = (dex: number) => monsters.findIndex((m) => m.dex === dex);
const side = (id: string, team: number[]) => ({ id, name: id, team, levels: team.map((i) => monsters[i].level) });

test("type matchups combine weaknesses, resistances and immunities", () => {
  assert.equal(effectiveness("ELECTRIC", typesOf(mon(260))), 0);
  assert.equal(effectiveness("ELECTRIC", typesOf(mon(278))), 4);
  assert.equal(effectiveness("GROUND", typesOf(mon(384))), 0);
  assert.equal(effectiveness("FIRE", typesOf(mon(252))), 2);
  assert.equal(effectiveness("NORMAL", typesOf(mon(356))), 0);
  assert.deepEqual(typesOf(mon(494)), ["FIRE", "PSYCHIC"]);
  assert.equal(validTeam([mon(254), mon(257), mon(260)], [36, 36, 36]), true);
});

test("two trainers need three Pokémon and both choose before a turn resolves", () => {
  const a = side("a", [mon(255), mon(258), mon(252)]), b = side("b", [mon(252), mon(278), mon(280)]);
  assert.throws(() => makeBattle("bad", { ...a, team: a.team.slice(0, 2) }, b));
  const start = makeBattle("match", a, b);
  const waiting = chooseBattle(start, "a", { kind: "move", slot: 0 }, () => 0.5);
  assert.equal(waiting.turn, 1);
  assert.equal(waiting.b.team[0].hp, waiting.b.team[0].maxHp);
  const resolved = chooseBattle(waiting, "b", { kind: "move", slot: 0 }, () => 0.5);
  assert.equal(resolved.turn, 2);
  assert.ok(resolved.b.team[0].hp < resolved.b.team[0].maxHp);
  assert.equal(resolved.a.choice, null);
});

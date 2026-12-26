import test from "node:test";
import assert from "node:assert/strict";
import { monsters } from "../lib/town/cast.ts";
import { chooseBattle, effectiveness, makeBattle, typesOf, validTeam } from "../lib/town/battle.ts";
import { change, emptyRoom, status } from "../lib/town/battle-room.ts";
import { movesets, abilityFor } from "../lib/town/moves.ts";
import { pendingEvents, weightOf } from "../lib/town/battle-motion.ts";
import { Dex, toID } from "@pkmn/sim";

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
  const waiting = chooseBattle(start, "a", { kind: "move", slot: 0 });
  assert.equal(waiting.turn, 1);
  assert.equal(waiting.b.team[0].hp, waiting.b.team[0].maxHp);
  const resolved = chooseBattle(waiting, "b", { kind: "move", slot: 0 });
  assert.equal(resolved.turn, 2);
  assert.ok(resolved.b.team[0].hp < resolved.b.team[0].maxHp);
  assert.equal(resolved.a.choice, null);
});

test("every party species has four learnable moves and an ability belonging to it", () => {
  for (const m of monsters) {
    const species = Dex.species.get(m.name);
    assert.equal(species.num, m.dex);
    assert.ok(Object.values(species.abilities).includes(abilityFor(m.dex, species.abilities[0])));
    const sets = Dex.species.getFullLearnset(species.id);
    assert.equal(new Set(movesets[m.dex]).size, 4);
    for (const move of movesets[m.dex]) {
      assert.ok(sets.some(set => set.learnset?.[toID(move)]), m.name + " can't learn " + move);
    }
  }
});

const first = side("Alice", [mon(133), mon(25), mon(258)]);
const second = side("Bob", [mon(25), mon(255), mon(252)]);
const target = { ...second, t: second.team, p: [15, 10] };

test("ineligible, declined, cancelled and ignored challenges all end the sender's wait", () => {
  const room = emptyRoom();
  assert.throws(() => change(room, first, { action: "invite", target: { ...target, t: target.t.slice(0, 2) } }), /Bob needs/);
  assert.equal(status(room, first.id).outgoing, null);
  const invite = (t: number) => change(room, first, { action: "invite", target }, t).outgoing!;
  const o = invite(100);
  assert.throws(() => invite(110), /pending/);
  change(room, second, { action: "decline", id: o.id }, 200);
  assert.equal(status(room, first.id, 201).outgoing, null);
  assert.match(status(room, first.id, 202).notice!.text, /declined/);
  const next = invite(300);
  assert.throws(() => change(room, second, { action: "accept", id: o.id }, 301));
  change(room, first, { action: "cancel", id: next.id }, 310);
  assert.equal(status(room, second.id, 311).offer, null);
  const last = invite(400);
  const expired = status(room, first.id, last.until);
  assert.match(expired.notice!.text, /didn’t accept/);
  assert.equal(expired.outgoing, null);
  assert.equal(status(room, second.id, last.until).offer, null);
});

test("turns hide the opposing choice, play priority before a faster foe and apply Growl and PP", () => {
  const room = emptyRoom();
  const o = change(room, first, { action: "invite", target }).outgoing!;
  const { id, revision } = change(room, second, { action: "accept", id: o.id }).battle!;
  const move = (slot: number) => ({ action: "choose", id, revision, choice: { kind: "move", slot } } as const);
  change(room, first, move(1));
  const opponent = status(room, second.id).battle!;
  assert.equal(opponent.a.choice, null);
  assert.ok(!("simulation" in opponent));
  const turn = change(room, second, move(2)).battle!;
  assert.equal(turn.events[0].move, "Quick Attack");
  assert.ok(turn.events.some(e => e.text.includes("Attack fell")));
  assert.equal(turn.b.moves[2].pp, 39);
  assert.throws(() => change(room, first, move(1)), /ended/);
});

test("a fainted trainer must replace their Pokémon before either side can attack", () => {
  const b = makeBattle("match", { ...first, levels: [1, 10, 10] }, { ...second, levels: [100, 10, 10] });
  const waiting = chooseBattle(b, first.id, { kind: "move", slot: 0 });
  const fainted = chooseBattle(waiting, second.id, { kind: "move", slot: 1 });
  assert.deepEqual([fainted.a.need, fainted.b.need], ["switch", "wait"]);
  assert.equal(fainted.events.at(-1)?.kind, "faint");
  assert.throws(() => chooseBattle(fainted, first.id, { kind: "move", slot: 1 }));
  const next = chooseBattle(fainted, first.id, { kind: "switch", slot: 2 });
  assert.equal(next.a.active, 2);
  assert.equal(weightOf(fainted.events.find(e => e.kind === "move")!), "heavy");
  assert.deepEqual(pendingEvents(b.revision, next), [...fainted.events, ...next.events]);
  assert.deepEqual(pendingEvents(fainted.revision, next), next.events);
  assert.deepEqual(pendingEvents(next.revision, next), []);
  assert.equal(next.a.team[0].hp, 0);
  assert.equal(next.a.moves[0].name, "Water Gun");
});

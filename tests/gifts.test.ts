import test from "node:test";
import assert from "node:assert/strict";
import { change, emptyRoom, status } from "../lib/town/battle-room.ts";
import { deliveredParty } from "../lib/town/gifts.ts";
import { TEAM } from "../lib/town/cast.ts";

const a = { id: "a", name: "Alice", team: [0, 1, 1], levels: [5, 21, 33], growth: [0, 9, 13] };
const b = { id: "b", name: "Bob", team: [], levels: [], growth: [] };
const target = { id: b.id, name: b.name, t: b.team, p: [15, 12] };
const give = { action: "give" as const, target, slot: 2, progress: 13, present: a.team };
const full = Array<number>(TEAM).fill(1);

test("an accepted gift moves only the selected copy, with its level and progress, once per browser", () => {
  const room = emptyRoom();
  const offer = change(room, a, give, 0).gift!;
  assert.equal(deliveredParty(a, offer, a.id), null);
  assert.equal(status(room, "unrelated", 1).gift, null);
  assert.deepEqual(status(room, b.id, 2).gift, offer);
  const take = { action: "takeGift" as const, id: offer.id, present: a.team };
  assert.throws(() => change(room, a, take, 3), /recipient/);
  assert.throws(() => change(room, b, { action: "cancelGift", id: offer.id }, 3), /sender/);
  const gift = change(room, b, take, 4).gift!;
  assert.ok(gift.accepted);
  assert.deepEqual(change(room, a, { action: "cancelGift", id: gift.id }, 5).gift, gift);
  const afterA = deliveredParty(a, gift, a.id)!;
  const afterB = deliveredParty(b, gift, b.id)!;
  assert.deepEqual(afterA, { team: [0, 1], levels: [5, 21], growth: [0, 9], lastGift: gift.id });
  assert.deepEqual(afterB, { team: [1], levels: [33], growth: [13], lastGift: gift.id });
  assert.equal(deliveredParty(afterA, gift, a.id), afterA);
  assert.equal(deliveredParty(afterB, gift, b.id), afterB);
  assert.equal(deliveredParty({ ...a, levels: [5, 21, 34] }, gift, a.id), null);
  assert.equal(deliveredParty({ ...b, team: full }, gift, b.id), null);
  assert.equal(deliveredParty(b, gift, "unrelated"), null);
  const ack = { action: "ackGift" as const, id: gift.id };
  assert.equal(change(room, b, ack, 6).gift, null);
  assert.deepEqual(status(JSON.parse(JSON.stringify(room)), a.id, 60000).gift, gift);
  assert.equal(change(room, a, ack, 60001).gift, null);
  assert.deepEqual(room.gifts, {});
});

test("declined, cancelled, expired and disconnected gifts leave both parties intact", () => {
  const room = emptyRoom();
  const { id } = change(room, a, give, 0).gift!;
  change(room, b, { action: "declineGift", id }, 1);
  assert.match(status(room, a.id, 2).notice!.text, /declined/);
  const cancel = change(room, a, give, 3).gift!;
  change(room, a, { action: "cancelGift", id: cancel.id }, 4);
  assert.equal(status(room, b.id, 5).gift, null);
  const expired = change(room, a, give, 6).gift!;
  assert.throws(() => change(room, b, { action: "takeGift", id: expired.id, present: a.team }, 30006), /no longer/);
  assert.match(status(room, a.id, 30007).notice!.text, /in time/);
  const left = change(room, a, give, 30008).gift!;
  assert.equal(change(room, b, { action: "takeGift", id: left.id, present: null }, 30009).gift, null);
  assert.deepEqual(room.gifts, {});
});

test("gifts validate both parties, reject stale slots and cannot overlap a battle or another gift", () => {
  const room = emptyRoom();
  assert.throws(() => change(room, a, { ...give, target: { ...target, id: a.id } }), /another/);
  assert.throws(() => change(room, a, { ...give, target: { ...target, t: full } }), /full/);
  for (const invalid of [{ slot: -1 }, { slot: 6 }, { progress: 18 }, { present: [0, 1, 2] }]) {
    assert.throws(() => change(room, a, { ...give, ...invalid }), /party changed/);
  }
  const offer = change(room, a, give).gift!;
  assert.throws(() => change(room, a, give), /busy/);
  assert.throws(() => change(room, a, { action: "invite", target }), /gift/);
  assert.throws(() => change(room, { ...b, team: full }, { action: "takeGift", id: offer.id, present: a.team }), /room/);
  assert.equal(status(room, a.id).gift?.accepted, false);
  change(room, a, { action: "cancelGift", id: offer.id });
  change(room, a, { action: "invite", target: { ...target, t: [0, 1, 2] } });
  assert.throws(() => change(room, a, give), /busy/);
});

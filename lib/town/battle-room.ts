import { randomUUID } from "node:crypto";
import { chooseBattle, makeBattle, surrender, validTeam, type Battle, type BattleChoice, type Match, type Trainer } from "./battle.ts";

import { TEAM, monsters } from "./cast.ts";
import { partnerAt, type Gift } from "./gifts.ts";

const REPLY_WINDOW = 30_000;
export const RECEIPT_TTL_SECONDS = 30 * 86400;
type Opponent = { id: string; name: string; t: number[]; p: number[] };
type Offer = { id: string; from: Trainer; to: string; name: string; until: number; terrain: Battle["terrain"] };
type Notice = { id: string; text: string; at: number };
export type BattleStatus = {
  you: string;
  gift: Gift | null;
  offer: { id: string; from: string; until: number } | null;
  outgoing: { id: string; name: string; until: number } | null;
  notice: Notice | null;
  battle: Battle | null;
};
export type Room = {
  gifts: Record<string, Gift>;
  offers: Record<string, Offer>; notices: Record<string, Notice>;
  active: Record<string, string>; matches: Record<string, Match>;
};
export type RequestAction =
  | { action: "give"; target: Opponent; slot: number; progress: number; present: number[] }
  | { action: "takeGift"; id: string; present: number[] | null }
  | { action: "declineGift"; id: string }
  | { action: "cancelGift"; id: string }
  | { action: "ackGift"; id: string }
  | { action: "invite"; target: Opponent }
  | { action: "accept" | "decline" | "cancel" | "leave"; id: string }
  | { action: "choose"; id: string; revision: number; choice: BattleChoice };

export const emptyRoom = (): Room => ({ gifts: {}, offers: {}, notices: {}, active: {}, matches: {} });
function closeOffer(room: Room, offer: Offer, text: string, at: number) {
  delete room.offers[offer.to];
  if (text) room.notices[offer.from.id] = { id: offer.id, text, at };
}

function endGift(room: Room, gift: Gift, text: string, at: number) {
  delete room.gifts[gift.from];
  delete room.gifts[gift.to];
  if (text) room.notices[gift.from] = { id: gift.id, text, at };
}

function clean(room: Room, now: number) {
  room.gifts ??= {}; // Existing rooms may predate gifting.
  for (const [id, gift] of Object.entries(room.gifts)) {
    if (gift.accepted && now >= gift.until + RECEIPT_TTL_SECONDS * 1000) delete room.gifts[id];
    if (!gift.accepted && id === gift.from && now >= gift.until)
      endGift(room, gift, gift.recipient + " didn’t accept in time.", gift.until);
  }
  for (const o of Object.values(room.offers)) {
    if (now >= o.until) closeOffer(room, o, o.name + " didn’t accept in time.", o.until);
  }
  for (const [id, n] of Object.entries(room.notices)) if (now - n.at > 60_000) delete room.notices[id];
  for (const [id, b] of Object.entries(room.matches)) {
    if (now - b.at <= (b.winner ? 300_000 : 1_200_000)) continue;
    delete room.matches[id];
    for (const side of [b.a, b.b]) if (room.active[side.id] === id) delete room.active[side.id];
  }
}
const sent = (room: Room, id: string) => Object.values(room.offers).find(o => o.from.id === id);

export function status(room: Room, id: string, now = Date.now()): BattleStatus {
  clean(room, now);
  const o = room.offers[id], pending = sent(room, id), match = room.matches[room.active[id]];
  let battle: Battle | null = null;
  if (match) {
    // Keep the simulator seed and the other trainer's pending move on the server.
    const { simulation: _, ...view } = match;
    const other = match.a.id === id ? "b" : "a";
    battle = { ...view, [other]: { ...match[other], choice: null, moves: [] } };
  }
  return { you: id, battle, gift: room.gifts[id] ?? null, notice: room.notices[id] ?? null,
    offer: o ? { id: o.id, from: o.from.name, until: o.until } : null,
    outgoing: pending ? { id: pending.id, name: pending.name, until: pending.until } : null };
}

export function change(room: Room, me: Trainer, req: RequestAction, now = Date.now()) {
  clean(room, now);
  const match = room.matches[room.active[me.id]];
  const ready = (trainer: Trainer) => validTeam(trainer.team, trainer.levels);
  const pending = room.gifts[me.id];
  switch (req.action) {
    case "give": {
      const p = req.target;
      if (me.id === p.id) throw new Error("Choose another trainer.");
      if ([me.id, p.id].some(id => room.active[id] || room.offers[id] || sent(room, id) || room.gifts[id]))
        throw new Error("One trainer is busy. Try again shortly.");
      if (p.t.length >= TEAM) throw new Error(p.name + "’s party is full.");
      if (!Array.isArray(me.team) || !Array.isArray(me.levels)) throw new Error("Invalid party.");
      const partner = partnerAt(me, req.slot, req.progress);
      if (!partner || req.present[req.slot] !== partner.species) throw new Error("Your party changed. Try again.");
      const gift: Gift = { ...partner, id: randomUUID(), from: me.id, sender: me.name, to: p.id, recipient: p.name,
        until: now + REPLY_WINDOW, accepted: false };
      room.gifts[me.id] = room.gifts[p.id] = gift;
      delete room.notices[me.id]; delete room.notices[p.id];
      break;
    }
    case "ackGift":
      // Each browser confirms its own persisted update independently.
      if (pending?.accepted && pending.id === req.id) delete room.gifts[me.id];
      break;
    case "cancelGift": case "declineGift": case "takeGift": {
      if (!pending || pending.id !== req.id) throw new Error("This gift is no longer open.");
      if (pending.accepted) break;
      if (req.action === "cancelGift") {
        if (pending.from !== me.id) throw new Error("Only the sender can cancel.");
        endGift(room, pending, "", now);
        break;
      }
      if (pending.to !== me.id) throw new Error("Only the recipient can accept.");
      if (req.action === "declineGift") {
        endGift(room, pending, me.name + " declined " + monsters[pending.species].name + ".", now);
        break;
      }
      if (req.present?.[pending.slot] !== pending.species) {
        endGift(room, pending, "The gift was cancelled.", now);
        room.notices[me.id] = { id: pending.id, text: "The sender is no longer available.", at: now };
        break;
      }
      if (!Array.isArray(me.team) || me.team.length >= TEAM) throw new Error("Make room in your party first.");
      room.gifts[me.id] = room.gifts[pending.from] = { ...pending, accepted: true };
      break;
    }
    case "invite": {
      const p = req.target;
      if (me.id === p.id) throw new Error("Choose another trainer.");
      if (pending || room.gifts[p.id]) throw new Error("Finish the Pokémon gift first.");
      if (!ready(me)) throw new Error("You need at least three Pokémon.");
      if (p.t.length < 3) throw new Error(p.name + " needs at least three Pokémon to battle.");
      if (match || room.active[p.id]) throw new Error("One trainer is already battling.");
      if ([me.id, p.id].some(id => room.offers[id] || sent(room, id))) throw new Error("A challenge is already pending.");
      const y = p.p.at(-1)!;
      delete room.notices[me.id];
      room.offers[p.id] = { id: randomUUID(), from: me, to: p.id, name: p.name, until: now + REPLY_WINDOW,
        terrain: y >= 38 ? "water" : y <= 12 ? "rock" : "grass" };
      break;
    }
    case "cancel": {
      const o = sent(room, me.id);
      if (o?.id === req.id) closeOffer(room, o, "", now);
      break;
    }
    case "accept": case "decline": {
      const o = room.offers[me.id];
      if (!o || o.id !== req.id) throw new Error("That challenge is no longer open.");
      if (!ready(me) || req.action === "decline") {
        closeOffer(room, o, o.name + (ready(me) ? " declined your challenge." : " needs at least three Pokémon to battle."), now);
        break;
      }
      if (match || room.active[o.from.id]) throw new Error("One trainer is already battling.");
      const id = randomUUID();
      room.matches[id] = makeBattle(id, o.from, me, now, o.terrain);
      room.active[me.id] = room.active[o.from.id] = id;
      delete room.notices[me.id];
      closeOffer(room, o, "", now);
      break;
    }
    case "choose":
      if (!match || req.id !== match.id || match.revision !== req.revision) throw new Error("That turn has ended.");
      room.matches[match.id] = chooseBattle(match, me.id, req.choice);
      break;
    case "leave":
      if (match && req.id === match.id) {
        if (!match.winner) room.matches[match.id] = surrender(match, me.id);
        delete room.active[me.id];
      }
  }
  return status(room, me.id, now);
}

import { randomUUID } from "node:crypto";
import { hasRedis, withRedis } from "../redis";
import { chooseBattle, makeBattle, surrender, validTeam, type Battle, type BattleChoice } from "./battle";

type Trainer = { id: string; name: string; team: number[]; levels: number[] };
export type Offer = { from: Trainer; to: string; at: number };
type Room = { offers: Record<string, Offer>; active: Record<string, string>; matches: Record<string, Battle> };
export type BattleStatus = { offer: Offer | null; battle: Battle | null };
const empty = (): Room => ({ offers: {}, active: {}, matches: {} });
const KEY = `${process.env.NODE_ENV === "production" ? "portfolio" : "portfolio-dev"}:town:battles`;
const LOCK = `${KEY}:lock`;
let local = empty();

const clean = (room: Room, now: number) => {
  for (const [id, offer] of Object.entries(room.offers)) if (now - offer.at > 60_000) delete room.offers[id];
  for (const [id, battle] of Object.entries(room.matches)) if (now - battle.at > (battle.winner ? 300_000 : 1_200_000)) {
    delete room.matches[id];
    if (room.active[battle.a.id] === id) delete room.active[battle.a.id];
    if (room.active[battle.b.id] === id) delete room.active[battle.b.id];
  }
};
const status = (room: Room, id: string): BattleStatus => ({ offer: room.offers[id] ?? null, battle: room.matches[room.active[id]] ?? null });
const change = (room: Room, me: Trainer, action: string, target?: string, choice?: BattleChoice) => {
  const now = Date.now(); clean(room, now);
  const current = status(room, me.id);
  if (action === "invite") {
    if (!target || target === me.id || !/^[a-f0-9]{10}$/.test(target)) throw new Error("Choose another trainer in town.");
    if (!validTeam(me.team, me.levels)) throw new Error("Bring at least three Pokémon to challenge someone.");
    if (current.battle || room.active[target]) throw new Error("One trainer is already battling.");
    room.offers[target] = { from: me, to: target, at: now };
  } else if (action === "decline") {
    delete room.offers[me.id];
  } else if (action === "accept") {
    const offer = room.offers[me.id];
    if (!offer || now - offer.at > 60_000) throw new Error("The challenge has expired.");
    if (!validTeam(me.team, me.levels)) throw new Error("Bring at least three Pokémon to accept.");
    if (room.active[offer.from.id] || current.battle) throw new Error("One trainer is already battling.");
    const id = randomUUID(); room.matches[id] = makeBattle(id, offer.from, me, now);
    room.active[offer.from.id] = room.active[me.id] = id;
    delete room.offers[me.id];
  } else if (action === "choose") {
    if (!current.battle || !choice) throw new Error("There is no active battle.");
    room.matches[current.battle.id] = chooseBattle(current.battle, me.id, choice);
  } else if (action === "leave") {
    if (current.battle) {
      if (!current.battle.winner) room.matches[current.battle.id] = surrender(current.battle, me.id);
      delete room.active[me.id];
    }
  }
  return status(room, me.id);
};

export async function readBattle(id: string): Promise<BattleStatus> {
  if (!hasRedis()) { clean(local, Date.now()); return status(local, id); }
  const raw = await withRedis((r) => r.get(KEY));
  const room = raw ? JSON.parse(raw) as Room : empty();
  clean(room, Date.now());
  return status(room, id);
}

export async function writeBattle(me: Trainer, action: string, target?: string, choice?: BattleChoice): Promise<BattleStatus> {
  if (!hasRedis()) return change(local, me, action, target, choice);
  const token = randomUUID();
  let held = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    held = (await withRedis((r) => r.set(LOCK, token, { NX: true, PX: 3000 }))) === "OK";
    if (held) break;
    await new Promise((resolve) => setTimeout(resolve, 35 + attempt * 15));
  }
  if (!held) throw new Error("The battle room is busy. Try again.");
  try {
    const raw = await withRedis((r) => r.get(KEY)), room = raw ? JSON.parse(raw) as Room : empty();
    const result = change(room, me, action, target, choice);
    await withRedis((r) => r.set(KEY, JSON.stringify(room), { EX: 3600 }));
    return result;
  } finally {
    await withRedis((r) => r.eval("if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0", { keys: [LOCK], arguments: [token] })).catch(() => {});
  }
}

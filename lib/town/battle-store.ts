import { randomUUID } from "node:crypto";
import { hasRedis, withRedis } from "../redis";
import type { Trainer } from "./battle";
import { RECEIPT_TTL_SECONDS, change, emptyRoom, status, type BattleStatus, type RequestAction, type Room } from "./battle-room";

const KEY = `${process.env.NODE_ENV === "production" ? "portfolio" : "portfolio-dev"}:town:battles:v2`;
const LOCK = `${KEY}:lock`;
const local = emptyRoom();

export async function readBattle(id: string): Promise<BattleStatus> {
  if (!hasRedis()) return status(local, id);
  const raw = await withRedis((r) => r.get(KEY));
  return status(raw ? JSON.parse(raw) as Room : emptyRoom(), id);
}

export async function writeBattle(me: Trainer, req: RequestAction): Promise<BattleStatus> {
  if (!hasRedis()) return change(local, me, req);
  const token = randomUUID();
  let held = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    held = (await withRedis((r) => r.set(LOCK, token, { NX: true, PX: 3000 }))) === "OK";
    if (held) break;
    await new Promise((resolve) => setTimeout(resolve, 35 + attempt * 15));
  }
  if (!held) throw new Error("The battle room is busy. Try again.");
  try {
    const raw = await withRedis((r) => r.get(KEY)), room = raw ? JSON.parse(raw) as Room : emptyRoom();
    const result = change(room, me, req);
    const keep = Object.values(room.gifts).some(g => g.accepted) ? RECEIPT_TTL_SECONDS : 3600;
    const saved = await withRedis((r) => r.eval(
      "if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3]) return 1",
      { keys: [LOCK, KEY], arguments: [token, JSON.stringify(room), String(keep)] }));
    if (!saved) throw new Error("Battle changed. Please try again.");
    return result;
  } finally {
    await withRedis((r) => r.eval("if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0", { keys: [LOCK], arguments: [token] })).catch(() => {});
  }
}

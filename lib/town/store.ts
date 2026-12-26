import { countHere, countKey } from "../chat/store";
import { hasRedis, withRedis } from "../redis";
import type { Player } from "./wire";

const TOWN = `${process.env.NODE_ENV === "production" ? "portfolio" : "portfolio-dev"}:town`;
const GONE = 6_000; // someone who has not been heard from for this long has left
export const SEATS = 24;

type Row = Omit<Player, "age"> & { since: number; at: number };
const runtime = globalThis as typeof globalThis & { townPlayers?: Map<string, string> };
const local = runtime.townPlayers ??= new Map<string, string>();

/** Use the team reported by the other player, including changes since the last poll. */
export async function townPlayer(id: string) {
  const raw = hasRedis() ? await withRedis(r => r.hGet(TOWN, id)) : local.get(id);
  if (!raw) return null;
  const row = JSON.parse(raw) as Row;
  return Date.now() - row.at <= GONE ? row : null;
}

/** Saves where one visitor is and returns everyone, with the number of chat messages today, in a single trip to Redis. */
export async function stand(me: Omit<Player, "age">, since: number): Promise<{ players: Player[]; full: boolean; said: number }> {
  const now = Date.now(), row = JSON.stringify({ ...me, since, at: now } satisfies Row);
  let rows: Record<string, string>, said = 0;
  if (hasRedis()) {
    const [, , count, all] = (await withRedis((r) => r.multi().hSet(TOWN, me.id, row).expire(TOWN, 60).get(countKey()).hGetAll(TOWN).exec())) as unknown as [unknown, unknown, string | null, Record<string, string>];
    rows = all; said = Number(count ?? 0);
  } else { local.set(me.id, row); rows = Object.fromEntries(local); said = countHere(); }

  const leave: string[] = [], here: Row[] = [];
  for (const [id, raw] of Object.entries(rows)) { const p = JSON.parse(raw) as Row; if (now - p.at > GONE) leave.push(id); else here.push(p); }
  here.sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1));
  const full = here.findIndex((p) => p.id === me.id) >= SEATS;
  if (full) leave.push(me.id);
  if (leave.length) {
    if (hasRedis()) withRedis((r) => r.hDel(TOWN, leave)).catch(() => {});
    else leave.forEach((id) => local.delete(id));
  }
  return { players: here.slice(0, SEATS).map(({ since: _, at, ...p }) => ({ ...p, age: Math.max(0, now - at) })), full, said };
}

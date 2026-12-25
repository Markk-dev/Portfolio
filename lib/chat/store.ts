import { createHash } from "node:crypto";
import { hasRedis, withRedis } from "../redis";
import { chatDay, nextMidnight } from "./day";
import { EVERYONE_RULE, LIMIT_SCRIPT, MemoryLimiter, SEND_RULES } from "./limits";

/** "by" is the sender's public id, the same one they have in the town. */
export type Message = { id: string; by?: string; name: string; text: string; face: number; place: string; at: number };
export type Snapshot = { messages: Message[]; count: number };

const KEEP = 150; // messages kept per day
const HERE_FOR = 75_000; // a visitor counts as present for this long after their last ping
const MAX_HERE = 500;
const NAMED = 24; // people listed at once
const REST = 20_000; // the same visitor is written at most this often
const PREFIX = process.env.NODE_ENV === "production" ? "portfolio" : "portfolio-dev";
const key = {
  day: (d: string) => `${PREFIX}:chat:${d}`,
  count: (d: string) => `${PREFIX}:chat:${d}:count`,
  limit: (who: string, i: number) => `${PREFIX}:limit:${who}:${i}`,
  here: `${PREFIX}:visitors`,
  who: `${PREFIX}:visitors:who`,
};

/** Used in local development when there is no REDIS_URL. */
const local = { day: "", messages: [] as Message[], count: 0, here: new Map<string, { at: number; who: string }>(), limiter: new MemoryLimiter() };
const localToday = () => {
  if (local.day !== chatDay()) Object.assign(local, { day: chatDay(), messages: [], count: 0 });
  return local;
};

let cached: { at: number; day: string; value: Promise<Snapshot> } | null = null;

/** Where today's number of messages is kept. The town reads it along with everyone's place, so a new message is noticed at once. */
export const countKey = () => key.count(chatDay());
export const countHere = () => localToday().count;

const FRESH = 700, LEAST = 120; // milliseconds
/**
 * Today's messages. Each server reads Redis at most once every 0.7 seconds, however many people are polling.
 * "least" is how many messages the caller already knows of: an older copy is not good enough for them.
 */
export async function readToday(least = 0): Promise<Snapshot> {
  const day = chatDay();
  if (cached && cached.day === day && Date.now() - cached.at < FRESH) {
    const { at, value } = cached, kept = await value;
    if (kept.count >= least || Date.now() - at < LEAST) return kept;
  }
  const value = hasRedis()
    ? withRedis(async (r) => {
        const [rows, count] = await Promise.all([r.lRange(key.day(day), -KEEP, -1), r.get(key.count(day))]);
        return { messages: rows.map((row) => JSON.parse(row) as Message), count: Number(count ?? rows.length) };
      })
    : Promise.resolve({ messages: [...localToday().messages], count: localToday().count });
  cached = { at: Date.now(), day, value };
  value.catch(() => { cached = null; });
  return value;
}

/** Milliseconds this visitor has to wait before sending again, or 0. */
export async function takeSendSlot(who: string): Promise<number> {
  const rules = [...SEND_RULES, EVERYONE_RULE];
  if (!hasRedis()) {
    for (const [i, rule] of rules.entries()) { const wait = local.limiter.hit(`${i < 3 ? who : "all"}:${i}`, rule); if (wait) return wait; }
    return 0;
  }
  return withRedis(async (r) =>
    Number(await r.eval(LIMIT_SCRIPT, { keys: rules.map((_, i) => key.limit(i < 3 ? who : "all", i)), arguments: rules.flatMap((x) => [String(x.limit), String(x.windowMs)]) })),
  );
}

export async function addMessage(message: Message): Promise<void> {
  cached = null;
  if (!hasRedis()) {
    const today = localToday();
    today.messages = [...today.messages, message].slice(-KEEP);
    today.count++;
    return;
  }
  const day = chatDay(message.at), until = nextMidnight(message.at);
  await withRedis((r) =>
    r.multi().rPush(key.day(day), JSON.stringify(message)).lTrim(key.day(day), -KEEP, -1).expireAt(key.day(day), until).incr(key.count(day)).expireAt(key.count(day), until).exec(),
  );
  cached = null;
}

export type Person = { id: string; name: string; face: number };
export type Here = { online: number; people: Person[] };
type Visitor = Omit<Person, "id">;

const written = new Map<string, { at: number; who: string }>();
let seen: { at: number; value: Promise<Here> } | null = null;

const summary = (count: number, rows: { visitor: string; who: string | null }[]): Here => ({
  online: count,
  people: rows.flatMap(({ visitor, who }) => {
    if (!who) return [];
    const v = JSON.parse(who) as Visitor;
    return [{ id: publicId(visitor), name: v.name, face: v.face }];
  }),
});

/** What other visitors see in place of the private visitor id. */
export const publicId = (visitor: string) => createHash("sha256").update(`room|${visitor}`).digest("hex").slice(0, 10);

/** Who is here, newest first. Read at most once a second on each server, however many people are on the site. */
function readHere(): Promise<Here> {
  if (seen && Date.now() - seen.at < 1000) return seen.value;
  const since = Date.now() - HERE_FOR;
  const value = hasRedis()
    ? withRedis(async (r) => {
        const gone = await r.zRangeByScore(key.here, 0, since);
        if (gone.length) await r.multi().zRem(key.here, gone).hDel(key.who, gone).exec();
        const [count, ids] = await Promise.all([r.zCard(key.here), r.zRange(key.here, 0, NAMED - 1, { REV: true })]);
        const who = ids.length ? await r.hmGet(key.who, ids) : [];
        return summary(count, ids.map((visitor, i) => ({ visitor, who: who[i] ?? null })));
      })
    : Promise.resolve().then(() => {
        for (const [id, v] of local.here) if (v.at < since) local.here.delete(id);
        return summary(local.here.size, [...local.here].reverse().slice(0, NAMED).map(([visitor, v]) => ({ visitor, who: v.who })));
      });
  seen = { at: Date.now(), value };
  value.catch(() => { seen = null; });
  return value;
}

/** Marks a visitor as here, then returns everyone who is. Nothing is written while nothing has changed. */
export async function visit(visitor: string, person: Visitor): Promise<Here> {
  const now = Date.now(), who = JSON.stringify(person), last = written.get(visitor);
  if (!last || last.who !== who || now - last.at > REST) {
    if (written.size > 5000) written.clear();
    written.set(visitor, { at: now, who });
    if (!last) seen = null; // a newcomer should see themselves straight away
    if (!hasRedis()) { local.here.delete(visitor); local.here.set(visitor, { at: now, who }); }
    else await withRedis(async (r) => {
      if (!last && (await r.zCard(key.here)) >= MAX_HERE) return;
      await r.multi().zAdd(key.here, { score: now, value: visitor }).hSet(key.who, visitor, who).expire(key.here, 300).expire(key.who, 300).exec();
    });
  }
  return readHere();
}

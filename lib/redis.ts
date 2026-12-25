import { createClient } from "redis";

type Client = ReturnType<typeof open>;
const PAUSE_AFTER_FAILURE = 15_000;

const shared = globalThis as unknown as { redis?: Promise<Client> | null; redisDownUntil?: number };

function open() {
  return createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
    socket: { connectTimeout: 4000, reconnectStrategy: (tries) => (tries > 3 ? false : 200 * 2 ** tries) },
  });
}

export class RedisDown extends Error {}
export const hasRedis = () => Boolean(process.env.REDIS_URL);

/**
 * One connection per server instance, shared by every request. When Redis fails, callers get
 * RedisDown straight away for 15 seconds instead of each one waiting on a dead connection.
 */
export async function withRedis<T>(run: (client: Client) => Promise<T>): Promise<T> {
  if ((shared.redisDownUntil ?? 0) > Date.now()) throw new RedisDown("Redis is paused after a failure");
  try {
    if (!shared.redis) {
      const client = open();
      client.on("error", () => {}); // failures surface through the calls below
      shared.redis = client.connect().then(() => client);
    }
    const client = await shared.redis;
    return await Promise.race([
      run(client),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Redis timed out")), 4000).unref?.()),
    ]);
  } catch (error) {
    const stale = shared.redis;
    shared.redis = null;
    shared.redisDownUntil = Date.now() + PAUSE_AFTER_FAILURE;
    stale?.then((c) => c.destroy()).catch(() => {});
    console.error("Redis:", error instanceof Error ? error.message : error);
    throw new RedisDown("Redis is unavailable");
  }
}

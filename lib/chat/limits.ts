export type Rule = { limit: number; windowMs: number };

// Sending: one message every 3 seconds, 10 a minute and 80 a day per visitor, and 90 a minute for everyone together.
export const SEND_RULES: Rule[] = [{ limit: 1, windowMs: 3_000 }, { limit: 10, windowMs: 60_000 }, { limit: 80, windowMs: 86_400_000 }];
export const EVERYONE_RULE: Rule = { limit: 90, windowMs: 60_000 };

const REPEAT = 60_000;
/** True when someone sends the same words twice in a row within a minute, whatever the capitals or spaces. */
export function isRepeat(messages: { by?: string; text: string; at: number }[], by: string, text: string, now = Date.now()): boolean {
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, "") || t.trim(), last = messages.findLast((m) => m.by === by);
  return Boolean(last && now - last.at < REPEAT && plain(last.text) === plain(text));
}

type Slot = { count: number; resetAt: number };

/** Fixed-window counter kept in this server's memory. Cheap enough to guard every request. */
export class MemoryLimiter {
  private slots = new Map<string, Slot>();
  private maxKeys: number;
  constructor(maxKeys = 5000) { this.maxKeys = maxKeys; }

  /** Milliseconds to wait, or 0 when the request may go ahead. */
  hit(key: string, { limit, windowMs }: Rule, now = Date.now()): number {
    const slot = this.slots.get(key);
    if (!slot || slot.resetAt <= now) {
      if (this.slots.size >= this.maxKeys) this.sweep(now);
      this.slots.set(key, { count: 1, resetAt: now + windowMs });
      return 0;
    }
    if (slot.count >= limit) return slot.resetAt - now;
    slot.count++;
    return 0;
  }

  private sweep(now: number) {
    for (const [k, s] of this.slots) if (s.resetAt <= now) this.slots.delete(k);
    // still full: drop the oldest entries so memory stays bounded
    for (const k of this.slots.keys()) { if (this.slots.size < this.maxKeys) break; this.slots.delete(k); }
  }
}

/** Checks every window first, then counts, so a refused message does not use up the allowance. */
export const LIMIT_SCRIPT = `
local wait = 0
for i, key in ipairs(KEYS) do
  if tonumber(redis.call('GET', key) or '0') >= tonumber(ARGV[i * 2 - 1]) then
    local ttl = redis.call('PTTL', key)
    if ttl > wait then wait = ttl end
  end
end
if wait > 0 then return wait end
for i, key in ipairs(KEYS) do
  if redis.call('INCR', key) == 1 then redis.call('PEXPIRE', key, ARGV[i * 2]) end
end
return 0`;

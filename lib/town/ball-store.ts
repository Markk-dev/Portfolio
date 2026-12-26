import { hasRedis, withRedis } from "../redis";
import { BALL_SPOTS } from "./map";
import { advanceBalls, type BallRoom } from "./ball-room";

const KEY = `${process.env.NODE_ENV === "production" ? "portfolio" : "portfolio-dev"}:town:balls`;
let local: BallRoom | null = null;

// One atomic Redis operation prevents two players from collecting the same ball.
const SCRIPT = `
local raw = redis.call('GET', KEYS[1])
local room = raw and cjson.decode(raw) or {day=-1, slots={}}
local day, now, claim, total = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local changed, claimed = false, false
local function place(i)
  local slot = room.slots[i]
  local start = (day * 131 + i * 37 + slot.round * 53) % total
  for offset=0,total-1 do
    local candidate = (start + offset) % total
    local used = false
    for j=1,#room.slots do
      if j ~= i and room.slots[j].due == 0 and room.slots[j].pos == candidate then used = true end
    end
    if not used then return candidate end
  end
  return start
end
if room.day ~= day or #room.slots ~= 3 then
  room = {day=day, slots={}}
  for i=1,3 do
    room.slots[i] = {pos=-1, due=0, round=0}
    room.slots[i].pos = place(i)
  end
  changed = true
end
for i=1,3 do
  local slot = room.slots[i]
  if slot.due > 0 and slot.due <= now then
    slot.round = slot.round + 1
    slot.due = 0
    slot.pos = place(i)
    changed = true
  end
end
if claim >= 0 then
  for i=1,3 do
    local slot = room.slots[i]
    if slot.pos == claim and slot.due == 0 then
      slot.due = now + 180000
      claimed, changed = true, true
      break
    end
  end
end
if changed then redis.call('SET', KEYS[1], cjson.encode(room), 'EX', 172800) end
local spots = {}
for i=1,3 do if room.slots[i].due == 0 then table.insert(spots, room.slots[i].pos) end end
return cjson.encode({spots=spots, claimed=claimed})
`;

export async function ballRoom(claim = -1): Promise<{ spots: number[]; claimed: boolean }> {
  const now = Date.now(), day = Math.floor(now / 86_400_000), total = BALL_SPOTS.length;
  if (hasRedis()) {
    const result = await withRedis((r) => r.eval(SCRIPT, { keys: [KEY], arguments: [day, now, claim, total].map(String) }));
    return JSON.parse(String(result)) as { spots: number[]; claimed: boolean };
  }
  const next = advanceBalls(local, day, now, total, claim);
  local = next.room;
  return { spots: next.spots, claimed: next.claimed };
}

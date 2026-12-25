import { checkName } from "@/lib/chat/moderation";
import { callerId, faceFrom, readBody, tooMany, visitorKey } from "@/lib/chat/request";
import { publicId } from "@/lib/chat/store";
import { MemoryLimiter } from "@/lib/chat/limits";
import { monsters } from "@/lib/town/cast";
import { H, W } from "@/lib/town/map";
import { stand } from "@/lib/town/store";
import { unpack } from "@/lib/town/wire";

const pace = new MemoryLimiter(), names = new Map<string, string>();
const headers = { "Cache-Control": "no-store" };

/** The name floats over their head, so it passes the same filter as the chat. */
function shown(raw: unknown): string {
  if (typeof raw !== "string" || !raw || raw.length > 60) return "guest";
  let name = names.get(raw);
  if (name === undefined) {
    const checked = checkName(raw);
    name = checked.ok ? checked.value : "guest";
    if (names.size > 1000) names.clear();
    names.set(raw, name);
  }
  return name;
}

export async function POST(request: Request) {
  const limited = tooMany(request, "town", { limit: 6000, windowMs: 60_000 }); // a classroom behind one address
  if (limited) return limited;
  const body = await readBody(request, 1024);
  if (body instanceof Response) return body;
  if (pace.hit(visitorKey(request, body.visitor), { limit: 90, windowMs: 10_000 })) return Response.json({ error: "Too fast." }, { status: 429, headers: { "Retry-After": "2" } });

  const me = unpack(body.me, W, H, monsters.length);
  if (!me) return Response.json({ error: "The request could not be read." }, { status: 400 });
  const visitor = typeof body.visitor === "string" && /^[a-z0-9-]{8,40}$/i.test(body.visitor) ? body.visitor : callerId(request), id = publicId(visitor);
  const now = Date.now(), since = typeof body.since === "number" && body.since > now - 43_200_000 && body.since <= now ? body.since : now;
  try {
    return Response.json({ you: id, ...(await stand({ ...me, id, name: shown(body.name), face: faceFrom(body.face) }, since)) }, { headers });
  } catch {
    // without the shared store everyone can still explore, on their own
    return Response.json({ you: id, players: [], full: true }, { headers });
  }
}

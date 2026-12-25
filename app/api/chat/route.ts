import { isRepeat } from "@/lib/chat/limits";
import { checkName, checkText } from "@/lib/chat/moderation";
import { callerId, faceFrom, placeFrom, readBody, slowDown, tooMany, visitorKey } from "@/lib/chat/request";
import { addMessage, publicId, readToday, takeSendSlot, type Message } from "@/lib/chat/store";

const resting = () => Response.json({ error: "The chat is resting. Please try again in a minute." }, { status: 503, headers: { "Retry-After": "30" } });

export async function GET(request: Request) {
  const limited = tooMany(request, "read", { limit: 1200, windowMs: 60_000 }); // a classroom behind one address
  if (limited) return limited;
  try {
    return Response.json(await readToday(Number(new URL(request.url).searchParams.get("after")) || 0), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return resting();
  }
}

export async function POST(request: Request) {
  // one address can hold a whole classroom, so it gets more room than one visitor does
  const limited = tooMany(request, "send", { limit: 40, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readBody(request);
  if (body instanceof Response) return body;

  const name = checkName(body.name);
  if (!name.ok) return Response.json({ error: name.reason, field: "name" }, { status: 422 });
  // the name step asks for a check before anything is sent
  if (body.checkOnly === true) return Response.json({ ok: true, name: name.value });
  const text = checkText(body.text);
  if (!text.ok) return Response.json({ error: text.reason, field: "text" }, { status: 422 });

  const visitor = typeof body.visitor === "string" && /^[a-z0-9-]{8,40}$/i.test(body.visitor) ? body.visitor : callerId(request), by = publicId(visitor);
  try {
    if (isRepeat((await readToday()).messages, by, text.value)) return Response.json({ error: "You just said that.", field: "text" }, { status: 422 });
    const wait = await takeSendSlot(visitorKey(request, body.visitor));
    if (wait) return slowDown(wait);
    const message: Message = { id: crypto.randomUUID(), by, name: name.value, text: text.value, face: faceFrom(body.face), place: placeFrom(request), at: Date.now() };
    await addMessage(message);
    return Response.json({ message }, { status: 201 });
  } catch {
    return resting();
  }
}

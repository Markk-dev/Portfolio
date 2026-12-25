import { checkName } from "@/lib/chat/moderation";
import { callerId, faceFrom, readBody, tooMany } from "@/lib/chat/request";
import { publicId, visit } from "@/lib/chat/store";

export async function POST(request: Request) {
  // generous, because a whole classroom can share one address
  const limited = tooMany(request, "here", { limit: 600, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readBody(request);
  if (body instanceof Response) return body;

  const visitor = typeof body.visitor === "string" && /^[a-z0-9-]{8,40}$/i.test(body.visitor) ? body.visitor : callerId(request);
  // other visitors can see the name, so it passes the same filter as the chat
  const name = checkName(body.name);
  try {
    const here = await visit(visitor, { name: name.ok ? name.value : "", face: faceFrom(body.face) });
    return Response.json({ ...here, you: publicId(visitor) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ online: 0, people: [], you: "" }, { headers: { "Cache-Control": "no-store" } });
  }
}

import { checkName } from "@/lib/chat/moderation";
import { publicId } from "@/lib/chat/store";
import { readBattle, writeBattle } from "@/lib/town/battle-store";
import { faceFrom, readBody } from "@/lib/chat/request";
import { townPlayer } from "@/lib/town/store";
import { type BattleChoice } from "@/lib/town/battle";

const headers = { "Cache-Control": "no-store" };
const idOf = (raw: unknown) => typeof raw === "string" && /^[a-z0-9-]{8,40}$/i.test(raw) ? publicId(raw) : null;
export async function GET(request: Request) {
  const id = idOf(new URL(request.url).searchParams.get("visitor"));
  if (!id) return Response.json({ error: "Visitor missing." }, { status: 400, headers });
  try { return Response.json(await readBattle(id), { headers }); }
  catch { return Response.json({ error: "Battle room unavailable." }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const id = idOf(body.visitor), checked = checkName(body.name);
  const invalid = () => Response.json({ error: "Invalid challenge." }, { status: 400, headers });
  if (!id || !checked.ok) return invalid();
  const me = { id, name: checked.value, face: faceFrom(body.face), team: body.team as number[], levels: body.levels as number[] };
  const { action } = body;
  try {
    if (action === "invite" || action === "give") {
      if (typeof body.target !== "string" || !/^[a-f0-9]{10}$/.test(body.target)) return invalid();
      const target = await townPlayer(body.target);
      if (!target) throw new Error("That trainer has left town.");
      if (action === "give") {
        const sender = await townPlayer(id);
        if (!sender) throw new Error("Reconnect to town before giving a Pokémon.");
        return Response.json(await writeBattle(me, { action, target, present: sender.t, slot: body.slot as number, progress: body.progress as number }), { headers });
      }
      return Response.json(await writeBattle(me, { action, target }), { headers });
    }
    if (typeof body.id !== "string") return invalid();
    if (action === "takeGift") {
      const { gift } = await readBattle(id);
      if (!gift || gift.to !== id || gift.id !== body.id) throw new Error("This gift is no longer open.");
      const sender = await townPlayer(gift.from);
      return Response.json(await writeBattle(me, { action, id: body.id, present: sender?.t ?? null }), { headers });
    }
    if (action === "declineGift" || action === "cancelGift" || action === "ackGift")
      return Response.json(await writeBattle(me, { action, id: body.id }), { headers });
    if (action === "choose") {
      return Response.json(await writeBattle(me, { action, id: body.id, revision: Number(body.revision), choice: body.choice as BattleChoice }), { headers });
    }
    if (action === "accept" || action === "cancel" || action === "decline" || action === "leave") {
      return Response.json(await writeBattle(me, { action, id: body.id }), { headers });
    }
    return invalid();
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Battle unavailable." }, { status: 400, headers });
  }
}

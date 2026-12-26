import { checkName } from "@/lib/chat/moderation";
import { publicId } from "@/lib/chat/store";
import { readBattle, writeBattle } from "@/lib/town/battle-store";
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
  try {
    const body = await request.json(), id = idOf(body.visitor), checked = checkName(body.name);
    if (!id || !checked.ok || !["invite", "accept", "decline", "choose", "leave"].includes(body.action)) return Response.json({ error: "Invalid request." }, { status: 400, headers });
    const me = { id, name: checked.value, team: body.team, levels: body.levels };
    return Response.json(await writeBattle(me, body.action, body.target, body.choice as BattleChoice), { headers });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Battle unavailable." }, { status: 400, headers }); }
}

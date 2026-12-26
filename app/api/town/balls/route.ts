import { BALL_SPOTS } from "@/lib/town/map";
import { ballRoom } from "@/lib/town/ball-store";

const headers = { "Cache-Control": "no-store" };
export async function GET() {
  try { return Response.json(await ballRoom(), { headers }); }
  catch { return Response.json({ spots: [], claimed: false }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  try {
    const body = await request.json(), spot = Number(body.spot), x = Number(body.x), y = Number(body.y);
    if (!Number.isInteger(spot) || !BALL_SPOTS[spot] || Math.abs(BALL_SPOTS[spot][0] - x) > 1 || Math.abs(BALL_SPOTS[spot][1] - y) > 1) return Response.json({ error: "Out of reach." }, { status: 400, headers });
    return Response.json(await ballRoom(spot), { headers });
  } catch { return Response.json({ error: "Pokéballs are unavailable." }, { status: 503, headers }); }
}

import { createHash } from "node:crypto";
import { MemoryLimiter, type Rule } from "./limits";
import { FACES } from "./sizes";

const limiter = new MemoryLimiter();

/** A short one-way code for the caller's address. The address itself is never stored. */
export function callerId(request: Request): string {
  const h = request.headers;
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return createHash("sha256").update(`${process.env.REDIS_URL ?? "dev"}|${ip}`).digest("hex").slice(0, 20);
}

/** One visitor behind that address, so people who share a connection do not use up each other's turns. */
export const visitorKey = (request: Request, visitor: unknown) =>
  typeof visitor === "string" && /^[a-z0-9-]{8,40}$/i.test(visitor) ? createHash("sha256").update(`${callerId(request)}|${visitor}`).digest("hex").slice(0, 20) : callerId(request);

export function tooMany(request: Request, name: string, rule: Rule): Response | null {
  const wait = limiter.hit(`${name}:${callerId(request)}`, rule);
  return wait ? slowDown(wait) : null;
}

export const slowDown = (waitMs: number) => {
  const seconds = Math.max(1, Math.ceil(waitMs / 1000));
  const when = seconds < 90 ? `${seconds} second${seconds === 1 ? "" : "s"}` : "a while";
  return Response.json({ error: `You're sending messages quickly. Please wait ${when}.`, retryAfter: seconds }, { status: 429, headers: { "Retry-After": String(seconds) } });
};

/** Reads a small JSON body sent by this site itself, or returns the error to send back. */
export async function readBody(request: Request, most = 2048): Promise<Record<string, unknown> | Response> {
  const origin = request.headers.get("origin");
  if (origin && URL.canParse(origin) && new URL(origin).host !== request.headers.get("host")) return Response.json({ error: "Not allowed." }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > most) return Response.json({ error: "That message is too large." }, { status: 413 });
  const raw = await request.text();
  if (raw.length > most) return Response.json({ error: "That message is too large." }, { status: 413 });
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  return Response.json({ error: "The request could not be read." }, { status: 400 });
}

export const faceFrom = (raw: unknown) => (Number.isInteger(raw) && (raw as number) >= 0 && (raw as number) < FACES ? (raw as number) : 0);

/** City and country from Vercel's request headers. Empty when running locally. */
export function placeFrom(request: Request): string {
  const read = (k: string) => { try { return decodeURIComponent(request.headers.get(k) ?? ""); } catch { return ""; } };
  return [read("x-vercel-ip-city"), read("x-vercel-ip-country")].filter(Boolean).join(", ").slice(0, 48);
}

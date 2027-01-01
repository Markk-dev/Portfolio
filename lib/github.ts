import { site } from "./site";

export type Day = { date: string; count: number; level: number };
export type Activity = { total: number; days: Day[] };

const opts = { next: { revalidate: 21_600 }, headers: { "User-Agent": "Mozilla/5.0" } };
const timeout = () => AbortSignal.timeout(6000);

/** Resolves to null instead of rejecting, so a network hiccup never surfaces as a render error. */
const get = (url: string) => fetch(url, { ...opts, signal: timeout() }).then((res) => (res.ok ? res : null), () => null);

/** The public contribution calendar, straight from the GitHub profile page. */
async function fromGitHub(): Promise<Activity | null> {
  const res = await get(`https://github.com/users/${site.github}/contributions`);
  const html = res && (await res.text().catch(() => null));
  if (!html) return null;
  const counts = new Map([...html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*([\d,]+|No) contribution/g)].map((m) => [m[1], m[2] === "No" ? 0 : Number(m[2].replace(",", ""))]));
  const days = [...html.matchAll(/<td\b[^>]*\bdata-date="[^>]*>/g)].map(([tag]) => {
    const read = (name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
    return { date: read("data-date"), level: Number(read("data-level")), count: counts.get(read("id")) ?? 0 };
  });
  return check(days);
}

/** Used only when GitHub's own page cannot be read. */
async function fromMirror(): Promise<Activity | null> {
  const res = await get(`https://github-contributions-api.jogruber.de/v4/${site.github}?y=last`);
  const json = res && (await res.json().catch(() => null));
  return Array.isArray(json?.contributions) ? check(json.contributions) : null;
}

function check(days: Day[]): Activity | null {
  if (days.length < 300) return null;
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { days, total: days.reduce((sum, d) => sum + d.count, 0) };
}

export async function getActivity(): Promise<Activity | null> {
  try {
    return (await fromGitHub()) ?? (await fromMirror());
  } catch {
    return null;
  }
}

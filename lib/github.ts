import { site } from "./site";

export type Day = { date: string; count: number; level: number };
export type Activity = { total: number; days: Day[] };

const opts = { next: { revalidate: 21_600 }, headers: { "User-Agent": "Mozilla/5.0" } };
const timeout = () => AbortSignal.timeout(6000);

/** The public contribution calendar, straight from the GitHub profile page. */
async function fromGitHub(): Promise<Activity> {
  const res = await fetch(`https://github.com/users/${site.github}/contributions`, { ...opts, signal: timeout() });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const html = await res.text();
  const counts = new Map([...html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*([\d,]+|No) contribution/g)].map((m) => [m[1], m[2] === "No" ? 0 : Number(m[2].replace(",", ""))]));
  const days = [...html.matchAll(/<td\b[^>]*\bdata-date="[^>]*>/g)].map(([tag]) => {
    const read = (name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
    return { date: read("data-date"), level: Number(read("data-level")), count: counts.get(read("id")) ?? 0 };
  });
  return check(days);
}

/** Used only when GitHub's own page cannot be read. */
async function fromMirror(): Promise<Activity> {
  const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${site.github}?y=last`, { ...opts, signal: timeout() });
  if (!res.ok) throw new Error(`The mirror answered ${res.status}`);
  return check((await res.json()).contributions);
}

function check(days: Day[]): Activity {
  if (days.length < 300) throw new Error("The calendar was incomplete");
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { days, total: days.reduce((sum, d) => sum + d.count, 0) };
}

export async function getActivity(): Promise<Activity | null> {
  return fromGitHub().catch(fromMirror).catch(() => null);
}

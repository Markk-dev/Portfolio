import { getActivity } from "@/lib/github";
import { site } from "@/lib/site";
import { CELL, STEP, TOP } from "@/lib/graph";
import { GraphDays } from "./GraphDays";

const levels = [0, 1, 2, 3, 4].map((n) => `var(--gh-${n})`);

export async function GitHubGraph() {
  const activity = await getActivity();
  if (!activity) return <p>The activity graph could not be loaded just now. It is on <a className="text-ink underline underline-offset-4" href={`https://github.com/${site.github}`}>my GitHub profile</a>.</p>;

  const { days, total } = activity;
  const offset = new Date(`${days[0].date}T00:00Z`).getUTCDay();
  const at = (i: number) => ({ week: Math.floor((i + offset) / 7), day: (i + offset) % 7 });
  const width = (at(days.length - 1).week + 1) * STEP - (STEP - CELL);

  // a month is named above the first week that starts in it, when there is room for the word
  const months: { x: number; name: string }[] = [];
  days.forEach((d, i) => {
    const { week, day } = at(i);
    if ((i === 0 || day === 0) && Number(d.date.slice(8)) <= (i === 0 ? 14 : 7)) months.push({ x: week * STEP, name: new Date(`${d.date}T00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase() });
  });
  const square = (x: number, y: number) => `M${x + 2} ${y}h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z`;

  return (
    <div>
      <GraphDays total={total} start={days[0].date} counts={days.map((d) => d.count)} offset={offset} legend={levels} width={width}>
        <svg viewBox={`0 0 ${width} ${TOP + 7 * STEP}`} role="img" aria-label={`${total} GitHub contributions in the last year`} className="block h-auto w-full">
          {months.filter((m) => m.x < width - 18).map((m) => <text key={m.x} x={m.x} y={10} className="fill-mute font-mono text-[10.5px]">{m.name}</text>)}
          {levels.map((color, level) => <path key={level} fill={color} d={days.map((d, i) => (d.level === level ? square(at(i).week * STEP, TOP + at(i).day * STEP) : "")).join("")} />)}
        </svg>
      </GraphDays>
    </div>
  );
}

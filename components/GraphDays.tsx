"use client";

import { useState } from "react";
import { STEP, TOP } from "@/lib/graph";

type Props = { total: number; start: string; counts: number[]; offset: number; legend: string[]; width: number; children: React.ReactNode };

/** Scrolls the graph on small screens and names the day under the pointer. */
export function GraphDays({ total, start, counts, offset, legend, width, children }: Props) {
  const [day, setDay] = useState<number | null>(null);
  const say = () => {
    if (day === null) return `${total.toLocaleString("en-US")} contributions in the last year`;
    const date = new Date(Date.parse(`${start}T00:00Z`) + day * 86_400_000).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
    return `${counts[day] || "No"} contribution${counts[day] === 1 ? "" : "s"} on ${date}`;
  };
  return (
    <>
      {/* right to left, so a narrow screen opens on the latest weeks */}
      <div dir="rtl" className="overflow-x-auto [scrollbar-width:none]">
        <div
          dir="ltr" className="min-w-[620px]"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect(), scale = box.width / width;
            const row = Math.floor(((e.clientY - box.top) / scale - TOP) / STEP), i = Math.floor((e.clientX - box.left) / scale / STEP) * 7 + row - offset;
            setDay(row >= 0 && row < 7 && i >= 0 && i < counts.length ? i : null);
          }}
          onPointerLeave={() => setDay(null)}
        >{children}</div>
      </div>
      <div className="caps mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-mute">
        <span>{say()}</span>
        <span className="flex items-center gap-1 normal-case tracking-normal" aria-hidden><span className="mr-1">less</span>{legend.map((c) => <span key={c} className="size-[10px] rounded-[2px]" style={{ background: c }} />)}<span className="ml-1">more</span></span>
      </div>
    </>
  );
}

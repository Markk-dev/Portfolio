"use client";

import { useRef, useState } from "react";
import type { Project } from "@/lib/site";

// where each ticket sits, by its distance from the front one
const seats = [
  "z-20 hover:-translate-y-1.5",
  "z-10 translate-x-[34%] translate-y-4 rotate-[11deg] scale-[.87] hover:translate-y-1.5 sm:translate-x-[62%] sm:rotate-[13deg] sm:hover:translate-x-[67%]",
  "z-10 -translate-x-[34%] translate-y-4 -rotate-[11deg] scale-[.87] hover:translate-y-1.5 sm:-translate-x-[62%] sm:-rotate-[13deg] sm:hover:-translate-x-[67%]",
];

/** Three project tickets held like a hand of cards. Pick a side ticket to bring it forward. */
export function Fan({ cards }: { cards: Project[] }) {
  const [front, setFront] = useState(0);
  const start = useRef<number | null>(null);
  const turn = (by: number) => setFront((f) => (f + by + cards.length) % cards.length);

  return (
    <div className="relative -mx-5 sm:mx-0">
      <div
        className="relative h-[372px] touch-pan-y overflow-x-clip pt-4 sm:overflow-x-visible"
        onPointerDown={(e) => { start.current = e.pointerType === "mouse" ? null : e.clientX; }}
        onPointerUp={(e) => { if (start.current !== null && Math.abs(e.clientX - start.current) > 40) turn(e.clientX < start.current ? 1 : -1); start.current = null; }}
      >
        {cards.map((p, i) => {
          const seat = (i - front + cards.length) % cards.length, active = seat === 0;
          return (
            <article key={p.id} data-tour={active ? "front-card" : undefined} className={`group/card absolute inset-x-0 mx-auto h-[318px] w-[min(268px,72vw)] drop-shadow-[0_22px_24px_rgb(0_0_0/.3)] transition-[translate,rotate,scale] duration-600 ease-[cubic-bezier(.2,.8,.2,1)] ${seats[seat]}`}>
              {/* the front of the ticket */}
              <div inert={!active} className="ticket flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <img src={`/icons/${p.id}.png`} alt="" width={48} height={48} className="shrink-0 rounded-[12px]" />
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="font-mono text-[11px] leading-4 text-[#8d8d96]">{p.year}</span>
                    {p.badges.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {p.badges.map((b) => (
                          <span
                            key={b.label}
                            className={`pill ${b.solid ? "border-[#f4f4f5]! bg-[#f4f4f5]! text-[#111113]!" : "border-[#3a3a42]! text-[#a6a6af]!"}`}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <h3 className="pixel mt-4 text-[27px] leading-8 text-[#f4f4f5]!">{p.name}</h3>
                <p className="mt-1.5 text-[13.5px] leading-[20px] text-[#a6a6af]">{p.line}</p>
                <span aria-hidden className="ticket-tear" />
                <div className="mt-auto flex h-[68px] items-end justify-between gap-2">
                  <ul className="min-w-0 self-center font-mono text-[11px] leading-[21px] text-[#a6a6af]">{[...p.stack.slice(0, 2), p.tags[p.tags.length - 1]].map((t) => <li key={t} className="truncate">{t}</li>)}</ul>
                  {p.url && <a href={p.url} target="_blank" rel="noopener" aria-label={`Visit ${p.name}`} className="pixel flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#f4f4f5] px-3.5 text-[12px] text-[#111113] transition-opacity hover:opacity-85 focus-visible:outline-[#f4f4f5]">visit <span aria-hidden>↗</span></a>}
                </div>
              </div>
              {/* at the side it is quieter: grey logo, name and kind */}
              <div aria-hidden className={`ticket ticket-side flex flex-col transition-[opacity,color] duration-300 group-hover/card:text-[#c9c9d0] ${active ? "pointer-events-none opacity-0" : ""} ${seat === 1 ? "items-end text-right" : ""}`}>
                <img src={`/icons/${p.id}.png`} alt="" width={44} height={44} className="rounded-[11px] opacity-60 grayscale transition-opacity duration-300 group-hover/card:opacity-90" />
                <span className="pixel mt-4 text-[23px] leading-7">{p.name}</span>
                <span className="mt-1 max-w-[130px] text-[13px] leading-[18px] opacity-80">{p.kind}</span>
                <span className="ticket-tear" />
                <span className="mt-auto flex h-[68px] items-center font-mono text-[11px]">{p.year}</span>
              </div>
              {!active && <button type="button" onClick={() => setFront(i)} aria-label={`Show ${p.name}`} className="absolute inset-0 rounded-[16px]" />}
            </article>
          );
        })}
      </div>
      <div role="group" aria-label="Choose a project" className="flex justify-center">
        {cards.map((p, i) => <button key={p.id} type="button" aria-label={p.name} aria-pressed={i === front} onClick={() => setFront(i)} className="group/dot grid h-8 place-items-center px-1.5"><span className={`h-1.5 transition-[width,background-color] duration-500 ${i === front ? "w-6 bg-ink" : "w-1.5 bg-edge group-hover/dot:bg-dim"}`} /></button>)}
      </div>
      <p className="sr-only" aria-live="polite">{cards[front].name} is in front</p>
    </div>
  );
}

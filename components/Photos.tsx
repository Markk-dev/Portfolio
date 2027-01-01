"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Achievement } from "@/lib/site";
import { AwardBadge } from "./AwardBadge";
import { Icon } from "./icons";

/** Whole photos, never cropped: one across, then two side by side at the same height, and so on. */
export function Photos({ items, notes = false }: { items: Achievement[]; notes?: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = at !== null, turn = (by: number) => setAt((n) => (n === null ? n : (n + by + items.length) % items.length));
  useEffect(() => { const d = dialog.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);

  const rows: Achievement[][] = [];
  for (let i = 0; i < items.length; ) { const n = rows.length % 2 ? 2 : 1; rows.push(items.slice(i, i + n)); i += n; }
  const shown = items[at ?? 0];
  const hasAwards = Boolean(shown.awards?.length);
  const ratio = shown.size[0] / shown.size[1];

  return (
    <>
      <div className="space-y-9">
        {rows.map((row, r) => (
          <ul key={row[0].id} className="flex gap-x-4 gap-y-9 max-sm:flex-col">
            {row.map((a) => (
              <li key={a.id} id={notes ? a.id : undefined} className="min-w-0 scroll-mt-20" style={{ flex: `${a.size[0] / a.size[1]} 1 0` }}>
                <button type="button" onClick={() => setAt(items.indexOf(a))} aria-label={`View photo: ${a.title}`} className="group block w-full text-left">
                  <span className="dither overflow-hidden rounded-xl">
                    <Image src={`/gallery/${a.id}.webp`} alt="" width={a.size[0]} height={a.size[1]} sizes={row.length === 1 ? "(max-width: 640px) 95vw, 640px" : "(max-width: 640px) 95vw, 340px"} priority={notes && r === 0} className="photo h-auto w-full" />
                  </span>
                  <span className="mt-3 flex items-baseline justify-between gap-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="pixel text-[17px] leading-6 text-ink underline-offset-4 group-hover:underline">{a.title}</span>
                      {a.awards && <span className="pill">{a.awards.length} awards</span>}
                    </span>
                    <span className="caps shrink-0 text-dim">{a.date}</span>
                  </span>
                  {notes && <span className="block leading-5 text-mute">{a.note}</span>}
                </button>
              </li>
            ))}
          </ul>
        ))}
      </div>

      <dialog ref={dialog} className="sheet" aria-label={shown.title} onClose={() => setAt(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") turn(1); if (e.key === "ArrowLeft") turn(-1); }} onClick={(e) => { if ((e.target as HTMLElement).dataset.close !== undefined) setAt(null); }}>
        {open && (
          <div data-close className="flex h-full flex-col items-center justify-center p-4 sm:p-6">
            <figure
              className="max-h-full"
              style={{
                width: hasAwards
                  ? `min(100%, 1040px, calc((100dvh - 190px) * ${ratio}))`
                  : `min(100%, 1100px, calc((100dvh - 160px) * ${ratio}))`,
              }}
            >
              <Image key={shown.id} src={`/gallery/${shown.id}.webp`} alt={`Photo from ${shown.title}`} width={shown.size[0]} height={shown.size[1]} sizes="(max-width: 1100px) 95vw, 1100px" className="h-auto w-full animate-[rise_260ms_ease-out] rounded-xl" />
              <figcaption className="mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <span className="min-w-0 shrink-0">
                  <span className="pixel block text-[19px] leading-6 text-ink">{shown.title}</span>
                  <span className="block text-[12.5px] text-mute">{shown.note}</span>
                  <span className="caps mt-0.5 block text-dim">{shown.date} · {shown.place}</span>
                </span>
                {shown.awards && shown.awards.length > 0 && (
                  <ul
                    aria-label="Honors and awards"
                    className="order-3 grid w-full grid-cols-2 items-center gap-x-4 gap-y-2.5 border-t border-line pt-3 sm:grid-cols-3 lg:order-2 lg:w-auto lg:flex-1 lg:border-t-0 lg:pt-0"
                  >
                    {shown.awards.map((aw) => (
                      <li key={aw.title} className="flex items-center justify-center">
                        <AwardBadge title={aw.title} subtitle={aw.subtitle} compact />
                      </li>
                    ))}
                  </ul>
                )}
                <span className="order-2 -mr-2 flex shrink-0 text-mute lg:order-3">
                  {([["left", "Previous photo", () => turn(-1)], ["right", "Next photo", () => turn(1)], ["close", "Close", () => setAt(null)]] as const).map(([icon, label, act]) => <button key={icon} type="button" onClick={act} aria-label={label} className="grid size-11 place-items-center hover:text-ink"><Icon name={icon} size={18} /></button>)}
                </span>
              </figcaption>
            </figure>
          </div>
        )}
      </dialog>
    </>
  );
}

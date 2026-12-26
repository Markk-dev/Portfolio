"use client";

import { useEffect, useRef } from "react";
import { loadTown } from "@/lib/town/dress";
import { openTown, type Town } from "@/lib/town/engine";
import { useCommunity } from "./Community";
import { townLook } from "./Town";

/** The town as a quiet moving picture. It runs only while it is on screen, and leads to the real one. */
export function TownPreview() {
  const { setChatOpen, chatOpen } = useCommunity();
  const canvas = useRef<HTMLCanvasElement>(null), was = useRef(false);
  // painting the map takes a while, so it starts in quiet moments, long before anyone scrolls here
  useEffect(() => { const t = setTimeout(() => void loadTown().catch(() => {}), 1200); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (chatOpen) { was.current = true; return; }
    const el = canvas.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches; let town: Town | null = null, wanted = false;
    const open = () => loadTown().then((art) => { if (!wanted || town) return; const t = (town = openTown(el, art, { look: townLook })); if (still) setTimeout(t.stop, 300); }, () => {});
    const close = () => { town?.stop(); town = null; };
    const seen = new IntersectionObserver(([e]) => {
      wanted = e.isIntersecting;
      if (wanted) open(); else close();
    });
    const size = new ResizeObserver(() => { if (still) { close(); open(); } else town?.resize(); });
    // after a visit to the real town it waits until that window has gone, so the two never run at once
    const wait = setTimeout(() => { seen.observe(el); size.observe(el); }, was.current ? 420 : 0);
    return () => { clearTimeout(wait); wanted = false; seen.disconnect(); size.disconnect(); close(); };
  }, [chatOpen]);
  return (
    <button type="button" data-tour="town" onClick={() => setChatOpen("play")} className="group block w-full text-left">
      <span className="block h-[210px] sm:h-[250px]"><canvas ref={canvas} aria-hidden className={`size-full [image-rendering:pixelated] ${chatOpen ? "invisible" : ""}`} /></span>
      <span className="mt-4 flex items-center justify-between gap-4">
        <span className="text-soft">A small town for everyone on this site. Walk around, say hello, and look for Pokémon in the tall grass.</span>
        <span className="pixel shrink-0 rounded-full bg-ink px-5 py-2.5 text-[14px] text-bg transition-opacity group-hover:opacity-85">enter</span>
      </span>
    </button>
  );
}

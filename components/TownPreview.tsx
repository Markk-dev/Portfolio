"use client";

import { useEffect, useRef, useState } from "react";
import { nightAt, townTime } from "@/lib/town/clock";
import { loadTown } from "@/lib/town/dress";
import { openTown, type Town } from "@/lib/town/engine";
import { useCommunity } from "./Community";
import { townLook } from "./Town";

/**
 * The lobby preview card on the home page.
 * Renders a lightweight pre-rendered day/night WebP thumbnail immediately (zero CPU/GPU work
 * while scrolling on mobile), and seamlessly cross-fades to a smooth live canvas on desktop.
 */
export function TownPreview() {
  const { setChatOpen, chatOpen } = useCommunity();
  const frame = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [night, setNight] = useState(false);

  useEffect(() => {
    setNight(nightAt(townTime()) > 0.35);
  }, []);

  useEffect(() => {
    if (chatOpen) {
      setLive(false);
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Keep phones & coarse-touch viewports on the crisp pre-rendered WebP thumbnail so scrolling
    // past this section never triggers 15+ PNG downloads, 960x768 terrain baking, or a live rAF loop.
    const canLive = !still && matchMedia("(min-width: 58rem) and (pointer: fine)").matches;
    if (!canLive) return;

    const host = frame.current!, el = canvas.current!;
    let town: Town | null = null, visible = false, loading = false, closed = false;

    const open = () => {
      if (town || loading || closed) return;
      loading = true;
      void loadTown().then((art) => {
        loading = false;
        if (closed || town) return;
        town = openTown(el, art, { look: townLook });
        if (!visible) town.pause(true);
        setLive(true);
      }, () => { loading = false; });
    };

    const seen = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) {
          if (town) town.pause(false);
          else open();
        } else {
          town?.pause(true);
        }
      },
      { rootMargin: "240px 0px" },
    );
    const size = new ResizeObserver(() => town?.resize());
    seen.observe(host);
    size.observe(el);

    return () => {
      closed = true;
      visible = false;
      seen.disconnect();
      size.disconnect();
      town?.stop();
      town = null;
      setLive(false);
    };
  }, [chatOpen]);

  return (
    <button type="button" data-tour="town" onClick={() => setChatOpen("play")} className="group block w-full text-left">
      <span ref={frame} className="relative block h-[210px] overflow-hidden sm:h-[250px]">
        <img
          src={night ? "/town/preview-night.webp" : "/town/preview-day.webp"}
          alt=""
          aria-hidden
          width={660}
          height={256}
          loading="lazy"
          decoding="async"
          className={`pointer-events-none size-full object-cover [image-rendering:pixelated] transition-opacity duration-300 ${chatOpen || live ? "opacity-0" : "opacity-100"}`}
        />
        <canvas
          ref={canvas}
          aria-hidden
          className={`absolute inset-0 size-full [image-rendering:pixelated] transition-opacity duration-300 ${chatOpen || !live ? "invisible opacity-0" : "opacity-100"}`}
        />
      </span>
      <span className="mt-4 flex items-center justify-between gap-4">
        <span className="text-soft">A small town for everyone on this site. Walk around, say hello, and look for Pokémon in the tall grass.</span>
        <span className="pixel shrink-0 rounded-full bg-ink px-5 py-2.5 text-[14px] text-bg transition-opacity group-hover:opacity-85">enter</span>
      </span>
    </button>
  );
}

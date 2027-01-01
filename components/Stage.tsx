"use client";

import { useEffect, useRef, useState } from "react";
import { HIGH, brush, glowOn, loadSheets } from "@/lib/stage/brush";
import { lasts, play, rest, scenes, shuffled } from "@/lib/stage/scenes";
import { LOCALS } from "@/lib/town/walkers";
import { Townsperson } from "./Sprite";

const FIRST_PAUSE = 2.0; // seconds before the first scene starts
const PAUSE_MIN = 5.5; // quiet seconds between two scenes, with only Mark there
const PAUSE_MAX = 8.5;
const nextPause = () => PAUSE_MIN + Math.random() * (PAUSE_MAX - PAUSE_MIN);
const PIXEL = 2; // how large one drawn pixel is

/** The edge of the footer as a small stage. Scenes play there in a random order while it can be seen, and nothing is drawn while it can't. For someone who prefers no motion, and until the drawings are in, only Mark stands there. */
export function Stage() {
  const box = useRef<HTMLDivElement>(null), ref = useRef<HTMLCanvasElement>(null), [on, setOn] = useState(false);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, holder = box.current!, canvas = ref.current!, g = canvas.getContext("2d")!; let gone = false, near = false, seen = false, frame = 0, last = 0, order = shuffled(scenes.length), n = order.shift()!, t = -FIRST_PAUSE, wide = 0, sizes: ResizeObserver | null = null, theme: MutationObserver | null = null, begin = () => {};

    const open = async () => {
      const art = await loadSheets().catch(() => null); if (!art || gone) return;
      let b = brush(g, art, glowOn(false));
      const size = () => { const dpr = devicePixelRatio || 1, one = Math.round(PIXEL * dpr) / dpr, w = Math.floor(holder.clientWidth / one); if (w === wide) return; wide = w; canvas.width = w; canvas.height = HIGH; canvas.style.width = `${w * one}px`; canvas.style.height = `${HIGH * one}px`; draw(); }; // whole screen pixels, so everybody stays crisp
      const paint = () => { b = brush(g, art, glowOn(document.documentElement.dataset.theme === "light")); };
      const draw = () => { g.clearRect(0, 0, wide, HIGH); g.imageSmoothingEnabled = false; if (t < 0) rest(b, wide); else play(b, scenes[n], wide, t); };
      const tick = (now: number) => {
        frame = 0; if (!seen || gone) return; frame = requestAnimationFrame(tick);
        const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; if (document.querySelector("dialog[open]")) return;
        t += dt; if (t > lasts(scenes[n], wide)) { t = -nextPause(); if (!order.length) order = shuffled(scenes.length, n); n = order.shift()!; } draw();
      };
      begin = () => { last = 0; if (!frame && !still) frame = requestAnimationFrame(tick); };
      sizes = new ResizeObserver(size); sizes.observe(holder); theme = new MutationObserver(paint); theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
      paint(); size(); setOn(true); if (seen) begin();
    };
    const soon = new IntersectionObserver(([e]) => { if (e.isIntersecting && !near) { near = true; soon.disconnect(); void open(); } }, { rootMargin: "700px" }), here = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) begin(); });
    soon.observe(holder); here.observe(holder);
    return () => { gone = true; cancelAnimationFrame(frame); soon.disconnect(); here.disconnect(); sizes?.disconnect(); theme?.disconnect(); };
  }, []);

  return (
    <div ref={box} aria-hidden className="pointer-events-none relative flex h-[72px] justify-end pr-7">
      <Townsperson from={LOCALS.mark} className={on ? "invisible" : ""} />
      {/* people come and go at both ends, where the panel's corners are round */}
      <canvas ref={ref} width={1} height={1} className={`absolute bottom-0 left-0 max-w-none [image-rendering:pixelated] [mask-image:linear-gradient(90deg,transparent_4px,#000_34px,#000_calc(100%-34px),transparent_calc(100%-4px))] ${on ? "" : "invisible"}`} />
    </div>
  );
}

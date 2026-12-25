"use client";

import { useEffect, useRef } from "react";

const STEP = 90; // about eleven frames a second: the slight stutter is the look
const WHITE = "#f4f4f5", SLATE = "#2b3146";
const DEEPEST = 6; // the pile never grows past this many pixels
type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; tone: number };

/**
 * Quiet snow over the hero only. Flakes settle on the line below it in low drifts.
 * Every point has its own ceiling and slowly melts, so the pile levels off and never climbs.
 */
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, flakes: Flake[] = [], pile = new Float32Array(0), ceiling = new Float32Array(0), tick = 0, timer = 0, visible = true, words = { left: 0, top: 0, bottom: 0 }, photo = { left: 0, top: 0, width: 1, height: 1 }, him: Uint8ClampedArray | null = null;
    /** Whether a spot lies in front of the portrait, and not beside his head where the page shows through. */
    const inFront = (x: number, y: number) => { const i = Math.floor(((x - photo.left) / photo.width) * 76), j = Math.floor(((y - photo.top) / photo.height) * 79); return !!him && i >= 0 && j >= 0 && i < 76 && j < 79 && him[(j * 76 + i) * 4 + 3] > 110; };
    const face = canvas.parentElement!.querySelector<HTMLImageElement>("[data-tour=intro] img")!, trace = () => { const c = document.createElement("canvas"); c.width = 76; c.height = 79; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(face, 0, 0, 76, 79); him = g.getImageData(0, 0, 76, 79).data; };
    if (face.complete && face.naturalWidth) trace(); else face.addEventListener("load", trace, { once: true });

    const flake = (y = -3): Flake => { const near = Math.random() < 0.25; return { x: Math.random() * w, y, r: near ? 1.5 : 0.6 + Math.random() * 0.5, speed: near ? 1.9 + Math.random() : 0.8 + Math.random() * 0.9, sway: 0.2 + Math.random() * 0.5, phase: Math.random() * 6.3, tone: near ? 0.55 : 0.2 + Math.random() * 0.3 }; };

    const size = () => {
      const nw = canvas.clientWidth, nh = canvas.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
      const box = canvas.getBoundingClientRect(), text = canvas.parentElement!.querySelector("[data-words]")!.getBoundingClientRect();
      words = { left: text.left - box.left - 8, top: text.top - box.top, bottom: text.bottom - box.top };
      const him = face.getBoundingClientRect(); photo = { left: him.left - box.left, top: him.top - box.top, width: him.width || 1, height: him.height || 1 };
      if (!nw || !nh || (nw === w && nh === h && canvas.width === Math.round(nw * dpr))) return;
      const old = pile; w = nw; h = nh;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pile = new Float32Array(w); pile.set(old.subarray(0, w));
      ceiling = Float32Array.from({ length: w }, (_, x) => Math.min(DEEPEST, 3.6 + 1.5 * Math.sin(x / 61) + 0.9 * Math.sin(x / 23 + 1)) * Math.min(1, x / 40, (w - x) / 40));
      flakes = Array.from({ length: Math.min(44, Math.round((w * h) / 6500)) }, () => flake(Math.random() * h));
      // start with a light dusting, so there are never bare patches
      if (still || !old.length) pile = ceiling.map((c) => c * (still ? 0.7 : 0.45));
      draw();
    };

    // each flake leaves a small soft mound
    const land = (at: number) => { for (let d = -14; d <= 14; d++) { const x = at + d; if (x >= 0 && x < w) pile[x] = Math.min(ceiling[x], pile[x] + 0.3 * (1 + Math.cos((d / 15) * Math.PI)) * 0.5); } };

    const step = () => {
      tick++;
      for (const f of flakes) {
        f.y += f.speed; f.x += Math.sin(tick / 14 + f.phase) * f.sway;
        const x = Math.round(f.x);
        if (x < 0 || x >= w) Object.assign(f, flake());
        else if (f.y >= h - pile[x]) { land(x); Object.assign(f, flake()); }
      }
      if (tick % 4 === 0) for (let x = 0; x < w; x++) pile[x] = Math.max(0, pile[x] - 0.004);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const light = document.documentElement.dataset.theme === "light", ink = light ? SLATE : WHITE;
      if (!still) for (const f of flakes) {
        // the light page needs darker, slightly larger flakes, but in front of the photo snow stays white
        const white = !light || inFront(f.x, f.y), tone = white ? f.tone : Math.min(0.66, f.tone * 1.7);
        // flakes dim as they pass behind the text, so it stays easy to read
        ctx.globalAlpha = f.x > words.left && f.y > words.top && f.y < words.bottom ? tone * 0.35 : tone;
        ctx.fillStyle = white ? WHITE : ink;
        ctx.beginPath(); ctx.arc(f.x, f.y, white ? f.r : f.r * 1.25, 0, 7); ctx.fill();
      }
      ctx.fillStyle = ink; ctx.globalAlpha = light ? 0.36 : 0.72;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x < w; x += 2) ctx.lineTo(x, h - pile[x]);
      ctx.lineTo(w, h); ctx.fill();
    };

    const run = () => { clearInterval(timer); if (!still && visible && !document.hidden) timer = window.setInterval(() => { step(); draw(); }, STEP); };
    const theme = new MutationObserver(draw), resize = new ResizeObserver(size), seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    size(); run(); resize.observe(canvas); seen.observe(canvas); theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", run);
    return () => { clearInterval(timer); face.removeEventListener("load", trace); resize.disconnect(); seen.disconnect(); theme.disconnect(); document.removeEventListener("visibilitychange", run); };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full" />;
}

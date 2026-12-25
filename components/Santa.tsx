"use client";

import { useEffect, useRef } from "react";
import { drawn, pass } from "@/lib/santa";
import { festivalOn } from "@/lib/town/calendar";
import { townTime } from "@/lib/town/clock";

const GAP = 23, BEHIND = 19; // from one reindeer to the next, and from the last one to the sleigh, in his own pixels
const TEAM = 4, TALL = 34;
const PACE = 250; // screen pixels in a second
const FIRST = 1200, REST = [8000, 18_000]; // how long until he comes, and between two passes
type Spark = { x: number; y: number; dx: number; dy: number; at: number; long: number; tone: number };

/**
 * Santa zooming past behind the part of the page this is placed in, every now and then. He flies straight and level.
 * Only while the town celebrates Christmas, and only while that part of the page can be seen.
 */
export function Santa({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || festivalOn(townTime())?.id !== "christmas") return;
    const canvas = ref.current!, sky = canvas.parentElement!, g = canvas.getContext("2d")!, art = drawn();
    let timer = 0, frame = 0, seen = false, flying = false, sparks: Spark[] = [];
    const rest = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(fly, ms); };

    const land = () => { cancelAnimationFrame(frame); flying = false; sparks = []; canvas.width = canvas.height = 1; canvas.style.width = canvas.style.height = "1px"; };

    const fly = () => {
      if (flying || !seen) return;
      if (document.hidden || document.querySelector("dialog[open]")) return rest(3000);
      const dpr = devicePixelRatio || 1, one = Math.max(1, Math.round((innerWidth < 640 ? 1.3 : 1.8) * dpr)) / dpr; // whole screen pixels, so he stays crisp
      const box = sky.getBoundingClientRect(), wide = document.documentElement.clientWidth, w = Math.ceil(wide / one), h = Math.floor(box.height / one), train = TEAM * GAP + BEHIND + 40;
      canvas.width = w; canvas.height = h; canvas.style.width = `${wide}px`; canvas.style.height = `${h * one}px`; canvas.style.left = `${-box.left}px`;
      const menu = document.querySelector("main")!.getBoundingClientRect().left; canvas.style.maskImage = menu > 120 ? `linear-gradient(90deg, transparent ${menu - 66}px, #000 ${menu + 16}px)` : ""; // he never flies through the menu beside the page
      const { y, left, lift } = pass(h, TALL), end = w + train, speed = PACE / one, light = () => document.documentElement.dataset.theme === "light";
      let begun = 0, last = 0; flying = true;

      const draw = (now: number) => {
        begun ||= now; const head = ((now - begun) / 1000) * speed, dt = Math.min(0.05, (now - (last || now)) / 1000), pale = light(); last = now;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false; if (left) g.setTransform(-1, 0, 0, 1, w, 0); // he is drawn flying to the right, and mirrored for the way back
        // the dust he leaves behind glitters, drifts down and goes out
        sparks = sparks.filter((s) => now - s.at < s.long);
        for (const s of sparks) { s.x += s.dx * dt; s.y += s.dy * dt; const q = (now - s.at) / s.long; if (Math.sin(now / 60 + s.tone * 40) < -0.55) continue; g.globalAlpha = (1 - q) * 0.8; g.fillStyle = pale ? (s.tone > 0.5 ? "#6c6c78" : "#a4a4b0") : s.tone > 0.5 ? "#ffffff" : "#9a9aa6"; const big = s.tone > 0.82 && q < 0.4 ? 2 : 1; g.fillRect(Math.round(s.x), Math.round(s.y), big, big); }
        if (head < end) {
          /** The reindeer gallop: each one rises a little after the one before it. The sleigh glides. */
          const at = (i: number) => Math.round(y - Math.sin(now / 230 - i * 0.9) * lift * (i === TEAM ? 0.35 : 0.6)), sleigh = Math.round(head - (TEAM - 1) * GAP - BEHIND - 8), of = (i: number) => (i === TEAM ? sleigh : Math.round(head - i * GAP));
          g.globalAlpha = 0.92; g.fillStyle = pale ? "#5d5d68" : "#a4a4b0";
          for (let i = TEAM; i > 0; i--) { const x0 = of(i) + (i === TEAM ? 11 : 2), y0 = at(i) - 1, x1 = of(i - 1) + 2, y1 = at(i - 1) - 1; for (let x = x0; x < x1; x++) { const q = (x - x0) / (x1 - x0); g.fillRect(x, Math.round(y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 1.5), 1, 1); } } // the reins
          const put = (c: HTMLCanvasElement, i: number, low = 0) => g.drawImage(c, of(i) - (c.width >> 1), at(i) - (c.height >> 1) + low);
          for (let i = TEAM - 1; i >= 0; i--) put((i ? art.deer : art.lead)[[0, 1, 2, 1][Math.floor(now / 85 + i * 1.3) % 4]], i);
          put(pale ? art.onLight : art.sleigh, TEAM, -3);
          if (Math.random() < dt * 40) sparks.push({ x: sleigh - 15 + Math.random() * 5, y: at(TEAM) + 5 + Math.random() * 4, dx: 6 + Math.random() * 14, dy: 4 + Math.random() * 10, at: now, long: 700 + Math.random() * 1100, tone: Math.random() });
        }
        g.globalAlpha = 1;
        if (head < end || sparks.length) frame = requestAnimationFrame(draw);
        else { land(); rest(REST[0] + Math.random() * (REST[1] - REST[0])); }
      };
      frame = requestAnimationFrame(draw);
    };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !flying) rest(FIRST); }, { threshold: 0.35 });
    // once nothing of this part of the page can be seen, he is gone at once
    const left = new IntersectionObserver(([e]) => { if (!e.isIntersecting) { clearTimeout(timer); if (flying) land(); } });
    watch.observe(sky); left.observe(sky);
    return () => { watch.disconnect(); left.disconnect(); clearTimeout(timer); cancelAnimationFrame(frame); };
  }, []);

  return <div aria-hidden className={`pointer-events-none absolute inset-x-0 -z-10 ${className}`}><canvas ref={ref} width={1} height={1} className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" /></div>;
}

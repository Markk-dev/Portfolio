"use client";

import { useEffect, useRef } from "react";
import { DRAWN, emeraldFrameAt, loadEmeraldAnim } from "@/lib/town/art";
import { monsters } from "@/lib/town/cast";
import { FACES } from "@/lib/chat/sizes";
import { SHEET, drawn } from "@/lib/town/walkers";

const extraSheet = (dex: number) => dex === 494 ? "victini" : dex === 133 ? "eevee" : null;
const wrap = (n: number) => ((Math.trunc(n) % FACES) + FACES) % FACES;
type Extra = { className?: string; style?: React.CSSProperties };

/** A piece of walkers.png. x and y are its place on the sheet, before it is made larger. */
const folk = (x: number, y: number, zoom: number): React.CSSProperties => ({
  backgroundImage: `url(/town/walkers.png?v=${DRAWN})`,
  backgroundSize: `${SHEET.across * SHEET.wide * 3 * zoom}px ${(SHEET.rows * SHEET.high * 4 + SHEET.bust + SHEET.head) * zoom}px`,
  backgroundPosition: `${-x * zoom}px ${-y * zoom}px`,
});
const BUSTS = SHEET.rows * SHEET.high * 4;

/** The head of a visitor's character in a small circle, or without one. Sharpest at 40, where each pixel is drawn as two. */
export const Face = ({ n, size = 40, plain = false, className = "" }: { n: number; size?: number; plain?: boolean; className?: string }) => {
  const inner = size - 2, zoom = inner / SHEET.head;
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center overflow-hidden align-top ${plain ? "" : "rounded-full border border-line bg-raise"} ${className}`} style={{ width: size, height: size }}>
      <span className="block" style={{ width: inner, height: inner, ...folk(wrap(n) * SHEET.head, BUSTS + SHEET.bust, zoom), imageRendering: Number.isInteger(zoom) ? "pixelated" : "auto" }} />
    </span>
  );
};

/** Anybody in town down to the waist: a visitor's character, a local, someone out for a stroll, or a cat. */
export const Passerby = ({ look, className = "" }: { look: number; className?: string }) => (
  <span aria-hidden className={`inline-block size-[52px] shrink-0 align-top [image-rendering:pixelated] ${className}`} style={folk(look * SHEET.bust, BUSTS, 2)} />
);

/** One of them from head to toe, by the name of their drawing in public/NPC. They stand on the bottom edge. "walk" lets them walk on the spot. */
export function Townsperson({ from, zoom = 2, walk = false, className = "" }: { from: string; zoom?: number; walk?: boolean; className?: string }) {
  const i = Math.max(0, drawn.indexOf(from)), x = (i % SHEET.across) * SHEET.wide * 3, step = (k: number) => `${-(x + k * SHEET.wide) * zoom}px`;
  return <span aria-hidden className={`inline-block shrink-0 align-top [image-rendering:pixelated] ${walk ? "animate-[stroll_640ms_steps(1,end)_infinite]" : ""} ${className}`} style={{ width: SHEET.wide * zoom, height: SHEET.feet * zoom, ...folk(x + SHEET.wide, Math.floor(i / SHEET.across) * SHEET.high * 4, zoom), "--f0": step(0), "--f1": step(1), "--f2": step(2) } as React.CSSProperties} />;
}

/** The portraits are 38 by 38 pixels, in rows of eight. */
const portrait = (src: string, i: number, across: number, size: number): React.CSSProperties => ({
  width: size,
  height: size,
  backgroundImage: `url(/town/${src}.png?v=${DRAWN})`,
  backgroundSize: `${across * size}px ${5 * size}px`,
  backgroundPosition: `${-(i % across) * size}px ${-Math.floor(i / across) * size}px`,
  imageRendering: size % 38 ? "auto" : "pixelated",
});

/** A Pokémon Emerald 32x32 party icon from monsters.png (8x5 grid of 2-frame bounce pairs). */
export function Beast({ n, size = 26, bounce = false, className = "" }: { n: number; size?: number; bounce?: boolean; className?: string }) {
  const dex = monsters[n]?.dex;
  if (dex === 494) {
    return (
      <span
        aria-hidden
        className={`inline-block shrink-0 [image-rendering:pixelated] ${bounce ? "animate-[hop_500ms_steps(1,end)_infinite]" : ""} ${className}`}
        style={{
          width: size,
          height: size,
          backgroundImage: `url(/town/wild/victini.png?v=${DRAWN})`,
          backgroundSize: `${4 * size}px ${size}px`,
          backgroundPosition: "0px 0px",
          "--h0": "0px",
          "--h1": `${-2 * size}px`,
        } as React.CSSProperties}
      />
    );
  }
  if (extraSheet(dex)) return <span aria-hidden className={`inline-block shrink-0 [image-rendering:pixelated] ${className}`} style={{ width: size, height: size, backgroundImage: `url(/town/wild/${extraSheet(dex)}.png?v=${DRAWN})`, backgroundSize: `${8 * size}px ${8 * size}px` }} />;
  const x = (n % 8) * 2 * size, y = Math.floor(n / 8) * size;
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 [image-rendering:pixelated] ${bounce ? "animate-[hop_500ms_steps(1,end)_infinite]" : ""} ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/town/monsters.png?v=${DRAWN})`,
        backgroundSize: `${16 * size}px ${5 * size}px`,
        backgroundPosition: `${-x}px ${-y}px`,
        "--h0": `${-x}px`,
        "--h1": `${-(x + size)}px`,
      } as React.CSSProperties}
    />
  );
}

/** A Pokémon portrait from monster-faces.png (Mystery Dungeon 2 monochrome portraits, 8x5 grid of 38x38). */
export const BeastFace = ({ n, size = 57, className = "" }: { n: number; size?: number; className?: string }) => {
  const dex = monsters[n]?.dex;
  const style = dex === 494
    ? { width: size, height: size, backgroundImage: `url(/town/wild/victini.png?v=${DRAWN})`, backgroundSize: `${4 * size}px ${size}px`, backgroundPosition: "0px 0px", imageRendering: "pixelated" as const }
    : extraSheet(dex)
      ? { width: size, height: size, backgroundImage: `url(/town/wild/${extraSheet(dex)}.png?v=${DRAWN})`, backgroundSize: `${8 * size}px ${8 * size}px`, imageRendering: "pixelated" as const }
      : { ...portrait("monster-faces", n, 8, size), imageRendering: "pixelated" as const };
  return <span aria-hidden className={`inline-block shrink-0 ${className}`} style={style} />;
};

/**
 * Live animated Pokémon Emerald sprite player for dialogue & party boxes.
 * Plays the real multi-frame Emerald Animation strip (/town/anim/{dex}.png) smoothly on a crisp pixelated canvas.
 */
export function EmeraldAnimSprite({ dex, size = 58, replayKey = 0, className = "" }: { dex: number; size?: number; replayKey?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = false, raf = 0;
    const el = ref.current;
    if (!el) return;
    const g = el.getContext("2d");
    if (!g) return;
    const start = performance.now();
    if (extraSheet(dex)) {
      const img = new Image(); img.src = `/town/wild/${extraSheet(dex)}.png?v=${DRAWN}`;
      const cell = dex === 494 ? 48 : 32;
      const seq = dex === 494 ? [0, 1, 2, 1, 0, 3] : [0, 1, 2, 3];
      const draw = (now: number) => {
        if (stop) return;
        raf = requestAnimationFrame(draw);
        if (!img.complete) return;
        g.clearRect(0, 0, size, size);
        g.imageSmoothingEnabled = false;
        const f = seq[Math.floor((now - start) / 180) % seq.length];
        g.drawImage(img, f * cell, 0, cell, cell, 2, 2, size - 4, size - 4);
      };
      raf = requestAnimationFrame(draw);
      return () => { stop = true; cancelAnimationFrame(raf); };
    }
    void loadEmeraldAnim(dex).then((anim) => {
      if (stop || !anim) return;
      const pause = 2200; // calm Emerald pause between entry-cry replays
      const cycle = Math.max(400, anim.total) + pause;
      const draw = (now: number) => {
        if (stop) return;
        raf = requestAnimationFrame(draw);
        const elapsed = (now - start) % cycle;
        const f = elapsed < anim.total ? emeraldFrameAt(anim, elapsed, false) : 0;
        const { w, h } = anim.meta;
        const pad = 4;
        const s = Math.min((size - pad) / w, (size - pad) / h);
        const dw = Math.round(w * s), dh = Math.round(h * s);
        const dx = Math.round((size - dw) / 2), dy = Math.round(size - dh - 2);
        g.clearRect(0, 0, size, size);
        g.imageSmoothingEnabled = false;
        g.drawImage(anim.img, f * w, 0, w, h, dx, dy, dw, dh);
      };
      raf = requestAnimationFrame(draw);
    });
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [dex, size, replayKey]);
  return <canvas ref={ref} width={size} height={size} aria-hidden className={`block shrink-0 [image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} />;
}

/** Crisp 16x16 Pokémon Emerald Pokéball from pokeball.png (10 animation frames). */
export function Ball({ size = 16, frame = 0, spin = false, className = "" }: { size?: number; frame?: number; spin?: boolean; className?: string }) {
  const f = Math.max(0, Math.min(9, Math.floor(frame)));
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 [image-rendering:pixelated] ${spin ? "animate-[ballspin_420ms_steps(1,end)_infinite]" : ""} ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/town/pokeball.png?v=${DRAWN})`,
        backgroundSize: `${10 * size}px ${size}px`,
        backgroundPosition: `${-f * size}px 0px`,
        "--b0": "0px",
        "--b1": `${-size}px`,
        "--b2": `${-2 * size}px`,
        "--b3": `${-3 * size}px`,
      } as React.CSSProperties}
    />
  );
}

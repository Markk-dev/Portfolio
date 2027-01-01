"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCommunity } from "./Community";
import { Stay } from "./Stay";

const START = "mark:tour", SEEN = "mark.tour";
export const startTour = () => dispatchEvent(new Event(START));

// `at` is the point on the target that the cursor rests on, as a share of its width and height. `low` keeps it further down the screen, so that what is above it shows as well
const steps: { target: string; at: [number, number]; text: string; low?: boolean }[] = [
  { target: "links", at: [0.42, 0.7], low: true, text: "Hi, I'm Mark, a full-stack developer. My GitHub, LinkedIn, email and resume are right here." },
  { target: "front-card", at: [0.62, 0.5], text: "These are my projects. Musubi, the latest, keeps coding agent memory across context resets." },
  { target: "experience", at: [0.44, 0.17], text: "I'm an Admin Assistant and the sole developer for our cluster at St. Anne College." },
  { target: "achievements", at: [0.5, 0.3], text: "My BSIT graduation with six awards, plus two hackathons." },
  { target: "town", at: [0.5, 0.5], text: "This is my lobby, a small game. Walk in, meet other visitors and look for Pokémon." },
  { target: "email", at: [0.6, 0.62], text: "That was the tour. If you have a project in mind, email me here." },
];
const TYPE = 28; // milliseconds a letter
const REST = 2300; // how long a finished text stays before the tour moves on by itself, in milliseconds
const OPEN = 200, SHUT = 240, GONE = 420; // the bubble opens and closes, and at the end the cursor fades, in milliseconds
const EDGE = 14; // the bubble keeps this far from the sides of the screen

const find = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function Tour() {
  const [step, setStep] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [there, setThere] = useState(false); // the cursor has arrived, so the bubble can open
  const [typed, setTyped] = useState(0);
  const [closing, setClosing] = useState(false); // the tour is over, and the bubble and the cursor are on their way out
  const over = useRef(0);
  const cursor = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null), bar = useRef<HTMLSpanElement>(null), stop = useRef<HTMLButtonElement>(null), held = useRef(false), yes = useRef<HTMLButtonElement>(null), spot = useRef({ x: 0, y: 0 });
  const { chatOpen } = useCommunity();
  const router = useRouter(), path = usePathname();

  const remember = () => { try { localStorage.setItem(SEEN, "1"); } catch {} };
  const skip = () => { setAsking(false); remember(); };
  const end = useCallback(() => {
    if (over.current) return;
    setThere(false); setClosing(true); remember();
    over.current = window.setTimeout(() => { over.current = 0; setStep(null); setClosing(false); }, GONE);
  }, []);
  const go = useCallback((n: number) => { setThere(false); setTyped(0); setStep(n); }, []);
  const begin = useCallback(() => {
    clearTimeout(over.current); over.current = 0; setClosing(false);
    setAsking(false); remember();
    spot.current = { x: innerWidth * 0.62, y: innerHeight * 0.92 };
    if (path !== "/") router.push("/");
    go(0);
  }, [path, router, go]);

  useEffect(() => { addEventListener(START, begin); return () => removeEventListener(START, begin); }, [begin]);
  useEffect(() => {
    let seen = true;
    try { seen = !!localStorage.getItem(SEEN); } catch {}
    if (seen) return;
    const timer = setTimeout(() => setAsking(true), 1800);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => { if (asking) yes.current?.focus(); }, [asking]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyT") { e.preventDefault(); begin(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [begin]);
  useEffect(() => { if (chatOpen) { setAsking(false); setStep(null); } }, [chatOpen]);

  // The page and the cursor travel together on one slow curve. Longer trips take longer. At each stop the text types itself, rests, and the tour goes on.
  useEffect(() => {
    if (step === null) return;
    const { target, at, low, text } = steps[step], from = { ...spot.current }, stay = OPEN + (reduced() ? text.length * 30 : text.length * TYPE) + REST + (step === steps.length - 1 ? 1200 : 0);
    let frame = 0, last = 0, gone = 0, from0 = 0, to = 0, time = 0, waited = 0, arrived = false, own = true, up = false, shut = 0;
    const letGo = () => { own = false; waited = Math.min(waited, stay - 1800); }; // the visitor scrolls: stop steering the page, and give them a moment
    addEventListener("wheel", letGo, { passive: true }); addEventListener("touchmove", letGo, { passive: true });
    const move = (now: number) => {
      frame = requestAnimationFrame(move);
      const el = find(target), wide = document.documentElement.clientWidth;
      if (!el) return;
      let r = el.getBoundingClientRect();
      if (!last) {
        last = now; from0 = scrollY;
        const y = r.top + r.height * at[1], calm = y > innerHeight * 0.25 && y < innerHeight * (low ? 0.8 : 0.62);
        to = calm ? scrollY : clamp(scrollY + y - innerHeight * (low ? 0.7 : 0.44), 0, document.documentElement.scrollHeight - innerHeight);
        time = reduced() ? 1 : clamp(950 + Math.abs(to - from0) * 0.7, 1100, 2600);
      }
      // a slow frame pauses the trip for a moment. It never makes the page jump
      const passed = Math.min(now - last, 34); gone += passed; last = now;
      const t = ease(clamp(gone / time, 0, 1));
      if (own && t < 1 && to !== from0) scrollTo({ top: from0 + (to - from0) * t, behavior: "instant" });
      if (own && t === 1 && !arrived && to !== from0) scrollTo({ top: to, behavior: "instant" });
      r = el.getBoundingClientRect();
      const x = clamp(r.left + r.width * at[0], EDGE, wide - 32), y = r.top + r.height * at[1], p = spot.current;
      p.x = from.x + (x - from.x) * t; p.y = from.y + (y - from.y) * t;
      cursor.current!.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      cursor.current!.style.visibility = "visible";
      if (t < 1) return;
      const b = bubble.current!, w = b.offsetWidth, h = b.offsetHeight;
      if (!arrived) { up = p.y + 34 + h > innerHeight - 10; b.dataset.side = up ? "above" : "below"; } // it keeps its side, so it never flips over while the page moves
      const left = Math.round(clamp(p.x + 10, EDGE, Math.max(EDGE, wide - w - EDGE)));
      b.style.setProperty("--tail", `${Math.round(clamp(p.x - left + 5, 12, w - 24) / 2) * 2}px`);
      b.style.transform = `translate(${left}px, ${Math.round(up ? p.y - h - 16 : p.y + 32)}px)`;
      if (!arrived) { arrived = true; setThere(true); if (!step) stop.current?.focus({ preventScroll: true }); }
      if (over.current) return;
      if (!held.current && !shut) waited += passed;
      if (bar.current) bar.current.style.scale = `${clamp(waited / stay, 0, 1).toFixed(3)} 1`;
      // first the bubble goes back into the cursor, then the cursor sets off
      if (waited >= stay && !shut) { shut = now; setThere(false); }
      if (shut && now - shut >= SHUT) { if (step + 1 < steps.length) { cancelAnimationFrame(frame); go(step + 1); } else end(); }
    };
    frame = requestAnimationFrame(move);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") end(); };
    addEventListener("keydown", key);
    return () => { cancelAnimationFrame(frame); removeEventListener("keydown", key); removeEventListener("wheel", letGo); removeEventListener("touchmove", letGo); };
  }, [step, end, go]);

  useEffect(() => {
    if (step === null || !there) return;
    const length = steps[step].text.length;
    if (reduced()) { setTyped(length); return; }
    let timer = 0;
    const wait = setTimeout(() => { timer = window.setInterval(() => setTyped((n) => { if (n >= length) clearInterval(timer); return Math.min(length, n + 1); }), TYPE); }, OPEN);
    return () => { clearTimeout(wait); clearInterval(timer); };
  }, [step, there]);

  const ask = (
    <Stay show={asking} ms={320}>
      <div role="dialog" aria-modal aria-label="Guided tour" className="veil fixed inset-0 z-50 grid place-items-center bg-bg/80 p-5 backdrop-blur-md" onKeyDown={(e) => { if (e.key === "Escape") skip(); }}>
        <div className="pop w-[300px] text-center">
          <img src="/cursor/arrow@3x.png" alt="" width={22} height={32} className="mx-auto [image-rendering:pixelated]" />
          <p className="pixel mt-6 text-[24px] leading-8 text-ink">Want a quick tour?</p>
          <p className="mt-1 text-mute">My cursor will show you around.</p>
          <button ref={yes} type="button" onClick={begin} className="pixel mt-7 h-11 w-full rounded-lg text-[15px] bg-ink text-bg transition-opacity hover:opacity-85">yes, show me</button>
          <button type="button" onClick={skip} className="pixel mt-2 h-11 w-full text-[14px] text-dim hover:text-ink">no thanks</button>
        </div>
      </div>
    </Stay>
  );
  if (step === null) return <>{ask}</>;

  const { text } = steps[step], hold = (on: boolean) => () => { held.current = on; };
  return (
    <>
      {ask}
      <div ref={bubble} role="dialog" aria-label="Guided tour" onPointerEnter={hold(true)} onPointerLeave={hold(false)} onPointerCancel={hold(false)} data-there={there ? "" : undefined} className={`group fixed left-0 top-0 z-50 ${there ? "" : "pointer-events-none"}`}>
        <div className="speech">
        <div className="pixel-box w-[min(222px,calc(100vw-36px))] px-3 pb-2 pt-2">
          <p className="sr-only" aria-live="polite">{there ? text : ""}</p>
          {/* every letter is laid out from the start, so the lines never jump while it types */}
          <p aria-hidden className="text-[12.5px] leading-[18px] text-ink [text-wrap:wrap]">{text.slice(0, typed)}<span className="opacity-0">{text.slice(typed)}</span></p>
          <div className="mt-1 flex items-center gap-2.5">
            {/* one bar for each stop. The one it is at fills up until the tour moves on */}
            <span role="img" aria-label={`Stop ${step + 1} of ${steps.length}`} className="flex flex-1 gap-[3px]">
              {steps.map((s, i) => <span key={s.target} className={`h-[2px] flex-1 overflow-hidden ${i < step ? "bg-ink" : "bg-edge"}`}>{i === step && <span ref={bar} className="block h-full origin-left bg-ink" style={{ scale: "0 1" }} />}</span>)}
            </span>
            <button ref={stop} type="button" onClick={end} className="-my-0.5 -mr-1.5 h-7 px-1.5 font-mono text-[10px] text-dim underline-offset-4 outline-none hover:text-ink focus-visible:text-ink focus-visible:underline">stop</button>
          </div>
        </div>
        <Tail />
        </div>
      </div>
      <div ref={cursor} aria-hidden data-leaving={closing ? "" : undefined} className="pointer-events-none invisible fixed left-0 top-0 z-50 will-change-transform"><img src="/cursor/arrow@3x.png" alt="" width={16.5} height={24} className="pop max-w-none [image-rendering:pixelated]" /></div>
    </>
  );
}

/** The bubble's stepped tail. It points back at the cursor from whichever side the bubble opened on. */
function Tail() {
  return (
    <svg aria-hidden viewBox="0 0 6 5" width={12} height={10} shapeRendering="crispEdges" className="absolute -top-[8px] left-(--tail) group-data-[side=above]:-bottom-[8px] group-data-[side=above]:top-auto group-data-[side=above]:-scale-y-100">
      <path className="fill-ink" d="M0 0h2v1h1v1h1v1h1v1h1v1H0z" /><path className="fill-bg" d="M1 1h1v1h1v1h1v1h1v1H1z" />
    </svg>
  );
}

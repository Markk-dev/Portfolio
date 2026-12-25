"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "./icons";

const modes = ["system", "light", "dark"] as const;
type Mode = (typeof modes)[number];
const REVEAL = 1150, EASE = "cubic-bezier(.72,0,.1,1)"; // how long the new theme takes to open, in milliseconds, and how it eases
let drawn = false; // whether this page has shown a theme change yet
let turn = 0; // counts the changes, so that one cut short by the next does not tidy up after it

export function Theme() {
  const [mode, setMode] = useState<Mode>("dark");

  useEffect(() => { try { const m = localStorage.getItem("mark.theme") as Mode; if (modes.includes(m)) setMode(m); } catch {} }, []);
  useEffect(() => {
    if (mode !== "system") return;
    const query = matchMedia("(prefers-color-scheme: light)"), follow = () => { document.documentElement.dataset.theme = query.matches ? "light" : "dark"; };
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [mode]);

  const pick = (m: Mode, button: HTMLElement) => {
    try { localStorage.setItem("mark.theme", m); } catch {}
    const root = document.documentElement, next = m === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : m;
    const change = () => { flushSync(() => setMode(m)); root.dataset.theme = next; };
    if (root.dataset.theme === next || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
    const b = button.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 150;
    root.style.setProperty("--reveal-x", `${x}px`); root.style.setProperty("--reveal-y", `${y}px`);
    root.classList.add("revealing");
    const mine = ++turn, show = document.startViewTransition(change);
    show.ready.then(() => {
      const open = root.animate({ "--reveal-r": ["0px", `${far}px`] } as PropertyIndexedKeyframes, { duration: REVEAL, easing: EASE, fill: "forwards", pseudoElement: "::view-transition-new(root)" });
      if (drawn) return;
      // the first change on a page takes a moment to draw, which would swallow the slow start. Hold it until frames come steadily, but never long
      open.pause();
      let last = performance.now(), steady = 0, tries = 0;
      const begin = () => {
        const now = performance.now(); steady = now - last < 40 ? steady + 1 : 0; last = now;
        if (steady < 5 && ++tries < 30) return requestAnimationFrame(begin);
        drawn = true; open.play();
      };
      requestAnimationFrame(begin);
    }).catch(() => {});
    show.finished.finally(() => { if (mine === turn) root.classList.remove("revealing"); });
  };

  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex gap-px rounded-full border border-line p-0.5">
      {modes.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} aria-label={`${m} theme`} onClick={(e) => pick(m, e.currentTarget)} className={`grid size-[22px] place-items-center rounded-full transition-colors max-lg:size-9 ${mode === m ? "bg-lift text-ink" : "text-dim hover:text-ink"}`}><Icon name={m} size={12} /></button>
      ))}
    </div>
  );
}

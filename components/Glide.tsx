"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const soft = (t: number) => (t === 1 ? 1 : (1 - (1 - t) ** 3.4) * (1 - Math.exp(-14 * t))); // up to speed in a moment, then a long, gentle stop
let stop = () => {};
let next = ""; // the section to glide to once the page it is on has opened

/** Where the page has to stand for this section to be in view. Null while the section isn't there yet. */
function place(id: string) {
  if (!id || id === "top") return 0;
  const el = document.getElementById(id);
  if (!el) return null;
  const room = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + parseFloat(getComputedStyle(el).scrollMarginTop);
  return Math.max(0, Math.min(el.getBoundingClientRect().top + scrollY - (room || 0), document.documentElement.scrollHeight - innerHeight));
}

/** Moves the page to a section. A visitor who scrolls takes over right away. */
function glide(id: string) {
  stop();
  let frame = 0, last = 0, gone = 0, time = 0, from = scrollY, waited = 0;
  const calm = still(), off = () => { cancelAnimationFrame(frame); for (const e of ["wheel", "touchstart", "keydown"]) removeEventListener(e, off); };
  const move = (now: number) => {
    frame = requestAnimationFrame(move);
    const to = place(id), passed = last ? Math.min(now - last, 34) : 0; // a slow frame never makes the page jump
    last = now;
    if (to === null) { if ((waited += passed) > 3000) off(); return; }
    if (!time) { from = scrollY; time = calm ? 1 : Math.min(1700, 750 + Math.abs(to - from) * 0.25); }
    gone += calm ? 1 : passed;
    const t = Math.min(1, gone / time);
    scrollTo({ top: from + (to - from) * soft(t), behavior: "instant" });
    if (t === 1) off();
  };
  stop = off;
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, off, { passive: true });
  frame = requestAnimationFrame(move);
}

/** Opens a link of this site: a section on this page glides into view, one on another page does so after that page has opened. */
export function useTravel() {
  const path = usePathname(), router = useRouter();
  return useCallback((href: string) => {
    const to = new URL(href, location.href), id = to.hash.slice(1), same = to.pathname === path;
    if (!same && !id) return router.push(href);
    if (id !== "top" && to.pathname + to.hash !== location.pathname + location.hash) router.push(to.pathname + to.hash, { scroll: false });
    if (same) glide(id); else next = id;
  }, [path, router]);
}

export function Glide() {
  const path = usePathname(), travel = useTravel(), before = useRef(path);
  useLayoutEffect(() => {
    if (before.current === path) return;
    before.current = path;
    stop();
    if (next) { scrollTo({ top: 0, behavior: "instant" }); glide(next); next = ""; }
    if (!still()) document.getElementById("main")?.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" });
  }, [path]);
  useEffect(() => {
    // every link to a section, and links to the page you are already on. The phone menu closes first and travels by itself
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || a.closest("[data-travels]") || a.hash === "#main") return;
      if (!a.hash && a.pathname !== path) return;
      e.preventDefault();
      travel(a.href);
    };
    addEventListener("click", click, true);
    return () => removeEventListener("click", click, true);
  }, [path, travel]);
  return null;
}

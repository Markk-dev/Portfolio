"use client";

import { useEffect, useRef, useState } from "react";

/** Keeps something on the page a moment longer than it is needed, so that it can leave with a movement of its own instead of vanishing. */
export function Stay({ show, ms = 220, children }: { show: boolean; ms?: number; children: React.ReactNode }) {
  const kept = useRef(children), [on, setOn] = useState(show);
  if (show) kept.current = children;
  useEffect(() => {
    if (show) { setOn(true); return; }
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [show, ms]);
  return show || on ? <div data-leaving={show ? undefined : ""} inert={!show} className="contents">{kept.current}</div> : null;
}

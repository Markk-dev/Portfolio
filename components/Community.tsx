"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Person } from "@/lib/chat/store";
import { FACES as faceCount, NAME_MAX, anyFace } from "@/lib/chat/sizes";

type Me = { visitor: string; name: string; face: number };
type Here = { online: number; people: Person[]; you: string };
type Value = Here & {
  me: Me | null;
  update: (change: Partial<Me>) => void;
  faces: number[];
  chatOpen: false | View;
  setChatOpen: (open: false | View) => void;
};

/** What phones show first. Wide screens show both side by side. */
export type View = "chat" | "play";
const Context = createContext<Value | null>(null);
const STORE = "mark.visitor";
const AWAY = 45_000, OPEN = 10_000; // how often to check in, with the chat closed and open

export function useCommunity() {
  const value = useContext(Context);
  if (!value) throw new Error("useCommunity needs <Community> above it");
  return value;
}

function load(): Me {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (saved && typeof saved.visitor === "string") return { visitor: saved.visitor, name: String(saved.name ?? "").slice(0, NAME_MAX).trim(), face: (Number(saved.face) || 0) % faceCount };
  } catch {}
  const id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Math.random().toString(36).slice(2).padEnd(10, "0");
  return { visitor: id, name: "", face: anyFace() };
}

/** Holds who the visitor is, and who else is on the site. */
export function Community({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [here, setHere] = useState<Here>({ online: 0, people: [], you: "" });
  const [chatOpen, setChatOpen] = useState<false | View>(false);

  useEffect(() => setMe(load()), []);
  useEffect(() => { if (me) try { localStorage.setItem(STORE, JSON.stringify(me)); } catch {} }, [me]);

  useEffect(() => {
    if (!me) return;
    let timer = 0, stopped = false;
    // the next check-in waits for this one, so a slow server is never flooded
    const checkIn = async () => {
      clearTimeout(timer);
      if (!document.hidden) try {
        const res = await fetch("/api/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(me) });
        if (res.ok && !stopped) setHere(await res.json());
      } catch {}
      if (!stopped) { clearTimeout(timer); timer = window.setTimeout(checkIn, chatOpen ? OPEN : AWAY); }
    };
    timer = window.setTimeout(checkIn, 350); // a moment later, so trying on ten characters sends one message and not ten
    const back = () => { if (!document.hidden) checkIn(); };
    document.addEventListener("visibilitychange", back);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
  }, [me, chatOpen]);

  const update = useCallback((change: Partial<Me>) => setMe((m) => (m ? { ...m, ...change } : m)), []);
  const value = useMemo(() => ({ me, update, ...here, faces: here.people.map((p) => p.face), chatOpen, setChatOpen }), [me, update, here, chatOpen]);
  return <Context value={value}>{children}</Context>;
}

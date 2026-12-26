"use client";

import { useEffect, useRef, useState } from "react";
import type { Partner } from "@/lib/town/gifts";
import type { BattleChoice } from "@/lib/town/battle";
import type { BattleStatus, RequestAction } from "@/lib/town/battle-room";

type Player = { name: string; visitor: string; face: number };
type Team = { team: number[]; levels: number[] };

export function useBattleRoom(enabled: boolean, player: Player | null, save: Team) {
  const [status, setStatus] = useState<BattleStatus | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const sent = useRef(false), version = useRef(0), lastNotice = useRef("");
  const visitor = player?.visitor;
  const pending = status?.outgoing ?? status?.offer ?? status?.gift;
  const live = Boolean(pending || status?.battle);
  const apply = (data: BattleStatus) => {
    if (data.notice && data.notice.id !== lastNotice.current) {
      lastNotice.current = data.notice.id;
      setNotice(data.notice.text);
    }
    if (data.battle || data.outgoing || data.offer || data.gift) setNotice("");
    setStatus(data);
  };

  useEffect(() => {
    if (!enabled || !visitor) return;
    let stopped = false, timer = 0;
    const poll = async () => {
      const before = version.current;
      if (!sent.current && !document.hidden) try {
        const res = await fetch("/api/town/battle?visitor=" + encodeURIComponent(visitor), { cache: "no-store", signal: AbortSignal.timeout(6000) });
        if (res.ok) {
          const data: BattleStatus = await res.json();
          if (!stopped && before === version.current) apply(data);
        }
      } catch { /* retry on the next poll */ }
      if (!stopped) timer = window.setTimeout(poll, live ? 900 : 3500);
    };
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [visitor, enabled, live]);

  useEffect(() => {
    if (!pending) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((pending.until - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds && !sent.current && !("accepted" in pending)) {
        if ("name" in pending) {
          lastNotice.current = pending.id;
          setNotice(pending.name + " didn’t accept in time.");
        }
        setStatus(old => old && (old.offer?.id === pending.id || old.outgoing?.id === pending.id)
          ? { ...old, offer: null, outgoing: null } : old);
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [pending]);

  useEffect(() => {
    if (!notice && !error) return;
    const timer = setTimeout(() => { setNotice(""); setError(""); }, 5500);
    return () => clearTimeout(timer);
  }, [notice, error]);

  const act = async (action: RequestAction["action"], target?: string, choice?: BattleChoice, gift?: Partner) => {
    if (!player?.name || sent.current) return false;
    sent.current = true;
    version.current++;
    setBusy(true); setError(""); setNotice("");
    try {
      const battle = status?.battle;
      const res = await fetch("/api/town/battle", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ visitor: player.visitor, name: player.name, face: player.face, team: save.team, levels: save.levels, action, target, choice,
          slot: gift?.slot, progress: gift?.progress,
          id: battle?.id ?? pending?.id, revision: battle?.revision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Battle unavailable.");
      apply(data);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Battle unavailable.");
      return false;
    } finally {
      sent.current = false; setBusy(false);
    }
  };
  return { status, notice, error, busy, act, remaining };
}

"use client";

import { TownGift } from "./TownGift";
import { TownBox as Box } from "./TownBox";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat/store";
import { NAME_MAX, offered } from "@/lib/chat/sizes";
import { hurryUp } from "@/lib/calm";
import { loadTown } from "@/lib/town/dress";
import { BALLS, RARITY, TEAM, acts, luckOf, monsters } from "@/lib/town/cast";
import { canSurf, captureOdds } from "@/lib/town/encounters";
import { startingLevel } from "@/lib/town/progression";
import dynamic from "next/dynamic";
import { useBattleRoom } from "./useBattleRoom";
import { BAG, NEW, openTown, type Look, type Meet, type Save, type Town as Engine } from "@/lib/town/engine";
import type { Dir } from "@/lib/town/map";
import { festivalOn, fireworksAt, nextFestival, snowmenOn } from "@/lib/town/calendar";
import { nightAt, townTime } from "@/lib/town/clock";
import { HELLO } from "@/lib/town/walkers";
import { partnerLine, talks, type Guest, type Talk } from "@/lib/town/talk";
import type { Player } from "@/lib/town/wire";
import { useCommunity } from "./Community";
import { Ball, Beast, EmeraldAnimSprite, Face, Passerby } from "./Sprite";
import { Stay } from "./Stay";

const BattlePanel = dynamic(() => import("./BattlePanel"));

const STORE = "mark.town.3", PREV_STORE = "mark.town.2";
// how often this browser tells the others where it is, in milliseconds: while somebody moves, while everyone stands still, and while nobody else is here
const TOGETHER = 200, STILL = 500, ALONE = 1500;
const SOONEST = 140; // a step is sent at once, but never sooner than this after the last one
const DOZING = 120_000; // whoever has not moved for this long is asked for less often
const KEYS: Record<string, Dir> = { ArrowDown: 0, KeyS: 0, ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2, ArrowUp: 3, KeyW: 3 };

export const townLook = (): Look => {
  const css = getComputedStyle(document.documentElement), now = townTime();
  return { night: nightAt(now), day: festivalOn(now)?.id ?? null, snowmen: snowmenOn(now), shells: fireworksAt(now), dim: document.documentElement.dataset.theme !== "light", font: `${css.getPropertyValue("--pixel") || "ui-monospace"}, monospace`, ink: css.getPropertyValue("--color-ink"), bg: css.getPropertyValue("--color-bg") };
};
const whole = (v: unknown, lo: number, hi: number, or: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : or);
function load(): Save | null {
  try {
    const raw = localStorage.getItem(STORE);
    const s = JSON.parse(raw ?? localStorage.getItem(PREV_STORE) ?? "null");
    if (s && typeof s === "object") {
      // Migrating from the old 6-ball / 3-slot save keeps your Pokémon and refills your Pokéball bag to 10!
      const balls = raw ? whole(s.balls, 0, BAG, BALLS) : Math.max(whole(s.balls, 0, BALLS, 0), BALLS);
      const team = (Array.isArray(s.team) ? s.team : []).filter((n: unknown) => whole(n, 0, monsters.length - 1, -1) >= 0).slice(0, TEAM) as number[];
      return {
        balls,
        lastGift: typeof s.lastGift === "string" ? s.lastGift : undefined,
        team,
        levels: team.map((m, i) => whole(s.levels?.[i], 1, 100, startingLevel(m))),
        growth: team.map((_, i) => whole(s.growth?.[i], 0, 17, 0)),
        luck: whole(s.luck, 0, 1e6, 0),
        x: whole(s.x, 0, 99, NEW.x),
        y: whole(s.y, 0, 99, NEW.y),
        first: Boolean(s.first),
        sightings: Object.fromEntries(Object.entries(s.sightings ?? {}).filter(([k, v]) => /^\d{3}$/.test(k) && whole(v, 1, 1e6, 0) > 0)) as Record<string, number>,
        found: { day: whole(s.found?.day, 0, 1e6, 0), at: (Array.isArray(s.found?.at) ? s.found.at : []).filter((n: unknown) => whole(n, 0, 99, -1) >= 0).slice(0, 20) },
      };
    }
  } catch {}
  return null;
}

/** A small town everyone on the site shares. Walk around, meet people, and look for Pokémon in the tall grass. */
export function Town({ messages, spoken, focus, onTalk, onScene, onSaid }: { messages: Message[] | null; spoken: Message | null; focus: boolean; onTalk?: () => void; onScene?: (s: "truck" | "town") => void; onSaid?: (count: number) => void }) {
  const { me, you, update, setChatOpen } = useCommunity();
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), town = useRef<Engine | null>(null), who = useRef(me);
  const [save, setSave] = useState<Save>(NEW);
  const [scene, setScene] = useState<"" | "truck" | "leaving" | "town">("");
  const [talk, setTalk] = useState<{ talk: Talk; page: number } | null>(null);
  const [meet, setMeet] = useState<Meet | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [wardrobe, setWardrobe] = useState(false);
  const [releaseNotice, setReleaseNotice] = useState("");
  const [giving, setGiving] = useState(false);
  const [giftNotice, setGiftNotice] = useState("");
  const [deliveryBlocked, setDeliveryBlocked] = useState("");
  const [people, setPeople] = useState(1);
  const [visitors, setVisitors] = useState<Pick<Player, "id" | "name" | "face" | "t">[]>([]);
  const [moved, setMoved] = useState(false);
  const [failed, setFailed] = useState(false);
  const { status: battleStatus, notice, error: battleError, busy: posting, act: battleAction, remaining } = useBattleRoom(scene === "town", me, save);
  const fighting = Boolean(battleStatus?.battle);
  const invitation = battleStatus?.offer;
  const gift = battleStatus?.gift;
  const delivered = gift?.accepted && save.lastGift === gift.id;
  const gifting = Boolean(!fighting && !invitation && !meet && !talk && !wardrobe && !deliveryBlocked && !delivered && (gift || (giving && slot !== null)));
  useEffect(() => { town.current?.holdParty(gifting); }, [gifting, scene]);
  useEffect(() => {
    setDeliveryBlocked("");
    if (gift || fighting) { setGiving(false); setSlot(null); setReleaseNotice(""); }
  }, [gift?.id, fighting]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Unacknowledged receipts are retried on each poll, including after a reload.
    if (!gift?.accepted || !battleStatus || !town.current || meet || scene !== "town") return;
    const sending = gift.from === battleStatus.you;
    const issue = town.current.deliver(gift, battleStatus.you);
    if (issue) {
      setDeliveryBlocked(issue);
      return;
    }
    setDeliveryBlocked("");
    const name = monsters[gift.species].name;
    setGiftNotice(sending ? `${gift.recipient} accepted ${name}!` : `${gift.sender} gave you ${name}!`);
    void battleAction("ackGift");
  }, [gift, meet, scene]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!giftNotice) return;
    const timer = setTimeout(() => setGiftNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [giftNotice]);
  useEffect(() => { town.current?.battle(fighting); }, [fighting, scene]);
  useEffect(() => {
    if (invitation && save.team.length < 3) void battleAction("decline");
  }, [invitation?.id, save.team.length]); // eslint-disable-line react-hooks/exhaustive-deps
  who.current = me;
  const tell = useRef({ onScene, onSaid }); tell.current = { onScene, onSaid };
  const met = useRef<Record<string, number>>({}), mine = useRef(save); mine.current = save;
  const chat = (id: string) => {
    const g: Guest = { name: who.current?.name || "friend", team: mine.current.team, balls: mine.current.balls, seen: met.current[id] ?? 0 };
    met.current[id] = g.seen + 1;
    // on a festival people mention it first, and the town sign always says what comes next
    const said = talks[id](g), today = festivalOn(townTime()), next = nextFestival(townTime()), stroller = id.startsWith("walk-"), extra = !today || g.seen ? undefined : stroller ? HELLO[today.id] : today.says[id];
    const pages = id === "town" ? [today ? `Today in town: ${today.name}.` : said.pages[0], ...said.pages.slice(today ? 0 : 1), `Next: ${next.name}, from ${next.on.toLocaleDateString("en", { month: "long", day: "numeric" })}.`] : !extra ? said.pages : !stroller ? [extra, ...said.pages] : [`${extra} ${said.pages[0]}`, ...said.pages.slice(1)];
    setTalk({ talk: { ...said, pages }, page: 0 });
    // Talking to Mark or Lia when out of Pokéballs restocks a fresh pack of 10!
    if ((id === "mark" || id === "girl") && g.balls === 0) town.current?.refillBalls();
  };
  const openSlot = (i: number) => {
    setSlot(i); setGiving(false); setReleaseNotice("");
    town.current?.cheer(i);
  };
  const known = Boolean(me);

  useEffect(() => {
    if (!known) return;
    let stopped = false, timer = 0, ballTimer = 0;
    const saved = load(), truck = !saved || !who.current!.name, since = Date.now(), el = canvas.current!;
    if (saved) {
      setSave(saved);
      try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch {}
    }
    tell.current.onScene?.(truck ? "truck" : "town");
    let stir = () => {};
    hurryUp();
    loadTown().then((art) => {
      if (stopped) return;
      const t = (town.current = openTown(el, art, {
        look: townLook,
        read: chat,
        pet: openSlot,
        meet: setMeet,
        claimBall: async (spot, x, y) => {
          try {
            const res = await fetch("/api/town/balls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ spot, x, y }) });
            if (!res.ok) return false;
            const data = await res.json() as { spots: number[]; claimed: boolean };
            if (!stopped) town.current?.ballSpots(data.spots);
            return data.claimed;
          } catch { return false; }
        },
        save: (s, delivery) => {
          try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { if (delivery) return false; }
          setSave(s);
          return true;
        },
        stir: () => stir(),
        scene: (s) => { setScene(s); tell.current.onScene?.(s); if (s === "town") { box.current?.focus({ preventScroll: true }); setTimeout(() => { if (!stopped) chat("mark"); }, 1500); } },
      }, { name: who.current!.name || "guest", face: who.current!.face, save: saved ?? NEW, truck }));
      setScene(truck ? "truck" : "town");
      if (!truck && focus) box.current?.focus({ preventScroll: true });
      const lookForBalls = async () => {
        try { const res = await fetch("/api/town/balls", { cache: "no-store" }); if (res.ok && !stopped) t.ballSpots((await res.json() as { spots: number[] }).spots); } catch {}
      };
      void lookForBalls(); ballTimer = window.setInterval(() => void lookForBalls(), 5_000);
      let others = 0, began = 0, asking = false, misses = 0, lively = 0, moved = performance.now(), before = "";
      const sync = async () => {
        clearTimeout(timer);
        const m = who.current, mine = t.pack();
        began = performance.now();
        if (m && mine && !document.hidden) {
          asking = true;
          try {
            const res = await fetch("/api/town", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitor: m.visitor, name: m.name, face: m.face, since, me: mine }), signal: AbortSignal.timeout(4000) });
            if (!res.ok) throw new Error();
            const { you, players, said } = (await res.json()) as { you: string; players: Player[]; said?: number }, rest = players.filter((p) => p.id !== you);
            if (stopped) return;
            const places = rest.map((p) => `${p.id}${p.n}.${p.a}`).join();
            if (places !== before) { before = places; lively = performance.now(); }
            t.hear(rest); others = rest.length; misses = 0; setPeople(others + 1);
            setVisitors([...rest].sort((a, b) => a.id.localeCompare(b.id)));
            if (said !== undefined) tell.current.onSaid?.(said);
          } catch { if (!stopped && ++misses > 2) { t.hear([]); others = 0; setPeople(1); setVisitors([]); } } // one lost answer on a train is no reason for everyone to vanish
          asking = false;
        }
        if (stopped) return;
        const now = performance.now(), every = !mine ? 400 : !others || document.hidden || now - moved > DOZING ? ALONE : now - lively < 6000 ? TOGETHER : STILL;
        timer = window.setTimeout(sync, Math.max(40, every - (now - began)));
      };
      stir = () => {
        moved = lively = performance.now();
        if (others && !asking) { clearTimeout(timer); timer = window.setTimeout(sync, Math.max(0, SOONEST - (moved - began))); }
      };
      sync();
    }).catch(() => { if (!stopped) setFailed(true); });
    const size = new ResizeObserver(() => town.current?.resize()); size.observe(el);
    return () => { stopped = true; clearTimeout(timer); clearInterval(ballTimer); size.disconnect(); town.current?.stop(); town.current = null; };
  }, [known, focus]);

  useEffect(() => { if (me?.name) town.current?.become(me.name, me.face); }, [me?.name, me?.face]);

  // what this visitor writes floats over their own character straight away
  useEffect(() => { if (spoken) town.current?.say(spoken, spoken.by ?? ""); }, [spoken]);
  // new chat messages float over whoever wrote them
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!messages) return;
    if (heard.current) for (const m of messages.slice(-6)) if (!heard.current.has(m.id) && m.id !== spoken?.id) town.current?.say(m, you);
    heard.current = new Set(messages.map((m) => m.id));
  }, [messages, you, spoken]);

  const endTalk = useCallback(() => { setTalk(null); town.current?.done(); take(box.current); }, []);
  const next = useCallback(() => { if (talk && talk.page < talk.talk.pages.length - 1) setTalk({ ...talk, page: talk.page + 1 }); else endTalk(); }, [talk, endTalk]);
  useEffect(() => { if (!meet) take(box.current); }, [meet === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const wasGifting = useRef(false);
  useEffect(() => {
    if (wasGifting.current && !gifting && slot === null && !fighting && !invitation) take(box.current);
    wasGifting.current = gifting;
  }, [gifting, slot, fighting, invitation]);

  // the newest key held wins, so changing direction feels immediate
  const down = useRef<string[]>([]);
  const release = () => { down.current = []; town.current?.press(null); town.current?.run(false); };
  const key = (e: React.KeyboardEvent, on: boolean) => {
    if (gifting && e.key === "Escape") {
      e.stopPropagation(); e.preventDefault();
      if (on && !posting && !gift) setGiving(false);
      return;
    }
    if (fighting && e.key !== "Tab") { if (e.key === "Escape") e.preventDefault(); return; }
    if (e.key === "Shift") { town.current?.run(on); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.code === "KeyT" && on && onTalk) { e.preventDefault(); release(); onTalk(); return; }
    const dir = KEYS[e.code];
    if (dir !== undefined) {
      e.preventDefault();
      if (talk || meet || slot !== null || wardrobe || gifting || fighting) { // arrows move between a box's buttons
        if (on && !e.repeat) { const all = [...box.current!.querySelectorAll<HTMLElement>("[data-choice]:not(:disabled):not([inert] *)")], i = all.indexOf(document.activeElement as HTMLElement); if (all.length) all[(i + (dir === 0 || dir === 2 ? 1 : all.length - 1)) % all.length]?.focus(); }
        return;
      }
      down.current = down.current.filter((k) => k !== e.code); if (on) { down.current.unshift(e.code); setMoved(true); }
      town.current?.press(down.current.length ? KEYS[down.current[0]] : null);
    } else if (on && !e.repeat && e.target === box.current && ["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (talk) next(); else town.current?.act(); }
    else if (on && e.key === "Escape" && (talk || slot !== null || wardrobe)) { e.preventDefault(); e.stopPropagation(); if (talk) endTalk(); setSlot(null); setWardrobe(false); }
  };
  useEffect(() => { if (talk || meet || slot !== null || wardrobe || fighting || gifting) release(); }, [talk, meet, slot, wardrobe, fighting, gifting]);

  const inTown = scene === "town", open = Boolean(talk || meet || slot !== null || wardrobe || gifting || fighting);
  const beast = meet ? monsters[meet.monster] : null;
  const inspected = slot !== null && save.team[slot] !== undefined ? monsters[save.team[slot]] : null;

  return (
    <div
      ref={box} tabIndex={0} role="application" aria-label="My Town, a small town to explore. Arrow keys walk, Shift runs, Space talks and acts."
      onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) release(); }}
      className="town relative h-full select-none outline-none [-webkit-touch-callout:none]"
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-x-0 bottom-0 top-5 h-[calc(100%-20px)] w-full touch-none [image-rendering:pixelated]" onPointerDown={(e) => { box.current?.focus({ preventScroll: true }); if (talk) next(); else if (slot !== null) setSlot(null); else if (wardrobe) setWardrobe(false); else { town.current?.tap(e.clientX, e.clientY); setMoved(true); } }} />
      {scene === "" && <p className="veil absolute inset-0 grid place-items-center font-mono text-[12px] text-dim">{failed ? "The town could not load. Please try again later." : "loading the town…"}</p>}
      <Stay show={scene === "truck"} ms={430}><TruckForm onTall={(px) => town.current?.under(px)} onTry={(name, face) => { update({ face }); town.current?.become(name.trim(), face); }} onReady={(name, face) => { update({ name, face }); setScene("leaving"); town.current?.leaveTruck(name, face); }} /></Stay>

      {inTown && !fighting && (
        <>
          <div className="veil absolute inset-x-2 top-1 flex max-w-[calc(100%-16px)] flex-wrap items-center justify-start gap-x-2 gap-y-1 sm:inset-x-4 sm:max-w-[calc(100%-32px)]">
            {me && (
              <button
                type="button"
                disabled={Boolean(meet || talk || gifting)}
                onClick={() => { setSlot(null); setWardrobe((v) => !v); }}
                aria-label={`Your character: ${acts[me.face]?.name}. Choose another`}
                title={`${acts[me.face]?.name}. Choose another character`}
                className={`grid size-[26px] place-items-center overflow-hidden rounded-[3px] hover:bg-lift ${wardrobe ? "bg-lift" : ""}`}
              >
                <Face n={me.face} size={26} plain />
              </button>
            )}
            <span className="flex items-center gap-1.5" title="A few more lie hidden beside the tall grass every day. When you run out, Mark and Lia have ten for you">
              <Ball size={16} />
              <span className="pixel text-[13px] leading-none text-ink"><span className="sr-only">Pokéballs left: </span>{save.balls}</span>
            </span>
            <ul className="flex shrink-0 items-center gap-1" aria-label="Your Pokémon party">
              {Array.from({ length: TEAM }, (_, i) => (
                <li key={i} className="size-[26px]">
                  {save.team[i] === undefined ? (
                    <span className="grid size-[26px] place-items-center"><span className="size-1.5 bg-edge" /></span>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(meet || gifting)}
                      onClick={() => { if (!talk) openSlot(i); }}
                      aria-label={`${monsters[save.team[i]].name}, ${RARITY[monsters[save.team[i]].rarity]}`}
                      title={`Talk to ${monsters[save.team[i]].name}`}
                      className={`group grid size-[26px] place-items-center overflow-hidden rounded-[3px] hover:bg-lift ${slot === i ? "bg-lift" : ""}`}
                    >
                      <Beast n={save.team[i]} size={24} bounce={slot === i} className="group-hover:animate-[hop_580ms_steps(1,end)_infinite]" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {canSurf(save.team) && <span className="font-mono text-[10px] text-mute" title="Two Water Pokémon let you surf into the open sea">surf</span>}
            <span className="flex items-center gap-1.5" title="Grows while you search tall grass or the water shore">
              <span className="font-mono text-[10px] text-mute">luck</span>
              <span aria-hidden className="flex gap-[2px]">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-2.5 w-1.5 ${luckOf(save.luck) * 5 > i + 0.02 ? "bg-ink" : "bg-edge"}`} />)}</span>
            </span>
            {visitors.length > 0 && (
              <span className="flex items-center gap-1 border-l border-line pl-2" role="group" aria-label={`${people} players in town including you`} title={`${people} players in town`}>
                {visitors.slice(0, 3).map((p) => <button key={p.id} type="button" disabled={posting || Boolean(battleStatus?.outgoing || invitation || gift || giving || meet || talk)} onClick={() => void battleAction("invite", p.id)} title={`Challenge ${p.name} to a Pokémon battle (3 Pokémon minimum)`} aria-label={`Challenge ${p.name} to battle`} className="disabled:opacity-50"><Face n={p.face} size={24} /></button>)}
                {people > 4 && <span className="pixel text-[12px] text-mute">3+</span>}
              </span>
            )}
          </div>
          {!moved && !open && (
            <p className="veil pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 font-mono text-[11px] leading-5 text-mute">
              <span className="[@media(pointer:coarse)]:hidden">arrows to walk · shift to run · space to act{onTalk && " · t to chat"}</span>
              <span className="hidden [@media(pointer:coarse)]:inline">tap to walk · tap someone to talk</span>
            </p>
          )}
        </>
      )}

      <Stay show={Boolean(talk)}>{talk && (
        <Box label={talk.talk.who}>
          <div className="flex items-start gap-3">
            {talk.talk.look !== undefined && (
              <span className="pixel-box grid size-[52px] shrink-0 place-items-end justify-center overflow-hidden bg-raise">
                <Passerby look={talk.talk.look} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-3"><span className="pixel text-[13px] leading-5 text-ink">{talk.talk.who}</span>{talk.talk.pages.length > 1 && <span aria-hidden className="flex gap-1">{talk.talk.pages.map((_, i) => <span key={i} className={`size-1 ${i <= talk.page ? "bg-ink" : "bg-edge"}`} />)}</span>}</p>
              <Typed key={`${talk.talk.pages[0]}${talk.page}`} text={talk.talk.pages[talk.page]} className="min-h-10 text-[13.5px] leading-5" />
            </div>
          </div>
          <Choices>
            {talk.talk.link && talk.page === talk.talk.pages.length - 1 && (talk.talk.link.href.startsWith("/") ? <Link data-choice href={talk.talk.link.href} onClick={() => { endTalk(); setChatOpen(false); }} className={choice}>{talk.talk.link.label} →</Link> : <a data-choice href={talk.talk.link.href} className={choice}>{talk.talk.link.label} →</a>)}
            <button data-choice key={talk.page} ref={take} type="button" onClick={next} className={choice}>{talk.page < talk.talk.pages.length - 1 ? "next" : "close"}</button>
          </Choices>
        </Box>
      )}</Stay>
      <Stay show={Boolean(meet)}>{meet && beast && (
        <Box label={`A wild ${beast.name}`}>
          <div className="flex items-center gap-3">
            <span className="pixel-box relative grid size-[56px] shrink-0 place-items-center overflow-hidden bg-raise">
              <EmeraldAnimSprite
                dex={beast.dex}
                size={54}
                className={`transition-opacity duration-300 ${meet.phase === "throw" ? "opacity-20" : meet.phase === "won" ? "opacity-0" : meet.phase === "lost" ? "opacity-60" : ""}`}
              />
              {meet.phase === "throw" && <Ball size={24} spin className="absolute" />}
              {meet.phase === "won" && <Ball size={26} frame={9} className="absolute" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="pixel flex items-baseline justify-between gap-3 text-[13.5px] leading-5 text-ink" aria-live="polite">
                {meet.phase === "won"
                  ? `Gotcha! ${beast.name} was caught!`
                  : meet.phase === "lost"
                    ? `Oh no! ${beast.name} broke free!`
                    : meet.phase === "throw"
                      ? ["Go! Pokéball!", "One…", "One… two…", "One… two… three…"][meet.shakes]
                      : `Wild ${beast.name} appeared!`}
                {meet.phase === "choose" && <span className="shrink-0 font-mono text-[10px] text-mute">Lv.{beast.level} · {RARITY[beast.rarity]}</span>}
              </p>
              {meet.phase === "throw" ? (
                <p className="min-h-5 text-[12.5px] leading-[18px] text-mute">Hold still…</p>
              ) : (
                <Typed
                  key={meet.phase}
                  className="min-h-5 text-[12.5px] leading-[18px] text-mute!"
                  text={
                    meet.phase === "won"
                      ? (beast.flies ? `${beast.name} glides in a joyful loop, then stays beside you.` : `${beast.name} hops out happily and trots right behind you.`)
                      : meet.phase === "lost"
                        ? `${["It slapped the Pokéball away!", "Aww! It appeared to be caught!", "Shoot! It was so close too!"][Math.min(2, meet.shakes)]} ${save.balls ? `${save.balls} ${save.balls === 1 ? "Pokéball" : "Pokéballs"} left.` : "Talk to Mark or Lia to restock Pokéballs!"}`
                        : beast.about
                  }
                />
              )}
              {meet.phase === "choose" && (
                <Choices left>
                  <button data-choice ref={take} type="button" onClick={() => town.current?.throwBall()} className={`${choice} flex items-center gap-2`}>
                    <Ball size={14} />catch <span className="opacity-65">{Math.round(captureOdds(meet.monster, save.sightings, save.luck) * 100)}%</span>
                  </button>
                  <button data-choice type="button" onClick={() => town.current?.leave()} className={choice}>run away</button>
                </Choices>
              )}
            </div>
          </div>
        </Box>
      )}</Stay>
      <Stay show={wardrobe && !meet && !talk}>{wardrobe && me && !meet && !talk && (
        <Box label="Choose your character">
          <div className="flex items-center gap-3">
            <span className="pixel-box grid size-[52px] shrink-0 place-items-end justify-center overflow-hidden bg-raise">
              <Passerby look={me.face} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="pixel flex items-baseline justify-between gap-2 text-[13.5px] leading-5 text-ink">
                <span>Choose your character</span>
                <span className="font-mono text-[10px] text-mute">{acts[me.face]?.name}</span>
              </p>
              <p className="text-[12px] leading-4 text-mute">You change right away, in town and in the chat.</p>
            </div>
            <button data-choice type="button" onClick={() => { setWardrobe(false); box.current?.focus({ preventScroll: true }); }} className={choice}>done</button>
          </div>
          <div role="radiogroup" aria-label="Characters" className="mt-2 grid grid-cols-9 gap-px">
            {offered(me.face).map((i) => (
              <button
                key={i}
                data-choice
                type="button"
                role="radio"
                aria-checked={me.face === i}
                aria-label={acts[i].name}
                title={acts[i].name}
                onClick={() => { update({ face: i }); town.current?.become(me.name || "guest", i); }}
                className={`grid h-[40px] place-items-center overflow-hidden ${me.face === i ? "bg-line outline-2 -outline-offset-2 outline-ink" : "opacity-80 hover:bg-lift hover:opacity-100"}`}
              >
                <Face n={i} size={40} plain />
              </button>
            ))}
          </div>
        </Box>
      )}</Stay>
      <Stay show={Boolean(slot !== null && inspected && !meet && !talk && !wardrobe && !gifting && !fighting)}>{slot !== null && inspected && !meet && !talk && !wardrobe && !gifting && !fighting && (
        <Box label={inspected.name} compact>
          <div className="flex items-start gap-3">
            <span className="pixel-box grid size-[48px] shrink-0 place-items-center overflow-hidden bg-raise">
              <EmeraldAnimSprite dex={inspected.dex} size={46} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="pixel flex flex-wrap items-baseline gap-x-2 gap-y-0 text-[14px] leading-4 text-ink">
                <span className="flex items-baseline gap-1.5">
                  {inspected.name}
                  <span className="font-mono text-[10px] text-mute">Lv.{save.levels[slot!] ?? inspected.level} · {inspected.height.toFixed(1)}m</span>
                </span>
                <span className="ml-auto font-mono text-[10px] leading-4 text-mute">{inspected.type} · {RARITY[inspected.rarity]}</span>
              </p>
              <Typed key={inspected.dex} text={partnerLine(inspected)} className="mt-0.5 min-h-5 text-[12.5px] leading-[18px]" />
            </div>
          </div>
          <div className="mt-1 flex justify-between">
            <button data-choice ref={take} type="button" disabled={posting || Boolean(gift || invitation || battleStatus?.outgoing)} onClick={() => {
              if (!town.current?.giftPartner(slot)) { setReleaseNotice("Return to shore before giving a surfing partner."); return; }
              setReleaseNotice(""); setGiving(true);
            }} className="pixel h-8 px-1.5 text-[13px] text-soft hover:text-ink focus-visible:underline disabled:opacity-50">give</button>
            <button data-choice type="button" onClick={() => {
              if (!town.current?.letGo(slot)) { setReleaseNotice("Return to shore before releasing a surfing partner."); return; }
              setSlot(null); box.current?.focus({ preventScroll: true });
            }} className="pixel h-8 px-1.5 text-[13px] text-red-400 hover:text-red-300 focus-visible:underline">remove</button>
          </div>
          {releaseNotice && <p role="status" className="text-[12px] text-mute">{releaseNotice}</p>}
        </Box>
      )}</Stay>
      {inTown && gifting && (gift || inspected) && (
        <TownGift key={gift?.id ?? "picker"} gift={gift} you={battleStatus?.you}
          species={gift?.species ?? save.team[slot!]} level={gift?.level ?? save.levels[slot!]}
          visitors={visitors} posting={posting} remaining={remaining} error={battleError || releaseNotice}
          back={() => { setGiving(false); setReleaseNotice(""); }}
          give={async id => {
            if (slot === null) return;
            const partner = town.current?.giftPartner(slot);
            if (!partner) { setReleaseNotice("Return to shore before giving a surfing partner."); return; }
            if (await battleAction("give", id, undefined, partner)) { setGiving(false); setSlot(null); }
          }}
          reply={action => void battleAction(action)}
        />
      )}
      {inTown && !open && (battleError || notice || deliveryBlocked || giftNotice || battleStatus?.outgoing) && (
        <div role="status" className="absolute bottom-10 inset-x-2 z-20 flex items-center justify-between gap-2 bg-bg/95 px-3 py-2 font-mono text-[12px] text-ink">
          {battleError || notice || deliveryBlocked || giftNotice || <span>Waiting for {battleStatus?.outgoing?.name}… {remaining}s</span>}
          {battleStatus?.outgoing && <button type="button" className="pixel p-1 text-mute hover:text-ink" disabled={posting} onClick={() => void battleAction("cancel")}>cancel</button>}
        </div>
      )}
      {inTown && invitation && !fighting && save.team.length >= 3 && (
        <div className="absolute inset-0 z-20 bg-bg/25">
          <Box label="Battle challenge">
            <p className="pixel text-[15px] text-ink">{invitation.from} challenges you!</p>
            <p className="text-[13px] text-mute">Battle with your current party? · {remaining}s</p>
            <Choices>
              <button type="button" disabled={posting} onClick={() => void battleAction("decline")} className={choice}>decline</button>
              <button type="button" disabled={posting} onClick={() => void battleAction("accept")} className={choice}>accept →</button>
            </Choices>
          </Box>
        </div>
      )}
      {inTown && battleStatus?.battle && (
        <BattlePanel key={battleStatus.battle.id} battle={battleStatus.battle} meId={battleStatus.you} error={battleError} busy={posting}
          onChoice={choice => void battleAction("choose", undefined, choice)} onLeave={() => void battleAction("leave")} />
      )}
    </div>
  );
}

/** Moves the keyboard focus here, unless somebody is writing a message. */
const take = (el: HTMLElement | null) => { if (el && document.activeElement?.tagName !== "INPUT") el.focus({ preventScroll: true }); };
const choice = "pixel inline-flex h-8 items-center justify-center px-2.5 text-center text-[12.5px] [@media(pointer:coarse)]:h-10 text-soft outline-none hover:bg-ink hover:text-bg focus:bg-ink focus:text-bg";
const Choices = ({ children, left }: { children: React.ReactNode; left?: boolean }) => <div className={`mt-1 flex gap-1 ${left ? "" : "-mr-1.5 justify-end"}`}>{children}</div>;

/** Text that types itself. Every letter has its place from the start, so lines never jump. */
function Typed({ text, className = "" }: { text: string; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((k) => { if (k >= text.length) clearInterval(t); return Math.min(text.length, k + 1); }), 22); return () => clearInterval(t); }, [text]);
  return <p className={`text-ink [text-wrap:wrap] ${className}`}><span className="sr-only">{text}</span><span aria-hidden>{text.slice(0, n)}<span className="opacity-0">{text.slice(n)}</span></span></p>;
}

/** In the back of the moving truck: a name and a character, before the door opens. */
function TruckForm({ onReady, onTry, onTall }: { onReady: (name: string, face: number) => void; onTry: (name: string, face: number) => void; onTall: (px: number) => void }) {
  const { me } = useCommunity();
  const form = useRef<HTMLFormElement>(null);
  // the truck stays in what this form leaves free, also while the keyboard is open
  useEffect(() => { const el = form.current!, size = new ResizeObserver(() => onTall(el.offsetHeight + 10)); size.observe(el); return () => size.disconnect(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [name, setName] = useState(me?.name ?? ""), [face, setFace] = useState(me?.face ?? 0), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  // the character in the truck, and the one in the chat, change along with the form
  useEffect(() => { onTry(name, face); }, [name, face]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, checkOnly: true }) }), data = await res.json();
      if (res.ok) return onReady(data.name, face);
      setError(String(data.error ?? "Please try another name."));
    } catch { setError("You appear to be offline. Please try again."); }
    setBusy(false);
  };
  return (
    <form ref={form} onSubmit={go} className="pixel-box board absolute inset-x-3 bottom-2 mx-auto max-w-[var(--truck-width,400px)] px-2.5 py-1">
      <div className="flex items-center gap-2">
        <span className="pixel-box relative grid size-10 shrink-0 place-items-end justify-center overflow-hidden bg-raise">
          <Passerby look={face} className="absolute bottom-0 left-1/2 -translate-x-1/2 origin-bottom scale-75" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="pixel text-[12px] leading-4 text-ink">What’s your name?</p>
          <div className="flex items-center gap-1.5 border-b-2 border-ink">
            <input ref={(i) => { if (i && !i.dataset.met) { i.dataset.met = "1"; if (matchMedia("(pointer: fine)").matches) i.focus({ preventScroll: true }); } }} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} aria-label="Your name" aria-describedby="truck-error" autoComplete="nickname" enterKeyHint="go" placeholder="your name…" className="h-7 min-w-0 flex-1 bg-transparent font-mono text-[16px] text-ink outline-none placeholder:text-dim" />
            <span aria-hidden className={`font-mono text-[10px] ${name.length >= NAME_MAX ? "text-ink" : "text-dim"}`}>{name.length}/{NAME_MAX}</span>
            <button disabled={busy || !name.trim()} className="pixel h-7 text-[13px] text-ink disabled:opacity-40">get off →</button>
          </div>
        </div>
      </div>
      <p id="truck-error" role="alert" className="text-[12.5px] leading-5 text-ink empty:hidden">{error}</p>
      <div className="folds">
        <div role="radiogroup" aria-label="Your character" className="mx-auto grid w-full grid-cols-9 gap-px">
          {offered(me?.face).map((i) => (
            <button key={i} type="button" role="radio" aria-checked={face === i} aria-label={acts[i].name} title={acts[i].name} onClick={() => setFace(i)} className={`mt-0.5 grid h-7 place-items-center overflow-hidden [&:nth-child(n+10)]:mt-0 ${face === i ? "bg-line outline-2 -outline-offset-2 outline-ink" : "opacity-80 hover:bg-lift hover:opacity-100"}`}>
              <Face n={i} size={28} plain />
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}

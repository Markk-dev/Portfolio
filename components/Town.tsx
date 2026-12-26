"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat/store";
import { NAME_MAX, offered } from "@/lib/chat/sizes";
import { hurryUp } from "@/lib/calm";
import { loadTown } from "@/lib/town/dress";
import { BALLS, RARITY, TEAM, acts, luckOf, monsters } from "@/lib/town/cast";
import { canSurf, captureOdds } from "@/lib/town/encounters";
import { startingLevel } from "@/lib/town/progression";
import { moveName, type Battle, type BattleChoice } from "@/lib/town/battle";
import type { BattleStatus } from "@/lib/town/battle-store";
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
  const [people, setPeople] = useState(1);
  const [visitors, setVisitors] = useState<Pick<Player, "id" | "name" | "face">[]>([]);
  const [moved, setMoved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [battleStatus, setBattleStatus] = useState<BattleStatus | null>(null);
  const [battleError, setBattleError] = useState("");
  const [battleNotice, setBattleNotice] = useState("");
  const battleLive = Boolean(battleStatus?.battle || battleStatus?.offer || battleNotice);
  useEffect(() => {
    if (battleStatus?.battle) setBattleNotice("");
    else if (battleNotice) { const timer = setTimeout(() => setBattleNotice(""), 60_000); return () => clearTimeout(timer); }
  }, [battleStatus?.battle, battleNotice]);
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
    setSlot(i); setReleaseNotice("");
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
        save: (s) => { setSave(s); try { localStorage.setItem(STORE, JSON.stringify(s)); } catch {} },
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
            setVisitors([...rest].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 3));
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

  useEffect(() => {
    if (scene !== "town" || !me?.visitor) return;
    let stopped = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/town/battle?visitor=${encodeURIComponent(me.visitor)}`, { cache: "no-store" });
        if (res.ok && !stopped) setBattleStatus(await res.json() as BattleStatus);
      } catch {}
    };
    void poll(); const timer = setInterval(() => void poll(), battleLive ? 1200 : 3500);
    return () => { stopped = true; clearInterval(timer); };
  }, [scene, me?.visitor, battleLive]);

  const battleAction = async (action: string, target?: string, choice?: BattleChoice) => {
    if (!me?.name) return;
    setBattleError("");
    try {
      const res = await fetch("/api/town/battle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitor: me.visitor, name: me.name, team: save.team, levels: save.levels, action, target, choice }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Battle unavailable.");
      setBattleStatus(data as BattleStatus);
      if (action === "invite") setBattleNotice("Challenge sent. Waiting for a reply…");
      else setBattleNotice("");
    } catch (error) { setBattleError(error instanceof Error ? error.message : "Battle unavailable."); }
  };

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

  // the newest key held wins, so changing direction feels immediate
  const down = useRef<string[]>([]);
  const release = () => { down.current = []; town.current?.press(null); town.current?.run(false); };
  const key = (e: React.KeyboardEvent, on: boolean) => {
    if (e.key === "Shift") { town.current?.run(on); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.code === "KeyT" && on && onTalk) { e.preventDefault(); release(); onTalk(); return; }
    const dir = KEYS[e.code];
    if (dir !== undefined) {
      e.preventDefault();
      if (talk || meet || slot !== null || wardrobe || battleStatus?.battle) { // arrows move between a box's buttons
        if (on && !e.repeat) { const all = [...box.current!.querySelectorAll<HTMLElement>("[data-choice]")], i = all.indexOf(document.activeElement as HTMLElement); if (all.length) all[(i + (dir === 0 || dir === 2 ? 1 : all.length - 1)) % all.length]?.focus(); }
        return;
      }
      down.current = down.current.filter((k) => k !== e.code); if (on) { down.current.unshift(e.code); setMoved(true); }
      town.current?.press(down.current.length ? KEYS[down.current[0]] : null);
    } else if (on && !e.repeat && e.target === box.current && ["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (talk) next(); else town.current?.act(); }
    else if (on && e.key === "Escape" && (talk || slot !== null || wardrobe)) { e.preventDefault(); e.stopPropagation(); if (talk) endTalk(); setSlot(null); setWardrobe(false); }
  };
  useEffect(() => { if (talk || meet || slot !== null || wardrobe || battleStatus?.battle) release(); }, [talk, meet, slot, wardrobe, battleStatus?.battle]);

  const inTown = scene === "town", open = Boolean(talk || meet || slot !== null || wardrobe || battleStatus?.battle);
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

      {inTown && (
        <>
          <div className="veil absolute inset-x-2 top-1 flex max-w-[calc(100%-16px)] flex-wrap items-center justify-start gap-x-2 gap-y-1 sm:inset-x-4 sm:max-w-[calc(100%-32px)]">
            {me && (
              <button
                type="button"
                disabled={Boolean(meet || talk)}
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
                      disabled={Boolean(meet)}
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
                {visitors.map((p) => <button key={p.id} type="button" disabled={save.team.length < 3 || Boolean(battleStatus?.battle)} onClick={() => void battleAction("invite", p.id)} title={`Challenge ${p.name} to a Pokémon battle (3 Pokémon minimum)`} aria-label={`Challenge ${p.name} to battle`} className="disabled:opacity-50"><Face n={p.face} size={24} /></button>)}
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
                    <Ball size={14} />catch <span className="opacity-65">{Math.round(captureOdds(meet.monster, save.sightings) * 100)}%</span>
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
      <Stay show={Boolean(slot !== null && inspected && !meet && !talk && !wardrobe)}>{slot !== null && inspected && !meet && !talk && !wardrobe && (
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
              <div className="mt-0.5 flex justify-end">
                <button data-choice ref={take} type="button" onClick={() => {
                  if (!town.current?.letGo(slot)) { setReleaseNotice("Return to shore before releasing a surfing partner."); return; }
                  setSlot(null); box.current?.focus({ preventScroll: true });
                }} className="pixel h-7 px-1.5 text-[12px] text-red-400 hover:text-red-300 focus-visible:underline">remove</button>
              </div>
              {releaseNotice && <p role="status" className="text-[12px] text-mute">{releaseNotice}</p>}
            </div>
          </div>
        </Box>
      )}</Stay>
      {inTown && !battleStatus?.battle && (battleError || battleNotice) && <p role="status" className="absolute bottom-14 left-3 right-3 z-20 truncate bg-bg/90 px-2 py-1 font-mono text-[11px] text-ink">{battleError || battleNotice}</p>}
      <Stay show={Boolean(inTown && battleStatus?.offer && !battleStatus?.battle)}>{inTown && battleStatus?.offer && !battleStatus?.battle && (
        <Box label="Battle challenge">
          <p className="pixel text-[14px] text-ink">{battleStatus.offer.from.name} challenges you!</p>
          <p className="text-[12px] text-mute">Bring at least three Pokémon. Your team will battle with type strengths and weaknesses.</p>
          <Choices>
            <button type="button" onClick={() => void battleAction("decline")} className={choice}>decline</button>
            <button type="button" disabled={save.team.length < 3} onClick={() => void battleAction("accept")} className={`${choice} disabled:opacity-40`}>accept →</button>
          </Choices>
        </Box>
      )}</Stay>
      {inTown && battleStatus?.battle && me && <BattlePanel battle={battleStatus.battle} meId={you} error={battleError} onChoice={(choice) => void battleAction("choose", undefined, choice)} onLeave={() => void battleAction("leave")} />}
    </div>
  );
}

function BattlePanel({ battle, meId, error, onChoice, onLeave }: { battle: Battle; meId: string; error: string; onChoice: (choice: BattleChoice) => void; onLeave: () => void }) {
  const mine = battle.a.id === meId ? battle.a : battle.b, theirs = battle.a.id === meId ? battle.b : battle.a;
  const mineMon = mine.team[mine.active], otherMon = theirs.team[theirs.active], waiting = Boolean(mine.choice);
  const health = (hp: number, max: number) => <span className="block h-1.5 w-full bg-edge"><span className="block h-full bg-ink transition-[width] duration-300" style={{ width: `${Math.round(100 * hp / max)}%` }} /></span>;
  return <div role="dialog" aria-label="Pokémon battle" className="absolute inset-0 z-30 overflow-y-auto bg-bg px-3 py-3 text-ink">
    <div className="mx-auto flex min-h-full max-w-[440px] flex-col gap-2">
      <div className="flex items-center justify-between font-mono text-[11px]"><span>trainer battle · turn {battle.turn}</span><button type="button" onClick={onLeave} className="text-red-400">{battle.winner ? "done" : "forfeit"}</button></div>
      <div className="flex items-center justify-end gap-3 border-b border-line pb-2"><div className="w-36 text-right text-[12px]"><p>{theirs.name} · {monsters[otherMon.species].name} Lv.{otherMon.level}</p>{health(otherMon.hp, otherMon.maxHp)}<span className="font-mono text-[10px]">{otherMon.hp}/{otherMon.maxHp} HP</span></div><EmeraldAnimSprite dex={monsters[otherMon.species].dex} size={66} /></div>
      <div className="flex items-center gap-3 pt-1"><EmeraldAnimSprite dex={monsters[mineMon.species].dex} size={72} /><div className="w-36 text-[12px]"><p>{monsters[mineMon.species].name} Lv.{mineMon.level}</p>{health(mineMon.hp, mineMon.maxHp)}<span className="font-mono text-[10px]">{mineMon.hp}/{mineMon.maxHp} HP</span></div></div>
      <div aria-live="polite" className="min-h-14 border-y border-line py-1 text-[12px] leading-4 text-mute">{battle.log.slice(-3).map((line, i) => <p key={`${battle.turn}-${i}`}>{line}</p>)}</div>
      {battle.winner ? <p className="pixel text-[15px]">{battle.winner === meId ? "Victory!" : "Your opponent won."}</p> : waiting ? <p className="pixel text-[13px]">Waiting for {theirs.name}…</p> : <div className="grid grid-cols-2 gap-1.5">
        {[0, 1].map((slot) => <button key={slot} type="button" onClick={() => onChoice({ kind: "move", slot: slot as 0 | 1 })} className="pixel min-h-10 border border-line px-2 text-left text-[12px] hover:bg-raise">{moveName(mineMon.species, slot)}</button>)}
        {mine.team.map((member, slot) => slot !== mine.active && member.hp > 0 && <button key={`switch-${slot}`} type="button" onClick={() => onChoice({ kind: "switch", slot })} className="pixel min-h-10 border border-line px-2 text-left text-[12px] hover:bg-raise">switch → {monsters[member.species].name}</button>)}
      </div>}
      {error && <p role="alert" className="text-[12px] text-red-400">{error}</p>}
    </div>
  </div>;
}

/** Moves the keyboard focus here, unless somebody is writing a message. */
const take = (el: HTMLElement | null) => { if (el && document.activeElement?.tagName !== "INPUT") el.focus({ preventScroll: true }); };
const choice = "pixel inline-flex h-8 items-center justify-center px-2.5 text-center text-[12.5px] [@media(pointer:coarse)]:h-10 text-soft outline-none hover:bg-ink hover:text-bg focus:bg-ink focus:text-bg";
const Choices = ({ children, left }: { children: React.ReactNode; left?: boolean }) => <div className={`mt-1 flex gap-1 ${left ? "" : "-mr-1.5 justify-end"}`}>{children}</div>;
const Box = ({ label, children, compact }: { label: string; children: React.ReactNode; compact?: boolean }) => <div role="group" aria-label={label} className={`pixel-box pop absolute bottom-3 left-1/2 w-[min(396px,calc(100%-24px))] -translate-x-1/2 px-3 ${compact ? "py-1.5" : "pb-1.5 pt-2.5"}`}>{children}</div>;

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

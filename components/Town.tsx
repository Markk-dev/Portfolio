"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat/store";
import { NAME_MAX, offered } from "@/lib/chat/sizes";
import { hurryUp } from "@/lib/calm";
import { loadTown } from "@/lib/town/dress";
import { BALLS, CATCH, RARITY, TEAM, acts, luckOf, monsters } from "@/lib/town/cast";
import { BAG, NEW, openTown, type Look, type Meet, type Save, type Town as Engine } from "@/lib/town/engine";
import type { Dir } from "@/lib/town/map";
import { festivalOn, fireworksAt, nextFestival, snowmenOn } from "@/lib/town/calendar";
import { nightAt, townTime } from "@/lib/town/clock";
import { HELLO } from "@/lib/town/walkers";
import { partnerLine, talks, type Guest, type Talk } from "@/lib/town/talk";
import type { Player } from "@/lib/town/wire";
import { useCommunity } from "./Community";
import { Ball, Beast, EmeraldAnimSprite, Face, Passerby } from "./Sprite";

const STORE = "mark.town.3", PREV_STORE = "mark.town.2", TOGETHER = 260, ALONE = 2500;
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
      return {
        balls,
        team: (Array.isArray(s.team) ? s.team : []).filter((n: unknown) => whole(n, 0, monsters.length - 1, -1) >= 0).slice(0, TEAM),
        luck: whole(s.luck, 0, 1e6, 0),
        x: whole(s.x, 0, 99, NEW.x),
        y: whole(s.y, 0, 99, NEW.y),
        first: Boolean(s.first),
        found: { day: whole(s.found?.day, 0, 1e6, 0), at: (Array.isArray(s.found?.at) ? s.found.at : []).filter((n: unknown) => whole(n, 0, 99, -1) >= 0).slice(0, 20) },
      };
    }
  } catch {}
  return null;
}

/** A small town everyone on the site shares. Walk around, meet people, and look for Pokémon in the tall grass. */
export function Town({ messages, spoken, focus, onTalk }: { messages: Message[] | null; spoken: Message | null; focus: boolean; onTalk?: () => void }) {
  const { me, you, update, setChatOpen } = useCommunity();
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), town = useRef<Engine | null>(null), who = useRef(me);
  const [save, setSave] = useState<Save>(NEW);
  const [scene, setScene] = useState<"" | "truck" | "leaving" | "town">("");
  const [talk, setTalk] = useState<{ talk: Talk; page: number } | null>(null);
  const [meet, setMeet] = useState<Meet | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [wardrobe, setWardrobe] = useState(false);
  const [petCount, setPetCount] = useState(0);
  const [people, setPeople] = useState(1);
  const [moved, setMoved] = useState(false);
  const [failed, setFailed] = useState(false);
  who.current = me;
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
    setSlot(i);
    setPetCount((c) => c + 1);
    town.current?.cheer(i);
  };
  const known = Boolean(me);

  useEffect(() => {
    if (!known) return;
    let stopped = false, timer = 0;
    const saved = load(), truck = !saved || !who.current!.name, since = Date.now(), el = canvas.current!;
    if (saved) {
      setSave(saved);
      try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch {}
    }
    hurryUp();
    loadTown().then((art) => {
      if (stopped) return;
      const t = (town.current = openTown(el, art, {
        look: townLook,
        read: chat,
        pet: openSlot,
        meet: setMeet,
        save: (s) => { setSave(s); try { localStorage.setItem(STORE, JSON.stringify(s)); } catch {} },
        scene: (s) => { setScene(s); if (s === "town") { box.current?.focus({ preventScroll: true }); setTimeout(() => { if (!stopped) chat("mark"); }, 1500); } },
      }, { name: who.current!.name || "guest", face: who.current!.face, save: saved ?? NEW, truck }));
      setScene(truck ? "truck" : "town");
      if (!truck && focus) box.current?.focus({ preventScroll: true });
      const sync = async () => {
        let others = 0;
        const m = who.current, mine = t.pack();
        if (m && mine && !document.hidden) try {
          const res = await fetch("/api/town", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitor: m.visitor, name: m.name, face: m.face, since, me: mine }) });
          if (!res.ok) throw new Error();
          const { you, players } = (await res.json()) as { you: string; players: Player[] }, rest = players.filter((p) => p.id !== you);
          if (stopped) return;
          t.hear(rest); others = rest.length; setPeople(others + 1);
        } catch { if (!stopped) { t.hear([]); setPeople(1); } }
        if (!stopped) timer = window.setTimeout(sync, mine ? (others ? TOGETHER : ALONE) : 400);
      };
      sync();
    }).catch(() => { if (!stopped) setFailed(true); });
    const size = new ResizeObserver(() => town.current?.resize()); size.observe(el);
    return () => { stopped = true; clearTimeout(timer); size.disconnect(); town.current?.stop(); town.current = null; };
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

  const endTalk = useCallback(() => { setTalk(null); town.current?.done(); box.current?.focus({ preventScroll: true }); }, []);
  const next = useCallback(() => { if (talk && talk.page < talk.talk.pages.length - 1) setTalk({ ...talk, page: talk.page + 1 }); else endTalk(); }, [talk, endTalk]);
  useEffect(() => { if (!meet) box.current?.focus({ preventScroll: true }); }, [meet === null]); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (talk || meet || slot !== null || wardrobe) { // arrows move between a box's buttons
        if (on && !e.repeat) { const all = [...box.current!.querySelectorAll<HTMLElement>("[data-choice]")], i = all.indexOf(document.activeElement as HTMLElement); if (all.length) all[(i + (dir === 0 || dir === 2 ? 1 : all.length - 1)) % all.length]?.focus(); }
        return;
      }
      down.current = down.current.filter((k) => k !== e.code); if (on) { down.current.unshift(e.code); setMoved(true); }
      town.current?.press(down.current.length ? KEYS[down.current[0]] : null);
    } else if (on && !e.repeat && e.target === box.current && ["Space", "Enter", "KeyE"].includes(e.code)) { e.preventDefault(); if (talk) next(); else town.current?.act(); }
    else if (on && e.key === "Escape" && (talk || slot !== null || wardrobe)) { e.preventDefault(); e.stopPropagation(); if (talk) endTalk(); setSlot(null); setWardrobe(false); }
  };
  useEffect(() => { if (talk || meet || slot !== null || wardrobe) release(); }, [talk, meet, slot, wardrobe]);

  const inTown = scene === "town", open = Boolean(talk || meet || slot !== null || wardrobe);
  const beast = meet ? monsters[meet.monster] : null;
  const inspected = slot !== null && save.team[slot] !== undefined ? monsters[save.team[slot]] : null;

  return (
    <div
      ref={box} tabIndex={0} role="application" aria-label="My Town, a small town to explore. Arrow keys walk, Shift runs, Space talks and acts."
      onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) release(); }}
      className="relative h-full select-none outline-none [-webkit-touch-callout:none]"
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-x-0 bottom-0 top-5 h-[calc(100%-20px)] w-full touch-none [image-rendering:pixelated]" onPointerDown={(e) => { box.current?.focus({ preventScroll: true }); if (talk) next(); else if (slot !== null) setSlot(null); else if (wardrobe) setWardrobe(false); else { town.current?.tap(e.clientX, e.clientY); setMoved(true); } }} />
      {scene === "" && <p className="absolute inset-0 grid place-items-center font-mono text-[12px] text-dim">{failed ? "The town could not load. Please try again later." : "loading the town…"}</p>}
      {scene === "truck" && <TruckForm onTry={(name, face) => { update({ face }); town.current?.become(name.trim(), face); }} onReady={(name, face) => { update({ name, face }); setScene("leaving"); town.current?.leaveTruck(name, face); }} />}

      {inTown && (
        <>
          <div className="absolute left-1/2 top-0 flex w-max max-w-full -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1">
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
            <ul className="flex items-center gap-1" aria-label="Your Pokémon party">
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
            <span className="flex items-center gap-1.5" title="Grows while you search tall grass or the water shore">
              <span className="font-mono text-[10px] text-mute">luck</span>
              <span aria-hidden className="flex gap-[2px]">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-2.5 w-1.5 ${luckOf(save.luck) * 5 > i + 0.02 ? "bg-ink" : "bg-edge"}`} />)}</span>
            </span>
          </div>
          {people > 1 && <p className="absolute right-0 top-8 px-2 font-mono text-[11px] leading-6 text-mute max-sm:top-[62px]">{people} here</p>}
          {moved && !open && <a href="/town/CREDITS.txt" target="_blank" className="absolute bottom-0 left-1/2 -translate-x-1/2 px-1.5 font-mono text-[10px] leading-5 text-mute hover:text-ink">art credits</a>}
          {!moved && !open && <p className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 font-mono text-[11px] leading-5 text-mute [@media(pointer:coarse)]:hidden">arrows to walk · shift to run · space to act{onTalk && " · t to chat"}</p>}
          {!open && <Pad press={(dir) => { if (dir !== null) setMoved(true); town.current?.press(dir); }} act={() => town.current?.act()} />}
        </>
      )}

      {talk && (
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
            <button data-choice autoFocus key={talk.page} ref={(b) => b?.focus({ preventScroll: true })} type="button" onClick={next} className={choice}>{talk.page < talk.talk.pages.length - 1 ? "next" : "close"}</button>
          </Choices>
        </Box>
      )}
      {meet && beast && (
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
                  <button data-choice ref={(b) => b?.focus({ preventScroll: true })} type="button" onClick={() => town.current?.throwBall()} className={`${choice} flex items-center gap-2`}>
                    <Ball size={14} />catch <span className="opacity-65">{Math.round(CATCH[beast.rarity] * 100)}%</span>
                  </button>
                  <button data-choice type="button" onClick={() => town.current?.leave()} className={choice}>run away</button>
                </Choices>
              )}
            </div>
          </div>
        </Box>
      )}
      {wardrobe && me && !meet && !talk && (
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
      )}
      {slot !== null && inspected && !meet && !talk && !wardrobe && (
        <Box label={inspected.name}>
          <div className="flex items-start gap-3">
            <span className="pixel-box grid size-[60px] shrink-0 place-items-center overflow-hidden bg-raise">
              <EmeraldAnimSprite dex={inspected.dex} size={58} replayKey={petCount} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="pixel flex items-center justify-between gap-2 text-[14px] leading-5 text-ink">
                <span className="flex items-center gap-1.5">
                  {inspected.name}
                  <span className="font-mono text-[10px] text-mute">Lv.{inspected.level} · {inspected.height.toFixed(1)}m</span>
                </span>
                <span className="font-mono text-[10px] text-mute">{inspected.type} · {RARITY[inspected.rarity]}</span>
              </p>
              <Typed key={`${inspected.dex}-${petCount}`} text={partnerLine(inspected, petCount)} className="mt-0.5 min-h-5 text-[12.5px] leading-[18px]" />
              <p className="text-[11.5px] leading-4 text-mute">{inspected.about}</p>
              <Choices left>
                <button
                  data-choice
                  ref={(b) => b?.focus({ preventScroll: true })}
                  type="button"
                  onClick={() => { setPetCount((c) => c + 1); town.current?.cheer(slot); }}
                  className={choice}
                >
                  pet ♥
                </button>
                <button data-choice type="button" onClick={() => { setSlot(null); box.current?.focus({ preventScroll: true }); }} className={choice}>keep</button>
                <button data-choice type="button" onClick={() => { town.current?.letGo(slot); setSlot(null); box.current?.focus({ preventScroll: true }); }} className={choice}>release</button>
              </Choices>
            </div>
          </div>
        </Box>
      )}
    </div>
  );
}

const choice = "pixel h-8 px-2.5 text-[12.5px] [@media(pointer:coarse)]:h-10 text-soft outline-none hover:bg-ink hover:text-bg focus:bg-ink focus:text-bg";
const Choices = ({ children, left }: { children: React.ReactNode; left?: boolean }) => <div className={`mt-1 flex gap-1 ${left ? "" : "-mr-1.5 justify-end"}`}>{children}</div>;
const Box = ({ label, children }: { label: string; children: React.ReactNode }) => <div role="group" aria-label={label} className="pixel-box absolute inset-x-3 bottom-3 mx-auto max-w-[396px] animate-[rise_180ms_ease-out] px-3 pb-1.5 pt-2.5">{children}</div>;

/** Text that types itself. Every letter has its place from the start, so lines never jump. */
function Typed({ text, className = "" }: { text: string; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((k) => { if (k >= text.length) clearInterval(t); return Math.min(text.length, k + 1); }), 22); return () => clearInterval(t); }, [text]);
  return <p className={`text-ink [text-wrap:wrap] ${className}`}><span className="sr-only">{text}</span><span aria-hidden>{text.slice(0, n)}<span className="opacity-0">{text.slice(n)}</span></span></p>;
}

/** In the back of the moving truck: a name and a character, before the door opens. */
function TruckForm({ onReady, onTry }: { onReady: (name: string, face: number) => void; onTry: (name: string, face: number) => void }) {
  const { me } = useCommunity();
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
    <form onSubmit={go} className="pixel-box absolute inset-x-3 bottom-2 mx-auto max-w-[432px] animate-[rise_300ms_ease-out] px-3.5 pb-2.5 pt-2.5">
      <div className="flex items-center gap-3">
        <span className="pixel-box grid size-[52px] shrink-0 place-items-end justify-center overflow-hidden bg-raise">
          <Passerby look={face} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="pixel text-[13.5px] leading-5 text-ink">Almost there! What is your name?</span>
            <span aria-live="polite" className="shrink-0 font-mono text-[10px] text-mute">{acts[face].name}</span>
          </p>
          <div className="flex items-center gap-3 border-b-2 border-ink">
            <input ref={(i) => { if (i && !i.dataset.met) { i.dataset.met = "1"; if (matchMedia("(pointer: fine)").matches) i.focus({ preventScroll: true }); } }} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} aria-label="Your name" aria-describedby="truck-error" autoComplete="nickname" enterKeyHint="go" placeholder="your name…" className="h-9 min-w-0 flex-1 bg-transparent font-mono text-[16px] text-ink outline-none placeholder:text-dim" />
            <span aria-hidden className={`font-mono text-[10px] ${name.length >= NAME_MAX ? "text-ink" : "text-dim"}`}>{name.length}/{NAME_MAX}</span>
            <button disabled={busy || !name.trim()} className="pixel h-9 text-[13px] text-ink disabled:opacity-40">get off →</button>
          </div>
        </div>
      </div>
      <p id="truck-error" role="alert" className="text-[12.5px] leading-5 text-ink empty:hidden">{error}</p>
      <div role="radiogroup" aria-label="Your character" className="mt-2 grid grid-cols-9 gap-px">
        {offered(me?.face).map((i) => (
          <button key={i} type="button" role="radio" aria-checked={face === i} aria-label={acts[i].name} title={acts[i].name} onClick={() => setFace(i)} className={`grid h-[40px] place-items-center overflow-hidden ${face === i ? "bg-line outline-2 -outline-offset-2 outline-ink" : "opacity-80 hover:bg-lift hover:opacity-100"}`}>
            <Face n={i} size={40} plain />
          </button>
        ))}
      </div>
    </form>
  );
}

/** A direction pad and an action button, for touch screens. */
function Pad({ press, act }: { press: (dir: Dir | null) => void; act: () => void }) {
  const [on, setOn] = useState<Dir | null>(null);
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
    const dir: Dir | null = Math.hypot(x, y) < 9 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 2 : 1) : y > 0 ? 0 : 3;
    if (dir !== on) { setOn(dir); press(dir); }
  };
  const end = () => { setOn(null); press(null); };
  useEffect(() => () => press(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const arm = (dir: Dir) => `absolute bg-bg/85 ${on === dir ? "bg-ink!" : ""}`;
  return (
    <div className="hidden [@media(pointer:coarse)]:block">
      <div aria-hidden className="absolute bottom-3 left-3 size-[126px] touch-none" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aim(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) aim(e); }} onPointerUp={end} onPointerCancel={end}>
        <span className={`${arm(3)} left-[42px] top-0 size-[42px]`} /><span className={`${arm(1)} left-0 top-[42px] size-[42px]`} /><span className="absolute left-[42px] top-[42px] size-[42px] bg-bg/85" /><span className={`${arm(2)} right-0 top-[42px] size-[42px]`} /><span className={`${arm(0)} bottom-0 left-[42px] size-[42px]`} />
      </div>
      <button type="button" onClick={act} aria-label="Talk or act" className="pixel absolute bottom-9 right-5 size-16 touch-manipulation rounded-full bg-bg/85 text-[20px] text-ink active:bg-ink active:text-bg">A</button>
    </div>
  );
}

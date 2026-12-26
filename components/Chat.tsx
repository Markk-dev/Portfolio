"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat/store";
import { NAME_MAX, TEXT_MAX, anyFace } from "@/lib/chat/sizes";
import { useCommunity, type View } from "./Community";
import { Icon } from "./icons";
import { Face } from "./Sprite";
import { Town } from "./Town";

const POLL = 2500, TOLD = 4000; // how often to look for messages. While the town runs it says when there is a new one, so nobody has to look
const PAUSE = 3; // seconds before the next message, the same as the server's rule
const LEAVE = 360; // the window needs this long to go away
const ago = (at: number) => { const m = Math.floor((Date.now() - at) / 60_000); return m < 1 ? "now" : m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`; };

async function send(body: object) {
  try {
    const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    return res.ok ? { ok: true as const, data } : { ok: false as const, error: String(data.error ?? "Something went wrong. Please try again."), wait: Number(data.retryAfter) || 0 };
  } catch {
    return { ok: false as const, error: "You appear to be offline. Please try again.", wait: 0 };
  }
}

export function Chat() {
  const { me, update, chatOpen, setChatOpen } = useCommunity();
  const dialog = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [choices, setChoices] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [spoken, setSpoken] = useState<Message | null>(null); // this visitor's newest message, for the town
  const [wait, setWait] = useState(0); // seconds until the next message may be sent
  const [view, setView] = useState<View>("chat"); // phones show one at a time
  const [shown, setShown] = useState<false | View>(false); // like chatOpen, but it stays until the window has gone
  const [out, setOut] = useState(false); // out of the truck and in the town
  const wide = useWide(), phone = wide === false;
  const atEnd = useRef(true), known = useRef(0), asking = useRef(false), told = useRef(-1e9), came = useRef(new Map<string, number>()), newest = useRef("");
  const inTruck = !me?.name && (wide || view === "play"); // new visitors give their name in the town's truck
  const step = me && me.name && !(naming && (wide || view === "chat")) ? "chat" : "name";

  useEffect(() => {
    const d = dialog.current!;
    if (chatOpen) {
      setShown(chatOpen);
      if (!d.open) { atEnd.current = true; setView(chatOpen); setNaming(false); d.showModal(); }
      return;
    }
    if (d.open) d.close();
    const t = setTimeout(() => setShown(false), LEAVE);
    return () => clearTimeout(t);
  }, [chatOpen]);

  // Keep the sheet anchored to the visible top. Only its available height changes
  // when the keyboard opens, so the game and form remain in the visible area.
  useEffect(() => {
    const v = window.visualViewport, d = dialog.current!;
    if (!shown || !v) return;
    let full = v.height, width = v.width;
    const fit = () => {
      if (Math.abs(v.scale - 1) > 0.01) return;
      const editing = d.contains(document.activeElement) && document.activeElement?.matches("input, textarea, [contenteditable=true]");
      if (Math.abs(v.width - width) > 40) { width = v.width; full = v.height; }
      if (!editing) full = Math.max(full, v.height);
      const keyboard = Boolean(editing && full - v.height > 120);
      d.toggleAttribute("data-keyboard", keyboard);
      d.style.setProperty("--high", `${Math.round(v.height)}px`);
      d.style.setProperty("--from", `${Math.round(v.offsetTop)}px`);
    };
    fit(); v.addEventListener("resize", fit); v.addEventListener("scroll", fit);
    d.addEventListener("focusin", fit); d.addEventListener("focusout", fit);
    return () => {
      v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit);
      d.removeEventListener("focusin", fit); d.removeEventListener("focusout", fit);
      d.removeAttribute("data-keyboard"); d.style.removeProperty("--high"); d.style.removeProperty("--from");
    };
  }, [shown]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyC") { e.preventDefault(); setChatOpen("chat"); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [setChatOpen]);

  const refresh = useCallback(async (least = known.current) => {
    if (document.hidden || asking.current) return;
    asking.current = true;
    try {
      const res = await fetch(`/api/chat?after=${least}`, { cache: "no-store", signal: AbortSignal.timeout(8000) }), data = await res.json();
      if (!res.ok) throw new Error(data.error);
      known.current = data.count;
      // what was said while the window is open comes in with a movement. What was already there does not
      for (const m of data.messages as Message[]) if (!came.current.has(m.id)) came.current.set(m.id, newest.current ? performance.now() : -1e9);
      newest.current = data.messages.at(-1)?.id ?? "none";
      setMessages(data.messages); setCount(data.count); setError((e) => (e.startsWith("The chat is") ? "" : e));
    } catch { setMessages((m) => m ?? []); setError("The chat is resting. It will be back shortly."); }
    asking.current = false;
  }, []);
  /** The town hears how many messages there are along with everyone's steps. */
  const hear = useCallback((n: number) => { told.current = performance.now(); if (n !== known.current) void refresh(n); }, [refresh]);

  useEffect(() => {
    if (!chatOpen) return;
    refresh();
    const look = () => void refresh(), timer = setInterval(() => { if (performance.now() - told.current > TOLD) look(); }, POLL);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [chatOpen, refresh]);

  // stay on the newest message unless the reader has scrolled up
  const last = messages?.at(-1)?.id, bottom = useRef("");
  useEffect(() => { if (wait > 0) { const t = setTimeout(() => { setWait(wait - 1); if (wait === 1) setError(""); }, 1000); return () => clearTimeout(t); } }, [wait]);
  useEffect(() => {
    const el = list.current;
    if (!el || !last) return;
    if (!atEnd.current) { setFresh(true); return; }
    // the list moves up to make room for a new message, instead of jumping
    const rows = el.querySelector("ol")!, foot = (li?: HTMLElement | null) => (li ? li.offsetTop + li.offsetHeight : 0), from = foot(rows.querySelector<HTMLElement>(`[data-id="${bottom.current}"]`)), by = from ? foot(rows.lastElementChild as HTMLElement) - from : 0;
    el.scrollTop = el.scrollHeight; bottom.current = last;
    if (by > 0 && by < 400 && !matchMedia("(prefers-reduced-motion: reduce)").matches) rows.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.16, 1, .3, 1)" });
  }, [last, step, chatOpen, view, wide]);

  // with a mouse the field is ready to type in. On a phone that would throw the keyboard up unasked
  useEffect(() => { if (chatOpen === "chat" && matchMedia("(pointer: fine)").matches) field.current?.focus(); }, [chatOpen, step]);

  const shuffle = () => {
    const pick = new Set<number>(me ? [me.face] : []);
    while (pick.size < 6) pick.add(anyFace());
    setChoices([...pick]);
  };
  useEffect(() => { if (chatOpen && step === "name" && !choices.length) shuffle(); });

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setError("");
    const res = await send({ name, checkOnly: true });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    update({ name: res.data.name }); setNaming(false);
  };

  const say = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || wait || !me || !text.trim()) return;
    setBusy(true); setError("");
    const res = await send({ visitor: me.visitor, name: me.name, face: me.face, text });
    setBusy(false);
    if (!res.ok) { setWait(Math.min(res.wait, 999)); return setError(res.error); }
    came.current.set(res.data.message.id, performance.now()); newest.current = res.data.message.id;
    setWait(PAUSE); setSpoken(res.data.message); atEnd.current = true; setText(""); setCount((n) => n + 1);
    setMessages((m) => [...(m ?? []).filter((x) => x.id !== res.data.message.id), res.data.message]);
  };

  const input = "h-11 min-w-0 flex-1 bg-transparent font-mono text-[16px] text-ink outline-none placeholder:text-dim";
  return (
    <dialog ref={dialog} className={`sheet ${chatOpen === "play" || shown === "play" ? "sheet-game" : ""}`} aria-label="Community chat" onClose={() => setChatOpen(false)} onClick={(e) => { if ((e.target as HTMLElement).dataset.close !== undefined) setChatOpen(false); }}>
      <div data-close className="sheet-game-content relative grid h-full grid-rows-[minmax(0,1fr)] items-center gap-9 px-4 pb-4 pt-2 lg:grid-cols-[minmax(268px,340px)_minmax(0,720px)] lg:justify-between lg:px-[clamp(24px,4vw,72px)] lg:py-6">
        <button type="button" onClick={() => setChatOpen(false)} aria-label="Close" className="absolute right-2 top-2 z-10 grid size-11 place-items-center text-mute hover:text-ink lg:right-4 lg:top-4">
          <span className="lg:hidden"><Icon name="close" size={20} /></span><span className="hidden font-mono text-[13px] lg:inline">esc</span>
        </button>
        <section aria-label="Community" className="flex h-full min-h-0 flex-col max-lg:mx-auto max-lg:w-full max-lg:max-w-[560px] lg:h-[min(480px,86dvh)]">
          <div role="group" aria-label="View" className="flex h-11 items-center gap-5 lg:hidden">
            {(["chat", "play"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`pixel h-11 text-[16px] ${view === v ? "text-ink underline decoration-1 underline-offset-[6px]" : "text-dim"}`}>{v === "play" ? "town" : v}</button>)}
          </div>
          <p className={`flex h-9 items-center gap-2 font-mono text-[12px] text-mute ${view === "play" ? "max-lg:hidden" : ""}`}><Icon name="chat" />{count} {count === 1 ? "message" : "messages"} today</p>

          {shown && phone && view === "play" && <div className="veil min-h-0 flex-1 px-1 pt-1"><Town messages={messages} spoken={spoken} focus={shown === "play"} onSaid={hear} onScene={(s) => setOut(s === "town")} /></div>}
          <div className={`veil relative min-h-0 flex-1 ${view === "play" ? "max-lg:hidden" : ""}`}>
            <div
              ref={list} tabIndex={0} role="log" aria-label="Messages from today"
              onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (atEnd.current) setFresh(false); }}
              className="absolute inset-0 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,#000_40px)] [scrollbar-width:none]"
            >
              <ol className="flex min-h-full flex-col justify-end gap-3.5 pb-2 pt-10">
                {messages?.length === 0 && !error && <li className="mono text-dim">No messages yet today. Say the first hello.</li>}
                {messages?.map((m) => (
                  <li key={m.id} data-id={m.id} className={`flex items-end gap-2.5 ${performance.now() - (came.current.get(m.id) ?? -1e9) < 1500 ? "pop pop-left" : ""}`}>
                    <Face n={m.face} size={40} />
                    <div className="min-w-0">
                      <p className="mb-1 truncate pl-1 font-mono text-[11px] leading-4 text-dim"><span className="pixel text-[12px] text-ink">{m.name}</span>{m.place && ` · ${m.place}`} · <time dateTime={new Date(m.at).toISOString()} suppressHydrationWarning>{ago(m.at)}</time></p>
                      <p className="bubble">{m.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {fresh && <button type="button" onClick={() => { const el = list.current!; el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }} className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-ink px-3 py-1.5 font-mono text-[11px] text-bg">new messages ↓</button>}
          </div>

          <div className={phone ? "pt-2" : "pt-5"}>
            {phone ? (
              // phones get one short box. In the town it appears once the visitor is out of the truck
              (view === "chat" || (out && me?.name)) && (
                <form key={view} onSubmit={step === "name" ? saveName : say} className={`rise-in flex items-center gap-2 ${view === "play" ? "town-chat-row" : ""}`}>
                  {view === "chat" && me && <button type="button" disabled={!me.name} onClick={() => { setName(me.name); setNaming((v) => !v); setError(""); }} aria-label={me.name ? `Chatting as ${me.name}. Change name` : "Your character"} className="shrink-0"><Face n={me.face} size={36} /></button>}
                  <span className={`${view === "play" ? "town-chat-field" : "pixel-box"} flex min-w-0 flex-1 items-center pl-2 pr-1`}>
                    {step === "name"
                      ? <input key="name" ref={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} aria-label="Your name" aria-describedby="chat-error" autoComplete="nickname" enterKeyHint="go" placeholder="your name…" className={input} />
                      : <input key="text" ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={TEXT_MAX} aria-label="Your message" aria-describedby="chat-error" autoComplete="off" enterKeyHint="send" placeholder="say something…" className={input} />}
                    <button disabled={busy || (step === "name" ? !name.trim() : wait > 0 || !text.trim())} className="pixel h-11 min-w-[52px] shrink-0 px-2 text-[14px] text-ink transition-opacity disabled:opacity-40">{step === "name" ? (me?.name ? "save" : "join") : wait > 0 ? `${wait}s` : "send"}</button>
                  </span>
                  {view === "play" && <RecentComment message={messages?.at(-1)} onClick={() => setView("chat")} />}
                </form>
              )
            ) : inTruck ? (
              <p className="flex items-center gap-3 leading-5 text-mute"><Face n={me?.face ?? 0} size={40} />This is you in the chat. Give your name in the truck to join.</p>
            ) : step === "name" ? (
              <form onSubmit={saveName}>
                <p className="mono flex items-center gap-4 text-dim"><span id="pick">pick a character, then a name</span><button type="button" onClick={shuffle} className="-my-3 h-11 text-mute hover:text-ink">shuffle</button></p>
                <div className="mt-3 flex flex-wrap items-center gap-2" role="radiogroup" aria-labelledby="pick">
                  {choices.map((f, i) => <button key={f} type="button" role="radio" aria-checked={me?.face === f} aria-label={`Character ${i + 1}`} onClick={() => update({ face: f })} className={`rounded-full transition-[opacity,scale] duration-200 hover:scale-110 hover:opacity-100 ${me?.face === f ? "outline-2 outline-offset-2 outline-ink" : "opacity-60"}`}><Face n={f} size={40} /></button>)}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <input ref={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} aria-label="Your name" aria-describedby="chat-error" autoComplete="nickname" placeholder="your name…" className={input} />
                  <button disabled={busy || !name.trim()} className="pixel h-11 text-[14px] text-ink transition-opacity disabled:opacity-40">join ↵</button>
                </div>
              </form>
            ) : (
              <form onSubmit={say}>
                <p className="mono flex items-center gap-2 text-dim"><Face n={me!.face} size={28} />you are <button type="button" onClick={() => { setName(me!.name); setNaming(true); setError(""); }} aria-label={`Chatting as ${me!.name}. Change name or character`} className="pixel text-[14px] text-ink underline-offset-4 hover:underline">{me!.name}</button></p>
                <div className="mt-1 flex items-center gap-3">
                  <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={TEXT_MAX} aria-label="Your message" aria-describedby="chat-error" autoComplete="off" enterKeyHint="send" placeholder="say something…" className={input} />
                  <button disabled={busy || wait > 0 || !text.trim()} className="pixel h-11 min-w-[58px] text-right text-[14px] text-ink transition-opacity disabled:opacity-40">{wait > 0 ? `${wait}s` : "send ↵"}</button>
                </div>
              </form>
            )}
            <p id="chat-error" role="alert" className={`text-[13px] leading-5 text-ink ${phone ? "empty:hidden" : "min-h-5"}`}>{error}</p>
          </div>
        </section>

        {shown && wide && <aside aria-label="Town" className="sheet-town-panel veil flex h-[min(580px,90dvh)] min-h-0 flex-col">
          <div className="min-h-0 flex-1"><Town messages={messages} spoken={spoken} focus={shown === "play"} onSaid={hear} onScene={(s) => setOut(s === "town")} onTalk={() => field.current?.focus()} /></div>
        </aside>}
      </div>
    </dialog>
  );
}

/** True once the chat and the town fit side by side. Only one copy of the town ever runs. */
function useWide() {
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => { const q = matchMedia("(min-width: 58rem)"), set = () => setWide(q.matches); set(); q.addEventListener("change", set); return () => q.removeEventListener("change", set); }, []);
  return wide;
}

function RecentComment({ message, onClick }: { message?: Message; onClick?: () => void }) {
  const content = <><span className="block truncate font-mono text-[10px] text-dim">{message?.name ?? "recent chat"}</span><span className="block truncate text-[12px] text-mute">{message?.text ?? "No comments yet"}</span></>;
  const cls = "min-w-0 flex-1 px-2 text-left";
  return onClick ? <button type="button" onClick={onClick} aria-label="Open recent comments" className={cls}>{content}</button> : <div aria-label="Recent comment" className={cls}>{content}</div>;
}

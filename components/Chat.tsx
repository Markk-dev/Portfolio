"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/chat/store";
import { NAME_MAX, TEXT_MAX, anyFace } from "@/lib/chat/sizes";
import { useCommunity, type View } from "./Community";
import { Icon } from "./icons";
import { Face } from "./Sprite";
import { Town } from "./Town";

const POLL = 4000, PAUSE = 3; // seconds before the next message, the same as the server's rule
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
  const wide = useWide();
  const atEnd = useRef(true);
  const inTruck = !me?.name && (wide || view === "play"); // new visitors give their name in the town's truck
  const step = me && me.name && !naming ? "chat" : "name";

  useEffect(() => {
    const d = dialog.current!;
    if (chatOpen && !d.open) { atEnd.current = true; setView(chatOpen); d.showModal(); }
    if (!chatOpen && d.open) d.close();
  }, [chatOpen]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyC") { e.preventDefault(); setChatOpen("chat"); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [setChatOpen]);

  const refresh = useCallback(async () => {
    if (document.hidden) return;
    try {
      const res = await fetch("/api/chat", { cache: "no-store" }), data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages(data.messages); setCount(data.count); setError((e) => (e.startsWith("The chat is") ? "" : e));
    } catch { setMessages((m) => m ?? []); setError("The chat is resting. It will be back shortly."); }
  }, []);

  useEffect(() => {
    if (!chatOpen) return;
    refresh();
    const timer = setInterval(refresh, POLL);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [chatOpen, refresh]);

  // stay on the newest message unless the reader has scrolled up
  const last = messages?.at(-1)?.id;
  useEffect(() => { if (wait > 0) { const t = setTimeout(() => { setWait(wait - 1); if (wait === 1) setError(""); }, 1000); return () => clearTimeout(t); } }, [wait]);
  useEffect(() => {
    const el = list.current;
    if (!el || !last) return;
    if (atEnd.current) el.scrollTop = el.scrollHeight; else setFresh(true);
  }, [last, step, chatOpen, view, wide]);

  useEffect(() => { if (chatOpen === "chat") field.current?.focus(); }, [chatOpen, step]);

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
    setWait(PAUSE); setSpoken(res.data.message); atEnd.current = true; setText(""); setCount((n) => n + 1);
    setMessages((m) => [...(m ?? []).filter((x) => x.id !== res.data.message.id), res.data.message]);
  };

  const input = "h-11 min-w-0 flex-1 bg-transparent font-mono text-[16px] text-ink outline-none placeholder:text-dim";
  return (
    <dialog ref={dialog} className="sheet" aria-label="Community chat" onClose={() => setChatOpen(false)} onClick={(e) => { if ((e.target as HTMLElement).dataset.close !== undefined) setChatOpen(false); }}>
      <button type="button" onClick={() => setChatOpen(false)} aria-label="Close" className="absolute right-2 top-2 z-10 grid size-11 place-items-center text-mute hover:text-ink lg:right-4 lg:top-4"><Icon name="close" size={20} /></button>

      <div data-close className="grid h-full grid-rows-[minmax(0,1fr)] items-center gap-9 px-4 pb-4 pt-2 lg:grid-cols-[minmax(268px,340px)_minmax(0,720px)] lg:justify-between lg:px-[clamp(24px,4vw,72px)] lg:py-6">
        <section aria-label="Community" className="flex h-full min-h-0 flex-col max-lg:mx-auto max-lg:w-full max-lg:max-w-[560px] lg:h-[min(480px,86dvh)]">
          <div role="group" aria-label="View" className="flex h-11 items-center gap-5 lg:hidden">
            {(["chat", "play"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`pixel h-11 text-[16px] ${view === v ? "text-ink underline decoration-1 underline-offset-[6px]" : "text-dim"}`}>{v === "play" ? "town" : v}</button>)}
          </div>
          <p className={`flex h-9 items-center gap-2 font-mono text-[12px] text-mute ${view === "play" ? "max-lg:hidden" : ""}`}><Icon name="chat" />{count} {count === 1 ? "message" : "messages"} today</p>

          {chatOpen && wide === false && view === "play" && <div className="min-h-0 flex-1 pt-1"><Town messages={messages} spoken={spoken} focus={chatOpen === "play"} /></div>}
          <div className={`relative min-h-0 flex-1 ${view === "play" ? "max-lg:hidden" : ""}`}>
            <div
              ref={list} tabIndex={0} role="log" aria-label="Messages from today"
              onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (atEnd.current) setFresh(false); }}
              className="absolute inset-0 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,#000_40px)] [scrollbar-width:none]"
            >
              <ol className="flex min-h-full flex-col justify-end gap-3.5 pb-2 pt-10">
                {messages?.length === 0 && !error && <li className="mono text-dim">No messages yet today. Say the first hello.</li>}
                {messages?.map((m) => (
                  <li key={m.id} className="flex items-end gap-2.5">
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

          <div className={`pt-5 ${view === "play" ? "max-lg:pt-1" : ""}`}>
            {inTruck ? (
              <p className={`flex items-center gap-3 leading-5 text-mute ${view === "play" ? "max-lg:hidden" : ""}`}><Face n={me?.face ?? 0} size={40} />This is you in the chat. Give your name in the truck to join.</p>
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
            <p id="chat-error" role="alert" className="min-h-5 text-[13px] leading-5 text-ink">{error}</p>
          </div>
        </section>

        {chatOpen && wide && <aside aria-label="Town" className="h-[min(580px,90dvh)]"><Town messages={messages} spoken={spoken} focus={chatOpen === "play"} onTalk={() => field.current?.focus()} /></aside>}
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

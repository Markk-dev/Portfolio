"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { site } from "@/lib/site";
import { useCommunity } from "./Community";
import { useTravel } from "./Glide";
import { Icon, Logo, type IconName } from "./icons";
import { Face } from "./Sprite";
import { Theme } from "./Theme";
import { startTour } from "./Tour";

const nav: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/projects", label: "Projects", icon: "projects" },
  { href: "/experience", label: "Experience", icon: "experience" },
  { href: "/achievements", label: "Achievements", icon: "achievements" },
  { href: "/testimonials", label: "Testimonials", icon: "testimonials" },
];
const row = "pixel flex w-full items-center gap-2.5 py-[5px] text-left text-[14px] leading-5 transition-colors hover:text-ink max-lg:gap-3.5 max-lg:py-3 max-lg:text-[17px]";

export function Rail() {
  const path = usePathname(), travel = useTravel();
  const [open, setOpen] = useState(false);
  const { online, faces, setChatOpen } = useCommunity();
  const button = useRef<HTMLButtonElement>(null), menu = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [path]);
  // on a phone the menu covers the whole screen. The page behind it stays still, and can't be reached with the keyboard
  useEffect(() => {
    if (!open) return;
    const page = document.getElementById("main"), wide = matchMedia("(width >= 58rem)"), shut = () => setOpen(false), key = (e: KeyboardEvent) => { if (e.key === "Escape") { shut(); button.current?.focus(); } };
    if (page) page.inert = true;
    addEventListener("keydown", key); wide.addEventListener("change", shut);
    return () => { if (page) page.inert = false; removeEventListener("keydown", key); wide.removeEventListener("change", shut); };
  }, [open]);
  /** Whatever is picked in the phone menu waits until the dots have closed it. Only then does the page move. */
  const leave = (then: () => void) => {
    if (!open) return then();
    flushSync(() => setOpen(false));
    const closing = menu.current?.getAnimations() ?? [];
    void Promise.allSettled(closing.map((a) => a.finished)).then((all) => { if (all.every((a) => a.status === "fulfilled")) then(); }); // opened again on the way: stay here
  };
  const go = (href: string) => (e: React.MouseEvent) => { if (!open || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); leave(() => travel(href)); };

  const links = (
    <div className="text-mute">
      <ul>
        {nav.map(({ href, label, icon }) => (
          <li key={href}><Link href={href} onClick={go(href)} aria-current={path === href ? "page" : undefined} className={`${row} ${path === href ? "text-ink" : ""}`}><Icon name={icon} />{label}</Link></li>
        ))}
        <li><button type="button" onClick={() => leave(() => setChatOpen("play"))} className={row}><Icon name="play" />Visit my lobby</button></li>
      </ul>
      <div className="rule my-3 max-lg:my-2.5 max-lg:invisible" />
      <ul>
        <li><Link href="/experience#stack" onClick={go("/experience#stack")} className={row}>Stack</Link></li>
        <li><Link href="/#github" onClick={go("/#github")} className={row}>GitHub activity</Link></li>
        <li><a href={site.resume} target="_blank" rel="noopener" className={row}>Resume ↗</a></li>
      </ul>
    </div>
  );
  const viewing = online > 0 && <><b className="font-normal text-ink">{online}</b> {online === 1 ? "person" : "people"} viewing now</>;

  return (
    <header className="sticky top-0 z-30 -mx-5 border-b border-line bg-bg px-5 lg:mx-0 lg:h-dvh lg:self-start lg:border-0 lg:bg-transparent lg:px-0">
      <div className="relative z-10 flex h-[52px] items-center justify-between lg:hidden">
        <Link href="/" aria-label="Mark Vincent Madrid, home" onClick={go("/")} data-travels={open || undefined} className="text-ink"><Logo size={24} /></Link>
        <div className="-mr-3 flex items-center">
          <button type="button" data-tour="chat" onClick={() => setChatOpen("chat")} aria-label="Open community chat" className={`grid size-11 place-items-center text-mute transition-[color,opacity,visibility] duration-300 hover:text-ink ${open ? "invisible opacity-0" : ""}`}><Icon name="chat" size={18} /></button>
          <button ref={button} type="button" data-tour="nav" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} className="grid size-11 place-items-center text-ink"><Icon name={open ? "close" : "menu"} size={20} /></button>
        </div>
      </div>
      <nav ref={menu} id="menu" data-travels={open || undefined} aria-label="Menu" className={`menu fixed inset-0 bg-bg pt-[52px] lg:hidden ${open ? "is-open" : ""}`}>
        <div className="flex h-full flex-col overflow-y-auto overscroll-contain border-t border-line px-5 pb-6 pt-4">
          {links}
          <div className="mt-auto pt-3">
            <button type="button" onClick={() => leave(startTour)} className="pixel h-11 text-[14px] text-dim hover:text-ink">Quick tour</button>
            <div className="mb-4 mt-1 h-px bg-line" />
            <div className="flex items-end justify-between">
              <div>
                <div className="flex h-[30px] items-center" aria-hidden>{faces.slice(0, 5).map((f, i) => <Face key={i} n={f} size={28} className="-mr-2 ring-2 ring-bg" />)}</div>
                <p className="pixel mt-2 h-4 text-[13px] leading-4 text-dim">{viewing}</p>
              </div>
              <Theme />
            </div>
            <button type="button" onClick={() => leave(() => setChatOpen("chat"))} className="pixel mt-2 flex h-11 items-center gap-3 text-[15px] text-mute hover:text-ink"><Icon name="chat" />community chat</button>
          </div>
        </div>
      </nav>

      <div className="hidden h-full flex-col overflow-y-auto pb-8 pt-7 [scrollbar-width:none] lg:flex">
        <Link href="/" aria-label="Mark Vincent Madrid, home" className="self-start text-ink"><Logo /></Link>
        <nav aria-label="Main" className="mt-7" data-tour="nav">{links}</nav>

        <div className="mt-auto pt-8">
          <button type="button" onClick={startTour} className="flex items-center gap-2 text-[12px] text-dim transition-colors hover:text-ink">Quick tour <span className="flex items-center gap-1"><kbd className="kbd">Alt</kbd><span className="text-[9px]">+</span><kbd className="kbd">T</kbd></span></button>
          <button type="button" onClick={() => setChatOpen("chat")} className="mt-2 flex items-center gap-2 text-[12px] text-dim transition-colors hover:text-ink">Say hello <span className="flex items-center gap-1"><kbd className="kbd">Alt</kbd><span className="text-[9px]">+</span><kbd className="kbd">C</kbd></span></button>
          <div className="rule my-4" />
          <div data-tour="chat">
            <div className="flex h-[30px] items-center pl-0.5" aria-hidden>{faces.slice(0, 5).map((f, i) => <Face key={i} n={f} size={28} className="-mr-2 ring-2 ring-bg" />)}</div>
            <p className="pixel mt-2 h-4 text-[12px] leading-4 text-dim" aria-live="polite">{viewing}</p>
            <button type="button" onClick={() => setChatOpen("chat")} className="pixel mt-2 flex items-center gap-2.5 text-[14px] text-mute transition-colors hover:text-ink"><Icon name="chat" />community chat</button>
          </div>
          <div className="rule my-4" />
          <Theme />
          <p className="mt-4 text-[12px] leading-[19px] text-dim">For work and collaborations, reach me at</p>
          <a href={`mailto:${site.email}`} className="mt-1 block font-mono text-[11px] leading-5 tracking-[-0.04em] text-ink hover:underline">{site.email}</a>
        </div>
      </div>
    </header>
  );
}

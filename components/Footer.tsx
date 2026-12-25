import Link from "next/link";
import { site, socials } from "@/lib/site";
import { CopyEmail, LocalTime } from "./FooterBits";
import { Santa } from "./Santa";
import { Stage } from "./Stage";

const names: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn", instagram: "Instagram", facebook: "Facebook" };
const quiet = "opacity-65 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-bg";

/** One low panel in the opposite colour of the page, with Mark standing on its edge, where the people of his town play out small scenes. */
export function Footer() {
  return (
    <footer className="relative mb-6 mt-24">
      <Santa className="-top-16 h-[118px]" />
      <Stage />
      <div className="relative overflow-hidden rounded-[18px] bg-ink text-bg">
        {/* the panel dissolves into dots towards the top right */}
        <div aria-hidden className="absolute inset-0 bg-bg opacity-25 [mask-composite:intersect] [mask-image:radial-gradient(circle,#000_1px,transparent_1.35px),radial-gradient(70%_130%_at_100%_0%,#000,transparent_65%)] [mask-size:6px_6px,100%_100%]" />
        <div className="relative px-5 pb-4 pt-6 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <h2 className="pixel text-[25px] leading-8 text-bg!">Have a project in mind?</h2>
            <div className="flex items-center gap-2">
              <a data-tour="email" href={`mailto:${site.email}`} className="pixel flex h-10 items-center gap-2 rounded-full bg-bg px-4.5 text-[13px] text-ink transition-opacity hover:opacity-85 focus-visible:outline-bg">Email me <span aria-hidden>↗</span></a>
              <CopyEmail />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-bg/20 pt-3.5 text-[13px] leading-5">
            <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5 sm:gap-x-4.5">
              {socials.map((s) => <li key={s.label}><a href={s.href} target="_blank" rel="noopener" className={quiet}>{names[s.label] ?? s.label}</a></li>)}
              <li><a href={site.resume} target="_blank" rel="noopener" className={quiet}>Resume</a></li>
            </ul>
            <Link href="#top" className={quiet}>Back to top <span aria-hidden>↑</span></Link>
          </div>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap justify-between gap-x-4 px-1 font-mono text-[11px] leading-5 text-dim"><span>© {new Date().getFullYear()} {site.name}</span><LocalTime /></p>
    </footer>
  );
}

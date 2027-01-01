import type { Metadata } from "next";
import Image from "next/image";
import { AwardBadge } from "@/components/AwardBadge";
import { Footer } from "@/components/Footer";
import { PageIntro } from "@/components/Section";
import { projects } from "@/lib/site";

export const metadata: Metadata = { title: "Projects", description: "Projects by Mark Vincent Madrid: Musubi, Easecan, CastTalk, BrewCode, Hyver, Temet and Solaris." };

const MOCKUP_VERSION = "15";
const WIDE_MOCKUPS = new Set(["casttalk", "solaris"]);

export default function Projects() {
  return (
    <>
      <PageIntro title="projects">Platforms I have designed, built or led.</PageIntro>
      <ul className="border-t border-line">
        {projects.map((p, i) => {
          const mockup = `/mockups/${p.id}.webp?v=${MOCKUP_VERSION}`;
          const wide = WIDE_MOCKUPS.has(p.id);
          return (
            <li key={p.id} id={p.id} className="group relative scroll-mt-16 overflow-hidden border-b border-line lg:scroll-mt-0">
              {/* Keep the device beside the description with balanced scale across all 7 projects. */}
              <div
                aria-hidden
                className={`pointer-events-none absolute right-0 transition-transform duration-300 ease-out group-hover:translate-x-1 ${wide ? "bottom-[5%] top-0 w-[51%] sm:bottom-0 sm:top-[3%] sm:w-[48%]" : "bottom-[5%] top-[8%] w-[46%] sm:bottom-0 sm:top-[15%] sm:w-[41%]"}`}
              >
                <span className="absolute inset-y-0 right-0 w-full opacity-85 transition-opacity duration-[380ms] ease-in-out [mask-image:linear-gradient(to_bottom,#000_68%,transparent_100%)] group-hover:opacity-100">
                  <span className="dither absolute! inset-0" style={{ mask: `url(${mockup}) right bottom / contain no-repeat` }}>
                    <Image src={mockup} alt="" fill unoptimized sizes={wide ? "(max-width: 640px) 51vw, 390px" : "(max-width: 640px) 46vw, 330px"} priority={i < 2} className="photo object-contain object-right-bottom" />
                  </span>
                </span>
              </div>
              <div className={`relative flex min-h-[250px] flex-col items-start py-7 sm:w-[54%] ${wide ? "w-[49%]" : "w-[52%]"}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                  <img src={`/icons/${p.id}.png`} alt="" width={60} height={60} loading={i < 2 ? undefined : "lazy"} />
                  {p.award && <AwardBadge title={p.award.title} subtitle={p.award.subtitle} />}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <h2 className="pixel text-[25px] leading-8">{p.name}</h2>
                  {p.badges.map((b) => (
                    <span key={b.label} className={`pill ${b.solid ? "pill-solid" : ""}`}>{b.label}</span>
                  ))}
                </div>
                <p className="mt-1.5 text-mute">{p.line}</p>
                <p className="mt-3 font-mono text-[11px] leading-5 text-dim">{p.stack.join(" · ")}</p>
                {p.url && <a href={p.url} target="_blank" rel="noopener" aria-label={`Visit ${p.name}`} className="link caps mt-4 text-[11px]!">Visit site <i>↗</i></a>}
              </div>
            </li>
          );
        })}
      </ul>
      <Footer />
    </>
  );
}

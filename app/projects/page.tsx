import type { Metadata } from "next";
import Image from "next/image";
import { Footer } from "@/components/Footer";
import { PageIntro } from "@/components/Section";
import { projects } from "@/lib/site";

export const metadata: Metadata = { title: "Projects", description: "Web platforms by Mark Vincent Madrid: Easecan, CastTalk, BrewCode, Hyver, Temet and Solaris." };

export default function Projects() {
  return (
    <>
      <PageIntro title="projects">Platforms I have designed, built or led.</PageIntro>
      <ul className="border-t border-line">
        {projects.map((p, i) => (
          <li key={p.id} id={p.id} className="group relative scroll-mt-16 overflow-hidden border-b border-line lg:scroll-mt-0">
            {/* the device floats on the page itself and fades out to the right */}
            <div aria-hidden className="pointer-events-none relative -mr-10 ml-auto h-52 w-[88%] transition-[translate,opacity] duration-500 ease-out group-hover:-translate-x-2 sm:absolute sm:inset-y-0 sm:right-0 sm:mr-0 sm:h-auto sm:w-[330px]">
              <span className="absolute inset-0 top-6 opacity-85 transition-opacity duration-500 [mask-composite:intersect] [mask-image:linear-gradient(90deg,#000_35%,transparent_96%),linear-gradient(#000_55%,transparent_88%)] group-hover:opacity-100">
                <Image src={`/mockups/${p.id}.webp`} alt="" fill sizes="(max-width: 640px) 90vw, 380px" priority={i < 2} className="object-contain object-left-top" />
                <span className="dither absolute! inset-0" style={{ mask: `url(/mockups/${p.id}.webp) left top / contain no-repeat` }} />
              </span>
            </div>
            <div className="relative flex min-h-[250px] flex-col items-start py-7 max-sm:min-h-0 max-sm:pt-2 sm:w-[300px]">
              <img src={`/icons/${p.id}.png`} alt="" width={60} height={60} loading={i < 2 ? undefined : "lazy"} />
              <div className="mt-4 flex items-center gap-2.5"><h2 className="pixel text-[25px] leading-8">{p.name}</h2><span className={`pill ${i === 0 ? "pill-solid" : ""}`}>{p.tags[0]}</span></div>
              <p className="mt-1.5 text-mute">{p.line}</p>
              <p className="mt-3 font-mono text-[11px] leading-5 text-dim">{p.stack.join(" · ")}</p>
              {p.url && <a href={p.url} target="_blank" rel="noopener" aria-label={`Visit ${p.name}`} className="link caps mt-4 text-[11px]!">Visit site <i>↗</i></a>}
            </div>
          </li>
        ))}
      </ul>
      <Footer />
    </>
  );
}

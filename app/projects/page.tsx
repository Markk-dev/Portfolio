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
            {/* Keep the device beside the description at every screen size. */}
            <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[43%] transition-transform duration-500 ease-out group-hover:translate-x-1 sm:w-[42%]">
              <span className="absolute inset-y-0 right-0 w-full opacity-85 [mask-image:linear-gradient(to_bottom,#000_65%,transparent_100%)] group-hover:opacity-100">
                <Image src={`/mockups/${p.id}.webp`} alt="" fill sizes="(max-width: 640px) 43vw, 380px" priority={i < 2} className="object-contain object-right-bottom" />
                <span className="dither absolute! inset-0" style={{ mask: `url(/mockups/${p.id}.webp) right bottom / contain no-repeat` }} />
              </span>
            </div>
            <div className="relative flex min-h-[250px] w-[60%] flex-col items-start py-7 sm:w-[55%]">
              <img src={`/icons/${p.id}.png`} alt="" width={60} height={60} loading={i < 2 ? undefined : "lazy"} />
              <div className="mt-4 flex flex-wrap items-center gap-2.5"><h2 className="pixel text-[25px] leading-8">{p.name}</h2><span className={`pill ${i === 0 ? "pill-solid" : ""}`}>{p.tags[0]}</span></div>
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

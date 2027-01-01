import Image from "next/image";
import Link from "next/link";
import { Fan } from "@/components/Fan";
import { Footer } from "@/components/Footer";
import { GitHubGraph } from "@/components/GitHubGraph";
import { HeroMap } from "@/components/HeroMap";
import { Icon, type IconName } from "@/components/icons";
import { Photos } from "@/components/Photos";
import { Section } from "@/components/Section";
import { Santa } from "@/components/Santa";
import { TownPreview } from "@/components/TownPreview";
import { achievements, headlineStack, jobs, projects, site, socials } from "@/lib/site";

export const revalidate = 21600;

const places: { icon: IconName; name: string; role: string }[] = [
  { icon: "school", name: "St. Anne College", role: "Admin asst · Developer" },
  { icon: "code", name: "Nyvora IT Solutions", role: "Lead dev · Intern" },
  { icon: "achievements", name: "SACLI Summit", role: "2nd place · 2026" },
];
const stats = [
  { value: "6+", label: "Projects", href: "/projects" },
  { value: "3+ yrs", label: "Building", href: "/experience" },
  { value: "2", unit: "x", label: "Hackathons", href: "/achievements" },
];
/** The ways to reach Mark next to his portrait. */
const contact = [...socials.slice(0, 2), { label: "email", href: `mailto:${site.email}` }, { label: "resume", href: site.resume }];
const columns = "sm:grid sm:grid-cols-3";

/** Set this to true to bring the red curtain back behind the portrait. */
const CURTAIN = false;
/** The portrait, sharp on every screen. Raise the version when the picture changes, so that nobody keeps seeing the old one. */
const portrait = (size = "") => `/portrait${CURTAIN ? "-curtain" : ""}${size}.webp?v=12`;

export default function Home() {
  return (
    <>
      <HeroMap />
      <div className="relative">
        <Santa className="top-0 h-[190px] lg:h-[236px]" />
        <section className="grid pt-[30px] sm:grid-cols-[304px_minmax(0,1fr)] sm:gap-6 sm:pb-11 lg:pt-[106px]">
          <div data-tour="intro" className="min-w-0">
            <img src={portrait()} srcSet={`${portrait()} 1x, ${["1.25x", "1.5x", "2x", "3x"].map((x) => `${portrait(`@${x}`)} ${x}`).join(", ")}`} alt="Mark Vincent Madrid" width={304} height={317} fetchPriority="high" className="mx-auto -mb-[13px] block h-auto max-w-full" />
          </div>
          <div data-words className="@container relative flex flex-col pb-10 pt-3 sm:pb-0 sm:pt-[5px]">
            {/* always on one line: as large as the column allows */}
            <h1 className="pixel whitespace-nowrap text-[min(38px,9.9cqw)] leading-[1.06]">Mark Vincent Madrid</h1>
            <p className="mt-3 leading-[26px] sm:text-[13.5px]">I am a full-stack developer from Quezon, Philippines. I build web platforms for schools and businesses.</p>
            <p className="mt-2.5 leading-[26px] sm:text-[13.5px]">I work at St. Anne College Lucena, Inc. as an Administrative Assistant and the sole developer for our cluster.</p>
            <ul data-tour="links" className="pixel mt-6 flex flex-wrap gap-x-[min(20px,4cqw)] gap-y-1 text-[14px] sm:mt-auto">{contact.map((c) => <li key={c.label}><a href={c.href} {...(!c.href.startsWith("mailto:") && { target: "_blank", rel: "noopener" })} className="link">{c.label} <i>↗</i></a></li>)}</ul>
          </div>
        </section>
      </div>

      <ul aria-label="Affiliations" className={`border-t border-line max-sm:space-y-4 max-sm:py-5 ${columns}`}>
        {places.map((p, i) => (
          <li key={p.name} className="sm:py-5">
            <div className={`flex h-8 items-center gap-3 ${i ? "sm:border-l sm:border-line sm:pl-5" : ""}`}>
              <Icon name={p.icon} size={20} className="text-ink" />
              <p><span className="pixel block text-[14px] leading-[18px] text-ink">{p.name}</span><span className="caps block text-dim">{p.role}</span></p>
            </div>
          </li>
        ))}
      </ul>
      <ul aria-label="In numbers" className="grid grid-cols-3 border-t border-line">
        {stats.map((s, i) => (
          <li key={s.label} className={i ? "border-l border-line" : ""}>
            <Link href={s.href} className={`group block pb-7 pt-5 ${i ? "pl-3 sm:pl-5" : ""}`}>
              <span className="pixel block text-[28px] leading-8 text-ink">{s.value}{s.unit && <span className="text-dim">{s.unit}</span>}<span aria-hidden className="ml-1.5 inline-block align-top font-mono text-[10px] leading-4 text-dim transition-[translate,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink">↗</span></span>
              <span className="mt-1 block font-mono text-[10px] uppercase leading-4 tracking-[.05em] text-mute sm:text-[11px]">{s.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div aria-hidden className="dots h-[26px] opacity-80 [mask-image:linear-gradient(90deg,transparent,#000_30%_70%,transparent)]" />

      <section aria-labelledby="featured" className="mt-14">
        <Link href="/achievements#summit" className="group flex items-center gap-5 max-sm:flex-col max-sm:items-start sm:gap-7">
          <span className="dither w-full rounded-xl sm:w-[280px] sm:shrink-0"><Image src="/gallery/summit.webp" alt="Mark holding the Best Research Presenter certificate with the panel" width={1600} height={902} sizes="(max-width: 640px) 95vw, 280px" className="photo h-auto w-full rounded-xl" /></span>
          <div className="min-w-0">
            <p className="flex items-center gap-2"><span className="pill">Award</span><span className="caps text-dim">May 2026</span></p>
            <h2 id="featured" className="pixel mt-2.5 text-[21px] leading-7">Best Research Presenter</h2>
            <p className="text-mute">Temet, my capstone, placed 2nd at the SACLI Research Summit 2026.</p>
            <p className="link mt-1.5 font-mono text-[11px] leading-5">See the photos <i>→</i></p>
          </div>
        </Link>
      </section>

      <Section n="01" title="projects" more={{ href: "/projects", label: "All projects" }}>
        <Fan cards={projects.slice(0, 3)} />
      </Section>

      <Section n="02" title="experience" more={{ href: "/experience", label: "Full history" }}>
        <ol data-tour="experience" className="border-y border-line">
          {jobs.map((job) => (
            <li key={job.place} className="border-line not-last:border-b">
              <Link href="/experience" className="group grid grid-cols-[52px_minmax(0,1fr)] items-baseline gap-x-4 py-2.5 sm:grid-cols-[90px_minmax(0,1fr)_auto]">
                <span className="font-mono text-[11px] text-dim">{job.year}</span>
                <span className="pixel text-[15px] leading-6 text-ink">{job.role}</span>
                <span className="text-[13px] text-mute transition-colors group-hover:text-ink max-sm:col-start-2">{job.place}</span>
              </Link>
            </li>
          ))}
        </ol>
        <ul aria-label="Stack" className="mt-7 flex flex-wrap gap-1.5">{headlineStack.map((s) => <li key={s} className="chip">{s}</li>)}<li><Link href="/experience#stack" className="chip block border-dashed text-dim! hover:text-ink!">+ more</Link></li></ul>
      </Section>

      <Section n="03" title="achievements" more={{ href: "/achievements", label: "View all" }}><div data-tour="achievements"><Photos items={achievements.slice(1, 4)} /></div></Section>
      <Section n="04" title="my lobby"><TownPreview /></Section>
      <Section n="05" title="github" id="github" more={{ href: `https://github.com/${site.github}`, label: `@${site.github}`, out: true }}><GitHubGraph /></Section>
      <Footer />
    </>
  );
}

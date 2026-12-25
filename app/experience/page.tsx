import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { PageIntro } from "@/components/Section";
import { education, jobs, site, stack } from "@/lib/site";

export const metadata: Metadata = { title: "Experience", description: "Work history, education and technical stack of Mark Vincent Madrid." };

const entries = [...jobs, { period: education.period, role: education.degree, place: education.place, mark: education.mark, line: "", stack: [] as string[] }];

export default function Experience() {
  return (
    <>
      <PageIntro title="experience">From interface design to building the systems my college runs on.</PageIntro>
      <ol>
        {entries.map((job, i) => (
          <li key={job.role} className="relative grid grid-cols-[48px_minmax(0,1fr)] gap-5 pb-10">
            {/* a solid line for the current job, dashed for everything before it */}
            {i < entries.length - 1 && <span aria-hidden className={`absolute bottom-0 left-[23px] top-12 border-l-2 ${i ? "border-dashed border-edge" : "border-solid border-ink"}`} />}
            <span aria-hidden className={`pixel card relative grid size-12 place-items-center rounded-xl text-[15px] ${i ? "text-mute" : "text-ink"}`}>{job.mark}</span>
            <div className="pt-0.5">
              <h2 className="pixel text-[18px] leading-6">{job.role}</h2>
              <p className="text-[13px] leading-5 text-mute">{job.place}</p>
              <p className="caps mt-1.5 text-dim">{job.period}</p>
              {job.line && <p className="mt-3">{job.line}</p>}
              {job.stack.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{job.stack.map((s) => <li key={s} className="chip px-2! py-0.5! text-[11px]!">{s}</li>)}</ul>}
            </div>
          </li>
        ))}
      </ol>
      <section id="stack" className="scroll-mt-16 pt-10">
        <h2 className="pixel text-[24px] leading-8">stack</h2>
        <dl className="mt-5 border-t border-line">
          {stack.map((s) => <div key={s.group} className="grid gap-x-6 gap-y-2 border-b border-line py-3.5 sm:grid-cols-[130px_minmax(0,1fr)]"><dt className="font-mono text-[12px] leading-7 text-dim">{s.group}</dt><dd><ul className="flex flex-wrap gap-1.5">{s.items.map((x) => <li key={x} className="chip">{x}</li>)}</ul></dd></div>)}
        </dl>
        <a href={site.resume} target="_blank" rel="noopener" className="pixel mt-8 inline-block text-[14px] rounded-lg bg-ink px-4 py-2.5 text-bg transition-opacity hover:opacity-85">Open my resume ↗</a>
      </section>
      <Footer />
    </>
  );
}

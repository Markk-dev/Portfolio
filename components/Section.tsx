import Link from "next/link";

export function Section({ n, title, more, id, children }: { n: string; title: string; more?: { href: string; label: string; out?: boolean }; id?: string; children: React.ReactNode }) {
  const Tag = more?.out ? "a" : Link;
  return (
    <section id={id} className="pt-20 sm:pt-[104px]">
      <div className="mb-7 flex items-baseline justify-between gap-6">
        <h2 className="pixel text-[24px] leading-8"><span aria-hidden className="mr-3 text-[14px] text-dim">{n}</span>{title}</h2>
        {more && <Tag href={more.href} {...(more.out && { target: "_blank", rel: "noopener" })} className="link caps shrink-0 py-1 text-[11px]!">{more.label} <i>{more.out ? "↗" : "→"}</i></Tag>}
      </div>
      {children}
    </section>
  );
}

export function PageIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pb-12 pt-10 lg:pt-[88px]">
      <h1 className="pixel text-[38px] leading-[44px]">{title}</h1>
      <p className="mt-3 max-w-[46ch] text-[15px]">{children}</p>
    </div>
  );
}

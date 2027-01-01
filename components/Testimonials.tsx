import type { Testimonial } from "@/lib/site";

export function Testimonials({ items, detailed = false }: { items: Testimonial[]; detailed?: boolean }) {
  return (
    <ul className={detailed ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
      {items.map((t) => (
        <li
          key={t.id}
          id={detailed ? t.id : undefined}
          className={`card flex flex-col justify-between rounded-2xl scroll-mt-20 ${detailed ? "px-6 py-4 sm:px-7 sm:py-5" : "px-5 py-4 sm:px-6 sm:py-4.5"}`}
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="pill">{t.tag}</span>
              {t.href && (
                <a
                  href={t.href}
                  target="_blank"
                  rel="noopener"
                  className="link caps shrink-0 text-[10px]!"
                >
                  {t.hrefLabel ?? "Source"} <i>↗</i>
                </a>
              )}
            </div>
            <blockquote className={`mt-3 text-soft ${detailed ? "text-[15px] leading-[25px]" : "text-[13.5px] leading-[22px]"}`}>
              <span aria-hidden className={`pixel mr-1 leading-none text-dim ${detailed ? "text-[18px]" : "text-[16px]"}`}>&ldquo;</span>
              {t.quote}
              <span aria-hidden className={`pixel ml-0.5 leading-none text-dim ${detailed ? "text-[18px]" : "text-[16px]"}`}>&rdquo;</span>
            </blockquote>
          </div>
          <div className="mt-4 flex items-center gap-3.5 border-t border-line pt-3.5">
            <img
              src={`/testimonials/${t.id}.webp`}
              alt={t.name}
              width={detailed ? 52 : 44}
              height={detailed ? 52 : 44}
              loading="lazy"
              className={`${detailed ? "size-[52px]" : "size-11"} shrink-0 rounded-xl border border-edge object-cover`}
            />
            <div className="min-w-0">
              <p className={`pixel truncate leading-5 text-ink ${detailed ? "text-[17px]" : "text-[15px]"}`}>{t.name}</p>
              <p className="truncate font-mono text-[11px] leading-4 text-dim">{t.role}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

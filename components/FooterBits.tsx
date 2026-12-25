"use client";

import { useEffect, useState } from "react";
import { site } from "@/lib/site";

export function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(t); }, [copied]);
  return (
    <button type="button" onClick={() => navigator.clipboard.writeText(site.email).then(() => setCopied(true), () => {})} className="pixel h-10 min-w-[108px] rounded-full border border-bg/35 px-4 text-[13px] text-bg transition-colors hover:border-bg focus-visible:outline-bg">
      <span aria-live="polite">{copied ? "copied" : "copy email"}</span>
    </button>
  );
}

/** The time where Mark is, so people abroad know when to expect a reply. */
export function LocalTime() {
  const [now, setNow] = useState("");
  useEffect(() => {
    const show = () => setNow(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }).format(new Date()));
    show(); const t = setInterval(show, 15_000);
    return () => clearInterval(t);
  }, []);
  return <span>{now && `${now} in Quezon`}</span>;
}

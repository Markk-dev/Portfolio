import type { ReactNode } from "react";

/** The stepped textbox used by town dialogue and battle commands. */
export function TownBox({
  label,
  children,
  compact,
  inline,
}: {
  label: string;
  children: ReactNode;
  compact?: boolean;
  inline?: string;
}) {
  const placement = inline ?? "pop absolute bottom-3 left-1/2 w-[min(396px,calc(100%-24px))] -translate-x-1/2 px-3";
  return (
    <div role="group" aria-label={label} className={`pixel-box ${placement} ${compact ? "py-1.5" : "pb-1.5 pt-2.5"}`}>
      {children}
    </div>
  );
}

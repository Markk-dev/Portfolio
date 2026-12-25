/** How dark it is outside, from 0 (day) to 1 (night). The sun comes up between 5 and 6 and goes down between 17:30 and 18:30, as it does in Quezon. */
export function nightAt(now: Date): number {
  const h = now.getHours() + now.getMinutes() / 60, part = (n: number) => Math.min(1, Math.max(0, n));
  return h < 12 ? 1 - part(h - 5) : part(h - 17.5);
}

/** The time in town: the visitor's own clock. While developing, add ?town=2027-02-14T20:00 to the address to visit another day. */
export function townTime(): Date {
  if (process.env.NODE_ENV !== "production" && typeof location !== "undefined") {
    const asked = new Date(new URLSearchParams(location.search).get("town") ?? "");
    if (!Number.isNaN(+asked)) return asked;
  }
  return new Date();
}

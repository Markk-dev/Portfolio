// When the town dresses up. Dates are [month, day], both included, on the visitor's own calendar.
export type Festival = "newyear" | "valentine" | "easter" | "pahiyas" | "independence" | "halloween" | "christmas";
type Day = readonly [month: number, day: number];
/** "says" is what townsfolk mention first, by their id in cast.ts. */
type Entry = { id: Festival; name: string; from: Day; to: Day; says: Record<string, string> };

/** The Sunday Easter falls on, by the Gregorian rule. */
export function easter(year: number): Day {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}
const shift = (year: number, [m, d]: Day, by: number): Day => { const t = new Date(year, m - 1, d + by); return [t.getMonth() + 1, t.getDate()]; };

export const calendarOf = (year: number): Entry[] => [
  { id: "newyear", name: "New Year", from: [12, 30], to: [1, 2], says: {
    mark: "Happy New Year! Twelve round fruits on the table, and no bugs in production. That is the wish.", girl: "Jump at midnight and you grow taller. I have been testing this for years.",
    post: "Everyone writes their resolutions down. I deliver them back in February.", picnic: "A few fireworks always go up early. The big show belongs to midnight on January 1.", barista: "Midnight coffee is free. Sleeping is for January." } },
  { id: "valentine", name: "Valentine's Day", from: [2, 10], to: [2, 15], says: {
    mark: "Happy Valentine's Day! The balloons were not in the project scope, but nobody complained.", girl: "I gave my Pokémon a card. It ate the card.",
    post: "My bag is all envelopes with hearts on them. My back hurts.", picnic: "A picnic for two, and I brought food for five.", barista: "Everything has a heart on top today. Even the bill." } },
  { id: "easter", name: "Easter", from: shift(year, easter(year), -2), to: shift(year, easter(year), 1), says: {
    mark: "Happy Easter! I hid a few eggs around town. Then I forgot where.", girl: "The rabbits are faster than they look.",
    post: "One parcel moved. It was a rabbit.", picnic: "I sat down for lunch and found three eggs under the blanket.", barista: "Chocolate goes in the coffee today. House rules." } },
  { id: "pahiyas", name: "Pahiyas", from: [5, 13], to: [5, 16], says: {
    mark: "It is Pahiyas season! Lucban, near home, covers its houses in kiping and harvest every May 15.", girl: "Kiping is made of rice. Yes, you can eat the decorations. No, not those ones.",
    post: "I cannot find a single house number behind all these leaves.", picnic: "Pancit habhab tastes better without a fork. That is tradition.", barista: "We hung the vegetables outside. Please do not order the wall." } },
  { id: "independence", name: "Independence Day", from: [6, 10], to: [6, 13], says: {
    mark: "Maligayang Araw ng Kalayaan! The flags stay up until the weekend.", girl: "June 12, 1898. I know that one by heart.",
    post: "Flags on every corner. Even my bag has one.", picnic: "The wind is showing off today.", barista: "Kapeng barako, proudly from around here." } },
  { id: "halloween", name: "Halloween", from: [10, 25], to: [11, 2], says: {
    mark: "The pumpkins are friendly. The legacy code behind the lab is not.", girl: "Come back after dark. The bats only fly at night.",
    post: "One letter had no sender, no stamp, and it was cold.", picnic: "I lit a candle for my lola. Undas is for remembering, too.", barista: "Black coffee. Very black." } },
  { id: "christmas", name: "Christmas", from: [12, 1], to: [12, 29], says: {
    mark: "Maligayang Pasko! It never snows in Quezon, so I coded some.", girl: "Look at the big tree when it is dark. The star took me all afternoon.",
    post: "Forty parcels, and every one of them says do not shake.", picnic: "Simbang Gabi, then bibingka. That is the correct order.", barista: "Hot chocolate, with one marshmallow for your Pokémon." } },
];

const count = (m: number, d: number) => m * 100 + d;
/** What the town is celebrating on this date, or null on an ordinary day. */
export function festivalOn(date: Date): Entry | null {
  const at = count(date.getMonth() + 1, date.getDate());
  return calendarOf(date.getFullYear()).find(({ from, to }) => { const a = count(...from), b = count(...to); return a <= b ? at >= a && at <= b : at >= a || at <= b; }) ?? null;
}

/** Where it stands: left and right of the fountain, two tiles by two. */
export const LEFT = [25, 25] as const, RIGHT = [32, 25] as const;
/** The three snowmen: two friends beside the square, and one enjoying the view from the lookout. */
export const SNOW = [["snowman1", 21, 24], ["snowman3", 19, 25], ["snowman2", 35, 10]] as const;
/** They stand in town through Christmas Day and are gone at midnight. The rest of the decorations stay until New Year takes over. */
export const snowmenOn = (date: Date) => festivalOn(date)?.id === "christmas" && date.getDate() <= 25;
/**
 * How many fireworks may be in the sky at once. The show starts at midnight on January 1, busiest in its first ten minutes, and lasts until dawn.
 * 1 stands for a small one now and then, from Christmas Day until the lights come down on January 2.
 */
export function fireworksAt(date: Date): number {
  const at = count(date.getMonth() + 1, date.getDate()), h = date.getHours();
  if (at === 101 && h < 6) return h === 0 && date.getMinutes() < 10 ? 7 : 4;
  return at >= 1225 || at <= 102 ? 1 : 0;
}
/** The tiles a festival takes up. The tests make sure they never shut anybody in. */
export function spots(f: Festival | null, snowmen = f === "christmas"): [number, number][] {
  if (!f) return [];
  const two = ([x, y]: readonly [number, number]): [number, number][] => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  return [...two(LEFT), ...two(RIGHT), ...(snowmen ? SNOW.map(([, x, y]): [number, number] => [x, y]) : [])];
}

/** The next festival after this date, and the day it starts. */
export function nextFestival(date: Date): { name: string; on: Date } {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate()), now = festivalOn(date)?.id;
  const all = [date.getFullYear(), date.getFullYear() + 1].flatMap((y) => calendarOf(y).map((f) => ({ id: f.id, name: f.name, on: new Date(y, f.from[0] - 1, f.from[1]) })));
  return all.filter((f) => f.on > today && f.id !== now).sort((a, b) => +a.on - +b.on)[0];
}

/** The year the New Year board shows, and on the last day the hours and minutes that are left. */
export function newYearBoard(date: Date): string {
  if (date.getMonth() === 0) return String(date.getFullYear());
  if (date.getDate() < 31) return String(date.getFullYear() + 1);
  const left = 1440 - date.getHours() * 60 - date.getMinutes();
  return `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
}

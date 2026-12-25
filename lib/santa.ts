// Santa, his sleigh and the reindeer, drawn by hand in small rows. Everything faces right.
const INK: Record<string, string> = { k: "#26262c", d: "#4a4a54", g: "#83838e", l: "#b4b4be", w: "#f4f4f5", r: "#c8313f", R: "#93202d", s: "#e2bfa6", b: "#6b6b76" };

const SLEIGH = [
  "................rrr...........",
  ".............rrrrrrr..........",
  "...........wwr.rrrrrr.........",
  "...........ww..wwwwwww........",
  ".....kkk........ssksk.........",
  "...kkgggkk.....wwssssw........",
  "..kglggggbk....wwwwwww........",
  "..kgggggggk..rrrwwwwwrr.......",
  ".kggglggggbkrrrrrwwwrrrrrww...",
  ".kgggggggggkrrrrrrrrrRRrrww...",
  ".kbggglgggbkrrrrrrrrr.........",
  "kk.kbgggggbkRkkkkkkkk.......kk",
  "klk.kbbbbbkRRRrrrrrRR......klk",
  "kldkkkkkkkkkkkkkkkkkkkkkkkkklk",
  "klldddddddddddddddddddddddddlk",
  ".kldlddddlddddlddddlddddlddlk.",
  ".kldddddddddddddddddddddddlk..",
  "..kldddddddddddddddddddddlk...",
  "...kllllllllllllllllllllkk....",
  "....kkkkkkkkkkkkkkkkkkkk......",
  "......l....l......l...l.....l.",
  "l.....l....l......l...l....ll.",
  ".llllllllllllllllllllllllllll.",
];
const BODY = [
  "............l.l..l..",
  "............ll.ll...",
  ".............lll....",
  "............bggg....",
  "............ggggkg..",
  "............gggggggN",
  "...........ggggggg..",
  ".l.bgggggggwggg.....",
  ".bggggggggggwgg.....",
  "..gggggwggggggg.....",
  "..ggggggwgggggb.....",
  "..bggbbbwbbggg......",
];
const LEGS = [
  [".gg.gg......gg.gg...", "gg...gg......gg..gg.", "k......k.......k...k"],
  ["..gggg......gggg....", "...gggg....gg.gg....", "....kk....k....k...."],
  ["....gggg...ggg......", "...gg..gg...ggg.....", "...k....k....kk....."],
];
export const DEER = LEGS.map((l) => [...BODY, ...l]);

/** Turns rows into a picture. "N" is the nose, which shines only on the first reindeer. */
function picture(rows: string[], nose = INK.k): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length; const g = c.getContext("2d", { willReadFrequently: true })!; // kept in memory: reading it back from the graphics card would hold up the page
  rows.forEach((r, y) => [...r].forEach((k, x) => { if (k !== ".") { g.fillStyle = k === "N" ? nose : INK[k]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
/** The same picture with a thin dark line around whatever is white, so his beard still shows on a light page. */
function lined(c: HTMLCanvasElement): HTMLCanvasElement {
  const e = document.createElement("canvas"); e.width = c.width + 2; e.height = c.height + 2; const g = e.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 1, 1);
  const p = g.getImageData(0, 0, e.width, e.height), w = e.width, white = (i: number) => p.data[i * 4 + 3] > 200 && p.data[i * 4] > 225, edge: number[] = [];
  for (let i = 0; i < w * e.height; i++) if (!p.data[i * 4 + 3] && [i - 1, i + 1, i - w, i + w].some((n) => n >= 0 && n < w * e.height && white(n))) edge.push(i);
  for (const i of edge) p.data.set([98, 98, 110, 255], i * 4); g.putImageData(p, 0, 0); return e;
}
export const drawn = () => ({ sleigh: picture(SLEIGH), onLight: lined(picture(SLEIGH)), deer: DEER.map((d) => picture(d)), lead: DEER.map((d) => picture(d, "#ff4a55")) });

/** One pass across the sky: always level, always at the same speed. Only the side he comes from and the height change. */
export type Pass = { y: number; left: boolean; lift: number };
export function pass(h: number, tall: number, random = Math.random): Pass {
  const room = Math.max(0, h - tall); return { y: tall / 2 + room * (0.15 + random() * 0.7), left: random() < 0.5, lift: Math.min(5, room * 0.12) };
}

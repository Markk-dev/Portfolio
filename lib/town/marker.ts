// Where you asked to go: three small arrows that close in on the spot and stay there until you arrive.
import { TONE } from "./brush";

type G = CanvasRenderingContext2D;
type Marker = { x: number; y: number; at: number; gone: number };
// one arrow pointing down, and one pointing down and to the right. The left one is turned around
const DOWN = ["..000..", ".05550.", ".05550.", "0055500", "0555550", ".05550.", "..050..", "...0..."], ACROSS = ["..000...", ".0550...", "0555500.", "055555..", ".0555550", ".0.55550", "...05550", "....0000"].map((r) => r.replace("055555..", "0555550.").replace(".0.55550", "..055550"));
const draw = (g: G, rows: string[], x: number, y: number, flip = false) => rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== ".") { g.fillStyle = TONE[+k]; g.fillRect(x + (flip ? r.length - 1 - i : i), y + j, 1, 1); } }));

export function openMarker() {
  let mark: Marker | null = null;
  return {
    /** Puts it down in the middle of a tile. */
    drop(x: number, y: number, now: number) { mark = { x: x * 16 + 8, y: y * 16 + 10, at: now, gone: 0 }; },
    /** Lets it fade, because you are there or have changed your mind. */
    lift(now: number) { if (mark && !mark.gone) mark.gone = now; },
    draw(g: G, now: number) {
      if (!mark) return; const t = now - mark.at, out = mark.gone ? (now - mark.gone) / 180 : 0; if (out >= 1) { mark = null; return; }
      // they fly in, bounce once, then breathe
      const q = Math.min(1, t / 340), away = Math.round(t < 340 ? (1 - (1 - (1 - q) ** 3)) * 13 : t < 520 ? Math.sin(((t - 340) / 180) * Math.PI) * 2.4 : (Math.sin(t / 210) + 1) * 0.9), { x, y } = mark;
      g.globalAlpha = (1 - out) * Math.min(1, t / 90);
      if (t < 460) { const r = Math.round(4 + (t / 460) * 9), a = g.globalAlpha; g.globalAlpha = a * (1 - t / 460) * 0.8; g.fillStyle = TONE[5]; g.fillRect(x - r + 2, y - Math.round(r / 2), r * 2 - 4, 1); g.fillRect(x - r + 2, y + Math.round(r / 2), r * 2 - 4, 1); g.fillRect(x - r, y - Math.round(r / 2) + 2, 1, Math.max(1, r - 3)); g.fillRect(x + r - 1, y - Math.round(r / 2) + 2, 1, Math.max(1, r - 3)); g.globalAlpha = a; }
      g.fillStyle = "rgb(43 43 48 / .3)"; g.fillRect(x - 3, y + 1, 6, 1); g.fillRect(x - 2, y + 2, 4, 1);
      draw(g, ACROSS, x - 12 - away, y - 8 - Math.round(away * 0.6)); draw(g, ACROSS, x + 4 + away, y - 8 - Math.round(away * 0.6), true); draw(g, DOWN, x - 4, y - 12 - away);
      g.globalAlpha = 1;
    },
  };
}

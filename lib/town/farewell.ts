// A Pokémon that is let go, or that you leave alone, does not just vanish: it hops, turns away from you, runs off and
// fades on the way. The ones that fly lift off instead.
import { TILE, blocked, clearLine, inWater } from "./map";

type Point = { x: number; y: number };
type Leaving = { monster: number; x: number; y: number; ux: number; uy: number; flies: boolean; look: 1 | 2; at: number; dust: number };
/** One moment of it: where it is, how high off the ground, how visible, and which way it looks. */
export type Glimpse = { monster: number; x: number; y: number; high: number; alpha: number; dir: 1 | 2; frame: number; flies: boolean; runs: boolean };
const TIME = 1500, TURN = 0.17, FAR = 92;
const ease = (n: number) => { const q = Math.max(0, Math.min(1, n)); return q * q * (3 - 2 * q); };

export function openFarewell(dust: (x: number, y: number, dx: number, now: number) => void) {
  let leaving: Leaving[] = [];
  return {
    /** Sends one off from where it stands, away from whoever let it go. */
    send(monster: number, from: Point, person: Point, flies: boolean, swims: boolean, now: number) {
      const shut = (x: number, y: number) => blocked(x, y) && !(swims && inWater(x, y)), away = from.x >= person.x ? 1 : -1;
      const start = Math.atan2((from.y - person.y) * 0.6, from.x - person.x || away); // more to the side than up or down
      let angle = start, best = -1;
      for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.4, -2.4]) { // the first way that is free
        const a = start + turn; let free = 0; while (free < FAR && (flies || clearLine(from.x, from.y, from.x + Math.cos(a) * (free + TILE / 2), from.y + Math.sin(a) * (free + TILE / 2), shut, 3))) free += TILE / 2;
        if (free > best) { best = free; angle = a; } if (free >= FAR) break;
      }
      const long = Math.max(14, Math.min(FAR, best)); leaving.push({ monster, x: from.x, y: from.y, ux: Math.cos(angle) * long, uy: Math.sin(angle) * long, flies, look: Math.cos(angle) >= 0 ? 2 : 1, at: now, dust: now });
    },
    /** Everyone on their way out, as they look right now. */
    now(now: number): Glimpse[] {
      leaving = leaving.filter((l) => now - l.at < TIME);
      return leaving.map((l) => {
        const q = (now - l.at) / TIME, s = Math.max(0, (q - TURN) / (1 - TURN)), run = s ** 1.45, x = l.x + l.ux * run, y = l.y + l.uy * run * (l.flies ? 0.4 : 1);
        if (!l.flies && s > 0.04 && s < 0.7 && now - l.dust > 120) { l.dust = now; dust(x, y, l.ux > 0 ? -4 : 4, now); }
        const high = s === 0 ? Math.sin((q / TURN) * Math.PI) * 5 : l.flies ? s ** 1.7 * 54 : Math.abs(Math.sin(run * FAR * 0.13)) * 1.6;
        return { monster: l.monster, x, y, high, alpha: 1 - ease((s - 0.4) / 0.6), dir: s === 0 ? (l.look === 2 ? 1 : 2) : l.look, frame: s === 0 ? 0 : [0, 1, 2, 1][Math.floor(now / 110) % 4], flies: l.flies, runs: s > 0 };
      });
    },
  };
}

import type { Art } from "./art";
import { monsters } from "./cast";
import { PATCHES, TILE, inTall } from "./map";

type Visitor = { x: number; y: number };
type Creature = { species: number; sprite: string; x: number; y: number; fx: number; fy: number; at: number; next: number; gone: number; reacted: boolean; friendly: boolean };
const residents = [[25, "pikachu"], [252, "treecko"], [255, "torchic"], [258, "mudkip"], [133, "eevee"]] as const;

/** Little visitors in the grass. Most flee, some chirp, and a few ask to join. */
export function openAmbient(art: Art) {
  const creatures: Creature[] = PATCHES.slice(0, 5).flatMap(([x, y, w, h], patch) => {
    const spots: [number, number][] = [];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inTall(i, j)) spots.push([i, j]);
    if (!spots.length) return [];
    const [sx, sy] = spots[(patch * 7 + 3) % spots.length], [dex, sprite] = residents[patch % residents.length];
    return [{ species: monsters.findIndex((m) => m.dex === dex), sprite, x: sx, y: sy, fx: sx, fy: sy, at: 0, next: 0, gone: 0, reacted: false, friendly: false }];
  });
  let audio: AudioContext | null = null;
  const chirp = (high: boolean) => {
    try {
      audio ??= new AudioContext();
      const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
      osc.type = "triangle"; osc.frequency.setValueAtTime(high ? 680 : 410, now); osc.frequency.exponentialRampToValueAtTime(high ? 900 : 560, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(0.025, now + 0.015); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(gain).connect(audio.destination); osc.start(now); osc.stop(now + 0.21);
    } catch {}
  };
  const pos = (c: Creature, now: number) => { const q = Math.min(1, Math.max(0, (now - c.at) / 430)); return { x: (c.fx + (c.x - c.fx) * q) * TILE + 8, y: (c.fy + (c.y - c.fy) * q) * TILE + 13 }; };
  return {
    update(me: Visitor | null, now: number) {
      for (const c of creatures) {
        if (c.gone && now < c.gone) continue;
        if (c.gone) { c.gone = 0; c.reacted = false; c.friendly = false; }
        const near = me && Math.hypot(c.x - me.x, c.y - me.y);
        if (near && near < 2.8 && !c.reacted) {
          c.reacted = true;
          const roll = Math.random();
          if (roll < 0.62) { c.gone = now + 12_000; chirp(true); continue; }
          if (roll < 0.95) chirp(false);
          else { c.friendly = true; chirp(true); }
        }
        if (near && near > 5 && !c.friendly) c.reacted = false;
        if (now < c.next) continue;
        c.next = now + 1400 + Math.random() * 1800;
        const dirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
        const [dx, dy] = c.friendly && me ? [Math.sign(me.x - c.x), Math.sign(me.y - c.y)] : dirs[Math.floor(Math.random() * dirs.length)];
        const nx = c.x + dx, ny = c.y + dy;
        if (inTall(nx, ny)) { c.fx = c.x; c.fy = c.y; c.x = nx; c.y = ny; c.at = now; }
      }
    },
    draw(g: CanvasRenderingContext2D, now: number, visible: (x: number, y: number) => boolean) {
      for (const c of creatures) {
        if (c.gone || !art.wild[c.sprite]) continue;
        const p = pos(c, now); if (!visible(p.x, p.y)) continue;
        const size = 25, frame = Math.floor(now / 180) % 4;
        g.drawImage(art.wild[c.sprite], frame * 32, 0, 32, 32, p.x - size / 2, p.y - size + 3 + Math.sin(now / 500 + c.x) * 0.5, size, size);
      }
    },
    offers(now: number) { return creatures.filter((c) => c.friendly && !c.gone).map((c) => ({ ...pos(c, now), name: monsters[c.species].name })); },
    invite(x: number, y: number, now: number) {
      const c = creatures.find((entry) => entry.friendly && !entry.gone && Math.hypot(pos(entry, now).x - x, pos(entry, now).y - y) < 18);
      if (!c) return -1;
      c.gone = now + 60_000; c.friendly = false; chirp(true);
      return c.species;
    },
    stop() { void audio?.close(); },
  };
}

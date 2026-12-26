import { joints } from "../lib/town/battle-rig.ts";

// Width and depth of the open jaw, measured on the front pose. The side view
// cut-in shows the face even to the player whose normal view is from behind.
const jaws = {
  255: [5, 4],
  258: [7, 5],
  261: [7, 6],
  270: [7, 4],
  278: [7, 4],
  280: [4, 4],
  293: [9, 8],
  300: [5, 5],
  311: [5, 5],
  25: [6, 6],
  133: [6, 5],
  373: [10, 8],
  319: [14, 10],
  330: [6, 5],
  328: [9, 6],
  265: [5, 4],
  384: [10, 6],
  309: [6, 5],
};

// Chest lift, forward drive, follow-through, limb extension and jaw opening.
// These are separate pixel poses, so contact can hold for a few frames without
// resampling every frame in the browser.
const keys = [
  [0, 0, 0, 0, 0],
  [1, 0, -1, 0, 0],
  [2, 0, -2, 0, 0],
  [-1, 0, 1, 0, 0],
  [-5, -4, 4, -2, 0],
  [-9, -7, 6, -4, 0],
  [3, 6, -5, 4, 0],
  [-2, 10, -7, 7, 0],
  [5, -3, -5, 2, 0],
  [1, 4, 3, 0, 0.5],
  [3, 6, 5, 0, 1],
  [-3, -8, -3, 3, 0],
  [-8, -5, 5, -2, 0],
  [1, 0, 5, 0, 0],
];
export const cell = 112;
export const columns = keys.length + 1;
const clamp = (x) => Math.max(0, Math.min(1, x));
const grey = [
  [43, 43, 48],
  [92, 92, 99],
  [140, 140, 147],
  [182, 182, 188],
  [219, 219, 223],
];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(data, width, scenery = false) {
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const x = (i / 4) % width,
      y = Math.floor(i / 4 / width);
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const dot = (bayer[(x % 4) + (y % 4) * 4] + 0.5) / 16 - 0.5;
    if (scenery) {
      // Keep the horizon quieter than the five-ink characters, even at non-integer zoom.
      const value = Math.round((36 + l * 0.67 + dot * 12) / 5) * 5;
      data.set([value, value, value + 5], i);
    } else {
      const tone = l < 54 ? 0 : 0.85 + (l - 54) / 59 + dot * 0.67;
      data.set(grey[Math.max(0, Math.min(4, Math.round(tone)))], i);
    }
  }
  return data;
}

export function poseStrip(mon, back, input, alternate) {
  const [mx, my, jx, jy, radius] = joints[mon.dex][back];
  const out = Buffer.alloc(cell * columns * cell * 4);
  const dir = back ? 1 : -1,
    top = Math.floor(input.findIndex((v, i) => i % 4 === 3 && v) / 384);
  const strength = Math.min(1, (96 - top) / 52);
  const width = columns * cell;
  const at = (k, x, y) => (k * cell + x + 8 + width * (y + 6)) * 4;
  const wing = /fly|flap|glide/.test(mon.gait);
  for (const [k, [lift, lean, tip, reach, open]] of keys.entries()) {
    for (let y = -6; y < 106; y++)
      for (let x = -8; x < 104; x++) {
        const up = clamp((96 - y) / (96 - my + 4));
        const joint = clamp(1 - ((x - jx) ** 2 + (y - jy) ** 2) / radius ** 2);
        const chest = clamp(1 - Math.abs(y - (my + 95) / 2) / ((95 - my) / 2 + 6));
        const head = clamp(1 - ((x - mx) ** 2 + (y - my) ** 2) / 361);
        const paw = clamp((dir * (x - 48) + 2) / 14) * chest;
        const flex = strength * (lift * up + tip * joint * (wing ? 1.8 : 0.85));
        const dx = (lean * up + reach * paw + tip * joint * 0.4) * dir * strength;
        const sx = Math.round(x - dx - (x - 48) * chest * lift * 0.009);
        const sy = Math.round(y + flex + reach * paw * 0.6 - head * open * 1.4);
        if (sx < 0 || sy < 0 || sx >= 96 || sy >= 96) continue;
        const src = (sx + sy * 96) * 4;
        if (input[src + 3]) out.writeUInt32LE(input.readUInt32LE(src), at(k, x, y));
      }
    if (!back && open && jaws[mon.dex]) {
      const [w, h] = jaws[mon.dex],
        height = Math.round(h * open);
      const f = clamp((96 - my) / (100 - my)) * strength;
      const cx = Math.round(mx - lean * f),
        cy = Math.round(my - lift * f - open * 1.5);
      const fangs = [261, 319, 373, 384, 309].includes(mon.dex);
      for (let y = 0; y < height; y++) {
        const depth = (y + 0.5) / height;
        const half = Math.max(1, Math.round(w * 0.46 * Math.sin(Math.PI * (0.16 + depth * 0.84)) ** 0.52));
        for (let x = -half; x <= half; x++) {
          const idx = at(k, cx + x + Math.round(depth), cy + y);
          const tooth = fangs && Math.abs(x) === half - 1 && y === 1;
          const tongue = depth > 0.51 && y < height - 1 && Math.abs(x) < half;
          const c = tooth ? 4 : tongue ? 2 : 0;
          out.set(grey[c], idx);
          out[idx + 3] = 255;
        }
      }
    }
  }
  for (let y = 0; y < 96; y++) alternate.copy(out, at(columns - 1, 0, y), y * 384, y * 384 + 384);
  return out;
}

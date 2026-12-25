// Builds the town's monochrome 5-grey Pokémon Emerald sprite sheets from the user's downloaded RSE / PKMN.NET assets
// plus a crisp 10-frame pixel-art Pokéball animation sheet.
// Run with: node scripts/town-sprites.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { renderOverworldTrainersSheet } from "./trainer-ow.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public", "town");
const ANIM_OUT = path.join(OUT, "anim");
const DOWNLOADS = "c:/Users/mark vincent/Downloads";
const PKMN = path.join(DOWNLOADS, "Pokémon");
const TRAINERS_DIR = path.join(DOWNLOADS, "Trainers", "gen3", "RSE");

/** The exact five greys used across the town, from outline ink to bright highlight. */
const GREY = [
  [43, 43, 48],   // 0: #2b2b30
  [92, 92, 99],   // 1: #5c5c63
  [140, 140, 147],// 2: #8c8c93
  [182, 182, 188],// 3: #b6b6bc
  [219, 219, 223],// 4: #dbdbdf
];
const WHITE = [236, 236, 239]; // #ececef (only for Pokéball open flash / button glint)

/** 40 curated Hoenn / Pokémon Emerald roster matching cast.ts order (20 common, 10 rare, 5 pseudo-legendary, 5 legendary). */
export const ROSTER_DEX = [
  // 20 Common
  252, 255, 258, 261, 263, 265, 270, 273, 276, 278,
  280, 285, 293, 298, 300, 304, 309, 311, 328, 25,
  // 10 Rare
  282, 289, 306, 319, 330, 334, 350, 359, 356, 292,
  // 5 Pseudo-legendary / Hoenn aces
  254, 257, 260, 373, 376,
  // 5 Legendary
  384, 382, 383, 380, 385,
];

/** 35 RSE Trainer sprites matching the 30 playable characters + 5 townsfolk (Mark, Lia, Postman, Tess, Barista). */
export const TRAINER_FILES = [
  "Ebrendan", "wally", "hiker", "swimmerm", "sailor", "aromalady", "ninjaboy",
  "guitarist", "hexmaniac", "triathleterunnerm", "birdkeeper", "ruinmaniac", "Ewallace", "phoebe",
  "blackbelt", "pokemonbreederf", "expertm", "dragontamer", "psychicm", "spenser", "beauty",
  "acetrainerm", "wattson", "pokemonrangerf", "gentleman", "youngster", "pokefanf", "glacia",
  "kindler", "triathleterunnerf",
  // 5 townsfolk: Mark, Lia, Postman, Tess, Barista
  "steven", "Emay", "camper", "picnicker", "juan",
];

/**
 * Adaptive 5-grey quantization tailored for Gen 3 pixel art:
 * - Preserves dark outlines strictly as GREY[0] (#2b2b30)
 * - Keeps near-white highlights as GREY[4] (#dbdbdf)
 * - Spreads interior shading cleanly across GREY[1..4] so dark and light Pokémon both retain crisp readability
 */
function quantizeRgba(data, width, height, { outlineCutoff = 62, portraitBg = false } = {}) {
  const px = width * height;
  const lumas = [];
  for (let i = 0; i < px; i++) {
    const a = data[i * 4 + 3];
    if (a < 128) continue;
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (l >= outlineCutoff && l <= 240) lumas.push(l);
  }
  lumas.sort((a, b) => a - b);
  const loSample = lumas.length ? lumas[Math.floor(lumas.length * 0.08)] : 70;
  const hiSample = lumas.length ? lumas[Math.floor(lumas.length * 0.94)] : 225;
  // Blend adaptive percentiles with global anchors so inherently dark/light sprites keep personality
  const lo = loSample * 0.5 + 68 * 0.5;
  const hi = Math.max(lo + 48, hiSample * 0.5 + 225 * 0.5);

  const out = Buffer.alloc(px * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = data[i * 4 + 3];
      if (a < 128) continue;
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      let idx;
      if (l < outlineCutoff) {
        idx = 0;
      } else if (l > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 28) {
        idx = 4;
      } else {
        const t = Math.max(0, Math.min(1, (l - lo) / (hi - lo)));
        // 4 interior tones: GREY[1], GREY[2], GREY[3], GREY[4]
        idx = t < 0.27 ? 1 : t < 0.56 ? 2 : t < 0.83 ? 3 : 4;
      }
      // Subtle dot dither on Mystery Dungeon portrait pastel backgrounds to match faces.png
      if (portraitBg && idx === 4 && (x % 2 === 1 && y % 2 === 1)) {
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (sat > 14 && l > 185) idx = 3;
      }
      const c = GREY[idx];
      out[i * 4] = c[0];
      out[i * 4 + 1] = c[1];
      out[i * 4 + 2] = c[2];
      out[i * 4 + 3] = 255;
    }
  }
  return out;
}

function tightBounds(buf, w, h) {
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (buf[(y * w + x) * 4 + 3] > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function blit(dst, dstW, dstH, src, srcW, srcH, dx, dy, sx = 0, sy = 0, sw = srcW, sh = srcH) {
  for (let y = 0; y < sh; y++) {
    const ty = dy + y;
    if (ty < 0 || ty >= dstH) continue;
    for (let x = 0; x < sw; x++) {
      const tx = dx + x;
      if (tx < 0 || tx >= dstW) continue;
      const si = ((sy + y) * srcW + (sx + x)) * 4;
      if (src[si + 3] < 128) continue;
      const di = (ty * dstW + tx) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = 255;
    }
  }
}

/** 1. Build public/town/monsters.png: 8x5 grid of 2-frame 32x32 Emerald Pokémon icons (512x160). */
async function buildIcons() {
  const CELL = 32, COLS = 8, ROWS = 5, FRAMES = 2;
  const W = COLS * CELL * FRAMES, H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < ROSTER_DEX.length; i++) {
    const id = ROSTER_DEX[i];
    const file = path.join(PKMN, "RSE", "Icons", `${id}.gif`);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const q = quantizeRgba(data, info.width, info.height, { outlineCutoff: 66 });
    const b = tightBounds(q, info.width, info.height);
    const col = i % COLS, row = Math.floor(i / COLS);
    const ox = col * CELL * FRAMES, oy = row * CELL;
    const dx = Math.floor((CELL - b.w) / 2);
    // Frame 0: grounded cleanly at y = 30
    const dy0 = Math.max(0, 30 - b.h);
    blit(sheet, W, H, q, info.width, info.height, ox + dx, oy + dy0, b.x, b.y, b.w, b.h);
    // Frame 1: Emerald party-icon hop (lifted 2px for crisp 2-step animation, matching Emerald's 2-frame icon bounce)
    const dy1 = Math.max(0, dy0 - 2);
    blit(sheet, W, H, q, info.width, info.height, ox + CELL + dx, oy + dy1, b.x, b.y, b.w, b.h);
  }
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "monsters.png"));
  console.log("Built monsters.png", W, "x", H);
}

/** 2. Build public/town/monster-faces.png: 8x5 grid of 38x38 portraits from Mystery Dungeon 2 (304x190). */
async function buildPortraits() {
  const CELL = 38, COLS = 8, ROWS = 5;
  const W = COLS * CELL, H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < ROSTER_DEX.length; i++) {
    const id = ROSTER_DEX[i];
    const file = path.join(PKMN, "Mystery Dungeon", "Mystery Dungeon 2", "Portraits", `${id}.png`);
    // Mystery Dungeon 2 portraits are 40x40; crop 1px border on all sides to fit 38x38 cleanly
    const { data, info } = await sharp(file).extract({ left: 1, top: 1, width: 38, height: 38 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const q = quantizeRgba(data, info.width, info.height, { outlineCutoff: 64, portraitBg: true });
    const col = i % COLS, row = Math.floor(i / COLS);
    blit(sheet, W, H, q, info.width, info.height, col * CELL, row * CELL);
  }
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "monster-faces.png"));
  console.log("Built monster-faces.png", W, "x", H);
}

/** 3. Build public/town/emerald-fronts.png: 8x5 grid of 72x72 static Emerald front sprites (576x360). */
async function buildFronts() {
  const CELL = 72, COLS = 8, ROWS = 5;
  const W = COLS * CELL, H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < ROSTER_DEX.length; i++) {
    const id = ROSTER_DEX[i];
    const file = path.join(PKMN, "RSE", "Emerald", `${id}.png`);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const q = quantizeRgba(data, info.width, info.height, { outlineCutoff: 62 });
    const b = tightBounds(q, info.width, info.height);
    const col = i % COLS, row = Math.floor(i / COLS);
    const dx = Math.floor((CELL - b.w) / 2);
    const dy = Math.max(0, CELL - 4 - b.h);
    blit(sheet, W, H, q, info.width, info.height, col * CELL + dx, row * CELL + dy, b.x, b.y, b.w, b.h);
  }
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "emerald-fronts.png"));
  console.log("Built emerald-fronts.png", W, "x", H);
}

/** 4. Build public/town/anim/{dex}.png + lib/town/anims.ts: deduplicated authentic Emerald GIF entry animations. */
async function buildEmeraldAnims() {
  fs.mkdirSync(ANIM_OUT, { recursive: true });
  // Remove stale animation strips if roster changed
  const keep = new Set(ROSTER_DEX.map((id) => `${id}.png`));
  for (const f of fs.readdirSync(ANIM_OUT)) if (!keep.has(f)) fs.unlinkSync(path.join(ANIM_OUT, f));

  const manifest = {};
  let totalBytes = 0;

  for (const id of ROSTER_DEX) {
    const file = path.join(PKMN, "RSE", "Emerald Animations", `${id}.gif`);
    const meta = await sharp(file, { animated: true }).metadata();
    const { data } = await sharp(file, { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = meta.width, h = meta.pageHeight, pages = meta.pages;
    const rawDelays = meta.delay ?? Array(pages).fill(60);

    // Compute unified adaptive luminance range across ALL frames so brightness never flickers frame-to-frame
    const allQuant = quantizeRgba(data, w, h * pages, { outlineCutoff: 62 });
    const frameBytes = w * h * 4;

    // Deduplicate identical consecutive frames and merge their delays (preserving 100% authentic Emerald timing!)
    const keptFrames = [];
    const keptDelays = [];
    for (let p = 0; p < pages; p++) {
      const slice = allQuant.subarray(p * frameBytes, (p + 1) * frameBytes);
      const delay = Math.max(20, rawDelays[p] || 40);
      if (keptFrames.length && slice.equals(keptFrames[keptFrames.length - 1])) {
        keptDelays[keptDelays.length - 1] += delay;
      } else {
        keptFrames.push(Buffer.from(slice));
        keptDelays.push(delay);
      }
    }

    // Compute unified tight bounding box across all frames so every sprite aligns cleanly on its platform
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for (const f of keptFrames) {
      const b = tightBounds(f, w, h);
      if (b.w === 0) continue;
      if (b.x < minX) minX = b.x;
      if (b.x + b.w - 1 > maxX) maxX = b.x + b.w - 1;
      if (b.y < minY) minY = b.y;
      if (b.y + b.h - 1 > maxY) maxY = b.y + b.h - 1;
    }
    const cw = Math.max(1, maxX - minX + 1), ch = Math.max(1, maxY - minY + 1);
    const stripW = cw * keptFrames.length;
    const strip = Buffer.alloc(stripW * ch * 4);
    for (let f = 0; f < keptFrames.length; f++) {
      blit(strip, stripW, ch, keptFrames[f], w, h, f * cw, 0, minX, minY, cw, ch);
    }

    const outPath = path.join(ANIM_OUT, `${id}.png`);
    await sharp(strip, { raw: { width: stripW, height: ch, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(outPath);
    totalBytes += fs.statSync(outPath).size;
    manifest[id] = { w: cw, h: ch, n: keptFrames.length, d: keptDelays };
  }

  const ts = `// Auto-generated by scripts/town-sprites.mjs from Pokémon Emerald entry animations.
export type EmeraldAnim = { w: number; h: number; n: number; d: readonly number[] };
export const EMERALD_ANIMS: Record<number, EmeraldAnim> = ${JSON.stringify(manifest)};
`;
  fs.writeFileSync(path.join(ROOT, "lib", "town", "anims.ts"), ts);
  console.log(`Built ${ROSTER_DEX.length} Emerald anim strips (${(totalBytes / 1024).toFixed(1)} KB total) + lib/town/anims.ts`);
}

/** 5. Build public/town/trainers.png: 7x5 grid of 36x36 zoomed upper-bust monochrome RSE Trainer avatars (252x180, transparent bg). */
async function buildTrainers() {
  const CELL = 36, COLS = 7, ROWS = 5;
  const W = COLS * CELL, H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < TRAINER_FILES.length; i++) {
    const file = path.join(TRAINERS_DIR, `${TRAINER_FILES[i]}.png`);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width, h = info.height;
    const q = quantizeRgba(data, w, h, { outlineCutoff: 60 });
    const b = tightBounds(q, w, h);
    // Center horizontally on the head & upper shoulders (top 38% of sprite) so leaning poses stay cleanly framed
    let hMinX = w, hMaxX = -1;
    const headEndY = b.y + Math.min(b.h, Math.max(14, Math.round(b.h * 0.38)));
    for (let y = b.y; y < headEndY; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (q[(y * w + x) * 4 + 3] > 127) {
          if (x < hMinX) hMinX = x;
          if (x > hMaxX) hMaxX = x;
        }
      }
    }
    const headCx = hMaxX >= hMinX ? Math.round((hMinX + hMaxX) / 2) : b.x + Math.round(b.w / 2);
    const cropX = headCx - Math.floor(CELL / 2);
    const cropY = b.y - 2; // crisp 2px headroom above hair/hat, filling the avatar box with head + shoulders!
    const col = i % COLS, row = Math.floor(i / COLS);
    const dx0 = col * CELL, dy0 = row * CELL;
    for (let y = 0; y < CELL; y++) {
      const sy = cropY + y;
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < CELL; x++) {
        const sx = cropX + x;
        if (sx < 0 || sx >= w) continue;
        const si = (sy * w + sx) * 4;
        if (q[si + 3] < 128) continue;
        const di = ((dy0 + y) * W + (dx0 + x)) * 4;
        sheet[di] = q[si]; sheet[di + 1] = q[si + 1]; sheet[di + 2] = q[si + 2]; sheet[di + 3] = 255;
      }
    }
  }
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "trainers.png"));
  console.log("Built trainers.png", W, "x", H);
}

/**
 * 6. Build public/town/pokeball.png: 10 crisp 16x16 Pokémon Emerald Pokéball animation frames (160x16).
 * Key: '.' transparent, '0' #2b2b30, '1' #5c5c63, '2' #8c8c93, '3' #b6b6bc, '4' #dbdbdf, 'w' #ececef
 * Frames:
 *   0: Closed upright
 *   1: Spin 90° (cap right)
 *   2: Spin 180° (upside down)
 *   3: Spin 270° (cap left)
 *   4: Half-open (top shell lifting, light leaking out)
 *   5: Wide-open flash (top cap hinged open, bright capture beam core)
 *   6: Wobble left (crisp pixel-art tilted left)
 *   7: Wobble right (crisp pixel-art tilted right)
 *   8: Button flash / glow (lock-in flash!)
 *   9: Caught / darkened click state
 */
async function buildPokeball() {
  const PAL = {
    "0": GREY[0], "1": GREY[1], "2": GREY[2], "3": GREY[3], "4": GREY[4], "w": WHITE,
  };

  const F0_CLOSED = [
    "................",
    ".....000000.....",
    "...0022211100...",
    "..024221111110..",
    "..022211111110..",
    ".02211111111110.",
    ".01111100111110.",
    ".00000044000000.",
    ".00000044000000.",
    ".04444400444330.",
    ".04444444443330.",
    "..044444443330..",
    "..034444433330..",
    "...0033333300...",
    ".....000000.....",
    "................",
  ];

  const F1_SPIN90 = [
    "................",
    ".....000000.....",
    "...0044002100...",
    "..044440021110..",
    "..044440024110..",
    ".04444400221110.",
    ".04444044011110.",
    ".04444044011110.",
    ".04444044011110.",
    ".04444400111110.",
    ".03444400111110.",
    "..033440011110..",
    "..033330011110..",
    "...0033001100...",
    ".....000000.....",
    "................",
  ];

  const F2_SPIN180 = [
    "................",
    ".....000000.....",
    "...0044444300...",
    "..044444443330..",
    "..044444444330..",
    ".04444444443330.",
    ".04444400444330.",
    ".00000044000000.",
    ".00000044000000.",
    ".01111100111110.",
    ".01111111112210.",
    "..011111112220..",
    "..011111122420..",
    "...0011122200...",
    ".....000000.....",
    "................",
  ];

  const F3_SPIN270 = [
    "................",
    ".....000000.....",
    "...0012004400...",
    "..011120044440..",
    "..011420044440..",
    ".01112200444440.",
    ".01111044044440.",
    ".01111044044440.",
    ".01111044044440.",
    ".01111100444440.",
    ".01111100444430.",
    "..011110044330..",
    "..011110033330..",
    "...0011003300...",
    ".....000000.....",
    "................",
  ];

  const F4_HALF_OPEN = [
    ".....000000.....",
    "...0022211100...",
    "..024221111110..",
    "..022211111110..",
    ".02211111111110.",
    ".00000000000000.",
    ".0wwwwwwwwwwww0.",
    ".0wwwwwwwwwwww0.",
    ".000000ww000000.",
    ".04444400444330.",
    ".04444444443330.",
    "..044444443330..",
    "..034444433330..",
    "...0033333300...",
    ".....000000.....",
    "................",
  ];

  const F5_WIDE_OPEN = [
    "....0000000.....",
    "..00221111100...",
    ".024211111110...",
    ".022111111100...",
    ".0000000000ww0..",
    "..0wwwwwwwwwww0.",
    ".0wwwwwwwwwwww0.",
    ".0wwwwwwwwwwww0.",
    ".00wwwwwwwwww00.",
    ".000000ww000000.",
    ".04444400444330.",
    "..044444443330..",
    "..034444433330..",
    "...0033333300...",
    ".....000000.....",
    "................",
  ];

  const F6_WOBBLE_LEFT = [
    "................",
    "......000000....",
    "....0011122200..",
    "...011111122420.",
    "..0111111112220.",
    "..0111111111110.",
    ".01111111100000.",
    ".01111110000440.",
    ".01110000044440.",
    ".000000ww044440.",
    "..0344400444440.",
    "..033444444440..",
    "...03344444430..",
    "....003333300...",
    ".....00000......",
    "................",
  ];

  const F7_WOBBLE_RIGHT = [
    "................",
    "....000000......",
    "..0022211100....",
    ".024221111110...",
    ".0222111111110..",
    ".0111111111110..",
    ".00000111111110.",
    ".04400001111110.",
    ".04444000001110.",
    ".044440ww000000.",
    ".0444440044430..",
    "..044444444330..",
    "..03444444330...",
    "...003333300....",
    ".....00000......",
    "................",
  ];

  const F8_GLOW = [
    "................",
    ".....000000.....",
    "...0033322200...",
    "..03w332222220..",
    "..033322222220..",
    ".03322222222220.",
    ".02222200222220.",
    ".000000ww000000.",
    ".000000ww000000.",
    ".0wwwww00wwww40.",
    ".0wwwwwwwww4440.",
    "..0wwwwwww4440..",
    "..04wwwww44440..",
    "...0044444400...",
    ".....000000.....",
    "................",
  ];

  const F9_CAUGHT_DIM = [
    "................",
    ".....000000.....",
    "...0011110000...",
    "..012111000000..",
    "..011100000000..",
    ".01100000000000.",
    ".01000000000000.",
    ".00000033000000.",
    ".00000033000000.",
    ".03333300333220.",
    ".03333333332220.",
    "..033333332220..",
    "..023333322220..",
    "...0022222200...",
    ".....000000.....",
    "................",
  ];

  const frames = [
    F0_CLOSED, F1_SPIN90, F2_SPIN180, F3_SPIN270,
    F4_HALF_OPEN, F5_WIDE_OPEN, F6_WOBBLE_LEFT, F7_WOBBLE_RIGHT,
    F8_GLOW, F9_CAUGHT_DIM,
  ];
  const W = frames.length * 16, H = 16;
  const buf = Buffer.alloc(W * H * 4);
  frames.forEach((grid, f) => {
    grid.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        const c = PAL[row[x]];
        if (!c) continue;
        const i = (y * W + f * 16 + x) * 4;
        buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
      }
    });
  });
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "pokeball.png"));
  console.log("Built pokeball.png", W, "x", H);
}

/** Computes opaque pixel centroid and average luminance of an RGBA frame. */
function frameStats(buf, w, h) {
  let op = 0, dark = 0, sumL = 0, sumL2 = 0, sumX = 0, sumY = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (buf[i + 3] <= 127) continue;
    op++;
    const l = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
    sumL += l; sumL2 += l * l; sumX += x; sumY += y;
    if (l < 85) dark++;
  }
  if (!op) return { op: 0, mean: 255, varL: 0, darkRatio: 0, cx: w / 2, cy: h / 2 };
  const mean = sumL / op;
  return { op, mean, varL: sumL2 / op - mean * mean, darkRatio: dark / op, cx: sumX / op, cy: sumY / op };
}

/** Rejects bright white flashes (Pikachu) AND heavy dark/colored tint flashes (Milotic blue shift) without rejecting white wings (Taillow). */
function isFlashOrTintFrame(stats, baseMean) {
  if (!stats.op) return true;
  if (stats.mean > 198 && (stats.darkRatio < 0.05 || stats.varL < 220)) return true;
  if (baseMean - stats.mean > 28) return true; // dark blue/red tint flash (like Milotic)
  return false;
}

/** Measures centroid-aligned silhouette change (0..1) so real wing-flaps & limb poses beat 1px shakes! */
function poseDelta(a, sa, b, sb, w, h) {
  const dx = Math.round(sb.cx - sa.cx), dy = Math.round(sb.cy - sa.cy);
  let diff = 0, active = 0;
  for (let y = 0; y < h; y++) {
    const by = y + dy;
    for (let x = 0; x < w; x++) {
      const bx = x + dx;
      const oa = a[(y * w + x) * 4 + 3] > 127;
      const ob = bx >= 0 && bx < w && by >= 0 && by < h && b[(by * w + bx) * 4 + 3] > 127;
      if (oa || ob) active++;
      if (oa !== ob) diff += 1;
      else if (oa && ob) {
        const ia = (y * w + x) * 4, ib = (by * w + bx) * 4;
        if (Math.abs(a[ia] - b[ib]) + Math.abs(a[ia + 1] - b[ib + 1]) + Math.abs(a[ia + 2] - b[ib + 2]) > 55) diff += 0.35;
      }
    }
  }
  return active ? diff / active : 0;
}

async function buildFollowers() {
  const CELL = 48, COLS = 8, ROWS = 5, FRAMES = 4;
  const W = COLS * CELL * FRAMES, H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);

  for (let idx = 0; idx < ROSTER_DEX.length; idx++) {
    const id = ROSTER_DEX[idx];
    const file = path.join(PKMN, "RSE", "Emerald Animations", `${id}.gif`);
    const meta = await sharp(file, { animated: true }).metadata();
    const { data } = await sharp(file, { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = meta.width, h = meta.pageHeight, pages = meta.pages, fb = w * h * 4;

    const f0Buf = Buffer.from(data.subarray(0, fb));
    const f0Stats = frameStats(f0Buf, w, h);
    const uniq = [{ buf: f0Buf, stats: f0Stats }];
    for (let p = 1; p < pages; p++) {
      const sl = data.subarray(p * fb, (p + 1) * fb);
      if (sl.equals(uniq[uniq.length - 1].buf)) continue;
      const st = frameStats(sl, w, h);
      if (isFlashOrTintFrame(st, f0Stats.mean)) continue;
      uniq.push({ buf: Buffer.from(sl), stats: st });
    }

    // Select 4 genuinely distinct poses using centroid-aligned silhouette delta (ignoring fake 1px shakes!):
    //   Frame 0: neutral rest pose (Pose A)
    //   Frame 2: strongest authentic action pose (Pose B — e.g. Taillow wings spread high, Flygon wing-flap, Milotic tail whip!)
    //   Frame 1: intermediate pose transitioning between Frame 0 and Frame 2
    //   Frame 3: distinct peak/cheer pose (maximizing distance from Frame 0 & Frame 1)
    const base = uniq[0];
    const cands = uniq.slice(1).map((u) => ({ ...u, d0: poseDelta(base.buf, base.stats, u.buf, u.stats, w, h) }));
    // Pick Frame 2: highest genuine pose change (e.g. Taillow's full wings-up spread, Flygon wing-beat, Milotic tail whip!)
    // For Wingull (278), cap delta slightly to skip its upside-down 45° barrel-roll while keeping banking frames.
    const maxDelta = id === 278 ? 0.58 : 0.96;
    const safeCands = cands.filter((c) => c.d0 > 0.03 && c.d0 < maxDelta);
    const pool = safeCands.length ? safeCands : cands;
    let f2 = base;
    for (const c of pool) if (c.d0 > (f2 === base ? -1 : f2.d0)) f2 = c;
    // Pick Frame 1: closest to midpoint between base and f2 (so 0 -> 1 -> 2 -> 1 plays smoothly!)
    let f1 = f2;
    let bestMid = Infinity;
    for (const c of pool) {
      if (c === f2) continue;
      const d2 = poseDelta(f2.buf, f2.stats, c.buf, c.stats, w, h);
      const err = Math.abs(c.d0 - f2.d0 * 0.52) + Math.abs(d2 - f2.d0 * 0.52);
      if (err < bestMid) { bestMid = err; f1 = c; }
    }
    // Pick Frame 3: distinct lively pose for petting/cheering (prefers highest real pose delta)
    let f3 = f2;
    let bestCheer = -1;
    for (const c of cands) {
      if (c === f1 || c === f2) continue;
      const score = c.d0 + poseDelta(f1.buf, f1.stats, c.buf, c.stats, w, h) * 0.4;
      if (score > bestCheer) { bestCheer = score; f3 = c; }
    }
    const picks = [base.buf, f1.buf, f2.buf, f3.buf];

    // Unified adaptive luminance & bounds across all 4 frames so there is zero brightness flicker
    const lumas = [];
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for (const buf of picks) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (buf[i + 3] > 127) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          const l = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
          if (l >= 62 && l <= 240) lumas.push(l);
        }
      }
    }
    lumas.sort((a, b) => a - b);
    const lo = (lumas.length ? lumas[Math.floor(lumas.length * 0.08)] : 70) * 0.5 + 66 * 0.5;
    const hi = Math.max(lo + 48, (lumas.length ? lumas[Math.floor(lumas.length * 0.94)] : 225) * 0.5 + 224 * 0.5);

    const bw = Math.max(1, maxX - minX + 1), bh = Math.max(1, maxY - minY + 1);
    const sc = Math.min(44 / bw, 44 / bh, 1);
    const tw = Math.max(10, Math.round(bw * sc)), th = Math.max(10, Math.round(bh * sc));
    const col = idx % COLS, row = Math.floor(idx / COLS);

    for (let f = 0; f < FRAMES; f++) {
      const src = picks[f];
      const tmp = Buffer.alloc(tw * th * 4);
      for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
        const sx0 = minX + Math.floor((tx * bw) / tw);
        const sx1 = minX + Math.max(Math.floor((tx * bw) / tw) + 1, Math.ceil(((tx + 1) * bw) / tw));
        const sy0 = minY + Math.floor((ty * bh) / th);
        const sy1 = minY + Math.max(Math.floor((ty * bh) / th) + 1, Math.ceil(((ty + 1) * bh) / th));
        let opaque = 0, total = 0, darkCount = 0, sumL = 0;
        for (let sy = sy0; sy < Math.min(h, sy1); sy++) for (let sx = sx0; sx < Math.min(w, sx1); sx++) {
          const si = (sy * w + sx) * 4;
          total++;
          if (src[si + 3] > 127) {
            opaque++;
            const l = 0.299 * src[si] + 0.587 * src[si + 1] + 0.114 * src[si + 2];
            sumL += l;
            if (l < 54) darkCount++;
          }
        }
        if (opaque / Math.max(1, total) < 0.36) continue;
        const avgL = sumL / opaque;
        let tone;
        // Preserve crisp eyes/interior linework only when strongly dark, keeping body shading bright & legible
        if (darkCount >= opaque * 0.65 && avgL < 72) tone = 0;
        else {
          const t = Math.max(0, Math.min(1, (avgL - lo) / (hi - lo)));
          tone = t < 0.24 ? 1 : t < 0.52 ? 2 : t < 0.80 ? 3 : 4;
        }
        const di = (ty * tw + tx) * 4;
        tmp[di] = GREY[tone][0]; tmp[di + 1] = GREY[tone][1]; tmp[di + 2] = GREY[tone][2]; tmp[di + 3] = 255;
      }

      // Draw into cell with crisp 1px dark exterior silhouette outline so it reads clearly over grass and paths
      const cellX = (col * FRAMES + f) * CELL;
      const cellY = row * CELL;
      const ox = cellX + Math.floor((CELL - tw) / 2);
      const oy = cellY + Math.max(1, CELL - 2 - th);
      for (let ty = -1; ty <= th; ty++) for (let tx = -1; tx <= tw; tx++) {
        const px = ox + tx, py = oy + ty;
        if (px < cellX || px >= cellX + CELL || py < cellY || py >= cellY + CELL) continue;
        const inside = tx >= 0 && tx < tw && ty >= 0 && ty < th && tmp[(ty * tw + tx) * 4 + 3] > 127;
        if (inside) {
          const si = (ty * tw + tx) * 4, di = (py * W + px) * 4;
          sheet[di] = tmp[si]; sheet[di + 1] = tmp[si + 1]; sheet[di + 2] = tmp[si + 2]; sheet[di + 3] = 255;
        } else {
          let touch = false;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = tx + dx, ny = ty + dy;
            if (nx >= 0 && nx < tw && ny >= 0 && ny < th && tmp[(ny * tw + nx) * 4 + 3] > 127) { touch = true; break; }
          }
          if (touch) {
            const di = (py * W + px) * 4;
            sheet[di] = GREY[0][0]; sheet[di + 1] = GREY[0][1]; sheet[di + 2] = GREY[0][2]; sheet[di + 3] = 255;
          }
        }
      }
    }
  }

  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "followers.png"));
  console.log("Built followers.png", W, "x", H);
}

/** 5b. Build public/town/trainers-ow.png (504x480: 7x5 trainers, 3 walk frames x 4 dirs of crisp 24x24 pixel art) + public/town/faces.png (266x190). */
async function buildOverworldTrainersAndFaces() {
  const { buf: ow, width: W, height: H } = renderOverworldTrainersSheet();

  const COLS = 7, ROWS = 5;
  const FCELL = 38, FW = COLS * FCELL, FH = ROWS * FCELL;
  const faces = Buffer.alloc(FW * FH * 4);

  for (let i = 0; i < TRAINER_FILES.length; i++) {
    const file = path.join(TRAINERS_DIR, `${TRAINER_FILES[i]}.png`);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width, h = info.height;
    const qFull = quantizeRgba(data, w, h, { outlineCutoff: 58 });
    const b = tightBounds(qFull, w, h);
    const col = i % COLS, row = Math.floor(i / COLS);

    // Crisp 38x38 Trainer Head & Shoulders Portrait for faces.png (chat & HUD avatars)
    const fx0 = col * FCELL, fy0 = row * FCELL;
    for (let y = 0; y < FCELL; y++) for (let x = 0; x < FCELL; x++) {
      const c = (x % 3 === 1 && y % 3 === 1) ? GREY[2] : GREY[3];
      const di = ((fy0 + y) * FW + (fx0 + x)) * 4;
      faces[di] = c[0]; faces[di + 1] = c[1]; faces[di + 2] = c[2]; faces[di + 3] = 255;
    }
    const headH = Math.min(b.h, Math.max(30, Math.round(b.h * 0.58)));
    let hMinX = w, hMaxX = -1;
    for (let y = b.y; y < b.y + Math.min(b.h, Math.round(b.h * 0.42)); y++) for (let x = b.x; x < b.x + b.w; x++) {
      if (qFull[(y * w + x) * 4 + 3] > 127) { if (x < hMinX) hMinX = x; if (x > hMaxX) hMaxX = x; }
    }
    const headCenterX = hMaxX >= hMinX ? Math.round((hMinX + hMaxX) / 2) : b.x + Math.round(b.w / 2);
    const cropX = headCenterX - Math.floor(FCELL / 2);
    const cropY = b.y - 3;
    for (let y = 0; y < FCELL; y++) for (let x = 0; x < FCELL; x++) {
      const sx = cropX + x, sy = cropY + y;
      if (sx < 0 || sx >= w || sy < 0 || sy >= h || sy >= b.y + headH + 8) continue;
      const si = (sy * w + sx) * 4;
      if (qFull[si + 3] < 128) continue;
      const di = ((fy0 + y) * FW + (fx0 + x)) * 4;
      faces[di] = qFull[si]; faces[di + 1] = qFull[si + 1]; faces[di + 2] = qFull[si + 2]; faces[di + 3] = 255;
    }
  }

  await sharp(ow, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "trainers-ow.png"));
  await sharp(faces, { raw: { width: FW, height: FH, channels: 4 } }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(OUT, "faces.png"));
  console.log("Built trainers-ow.png", W, "x", H, "and faces.png", FW, "x", FH);
}

await buildIcons();
await buildFollowers();
await buildPortraits();
await buildFronts();
await buildEmeraldAnims();
await buildTrainers();
await buildOverworldTrainersAndFaces();
await buildPokeball();
console.log("All Pokémon Emerald town sprites built cleanly!");

// Run with node --experimental-strip-types scripts/build-town-battle.mjs [sprite library parent]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { cell, columns, dither, poseStrip } from "./battle-poses.mjs";
import { monsters } from "../lib/town/cast.ts";

const root = process.argv[2] || path.join(os.homedir(), "Downloads");
const out = "public/town/battle";
fs.mkdirSync(out, { recursive: true });
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const sheet = (width, height) => sharp({ create: { width, height, channels: 4, background: transparent } });
const portraits = [];
const raw = (width, height) => ({ raw: { width, height, channels: 4 } });
async function source(file, size) {
  const { data, info } = await sharp(file).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  if (info.width < 10 || info.height < 10) throw Error("Missing pose for " + file);
  const scale = size ? size / Math.max(info.width, info.height) : 1;
  const w = Math.round(info.width * scale),
    h = Math.round(info.height * scale);
  const resized = await sharp(data).resize(w, h, { kernel: "nearest" }).png().toBuffer();
  const rgba = await sheet(96, 96)
    .composite([{ input: resized, left: Math.floor((96 - w) / 2), top: 96 - h }])
    .raw()
    .toBuffer();
  return { pixels: dither(rgba, 96), size: Math.max(w, h), h };
}
// Load a compact sheet per team member instead of decoding the entire cast on a phone.
for (const [slot, mon] of monsters.entries()) {
  const poses = [];
  for (const back of [0, 1]) {
    const file = path.join(root, "Pokémon", "BW", back ? "back" : "", mon.dex + ".png");
    const main = await source(file);
    const alt = path.join(root, "Pokémon", "DPPt", "Male Frame 2", mon.dex + ".png");
    const extra = !back && fs.existsSync(alt) ? (await source(alt, main.size)).pixels : main.pixels;
    poses.push(poseStrip(mon, back, main.pixels, extra));
    if (!back) {
      const { data, info } = await sharp(main.pixels, raw(96, 96))
        .trim({ threshold: 1 })
        .resize(62, 62, { fit: "inside", kernel: "nearest" })
        .png()
        .toBuffer({ resolveWithObject: true });
      portraits.push({
        input: data,
        left: (slot % 7) * 64 + Math.floor((64 - info.width) / 2),
        top: Math.floor(slot / 7) * 64 + Math.floor((64 - info.height) / 2),
      });
    }
  }
  await sharp(Buffer.concat(poses), raw(cell * columns, cell * 2))
    .png({ palette: true })
    .toFile(out + "/" + mon.dex + ".png");
}
await sheet(448, Math.ceil(monsters.length / 7) * 64)
  .composite(portraits)
  .png({ palette: true })
  .toFile(out + "/portraits.png");

const stage = path.join(root, "DS _ DSi - Pokemon Platinum - Backgrounds - Battle Backgrounds.png");
const intro = path.join(root, "Game Boy Advance - Pokemon Emerald - Miscellaneous - Battle Introductions.png");
const pieces = [];
for (const [i, row] of [0, 1, 4].entries()) {
  const crop = (left, top, width, height) => sharp(stage).extract({ left, top, width, height }).png().toBuffer();
  pieces.push({ input: await crop(0, 168 * row + 16, 768, 152), left: 0, top: i * 232 });
  pieces.push({ input: await crop(768, 96 * row + 16, 768, 80), left: 0, top: i * 232 + 152 });
  pieces.push({
    input: await sharp(intro)
      .extract({ left: i === 0 ? 2 : 264, top: i === 2 ? 194 : 106, width: 256, height: i === 2 ? 66 : 80 })
      .png()
      .toBuffer(),
    left: i * 256,
    top: 696,
  });
}
const arena = await sheet(768, 776).composite(pieces).raw().toBuffer();
await sharp(dither(arena, 768, true), raw(768, 776))
  .png({ palette: true })
  .toFile(out + "/arenas.png");

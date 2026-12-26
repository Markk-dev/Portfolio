import sharp from "sharp";
import { fileURLToPath } from "node:url";

const root = new URL("../public/town/wild/", import.meta.url);
for (const name of ["pikachu", "treecko", "torchic", "mudkip", "victini"]) {
  await sharp(fileURLToPath(new URL(`source/${name}.png`, root)))
    .greyscale().png().toFile(fileURLToPath(new URL(`${name}.png`, root)));
}

// The supplied Eevee sheet uses a white matte and 36px spacing. Extract a step cycle
// for each facing on the same 32px grid used by the other grass visitors.
const eevee = fileURLToPath(new URL("source/eevee.png", root));
const frames = [];
for (const [row, start] of [0, 2, 2, 4].entries()) {
  for (const [frame, offset] of [0, 1, 0, 1].entries()) {
    const left = (frame === 3 ? 2 : offset) * 36, top = start * 36;
    const raw = await sharp(eevee).extract({ left, top, width: 32, height: 32 }).ensureAlpha().raw().toBuffer();
    for (let j = 0; j < raw.length; j += 4) {
      if (Math.min(raw[j], raw[j+1], raw[j+2]) > 205) raw[j+3] = 0;
    }
    const input = await sharp(raw, { raw: { width: 32, height: 32, channels: 4 } }).flop(row === 2).greyscale().png().toBuffer();
    frames.push({ input, left: frame * 32, top: row * 32 });
  }
}
await sharp({ create: { width: 256, height: 256, channels: 4, background: "#0000" } })
  .composite(frames).png().toFile(fileURLToPath(new URL("eevee.png", root)));

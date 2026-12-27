import sharp from "sharp";
import { fileURLToPath } from "node:url";

const GREY = [
  [43, 43, 48],    // #2b2b30 outline
  [92, 92, 99],    // #5c5c63
  [140, 140, 147], // #8c8c93
  [182, 182, 188], // #b6b6bc
  [219, 219, 223], // #dbdbdf highlight
];

const root = new URL("../public/town/wild/", import.meta.url);
for (const name of ["pikachu", "treecko", "torchic", "mudkip"]) {
  await sharp(fileURLToPath(new URL(`source/${name}.png`, root)))
    .greyscale().png().toFile(fileURLToPath(new URL(`${name}.png`, root)));
}

// Build crisp 192x48 (4 frames x 48x48) 5-grey monochrome Victini follower/icon sheet from source/victini.png (BW #494).
// Flipped horizontally so frame 0 faces left by default (matching followers.png), with crisp 1px dark exterior outline.
{
  const srcFile = fileURLToPath(new URL("source/victini.png", root));
  const { data, info } = await sharp(srcFile).flop().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sw = info.width, sh = info.height;
  let minX = sw, maxX = -1, minY = sh, maxY = -1;
  const lumas = [];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = (y * sw + x) * 4;
    if (data[i + 3] > 127) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (l >= 62 && l <= 240) lumas.push(l);
    }
  }
  lumas.sort((a, b) => a - b);
  const lo = (lumas.length ? lumas[Math.floor(lumas.length * 0.08)] : 70) * 0.5 + 66 * 0.5;
  const hi = Math.max(lo + 48, (lumas.length ? lumas[Math.floor(lumas.length * 0.94)] : 225) * 0.5 + 224 * 0.5);
  const bw = Math.max(1, maxX - minX + 1), bh = Math.max(1, maxY - minY + 1);
  const sc = Math.min(40 / bw, 40 / bh, 1);
  const tw = Math.max(12, Math.round(bw * sc)), th = Math.max(12, Math.round(bh * sc));

  const renderPose = (scaleX, scaleY) => {
    const pw = Math.max(10, Math.round(tw * scaleX)), ph = Math.max(10, Math.round(th * scaleY));
    const tmp = Buffer.alloc(pw * ph * 4);
    for (let ty = 0; ty < ph; ty++) for (let tx = 0; tx < pw; tx++) {
      const sx0 = minX + Math.floor((tx * bw) / pw);
      const sx1 = minX + Math.max(Math.floor((tx * bw) / pw) + 1, Math.ceil(((tx + 1) * bw) / pw));
      const sy0 = minY + Math.floor((ty * bh) / ph);
      const sy1 = minY + Math.max(Math.floor((ty * bh) / ph) + 1, Math.ceil(((ty + 1) * bh) / ph));
      let opaque = 0, total = 0, darkCount = 0, sumL = 0;
      for (let sy = sy0; sy < Math.min(sh, sy1); sy++) for (let sx = sx0; sx < Math.min(sw, sx1); sx++) {
        const si = (sy * sw + sx) * 4;
        total++;
        if (data[si + 3] > 127) {
          opaque++;
          const l = 0.299 * data[si] + 0.587 * data[si + 1] + 0.114 * data[si + 2];
          sumL += l;
          if (l < 54) darkCount++;
        }
      }
      if (opaque / Math.max(1, total) < 0.36) continue;
      const avgL = sumL / opaque;
      let tone;
      if (darkCount >= opaque * 0.65 && avgL < 72) tone = 0;
      else {
        const t = Math.max(0, Math.min(1, (avgL - lo) / (hi - lo)));
        tone = t < 0.24 ? 1 : t < 0.52 ? 2 : t < 0.80 ? 3 : 4;
      }
      const di = (ty * pw + tx) * 4;
      tmp[di] = GREY[tone][0]; tmp[di + 1] = GREY[tone][1]; tmp[di + 2] = GREY[tone][2]; tmp[di + 3] = 255;
    }
    return { tmp, pw, ph };
  };

  const CELL = 48, FRAMES = 4, W = CELL * FRAMES, H = CELL;
  const sheet = Buffer.alloc(W * H * 4);
  // 4 lively Victory bounce frames: neutral, perk-lift, cheerful hop, landing squash (keeping full 1px V-ear outline intact)
  const poses = [
    { sx: 1.0, sy: 1.0, lift: 0 },
    { sx: 0.98, sy: 1.02, lift: 1 },
    { sx: 0.96, sy: 1.03, lift: 3 },
    { sx: 1.05, sy: 0.95, lift: 0 },
  ];
  poses.forEach(({ sx, sy, lift }, f) => {
    const { tmp, pw, ph } = renderPose(sx, sy);
    const cellX = f * CELL;
    const ox = cellX + Math.floor((CELL - pw) / 2);
    const oy = Math.max(1, CELL - 2 - ph - lift);
    for (let ty = -1; ty <= ph; ty++) for (let tx = -1; tx <= pw; tx++) {
      const px = ox + tx, py = oy + ty;
      if (px < cellX || px >= cellX + CELL || py < 0 || py >= CELL) continue;
      const inside = tx >= 0 && tx < pw && ty >= 0 && ty < ph && tmp[(ty * pw + tx) * 4 + 3] > 127;
      if (inside) {
        const si = (ty * pw + tx) * 4, di = (py * W + px) * 4;
        sheet[di] = tmp[si]; sheet[di + 1] = tmp[si + 1]; sheet[di + 2] = tmp[si + 2]; sheet[di + 3] = 255;
      } else {
        let touch = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = tx + dx, ny = ty + dy;
          if (nx >= 0 && nx < pw && ny >= 0 && ny < ph && tmp[(ny * pw + nx) * 4 + 3] > 127) { touch = true; break; }
        }
        if (touch) {
          const di = (py * W + px) * 4;
          sheet[di] = GREY[0][0]; sheet[di + 1] = GREY[0][1]; sheet[di + 2] = GREY[0][2]; sheet[di + 3] = 255;
        }
      }
    }
  });
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(fileURLToPath(new URL("victini.png", root)));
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

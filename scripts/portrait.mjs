// Makes the portrait from the original cutouts, with the site's fine dither: Mark in black and white in front of the
// red curtain. Both fade out together along the rounded border, so he is neither cut off nor floating.
// Run with: node scripts/portrait.mjs <person cutout.png> <curtain.png> [out folder]
import sharp from "sharp";
const [person, curtain, out = "public"] = process.argv.slice(2), WIDE = 304, TALL = 317;
if (!person || !curtain) throw new Error("Usage: node scripts/portrait.mjs <person cutout.png> <curtain.png> [out folder]");
const LEFT = 0.081; // how far the person moves to the left, so that the shoulders sit in the middle of the curtain
const FADE = 30, ROUND = 54; // how deep the border fades and how round its corners are, in page pixels
const DOTS = { curtain: 0.9, person: 0.17, border: 0.6 }; // how clearly the dither shows
const RED = [[66, 14, 22], [132, 30, 40], [182, 56, 64], [216, 104, 108]]; // the folds of the curtain, from shade to light
const clamp = (n) => Math.min(1, Math.max(0, n)), ease = (n) => { const q = clamp(n); return q * q * q * (q * (q * 6 - 15) + 10); };

// one picture for every common screen, because a stretched one loses its dots
for (const k of [1, 1.25, 1.5, 2, 3]) {
  const w = WIDE * k, h = Math.round(TALL * k), px = w * h, shift = Math.round(w * LEFT), c = Math.PI / 2;
  // the photo is square. Its last row of cloth carries on below it, where the border has nearly gone
  const photo = await sharp(person).ensureAlpha().resize(w, w, { kernel: "lanczos3" }).png().toBuffer();
  const moved = await sharp(photo).extract({ left: shift, top: 0, width: w - shift, height: w - 1 }).extend({ bottom: h - w + 1, extendWith: "copy" }).png().toBuffer();
  const me = await sharp(moved).extend({ right: shift, background: "#0000" }).raw().toBuffer(), grey = Buffer.alloc(px), all = Buffer.alloc(px * 4);
  for (let i = 0; i < px; i++) grey[i] = me[i * 4] * 0.299 + me[i * 4 + 1] * 0.587 + me[i * 4 + 2] * 0.114;
  const soft = await sharp(grey, { raw: { width: w, height: h, channels: 1 } }).blur(1.1 * k).toColourspace("b-w").raw().toBuffer();
  const back = await sharp(curtain).removeAlpha().resize(w, h, { kernel: "lanczos3" }).blur(0.6 * k).raw().toBuffer();
  // the photo ends in the middle of a sleeve. Round the shoulder off just inside the picture, so there is no straight cut
  const from = 0.78, sleeve = (y) => 0.97 + 0.01 * Math.sin(clamp((y - from) / (1 - from)) * Math.PI * 0.75);

  for (let i = 0; i < px; i++) {
    const X = i % w, Y = Math.floor(i / w), x = X / k, y = Y / k;
    // a slanted grid of round dots, the same size on every screen
    const dot = (Math.cos((x + y) * c) + Math.cos((x - y) * c)) / 4, dither = (t, by) => clamp(t + dot * by * Math.pow(clamp(4 * t * (1 - t)), 0.8));
    const L = grey[i] / 255, skin = dither(clamp(clamp(Math.pow(L, 0.82) * 0.93 + 0.045) + (L - soft[i] / 255) * 0.4), DOTS.person) * 255;
    const solid = (me[i * 4 + 3] / 255) * (Y / w > from ? clamp((sleeve(Y / w) - X / w - LEFT) * w + 0.5) : 1);
    const fold = clamp(0.12 + 0.8 * Math.pow(clamp((back[i * 3] / 255 - 0.02) / 0.5), 0.75) + dot * DOTS.curtain) * 3, n = Math.min(2, Math.floor(fold));
    for (let j = 0; j < 3; j++) all[i * 4 + j] = Math.round((RED[n][j] + (RED[n + 1][j] - RED[n][j]) * (fold - n)) * (1 - solid) + skin * solid);
    const a = Math.min(X + 0.5, w - X - 0.5) / k, b = Math.min(Y + 0.5, h - Y - 0.5) / k, far = a < ROUND && b < ROUND ? ROUND - Math.hypot(ROUND - a, ROUND - b) : Math.min(a, b);
    all[i * 4 + 3] = Math.round(dither(ease(far / FADE), DOTS.border) * 255);
  }
  await sharp(all, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 78, alphaQuality: 85 }).toFile(`${out}/portrait-curtain${k > 1 ? `@${k}x` : ""}.webp`);
}

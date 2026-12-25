// Makes the portrait without the curtain: only Mark, in black and white with the site's fine dither, dissolving into the page
// below the collar. One picture serves both themes, because everything around him is see-through.
// Run with: node scripts/portrait-alone.mjs <person cutout.png> [out folder]
import sharp from "sharp";
const [person, out = "public"] = process.argv.slice(2), WIDE = 304, TALL = 317;
if (!person) throw new Error("Usage: node scripts/portrait-alone.mjs <person cutout.png> [out folder]");
const ZOOM = 1.1, LEFT = 0.1, TOP = 0.03; // how large he is, and how much of the empty photo to the left of and above him is left out
const DOTS = 0.26; // how clearly the dither shows
const clamp = (n) => Math.min(1, Math.max(0, n)), ease = (n) => { const q = clamp(n); return q * q * (3 - 2 * q); };

// one picture for every common screen, because a stretched one loses its dots
for (const k of [1, 1.25, 1.5, 2, 3]) {
  const w = WIDE * k, h = Math.round(TALL * k), px = w * h, c = Math.PI / 2, size = Math.round(w * ZOOM);
  const photo = await sharp(person).ensureAlpha().resize(size, size, { kernel: "lanczos3" }).extract({ left: Math.round(LEFT * w), top: Math.round(TOP * w), width: w, height: Math.min(h, size - Math.round(TOP * w)) }).png().toBuffer();
  const me = await sharp(photo).resize(w, h, { fit: "contain", position: "top", background: "#0000", withoutEnlargement: true }).raw().toBuffer(), grey = Buffer.alloc(px), all = Buffer.alloc(px * 4);
  for (let i = 0; i < px; i++) grey[i] = me[i * 4] * 0.299 + me[i * 4 + 1] * 0.587 + me[i * 4 + 2] * 0.114;
  const soft = await sharp(grey, { raw: { width: w, height: h, channels: 1 } }).blur(1.1 * k).toColourspace("b-w").raw().toBuffer();
  for (let i = 0; i < px; i++) {
    const X = i % w, Y = Math.floor(i / w), x = X / k, y = Y / k;
    // a slanted grid of round dots, the same size on every screen
    const dot = (Math.cos((x + y) * c) + Math.cos((x - y) * c)) / 4, dither = (t, by) => clamp(t + dot * by * Math.pow(clamp(4 * t * (1 - t)), 0.8));
    // the dark suit and hair are lifted a little, so they can be told apart from a dark page
    const L = grey[i] / 255, v = dither(clamp(Math.pow(L, 0.78) * 0.83 + 0.115 + (L - soft[i] / 255) * 0.45), DOTS) * 255;
    // he fades from the collar down, and the shoulders go first
    const side = Math.min(x, WIDE - x), low = ease((y - 172) / 64), down = 1 - ease((y - 190) / 110), aside = 1 - low * (1 - ease((side - 20) / 84));
    all.fill(Math.round(v), i * 4, i * 4 + 3); all[i * 4 + 3] = Math.round((me[i * 4 + 3] / 255) * dither(down * aside, 0.35) * 255);
  }
  await sharp(all, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 80, alphaQuality: 90 }).toFile(`${out}/portrait${k > 1 ? `@${k}x` : ""}.webp`);
}

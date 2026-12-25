// Gives a square logo the same pixel dither as the others: light from the top left, shade at the bottom right.
// Run with: node scripts/logo.mjs my-logo.png public/icons/<id>.png
import sharp from "sharp";
const [from, to] = process.argv.slice(2), N = 44, ZOOM = 8, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
if (!from || !to) throw new Error("Usage: node scripts/logo.mjs <logo.png> <out.png>");
const px = await sharp(from).ensureAlpha().resize(N, N, { fit: "cover", kernel: "lanczos3" }).raw().toBuffer();
const clamp = (n) => Math.min(1, Math.max(0, n));
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const i = (y * N + x) * 4, d = (x + y) / 2 / (N - 1), t = BAYER[(y % 4) * 4 + (x % 4)] / 16 + 1 / 32;
  for (let c = 0; c < 3; c++) {
    if (clamp((0.44 - d) / 0.44) * 0.95 > t) px[i + c] += (255 - px[i + c]) * 0.28;
    if (clamp((d - 0.42) / 0.58) * 0.95 > t) px[i + c] *= 0.76;
  }
  px[i + 3] = px[i + 3] > 127 ? 255 : 0;
}
await sharp(px, { raw: { width: N, height: N, channels: 4 } }).resize(N * ZOOM, N * ZOOM, { kernel: "nearest" }).png().toFile(to);

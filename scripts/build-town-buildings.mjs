import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../public/town/buildings/", import.meta.url);
const jobs = [
  { name: "houseA", file: "orange-houses.png", crop: [0, 0, 144, 128], size: [80, 92], bg: "white" },
  { name: "houseB", file: "house-sheet.png", crop: [0, 0, 96, 110], size: [80, 92], bg: "checker" },
  { name: "cafe", file: "shop.png", crop: [0, 0, 112, 143], size: [80, 84], bg: "checker" },
  { name: "lab", file: "house-sheet.png", crop: [0, 109, 96, 99], size: [80, 66], bg: "checker" },
  { name: "hut", file: "cabins.png", crop: [0, 0, 170, 220], size: [56, 60], bg: "alpha" },
  { name: "clocktower", file: "clocktower.png", crop: [0, 0, 232, 381], size: [48, 96], bg: "alpha" },
];
const tones = [43, 92, 140, 182, 214, 236];
function isBackground(r, g, b, kind) {
  if (kind === "alpha") return false;
  const neutral = Math.max(r, g, b) - Math.min(r, g, b);
  if (r >= 220 && g >= 220 && b >= 220 && neutral < 25) return true;
  return kind === "checker" && r >= 178 && r <= 208 && neutral < 5;
}
await mkdir(root, { recursive: true });
for (const job of jobs) {
  const [left, top, width, height] = job.crop;
  const { data, info } = await sharp(fileURLToPath(new URL(`source/${job.file}`, root)))
    .extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const removed = new Uint8Array(width * height), queue = [];
  const mark = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = y * width + x, p = i * 4;
    if (removed[i] || !isBackground(data[p], data[p + 1], data[p + 2], job.bg)) return;
    removed[i] = 1; queue.push(i);
  };
  if (job.bg !== "alpha") {
    for (let x = 0; x < width; x++) { mark(x, 0); mark(x, height - 1); }
    for (let y = 0; y < height; y++) { mark(0, y); mark(width - 1, y); }
    for (let at = 0; at < queue.length; at++) {
      const i = queue[at], x = i % width, y = Math.floor(i / width);
      mark(x - 1, y); mark(x + 1, y); mark(x, y - 1); mark(x, y + 1);
    }
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // These sheets use half-transparent pixels for a rectangular ground shadow.
    if (data[i + 3] < 255 || removed[y * width + x]) { data[i + 3] = 0; continue; }
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const dither = ((x & 1) === (y & 1) ? 5 : -5);
    const tone = tones[Math.max(0, Math.min(tones.length - 1, Math.floor((light + dither) / 43)))];
    data[i] = tone; data[i + 1] = tone; data[i + 2] = Math.min(255, tone + 4);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize(job.size[0], job.size[1], {
      fit: "contain", position: "bottom", kernel: "nearest",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    }).png().toFile(fileURLToPath(new URL(`${job.name}.png`, root)));
}

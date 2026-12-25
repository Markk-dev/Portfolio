// The soft edge of the phone menu while it opens: 8 dots across and 112 down, from full at the top to empty at the bottom, in the same ordered pattern as the portrait.
// Run with: node scripts/menu-dither.mjs   It writes public/menu-dither.png and prints the size.
import sharp from "sharp";
const ACROSS = 8, DOWN = 112, DOT = 9; // each dot is drawn 9 pixels large, so it stays sharp at 3 pixels on any screen
const bayer = (n) => (n === 1 ? [[0]] : (() => { const s = bayer(n / 2), at = (y, x) => 4 * s[y % (n / 2)][x % (n / 2)] + (y < n / 2 ? (x < n / 2 ? 0 : 2) : x < n / 2 ? 3 : 1); return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => at(y, x))); })());
const order = bayer(8), W = ACROSS * DOT, H = DOWN * DOT, out = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const row = Math.floor(y / DOT), left = 1 - (row + 0.5) / DOWN, soft = left * left * (3 - 2 * left); if (soft > (order[row % 8][Math.floor(x / DOT)] + 0.5) / 64) out[(y * W + x) * 4 + 3] = 255; }
const info = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, colours: 2, compressionLevel: 9 }).toFile("public/menu-dither.png"); console.log(info.width, info.height, info.size, "bytes");

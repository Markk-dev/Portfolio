// Draws the pixel cursors into /public/cursor.
// Run with: node scripts/cursors.mjs
import sharp from "sharp";

// ---- cursors: X outline, . fill ----
const arrow = "X|XX|X.X|X..X|X...X|X....X|X.....X|X......X|X.......X|X........X|X.....XXXXX|X..X..X|X.X X..X|XX  X..X|X    X..X|     XX";
const hand = "    XX|   X..X|   X..X|   X..X|   X..XXX|   X..X..XXX|XX X..X..X..X|X..X..X..X..X|X...........X| X..........X|  X.........X|  X........X|   X.......X|   XXXXXXXXX";
for (const [name, map] of [["arrow", arrow], ["hand", hand]]) {
  const rows = map.split("|"), w = Math.max(...rows.map((r) => r.length)), h = rows.length, px = Buffer.alloc(w * h * 4);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== " ") px.set(c === "X" ? [12, 12, 15, 255] : [244, 244, 245, 255], (y * w + x) * 4); }));
  for (const [scale, end] of [[1, ""], [2, "@2x"], [3, "@3x"]]) await sharp(px, { raw: { width: w, height: h, channels: 4 } }).resize(w * scale, h * scale, { kernel: "nearest" }).png({ palette: true }).toFile(`public/cursor/${name}${end}.png`);
  console.log(name, w, h);
}

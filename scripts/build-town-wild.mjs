import sharp from "sharp";
import { fileURLToPath } from "node:url";

const root = new URL("../public/town/wild/", import.meta.url);
for (const name of ["pikachu", "treecko", "torchic", "mudkip", "victini"]) {
  await sharp(fileURLToPath(new URL(`source/${name}.png`, root)))
    .greyscale().png().toFile(fileURLToPath(new URL(`${name}.png`, root)));
}

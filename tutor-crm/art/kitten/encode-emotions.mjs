// Run after the full Blender render in emotions.py.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
for (const name of ["offline", "curious", "happy"]) {
  const img = sharp(resolve(root, ".tools/launch/cats/cat-" + name + ".png"));
  const meta = await img.metadata();
  if (meta.width !== 960 || meta.height !== 768 || !meta.hasAlpha)
    throw Error("Full RGBA render required for " + name);
  const output = await img
    .resize(640, 512)
    .webp({ quality: 91, alphaQuality: 95, effort: 5 })
    .toFile(resolve(root, "public/cat-" + name + ".webp"));
  console.log(name, output.width, output.height, output.size);
}

// The same master supplies the web, monochrome header masks and install icons.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
const mark = await readFile("design/brand/mark.svg", "utf8");
const favicon = mark.replace(
  />/,
  "><style>@media(prefers-color-scheme:dark){path{fill:#ffdc81}}</style>",
);
for (const path of ["public/mark.svg", "public/brand.svg"])
  await writeFile(path, mark);
for (const path of ["design/brand/favicon.svg", "public/favicon.svg"])
  await writeFile(path, favicon);
const tile = mark
  .replace("#115849", "#ffda7c")
  .replace("0 0 32 32", "-12 -12 56 56")
  .replace(
    />/,
    '><rect x="-12" y="-12" width="56" height="56" fill="#103f37"/>',
  );
for (const px of [32, 180, 192, 512]) {
  const svg = (px === 32 ? mark : tile).replace(
    "<svg ",
    `<svg width="${px * 3}" height="${px * 3}" `,
  );
  const icon = sharp(Buffer.from(svg)).resize(px);
  if (px !== 32) icon.removeAlpha();
  await icon.png().toFile("public/" + px + ".png");
}

// Each cabinet has a stable launch URL on its own host. Give it a distinct
// silhouette even if the Home Screen uses a monochrome tint.
const labels = JSON.parse(await readFile("app/home-labels.json", "utf8"));
const template = JSON.parse(
  await readFile("public/manifest.webmanifest", "utf8"),
);
for (const [role, label] of Object.entries(labels)) {
  const dir = "public/" + role;
  await mkdir(dir, { recursive: true });
  const student = role === "student";
  const bg = student ? "#ffda7c" : "#103f37";
  const fg = student ? "#103f37" : "#ffda7c";
  const master = await readFile("design/brand/" + role + ".svg", "utf8");
  const graphic = master
    .replace("#115849", fg)
    .replace("0 0 32 32", "-10 -10 52 52")
    .replace(
      />/,
      '><rect x="-10" y="-10" width="52" height="52" fill="' + bg + '"/>',
    );
  await writeFile(dir + "/favicon.svg", graphic);
  for (const px of [32, 180, 192, 512]) {
    const svg = graphic.replace(
      "<svg ",
      `<svg width="${px * 3}" height="${px * 3}" `,
    );
    await sharp(Buffer.from(svg))
      .resize(px)
      .removeAlpha()
      .png()
      .toFile(dir + "/" + px + ".png");
  }
  const manifest = {
    ...template,
    id: "/",
    name: label,
    short_name: label,
    icons: template.icons.map(({ sizes, type }) => ({
      src: "/" + role + "/" + sizes.split("x")[0] + ".png",
      sizes,
      type,
      purpose: "any",
    })),
  };
  await writeFile(
    dir + "/manifest.webmanifest",
    JSON.stringify(manifest, null, 2) + "\n",
  );
}

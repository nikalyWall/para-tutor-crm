const sharp = require("sharp"),
  fs = require("fs");
const num = (n, size = 3) => {
  const a = Buffer.alloc(size);
  a.writeUIntLE(n, 0, size);
  return a;
};
const chunk = (id, ...parts) => {
  const data = Buffer.concat(parts);
  return Buffer.concat([
    Buffer.from(id),
    num(data.length, 4),
    data,
    Buffer.alloc(data.length % 2),
  ]);
};
const source = (i) =>
  __dirname + "/frames/f" + String(i).padStart(4, "0") + ".png";
async function clock() {
  const frames = [];
  for (let i = 0; i < 144; i++) {
    const crop = i
      ? { top: 78, left: 174, width: 112, height: 112 }
      : { top: 0, left: 0, width: 448, height: 308 };
    const { left, top, width, height } = crop;
    const svg =
      Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><g transform="translate(${230 - left} ${134 - top}) scale(1 .958)" stroke-linecap="round">
<path transform="rotate(${-57 + i * 2.5})" d="M0 0V-33" stroke="#226b5c" stroke-width="9"/>
<path transform="rotate(${36 + i * 30})" d="M0 0V-48" stroke="#d26335" stroke-width="7"/>
<circle r="9" fill="#ed962e"/><circle cx="-2" cy="-2" r="6" fill="#ffbf59"/></g></svg>`);
    const pic = await sharp(source(1))
      .extract(crop)
      .composite([{ input: svg }])
      .webp({ quality: 90 })
      .toBuffer();
    const offset =
      pic.toString("ascii", 12, 16) === "VP8X" ? 20 + pic.readUInt32LE(16) : 12;
    frames.push(
      chunk(
        "ANMF",
        num(left / 2),
        num(top / 2),
        num(width - 1),
        num(height - 1),
        num(1250),
        Buffer.from([2]),
        pic.subarray(offset),
      ),
    );
  }
  const file = chunk(
    "RIFF",
    Buffer.from("WEBP"),
    chunk("VP8X", num(18, 4), num(447), num(307)),
    chunk("ANIM", Buffer.alloc(6)),
    ...frames,
  );
  fs.writeFileSync("public/bell-live.webp", file);
  console.log(
    file.length,
    (await sharp(file, { animated: true }).metadata()).pages,
  );
}
clock();

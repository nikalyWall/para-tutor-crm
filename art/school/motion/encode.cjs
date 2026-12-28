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
async function encode(name, start, count) {
  const frames = [];
  for (let i = 0; i < count; i++) {
    const crop =
      i === 0
        ? { left: 0, top: 0, width: 448, height: 308 }
        : name === "pencils"
          ? { left: 118, top: 12, width: 198, height: 150 }
          : { left: 108, top: 0, width: 236, height: 270 };
    const { left, top, width, height } = crop;
    const frame = await sharp(source(i + start))
      .extract(crop)
      .webp({ quality: 85, alphaQuality: 90, effort: 5 })
      .toBuffer();
    let offset = 12;
    if (frame.toString("ascii", 12, 16) === "VP8X")
      offset += 8 + frame.readUInt32LE(16);
    const ms =
      name === "pencils"
        ? Math.round(
            68 + 120 * Math.pow(Math.cos((i * Math.PI * 2) / count - 0.35), 8),
          )
        : Math.round(
            72 + 30 * Math.pow(Math.sin((i * Math.PI * 2) / count), 4),
          );
    frames.push(
      chunk(
        "ANMF",
        num(left / 2),
        num(top / 2),
        num(width - 1),
        num(height - 1),
        num(ms),
        Buffer.from([2]),
        frame.subarray(offset),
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
  fs.writeFileSync("public/" + name + "-live.webp", file);
  console.log(
    name,
    file.length,
    (await sharp(file, { animated: true }).metadata()).pages,
  );
}
async function clock() {
  const pic = (
    await sharp(source(1)).webp({ quality: 93 }).toBuffer()
  ).toString("base64");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="448" height="308" viewBox="0 0 448 308">
<image width="448" height="308" xlink:href="data:image/webp;base64,${pic}"/>
<g transform="translate(230 134) scale(1 .958)" stroke-linecap="round">
<g transform="rotate(-60)"><path d="M0 0V-33" stroke="#226b5c" stroke-width="9"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="432s" repeatCount="indefinite"/></path></g>
<g transform="rotate(42)"><path d="M0 0V-48" stroke="#d26335" stroke-width="7"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="36s" repeatCount="indefinite"/></path></g>
<circle r="9" fill="#ed962e"/><circle cx="-2" cy="-2" r="6" fill="#ffbf59"/></g></svg>`;
  fs.writeFileSync("public/bell-live.svg", svg);
}
(async () => {
  await clock();
  await encode("pencils", 2, 48);
  await encode("bloom", 50, 72);
})();

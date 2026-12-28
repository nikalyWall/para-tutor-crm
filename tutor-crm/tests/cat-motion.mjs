import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const report = JSON.parse(
  readFileSync(new URL("../art/kitten/motion-checks.json", import.meta.url), "utf8"),
);

// Inspect the WebP container and alpha metadata without decoding any pixels.
function* chunks(buffer, offset, file) {
  while (offset < buffer.length) {
    assert(offset + 8 <= buffer.length, file + " · обрезан заголовок блока");
    const tag = buffer.toString("latin1", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2); // RIFF pads odd sizes to an even offset.
    assert(offset <= buffer.length, file + " · обрезан блок " + tag);
    yield [tag, buffer.subarray(start, start + size)];
  }
}

function inspect(file, bytes) {
  assert.equal(bytes.toString("latin1", 0, 4), "RIFF", file);
  assert.equal(bytes.toString("latin1", 8, 12), "WEBP", file);
  assert.equal(
    bytes.readUInt32LE(4) + 8,
    bytes.length,
    file + " · размер RIFF",
  );

  let width, height, loops;
  let frames = 0,
    duration = 0,
    alpha = false;
  for (const [tag, data] of chunks(bytes, 12, file)) {
    if (tag === "VP8X") {
      assert(!width && data.length === 10, file + " · неверный VP8X");
      assert.equal(
        data[0] & 0x12,
        0x12,
        file + " · нужны анимация и альфа-канал",
      );
      width = data.readUIntLE(4, 3) + 1;
      height = data.readUIntLE(7, 3) + 1;
      assert.deepEqual([width, height], [320, 256], file);
    } else if (tag === "ANIM") {
      assert(
        width && loops === undefined && data.length === 6,
        file + " · неверный ANIM",
      );
      loops = data.readUInt16LE(4);
      assert.equal(loops, 1, file + " · ожидается однократное воспроизведение");
    } else if (tag === "ANMF") {
      assert(loops && data.length >= 16, file + " · неверный ANMF");
      const x = data.readUIntLE(0, 3) * 2;
      const y = data.readUIntLE(3, 3) * 2;
      const w = data.readUIntLE(6, 3) + 1;
      const h = data.readUIntLE(9, 3) + 1;
      const ms = data.readUIntLE(12, 3);
      assert(
        x + w <= width && y + h <= height,
        file + " · кадр выходит за границы",
      );
      assert.equal(ms, 50, file + " · длительность кадра");
      let images = 0;
      for (const [type, payload] of chunks(data, 16, file)) {
        if (type === "ALPH" && payload.length > 1) alpha = true;
        if (type === "VP8 " || type === "VP8L") {
          assert(payload.length >= 5, file + " · обрезаны данные кадра");
          if (type === "VP8L" && payload[4] & 0x10) alpha = true;
          images++;
        }
      }
      assert.equal(images, 1, file + " · ожидается одно изображение в кадре");
      frames++;
      duration += ms;
    }
  }
  assert(alpha, file + " · нет данных альфа-канала");
  assert.equal(frames, 56, file);
  assert.equal(duration, 2800, file);
  console.log(
    `${file} · ${width} × ${height} · ${frames} кадров · ${duration} мс · один показ · ${bytes.length} байт`,
  );
}

let total = 0;
for (const name of ["offline", "curious", "happy"]) {
  const file = `cat-${name}-live.webp`;
  const bytes = readFileSync(new URL("../public/" + file, import.meta.url));
  const clip = report.clips[name];
  assert.equal(clip.file, file);
  assert.equal(bytes.length, clip.bytes, file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), clip.sha256, file);
  assert.equal(clip.sizes_checked, 56 * 24);
  assert(clip.max_edge_alpha < 0.05, file);
  inspect(file, bytes);
  total += bytes.length;
}
console.log(
  `Всего три анимации · ${total} байт (${(total / 1024).toFixed(1)} КиБ)`,
);

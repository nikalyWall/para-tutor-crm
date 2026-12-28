// Run from the app root. Input: the 108 straight RGBA PNGs from Blender.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import assert from "node:assert/strict";

const src = process.argv[2] || ".local/optics/render";
const out = "outputs/Loupe";
const web = "public/loupe";
for (const dir of [out, web]) mkdirSync(dir, { recursive: true });
const frame = (n) => join(src, "frame_" + String(n).padStart(4, "0") + ".png");
for (let i = 1; i <= 108; i++) {
  const { width, height, hasAlpha, depth } = await sharp(frame(i)).metadata();
  assert.deepEqual(
    [width, height, hasAlpha, depth],
    [1200, 960, true, "ushort"],
    frame(i),
  );
}
function encode(output, ...args) {
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-threads",
      "2",
      "-filter_threads",
      "2",
      ...args,
      "-threads",
      "3",
      output,
    ],
    { stdio: "inherit" },
  );
  console.log(output, (statSync(output).size / 1e6).toFixed(2), "MB");
}
const source = (first = 1) => [
  "-framerate",
  "24",
  "-start_number",
  String(first),
  "-i",
  join(src, "frame_%04d.png"),
];
const master = out + "/Para-Loupe-4444.mov";
copyFileSync(frame(1), out + "/Para-Loupe.png");
await sharp(frame(1))
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toFile(web + "/rest.png");
encode(
  master,
  ...source(),
  "-i",
  "art/loupe/meow.wav",
  "-map",
  "0:v",
  "-map",
  "1:a",
  "-vf",
  "scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le",
  "-c:v",
  "prores_ks",
  "-profile:v",
  "4444",
  "-alpha_bits",
  "16",
  "-tag:v",
  "ap4h",
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "iec61966-2-1",
  "-af",
  "volume=9dB,adelay=3000:all=1,apad=whole_dur=4.5",
  "-ar",
  "48000",
  "-c:a",
  "pcm_s24le",
  "-movflags",
  "+faststart",
);
encode(
  out + "/Para-Loupe-preview.mp4",
  "-f",
  "lavfi",
  "-i",
  "color=c=0x19191a:s=1200x960:r=24:d=4.5",
  "-i",
  master,
  "-filter_complex",
  "[1:v]format=rgba[cat];[0:v][cat]overlay=alpha=straight:format=rgb:shortest=1,format=yuv420p[preview]",
  "-map",
  "[preview]",
  "-map",
  "1:a",
  "-c:v",
  "libx264",
  "-crf",
  "14",
  "-preset",
  "fast",
  "-movflags",
  "+faststart",
  "-c:a",
  "aac",
  "-b:a",
  "192k",
);
for (const [name, first, total] of [
  ["inspect", 1, 72],
  ["meow", 73, 36],
]) {
  encode(
    web + "/" + name + ".webp",
    ...source(first),
    "-frames:v",
    String(total),
    "-vf",
    "format=bgra",
    "-c:v",
    "libwebp_anim",
    "-quality",
    "91",
    "-compression_level",
    "4",
    "-loop",
    "1",
  );
}
encode(
  out + "/Para-Loupe-animated.png",
  ...source(),
  "-vf",
  "format=rgba",
  "-c:v",
  "apng",
  "-compression_level",
  "6",
  "-plays",
  "0",
  "-f",
  "apng",
);

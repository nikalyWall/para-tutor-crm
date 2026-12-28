import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const base = new URL("../", import.meta.url);
const titles = [
  "Первый экран и навигация",
  "Логотипы клиентов",
  "Sana Learn",
  "Отзыв Spotify",
  "Платформа Sana",
  "Sana AI Summit",
  "Подвал сайта",
];
const number = new Intl.NumberFormat("ru-RU");
const percent = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rate = (different, total) =>
  different && different / total < 0.00005
    ? "&lt; 0,01 %"
    : percent.format(different / total);

async function png(file) {
  const bytes = await readFile(
    new URL(
      (String(file).startsWith("actual") ? ".tools/sana/" : "design/sana/") +
        file +
        ".png",
      base,
    ),
  );
  const { data, info } = await sharp(bytes)
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    ...info,
    data,
    src: "data:image/png;base64," + bytes.toString("base64"),
  };
}

let total = 0,
  different = 0;
const sections = [];
for (const [index, title] of titles.entries()) {
  const id = index + 1;
  const [a, b] = await Promise.all([png(id), png("actual" + id)]);
  const { width, height } = a;
  if (
    width !== b.width ||
    height !== b.height ||
    a.channels !== 3 ||
    b.channels !== 3
  )
    throw Error("Размеры или каналы не совпадают в секции " + id);
  const pixels = width * height;
  let count = 0;
  for (let i = 0; i < pixels * 3; i += 3) {
    const delta =
      Math.abs(a.data[i] - b.data[i]) +
      Math.abs(a.data[i + 1] - b.data[i + 1]) +
      Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (delta > 36) count++;
  }
  total += pixels;
  different += count;
  function figure(image, label, side) {
    return `<button data-side="${side}" aria-label="Увеличить. ${title}, ${label}"><span>${label}</span>
      <img alt="${label} — ${title}" width="${width}" height="${height}" src="${image.src}"></button>`;
  }
  sections.push(`<section><header><h2>${id}. ${title}</h2><small>${width} × ${height} px</small>
    <strong title="${number.format(count)} из ${number.format(pixels)} пикселей">${rate(count, pixels)}</strong></header>
    <div class="pair">${figure(a, "Эталон", 0)}${figure(b, "Сборка React", 1)}</div></section>`);
  console.log(id, title, rate(count, pixels));
}
const html = `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:">
<title>Sana · Сравнение семи секций</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f5f4;color:#171719;font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(94%,1760px);margin:clamp(24px,4vw,72px) auto}h1,h2,p{margin:0}
h1{font-size:clamp(32px,4.4vw,68px);font-weight:550;letter-spacing:-.04em;line-height:1.04}
h2{font-size:clamp(20px,2vw,30px);letter-spacing:-.025em;font-weight:550;line-height:1.2}
p{margin-top:16px;max-width:76ch;color:#47474e}b,strong{font-weight:600}b{color:#111}
section{margin-top:44px;border-top:1px solid #d6d6d6;padding-top:24px}
header,.bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
small,button span{font-size:14px;color:#5d5d62}strong{margin-left:auto;font-size:20px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:12px;align-items:start}
button{color:inherit;background:transparent;cursor:pointer;border:none;padding:0;font:inherit;text-align:left;min-width:0}
.pair button{cursor:zoom-in}.pair img{border:1px solid #dedee0;margin-top:8px}.pair button:hover img{border-color:#666}
img{display:block;width:100%;height:auto}button:focus-visible{outline:3px solid #0055e1;outline-offset:3px}
dialog{background:#161619;color:#fff;border:0;border-radius:12px;padding:0;width:96vw;max-width:96vw;height:94dvh;max-height:94dvh}
dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:#000b}body:has(dialog[open]){overflow:hidden}
.bar{padding:12px 16px;gap:8px}.bar h2{margin-right:auto;font-size:18px}
.bar button{background:#2e2e33;min-height:44px;padding:8px 12px;border-radius:8px;font-size:14px}
.bar button[aria-pressed=true]{background:white;color:#111}.bar button:hover{outline:1px solid #999}
.viewer{flex:1;overflow:auto;overscroll-behavior:contain}.viewer img{margin:auto;max-width:100%;width:auto}.viewer.full img{max-width:none}
@media(max-width:720px){main{width:calc(100% - 32px)}.pair{grid-template-columns:1fr}header h2,.bar h2{width:100%}.bar{padding:12px}.bar button{font-size:13px;padding:6px 9px}section{margin-top:28px;padding-top:16px}}
</style></head>
<body><main>
<h1>Sana · Семь секций</h1>
<p>Исходная светлая сборка React и эталоны 21st. Для сравнения зафиксированы начальные логотипы, раскрытая секция платформы и кадр видео на отметке 1,85 с.</p>
<p>У <b>${rate(different, total)}</b> пикселей среднее абсолютное расхождение по трём каналам RGB превышает 12 из 255. Всего проверено ${number.format(total)} пикселей.</p>
<p>Нажмите на снимок, чтобы увеличить его. В открытом окне можно переключаться между кадрами стрелками клавиатуры и смотреть их в масштабе 1:1.</p>
${sections.join("\n")}
</main>
<dialog aria-labelledby="title"><div class="bar"><h2 id="title"></h2>
<button id="original">Эталон</button><button id="actual">Сборка</button>
<button id="zoom" aria-pressed="false">1:1</button><button id="close">Закрыть</button></div>
<div class="viewer" tabindex="0"><img alt=""></div></dialog>
<script>
const dialog = document.querySelector('dialog'), view = dialog.querySelector('.viewer'), image = view.querySelector('img');
const options = [dialog.querySelector('#original'), dialog.querySelector('#actual')];
const zoom = dialog.querySelector('#zoom');
let sources;
function select(side){
 const target = sources[side];
 image.src = target.src; image.alt = target.alt;
 options.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===side)));
}
document.querySelectorAll('.pair button').forEach(button=>button.onclick=()=>{
 const section=button.closest('section');
 sources=section.querySelectorAll('img');
 dialog.querySelector('h2').textContent=section.querySelector('h2').textContent;
 view.classList.remove('full');zoom.setAttribute('aria-pressed','false');
 select(Number(button.dataset.side));dialog.showModal();view.scrollTo(0,0);
});
options.forEach((button,i)=>button.onclick=()=>select(i));
dialog.onkeydown=e=>{
 if (e.key==='ArrowLeft'||e.key==='ArrowRight') {e.preventDefault();select(Number(e.key==='ArrowRight'))}
};
zoom.onclick=()=>zoom.setAttribute('aria-pressed',String(view.classList.toggle('full')));
dialog.querySelector('#close').onclick=()=>dialog.close();
</script></body></html>`;
await mkdir(new URL("outputs/", base), { recursive: true });
const out = new URL("outputs/Сравнение Sana.html", base);
await writeFile(out, html);
console.log(fileURLToPath(out), rate(different, total), different, total);

// Build a standalone contact sheet from actual Playwright screenshots. No web fonts or analytics.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("../",import.meta.url)));
const dir=resolve(process.env.CAT_OUTPUT||".lookbook");
const read=name=>readFileSync(name,"utf8");
const out="outputs/Пара — сравнение стилей.html";
const themes=[
 ["mint","Мята","Светлый кабинет с крупными заголовками, боковым меню и котёнком."],
 ["tempo","Ритм","Компактное расписание, синяя панель урока и горизонтальное меню."],
 ["dusk","Вечер","Тёмный фон, персиковые акценты и сводка недели над заявками."],
 ["glass","Стекло","Глубокий чёрный фон, графитовые панели и полупрозрачное меню в духе Apple."],
];
const screens=[
 ["","Сегодня"],["week","Расписание"],["requests","Заявки"],["students","Ученики"],["ledger","Табель"],["student","Ученик"],["family","Родитель"]
];
const devices=["desktop","phone"];
const report=JSON.parse(read(resolve(dir,"lookbook.json")));
if(report.failures.length)throw Error("Fix the failed screen checks before generating the gallery");
const shots={};
for(const [theme] of themes){
 for(const device of devices){
   for(const [section] of screens){
     const key=[theme,device,section].filter(Boolean).join("-");
     if(!report.pages[key])throw Error("Missing test page: "+key);
     const jpg=readFileSync(resolve(dir,key+".jpg"));
     if(jpg[0]!==255||jpg[1]!==216)throw Error("Invalid screenshot: "+key);
     shots[key]="data:image/jpeg;base64,"+jpg.toString("base64");
   }
 }
}
const mark="data:image/svg+xml;base64,"+readFileSync("public/mark.svg").toString("base64");
const css=["latin","cyrillic"].map(subset=>{
 const path="node_modules/@fontsource-variable/manrope/files/manrope-"+subset+"-wght-normal.woff2";
 return '@font-face{font-family:Manrope;src:url(data:font/woff2;base64,'+readFileSync(path).toString("base64")+') format("woff2");font-weight:200 800;font-style:normal;unicode-range:'+(subset==="latin"?"U+0000-024F,U+2000-206F":"U+0400-052F")+'}';
}).join("");
const licenses=read("node_modules/@fontsource-variable/manrope/LICENSE").replaceAll("--","–");
const html=read("practice/lookbook.html")
 .replaceAll("{{MARK}}",mark)
 .replace("{{FONT}}",css)
 .replace("{{LICENSE}}",()=>licenses)
 .replace("{{GALLERY}}",()=>JSON.stringify({shots,themes,screens}));
mkdirSync("outputs",{recursive:true});
writeFileSync(out,html);
console.log("Gallery",Object.keys(shots).length,"actual captures",Math.ceil(Buffer.byteLength(html)/1024),"KiB");

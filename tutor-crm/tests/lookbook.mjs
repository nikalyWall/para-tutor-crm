// Compare the genuine self-contained demos in Chrome. Run on a remote test host.
import { chromium } from "playwright-core";
import { mkdirSync,writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {contrastReport} from "./contrast.mjs";

const dir=process.env.CAT_OUTPUT||".lookbook";
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
const url=pathToFileURL(resolve("outputs/Пара — четыре стиля.html")).href;
const names=["mint","tempo","dusk","glass"];
const details={browser:browser.version(),failures:[],pages:{}};
const pages={
 desktop:[1440,900],
 phone:[390,844],
 small:[320,568],
 android:[360,800],
 plus:[430,932],
 landscape:[844,390],
 tablet:[768,1024],
 laptop:[1024,768],
 wide:[1920,1080]
};
async function capture(look,size){
 const [width,height]=pages[size];
 const touch=["phone","small","android","plus","tablet","landscape"].includes(size);
 const c=await browser.newContext({locale:"ru-RU",timezoneId:"Europe/Moscow",viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,reducedMotion:"reduce",offline:true});
 const page=await c.newPage();
 const key=look+"-"+size;
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e).slice(0,200)));
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200))});
 page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("Network access: "+r.url().slice(0,80))});
 page.setDefaultTimeout(7500);
 try {
   await page.goto(url+"?look="+look);
   await page.locator("html[data-look="+look+"] .studio-board").waitFor();
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
   const pageinfo=async()=>await page.evaluate(()=>{
     const visible=e=>e.getBoundingClientRect().width>0;
     const controls=[...document.querySelectorAll("button,input,select,textarea,a.btn")].filter(visible);
     const bad=controls.filter(el=>el.scrollWidth>el.clientWidth+3 && getComputedStyle(el).overflowX!=="auto");
     const rect=el=>[el.className,el.innerText?.trim().slice(0,25),el.clientWidth,el.scrollWidth];
     // Native checkboxes also toggle on the entire associated label.
     const short=controls.filter(el=>Math.max(el.getBoundingClientRect().height,...Array.from(el.labels||[],l=>l.getBoundingClientRect().height))<43.9);
     return {title:document.title,width:document.documentElement.scrollWidth,bad:bad.map(rect).slice(0,6),short:short.map(rect).slice(0,4)};
   });
   const shot=async(label=key)=>{
     let info=await pageinfo();
     info.contrast=await page.evaluate(contrastReport);
     if(info.width>width+1||info.bad.length||info.short.length)errors.push([label,info]);
     details.pages[label]=info;
     await page.screenshot({path:dir+"/"+label+".jpg",quality:91,animations:"disabled",scale:"css"});
   };
   await shot();
   if(process.argv.includes("--sections")){
     for(const [section,label] of [["week","Расписание"],["requests","Заявки"],["students","Ученики"],["ledger","Табель"]]){
       await page.locator(".studio-tabs").getByRole("button",{name:new RegExp(label)}).click();
       await page.locator(".try-work").waitFor();
       await shot(key+"-"+section);
     }
     for(const [section,label] of [["student","Ученик"],["family","Родитель"]]){
       await page.locator(".look-roles").getByRole("button",{name:label}).click();
       await page.locator(".studio-person").waitFor();
       await shot(key+"-"+section);
     }
   }
 }catch(e){errors.push(String(e).slice(0,330))}
 finally{
  if(errors.length)details.failures.push({key,errors});
  console.log(key,errors.length?JSON.stringify(errors).slice(0,450):"ok");
  await c.close();
  writeFileSync(dir+"/lookbook.json",JSON.stringify(details,null,2))
 }
}
try {
 const sizes=process.argv.slice(2).filter(s=>s in pages);
 const which=process.argv.slice(2).filter(s=>names.includes(s));
 for(const size of sizes.length?sizes:Object.keys(pages))for (const look of which.length?which:names)await capture(look,size);
}finally{await browser.close()}
console.log("Lookbook",Object.keys(details.pages).length,"pages",details.failures.length,"failures");
if(details.failures.length)process.exitCode=1;

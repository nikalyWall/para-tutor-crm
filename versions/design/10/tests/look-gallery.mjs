import {chromium} from "playwright-core";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
const url=pathToFileURL(resolve("outputs/Пара — сравнение стилей.html")).href;
const result={browser:browser.version(),sizes:[],errors:[]};
try{
 for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390],[1024,768]]){
   const touch=width<960;
   const page=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch,locale:"ru-RU"});
   const el=s=>page.locator(s);
   const hit=async l=>touch?l.tap():l.click();
   const testWidth=async label=>{const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(over<2,[width,label,"overflow",over].join(" "))};
   page.setDefaultTimeout(7500);
   page.on("pageerror",e=>result.errors.push(e.message.slice(0,200)));
   page.on("console",m=>{if(m.type()==="error")result.errors.push(m.text().slice(0,200))});
   page.on("request",r=>{if(/^https?:/.test(r.url()))result.errors.push(r.url().slice(0,120))});
   try{
     await page.goto(url);
     let images=0;
     for(const device of ["desktop","phone"]){
       await hit(el("[data-device="+device+"]"));
       for(let i=0;i<7;i++){
         await el("#section").selectOption({index:i});
         await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll(".preview img")].map(x=>x.decode()))});
         assert.deepEqual(await el(".preview img").evaluateAll(els=>els.map(x=>x.naturalWidth)),Array(4).fill(device==="phone"?390:1440));
         images+=4;
         await testWidth(device+"-"+i);
         if(i===0&&[390,1440].includes(width))await page.screenshot({path:out+"/gallery-"+width+"-"+device+".jpg",quality:91});
       }
       await hit(el(".preview").first());
       await el("dialog[open]").waitFor();
       if(touch)await hit(el("#prev"));else await page.keyboard.press("ArrowLeft");
       assert.match(await el("#headline").innerText(),/Стекло/);
       await hit(el("#zoom"));assert.equal(await el("#zoom").getAttribute("aria-pressed"),"true");
       await hit(el("#zoom"));await hit(el("#next"));
       assert.match(await el("#headline").innerText(),/Мята/);
       if(touch)await hit(el("#close"));else await page.keyboard.press("Escape");
       await el("dialog[open]").waitFor({state:"detached"});
       await testWidth("closed");
       await el("#section").selectOption({index:0});
     }
     const keys=width===1440?["mint","tempo","dusk","glass"]:["glass"];
     for(const key of keys){
       await hit(el("article[data-look="+key+"] a"));
       await el("html[data-look="+key+"] .studio-board").waitFor();
       assert.equal(new URL(page.url()).searchParams.get("look"),key);
       await page.goto(url);
     }
     result.sizes.push({width,height,images,destinations:keys});
     console.log("OK",width,images,keys.length);
   }catch(e){result.errors.push([width,String(e).slice(0,230)]);console.log("FAIL",result.errors.at(-1))}
   finally{await page.close();writeFileSync(out+"/gallery.json",JSON.stringify(result,null,2))}
 }
}finally{await browser.close()}
assert.deepEqual(result.errors,[]);

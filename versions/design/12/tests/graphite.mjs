// Validate the direct, self-contained black edition without a server.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {contrastReport} from "./contrast.mjs";
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
const url=pathToFileURL(resolve("outputs/Пара — Стекло.html")).href;
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
const results={browser:browser.version(),runs:[],fails:[]};
try{
 for(const [device,width,height] of [["desktop",1440,900],["phone",390,844],["small",320,568],["tablet",768,1024]]){
  const c=await browser.newContext({locale:"ru-RU",timezoneId:"Europe/Moscow",viewport:{width,height},colorScheme:"light",reducedMotion:"reduce",hasTouch:width<=768,isMobile:width<=768,offline:true});
  const p=await c.newPage();
  const errors=[],screens={};
  const get=selector=>p.locator(selector);
  const take=async (name,save=false)=>{
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
    const info=await p.evaluate(()=>{
      const view=document.querySelector("dialog[open]")||document.querySelector(".try-app");
      const css=el=>getComputedStyle(el);
      const bright=[...view.querySelectorAll("button,input,.panel,textarea,select,.studio-surface,section")].filter(el=>{
        const color=css(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
        return el.getBoundingClientRect().width>0&&!el.matches(".selected,.primary,[aria-pressed=true],[aria-current]")&&color&&color[0]>210&&color[1]>210&&color[2]>210&&(color[3]??1)>.9;
      });
      return {bg:css(document.body).backgroundColor,scheme:css(document.documentElement).colorScheme,meta:document.querySelector('meta[name="theme-color"]').content,
        overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth,view.scrollWidth-view.clientWidth),
        bright:bright.slice(0,6).map(el=>el.tagName+"."+el.className+" "+el.innerText.slice(0,18))};
    });
    const check=await p.evaluate(contrastReport);
    screens[name]={...info,...check};
    if(save)await p.screenshot({path:out+"/graphite-"+device+"-"+name+".jpg",quality:94,animations:"disabled",scale:"css"});
    assert.equal(info.bg,"rgb(2, 2, 3)");assert.equal(info.scheme,"dark");assert.equal(info.meta,"#020203");
    assert(info.overflow<2);
  };
  p.on("pageerror",e=>errors.push(String(e).slice(0,130)));
  p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("Network access")});
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,160))});
  p.setDefaultTimeout(7500);
  try{
    await p.goto(url);
    await get('html[data-look="glass"] .studio-board').waitFor();
    assert.equal(await get('[data-swatch="glass"]').getAttribute("aria-pressed"),"true");
    assert.equal(await p.evaluate(()=>localStorage.getItem("para-looks-favorite-v1")),null);
    await take("today",true);
    await get(".desk-search").click();await get("dialog input").first().waitFor();
    await take("search");await p.keyboard.press("Escape");
    await get(".studio-heading button").click();await get("dialog [name=start]").waitFor();
    await take("create");await p.keyboard.press("Escape");
    for(const [i,name] of ["week","requests","students","ledger"].entries()){
      await get(".studio-tabs button").nth(i+1).click();await take(name);
    }
    await get(".look-roles button").nth(1).click();await take("student");
    await get(".studio-heading button").click();await get(".picker .times button").first().waitFor();
    await take("book");await p.keyboard.press("Escape");
    await get(".look-roles button").nth(2).click();await take("family");
    await get(".att-totals button").nth(2).click();await take("waiting");
    await get(".look-roles button").first().click();
    await get('[data-swatch="mint"]').click();
    await get('html[data-look="mint"]').waitFor({state:"attached"});
    await get('[data-swatch="glass"]').click();await take("return");
    assert.deepEqual(errors,[]);
  }catch(e){results.fails.push([device,String(e).slice(0,260)])}
  finally{
    const bad=Object.entries(screens).filter(([,v])=>v.items.length||v.bright.length).map(([k,v])=>[k,...v.items,...v.bright]);
    if(bad.length)results.fails.push([device,bad]);
    console.log(device,Object.keys(screens).length,JSON.stringify(bad).slice(0,410));
    results.runs.push({device,screens,errors});await c.close();
    writeFileSync(out+"/graphite.json",JSON.stringify(results,null,2))
  }
 }
}finally{await browser.close()}
if(results.fails.length)process.exitCode=1;

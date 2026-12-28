// Use a disposable practice session and, with --crm, the local test fixture only.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync,writeFileSync } from "node:fs";
import { contrastReport } from "./contrast.mjs";
const args=process.argv.slice(2);
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
const details={browser:browser.version(),runs:[],fails:[]};
const viewport={small:[320,568],phone:[390,844],tablet:[768,1024],laptop:[1024,768],desktop:[1440,900],landscape:[844,390]};
const url=pathToFileURL(resolve("outputs/Пара — четыре стиля.html")).href;
const names=["mint","tempo","dusk","glass"];
if(args.includes("--crm"))names.push("web");
const devices=args.filter(k=>k in viewport);
const looks=args.filter(k=>names.includes(k));
async function run(look,device){
  const [width,height]=viewport[device],mobile=width<=900;
  const web=look==="web";
  const c=await browser.newContext({locale:"ru-RU",timezoneId:"Asia/Yekaterinburg",offline:!web,hasTouch:mobile,isMobile:mobile,viewport:{width,height},reducedMotion:"reduce",serviceWorkers:"block"});
  const page=await c.newPage();
  const key="plan-"+look+"-"+device;
  const result={key,steps:[],screens:{},errors:[]};
  const step=n=>result.steps.push(n);
  const el=x=>page.locator(x);
  const dlg=page.getByRole("dialog");
  const button=(name,root=page)=>root.getByRole("button",{name,exact:typeof name==="string"});
  const click=async node=>mobile?node.tap():node.click();
  const close=async()=>{await page.keyboard.press("Escape");await dlg.waitFor({state:"hidden"})};
  const tab=async label=>click(button(new RegExp("^"+label),el(".studio-tabs")));
  const audit=async (id,shot=false)=>{
    await page.evaluate(()=>Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished)));
    const issues=await page.evaluate(()=>{
      const top=document.querySelector("dialog[open]")||document.querySelector(".plan");
      const bad=[...top.querySelectorAll("button,input,select")].filter(b=>b.getBoundingClientRect().width>0&&(b.scrollWidth>b.clientWidth+3||b.getBoundingClientRect().height<43.9 && b.closest(".plan")));
      return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth,top.scrollWidth-top.clientWidth),bad:bad.map(b=>b.className+" "+b.innerText.slice(0,26))};
    });
    const text=await page.evaluate(contrastReport);
    result.screens[id]={...issues,...text};
    if(shot)await page.screenshot({path:out+"/"+key+"-"+id+".jpg",scale:"css",quality:86,animations:"disabled"});
    assert(issues.overflow<2&&issues.bad.length===0,id+": "+JSON.stringify(issues));
    assert.deepEqual(text.items,[],id+" contrast "+JSON.stringify(text.items.slice(0,3)));
  };
  page.setDefaultTimeout(5500);
  page.on("pageerror",e=>result.errors.push(e.message.slice(0,210)));
  page.on("console",m=>{if(m.type()==="error")result.errors.push(m.text().slice(0,200))});
  await c.route("**/*",route=>{
    const {hostname,protocol}=new URL(route.request().url());
    if(!/^https?:/.test(protocol)||(web&&["teacher.localhost","student.localhost","127.0.0.1"].includes(hostname)))return route.continue();
    result.errors.push("Unexpected host "+hostname);return route.abort();
  });
  try{
    await page.clock.setFixedTime(new Date("2026-12-28T07:20:00Z"));
    await page.goto(web?"http://teacher.localhost:8865/schedule":url+"?look="+look);
    if(!web)await tab("Расписание");
    await el(".plan-event").first().waitFor();
    assert.equal(await el(".plan-strip button").count(),7);
    assert.equal(await el(".plan-group").count(),7);
    assert.match(await el(".plan-summary").innerText(),/В резерве\s*·\s*1/);
    await audit("week");
    step("calendar loads with seven days and one reservation");
    await click(button("Следующая неделя"));
    assert.equal(await el(".plan-event").count(),0);
    await click(button("Предыдущая неделя"));
    await click(el(".plan-strip button").nth(1));
    assert.equal(await el(".plan-group").count(),1);
    assert.equal(await el(".plan-event .request").count(),1);
    await click(button("Следующий день"));
    await click(button("Предыдущий день"));
    await click(button("Сегодня",el(".plan-view")));
    assert.equal(await el(".plan-event").count(),4);
    await click(el(".plan-event").first());
    assert.match(await dlg.innerText(),/Максим Соколов/);
    await close();
    step("date switching, previous/next, today, lesson card");
    const toggle=el(".plan-fold");
    if(await toggle.isVisible())await click(toggle);
    const times=el(".plan-slots button");
    await times.first().waitFor();
    assert.deepEqual(await times.allTextContents(),["12:00","15:00","15:30","16:00","18:00","18:30","19:00"]);
    await audit("open",true);
    await click(button(/Начать .* в 15:30$/));
    const input=dlg.locator("[name=start]");
    assert.equal(await input.inputValue(),"2026-12-28T15:30");
    await audit("create",true);
    step("slot selection, local time in a different device timezone");
    if(!web){
      await click(button("Проверить время",dlg));
      await button("Назначить",dlg).waitFor();
      await dlg.locator("[name=minutes]").fill("90");
      assert.equal(await button("Назначить",dlg).count(),0);
      await input.fill("2026-12-28T16:30");
      await click(button("Проверить время",dlg));
      await dlg.getByText(/занято|прошло/i).first().waitFor();
      await input.fill("2026-12-28T15:30");
      await click(button("Проверить время",dlg));
      await click(button("Назначить",dlg));
      await dlg.waitFor({state:"hidden"});
      assert.equal(await el(".plan-event").count(),5);
      assert.deepEqual(await times.allTextContents(),["12:00","18:00","18:30","19:00"]);
      await click(button("Отменить последнее действие"));
      assert.equal(await el(".plan-event").count(),4);
      assert.equal(await times.count(),7);
      step("recheck, conflict, 90 minutes, clear overlaps, undo");
    }else await close();
    await click(el(".plan-date"));
    const date=el(".plan-picker [type=date]");
    await date.fill("2027-02-01");
    await audit("date");
    await click(button("Показать день"));
    assert.equal(await times.count(),0);
    await click(button("Ввести время"));
    assert.equal(await input.inputValue(),"2027-02-01T09:00");
    assert.match(await dlg.innerText(),/начало рабочего дня/);
    await close();
    await click(button("Сегодня",el(".plan-view")));
    await click(button("Неделя",el(".plan-view")));
    assert.equal(await el(".plan-group").count(),7);
    if(!web)await tab("Заявки");
    assert.deepEqual(result.errors,[]);
    step("date jump, no invented slots, manual date, return");
  }catch(e){
    details.fails.push({key,after:result.steps.at(-1),reason:String(e).slice(0,520),line:String(e.stack).split("\n").find(t=>t.includes("agenda-actions"))});
    await page.screenshot({path:out+"/"+key+"-error.jpg",scale:"css",quality:85}).catch(()=>{});
  }finally{
    details.runs.push(result);await c.close();
    console.log(key,details.fails.at(-1)?.key===key?JSON.stringify(details.fails.at(-1)):"ok");
    writeFileSync(out+"/agenda-actions.json",JSON.stringify(details,null,2))
  }
}
try{
 for(const device of devices.length?devices:["small","phone","desktop"]) for(const look of looks.length?looks:names)await run(look,device);
}finally{await browser.close()}
if(details.fails.length)process.exitCode=1;

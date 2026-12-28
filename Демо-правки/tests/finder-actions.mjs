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
  const key="finder-"+look+"-"+device;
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
      const bad=[...top.querySelectorAll("button,input,select")].filter(b=>b.getBoundingClientRect().width>0&&((!b.matches("input") && b.scrollWidth>b.clientWidth+3) || b.getBoundingClientRect().right>top.getBoundingClientRect().right+1 || b.getBoundingClientRect().left<top.getBoundingClientRect().left-1||b.getBoundingClientRect().height<43.9 && b.closest(".finder")));
      return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth,top.scrollWidth-top.clientWidth),bad:bad.map(b=>b.tagName+" "+b.className+" "+b.innerText.slice(0,26))};
    });
    const text=await page.evaluate(contrastReport);
    result.screens[id]={...issues,...text};
    if(shot&&["phone","desktop","landscape"].includes(device))await page.screenshot({path:out+"/"+key+"-"+id+".jpg",scale:"css",quality:86,animations:"disabled"});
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
    const field=dlg.getByRole("textbox",{name:"Поиск по кабинету"});
    const lessons=el('[data-group="lessons"] .find-row');
    const students=el('[data-group="students"] .find-row');
    const keys=key=>page.keyboard.press(key);
    const open=async()=>{
      await click(button("Быстрый поиск"));
      await field.waitFor();
      assert(await field.evaluate(e=>document.activeElement===e));
    };
    const focusCheck=async target=>{
      const ok=await target.evaluate(e=>{
        const r=e.getBoundingClientRect();
        const item=e.closest(".find-results")?.getBoundingClientRect();
        const a=getComputedStyle(e);
        return e===document.activeElement &&
          r.bottom>Math.max(0,item?.top||0)+10 && r.top<Math.min(innerHeight,item?.bottom||innerHeight)-10 &&
          (a.outlineStyle!=="none" || !e.matches(":focus-visible"));
      });
      assert(ok,"focus hidden on "+await target.innerText());
    };
    await open();
    await audit("opened",true);
    assert.equal(await lessons.count(),6);
    await keys("ArrowDown");
    await focusCheck(button("Назначить урок",dlg));
    await keys("End");
    await focusCheck(button("Открыть табель",dlg));
    await keys("Home");await focusCheck(field);
    await field.fill("математика");
    await keys("ArrowDown");await keys("End");
    const more=button(/^Ещё занятия/);
    await focusCheck(more);
    await keys("Enter");
    await focusCheck(lessons.nth(6));
    assert.equal(await lessons.count(),web?8:17);
    assert.equal(await more.count(),0);
    await keys("ArrowUp");await focusCheck(lessons.nth(5));
    await keys("Home");await focusCheck(field);
    await audit("expanded");
    step("keyboard scroll, 7th lesson, visible focus, Home and End");
    await field.fill("сегодня");
    assert.equal(await lessons.count(),4);
    await field.fill("завтра 16:00");
    assert.equal(await lessons.count(),1);
    assert.match(await lessons.first().innerText(),/Максим Соколов/);
    assert.match(await lessons.first().innerText(),/Новая заявка/);
    await audit("tomorrow",true);
    await click(lessons.first());
    assert.match(await dlg.innerText(),/Максим Соколов/);
    await close();
    step("teacher timezone, relative date, request, lesson details");
    await open();
    await field.fill("повторить материал прошлого урока");
    await el(".finder .roster-empty").waitFor();
    assert.equal(await el(".finder [data-option]").count(),0);
    await audit("none",true);
    await click(button("Искать заново"));
    assert.equal(await field.inputValue(),"");
    await field.fill("29.02.2027");
    assert.equal(await el(".find-date").count(),0);
    await click(button("Очистить запрос",dlg));await focusCheck(field);
    await field.fill("6 января");
    assert.match(await el(".find-date").innerText(),/6 января 2027/);
    await keys("Enter");
    await dlg.waitFor({state:"hidden"});
    assert.equal(await el(".plan-group").count(),1);
    assert.match(await el(".plan-date").innerText(),/6 января 2027/);
    await click(button("Добавить урок"));
    assert.match(await dlg.locator("[name=start]").inputValue(),/^2027-01-06T/);
    await close();
    step("zero results, invalid date, explicit new year, heading prefill");
    await keys("Control+k");await field.waitFor();
    await field.fill("29.12.2026");
    await click(el(".find-date"));
    assert.match(await el(".plan-date").innerText(),/29 декабря 2026/);
    await click(button("Следующий день"));
    await open();
    await click(button("Назначить урок",dlg));
    assert.match(await dlg.locator("[name=start]").inputValue(),/^2026-12-30T/);
    await close();
    step("jump while already in schedule, next day, shortcut prefill");
    if(!web){
      await tab("Сегодня");
      await click(button("Следующая неделя",el(".day-list")));
      await click(el(".mini-days button").nth(2));
      await click(button("Всё расписание"));
      assert.match(await el(".plan-date").innerText(),/6 января 2027/);
      await tab("Ученики");
      await click(el(".studio-heading .primary"));
      await click(el(".studio-heading .primary"));
      await open();await field.fill("математика");
      assert.equal(await students.count(),5);
      await click(button(/^Ещё ученики/));
      await focusCheck(students.nth(5));
      await click(students.nth(5));
      await page.getByRole("dialog",{name:"Полина Зуева"}).waitFor();
      await close();
      step("mini calendar, 6th student by touch, correct profile");
    }
    await open();
    await field.fill("Соколов");
    await keys("Escape");await dlg.waitFor({state:"hidden"});
    await focusCheck(button("Быстрый поиск"));
    assert.deepEqual(result.errors,[]);
    step("escape, focus return, no console errors");
  }catch(e){
    details.fails.push({key,after:result.steps.at(-1),reason:String(e).slice(0,520),line:String(e.stack).split("\n").find(t=>t.includes("finder-actions"))});
    await page.screenshot({path:out+"/"+key+"-error.jpg",scale:"css",quality:85}).catch(()=>{});
  }finally{
    details.runs.push(result);await c.close();
    console.log(key,details.fails.at(-1)?.key===key?JSON.stringify(details.fails.at(-1)):"ok");
    writeFileSync(out+"/finder-actions.json",JSON.stringify(details,null,2))
  }
}
try{
 for(const device of devices.length?devices:["small","phone","desktop"]) for(const look of looks.length?looks:names)await run(look,device);
}finally{await browser.close()}
if(details.fails.length)process.exitCode=1;


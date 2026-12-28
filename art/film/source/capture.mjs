// Isolated, synthetic film stills for Para in Colab. No external traffic.
import {chromium} from "playwright-core";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {writeFileSync} from "node:fs";
const out=resolve("../shots");
const url=pathToFileURL(resolve("outputs/Пара — четыре стиля.html")).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
const frames={},failed=[];
const branches=process.argv.slice(2);
async function run(seq,w,h,body,web=false){
 if(branches.length&&!branches.includes(seq))return;
 const c=await browser.newContext({locale:"ru-RU",timezoneId:"Europe/Moscow",offline:!web,serviceWorkers:"block",viewport:{width:w,height:h},isMobile:w<750,hasTouch:w<750,deviceScaleFactor:2,reducedMotion:"reduce"});
 const p=await c.newPage();
 p.setDefaultTimeout(5800);
 await p.clock.setFixedTime(new Date("2026-12-28T07:20:00Z"));
 const el=s=>p.locator(s), dlg=p.getByRole("dialog"), btn=(name,r=p)=>r.getByRole("button",{name,exact:typeof name==="string"}).first();
 const click=async target=>await (typeof target==="string"?btn(target):target).click();
 const tab=k=>click(btn(new RegExp("^"+k),el(".studio-tabs")));
 const role=k=>click(btn(k,el(".look-roles")));
 const esc=async()=>{await p.keyboard.press("Escape");await dlg.waitFor({state:"hidden"})};
 p.on("pageerror",e=>console.log("error",seq,e.message.slice(0,200)));
 await c.route("**/*",route=>{
   const {protocol,hostname}=new URL(route.request().url());
   if(!/^https?:/.test(protocol)||web&&["127.0.0.1","teacher.localhost","student.localhost","site.localhost"].includes(hostname))return route.continue();
   console.log("Blocked",hostname);return route.abort();
 });
 async function shot(key,target=null,full=false,hover=false){
   await p.mouse.move(1,1);
   if(target){
     target=typeof target==="string"?el(target).first():target;
     await target.waitFor();
     if(!full)await target.scrollIntoViewIfNeeded();
     if(hover)await target.hover();
   }
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(i=>i.complete).map(i=>i.decode()));await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished))});
   await p.screenshot({path:out+"/"+key+".png",fullPage:full,animations:"disabled",scale:"device",caret:"hide"});
   const meta=await p.evaluate(()=>{
     const result={top:scrollY,page:document.documentElement.scrollHeight,doc:document.documentElement.scrollWidth,items:{}};
     for(const sel of ["dialog[open]",".studio-board",".day-list",".studio-heading",".studio-money",".inbox-row",".mini-days",".plan-body",".plan-strip",".plan-log",".plan-free",".plan-summary",".plan-event",".plan-slots",".directory",".directory-entry",".payment-review",".ledger-status",".ledger-control",".ledger-export",".ledger",".receipt-list",".homework",".bills",".progress-row",".diary",".try-family",".family-summary",".attendance",".family-chat",".family-next",".kit-editor",".kit-sheet",".hero",".lesson-tools",".studio-person",".studio-utility",".actions",".look-bar",".studio-tabs",".find-row",".tl-row",".days",".times",".meeting-field",".ledger-range",".ledger-applied",".ledger-numbers","[name=from]","[name=to]","[name=hourly]","[name=theme]",".window-slot",".chalk-title"]) {
       const e=document.querySelector(sel);
       if(e){const {x,y,width,height}=e.getBoundingClientRect();result.items[sel]=[x,y,width,height].map(Math.round)}
     }
     return result
   });
   const b=target?await target.boundingBox():null;
   frames[key]={w,h,full,...meta,target:b?[b.x,b.y+(full?meta.top:0),b.width,b.height].map(Math.round):null};
   writeFileSync(out+"/meta-"+seq+".json",JSON.stringify(frames,null,1));
   console.log("saved",key)
 }
 const open=async(look="glass")=>{
   await p.goto(url+"?look="+look);await el(".studio-board").waitFor();
 };
 const mark=async()=>{
   await click(btn("Изменить время",el(".studio-board")));
   await dlg.locator('[name="fact"]').fill("45");
 };
 const card=async()=>{
   await click("Быстрый поиск");
   const q=dlg.getByRole("textbox",{name:"Поиск по кабинету"});
   await q.fill("Максим");await p.keyboard.press("Enter");
   await dlg.locator('[name="homework"]').selectOption({index:2});
   await dlg.locator('[name="notes"]').selectOption({index:1});
 };
 try{
   await body({p,el,dlg,btn,click,tab,role,esc,shot,open,mark,card});
 }catch(e){console.log("FAIL",seq,String(e).slice(0,260),String(e.stack).split("\n").find(t=>t.includes("film-cap")),(await el("body").innerText()).slice(-400));failed.push(seq);await p.screenshot({path:out+"/"+seq+"-error.jpg",scale:"css"})}
 finally{await c.close()}
}
await run("desk",1440,980,async({p,open,el,btn,click,tab,dlg,shot,esc})=>{
 await open();await shot("home",el(".inbox-row").first(),true);
 await click(el(".inbox-row").first());await shot("ask",btn("Подтвердить заявку",dlg));
 await click(btn("Подтвердить заявку",dlg));await shot("accept",btn("Принять заявку",dlg));
 await click(btn("Принять заявку",dlg));await dlg.waitFor({state:"hidden"});await shot("accepted",".day-list",true);
 await tab("Расписание");await shot("week",el(".plan-strip button").first(),true);
 await click(el(".plan-strip button").first());
 await shot("day",btn(/Начать .* в 15:30$/),true);
 await click(btn(/Начать .* в 15:30$/));await dlg.locator("[name=count]").fill("3");
 await shot("repeat",btn("Проверить время",dlg));
 await click(btn("Проверить время",dlg));await shot("repeat-checked",btn("Назначить",dlg));
 await esc();await click(el(".plan-event").last());await shot("future",btn("Перенести",dlg));
 await click(btn("Перенести",dlg));await click(dlg.locator(".times button").first());await shot("shift",dlg.locator(".times .selected").first());
});
await run("main",1440,980,async({p,open,el,btn,click,tab,dlg,shot,esc,mark,card})=>{
 await open();
 await shot("today",btn("Изменить время",el(".studio-board")));
 await mark();await shot("fact",btn("Отметить проведённым",dlg));await click(btn("Отметить проведённым",dlg));await dlg.waitFor({state:"hidden"});
 await shot("marked",".studio-board",true);
 await tab("Ученики");await shot("roster",btn("Быстрый поиск"),true);
 await click("Быстрый поиск");const q=dlg.getByRole("textbox",{name:"Поиск по кабинету"});
 for(const [k,v] of [["blank",""],["m","М"],["ma","Ма"],["max","Максим"],["tomorrow","завтра 16:00"]]){
   await q.fill(v);await shot("search-"+k,v==="Максим"?dlg.locator(".find-row").first():q)
 }
 await esc();await card();await shot("card",btn("Сохранить карточку",dlg));await click(btn("Сохранить карточку",dlg));await dlg.waitFor({state:"hidden"});
 await shot("debt",btn("Внести оплату · Максим Соколов"),true);
 await click("Внести оплату · Максим Соколов");
 await shot("pay",btn("Сохранить оплату",dlg));await click(btn("Сохранить оплату",dlg));await dlg.waitFor({state:"hidden"});
 await tab("Табель");await shot("ledger",".ledger-export a",true);await click("По ученикам");await shot("balance",".ledger-people",true);
 await click("По ученикам");await click(btn("Платежи",el(".ledger-switch")));await shot("paid",".ledger-export a",true)
});
await run("pupil",390,844,async({open,el,btn,click,role,dlg,shot,esc,mark,card})=>{
 await open();await shot("pocket",".studio-board",true);
 await mark();await click(btn("Отметить проведённым",dlg));await dlg.waitFor({state:"hidden"});
 await card();await click(btn("Сохранить карточку",dlg));await dlg.waitFor({state:"hidden"});
 await role("Ученик");await shot("student",".homework",true);
 await click(el(".studio-heading .primary"));await click(dlg.locator(".times button").first());await shot("book",btn("Отправить заявку",dlg));await esc();
 await role("Родитель");await shot("family",".attendance",true);
 await role("Ученик");await el(".studio-person select").selectOption("p2");await click(btn(/^Нужен ответ/,el(".diary")));
 await shot("answer",el(".diary .lesson").first(),true);
 await click(el(".diary .lesson").first());await shot("confirm",btn("Подтвердить",dlg));await click(btn("Подтвердить",dlg));await dlg.waitFor({state:"hidden"});await shot("confirmed",".hero",true);
});
await run("styles",390,844,async({el,open,click,shot})=>{
 await open();for(const k of ["mint","tempo","dusk","glass"]){await click(el("[data-swatch="+k+"]"));await shot("look-"+k,".day-list",true)}
});
await run("account",1440,970,async({p,shot,el,click})=>{
 await p.goto("http://127.0.0.1:8765/studio");await shot("studio",".kit-sheet",true);
 await p.goto("http://teacher.localhost:8765/settings");await shot("settings","main h2",true);
},true);
await run("site",390,844,async({p,shot,el})=>{
 await p.goto("http://site.localhost:8765/t/anna");await shot("site","h1",true);
},true);
await run("parent",390,844,async({p,shot,el,click})=>{
 await p.goto("http://127.0.0.1:8765/parent#crm=practice-family");await shot("webfamily",".family-chat",true);
 await el(".family-chat textarea").fill("Анна, спасибо! Что ещё стоит повторить к пятнице?");
 await shot("chat",".family-chat textarea",true);
},true);
await run("colours",1440,970,async({p,el,shot,click})=>{
 await p.goto("http://127.0.0.1:8765/studio");
 for(const theme of ['sea','clay']) {
   await el('select[name=theme]').selectOption(theme);
   await shot('studio-'+theme,'.kit-sheet',true)
 }
 await p.goto("http://teacher.localhost:8765/settings");
 await shot('hours','[name=days]',true)
},true);
await run('december',1440,980,async({open,tab,el,btn,click,mark,shot,dlg})=>{
 await open();await mark();
 await click(btn('Отметить проведённым',dlg));await dlg.waitFor({state:'hidden'});
 await tab('Ученики');await click(btn("Внести оплату · Максим Соколов"));
 await click(btn("Сохранить оплату",dlg));await dlg.waitFor({state:'hidden'});
 await tab("Табель");await click(el('.ledger-expand'));await click(btn('Месяц'));
 await shot('month-open',btn('Месяц'),true);await click(el('.ledger-expand'));
 await shot('month','.ledger-export a',true);
},false);
await run('formats',390,844,async({p,open,el,btn,click,role,shot,dlg})=>{
 await open();await role('Ученик');await click(el('.studio-heading .primary'));
 await click(dlg.locator('.days button').nth(1));await shot('book-on',dlg.locator('.meeting-field label').last());
 await click(dlg.locator('.meeting-field label').last());await shot('book-off',dlg.locator('.meeting-field label').last());
 const time=btn("16:00",dlg);await click(await time.count()?time:dlg.locator('.times button').last());
 await shot('book-done',dlg.locator('.times .selected'));
},false);
await browser.close();console.log("finished",Object.keys(frames).length,failed);if(failed.length)process.exitCode=1;

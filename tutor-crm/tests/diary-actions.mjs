// End to end diary and family views in the offline edition or loopback fixture.
// Never sends a chat message or contacts an external service.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {contrastReport} from "./contrast.mjs";
const args=process.argv.slice(2);
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
const results={browser:browser.version(),runs:[],fails:[]};
const viewport={small:[320,568],phone:[390,844],tablet:[768,1024],landscape:[844,390],desktop:[1440,900]};
const looks=["mint","tempo","dusk","glass"];
if(args.includes("--crm"))looks.push("web");
const choices=args.filter(a=>looks.includes(a)),devices=args.filter(a=>a in viewport);
const url=pathToFileURL(resolve("outputs/Пара — четыре стиля.html")).href;
async function run(look,device){
  const web=look==="web",key="diary-"+look+"-"+device;
  const [width,height]=viewport[device],mobile=width<=900;
  const c=await browser.newContext({locale:"ru-RU",timezoneId:"Europe/Moscow",viewport:{width,height},offline:!web,hasTouch:mobile,isMobile:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
  const p=await c.newPage();
  const result={key,steps:[],screens:{},errors:[]};
  const step=n=>result.steps.push(n);
  const el=sel=>p.locator(sel);
  const button=(name,root=p)=>root.getByRole("button",{name,exact:typeof name==="string"});
  const click=item=>mobile?item.tap():item.click();
  const role=async name=>click(button(name,el(".look-roles")));
  const dlg=p.getByRole("dialog");
  const diary=el(".diary");
  const record=async (id,shot=false)=>{
    await p.evaluate(()=>Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished)));
    const info=await p.evaluate(()=>{
      const view=document.querySelector("dialog[open]")||document.documentElement;
      const bad=[...view.querySelectorAll(".att-totals button,.att-head select,.diary-tabs button,.att-item,.plan-event,.days button,.att-request")].filter(b=>b.getBoundingClientRect().width>0&&(b.scrollWidth>b.clientWidth+3||(b.matches("button,select")&&b.getBoundingClientRect().height<43.9)));
      return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth,view.scrollWidth-view.clientWidth),bad:bad.map(b=>b.className+" "+b.innerText.slice(0,25))};
    });
    const text=await p.evaluate(contrastReport);
    result.screens[id]={...info,...text};
    if(shot&&["phone","desktop"].includes(device))await p.screenshot({path:out+"/"+key+"-"+id+".jpg",quality:90,scale:"css",animations:"disabled"});
  };
  p.setDefaultTimeout(5800);
  p.on("pageerror",e=>result.errors.push(e.message.slice(0,180)));
  p.on("console",m=>{if(m.type()==="error")result.errors.push(m.text().slice(0,150))});
  await c.route("**/*",route=>{
    const {hostname,protocol}=new URL(route.request().url());
    if(!/^https?:/.test(protocol)||(web&&["127.0.0.1","student.localhost"].includes(hostname)))return route.continue();
    result.errors.push("Unexpected host "+hostname);return route.abort();
  });
  const stat=async()=>await el(".att-totals b").allTextContents();
  try{
    await p.clock.setFixedTime(new Date("2026-12-28T07:20:00Z"));
    await p.goto(web?"http://student.localhost:8765/":url+"?look="+look);
    if(!web)await role("Ученик");
    await diary.waitFor();
    assert.equal(await el(".desk-search").count(),0);
    const count=await diary.locator(".lesson").count();
    await click(button("Впереди",diary));
    assert.equal(await diary.locator(".lesson").count(),count-1);
    await click(button("История",diary));
    assert.equal(await diary.locator(".lesson").count(),1);
    assert.equal(await diary.locator(".lesson .badge").innerText(),"Без отметки");
    await record("past");
    await click(button("Все",diary));
    await click(button("Следующая неделя",diary));
    await click(diary.locator(".weekdays button").nth(2));
    await click(button("Записаться на 6 января",diary));
    await dlg.waitFor();
    assert.match(await dlg.locator(".picker .days .selected").innerText(),/6/);
    assert.match(await dlg.locator(".picker").innerText(),/6 января/);
    await click(button("Раньше",dlg));
    await click(button("Позже",dlg));
    await click(dlg.locator(".times button").first());
    assert(await button("Отправить заявку",dlg).isEnabled());
    await record("choose-date",true);
    await p.keyboard.press("Escape");await dlg.waitFor({state:"hidden"});
    await click(button("Все занятия",diary));
    assert.equal(await diary.locator(".lesson").count(),count);
    step("history, unmarked status, day on second page, slot preview, reset");
    if(!web){
      await el(".studio-person select").selectOption("p2");
      await click(button(/^Нужен ответ/,diary));
      assert((await diary.locator(".lesson").count())>0);
      assert((await diary.locator(".badge").allTextContents()).every(t=>t==="Нужен ваш ответ"));
      await click(diary.locator(".lesson").first());
      await click(button("Подтвердить",dlg));
      await dlg.waitFor({state:"hidden"});
      await record("after-reply");
      await el(".studio-person select").selectOption("p0");
      assert.equal(await diary.locator(".diary-tabs button[aria-pressed=true]").innerText(),"Все");
      await role("Родитель");
      step("role change, invitation, confirmation and switching learner");
    }else{
      await p.goto("http://127.0.0.1:8765/parent#crm=practice-family");
    }
    await el(".attendance").waitFor();
    await record("family",true);
    assert.deepEqual(await stat(),["0","0","1"]);
    assert.equal(await el(".att-request,.family-next[data-request=true]").count(),1);
    if(web){
      assert.match(await el(".family-next").innerText(),/Заявка на урок/);
      const hash=await p.evaluate(()=>location.hash);
      for(const [text,id] of [["Задание","family-homework"],["Сообщения","chat"],["Отметки","attendance"]]){
        await click(button(text,el(".family-jumps")));
        assert.equal(await p.evaluate(()=>document.activeElement?.id),id);
        assert.equal(await p.evaluate(()=>location.hash),hash);
      }
      step("parent shortcuts keep the original family context");
    }
    assert.doesNotMatch(await el("body").innerText(),/Учебная ул|Разобрать ошибки|Учебная карточка|Внести оплату|₽/);
    await click(button(/Пропущено/,el(".att-totals")));
    assert.equal(await el(".att-history .att-item").count(),0);
    if(!web){
      await click(el(".att-future summary"));
      assert.equal(await el(".att-future .att-item").count(),1);
      assert.equal(await el(".att-history .att-item").count(),0);
      await click(el(".att-future summary"));
    }
    assert.match(await el(".att-none").innerText(),/Таких занятий/);
    await click(button("Показать все",el(".attendance")));
    await el(".att-head select").selectOption("2026-12");
    await click(button(/Без отметки/,el(".att-totals")));
    assert.equal(await el(".att-history [data-status=planned]").innerText(),"Ждём отметку");
    await record("unmarked",true);
    step("month and status selection, request outside attendance, privacy");
    if(!web){
      await el(".studio-person select").selectOption("p1");
      assert.deepEqual(await stat(),["1","0","0"]);
      assert.match(await el(".att-summary").innerText(),/1 ч/);
      assert.equal(await el(".att-head select").inputValue(),"");
      await role("Репетитор");
      await click(el(".studio-board .actions .primary"));
      await role("Родитель");
      await el(".studio-person select").selectOption("p0");
      assert.deepEqual(await stat(),["1","0","0"]);
      await role("Репетитор");
      await click(button("Отменить последнее действие"));
      await role("Родитель");
      assert.deepEqual(await stat(),["0","0","1"]);
      step("attendance follows teacher action and undo");
    }else{
      await click(button("Обновить сообщения"));
      assert.deepEqual(await stat(),["0","0","1"]);
      assert.equal(await el(".family-chat textarea").inputValue(),"");
      step("read-only parent refresh");
    }
    await record("final");
    assert.deepEqual(result.errors,[]);
    const flags=Object.entries(result.screens).filter(([,v])=>v.bad.length||v.overflow>1||v.items.length).map(([k,v])=>[k,v.overflow,v.bad,v.items.slice(0,5)]);
    assert(!flags.length,JSON.stringify(flags));
  }catch(e){
    results.fails.push({key,after:result.steps.at(-1),reason:String(e).slice(0,500),where:String(e.stack).split("\n").find(t=>t.includes("diary-actions"))});
    await p.screenshot({path:out+"/"+key+"-error.jpg",scale:"css",quality:88}).catch(()=>{});
  }finally{
    results.runs.push(result);await c.close();console.log(key,results.fails.at(-1)?.key===key?JSON.stringify(results.fails.at(-1)):"ok");
    writeFileSync(out+"/diary-actions.json",JSON.stringify(results,null,2))
  }
}
try{
 for(const device of devices.length?devices:["small","phone","desktop"])for(const look of choices.length?choices:looks)await run(look,device);
}finally{await browser.close()}
if(results.fails.length)process.exitCode=1;

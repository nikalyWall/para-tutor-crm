// In-memory only. Date boundaries and availability must follow the profile.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
mkdirSync(out,{recursive:true});
await build({
 stdin:{contents:'export * from "./lib/agenda"; export * from "./practice/session"; export {local} from "./lib/shared";',resolveDir:process.cwd()},
 platform:"node",bundle:true,format:"cjs",outfile:out+"/agenda-logic.cjs",
});
const {weekOf,agendaTotals,lessonWord,previewStart,startDay,available,studentView,local}=createRequire(import.meta.url)(out+"/agenda-logic.cjs");
const tests=[];
const test=(key,f)=>{f();tests.push(key);console.log("OK",key)};
function fixture(){
 const s=startDay(0,"2026-12-28",true);
 s.slots=available(s);
 return s;
}
const current=s=>weekOf(s,s.now);
const hours=(s,i=0)=>current(s)[i].starts.map(x=>local(x.start,s.zone).toFormat("HH:mm"));
test("December and January in a single week",()=>{
 const s=fixture(),days=current(s);
 assert.equal(days.length,7);
 assert.equal(days.at(-1).key,"2027-01-03");
 assert.deepEqual(agendaTotals(days,s.now),{lessons:13,minutes:720,reserved:1,pending:1});
 assert.deepEqual(agendaTotals(days.slice(0,1),s.now),{lessons:4,minutes:225,reserved:0,pending:1});
 assert.equal(weekOf(s,"2027-01-04")[0].key,"2027-01-04");
});
test("no invented openings, no expired times and no overlaps",()=>{
 const s=fixture(),times=hours(s);
 assert.deepEqual(times,["12:00","15:00","15:30","16:00","18:00","18:30","19:00"]);
 for(const time of ["09:00","10:30","11:30","12:30","13:00","14:00","17:00","19:30"]){
   s.slots.push({teacher:"teacher",start:local("2026-12-28T"+time).toUTC().toISO()})
 }
 s.slots.push(...s.slots.slice(0,4));s.slots.reverse();
 assert.deepEqual(hours(s),times);
 s.slots=[];assert.deepEqual(hours(s),[]);
});
test("reserved slots affect availability without changing lesson totals",()=>{
 const s=fixture();
 for(const h of ["15:30","16:00","16:30"])assert(!hours(s,1).includes(h));
 const request=s.lessons.find(l=>l.status==="request");
 request.status="declined";s.slots=available(s);
 assert(hours(s,1).includes("16:00"));
 assert.equal(agendaTotals(current(s),s.now).reserved,0);
});
test("days off override old offers, teacher isolation",()=>{
 const s=fixture();
 s.me.info.off=["2026-12-28"];assert.deepEqual(hours(s),[]);
 s.me.info.days=[1];assert.deepEqual(hours(s,1),[]);
 s.slots.forEach(a=>a.teacher="unrelated");s.me.info.days=[1,2,3];
 assert.deepEqual(hours(s,2),[]);
 s.lessons.forEach(l=>l.teacher="unrelated");
 assert.equal(current(s).flatMap(d=>d.entries).length,0);
 const pupil=studentView(fixture(),"p0");
 assert.equal(current(pupil).flatMap(d=>d.starts).length,0);
});
test("client locale, daylight saving gap, both occurrences of a repeated hour",()=>{
 assert.equal(previewStart("2026-12-28T12:00","Europe/Moscow"),"2026-12-28T09:00:00.000Z");
 assert.equal(previewStart("2026-12-28T12:00","Asia/Yekaterinburg"),"2026-12-28T07:00:00.000Z");
 assert.equal(previewStart("2026-03-29T02:30","Europe/Berlin"),null);
 for(const hour of ["00","01"]){
   const ref="2026-10-25T"+hour+":30:00.000Z";
   assert.equal(previewStart("2026-10-25T02:30","Europe/Berlin",ref),ref);
 }
});
test("week bucket follows the calendar date where the teacher lives",()=>{
 const s=fixture();s.me.zone=s.zone="Asia/Vladivostok";
 const l={...s.lessons[0],begins:"2026-12-27T23:00:00.000Z",ends:"2026-12-28T00:00:00.000Z"};
 s.lessons=[l,{...l,begins:"2027-01-03T14:00:00Z",ends:"2027-01-03T15:00:00Z"}];
 assert.equal(current(s)[0].entries[0],l);
 assert.equal(current(s).flatMap(d=>d.entries).length,1);
});
test("Russian inflections",()=>{
 assert.deepEqual([0,1,2,5,11,14,21,24,112].map(lessonWord),["уроков","урок","урока","уроков","уроков","уроков","урок","урока","уроков"]);
});
writeFileSync(out+"/agenda-data.json",JSON.stringify({tests},null,2));

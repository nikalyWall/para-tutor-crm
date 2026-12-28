// Deterministic calculations for the teacher dashboard. In-memory fixtures only.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
mkdirSync(out,{recursive:true});
await build({
 stdin:{contents:'export * from "./lib/desk";export * from "./practice/session";export {cost,cents,local} from "./lib/shared";',resolveDir:process.cwd()},
 platform:"node",bundle:true,format:"cjs",outfile:out+"/desk-logic.cjs",
});
const {studentDirectory,searchLessons,lessonIndex,balanceTotals,settledLessons,matchesSearch,asCsv,startDay,restore,change,recordAction,cost,cents,local}=createRequire(import.meta.url)(out+"/desk-logic.cjs");
const report=[];
const test=(key,fn)=>{fn();report.push(key);console.log("OK",key)};
const day=()=>startDay(0,"2026-12-28",true);
test("russian input, digit grouping, whitespace",()=>{
 assert(matchesSearch(" Артём   СЕРГЕЕВ ","Сергеев Артем · Алгебра"));
 assert(matchesSearch("химия мАР","Мария · Химия"));
 assert(matchesSearch("900 12-34","Анна +7 (900) 12-34-567"));
 assert(!matchesSearch("буквы","Мария +7 (900) 12-34-567"));
});
test("do not surface teachers' private notes",()=>{
 const s=day();s.cards[0].notes="Только для учителя";s.cards[0].homework="Примеры";
 assert(!studentDirectory(s).some(r=>matchesSearch("Только для учителя",r.searchText)));
 assert(!studentDirectory(s).some(r=>matchesSearch("Примеры",r.searchText)));
 assert(!searchLessons(s,"Только для учителя").length);
});
test("balances stay separate",()=>{
 const s=day(),d=studentDirectory(s);
 assert.deepEqual(balanceTotals(d),{due:60000,credit:90000,owing:1,prepaid:1});
 assert.equal(d.find(r=>r.card.student==="p0").pending,1);
 assert.equal(d.find(r=>r.card.student==="p0").next.status,"planned");
 assert.equal(settledLessons(s).reduce((a,r)=>a+r.balance,0),60000);
});
test("single-teacher scope",()=>{
 const s=day();
 s.cards.push({...s.cards[1],teacher:"elsewhere",student:"p80"});
 s.lessons.push({...s.lessons[0],teacher:"elsewhere",cost:8400,status:"done",sname:"Unrelated"});
 s.payments.push({...s.payments[0],teacher:"elsewhere",amount:14000});
 assert(!searchLessons(s,"Unrelated").length);
 assert.equal(studentDirectory(s).length,4);
 assert.deepEqual(balanceTotals(studentDirectory(s)),{due:60000,credit:90000,owing:1,prepaid:1});
 assert.equal(settledLessons(s).filter(r=>r.teacher==="elsewhere").length,0);
});
test("advance before first lesson",()=>{
 const s=day();
 change(s,recordAction("student",{}));
 const student=s.cards.at(-1).student;
 change(s,recordAction("pay",{student,amount:"1500,99",paid:"2026-12-28"}));
 assert.equal(studentDirectory(s).at(-1).due,-150099);
 assert.equal(settledLessons(s).find(l=>l.student===student),undefined);
 assert.equal(balanceTotals(studentDirectory(s)).credit,240099);
});
test("oldest charges first and no leakage into future classes",()=>{
 const s=day(),r=s.lessons.find(l=>l.status==="done");
 s.lessons=[{...r,id:"b",cost:45000,begins:"2026-12-28T08:00:00Z"},
  {...r,id:"a",cost:75000,begins:"2026-12-24T11:00:00Z"},
  {...r,id:"c",cost:0,status:"planned",begins:"2026-12-29T11:00:00Z"}];
 s.payments=[{...s.payments[0],amount:80001,student:r.student}];
 assert.deepEqual(settledLessons(s).map(l=>[l.id,l.paid,l.balance]),[["a",75000,0],["b",5001,39999],["c",0,0]]);
 s.payments[0].amount=240000;
 assert.deepEqual(settledLessons(s).map(l=>l.paid),[75000,45000,0]);
 assert.equal(balanceTotals(studentDirectory(s)).credit,120000);
});
test("correct order across timezone offsets and calendar year",()=>{
 const s=day(),base=s.lessons.find(l=>l.id==="lesson-0");
 s.now="2026-12-31T23:59:30+03:00";
 s.lessons=[
  {...base,id:"two",begins:"2027-01-01T00:15:00+03:00",ends:"2027-01-01T01:15:00+03:00"},
  {...base,id:"one",begins:"2026-12-31T21:05:00Z",ends:"2026-12-31T22:05:00Z"},
  {...base,id:"old",begins:"2026-12-31T19:00:00Z",ends:"2026-12-31T20:00:00Z"},
 ];
 assert.equal(studentDirectory(s)[0].next.id,"one");
 assert.deepEqual(searchLessons(s,"макс").map(l=>l.id),["one","two","old"]);
 assert.equal(local(s.lessons[1].begins,s.zone).toISODate(),"2027-01-01");
});
test("search local days, time, Russian month and teacher-only status",()=>{
 const s=day(),find=lessonIndex(s);
 assert.equal(find("сегодня").results.length,4);
 assert.equal(find("завтра").target,"2026-12-29");
 assert.equal(find("послезавтра").target,"2026-12-30");
 assert.equal(find("вчера").results.length,1);
 for(const q of ["завтра в 16:00","29.12.2026 16:00","29 декабря максим","вторник заявка","2026-12-29 16:00"]){
   assert.deepEqual(find(q).results.map(l=>l.id),["lesson-4"],q);
 }
 assert.equal(find("сегодня 9:00").results[0].id,"lesson-0");
 assert.equal(find("без отметки").results[0].id,"lesson-0");
 assert.equal(find("январь").results.length,3);
 assert.equal(find("1 января").target,"2027-01-01");
 assert.equal(find(" 28 ДЕКАБРЯ, 2026 ").target,"2026-12-28");
 assert.equal(find("29.12.2027").results.length,0);
 assert.equal(find("29.12.2027").target,"2027-12-29");
 assert.equal(find("отклонена").results.length,0);
});
test("date search accepts leap years, excludes invalid dates and phone numbers",()=>{
 const find=lessonIndex(day());
 assert.equal(find("29.02").target,"2028-02-29");
 for(const q of ["31.04","2027-02-29","1.13","12.00","00.00","0 января","29.02.2027","+79001234567"]){
   assert.equal(find(q).target,"",q);
   assert.equal(find(q).results.length,0,q);
 }
});
test("search is local to the teacher during year rollover",()=>{
 const s=day();
 s.now="2026-12-31T17:10:00Z";s.zone="Asia/Yekaterinburg";
 s.lessons=[{...s.lessons[0],begins:"2026-12-31T19:05:00Z",ends:"2026-12-31T20:05:00Z"}];
 const find=lessonIndex(s);
 assert.equal(find("сегодня").results.length,0);
 assert.equal(find("завтра 0:05").results.length,1);
 assert.equal(find("01.01.2027 00:05").results.length,1);
 assert.equal(find("31.12.2026").results.length,0);
});
test("currency and CSV round trips",()=>{
 assert.equal(cost(120000,45),90000);
 assert.equal(cents("12,01"),1201); assert.equal(cents("12.013"),0);
 assert.equal(asCsv([["А","Курс"],['София "О."',"=1+1"]]),'\ufeff"А";"Курс"\r\n"София ""О.""";"\' =1+1"');
});
test("control and comparison use independent event streams",()=>{
 const original=startDay(0,"2026-12-28");
 assert.equal(original.lessons.length,8);
 assert.deepEqual(original,restore({day:"2026-12-28",subject:0,events:[]}));
 const s=day(),events=[recordAction("pay",{student:"p1",paid:"2026-12-28",amount:"300.25"})];
 for(const event of events)change(s,event);
 const restored=restore({day:"2026-12-28",subject:0,showcase:true,events});
 assert.deepEqual(restored,s);
 assert.equal(studentDirectory(restored)[1].due,29975);
});
test("filtering and totals for a large synthetic roster",()=>{
 const s=day(),l=s.lessons.find(l=>l.status==="done"),p=s.payments[0],card=s.cards[0];
 s.cards=[];s.lessons=[];s.payments=[];
 let owed=0,credit=0;
 for(let i=0;i<1000;i++){
   const student="s"+i;
   s.cards.push({...card,student,name:"Ученик "+i});
   for(let j=0;j<20;j++)s.lessons.push({...l,id:i+"-"+j,student,cost:120000});
   const shift=(i%7-3)*25000;
   s.payments.push({...p,id:"pay"+i,student,amount:2400000+shift});
   owed+=Math.max(0,-shift);credit+=Math.max(0,shift);
 }
 const rows=studentDirectory(s),totals=balanceTotals(rows);
 assert.equal(rows.length,1000);assert.equal(totals.credit,credit);assert.equal(totals.due,owed);
 assert.equal(settledLessons(s).reduce((a,l)=>a+l.balance,0),owed);
});
writeFileSync(out+"/logic.json",JSON.stringify({passed:report},null,2));
console.log("Logic checks",report.length);

// Synthetic family history. Tests the same functions used by both parent views.
import {build} from "esbuild";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const out=resolve(process.env.CAT_OUTPUT||".lookbook");
mkdirSync(out,{recursive:true});
await build({stdin:{contents:'export * from "./lib/diary";export * from "./practice/session"',resolveDir:process.cwd()},platform:"node",bundle:true,format:"cjs",outfile:out+"/diary.cjs"});
const {familyDiary,attendanceFor,studentDiary,needsAnswer,startDay,studentView,change,recordAction}=createRequire(import.meta.url)(out+"/diary.cjs");
const tests=[];
const test=(key,f)=>{f();tests.push(key);console.log("OK",key)};
const now="2027-01-03T11:00:00.000Z";
const lesson=(id,status,day,time="08")=>({
  id,status,begins:day+"T"+time+":00:00.000Z",ends:day+"T"+String(Number(time)+1).padStart(2,"0")+":00:00.000Z",
  minutes:60,fact:status==="done"?45:0,subject:"Английский",reply:"waiting",student:"p0",teacher:"t0"
});
const rows=[lesson("now","planned","2027-01-03","11"),lesson("miss","absent","2026-12-30"),
  lesson("waiting","planned","2027-01-03","10"),lesson("cancel","cancel","2027-01-01"),
  lesson("request","request","2027-01-04"),lesson("done","done","2026-12-31","22"),
  lesson("other","planned","2027-01-07"),lesson("expired","expired","2026-12-30"),lesson("declined","declined","2026-12-29")];
const ids=items=>items.map(i=>i.id);
test("order independence, ongoing, unmarked boundary",()=>{
  const diary=familyDiary(rows,now);
  assert.deepEqual(ids(diary.next),["now","other"]);
  assert.deepEqual(ids(diary.history),["waiting","cancel","done","miss"]);
  assert.deepEqual(ids(diary.requests),["request"]);
  assert.deepEqual(diary,familyDiary([...rows].reverse(),now));
});
test("local month, no false absences, actual minutes",()=>{
  const {history}=familyDiary(rows,now);
  const a=attendanceFor(history,"Europe/Moscow","2027-01");
  assert.deepEqual(a.months,["2027-01","2026-12"]);
  assert.deepEqual([a.done,a.minutes,a.missed,a.waiting,a.entries.length],[1,45,0,1,3]);
  const b=attendanceFor(history,"Europe/London","2026-12");
  assert.deepEqual([b.done,b.missed,b.waiting],[1,1,0]);
  const empty=attendanceFor(history,"Europe/Moscow","2025-01");
  assert.equal(empty.entries.length,0);
});
test("answer is owed by the recipient of a pending change only",()=>{
  const at=Date.parse(now);
  assert(!needsAnswer(rows[2],"p0",at));
  assert(needsAnswer(rows[6],"p0",at));
  assert(!needsAnswer({...rows[6],reply:"yes"},"p0",at));
  const offer={...rows[6],proposal:"2027-01-09T10:00:00Z",reply:"yes",proposer:"p0"};
  assert(!needsAnswer(offer,"p0",at));
  assert(needsAnswer({...offer,proposer:"t0"},"p0",at));
});
test("nearest first and reverse history, no other learner",()=>{
  const d=studentDiary([...rows,{...rows[0],student:"p1",id:"unrelated"}],"p0",now);
  assert.deepEqual(ids(d.upcoming),["now","request","other"]);
  assert(!ids(d.all).includes("unrelated"));
  assert.equal(d.history[0].id,"waiting");
  assert.equal(d.all.length,rows.length);
});
test("private notes and location stay out of family view",()=>{
 const s=startDay(0,"2026-12-28",true);
 change(s,recordAction("card",{student:"p0",homework:"Повторить материал прошлого урока",price:1200,notes:"Разобрать ошибки в начале урока"}));
 const parent=studentView(s,"p0",true);
 assert.equal(parent.cards[0].notes,"");assert(parent.cards[0].homework);
 assert(!parent.lessons.some(l=>l.place||l.contact||l.source||l.student!=="p0"));
 assert.equal(parent.payments.length,0);
});
writeFileSync(out+"/diary-data.json",JSON.stringify({tests},null,2));

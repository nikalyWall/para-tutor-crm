import type { Card, Lesson, State } from "./shared";

export const byStart = (a: Lesson, b: Lesson) =>
  Date.parse(a.begins) - Date.parse(b.begins);
export const onCalendar = (lesson: Lesson) =>
  ["planned", "done", "absent", "request"].includes(lesson.status);
export const isPending = (lesson: Lesson, now: string) =>
  lesson.status === "planned" && Date.parse(lesson.ends) <= Date.parse(now);

export function normalizeSearch(text: string) {
  return text.toLocaleLowerCase("ru").replaceAll("ё", "е").trim().replace(/\s+/g, " ");
}
export function matchesSearch(query: string, value: string) {
  const clean = normalizeSearch(query);
  if (!clean) return true;
  if (/^[\d ()+-]+$/.test(clean) && /\d/.test(clean)) {
    const digits = clean.replace(/\D/g, "");
    return value.replace(/\D/g, "").includes(digits);
  }
  const normalized = normalizeSearch(value);
  return clean.split(" ").every(part => normalized.includes(part));
}

export type StudentEntry = {
  card: Card;
  due: number;
  last?: Lesson;
  next?: Lesson;
  pending: number;
  searchText: string;
};

// This index is for a teacher's own visible cards. Never index private notes.
export function studentDirectory(state: State): StudentEntry[] {
  const map = new Map<string, StudentEntry>();
  for (const card of state.cards) {
    if (card.teacher !== state.me.id) continue;
    map.set(card.student,{
      card, due: 0, pending: 0,
      searchText: [card.name, card.contact, card.subject].filter(Boolean).join(" "),
    });
  }
  const now = Date.parse(state.now);
  for (const lesson of state.lessons) {
    if (lesson.teacher !== state.me.id) continue;
    const row = map.get(lesson.student);
    if (!row) continue;
    row.due += lesson.cost;
    if (lesson.status === "done" && (!row.last || byStart(row.last,lesson)<0)) row.last = lesson;
    if (lesson.status !== "planned") continue;
    if (Date.parse(lesson.ends)<=now) row.pending++;
    else if (!row.next || byStart(row.next,lesson)>0) row.next = lesson;
  }
  for(const payment of state.payments){
    if (payment.teacher !== state.me.id) continue;
    const row = map.get(payment.student);
    if (row) row.due -= payment.amount;
  }
  return [...map.values()];
}

export function searchLessons(s:State, query:string) {
  return s.lessons.filter(l=>l.teacher===s.me.id && onCalendar(l) && matchesSearch(query,l.sname+" "+l.subject))
    .sort((a,b)=>{
      const pastA = Date.parse(a.ends) <= Date.parse(s.now), pastB = Date.parse(b.ends) <= Date.parse(s.now);
      return Number(pastA)-Number(pastB) || (pastA ? -1 : 1)*byStart(a,b);
    });
}

export function balanceTotals(rows: StudentEntry[]) {
  let due=0,credit=0,owing=0,prepaid=0;
  for(const row of rows){
    if(row.due>0){due+=row.due;owing++}
    else if(row.due<0){credit-=row.due;prepaid++}
  }
  return {due,credit,owing,prepaid};
}

// A receipt may settle older lessons. Allocate before filtering by lesson date.
// Any unused payment remains in the learner's account, even without a lesson.
export function settledLessons(state:State){
 const payments=new Map<string,number>();
 const teacher=state.me.id;
 for(const p of state.payments){
   if(p.teacher===teacher)payments.set(p.student,(payments.get(p.student)||0)+p.amount)
 }
 return state.lessons.filter(l=>l.teacher===teacher&&["planned","done","absent","cancel"].includes(l.status))
   .sort(byStart).map(l=>{
      const available=payments.get(l.student)||0;
      const paid=Math.min(available,l.cost);
      payments.set(l.student,available-paid);
      return {...l,paid,balance:l.cost-paid};
   });
}

export function asCsv(rows:string[][]){
 return "\ufeff"+rows.map(line=>line.map(v=>'"'+v.replace(/^[\s=+@-]/,"' $&").replaceAll('"','""')+'"').join(";")).join("\r\n");
}


import { local, type Lesson } from "./shared";
import { byStart } from "./desk";

export type DiaryEntry = Pick<
  Lesson,
  | "id"
  | "begins"
  | "ends"
  | "minutes"
  | "status"
  | "reply"
  | "subject"
  | "meeting"
  | "fact"
  | "proposal"
>;

export const byDate = (a: DiaryEntry, b: DiaryEntry) =>
  Date.parse(a.begins) - Date.parse(b.begins);

export function familyDiary(rows: DiaryEntry[], now: string) {
  const cutoff = Date.parse(now);
  const next: DiaryEntry[] = [],
    history: DiaryEntry[] = [],
    requests: DiaryEntry[] = [];
  for (const entry of rows) {
    if (entry.status === "request") {
      if (Date.parse(entry.begins) > cutoff) requests.push(entry);
    } else if (entry.status === "planned" && Date.parse(entry.ends) > cutoff) {
      next.push(entry);
    } else if (["done", "absent", "cancel", "planned"].includes(entry.status)) {
      history.push(entry);
    }
  }
  return {
    next: next.sort(byDate),
    requests: requests.sort(byDate),
    history: history.sort((a, b) => byDate(b, a)),
  };
}

export function attendanceFor(
  history: DiaryEntry[],
  zone: string,
  month: string,
) {
  const months = new Set<string>();
  const entries: DiaryEntry[] = [];
  let done = 0,
    missed = 0,
    waiting = 0,
    minutes = 0;
  for (const row of history) {
    const key = local(row.begins, zone).toFormat("yyyy-MM");
    months.add(key);
    if (month && key !== month) continue;
    entries.push(row);
    if (row.status === "done") {
      done++;
      minutes += row.fact;
    } else if (row.status === "absent") missed++;
    else if (row.status === "planned") waiting++;
  }
  return {
    months: Array.from(months).sort().reverse(),
    entries,
    done,
    missed,
    waiting,
    minutes,
  };
}

export function needsAnswer(l: Lesson, user: string, now: number) {
  if (!["planned", "request"].includes(l.status) || Date.parse(l.ends) <= now)
    return false;
  if (l.proposal) return l.proposer !== user;
  return l.status === "planned" && l.reply === "waiting";
}

export function studentDiary(rows: Lesson[], user: string, now: string) {
  const cutoff = Date.parse(now);
  const upcoming: Lesson[] = [],
    history: Lesson[] = [],
    invites: Lesson[] = [];
  for (const l of rows) {
    if (l.student !== user) continue;
    if (
      ["planned", "request"].includes(l.status) &&
      Date.parse(l.ends) > cutoff
    ) {
      upcoming.push(l);
      if (needsAnswer(l, user, cutoff)) invites.push(l);
    } else history.push(l);
  }
  upcoming.sort(byStart);
  history.sort((a, b) => byStart(b, a));
  invites.sort(byStart);
  return { upcoming, history, invites, all: [...upcoming, ...history] };
}

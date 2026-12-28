import { fits, local, type Lesson, type Slot, type State } from "./shared";
import { byStart, onCalendar, isPending } from "./desk";

export function weekOf(state: State, anchor: string) {
  const { zone, me } = state;
  const first = local(anchor, zone).startOf("week");
  const until = first.plus({ weeks: 1 });
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = first.plus({ days: index });
    return {
      date,
      key: date.toISODate()!,
      entries: [] as Lesson[],
      starts: [] as Slot[],
    };
  });
  const dayFor = (stamp: number) => {
    if (!(stamp >= +first && stamp < +until)) return;
    return days[local(new Date(stamp).toISOString(), zone).weekday - 1];
  };
  if (me.role !== "teacher") return days;
  for (const lesson of state.lessons) {
    if (lesson.teacher !== me.id || !onCalendar(lesson)) continue;
    dayFor(Date.parse(lesson.begins))?.entries.push(lesson);
  }
  for (const day of days) day.entries.sort(byStart);

  // The server supplies possible starts, sometimes 30 minutes apart.
  // Never infer a new opening from blank space in the calendar.
  const now = Date.parse(state.now);
  const seen = new Set<number>();
  for (const slot of state.slots) {
    const stamp = Date.parse(slot.start);
    if (slot.teacher !== me.id || !(stamp > now) || seen.has(stamp)) continue;
    const day = dayFor(stamp);
    if (!day || !fits(me.info, local(slot.start, me.zone), me.info.minutes))
      continue;
    const end = stamp + me.info.minutes * 60_000;
    if (
      day.entries.some(
        (l) => Date.parse(l.begins) < end && Date.parse(l.ends) > stamp,
      )
    )
      continue;
    day.starts.push(slot);
    seen.add(stamp);
  }
  for (const day of days)
    day.starts.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return days;
}

export type AgendaDay = ReturnType<typeof weekOf>[number];

export function agendaTotals(days: AgendaDay[], now: string) {
  let lessons = 0,
    reserved = 0,
    minutes = 0,
    pending = 0;
  for (const { entries } of days)
    for (const row of entries) {
      if (row.status === "request") reserved++;
      else {
        lessons++;
        minutes += row.minutes;
      }
      if (isPending(row, now)) pending++;
    }
  return { lessons, reserved, minutes, pending };
}

export function dateRange(from: AgendaDay["date"], to: AgendaDay["date"]) {
  const left =
    from.year !== to.year
      ? "d MMM yyyy"
      : from.month !== to.month
        ? "d MMM"
        : "d";
  return from.toFormat(left) + " – " + to.toFormat("d MMM yyyy");
}

export function lessonWord(n: number) {
  const ends = n % 10;
  return n % 100 >= 11 && n % 100 <= 14
    ? "уроков"
    : ends === 1
      ? "урок"
      : ends >= 2 && ends <= 4
        ? "урока"
        : "уроков";
}

export function previewStart(iso: string, zone: string, reference?: string) {
  // Native datetime-local fields have no offset. Preserve the exact slot
  // chosen on a day when the same wall clock time can occur twice.
  const wall = (v: string) => local(v, zone).toFormat("yyyy-MM-dd'T'HH:mm");
  if (reference && wall(reference) === iso)
    return local(reference, zone).toUTC().toISO();
  const parsed = local(iso, zone);
  return parsed.isValid && wall(iso) === iso ? parsed.toUTC().toISO() : null;
}

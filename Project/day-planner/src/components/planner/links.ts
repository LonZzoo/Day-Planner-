"use client";

/**
 * Keeps the pages in step:
 *   a new day            → yesterday's timeline and ticked tasks are cleared, open tasks stay
 *   dated task, Calendar → appears on Today's list on its day; ticking it ticks the calendar
 * Timed events appear on Today's board by themselves (see plan-day.ts).
 */
import { calendarStore, iso } from "./data/calendar";
import { getDay, subscribeDay, update } from "./store";

const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

/** Weeks start on Saturday (weekend: Friday and Saturday). */
export const weekStart = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x; };

function rollover() {
  const now = new Date(), today = iso(now), last = read<string>("pro_date", "");
  if (last === today) return;
  write("pro_date", today);
  if (!last) return;
  const was = new Date(`${last}T12:00:00`), y = new Date(now);
  y.setDate(y.getDate() - 1);
  const slot = (was.getDay() + 6) % 7, newWeek = iso(weekStart(was)) !== iso(weekStart(now));
  update((s) => ({
    ...s,
    blocks: [],
    tasks: s.tasks.filter((t) => !t.done),
    mood: null,
    focus: { ...s.focus, done: 0 },
    habits: s.habits.map((h) => ({ ...h, streak: last === iso(y) && h.week[slot] ? h.streak : 0, week: newWeek ? h.week.map(() => false) : h.week })),
  }));
  write("pro_pulled", []);
}

let busy = false;
function syncTasks() {
  if (busy) return;
  busy = true;
  const today = iso(new Date());
  const events = calendarStore.get().events, day = getDay();
  const pulled = new Set(read<string[]>("pro_pulled", []));
  const have = new Map(day.tasks.map((t) => [t.id, t]));
  const due = events.filter((e) => e.task && !e.done && e.date <= today);
  // Taken off Today's list (deleted, or moved to tomorrow): drop the old calendar task.
  const gone = new Set(due.filter((e) => pulled.has(e.id) && !have.has(`cal-${e.id}`)).map((e) => e.id));
  const add = due.filter((e) => !pulled.has(e.id) && !have.has(`cal-${e.id}`));
  const flip = events.filter((e) => e.task && have.has(`cal-${e.id}`) && !!e.done !== have.get(`cal-${e.id}`)!.done);
  // Deleted or moved later on the Calendar: take it off Today's list.
  const stale = day.tasks.filter((t) => t.id.startsWith("cal-") && !events.some((e) => `cal-${e.id}` === t.id && e.date <= today));
  if (add.length) {
    add.forEach((e) => pulled.add(e.id));
    write("pro_pulled", [...pulled]);
  }
  if (gone.size || flip.length) calendarStore.update((c) => ({ ...c, events: c.events.filter((e) => !gone.has(e.id)).map((e) => (flip.some((f) => f.id === e.id) ? { ...e, done: have.get(`cal-${e.id}`)!.done } : e)) }));
  if (add.length || stale.length)
    update((s) => {
      const out = new Set(stale.map((t) => t.id));
      return {
        ...s,
        tasks: [...s.tasks.filter((t) => !out.has(t.id)), ...add.map((e) => ({ id: `cal-${e.id}`, title: e.title, done: false, top: false, tag: "Calendar", tone: "blue" as const }))],
      };
    });
  busy = false;
}

/** Tick a dated task from the Calendar or Year page, keeping Today's copy in step. */
export function setDone(id: string, done: boolean) {
  update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === `cal-${id}` ? { ...t, done } : t)) }));
  calendarStore.update((c) => ({ ...c, events: c.events.map((e) => (e.id === id ? { ...e, done } : e)) }));
}

export function startLinks() {
  const run = () => { rollover(); syncTasks(); };
  run();
  const a = subscribeDay(syncTasks), b = calendarStore.subscribe(syncTasks), t = setInterval(run, 30_000);
  return () => { a(); b(); clearInterval(t); };
}

"use client";

/** One line of text in, the right record out. `route()` only reads; `commit()` writes. */
import { fmt, update as updateDay, uid, type Tone } from "./store";
import { calendarStore, iso, KIND_TONE, type Kind } from "./data/calendar";
import { plansStore } from "./data/plans";

export type CaptureType = "auto" | "task" | "event" | "habit" | "note" | "goal";

export interface Plan {
  type: Exclude<CaptureType, "auto">;
  title: string;
  page: string; // hash of the page it lands on
  dest: string; // "Calendar · Sat 19 Dec · 18:00"
  detail?: string; // "Family · every week"
  tone: Tone;
  commit: () => string; // returns a short confirmation
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const TRIP = /\b(flights?|trip|hotel|pack|packing|passport|visa|train seats)\b/i;
const WORK = /\b(deck|meeting|client|invoice|email|report|review|call with|standup|stand-up)\b/i;

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tidy = (s: string) => cap(s.replace(/\s{2,}/g, " ").replace(/^[\s,.:-]+|[\s,.:-]+$/g, "").trim());
const nice = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** Pull a date out of the text: today, tomorrow, (by|on|next) weekday, "on 21". */
function takeDate(t: string, now: Date): { date?: Date; by?: boolean; weekly?: number; rest: string } {
  let rest = t;
  const every = rest.match(new RegExp(`\\bevery\\s+(${WEEKDAYS.join("|")}|${SHORT.join("|")})\\b`, "i"));
  if (every) {
    const wd = SHORT.indexOf(every[1].slice(0, 3).toLowerCase());
    const d = new Date(now);
    d.setDate(d.getDate() + ((wd - d.getDay() + 7) % 7));
    return { date: d, weekly: wd, rest: rest.replace(every[0], "") };
  }
  const rel = rest.match(/\b(today|tonight|tomorrow)\b/i);
  if (rel) {
    const d = new Date(now);
    if (/tomorrow/i.test(rel[1])) d.setDate(d.getDate() + 1);
    return { date: d, rest: rest.replace(rel[0], "") };
  }
  const wdm = rest.match(new RegExp(`\\b(by|on|next|this)?\\s*(${WEEKDAYS.join("|")}|${SHORT.join("|")})\\b`, "i"));
  if (wdm) {
    const wd = SHORT.indexOf(wdm[2].slice(0, 3).toLowerCase());
    const d = new Date(now);
    let add = (wd - d.getDay() + 7) % 7;
    if (add === 0 && !/this/i.test(wdm[1] ?? "")) add = 7;
    d.setDate(d.getDate() + add);
    return { date: d, by: /by/i.test(wdm[1] ?? ""), rest: rest.replace(wdm[0], "") };
  }
  const dom = rest.match(/\b(?:on|by)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?:am|pm|:|\.|pages|min|m\b|h\b))/i);
  if (dom) {
    const n = Number(dom[1]);
    const d = new Date(now.getFullYear(), now.getMonth(), n, 12);
    if (d < now) d.setMonth(d.getMonth() + 1);
    return { date: d, by: /by/i.test(dom[0]), rest: rest.replace(dom[0], "") };
  }
  return { rest };
}

/** Pull a time out: 18:30, 6pm, 7am-8am, "at 6" (1–6 read as evening). */
function takeTime(t: string): { start?: number; end?: number; loose?: boolean; rest: string } {
  const re = /\b(?:at|from)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?(?:\s*(?:-|–|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?)?\b/i;
  const m = t.match(re);
  if (!m) return { rest: t };
  const hasAt = /^\s*(at|from)\b/i.test(m[0]);
  if (!(m[2] || m[3] || hasAt)) return { rest: t };
  const toMin = (hh: string, mm?: string, ap?: string) => {
    let H = Number(hh) % 24;
    if (ap) {
      const pm = ap.toLowerCase() === "pm";
      if (pm && H < 12) H += 12;
      if (!pm && H === 12) H = 0;
    } else if (!mm && H >= 1 && H <= 6) H += 12; // "at 6" → 18:00, "at 7" → 07:00
    return H * 60 + (mm ? Number(mm) : 0);
  };
  const start = toMin(m[1], m[2], m[3]);
  const end = m[4] ? toMin(m[4], m[5], m[6] || m[3]) : undefined;
  return { start, end, loose: !m[3] && !m[6], rest: t.replace(m[0], " ") };
}

function guessKind(t: string): Kind {
  if (TRIP.test(t)) return "trip";
  if (WORK.test(t)) return "work";
  if (/\b(pay|bill|bank|tax|budget)\b/i.test(t)) return "money";
  return "me";
}
const KIND_WORD: Record<Kind, string> = { me: "Personal", work: "Work", family: "Family", health: "Health", money: "Money", trip: "Travel" };
const TAG: Record<Kind, string> = { me: "Life", work: "Work", family: "Home", health: "Health", money: "Money", trip: "Travel" };

/** Decide where a line goes. `force` is the type the user picked, or "auto". */
export function route(raw: string, force: CaptureType = "auto", now = new Date(), mins = 60): Plan | null {
  const text = raw.trim();
  if (!text) return null;
  const todayKey = iso(now);
  const auto = force === "auto";

  // ── Goal ───────────────────────────────────────────────────────────
  if (force === "goal" || (auto && /^(goal[:\s]|i want to\b|save for\b|learn to\b|by next year\b)/i.test(text))) {
    const name = tidy(text.replace(/^(goal[:\s]*|i want to\s*)/i, ""));
    return {
      type: "goal",
      title: name,
      page: "plans",
      dest: "Plans · new goal",
      detail: "Add its steps on the Plans page",
      tone: "green",
      commit: () => {
        const tones: Tone[] = ["green", "violet", "sky", "coral", "sun", "pink", "blue"];
        plansStore.update((s) => ({ ...s, goals: [...s.goals, { id: uid(), name, tone: tones[s.goals.length % tones.length], why: "", milestones: [] }] }));
        return `Goal added to Plans`;
      },
    };
  }

  // ── Habit ──────────────────────────────────────────────────────────
  if (force === "habit" || (auto && /^(habit[:\s]|every day\b|daily\b)/i.test(text))) {
    const name = tidy(text.replace(/^(habit[:\s]*|every day\s*|daily\s*)/i, "").replace(/\bevery day\b|\bdaily\b/i, ""));
    return {
      type: "habit",
      title: name,
      page: "today",
      dest: "Today · habits",
      detail: "Tracked Sat–Fri with a streak",
      tone: "pink",
      commit: () => {
        updateDay((s) => ({ ...s, habits: [...s.habits, { id: uid(), name, icon: /gym|run|walk|workout/i.test(name) ? "run" : /read|book/i.test(name) ? "book" : /sleep|bed/i.test(name) ? "moon" : /write|journal/i.test(name) ? "pen" : "leaf", tone: "pink", goal: "Once a day", week: [false, false, false, false, false, false, false], streak: 0 }] }));
        return `Habit added to Today`;
      },
    };
  }

  // ── Note ───────────────────────────────────────────────────────────
  if (force === "note" || (auto && /^(note|idea|remember that)\b[:\s]/i.test(text))) {
    const body = tidy(text.replace(/^(note|idea|remember that)\b[:\s]*/i, ""));
    return {
      type: "note",
      title: body,
      page: "today",
      dest: "Day notes",
      detail: "Saved with the time",
      tone: "ink",
      commit: () => {
        updateDay((s) => ({ ...s, notes: [...s.notes, { id: uid(), text: body, at: fmt(now.getHours() * 60 + now.getMinutes()) }] }));
        return "Note saved";
      },
    };
  }

  // ── Event or task (with date / time) ───────────────────────────────
  const d = takeDate(text, now);
  const tm = takeTime(d.rest);
  const title = tidy(tm.rest.replace(/\b(at|on|by|from)$/i, "").replace(/\s+(at|on|by)\s*$/i, "")) || "New item";
  const kind = guessKind(text);
  let date = d.date ?? now;
  // A time that has already passed: "at 9" can still mean tonight, otherwise it goes on tomorrow.
  const clock = now.getHours() * 60 + now.getMinutes();
  const tonight = /\btonight\b/i.test(text);
  if (tm.start != null && (tm.start < clock || tonight) && d.weekly == null && iso(date) === todayKey) {
    if (tm.loose && tm.start < 720 && (tonight || (tm.start + 720 >= clock && tm.start + 720 < 23 * 60))) {
      tm.start += 720;
      if (tm.end != null && tm.end < 720) tm.end += 720;
    } else if (!d.date) {
      date = new Date(now);
      date.setDate(date.getDate() + 1);
    }
  }
  const key = iso(date);
  const hasTime = tm.start != null;
  const isEvent = force === "event" || (auto && (hasTime || d.weekly != null));

  if (isEvent) {
    const start = tm.start;
    const end = start != null ? Math.max(tm.end ?? start + mins, start + 15) : undefined;
    const today = key === todayKey && d.weekly == null && start != null;
    const k: Kind = kind;
    return {
      type: "event",
      title,
      page: today ? "today" : "calendar",
      dest: `${today ? "Today · Your day" : "Calendar"} · ${d.weekly != null ? `every ${WEEKDAYS[d.weekly].replace(/^./, (c) => c.toUpperCase())}` : key === todayKey ? "today" : nice(date)}${start != null ? ` · ${fmt(start)}` : " · all day"}`,
      detail: `${KIND_WORD[k]}${d.weekly != null ? " · repeats weekly" : ""}`,
      tone: KIND_TONE[k],
      commit: () => {
        if (today) {
          updateDay((s) => ({ ...s, blocks: [...s.blocks, { id: uid(), title, start: start!, end: end!, tone: KIND_TONE[k] }].sort((a, b) => a.start - b.start) }));
          return `Added to Your day at ${fmt(start!)}`;
        }
        calendarStore.update((s) => ({ ...s, events: [...s.events, { id: uid(), title, date: key, start, end, kind: k, weekly: d.weekly != null || undefined }] }));
        return `${title} is on ${d.weekly != null ? "your calendar every week" : nice(date)}${start != null ? ` at ${fmt(start)}` : ""}.`;
      },
    };
  }

  // a task: today → Today's list; another day → a dated task on the Calendar
  const later = d.date && key !== todayKey;
  return {
    type: "task",
    title,
    page: later ? "calendar" : "today",
    dest: later ? `Calendar · ${d.by ? "due " : ""}${nice(date)}` : "Today · Today's list",
    detail: KIND_WORD[kind] + (TRIP.test(text) && kind === "trip" ? " · goes with your trip" : ""),
    tone: KIND_TONE[kind],
    commit: () => {
      if (later) {
        calendarStore.update((s) => ({ ...s, events: [...s.events, { id: uid(), title, date: key, kind, task: true }] }));
        return `Task added to Calendar for ${nice(date)}`;
      }
      updateDay((s) => ({ ...s, tasks: [...s.tasks, { id: uid(), title, done: false, top: false, tag: TAG[kind], tone: KIND_TONE[kind] }] }));
      return "Task added to Today's list";
    },
  };
}

export const EXAMPLES = ["Gym at 6pm", "Client meeting tomorrow at 11", "Book flights by Thursday", "Goal: reach German B1", "Habit: read German", "Note: ask about the contract"];

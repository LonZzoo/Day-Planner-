/** What is still open today, and whether it is time to remind. Pure code, so it can be tested. */
export interface Prefs { first: number; every: number; until: number } // first/until: minutes from midnight, every: hours
export const DEFAULTS: Prefs = { first: 9 * 60, every: 4, until: 22 * 60 };

type Rows = Record<string, string>;
const read = <T>(rows: Rows, key: string, d: T): T => { try { return (JSON.parse(rows[key]) as T) ?? d; } catch { return d; } };

/** Date and minutes after midnight, in the user's own timezone. */
export function localNow(now: Date, tz: string) {
  const parts = (zone: string) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  let p;
  try { p = parts(tz); } catch { p = parts("Africa/Cairo"); }
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** Unticked Today tasks, dated tasks due by today, and today's habits. */
export function openItems(rows: Rows, date: string) {
  const day = read<{ tasks?: { id: string; title: string; done: boolean }[] }>(rows, "pro_day_v1", {});
  const cal = read<{ events?: { title: string; date: string; task?: boolean; done?: boolean }[] }>(rows, "pro_calendar_v1", {});
  const musts = read<{ items?: { id: string; title: string; since: string; removed?: string; weekday?: number }[]; log?: Record<string, string[]> }>(rows, "pro_musts_v1", {});
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const tasks = [
    // "cal-" entries are copies of Calendar tasks, counted from the Calendar below
    ...(day.tasks ?? []).filter((t) => !t.done && !t.id.startsWith("cal-")).map((t) => t.title),
    ...(cal.events ?? []).filter((e) => e.task && !e.done && e.date <= date).map((e) => e.title),
  ];
  const habits = (musts.items ?? [])
    .filter((m) => m.since <= date && (!m.removed || date < m.removed) && (m.weekday == null || m.weekday === weekday) && !musts.log?.[date]?.includes(m.id))
    .map((m) => m.title);
  return { tasks, habits };
}

export const prefsOf = (rows: Rows): Prefs => ({ ...DEFAULTS, ...read<Partial<Prefs>>(rows, "pro_remind_v1", {}) });

/** "first" for the day's opening reminder, "again" for a follow-up, null for nothing. */
export function due(prefs: Prefs, now: { date: string; minutes: number }, last: { date: string; at: number } | null, atMs: number): "first" | "again" | null {
  if (now.minutes < prefs.first || now.minutes > prefs.until) return null;
  if (!last || last.date !== now.date) return "first";
  return atMs - last.at >= Math.max(1, prefs.every) * 3_600_000 - 60_000 ? "again" : null;
}

export function message(kind: "first" | "again", open: { tasks: string[]; habits: string[] }) {
  const all = [...open.tasks, ...open.habits], n = all.length;
  const list = all.slice(0, 4).join(", ") + (n > 4 ? ` and ${n - 4} more` : "");
  return {
    title: kind === "first" ? (n === 1 ? "Today you have 1 thing to do" : `Today you have ${n} things to do`) : n === 1 ? "Still 1 thing left today" : `Still ${n} things left today`,
    body: list,
  };
}

/** Only real browser push services may be called. */
export function safeEndpoint(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}

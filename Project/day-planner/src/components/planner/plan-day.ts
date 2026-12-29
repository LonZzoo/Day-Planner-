"use client";

/**
 * The part that makes the day plan itself. No drawing here:
 *
 *   planJobs()  which tasks still need a time, small ones gathered together
 *   firstGap()  the first free gap that is long enough
 *   settle()    push movable blocks out of the way of fixed ones
 *   readSay()   "gym at 5, call mum after lunch" → things to add
 *
 * and the actions the buttons call: planMyDay, runLate, dropBlock, fitTask, addSaid.
 */
import { flight, wait } from "./flight";
import { route, type Plan } from "./capture";
import { calendarStore, iso, KIND_TONE, type CalEvent, type Kind } from "./data/calendar";
import { settingsStore } from "./data/settings";
import { fmt, getDay, uid, update, type Block, type DayState, type Task, type Tone } from "./store";

/** Tasks are planned in the hours picked in Settings; nothing is pushed past LAST. */
const LAST = 23 * 60;
const hours = () => settingsStore.get();
const up = (m: number) => Math.ceil(m / 15) * 15;
export const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`);

// ── The line under the board: what just happened, with Undo ─────────────

export type Notice = { text: string; undo?: () => void; action?: { label: string; run: () => void } };
let notice: Notice | null = null, busyNow = false;
const subs = new Set<() => void>();
export const noticeStore = { subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)), get: () => notice, planning: () => busyNow };
const ping = () => subs.forEach((f) => f());
export const say = (n: Notice | null) => { notice = n; ping(); };
const remember = () => {
  const day = getDay(), cal = calendarStore.get();
  return () => { update(() => day); calendarStore.update(() => cal); say(null); };
};

// ── Rules ───────────────────────────────────────────────────────────────

/** Timed calendar events that happen today: shown on the board and never moved. */
export function eventsToday(events: CalEvent[], now: Date): Block[] {
  const key = iso(now), wd = now.getDay();
  return events
    .filter((e) => e.start != null && !e.done && (e.date === key || (e.weekly && e.date <= key && new Date(`${e.date}T12:00:00`).getDay() === wd)))
    .map((e) => ({ id: `cal-${e.id}`, title: e.title, start: e.start!, end: e.end ?? e.start! + 60, tone: KIND_TONE[e.kind], where: e.where, locked: true }));
}
const events = () => eventsToday(calendarStore.get().events, new Date());

export const loose = (s: DayState) => {
  const placed = new Set(s.blocks.flatMap((b) => b.tasks ?? []));
  return s.tasks.filter((t) => !t.done && !placed.has(t.id));
};

const cross = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && a.end > b.start;

export function firstGap(blocks: Block[], len: number, from: number, until: number): number | null {
  let t = up(from);
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    if (b.end <= t) continue;
    if (b.start - t >= len) break;
    t = Math.max(t, up(b.end));
  }
  return t + len <= until ? t : null;
}

type Job = { title: string; len: number; tone: Tone; tasks: Task[] };
/** Top three first, then the long ones. Jobs of 15 minutes or less share one block. */
export function planJobs(tasks: Task[]): Job[] {
  const small = tasks.filter((t) => (t.mins ?? 30) <= 15), bundle = small.length > 1 ? small : [];
  const jobs: Job[] = tasks
    .filter((t) => !bundle.includes(t))
    .sort((a, b) => Number(b.top) - Number(a.top) || (b.mins ?? 30) - (a.mins ?? 30))
    .map((t) => ({ title: t.title, len: Math.max(30, up(t.mins ?? 30)), tone: t.tone, tasks: [t] }));
  if (bundle.length) jobs.push({ title: `${bundle.length} quick jobs`, len: Math.max(30, up(bundle.reduce((n, t) => n + (t.mins ?? 15), 0))), tone: "violet", tasks: bundle });
  return jobs;
}
const toBlock = (j: Job, start: number): Block => ({
  id: uid(), title: j.title, start, end: start + j.len, tone: j.tone, tasks: j.tasks.map((t) => t.id),
  notes: j.tasks.length === 1 ? j.tasks[0].notes : undefined,
  steps: j.tasks.length > 1 ? j.tasks.map((t) => ({ id: t.id, text: t.title, done: t.done })) : undefined,
});

/** Slide movable blocks later until nothing overlaps. What no longer fits comes back in `out`. */
export function settle(blocks: Block[], now: number, fixed: Block[], keep?: string, hold?: { start: number; end: number }) {
  const still = (b: Block) => !!b.locked || !!b.done || b.start <= now;
  const list = blocks.map((b) => ({ ...b }));
  const walls: { start: number; end: number }[] = [...fixed, ...(hold ? [hold] : []), ...list.filter((b) => b.id !== keep && still(b))];
  const out: Block[] = [], moved: Block[] = [];
  const kept = list.find((b) => b.id === keep);
  const movers = list.filter((b) => b.id !== keep && !still(b)).sort((a, b) => a.start - b.start);
  for (const b of kept ? [kept, ...movers] : movers) {
    const len = b.end - b.start, was = b.start;
    for (let hit = walls.find((w) => cross(w, b)); hit; hit = walls.find((w) => cross(w, b))) { b.start = up(hit.end); b.end = b.start + len; }
    if (b.end > LAST) { b.start = was; b.end = was + len; out.push(b); continue; }
    if (b.start !== was) moved.push(b);
    walls.push(b);
  }
  return { blocks: list.filter((b) => !out.includes(b)).sort((a, b) => a.start - b.start), moved, out };
}

/** Send blocks to tomorrow on the Calendar, with their tasks. */
export function tomorrow(out: Block[], tasks: Task[]) {
  if (!out.length && !tasks.length) return;
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const kind = (t: Tone) => (Object.entries(KIND_TONE).find(([, v]) => v === t)?.[0] ?? "me") as Kind;
  const day = getDay();
  const add: Omit<CalEvent, "id">[] = [
    ...out.filter((b) => !b.tasks?.length).map((b) => ({ title: b.title, date: iso(d), start: b.start, end: b.end, kind: kind(b.tone), where: b.where })),
    ...[...tasks, ...day.tasks.filter((t) => !t.done && out.some((b) => b.tasks?.includes(t.id)))].map((t) => ({ title: t.title, date: iso(d), kind: kind(t.tone), task: true })),
  ];
  const gone = new Set([...tasks.map((t) => t.id), ...out.flatMap((b) => b.tasks ?? [])]);
  calendarStore.update((c) => ({ ...c, events: [...c.events, ...add.map((e) => ({ ...e, id: uid() }))] }));
  update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.done || !gone.has(t.id)) }));
}

const story = (moved: Block[], out: Block[]) =>
  [
    moved.length === 1 ? `${moved[0].title} moved to ${fmt(moved[0].start)}.` : moved.length ? `${moved.length} blocks moved.` : "",
    out.length === 1 ? `${out[0].title} goes to tomorrow.` : out.length ? `${out.length} blocks go to tomorrow.` : "",
  ].filter(Boolean).join(" ");

// ── Actions ─────────────────────────────────────────────────────────────

/** Give every loose task a time. They fly in one after the other. */
export async function planMyDay(now: number) {
  if (busyNow) return;
  const undo = remember(), jobs = planJobs(loose(getDay()));
  busyNow = true;
  say(null);
  let placed = 0;
  for (const j of jobs) {
    const start = firstGap([...getDay().blocks, ...events()], j.len, Math.max(now, hours().from), hours().until);
    if (start == null) continue;
    flight(() => update((s) => ({ ...s, blocks: [...s.blocks, toBlock(j, start)].sort((a, b) => a.start - b.start) })), j.tasks.map((t) => t.id));
    placed += j.tasks.length;
    await wait(230);
  }
  await wait(650);
  busyNow = false;
  const rest = loose(getDay());
  say({
    text: !rest.length ? `Done. ${placed} ${placed === 1 ? "task has" : "tasks have"} a time today.` : placed ? `${placed} planned. No room left for ${rest.length}.` : `Today is full. ${rest.length} ${rest.length === 1 ? "task" : "tasks"} still to place.`,
    undo: placed ? undo : undefined,
    action: rest.length ? { label: "Move to tomorrow", run: () => { const back = remember(); tomorrow([], rest); say({ text: `${rest.length} moved to tomorrow.`, undo: back }); } } : undefined,
  });
}

/** Put one task in the first gap that fits. */
export function fitTask(id: string, now: number) {
  const s = getDay(), t = s.tasks.find((x) => x.id === id);
  if (!t) return;
  const job = { ...planJobs([t])[0] }, undo = remember();
  const start = firstGap([...s.blocks, ...events()], job.len, now, hours().until);
  if (start == null) return say({ text: `No free ${dur(job.len)} left today.`, action: { label: "Move to tomorrow", run: () => { tomorrow([], [t]); say({ text: `${t.title} moved to tomorrow.`, undo }); } } });
  flight(() => update((x) => ({ ...x, blocks: [...x.blocks, toBlock(job, start)] })), [id]);
  say({ text: `${t.title} at ${fmt(start)}.`, undo });
}

/** Give a session from another page a time today, or tomorrow if today is full. */
export function putOnDay(x: { title: string; len: number; tone: Tone; steps?: string[] }, now: number): { text: string; undo?: () => void; page?: string } {
  const s = getDay(), have = s.blocks.find((b) => b.title === x.title && !b.done && b.end > now);
  if (have) return { text: `Already on your day at ${fmt(have.start)}` };
  const undo = remember(), len = Math.max(15, up(x.len)), start = firstGap([...s.blocks, ...events()], len, Math.max(now, hours().from), hours().until);
  const id = uid();
  if (start != null) {
    update((d) => ({ ...d, blocks: [...d.blocks, { id, title: x.title, start, end: start + len, tone: x.tone, steps: x.steps?.map((text) => ({ id: uid(), text, done: false })) }].sort((a, b) => a.start - b.start) }));
    return { text: `On your day at ${fmt(start)}`, undo };
  }
  const d = new Date();
  d.setDate(d.getDate() + 1);
  calendarStore.update((c) => ({ ...c, events: [...c.events, { id, title: x.title, date: iso(d), kind: "me", task: true }] }));
  return { text: `No free ${dur(len)} left today, so it's on tomorrow`, undo, page: "calendar" };
}

/** Drop a block, or a task from the list, at a time. Others make room. */
export function dropBlock(id: string, start: number, now: number) {
  const s = getDay(), undo = remember(), t = s.tasks.find((x) => x.id === id);
  const made = t ? toBlock(planJobs([t])[0], start) : null;
  const blocks = made ? [...s.blocks, made] : s.blocks.map((b) => (b.id === id ? { ...b, start, end: start + b.end - b.start } : b));
  const r = settle(blocks, now, events(), made?.id ?? id);
  update((x) => ({ ...x, blocks: r.blocks }));
  tomorrow(r.out, []);
  const text = story(r.moved, r.out);
  say(text ? { text, undo } : null);
}

/** "I'm running 30 minutes late": the block you are in runs on, the rest makes room. */
export function runLate(by: number, now: number) {
  const s = getDay(), undo = remember(), fixed = events();
  const live = s.blocks.find((b) => b.start <= now && b.end > now && !b.done);
  let blocks = s.blocks, hold: { start: number; end: number } | undefined, short = "";
  if (live) {
    const wall = [...fixed, ...s.blocks.filter((b) => b.locked)].filter((b) => b.id !== live.id && b.start >= live.end).sort((a, b) => a.start - b.start)[0];
    const end = Math.min(live.end + by, wall?.start ?? 1440, 1440);
    if (end === live.end) return say({ text: `${wall!.title} can't move. It starts at ${fmt(wall!.start)}.` });
    if (end < live.end + by) short = `You have until ${fmt(end)}, ${wall!.title} can't move.`;
    blocks = s.blocks.map((b) => (b.id === live.id ? { ...b, end } : b));
  } else hold = { start: now, end: now + by };
  const r = settle(blocks, now, fixed, undefined, hold);
  if (!live && !r.moved.length && !r.out.length) return say({ text: "You have a gap there, so nothing needs to move." });
  update((x) => ({ ...x, blocks: r.blocks }));
  tomorrow(r.out, []);
  say({ text: [short || (live ? `${live.title} now ends at ${fmt(r.blocks.find((b) => b.id === live.id)!.end)}.` : ""), story(r.moved, r.out)].filter(Boolean).join(" "), undo });
}

// ── Say it ──────────────────────────────────────────────────────────────

export type Said = { id: string; title: string; tone: Tone; label: string; len: number; start?: number; soft?: boolean; task?: boolean; plan?: Plan };
const NUM = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const VERB = "call|buy|book|pay|send|gym|run|yoga|meet|meeting|lunch|dinner|email|write|read|pick|clean|walk|order|finish|water|coffee|text|wrap|fix|plan|study|doctor|dentist";

export function readSay(text: string, s: DayState, now: number): Said[] {
  const line = text
    .replace(/\b([ap])\.\s?m\.?/gi, "$1m")
    .replace(/\bat noon\b/gi, "at 12pm")
    .replace(new RegExp(`\\bat (${NUM.join("|")})\\b`, "gi"), (_, n: string) => `at ${NUM.indexOf(n.toLowerCase()) + 1}`);
  const when = new Date();
  when.setHours(Math.floor(now / 60), now % 60, 0, 0);
  const found: Said[] = [];
  line.split(new RegExp(`\\s*(?:[,;]|\\bthen\\b|\\band then\\b)\\s*(?:and\\s+)?|\\s+and\\s+(?=(?:${VERB})\\b)`, "i")).forEach((raw, i) => {
    let part = (raw ?? "").replace(/^\s*(?:and|i need to|i have to|i want to|remind me to)\s+/i, "").trim();
    if (part.length < 2) return;
    let len: number | undefined;
    part = part.replace(/\b(?:for\s+)?(\d+(?:\.\d+)?|an?|half an)\s*(minutes?|mins?|hours?|hrs?)\b/i, (_, n: string, u: string) => { len = /half/i.test(n) ? 30 : Math.round((/^an?$/i.test(n) ? 1 : Number(n)) * (/^h/i.test(u) ? 60 : 1)); return " "; }).trim();
    const id = `say${i}`, rel = part.match(/^(.+?)\s+(after|before)\s+(?:the\s+|my\s+)?(.+)$/i);
    if (rel) {
      const words = rel[3].toLowerCase().split(/\W+/).filter((w) => w.length > 2);
      const near = [...found.filter((f) => f.start != null).map((f) => ({ title: f.title, start: f.start!, end: f.start! + f.len })), ...s.blocks].find((b) => words.some((w) => b.title.toLowerCase().includes(w)));
      const p = route(rel[1], "auto", when);
      if (near && p) {
        const long = Math.max(15, up(len ?? 30)), after = /after/i.test(rel[2]), start = Math.max(now, after ? near.end : near.start - long);
        found.push({ id, title: p.title, tone: p.tone, len: long, start: up(start), soft: after, label: `${rel[2].toLowerCase()} ${near.title}` });
        return;
      }
    }
    const p = route(part, "auto", when, len);
    if (!p) return;
    const at = p.page === "today" && p.type === "event" ? p.dest.match(/(\d\d):(\d\d)$/) : null;
    if (at) {
      const start = Number(at[1]) * 60 + Number(at[2]);
      found.push({ id, title: p.title, tone: p.tone, len: Math.max(15, up(len ?? 60)), start, label: fmt(start) });
    } else if (p.type === "task" && p.page === "today") found.push({ id, title: p.title, tone: p.tone, len: len ?? 30, task: true, label: "to your list" });
    else found.push({ id, title: p.title, tone: p.tone, len: 0, plan: p, label: p.dest });
  });
  return found;
}

/** Add everything that was said. Each one flies from its label to its place. */
export async function addSaid(items: Said[], now: number, boxes: Record<string, DOMRect>) {
  const undo = remember(), notes: string[] = [];
  let added = 0;
  for (const x of items) {
    const id = uid();
    if (x.plan) notes.push(x.plan.commit());
    else if (x.task || x.start == null)
      flight(() => update((s) => ({ ...s, tasks: [...s.tasks, { id, title: x.title, done: false, top: false, tag: "Inbox", tone: x.tone, mins: x.len }] })), [id], { [id]: boxes[x.id] });
    else {
      const s = getDay(), fixed = events();
      const start = x.soft ? firstGap([...s.blocks, ...fixed], x.len, x.start, LAST) ?? x.start : x.start;
      const r = settle([...s.blocks, { id, title: x.title, start, end: start + x.len, tone: x.tone, locked: !x.soft }], now, fixed, id);
      flight(() => update((d) => ({ ...d, blocks: r.blocks })), [id], { [id]: boxes[x.id] });
      tomorrow(r.out, []);
      const mine = r.blocks.find((b) => b.id === id), others = r.moved.filter((b) => b.id !== id);
      if (mine && !x.soft && mine.start !== x.start) notes.push(`${x.title} is at ${fmt(mine.start)}, ${fmt(x.start)} was taken.`);
      const t = story(others, r.out);
      if (t) notes.push(t);
    }
    added++;
    await wait(260);
  }
  say({ text: [`${added} added.`, ...notes].join(" "), undo });
}

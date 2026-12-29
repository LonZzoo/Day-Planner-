/**
 * What the assistant can do. It reads the planner and changes it; every change
 * comes back with an Undo. It works in the browser and sends nothing anywhere.
 *
 *   brief()   what to offer before you ask
 *   answer()  a sentence in, a reply out
 *
 * To use a language model, see "Connect your own AI" in README.md.
 */
import { addSaid, dropBlock, dur, eventsToday, fitTask, loose, noticeStore, planMyDay, putOnDay, readSay, runLate, tomorrow, type Said } from "./plan-day";
import { calendarStore, iso, KIND_TONE } from "./data/calendar";
import { plansStore } from "./data/plans";
import { settingsStore } from "./data/settings";
import { fmt, getDay, update, type Tone } from "./store";

export type Line = { time?: string; text: string; sub?: string; tone: Tone; done?: boolean };
export type Act = { label: string; ask?: string; go?: string; run?: () => Reply | Promise<Reply> };
export type Reply = { text: string; lines?: Line[]; bar?: { value: number; of: number; tone: Tone }; acts?: Act[]; undo?: () => void };
/** cover: the panel is lying over the page, as it does on a phone. */
export type Ctx = { now: number; name: string; view: string; open: (page: string) => void; cover?: boolean };

// ── Helpers ─────────────────────────────────────────────────────────────

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const today = () => [...getDay().blocks, ...eventsToday(calendarStore.get().events, new Date())].sort((a, b) => a.start - b.start);
const see = (ctx: Ctx): Act[] => (ctx.view === "today" && !ctx.cover ? [] : [{ label: "See my day", go: "today" }]);

/** Remember everything the assistant can touch, so one Undo puts it all back. */
function snapshot() {
  const day = getDay(), cal = calendarStore.get(), p = plansStore.get();
  return () => { update(() => day); calendarStore.update(() => cal); plansStore.update(() => p); };
}
/** Run one of the planner's own actions and report what it says it did. */
async function did(run: () => unknown, plain: string, ctx: Ctx): Promise<Reply> {
  const undo = snapshot(), was = getDay();
  await run();
  const n = noticeStore.get();
  return {
    text: n?.text ?? plain,
    lines: getDay().blocks.filter((b) => was.blocks.find((x) => x.id === b.id)?.start !== b.start).map((b) => ({ time: fmt(b.start), text: b.title, tone: b.tone })),
    undo: getDay() === was ? undefined : undo,
    acts: [...(n?.action ? [{ label: n.action.label, run: () => did(n.action!.run, "Done.", ctx) }] : []), ...see(ctx)],
  };
}

const plus = (key: string, n: number) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const SKIP = new Set(["the", "my", "with", "for", "and", "this", "that", "task", "block", "off"]);
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9']+/).filter((w) => w.length > 2 && !SKIP.has(w));
/** The item whose title shares the most words with what was typed. */
function match<T>(list: T[], name: (x: T) => string, typed: string): T | undefined {
  const want = words(typed);
  let best: T | undefined, top = 0;
  for (const x of list) {
    const have = words(name(x)), hit = want.filter((w) => have.some((h) => h === w || (w.length > 3 && h.startsWith(w)))).length;
    if (hit > top) { top = hit; best = x; }
  }
  return top >= Math.max(1, Math.ceil(want.length / 2)) ? best : undefined;
}
/** Look through blocks, tasks and more together, so the closest title wins. */
function find<K extends string>(typed: string, lists: Record<K, { id: string; title: string }[]>) {
  return match((Object.keys(lists) as K[]).flatMap((kind) => lists[kind].map((x) => ({ kind, id: x.id, title: x.title }))), (x) => x.title, typed);
}
const lost = (what: string): Reply => ({ text: `I can't find “${what.trim()}” in your day.`, acts: [{ label: "What's on today?", ask: "What's on today?" }] });

function clock(t: string, now: number) {
  const m = t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*$/i);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  let at = (Number(m[1]) % (m[3] ? 12 : 24)) * 60 + Number(m[2] ?? 0) + (/pm/i.test(m[3] ?? "") ? 720 : 0);
  if (!m[3] && Number(m[1]) < 12 && at < now) at += 720;
  return Math.round(at / 15) * 15;
}

function gaps(now: number) {
  const until = settingsStore.get().until, out: { from: number; to: number }[] = [];
  let at = Math.max(settingsStore.get().from, Math.ceil(now / 15) * 15);
  for (const b of today()) { if (b.start - at >= 30 && at < until) out.push({ from: at, to: Math.min(b.start, until) }); at = Math.max(at, b.end); }
  if (until - at >= 30) out.push({ from: at, to: until });
  return out.filter((g) => g.to - g.from >= 30);
}

// ── Answers ─────────────────────────────────────────────────────────────

function next(ctx: Ctx): Reply {
  const list = today().filter((b) => b.end > ctx.now && !b.done), live = list.find((b) => b.start <= ctx.now), after = list.find((b) => b.start > ctx.now);
  if (!list.length) return { text: "Nothing left today. The evening is yours.", acts: [{ label: "What's on tomorrow?", ask: "What's on tomorrow?" }] };
  const away = after ? after.start - ctx.now : 0;
  return {
    text: live ? `You're in ${live.title} until ${fmt(live.end)}.${after ? ` ${after.title} is next, at ${fmt(after.start)}.` : " Nothing after that."}` : `${after!.title} starts in ${dur(away)}, at ${fmt(after!.start)}.`,
    lines: list.slice(0, 3).map((b) => ({ time: fmt(b.start), text: b.title, sub: b.where, tone: b.tone })),
    acts: [{ label: "I'm running late", ask: "I'm running 30 minutes late" }, { label: "When am I free?", ask: "When am I free?" }],
  };
}

function wholeDay(ctx: Ctx): Reply {
  const list = today(), open = loose(getDay());
  return {
    text: `${many(list.length, "thing")} on your day.${open.length ? ` ${many(open.length, "task")} still ${open.length === 1 ? "needs" : "need"} a time.` : ""}`,
    lines: list.map((b) => ({ time: fmt(b.start), text: b.title, tone: b.tone, done: b.done || b.end <= ctx.now })),
    acts: open.length ? [{ label: "Plan my day", ask: "Plan my day" }] : [],
  };
}

function free(ctx: Ctx): Reply {
  const g = gaps(ctx.now);
  if (!g.length) return { text: "No free half hour left today.", acts: [{ label: "What's on tomorrow?", ask: "What's on tomorrow?" }] };
  const big = g.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  return {
    text: `Your longest gap is ${dur(big.to - big.from)}, from ${fmt(big.from)}.`,
    lines: g.map((x) => ({ time: fmt(x.from), text: `${dur(x.to - x.from)} free`, sub: `until ${fmt(x.to)}`, tone: "green" })),
    acts: loose(getDay()).length ? [{ label: "Fill it with my tasks", ask: "Plan my day" }] : [],
  };
}

function fits(mins: number, ctx: Ctx): Reply {
  const all = loose(getDay()).filter((t) => (t.mins ?? 30) <= mins).sort((a, b) => Number(b.top) - Number(a.top) || (b.mins ?? 30) - (a.mins ?? 30));
  if (!all.length) return { text: `Nothing on your list fits in ${dur(mins)}. Take the break.` };
  const t = all[0];
  return {
    text: `In ${dur(mins)} you could do ${t.title}.${t.top ? " It's one of your top three." : ""}`,
    lines: all.slice(0, 3).map((x) => ({ time: `${x.mins ?? 30}m`, text: x.title, sub: x.tag, tone: x.tone })),
    acts: [{ label: "Give it a time", run: () => did(() => fitTask(t.id, ctx.now), "Done.", ctx) }],
  };
}

function going(): Reply {
  const s = getDay(), done = s.tasks.filter((t) => t.done).length, top = s.tasks.filter((t) => t.top && !t.done);
  return {
    text: `${done} of ${s.tasks.length} tasks done.${top.length ? ` ${top.length} of your top tasks left.` : ""}`,
    bar: { value: done, of: s.tasks.length, tone: "violet" },
    acts: top.length ? [{ label: "What should I do first?", ask: "What should I do first?" }] : [],
  };
}

function first(ctx: Ctx): Reply {
  const s = getDay(), t = s.tasks.find((x) => x.top && !x.done) ?? s.tasks.find((x) => !x.done);
  if (!t) return { text: "Everything on your list is done." };
  const b = s.blocks.find((x) => x.tasks?.includes(t.id));
  return {
    text: `${t.title}. ${b ? `It has a time at ${fmt(b.start)}.` : `It takes about ${dur(t.mins ?? 30)}.`}`,
    lines: t.steps?.filter((x) => !x.done).slice(0, 3).map((x) => ({ text: x.text, tone: t.tone })),
    acts: b ? [] : [{ label: "Give it a time", run: () => did(() => fitTask(t.id, ctx.now), "Done.", ctx) }],
  };
}

function otherDays(from: number, count: number, name: string): Reply {
  const list = Array.from({ length: count }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + from + i);
    const key = iso(d);
    return calendarStore.get().events.filter((e) => !e.done && (e.date === key || (e.weekly && e.date <= key && new Date(`${e.date}T12:00:00`).getDay() === d.getDay()))).sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
      .map((e): Line => ({ time: count > 1 ? d.toLocaleDateString("en-GB", { weekday: "short" }) : e.start == null ? "Any" : fmt(e.start), text: e.title, sub: count > 1 && e.start != null ? fmt(e.start) : e.where, tone: KIND_TONE[e.kind] }));
  }).flat();
  return { text: list.length ? `${many(list.length, "thing")} ${name}.` : `Nothing ${name} yet.`, lines: list.slice(0, 8), acts: [{ label: "Open calendar", go: "calendar" }] };
}

// ── Changes ─────────────────────────────────────────────────────────────

function move(what: string, to: string, ctx: Ctx): Reply | Promise<Reply> {
  const s = getDay(), events = calendarStore.get().events;
  const hit = find(what, { block: s.blocks.filter((x) => !x.done), task: s.tasks.filter((x) => !x.done), event: events.filter((e) => eventsToday([e], new Date()).length) });
  const task = hit?.kind === "task" ? s.tasks.find((x) => x.id === hit.id) : undefined;
  // A task that already has a time moves with its block.
  const b = s.blocks.find((x) => (hit?.kind === "block" ? x.id === hit.id : !!task && x.tasks?.length === 1 && x.tasks[0] === task.id)), t = b ? undefined : task, ev = hit?.kind === "event" ? events.find((e) => e.id === hit.id) : undefined;
  const name = (b ?? t ?? ev)?.title;
  if (!name) return lost(what);
  if (/tomorrow/i.test(to)) {
    const undo = snapshot();
    if (ev) calendarStore.update((c) => ({ ...c, events: c.events.map((e) => (e.id === ev.id ? { ...e, date: plus(iso(new Date()), 1) } : e)) }));
    else { if (b) update((d) => ({ ...d, blocks: d.blocks.filter((x) => x.id !== b.id) })); tomorrow(b ? [b] : [], t ? [t] : []); }
    return { text: `${name} is on tomorrow.`, undo, acts: [{ label: "What's on tomorrow?", ask: "What's on tomorrow?" }] };
  }
  const at = clock(to, ctx.now);
  if (at == null) return { text: `What time should I move ${name} to?`, acts: gaps(ctx.now).slice(0, 3).map((g) => ({ label: fmt(g.from), ask: `Move ${name} to ${fmt(g.from)}` })) };
  if (at < ctx.now) return { text: `${fmt(at)} has already passed.` };
  if (ev) {
    const undo = snapshot();
    calendarStore.update((c) => ({ ...c, events: c.events.map((e) => (e.id === ev.id ? { ...e, start: at, end: at + (e.end ?? e.start! + 60) - e.start! } : e)) }));
    return { text: `${name} is now at ${fmt(at)}.`, undo };
  }
  return did(() => dropBlock((b ?? t)!.id, at, ctx.now), "", ctx).then((r) => ({ ...r, text: `${name} is now at ${fmt(at)}. ${r.text}`.trim() }));
}

function tick(what: string): Reply {
  const s = getDay(), hit = find(what, { task: s.tasks.filter((x) => !x.done), block: s.blocks.filter((x) => !x.done), habit: s.habits.map((x) => ({ id: x.id, title: x.name })) });
  const t = hit?.kind === "task" && hit, b = hit?.kind === "block" && hit, h = hit?.kind === "habit" && hit;
  const undo = snapshot(), wd = (new Date().getDay() + 6) % 7;
  if (t) update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, done: true } : x)) }));
  else if (b) update((d) => ({ ...d, blocks: d.blocks.map((x) => (x.id === b.id ? { ...x, done: true } : x)) }));
  else if (h) update((d) => ({ ...d, habits: d.habits.map((x) => (x.id === h.id ? { ...x, week: x.week.map((v, i) => v || i === wd) } : x)) }));
  else return lost(what);
  const left = getDay().tasks.filter((x) => !x.done).length;
  return { text: `${hit!.title} is done. ${left ? `${many(left, "task")} to go.` : "That was the last one."}`, undo };
}

function drop(what: string): Reply {
  const s = getDay(), hit = find(what, { block: s.blocks, task: s.tasks });
  if (!hit) return lost(what);
  const b = hit.kind === "block";
  const undo = snapshot();
  update((d) => ({ ...d, blocks: d.blocks.filter((x) => x.id !== hit.id), tasks: b ? d.tasks : d.tasks.filter((x) => x.id !== hit.id) }));
  return { text: `${hit.title} is off your ${b ? "day" : "list"}.`, undo };
}

function add(items: Said[], ctx: Ctx): Reply {
  return {
    text: items.length === 1 ? "Shall I add this?" : `Shall I add these ${items.length}?`,
    lines: items.map((x) => ({ text: x.title, sub: x.label, tone: x.tone })),
    acts: [{ label: items.length === 1 ? "Add it" : "Add them", run: async () => {
      const undo = snapshot();
      await addSaid(items, ctx.now, {});
      return { text: noticeStore.get()?.text ?? "Added.", undo, acts: see(ctx) };
    } }],
  };
}

const CAN: Act[] = [{ label: "Plan my day", ask: "Plan my day" }, { label: "When am I free?", ask: "When am I free?" }, { label: "How am I doing?", ask: "How am I doing?" }];
const PAGES: [RegExp, string][] = [[/today|home/, "today"], [/calendar/, "calendar"], [/plans|goals/, "plans"], [/settings|account/, "settings"]];

/** A sentence in, a reply out. */
export async function answer(raw: string, ctx: Ctx): Promise<Reply> {
  const text = raw.trim().replace(/[’]/g, "'"), t = text.toLowerCase().replace(/^(please|can you|could you|hey|ok)\s+/, "").replace(/[.!?]+$/, "");
  let m: RegExpMatchArray | null;
  if (/^(hi|hello|hey|good (morning|afternoon|evening))$/.test(t)) return { text: `Hello ${ctx.name}. What do you need?`, acts: CAN };
  if (/^(thanks|thank you|cheers)/.test(t)) return { text: "You're welcome." };
  if (/^(help|what can you do)/.test(t)) return { text: "I can plan your day, move things, tick them off and add new ones. I can also tell you what's next and when you're free.", acts: CAN };
  if (/^(plan|sort|organi[sz]e|fix|fill)( out)? (my |the )?(day|today|tasks|afternoon|morning|rest of)/.test(t) || t === "plan") return did(() => planMyDay(ctx.now), "Your day is planned.", ctx);
  if (/\b(running|i'm|i am|be)\b.*\blate\b/.test(t)) { const n = t.match(/(\d+)\s*(h)?/); return did(() => runLate(/half an hour/.test(t) ? 30 : n ? Math.min(240, Number(n[1]) * (n[2] ? 60 : 1)) : 15, ctx.now), "Done.", ctx); }
  if ((m = t.match(/^(?:move|shift|push|change)\s+(.+?)(?:\s+(?:to|till|until)\s+(.+))?$/))) return move(m[1], m[2] ?? "", ctx);
  if ((m = t.match(/^(?:i(?:'ve| have)?\s+)?(?:done with|done|finished|tick(?: off)?|complete(?:d)?|mark)\s+(.+?)(?:\s+(?:as\s+)?(?:done|off|finished))?$/))) return tick(m[1]);
  if ((m = t.match(/^(?:remove|delete|cancel|drop)\s+(.+)$/))) return drop(m[1]);
  if ((m = t.match(/^(?:open|go to|show me|show|take me to)\s+(.+)$/))) { const p = PAGES.find(([re]) => re.test(m![1])); if (p) { ctx.open(p[1]); return { text: `Here's ${p[1] === "today" ? "your day" : `the ${p[1]} page`}.` }; } }
  if ((m = t.match(/\b(?:i have|i've got|got|in)\s+(\d+|half an|an)\s*(min|hour|h)/)) && !/\bat \d/.test(t)) return fits(m[1] === "half an" ? 30 : m[1] === "an" ? 60 : Number(m[1]) * (m[2] === "min" ? 1 : 60), ctx);
  const asks = /\?\s*$/.test(text) || /^(what|when|how|who|where|why|which|am i|do i|is |are |should|tell me)/.test(t);
  if (asks) {
    if (/\b(free|gap|spare time)\b/.test(t)) return free(ctx);
    if (/tomorrow/.test(t)) return otherDays(1, 1, "tomorrow");
    if (/\bweek\b/.test(t)) return otherDays(0, 7, "in the next 7 days");
    if (/\b(first|most important|priority|focus on|start with)\b/.test(t)) return first(ctx);
    if (/\b(next|now)\b/.test(t)) return next(ctx);
    if (/\b(doing|going|progress|far)\b/.test(t)) return going();
    if (/\b(today|my day|on my)\b/.test(t)) return wholeDay(ctx);
    return { text: "I don't know that one. I only know what's in your planner.", acts: CAN };
  }
  const items = readSay(text.replace(/^(please\s+)?(add|put|create|schedule)\s+/i, ""), getDay(), ctx.now);
  return items.length ? add(items, ctx) : { text: "Try a whole sentence, like “gym at 5”.", acts: CAN };
}

// ── Before you ask ──────────────────────────────────────────────────────

export type Offer = { id: string; title: string; sub: string; tone: Tone; icon: "plan" | "bill" | "next" | "star" | "study" | "trip"; ask: string };
export function brief(ctx: Ctx): { line: string; offers: Offer[] } {
  const open = loose(getDay()), list = today().filter((b) => b.end > ctx.now && !b.done), live = list.find((b) => b.start <= ctx.now), after = list.find((b) => b.start > ctx.now);
  const top = getDay().tasks.find((x) => x.top && !x.done);
  const offers: (Offer | false | undefined | null)[] = [
    open.length > 0 && { id: "plan", title: "Plan my day", sub: `${many(open.length, "task")} ${open.length === 1 ? "needs" : "need"} a time`, tone: "violet", icon: "plan", ask: "Plan my day" },
    after && { id: "late", title: "I'm running 30 min late", sub: `${after.title} is at ${fmt(after.start)}`, tone: "coral", icon: "next", ask: "I'm running 30 minutes late" },
    top && { id: "top", title: "What should I do first?", sub: top.title, tone: "green", icon: "star", ask: "What should I do first?" },
  ];
  return {
    line: live ? `You're in ${live.title} until ${fmt(live.end)}.` : after ? `${after.title} starts in ${dur(after.start - ctx.now)}.` : "Nothing left on your day.",
    offers: offers.filter((x): x is Offer => !!x).slice(0, 4),
  };
}

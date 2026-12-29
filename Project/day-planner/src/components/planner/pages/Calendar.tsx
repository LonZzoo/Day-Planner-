"use client";

import { useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { calendarStore, iso, KINDS, KIND_TONE, type CalEvent, type Kind } from "../data/calendar";
import { daysUntil, plansStore } from "../data/plans";
import { setDone, weekStart } from "../links";
import { fmt, TONE, uid } from "../store";
import { Panel, PanelHead, Select } from "../ui";
import { PageHead, Remove, field } from "./kit";

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
const at = (key: string) => new Date(`${key}T12:00:00`);
const plus = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekend = (d: Date) => d.getDay() === 5 || d.getDay() === 6;
const on = (e: CalEvent, key: string) => e.date === key || (!!e.weekly && e.date <= key && at(e.date).getDay() === at(key).getDay());
const mins = (v: string) => (v ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3)) : undefined);

type Draft = { id?: string; title: string; date: string; from: string; to: string; kind: Kind; where: string; weekly: boolean; task: boolean; done?: boolean };
const blank = (date: string): Draft => ({ title: "", date, from: "", to: "", kind: "work", where: "", weekly: false, task: false });

export default function Calendar() {
  const cal = calendarStore.use() ?? calendarStore.get();
  const plans = plansStore.use() ?? plansStore.get();
  const today = iso(new Date());
  const [picked, setPicked] = useState(today);
  const [view, setView] = useState<"month" | "week">("month");
  const [draft, setDraft] = useState<Draft>(blank(today));

  const sel = at(picked);
  const first = view === "month" ? weekStart(new Date(sel.getFullYear(), sel.getMonth(), 1, 12)) : weekStart(sel);
  const days = Array.from({ length: view === "month" ? 42 : 7 }, (_, i) => plus(first, i));
  const list = (key: string) => cal.events.filter((e) => on(e, key)).sort((a, b) => (a.start ?? -1) - (b.start ?? -1));
  const dates = (key: string) => [...plans.trips.filter((t) => t.date === key).map((t) => t.name), ...plans.goals.filter((g) => g.due === key).map((g) => `${g.name} (deadline)`)];

  const pick = (key: string) => { setPicked(key); setDraft((d) => (d.id ? blank(key) : { ...d, date: key })); };
  const step = (n: number) => pick(iso(view === "week" ? plus(sel, 7 * n) : new Date(sel.getFullYear(), sel.getMonth() + n, 1, 12)));
  const patch = (id: string, x: Partial<CalEvent>) => calendarStore.update((c) => ({ ...c, events: c.events.map((e) => (e.id === id ? { ...e, ...x } : e)) }));

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!draft.title.trim() || !draft.date) return;
    const start = draft.task ? undefined : mins(draft.from);
    const end = start === undefined ? undefined : Math.max(mins(draft.to) ?? start + 60, start + 15);
    const e: CalEvent = { ...cal.events.find((x) => x.id === draft.id), id: draft.id ?? uid(), title: draft.title.trim(), date: draft.date, start, end, kind: draft.kind, where: draft.where.trim() || undefined, weekly: (!draft.task && draft.weekly) || undefined, task: draft.task || undefined, done: draft.done };
    calendarStore.update((c) => ({ ...c, events: draft.id ? c.events.map((x) => (x.id === e.id ? e : x)) : [...c.events, e] }));
    setPicked(draft.date);
    setDraft(blank(draft.date));
  };
  const edit = (e: CalEvent) => setDraft({ id: e.id, title: e.title, date: e.date, from: e.start != null ? fmt(e.start) : "", to: e.end != null ? fmt(e.end) : "", kind: e.kind, where: e.where ?? "", weekly: !!e.weekly, task: !!e.task, done: e.done });

  const title = view === "month" ? sel.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : `${first.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${plus(first, 6).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  const arrow = "flex h-10 w-10 items-center justify-center rounded-full bg-[var(--dl-surface)] border border-[var(--dl-line)]";

  return (
    <div className="space-y-5 pb-6">
      <PageHead title="Calendar" sub="Week starts Saturday. Timed events appear on Today by themselves."
        right={<div className="flex gap-1 rounded-full bg-[var(--dl-surface)] p-1">{(["month", "week"] as const).map((v) => <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className="h-9 rounded-full px-4 text-[13px] font-semibold capitalize" style={view === v ? { background: "var(--dl-primary)", color: "#fff" } : { color: "var(--dl-ink-2)" }}>{v}</button>)}</div>} />
      <Panel>
        <div className="mb-4 flex items-center gap-2">
          <button className={arrow} aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" /></button>
          <button className={arrow} aria-label="Next" onClick={() => step(1)}><ChevronRight className="h-4 w-4" /></button>
          <h2 className="dl-display ml-2 flex-1 text-[28px] leading-none">{title}</h2>
          <button className="dl-btn dl-btn-ghost h-9" onClick={() => pick(today)}>Today</button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {DAYS.map((d) => <p key={d} className="pb-1 text-center text-[11px] font-semibold text-[var(--dl-ink-3)] uppercase">{d}</p>)}
          {days.map((d) => {
            const key = iso(d), items = [...list(key).map((e) => ({ id: e.id, text: `${e.start != null ? fmt(e.start) + " " : ""}${e.title}`, tone: KIND_TONE[e.kind], done: e.done, move: !e.weekly })), ...dates(key).map((t) => ({ id: t, text: t, tone: "sun" as const, done: false, move: false }))];
            const show = view === "week" ? items : items.slice(0, 3);
            return (
              <div key={key} role="button" tabIndex={0} aria-label={`${d.toDateString()}, ${items.length} items`} aria-pressed={key === picked} data-day={key}
                onClick={() => pick(key)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(key))}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id) patch(id, { date: key }); }}
                className={`min-w-0 cursor-pointer overflow-hidden rounded-xl border p-1 sm:p-1.5 ${view === "week" ? "min-h-[180px]" : "min-h-[58px] sm:min-h-[92px]"}`}
                style={{ borderColor: key === picked ? "var(--dl-primary)" : "var(--dl-line)", background: weekend(d) ? "var(--dl-surface-2)" : "var(--dl-surface)", opacity: view === "month" && d.getMonth() !== sel.getMonth() ? 0.45 : 1 }}>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold" style={key === today ? { background: "var(--dl-primary)", color: "#fff" } : undefined}>{d.getDate()}</span>
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">{items.slice(0, 4).map((x) => <span key={x.id} className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[x.tone].bg }} />)}</div>
                <div className="mt-1 hidden space-y-0.5 sm:block">
                  {show.map((x) => <p key={x.id} draggable={x.move} onDragStart={(e) => e.dataTransfer.setData("text/plain", x.id)} className={`truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${x.done ? "line-through opacity-60" : ""}`} style={{ background: TONE[x.tone].soft }}>{x.text}</p>)}
                  {items.length > show.length && <p className="px-1 text-[11px] text-[var(--dl-ink-3)]">+{items.length - show.length} more</p>}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={CalendarDays} tone="blue" title={sel.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} sub={picked === today ? "Today" : daysUntil(picked) > 0 ? `In ${daysUntil(picked)} days` : `${-daysUntil(picked)} days ago`} />
          {!list(picked).length && !dates(picked).length && <p className="text-[13.5px] text-[var(--dl-ink-3)]">Nothing on this day. Add it in the form.</p>}
          <div className="divide-y divide-[var(--dl-line)]">
            {dates(picked).map((t) => <p key={t} className="py-2 text-[14px] font-semibold">⚑ {t}</p>)}
            {list(picked).map((e) => (
              <div key={e.id} className="flex items-center gap-3 py-2">
                {e.task ? <button className="dl-check" data-on={!!e.done} aria-label={e.done ? "Mark not done" : "Mark done"} onClick={() => setDone(e.id, !e.done)}>{e.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button> : <span className="h-8 w-1 rounded-full" style={{ background: TONE[KIND_TONE[e.kind]].bg }} />}
                <button className="min-w-0 flex-1 text-left" onClick={() => edit(e)} title="Edit">
                  <span className={`block truncate text-[14px] font-semibold ${e.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{e.title} {e.weekly && <Repeat className="inline h-3 w-3" aria-label="repeats weekly" />}</span>
                  <span className="block truncate text-[12.5px] text-[var(--dl-ink-3)]">{e.task ? "To-do" : e.start != null ? `${fmt(e.start)}–${fmt(e.end ?? e.start + 60)}` : "All day"}{e.where ? ` · ${e.where}` : ""} · tap to edit</span>
                </button>
                <Remove label={`Delete ${e.title}`} onConfirm={() => { calendarStore.update((c) => ({ ...c, events: c.events.filter((x) => x.id !== e.id) })); if (draft.id === e.id) setDraft(blank(picked)); }} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel>
          <PanelHead icon={Plus} tone="violet" title={draft.id ? "Edit" : "Add"} sub={draft.weekly ? "Repeats every week from this date" : "Leave the time empty for all day"} />
          <form onSubmit={save} className="flex flex-col gap-3">
            <input className={field} placeholder="What is it?" aria-label="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" className={field} aria-label="Date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              <Select aria-label="Type" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</Select>
            </div>
            {!draft.task && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">From<input type="time" className={`${field} w-full`} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
                <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">To<input type="time" className={`${field} w-full`} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
              </div>
            )}
            <input className={field} placeholder="Where (optional)" aria-label="Where" value={draft.where} onChange={(e) => setDraft({ ...draft, where: e.target.value })} />
            <div className="flex flex-wrap gap-4 text-[13px] font-semibold">
              <label className="flex items-center gap-2"><input type="checkbox" checked={draft.task} onChange={(e) => setDraft({ ...draft, task: e.target.checked })} /> To-do with a checkbox</label>
              {!draft.task && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.weekly} onChange={(e) => setDraft({ ...draft, weekly: e.target.checked })} /> Every week</label>}
            </div>
            <div className="flex gap-2">
              <button className="dl-btn dl-btn-primary h-10 flex-1" disabled={!draft.title.trim()}>{draft.id ? "Save changes" : "Add to calendar"}</button>
              {draft.id && <button type="button" className="dl-btn dl-btn-ghost h-10" onClick={() => setDraft(blank(picked))}>Cancel</button>}
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}

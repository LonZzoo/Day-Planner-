"use client";

import { useState } from "react";
import { ArrowRight, Check, Flag, Mountain, Plus } from "lucide-react";
import { daysUntil, goalPct, plansStore, type Goal, type Trip } from "../data/plans";
import { TONE, uid, update, useDay, type Tone } from "../store";
import { Meter, Panel, PanelHead } from "../ui";
import { PageHead, Remove, field } from "./kit";

const TONES: Tone[] = ["blue", "violet", "green", "coral", "sky", "sun", "pink"];
const left = (date: string) => { const n = daysUntil(date); return n === 0 ? "Today" : n > 0 ? `${n} ${n === 1 ? "day" : "days"} left` : `${-n} ${n === -1 ? "day" : "days"} ago`; };
const goalPatch = (id: string, fn: (g: Goal) => Goal) => plansStore.update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? fn(g) : g)) }));
const tripPatch = (id: string, fn: (t: Trip) => Trip) => plansStore.update((s) => ({ ...s, trips: s.trips.map((t) => (t.id === id ? fn(t) : t)) }));

/** A one-line "add something" form. */
function AddLine({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAdd(text.trim()); setText(""); } }}>
      <input className={`${field} flex-1`} placeholder={label} aria-label={label} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>Add</button>
    </form>
  );
}

function Steps({ items, onToggle, onRemove, send }: { items: { id: string; text: string; done: boolean }[]; onToggle: (id: string) => void; onRemove: (id: string) => void; send?: (text: string, id: string) => React.ReactNode }) {
  return (
    <div className="divide-y divide-[var(--dl-line)]">
      {items.map((x) => (
        <div key={x.id} className="flex items-center gap-2.5 py-1.5">
          <button className="dl-check" data-on={x.done} aria-label={x.done ? `Mark ${x.text} not done` : `Mark ${x.text} done`} onClick={() => onToggle(x.id)}>{x.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
          <span className={`min-w-0 flex-1 text-[13.5px] font-medium ${x.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{x.text}</span>
          {!x.done && send?.(x.text, x.id)}
          <Remove label={`Delete ${x.text}`} onConfirm={() => onRemove(x.id)} />
        </div>
      ))}
    </div>
  );
}

export default function Plans() {
  const plans = plansStore.use() ?? plansStore.get();
  const day = useDay();
  const [name, setName] = useState(""), [why, setWhy] = useState(""), [due, setDue] = useState("");
  const [event, setEvent] = useState(""), [date, setDate] = useState("");
  const sent = new Set(day?.tasks.map((t) => t.id));

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    plansStore.update((s) => ({ ...s, goals: [...s.goals, { id: uid(), name: name.trim(), why: why.trim(), due: due || undefined, tone: TONES[s.goals.length % TONES.length], milestones: [] }] }));
    setName(""); setWhy(""); setDue("");
  };
  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!event.trim() || !date) return;
    plansStore.update((s) => ({ ...s, trips: [...s.trips, { id: uid(), name: event.trim(), date, tone: TONES[(s.trips.length + 3) % TONES.length], list: [] }] }));
    setEvent(""); setDate("");
  };
  /** A goal's step becomes a task on Today. It keeps the step's id, so it is sent only once. */
  const toToday = (goal: Goal) => (text: string, id: string) => (
    <button disabled={sent.has(`goal-${id}`)} onClick={() => update((s) => ({ ...s, tasks: [...s.tasks, { id: `goal-${id}`, title: text, done: false, top: false, tag: goal.name, tone: goal.tone, mins: 45 }] }))}
      className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--dl-primary-soft)] px-2.5 py-1 text-[12px] font-semibold text-[var(--dl-primary)] disabled:opacity-50">
      {sent.has(`goal-${id}`) ? "On Today" : <>Today <ArrowRight className="h-3 w-3" /></>}
    </button>
  );
  const done = plans.goals.flatMap((g) => g.milestones).filter((m) => m.done).length;
  const all = plans.goals.flatMap((g) => g.milestones).length;

  return (
    <div className="space-y-5 pb-6">
      <PageHead title="Plans" sub={plans.goals.length ? `${plans.goals.length} ${plans.goals.length === 1 ? "goal" : "goals"} · ${done} of ${all} steps done` : "Set a goal, break it into steps, send a step to Today."} />

      <Panel>
        <PanelHead icon={Plus} tone="violet" title="New goal" sub="Add its steps after you create it" />
        <form onSubmit={addGoal} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_auto_auto] sm:items-end">
          <input className={field} placeholder="Goal, e.g. Reach German B1" aria-label="Goal" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={field} placeholder="Why it matters (optional)" aria-label="Why" value={why} onChange={(e) => setWhy(e.target.value)} />
          <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">Deadline<input type="date" className={`${field} w-full`} value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <button className="dl-btn dl-btn-primary h-10" disabled={!name.trim()}>Add goal</button>
        </form>
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        {plans.goals.map((g) => (
          <Panel key={g.id}>
            <PanelHead icon={Mountain} tone={g.tone} title={g.name} sub={[g.why, g.due && left(g.due)].filter(Boolean).join(" · ") || "No deadline"} right={<span className="text-[13px] font-semibold tabular-nums">{Math.round(goalPct(g) * 100)}%</span>} />
            <Meter pct={goalPct(g)} tone={g.tone} className="mb-3" />
            <Steps items={g.milestones.map((m) => ({ id: m.id, text: m.title, done: m.done }))} send={toToday(g)}
              onToggle={(id) => { const done = !g.milestones.find((m) => m.id === id)!.done; goalPatch(g.id, (x) => ({ ...x, milestones: x.milestones.map((m) => (m.id === id ? { ...m, done } : m)) })); update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === `goal-${id}` ? { ...t, done } : t)) })); }}
              onRemove={(id) => goalPatch(g.id, (x) => ({ ...x, milestones: x.milestones.filter((m) => m.id !== id) }))} />
            <AddLine label="Add a step" onAdd={(title) => goalPatch(g.id, (x) => ({ ...x, milestones: [...x.milestones, { id: uid(), title, done: false }] }))} />
            <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--dl-line)" }}>
              <label className="flex items-center gap-2 text-[12px] font-semibold text-[var(--dl-ink-3)]">Deadline<input type="date" className="dl-input h-8 text-[12.5px]" value={g.due ?? ""} onChange={(e) => goalPatch(g.id, (x) => ({ ...x, due: e.target.value || undefined }))} /></label>
              <Remove label={`Delete goal ${g.name}`} onConfirm={() => plansStore.update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))} />
            </div>
          </Panel>
        ))}
      </div>

      <Panel>
        <PanelHead icon={Flag} tone="coral" title="Countdowns" sub="Trips, exams, launches. Each one also shows on the Calendar." />
        <form onSubmit={addEvent} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input className={field} placeholder="What are you counting down to?" aria-label="Countdown name" value={event} onChange={(e) => setEvent(e.target.value)} />
          <input type="date" className={field} aria-label="Countdown date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="dl-btn dl-btn-primary h-10" disabled={!event.trim() || !date}>Add</button>
        </form>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
          {[...plans.trips].sort((a, b) => a.date.localeCompare(b.date)).map((t) => (
            <div key={t.id} className="rounded-2xl p-4" style={{ background: TONE[t.tone].soft }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><p className="truncate text-[15px] font-semibold">{t.name}</p><p className="text-[12.5px] text-[var(--dl-ink-2)]">{left(t.date)} · {new Date(`${t.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p></div>
                <Remove label={`Delete ${t.name}`} onConfirm={() => plansStore.update((s) => ({ ...s, trips: s.trips.filter((x) => x.id !== t.id) }))} />
              </div>
              <Steps items={t.list} onToggle={(id) => tripPatch(t.id, (x) => ({ ...x, list: x.list.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }))} onRemove={(id) => tripPatch(t.id, (x) => ({ ...x, list: x.list.filter((i) => i.id !== id) }))} />
              <AddLine label={`Checklist item for ${t.name}`} onAdd={(text) => tripPatch(t.id, (x) => ({ ...x, list: [...x.list, { id: uid(), text, done: false }] }))} />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

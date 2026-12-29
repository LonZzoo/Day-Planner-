"use client";

import { useState } from "react";
import { CalendarRange, Check, ListChecks, Target } from "lucide-react";
import { calendarStore, iso } from "../data/calendar";
import { day, yearStore, type YearGoal } from "../data/year";
import { setDone, weekStart } from "../links";
import { uid } from "../store";
import { Meter, Panel, PanelHead, Select } from "../ui";
import { PageHead, Remove, field } from "./kit";

const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const short = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const goalPatch = (id: string, fn: (g: YearGoal) => YearGoal) => yearStore.update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? fn(g) : g)) }));

function AddTask({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAdd(text.trim()); setText(""); } }}>
      <input className={`${field} flex-1`} placeholder="Add a task" aria-label={label} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="dl-btn dl-btn-ghost h-10" disabled={!text.trim()}>Add</button>
    </form>
  );
}

export default function Year() {
  const year = yearStore.use() ?? yearStore.get();
  const cal = calendarStore.use() ?? calendarStore.get();
  const today = iso(new Date());
  // Which of the 52 weeks today falls in (-1 before the start or after the end).
  const now = (() => { for (let w = 0; w < 52; w++) if (today >= day(year.start, w) && today <= day(year.start, w, 6)) return w; return -1; })();
  const [picked, setPicked] = useState<number | null>(null);
  const week = picked ?? Math.max(now, 0);
  const phase = Math.floor(week / 13), review = week % 13 === 12;
  const [goalId, setGoalId] = useState(""), [name, setName] = useState("");

  const sprint = cal.events.filter((e) => e.sprint);
  const between = (from: string, to: string) => sprint.filter((e) => e.date >= from && e.date <= to);
  const count = (list: typeof sprint) => ({ done: list.filter((e) => e.done).length, all: list.length });
  const goalName = (id?: string) => year.goals.find((g) => g.id === id)?.name;
  const total = count(between(day(year.start, 0), day(year.start, 51, 6)));
  const here = count(between(day(year.start, week), day(year.start, week, 6)));

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    yearStore.update((s) => ({ ...s, goals: [...s.goals, { id: uid(), name: name.trim(), targets: ["", "", "", ""] }] }));
    setName("");
  };
  const addTask = (d: number) => (title: string) =>
    calendarStore.update((c) => ({ ...c, events: [...c.events, { id: uid(), title, date: day(year.start, week, d), kind: "me", task: true, sprint: true, goal: goalName(goalId) ? goalId : undefined }] }));

  return (
    <div className="space-y-5 pb-6">
      <PageHead title="Year" sub={`${short(year.start)} – ${short(day(year.start, 51, 6))} ${day(year.start, 51, 6).slice(0, 4)} · 4 phases of 12 weekly sprints, each followed by a review week · ${total.done} of ${total.all} tasks done`}
        right={
          <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">Year starts
            <input type="date" className={`${field} block`} value={year.start} disabled={sprint.length > 0} title={sprint.length ? "Delete the sprint tasks to change the start" : "Moves to the Saturday of that week"}
              onChange={(e) => e.target.value && yearStore.update((s) => ({ ...s, start: iso(weekStart(new Date(`${e.target.value}T12:00:00`))) }))} />
          </label>
        } />

      <Panel>
        <PanelHead icon={Target} tone="violet" title="Year goals" sub="Name each goal, then say what it should reach in each phase" />
        <form onSubmit={addGoal} className="flex gap-2">
          <input className={`${field} flex-1`} placeholder="Goal for the year" aria-label="Year goal" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="dl-btn dl-btn-primary h-10" disabled={!name.trim()}>Add goal</button>
        </form>
        {year.goals.map((g) => (
          <div key={g.id} className="mt-4 border-t pt-3" style={{ borderColor: "var(--dl-line)" }}>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-[15px] font-semibold">{g.name}</p>
              <Remove label={`Delete goal ${g.name}`} onConfirm={() => yearStore.update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))} />
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {g.targets.map((t, i) => (
                <label key={i} className="text-[12px] font-semibold" style={{ color: i === phase ? "var(--dl-primary)" : "var(--dl-ink-3)" }}>Phase {i + 1}
                  <input className={`${field} w-full`} aria-label={`${g.name}, phase ${i + 1} target`} value={t} placeholder="Target" onChange={(e) => goalPatch(g.id, (x) => ({ ...x, targets: x.targets.map((v, j) => (j === i ? e.target.value : v)) }))} />
                </label>
              ))}
            </div>
          </div>
        ))}
      </Panel>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((p) => {
          const c = count(between(day(year.start, p * 13), day(year.start, p * 13 + 12, 6)));
          return (
            <button key={p} onClick={() => setPicked(p * 13)} aria-pressed={p === phase} className="dl-card p-3 text-left" style={p === phase ? { outline: "2px solid var(--dl-primary)" } : undefined}>
              <span className="block text-[15px] font-semibold">Phase {p + 1}</span>
              <span className="mb-2 block text-[12px] text-[var(--dl-ink-3)]">{short(day(year.start, p * 13))} – {short(day(year.start, p * 13 + 11, 6))} · {c.done}/{c.all}</span>
              <Meter pct={c.done / Math.max(1, c.all)} tone="violet" />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Weeks of this phase">
        {Array.from({ length: 13 }, (_, i) => {
          const w = phase * 13 + i;
          return (
            <button key={w} onClick={() => setPicked(w)} aria-pressed={w === week} className="h-10 min-w-10 rounded-full border px-3 text-[13px] font-semibold"
              style={w === week ? { background: "var(--dl-primary)", color: "#fff", borderColor: "var(--dl-primary)" } : { borderColor: w === now ? "var(--dl-primary)" : "var(--dl-line)", background: "var(--dl-surface)" }}>
              {i === 12 ? "Review" : i + 1}
            </button>
          );
        })}
      </div>

      <Panel>
        <PanelHead icon={CalendarRange} tone="blue" title={`Phase ${phase + 1} · ${review ? "Review week" : `Week ${(week % 13) + 1}`}`} sub={`${short(day(year.start, week))} – ${short(day(year.start, week, 6))}${week === now ? " · this week" : ""} · ${here.done} of ${here.all} done`} />
        <input className={`${field} w-full`} aria-label={review ? "Review notes" : "Focus of this sprint"} placeholder={review ? "What worked? What changes in the next phase?" : "Focus of this sprint"} value={year.focus[week] ?? ""}
          onChange={(e) => yearStore.update((s) => ({ ...s, focus: { ...s.focus, [week]: e.target.value } }))} />
        {year.goals.length > 0 && (
          <label className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-[var(--dl-ink-3)]">New tasks belong to
            <Select aria-label="Goal for new tasks" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">No goal</option>
              {year.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
          </label>
        )}
      </Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
        {DAYS.map((label, d) => {
          const key = day(year.start, week, d), list = between(key, key);
          return (
            <Panel key={key}>
              <PanelHead icon={ListChecks} tone={key === today ? "violet" : "blue"} title={label} sub={`${short(key)}${key === today ? " · today" : ""}`} />
              <div className="divide-y divide-[var(--dl-line)]">
                {list.map((t) => (
                  <div key={t.id} className="flex items-center gap-2.5 py-1.5">
                    <button className="dl-check" data-on={!!t.done} aria-label={t.done ? `Mark ${t.title} not done` : `Mark ${t.title} done`} onClick={() => setDone(t.id, !t.done)}>{t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13.5px] font-medium ${t.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{t.title}</span>
                      {goalName(t.goal) && <span className="block truncate text-[11.5px] text-[var(--dl-ink-3)]">{goalName(t.goal)}</span>}
                    </span>
                    <Remove label={`Delete ${t.title}`} onConfirm={() => calendarStore.update((c) => ({ ...c, events: c.events.filter((x) => x.id !== t.id) }))} />
                  </div>
                ))}
              </div>
              <AddTask key={key} label={`Task for ${label}`} onAdd={addTask(d)} />
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

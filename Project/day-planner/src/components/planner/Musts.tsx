"use client";

import { useState } from "react";
import { Check, Flame, Gift, X } from "lucide-react";
import { iso } from "./data/calendar";
import { activeOn, mustStore, streakOf } from "./data/musts";
import { weekStart } from "./links";
import { uid } from "./store";
import { Panel, PanelHead } from "./ui";
import { Remove, field } from "./pages/kit";

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

/** The things that must happen every day, with their streak. */
export default function Musts({ now }: { now: Date }) {
  const s = mustStore.use() ?? mustStore.get();
  const [text, setText] = useState(""), [editing, setEditing] = useState(false);
  const today = iso(now);
  const list = activeOn(s, today);
  const ticked = new Set(s.log[today]);
  const done = list.filter((m) => ticked.has(m.id)).length;
  const { streak, best, misses, marks } = streakOf(s, today);
  const first = weekStart(now);

  const note = !list.length ? "Add what has to happen every single day."
    : done === list.length ? "All done today. The flame is safe."
    : misses >= 2 ? "This week's gift is used. Finish today to build a new streak."
    : misses === 1 ? "Gift used this week. One more miss ends the streak."
    : "One missed day is forgiven each week.";

  const toggle = (id: string) => mustStore.update((m) => {
    const set = new Set(m.log[today]);
    if (set.has(id)) set.delete(id); else set.add(id);
    return { ...m, log: { ...m.log, [today]: [...set] } };
  });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mustStore.update((m) => ({ ...m, items: [...m.items, { id: uid(), title: text.trim(), since: today }] }));
    setText("");
  };

  return (
    <Panel>
      <PanelHead icon={Flame} tone="coral" title="Daily musts" sub={list.length ? `${done} of ${list.length} done today` : "Every day, no excuses"}
        right={
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5" aria-label={`Streak: ${streak} days`} style={{ background: streak ? "var(--dl-coral)" : "var(--dl-surface-2)", color: streak ? "#fff" : "var(--dl-ink-3)" }}>
            <Flame className="h-5 w-5" fill={streak ? "currentColor" : "none"} />
            <span className="text-[18px] font-bold tabular-nums">{streak}</span>
          </span>
        } />

      <div className="mb-3 grid grid-cols-7 gap-1" aria-label="This week">
        {DAYS.map((label, i) => {
          const d = new Date(first);
          d.setDate(d.getDate() + i);
          const key = iso(d), mark = marks[key];
          const look = mark === "done" ? { background: "var(--dl-mint)", color: "#fff" } : mark === "gift" ? { background: "var(--dl-amber)", color: "#fff" } : mark === "miss" ? { background: "var(--dl-coral)", color: "#fff" } : { background: "var(--dl-surface-2)", color: "var(--dl-ink-3)" };
          return (
            <div key={key} className="flex flex-col items-center gap-1" data-mark={mark ?? "none"}>
              <span className="text-[11px] font-semibold text-[var(--dl-ink-3)]">{label}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold" title={mark === "gift" ? "Forgiven" : mark ?? ""}
                style={{ ...look, outline: key === today ? "2px solid var(--dl-primary)" : undefined }}>
                {mark === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : mark === "gift" ? <Gift className="h-4 w-4" /> : mark === "miss" ? <X className="h-4 w-4" strokeWidth={3} /> : d.getDate()}
              </span>
            </div>
          );
        })}
      </div>

      <div className="divide-y divide-[var(--dl-line)]">
        {list.map((m) => (
          <div key={m.id} className="flex items-center gap-2.5 py-2">
            <button className="dl-check" data-on={ticked.has(m.id)} aria-label={ticked.has(m.id) ? `Mark ${m.title} not done` : `Mark ${m.title} done`} onClick={() => toggle(m.id)}>{ticked.has(m.id) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
            <span className={`min-w-0 flex-1 text-[14px] font-medium ${ticked.has(m.id) ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{m.title}</span>
            {editing && <Remove label={`Delete ${m.title}`} onConfirm={() => mustStore.update((x) => ({ ...x, items: x.items.flatMap((i) => (i.id !== m.id ? [i] : i.since === today ? [] : [{ ...i, removed: today }])) }))} />}
          </div>
        ))}
      </div>

      {(editing || !list.length) && (
        <form onSubmit={add} className="mt-2 flex gap-2">
          <input className={`${field} flex-1`} placeholder="e.g. 30 minutes of German" aria-label="New daily must" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="dl-btn dl-btn-primary h-10" disabled={!text.trim()}>Add</button>
        </form>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-semibold text-[var(--dl-ink-3)]">{note}{best > streak ? ` Best: ${best}.` : ""}</p>
        {list.length > 0 && <button className="shrink-0 text-[12.5px] font-semibold text-[var(--dl-primary)]" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit list"}</button>}
      </div>
    </Panel>
  );
}

"use client";

import { Sheet, SheetHead } from "./pages/life/shell";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Check,
  Droplet,
  Flame,
  Footprints,
  Leaf,
  ListChecks,
  ChevronDown,
  ChevronRight,
  Moon,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { burst, cheer, stagger } from "./motion";
import { Eyebrow, Meter, Panel, PanelHead, Select } from "./ui";
import { TONE, uid, update, type DayState, type Habit, type Task } from "./store";

const durLabel = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}m` : ""}` : `${m}m`);

// ── Focus timer: a glass that fills as you focus ────────────────────────

export function FocusCard({ s }: { s: DayState }) {
  const total = s.focus.length * 60;
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const open = s.tasks.filter((t) => !t.done).sort((a, b) => Number(b.top) - Number(a.top));
  const [taskId, setTaskId] = useState<string>("");
  const task = open.find((t) => t.id === taskId) ?? open[0];
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (left > 0 || !running) return;
    setRunning(false);
    update((st) => ({ ...st, focus: { ...st.focus, done: st.focus.done + 1 } }));
    const r = ref.current?.getBoundingClientRect();
    if (r) burst(r.left + r.width / 2, r.top + r.height / 3, { count: 20, word: "Session done!" });
    setLeft(total);
  }, [left, running, total]);

  const setLength = (m: number) => {
    setRunning(false);
    setLeft(m * 60);
    update((st) => ({ ...st, focus: { ...st.focus, length: m } }));
  };

  const pct = 1 - left / total;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const R = 84;
  const C = 2 * Math.PI * R;
  const state = running ? "Focusing" : left < total ? "Paused" : "Ready";

  return (
    <Panel>
      <PanelHead
        icon={Timer}
        tone="green"
        title="Focus timer"
        sub={`${s.focus.done} of ${s.focus.goal} sessions · ${durLabel(s.focus.done * s.focus.length)} today`}
      />

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-[var(--dl-surface-2)] p-1" role="radiogroup" aria-label="Session length">
        {[25, 50].map((m) => {
          const on = s.focus.length === m;
          return (
            <button key={m} role="radio" aria-checked={on} onClick={() => setLength(m)} className="relative h-8 rounded-full text-[12.5px] font-semibold" style={{ color: on ? "var(--dl-ink)" : "var(--dl-ink-3)" }}>
              {on && <motion.span layoutId="dl-focus-len" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{m} min {m === 25 ? "sprint" : "deep"}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-1 items-center justify-center py-2">
      <div ref={ref} className="relative mx-auto flex aspect-square w-full max-w-[240px] items-center justify-center">
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i / 60) * Math.PI * 2;
            const r0 = R + 13;
            const r1 = R + (i % 5 === 0 ? 19 : 16);
            return <line key={i} x1={100 + r0 * Math.cos(a)} y1={100 + r0 * Math.sin(a)} x2={100 + r1 * Math.cos(a)} y2={100 + r1 * Math.sin(a)} stroke={i / 60 < pct ? "#0e9f6e" : "var(--dl-line-2)"} strokeWidth={i % 5 === 0 ? 1.6 : 1} strokeLinecap="round" />;
          })}
          <circle cx="100" cy="100" r={R} fill="none" stroke="var(--dl-track)" strokeWidth="10" />
          <circle cx="100" cy="100" r={R} fill="none" stroke="#0e9f6e" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset 1s linear" }} />
        </svg>
        <div className="relative flex flex-col items-center">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: running ? "#0e9f6e" : "var(--dl-ink-3)" }}>
            {running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0e9f6e]" />}
            {state}
          </span>
          <span className="dl-display mt-1 text-[48px] leading-none tabular-nums">
            {mm}:{ss}
          </span>
          <span className="mt-1 text-[12px] text-[var(--dl-ink-3)]">of {s.focus.length} min</span>
        </div>
      </div>
      </div>

      <div className="mt-4">
        <Eyebrow>Working on</Eyebrow>
        <Select className="w-full" value={task?.id ?? ""} onChange={(e) => setTaskId(e.target.value)} aria-label="Task to focus on">
          {open.map((t) => (
            <option key={t.id} value={t.id}>
              {t.top ? "★ " : ""}
              {t.title}
            </option>
          ))}
          {open.length === 0 && <option value="">Nothing left. Free focus.</option>}
        </Select>
      </div>

      <div className="pt-4">
        <div className="mb-3 flex items-center gap-1.5" aria-label={`${s.focus.done} of ${s.focus.goal} sessions`}>
          {Array.from({ length: s.focus.goal }, (_, i) => (
            <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < s.focus.done ? "#0e9f6e" : "var(--dl-line)" }} />
          ))}
        </div>
        <div className="flex gap-2">
          <button className="dl-btn dl-btn-primary flex-1" style={{ background: "#0e9f6e" }} onClick={() => setRunning(!running)}>
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {running ? "Pause" : left < total ? "Resume" : "Start session"}
          </button>
          <button
            className="dl-btn dl-btn-ghost w-[40px] px-0"
            aria-label="Reset timer"
            onClick={() => {
              setRunning(false);
              setLeft(total);
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Panel>
  );
}

// ── Habits: clean tiles, tap to tick today ──────────────────────────────

const HABIT_ICON = { droplet: Droplet, book: BookOpen, run: Footprints, leaf: Leaf, moon: Moon, pen: PenLine };
const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

function toggleHabit(h: Habit, day: number) {
  update((s) => ({
    ...s,
    habits: s.habits.map((x) => {
      if (x.id !== h.id) return x;
      const week = x.week.map((v, i) => (i === day ? !v : v));
      return { ...x, week, streak: week[day] ? x.streak + 1 : Math.max(0, x.streak - 1) };
    }),
  }));
}

export function HabitBoard({ s, day, half = false }: { s: DayState; day: number; half?: boolean }) {
  const doneToday = s.habits.filter((h) => h.week[day]).length;
  return (
    <Panel>
      <PanelHead
        icon={Flame}
        tone="coral"
        title="Habits"
        sub={`${doneToday} of ${s.habits.length} done today · tap a habit to tick it`}
        right={<span className="text-[13px] font-semibold text-[var(--dl-ink)] tabular-nums">{doneToday}/{s.habits.length}</span>}
      />
      <motion.div variants={stagger.parent} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.2 }} className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${half ? "" : "lg:grid-cols-3"}`}>
        {s.habits.map((h) => {
          const Icon = HABIT_ICON[h.icon];
          const done = h.week[day];
          const t = TONE[h.tone];
          const ink = t.ink === TONE.ink.ink ? "var(--dl-slate)" : t.ink;
          return (
            <motion.button
              key={h.id}
              variants={stagger.child}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={(e) => {
                if (!done) burst(e.clientX, e.clientY, { word: h.streak + 1 > 2 ? `${h.streak + 1}-day streak!` : cheer() });
                toggleHabit(h, day);
              }}
              aria-pressed={done}
              aria-label={`${h.name}: ${done ? "done today" : "not done yet"}`}
              className="flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors"
              style={{ borderColor: done ? `color-mix(in srgb, ${ink} 33%, transparent)` : "var(--dl-line)", background: done ? t.soft : "var(--dl-surface)" }}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-colors" style={{ background: done ? ink : t.soft, color: done ? "var(--dl-on-tone)" : ink }}>
                {done ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14.5px] font-semibold text-[var(--dl-ink)]">{h.name}</span>
                  <span className="shrink-0 text-[11.5px] font-semibold" style={{ color: h.streak ? ink : "var(--dl-ink-3)" }}>
                    {h.streak ? `🔥 ${h.streak}d` : "New"}
                  </span>
                </span>
                <span className="block truncate text-[12px] text-[var(--dl-ink-3)]">{h.goal}</span>
                <span className="mt-2 flex gap-1" aria-hidden>
                  {[5, 6, 0, 1, 2, 3, 4].map((i) => [h.week[i], i] as const).map(([v, i]) => (
                    <span key={i} className="flex h-4 flex-1 items-center justify-center rounded-[5px] text-[8.5px] font-bold" style={{ background: v ? ink : "var(--dl-track)", color: v ? "var(--dl-on-tone)" : "var(--dl-ink-3)", outline: i === day ? `1.5px solid ${ink}` : undefined, outlineOffset: 1 }}>
                      {WEEK[i]}
                    </span>
                  ))}
                </span>
              </span>
            </motion.button>
          );
        })}
      </motion.div>
    </Panel>
  );
}

// ── Tasks: the top three, then the rest ──────────────────────────────────

function patchTask(id: string, fn: (t: Task) => Task) {
  update((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === id ? fn(x) : x)) }));
}

function TaskRow({ t, rank }: { t: Task; rank?: number }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState("");
  const ink = TONE[t.tone].ink === TONE.ink.ink ? "var(--dl-slate)" : TONE[t.tone].ink;
  const steps = t.steps ?? [];
  const extra = steps.length > 0 || !!t.notes;
  return (
    <div className="py-1">
      <div className="group flex min-h-[50px] items-center gap-3">
        <button
          className="dl-check"
          data-on={t.done}
          onClick={(e) => {
            if (!t.done) {
              const r = e.currentTarget.getBoundingClientRect();
              burst(r.left + r.width / 2, r.top + r.height / 2, { word: cheer() });
            }
            patchTask(t.id, (x) => ({ ...x, done: !x.done }));
          }}
          aria-label={t.done ? "Mark not done" : "Mark done"}
        >
          {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </button>
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${t.title}: ${open ? "hide" : "show"} details`}>
          <p className={`truncate text-[14px] leading-snug font-medium ${t.done ? "text-[var(--dl-ink-3)] line-through" : "text-[var(--dl-ink)]"}`}>
            {rank !== undefined && <span className="mr-1.5 text-[12px] font-semibold text-[var(--dl-ink-3)] tabular-nums">{rank}.</span>}
            {t.title}
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-[12px] text-[var(--dl-ink-3)]">
            {t.tag && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: ink }} />
                {t.tag}
              </span>
            )}
            {t.mins ? <span>{durLabel(t.mins)}</span> : null}
            {steps.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecks className="h-3 w-3" /> {steps.filter((x) => x.done).length}/{steps.length}
              </span>
            )}
            {t.notes && !steps.length && <span>· note</span>}
          </p>
        </button>
        <div className="flex shrink-0 items-center">
          <button
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-opacity hover:bg-[var(--dl-surface-2)] ${t.top ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100"}`}
            onClick={() => patchTask(t.id, (x) => ({ ...x, top: !x.top }))}
            aria-label={t.top ? "Remove from top three" : "Make a top three"}
            title={t.top ? "Remove from top three" : "Make it a top three"}
          >
            <Star className="h-4 w-4" fill={t.top ? "#ffc53d" : "none"} color={t.top ? "#d48a00" : "var(--dl-ink-3)"} />
          </button>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dl-ink-3)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--dl-coral-soft)] hover:text-[var(--dl-coral)] focus:opacity-100"
            onClick={() => update((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== t.id) }))}
            aria-label="Delete task"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dl-ink-3)] hover:bg-[var(--dl-surface-2)]"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Collapse task" : "Expand task"}
            style={{ color: extra && !open ? "var(--dl-ink-2)" : undefined }}
          >
            <ChevronDown className="h-4 w-4 transition-transform duration-300" style={{ transform: open ? "rotate(180deg)" : undefined }} />
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="mb-2 ml-9 rounded-2xl bg-[var(--dl-surface-2)] p-3">
              <textarea
                className="dl-input min-h-[64px] w-full resize-none bg-white py-2 text-[13px]"
                placeholder="Add a note…"
                value={t.notes ?? ""}
                onChange={(e) => patchTask(t.id, (x) => ({ ...x, notes: e.target.value }))}
                aria-label="Task note"
              />
              {steps.map((st) => (
                <div key={st.id} className="group/step mt-1.5 flex items-center gap-2.5 px-1">
                  <button className="dl-check !h-[18px] !w-[18px]" data-on={st.done} aria-label={st.done ? "Mark step not done" : "Mark step done"} onClick={() => patchTask(t.id, (x) => ({ ...x, steps: x.steps?.map((y) => (y.id === st.id ? { ...y, done: !y.done } : y)) }))}>
                    {st.done && <Check className="h-3 w-3" strokeWidth={3} />}
                  </button>
                  <span className={`flex-1 text-[13px] ${st.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{st.text}</span>
                  <button aria-label="Remove step" className="opacity-0 group-hover/step:opacity-100 focus:opacity-100" onClick={() => patchTask(t.id, (x) => ({ ...x, steps: x.steps?.filter((y) => y.id !== st.id) }))}>
                    <X className="h-3.5 w-3.5 text-[var(--dl-ink-3)]" />
                  </button>
                </div>
              ))}
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!step.trim()) return;
                  patchTask(t.id, (x) => ({ ...x, steps: [...(x.steps ?? []), { id: uid(), text: step.trim(), done: false }] }));
                  setStep("");
                }}
              >
                <input className="dl-input h-8 min-w-0 flex-1 bg-white text-[13px]" placeholder="Add a step…" value={step} onChange={(e) => setStep(e.target.value)} aria-label="New step" />
                <button className="dl-btn dl-btn-ghost h-8 bg-white px-3 text-[12.5px]" disabled={!step.trim()}>
                  Add
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** How many of the later tasks sit on the card. The rest open in a side panel. */
const LATER = 3;

export function TasksCard({ s }: { s: DayState }) {
  const [text, setText] = useState(""), [all, setAll] = useState(false);
  const top = s.tasks.filter((t) => t.top);
  const rest = s.tasks.filter((t) => !t.top).sort((a, b) => Number(a.done) - Number(b.done));
  const done = s.tasks.filter((t) => t.done).length;
  const minsLeft = s.tasks.filter((t) => !t.done).reduce((n, t) => n + (t.mins ?? 0), 0);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    update((st) => ({ ...st, tasks: [{ id: uid(), title: text.trim(), done: false, top: false, tag: "Inbox", tone: "violet" }, ...st.tasks] }));
    setText("");
  };
  const list = (items: Task[], ranked: boolean) => (
    <div className="divide-y divide-[var(--dl-line)]">
      <AnimatePresence initial={false}>
        {items.map((t, i) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
            <TaskRow t={t} rank={ranked ? i + 1 : undefined} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
  return (
    <Panel>
      <PanelHead
        icon={ListChecks}
        tone="violet"
        title="Today's list"
        sub={`${done} of ${s.tasks.length} done${minsLeft ? ` · about ${durLabel(minsLeft)} of work left` : ""}`}
        right={<span className="text-[13px] font-semibold text-[var(--dl-ink)] tabular-nums">{Math.round((done / Math.max(1, s.tasks.length)) * 100)}%</span>}
      />
      <Meter pct={done / Math.max(1, s.tasks.length)} tone="violet" className="mb-5" />

      <form onSubmit={add} className="mb-4 flex gap-2">
        <input className="dl-input h-10 min-w-0 flex-1" placeholder="Add a task and press Enter…" value={text} onChange={(e) => setText(e.target.value)} aria-label="New task" />
        <button type="submit" className="dl-btn dl-btn-ghost h-10 px-4" disabled={!text.trim()}>
          Add
        </button>
      </form>

      <Eyebrow right={<span className="text-[11.5px] text-[var(--dl-ink-3)]">★ star to promote</span>}>Top three</Eyebrow>
      {top.length ? list(top, true) : <p className="py-3 text-[13px] text-[var(--dl-ink-3)]">Star up to three tasks to make them today&apos;s focus.</p>}

      <Eyebrow className="mt-5">Later today</Eyebrow>
      {list(rest.slice(0, LATER), false)}
      {rest.length > LATER && (
        <button onClick={() => setAll(true)} className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-[14px] bg-[var(--dl-surface-2)] text-[14px] font-semibold text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-track)]">
          See all {rest.length} <ChevronRight className="h-4 w-4" />
        </button>
      )}
      <Sheet open={all} label="Later today" width={560} onClose={() => setAll(false)}>
        <SheetHead title="Later today" sub={`${rest.filter((t) => !t.done).length} to do, ${rest.filter((t) => t.done).length} done`} />
        {list(rest, false)}
      </Sheet>
    </Panel>
  );
}


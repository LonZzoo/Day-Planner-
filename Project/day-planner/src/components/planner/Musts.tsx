"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, ChevronLeft, ChevronRight, Dumbbell, Flame, Gift, Heart, Languages, Leaf, Medal, Moon, PiggyBank, Plus, Star, Droplet, Volume2, VolumeX, X } from "lucide-react";
import { chime } from "./chime";
import { iso } from "./data/calendar";
import { activeOn, mustStore, streakOf } from "./data/musts";
import { weekStart } from "./links";
import { TONE, uid, type Tone } from "./store";
import { Panel, PanelHead, Select } from "./ui";
import { Remove, field } from "./pages/kit";

const ICONS = { star: Star, gym: Dumbbell, read: BookOpen, language: Languages, water: Droplet, sleep: Moon, heart: Heart, leaf: Leaf, money: PiggyBank };
type IconName = keyof typeof ICONS;
const TONES: Tone[] = ["coral", "blue", "violet", "green", "sun", "pink", "sky"];
/** Medal on a card: earned by that habit's own streak. */
const medal = (n: number) => (n >= 100 ? { color: "#e0a100", name: "Gold" } : n >= 30 ? { color: "#8f9bb3", name: "Silver" } : n >= 7 ? { color: "#b8733d", name: "Bronze" } : null);

/** A flame pops out of the card and stars fly around it. */
function Celebrate({ onEnd }: { onEnd: () => void }) {
  return (
    <span aria-hidden data-celebrate className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <motion.span className="absolute" style={{ color: "#ff8a1f", filter: "drop-shadow(0 0 10px rgba(255,160,40,0.8))" }}
        initial={{ scale: 0, y: 10, opacity: 0 }} animate={{ scale: [0, 1.5, 1.2, 1.3], y: [10, -6, -14, -30], opacity: [0, 1, 1, 0], rotate: [0, -8, 8, 0] }}
        transition={{ duration: 1.1 }} onAnimationComplete={onEnd}>
        <Flame className="h-12 w-12" fill="#ffc738" />
      </motion.span>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2, r = i % 2 ? 54 : 72;
        return (
          <motion.span key={i} className="absolute" style={{ color: "#ffc738" }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }} animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.1, 0.4], opacity: [1, 1, 0], rotate: 160 }}
            transition={{ duration: 0.9, ease: "easeOut" }}>
            <Star className={i % 2 ? "h-3 w-3" : "h-4 w-4"} fill="currentColor" />
          </motion.span>
        );
      })}
    </span>
  );
}

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]; // by getDay()
const noon = (key: string) => new Date(`${key}T12:00:00`);

/** The things that must happen every day, with their streak. */
export default function Musts({ now }: { now: Date }) {
  const s = mustStore.use() ?? mustStore.get();
  const [text, setText] = useState(""), [editing, setEditing] = useState(false), [adding, setAdding] = useState(false);
  const [icon, setIcon] = useState<IconName>("star");
  const [party, setParty] = useState<string | null>(null);
  const [quiet, setQuiet] = useState(() => { try { return localStorage.getItem("pro_sound") === "off"; } catch { return false; } });
  const reduce = useReducedMotion();
  const today = iso(now);
  // The day on screen: today unless another one was picked.
  const [picked, setPicked] = useState<string | null>(null);
  const [weekday, setWeekday] = useState(-1); // new habit: -1 = every day
  const date = picked ?? today, isToday = date === today, future = date > today;
  const list = activeOn(s, date);
  const ticked = new Set(s.log[date]);
  const kept = s.items.filter((m) => !m.removed);
  const otherDays = kept.filter((m) => m.weekday != null && m.weekday !== noon(date).getDay());
  const done = list.filter((m) => ticked.has(m.id)).length;
  const { streak, best, misses, marks } = streakOf(s, today);
  const first = weekStart(noon(date));
  const go = (key: string) => { setPicked(key === today ? null : key); setEditing(false); setAdding(false); setParty(null); };
  const shift = (days: number) => { const x = noon(date); x.setDate(x.getDate() + days); go(iso(x)); };
  const dayName = noon(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });

  const note = !kept.length ? "Add a habit once. It comes back every day or every week."
    : future ? "Coming up. You can tick these when the day arrives."
    : !list.length ? "No habits on this day. A habit shows from the day you added it."
    : !isToday ? "Ticking a past day updates your streak."
    : done === list.length ? "All done today. The flame is safe."
    : misses >= 2 ? "This week's gift is used. Finish today to build a new streak."
    : misses === 1 ? "Gift used this week. One more miss ends the streak."
    : "One missed day is forgiven each week.";

  const toggle = (id: string) => {
    if (future) return;
    // Celebrate only when a habit gets done, not when it is unticked.
    if (!ticked.has(id)) {
      if (!quiet) chime(done + 1 === list.length);
      if (!reduce) setParty(id);
    } else setParty(null);
    flip(id);
  };
  const mute = () => { setQuiet(!quiet); try { localStorage.setItem("pro_sound", quiet ? "on" : "off"); } catch { /* blocked */ } if (quiet) chime(); };
  const flip = (id: string) => mustStore.update((m) => {
    const set = new Set(m.log[date]);
    if (set.has(id)) set.delete(id); else set.add(id);
    return { ...m, log: { ...m.log, [date]: [...set] } };
  });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mustStore.update((m) => ({ ...m, items: [...m.items, { id: uid(), title: text.trim(), since: today, icon, tone: TONES[m.items.length % TONES.length], weekday: weekday < 0 ? undefined : weekday }] }));
    setText(""); setIcon("star"); setWeekday(-1); setAdding(false);
  };

  const remove = (id: string) => mustStore.update((x) => ({ ...x, items: x.items.flatMap((i) => (i.id !== id ? [i] : i.since === today ? [] : [{ ...i, removed: today }])) }));

  return (
    <Panel>
      <PanelHead icon={Flame} tone="coral" title="Daily habits" sub={list.length ? `${done} of ${list.length} done ${isToday ? "today" : `· ${dayName}`}` : isToday ? "Every day, no excuses" : dayName}
        right={
          <span className="flex items-center gap-1">
          <button onClick={mute} aria-label={quiet ? "Turn habit sound on" : "Turn habit sound off"} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--dl-ink-3)]">{quiet ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5" aria-label={`Streak: ${streak} days`} style={{ background: streak ? "var(--dl-coral)" : "var(--dl-surface-2)", color: streak ? "#fff" : "var(--dl-ink-3)" }}>
            <Flame className="h-5 w-5" fill={streak ? "currentColor" : "none"} />
            <motion.span key={streak} initial={reduce ? false : { scale: 1.8 }} animate={{ scale: 1 }} className="text-[18px] font-bold tabular-nums">{streak}</motion.span>
          </span>
          </span>
        } />

      <div className="mb-2 flex items-center gap-2">
        <button onClick={() => shift(-7)} aria-label="Previous week" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--dl-surface-2)]"><ChevronLeft className="h-4 w-4" /></button>
        <p className="flex-1 text-center text-[13px] font-semibold">{isToday ? "Today · " : ""}{dayName}</p>
        {!isToday && <button onClick={() => go(today)} className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-[var(--dl-primary)]">Back to today</button>}
        <button onClick={() => shift(7)} aria-label="Next week" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--dl-surface-2)]"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="mb-3 grid grid-cols-7 gap-1" aria-label="Week">
        {DAYS.map((label, i) => {
          const d = new Date(first);
          d.setDate(d.getDate() + i);
          const key = iso(d), mark = marks[key];
          const look = mark === "done" ? { background: "var(--dl-mint)", color: "#fff" } : mark === "gift" ? { background: "var(--dl-amber)", color: "#fff" } : mark === "miss" ? { background: "var(--dl-coral)", color: "#fff" } : { background: "var(--dl-surface-2)", color: "var(--dl-ink-3)" };
          return (
            <button key={key} onClick={() => go(key)} aria-label={`Show ${key}`} aria-pressed={key === date} className="flex flex-col items-center gap-1" data-mark={mark ?? "none"}>
              <span className="text-[11px] font-semibold" style={{ color: key === today ? "var(--dl-primary)" : "var(--dl-ink-3)" }}>{label}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold" title={mark === "gift" ? "Forgiven" : mark ?? ""}
                style={{ ...look, outline: key === date ? "2px solid var(--dl-primary)" : undefined }}>
                {mark === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : mark === "gift" ? <Gift className="h-4 w-4" /> : mark === "miss" ? <X className="h-4 w-4" strokeWidth={3} /> : d.getDate()}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((m) => {
          const on = ticked.has(m.id), tone = TONE[m.tone ?? "coral"], Icon = ICONS[m.icon as IconName] ?? Star;
          const own = streakOf({ items: [m], log: s.log }, today).streak, won = medal(own);
          return (
            <div key={m.id} className="relative min-w-0">
              <motion.button animate={party === m.id ? { scale: [1, 0.93, 1.06, 1] } : { scale: 1 }} transition={{ duration: 0.45 }} whileTap={future ? undefined : { scale: 0.95 }} disabled={future} onClick={() => toggle(m.id)} aria-pressed={on} aria-label={on ? `Mark ${m.title} not done` : `Mark ${m.title} done`}
                className="flex min-h-[124px] w-full flex-col justify-between gap-3 rounded-2xl p-3 text-left "
                style={{ background: on ? tone.bg : tone.soft, color: on ? "#fff" : undefined, opacity: future ? 0.65 : 1 }}>
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: on ? "rgba(255,255,255,0.28)" : "var(--dl-surface)", color: on ? "#fff" : tone.ink }}>
                    {on ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
                  </span>
                  <span className="flex items-center gap-1 text-[13px] font-bold tabular-nums" data-streak={own}><Flame className="h-4 w-4" fill={own ? "currentColor" : "none"} />{own}</span>
                </span>
                <span className="flex w-full items-end justify-between gap-1">
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-tight font-semibold break-words">{m.title}</span>
                    <span className="mt-0.5 block text-[12px] opacity-75">{m.weekday != null ? `Every ${WEEKDAYS[m.weekday]} · ` : ""}{on ? "Done" : future ? "Coming up" : "Tap when done"}</span>
                  </span>
                  {won && <Medal className="h-6 w-6 shrink-0" style={{ color: on ? "#fff" : won.color }} aria-label={`${won.name} medal`} />}
                </span>
              </motion.button>
              <AnimatePresence>{party === m.id && <Celebrate onEnd={() => setParty(null)} />}</AnimatePresence>
              {editing && (
                <div className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-[var(--dl-surface)] shadow">
                  <Remove label={`Delete ${m.title}`} onConfirm={() => remove(m.id)} />
                </div>
              )}
            </div>
          );
        })}
        {isToday && <button onClick={() => setAdding(true)} className="flex min-h-[124px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-[13px] font-semibold text-[var(--dl-ink-3)]" style={{ borderColor: "var(--dl-line)" }}>
          <Plus className="h-6 w-6" />Add a habit
        </button>}
      </div>

      {otherDays.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[var(--dl-ink-3)]">
          <span>Weekly, other days:</span>
          {otherDays.map((m) => (
            <span key={m.id} className="flex items-center gap-1 rounded-full bg-[var(--dl-surface-2)] px-2.5 py-1">
              {m.title} · {WEEKDAYS[m.weekday!]}
              {editing && <Remove label={`Delete ${m.title}`} onConfirm={() => remove(m.id)} />}
            </span>
          ))}
        </div>
      )}

      {adding && (
        <form onSubmit={add} className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input autoFocus className={`${field} flex-1`} placeholder="e.g. 30 minutes of German" aria-label="New habit" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!text.trim()}>Add</button>
            <button type="button" className="dl-btn dl-btn-ghost h-10" aria-label="Cancel" onClick={() => setAdding(false)}><X className="h-4 w-4" /></button>
          </div>
          <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--dl-ink-3)]">Repeats
            <Select aria-label="Repeats" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              <option value={-1}>Every day</option>
              {[6, 0, 1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>Every {WEEKDAYS[d]}</option>)}
            </Select>
          </label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Icon">
            {(Object.keys(ICONS) as IconName[]).map((k) => {
              const I = ICONS[k];
              return <button type="button" key={k} aria-label={k} aria-pressed={icon === k} onClick={() => setIcon(k)} className="flex h-10 w-10 items-center justify-center rounded-full" style={icon === k ? { background: "var(--dl-primary)", color: "#fff" } : { background: "var(--dl-surface-2)" }}><I className="h-4 w-4" /></button>;
            })}
          </div>
        </form>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-semibold text-[var(--dl-ink-3)]">{note}{best > streak ? ` Best: ${best}.` : ""}</p>
        {isToday && kept.length > 0 && <button className="shrink-0 text-[12.5px] font-semibold text-[var(--dl-primary)]" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit habits"}</button>}
      </div>
    </Panel>
  );
}

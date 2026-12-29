"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, Dumbbell, Flame, Gift, Heart, Languages, Leaf, Medal, Moon, PiggyBank, Plus, Star, Droplet, Volume2, VolumeX, X } from "lucide-react";
import { chime } from "./chime";
import { iso } from "./data/calendar";
import { activeOn, mustStore, streakOf } from "./data/musts";
import { weekStart } from "./links";
import { TONE, uid, type Tone } from "./store";
import { Panel, PanelHead } from "./ui";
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

/** The things that must happen every day, with their streak. */
export default function Musts({ now }: { now: Date }) {
  const s = mustStore.use() ?? mustStore.get();
  const [text, setText] = useState(""), [editing, setEditing] = useState(false), [adding, setAdding] = useState(false);
  const [icon, setIcon] = useState<IconName>("star");
  const [party, setParty] = useState<string | null>(null);
  const [quiet, setQuiet] = useState(() => { try { return localStorage.getItem("pro_sound") === "off"; } catch { return false; } });
  const reduce = useReducedMotion();
  const today = iso(now);
  const list = activeOn(s, today);
  const ticked = new Set(s.log[today]);
  const done = list.filter((m) => ticked.has(m.id)).length;
  const { streak, best, misses, marks } = streakOf(s, today);
  const first = weekStart(now);

  const note = !list.length ? "Add a habit once. It comes back every day."
    : done === list.length ? "All done today. The flame is safe."
    : misses >= 2 ? "This week's gift is used. Finish today to build a new streak."
    : misses === 1 ? "Gift used this week. One more miss ends the streak."
    : "One missed day is forgiven each week.";

  const toggle = (id: string) => {
    // Celebrate only when a habit gets done, not when it is unticked.
    if (!ticked.has(id)) {
      if (!quiet) chime(done + 1 === list.length);
      if (!reduce) setParty(id);
    } else setParty(null);
    flip(id);
  };
  const mute = () => { setQuiet(!quiet); try { localStorage.setItem("pro_sound", quiet ? "on" : "off"); } catch { /* blocked */ } if (quiet) chime(); };
  const flip = (id: string) => mustStore.update((m) => {
    const set = new Set(m.log[today]);
    if (set.has(id)) set.delete(id); else set.add(id);
    return { ...m, log: { ...m.log, [today]: [...set] } };
  });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mustStore.update((m) => ({ ...m, items: [...m.items, { id: uid(), title: text.trim(), since: today, icon, tone: TONES[m.items.length % TONES.length] }] }));
    setText(""); setIcon("star"); setAdding(false);
  };

  return (
    <Panel>
      <PanelHead icon={Flame} tone="coral" title="Daily musts" sub={list.length ? `${done} of ${list.length} done today` : "Every day, no excuses"}
        right={
          <span className="flex items-center gap-1">
          <button onClick={mute} aria-label={quiet ? "Turn habit sound on" : "Turn habit sound off"} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--dl-ink-3)]">{quiet ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5" aria-label={`Streak: ${streak} days`} style={{ background: streak ? "var(--dl-coral)" : "var(--dl-surface-2)", color: streak ? "#fff" : "var(--dl-ink-3)" }}>
            <Flame className="h-5 w-5" fill={streak ? "currentColor" : "none"} />
            <motion.span key={streak} initial={reduce ? false : { scale: 1.8 }} animate={{ scale: 1 }} className="text-[18px] font-bold tabular-nums">{streak}</motion.span>
          </span>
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

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((m) => {
          const on = ticked.has(m.id), tone = TONE[m.tone ?? "coral"], Icon = ICONS[m.icon as IconName] ?? Star;
          const own = streakOf({ items: [m], log: s.log }, today).streak, won = medal(own);
          return (
            <div key={m.id} className="relative min-w-0">
              <motion.button animate={party === m.id ? { scale: [1, 0.93, 1.06, 1] } : { scale: 1 }} transition={{ duration: 0.45 }} whileTap={{ scale: 0.95 }} onClick={() => toggle(m.id)} aria-pressed={on} aria-label={on ? `Mark ${m.title} not done` : `Mark ${m.title} done`}
                className="flex min-h-[124px] w-full flex-col justify-between gap-3 rounded-2xl p-3 text-left "
                style={{ background: on ? tone.bg : tone.soft, color: on ? "#fff" : undefined }}>
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: on ? "rgba(255,255,255,0.28)" : "var(--dl-surface)", color: on ? "#fff" : tone.ink }}>
                    {on ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
                  </span>
                  <span className="flex items-center gap-1 text-[13px] font-bold tabular-nums" data-streak={own}><Flame className="h-4 w-4" fill={own ? "currentColor" : "none"} />{own}</span>
                </span>
                <span className="flex w-full items-end justify-between gap-1">
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-tight font-semibold break-words">{m.title}</span>
                    <span className="mt-0.5 block text-[12px] opacity-75">{on ? "Done" : "Tap when done"}</span>
                  </span>
                  {won && <Medal className="h-6 w-6 shrink-0" style={{ color: on ? "#fff" : won.color }} aria-label={`${won.name} medal`} />}
                </span>
              </motion.button>
              <AnimatePresence>{party === m.id && <Celebrate onEnd={() => setParty(null)} />}</AnimatePresence>
              {editing && (
                <div className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-[var(--dl-surface)] shadow">
                  <Remove label={`Delete ${m.title}`} onConfirm={() => mustStore.update((x) => ({ ...x, items: x.items.flatMap((i) => (i.id !== m.id ? [i] : i.since === today ? [] : [{ ...i, removed: today }])) }))} />
                </div>
              )}
            </div>
          );
        })}
        <button onClick={() => setAdding(true)} className="flex min-h-[124px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-[13px] font-semibold text-[var(--dl-ink-3)]" style={{ borderColor: "var(--dl-line)" }}>
          <Plus className="h-6 w-6" />Add a habit
        </button>
      </div>

      {adding && (
        <form onSubmit={add} className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input autoFocus className={`${field} flex-1`} placeholder="e.g. 30 minutes of German" aria-label="New daily must" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!text.trim()}>Add</button>
            <button type="button" className="dl-btn dl-btn-ghost h-10" aria-label="Cancel" onClick={() => setAdding(false)}><X className="h-4 w-4" /></button>
          </div>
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
        {list.length > 0 && <button className="shrink-0 text-[12.5px] font-semibold text-[var(--dl-primary)]" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit habits"}</button>}
      </div>
    </Panel>
  );
}

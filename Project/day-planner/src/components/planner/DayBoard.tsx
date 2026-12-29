"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlarmClock, ArrowRight, CheckCheck, ListChecks, Lock, Moon, Sparkles, Sun, Sunrise, Undo2 } from "lucide-react";
import BlockSheet from "./BlockSheet";
import { calendarStore } from "./data/calendar";
import { burst } from "./motion";
import { dropBlock, dur, eventsToday, fitTask, loose, noticeStore, planMyDay, runLate, say } from "./plan-day";
import { TONE, fmt, type Block, type DayState } from "./store";
import { Panel } from "./ui";

/** The board runs from 6:00 to midnight, in rows, so the whole day is on one screen. */
const START = 6 * 60, FINISH = 24 * 60, LANE = 60, TOP = 28, GAP = 10, LABELS = 104;
const PARTS = [
  { name: "Morning", Icon: Sunrise, tone: "sun" as const },
  { name: "Afternoon", Icon: Sun, tone: "sky" as const },
  { name: "Evening", Icon: Moon, tone: "violet" as const },
];

type Drag = { id: string; title: string; len: number; start: number | null; chip: boolean };

/** Blocks that overlap sit on separate lanes. */
function lanes(list: Block[]) {
  const ends: number[] = [], map = new Map<string, number>();
  [...list].sort((a, b) => a.start - b.start).forEach((b) => {
    let i = ends.findIndex((e) => e <= b.start);
    if (i < 0) i = ends.push(0) - 1;
    ends[i] = b.end;
    map.set(b.id, i);
  });
  return { map, count: Math.max(1, ends.length) };
}

export default function DayBoard({ s, minutes }: { s: DayState; minutes: number }) {
  const cal = calendarStore.use();
  const notice = useSyncExternalStore(noticeStore.subscribe, noticeStore.get, () => null);
  const planning = useSyncExternalStore(noticeStore.subscribe, noticeStore.planning, () => false);
  const outer = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(0);
  const [sizing, setSizing] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [late, setLate] = useState(false);
  const [all, setAll] = useState(false);
  const press = useRef<{ d: Drag; grab: number; x: number; y: number; on: boolean } | null>(null);
  const skipClick = useRef(false);

  useEffect(() => {
    // Measure the whole row, labels included: hiding the labels must not change the answer.
    const el = outer.current!;
    let last = 0, t = 0;
    const o = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w === last) return;
      if (last) { setSizing(true); clearTimeout(t); t = window.setTimeout(() => setSizing(false), 200); }
      last = w;
      setFull(w);
    });
    o.observe(el);
    return () => { o.disconnect(); clearTimeout(t); };
  }, []);

  const small = full < 560 + LABELS, width = Math.max(0, full - (small ? 0 : LABELS)), span = small ? 180 : 360, count = (FINISH - START) / span, px = width / span;
  const pct = (min: number) => `${(min / span) * 100}%`; // places are in %, so they follow the width by themselves
  const today = eventsToday(cal?.events ?? [], new Date());
  const blocks = [...s.blocks, ...today].map((b) => (drag && !drag.chip && drag.id === b.id && drag.start != null ? { ...b, start: drag.start, end: drag.start + drag.len } : b));
  if (drag?.chip && drag.start != null) blocks.push({ id: drag.id, title: drag.title, start: drag.start, end: drag.start + drag.len, tone: "blue" });

  let y = 0;
  const rows = Array.from({ length: count }, (_, i) => {
    const a = START + i * span, z = a + span, l = lanes(blocks.filter((b) => b.id !== drag?.id && b.start < z && b.end > a)), top = y, height = TOP + l.count * LANE + 6;
    y += height + GAP;
    let free = 0;
    for (let t = Math.max(a, minutes); t < z; t += 15) if (!blocks.some((b) => b.start < t + 15 && b.end > t)) free += 15;
    return { a, z, top, height, map: l.map, free, part: PARTS[Math.floor((a - START) / 360)] };
  });
  const tasks = loose(s);
  // How many task pills fit on one line next to the label and the button.
  let room = small ? width - 90 : width - 230, fits = 0;
  while (fits < tasks.length && (room -= Math.min(small ? width : 260, tasks[fits].title.length * 7.2 + 54)) > 0) fits++;
  fits = Math.max(small ? 2 : 1, fits);
  const planned = s.blocks.reduce((n, b) => n + b.end - b.start, 0);
  const live = blocks.find((b) => b.start <= minutes && b.end > minutes);

  const layout = useRef({ rows, px });
  useEffect(() => { layout.current = { rows, px }; });

  useEffect(() => {
    const at = (x: number, yy: number) => {
      const r = box.current!.getBoundingClientRect(), v = layout.current, ly = yy - r.top;
      if (x < r.left - 30 || x > r.right + 30 || ly < -24 || ly > r.height + 24) return null;
      const row = v.rows.find((q) => ly < q.top + q.height + GAP) ?? v.rows[v.rows.length - 1];
      return row.a + Math.max(0, Math.min(row.z - row.a, (x - r.left) / v.px));
    };
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!p.on) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
        p.on = true;
        say(null);
      }
      if (tag.current) tag.current.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 14}px)`;
      const t = at(e.clientX, e.clientY);
      const start = t == null ? null : Math.max(START, Math.min(23 * 60 - p.d.len, Math.round((t - p.grab) / 15) * 15));
      setDrag((d) => (d && d.start === start ? d : { ...p.d, start }));
      p.d = { ...p.d, start };
    };
    const up = (e: PointerEvent) => {
      const p = press.current;
      press.current = null;
      if (!p?.on) return;
      skipClick.current = true;
      setTimeout(() => { skipClick.current = false; }, 0);
      setDrag(null);
      if (p.d.start == null) return;
      dropBlock(p.d.id, p.d.start, nowRef.current);
      burst(e.clientX, e.clientY, { count: 8 });
    };
    const stop = () => { press.current = null; setDrag(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { stop(); setLate(false); } };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", stop); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", stop); window.removeEventListener("keydown", key); };
  }, []);
  const nowRef = useRef(minutes);
  useEffect(() => { nowRef.current = minutes; });

  // The message goes away by itself, unless it asks something.
  useEffect(() => {
    if (!notice || notice.action) return;
    const t = setTimeout(() => noticeStore.get() === notice && say(null), 9000);
    return () => clearTimeout(t);
  }, [notice]);

  const grab = (e: React.PointerEvent, d: Drag, from: number) => {
    if (e.pointerType === "touch" || e.button || planning) return;
    e.preventDefault();
    press.current = { d, grab: from, x: e.clientX, y: e.clientY, on: false };
  };
  const opened = s.blocks.find((b) => b.id === openId) ?? null;

  const lateButton = (
    <span className="relative">
      <button className="dl-btn dl-btn-ghost !h-11 !px-5 !text-[14px]" onClick={() => setLate(!late)} aria-expanded={late} disabled={planning}>
        <AlarmClock className="h-4 w-4" /> Running late
      </button>
      <AnimatePresence>
        {late && (
          <motion.span initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="absolute top-12 right-0 z-30 w-[236px] rounded-[20px] border bg-white p-3 shadow-2xl" style={{ borderColor: "var(--dl-line)" }}>
            <span className="mb-2 block text-[13.5px] font-semibold text-[var(--dl-ink)]">How late are you?</span>
            <span className="grid grid-cols-4 gap-1.5">
              {[15, 30, 45, 60].map((n) => (
                <button key={n} onClick={() => { setLate(false); runLate(n, minutes); }} aria-label={`${n} minutes late`} className="h-10 rounded-xl bg-[var(--dl-surface-2)] text-[13.5px] font-semibold text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-primary)] hover:text-white">
                  {n === 60 ? "1h" : `${n}m`}
                </button>
              ))}
            </span>
            <span className="mt-2 flex items-center gap-1.5 text-[12px] text-[var(--dl-ink-2)]"><Lock className="h-3 w-3 shrink-0" /> Fixed times stay where they are.</span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );

  return (
    <div id="dl-board" className="scroll-mt-4">
      <Panel>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="dl-display text-[38px] leading-none">Your day</h2>
            <p className="mt-2 truncate text-[14.5px] text-[var(--dl-ink-2)]">{dur(planned)} planned{live && !small ? <>, now <span className="font-semibold text-[var(--dl-ink)]">{live.title}</span></> : null}</p>
          </div>
          {lateButton}
        </div>

        {/* Tasks that have no time yet: one line, the rest behind a button */}
        <div className="my-6">
          {!!tasks.length && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span className="flex h-10 items-center self-start text-[14.5px] font-semibold">{tasks.length} to plan</span>
              <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-2 ${small ? "order-3 basis-full" : ""}`}>
              <AnimatePresence initial={false}>
                {(all ? tasks : tasks.slice(0, fits)).map((t) => (
                  <motion.button
                    key={t.id} layout layoutDependency={`${all}|${tasks.map((x) => x.id).join()}`} transition={sizing ? { duration: 0 } : undefined} initial={sizing ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: drag?.id === t.id ? 0.35 : 1, scale: 1 }} whileHover={{ y: -2 }}
                    data-chip={t.id} data-title={t.title} data-bg={TONE[t.tone].bg}
                    onPointerDown={(e) => grab(e, { id: t.id, title: t.title, len: Math.max(30, Math.ceil((t.mins ?? 30) / 15) * 15), start: null, chip: true }, 15)}
                    onClick={() => !skipClick.current && !planning && fitTask(t.id, minutes)}
                    title="Drag it onto your day, or tap to use the next free time"
                    className="flex h-10 max-w-full cursor-grab items-center gap-2 rounded-full bg-[var(--dl-surface-2)] px-3.5 text-[13.5px] font-medium text-[var(--dl-ink)] select-none"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[t.tone].bg }} />
                    <span className="truncate">{t.title}</span>
                  </motion.button>
                ))}
              </AnimatePresence>
              {tasks.length > fits && <button onClick={() => setAll(!all)} aria-expanded={all} className="h-10 px-2 text-[13.5px] font-semibold whitespace-nowrap text-[var(--dl-primary)]">{all ? "Show less" : `${tasks.length - fits} more`}</button>}
              </div>
              <button className={`dl-btn dl-btn-ai !h-11 !px-5 !text-[14px] ${small ? "ml-auto" : "self-start"}`} onClick={() => planMyDay(minutes)} disabled={planning}>
                <Sparkles className={`h-4 w-4 ${planning ? "animate-spin" : ""}`} /> {planning ? "Planning…" : "Plan my day"}
              </button>
            </div>
          )}
          {!tasks.length && !notice && (
            <p className="flex h-10 items-center gap-2 text-[14.5px] font-semibold text-[var(--dl-ink)]"><CheckCheck className="h-[18px] w-[18px] text-[var(--dl-mint)]" /> Everything on your list has a time.</p>
          )}
          <div aria-live="polite">
            {notice && (
              <motion.div key={notice.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] bg-[var(--dl-surface-2)] py-2.5 pr-2.5 pl-4 ${tasks.length ? "mt-3" : ""}`}>
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--dl-primary)]" />
                <span className="min-w-[180px] flex-1 text-[13.5px] font-semibold text-[var(--dl-ink)]">{notice.text}</span>
                {notice.action && <button onClick={notice.action.run} className="dl-btn dl-btn-primary h-9 px-3.5 text-[13px]">{notice.action.label} <ArrowRight className="h-3.5 w-3.5" /></button>}
                {notice.undo && <button onClick={notice.undo} className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--dl-line)] bg-white px-3 text-[13px] font-semibold text-[var(--dl-ink)]"><Undo2 className="h-3.5 w-3.5" /> Undo</button>}
              </motion.div>
            )}
          </div>
        </div>

        <div ref={outer} className="flex gap-3">
          {!small && (
            <div className="relative w-[92px] shrink-0" style={{ height: y - GAP }}>
              {rows.map((r) => (
                <div key={r.a} className={`absolute inset-x-0 flex flex-col justify-center ${sizing ? "" : "transition-[top,height] duration-300"}`} style={{ top: r.top, height: r.height }}>
                  <r.part.Icon className="h-[18px] w-[18px]" style={{ color: TONE[r.part.tone].ink }} />
                  <span className="mt-1.5 text-[14.5px] font-semibold">{r.part.name}</span>
                  <span className="text-[13px] text-[var(--dl-ink-2)]">{r.z <= minutes ? "done" : r.free ? `${dur(r.free)} free` : "full"}</span>
                </div>
              ))}
            </div>
          )}
          <div ref={box} className="relative min-w-0 flex-1" style={{ height: y - GAP }}>
            {width > 0 && rows.map((r) => (
              <div key={r.a} className={`absolute inset-x-0 overflow-hidden rounded-[18px] ${sizing ? "" : "transition-[top,height] duration-300"}`} style={{ top: r.top, height: r.height, background: "var(--dl-surface-2)" }}>
                {Array.from({ length: span / 60 }, (_, i) => (
                  <span key={i} className="absolute inset-y-0 border-l border-[var(--dl-ink)]/[0.06]" style={{ left: pct(i * 60), borderLeftWidth: i ? 1 : 0 }}>
                    <span className="absolute top-1.5 left-2.5 text-[12px] font-medium text-[var(--dl-ink-2)] tabular-nums">{fmt(r.a + i * 60)}</span>
                  </span>
                ))}
                {minutes > r.a && <span className="absolute inset-y-0 left-0 bg-[var(--dl-surface)]/60" style={{ width: pct(Math.min(span, minutes - r.a)) }} />}
              </div>
            ))}

            {width > 0 && blocks.flatMap((b) => {
              let k = 0;
              const mine = rows.filter((r) => b.start < r.z && b.end > r.a);
              return mine.map((r) => {
                const a = Math.max(b.start, r.a), z = Math.min(b.end, r.z), w = (z - a) * px - 4, i = k++, on = drag?.id === b.id, own = !b.id.startsWith("cal-");
                const cut = i > 0, runs = z < b.end, isNow = b.start <= minutes && b.end > minutes, past = b.end <= minutes;
                return (
                  <motion.button
                    key={`${b.id}-${i}`} layout layoutDependency={`${a}|${z}|${r.top}|${r.map.get(b.id)}`} initial={sizing ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: past ? 0.75 : 1, scale: on ? 1.03 : 1 }}
                    transition={sizing ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 32 }}
                    data-block={b.id} data-tasks={b.tasks?.join(" ")} data-title={b.title} data-bg={TONE[b.tone].bg}
                    onPointerDown={(e) => { if (own && !b.done) grab(e, { id: b.id, title: b.title, len: b.end - b.start, start: b.start, chip: false }, a - b.start + (e.clientX - e.currentTarget.getBoundingClientRect().left) / px); }}
                    onClick={() => { if (skipClick.current) return; if (own) setOpenId(b.id); else window.location.hash = "calendar"; }}
                    aria-label={`${b.title}, ${fmt(b.start)} to ${fmt(b.end)}${b.locked ? ", fixed time" : ""}`}
                    title={`${b.title} · ${fmt(b.start)}–${fmt(b.end)}`}
                    className={`absolute overflow-hidden text-left select-none ${cut ? "rounded-l-[4px]!" : "rounded-l-[14px]!"} ${runs ? "rounded-r-[4px]!" : "rounded-r-[14px]!"} ${own ? "cursor-grab active:cursor-grabbing" : ""}`}
                    style={{
                      left: `calc(${pct(a - r.a)} + 2px)`, top: r.top + TOP + (r.map.get(b.id) ?? 0) * LANE, width: `calc(${pct(z - a)} - 4px)`, height: LANE - 4, background: TONE[b.tone].bg, zIndex: on ? 6 : 1,
                                            color: b.tone === "sun" ? "#3a2500" : "#fff",
                      boxShadow: on ? "0 18px 30px -14px rgba(14,21,48,.6)" : isNow ? `0 0 0 2px var(--dl-surface), 0 0 0 4px ${TONE[b.tone].ink}` : undefined,
                    }}
                  >
                    {isNow && minutes > a && minutes < z && <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${((minutes - a) / (z - a)) * 100}%` }} />}
                    <span className={`relative flex h-full flex-col justify-center ${w < 90 ? "px-1.5" : "px-2.5"} ${cut && w < 60 ? "invisible" : ""}`}>
                      <span className={`font-semibold ${w < 100 ? "line-clamp-3 text-[11.5px] leading-[1.15]" : "truncate text-[13px] leading-tight"} ${b.done ? "line-through opacity-80" : ""} ${b.locked && w >= 100 ? "pr-4" : ""}`}>{b.title}</span>
                      {w >= 100 && (
                        <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] opacity-90 tabular-nums">
                          {fmt(b.start)}–{fmt(b.end)}
                          {!!b.steps?.length && w > 150 && <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" />{b.steps.filter((x) => x.done).length}/{b.steps.length}</span>}
                        </span>
                      )}
                    </span>
                    {b.locked && w >= 60 && <Lock className={`absolute right-1.5 h-3 w-3 opacity-85 ${w < 100 ? "bottom-1.5" : "top-1.5"}`} aria-hidden />}
                  </motion.button>
                );
              });
            })}

            {width > 0 && rows.filter((r) => minutes >= r.a && minutes < r.z).map((r) => (
              <div key="now" className="pointer-events-none absolute" style={{ left: pct(minutes - r.a), top: r.top, height: r.height }}>
                <span className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[var(--dl-coral)]" />
                <span className="absolute top-0.5 -translate-x-1/2 rounded-full bg-[var(--dl-coral)] px-1.5 text-[11px] leading-[18px] font-bold text-white tabular-nums">{fmt(minutes)}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
      {drag?.chip && <div ref={tag} className="dl-fly !h-9 max-w-[220px] !leading-[1]" style={{ background: TONE.blue.bg }}>{drag.start != null ? `${fmt(drag.start)} ` : ""}{drag.title}</div>}
      <BlockSheet block={opened} minutes={minutes} onClose={() => setOpenId(null)} />
    </div>
  );
}

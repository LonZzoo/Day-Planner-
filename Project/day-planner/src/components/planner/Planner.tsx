"use client";

import { useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Cloud, CloudRain, CloudSnow, House, Moon, MoonStar, Mountain, Plus, Search, Settings as Cog, Sun, Sunrise, Sunset, Sparkles, Target } from "lucide-react";
import DayDial from "./DayDial";
import CommandBar, { type Command } from "./CommandBar";
import CloseDay, { type DayStat } from "./CloseDay";
import { RiseText, Ticker, burst, trail } from "./motion";
import { fmt, useDay, type DayState } from "./store";
import { toggleTheme, useTheme } from "./theme";
import DayScene, { PHASE_HOUR, phaseFor, type Phase, type Weather } from "./DayScene";
import SidePanel from "./SidePanel";
import QuickCapture, { quickCapture } from "./QuickCapture";
import { startLinks } from "./links";
import DayBoard from "./DayBoard";
import SayBar from "./SayBar";
import SkyMenu from "./SkyMenu";
import { FocusCard, HabitBoard, TasksCard } from "./widgets";
import { calendarStore } from "./data/calendar";
import { settingsStore } from "./data/settings";
import { eventsToday } from "./plan-day";
import { syncStore } from "./sync";
import Calendar from "./pages/Calendar";
import Plans from "./pages/Plans";
import Year from "./pages/Year";
import Musts from "./Musts";
import Why from "./Why";
import Board from "./Board";
import MainNotes from "./MainNotes";
import Settings from "./pages/Settings";

export type View = "today" | "calendar" | "year" | "plans" | "settings";

const NAV: { id: View; label: string; Icon: typeof House }[] = [
  { id: "today", label: "Today", Icon: House },
  { id: "calendar", label: "Calendar", Icon: CalendarDays },
  { id: "year", label: "Year", Icon: Target },
  { id: "plans", label: "Plans", Icon: Mountain },
  { id: "settings", label: "Settings", Icon: Cog },
];

const PHASES: { id: Phase; Icon: typeof Sun; label: string }[] = [
  { id: "dawn", Icon: Sunrise, label: "Dawn" },
  { id: "day", Icon: Sun, label: "Day" },
  { id: "dusk", Icon: Sunset, label: "Dusk" },
  { id: "night", Icon: Moon, label: "Night" },
];

/** Live clock; ?t=14:30 in the URL pins the time for demos and screenshots. */
function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const pin = new URLSearchParams(window.location.search).get("t");
    const make = () => {
      const d = new Date();
      if (pin && /^\d{1,2}:\d{2}$/.test(pin)) {
        const [hh, mm] = pin.split(":").map(Number);
        d.setHours(hh, mm, 0, 0);
      }
      return d;
    };
    setNow(make());
    const id = setInterval(() => setNow(make()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** HH:MM:SS that ticks every second. */
function LiveClock({ baseMin }: { baseMin: number }) {
  const [sec, setSec] = useState(() => new Date().getSeconds());
  useEffect(() => {
    const id = setInterval(() => setSec(new Date().getSeconds()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="tabular-nums">
      {fmt(baseMin)}
      <span className="opacity-60">:{String(sec).padStart(2, "0")}</span>
    </span>
  );
}

const WEATHER: { id: Weather; label: string; temp: number; Icon: typeof Sun }[] = [
  { id: "clear", label: "clear", temp: 14, Icon: Sun },
  { id: "cloudy", label: "cloudy", temp: 11, Icon: Cloud },
  { id: "rain", label: "rain", temp: 9, Icon: CloudRain },
  { id: "snow", label: "snow", temp: -1, Icon: CloudSnow },
];

function Today({ name, s, all, now, onCloseDay }: { name: string; s: DayState; all: DayState["blocks"]; now: Date; onCloseDay: () => void }) {
  const [wx, setWx] = useState(0);
  const weather = WEATHER[wx];
  const realMin = now.getHours() * 60 + now.getMinutes();
  const [pinned, setPinned] = useState<Phase | null>(null);
  const [hop, setHop] = useState(0);
  const phase = pinned ?? phaseFor(realMin);
  const SkyIcon = weather.id === "clear" && phase === "night" ? Moon : weather.Icon;
  const sceneMin = pinned ? PHASE_HOUR[pinned] : realMin;
  const day = (now.getDay() + 6) % 7; // Monday = 0

  const hello = realMin < 5 * 60 ? "Good evening" : realMin < 12 * 60 ? "Good morning" : realMin < 18 * 60 ? "Good afternoon" : "Good evening";
  const left = all.filter((b) => b.start >= realMin).length;
  const topLeft = s.tasks.filter((t) => t.top && !t.done).length;

  return (
    <div className="space-y-5 pb-6">
      <Board boxes={[
        { id: "why", name: "Why I started", node: <Why /> },
        { id: "habits", name: "Daily habits", half: true, node: <Musts now={now} /> },
        { id: "notes", name: "Notes", half: true, node: <MainNotes /> },
        { id: "sky", name: "Greeting and day clock", node: (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="dl-light cursor-pointer"
        onMouseMove={(e) => trail(e.clientX, e.clientY)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button, input, form, [data-sky]")) return;
          burst(e.clientX, e.clientY, { count: 12, word: hop % 3 === 2 ? "Ring ring!" : undefined });
          setHop((h) => h + 1);
        }}
        title="Tap the scene"
      >
        <DayScene calm phase={phase} minutes={sceneMin} hop={hop} weather={weather.id} className="sm:min-h-[440px]">
          <div className="@container h-full"><div className="flex h-full flex-col gap-6 p-5 sm:min-h-[440px] sm:p-7">
            <div className="flex flex-1 flex-col gap-6 sm:flex-row sm:justify-between">
              <div className="min-w-0 flex-1 sm:pt-1 sm:pl-2">
                <div className="flex items-center gap-3 sm:gap-4">
                  <p className="text-[15px] font-semibold whitespace-nowrap text-white max-sm:mr-auto"><span className="sm:hidden">{now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span><span className="max-sm:hidden">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span></p>
                  <SkyMenu times={PHASES} time={phase} setTime={(id) => setPinned(id === phaseFor(realMin) ? null : (id as Phase))} skies={WEATHER} sky={weather.id} setSky={(id) => setWx(WEATHER.findIndex((w) => w.id === id))}>
                    <SkyIcon className="h-3.5 w-3.5" />
                    <LiveClock baseMin={realMin} />
                  </SkyMenu>
                </div>
                <h1 className="mt-6 text-[50px] leading-[0.98] text-white sm:text-[clamp(44px,calc((100cqw-376px)/7.9),68px)]" style={{ textShadow: "0 2px 30px rgba(10,16,48,0.3)" }}>
                  <RiseText text={`${hello}, `} delay={0.1} />{" "}
                  <span className="italic">
                    <RiseText key={name} text={`${name}.`} delay={0.3} />
                  </span>
                </h1>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-4 max-w-[440px] text-[17px] leading-snug font-medium text-white">
                  <Ticker
                    lines={[
                      left ? `${left} ${left === 1 ? "thing" : "things"} still ahead today.` : "The plan is done. Anything else is a bonus.",
                      topLeft ? `${topLeft} top ${topLeft === 1 ? "task" : "tasks"} to go.` : "Add your tasks, then press Plan my day.",
                    ]}
                  />
                </motion.p>
              </div>
              <div className="shrink-0 self-center"><DayDial blocks={all} minutes={sceneMin} size={276} /></div>
            </div>
            <SayBar s={s} minutes={realMin}>
              <button onClick={onCloseDay} aria-label="Close the day" className="inline-flex h-[60px] w-[60px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#0b1030]/45 text-[15px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-[#0b1030]/65 sm:w-auto sm:px-6">
                <MoonStar className="h-[18px] w-[18px]" /><span className="max-sm:hidden">Close the day</span>
              </button>
            </SayBar>
          </div></div>
        </DayScene>
      </motion.div>
        ) },
        // The day itself: everything with a time, and the tasks still waiting for one
        { id: "timeline", name: "Day timeline", node: <DayBoard s={s} minutes={realMin} /> },
        { id: "tasks", name: "Tasks", half: true, node: <TasksCard s={s} /> },
        { id: "focus", name: "Focus timer", half: true, node: <FocusCard s={s} /> },
        ...(s.habits.length > 0 ? [{ id: "habitboard", name: "Habit board", node: <HabitBoard s={s} day={day} half /> }] : []),
      ]} />
    </div>
  );
}

/** The name that slides out beside a menu icon. The button needs "group relative". */
function RailTip({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden className="pointer-events-none absolute top-1/2 left-[54px] z-20 -translate-x-1 -translate-y-1/2 rounded-lg bg-[var(--dl-solid)] px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

export default function Planner() {
  const dark = useTheme() === "dark";
  const s = useDay();
  const now = useClock();
  const settings = settingsStore.use();
  const cal = calendarStore.use();
  const sync = useSyncExternalStore(syncStore.subscribe, syncStore.get, syncStore.get);
  const [view, setViewState] = useState<View>("today");

  // The page lives in the URL hash so refresh and back work.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as View;
      setViewState(NAV.some((n) => n.id === h) ? h : "today");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const setView = (v: View) => {
    if (window.location.hash.slice(1) !== v) window.location.hash = v;
    setViewState(v);
    document.querySelector("main")?.scrollTo({ top: 0 });
  };
  useEffect(() => startLinks(), []);
  const [notesOpen, setNotesOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  // The notes column on wide screens can be hidden; the choice is remembered.
  const [notesShown, setNotesShown] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("pro_notes_shown") === "0") setNotesShown(false);
  }, []);
  const showNotes = (v: boolean) => {
    setNotesShown(v);
    localStorage.setItem("pro_notes_shown", v ? "1" : "0");
  };
  const [closeOpen, setCloseOpen] = useState(false);

  if (!s || !now || !settings || !cal) {
    return (
      <div className="flex h-full items-center justify-center gap-1.5">
        <span className="dl-dot" />
        <span className="dl-dot" style={{ animationDelay: "0.15s" }} />
        <span className="dl-dot" style={{ animationDelay: "0.3s" }} />
      </div>
    );
  }

  const minutes = now.getHours() * 60 + now.getMinutes();
  const day = (now.getDay() + 6) % 7;
  const name = settings.name.trim() || "there";
  const all = [...s.blocks, ...eventsToday(cal.events, now)].sort((a, b) => a.start - b.start);

  const commands: Command[] = [
    ...NAV.map((n) => ({ id: `go-${n.id}`, label: n.label, group: "Go to" as const, Icon: n.Icon, run: () => setView(n.id) })),
    { id: "do-add", label: "Quick add anything", hint: "N", group: "Do" as const, Icon: Plus, run: () => quickCapture.open() },
    { id: "do-theme", label: dark ? "Light mode" : "Dark mode", prefixes: ["dark mode", "light mode"], group: "Do" as const, Icon: dark ? Sun : Moon, run: toggleTheme },
    { id: "close", label: "Close the day", group: "Do" as const, Icon: MoonStar, run: () => setCloseOpen(true) },
  ];
  const stats: DayStat[] = [
    { label: "Tasks ticked", value: s.tasks.filter((t) => t.done).length, of: s.tasks.length, color: "#7c5cff" },
    { label: "Focus sessions", value: s.focus.done, of: s.focus.goal, color: "#0e9f6e" },
    { label: "Blocks done", value: all.filter((b) => b.end <= minutes).length, of: all.length, color: "#3451e8" },
  ];

  const quickAdd = () => quickCapture.open();
  const ctx = { now: minutes, name, view, open: (v: string) => { setView(v as View); setNotesOpen(false); } };

  return (
    <div className="flex h-full">
      {/* Floating icon rail */}
      <aside className="relative z-30 hidden shrink-0 py-4 pl-4 md:flex">
        <div className="flex w-[68px] flex-col items-center gap-1.5 rounded-[26px] py-4" style={{ background: "var(--dl-surface)", boxShadow: "var(--dl-shadow)" }}>
          <button
            onClick={quickAdd}
            aria-label="Quick add"
            className="group group/plus relative mb-3 flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md transition-transform hover:scale-110"
            style={{ background: "var(--dl-primary)" }}
          >
            <Plus className="h-5 w-5 transition-transform duration-300 group-hover/plus:rotate-90" strokeWidth={2.5} />
            <RailTip>Quick add (N)</RailTip>
          </button>
          <button
            onClick={() => setCmdOpen(true)}
            aria-label="Search and commands"
            className="group relative mb-2 flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--dl-ink-3)] transition-colors hover:bg-[var(--dl-surface-2)] hover:text-[var(--dl-primary)]"
          >
            <Search className="dl-hop-icon h-[19px] w-[19px]" />
            <RailTip>Search and commands (⌘K)</RailTip>
          </button>
          {NAV.map(({ id, label, Icon }) => {
            const on = view === id;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                aria-label={label}
                className="group relative flex h-11 w-11 items-center justify-center rounded-2xl transition-colors"
                style={{ color: on ? "var(--dl-primary)" : "var(--dl-ink-3)" }}
              >
                {on && <motion.span layoutId="dl-nav-pill" className="absolute inset-0 rounded-2xl" style={{ background: "var(--dl-primary-soft)" }} transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <Icon className="dl-hop-icon relative h-[19px] w-[19px]" />
                <RailTip>{label}</RailTip>
              </button>
            );
          })}
          <div className="flex-1" />
          <button onClick={toggleTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className="group relative flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--dl-ink-3)] hover:bg-[var(--dl-surface-2)]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={dark ? "sun" : "moon"} initial={{ rotate: -90, scale: 0.3, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.3, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
                {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </motion.span>
            </AnimatePresence>
            <RailTip>{dark ? "Light mode" : "Dark mode"}</RailTip>
          </button>
          {sync !== "local" && (
            <span className="group relative mt-1 flex h-6 w-11 items-center justify-center" aria-label={sync === "on" ? "Saved online" : sync === "error" ? "Not saved online" : "Connecting"}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: sync === "on" ? "var(--dl-mint)" : sync === "error" ? "var(--dl-coral)" : "var(--dl-amber)" }} />
              <RailTip>{sync === "on" ? "Saved online" : sync === "error" ? "Not saved online" : "Connecting…"}</RailTip>
            </span>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="dl-scroll relative min-w-0 flex-1 overflow-y-auto pb-24 md:pb-10">
        <div className="mx-auto max-w-[1180px] px-3 pt-3 sm:px-6 sm:pt-4">
          {sync === "error" && <p role="alert" className="dl-card mb-3 p-3 text-[13px] font-semibold">Changes are not being saved online. Copy a backup in Settings.</p>}
          {view === "today" && <Today name={name} s={s} all={all} now={now} onCloseDay={() => setCloseOpen(true)} />}
          {view === "calendar" && <Calendar />}
          {view === "year" && <Year />}
          {view === "plans" && <Plans />}
          {view === "settings" && <Settings />}
        </div>
      </main>

      {/* Assistant and notes: a column on wide screens (can be hidden), a drawer below that */}
      <AnimatePresence initial={false}>
        {notesShown && (
          <motion.aside
            key="notes"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 370, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            className="hidden shrink-0 overflow-hidden xl:flex"
          >
            <div className="flex w-[370px] shrink-0 py-4 pr-4">
              <div className="flex w-full overflow-hidden rounded-[26px]" style={{ background: "var(--dl-surface)", boxShadow: "var(--dl-shadow)" }}>
                <SidePanel s={s} ctx={ctx} onClose={() => showNotes(false)} />
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <button
        onClick={() => (window.matchMedia("(min-width: 1280px)").matches ? showNotes(true) : setNotesOpen(true))}
        className={`dl-btn dl-btn-ai fixed right-4 bottom-20 z-10 h-12 rounded-full px-5 shadow-lg max-md:w-12 max-md:px-0 md:bottom-6 ${notesShown ? "xl:hidden" : ""}`}
      >
        <Sparkles className="h-4 w-4 max-md:h-5 max-md:w-5" /><span className="max-md:sr-only">Assistant</span>
      </button>

      {notesOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30 xl:hidden" onClick={() => setNotesOpen(false)}>
          <div className="dl-in relative flex h-full w-full max-w-[420px] bg-white" onClick={(e) => e.stopPropagation()}>
            <SidePanel drawer s={s} ctx={ctx} onClose={() => setNotesOpen(false)} />
          </div>
        </div>
      )}

      <QuickCapture />
      <button onClick={quickAdd} aria-label="Quick add" className={`fixed right-4 bottom-[136px] z-10 flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg md:hidden`} style={{ background: "var(--dl-primary)" }}>
        <Plus className="h-5 w-5" strokeWidth={2.5} />
      </button>
      <CommandBar open={cmdOpen} setOpen={setCmdOpen} commands={commands} />
      <CloseDay open={closeOpen} onClose={() => setCloseOpen(false)} name={name} startMin={minutes} blocks={all} stats={stats} />

      {/* Bottom bar on phones */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" style={{ borderColor: "var(--dl-line)" }}>
        {NAV.map(({ id, label, Icon }) => {
          const on = view === id;
          return (
            <button key={id} onClick={() => setView(id)} className="flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight" style={{ color: on ? "var(--dl-primary)" : "var(--dl-ink-3)" }}>
              <Icon className="h-5 w-5" />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

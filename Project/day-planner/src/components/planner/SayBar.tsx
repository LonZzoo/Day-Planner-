"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Mic, Square } from "lucide-react";
import { addSaid, readSay } from "./plan-day";
import { canHear, useEar } from "./ear";
import { wait } from "./flight";
import { TONE, type DayState } from "./store";

/** Shown in the empty bar, one after the other. */
const EXAMPLES = ["Gym at 6pm, buy milk", "Call mum after lunch", "Client meeting tomorrow at 11", "Study German at 9pm"];

/** Say or type a few things at once. Each one shows where it will go before you add it. */
export default function SayBar({ s, minutes, children }: { s: DayState; minutes: number; children?: React.ReactNode }) {
  const [text, setText] = useState("");
  const [eg, setEg] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { on, help, setHelp, toggle, stop } = useEar(setText, () => input.current?.focus());
  const items = readSay(text, s, minutes);

  useEffect(() => {
    const t = setInterval(() => setEg((n) => (n + 1) % EXAMPLES.length), 4200);
    return () => clearInterval(t);
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!items.length) return;
    stop();
    const board = document.getElementById("dl-board")!, main = document.querySelector("main")!;
    // Bring the day into view first, so you see everything land.
    const r = board.getBoundingClientRect(), under = r.bottom - innerHeight;
    if (under > 0) { main.scrollBy({ top: Math.min(under + 16, r.top - 150), behavior: "smooth" }); await wait(420); }
    const boxes = Object.fromEntries(items.map((x) => [x.id, document.querySelector(`[data-say="${x.id}"]`)!.getBoundingClientRect()]));
    setText("");
    await addSaid(items, minutes, boxes);
  };

  return (
    <div className="w-full">
      <div className="flex gap-2.5">
      <form onSubmit={add} className="flex h-[60px] min-w-0 flex-1 items-center rounded-full bg-white pr-2 pl-6 shadow-[0_18px_40px_-18px_rgba(10,16,48,.7)]">
        <div className="relative h-full min-w-0 flex-1">
          {!text && (
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={on ? "on" : eg} aria-hidden initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35 }} className="pointer-events-none absolute inset-0 flex items-center truncate text-[16px] text-[var(--dl-ink-2)]">{on ? "Listening…" : EXAMPLES[eg]}</motion.span>
            </AnimatePresence>
          )}
          <input ref={input} value={text} onChange={(e) => { setText(e.target.value); setHelp(""); }} aria-label="Say or type what you need to do" className="relative h-full w-full bg-transparent text-[16px] font-medium text-[var(--dl-ink)] outline-none" />
        </div>
        {canHear() && <button type="button" onClick={toggle} aria-label={on ? "Stop listening" : "Say it"} aria-pressed={on} className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${on ? "bg-[var(--dl-coral)] text-white" : "text-[var(--dl-ink-2)] hover:bg-[var(--dl-surface-2)]"}`}>
          {on && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--dl-coral)] opacity-40" />}
          {on ? <Square className="relative h-4 w-4" fill="currentColor" /> : <Mic className="h-5 w-5" />}
        </button>}
        <AnimatePresence initial={false}>
          {items.length > 0 && <motion.button key="add" aria-label="Add to my day" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.1 } }} className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--dl-primary)] text-white"><ArrowUp className="h-5 w-5" /></motion.button>}
        </AnimatePresence>
      </form>
      {children}
      </div>
      {/* Under the bar: where each thing will go */}
      <div className="flex flex-wrap items-center gap-1.5 [&:not(:empty)]:mt-3">
        <AnimatePresence mode="popLayout">
          {items.map((x) => (
            <motion.span key={x.id} layout data-say={x.id} initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="flex h-[34px] max-w-full items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-white" style={{ background: TONE[x.tone].bg }}>
              <span className="truncate">{x.title}</span><span className="truncate font-medium text-white/90">{x.label}</span>
            </motion.span>
          ))}
        </AnimatePresence>
        {!items.length && help && <p className="text-[14px] font-semibold text-white" role="status">{help}</p>}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Clock3, X } from "lucide-react";
import { TONE, fmt, uid, update, type DayState } from "./store";
import { burst } from "./motion";
import { calendarStore } from "./data/calendar";
import { eventsToday } from "./plan-day";

/** What's next, and a notepad for the day. */
export default function NotesPanel({ s, minutes }: { s: DayState; minutes: number }) {
  const [text, setText] = useState("");
  const cal = calendarStore.use() ?? calendarStore.get();
  const d = new Date();
  const after = new Date(d);
  after.setDate(d.getDate() + 1);
  const tomorrow = eventsToday(cal.events, after).sort((a, b) => a.start - b.start).map((b) => ({ at: fmt(b.start), title: b.title, tone: b.tone }));
  const next = [...s.blocks, ...eventsToday(cal.events, d)].filter((b) => b.end > minutes).sort((a, b) => a.start - b.start).slice(0, 3);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    update((st) => ({ ...st, notes: [...st.notes, { id: uid(), text: text.trim(), at: fmt(minutes) }] }));
    setText("");
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div className="dl-scroll flex-1 overflow-y-auto px-4 pt-6 pb-4">
        <h2 className="text-[28px] leading-[1.1]">
          Coming up <span className="italic">next.</span>
        </h2>
        <div className="mt-4 space-y-2">
          {next.map((b, i) => {
            const live = b.start <= minutes;
            const inMin = b.start - minutes;
            return (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.08 }}
                className="flex items-center gap-3 rounded-2xl p-3"
                style={{ background: i === 0 ? TONE[b.tone].soft : "var(--dl-surface-2)" }}
              >
                <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: TONE[b.tone].bg }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{b.title}</p>
                  <p className="text-[12px] text-[var(--dl-ink-3)]">
                    {fmt(b.start)}–{fmt(b.end)}
                    {b.where ? ` · ${b.where}` : ""}
                  </p>
                </div>
                <span className="dl-chip shrink-0" style={{ background: "var(--dl-surface)", color: live ? "var(--dl-coral)" : "var(--dl-ink-2)" }}>
                  <Clock3 className="h-3 w-3" />
                  {live ? "Now" : inMin >= 60 ? `${Math.floor(inMin / 60)}h ${inMin % 60}m` : `${inMin}m`}
                </span>
              </motion.div>
            );
          })}
          {next.length === 0 && <p className="text-[13px] text-[var(--dl-ink-3)]">Nothing left today. Rest well.</p>}
        </div>

        <p className="dl-eyebrow mt-7 mb-2">Notes</p>
        <div className="dl-lined rounded-2xl border px-3 py-1" style={{ borderColor: "var(--dl-line)" }}>
          <AnimatePresence initial={false}>
            {s.notes.map((n) => (
              <motion.div
                key={n.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="group flex items-start gap-2 border-b py-2.5 last:border-b-0"
                style={{ borderColor: "var(--dl-line)" }}
              >
                <span className="mt-[1px] shrink-0 text-[11px] font-semibold text-[var(--dl-ink-3)] tabular-nums">{n.at}</span>
                <p className="min-w-0 flex-1 text-[13.5px] leading-snug">{n.text}</p>
                <button
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--dl-ink-3)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--dl-coral-soft)] hover:text-[var(--dl-coral)]"
                  onClick={() => update((st) => ({ ...st, notes: st.notes.filter((x) => x.id !== n.id) }))}
                  aria-label="Delete note"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {s.notes.length === 0 && <p className="py-3 text-[13px] text-[var(--dl-ink-3)]">Empty page. Jot the first thought.</p>}
        </div>


        <p className="dl-eyebrow mt-7 mb-2">Tomorrow</p>
        <div className="space-y-1.5">
          {tomorrow.map((t, i) => (
            <motion.div
              key={t.title}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + i * 0.06 }}
              whileHover={{ x: -3 }}
              className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-[var(--dl-surface-2)]"
            >
              <span className="w-10 shrink-0 text-[11.5px] font-semibold text-[var(--dl-ink-3)] tabular-nums">{t.at}</span>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[t.tone].bg }} />
              <span className="min-w-0 flex-1 truncate text-[13px]">{t.title}</span>
            </motion.div>
          ))}
        </div>
      </div>

      <form onSubmit={add} className="p-3">
        <div className="flex items-center gap-2 rounded-full border bg-white py-1 pr-1 pl-4" style={{ borderColor: "var(--dl-line)" }}>
          <input
            className="h-9 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--dl-ink-3)]"
            placeholder="Jot a note…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="New note"
          />
          <button
            className="flex h-9 w-9 items-center justify-center rounded-full text-white transition-opacity disabled:opacity-40"
            style={{ background: "var(--dl-ai)" }}
            disabled={!text.trim()}
            aria-label="Save note"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (text.trim()) burst(r.left + r.width / 2, r.top, { count: 8 });
            }}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

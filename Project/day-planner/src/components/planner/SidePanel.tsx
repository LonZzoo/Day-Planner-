"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, BookOpen, Check, Mic, NotebookPen, PanelRightClose, Plane, Receipt, RotateCcw, Square, Star, Timer, Undo2, Wand2, X, type LucideIcon } from "lucide-react";
import NotesPanel from "./NotesPanel";
import { answer, brief, type Act, type Ctx, type Offer, type Reply } from "./assist";
import { wait } from "./flight";
import { canHear, useEar } from "./ear";
import { TONE, type DayState } from "./store";

// ── The chat, kept outside the panel so it survives closing it ──────────

type Msg = { id: number; me?: boolean; reply: Reply; used?: boolean; undone?: boolean };
let chat: { list: Msg[]; busy: boolean } = { list: [], busy: false }, count = 0;
const NONE = chat, subs = new Set<() => void>();
const set = (x: Partial<typeof chat>) => { chat = { ...chat, ...x }; subs.forEach((f) => f()); };
const patch = (id: number, x: Partial<Msg>) => set({ list: chat.list.map((m) => (m.id === id ? { ...m, ...x } : m)) });
const push = (reply: Reply, me?: boolean) => set({ list: [...chat.list, { id: ++count, me, reply }] });

async function reply(work: () => Reply | Promise<Reply>) {
  set({ busy: true });
  try {
    const [r] = await Promise.all([work(), wait(550)]);
    push(r);
  } catch {
    push({ text: "That didn't work. Try again." });
  }
  set({ busy: false });
}
function undo(m: Msg) { m.reply.undo?.(); patch(m.id, { undone: true }); }
function ask(text: string, ctx: Ctx) {
  if (!text.trim() || chat.busy) return;
  push({ text: text.trim() }, true);
  const last = [...chat.list].reverse().find((m) => !m.me), said = text.trim().toLowerCase().replace(/[.!]+$/, "");
  const go = last && !last.used ? last.reply.acts?.find((a) => a.run) : undefined;
  if (go && /^(yes|yes please|ok|okay|sure|do it|add it|add them|go ahead)$/.test(said)) { patch(last!.id, { used: true }); return void reply(go.run!); }
  if (/^undo( that)?$/.test(said)) {
    const m = [...chat.list].reverse().find((x) => x.reply.undo && !x.undone);
    return void reply(() => { if (!m) return { text: "There's nothing to undo." }; undo(m); return { text: "Undone." }; });
  }
  void reply(() => answer(text, ctx));
}

// ── Pieces ──────────────────────────────────────────────────────────────

const ICON: Record<Offer["icon"], LucideIcon> = { plan: Wand2, bill: Receipt, next: Timer, star: Star, study: BookOpen, trip: Plane };

const Orb = ({ size, busy }: { size: number; busy?: boolean }) => <span aria-hidden className={`dl-orb ${busy ? "is-busy" : ""}`} style={{ width: size, height: size }}><i /><i /><i /></span>;

function Answer({ m, ctx, latest, last }: { m: Msg; ctx: Ctx; latest: boolean; last: boolean }) {
  // Only the newest change can be undone, so an old Undo never wipes later ones.
  const r = m.reply, back = r.undo && (last || m.undone);
  const act = (a: Act) => { if (a.go) ctx.open(a.go); else if (a.ask) ask(a.ask, ctx); else if (a.run && !chat.busy) { patch(m.id, { used: true }); void reply(a.run); } };
  const acts = (r.acts ?? []).filter((a) => (a.run ? !m.used && !m.undone : a.go ? true : latest));
  return (
    <div className="flex flex-col items-start gap-2.5">
      <p className="text-[15px] leading-[1.5] text-[var(--dl-ink)]">
        {r.text.split(" ").map((w, i) => <span key={i} className="dl-word" style={{ animationDelay: `${Math.min(i, 30) * 28}ms` }}>{w} </span>)}
      </p>
      {r.bar && <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--dl-surface-2)]"><motion.div className="h-full rounded-full" style={{ background: TONE[r.bar.tone].bg }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, (r.bar.value / Math.max(1, r.bar.of)) * 100))}%` }} transition={{ delay: 0.25, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} /></div>}
      {!!r.lines?.length && (
        <ul className="w-full rounded-[18px] bg-[var(--dl-surface-2)] px-3.5 py-1.5">
          {r.lines.map((l, i) => (
            <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.05 }} className="flex items-center gap-3 py-2">
              <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: TONE[l.tone].bg, opacity: l.done ? 0.4 : 1 }} />
              <span className={`min-w-0 flex-1 text-[14px] leading-snug font-medium ${l.done ? "text-[var(--dl-ink-3)]" : ""}`}>{l.text}{l.sub && <span className="block text-[12.5px] font-normal text-[var(--dl-ink-3)]">{l.sub}</span>}</span>
              {l.time && <span className="shrink-0 text-[13px] font-semibold text-[var(--dl-ink-2)] tabular-nums">{l.time}</span>}
              {l.done && <Check aria-label="Done" className="h-4 w-4 shrink-0 text-[var(--dl-mint)]" />}
            </motion.li>
          ))}
        </ul>
      )}
      {(acts.length > 0 || back) && (
        <div className="flex flex-wrap gap-2">
          {acts.map((a) => <button key={a.label} onClick={() => act(a)} className={`h-10 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${a.run ? "bg-[var(--dl-primary)] text-white hover:bg-[var(--dl-primary-2)]" : "bg-[var(--dl-primary-soft)] text-[var(--dl-primary)] hover:bg-[var(--dl-surface-2)]"}`}>{a.label}</button>)}
          {back && <button disabled={m.undone} onClick={() => undo(m)} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-[var(--dl-ink-2)] enabled:hover:bg-[var(--dl-surface-2)]">{m.undone ? <Check className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}{m.undone ? "Undone" : "Undo"}</button>}
        </div>
      )}
    </div>
  );
}

function Assistant({ ctx }: { ctx: Ctx }) {
  const { list, busy } = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => chat, () => NONE);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const ear = useEar(setText, () => input.current?.focus());
  const newest = [...list].reverse().find((m) => m.reply.undo && !m.undone)?.id;
  const { line, offers } = brief(ctx), hello = ctx.now < 720 ? "Morning" : ctx.now < 1080 ? "Afternoon" : "Evening";
  useEffect(() => {
    const el = box.current;
    if (el && list.length) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [list.length, busy]);
  const send = (e: React.FormEvent) => { e.preventDefault(); if (busy || !text.trim()) return; ear.stop(); ask(text, ctx); setText(""); };

  return (
    <>
      <div ref={box} className="dl-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5 pb-4">
        {list.length === 0 ? (
          <div className="my-auto">
            <Orb size={84} />
            <h2 className="mt-6 text-[34px] leading-[1.05]">{hello}, {ctx.name}.</h2>
            <p className="mt-2 text-[15px] leading-normal text-[var(--dl-ink-2)]">{line}</p>
            <ul className="mt-6 space-y-2">
              {offers.map((o, i) => {
                const Icon = ICON[o.icon];
                return (
                  <motion.li key={o.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
                    <button onClick={() => ask(o.ask, ctx)} className="group flex w-full items-center gap-3 rounded-[18px] bg-[var(--dl-surface-2)] p-2.5 pr-4 text-left transition-colors hover:bg-[var(--dl-primary-soft)]">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] text-white transition-transform group-hover:scale-105" style={{ background: TONE[o.tone].bg }}><Icon className="h-[19px] w-[19px]" /></span>
                      <span className="min-w-0"><span className="block text-[14.5px] font-semibold">{o.title}</span><span className="block truncate text-[13px] text-[var(--dl-ink-3)]">{o.sub}</span></span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div role="log" aria-label="Chat" className="mt-auto space-y-5">
            {list.map((m) => (
              <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                {m.me ? <p className="ml-auto w-fit max-w-[85%] rounded-[18px] rounded-br-[6px] bg-[var(--dl-primary)] px-4 py-2.5 text-[15px] leading-snug text-white">{m.reply.text}</p> : <Answer m={m} ctx={ctx} latest={m === list[list.length - 1]} last={m.id === newest} />}
              </motion.div>
            ))}
            {busy && <div role="status" aria-label="Working on it"><Orb size={30} busy /></div>}
          </div>
        )}
      </div>
      <form onSubmit={send} className="p-3">
        <AnimatePresence>{ear.help && <motion.p role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-3 pb-2 text-[13px] font-medium text-[var(--dl-ink-2)]">{ear.help}</motion.p>}</AnimatePresence>
        <div className="flex h-[54px] items-center gap-1 rounded-[20px] border border-[var(--dl-line)] bg-[var(--dl-surface)] px-1.5 transition-colors focus-within:border-[var(--dl-primary)]">
          {canHear() && <button type="button" onClick={ear.toggle} aria-label={ear.on ? "Stop listening" : "Speak"} aria-pressed={ear.on} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-[var(--dl-ink-2)] hover:bg-[var(--dl-surface-2)]" style={ear.on ? { background: "var(--dl-coral)", color: "#fff" } : undefined}>{ear.on ? <Square className="h-4 w-4" fill="currentColor" /> : <Mic className="h-[18px] w-[18px]" />}</button>}
          <input ref={input} value={text} onChange={(e) => { setText(e.target.value); ear.setHelp(""); }} aria-label="Ask the assistant" placeholder={ear.on ? "Listening…" : "Move lunch to 2pm"} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[var(--dl-ink-3)]" />
          <button aria-label="Send" disabled={!text.trim() || busy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--dl-primary)] text-white transition-opacity disabled:opacity-30"><ArrowUp className="h-[18px] w-[18px]" /></button>
        </div>
      </form>
    </>
  );
}

// ── The right-hand panel: the assistant or your notes ───────────────────

const KEY = "pro_side";
export default function SidePanel({ s, ctx, onClose, drawer }: { s: DayState; ctx: Ctx; onClose: () => void; drawer?: boolean }) {
  const [tab, setTab] = useState<"ask" | "notes">(() => (typeof window !== "undefined" && localStorage.getItem(KEY) === "notes" ? "notes" : "ask"));
  const pick = (t: "ask" | "notes") => { setTab(t); localStorage.setItem(KEY, t); };
  const talking = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => chat.list.length > 0, () => false);
  const icon = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--dl-ink-3)] transition-colors hover:bg-[var(--dl-surface-2)] hover:text-[var(--dl-primary)]";
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center gap-1 px-3 pt-3 pb-1">
        <div className="mr-auto flex rounded-full bg-[var(--dl-surface-2)] p-1">
          {([["ask", "Assistant"], ["notes", "Notes"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => pick(id)} aria-pressed={tab === id} className={`relative flex h-9 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors ${tab === id ? "text-[var(--dl-ink)]" : "text-[var(--dl-ink-3)]"}`}>
              {tab === id && <motion.span layoutId={drawer ? "side-d" : "side-c"} className="absolute inset-0 rounded-full bg-[var(--dl-surface)] shadow-[0_2px_8px_rgba(14,21,48,.12)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative flex items-center gap-2">{id === "ask" ? <Orb size={16} /> : <NotebookPen className="h-[15px] w-[15px]" />}{label}</span>
            </button>
          ))}
        </div>
        {tab === "ask" && talking && <button onClick={() => !chat.busy && set({ list: [] })} aria-label="New chat" title="New chat" className={icon}><RotateCcw className="h-4 w-4" /></button>}
        <button onClick={onClose} aria-label="Close panel" title="Close panel" className={icon}>{drawer ? <X className="h-[18px] w-[18px]" /> : <PanelRightClose className="h-[18px] w-[18px]" />}</button>
      </div>
      {tab === "ask" ? <Assistant ctx={{ ...ctx, cover: drawer }} /> : <NotesPanel s={s} minutes={ctx.now} />}
    </div>
  );
}

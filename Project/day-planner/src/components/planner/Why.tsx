"use client";

import { useEffect, useState } from "react";
import { Plus, Shuffle, Sparkles } from "lucide-react";
import { registerStore } from "./kv";
import { uid } from "./store";
import { Panel, PanelHead } from "./ui";
import { Remove } from "./pages/kit";

/** Your own reminders, quotes and motivating words. One is shown at random each time the app is opened. */
export const quoteStore = registerStore<{ items: { id: string; text: string }[] }>("pro_quotes_v1", { items: [] });

// Kept while the app stays open, so changing pages does not swap the line.
let shown = "";

/** A random line that is not the one seen last time on this device. */
function pick(ids: string[]) {
  let last = shown;
  try { last ||= localStorage.getItem("pro_quote_last") ?? ""; } catch { /* blocked */ }
  const pool = ids.length > 1 ? ids.filter((id) => id !== last) : ids;
  const id = pool[Math.floor(Math.random() * pool.length)] ?? "";
  try { localStorage.setItem("pro_quote_last", id); } catch { /* blocked */ }
  return id;
}

export default function Why() {
  const { items } = quoteStore.use() ?? quoteStore.get();
  const [, redraw] = useState(0);
  const [text, setText] = useState(""), [open, setOpen] = useState(false);
  const ids = items.map((q) => q.id);
  if (ids.length && !ids.includes(shown)) shown = pick(ids);
  const current = items.find((q) => q.id === shown);
  const next = () => { const all = quoteStore.get().items.map((q) => q.id); if (all.length) shown = pick(all); redraw((n) => n + 1); };

  // Coming back to the app counts as opening it again.
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") next(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const id = uid();
    quoteStore.update((s) => ({ items: [...s.items, { id, text: text.trim() }] }));
    shown = id;
    setText("");
  };

  return (
    <Panel>
      <PanelHead icon={Sparkles} tone="sun" title="Why I started" sub="Your own words"
        right={items.length > 1 ? <button onClick={next} aria-label="Show another" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--dl-surface-2)]"><Shuffle className="h-4 w-4" /></button> : undefined} />
      {current
        ? <p data-quote dir="auto" className="dl-display text-[28px] leading-tight break-words whitespace-pre-line sm:text-[32px]">{current.text}</p>
        : <p className="text-[13.5px] text-[var(--dl-ink-3)]">Write the reason you started. It will greet you here.</p>}

      {(open || !items.length) && (
        <>
          <form onSubmit={add} className="mt-3 flex gap-2">
            <textarea dir="auto" rows={2} className="dl-input min-w-0 flex-1 py-2" placeholder="A reminder, a quote, a few strong words" aria-label="New reminder" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!text.trim()}><Plus className="h-4 w-4" />Add</button>
          </form>
          <div className="mt-2 divide-y divide-[var(--dl-line)]">
            {items.map((q) => (
              <div key={q.id} className="flex items-center gap-2 py-1.5">
                <span dir="auto" className={`min-w-0 flex-1 text-[13.5px] break-words`}>{q.text}</span>
                <Remove label={`Delete ${q.text}`} onConfirm={() => quoteStore.update((s) => ({ items: s.items.filter((x) => x.id !== q.id) }))} />
              </div>
            ))}
          </div>
        </>
      )}
      {items.length > 0 && <button className="mt-3 text-[12.5px] font-semibold text-[var(--dl-primary)]" onClick={() => setOpen(!open)}>{open ? "Close" : `Add or edit (${items.length})`}</button>}
    </Panel>
  );
}

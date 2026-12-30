"use client";

import { useState } from "react";
import { StickyNote } from "lucide-react";
import { registerStore } from "./kv";
import { TONE, uid, type Tone } from "./store";
import { Panel, PanelHead } from "./ui";
import { Remove } from "./pages/kit";

/** A few main notes to keep thinking about, as a grid. */
export const noteStore = registerStore<{ items: { id: string; text: string; tone: Tone }[] }>("pro_mainnotes_v1", { items: [] });

const TONES: Tone[] = ["sun", "sky", "pink", "green", "violet"];

export default function MainNotes() {
  const { items } = noteStore.use() ?? noteStore.get();
  const [text, setText] = useState("");

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    noteStore.update((s) => ({ items: [...s.items, { id: uid(), text: text.trim(), tone: TONES[s.items.length % TONES.length] }] }));
    setText("");
  };
  const change = (id: string, value: string) => noteStore.update((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, text: value } : n)) }));

  return (
    <Panel>
      <PanelHead icon={StickyNote} tone="sun" title="Notes" sub="Main things to think about" />
      <form onSubmit={add} className="flex gap-2">
        <input dir="auto" className="dl-input h-10 min-w-0 flex-1" placeholder="A thought worth keeping" aria-label="New main note" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="dl-btn dl-btn-primary h-10" disabled={!text.trim()}>Add</button>
      </form>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {items.map((n) => (
          <div key={n.id} data-note className="flex min-w-0 flex-col rounded-2xl p-2.5" style={{ background: TONE[n.tone].soft }}>
            <textarea dir="auto" aria-label="Note text" rows={3} value={n.text} onChange={(e) => change(n.id, e.target.value)}
              className="w-full flex-1 resize-none bg-transparent text-[13.5px] leading-snug font-medium outline-none [field-sizing:content]" />
            <div className="flex justify-end">
              <Remove label={`Delete note ${n.text.slice(0, 30)}`} onConfirm={() => noteStore.update((s) => ({ items: s.items.filter((x) => x.id !== n.id) }))} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

"use client";

import { useState } from "react";
import { Reorder } from "framer-motion";
import { GripVertical, Move } from "lucide-react";
import { registerStore } from "./kv";

/** The boxes of Today, in your order. "Move boxes" turns them into small tiles you can drag. */
export const layoutStore = registerStore<{ order: string[] }>("pro_layout_v1", { order: [] });

export interface Box { id: string; name: string; half?: boolean; node: React.ReactNode }

export default function Board({ boxes }: { boxes: Box[] }) {
  const { order } = layoutStore.use() ?? layoutStore.get();
  const [moving, setMoving] = useState(false);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  // Saved order first; boxes added later go to the end.
  const ids = [...order.filter((id) => byId.has(id)), ...boxes.filter((b) => !order.includes(b.id)).map((b) => b.id)];
  const save = (next: string[]) => layoutStore.update(() => ({ order: next }));

  // Two half boxes in a row share a line on wide screens; a half box on its own takes the whole line.
  const wide = new Set<string>();
  for (let i = 0; i < ids.length; i++) {
    if (byId.get(ids[i])!.half && byId.get(ids[i + 1] ?? "")?.half) i++;
    else wide.add(ids[i]);
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        {moving && order.length > 0 && <button className="dl-btn dl-btn-ghost h-9" onClick={() => save([])}>Reset order</button>}
        <button className={`dl-btn h-9 ${moving ? "dl-btn-primary" : "dl-btn-ghost"}`} aria-pressed={moving} onClick={() => setMoving(!moving)}>
          <Move className="h-4 w-4" />{moving ? "Done" : "Move boxes"}
        </button>
      </div>
      {moving ? (
        <>
          <p className="text-[13px] text-[var(--dl-ink-3)]">Drag a box up or down. Two boxes marked “half” that touch sit side by side on a wide screen.</p>
          <Reorder.Group axis="y" values={ids} onReorder={save} className="space-y-2">
            {ids.map((id) => (
              <Reorder.Item key={id} value={id} data-tile={id} whileDrag={{ scale: 1.04, boxShadow: "0 16px 36px rgba(20,28,70,0.22)" }}
                className="dl-card relative flex h-14 cursor-grab touch-none items-center gap-3 px-4 select-none active:cursor-grabbing">
                <GripVertical className="h-5 w-5 text-[var(--dl-ink-3)]" />
                <span className="flex-1 text-[15px] font-semibold">{byId.get(id)!.name}</span>
                {byId.get(id)!.half && <span className="rounded-full bg-[var(--dl-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--dl-ink-3)]">half</span>}
              </Reorder.Item>
            ))}
          </Reorder.Group>
        </>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {ids.map((id) => <div key={id} data-box={id} className={`min-w-0 ${wide.has(id) ? "lg:col-span-2" : ""}`}>{byId.get(id)!.node}</div>)}
        </div>
      )}
    </>
  );
}

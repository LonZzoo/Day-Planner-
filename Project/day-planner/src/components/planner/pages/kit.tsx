"use client";

/** Small pieces the Calendar, Plans and Settings pages share. */
import { useState } from "react";

export const field = "dl-input h-10 min-w-0";

export function PageHead({ title, sub, right }: { title: string; sub: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-2">
      <div className="min-w-0">
        <h1 className="dl-display text-[46px] leading-none">{title}</h1>
        <p className="mt-2 text-[14px] text-[var(--dl-ink-2)]">{sub}</p>
      </div>
      {right}
    </div>
  );
}

/** Delete asks twice: the first tap arms the button, the second removes. */
export function Remove({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" aria-label={label} onBlur={() => setArmed(false)} onClick={() => (armed ? onConfirm() : setArmed(true))}
      className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold"
      style={armed ? { background: "var(--dl-coral)", color: "#fff" } : { color: "var(--dl-ink-3)" }}>
      {armed ? "Confirm" : "Delete"}
    </button>
  );
}

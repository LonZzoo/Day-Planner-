"use client";

/** The pieces that shape a profile page: summary tiles, the side sheet they open, and a small menu. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, ChevronDown, X } from "lucide-react";

/** A side panel for editing. It fills the screen on a phone. */
export function Sheet({ open, label, width = 640, onClose, children }: { open: boolean; label: string; width?: number; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled),input,select,a[href]")], first = all[0], last = all[all.length - 1], now = document.activeElement;
      if (e.shiftKey ? now === first || now === box.current : now === last) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); before?.focus({ preventScroll: true }); };
  }, [open]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex justify-end bg-[#0e1530]/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} initial={{ x: 70, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 50, opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 34 }} onClick={(e) => e.stopPropagation()}
            className="dl-scroll relative h-full w-full overflow-y-auto bg-[var(--dl-surface)] text-[var(--dl-ink)] shadow-2xl outline-none sm:m-3 sm:h-[calc(100%-24px)] sm:rounded-[30px]" style={{ maxWidth: width }}>
            <button onClick={onClose} aria-label="Close" className="absolute top-5 right-5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--dl-surface-2)] sm:top-7 sm:right-7"><X className="h-[18px] w-[18px]" /></button>
            <div className="@container px-5 pt-7 pb-10 sm:px-9 sm:pt-9">{children}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
export function SheetHead({ title, sub, right }: { title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <h2 className="dl-display pr-14 text-[38px] leading-[1.02]">{title}</h2>
      {(sub || right) && <div className="mt-2 flex min-h-10 flex-wrap items-center justify-between gap-3"><p className="text-[14.5px] text-[var(--dl-ink-2)]">{sub}</p>{right}</div>}
    </div>
  );
}
export const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="mt-9"><h3 className="mb-3 text-[15.5px]" style={{ fontFamily: "inherit", fontWeight: 600 }}>{title}</h3>{children}</section>;

/** A card that sums something up. All of it opens the sheet; buttons inside need the class "tap". */
export function Tile({ title, open, onOpen, i = 0, className = "", style, children }: { title: string; open: string; onOpen: () => void; i?: number; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -40px" }} transition={{ type: "spring", stiffness: 130, damping: 20, delay: i * 0.07 }} className={`dl-sum group relative min-w-0 ${className}`}>
      <div className="dl-sum-in dl-card relative flex h-full flex-col overflow-hidden rounded-[28px] p-6" style={style}>
        <button onClick={onOpen} aria-label={open} className="absolute inset-0 z-[1] rounded-[28px]" />
        <div className="flex items-center justify-between text-[14.5px] font-semibold"><h3 style={{ fontFamily: "inherit", fontWeight: 600 }}>{title}</h3><ArrowUpRight className="h-[18px] w-[18px] opacity-55 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" /></div>
        {children}
      </div>
    </motion.section>
  );
}

type Item = { id: string; label: string; note?: string };
/** A button that opens a short list. */
export function Menu({ items, value, onPick, label, className, children, more, align = "left" }: { items: Item[]; value: string; onPick: (id: string) => void; label: string; className: string; children: React.ReactNode; more?: { label: string; run: () => void }; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false), key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", out); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", out); window.removeEventListener("keydown", key); };
  }, [open]);
  const row = "flex min-h-11 w-full items-center justify-between gap-6 rounded-[14px] px-3.5 text-left text-[14.5px] font-semibold whitespace-nowrap hover:bg-[var(--dl-surface-2)]";
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={label} className={className}>{children}<ChevronDown className={`h-[18px] w-[18px] shrink-0 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className={`absolute top-full z-40 mt-2 min-w-[210px] rounded-[20px] border bg-[var(--dl-surface)] p-1.5 text-[var(--dl-ink)] shadow-[0_24px_60px_-16px_rgba(14,21,48,.4)] ${align === "right" ? "right-0" : "left-0"}`} style={{ borderColor: "var(--dl-line)" }}>
            {items.map((x) => <button key={x.id} aria-current={x.id === value} onClick={() => { onPick(x.id); setOpen(false); }} className={row}><span>{x.label}{x.note && <span className="ml-2 font-medium text-[var(--dl-ink-2)]">{x.note}</span>}</span>{x.id === value && <Check className="h-4 w-4" strokeWidth={3} />}</button>)}
            {more && <button onClick={() => { more.run(); setOpen(false); }} className={`${row} text-[var(--dl-primary)]`}>{more.label}</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

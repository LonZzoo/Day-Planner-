import { flushSync } from "react-dom";

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const where = (id: string) => document.querySelector<HTMLElement>(`[data-chip="${id}"]`) ?? document.querySelector<HTMLElement>(`[data-block="${id}"]`) ?? document.querySelector<HTMLElement>(`[data-tasks~="${id}"]`);

/** Make a change, then let each item fly from where it was to where it is now. */
export function flight(change: () => void, ids: string[], start: Record<string, DOMRect | undefined> = {}) {
  const from = ids.map((id) => start[id] ?? where(id)?.getBoundingClientRect());
  flushSync(change);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Wait one frame so the new block is measured in its place.
  requestAnimationFrame(() => ids.forEach((id, i) => { const el = where(id), a = from[i]; if (el && a?.width) launch(el, a, i * 70); }));
}

function launch(el: HTMLElement, a: DOMRect, delay: number) {
  // offset sizes ignore the pop-in scale, so the landing spot is exact
  const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, bx = r.x + r.width / 2 - w / 2, by = r.y + r.height / 2 - h / 2;
  const g = document.createElement("div");
  g.className = "dl-fly";
  g.textContent = el.dataset.title ?? "";
  g.style.cssText = `width:${w}px;height:${h}px;background:${el.dataset.bg ?? ""}`;
  (document.querySelector(".dl") ?? document.body).append(g);
  const ax = a.x + a.width / 2 - w / 2, ay = a.y + a.height / 2 - h / 2, far = Math.hypot(bx - ax, by - ay), lift = Math.min(130, 26 + far * 0.16), lean = bx > ax ? 6 : -6;
  const frames = Array.from({ length: 13 }, (_, i) => {
    const k = i / 12, arc = Math.sin(k * Math.PI), sx = a.width / w + (1 - a.width / w) * k;
    return { transform: `translate(${ax + (bx - ax) * k}px, ${ay + (by - ay) * k - arc * lift}px) rotate(${arc * lean}deg) scale(${Math.min(1.1, Math.max(0.5, sx) + arc * 0.1)})` };
  });
  const duration = Math.min(880, 480 + far * 0.4);
  el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: duration + delay });
  g.animate(frames, { duration, delay, easing: "cubic-bezier(.45,.05,.25,1)", fill: "both" }).finished.then(() => g.remove(), () => g.remove());
}

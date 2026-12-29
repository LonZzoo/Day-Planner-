"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/**
 * Light and dark. The choice is saved in the browser and written to
 * <body data-theme="dark">; every colour then comes from the --dl-… values
 * in app/planner.css.
 */
export type Theme = "light" | "dark";

/** What a first-time visitor sees. "auto" follows their device. */
export const DEFAULT_THEME: Theme | "auto" = "light";

const KEY = "pro_theme";
const listeners = new Set<() => void>();
let theme: Theme | null = null;
let auto = false;

const pick = (t: Theme | "auto"): Theme => (t === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t);

/** Read the saved choice and paint it. Safe to call before React renders. */
export function initTheme(fallback: Theme | "auto" = DEFAULT_THEME): Theme {
  if (theme) return theme;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* storage blocked */
  }
  auto = saved === "auto";
  theme = saved === "dark" || saved === "light" ? saved : pick(auto ? "auto" : fallback);
  // "Auto" keeps following the device while the planner is open.
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => auto && apply(pick("auto"), "auto"));
  document.body.dataset.theme = theme;
  return theme;
}

function apply(next: Theme, save: Theme | "auto" = next) {
  auto = save === "auto";
  theme = next;
  document.body.dataset.theme = next;
  try {
    localStorage.setItem(KEY, save);
  } catch {
    /* still works for this visit */
  }
  listeners.forEach((l) => l());
}

/** Where the new look starts: the middle of the button that was used, or the top of the page. */
function origin(): [number, number] {
  // Safari does not focus a button when it is clicked, so look at the click first.
  const at = window.event?.type === "click" ? (window.event.target as Element | null) : null;
  const el = (at ?? document.activeElement)?.closest("button");
  const r = el?.getBoundingClientRect();
  return r?.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, 0];
}

/**
 * Switch between light and dark. The new look opens out in a soft circle from
 * the button. Its timing is under "Light and dark" in app/planner.css.
 */
export function toggleTheme() {
  const next: Theme = initTheme() === "dark" ? "light" : "dark";
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(next);

  const [x, y] = origin();
  root.style.setProperty("--dl-x", `${x}px`);
  root.style.setProperty("--dl-y", `${y}px`);
  root.style.setProperty("--dl-reach", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 180}px`);
  root.classList.add("dl-theming");
  const run = ++runs;
  const change = document.startViewTransition(() => flushSync(() => apply(next)));
  change.ready.catch(() => {}); // a second quick click skips the first one
  change.finished.finally(() => {
    if (run === runs) root.classList.remove("dl-theming");
  });
}
let runs = 0;

/** Light, Dark, or Auto (the same as your phone or laptop). */
export function setTheme(choice: Theme | "auto") {
  initTheme();
  apply(pick(choice), choice);
}

export const useThemeChoice = (): Theme | "auto" => useSyncExternalStore(subscribe, () => (auto ? "auto" : theme ?? "light"), () => "light");

const subscribe = (l: () => void) => {
  initTheme();
  l();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, () => theme ?? "light", () => "light");

/** Runs before the first paint in layout.tsx, so a dark page never flashes white. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}")||"${DEFAULT_THEME}";if(t==="auto")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.body.dataset.theme=t}catch(e){}`;

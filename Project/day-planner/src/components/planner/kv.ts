"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny localStorage-backed store. Every page keeps its own slice:
 *
 *   const health = createStore("pro_health_v1", SEED);
 *   const s = health.use();            // null during server render
 *   health.update((s) => ({ ...s, ... }));
 */
export function createStore<T>(key: string, seed: T) {
  let state = seed;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(key);
      if (raw) state = { ...seed, ...JSON.parse(raw) };
    } catch {
      /* keep the seed */
    }
  };

  const update = (fn: (s: T) => T) => {
    load();
    state = fn(state);
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage blocked: still works for this visit */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    load();
    listeners.add(l);
    return () => listeners.delete(l);
  };

  const use = (): T | null =>
    useSyncExternalStore(
      subscribe,
      () => {
        load();
        return state;
      },
      () => null,
    );

  const get = () => {
    load();
    return state;
  };

  const reset = () => update(() => seed);

  /** Read the saved value again, after another device changed it. */
  const refresh = () => {
    loaded = false;
    state = seed;
    load();
    listeners.forEach((l) => l());
  };

  return { use, update, get, reset, refresh, subscribe, key };
}

/** Every store registers here so "Reset demo" can clear them all. */
export const RESETTERS: (() => void)[] = [];
export const REFRESHERS: (() => void)[] = [];
export function registerStore<T>(key: string, seed: T) {
  const s = createStore(key, seed);
  RESETTERS.push(s.reset);
  REFRESHERS.push(s.refresh);
  return s;
}

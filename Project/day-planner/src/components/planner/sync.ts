"use client";

/**
 * Online sync, used only when the planner is published as a private Claude page.
 * Each saved key is one record under your own user id. The newest save wins.
 * Anywhere else (your own computer) it does nothing and data stays in the browser.
 */
import { REFRESHERS } from "./kv";
import type { Push } from "./push";
import { refreshDay } from "./store";

export const KEYS = ["pro_day_v1", "pro_calendar_v1", "pro_plans_v1", "pro_year_v1", "pro_musts_v1", "pro_quotes_v1", "pro_mainnotes_v1", "pro_layout_v1", "pro_settings_v1", "pro_remind_v1", "pro_date", "pro_pulled"];
type Snap = { docs: { id: string; data(): { v?: string } | undefined }[]; metadata?: { fromCache?: boolean } };
type Db = { collection(p: string): { doc(id: string): { set(d: { v: string }): Promise<unknown> }; onSnapshot(ok: (s: Snap) => void, bad?: (e: unknown) => void): () => void } };
type Claude = { use(name: string): Promise<unknown> };

export type SyncState = "local" | "connecting" | "on" | "error";
let state: SyncState = "local";
const subs = new Set<() => void>();
export const syncStore = { subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)), get: () => state };
export const show = (s: SyncState) => { state = s; subs.forEach((f) => f()); };

export const refreshAll = () => { refreshDay(); REFRESHERS.forEach((f) => f()); };

/** Set by cloud.ts when you are signed in, so Settings can offer "Sign out". */
export const account: { signOut?: () => Promise<void>; push?: Push } = {};

/** Resolves once saved data has arrived (or after 8 seconds), so the app starts on fresh data. */
export function startSync(): Promise<void> {
  window.addEventListener("planner:refresh", () => { KEYS.forEach(queue); refreshAll(); });
  const claude = (window as unknown as { claude?: Claude }).claude;
  if (!claude?.use) return Promise.resolve();
  show("connecting");
  return new Promise((done) => {
    setTimeout(done, 8000);
    connect(claude, done).catch(() => { show("error"); done(); });
  });
}

let push: ((k: string) => void) | null = null;
const queue = (k: string) => push?.(k);

async function connect(claude: Claude, done: () => void) {
  const db = (await claude.use("db")) as Db | null;
  const user = (await claude.use("user")) as { id(): Promise<string> } | null;
  const id = db && user ? await user.id() : null;
  if (!db || !id) { show("local"); return done(); }
  const col = db.collection(`data/users/${id}/kv`);
  const set = Storage.prototype.setItem;
  const timers: Record<string, number> = {};
  const writing: Record<string, Promise<unknown>> = {};
  const save = (k: string) => {
    clearTimeout(timers[k]);
    timers[k] = window.setTimeout(() => {
      delete timers[k];
      const v = localStorage.getItem(k);
      if (v == null) return;
      // one write at a time for each record
      writing[k] = (writing[k] ?? Promise.resolve()).then(() => col.doc(k).set({ v })).then(() => show("on"), () => show("error"));
    }, 800);
  };

  let ready = false;
  col.onSnapshot((snap) => {
    if (!ready && snap.metadata?.fromCache) return;
    let changed = false;
    const remote = new Set<string>();
    for (const d of snap.docs) {
      const v = d.data()?.v;
      if (!KEYS.includes(d.id) || typeof v !== "string") continue;
      remote.add(d.id);
      if (!timers[d.id] && localStorage.getItem(d.id) !== v) { set.call(localStorage, d.id, v); changed = true; }
    }
    if (changed) refreshAll();
    if (!ready) {
      ready = true;
      push = save;
      Storage.prototype.setItem = function (k: string, v: string) {
        const before = this === localStorage ? this.getItem(k) : null;
        set.call(this, k, v);
        if (this === localStorage && KEYS.includes(k) && before !== v) save(k);
      };
      KEYS.filter((k) => !remote.has(k) && localStorage.getItem(k) != null).forEach(save);
      show("on");
      done();
    }
  }, () => { show("error"); done(); });
}

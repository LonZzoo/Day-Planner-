"use client";

/**
 * Sync through Supabase. The browser keeps a working copy; each saved key is one row.
 * Every row has a version number: a device may only overwrite the version it last saw,
 * so an old, sleeping tab can't wipe newer work. In a clash the newer online copy wins.
 * Changes made offline are remembered and sent when the connection is back.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { makePush } from "./push";
import { account, KEYS, refreshAll, show } from "./sync";

const VER = "pro_ver", DIRTY = "pro_dirty", OWNER = "pro_owner";
let started = false;

export async function startCloud(db: SupabaseClient, userId: string) {
  if (started) return;
  started = true;
  const raw = Storage.prototype.setItem;
  const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return d; } };
  const put = (k: string, v: string) => raw.call(localStorage, k, v);
  const forget = () => [...KEYS, VER, DIRTY, OWNER].forEach((k) => localStorage.removeItem(k));
  // Another account used this browser: don't mix the two.
  const owner = localStorage.getItem(OWNER);
  if (owner && owner !== userId) forget();
  put(OWNER, userId);

  const ver = read<Record<string, number>>(VER, {});
  const dirty = new Set(read<string[]>(DIRTY, []));
  const note = () => { put(VER, JSON.stringify(ver)); put(DIRTY, JSON.stringify([...dirty])); };

  // One network job at a time.
  let chain: Promise<unknown> = Promise.resolve();
  const queue = (job: () => Promise<void>) => (chain = chain.then(job).then(() => show("on"), () => show("error")));

  const pull = async () => {
    const { data, error } = await db.from("planner_kv").select("key,value,version");
    if (error) throw error;
    let changed = false;
    const remote = new Set<string>();
    for (const r of data as { key: string; value: string; version: number }[]) {
      if (!KEYS.includes(r.key)) continue;
      remote.add(r.key);
      if (ver[r.key] === r.version) continue;
      ver[r.key] = r.version;
      dirty.delete(r.key);
      if (localStorage.getItem(r.key) !== r.value) { put(r.key, r.value); changed = true; }
    }
    KEYS.filter((k) => !remote.has(k) && localStorage.getItem(k) != null).forEach((k) => { delete ver[k]; dirty.add(k); });
    note();
    if (changed) refreshAll();
  };

  const push = async () => {
    let clash = false;
    for (const key of [...dirty]) {
      const value = localStorage.getItem(key);
      if (value == null) { dirty.delete(key); continue; }
      const seen = ver[key], version = (seen ?? 0) + 1;
      const table = db.from("planner_kv");
      const { data, error } = seen
        ? await table.update({ value, version }).eq("key", key).eq("version", seen).select("key")
        : await table.insert({ key, value, version }).select("key");
      if (error && error.code !== "23505") throw error; // 23505: the row already exists
      if (error || !data?.length) { clash = true; delete ver[key]; dirty.delete(key); continue; }
      ver[key] = version;
      if (localStorage.getItem(key) === value) dirty.delete(key);
      note();
    }
    note();
    if (clash) await pull();
  };

  const sync = () => queue(async () => { await pull(); await push(); });
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => queue(push), 800); };

  Storage.prototype.setItem = function (k: string, v: string) {
    const before = this === localStorage ? this.getItem(k) : null;
    raw.call(this, k, v);
    if (this === localStorage && KEYS.includes(k) && before !== v) { dirty.add(k); note(); later(); }
  };

  account.push = makePush(db);

  account.signOut = async () => {
    await sync();
    if (dirty.size && !window.confirm("Some changes are not saved online yet. Sign out and lose them?")) return;
    await account.push?.disable().catch(() => {}); // no reminders for a signed-out phone
    Storage.prototype.setItem = raw;
    await db.auth.signOut({ scope: "local" });
    forget();
    window.location.reload();
  };

  window.addEventListener("planner:refresh", () => refreshAll());
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  document.addEventListener("visibilitychange", () => (document.visibilityState === "visible" ? sync() : queue(push)));
  setInterval(() => document.visibilityState === "visible" && sync(), 15_000);

  show("connecting");
  // Start on fresh data; after 8 seconds carry on with the copy on this device.
  await Promise.race([sync(), new Promise((r) => setTimeout(r, 8000))]);
}

"use client";

/** Turns notifications on or off for this device. Only works in the signed-in online app. */
import type { SupabaseClient } from "@supabase/supabase-js";

export type PushState = "unsupported" | "blocked" | "off" | "on";
export interface Push { state(): Promise<PushState>; enable(): Promise<PushState>; disable(): Promise<void>; test(): Promise<number> }

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function makePush(db: SupabaseClient): Push {
  const current = async () => (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() ?? null;
  const call = async <T,>(action: string) => {
    const { data, error } = await db.functions.invoke("remind", { body: { action } });
    if (error) throw error;
    return data as T;
  };
  const save = async (sub: PushSubscription) => {
    const j = sub.toJSON();
    const { error } = await db.from("push_subs").upsert({ endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onConflict: "endpoint" });
    if (error) throw error;
  };
  return {
    async state() {
      if (!supported()) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      const sub = await current();
      if (!sub || Notification.permission !== "granted") return "off";
      await save(sub); // keeps the timezone fresh
      return "on";
    },
    async enable() {
      if (!supported()) return "unsupported";
      // must be the first thing after the tap, or iPhone refuses to ask
      if ((await Notification.requestPermission()) !== "granted") return Notification.permission === "denied" ? "blocked" : "off";
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const { key } = await call<{ key: string }>("key");
      const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }));
      await save(sub);
      return "on";
    },
    async disable() {
      const sub = await current();
      if (!sub) return;
      await db.from("push_subs").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    },
    async test() { return (await call<{ sent: number }>("test")).sent; },
  };
}

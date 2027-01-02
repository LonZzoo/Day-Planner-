// Sends the planner's phone notifications. Called by a database timer every 5 minutes,
// and by the app for the public key and the "Send a test" button.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { due, localNow, message, openItems, prefsOf, safeEndpoint } from "./logic.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(url, secretKey, { auth: { persistSession: false } });

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Config = { public_key: string; private_key: string; cron_secret: string };
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; tz: string };

/** The signing keys are made here on first use and never leave the server. */
async function config(): Promise<Config> {
  const get = async () => { const { data, error } = await db.from("push_config").select("*").eq("id", 1).single(); if (error) throw error; return data as Config; };
  let c = await get();
  if (!c.private_key) {
    const k = webpush.generateVAPIDKeys();
    await db.from("push_config").update({ public_key: k.publicKey, private_key: k.privateKey }).eq("id", 1).is("private_key", null);
    c = await get();
  }
  return c;
}

async function send(c: Config, subs: Sub[], note: { title: string; body: string }) {
  let sent = 0;
  for (const s of subs) {
    if (!safeEndpoint(s.endpoint)) continue;
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(note), {
        TTL: 3 * 3600, urgency: "high",
        vapidDetails: { subject: "https://day-planner-mauve.vercel.app", publicKey: c.public_key, privateKey: c.private_key },
      });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); // phone unsubscribed
      else console.error("push failed", code, (e as Error).message);
    }
  }
  return sent;
}

async function run(c: Config) {
  const { data: subs, error } = await db.from("push_subs").select("*");
  if (error) throw error;
  const byUser = new Map<string, Sub[]>();
  for (const s of (subs ?? []) as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const now = new Date();
  let sent = 0;
  for (const [user, mine] of byUser) {
    const [kv, state] = await Promise.all([
      db.from("planner_kv").select("key,value").eq("user_id", user),
      db.from("push_state").select("date,sent_at").eq("user_id", user).maybeSingle(),
    ]);
    if (kv.error || state.error) { console.error(kv.error ?? state.error); continue; }
    const rows = Object.fromEntries((kv.data ?? []).map((r) => [r.key, r.value]));
    const local = localNow(now, mine[mine.length - 1].tz);
    const last = state.data ? { date: state.data.date as string, at: Date.parse(state.data.sent_at) } : null;
    const kind = due(prefsOf(rows), local, last, now.getTime());
    if (!kind) continue;
    const open = openItems(rows, local.date);
    if (!open.tasks.length && !open.habits.length) continue;
    const n = await send(c, mine, message(kind, open));
    if (n) await db.from("push_state").upsert({ user_id: user, date: local.date, sent_at: now.toISOString() });
    sent += n;
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  try {
    const { action } = await req.json().catch(() => ({ action: "" }));
    const c = await config();
    if (action === "run") {
      if (req.headers.get("x-cron-secret") !== c.cron_secret) return reply({ error: "not allowed" }, 401);
      return reply({ sent: await run(c) });
    }
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply({ error: "sign in first" }, 401);
    if (action === "key") return reply({ key: c.public_key });
    if (action === "test") {
      const { data } = await db.from("push_subs").select("*").eq("user_id", user.id);
      return reply({ sent: await send(c, (data ?? []) as Sub[], { title: "Reminders are on", body: "This is how your planner will remind you." }) });
    }
    return reply({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: "server error" }, 500);
  }
});

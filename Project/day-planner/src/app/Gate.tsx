"use client";

/** Sign-in in front of the planner. */
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Planner from "@/components/planner/Planner";
import { startCloud } from "@/components/planner/cloud";

// Both values are meant to be public; the database rules (supabase/setup.sql) protect the data.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://cwycolqapdwwqkoqkuye.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_iDf6VZZyAOIDTZt1Amhx7A_KFSnsmsI";
const db = createClient(url, key);

export default function Gate() {
  const [stage, setStage] = useState<"loading" | "login" | "ready">("loading");
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);

  const enter = async (userId: string) => { await startCloud(db, userId); setStage("ready"); };

  useEffect(() => {
    db.auth.getSession().then(({ data }) => (data.session ? enter(data.session.user.id) : setStage("login")));
  }, []);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setBusy(false); return; }
    await enter(data.user.id);
  };

  if (stage === "ready") return <Planner />;
  if (stage === "loading") return <p className="p-6 text-[14px]">Loading…</p>;
  return (
    <div className="flex h-full items-center justify-center p-5">
      <form onSubmit={signIn} className="dl-card flex w-full max-w-sm flex-col gap-3 p-6">
        <h1 className="dl-display text-[34px] leading-none">My Day Planner</h1>
        <input className="dl-input h-11" type="email" autoComplete="username" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="dl-input h-11" type="password" autoComplete="current-password" required placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="dl-btn dl-btn-primary h-11" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        {error && <p role="alert" className="text-[13px] font-semibold text-[var(--dl-coral)]">{error}</p>}
      </form>
    </div>
  );
}

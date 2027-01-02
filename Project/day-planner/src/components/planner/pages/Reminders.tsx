"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { account } from "../sync";
import { remindStore } from "../data/remind";
import type { PushState } from "../push";
import { fmt } from "../store";
import { Panel, PanelHead, Select } from "../ui";

const TIMES = Array.from({ length: 35 }, (_, i) => 6 * 60 + i * 30); // 06:00 to 23:00
const label = "text-[12px] font-semibold text-[var(--dl-ink-3)]";

export default function Reminders() {
  const r = remindStore.use() ?? remindStore.get();
  const push = account.push;
  const [state, setState] = useState<PushState | "loading">("loading");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof r>) => remindStore.update((v) => ({ ...v, ...x }));

  useEffect(() => { push?.state().then(setState, () => setState("off")); }, [push]);
  if (!push) return null;

  const run = async (job: () => Promise<string>) => {
    setBusy(true); setMsg("");
    try { setMsg(await job()); } catch { setMsg("That didn't work. Check your internet and try again."); }
    setBusy(false);
  };
  const enable = () => run(async () => { const s = await push.enable(); setState(s); return s === "on" ? "Notifications are on for this device." : ""; });
  const disable = () => run(async () => { await push.disable(); setState("off"); return "Notifications are off for this device."; });
  const test = () => run(async () => ((await push.test()) ? "Test sent. It should appear in a few seconds." : "No device received it. Turn notifications off and on again."));

  return (
    <Panel>
      <PanelHead icon={Bell} tone="coral" title="Reminders" sub="Today's tasks and habits, then again while something is still open" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className={label}>First reminder<Select className="w-full" value={r.first} onChange={(e) => set({ first: Number(e.target.value), until: Math.max(r.until, Number(e.target.value)) })}>{TIMES.map((t) => <option key={t} value={t}>{fmt(t)}</option>)}</Select></label>
        <label className={label}>Remind again every<Select className="w-full" value={r.every} onChange={(e) => set({ every: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{h === 1 ? "1 hour" : `${h} hours`}</option>)}</Select></label>
        <label className={label}>Nothing after<Select className="w-full" value={r.until} onChange={(e) => set({ until: Number(e.target.value) })}>{TIMES.filter((t) => t >= r.first).map((t) => <option key={t} value={t}>{fmt(t)}</option>)}</Select></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {state === "off" && <button className="dl-btn dl-btn-primary h-10" disabled={busy} onClick={enable}>Turn on notifications</button>}
        {state === "on" && <button className="dl-btn dl-btn-primary h-10" disabled={busy} onClick={test}>Send a test</button>}
        {state === "on" && <button className="dl-btn dl-btn-ghost h-10" disabled={busy} onClick={disable}>Turn off</button>}
      </div>
      {state === "unsupported" && <p className="mt-2 text-[13px] font-semibold">This browser can&rsquo;t show notifications. On iPhone, open the planner from its home screen icon (iOS 16.4 or newer).</p>}
      {state === "blocked" && <p className="mt-2 text-[13px] font-semibold">Notifications are blocked. Allow them for this app in your phone&rsquo;s settings, then come back.</p>}
      {msg && <p className="mt-2 text-[13px] font-semibold" role="status">{msg}</p>}
    </Panel>
  );
}

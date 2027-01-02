"use client";

import { useState } from "react";
import { Clock, Database, SunMoon } from "lucide-react";
import { account } from "../sync";
import { setTheme, useThemeChoice } from "../theme";
import { settingsStore } from "../data/settings";
import { fmt } from "../store";
import { Panel, PanelHead, Select } from "../ui";
import { PageHead, field } from "./kit";
import Reminders from "./Reminders";

const KEYS = ["pro_day_v1", "pro_calendar_v1", "pro_plans_v1", "pro_year_v1", "pro_musts_v1", "pro_quotes_v1", "pro_mainnotes_v1", "pro_layout_v1", "pro_settings_v1", "pro_remind_v1", "pro_date", "pro_pulled"];
const HOURS = Array.from({ length: 18 }, (_, i) => (i + 6) * 60);

export default function Settings() {
  const s = settingsStore.use() ?? settingsStore.get();
  const theme = useThemeChoice();
  const [box, setBox] = useState(""), [msg, setMsg] = useState("");
  const set = (x: Partial<typeof s>) => settingsStore.update((v) => ({ ...v, ...x }));

  const backup = async () => {
    const data = JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, localStorage.getItem(k)]).filter((r) => r[1])));
    setBox(data);
    try { await navigator.clipboard.writeText(data); setMsg("Copied. Paste it into a note and keep it."); }
    catch { setMsg("Select the text below and copy it."); }
  };
  const restore = () => {
    try {
      const rows = Object.entries(JSON.parse(box) as Record<string, string>).filter(([k, v]) => KEYS.includes(k) && typeof v === "string");
      if (!rows.length) throw new Error();
      rows.forEach(([, v]) => JSON.parse(v));
      rows.forEach(([k, v]) => localStorage.setItem(k, v));
      window.dispatchEvent(new Event("planner:refresh"));
      setMsg("Restored.");
    } catch { setMsg("That isn't a planner backup."); }
  };

  return (
    <div className="space-y-5 pb-6">
      <PageHead title="Settings" sub="Your name, your planning hours and your backup." />
      <Panel>
        <PanelHead icon={Clock} tone="blue" title="You" sub="“Plan my day” only uses these hours" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">Name<input className={`${field} w-full`} value={s.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">Day starts<Select className="w-full" value={s.from} onChange={(e) => set({ from: Number(e.target.value), until: Math.max(s.until, Number(e.target.value) + 60) })}>{HOURS.slice(0, -1).map((h) => <option key={h} value={h}>{fmt(h)}</option>)}</Select></label>
          <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">Day ends<Select className="w-full" value={s.until} onChange={(e) => set({ until: Number(e.target.value) })}>{HOURS.filter((h) => h > s.from).map((h) => <option key={h} value={h}>{fmt(h)}</option>)}</Select></label>
        </div>
      </Panel>
      <Reminders />
      <Panel>
        <PanelHead icon={SunMoon} tone="violet" title="Appearance" sub="Saved on each device" />
        <div className="grid grid-cols-3 gap-1 rounded-full bg-[var(--dl-surface-2)] p-1" role="radiogroup" aria-label="Appearance">
          {(["light", "dark", "auto"] as const).map((t) => (
            <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} className="h-10 rounded-full text-[13px] font-semibold capitalize" style={theme === t ? { background: "var(--dl-primary)", color: "#fff" } : { color: "var(--dl-ink-2)" }}>{t}</button>
          ))}
        </div>
      </Panel>
      <Panel>
        <PanelHead icon={Database} tone="green" title="Backup" sub="A copy of everything, as text" />
        <div className="flex flex-wrap gap-2">
          <button className="dl-btn dl-btn-primary h-10" onClick={backup}>Copy backup</button>
          <button className="dl-btn dl-btn-ghost h-10" disabled={!box.trim()} onClick={restore}>Restore from the box</button>
        </div>
        <textarea className="dl-input mt-3 min-h-[90px] w-full py-2 text-[12px]" aria-label="Backup text" placeholder="To restore, paste your backup here, then press Restore." value={box} onChange={(e) => setBox(e.target.value)} />
        {msg && <p className="mt-2 text-[13px] font-semibold" role="status">{msg}</p>}
      </Panel>
      {account.signOut && <button className="dl-btn dl-btn-ghost h-10" onClick={() => account.signOut?.()}>Sign out</button>}
    </div>
  );
}

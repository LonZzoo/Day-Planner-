"use client";

import { registerStore } from "../kv";
import { weekStart } from "../links";
import type { Tone } from "../store";
import { iso } from "./calendar";

/**
 * Daily musts and their streak.
 * A day counts when every must of that day is ticked. Each week (Saturday to Friday)
 * forgives one missed day: 6 of 7 keeps the streak, a second miss ends it.
 */
export interface Must { id: string; title: string; since: string; removed?: string; icon?: string; tone?: Tone; weekday?: number } // weekday: weekly habit, 0 = Sunday … 5 = Friday; none = every day

export interface MustState { items: Must[]; log: Record<string, string[]> } // log: ids ticked on each date

export const mustStore = registerStore<MustState>("pro_musts_v1", { items: [], log: {} });

export const activeOn = (s: MustState, date: string) => s.items.filter((m) => m.since <= date && (!m.removed || date < m.removed) && (m.weekday == null || new Date(`${date}T12:00:00`).getDay() === m.weekday));

export type Mark = "done" | "gift" | "miss" | "open";

export function streakOf(s: MustState, today: string) {
  let streak = 0, best = 0, misses = 0, week = "";
  const marks: Record<string, Mark> = {};
  if (!s.items.length) return { streak, best, misses, marks };
  const gift = s.items.some((m) => m.weekday == null); // a weekly habit alone has one chance a week: no gift
  const x = new Date(`${s.items.reduce((a, m) => (m.since < a ? m.since : a), today)}T12:00:00`);
  for (let date = iso(x); date <= today; x.setDate(x.getDate() + 1), date = iso(x)) {
    const w = iso(weekStart(x));
    if (w !== week) { week = w; misses = 0; }
    const due = activeOn(s, date);
    if (!due.length) continue;
    if (due.every((m) => s.log[date]?.includes(m.id))) { marks[date] = "done"; streak++; }
    else if (date === today) marks[date] = "open"; // today is not missed until it is over
    else if (++misses === 1 && gift) marks[date] = "gift";
    else { marks[date] = "miss"; streak = 0; }
    best = Math.max(best, streak);
  }
  if (week !== iso(weekStart(new Date(`${today}T12:00:00`)))) misses = 0;
  return { streak, best, misses, marks };
}

"use client";

import { registerStore } from "../kv";
import { iso } from "./calendar";

/**
 * The year: 4 phases of 12 weekly sprints, each phase followed by one review week (4 × 13 = 52).
 * Sprint tasks are kept as dated to-dos in the calendar store, so they reach Today on their own.
 */
export interface YearGoal { id: string; name: string; targets: string[] } // one target per phase
export interface YearState { start: string; goals: YearGoal[]; focus: Record<string, string> } // focus: by week 0..51

export const yearStore = registerStore<YearState>("pro_year_v1", { start: "2027-01-02", goals: [], focus: {} });

export const day = (start: string, week: number, d = 0) => {
  const x = new Date(`${start}T12:00:00`);
  x.setDate(x.getDate() + week * 7 + d);
  return iso(x);
};

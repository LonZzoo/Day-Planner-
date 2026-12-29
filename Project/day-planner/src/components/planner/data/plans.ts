"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";

/** Plans: your goals with their steps, and dates you are counting down to. */
export interface Milestone { id: string; title: string; done: boolean }
export interface Goal { id: string; name: string; short?: string; tone: Tone; why: string; due?: string; milestones: Milestone[] }
export interface Trip { id: string; name: string; date: string; tone: Tone; list: { id: string; text: string; done: boolean }[] }
export interface PlansState { goals: Goal[]; trips: Trip[] }

export const plansStore = registerStore<PlansState>("pro_plans_v1", { goals: [], trips: [] });

export const goalPct = (g: Goal) => g.milestones.filter((x) => x.done).length / Math.max(1, g.milestones.length);

export function daysUntil(date: string, from = new Date()) {
  const f = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((new Date(date + "T00:00:00").getTime() - f.getTime()) / 86_400_000);
}

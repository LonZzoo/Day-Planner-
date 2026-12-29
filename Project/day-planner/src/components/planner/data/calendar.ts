"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";

/**
 * Calendar: your own events, plus everything other pages already know
 * (today's blocks, trips, birthdays, bills) gathered into one view.
 */
export type Kind = "me" | "work" | "family" | "health" | "money" | "trip";

export const KINDS: { id: Kind; label: string; tone: Tone }[] = [
  { id: "work", label: "Work", tone: "blue" },
  { id: "me", label: "Personal", tone: "violet" },
  { id: "trip", label: "Travel", tone: "coral" },
  { id: "money", label: "Money", tone: "sun" },
];
export const KIND_TONE = { work: "blue", me: "violet", trip: "coral", money: "sun", family: "pink", health: "green" } as Record<Kind, Tone>;

export interface CalEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  start?: number; // minutes; missing = all day
  end?: number;
  kind: Kind;
  where?: string;
  weekly?: boolean; // repeats on this weekday
  task?: boolean; // a to-do with a date: shows a checkbox
  done?: boolean;
  sprint?: boolean; // added from a weekly sprint on the Year page
  goal?: string; // the year goal it serves
}

export interface CalendarState {
  events: CalEvent[];
}

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const calendarStore = registerStore<CalendarState>("pro_calendar_v1", { events: [] });

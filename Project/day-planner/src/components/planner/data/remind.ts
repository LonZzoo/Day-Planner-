"use client";

import { registerStore } from "../kv";

/** When reminders go out. first/until: minutes from midnight; every: hours between follow-ups. */
export const remindStore = registerStore("pro_remind_v1", { first: 9 * 60, every: 4, until: 22 * 60 });

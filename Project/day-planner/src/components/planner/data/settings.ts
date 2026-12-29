"use client";

import { registerStore } from "../kv";

/** Your name, and the hours "Plan my day" may use (minutes from midnight). */
export const settingsStore = registerStore("pro_settings_v1", { from: 9 * 60, until: 22 * 60, name: "Nasr" });

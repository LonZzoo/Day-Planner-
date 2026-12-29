import { useEffect, useRef, useState } from "react";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Ear = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: Heard) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

export const canHear = () => typeof window !== "undefined" && !(window as unknown as { claude?: unknown }).claude;

/** Speak instead of typing, with the browser's own speech recognition. */
export function useEar(hear: (text: string) => void, done: () => void) {
  const [on, setOn] = useState(false);
  const [help, setHelp] = useState("");
  const ear = useRef<Ear | null>(null);
  const stop = () => ear.current?.abort();
  useEffect(() => () => ear.current?.abort(), []);
  const toggle = () => {
    if (on) return ear.current?.stop();
    const w = window as unknown as { SpeechRecognition?: new () => Ear; webkitSpeechRecognition?: new () => Ear };
    const Kind = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Kind) { setHelp("Voice doesn't work in this browser. Type it instead."); return done(); }
    const r = new Kind();
    ear.current = r;
    r.lang = navigator.language || "en-GB"; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => hear(Array.from(e.results, (x) => x[0].transcript).join(" "));
    r.onerror = (e) => setHelp(e.error === "not-allowed" ? "Allow the microphone, or type it instead." : e.error === "no-speech" ? "I didn't hear anything. Try again." : "Voice isn't available right now. Type it instead.");
    r.onend = () => { setOn(false); done(); };
    setHelp(""); hear("");
    try { r.start(); setOn(true); } catch { setHelp("Voice isn't available right now. Type it instead."); }
  };
  return { on, help, setHelp, toggle, stop };
}

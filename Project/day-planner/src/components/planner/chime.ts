"use client";

/** A soft wooden-bell chime made in the browser (no sound file). */
let ctx: AudioContext | null = null;

export function chime(big = false) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    const warm = ctx.createBiquadFilter();
    warm.type = "lowpass";
    warm.frequency.value = 2600;
    warm.connect(ctx.destination);
    // C, E, G; a finished day adds the high C and E.
    (big ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99]).forEach((hz, i) => {
      const at = t0 + i * 0.09;
      [[1, 0.16], [2, 0.03]].forEach(([mult, vol]) => {
        const o = ctx!.createOscillator(), g = ctx!.createGain();
        o.frequency.value = hz * mult;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7 / mult);
        o.connect(g).connect(warm);
        o.start(at);
        o.stop(at + 0.75);
      });
    });
  } catch { /* no sound on this device */ }
}

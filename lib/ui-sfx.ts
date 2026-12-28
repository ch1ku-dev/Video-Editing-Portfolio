export type SfxKind = "tick" | "toggleOn" | "toggleOff" | "confirm";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function unlockSfxContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

function playVoice(
  ctx: AudioContext,
  startOffset: number,
  duration: number,
  freqStart: number,
  freqEnd: number,
  peakGain: number,
  type: OscillatorType = "triangle",
  highPassHz = 360,
): void {
  const now = ctx.currentTime + startOffset;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

  filter.type = "highpass";
  filter.frequency.setValueAtTime(highPassHz, now);
  filter.Q.setValueAtTime(0.7, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.0022);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.008);
}

/**
 * Synthesizes subtle, low-volume hardware-dial UI foley via native Web Audio API.
 * Zero external assets, zero network latency, SSR-safe.
 */
export function triggerSfx(kind: SfxKind): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  switch (kind) {
    case "tick":
      // 14ms damped ceramic / mechanical micro-click (~1700Hz -> 620Hz)
      playVoice(ctx, 0, 0.014, 1700, 620, 0.075, "triangle", 480);
      break;

    case "toggleOn":
      // Dual-transient hardware detent snap (crisp upward micro-snap 880Hz -> 1320Hz)
      playVoice(ctx, 0, 0.016, 880, 1320, 0.07, "sine", 340);
      playVoice(ctx, 0.018, 0.022, 1180, 1480, 0.06, "triangle", 480);
      break;

    case "toggleOff":
      // Subtle downward detent release (1080Hz -> 660Hz)
      playVoice(ctx, 0, 0.016, 1080, 820, 0.06, "sine", 320);
      playVoice(ctx, 0.016, 0.024, 860, 660, 0.055, "triangle", 300);
      break;

    case "confirm":
      // Warm two-step harmonic studio chime (E5 -> B5) with smooth 95ms decay
      playVoice(ctx, 0, 0.095, 659.25, 659.25, 0.075, "sine", 260);
      playVoice(ctx, 0.052, 0.11, 987.77, 987.77, 0.07, "sine", 280);
      break;
  }
}

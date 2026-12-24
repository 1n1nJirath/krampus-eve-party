/*
 * What a phone does by itself: it buzzes, and for a few moments it makes a small sound. The big
 * screen has the music, so these are short, soft and few. iPhones can't be made to vibrate from a
 * web page; there only the sound remains.
 */
export type PhoneCue = 'hurry' | 'time-up' | 'your-turn' | 'sent' | 'hurt' | 'joy';

interface Note {
  at: number;
  hz: number;
  seconds: number;
  type?: OscillatorType;
  /** Where the pitch slides to. */
  to?: number;
}

const VIBRATIONS: Record<PhoneCue, number[]> = {
  hurry: [70],
  'time-up': [500],
  'your-turn': [60, 80, 60],
  sent: [40],
  hurt: [180, 60, 260],
  joy: [50, 50, 50, 50, 160],
};

/** `your-turn` and `time-up` stay silent: the big screen is loud at those moments. */
const SOUNDS: Partial<Record<PhoneCue, Note[]>> = {
  hurry: [{ at: 0, hz: 1150, seconds: 0.05, type: 'triangle' }],
  sent: [
    { at: 0, hz: 700, seconds: 0.05, type: 'triangle' },
    { at: 0.06, hz: 1050, seconds: 0.09, type: 'triangle' },
  ],
  hurt: [
    { at: 0, hz: 210, to: 70, seconds: 0.4, type: 'sawtooth' },
    { at: 0, hz: 140, to: 55, seconds: 0.45 },
  ],
  joy: [784, 988, 1175, 1568].map((hz, i) => ({ at: i * 0.09, hz, seconds: 0.35 })),
};
const VOLUME = 0.22;

let ctx: AudioContext | null = null;

/** Browsers only let a page make sound once it has been touched. Call on a touch. */
export function unlockPhoneSound() {
  if (typeof window === 'undefined' || !window.AudioContext) return;
  ctx ??= new window.AudioContext();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function playPhoneCue(cue: PhoneCue) {
  if (typeof document === 'undefined' || document.hidden) return;
  try {
    navigator.vibrate?.(VIBRATIONS[cue]);
  } catch {
    // A page nobody has touched yet may not vibrate
  }
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime + 0.01;
  for (const { at, hz, seconds, type = 'sine', to } of SOUNDS[cue] ?? []) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, start + at);
    if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + at + seconds);
    gain.gain.setValueAtTime(0, start + at);
    gain.gain.linearRampToValueAtTime(VOLUME, start + at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + at + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start + at);
    oscillator.stop(start + at + seconds + 0.02);
  }
}

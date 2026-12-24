// High-Impact Web Audio API Synthesizer for "The Krampus Eve"
// Zero external asset dependency, DynamicsCompressorNode-protected against clipping,
// with high-tension countdown risers, unmistakable 00:00 Timeout Gong/Buzzer,
// 3D Mansion Door creak/latch SFX, and MC Soundboard effects.

import { bgmEngine } from './bgm';
import { isDisplayAudioAllowed } from './audioGate';

export type SoundboardSfxId = 'DRUMROLL' | 'FANFARE' | 'KRAMPUS_LAUGH' | 'FAIL_HORN' | 'TIMEOUT_GONG';

/** Recorded-instrument tracks; how they were made is in public/audio/README.md. */
const COUNTDOWN_FILE = '/audio/countdown.mp3';
const TIME_UP_FILE = '/audio/time-up.mp3';
/** `countdown.mp3` is one bar per second for the last 10 seconds. */
const COUNTDOWN_MS = 10_000;
const COUNTDOWN_MAX_DRIFT_MS = 150;

class SoundManager {
  private samples: { countdown?: AudioBuffer; timeUp?: AudioBuffer } = {};
  private samplesLoading = false;
  private countdown: { source: AudioBufferSourceNode; gain: GainNode; startedAt: number } | null =
    null;
  private lastTimeUpAt = 0;
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private subBeatTimeout: ReturnType<typeof setTimeout> | null = null;
  private blackoutBedTimeout: ReturnType<typeof setTimeout> | null = null;
  private blackoutBedInterval: ReturnType<typeof setInterval> | null = null;
  private activeOscillators: Set<OscillatorNode> = new Set();
  private activeNoiseSources: Set<AudioBufferSourceNode> = new Set();
  private _enabled: boolean = true;

  public get enabled(): boolean {
    return this._enabled && isDisplayAudioAllowed();
  }

  public set enabled(val: boolean) {
    this.setEnabled(val);
  }

  public setEnabled(val: boolean) {
    this._enabled = val;
    if (!val) {
      this.stopAll();
    } else if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setValueAtTime(0.95, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
  }

  public stopFactoryHackedBlackoutAudio() {
    if (this.blackoutBedTimeout) {
      clearTimeout(this.blackoutBedTimeout);
      this.blackoutBedTimeout = null;
    }
    if (this.blackoutBedInterval) {
      clearInterval(this.blackoutBedInterval);
      this.blackoutBedInterval = null;
    }
  }

  /** Fetches the countdown music ahead of time, so its first note is never late. */
  public async preloadCountdown() {
    const ctx = this.getContext(true);
    if (!ctx || this.samplesLoading) return;
    this.samplesLoading = true;
    const load = async (url: string) =>
      ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    try {
      const [countdown, timeUp] = await Promise.all([load(COUNTDOWN_FILE), load(TIME_UP_FILE)]);
      this.samples = { countdown, timeUp };
    } catch {
      // Without the files the synthesized ticks and buzzer play instead
      this.samplesLoading = false;
    }
  }

  /** Browsers keep a page silent until somebody clicks it or presses a key. */
  public isWaitingForClick(): boolean {
    return this.getContext(true)?.state === 'suspended';
  }

  public async unlock() {
    await this.getContext(true)?.resume().catch(() => {});
  }

  /**
   * Call on every count of the last 10 seconds. Starts the music at the right bar, and moves it when
   * the GM adds or cuts time.
   */
  public playCountdown(msLeft: number) {
    const ctx = this.getContext();
    const out = this.getOutputNode();
    if (!ctx || !out) return;
    const buffer = this.samples.countdown;
    if (!buffer) {
      this.playCountdownTick(Math.ceil(msLeft / 1000));
      return;
    }
    const position = Math.max(0, COUNTDOWN_MS - msLeft) / 1000;
    if (this.countdown) {
      const drift = ctx.currentTime - this.countdown.startedAt - position;
      if (Math.abs(drift) * 1000 <= COUNTDOWN_MAX_DRIFT_MS) return;
      this.stopCountdown();
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(out);
    source.start(0, position);
    this.trackSource(source, gain);
    this.countdown = { source, gain, startedAt: ctx.currentTime - position };
    bgmEngine.duck(msLeft + 600);
  }

  public stopCountdown() {
    this.cancelScheduledCountdown();
    const playing = this.countdown;
    this.countdown = null;
    if (!playing || !this.ctx) return;
    const now = this.ctx.currentTime;
    playing.gain.gain.setValueAtTime(1, now);
    playing.gain.gain.linearRampToValueAtTime(0, now + 0.12);
    try {
      playing.source.stop(now + 0.13);
    } catch {
      // Already ended
    }
    bgmEngine.duck(120);
  }

  private trackSource(source: AudioBufferSourceNode, ...nodes: AudioNode[]) {
    this.activeNoiseSources.add(source);
    source.onended = () => {
      this.activeNoiseSources.delete(source);
      source.disconnect();
      nodes.forEach((node) => node.disconnect());
    };
  }

  public stopAll() {
    this.countdown = null;
    this.cancelScheduledCountdown();
    this.stopFactoryHackedBlackoutAudio();
    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeOscillators.clear();
    this.activeNoiseSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeNoiseSources.clear();
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
  }

  private getContext(evenIfSilent = false): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      // Sounds asked for before the first click would pile up and all go off at that click
      if (!evenIfSilent && navigator.userActivation?.hasBeenActive === false) return null;
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(): AudioNode | null {
    const ctx = this.getContext();
    if (!ctx) return null;
    if (!this.compressor || !this.masterGain) {
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, ctx.currentTime);
        comp.knee.setValueAtTime(12, ctx.currentTime);
        comp.ratio.setValueAtTime(8, ctx.currentTime);
        comp.attack.setValueAtTime(0.002, ctx.currentTime);
        comp.release.setValueAtTime(0.16, ctx.currentTime);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.95, ctx.currentTime);

        gain.connect(comp);
        comp.connect(ctx.destination);

        this.compressor = comp;
        this.masterGain = gain;
      } catch {
        return ctx.destination;
      }
    }
    return this.masterGain;
  }

  public cancelScheduledCountdown() {
    if (this.subBeatTimeout) {
      clearTimeout(this.subBeatTimeout);
      this.subBeatTimeout = null;
    }
  }

  private scheduleTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
    startOffset = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    const out = this.getOutputNode();
    if (!ctx || !out) return;

    const start = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (typeof endFreq === 'number' && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    }

    gain.gain.setValueAtTime(Math.max(0.001, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(out);

    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private scheduleNoiseBurst(
    duration: number,
    volume: number,
    startOffset: number = 0,
    bandpassFreq: number = 1400,
    q: number = 2.0
  ) {
    const ctx = this.getContext();
    const out = this.getOutputNode();
    if (!ctx || !out || typeof ctx.createBuffer !== 'function') return;

    try {
      const sampleRate = ctx.sampleRate || 44100;
      const frameCount = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(bandpassFreq, ctx.currentTime + startOffset);
      filter.Q.setValueAtTime(q, ctx.currentTime + startOffset);

      const gain = ctx.createGain();
      const start = ctx.currentTime + startOffset;
      gain.gain.setValueAtTime(Math.max(0.001, volume), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      this.activeNoiseSources.add(noise);
      noise.onended = () => {
        this.activeNoiseSources.delete(noise);
        try {
          noise.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };

      noise.start(start);
      noise.stop(start + duration + 0.02);
    } catch {
      // Fallback if buffer creation unsupported in test mock
    }
  }

  // Legacy 1-arg tick wrapper preserved for backwards compatibility
  public playTick(urgent = false) {
    this.playCountdownTick(urgent ? 4 : 8);
  }

  /**
   * Escalating High-Tension Countdown Engine (<= 10 seconds remaining):
   * - 10s to 6s: Deep rhythmic dual-pulse heartbeat + crisp metallic clock tick (gradually rising pitch & volume).
   * - 5s to 1s: Double-time metallic ticking + rising synth tension riser + subtle snare rattle build-up.
   */
  public playCountdownTick(secondsLeft: number) {
    if (!this.enabled || secondsLeft <= 0) return;
    this.cancelScheduledCountdown();

    const clamped = Math.max(1, Math.min(10, Math.round(secondsLeft)));
    const progress = (10 - clamped) / 9; // 0.0 at 10s -> 1.0 at 1s

    if (clamped >= 6) {
      // 10s..6s: Deep suspenseful heartbeat (lub-dub) + crisp metallic clock tick
      const basePitch = 780 + Math.round(progress * 320);
      const tickVol = 0.22 + progress * 0.14;

      // Primary metallic clock tick
      this.scheduleTone(basePitch, 0.055, 'triangle', tickVol, 0);
      this.scheduleTone(basePitch * 2.1, 0.028, 'sine', tickVol * 0.5, 0);

      // Heartbeat "Lub-Dub" sub-thump
      this.scheduleTone(68, 0.12, 'sine', 0.34, 0.01, 38);
      this.scheduleTone(58, 0.14, 'sine', 0.26, 0.17, 34);
    } else {
      // 5s..1s: Double-time urgency + rising synth tension riser + snare rattle
      const urgency = (6 - clamped) / 5; // 0.2 at 5s -> 1.0 at 1s
      const tickPitch = 1080 + Math.round(urgency * 520);
      const tickVol = 0.34 + urgency * 0.22;

      // Beat 1 (t = 0s)
      this.scheduleTone(tickPitch, 0.055, 'square', tickVol, 0);
      this.scheduleTone(tickPitch * 1.5, 0.035, 'triangle', tickVol * 0.65, 0);
      // Heavy heartbeat thump
      this.scheduleTone(78, 0.11, 'sine', 0.42, 0, 40);
      // Snare drum roll rattle
      this.scheduleNoiseBurst(0.09, 0.14 + urgency * 0.14, 0.02, 1600 + urgency * 900, 1.8);

      // Rising synth tension riser sweep across the second
      const riserStart = 240 + urgency * 320;
      const riserEnd = riserStart * (1.35 + urgency * 0.35);
      this.scheduleTone(riserStart, 0.46, 'sawtooth', 0.14 + urgency * 0.12, 0.03, riserEnd);

      // Beat 2: Double-time sub-beat at +480ms
      this.subBeatTimeout = setTimeout(() => {
        this.subBeatTimeout = null;
        if (!this.enabled) return;
        this.scheduleTone(tickPitch * 1.12, 0.05, 'square', tickVol * 0.88, 0);
        this.scheduleTone(66, 0.1, 'sine', 0.32, 0, 36);
        this.scheduleNoiseBurst(0.07, 0.12 + urgency * 0.12, 0, 1900 + urgency * 900, 2.0);
      }, 480);
    }
  }

  /**
   * Time up (00:00): the 0 lands, and Krampus's gavel smashes it 0.44 s later. Without the file:
   * Immediately ducks BGM for 1.6s and fires a layered Game-Show Buzzer + Heavy Gothic Bell/Gong Impact
   * routed through the DynamicsCompressorNode at high gain (0.95).
   */
  public playTimeUp() {
    if (!this.enabled) return;
    // The clock and the GM's lock can both report the same end
    if (Date.now() - this.lastTimeUpAt < 1000) return;
    this.lastTimeUpAt = Date.now();
    this.stopCountdown();

    const ctx = this.getContext();
    const out = this.getOutputNode();
    if (ctx && out && this.samples.timeUp) {
      const source = ctx.createBufferSource();
      source.buffer = this.samples.timeUp;
      source.connect(out);
      source.start();
      this.trackSource(source);
      bgmEngine.duck(3800);
      return;
    }

    // Immediately duck BGM so everyone in a noisy party room hears time is up
    try {
      bgmEngine.duck(1650);
    } catch {
      // ignore if BGM engine not active
    }

    // Layer 1: Low-end sub-bass gong impact (95Hz -> 32Hz)
    this.scheduleTone(95, 1.35, 'sine', 0.85, 0, 32);
    this.scheduleTone(130.81, 1.1, 'triangle', 0.6, 0, 65.4);

    // Layer 2: Unmistakable Game-Show Brass/Sawtooth Buzzer (two-stage punch)
    this.scheduleTone(146.83, 0.42, 'sawtooth', 0.55, 0, 138.59);
    this.scheduleTone(207.65, 0.42, 'sawtooth', 0.48, 0, 196.0);
    this.scheduleTone(146.83, 0.78, 'sawtooth', 0.62, 0.44, 110.0);
    this.scheduleTone(220.0, 0.78, 'square', 0.45, 0.44, 164.81);

    // Layer 3: Heavy Gothic Cathedral Bell / Metallic Gong harmonics (long resonant tail)
    const bellPartials = [523.25, 659.25, 783.99, 1046.5, 1244.5];
    bellPartials.forEach((freq, idx) => {
      this.scheduleTone(
        freq,
        1.45 - idx * 0.15,
        idx % 2 === 0 ? 'triangle' : 'sine',
        0.38 / (idx * 0.55 + 1),
        0.01
      );
    });

    // Layer 4: Initial metallic crash transient
    this.scheduleNoiseBurst(0.28, 0.42, 0, 2400, 1.2);
  }

  /**
   * 3D Mansion Door Opening SFX:
   * Realistic wooden door creak + heavy iron latch click + Safe Golden Chime or Krampus Doom Impact.
   */
  public playDoorOpen(isSafe: boolean) {
    if (!this.enabled) return;

    // 1. Heavy iron latch click at t = 0
    this.scheduleNoiseBurst(0.045, 0.35, 0, 2800, 3.0);
    this.scheduleTone(420, 0.045, 'square', 0.25, 0, 180);

    // 2. Eerie wooden door creak (low sawtooth pitch bend) at t = 0.05s..0.38s
    this.scheduleTone(165, 0.16, 'sawtooth', 0.22, 0.05, 235);
    this.scheduleTone(235, 0.18, 'sawtooth', 0.2, 0.2, 145);

    // 3. Reveal payoff inside doorway at t = 0.28s
    if (isSafe) {
      // Warm Golden Light & Holy Coins Chime
      const safeNotes = [523.25, 659.25, 783.99, 1046.5];
      safeNotes.forEach((f, idx) => {
        this.scheduleTone(f, 0.45, 'triangle', 0.3, 0.26 + idx * 0.065);
      });
    } else {
      // Krampus Danger / Trap Door Strobe Impact
      this.scheduleTone(110, 0.55, 'sawtooth', 0.5, 0.25, 42);
      this.scheduleTone(155.56, 0.5, 'square', 0.38, 0.27, 58);
      this.scheduleNoiseBurst(0.24, 0.36, 0.26, 950, 1.4);
    }
  }

  // Team submits an answer
  public playSubmit() {
    this.scheduleTone(523.25, 0.08, 'triangle', 0.25, 0);
    this.scheduleTone(659.25, 0.12, 'triangle', 0.28, 0.06);
  }

  // Team presses the Speed Buzzer
  public playBuzzer(rank: number = 1) {
    const base = rank === 1 ? 880 : 587.33;
    this.scheduleTone(base, 0.15, 'sawtooth', 0.38, 0);
    this.scheduleTone(base * 1.25, 0.25, 'sawtooth', 0.38, 0.09);
  }

  // GM reveals the answer / wheel result
  public playReveal() {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((n, idx) => {
      this.scheduleTone(n, 0.35, 'triangle', 0.32, idx * 0.08);
    });
  }

  // Holy Coin gain or Krampus penalty
  public playCoinChange(positive: boolean) {
    if (positive) {
      this.scheduleTone(987.77, 0.09, 'sine', 0.3, 0);
      this.scheduleTone(1318.51, 0.24, 'sine', 0.34, 0.08);
    } else {
      this.scheduleTone(196.0, 0.22, 'sawtooth', 0.38, 0, 146.83);
      this.scheduleTone(146.83, 0.38, 'sawtooth', 0.42, 0.14, 98.0);
    }
  }

  // ==============================================================
  // MC SOUNDBOARD EFFECTS (Triggered from /admin -> played on /display)
  // ==============================================================
  public playDrumroll() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1400);
    } catch {}
    const hits = 16;
    for (let i = 0; i < hits; i++) {
      const offset = i * 0.065;
      const vol = 0.16 + (i / hits) * 0.28;
      this.scheduleNoiseBurst(0.055, vol, offset, 1500 + i * 45, 1.8);
      this.scheduleTone(115 + i * 3, 0.05, 'triangle', vol * 0.8, offset, 70);
    }
    // Final cymbal/rimshot accent
    this.scheduleNoiseBurst(0.35, 0.45, hits * 0.065, 3200, 1.1);
    this.scheduleTone(220, 0.25, 'sine', 0.5, hits * 0.065, 65);
  }

  public playFanfare() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1600);
    } catch {}
    // Royal Victory Brass Fanfare: C5 - E5 - G5 - C6 (hold) - G5 - C6!
    const seq: Array<{ f: number; d: number; t: number; v: number }> = [
      { f: 523.25, d: 0.14, t: 0.0, v: 0.42 },
      { f: 659.25, d: 0.14, t: 0.13, v: 0.44 },
      { f: 783.99, d: 0.14, t: 0.26, v: 0.46 },
      { f: 1046.5, d: 0.32, t: 0.39, v: 0.55 },
      { f: 783.99, d: 0.14, t: 0.73, v: 0.45 },
      { f: 1046.5, d: 0.65, t: 0.88, v: 0.62 },
    ];
    seq.forEach((n) => {
      this.scheduleTone(n.f, n.d, 'sawtooth', n.v, n.t);
      this.scheduleTone(n.f * 0.5, n.d, 'triangle', n.v * 0.7, n.t);
    });
  }

  public playKrampusLaugh() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1600);
    } catch {}
    // Sinister descending demonic chuckle ("MWUA-HA-HA-HA-HAAA!")
    const laughs = [290, 260, 230, 195, 160];
    laughs.forEach((f, idx) => {
      const t = idx * 0.21;
      const dur = idx === laughs.length - 1 ? 0.5 : 0.16;
      this.scheduleTone(f, dur, 'sawtooth', 0.52, t, f * 0.68);
      this.scheduleTone(f * 0.5, dur, 'square', 0.42, t, f * 0.34);
    });
  }

  public playFailHorn() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1500);
    } catch {}
    // Classic "Wah-Wah-Wah-Waaaaah" sad trombone
    const notes = [
      { f: 311.13, e: 293.66, d: 0.26, t: 0.0 },
      { f: 293.66, e: 277.18, d: 0.26, t: 0.28 },
      { f: 277.18, e: 261.63, d: 0.26, t: 0.56 },
      { f: 261.63, e: 185.0, d: 0.75, t: 0.84 },
    ];
    notes.forEach((n) => {
      this.scheduleTone(n.f, n.d, 'sawtooth', 0.48, n.t, n.e);
      this.scheduleTone(n.f * 0.5, n.d, 'triangle', 0.35, n.t, n.e * 0.5);
    });
  }

  public playSoundboard(sfx: SoundboardSfxId) {
    if (!this.enabled) return;
    switch (sfx) {
      case 'DRUMROLL':
        this.playDrumroll();
        break;
      case 'FANFARE':
        this.playFanfare();
        break;
      case 'KRAMPUS_LAUGH':
        this.playKrampusLaugh();
        break;
      case 'FAIL_HORN':
        this.playFailHorn();
        break;
      case 'TIMEOUT_GONG':
        this.playTimeUp();
        break;
    }
  }

  /**
   * Game 3 (Toy Factory): Chaotic 12s Factory-Hacked Blackout Audio Suite
   * - Impact (0.0s - 1.4s): Power-down sweep (440Hz -> 45Hz) + static glitch burst + double-pulse klaxon
   * - Chaotic Bed (1.4s - 11.8s): Randomized digital interference chirps, gear clanks, and alarm swells
   * - Guaranteed cleanup on stopFactoryHackedBlackoutAudio(), stopAll(), mute, phase exit, or unmount
   */
  public startFactoryHackedBlackoutAudio(durationMs: number = 12000) {
    this.stopFactoryHackedBlackoutAudio();
    if (!this.enabled) return;

    try {
      bgmEngine.duck(Math.min(12500, durationMs + 500));
    } catch {
      // ignore
    }

    // Impact (0.0s - 1.4s)
    this.scheduleTone(440, 1.15, 'sawtooth', 0.28, 0, 45);
    this.scheduleTone(220, 1.15, 'triangle', 0.24, 0, 38);
    this.scheduleNoiseBurst(0.28, 0.34, 0, 1800, 1.4);
    this.scheduleNoiseBurst(0.2, 0.28, 0.36, 2800, 2.2);
    // Double-pulse industrial klaxon / hack siren
    this.scheduleTone(640, 0.24, 'sawtooth', 0.26, 0.08, 980);
    this.scheduleTone(980, 0.24, 'sawtooth', 0.24, 0.34, 520);
    this.scheduleTone(680, 0.26, 'sawtooth', 0.26, 0.72, 1040);

    const bedDurationMs = Math.max(0, durationMs - 1550);
    if (bedDurationMs <= 200) return;

    this.blackoutBedTimeout = setTimeout(() => {
      this.blackoutBedTimeout = null;
      if (!this.enabled) return;

      let beat = 0;
      const bedEndAt = Date.now() + bedDurationMs;
      this.blackoutBedInterval = setInterval(() => {
        if (!this.enabled || Date.now() >= bedEndAt) {
          this.stopFactoryHackedBlackoutAudio();
          return;
        }
        beat += 1;
        // Staccato digital interference chirp
        const chirpFreq = 720 + Math.round(Math.random() * 1200);
        this.scheduleTone(
          chirpFreq,
          0.055,
          beat % 2 === 0 ? 'square' : 'sawtooth',
          0.22,
          0,
          chirpFreq * (Math.random() > 0.5 ? 1.35 : 0.72)
        );
        // Metallic gear-grinding clank
        this.scheduleNoiseBurst(0.06, 0.24, 0.04, 1100 + Math.random() * 1400, 3.6);
        this.scheduleTone(130 + Math.round(Math.random() * 90), 0.08, 'triangle', 0.22, 0.04, 70);

        // Periodic pulsing factory-alarm swell
        if (beat % 4 === 0) {
          this.scheduleTone(190, 0.32, 'sawtooth', 0.23, 0.02, 320);
        }
      }, 280);
    }, 1350);
  }

  /**
   * Game 3 (Toy Factory): Circuit-breaker clunk + ascending power-up hum at 12s blackout end.
   */
  public playPowerRestoreClunk() {
    this.stopFactoryHackedBlackoutAudio();
    if (!this.enabled) return;
    this.scheduleNoiseBurst(0.075, 0.38, 0, 950, 2.2);
    this.scheduleTone(145, 0.14, 'square', 0.34, 0, 48);
    this.scheduleTone(120, 0.55, 'triangle', 0.32, 0.08, 660);
    this.scheduleTone(240, 0.52, 'sine', 0.24, 0.1, 880);
  }

  /**
   * Tactile wooden/plastic peg clack ("แตกๆๆๆ") when a wheel wedge boundary crosses the top pointer.
   * `speedFactor` in [0, 1] slightly modulates pitch and volume as the wheel decelerates.
   */
  public playWheelClack(speedFactor: number = 0.5) {
    if (!this.enabled) return;
    const clamped = Math.max(0, Math.min(1, speedFactor));
    const startPitch = 1050 + clamped * 320;
    const endPitch = 310 + clamped * 90;
    const vol = 0.22 + clamped * 0.12;

    // 1. Crisp plastic/wooden peg transient click
    this.scheduleNoiseBurst(0.018, vol * 0.9, 0, 2400 + clamped * 600, 3.2);
    // 2. Woody resonant knock body
    this.scheduleTone(startPitch, 0.026, 'triangle', vol, 0, endPitch);
    this.scheduleTone(startPitch * 0.52, 0.022, 'square', vol * 0.45, 0.002, endPitch * 0.5);
  }

  /**
   * Game 3 (Toy Factory) Final 10s Secret-Info Suspense Cue (`remainingSeconds <= 10`):
   * Rapid escalating heartbeat ("lub-dub") + tense pocket-watch clock tick before cards auto-lock.
   */
  public playPrepSuspensePulse(secondsLeft: number) {
    if (!this.enabled || secondsLeft <= 0 || secondsLeft > 10) return;
    const clamped = Math.max(1, Math.min(10, Math.round(secondsLeft)));
    const urgency = (10 - clamped) / 9; // 0.0 at 10s -> 1.0 at 1s

    // Crisp metallic pocket-watch tick on beat
    const tickFreq = 920 + Math.round(urgency * 540);
    const tickVol = 0.22 + urgency * 0.18;
    this.scheduleTone(tickFreq, 0.042, 'triangle', tickVol, 0);
    this.scheduleNoiseBurst(0.024, tickVol * 0.65, 0, 2800 + urgency * 900, 3.4);

    // Primary rapid heartbeat ("Lub-Dub")
    const heartVol = 0.34 + urgency * 0.2;
    const lubGap = Math.max(0.11, 0.18 - urgency * 0.06);
    this.scheduleTone(72 + urgency * 16, 0.11, 'sine', heartVol, 0.01, 36);
    this.scheduleTone(60 + urgency * 14, 0.13, 'sine', heartVol * 0.82, lubGap, 32);

    // Final 5 seconds: double-time second heartbeat + eerie synth tension pulse
    if (clamped <= 5) {
      const subUrgency = (6 - clamped) / 5;
      this.scheduleTone(280 + subUrgency * 260, 0.32, 'sawtooth', 0.1 + subUrgency * 0.1, 0.04, 420 + subUrgency * 360);
      this.scheduleTone(tickFreq * 1.15, 0.036, 'square', tickVol * 0.85, 0.48);
      this.scheduleTone(76 + subUrgency * 14, 0.1, 'sine', heartVol * 0.88, 0.49, 38);
      this.scheduleTone(64 + subUrgency * 12, 0.11, 'sine', heartVol * 0.72, 0.49 + lubGap, 34);
    }
  }

  /**
   * Game 2.2 Vertical Slot Machine Reel Mechanical Click:
   * Crisp stepper-motor / casino ratchet click as each Brutal Event card crosses the center payline.
   */
  public playSlotReelClick(speedFactor: number = 0.5) {
    if (!this.enabled) return;
    const clamped = Math.max(0, Math.min(1, speedFactor));
    const freq = 1220 + clamped * 460;
    const vol = 0.18 + clamped * 0.14;
    this.scheduleNoiseBurst(0.016, vol * 0.85, 0, 3100 + clamped * 700, 3.6);
    this.scheduleTone(freq, 0.024, 'square', vol * 0.75, 0, 380 + clamped * 120);
  }

  /**
   * Heavy mechanical brake lock-in clunk + cursed brass impact when the Slot Machine locks onto the chosen Brutal Event.
   */
  public playSlotLockClunk() {
    if (!this.enabled) return;
    this.scheduleNoiseBurst(0.09, 0.42, 0, 1400, 2.0);
    this.scheduleTone(160, 0.18, 'square', 0.45, 0, 52);
    this.scheduleTone(220, 0.42, 'sawtooth', 0.36, 0.06, 146.83);
    this.scheduleTone(329.63, 0.45, 'triangle', 0.34, 0.08, 220);
  }

  /**
   * Bright ascending two-tone bell chord played once when all required teams
   * have submitted/locked their action for the current question/phase.
   */
  public playAllTeamsLocked() {
    if (!this.enabled) return;
    this.scheduleTone(523.25, 0.22, 'triangle', 0.28, 0);
    this.scheduleTone(659.25, 0.24, 'sine', 0.26, 0.08);
    this.scheduleTone(783.99, 0.28, 'triangle', 0.28, 0.16);
    this.scheduleTone(1046.5, 0.42, 'sine', 0.32, 0.24);
  }

  /**
   * Game 4 Death Dice Beat 1A: Iron chains & padlock shatter open with metallic clang.
   */
  public playDeathDiceChainsShatter() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(2200);
    } catch {}
    this.scheduleNoiseBurst(0.14, 0.42, 0, 2600, 2.8);
    this.scheduleTone(1180, 0.16, 'square', 0.26, 0, 620);
    this.scheduleTone(1760, 0.22, 'triangle', 0.22, 0.05, 920);
    this.scheduleNoiseBurst(0.18, 0.36, 0.12, 3400, 3.4);
    this.scheduleTone(140, 0.24, 'sawtooth', 0.34, 0.06, 48);
  }

  /**
   * Game 4 Death Dice Beat 1B / 2A: Heavy 3D die slams onto the ritual stone altar.
   */
  public playDeathDiceSlam(heavy: boolean = true) {
    if (!this.enabled) return;
    this.scheduleTone(heavy ? 135 : 175, 0.22, 'triangle', heavy ? 0.52 : 0.38, 0, 36);
    this.scheduleTone(heavy ? 92 : 120, 0.18, 'sine', heavy ? 0.48 : 0.32, 0.02, 32);
    this.scheduleNoiseBurst(0.08, heavy ? 0.36 : 0.24, 0, 1200, 1.8);
    this.scheduleNoiseBurst(0.05, 0.18, 0.09, 2200, 2.5);
  }

  /**
   * Game 4 Death Dice Beat 2B: 1.2s swirling violet arcane mist tension hum.
   */
  public playDeathDiceIllusionMist() {
    if (!this.enabled) return;
    this.scheduleTone(233.08, 1.15, 'sine', 0.22, 0, 246.94);
    this.scheduleTone(238.5, 1.15, 'triangle', 0.18, 0, 261.63);
    this.scheduleTone(698.46, 0.85, 'sine', 0.14, 0.15, 880.0);
    this.scheduleNoiseBurst(0.95, 0.12, 0.08, 1650, 4.2);
  }

  /**
   * Game 4 Death Dice Beat 2C (💀4 Cursed Morph): Krampus laugh + dark fire whoosh + heavy slam!
   */
  public playDeathDiceSkullMorph() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(2000);
    } catch {}
    this.scheduleNoiseBurst(0.45, 0.44, 0, 900, 1.4);
    this.scheduleTone(160, 0.38, 'sawtooth', 0.44, 0.04, 42);
    this.playKrampusLaugh();
  }

  /**
   * Game 4 Death Dice Beat 2C (0 Miracle Shatter): Glass/crystal shatter + celestial chime!
   */
  public playDeathDiceMiracleShatter() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1600);
    } catch {}
    this.scheduleNoiseBurst(0.22, 0.45, 0, 4600, 1.8);
    this.scheduleNoiseBurst(0.18, 0.32, 0.08, 6200, 2.6);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      this.scheduleTone(f, 0.45, 'sine', 0.24, 0.12 + i * 0.07);
      this.scheduleTone(f * 2, 0.28, 'triangle', 0.12, 0.12 + i * 0.07);
    });
  }

  /**
   * Game 4 Death Dice Beat 3: Spectator Spell Beam (🔥 BUFF / ❄️ NERF / ⚖️ TIE).
   */
  public playDeathDiceSpellBeam(kind: 'BUFF' | 'NERF' | 'TIE') {
    if (!this.enabled) return;
    if (kind === 'BUFF') {
      this.scheduleNoiseBurst(0.42, 0.38, 0, 1300, 1.6);
      this.scheduleTone(180, 0.48, 'sawtooth', 0.38, 0, 520);
      this.scheduleTone(90, 0.45, 'square', 0.32, 0.05, 260);
    } else if (kind === 'NERF') {
      this.scheduleTone(1480, 0.52, 'sine', 0.28, 0, 440);
      this.scheduleTone(1174.66, 0.45, 'triangle', 0.22, 0.06, 392);
      this.scheduleNoiseBurst(0.32, 0.2, 0.04, 5200, 3.8);
    } else {
      this.scheduleTone(587.33, 0.35, 'triangle', 0.25, 0);
      this.scheduleTone(880, 0.4, 'sine', 0.22, 0.08);
    }
  }
  /**
   * Grand Finale: Dramatic GTA-style WASTED bass drop + metallic stamp + buzzer sting (/display only).
   */
  public playWastedStamp() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(1400);
    } catch {}
    // Deep sub-bass drop
    this.scheduleTone(110, 0.75, 'sine', 0.65, 0, 28);
    this.scheduleTone(82.4, 0.65, 'sawtooth', 0.34, 0.02, 32);
    // Heavy stamp impact noise + low buzzer sting
    this.scheduleNoiseBurst(0.24, 0.55, 0.02, 650, 1.2);
    this.scheduleTone(146.83, 0.45, 'square', 0.22, 0.08, 110);
  }

  /**
   * Grand Finale: Suspense snare drumroll + rising heartbeat tension before revealing rank (/display only).
   */
  public playFinaleDrumroll() {
    if (!this.enabled) return;
    for (let i = 0; i < 10; i++) {
      const t = i * 0.065;
      const vol = 0.14 + (i / 10) * 0.24;
      this.scheduleNoiseBurst(0.055, vol, t, 1700 + i * 160, 2.2);
    }
    this.scheduleTone(190, 0.65, 'sawtooth', 0.18, 0.05, 440);
  }

  /**
   * Grand Finale: Triumphant #1 Champion orchestral victory fanfare + fireworks sparkle + applause (/display only).
   */
  public playChampionFanfare() {
    if (!this.enabled) return;
    try {
      bgmEngine.duck(2400);
    } catch {}
    // Triumphant C-major brass fanfare arpeggio + grand sustained chord
    const fanfare = [
      { f: 523.25, t: 0.0, d: 0.18 },
      { f: 659.25, t: 0.14, d: 0.18 },
      { f: 783.99, t: 0.28, d: 0.22 },
      { f: 1046.5, t: 0.46, d: 0.95 },
    ];
    fanfare.forEach(({ f, t, d }) => {
      this.scheduleTone(f, d, 'triangle', 0.36, t);
      this.scheduleTone(f * 0.5, d, 'sawtooth', 0.18, t);
    });
    // Grand sustained chord
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
      this.scheduleTone(f, 1.4, 'sine', 0.2, 0.5);
    });
    // Fireworks crackle + warm applause noise swell
    this.scheduleNoiseBurst(0.28, 0.32, 0.48, 3800, 1.4);
    this.scheduleNoiseBurst(0.24, 0.28, 0.82, 4600, 1.8);
    this.scheduleNoiseBurst(1.1, 0.22, 0.6, 1800, 0.9);
  }
}

export const soundFX = new SoundManager();

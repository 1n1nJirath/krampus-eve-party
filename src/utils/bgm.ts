// Main BGM (Background Music) Engine for "The Krampus Eve"
// Strictly scoped to /display (ProjectorDisplay) ONLY — never plays on /admin or /play.
// Completely separated from SFX (sound.ts) with atomic stop/mute and self-terminating notes
// so audio can NEVER get stuck or drone indefinitely.

import { isDisplayAudioAllowed } from './audioGate';

export type BgmTrack = 'LOUNGE' | 'SUSPENSE' | 'PANIC' | 'VICTORY' | 'OFF';
export type Game4BgmMode = 'OFF' | 'PART1_TRIVIA' | 'MINIGAME' | 'PART2_NORMAL' | 'PART2_CLIMAX' | 'FINALE';

const MAIN_BGM_FILE = '/audio/bgm-lounge.mp3';

type BgmListener = (state: {
  currentTrack: BgmTrack;
  isPlaying: boolean;
  volume: number;
  autoMode: boolean;
  isUsingFallback: boolean;
  muted: boolean;
}) => void;

class BgmManager {
  private audioElement: HTMLAudioElement | null = null;
  private currentTrack: BgmTrack = 'OFF';
  private volume: number = 0.3;
  private muted: boolean = false;
  private hostEnabled: boolean = true;
  private displayMounted: boolean = false;
  private autoMode: boolean = true;
  private isUsingFallback: boolean = false;
  private listeners: Set<BgmListener> = new Set();
  private playSessionId: number = 0;

  // Web Audio Fallback Synthesizer (Self-terminating short music-box notes — never continuous drones)
  private audioCtx: AudioContext | null = null;
  private synthGain: GainNode | null = null;
  private activeOscillators: Set<OscillatorNode> = new Set();
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private noteStep: number = 0;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  private isDucked: boolean = false;
  private game4Mode: Game4BgmMode = 'OFF';
  private game4LoopTimer: ReturnType<typeof setInterval> | null = null;
  private game4Step: number = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const savedVol = localStorage.getItem('krampus_bgm_vol');
      if (savedVol !== null) {
        const v = parseFloat(savedVol);
        if (!isNaN(v)) this.volume = Math.max(0, Math.min(1, v));
      }
      const savedMuted = localStorage.getItem('krampus_bgm_muted');
      if (savedMuted !== null) {
        this.muted = savedMuted === 'true';
      }
    }
  }

  public subscribe(listener: BgmListener): () => void {
    this.listeners.add(listener);
    this.notify();
    return () => this.listeners.delete(listener);
  }

  private isEffectivelyAllowed(): boolean {
    return isDisplayAudioAllowed() && this.displayMounted && this.hostEnabled && !this.muted;
  }

  private notify() {
    const info = {
      currentTrack: this.currentTrack,
      isPlaying: this.currentTrack !== 'OFF' && this.isEffectivelyAllowed(),
      volume: this.volume,
      autoMode: this.autoMode,
      isUsingFallback: this.isUsingFallback,
      muted: this.muted || !this.hostEnabled,
    };
    this.listeners.forEach((l) => {
      try {
        l(info);
      } catch (err) {
        console.error('[BGM] Listener error', err);
      }
    });
  }

  /**
   * Called ONLY by ProjectorDisplay (/display) on mount/unmount.
   * Ensures BGM never plays on /admin, /play, or any other route.
   */
  public setDisplayMounted(mounted: boolean) {
    this.displayMounted = mounted;
    if (!mounted) {
      this.stop();
    } else if (this.isEffectivelyAllowed()) {
      this.playTrack('LOUNGE');
    } else {
      this.notify();
    }
  }

  /**
   * Synced with global Host `state.bgmEnabled`.
   */
  public setHostEnabled(enabled: boolean) {
    if (this.hostEnabled === enabled) return;
    this.hostEnabled = enabled;
    if (!enabled) {
      this.stop();
    } else if (this.isEffectivelyAllowed()) {
      this.playTrack('LOUNGE');
    } else {
      this.notify();
    }
  }

  public setAutoMode(auto: boolean) {
    this.autoMode = auto;
    this.notify();
  }

  public getAutoMode(): boolean {
    return this.autoMode;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    const effectiveVol = this.isEffectivelyAllowed() ? this.volume : 0;
    if (this.audioElement) {
      this.audioElement.volume = effectiveVol;
    }
    if (this.synthGain && this.audioCtx) {
      this.synthGain.gain.setValueAtTime(effectiveVol * 0.14, this.audioCtx.currentTime);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('krampus_bgm_vol', String(this.volume));
    }
    this.notify();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('krampus_bgm_muted', String(this.muted));
    }
    if (this.muted) {
      this.stop();
    } else if (this.isEffectivelyAllowed()) {
      this.playTrack('LOUNGE');
    } else {
      this.notify();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return !this.muted;
  }

  public isMuted(): boolean {
    return this.muted || !this.hostEnabled;
  }

  public getCurrentTrack(): BgmTrack {
    return this.currentTrack;
  }

  /**
   * Plays the single Main BGM track on /display only.
   */
  public async playTrack(track: BgmTrack = 'LOUNGE') {
    if (track === 'OFF' || !this.isEffectivelyAllowed()) {
      this.stop();
      return;
    }

    // Always normalize to Main BGM ('LOUNGE') per user preference ("BG main at display อันอื่นไม่ต้อง")
    const mainTrack: Exclude<BgmTrack, 'OFF'> = 'LOUNGE';

    if (
      this.currentTrack === mainTrack &&
      ((this.audioElement && !this.audioElement.paused) ||
        (this.isUsingFallback && this.loopTimer !== null))
    ) {
      return;
    }

    const sessionId = ++this.playSessionId;
    this.stopFallbackSynth();

    try {
      if (!this.audioElement) {
        this.audioElement = new Audio();
        this.audioElement.loop = true;
      }

      if (!this.audioElement.src.endsWith(MAIN_BGM_FILE)) {
        this.audioElement.src = MAIN_BGM_FILE;
      }
      this.audioElement.volume = this.isEffectivelyAllowed() ? this.volume : 0;

      const playPromise = this.audioElement.play();
      if (playPromise !== undefined) {
        await playPromise;
      }

      // Guard against race condition if stop() or mute happened while awaiting play()
      if (sessionId !== this.playSessionId || !this.isEffectivelyAllowed()) {
        this.audioElement.pause();
        return;
      }

      this.currentTrack = mainTrack;
      this.isUsingFallback = false;
      this.notify();
    } catch {
      // Guard against race condition if stop() or mute happened before catch
      if (sessionId !== this.playSessionId || !this.isEffectivelyAllowed()) {
        return;
      }
      this.currentTrack = mainTrack;
      this.isUsingFallback = true;
      this.startFallbackMusicBox();
      this.notify();
    }
  }

  public stop() {
    this.playSessionId += 1;
    this.currentTrack = 'OFF';
    if (this.duckTimer) {
      clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    this.isDucked = false;
    if (this.audioElement) {
      try {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.stopFallbackSynth();
    this.stopGame4TensionSynth();
    this.notify();
  }

  /**
   * Temporarily ducks BGM for critical SFX (e.g., 00:00 Timeout Gong/Buzzer).
   */
  public duck(durationMs: number = 1600) {
    if (!this.isEffectivelyAllowed() || this.currentTrack === 'OFF') return;
    if (this.duckTimer) {
      clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    this.isDucked = true;
    const duckedVol = Math.max(0, this.volume * 0.08);
    if (this.audioElement) {
      this.audioElement.volume = duckedVol;
    }
    if (this.synthGain && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.synthGain.gain.cancelScheduledValues(now);
      this.synthGain.gain.setValueAtTime(duckedVol * 0.14, now);
    }

    this.duckTimer = setTimeout(() => {
      this.duckTimer = null;
      this.isDucked = false;
      if (!this.isEffectivelyAllowed()) return;
      if (this.audioElement) {
        this.audioElement.volume = this.volume;
      }
      if (this.synthGain && this.audioCtx) {
        const restoreNow = this.audioCtx.currentTime;
        this.synthGain.gain.setValueAtTime(this.volume * 0.14, restoreNow);
      }
    }, durationMs);
  }

  /**
   * Synchronizes Main BGM on /display only.
   */
  public syncWithGameState(
    _stage?: string,
    _status?: string,
    _secondsLeft?: number | null,
    _isBriefing?: boolean
  ) {
    if (!this.isEffectivelyAllowed()) {
      this.stop();
      return;
    }
    if (!this.autoMode) return;
    if (this.game4Mode !== 'OFF') return;
    this.playTrack('LOUNGE');
  }

  /**
   * Adaptive Dark Gothic Tension BGM for Game 4 & Finale (only on /display).
   * Strictly honors BGM mute toggle and volume slider with guaranteed cleanup.
   */
  public setGame4BgmMode(mode: Game4BgmMode) {
    if (mode === this.game4Mode && (mode === 'OFF' || this.game4LoopTimer !== null)) {
      return;
    }
    this.game4Mode = mode;
    this.stopGame4TensionSynth();

    if (mode === 'OFF' || !this.isEffectivelyAllowed() || !this.autoMode) {
      if (mode === 'OFF' && this.isEffectivelyAllowed() && this.autoMode) {
        this.playTrack('LOUNGE');
      }
      return;
    }

    if (this.audioElement && !this.audioElement.paused) {
      try {
        this.audioElement.pause();
      } catch {
        // ignore
      }
    }
    this.stopFallbackSynth();
    this.initSynthContext();
    if (!this.audioCtx || !this.synthGain) return;

    if (mode === 'FINALE') {
      this.playFinaleVictoryFanfare();
      return;
    }

    const intervalMs =
      mode === 'PART1_TRIVIA'
        ? 416
        : mode === 'MINIGAME'
        ? 288
        : mode === 'PART2_CLIMAX'
        ? 220
        : 268;

    const minorNotes = [220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 246.94, 329.63];
    const climaxNotes = [220.0, 329.63, 349.23, 415.3, 440.0, 349.23, 329.63, 246.94];

    const tick = () => {
      if (!this.isEffectivelyAllowed() || this.game4Mode === 'OFF' || !this.audioCtx || !this.synthGain) {
        this.stopGame4TensionSynth();
        return;
      }
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const step = this.game4Step++;
      const vol = this.isDucked ? this.volume * 0.08 : this.volume;
      this.synthGain.gain.setValueAtTime(Math.max(0.001, vol * 0.22), now);

      const notes = mode === 'PART2_CLIMAX' ? climaxNotes : minorNotes;
      const freq = notes[step % notes.length];

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = mode === 'PART2_CLIMAX' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(mode === 'PART2_CLIMAX' ? freq * 1.5 : freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(mode === 'PART2_CLIMAX' ? 0.26 : 0.34, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + (mode === 'PART2_CLIMAX' ? 0.16 : 0.32));
      osc.connect(g);
      g.connect(this.synthGain);
      this.activeOscillators.add(osc);
      osc.onended = () => {
        this.activeOscillators.delete(osc);
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.35);

      const beatHit =
        mode === 'PART1_TRIVIA' ? step % 2 === 0 : mode === 'MINIGAME' || step % 2 === 0;
      if (beatHit) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = 'sine';
        const startHz = mode === 'MINIGAME' ? 92 : 64;
        bass.frequency.setValueAtTime(startHz, now);
        bass.frequency.exponentialRampToValueAtTime(32, now + 0.16);
        bg.gain.setValueAtTime(0.42, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        bass.connect(bg);
        bg.connect(this.synthGain);
        this.activeOscillators.add(bass);
        bass.onended = () => {
          this.activeOscillators.delete(bass);
          try {
            bass.disconnect();
            bg.disconnect();
          } catch {
            // ignore
          }
        };
        bass.start(now);
        bass.stop(now + 0.2);
      }
    };

    tick();
    this.game4LoopTimer = setInterval(tick, intervalMs);
  }

  private playFinaleVictoryFanfare() {
    if (!this.audioCtx || !this.synthGain || !this.isEffectivelyAllowed()) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const vol = Math.max(0.001, this.volume * 0.28);
    this.synthGain.gain.setValueAtTime(vol, now);

    const chord = [
      { f: 523.25, t: 0, d: 0.28 },
      { f: 659.25, t: 0.14, d: 0.28 },
      { f: 783.99, t: 0.28, d: 0.32 },
      { f: 1046.5, t: 0.44, d: 0.9 },
      { f: 523.25, t: 0.44, d: 0.9 },
    ];
    chord.forEach((n) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.45, now + n.t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(g);
      g.connect(this.synthGain!);
      this.activeOscillators.add(osc);
      osc.onended = () => {
        this.activeOscillators.delete(osc);
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.05);
    });
  }

  public playWastedBassDrop() {
    if (!this.isEffectivelyAllowed()) return;
    this.initSynthContext();
    if (!this.audioCtx || !this.synthGain) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    this.synthGain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.35), now);

    const sub = ctx.createOscillator();
    const g = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.75);
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    sub.connect(g);
    g.connect(this.synthGain);
    this.activeOscillators.add(sub);
    sub.onended = () => {
      this.activeOscillators.delete(sub);
      try {
        sub.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    sub.start(now);
    sub.stop(now + 0.85);
  }

  private stopGame4TensionSynth() {
    if (this.game4LoopTimer) {
      clearInterval(this.game4LoopTimer);
      this.game4LoopTimer = null;
    }
    this.game4Step = 0;
  }

  // --- Self-Terminating Dark-Christmas Music Box Arpeggio Fallback ---
  private initSynthContext() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
        this.synthGain = this.audioCtx.createGain();
        this.synthGain.gain.setValueAtTime(this.volume * 0.14, this.audioCtx.currentTime);
        this.synthGain.connect(this.audioCtx.destination);
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  /** The first click on /display lets the music that was held back start. */
  public unlock() {
    this.audioCtx?.resume().catch(() => {});
  }

  private startFallbackMusicBox() {
    this.stopFallbackSynth();
    if (!this.isEffectivelyAllowed()) return;
    this.initSynthContext();
    if (!this.audioCtx || !this.synthGain) return;

    // Gentle Christmas Manor music-box melody notes (A minor / E5 celesta arpeggio)
    const melody = [
      220.0, 261.63, 329.63, 392.0, 329.63, 261.63,
      196.0, 246.94, 293.66, 349.23, 293.66, 246.94,
      174.61, 220.0, 261.63, 329.63, 261.63, 220.0,
      164.81, 196.0, 246.94, 311.13, 246.94, 196.0,
    ];

    const playSinglePluck = () => {
      if (!this.isEffectivelyAllowed() || !this.audioCtx || !this.synthGain) {
        this.stopFallbackSynth();
        return;
      }
      const now = this.audioCtx.currentTime;
      const freq = melody[this.noteStep % melody.length];
      this.noteStep = (this.noteStep + 1) % melody.length;

      const osc = this.audioCtx.createOscillator();
      const noteGain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const currentVol = this.isDucked ? this.volume * 0.08 : this.volume;
      this.synthGain.gain.setValueAtTime(currentVol * 0.14, now);

      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(0.35, now + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      osc.connect(noteGain);
      noteGain.connect(this.synthGain);

      this.activeOscillators.add(osc);
      osc.onended = () => {
        this.activeOscillators.delete(osc);
        try {
          osc.disconnect();
          noteGain.disconnect();
        } catch {
          // ignore
        }
      };

      osc.start(now);
      // Every note is strictly self-terminating after 0.55s — can NEVER get stuck!
      osc.stop(now + 0.55);
    };

    playSinglePluck();
    this.loopTimer = setInterval(playSinglePluck, 650);
  }

  private stopFallbackSynth() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore
      }
    });
    this.activeOscillators.clear();
    if (this.synthGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.synthGain.gain.cancelScheduledValues(now);
        this.synthGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
  }
}

export const bgmEngine = new BgmManager();

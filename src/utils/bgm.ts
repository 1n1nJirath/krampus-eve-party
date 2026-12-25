// Background music of "The Krampus Eve". Plays on /display only, never on /admin or /play.
// Sound effects live in sound.ts.

import { isDisplayAudioAllowed } from './audioGate';
import { joinLoop } from './loopJoint';

/** Length in seconds of every loop in public/audio/music, needed to repeat an MP3 without a gap. */
const LOOP_SECONDS = {
  'doors1-calm': 40.0,
  'doors1-tense': 27.826,
  'doors2-calm': 36.923,
  'doors2-tense': 25.6,
  'doors3-calm': 45.714,
  'doors3-tense': 24.0,
  'cinema1-calm': 28.8,
  'cinema1-tense': 29.091,
  'cinema2-calm': 21.818,
  'cinema2-tense': 26.667,
  'cinema3-calm': 24.0,
  'cinema3-tense': 27.273,
  'toys-calm': 30.682,
  'toys-memory-tense': 33.75,
  'toys-sort-tense': 35.217,
  'gallows-calm': 24.0,
  'gallows-tense': 27.429,
  'dice-calm': 25.0,
  'dice-tense': 25.263,
  'wine-calm': 25.714,
  'wine-tense': 32.727,
  'ladder-calm': 33.103,
  'ladder-tense': 35.122,
  'bargain-tense': 30.476,
  'bargain-show': 24.828,
  'dare-calm': 22.857,
  'dare-tense': 26.667,
  'split-calm': 27.692,
  'split-tense': 27.429,
  'stairs-calm': 28.8,
  'stairs-tense': 31.579,
  'stairs-close-tense': 31.304,
  lobby: 31.304,
  guests: 38.4,
  mansion: 63.158,
  money: 27.826,
  finale: 17.778,
  map: 36.923,
  break: 41.538,
  elf: 25.263,
  'elf-draw': 12.0,
  auction: 24.545,
  'doors-good': 13.913,
  'doors-bad': 22.857,
  'doors-result': 30.476,
  wheel: 18.947,
  slots: 22.857,
  attack: 21.818,
  'cinema-result': 20.0,
  'toys-box': 22.5,
  'toys-box-tense': 30.0,
  'toys-judge': 23.478,
  'toys-result': 27.0,
  'gallows-result': 18.462,
  'minigame-draw': 12.973,
  'dice-show': 24.0,
  'wine-show': 13.846,
  'ladder-show': 13.333,
  'dare-show': 17.143,
  'split-show': 20.0,
  'stairs-intro': 21.818,
  'stairs-run': 32.727,
  'stairs-hunt': 29.388,
  podium: 25.263,
  'doors-think': 20.87,
  'cinema-think': 20.0,
  'toys-think': 25.714,
  'gallows-think': 22.857,
  'stairs-think': 20.87,
} as const;

type TrackName = keyof typeof LOOP_SECONDS;
export type BgmTrack = TrackName;

/**
 * Music may start a little late but must never stutter, so it keeps this much sound ready. The
 * default is about 0.01 s, which a computer that slows down while nobody touches it can miss.
 */
const BUFFER_SEC = 0.1;
const FADE_SEC = 0.7;
/** Tense tracks build up; their last bar meets the countdown music, which takes over at 10 seconds. */
const COUNTDOWN_MS = 10_000;
/** Decoded music is big (about 10 MB a track), so only the latest few stay in memory. */
const MAX_DECODED = 5;

interface BgmInfo {
  currentTrack: BgmTrack | 'OFF';
  volume: number;
  muted: boolean;
}

interface Loop {
  buffer: AudioBuffer;
  loopStart: number;
  loopEnd: number;
}

interface Playing {
  track: TrackName;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class BgmManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private playing: Playing | null = null;
  private wanted: { track: TrackName; peakAt: number | null } | null = null;
  private decoded = new Map<TrackName, Promise<Loop>>();
  private volume = 0.3;
  private muted = false;
  private hostEnabled = true;
  private displayMounted = false;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  private duckLevel = 1;
  /** Something else plays instead, such as the GM's own video */
  private isReplaced = false;
  private levelListeners = new Set<(level: number) => void>();
  private listeners = new Set<(info: BgmInfo) => void>();

  constructor() {
    if (typeof window === 'undefined') return;
    const savedVolume = parseFloat(localStorage.getItem('krampus_bgm_vol') ?? '');
    if (!isNaN(savedVolume)) this.volume = Math.max(0, Math.min(1, savedVolume));
    this.muted = localStorage.getItem('krampus_bgm_muted') === 'true';
  }

  public getInfo(): BgmInfo {
    return {
      currentTrack: this.playing?.track ?? 'OFF',
      volume: this.volume,
      muted: this.isMuted(),
    };
  }

  public subscribe(listener: (info: BgmInfo) => void): () => void {
    this.listeners.add(listener);
    listener(this.getInfo());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const info = this.getInfo();
    this.listeners.forEach((listener) => listener(info));
  }

  private isAllowed(): boolean {
    return isDisplayAudioAllowed() && this.displayMounted && this.hostEnabled && !this.muted;
  }

  /** Called only by ProjectorDisplay (/display), so no other page ever plays music. */
  public setDisplayMounted(mounted: boolean) {
    this.displayMounted = mounted;
    this.refresh();
  }

  /** Synced with the Host's `state.bgmEnabled`. */
  public setHostEnabled(enabled: boolean) {
    if (this.hostEnabled === enabled) return;
    this.hostEnabled = enabled;
    this.refresh();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem('krampus_bgm_muted', String(muted));
    this.refresh();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return !this.muted;
  }

  public isMuted(): boolean {
    return this.muted || !this.hostEnabled;
  }

  public setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    localStorage.setItem('krampus_bgm_vol', String(this.volume));
    this.applyVolume(0.05);
    this.notify();
  }

  public getVolume(): number {
    return this.volume;
  }

  private refresh() {
    if (this.isAllowed()) {
      if (this.wanted) this.playTrack(this.wanted.track, { peakAt: this.wanted.peakAt });
    } else {
      this.fadeOut(0.1);
    }
    this.notify();
  }

  private getContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined' && window.AudioContext) {
      this.ctx = new window.AudioContext({ latencyHint: BUFFER_SEC });
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyVolume(0);
    }
    return this.ctx;
  }

  /** The first click on /display lets the music that was held back start. */
  public unlock() {
    this.ctx?.resume().catch(() => {});
  }

  /** 0.3, the volume everybody starts with, should sit clearly under a voice but still be heard. */
  public getLevel(): number {
    return Math.min(1, this.volume * 1.8) * this.duckLevel;
  }

  /** Lets music that isn't played here go up and down with the rest. */
  public followLevel(listener: (level: number) => void): () => void {
    this.levelListeners.add(listener);
    return () => this.levelListeners.delete(listener);
  }

  /** Holds the game's own music back while something else plays, and brings it back afterwards. */
  public setReplaced(isReplaced: boolean) {
    if (this.isReplaced === isReplaced) return;
    this.isReplaced = isReplaced;
    if (isReplaced) this.fadeOut(FADE_SEC);
    else this.refresh();
  }

  private applyVolume(rampSec: number) {
    const target = this.getLevel();
    this.levelListeners.forEach((listener) => listener(target));
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const gain = this.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(target, now + rampSec);
  }

  private load(track: TrackName): Promise<Loop> | null {
    const known = this.decoded.get(track);
    if (known) {
      this.decoded.delete(track);
      this.decoded.set(track, known);
      return known;
    }
    const ctx = this.getContext();
    if (!ctx) return null;
    const loading = fetch(`/audio/music/${track}.mp3`)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} for ${track}`);
        return res.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => ({ buffer, ...joinLoop(buffer, LOOP_SECONDS[track]) }));
    // Forget a failed download, so the next cue tries again
    loading.catch(() => this.decoded.delete(track));
    this.decoded.set(track, loading);
    for (const old of this.decoded.keys()) {
      if (this.decoded.size <= MAX_DECODED) break;
      this.decoded.delete(old);
    }
    return loading;
  }

  public preload(track: BgmTrack) {
    if (this.isAllowed()) this.load(track)?.catch(() => {});
  }

  /**
   * Crossfades to a track, or leaves it alone if it already plays. `peakAt` (ms, in `Date.now()` time)
   * is when a clock runs out: the loop starts at the point that makes it peak 10 seconds before.
   */
  public async playTrack(track: BgmTrack, { peakAt = null }: { peakAt?: number | null } = {}) {
    this.wanted = { track, peakAt };
    if (!this.isAllowed() || this.isReplaced || this.playing?.track === track) return;
    let loop: Loop | undefined;
    try {
      loop = await this.load(track)?.then((l) => l);
    } catch {
      console.warn(`[BGM] Could not load ${track}`);
    }
    // Another track may have been asked for, or the music switched off, while this one loaded
    if (this.wanted?.track !== track || !this.isAllowed() || this.isReplaced) return;
    if (this.playing?.track === track) return;
    this.fadeOut(FADE_SEC);
    if (!loop || !this.ctx || !this.master) return;

    const now = this.ctx.currentTime;
    const { loopStart, loopEnd } = loop;
    const length = loopEnd - loopStart;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = loop.buffer;
    source.loop = true;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd;
    source.connect(gain);
    gain.connect(this.master);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_SEC);
    const secToPeak = peakAt === null ? 0 : Math.max(0, peakAt - Date.now() - COUNTDOWN_MS) / 1000;
    source.start(now, loopStart + ((length - (secToPeak % length)) % length));
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    this.playing = { track, source, gain };
    this.notify();
  }

  private fadeOut(seconds: number) {
    const old = this.playing;
    this.playing = null;
    if (!old || !this.ctx) return;
    const now = this.ctx.currentTime;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + seconds);
    old.source.stop(now + seconds + 0.05);
  }

  public stop() {
    this.fadeOut(0.1);
    this.notify();
  }

  /** Turns the music down for a while, so an important sound stands out. */
  public duck(durationMs: number = 1600, level: number = 0.12) {
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.duckLevel = level;
    this.applyVolume(0.12);
    this.duckTimer = setTimeout(() => {
      this.duckTimer = null;
      this.duckLevel = 1;
      this.applyVolume(0.5);
    }, durationMs);
  }
}

export const bgmEngine = new BgmManager();

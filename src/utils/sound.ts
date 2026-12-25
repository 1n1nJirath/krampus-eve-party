// Sound effects of "The Krampus Eve". They play on /display only, like the music in bgm.ts.
// Every sound is a file in public/audio; its README says how they were made.

import type { SoundboardSfxType } from '../types/game';
import type { RoomFlavour } from '../logic/screenSounds';
import { bgmEngine } from './bgm';
import { isDisplayAudioAllowed } from './audioGate';

const SFX_NAMES = [
  'all-locked', 'auction-knock', 'auction-open', 'bid', 'bid-big', 'elf-chooses', 'elf-giggle', 'elves-arrive',
  'gang-here', 'gift-burst', 'gift-crane', 'gift-drop', 'gift-peek', 'gift-shake', 'gangs-all-here', 'mansion-ajar', 'mansion-enter', 'mansion-gate', 'mansion-knock', 'sold', 'write',
  'axe-air', 'axe-swing', 'chain-yank', 'choice-right', 'choice-scatter', 'dice-land', 'dice-roll', 'dice-toss', 'fire-burst',
  'bribe-offer', 'bribe-taken', 'friend-dragged', 'letter-open',
  'bridge-step', 'chain-step', 'end-swap', 'hole-drag', 'rope-swap', 'rope-tangle', 'hole-in', 'hole-out', 'ladder-blow', 'finger-snap', 'snap-ready', 'snap-return', 'snap-rewind', 'pot-burst', 'pot-grab', 'rope-step', 'wine-poison', 'wine-safe', 'wine-sip',
  'answer-cinema', 'answer-gallows', 'answer-stairs', 'answer-toys',
  'bell', 'blackout-hit', 'blackout-loop', 'bomb', 'bomb-throw', 'buzzer',
  'chains', 'champion', 'climb', 'coin-down', 'coin-up', 'door-doom', 'door-knock', 'door-safe',
  'doors-open', 'drumroll', 'elf-draw', 'fail', 'fanfare', 'hack-cut', 'hack-dark', 'hack-loop', 'hack-reboot', 'heart-lost', 'laugh',
  'journey-cinema', 'journey-doors', 'journey-gallows', 'journey-toys',
  'lock', 'lose-cinema',
  'lose-gallows', 'lose-toys', 'miracle', 'mist', 'page', 'power-on', 'question-cinema',
  'question-doors', 'question-gallows', 'question-stairs', 'question-toys', 'reel-click', 'reel-loop', 'reel-stop',
  'reveal', 'riser', 'scene', 'shield', 'skull', 'slam', 'slam-light', 'sneak', 'spell-down',
  'spell-even', 'spell-up', 'stairs-caught', 'stairs-cheer', 'stairs-collapse', 'stairs-crown', 'stairs-ghost-hop',
  'stairs-hop-1', 'stairs-hop-2', 'stairs-hop-3', 'stairs-possess', 'stairs-roar', 'stairs-slip', 'stairs-stay', 'stairs-stomp',
  'stamp', 'tick', 'tick-urgent', 'time-add', 'toy-bad', 'toy-good',
  'trick-blow', 'trick-bribe', 'trick-burst', 'trick-caught', 'trick-chase', 'trick-crash', 'trick-gale',
  'trick-heartbeat', 'trick-inhale', 'trick-kick', 'trick-paid', 'trick-pant', 'trick-peel', 'trick-pump',
  'trick-punch', 'trick-scratch', 'trick-slide', 'trick-snigger', 'trick-spotted', 'trick-stop', 'trick-tada',
  'trick-tiptoe', 'trick-wake', 'trick-wind-up',
  'wheel-arrow', 'wheel-hop', 'wheel-launch',
  'wheel-peg', 'wheel-stall', 'wheel-tense', 'wheel-whir-loop',
  'win-cinema', 'win-gallows', 'win-toys',
  'ad-jingle', 'film-burn', 'film-roll', 'fuse-dud',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

/** Sounds that need the music out of the way, and for how many ms. */
const DUCK_MS: Partial<Record<SfxName, number>> = {
  reveal: 1500,
  'question-cinema': 2200,
  'question-doors': 2200,
  'question-gallows': 2400,
  'question-stairs': 2000,
  'question-toys': 2200,
  'answer-cinema': 1800,
  'answer-gallows': 1800,
  'answer-stairs': 1800,
  'answer-toys': 1800,
  'win-cinema': 2300,
  'win-gallows': 2300,
  'win-toys': 2300,
  'lose-cinema': 2700,
  'lose-gallows': 2700,
  'lose-toys': 2700,
  'door-safe': 3200,
  'door-doom': 3700,
  'doors-open': 2800,
  'elf-draw': 4500,
  'elves-arrive': 3200,
  'gangs-all-here': 2600,
  'journey-cinema': 5600,
  'journey-doors': 5600,
  'journey-gallows': 5600,
  'journey-toys': 5600,
  'mansion-ajar': 3000,
  'mansion-gate': 3200,
  'mansion-knock': 1500,
  'mansion-enter': 3400,
  'auction-open': 1700,
  'bid-big': 1200,
  sold: 2500,
  'elf-chooses': 2400,
  'gift-burst': 2200,
  'gift-shake': 2100,
  fanfare: 2200,
  drumroll: 2600,
  laugh: 2300,
  fail: 2400,
  buzzer: 900,
  champion: 4600,
  'stairs-stay': 1400,
  'stairs-slip': 1500,
  'stairs-possess': 2700,
  'stairs-roar': 1600,
  'stairs-caught': 2300,
  'stairs-crown': 2700,
  stamp: 1500,
  'trick-heartbeat': 5200,
  'trick-tada': 2600,
  'trick-scratch': 1400,
  'trick-chase': 3300,
  'trick-gale': 1600,
  'trick-punch': 1500,
  skull: 2000,
  'choice-scatter': 1100,
  'chain-yank': 1100,
  'axe-swing': 1100,
  'fire-burst': 1100,
  'finger-snap': 1600,
  'snap-return': 1300,
  'ladder-blow': 1500,
  'bribe-offer': 1900,
  'bribe-taken': 3000,
  'friend-dragged': 1800,
  'choice-right': 2100,
  'dice-roll': 2400,
  'wine-sip': 1700,
  'wine-poison': 1700,
  'wine-safe': 1400,
  'pot-burst': 1700,
  'pot-grab': 1500,
  miracle: 1800,
  'blackout-hit': 1800,
};

const SOUNDBOARD: Record<Exclude<SoundboardSfxType, 'TIMEOUT_GONG'>, SfxName> = {
  DRUMROLL: 'drumroll',
  FANFARE: 'fanfare',
  KRAMPUS_LAUGH: 'laugh',
  FAIL_HORN: 'fail',
};

const ROOMS: RoomFlavour[] = ['doors', 'cinema', 'toys', 'gallows', 'stairs'];

/** `countdown.mp3` and every `countdown-<room>.mp3` are one bar per second for the last 10 seconds. */
const COUNTDOWN_MS = 10_000;
const COUNTDOWN_MAX_DRIFT_MS = 150;
const MASTER_GAIN = 0.95;

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export interface PlayOptions {
  volume?: number;
  /** 1 is normal; higher is faster and higher pitched. */
  rate?: number;
  delayMs?: number;
}

class SoundManager {
  private buffers = new Map<string, AudioBuffer>();
  private isLoading = false;
  private voices = new Set<Voice>();
  private loops = new Map<SfxName, Voice>();
  private countdown: (Voice & { startedAt: number }) | null = null;
  private knock: Voice | null = null;
  private lastTimeUpAt = 0;
  private room: RoomFlavour | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private _enabled = true;

  public get enabled(): boolean {
    return this._enabled && isDisplayAudioAllowed();
  }

  public setEnabled(enabled: boolean) {
    this._enabled = enabled;
    if (!enabled) this.stopAll();
  }

  /** Fetches every sound ahead of time, so none is ever late. */
  public async preload() {
    const ctx = this.getContext(true);
    if (!ctx || this.isLoading) return;
    this.isLoading = true;
    const load = async (name: string, url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      this.buffers.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
    };
    const results = await Promise.allSettled([
      load('countdown', '/audio/countdown.mp3'),
      load('time-up', '/audio/time-up.mp3'),
      ...ROOMS.flatMap((room) =>
        ['countdown', 'time-up'].map((n) => load(`${n}-${room}`, `/audio/${n}-${room}.mp3`))
      ),
      ...SFX_NAMES.map((name) => load(name, `/audio/sfx/${name}.mp3`)),
    ]);
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length > 0) {
      console.warn(`[SFX] ${failed.length} sounds could not be loaded`);
      // The next call tries again
      this.isLoading = false;
    }
  }

  /** Browsers keep a page silent until somebody clicks it or presses a key. */
  public isWaitingForClick(): boolean {
    return this.getContext(true)?.state === 'suspended';
  }

  public async unlock() {
    await this.getContext(true)?.resume().catch(() => {});
  }

  private getContext(evenIfSilent = false): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined' || !window.AudioContext) return null;
    if (!this.ctx) {
      this.ctx = new window.AudioContext();
      // Keeps several big sounds at once from distorting
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.16;
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_GAIN;
      this.master.connect(limiter);
      limiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      // Sounds asked for before the first click would pile up and all go off at that click
      if (!evenIfSilent && navigator.userActivation?.hasBeenActive === false) return null;
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private start(
    name: string,
    { volume = 1, rate = 1, delayMs = 0 }: PlayOptions,
    loop = false,
    offset = 0
  ): Voice | null {
    const ctx = this.getContext();
    const buffer = this.buffers.get(name);
    if (!ctx || !this.master || !buffer) return null;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(this.master);
    source.start(ctx.currentTime + delayMs / 1000, offset);
    const voice = { source, gain };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    return voice;
  }

  private stopVoice({ source, gain }: Voice) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.12);
    source.stop(now + 0.13);
  }

  public play(name: SfxName, options: PlayOptions = {}) {
    if (!this.start(name, options)) return;
    const duckMs = DUCK_MS[name];
    if (duckMs) bgmEngine.duck(duckMs + (options.delayMs ?? 0));
  }

  /** Repeats a sound until `stopLoop`. */
  public startLoop(name: SfxName, options: PlayOptions = {}) {
    if (this.loops.has(name)) return;
    const voice = this.start(name, options, true);
    if (voice) this.loops.set(name, voice);
  }

  /** Follows something that speeds up and slows down, such as a wheel. */
  public adjustLoop(name: SfxName, { volume = 1, rate = 1 }: PlayOptions) {
    const voice = this.loops.get(name);
    if (!voice || !this.ctx) return;
    voice.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05);
    voice.source.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.05);
  }

  public stopLoop(name: SfxName) {
    const voice = this.loops.get(name);
    if (!voice) return;
    this.loops.delete(name);
    this.stopVoice(voice);
  }

  public stopAll() {
    this.countdown = null;
    this.knock = null;
    this.loops.clear();
    this.voices.forEach((voice) => this.stopVoice(voice));
  }

  /** Each room counts down, and runs out of time, in its own style. null: outside the four games. */
  public setRoom(room: RoomFlavour | null) {
    this.room = room;
  }

  private inRoomStyle(name: 'countdown' | 'time-up') {
    const styled = `${name}-${this.room}`;
    return this.buffers.has(styled) ? styled : name;
  }

  /**
   * Call on every count of the last 10 seconds. Starts the music at the right bar, and moves it when
   * the GM adds or cuts time.
   */
  public playCountdown(msLeft: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const position = Math.max(0, COUNTDOWN_MS - msLeft) / 1000;
    if (this.countdown) {
      const drift = ctx.currentTime - this.countdown.startedAt - position;
      if (Math.abs(drift) * 1000 <= COUNTDOWN_MAX_DRIFT_MS) return;
      this.stopCountdown();
    }
    const voice = this.start(this.inRoomStyle('countdown'), {}, false, position);
    if (!voice) return;
    this.countdown = { ...voice, startedAt: ctx.currentTime - position };
    // The countdown takes over from the room's music, in the same key
    bgmEngine.duck(msLeft + 600, 0);
  }

  public stopCountdown() {
    if (!this.countdown) return;
    this.stopVoice(this.countdown);
    this.countdown = null;
    bgmEngine.duck(120);
  }

  /** Time up (00:00): the 0 lands, and Krampus's gavel blows it to pieces 0.44 s later. */
  public playTimeUp() {
    // The clock and the GM's lock can both report the same end
    if (Date.now() - this.lastTimeUpAt < 1000) return;
    this.lastTimeUpAt = Date.now();
    this.stopCountdown();
    if (this.start(this.inRoomStyle('time-up'), {})) bgmEngine.duck(3800, 0);
  }

  /** Somebody knocks on a door of game 1, and it creaks open. Has the stage to itself. */
  public startKnock() {
    if (this.knock || !(this.knock = this.start('door-knock', {}))) return;
    bgmEngine.duck(4400, 0);
  }

  /** The door is open, or the GM moved on. */
  public stopKnock() {
    if (!this.knock) return;
    this.stopVoice(this.knock);
    this.knock = null;
    bgmEngine.duck(120);
  }

  /** The hum of a turning wheel; `speed` goes from 0 (still) to 1 (fast). */
  public setWheelSpeed(speed: number) {
    const hum = { volume: Math.min(1, speed * 1.6), rate: 0.55 + speed * 0.95 };
    if (this.loops.has('wheel-whir-loop')) this.adjustLoop('wheel-whir-loop', hum);
    else this.startLoop('wheel-whir-loop', hum);
  }

  public stopWheel() {
    this.stopLoop('wheel-whir-loop');
  }

  /** A button on the GM's soundboard. */
  public playSoundboard(sfx: SoundboardSfxType) {
    if (sfx === 'TIMEOUT_GONG') this.playTimeUp();
    else this.play(SOUNDBOARD[sfx]);
  }

  /**
   * The trap wheel is hacked: the power dies, the machine stutters, everything goes quiet, and it
   * boots again. Call at the start of every stage.
   */
  public playHack(stage: 'cut' | 'hacked' | 'dark' | 'reboot') {
    bgmEngine.duck(stage === 'reboot' ? 700 : 5000, 0);
    if (stage === 'cut') this.play('hack-cut');
    else if (stage === 'hacked') this.startLoop('hack-loop');
    else if (stage === 'dark') {
      this.stopHack();
      this.play('hack-dark');
    } else this.play('hack-reboot');
  }

  public stopHack() {
    this.stopLoop('hack-loop');
  }

  /** The toy factory loses its power. */
  public startBlackout(durationMs: number) {
    bgmEngine.duck(durationMs + 500, 0);
    this.play('blackout-hit');
    this.startLoop('blackout-loop', { delayMs: 1200 });
  }

  public stopBlackout() {
    this.stopLoop('blackout-loop');
  }
}

export const soundFX = new SoundManager();

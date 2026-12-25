import { describe, expect, it } from 'vitest';
import { joinLoop } from '../utils/loopJoint';

function makeBuffer(wave: Float32Array, sampleRate = 44_100) {
  return {
    sampleRate,
    length: wave.length,
    duration: wave.length / sampleRate,
    numberOfChannels: 1,
    getChannelData: () => wave as Float32Array<ArrayBuffer>,
  };
}

describe('joinLoop', () => {
  it('leaves no jump or corner where the music repeats, and touches only its last 10 ms', () => {
    const wave = Float32Array.from({ length: 44_100 }, (_, i) => Math.sin(i / 37) * 0.5 + 0.2);
    const before = wave.slice();
    const { loopStart, loopEnd } = joinLoop(makeBuffer(wave), 1);
    expect([loopStart, loopEnd]).toEqual([0, 1]);
    const slope = wave[1] - wave[0];
    expect(wave[0] - wave.at(-1)!).toBeCloseTo(slope, 5);
    expect(wave.at(-1)! - wave.at(-2)!).toBeCloseTo(slope, 3);
    expect(wave.slice(0, 44_100 - 441)).toEqual(before.slice(0, 44_100 - 441));
  });

  it('skips the silence that some browsers leave in front of an MP3', () => {
    const { loopStart, loopEnd } = joinLoop(makeBuffer(new Float32Array(44_100 + 2_304)), 1);
    expect(loopStart).toBeCloseTo(0.02506, 4);
    expect(loopEnd - loopStart).toBeCloseTo(1, 4);
  });
});

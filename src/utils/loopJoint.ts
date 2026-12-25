/** What an MP3 encoder puts before the first sample, where a browser leaves it in (older Safari). */
const ENCODER_DELAY_SEC = 1105 / 44_100;
const JOINT_SEC = 0.01;

/**
 * Where a loop starts and ends in a decoded MP3, with its end bent to run on into its start: a
 * jump or a sharp corner in the wave there would click on every repeat.
 */
export function joinLoop(
  buffer: Pick<AudioBuffer, 'duration' | 'length' | 'sampleRate' | 'numberOfChannels' | 'getChannelData'>,
  seconds: number
): { loopStart: number; loopEnd: number } {
  const hasDelay = buffer.duration - seconds > ENCODER_DELAY_SEC * 0.8;
  const rate = buffer.sampleRate;
  const first = hasDelay ? Math.round(ENCODER_DELAY_SEC * rate) : 0;
  const end = Math.min(buffer.length, first + Math.round(seconds * rate));
  const joint = Math.min(end - first, Math.round(JOINT_SEC * rate));
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const wave = buffer.getChannelData(c);
    const slope = wave[first + 1] - wave[first];
    const jump = wave[first] - slope - wave[end - 1];
    const bend = slope - (wave[end - 1] - wave[end - 2]);
    for (let i = 0; i < joint; i++) {
      wave[end - 1 - i] += ((jump - bend * i) * (1 + Math.cos((Math.PI * i) / joint))) / 2;
    }
  }
  return { loopStart: first / rate, loopEnd: end / rate };
}

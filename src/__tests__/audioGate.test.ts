import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDisplayAudioAllowed } from '../utils/audioGate';
import { URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { soundFX } from '../utils/sound';
import { bgmEngine } from '../utils/bgm';

const originalWindow = (globalThis as unknown as { window?: unknown }).window;

function mockRoute(pathname: string, hash = '') {
  (globalThis as unknown as { window?: unknown }).window = {
    location: { pathname, hash },
    AudioContext: vi.fn(),
  };
}

describe('Global Display-Only Audio Gate', () => {
  afterEach(() => {
    (globalThis as unknown as { window?: unknown }).window = originalWindow;
  });

  it('blocks audio on /play, /admin, and / routes and allows only /display', () => {
    for (const blockedPath of ['/play', '/admin', '/']) {
      mockRoute(blockedPath);
      expect(isDisplayAudioAllowed()).toBe(false);
      expect(soundFX.enabled).toBe(false);

      // Should safely no-op without throwing or creating AudioContext
      expect(() => soundFX.playSubmit()).not.toThrow();
      expect(() => soundFX.playCountdownTick(5)).not.toThrow();
      expect(() => soundFX.playSoundboard('FANFARE')).not.toThrow();
      expect(() => bgmEngine.syncWithGameState('LOBBY')).not.toThrow();
    }

    mockRoute('/display');
    expect(isDisplayAudioAllowed()).toBe(true);
    expect(soundFX.enabled).toBe(true);
    expect(URGENT_THRESHOLD_SEC).toBe(10);
    expect(() => soundFX.playTimeUp()).not.toThrow();
  });
});

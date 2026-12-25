import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const noop = () => {};

vi.mock('../context/GameContext', () => ({
  GameProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  storeTeamSessionToken: () => {},
  getStoredTeamSessionToken: () => '',
  useGame: () => {
    throw new Error('useGame should not be needed when page components are mocked');
  },
}));

vi.mock('../pages/PortalHome', () => ({
  PortalHome: () => <div data-route="HOME">PortalHome</div>,
}));
vi.mock('../pages/ProjectorDisplay', () => ({
  ProjectorDisplay: () => <div data-route="DISPLAY">ProjectorDisplay</div>,
}));
vi.mock('../pages/TeamController', () => ({
  TeamController: () => <div data-route="PLAY">TeamController</div>,
}));
vi.mock('../pages/McPrompter', () => ({
  McPrompter: () => <div data-route="MC">McPrompter</div>,
}));
vi.mock('../pages/AdminControl', () => ({
  AdminControl: () => <div data-route="ADMIN">AdminControl</div>,
}));

vi.mock('../components/SceneTransition', () => ({
  SceneTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../components/AccessGuard', () => ({
  AccessGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const originalWindow = (globalThis as unknown as { window?: unknown }).window;

describe('App 4-Route Mount & Passive Effect Safety (No Error #321)', () => {
  afterEach(() => {
    (globalThis as unknown as { window?: unknown }).window = originalWindow;
    vi.restoreAllMocks();
  });

  it('mounts <App /> and flushes useEffect callbacks across /, /display, /play, and /admin without throwing', async () => {
    const { App } = await import('../App');

    for (const [path, expectedRoute] of [
      ['/', 'HOME'],
      ['/display', 'DISPLAY'],
      ['/play', 'PLAY'],
      ['/admin', 'ADMIN'],
      ['/mc', 'MC'],
    ] as const) {
      const listeners: Record<string, Array<() => void>> = {};
      (globalThis as unknown as { window?: unknown }).window = {
        location: { pathname: path, hash: '' },
        addEventListener: (ev: string, fn: () => void) => {
          listeners[ev] = listeners[ev] || [];
          listeners[ev].push(fn);
        },
        removeEventListener: noop,
      };

      const effectCallbacks: Array<() => void | (() => void)> = [];
      const origUseEffect = React.useEffect;
      vi.spyOn(React, 'useEffect').mockImplementation((cb, deps) => {
        effectCallbacks.push(cb);
        return origUseEffect(cb, deps);
      });

      const html = renderToStaticMarkup(<App />);
      expect(html).toContain(`data-route="${expectedRoute}"`);
      expect(html.length).toBeGreaterThan(0);

      // Flush captured useEffect callbacks — a nested useEffect() inside an effect will throw React Error #321 here!
      for (const cb of effectCallbacks) {
        const cleanup = cb();
        if (typeof cleanup === 'function') cleanup();
      }

      vi.restoreAllMocks();
    }
  });
});

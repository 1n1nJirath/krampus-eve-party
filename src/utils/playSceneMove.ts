import { flushSync } from 'react-dom';
import type { SceneMove } from '../logic/sceneMove';
import '../styles/sceneTransition.css';

type ViewTransition = Record<'ready' | 'finished' | 'updateCallbackDone', Promise<void>>;
type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => ViewTransition;
};

/** Runs `update` behind a moving picture of the old screen, or at once where that isn't possible. */
export function playSceneMove(move: SceneMove | 'PHONE' | null, update: () => void): void {
  const doc = document as TransitionDocument;
  const wantsStill = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!move || !doc.startViewTransition || wantsStill || doc.hidden) {
    update();
    return;
  }
  doc.documentElement.dataset.sceneMove = move;
  const transition = doc.startViewTransition(() => flushSync(update));
  // A newer move cuts this one short, which is fine
  for (const step of [transition.ready, transition.finished, transition.updateCallbackDone]) {
    step.catch(() => {});
  }
}

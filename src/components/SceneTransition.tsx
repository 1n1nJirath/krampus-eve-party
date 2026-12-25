import React, { useLayoutEffect, useRef, useState } from 'react';
import { GameContext, useGame } from '../context/GameContext';
import { getScene, getSceneMove, isSameScene } from '../logic/sceneMove';
import { playSceneMove } from '../utils/playSceneMove';

/**
 * Links every scene of the game to the next one. The old scene is held for the one frame the
 * browser needs to take its picture; everything else reaches the page at once.
 */
export const SceneTransition: React.FC<{ screen: 'big' | 'phone'; children: React.ReactNode }> = ({
  screen,
  children,
}) => {
  const game = useGame();
  const scene = getScene(game.state);
  const [shown, setShown] = useState(scene);
  const shownGame = useRef(game);
  const isHeld = !isSameScene(scene, shown);
  if (!isHeld) shownGame.current = game;

  const latest = useRef(scene);
  latest.current = scene;
  useLayoutEffect(() => {
    if (!isHeld) return;
    const move = getSceneMove(shown, scene);
    // Phones only fade: the big screen is where the walking happens
    playSceneMove(move && screen === 'phone' ? 'PHONE' : move, () => setShown(latest.current));
  }, [scene.place, scene.view, isHeld]);

  return (
    <GameContext.Provider value={isHeld ? shownGame.current : game}>{children}</GameContext.Provider>
  );
};

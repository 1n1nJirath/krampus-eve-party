import React, { useEffect, useState } from 'react';
import { GameProvider } from './context/GameContext';
import { ProjectorDisplay } from './pages/ProjectorDisplay';
import { AdminControl } from './pages/AdminControl';
import { TeamController } from './pages/TeamController';
import { PortalHome } from './pages/PortalHome';
import { StageErrorBoundary } from './components/StageErrorBoundary';
import { preloadKrampusSprites } from './utils/krampusSprites';
import { soundFX } from './utils/sound';
import { bgmEngine } from './utils/bgm';

function resolveRoute(): 'DISPLAY' | 'ADMIN' | 'PLAY' | 'HOME' {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.replace(/^#/, '').split('?')[0].toLowerCase();
  const activePath = hash || path;

  if (activePath.startsWith('/display') || activePath.startsWith('/projector')) {
    return 'DISPLAY';
  }
  if (activePath.startsWith('/admin') || activePath.startsWith('/host')) {
    return 'ADMIN';
  }
  if (activePath.startsWith('/play') || activePath.startsWith('/controller')) {
    return 'PLAY';
  }
  return 'HOME';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'DISPLAY' | 'ADMIN' | 'PLAY' | 'HOME'>(resolveRoute);

  useEffect(() => {
    preloadKrampusSprites();
    const onPopState = () => setRoute(resolveRoute());
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    useEffect(() => {
    if (route !== 'DISPLAY') {
      soundFX.stopAll();
      bgmEngine.setDisplayMounted(false);
    }
  }, [route]);

  return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  useEffect(() => {
    if (route !== 'DISPLAY') {
      soundFX.stopAll();
      bgmEngine.setDisplayMounted(false);
    }
  }, [route]);

  return (
    <GameProvider>
      <StageErrorBoundary label={route}>
        {route === 'DISPLAY' && <ProjectorDisplay />}
        {route === 'ADMIN' && <AdminControl />}
        {route === 'PLAY' && <TeamController />}
        {route === 'HOME' && <PortalHome />}
      </StageErrorBoundary>
    </GameProvider>
  );
};

export default App;

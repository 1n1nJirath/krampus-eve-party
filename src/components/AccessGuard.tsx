import React, { useEffect, useReducer } from 'react';
import { getStoredTeamSessionToken, storeTeamSessionToken, useGame } from '../context/GameContext';
import { decideAccess, getTeamSeals, isStillBound, type AppRoute } from '../logic/deviceLock';
import {
  bindDevice,
  getBoundDevice,
  getPlayTarget,
  hideTokenInUrl,
  isGmDevice,
  markGmDevice,
  releaseDevice,
} from '../utils/deviceAccess';
import { AccessGate } from './AccessGate';
import '../styles/accessGate.css';

/**
 * Keeps a gang's phone on its gang's page, and strangers off the GM's pages. A phone is tied to a
 * gang by its QR code until the GM resets the game or unlocks that gang's device.
 */
export const AccessGuard: React.FC<{ route: AppRoute; children: React.ReactNode }> = ({
  route,
  children,
}) => {
  const { state } = useGame();
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const isGm = isGmDevice();
  const hasState = (state.stateVersion ?? 0) > 0;
  const seals = getTeamSeals(state);
  const bound = getBoundDevice();
  const target = route === 'PLAY' ? getPlayTarget() : null;
  const targetToken = target ? getStoredTeamSessionToken(target) : undefined;
  const access = decideAccess({ route, target, targetToken, bound, isGmDevice: isGm, hasState, seals });

  const isReleased = Boolean(bound) && (isGm || !isStillBound(bound, seals));
  const isAtHome = route === 'PLAY' && access === 'open' && hasState && Boolean(seals);
  const boundTeamId = bound?.teamId;
  const boundToken = bound?.token;

  useEffect(() => {
    if (isReleased) {
      releaseDevice();
      refresh();
    } else if (isAtHome && !isGm && target && targetToken) {
      if (boundTeamId && boundToken) {
        hideTokenInUrl();
        storeTeamSessionToken(boundTeamId, boundToken);
      } else {
        bindDevice({ teamId: target, token: targetToken });
      }
    }
  }, [isReleased, isAtHome, isGm, target, targetToken, boundTeamId, boundToken]);

  if (access === 'open') return <>{children}</>;
  return (
    <AccessGate
      access={access}
      route={route}
      boundTeamId={bound?.teamId ?? null}
      onPin={() => {
        markGmDevice();
        releaseDevice();
        refresh();
      }}
    />
  );
};

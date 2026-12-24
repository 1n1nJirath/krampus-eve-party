import { TEAM_ORDER } from '../data/initialData';
import { getSeal, type BoundDevice } from '../logic/deviceLock';
import { getConfiguredAdminPin, isAdminPinUnlocked } from '../logic/emergencyRecovery';
import type { TeamId } from '../types/game';

const BOUND_KEY = 'krampus_bound_device';
const GM_KEY = 'krampus_gm_device';
export const SELECTED_TEAM_KEY = 'krampus_selected_team';

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // A browser without storage can't be held to a gang
  }
};

const toTeamId = (raw: string | null | undefined): TeamId | null => {
  const id = raw?.trim().toLowerCase().replace(/^(?=\d$)/, 'team') as TeamId;
  return TEAM_ORDER.includes(id) ? id : null;
};

export function getBoundDevice(): BoundDevice | null {
  try {
    const { teamId, token } = JSON.parse(read(BOUND_KEY) ?? '') as BoundDevice;
    return toTeamId(teamId) && token ? { teamId, token } : null;
  } catch {
    return null;
  }
}

export function bindDevice(bound: BoundDevice) {
  write(BOUND_KEY, JSON.stringify(bound));
  write(SELECTED_TEAM_KEY, bound.teamId);
}

export function releaseDevice() {
  write(BOUND_KEY, null);
  write(SELECTED_TEAM_KEY, null);
}

const getGmSeal = () => getSeal('gm', getConfiguredAdminPin());

/** The PIN was entered in this browser. Changing the PIN makes it ask again. */
export const isGmDevice = () => read(GM_KEY) === getGmSeal() || isAdminPinUnlocked();
export const markGmDevice = () => write(GM_KEY, getGmSeal());

/** The gang that /play opens: the one in the link, or else the last one. */
export function getPlayTarget(): TeamId | null {
  const inLink = toTeamId(new URLSearchParams(window.location.search).get('team'));
  return inLink ?? getBoundDevice()?.teamId ?? toTeamId(read(SELECTED_TEAM_KEY));
}

/** The address bar must not show the token: anybody who holds the phone could pass it on. */
export function hideTokenInUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('token')) return;
  url.searchParams.delete('token');
  window.history.replaceState({}, '', url.toString());
}

import { TEAM_ORDER } from '../data/initialData';
import type { GmChange, GmNote, GmThing, KrampusGameState, TeamId } from '../types/game';
import { isTrapPartOfRoom2 } from './chronoLogic';

/** How long a change by the GM stays on the screens. */
export const GM_NOTE_MS = 3200;
/** Presses this close together are shown as one sum. */
const SAME_NOTE_MS = 2500;

export const GM_THINGS: Record<GmThing, string> = {
  MONEY: '฿',
  TORCH: 'คบเพลิง',
  TRAP: 'ระเบิด',
  SHIELD: 'โล่',
  HEART: 'หัวใจ',
  STEP: 'ขั้น',
};
const THINGS = Object.keys(GM_THINGS) as GmThing[];

function countThings({ teams, round }: KrampusGameState, tid: TeamId): Record<GmThing, number> {
  const me = round.gameStage === 'TRIVIA_MURDER' ? round.lastMan?.teamStates[tid] : undefined;
  const hasTraps = isTrapPartOfRoom2(round);
  return {
    MONEY: teams[tid].coins,
    TORCH: teams[tid].shields,
    TRAP: (hasTraps && round.chronoQuotas?.[tid]) || 0,
    SHIELD: (hasTraps && round.chronoShieldInventory?.[tid]) || 0,
    HEART: me?.hearts ?? 0,
    STEP: me?.step ?? 0,
  };
}

/** `next`, with a note for the screens of what the GM has just given to or taken from the gangs. */
export function withGmNote(prev: KrampusGameState, next: KrampusGameState, now: number): KrampusGameState {
  const changes: GmChange[] = TEAM_ORDER.flatMap((teamId) => {
    const before = countThings(prev, teamId);
    const after = countThings(next, teamId);
    return THINGS.filter((thing) => after[thing] !== before[thing]).map((thing) => ({
      teamId,
      thing,
      delta: after[thing] - before[thing],
    }));
  });
  if (!changes.length) return next;
  const last = prev.gmNote;
  if (last && now - last.at < SAME_NOTE_MS) {
    for (const { teamId, thing, delta } of last.changes) {
      const same = changes.find((c) => c.teamId === teamId && c.thing === thing);
      if (same) same.delta += delta;
      else changes.push({ teamId, thing, delta });
    }
  }
  // Pressed back to where it was: nothing left to tell
  const left = changes.filter((c) => c.delta !== 0);
  return { ...next, gmNote: left.length ? { at: now, changes: left } : null };
}

/** What a screen shows of a note: the big screen everything, a phone only its own gang. */
export const getNoteChanges = (note: GmNote | null | undefined, teamId?: TeamId | null): GmChange[] =>
  (note?.changes ?? []).filter((c) => teamId === undefined || c.teamId === teamId);

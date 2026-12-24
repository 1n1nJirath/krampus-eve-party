import type { RoundConfig } from '../../types/game';

/** The room a phone is dressed as on `/play`; `src/styles/playRooms.css` holds one skin for each. */
export type PlayRoom = 'gate' | 'doors' | 'cinema' | 'factory' | 'gallows' | 'stairs';

export function getPlayRoom(round: Pick<RoundConfig, 'gameStage' | 'lastMan'>): PlayRoom {
  switch (round.gameStage) {
    case 'POLL_MINE':
      return 'doors';
    case 'TIMEJINX':
      return 'cinema';
    case 'QUIXORT':
      return 'factory';
    case 'TRIVIA_MURDER': {
      const phase = round.lastMan?.phase || '';
      return phase.startsWith('PART2_') || phase === 'CHAMPION' ? 'stairs' : 'gallows';
    }
    default:
      return 'gate';
  }
}

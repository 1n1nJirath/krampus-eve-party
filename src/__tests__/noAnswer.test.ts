import { describe, expect, it } from 'vitest';
import { computeRoundScoring } from '../context/GameContext';
import { INITIAL_GAME_STATE } from '../data/initialData';
import {
  applyOfflineChairRewardsToState,
  computeTeamRoundCoinDelta,
  confirmChair,
  getUnconfirmedChairTeams,
} from '../logic/adminFlowLogic';
import { getShownChairs } from '../logic/chairShow';
import { getEligibleBrutalEvents, resolveChronoTacticalPhase } from '../logic/chronoLogic';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, TeamId } from '../types/game';

function game(sub: 'CHRONO_SUB1_CLASSIC' | 'CHRONO_SUB2_TRAP' | 'CHRONO_SUB3_FAST_FINGER'): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  (['team1', 'team2', 'team3', 'team4'] as TeamId[]).forEach((tid) => {
    state.teams[tid].isRegistered = true;
    state.teams[tid].coins = 5_000;
  });
  Object.assign(state.round, {
    gameStage: 'TIMEJINX',
    inputMode: 'MODE_B_YEAR',
    chronoSubRound: sub,
    chronoPhase: 'YEAR_GUESS',
    status: 'LOCKED',
    rewardsApplied: false,
    yearMin: 2000,
    yearMax: 2009,
    targetYear: 2005,
  });
  return state;
}
const nextQuestion = (state: KrampusGameState): KrampusGameState => ({
  ...state,
  submissions: {},
  round: { ...state.round, status: 'LOCKED', rewardsApplied: false, noAnswerFines: undefined },
});

describe('not answering in game 2', () => {
  it('costs 300, then 600, then 1,000 every time', () => {
    let state = game('CHRONO_SUB1_CLASSIC');
    const paid: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const before = state.teams.team1.coins;
      state = computeRoundScoring(nextQuestion(state)).nextState;
      paid.push(before - state.teams.team1.coins);
      expect(computeTeamRoundCoinDelta(state, 'team1')).toBe(-paid[i]);
    }
    expect(paid).toEqual([300, 600, 1_000, 1_000]);
  });

  it('counts each gang on its own and leaves those that answered alone', () => {
    const state = game('CHRONO_SUB1_CLASSIC');
    state.teams.team2.noAnswers = 1;
    state.submissions = {
      team1: { teamId: 'team1', value: 2005, submittedAt: 1, elapsedMs: 1, locked: true },
    };
    const { nextState } = computeRoundScoring(state);
    expect(nextState.round.noAnswerFines).toEqual({ team2: 600, team3: 300, team4: 300 });
    expect(nextState.teams.team1.coins).toBe(5_600);
    expect(nextState.teams.team1.noAnswers).toBeUndefined();
  });

  it('charges a silent gang even when the Host reveals before the time is up', () => {
    const state = game('CHRONO_SUB1_CLASSIC');
    Object.assign(state.round, { status: 'ACTIVE', isTimerRunning: true, timerEndAt: Date.now() + 60_000 });
    expect(computeRoundScoring(state).nextState.teams.team1.coins).toBe(4_700);
  });
});

describe('chairs in 2.3', () => {
  const seat = (state: KrampusGameState, tid: TeamId, chair: number | 'ABSENT') => ({
    ...state,
    round: confirmChair(state.round, tid, chair),
  });
  const seated = () => {
    let state = game('CHRONO_SUB3_FAST_FINGER');
    state = seat(state, 'team1', 5);
    state = seat(state, 'team2', 4);
    return seat(state, 'team3', 9);
  };

  it('shows a gang on its chair before the answer, without saying whether it is right', () => {
    const chair = getShownChairs(seated().round)[5];
    expect(chair).toMatchObject({ number: 6, year: 2005, seated: ['team1'], look: '' });
  });

  it('fines a gang without a chair, even when the Host never said it did not sit', () => {
    const state = seated();
    expect(getUnconfirmedChairTeams(state)).toEqual(['team4']);
    const { nextState } = computeRoundScoring(state);
    expect(nextState.round).toMatchObject({
      status: 'REVEALED',
      rewardsApplied: true,
      chairAbsent: ['team4'],
      noAnswerFines: { team4: 300 },
    });
    expect(nextState.teams.team4.coins).toBe(4_700);
  });

  it('fines a gang that did not sit, and gives it back when the Host corrects the chairs', () => {
    const state = seat(seated(), 'team4', 'ABSENT');
    state.teams.team4.noAnswers = 1;
    const { nextState: paid } = computeRoundScoring(state);
    expect(paid.teams.team4).toMatchObject({ coins: 4_400, noAnswers: 2 });
    expect(paid.teams.team1.coins).toBe(6_000);

    const fixed = applyOfflineChairRewardsToState(seat(paid, 'team4', 6), 1, { allowReaward: true }).nextState;
    expect(fixed.teams.team4).toMatchObject({ coins: 5_400, noAnswers: 1 });
    expect(fixed.round.noAnswerFines).toEqual({});
  });

  it('moves a gang between chairs and "not sitting", never both', () => {
    const absent = seat(seated(), 'team1', 'ABSENT');
    expect(getShownChairs(absent.round)[5].seated).toEqual([]);
    const back = seat(absent, 'team1', 2);
    expect(back.round.chairAbsent).toEqual([]);
    expect(getShownChairs(back.round)[2].seated).toEqual(['team1']);
  });

  it('reaches the other screens', () => {
    const state = seat(seated(), 'team4', 'ABSENT');
    state.teams.team4.noAnswers = 2;
    const synced = rehydrateStateFromLocal(stripStaticDataForSync(state));
    expect(synced.round.chairAbsent).toEqual(['team4']);
    expect(synced.teams.team4.noAnswers).toBe(2);
    expect(getShownChairs(synced.round)[5].seated).toEqual(['team1']);
  });
});

describe('last question of 2.2: throw, draw, then the result', () => {
  it('draws only rules that still change the throws already made', () => {
    const state = game('CHRONO_SUB2_TRAP');
    Object.assign(state.round, {
      presetId: 'tj-6',
      chronoPhase: 'GAME2_2_EVENT',
      chronoQuotas: { team1: 5, team2: 0, team3: 0, team4: 0 },
      chronoShieldInventory: { team2: 2 },
      chronoTrapsPlaced: { team1: { team2: 3 } },
      chronoShieldsActivated: { team2: 2 },
    });
    state.teams.team2.coins = 100;
    expect(getEligibleBrutalEvents(state).map((e) => e.id).sort()).toEqual([
      'DOUBLE_BLOOD',
      'MIRROR_CURSE',
      'SHIELD_SHATTER',
    ]);

    state.round.chronoActiveEvent = 'SHIELD_SHATTER';
    resolveChronoTacticalPhase(state);
    expect(state.round.chronoTeamSummaries?.team2?.netTrapsReceived).toBe(3);
  });
});

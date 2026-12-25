import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LadderBargainStage } from '../components/display/LadderBargainStage';
import { BargainPhone } from '../components/play/BargainPhone';
import { INITIAL_GAME_STATE, createInitialLastManState } from '../data/initialData';
import { finishAutoPick, startAutoPick } from '../logic/autoPick';
import { getBgmCue } from '../logic/bgmCues';
import { getBargainShow, getGallowsShow } from '../logic/gallowsShow';
import { enterGame4AutoMinigame, enterGame4MinigamePoster } from '../logic/game4';
import {
  BARGAIN_SECONDS,
  applyBargainAction,
  closeBargainStep,
  getBargainDeadline,
  getBegLimit,
  getNextBargain,
  isBargainOutOfTime,
  startLadderBargain,
} from '../logic/ladderBargain';
import { getMcCue } from '../logic/mcCues';
import { getPhoneCue } from '../logic/phoneCueLogic';
import { getScreenSounds } from '../logic/screenSounds';
import { sanitizeGameState } from '../logic/sanitizeState';
import { applyPlayerAction, rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import type { KrampusGameState, TeamId } from '../types/game';

const T0 = 1_000_000;

/** The answers are out: `fallen` were wrong, and the ghost ladder has been drawn. */
function revealed(fallen: TeamId[], coins = [1000, 2000, 3000, 4000]): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round.gameStage = 'TRIVIA_MURDER';
  const lms = createInitialLastManState(state.teams);
  state.round.lastMan = { ...lms, phase: 'PART1_TRIVIA_REVEAL', activeMinigame: 'AMIDAKUJI' };
  (['team1', 'team2', 'team3', 'team4'] as const).forEach((tid, i) => {
    state.teams[tid].coins = coins[i];
    state.round.lastMan!.teamStates[tid].inKillingFloor = fallen.includes(tid);
  });
  return state;
}
const onFloor = (state: KrampusGameState) =>
  (['team1', 'team2', 'team3', 'team4'] as const).filter(
    (tid) => state.round.lastMan!.teamStates[tid].inKillingFloor
  );
const bargainOf = (state: KrampusGameState) => state.round.lastMan!.bargain!;

describe('who bargains before the ghost ladder', () => {
  it('depends on how many gangs were wrong', () => {
    expect(getNextBargain(revealed(['team1']))?.kind).toBe('BRIBE');
    expect(getNextBargain(revealed(['team1', 'team2']))?.kind).toBe('DRAG');
    expect(getNextBargain(revealed(['team1', 'team2', 'team3']))?.kind).toBe('BEG');
  });

  it('needs somebody to have got away, and the ghost ladder', () => {
    expect(getNextBargain(revealed(['team1', 'team2', 'team3', 'team4']))).toBeNull();
    const dice = revealed(['team1']);
    dice.round.lastMan!.activeMinigame = 'DEATH_DICE';
    expect(getNextBargain(dice)).toBeNull();
    expect(startLadderBargain(dice, T0)).toBe(dice);
  });

  it('leaves ghosts alone', () => {
    const state = revealed(['team1', 'team2']);
    state.round.lastMan!.teamStates.team3.isGhost = true;
    expect(getNextBargain(state)?.safe).toEqual(['team4']);
    state.round.lastMan!.teamStates.team4.isGhost = true;
    expect(getNextBargain(state)).toBeNull();
  });
});

describe('one gang is offered money', () => {
  it('offers the poorest the most and the richest the least', () => {
    expect(getNextBargain(revealed(['team1']))?.offer).toBe(2000);
    expect(getNextBargain(revealed(['team2']))?.offer).toBe(1500);
    expect(getNextBargain(revealed(['team4']))?.offer).toBe(1000);
  });

  it.each([
    ['TAKE', 3500],
    ['REFUSE', 2000],
  ] as const)('drags everybody down after %s', (answer, coins) => {
    const state = startLadderBargain(revealed(['team2']), T0);
    expect(applyBargainAction(state, 'team1', { subType: 'BARGAIN_ANSWER', answer }, T0)).toBe(false);
    expect(applyBargainAction(state, 'team2', { subType: 'BARGAIN_ANSWER', answer }, T0)).toBe(true);
    expect(state.teams.team2.coins).toBe(coins);
    expect(onFloor(state)).toHaveLength(4);
    expect(bargainOf(state)).toMatchObject({ step: 'DONE', answer });
    expect(applyBargainAction(state, 'team2', { subType: 'BARGAIN_ANSWER', answer: 'TAKE' }, T0)).toBe(false);
  });

  it('counts silence as a refusal once the time is over', () => {
    const state = startLadderBargain(revealed(['team2']), T0);
    expect(getBargainDeadline(state.round)).toBe(T0 + BARGAIN_SECONDS.BRIBE * 1000);
    expect(closeBargainStep(state, T0 + 31_000)).toBe(true);
    expect(bargainOf(state).answer).toBe('REFUSE');
    expect(state.teams.team2.coins).toBe(2000);
    expect(onFloor(state)).toHaveLength(4);
    expect(getBargainDeadline(state.round)).toBeNull();
    expect(closeBargainStep(state, T0 + 32_000)).toBe(false);
  });
});

describe('two gangs must drag a friend each', () => {
  const start = () => startLadderBargain(revealed(['team1', 'team3']), T0);

  it('never the same one', () => {
    const state = start();
    expect(applyBargainAction(state, 'team1', { subType: 'BARGAIN_DRAG', target: 'team3' }, T0)).toBe(false);
    expect(applyBargainAction(state, 'team1', { subType: 'BARGAIN_DRAG', target: 'team4' }, T0)).toBe(true);
    expect(bargainOf(state).step).toBe('CHOOSE');
    expect(applyBargainAction(state, 'team3', { subType: 'BARGAIN_DRAG', target: 'team4' }, T0)).toBe(false);
    expect(applyBargainAction(state, 'team3', { subType: 'BARGAIN_DRAG', target: 'team2' }, T0)).toBe(true);
    expect(onFloor(state)).toHaveLength(4);
  });

  it('and never nobody', () => {
    const state = start();
    const nobody = { subType: 'BARGAIN_DRAG', target: 'NOBODY' } as never;
    expect(applyBargainAction(state, 'team1', nobody, T0)).toBe(false);
    expect(applyBargainAction(state, 'team1', { subType: 'BARGAIN_DRAG' }, T0)).toBe(false);
  });

  it('or Krampus chooses for whoever was too slow', () => {
    const state = start();
    applyBargainAction(state, 'team1', { subType: 'BARGAIN_DRAG', target: 'team2' }, T0);
    closeBargainStep(state, T0 + 31_000);
    expect(bargainOf(state).drags).toEqual({ team1: 'team2', team3: 'team4' });

    const silent = start();
    closeBargainStep(silent, T0 + 31_000, () => 0.99);
    expect(bargainOf(silent).drags).toEqual({ team1: 'team4', team3: 'team2' });
    expect(onFloor(silent)).toHaveLength(4);
  });

  it('is over as soon as no friend is left to drag', () => {
    const before = revealed(['team1', 'team3']);
    before.round.lastMan!.teamStates.team2.isGhost = true;
    const state = startLadderBargain(before, T0);
    applyBargainAction(state, 'team3', { subType: 'BARGAIN_DRAG', target: 'team4' }, T0);
    expect(bargainOf(state)).toMatchObject({ step: 'DONE', drags: { team1: 'NOBODY', team3: 'team4' } });
  });
});

describe('three gangs beg the last one', () => {
  const start = (coins?: number[]) => {
    const state = startLadderBargain(revealed(['team1', 'team2', 'team3'], coins), T0);
    const ask = (tid: TeamId, amount: number) =>
      applyBargainAction(state, tid, { subType: 'BARGAIN_ASK', amount }, T0);
    const give = (gifts: number[]) =>
      applyBargainAction(
        state,
        'team4',
        { subType: 'BARGAIN_GIVE', gifts: { team1: gifts[0], team2: gifts[1], team3: gifts[2] } },
        T0
      );
    return { state, ask, give };
  };

  it('for half of what they have, or of what they owe, and never more than 1,000', () => {
    expect([700, 701, -700, 5000, 0].map(getBegLimit)).toEqual([350, 350, 350, 1000, 0]);
    const { ask } = start();
    expect(ask('team1', 501)).toBe(false);
    expect(ask('team1', 12.5)).toBe(false);
    expect(ask('team1', -10)).toBe(false);
    expect(ask('team1', 500)).toBe(true);
    expect(ask('team1', 100)).toBe(false);
    expect(ask('team4', 100)).toBe(false);
  });

  it('lets the last gang off if it offers every one of them enough', () => {
    const { state, ask, give } = start();
    ask('team1', 500);
    ask('team2', 100);
    expect(give([500, 100, 0])).toBe(false);
    ask('team3', 0);
    expect(bargainOf(state).step).toBe('GIVE');
    expect(getBargainDeadline(state.round)).toBe(T0 + BARGAIN_SECONDS.GIVE * 1000);
    expect(give([500, 150, 0])).toBe(true);
    expect(onFloor(state)).toEqual(['team1', 'team2', 'team3']);
    expect(Object.values(state.teams).map((t) => t.coins)).toEqual([1500, 2150, 3000, 3350]);
  });

  it('drags it down for one gang that begged for more, which then gets nothing', () => {
    const { state, ask, give } = start();
    ask('team1', 500);
    ask('team2', 100);
    ask('team3', 1000);
    give([500, 150, 990]);
    expect(onFloor(state)).toHaveLength(4);
    expect(Object.values(state.teams).map((t) => t.coins)).toEqual([1500, 2150, 3000, 3350]);
  });

  it('never lets it give away more than it has', () => {
    const { state, ask, give } = start([1000, 1000, 1000, 600]);
    (['team1', 'team2', 'team3'] as const).forEach((tid) => ask(tid, 200));
    expect(give([200, 200, 201])).toBe(false);
    expect(give([200, 200, 200])).toBe(true);
    expect(state.teams.team4.coins).toBe(0);
    expect(onFloor(state)).toEqual(['team1', 'team2', 'team3']);
  });

  it('takes silence for nothing, on either side', () => {
    const { state, ask } = start();
    ask('team1', 10);
    closeBargainStep(state, T0 + 41_000);
    expect(bargainOf(state)).toMatchObject({ step: 'GIVE', asks: { team1: 10, team2: 0, team3: 0 } });
    closeBargainStep(state, T0 + 90_000);
    expect(onFloor(state)).toHaveLength(4);
    expect(state.teams.team4.coins).toBe(4000);
  });
});

describe('the bargain on its way through the game', () => {
  it('is played from a phone, and too late counts for nothing', () => {
    const state = startLadderBargain(revealed(['team2']), T0);
    const event = {
      id: 'e1',
      type: 'LMS_MINIGAME_ACTION' as const,
      teamId: 'team2' as const,
      timestamp: T0,
      payload: { subType: 'BARGAIN_ANSWER', answer: 'TAKE' },
    };
    const inTime = applyPlayerAction(state, event as never, T0 + 1000);
    expect(inTime.status).toBe('APPLIED');
    expect(bargainOf(inTime.nextState).step).toBe('DONE');
    expect(applyPlayerAction(state, event as never, T0 + 31_000).status).toBe('REJECTED');
  });

  it('reaches the other screens and survives a repair', () => {
    const state = startLadderBargain(revealed(['team1', 'team2', 'team3']), T0);
    applyBargainAction(state, 'team1', { subType: 'BARGAIN_ASK', amount: 0 }, T0);
    const sent = rehydrateStateFromLocal(JSON.parse(JSON.stringify(stripStaticDataForSync(state))));
    expect(bargainOf(sent)).toEqual(bargainOf(state));
    expect(bargainOf(sanitizeGameState(state))).toEqual(bargainOf(state));
  });

  it('leads into the ghost ladder with everybody who was dragged along', () => {
    const state = startLadderBargain(revealed(['team2']), T0);
    closeBargainStep(state, T0 + 31_000);
    const ladder = enterGame4AutoMinigame(enterGame4MinigamePoster(state, T0), T0);
    expect(onFloor(ladder)).toHaveLength(4);
    expect(ladder.round.lastMan!.bargain).toBeNull();
    expect(ladder.round.lastMan!.amidakuji).toBeDefined();
  });
});

describe('what everybody sees of the bargain', () => {
  const bribed = (answer: 'TAKE' | 'REFUSE') => {
    const state = startLadderBargain(revealed(['team1']), T0);
    applyBargainAction(state, 'team1', { subType: 'BARGAIN_ANSWER', answer }, T0 + 1000);
    return state;
  };
  const html = (node: React.ReactElement) => renderToStaticMarkup(node);

  it('says on the big screen that the money was taken, even when it was not', () => {
    const [taken, refused] = (['TAKE', 'REFUSE'] as const).map((answer) => {
      const { round, teams } = bribed(answer);
      return html(
        createElement(LadderBargainStage, { bargain: round.lastMan!.bargain!, show: getBargainShow(round), teams })
      );
    });
    expect(refused).toBe(taken);
    const before = startLadderBargain(revealed(['team1']), T0);
    expect(getScreenSounds(before, bribed('TAKE'))).toEqual(getScreenSounds(before, bribed('REFUSE')));
    expect(refused).toContain('รับ 2,000 ฿ แล้วลากทุกคนมาด้วย');
  });

  it('tells the truth only to the gang itself, the GM and the MC', () => {
    const state = bribed('REFUSE');
    const phone = (teamId: TeamId) =>
      html(
        createElement(BargainPhone, {
          bargain: bargainOf(state), teams: state.teams, teamId, isBusy: false, isShowRunning: false, onAct: () => {},
        })
      );
    expect(phone('team1')).toContain('ไม่รับเหรอ');
    expect(phone('team2')).toContain('รับเงินข้าไป 2,000 ฿');
    expect(getMcCue(state).stress.join()).toContain('ไม่ได้รับเงิน');
  });

  it('keeps the GM and the music waiting until the big screen has told it', () => {
    const { round } = bribed('TAKE');
    const show = getBargainShow(round)!;
    expect(getGallowsShow(round)?.resultMs).toBe(show.resultMs);
    expect(getBgmCue(bribed('TAKE'), false, true).track).toBe('bargain-tense');
    expect(getBgmCue(bribed('TAKE'), false).track).toBe('bargain-show');
    expect(getBgmCue(startLadderBargain(revealed(['team1']), T0), false).track).toBe('bargain-tense');
  });

  it('buzzes the phones that have to decide, and no others', () => {
    const before = revealed(['team1', 'team2']);
    const after = startLadderBargain(before, T0);
    expect(getPhoneCue(before, after, 'team1')).toBe('your-turn');
    expect(getPhoneCue(before, after, 'team3')).toBeNull();
  });

  it('lets Krampus tell which friends he drags along when time is up', () => {
    const state = startLadderBargain(revealed(['team1', 'team2']), T0);
    applyBargainAction(state, 'team1', { subType: 'BARGAIN_DRAG', target: 'team3' }, T0 + 2000);
    const waiting = startAutoPick(state, T0 + 40_000, true)!;
    expect(waiting.round.autoPick).toMatchObject({ kind: 'FRIEND', picks: { team2: 'team4' } });
    expect(waiting.round.lastMan!.bargain!.step).toBe('CHOOSE');
    const done = finishAutoPick(waiting, T0 + 43_000).round;
    expect(done.autoPick).toBeUndefined();
    expect(done.lastMan!.bargain).toMatchObject({ step: 'DONE', drags: { team1: 'team3', team2: 'team4' } });
  });

  it('still ends when the clock is locked before anybody has decided', () => {
    const { round } = startLadderBargain(revealed(['team1']), T0);
    expect(isBargainOutOfTime(round)).toBe(false);
    round.status = 'LOCKED';
    expect(isBargainOutOfTime(round)).toBe(true);
    round.lastMan!.bargain!.step = 'DONE';
    expect(isBargainOutOfTime(round)).toBe(false);
  });
});

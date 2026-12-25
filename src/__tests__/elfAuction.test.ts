import { describe, expect, it } from 'vitest';
import { computeRoundScoring } from '../context/GameContext';
import {
  createInitialLastManState,
  INITIAL_GAME_STATE,
  scoreChronoTeam,
  TEAM_ORDER,
} from '../data/initialData';
import { applyOfflineChairRewardsToState } from '../logic/adminFlowLogic';
import {
  clearElfAuction,
  drawNextElf,
  ELF_COUNTDOWN_MS,
  finishElfAuction,
  getLastElfPrice,
  getNextElfBid,
  getShownMoney,
  getTeamsWithShownMoney,
  openElfBidding,
  placeElfBid,
  settleElfCountdown,
  skipElfAuction,
  startElfAuction,
  startElfCountdown,
} from '../logic/elfAuction';
import { applyBuyExtraTime, EXTRA_TIME_PRICE } from '../logic/extraTime';
import { resolveGame4Minigame } from '../logic/game4';
import { restoreHostSnapshot } from '../logic/hostUndo';
import { initPollMineGame } from '../logic/pollMine';
import { sanitizeGameState } from '../logic/sanitizeState';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { ElfId, KrampusGameState, TeamId } from '../types/game';

const first = () => 0;

function opened(): KrampusGameState {
  const base = structuredClone(INITIAL_GAME_STATE);
  const state = startElfAuction(base);
  state.round = { ...state.round, gameStage: 'WORLD_MAP', introStep: 'AUCTION' };
  return openElfBidding(drawNextElf(state, 0, first), 0);
}

const bid = placeElfBid;

function sellAt(state: KrampusGameState, teamId: TeamId, price: number): KrampusGameState {
  const others = TEAM_ORDER.filter((t) => t !== teamId && !state.teams[t].elf);
  let next = state;
  for (let p = 100; p < price; p += 10) {
    const isLastButOne = ((price - p) / 10) % 2 === 1;
    next = bid(next, isLastButOne ? others[0] : teamId, p, 1_000);
  }
  next = bid(next, teamId, price, 1_000);
  if (next.elfAuction!.phase === 'SOLD') return next;
  return settleElfCountdown(startElfCountdown(next, 0), ELF_COUNTDOWN_MS);
}

function withElf(teamId: TeamId, elf: ElfId): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  for (const team of Object.values(state.teams)) team.coins = 1_000;
  state.teams[teamId].elf = elf;
  return state;
}

describe('elf auction', () => {
  it('lets a team jump to any step of 10 above the leader', () => {
    let state = opened();
    for (const price of [90, 105, 310]) {
      expect(bid(state, 'team1', price, 1_000)).toBe(state);
    }
    state = bid(state, 'team1', 110, 1_000);
    state = bid(state, 'team2', 150, 1_000);
    expect(state.elfAuction).toMatchObject({ price: 150, leader: 'team2' });
    expect(bid(state, 'team3', 130, 1_000)).toBe(state);
    expect(getNextElfBid(state.elfAuction!)).toBe(160);
    expect(bid(state, 'team3', 300, 1_000).teams.team3.elf).toBe('AI');
  });

  it('starts at 100 and does not let the leader raise itself', () => {
    let state = opened();
    expect(getNextElfBid(state.elfAuction!)).toBe(100);
    state = bid(state, 'team1', 100, 1_000);
    expect(state.elfAuction).toMatchObject({ price: 100, leader: 'team1' });
    expect(bid(state, 'team1', 110, 1_000)).toBe(state);
  });

  it('gives a price to whoever arrives first', () => {
    const state = bid(opened(), 'team1', 100, 1_000);
    expect(bid(state, 'team2', 100, 1_000)).toBe(state);
  });

  it('restarts the 5 seconds on every bid, then sells to the leader', () => {
    let state = startElfCountdown(bid(opened(), 'team1', 100, 1_000), 1_000);
    expect(state.elfAuction!.countdownEndsAt).toBe(6_000);
    state = bid(state, 'team2', 110, 5_500);
    expect(state.elfAuction!.countdownEndsAt).toBe(10_500);
    expect(settleElfCountdown(state, 6_000)).toBe(state);
    state = settleElfCountdown(state, 10_500);
    expect(state.elfAuction!.phase).toBe('SOLD');
    expect(state.teams.team2).toMatchObject({ elf: 'AI', coins: 2_190 });
    expect(bid(state, 'team3', 120, 1_000)).toBe(state);
  });

  it('sells at once at 300', () => {
    const state = sellAt(opened(), 'team3', 300);
    expect(state.teams.team3).toMatchObject({ elf: 'AI', coins: 2_000 });
  });

  it('lets the elf pick a team without one when nobody bids', () => {
    let state = sellAt(opened(), 'team1', 100);
    state = openElfBidding(drawNextElf(state, 0, first), 0);
    state = settleElfCountdown(startElfCountdown(state, 0), ELF_COUNTDOWN_MS, first);
    expect(state.elfAuction!.sales.OMSIN).toEqual({ teamId: 'team2', price: 100, how: 'ELF_PICK' });
  });

  it('gives the last team the last elf for the dearest price, and every team ends with one elf', () => {
    let state = sellAt(opened(), 'team1', 100);
    state = sellAt(openElfBidding(drawNextElf(state, 0, first), 0), 'team2', 120);
    const third = openElfBidding(drawNextElf(state, 0, first), 0);
    expect(bid(third, 'team1', 100, 1_000)).toBe(third);
    state = sellAt(openElfBidding(drawNextElf(state, 0, first), 0), 'team3', 150);
    state = openElfBidding(drawNextElf(state, 0, first), 0);
    expect(state.elfAuction!.sales.TO).toEqual({ teamId: 'team4', price: 150, how: 'LAST' });
    expect(new Set(TEAM_ORDER.map((t) => state.teams[t].elf)).size).toBe(4);
    expect(TEAM_ORDER.map((t) => state.teams[t].coins)).toEqual([2_200, 2_180, 2_150, 2_150]);

    const game1 = initPollMineGame(finishElfAuction(state));
    expect(TEAM_ORDER.map((t) => game1.teams[t].coins)).toEqual([2_200, 2_180, 2_150, 2_150]);
    expect(TEAM_ORDER.map((t) => game1.teams[t].shields)).toEqual([4, 3, 3, 3]);

    const cleared = clearElfAuction(state);
    expect(TEAM_ORDER.map((t) => cleared.teams[t].coins)).toEqual([2_000, 2_000, 2_000, 2_000]);
    expect(TEAM_ORDER.some((t) => cleared.teams[t].elf)).toBe(false);
  });

  it('raises the price of the last elf with the bid on the table', () => {
    let state = opened();
    expect(getLastElfPrice(state.elfAuction!)).toBe(100);
    state = bid(state, 'team1', 180, 1_000);
    expect(getLastElfPrice(state.elfAuction!)).toBe(180);
    state = openElfBidding(drawNextElf(sellAt(opened(), 'team1', 220), 0, first), 0);
    expect(getLastElfPrice(bid(state, 'team2', 110, 0).elfAuction!)).toBe(220);
  });

  it('takes back a wrong bid, and stops the call it was made in', () => {
    const before = startElfCountdown(bid(opened(), 'team1', 100, 0), 0);
    const wrong = bid(before, 'team2', 300, 1_000);
    expect(wrong.teams.team2.elf).toBe('AI');
    const undone = restoreHostSnapshot(before, wrong);
    expect(undone.teams.team2.elf).toBeUndefined();
    expect(undone.elfAuction).toMatchObject({ leader: 'team1', price: 100, countdownEndsAt: null });
  });

  it('can be skipped, leaving every team without an elf', () => {
    const state = skipElfAuction(sellAt(opened(), 'team1', 100));
    expect(state.elfAuction).toMatchObject({ phase: 'DONE', sales: {} });
    expect(TEAM_ORDER.map((t) => state.teams[t].coins)).toEqual([2_000, 2_000, 2_000, 2_000]);
    expect(TEAM_ORDER.some((t) => state.teams[t].elf)).toBe(false);
  });

  it('shows only the money the big screen has handed out', () => {
    const lobby = structuredClone(INITIAL_GAME_STATE);
    lobby.round = { ...lobby.round, gameStage: 'LOBBY' };
    expect(getShownMoney(lobby, 'team1')).toBe(0);
    expect(getTeamsWithShownMoney(opened()).team4.coins).toBe(300);
    const sold = sellAt(opened(), 'team2', 120);
    expect(getShownMoney(sold, 'team1')).toBe(300);
    expect(getShownMoney(sold, 'team2')).toBe(180);
    sold.round = { ...sold.round, introStep: 'HALL' };
    expect(getShownMoney(sold, 'team2')).toBe(2_180);
    expect(getShownMoney(skipElfAuction(opened()), 'team1')).toBe(2_000);
  });

  it('counts what the GM changes by hand at once, and takes it into game 1', () => {
    const state = opened();
    state.teams.team1.coins += 50;
    expect(getShownMoney(state, 'team1')).toBe(350);
    const sold = sellAt(state, 'team1', 100);
    expect(getShownMoney(sold, 'team1')).toBe(250);
    expect(initPollMineGame(sold).teams.team1.coins).toBe(2_250);
    // Playing game 1 again starts afresh
    sold.round = { ...sold.round, gameStage: 'POLL_MINE' };
    expect(initPollMineGame(sold).teams.team1.coins).toBe(2_200);
  });

  it('reaches the other screens whole, even after Firebase drops empty values', () => {
    const state = opened();
    const dropped = JSON.parse(
      JSON.stringify(stripStaticDataForSync(state), (_k, v) =>
        v === null || (typeof v === 'object' && Object.keys(v).length === 0) ? undefined : v
      )
    );
    expect(sanitizeGameState(rehydrateStateFromLocal(dropped)).elfAuction).toEqual(
      state.elfAuction
    );
    const sold = sellAt(state, 'team2', 100);
    expect(rehydrateStateFromLocal(stripStaticDataForSync(sold)).teams.team2.elf).toBe('AI');
  });
});

describe('elf powers', () => {
  it('Omsin halves only the first wrong guess', () => {
    const state = withElf('team1', 'OMSIN');
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      inputMode: 'MODE_B_YEAR',
      chronoSubRound: 'CHRONO_SUB1_CLASSIC',
      targetYear: 2000,
      yearUnit: 'CE',
      status: 'LOCKED',
      rewardsApplied: false,
    });
    const guess = (value: number) => ({ value, elapsedMs: 1_000, submittedAt: 1, locked: true });
    state.submissions = { team1: guess(1992), team2: guess(1992) } as never;
    const after = computeRoundScoring(state).nextState;
    const full = 1_000 - after.teams.team2.coins;
    expect(full).toBeGreaterThan(0);
    expect(1_000 - after.teams.team1.coins).toBe(full / 2);
    expect(scoreChronoTeam(after.round, 'team1', 1992, 8).delta).toBe(-full / 2);

    const again = computeRoundScoring({
      ...after,
      submissions: state.submissions,
      round: { ...after.round, status: 'LOCKED', rewardsApplied: false },
    }).nextState;
    expect(after.teams.team1.coins - again.teams.team1.coins).toBe(full);
  });

  it('Omsin halves a wrong chair, and recalculating does not use it up twice', () => {
    const state = withElf('team1', 'OMSIN');
    Object.assign(state.round, {
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB3_FAST_FINGER',
      yearMin: 2000,
      yearMax: 2009,
      targetYear: 2000,
      chairAssignments: { 8: ['team1'], 9: ['team2'] },
      chairAbsent: ['team3', 'team4'],
      elfHalfLossTeamId: 'team1',
    });
    state.teams.team1.elfUsedIn = [2];
    const used = applyOfflineChairRewardsToState(state).nextState;
    expect(used.teams.team1.coins).toBe(1_000 - 2 * (1_000 - fresh().teams.team1.coins));

    const again = applyOfflineChairRewardsToState(fresh(), 1, { allowReaward: true }).nextState;
    expect(again.teams.team1).toMatchObject({ coins: fresh().teams.team1.coins, elfUsedIn: [2] });

    function fresh() {
      const clean = structuredClone(state);
      clean.teams.team1.elfUsedIn = [];
      return applyOfflineChairRewardsToState(clean).nextState;
    }
  });

  it('Rain gets one free purchase, then pays', () => {
    const state = withElf('team1', 'RAIN');
    const open = (s: KrampusGameState) => {
      Object.assign(s.round, {
        gameStage: 'TIMEJINX',
        chronoSubRound: 'CHRONO_SUB1_CLASSIC',
        status: 'LOCKED',
        extraTime: { questionKey: 'q', openedAt: 1_000 },
      });
      return s;
    };
    open(state);
    expect(applyBuyExtraTime(state, 'team1', 2_000)).toBeNull();
    expect(state.teams.team1.coins).toBe(1_000);
    open(state);
    expect(applyBuyExtraTime(state, 'team1', 2_000)).toBeNull();
    expect(state.teams.team1.coins).toBe(1_000 - EXTRA_TIME_PRICE);
  });

  it('To takes one hit in place of a heart', () => {
    const state = withElf('team1', 'TO');
    const lms = createInitialLastManState(state.teams);
    state.round = { ...state.round, gameStage: 'TRIVIA_MURDER', lastMan: lms };
    lms.phase = 'PART1_MINIGAME';
    lms.activeMinigame = 'SPLIT_OR_STEAL';
    lms.splitStealPicks = { team1: 'STEAL', team2: 'STEAL' };
    for (const tid of ['team1', 'team2'] as const) lms.teamStates[tid].inKillingFloor = true;
    const hearts = lms.teamStates.team1.hearts;
    const after = resolveGame4Minigame(state, 1_000);
    expect(after.round.lastMan!.teamStates.team1.hearts).toBe(hearts);
    expect(after.round.lastMan!.teamStates.team2.hearts).toBe(hearts - 1);
    expect(after.round.lastMan!.elfBlockedTeamId).toBe('team1');
    expect(after.teams.team1.elfUsedIn).toEqual([4]);
  });
});

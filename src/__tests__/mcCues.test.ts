import { describe, expect, it } from 'vitest';
import { createInitialLastManState, INITIAL_GAME_STATE, TEAM_ORDER } from '../data/initialData';
import { drawNextElf, ELVES, openElfBidding, startElfAuction } from '../logic/elfAuction';
import { getMcCue, MC_MINIGAMES, MC_STOPS } from '../logic/mcCues';
import { stripStaticDataForSync } from '../logic/syncLogic';
import { initPollMineGame } from '../logic/pollMine';
import { GameStage, KrampusGameState, LastManPhase, RoundConfig } from '../types/game';

function at(gameStage: GameStage, round: Partial<RoundConfig> = {}): KrampusGameState {
  const state = structuredClone(INITIAL_GAME_STATE);
  state.round = { ...state.round, gameStage, briefingOpen: false, elfIntro: false, ...round };
  return state;
}

function inGame4(phase: LastManPhase, extra: object = {}): KrampusGameState {
  const state = at('TRIVIA_MURDER');
  state.round.lastMan = { ...createInitialLastManState(state.teams), phase, ...extra };
  return state;
}

const textOf = (state: KrampusGameState) => JSON.stringify(getMcCue(state));

const GAME2_ROUNDS: Partial<RoundConfig>[] = [
  { presetId: 'tj-1', chronoSubRound: 'CHRONO_SUB1_CLASSIC' },
  { presetId: 'tj-4', chronoSubRound: 'CHRONO_SUB2_TRAP' },
  { presetId: 'tj-6', chronoSubRound: 'CHRONO_SUB2_TRAP' },
  { presetId: 'tj-9', chronoSubRound: 'CHRONO_SUB3_FAST_FINGER' },
];

const GAME4_PHASES: LastManPhase[] = [
  'KRAMPUS_TWIST',
  'PART1_TRIVIA',
  'PART1_TRIVIA_REVEAL',
  'PART1_MINIGAME_POSTER',
  'MINIGAME_RULES',
  'PART1_MINIGAME',
  'PART1_MINIGAME_REVEAL',
  'PART1_GREED_TAX',
  'PART2_INTRO',
  'PART2_CLUE',
  'PART2_STAIRCASE_PREVIEW',
  'PART2_QUESTION',
  'PART2_REVEAL',
  'CHAMPION',
];

const STATUSES = ['IDLE', 'ACTIVE', 'LOCKED', 'REVEALED'] as const;

describe('MC prompter cues', () => {
  it('always has a place, something to say and what comes next', () => {
    const states = [
      at('LOBBY'),
      at('WORLD_MAP', { introStep: 'AUCTION' }),
      at('WORLD_MAP', { introStep: 'MANSION' }),
      at('WORLD_MAP'),
      at('QUIXORT'),
      at('FINALE'),
      ...[1, 2, 3, 4].map((finaleRevealStep) => at('FINALE', { finaleRevealStep })),
      ...STATUSES.flatMap((status) => [
        initPollMineGame(at('POLL_MINE', { status })),
        ...GAME2_ROUNDS.map((round) => at('TIMEJINX', { ...round, status })),
      ]),
      ...GAME4_PHASES.flatMap((phase) =>
        STATUSES.map((status) => {
          const state = inGame4(phase);
          state.round.status = status;
          return state;
        })
      ),
    ];
    for (const state of states) {
      const cue = getMcCue(state);
      expect(cue.place && cue.now && cue.next, textOf(state)).toBeTruthy();
      expect(MC_STOPS[cue.stop]).toBeDefined();
      expect(textOf(state)).not.toMatch(/undefined|NaN|ทีม|Team/);
    }
  });

  it('puts a break, the money page and the rules ahead of the stage, like the big screen', () => {
    const state = at('POLL_MINE', { briefingOpen: true });
    expect(getMcCue(state).now).toBe('อธิบายกติกา');
    state.showLeaderboardOverlay = true;
    expect(getMcCue(state).now).toBe('ประกาศเงินของแต่ละแก๊ง');
    state.round.isIntermission = true;
    expect(getMcCue(state).now).toContain('พักเบรก');
  });

  it('keeps the drawn elf out of the text until the draw has stopped', () => {
    const drawing = drawNextElf(startElfAuction(at('WORLD_MAP', { introStep: 'AUCTION' })), 0, () => 0);
    const name = ELVES[drawing.elfAuction!.current!].name;
    expect(textOf(drawing)).not.toContain(name);
    expect(textOf(openElfBidding(drawing, 0))).toContain(name);
  });

  it('keeps the drawn minigame out of the text until its poster is up', () => {
    const extra = { activeMinigame: 'POISONED_WINE' as const };
    const { name } = MC_MINIGAMES.POISONED_WINE;
    expect(textOf(inGame4('PART1_TRIVIA_REVEAL', extra))).not.toContain(name);
    expect(textOf(inGame4('PART1_MINIGAME_POSTER', extra))).toContain(name);
  });

  it('announces the rich tax after the last round, and what each gang pays', () => {
    expect(getMcCue(inGame4('PART1_MINIGAME_REVEAL', { part1Round: 5 })).next).toContain('ภาษี');
    expect(getMcCue(inGame4('PART1_MINIGAME_REVEAL', { part1Round: 3 })).next).not.toContain('ภาษี');
    const greedTaxReport = [{ teamId: 'team1', before: 3000, after: 2000, lost: 1000 }];
    const cue = getMcCue(inGame4('PART1_GREED_TAX', { part1Round: 5, greedTaxReport }));
    expect(cue.stress.join()).toContain('1,000 ฿');
    expect(cue.next).toContain('ขึ้นบันได');
  });

  it('never carries the answer before the reveal', () => {
    for (const status of STATUSES.slice(0, 3)) {
      const state = at('TIMEJINX', { ...GAME2_ROUNDS[0], status, targetYear: 1997 });
      expect(getMcCue(state).answer).toBeUndefined();
      expect(getMcCue(stripStaticDataForSync(state) as KrampusGameState).answer).toBeUndefined();
    }
    expect(getMcCue(at('TIMEJINX', { ...GAME2_ROUNDS[0], status: 'REVEALED', targetYear: 1997 })).answer).toContain('1997');
  });

  it('does not say who has already thrown a trap', () => {
    const state = at('TIMEJINX', { ...GAME2_ROUNDS[1], chronoSubStep: 'TRAP_PLACEMENT' } as Partial<RoundConfig>);
    expect(getMcCue(state).waitingFor).toBeUndefined();
  });

  it('lists only the gangs that have not answered', () => {
    const state = inGame4('PART2_QUESTION');
    state.round.status = 'ACTIVE';
    state.submissions = { [TEAM_ORDER[0]]: {} } as unknown as KrampusGameState['submissions'];
    expect(getMcCue(state).waitingFor).toEqual(TEAM_ORDER.slice(1));
  });
});

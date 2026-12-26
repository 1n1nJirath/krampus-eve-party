import {
  ChronoSubRound,
  EightDoorsSubRound,
  GameMode,
  KrampusGameState,
  LastManPart1Question,
  LastManPart2Question,
  QuestionPreset,
  ToyFactoryDataset,
} from '../types/game';
import {
  DEFAULT_LAST_MAN_PART1_QUESTIONS,
  DEFAULT_LAST_MAN_PART2_QUESTIONS,
  DEFAULT_PRESETS,
  DEFAULT_TOY_FACTORY_DATASETS,
} from '../data/initialData';
import {
  DEMO_LAST_MAN_PART1_QUESTIONS,
  DEMO_LAST_MAN_PART2_QUESTIONS,
  DEMO_PRESETS,
  DEMO_TOY_FACTORY_DATASETS,
} from '../data/demoQuestions';

export interface ModeQuestionBank {
  mode: GameMode;
  presets: QuestionPreset[];
  game1Presets: QuestionPreset[];
  game2Presets: QuestionPreset[];
  toyFactoryDatasets: ToyFactoryDataset[];
  lastManPart1Questions: LastManPart1Question[];
  lastManPart2Questions: LastManPart2Question[];
  /** Unified list of all Game 4 questions (Part 1 + Part 2) for convenient inspection */
  allGame4Questions: Array<LastManPart1Question | LastManPart2Question>;
}

/**
 * Pure selector returning the complete question bank for `'live'` vs `'demo'` mode.
 * Ensures UI components and state reducers never hardcode live vs demo question arrays.
 */
export function getQuestionsForMode(mode: GameMode = 'live'): ModeQuestionBank {
  const normalizedMode: GameMode = mode === 'demo' ? 'demo' : 'live';
  const presets = normalizedMode === 'demo' ? DEMO_PRESETS : DEFAULT_PRESETS;
  const toyFactoryDatasets =
    normalizedMode === 'demo' ? DEMO_TOY_FACTORY_DATASETS : DEFAULT_TOY_FACTORY_DATASETS;
  const lastManPart1Questions =
    normalizedMode === 'demo'
      ? DEMO_LAST_MAN_PART1_QUESTIONS
      : DEFAULT_LAST_MAN_PART1_QUESTIONS;
  const lastManPart2Questions =
    normalizedMode === 'demo'
      ? DEMO_LAST_MAN_PART2_QUESTIONS
      : DEFAULT_LAST_MAN_PART2_QUESTIONS;

  return buildBank(normalizedMode, {
    presets,
    toyFactoryDatasets,
    lastManPart1Questions,
    lastManPart2Questions,
  });
}

type QuestionLists = Pick<
  ModeQuestionBank,
  'presets' | 'toyFactoryDatasets' | 'lastManPart1Questions' | 'lastManPart2Questions'
>;

function buildBank(mode: GameMode, lists: QuestionLists): ModeQuestionBank {
  return {
    mode,
    ...lists,
    game1Presets: lists.presets.filter((p) => p.gameStage === 'POLL_MINE'),
    game2Presets: lists.presets.filter((p) => p.gameStage === 'TIMEJINX'),
    allGame4Questions: [...lists.lastManPart1Questions, ...lists.lastManPart2Questions],
  };
}

const LIVE_EDITS_KEY = 'krampus_live_question_edits_v1';

function pickEdited<T extends { id: string }>(current: T[] | undefined, defaults: T[]): T[] {
  const defaultJson = new Map(defaults.map((d) => [d.id, JSON.stringify(d)]));
  return (current ?? []).filter((q) => defaultJson.get(q.id) !== JSON.stringify(q));
}

export function mergeById<T extends { id: string }>(defaults: T[], overrides?: T[]): T[] {
  if (!overrides || overrides.length === 0) {
    return defaults;
  }
  const overrideMap = new Map(overrides.map((item) => [item.id, item]));
  const merged = defaults.map((item) => overrideMap.get(item.id) || item);
  for (const ov of overrides) {
    if (!defaults.some((d) => d.id === ov.id)) {
      merged.push(ov);
    }
  }
  return merged;
}

/**
 * What the other screens get has no answers in it, and an older version could turn such a screen into
 * the GM page and save its questions. Answers that are gone come back from the built-in questions;
 * whatever else the GM has written stays.
 */
export function withLostAnswers<
  T extends Partial<Pick<QuestionLists, 'toyFactoryDatasets' | 'lastManPart1Questions' | 'lastManPart2Questions'>>
>(lists: T, mode: GameMode = 'live'): T {
  const bank = getQuestionsForMode(mode);
  const { toyFactoryDatasets, lastManPart1Questions, lastManPart2Questions } = lists;
  const isLost =
    toyFactoryDatasets?.some((d) => d.items.some((item) => !item.realValue)) ||
    lastManPart1Questions?.some((q) => !q.correctKey) ||
    lastManPart2Questions?.some((q) => !q.correctKey);
  if (!isLost) return lists;
  const byId = <Q extends { id: string }>(list: Q[], id: string) => list.find((q) => q.id === id);
  return {
    ...lists,
    ...(toyFactoryDatasets && {
      toyFactoryDatasets: toyFactoryDatasets.map((d) => {
        const items = byId(bank.toyFactoryDatasets, d.id)?.items ?? [];
        return {
          ...d,
          items: d.items.map((item) =>
            item.realValue ? item : { ...item, realValue: byId(items, item.id)?.realValue ?? '' }
          ),
        };
      }),
    }),
    ...(lastManPart1Questions && {
      lastManPart1Questions: lastManPart1Questions.map((q) => {
        const own = byId(bank.lastManPart1Questions, q.id);
        return q.correctKey || !own ? q : { ...q, correctKey: own.correctKey };
      }),
    }),
    ...(lastManPart2Questions && {
      lastManPart2Questions: lastManPart2Questions.map((q) => {
        const own = byId(bank.lastManPart2Questions, q.id);
        if (q.correctKey || !own) return q;
        return {
          ...q,
          correctKey: own.correctKey,
          ...(q.statements && {
            statements: q.statements.map((s, i) => ({
              ...s,
              isMatch: own.statements?.[i]?.isMatch,
              isTrue: own.statements?.[i]?.isTrue,
            })),
          }),
        };
      }),
    }),
  };
}

/** Keeps the GM's own edits of the live questions on this computer while demo questions are in play. */
export function saveLiveQuestionEdits(state: KrampusGameState): void {
  const bank = getQuestionsForMode('live');
  const edits: QuestionLists = {
    presets: pickEdited(state.presets, bank.presets),
    toyFactoryDatasets: pickEdited(state.toyFactoryDatasets, bank.toyFactoryDatasets),
    lastManPart1Questions: pickEdited(state.lastManPart1Questions, bank.lastManPart1Questions),
    lastManPart2Questions: pickEdited(state.lastManPart2Questions, bank.lastManPart2Questions),
  };
  try {
    localStorage.setItem(LIVE_EDITS_KEY, JSON.stringify(edits));
  } catch {
    // Storage full or blocked: going back to live then loads the built-in questions
  }
}

/** The live questions with the edits that `saveLiveQuestionEdits` kept. */
export function getEditedLiveQuestions(): ModeQuestionBank {
  const bank = getQuestionsForMode('live');
  let edits: Partial<QuestionLists> = {};
  try {
    edits = withLostAnswers(JSON.parse(localStorage.getItem(LIVE_EDITS_KEY) || '{}') || {});
  } catch {
    // Unreadable edits: use the built-in questions
  }
  return buildBank('live', {
    presets: mergeById(bank.presets, edits.presets),
    toyFactoryDatasets: mergeById(bank.toyFactoryDatasets, edits.toyFactoryDatasets),
    lastManPart1Questions: mergeById(bank.lastManPart1Questions, edits.lastManPart1Questions),
    lastManPart2Questions: mergeById(bank.lastManPart2Questions, edits.lastManPart2Questions),
  });
}

/**
 * Resolves the default Game 1 preset for a given `EightDoorsSubRound` from the active preset list,
 * avoiding hardcoded `'pm-1' | 'pm-2' | 'pm-3'` IDs so both `'live'` and `'demo'` modes work identically.
 */
export function findDefaultGame1PresetForSubRound(
  presets: QuestionPreset[],
  subRound: EightDoorsSubRound
): QuestionPreset | undefined {
  const g1 = presets.filter((p) => p.gameStage === 'POLL_MINE');
  if (subRound === 'SUB1_SURVIVAL') {
    return g1.find((p) => p.eightDoorsSubRound === 'SUB1_SURVIVAL') || g1[0];
  }
  if (subRound === 'SUB2_SNAKE_DRAFT' || subRound === 'SUB2_AUCTION') {
    return (
      g1.find(
        (p) =>
          p.eightDoorsSubRound === 'SUB2_SNAKE_DRAFT' ||
          p.eightDoorsSubRound === 'SUB2_AUCTION'
      ) || g1[1] || g1[0]
    );
  }
  return g1.find((p) => p.eightDoorsSubRound === 'SUB3_POLARITY') || g1[2] || g1[0];
}

/**
 * Resolves the presets belonging to a given `ChronoSubRound` from the active preset list,
 * avoiding hardcoded `'tj-1'..'tj-9'` IDs so both `'live'` and `'demo'` modes work identically.
 */
export function getChronoPresetsForSubRound(
  presets: QuestionPreset[],
  subRound: ChronoSubRound
): QuestionPreset[] {
  return presets.filter(
    (p) => p.gameStage === 'TIMEJINX' && (p.chronoSubRound || 'CHRONO_SUB1_CLASSIC') === subRound
  );
}

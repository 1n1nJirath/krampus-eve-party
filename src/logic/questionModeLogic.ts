import {
  ChronoSubRound,
  EightDoorsSubRound,
  GameMode,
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

  return {
    mode: normalizedMode,
    presets,
    game1Presets: presets.filter((p) => p.gameStage === 'POLL_MINE'),
    game2Presets: presets.filter((p) => p.gameStage === 'TIMEJINX'),
    toyFactoryDatasets,
    lastManPart1Questions,
    lastManPart2Questions,
    allGame4Questions: [...lastManPart1Questions, ...lastManPart2Questions],
  };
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

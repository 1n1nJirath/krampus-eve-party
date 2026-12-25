import { createRoundFromPreset } from '../data/initialData';
import { QuestionPreset, RoundConfig } from '../types/game';
import { buildSavedPresetFromRound } from './pollMine';

/** Works out again which doors are right after the GM renames or reorders the answers. */
export function normalizeEditedPreset(preset: QuestionPreset): QuestionPreset {
  if (preset.gameStage !== 'POLL_MINE') return preset;
  return buildSavedPresetFromRound(createRoundFromPreset(preset), preset);
}

/** Shows an edit on the big screen only when that question is up and nobody has played it yet. */
export function applyPresetEditToRound(round: RoundConfig, preset: QuestionPreset): RoundConfig {
  const isUp = round.presetId === preset.id && round.gameStage === preset.gameStage;
  if (!isUp || round.status !== 'IDLE' || round.snakeDraftPicks?.length) return round;
  const fresh = createRoundFromPreset(preset);
  return {
    ...round,
    title: fresh.title,
    subtitle: fresh.subtitle,
    questionText: fresh.questionText,
    choices: fresh.choices,
    correctChoices: fresh.correctChoices,
    trapChoices: fresh.trapChoices,
    targetYear: fresh.targetYear,
    yearUnit: fresh.yearUnit,
    answerType: fresh.answerType,
    unitLabel: fresh.unitLabel,
    yearMin: fresh.yearMin,
    yearMax: fresh.yearMax,
    nearMiss: fresh.nearMiss,
    lossEvery: fresh.lossEvery,
  };
}

import { RoundConfig } from '../types/game';
import { shouldSpinChronoEventBeforeQuestion } from './chronoLogic';

export type Game2CanonicalPhase =
  | 'PART_RULES'
  | 'WHEEL_SPIN'
  | 'EVENT_SPIN'
  | 'EVENT_REVEAL'
  | 'PRE_TRAP_WARNING'
  | 'TRAP_PLACEMENT'
  | 'KILL_FEED'
  | 'STAGE_BLANK'
  | 'QUESTION_ONLY'
  | 'CHOICES_REVEALED'
  | 'QUESTION_PREVIEW'
  | 'ANSWERING'
  | 'REVEAL';

export interface Game2PhaseStepMeta {
  phase: Game2CanonicalPhase;
  label: string;
}

const PHASE_LABELS: Record<Game2CanonicalPhase, string> = {
  PART_RULES: 'กติกาพาร์ท',
  WHEEL_SPIN: 'หมุนกงล้อ',
  EVENT_SPIN: 'สุ่ม Event',
  EVENT_REVEAL: 'เฉลย Event',
  PRE_TRAP_WARNING: 'เตรียมวางกับดัก',
  TRAP_PLACEMENT: 'วางระเบิด/โล่',
  KILL_FEED: 'สรุปโจมตี',
  STAGE_BLANK: 'ฉากพร้อม (ซ่อนโจทย์)',
  QUESTION_ONLY: '1. เปิดคำถาม',
  CHOICES_REVEALED: '2. เปิดชอยส์ปี',
  QUESTION_PREVIEW: 'เปิดโจทย์',
  ANSWERING: 'จับเวลาตอบ',
  REVEAL: 'เฉลย',
};

export function getGame2PhaseLabel(phase: Game2CanonicalPhase): string {
  return PHASE_LABELS[phase];
}

/**
 * Single source of truth for the ordered phase sequence of Game 2 (2.1, 2.2.1-2.2.2, 2.2.3, 2.3).
 * Consumed identically by /admin, /display, and /play so all three clients stay strictly in sync.
 */
export function getGame2SubRoundPhases(
  round: Pick<RoundConfig, 'chronoSubRound' | 'presetId'>,
  options?: { includeRules?: boolean; includeWheel?: boolean }
): Game2CanonicalPhase[] {
  const sub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const includeRules = options?.includeRules ?? false;

  if (sub === 'CHRONO_SUB3_FAST_FINGER') {
    const seq: Game2CanonicalPhase[] = [
      'STAGE_BLANK',
      'QUESTION_ONLY',
      'CHOICES_REVEALED',
      'ANSWERING',
      'REVEAL',
    ];
    return includeRules ? ['PART_RULES', ...seq] : seq;
  }

  if (sub === 'CHRONO_SUB2_TRAP') {
    const eventBeforePlacement = shouldSpinChronoEventBeforeQuestion(round as RoundConfig);
    const includeWheel = options?.includeWheel ?? eventBeforePlacement;
    const seq: Game2CanonicalPhase[] = [];
    if (includeRules && eventBeforePlacement) {
      seq.push('PART_RULES');
    }
    if (includeWheel) {
      seq.push('WHEEL_SPIN');
    }
    if (eventBeforePlacement) {
      seq.push('EVENT_SPIN', 'EVENT_REVEAL', 'PRE_TRAP_WARNING', 'TRAP_PLACEMENT');
    } else {
      // 2.2.3: Pre-Trap Warning -> Trap Placement FIRST -> Event AFTER
      seq.push('PRE_TRAP_WARNING', 'TRAP_PLACEMENT', 'EVENT_SPIN', 'EVENT_REVEAL');
    }
    seq.push('KILL_FEED', 'STAGE_BLANK', 'QUESTION_PREVIEW', 'ANSWERING', 'REVEAL');
    return seq;
  }

  // 2.1 Classic
  const seq: Game2CanonicalPhase[] = ['STAGE_BLANK', 'QUESTION_PREVIEW', 'ANSWERING', 'REVEAL'];
  return includeRules ? ['PART_RULES', ...seq] : seq;
}

/**
 * Resolves the canonical Game 2 phase from `RoundConfig`.
 */
export function resolveCurrentGame2Phase(round: RoundConfig): Game2CanonicalPhase {
  if (round.briefingOpen) {
    return 'PART_RULES';
  }

  const sub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
  const cPhase = round.chronoPhase || 'YEAR_GUESS';

  if (sub === 'CHRONO_SUB2_TRAP') {
    if (cPhase === 'SPIN_WHEEL') return 'WHEEL_SPIN';
    if (cPhase === 'GAME2_2_EVENT') {
      return round.chronoActiveEvent ? 'EVENT_REVEAL' : 'EVENT_SPIN';
    }
    if (cPhase === 'PRE_TRAP_WARNING') {
      return 'PRE_TRAP_WARNING';
    }
    if (cPhase === 'GAME2_2_TACTICAL_ALLOCATE' || cPhase === 'TRAP_PLACEMENT') {
      return 'TRAP_PLACEMENT';
    }
    if (cPhase === 'GAME2_2_TACTICAL_REVEAL') {
      return 'KILL_FEED';
    }
  }

  if (round.status === 'REVEALED') return 'REVEAL';
  if (round.status === 'ACTIVE' || round.status === 'LOCKED') return 'ANSWERING';

  if (sub === 'CHRONO_SUB3_FAST_FINGER') {
    if (round.game23ChoicesRevealed) return 'CHOICES_REVEALED';
    if (round.questionPreviewOpen) return 'QUESTION_ONLY';
    return 'STAGE_BLANK';
  }

  if (round.questionPreviewOpen) return 'QUESTION_PREVIEW';
  return 'STAGE_BLANK';
}

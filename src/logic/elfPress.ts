import { ElfPowerId, KrampusGameState, TeamId } from '../types/game';
import { countElfPower, ELF_ARMED_TEXT, ELF_BUTTONS, getElfGame, spendElfPower } from './elfPowers';
import {
  getPart2EligibleIndices,
  getPart2QuestionByIndex,
  getPart2Statements,
  isTeamTwoChoiceRestricted,
} from './game4';
import { isPollMineTargetRank } from './pollMine';
import { getQuestionsForMode } from './questionModeLogic';

/** What a gang can ask its elf for, and what the elf then does. Kept apart from the powers, which the games read. */
export interface ElfPress {
  power: ElfPowerId;
  label: string;
  /** How often it works, this press included */
  left: number;
  /** What to choose from; without it one press does it */
  targets?: Array<{ value: string; label: string }>;
}

const DOOR_QUESTION = /^[A-L]$/;

/** Everything the gang can ask its elf right now. The rest of the powers work by themselves. */
export function getElfPresses(state: KrampusGameState, teamId: TeamId): ElfPress[] {
  const { round } = state;
  const team = state.teams[teamId];
  const game = getElfGame(round);
  if (!team?.elf || !game || round.elfIntro || round.briefingOpen) return [];
  const hasHint = round.elfHint?.teamId === teamId;
  if (round.elfArmed?.[teamId]) return [];
  const press = (power: ElfPowerId, isOpen: boolean, targets?: ElfPress['targets']): ElfPress[] => {
    const left = countElfPower(team, power, game);
    if (!isOpen || left === 0 || targets?.length === 0) return [];
    return [{ power, label: ELF_BUTTONS[power]!, left, ...(targets ? { targets } : {}) }];
  };
  const isActive = round.status === 'ACTIVE';
  const hasAnswered = Boolean(state.submissions?.[teamId]);

  if (game === 1) {
    const turn = round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0];
    const isTurn = isActive && turn === teamId && (round.pollMineTurnPhase ?? 'PICKING') === 'PICKING' && !round.autoPick;
    const taken = new Set((round.snakeDraftPicks ?? []).filter((p) => p.applied === false).map((p) => p.doorKey));
    const doors = round.choices
      .filter((c) => !c.isOpened && !taken.has(c.key) && DOOR_QUESTION.test(c.key))
      .map((c) => ({ value: c.key, label: c.key }));
    return [...press('DOOR_DOUBLE', isTurn), ...press('DOOR_PEEK', isTurn && !hasHint, doors)];
  }
  if (game === 2) {
    const isAsked = isActive || Boolean(round.status === 'IDLE' && round.questionPreviewOpen);
    const isOpen =
      round.inputMode === 'MODE_B_YEAR' &&
      (round.chronoPhase ?? 'YEAR_GUESS') === 'YEAR_GUESS' &&
      isAsked &&
      !hasAnswered;
    return [
      ...press('GUESS_BONUS', isOpen),
      ...press('GUESS_GUARD', isOpen),
      ...press('HALF', isOpen && !hasHint && round.yearMin !== undefined && round.yearMax !== undefined),
    ];
  }
  if (game === 3) {
    const tf = round.toyFactory;
    const pair = tf?.pairings[tf.roundIndex - 1];
    if (tf?.phase !== 'ACTION' || !pair) return [];
    const isSorting = pair.sortingTeamId === teamId;
    return [
      ...press('SORT_BONUS', isActive && (isSorting || pair.holdingTeamId === teamId)),
      ...press('SLOT', isActive && isSorting),
    ];
  }
  const lms = round.lastMan;
  if (!isActive || hasAnswered || !lms) return [];
  if (lms.phase === 'PART1_TRIVIA') return press('CROSS_OUT', !lms.teamStates[teamId]?.isGhost && !hasHint);
  if (lms.phase !== 'PART2_QUESTION' || hasHint) return [];
  return press('TRUTH', true, getStairsLetters(state, teamId).map((letter) => ({ value: letter, label: letter })));
}

/** The statements this gang has on its phone, by letter. */
function getStairsLetters(state: KrampusGameState, teamId: TeamId): string[] {
  const { round } = state;
  return getPart2EligibleIndices(!isTeamTwoChoiceRestricted(round.lastMan!, teamId)).map((i) => 'ABC'[i]);
}

/** The gang asks its elf for help. Mutates `next`. */
export function pressElf(
  next: KrampusGameState,
  teamId: TeamId,
  power: unknown,
  target: unknown,
  rng: () => number = Math.random
): boolean {
  const open = getElfPresses(next, teamId).find((p) => p.power === power);
  if (!open || (open.targets && !open.targets.some((t) => t.value === target))) return false;
  if (ELF_ARMED_TEXT[open.power]) {
    next.round.elfArmed = { ...next.round.elfArmed, [teamId]: open.power };
  } else {
    const hint = buildHint(next, teamId, open.power, String(target), rng);
    if (!hint) return false;
    next.round.elfHint = { teamId, ...hint };
  }
  spendElfPower(next.teams[teamId], open.power);
  return true;
}

/** What Elf I tells, or null when there is nothing to tell. */
function buildHint(
  state: KrampusGameState,
  teamId: TeamId,
  power: ElfPowerId,
  target: string,
  rng: () => number
): { text: string; removedKey?: string } | null {
  const { round } = state;
  const pick = <T,>(list: T[]): T | undefined => list[Math.floor(rng() * list.length)];

  if (power === 'DOOR_PEEK') {
    const rank = round.choices.find((c) => c.key === target)?.rank ?? 0;
    if (round.eightDoorsSubRound === 'SUB3_POLARITY') {
      return { text: rank === round.pollMineExpectedRank ? `ประตู ${target} ใช่เลย!` : `ประตู ${target} ยังไม่ใช่นะ` };
    }
    const isSafe = isPollMineTargetRank(rank, round.eightDoorsSubRound ?? 'SUB1_SURVIVAL');
    return { text: isSafe ? `ประตู ${target} เปิดได้เลย!` : `ประตู ${target} มีกับดัก!` };
  }

  if (power === 'HALF') {
    const { yearMin, yearMax, targetYear } = round;
    if (yearMin === undefined || yearMax === undefined || targetYear === undefined || yearMax <= yearMin) return null;
    const middle = Math.floor((yearMin + yearMax) / 2);
    const [from, to] = targetYear <= middle ? [yearMin, middle] : [middle + 1, yearMax];
    return { text: `คำตอบอยู่ระหว่าง ${from} ถึง ${to}` };
  }

  if (power === 'SLOT') {
    const tf = round.toyFactory!;
    const datasets = state.toyFactoryDatasets || getQuestionsForMode(state.gameMode || 'live').toyFactoryDatasets;
    const items = datasets.find((d) => d.id === tf.selectedDatasetId)?.items ?? [];
    const told = round.elfHint?.teamId === teamId ? round.elfHint.text : '';
    // Items with the same name can't be told apart, and the mystery cards are the holders' to explain
    const clear = items.filter(
      (item) =>
        !(item.isMysteryWildcard ?? item.isMystery) &&
        !told.includes(`"${item.label}"`) &&
        items.filter((other) => other.label === item.label).length === 1
    );
    const item = pick(clear);
    if (!item) return null;
    return { text: `${told ? `${told} กับ ` : ''}"${item.label}" อยู่ช่องที่ ${items.indexOf(item) + 1}` };
  }

  if (power === 'CROSS_OUT') {
    const lms = round.lastMan!;
    const list = state.lastManPart1Questions || getQuestionsForMode(state.gameMode || 'live').lastManPart1Questions;
    const question = list[(lms.part1Round - 1) % list.length];
    const wrong = pick(question.choices.filter((c) => c.key !== question.correctKey));
    return wrong ? { text: `ข้อ ${wrong.key} ผิดแน่ ๆ`, removedKey: wrong.key } : null;
  }

  const lms = round.lastMan!;
  const list = state.lastManPart2Questions || getQuestionsForMode(state.gameMode || 'live').lastManPart2Questions;
  const statement = getPart2Statements(getPart2QuestionByIndex(list, lms.part2QuestionIndex, lms.part2QuestionOrder))[
    'ABC'.indexOf(target)
  ];
  return statement ? { text: `ข้อ ${target} ${statement.isTrue ? 'จริง' : 'ไม่จริง'}` } : null;
}

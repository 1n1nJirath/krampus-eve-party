import { ElfGame, ElfId, GameStage, KrampusGameState, RoundConfig, Team, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getQuestionsForMode } from './questionModeLogic';

const GAME_OF_STAGE: Partial<Record<GameStage, ElfGame>> = {
  POLL_MINE: 1,
  TIMEJINX: 2,
  QUIXORT: 3,
  TRIVIA_MURDER: 4,
};

/** What each elf does in each game. Told only once that game starts. */
export const ELF_POWERS: Record<ElfId, Record<ElfGame, string>> = {
  AI: {
    1: 'แถมไฟให้อีก 1\u00a0ดวงตั้งแต่เริ่ม',
    2: 'ข้อแรก กระซิบว่า คำตอบอยู่ช่วงไหน',
    3: 'ตอนเป็นทีมเรียง บอกที่ของการ์ดให้ 1\u00a0ใบ',
    4: 'คำถามแรก ตัดข้อผิดทิ้งให้ 1\u00a0ข้อ',
  },
  OMSIN: {
    1: 'เจอประตูดีบานแรก ได้เงิน 2\u00a0เท่า',
    2: 'ทายพลาดครั้งแรก เสียแค่ครึ่งเดียว',
    3: 'ตอนเป็นทีมเรียง ผิดช่องละ 25\u00a0฿ แทน 50\u00a0฿',
    4: 'ตอนข้าเก็บเงินคนรวย เสียน้อยลงครึ่งนึง',
  },
  RAIN: {
    1: 'เจอกับดักครั้งแรก ได้เปิดอีกบาน',
    2: 'ซื้อเวลาเพิ่มฟรี 1\u00a0ครั้ง',
    3: 'ซื้อเวลาเพิ่มฟรี 1\u00a0ครั้ง',
    4: 'ซื้อเวลาเพิ่มฟรี 1\u00a0ครั้ง',
  },
  TO: {
    1: 'ไฟหมดครั้งแรก จุดให้ใหม่ 1\u00a0ดวงฟรี',
    2: 'รอบกับดัก กันลูกแรกที่โดนปาใส่',
    3: 'ตอนเป็นทีมถือคำตอบ ข้าสาปไม่ได้',
    4: 'แพ้มินิเกมครั้งแรก ไม่เสียหัวใจ',
  },
};

export function getElfGame(round: Pick<RoundConfig, 'gameStage'>): ElfGame | null {
  return GAME_OF_STAGE[round.gameStage] ?? null;
}

/** Whether the team's elf still has its help to give in this game. */
export function hasElfPower(
  team: Pick<Team, 'elf' | 'elfUsedIn'> | undefined,
  elf: ElfId,
  game: ElfGame | null
): boolean {
  return Boolean(team && game && team.elf === elf && !team.elfUsedIn?.includes(game));
}

/** Mutates `team`. */
export function markElfUsed(team: Pick<Team, 'elfUsedIn'>, game: ElfGame): void {
  team.elfUsedIn = [...(team.elfUsedIn ?? []).filter((g) => g !== game), game];
}

/** Gives the elf its help in this game back. Mutates `team`. */
export function restoreElfPower(team: Pick<Team, 'elfUsedIn'>, game: ElfGame): void {
  team.elfUsedIn = (team.elfUsedIn ?? []).filter((g) => g !== game);
}

/** The elf's help in a Game 3 round. Each team sorts once and holds once, so nothing is spent. */
export function getToyFactoryElfHelp(
  teams: Record<TeamId, Team>,
  pair: { sortingTeamId: TeamId; holdingTeamId: TeamId } | undefined
): { halfPenalty: boolean; noCurse: boolean } {
  return {
    halfPenalty: Boolean(pair && teams[pair.sortingTeamId]?.elf === 'OMSIN'),
    noCurse: Boolean(pair && teams[pair.holdingTeamId]?.elf === 'TO'),
  };
}

/** Changes whenever a hint stops being about what is on screen. */
function getHintScope(round: RoundConfig): string {
  return [
    round.gameStage,
    round.questionText,
    round.snakeDraftIndex,
    round.toyFactory?.roundIndex,
    round.lastMan?.part1Round,
  ].join('|');
}

/** Elf I's hint for the question that is open now, or null when there is nothing to tell. */
function buildHint(
  state: KrampusGameState,
  teamId: TeamId,
  rng: () => number
): { text: string; removedKey?: string } | null {
  const { round } = state;
  const pick = <T,>(list: T[]): T | undefined => list[Math.floor(rng() * list.length)];

  if (round.gameStage === 'TIMEJINX') {
    const { yearMin, yearMax, targetYear } = round;
    if (round.inputMode !== 'MODE_B_YEAR' || (round.chronoPhase ?? 'YEAR_GUESS') !== 'YEAR_GUESS') return null;
    if (yearMin === undefined || yearMax === undefined || !targetYear || yearMax <= yearMin) return null;
    const middle = Math.floor((yearMin + yearMax) / 2);
    const [from, to] = targetYear <= middle ? [yearMin, middle] : [middle + 1, yearMax];
    return { text: `คำตอบอยู่ระหว่าง ${from} ถึง ${to}` };
  }

  if (round.gameStage === 'QUIXORT') {
    const tf = round.toyFactory;
    if (tf?.phase !== 'ACTION' || tf.pairings[tf.roundIndex - 1]?.sortingTeamId !== teamId) return null;
    const datasets = state.toyFactoryDatasets || getQuestionsForMode(state.gameMode || 'live').toyFactoryDatasets;
    const items = datasets.find((d) => d.id === tf.selectedDatasetId)?.items ?? [];
    // Items with the same name can't be told apart, and the mystery cards are the holders' to explain
    const clear = items.filter(
      (item) =>
        !(item.isMysteryWildcard ?? item.isMystery) &&
        items.filter((other) => other.label === item.label).length === 1
    );
    const item = pick(clear);
    return item ? { text: `"${item.label}" อยู่ช่องที่ ${items.indexOf(item) + 1}` } : null;
  }

  if (round.gameStage === 'TRIVIA_MURDER') {
    const lms = round.lastMan;
    if (lms?.phase !== 'PART1_TRIVIA' || lms.teamStates[teamId]?.isGhost) return null;
    const list = state.lastManPart1Questions || getQuestionsForMode(state.gameMode || 'live').lastManPart1Questions;
    const question = list[(lms.part1Round - 1) % list.length];
    const wrong = pick(question.choices.filter((c) => c.key !== question.correctKey));
    return wrong ? { text: `ข้อ ${wrong.key} ผิดแน่ ๆ`, removedKey: wrong.key } : null;
  }
  return null;
}

/**
 * Runs on every Host commit: shows the elves' powers on entering a game, takes the page away once
 * play starts, and lets Elf I whisper when its first question opens.
 */
export function trackElfPowers(
  prev: KrampusGameState,
  next: KrampusGameState,
  rng: () => number = Math.random
): KrampusGameState {
  if (!TEAM_ORDER.some((tid) => next.teams[tid]?.elf)) return next;
  const game = getElfGame(next.round);
  const isEntering = game !== null && game !== getElfGame(prev.round);
  let { round, teams } = next;

  if (isEntering) {
    teams = { ...teams };
    for (const tid of TEAM_ORDER) {
      teams[tid] = { ...teams[tid] };
      restoreElfPower(teams[tid], game);
    }
    round = { ...round, elfIntro: true, elfHint: null };
  } else if (round.elfIntro && (game === null || round.status !== 'IDLE')) {
    round = { ...round, elfIntro: false };
  }

  if (round.elfHint && getHintScope(prev.round) !== getHintScope(round) && round.elfHint === prev.round.elfHint) {
    round = { ...round, elfHint: null };
  }

  if (round.status === 'ACTIVE' && game !== null && game !== 1) {
    const teamId = TEAM_ORDER.find((tid) => hasElfPower(teams[tid], 'AI', game));
    const hint = teamId && buildHint({ ...next, teams, round }, teamId, rng);
    if (teamId && hint) {
      const team = { ...teams[teamId] };
      markElfUsed(team, game);
      teams = { ...teams, [teamId]: team };
      round = { ...round, elfHint: { teamId, ...hint } };
    }
  }

  return round === next.round && teams === next.teams ? next : { ...next, round, teams };
}

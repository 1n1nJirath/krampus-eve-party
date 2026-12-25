import type { DoorBet, RoundConfig, TeamId } from '../types/game';

/*
 * The pranks of the twelve-door hall: gangs that wait bet on the door of the one that chooses, everybody may go
 * for double or nothing once, whoever hits a trap may curse another gang, and Krampus whispers and shines false light.
 */

export const DOOR_BET_REWARD = 50;
/** All the time a cursed gang gets for its next turn. */
export const DOOR_CURSE_SECONDS = 10;
export const DOOR_DOUBLE_REWARD = 400;
export const DOOR_DOUBLE_TORCHES = 2;
/** The rules as the phones and the big screen tell them. */
export const DOOR_BET_RULE = `ระหว่างรอ ทายในมือถือว่าเขาจะรอดไหม ถูกได้ ${DOOR_BET_REWARD} ฿`;
export const DOOR_CURSE_RULE = `ใครพลาด สาปได้ 1 แก๊ง ตาหน้าเหลือแค่ ${DOOR_CURSE_SECONDS} วิ`;
export const DOOR_DOUBLE_RULE = `2 ข้อแรก เดิมพัน 2 เท่าได้แก๊งละครั้งเดียว\nถูกได้ ${DOOR_DOUBLE_REWARD} ฿ พลาดเสียไฟ ${DOOR_DOUBLE_TORCHES} ดวง`;
const WHISPER_CHANCE = 0.5;
const WHISPER_TRUE_CHANCE = 0.5;
/** Of the doors that may still get a false light. Two lie in all of game 1 at most, one for each colour. */
const FALSE_LIGHT_CHANCE = 0.35;

type DoorOutcome = NonNullable<RoundConfig['pollMineLastTurnOutcome']>;

const isLastRoom = (round: RoundConfig) => round.eightDoorsSubRound === 'SUB3_POLARITY';

/** The gang that has to choose a door right now. */
export function getDoorTurnTeam(round: RoundConfig): TeamId | null {
  const isPicking =
    round.gameStage === 'POLL_MINE' &&
    round.status === 'ACTIVE' &&
    (round.pollMineTurnPhase ?? 'PICKING') === 'PICKING' &&
    !round.doorZoomPaused;
  return (isPicking && round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0]) || null;
}

/** Everybody but the gang at the door may bet, even one that has run out of torches. */
export function canBetOnDoor(round: RoundConfig, teamId: TeamId): boolean {
  const turnTeam = getDoorTurnTeam(round);
  return turnTeam !== null && turnTeam !== teamId;
}

export function placeDoorBet(round: RoundConfig, teamId: TeamId, bet: unknown): boolean {
  if (!canBetOnDoor(round, teamId) || (bet !== 'SAFE' && bet !== 'TRAP')) return false;
  round.doorBets = { ...round.doorBets, [teamId]: bet };
  return true;
}

/** Pays everybody who bet right on a door and returns them. Changes `teams` in place. */
export function payDoorBets(
  teams: Record<string, { coins: number }>,
  bets: Partial<Record<TeamId, DoorBet>> | undefined,
  isSafe: boolean
): TeamId[] {
  const winners = (Object.keys(bets ?? {}) as TeamId[])
    .filter((tid) => bets![tid] === (isSafe ? 'SAFE' : 'TRAP'))
    .sort();
  for (const tid of winners) teams[tid].coins += DOOR_BET_REWARD;
  return winners;
}

/** Double or nothing: once per gang in the first two questions. */
export const canDoubleDoor = (round: RoundConfig, teamId: TeamId): boolean =>
  !isLastRoom(round) && !round.doorDoublesUsed?.includes(teamId) && round.elfArmed?.[teamId] !== 'DOOR_DOUBLE';

/** Gangs that the one behind the last trap may curse: everybody who still gets a turn in this question. */
export function getCurseTargets(round: RoundConfig, teamId: TeamId): TeamId[] {
  const outcome = round.pollMineLastTurnOutcome;
  if (
    round.gameStage !== 'POLL_MINE' ||
    round.pollMineTurnPhase !== 'AWAITING_NEXT_TURN' ||
    round.pollMinePendingQuestionEnd ||
    !outcome ||
    outcome.isCorrect ||
    outcome.teamId !== teamId ||
    (round.doorCurse && !round.doorCurse.isRunning)
  ) {
    return [];
  }
  const coming = (round.snakeDraftOrder ?? []).slice((round.snakeDraftIndex ?? 0) + 1);
  return [...new Set(coming)]
    .filter((tid) => tid !== teamId && !round.pollMineEliminatedTeams?.includes(tid))
    .sort();
}

export function castDoorCurse(round: RoundConfig, teamId: TeamId, target: unknown): boolean {
  if (!getCurseTargets(round, teamId).includes(target as TeamId)) return false;
  round.doorCurse = { by: teamId, target: target as TeamId };
  return true;
}

function pickWhisper(round: RoundConfig, isGood: (rank: number) => boolean, random: () => number): string | null {
  if (random() >= WHISPER_CHANCE) return null;
  const isTrue = random() < WHISPER_TRUE_CHANCE;
  const picked = new Set((round.snakeDraftPicks ?? []).filter((p) => p.applied === false).map((p) => p.doorKey));
  const doors = round.choices.filter((c) => !c.isOpened && !picked.has(c.key) && isGood(c.rank ?? 0) === isTrue);
  return doors[Math.floor(random() * doors.length)]?.key ?? null;
}

/** Sets a turn up once its gang is known and returns its seconds. Changes `round` in place. */
export function beginDoorTurn(
  round: RoundConfig,
  seconds: number,
  isGood: (rank: number) => boolean,
  random: () => number = Math.random
): number {
  const teamId = round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0];
  const curse = round.doorCurse;
  const isCursed = Boolean(curse && !curse.isRunning && curse.target === teamId);
  if (isCursed) round.doorCurse = { ...curse!, isRunning: true };
  else if (curse?.isRunning) round.doorCurse = null;
  round.doorBets = {};
  round.doorWhisper = pickWhisper(round, isGood, random);
  return isCursed ? DOOR_CURSE_SECONDS : seconds;
}

/** Whether the light behind the door lies this time, noted on `round`. */
export function takeFalseLight(
  round: RoundConfig,
  isSafe: boolean,
  random: () => number = Math.random
): boolean {
  const used = round.doorFalseLights ?? [];
  const light: DoorBet = isSafe ? 'TRAP' : 'SAFE';
  if (used.includes(light) || random() >= FALSE_LIGHT_CHANCE) return false;
  round.doorFalseLights = [...used, light];
  return true;
}

/** What shines through the crack before the door flies open. */
export const getCrackLight = (outcome: DoorOutcome): DoorBet =>
  outcome.isCorrect !== Boolean(outcome.isFalseLight) ? 'SAFE' : 'TRAP';

/**
 * The ranks that roll while a door is being knocked on: only those that were still shut when it was picked.
 * `border` is a trap and a money rank as close to each other as there are left. It never depends on the door itself.
 */
export function getRollingRanks(
  round: RoundConfig,
  doorKey: string,
  isGood: (rank: number) => boolean
): { shut: number[]; border: number[] } {
  // The screens aren't told the rank of a shut door, so take away the ones already seen
  const opened = round.choices.filter((c) => c.isOpened && c.key !== doorKey).map((c) => c.rank);
  const shut = round.choices.map((_, i) => i + 1).filter((rank) => !opened.includes(rank));
  const pairs = shut
    .slice(1)
    .map((rank, i) => [shut[i], rank])
    .filter(([a, b]) => isGood(a) !== isGood(b));
  const gap = Math.min(...pairs.map(([a, b]) => b - a));
  const closest = pairs.filter(([a, b]) => b - a === gap);
  // 1.2 has two borders, which take turns
  return { shut, border: closest[shut.length % closest.length] ?? shut };
}

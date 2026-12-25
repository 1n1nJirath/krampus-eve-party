import type { LastManStandingState, RoundConfig, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDareShow } from './dareShow';

/*
 * What the big screen plays in the killing floor before a result may show anywhere else. All times
 * are in ms from the moment the GM reveals it.
 */

// ---------- Answer to the question ----------

/** How Krampus gets rid of the wrong choices: another way in every round. */
export type AnswerTrick = 'blow' | 'chains' | 'axe' | 'fire' | 'snap';
/**
 * How he fools the room, once per game each: his breath fails him, a choice he took comes back, the
 * last two change places, the wrong one wins for a moment, or everything he took is back at once.
 */
export type AnswerJoke = 'cough' | 'return' | 'swap' | 'fake' | 'undo';

/**
 * For every round: how far apart the turns are, and how long Krampus winds up before he strikes. The second
 * question, about a chat in the wrong keyboard layout, is the one where he also blows the right choice away.
 */
const ACTS: Array<{
  trick: AnswerTrick;
  joke: AnswerJoke;
  every: number;
  windUp: number;
  takesRight?: boolean;
}> = [
  { trick: 'chains', joke: 'return', every: 2500, windUp: 1150 },
  { trick: 'blow', joke: 'cough', every: 2500, windUp: 1150, takesRight: true },
  { trick: 'axe', joke: 'swap', every: 2300, windUp: 1000 },
  { trick: 'fire', joke: 'fake', every: 2600, windUp: 950 },
  { trick: 'snap', joke: 'undo', every: 2900, windUp: 1300 },
];
const FIRST_TURN_MS = 1300;
/** The jokes that are a turn of their own. */
const JOKE_TURN_MS = {
  cough: { every: 2200, windUp: 1150 },
  return: { every: 3300, windUp: 1900 },
  undo: { every: 3000, windUp: 1250 },
};
/** The room closes in on the last two before the light starts to jump. */
const CLOSE_IN_MS = 1100;
const SWAPS_MS = [0, 720, 1340];
const SWAP_LAST_MS = 900;
/** The light slows down like a wheel. */
const LIGHT_HOPS_MS = [0, 170, 350, 550, 790, 1090, 1470, 1970];
const LIGHT_HOLD_MS = 1000;
const FAKE_WIN_MS = 1500;
const FAKE_REGRET_MS = 1500;
const DARK_MS = 650;
/** When he took the right choice, he has to get it back in the dark first. */
const FETCH_AFTER_MS = 800;
const FETCH_MS = 1500;
/** The wrong one comes off its nail a moment after the right one is out. */
const DROP_AFTER_MS = 650;
/** The right choice shines before the gangs' fate shows. */
const BEFORE_FATE_MS = 2300;

export interface AnswerTurn {
  key: string;
  /** Goes in the same moment. */
  alsoKey?: string;
  /** Krampus turns to this choice, or it comes back. */
  atMs: number;
  /** It is hit, or he lets it be. */
  hitMs: number;
  kind: 'hit' | keyof typeof JOKE_TURN_MS;
}

export interface AnswerShow {
  key: string;
  trick: AnswerTrick;
  joke: AnswerJoke;
  /** Two choices go for good, and there may be a joke in between. */
  turns: AnswerTurn[];
  /** The last two in the order of the board: the right one is among them, unless Krampus took it. */
  finalists: [string, string];
  rightKey: string;
  duelMs: number;
  swapsMs: number[];
  lights: Array<{ key: string; atMs: number }>;
  /** The wrong finalist wins, and then it doesn't. */
  fake: { atMs: number; endMs: number } | null;
  darkMs: number;
  /** The right choice was gone, and comes back in the dark from here on. */
  fetchMs: number | null;
  rightMs: number;
  dropMs: number;
  resultMs: number;
}

function hashText(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  // The last letters alone would hardly change the order
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return (hash ^ (hash >>> 13)) >>> 0;
}

export function getAnswerShow(round: RoundConfig): AnswerShow | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_TRIVIA_REVEAL') return null;
  const choices = (round.choices ?? []).slice(0, round.choiceCount || undefined);
  const isRight = (key: string) =>
    Boolean(round.correctChoices?.includes(key) || choices.find((c) => c.key === key)?.isCorrect);
  const right = choices.find((c) => isRight(c.key));
  if (!right || choices.length < 2) return null;

  const act = ACTS[(Math.max(1, lms.part1Round) - 1) % ACTS.length];
  const { trick, joke, every, windUp } = act;
  // The same on every screen, and different for every question
  const seed = `${lms.part1Round}${right.key}${right.label}`;
  const wrong = choices
    .map((c) => c.key)
    .filter((key) => !isRight(key))
    .sort((a, b) => hashText(seed + a) - hashText(seed + b));
  const survivor = wrong[wrong.length - 1];
  const isRightTaken = Boolean(act.takesRight) && wrong.length > 2;
  const taken = isRightTaken ? [wrong[0], right.key] : wrong.slice(0, -1);
  const finalists = choices.map((c) => c.key).filter((key) => !taken.includes(key)) as [string, string];
  /** Tells nothing about the answer. */
  const either = finalists[hashText(`${seed}light`) % 2];

  let plan: Array<Pick<AnswerTurn, 'key' | 'alsoKey' | 'kind'>> = taken.map((key) => ({ key, kind: 'hit' }));
  if (plan.length > 0) {
    if (joke === 'cough') plan.unshift({ key: plan[0].key, kind: 'cough' });
    if (joke === 'return') plan.push({ key: plan[0].key, kind: 'return' });
    if (joke === 'undo') {
      // The right one goes first, so everybody shouts at whoever wrote the question, until it all comes back
      const first = right.key;
      const second = wrong[hashText(`${seed}snap`) % wrong.length];
      plan = [
        { key: first, kind: 'hit' },
        { key: second, kind: 'hit' },
        { key: first, alsoKey: second, kind: 'undo' },
        { key: taken[0], alsoKey: taken[1], kind: 'hit' },
      ];
    }
  }
  let ms = FIRST_TURN_MS;
  const turns = plan.map((turn): AnswerTurn => {
    const pace = turn.kind === 'hit' ? { every, windUp } : JOKE_TURN_MS[turn.kind];
    const atMs = ms;
    ms += pace.every;
    return { ...turn, atMs, hitMs: atMs + pace.windUp };
  });

  const duelMs = ms;
  ms += CLOSE_IN_MS;
  const swapsMs = joke === 'swap' ? SWAPS_MS.map((after) => ms + after) : [];
  if (swapsMs.length > 0) ms = swapsMs[swapsMs.length - 1] + SWAP_LAST_MS;
  // The light comes to rest on either one; the joke of round 4 needs it on the wrong one
  const last = joke === 'fake' ? survivor : either;
  const other = finalists.find((key) => key !== last)!;
  const lights = LIGHT_HOPS_MS.map((after, i) => ({
    key: (LIGHT_HOPS_MS.length - 1 - i) % 2 === 0 ? last : other,
    atMs: ms + after,
  }));
  ms = lights[lights.length - 1].atMs + LIGHT_HOLD_MS;
  let fake: AnswerShow['fake'] = null;
  if (joke === 'fake') {
    fake = { atMs: ms, endMs: ms + FAKE_WIN_MS };
    ms = fake.endMs + FAKE_REGRET_MS;
  }
  const fetchMs = isRightTaken ? ms + FETCH_AFTER_MS : null;
  const rightMs = fetchMs === null ? ms + DARK_MS : fetchMs + FETCH_MS;
  return {
    key: `answer-${lms.part1Round}`,
    trick,
    joke,
    turns,
    finalists,
    rightKey: right.key,
    duelMs,
    swapsMs,
    lights,
    fake,
    darkMs: ms,
    fetchMs,
    rightMs,
    dropMs: rightMs + DROP_AFTER_MS,
    resultMs: rightMs + BEFORE_FATE_MS,
  };
}

// ---------- Death dice ----------

/** How long a die tumbles before it shows its face; `dice-roll.mp3` is made for it. */
export const DICE_ROLL_MS = 2800;

export const DICE_SCRIPT = {
  teamsRoll: 0,
  teamsLanded: DICE_ROLL_MS,
  bloodRolls: 4100,
  bloodLanded: 4100 + DICE_ROLL_MS,
  illusionRolls: 7700,
  illusionLanded: 7700 + DICE_ROLL_MS,
  illusionResolves: 11900,
  total: 12900,
  votes: 13800,
  verdict: 15500,
} as const;

// ---------- Poisoned wine ----------

const WINE_FIRST_MS = 1500;
const WINE_TURN_MS = 3000;
/** The cup is at their lips for this long before it tells. */
export const WINE_SIP_MS = 1700;

export interface WineShow {
  key: string;
  /** Cups that somebody drinks from, in the order they are drunk. */
  cups: Array<{ cup: number; drinkMs: number; tellMs: number }>;
  /** The cups nobody took show what was in them. */
  restMs: number;
  resultMs: number;
}

function getWineShow(lms: LastManStandingState): WineShow {
  const taken = [1, 2, 3, 4].filter((cup) => Object.values(lms.chalicePicks ?? {}).includes(cup));
  const cups = taken.map((cup, i) => {
    const drinkMs = WINE_FIRST_MS + i * WINE_TURN_MS;
    return { cup, drinkMs, tellMs: drinkMs + WINE_SIP_MS };
  });
  const restMs = WINE_FIRST_MS + cups.length * WINE_TURN_MS;
  return { key: `wine-${lms.part1Round}`, cups, restMs, resultMs: restMs + 500 };
}

// ---------- Split or steal ----------

const SPLIT_FIRST_MS = 1500;
const SPLIT_TURN_MS = 2300;

export interface SplitShow {
  key: string;
  /** Whoever steals opens their hand last. */
  hands: Array<{ teamId: TeamId; openMs: number }>;
  /** The pot is shared out, grabbed, or blows up. */
  potMs: number;
  resultMs: number;
}

function getSplitShow(lms: LastManStandingState): SplitShow {
  const picks = Object.entries(lms.splitStealPicks ?? {}) as Array<[TeamId, string | undefined]>;
  const hands = [
    ...picks.filter(([, pick]) => pick === 'SPLIT'),
    ...picks.filter(([, pick]) => pick === 'STEAL'),
  ].map(([teamId], i) => ({ teamId, openMs: SPLIT_FIRST_MS + i * SPLIT_TURN_MS }));
  const potMs = SPLIT_FIRST_MS + hands.length * SPLIT_TURN_MS;
  return { key: `split-${lms.part1Round}`, hands, potMs, resultMs: potMs + 1500 };
}

// ---------- Ghost ladder ----------

/** Every gang walks its rope for this long. */
export const LADDER_WALK_MS = 3200;

// ---------- Tax ----------

const TAX_FIRST_MS = 2800;
/** Krampus looks at a gang for this long, then tells; the rich get a longer look. */
const TAX_LOOK_MS = { spared: 1000, taxed: 1700 };
const TAX_AFTER_MS = { spared: 900, taxed: 2300 };

export interface TaxShow {
  key: string;
  /** The gangs he leaves alone come first, then the others, the richest last. */
  turns: Array<{ teamId: TeamId; isTaxed: boolean; atMs: number; tellMs: number }>;
  resultMs: number;
}

export function getRoundTaxShow(round: RoundConfig): TaxShow | null {
  const lms = round.lastMan;
  if (round.gameStage !== 'TRIVIA_MURDER' || lms?.phase !== 'PART1_GREED_TAX') return null;
  const moneyOf = (tid: TeamId) => lms.greedTaxReport.find((r) => r.teamId === tid)?.before ?? 0;
  let ms = TAX_FIRST_MS;
  const turns = TEAM_ORDER.filter((tid) => lms.teamStates[tid])
    .sort((a, b) => moneyOf(a) - moneyOf(b))
    .map((teamId) => {
      const isTaxed = moneyOf(teamId) > 0;
      const kind = isTaxed ? 'taxed' : 'spared';
      const atMs = ms;
      const tellMs = atMs + TAX_LOOK_MS[kind];
      ms = tellMs + TAX_AFTER_MS[kind];
      return { teamId, isTaxed, atMs, tellMs };
    });
  return { key: `tax-${lms.part1Round}`, turns, resultMs: ms };
}

// ---------- All of them ----------

const isResultOf = (round: RoundConfig, minigame: LastManStandingState['activeMinigame']) =>
  round.gameStage === 'TRIVIA_MURDER' &&
  round.lastMan?.phase === 'PART1_MINIGAME_REVEAL' &&
  round.lastMan.activeMinigame === minigame;

export const getRoundWineShow = (round: RoundConfig): WineShow | null =>
  isResultOf(round, 'POISONED_WINE') ? getWineShow(round.lastMan!) : null;
export const getRoundSplitShow = (round: RoundConfig): SplitShow | null =>
  isResultOf(round, 'SPLIT_OR_STEAL') ? getSplitShow(round.lastMan!) : null;

/**
 * The show for the answer, the minigame or the tax that was just revealed, and when its result is out.
 * A gang's own phone need not wait for the tax of the others.
 */
export function getGallowsShow(round: RoundConfig, teamId?: TeamId | null): { key: string; resultMs: number } | null {
  if (isResultOf(round, 'DEATH_DICE')) {
    return {
      key: `dice-${round.lastMan!.krampusRollStartedAt ?? round.lastMan!.part1Round}`,
      resultMs: DICE_SCRIPT.verdict,
    };
  }
  if (isResultOf(round, 'AMIDAKUJI') && !round.lastMan!.amidakuji?.showSummary) {
    return { key: `ladder-${round.lastMan!.part1Round}`, resultMs: LADDER_WALK_MS };
  }
  const tax = getRoundTaxShow(round);
  if (tax) {
    const mine = tax.turns.find((turn) => turn.teamId === teamId);
    return { key: tax.key, resultMs: mine?.tellMs ?? tax.resultMs };
  }
  return (
    getAnswerShow(round) ??
    getDareShow(round) ??
    getRoundWineShow(round) ??
    getRoundSplitShow(round)
  );
}

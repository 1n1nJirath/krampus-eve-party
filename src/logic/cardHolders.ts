import type { ElfId, KrampusGameState, TeamId } from '../types/game';
import { getTeamSortableMembers } from '../data/defaultRoster';
import { TEAM_ORDER } from '../data/initialData';
import { ELF_ORDER, ELVES } from './elfAuction';

/** Game 3 deals one card to each child of the gang that holds the answers. */
export const CARD_COUNT = 12;

type HoldersState = Pick<KrampusGameState, 'teams' | 'round'>;

export interface CardHolders {
  /** Children first, then the elves who help out */
  names: string[];
  childCount: number;
  ownElf: ElfId | null;
  elves: ElfId[];
  /** Cards without a holder of their own: somebody then holds two */
  missing: number;
}

/** Saved as text because Firebase drops an empty list, which would read as "not chosen yet". */
function parseElves(saved: string): ElfId[] {
  return saved.split(',').filter((id): id is ElfId => id in ELVES);
}

/** The elf a gang won, or without an auction the one that has looked after it from the start. */
function getOwnElf(teams: KrampusGameState['teams'], tid: TeamId): ElfId | null {
  if (TEAM_ORDER.some((id) => teams[id].elf)) return teams[tid].elf ?? null;
  return ELF_ORDER.find((id) => ELVES[id].name === `เอลฟ์${teams[tid].subGm?.name}`) ?? null;
}

/**
 * Who holds the cards. A gang of 12 needs no elf. A smaller one gets its own, unless the GM says
 * no, and then any others the GM picks, until there are 12.
 */
export function getCardHolders(state: HoldersState, tid: TeamId): CardHolders {
  const children = getTeamSortableMembers(tid, state.teams[tid]).slice(0, CARD_COUNT);
  const ownElf = getOwnElf(state.teams, tid);
  const saved = state.round.toyFactory?.elfHelpers?.[tid];
  const picked = saved === undefined ? (ownElf ? [ownElf] : []) : parseElves(saved);
  const elves = picked.slice(0, CARD_COUNT - children.length);
  return {
    names: [...children, ...elves.map((id) => ELVES[id].name)],
    childCount: children.length,
    ownElf,
    elves,
    missing: CARD_COUNT - children.length - elves.length,
  };
}

/** "เอลฟ์เรนกับเอลฟ์โต้", or null when the gang plays by itself. */
export function sayElfHelpers({ elves }: CardHolders): string | null {
  return elves.length ? elves.map((id) => ELVES[id].name).join('กับ') : null;
}

/** Another gang's elf comes only after the gang's own, and only while somebody is missing. */
export function canElfHelp(holders: CardHolders, elf: ElfId): boolean {
  if (holders.elves.includes(elf)) return true;
  if (!holders.missing) return false;
  return elf === holders.ownElf || !holders.ownElf || holders.elves.includes(holders.ownElf);
}

/** The GM sends an elf in or takes it out again, until the cards have been looked at. */
export function toggleElfHelper(prev: KrampusGameState, elf: ElfId): KrampusGameState {
  const tf = prev.round.toyFactory;
  const tid = tf?.pairings[tf.roundIndex - 1]?.holdingTeamId;
  if (!tf || !tid || !['ROLE_ANNOUNCE', 'TOPIC_SELECT', 'TOPIC_REVEAL'].includes(tf.phase)) return prev;
  const holders = getCardHolders(prev, tid);
  if (!canElfHelp(holders, elf)) return prev;
  const elves = !holders.elves.includes(elf)
    ? [...holders.elves, elf]
    : elf === holders.ownElf
    ? []
    : holders.elves.filter((id) => id !== elf);
  const round = {
    ...prev.round,
    toyFactory: { ...tf, elfHelpers: { ...tf.elfHelpers, [tid]: elves.join(',') } },
  };
  const { names } = getCardHolders({ teams: prev.teams, round }, tid);
  // Cards that are dealt already stay as they are and only change hands
  round.toyFactory.assignments = (tf.assignments ?? []).map((card, i) =>
    names.length ? { ...card, memberName: names[i % names.length] } : card
  );
  return { ...prev, round };
}

import { RoundConfig, TeamId } from '../types/game';

/** What Elf Omsin adds to a question or a sorting round that went well. */
export const ELF_BONUS = 200;

/** Game 2: what a guess is really worth when the gang asked its elf for help before answering. */
export function withElfMoney(round: Pick<RoundConfig, 'elfArmed'>, tid: TeamId, delta: number): number {
  const power = round.elfArmed?.[tid];
  if (power === 'GUESS_BONUS' && delta > 0) return delta + ELF_BONUS;
  if (power === 'GUESS_GUARD' && delta < 0) return 0;
  return delta;
}

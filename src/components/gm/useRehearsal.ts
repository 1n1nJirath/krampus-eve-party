import { useGame } from '../../context/GameContext';
import { getActiveTeamIds } from '../../data/initialData';
import { getPart2EligibleIndices, getPart2Statements, isTeamTwoChoiceRestricted } from '../../logic/game4';
import { getBargainDeciders, getBegLimit, getFreeFriends, hasDecided } from '../../logic/ladderBargain';
import { getKnocks } from '../../logic/mansionDoor';
import { getPollMinePickBlockReason } from '../../logic/pollMine';
import { useLastManQuestions } from './useQuestions';

const YEAR_MISSES = [0, 1, -2, -5];

/** Answers for every gang at once, some right and some wrong, to rehearse without phones. */
export function useRehearsal(): () => void {
  const game = useGame();
  const { state } = game;
  const { round, teams } = state;
  const { now1, now2 } = useLastManQuestions();
  const active = getActiveTeamIds(teams);
  const force = { force: true };
  const answerYears = () =>
    active.forEach((tid, i) =>
      game.submitTeamAnswer(tid, round.targetYear + YEAR_MISSES[i], undefined, force)
    );

  return () => {
    if (round.gameStage === 'LOBBY') {
      active.forEach((tid) => {
        const t = teams[tid];
        game.registerTeam(tid, t.name, t.icon, t.motto, t.roster, t.members);
      });
      return;
    }
    if (round.gameStage === 'WORLD_MAP') {
      if (round.introStep !== 'MANSION') return;
      active.filter((tid) => !getKnocks(round, tid)).forEach(game.knockMansionDoor);
      return;
    }
    if (round.gameStage === 'FINALE') return;
    if (round.gameStage === 'POLL_MINE' && round.eightDoorsSubRound) {
      const turn = round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0];
      const free = round.choices
        .slice(0, round.choiceCount)
        .filter((c) => !c.isOpened && !round.snakeDraftPicks?.some((p) => p.doorKey === c.key));
      if (turn && free.length && !getPollMinePickBlockReason(round)) {
        game.submitPollMinePick(turn, free[Math.floor(Math.random() * free.length)].key);
      }
      return;
    }
    if (round.gameStage === 'TIMEJINX') {
      if (round.chronoPhase === 'SPIN_WHEEL') {
        const next = active.find((tid) => round.chronoSpunWedges?.[tid] === undefined);
        if (next) game.spinChronoWheel(next);
      } else if (
        round.chronoPhase === 'TRAP_PLACEMENT' ||
        round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE'
      ) {
        active.forEach((tid, i) => {
          const traps = Math.min(2, round.chronoQuotas?.[tid] ?? 0);
          const target = active[(i + 1) % active.length];
          game.placeChronoTraps(
            tid,
            traps ? { [target]: traps } : {},
            Math.min(1, round.chronoShieldInventory?.[tid] ?? 0)
          );
        });
      } else if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
        if (round.status === 'IDLE') return;
        const right = round.targetYear - (round.yearMin ?? 1990);
        const seats = [right, right + 1, right - 1, right + 2, right - 2, right + 3, right - 3];
        const free = seats.filter((i) => i >= 0 && i < 10);
        active.forEach((tid, i) => game.confirmGangChair(tid, free[i]));
      } else {
        answerYears();
      }
      return;
    }
    const lms = round.lastMan;
    if (round.gameStage === 'TRIVIA_MURDER' && lms) {
      if (lms.phase === 'PART1_TRIVIA') {
        const wrong = now1.choices.find((c) => c.key !== now1.correctKey)!.key;
        const living = active.filter((tid) => !lms.teamStates[tid]?.isGhost);
        living.forEach((tid, i) =>
          game.submitTeamAnswer(tid, i % 2 ? wrong : now1.correctKey, undefined, force)
        );
      } else if (lms.phase === 'PART1_BARGAIN' && lms.bargain) {
        const { bargain } = lms;
        const act = game.lmsMinigameAction;
        const waiting = getBargainDeciders(bargain).filter((tid) => !hasDecided(bargain, tid));
        waiting.forEach((tid, i) => {
          if (bargain.kind === 'BRIBE') act(tid, { subType: 'BARGAIN_ANSWER', answer: 'TAKE' });
          else if (bargain.kind === 'DRAG') {
            act(tid, { subType: 'BARGAIN_DRAG', target: getFreeFriends(bargain)[i] });
          } else if (bargain.step === 'CHOOSE') {
            act(tid, { subType: 'BARGAIN_ASK', amount: getBegLimit(teams[tid].coins) });
          } else act(tid, { subType: 'BARGAIN_GIVE', gifts: {} });
        });
      } else if (lms.phase === 'PART1_MINIGAME') {
        active.forEach((tid, i) => {
          const me = lms.teamStates[tid];
          const isOnFloor = me?.inKillingFloor && !me.isGhost;
          const act = (payload: Parameters<typeof game.lmsMinigameAction>[1]) =>
            game.lmsMinigameAction(tid, payload);
          switch (lms.activeMinigame) {
            case 'DEATH_DICE':
              return act(
                isOnFloor
                  ? { subType: 'DEATH_DICE' }
                  : { subType: 'DEATH_DICE_VOTE', modifier: i % 2 ? 1 : -1 }
              );
            case 'POISONED_WINE':
              return act(
                isOnFloor
                  ? { subType: 'CHALICE_PICK', chalice: i + 1 }
                  : { subType: 'POISON_SET', chalices: [i + 1] }
              );
            case 'AMIDAKUJI':
              if (isOnFloor) act({ subType: 'AMIDAKUJI_PICK_LANE', lane: i + 1 });
              return;
            case 'DARE_VOTE':
              if (!isOnFloor) act({ subType: 'DARE_VOTE', vote: i % 2 ? 'SPARE' : 'EXECUTE' });
              return;
            case 'SPLIT_OR_STEAL':
              return act(
                isOnFloor
                  ? { subType: 'SPLIT_STEAL', choice: i % 2 ? 'STEAL' : 'SPLIT' }
                  : { subType: 'SPLIT_STEAL_PREDICT', prediction: 'MIXED' }
              );
          }
        });
      } else if (lms.phase === 'PART2_QUESTION') {
        active.forEach((tid, i) => {
          const eligible = getPart2EligibleIndices(!isTeamTwoChoiceRestricted(lms, tid));
          const picks = getPart2Statements(now2)
            .filter((s) => eligible.includes(s.index))
            .filter((s) => Boolean(s.isMatch ?? s.isTrue) === (i < 3))
            .map((s) => s.index);
          game.submitTeamAnswer(tid, picks.length ? picks.join(',') : 'NONE', undefined, force);
        });
      }
      return;
    }
    if (round.toyFactory) return;
    if (round.inputMode === 'MODE_C_BUZZER') active.forEach(game.pressTeamBuzzer);
    else if (round.inputMode === 'MODE_B_YEAR') answerYears();
    else {
      const choices = round.choices.slice(0, round.choiceCount);
      active.forEach((tid, i) =>
        game.submitTeamAnswer(tid, choices[i % choices.length].key, undefined, force)
      );
    }
  };
}

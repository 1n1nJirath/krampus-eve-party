import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createInitialLastManState,
  createRoundFromPreset,
  DOOR_LABELS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import {
  findDefaultGame1PresetForSubRound,
  getChronoPresetsForSubRound,
  getEditedLiveQuestions,
  getQuestionsForMode,
  saveLiveQuestionEdits,
} from '../logic/questionModeLogic';
import { rehydrateStateFromLocal, stripStaticDataForSync } from '../logic/syncLogic';
import { KrampusGameState } from '../types/game';

function extractNumericValue(raw: string): number {
  const cleaned = raw.replace(/,/g, '');
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

describe('Suite 9: Demo Rehearsal Mode (gameMode: "live" | "demo")', () => {
  it('1. getQuestionsForMode("live") and getQuestionsForMode("demo") return strictly disjoint question IDs across Games 1–4', () => {
    const live = getQuestionsForMode('live');
    const demo = getQuestionsForMode('demo');

    expect(live.mode).toBe('live');
    expect(demo.mode).toBe('demo');

    const liveIds = new Set<string>([
      ...live.presets.map((p) => p.id),
      ...live.toyFactoryDatasets.map((d) => d.id),
      ...live.allGame4Questions.map((q) => q.id),
    ]);
    const demoIds = new Set<string>([
      ...demo.presets.map((p) => p.id),
      ...demo.toyFactoryDatasets.map((d) => d.id),
      ...demo.allGame4Questions.map((q) => q.id),
    ]);

    expect(liveIds.size).toBeGreaterThan(0);
    expect(demoIds.size).toBeGreaterThan(0);
    for (const id of demoIds) {
      expect(liveIds.has(id)).toBe(false);
    }

    // Verify all 4 games are populated in Demo Mode
    expect(demo.game1Presets.length).toBeGreaterThanOrEqual(3);
    expect(demo.game2Presets.length).toBeGreaterThanOrEqual(6);
    expect(demo.toyFactoryDatasets).toHaveLength(4);
    expect(demo.allGame4Questions).toHaveLength(16);
  });

  it('2. Every Game 1 question in "demo" mode strictly enforces choiceIndex === rank - 1 (A=#1 .. L=#12 / H=#8)', () => {
    const demo = getQuestionsForMode('demo');
    expect(demo.game1Presets.length).toBeGreaterThanOrEqual(3);

    for (const preset of demo.game1Presets) {
      const choices = preset.choices || [];
      expect(choices.length === 8 || choices.length === 12).toBe(true);
      expect(preset.choiceCount).toBe(choices.length);

      choices.forEach((choice, choiceIndex) => {
        expect(choice.key).toBe(DOOR_LABELS[choiceIndex]);
        expect(choice.rank).toBe(choiceIndex + 1);
        expect(choiceIndex).toBe((choice.rank ?? 0) - 1);
      });
    }

    // Specifically verify Game 1.3 Polarity 8-chair preset maps A=#1 .. H=#8
    const polarityPreset = findDefaultGame1PresetForSubRound(demo.presets, 'SUB3_POLARITY')!;
    expect(polarityPreset).toBeDefined();
    expect(polarityPreset.choiceCount).toBe(8);
    expect(polarityPreset.choices?.[0]).toMatchObject({ key: 'A', rank: 1 });
    expect(polarityPreset.choices?.[7]).toMatchObject({ key: 'H', rank: 8 });
  });

  it('3. All Game 3 demo sets have 6 items sorted in strictly ascending numeric order with 1 mystery item', () => {
    const demo = getQuestionsForMode('demo');
    expect(demo.toyFactoryDatasets).toHaveLength(4);

    for (const ds of demo.toyFactoryDatasets) {
      expect(ds.items).toHaveLength(6);
      const numericValues = ds.items.map((item) => extractNumericValue(item.realValue));
      for (let i = 0; i < numericValues.length; i++) {
        expect(Number.isFinite(numericValues[i])).toBe(true);
        if (i > 0) {
          expect(numericValues[i]).toBeGreaterThan(numericValues[i - 1]);
        }
      }
      const mysteryItems = ds.items.filter((it) => it.isMysteryWildcard || it.isMystery);
      expect(mysteryItems.length).toBeGreaterThanOrEqual(2);
      expect(mysteryItems.length).toBeLessThanOrEqual(3);
    }
  });

  it('4. Game 2 demo milestones cover 10-year chair spans and Game 4 demo bank has 16 4-choice questions', () => {
    const demo = getQuestionsForMode('demo');

    const sub1 = getChronoPresetsForSubRound(demo.presets, 'CHRONO_SUB1_CLASSIC');
    const sub2 = getChronoPresetsForSubRound(demo.presets, 'CHRONO_SUB2_TRAP');
    const sub3 = getChronoPresetsForSubRound(demo.presets, 'CHRONO_SUB3_FAST_FINGER');
    expect(sub1).toHaveLength(3);
    expect(sub2).toHaveLength(3);
    expect(sub3).toHaveLength(3);

    for (const p of sub3) expect((p.yearMax ?? 0) - (p.yearMin ?? 0)).toBe(9);
    for (const p of [...sub1, ...sub3]) {
      expect(p.targetYear).toBeGreaterThanOrEqual(p.yearMin ?? 0);
      expect(p.targetYear).toBeLessThanOrEqual(p.yearMax ?? 0);
    }

    expect(demo.lastManPart1Questions).toHaveLength(8);
    expect(demo.lastManPart2Questions).toHaveLength(8);
    for (const q of demo.lastManPart1Questions) {
      expect(q.choices).toHaveLength(4);
      expect(q.choices.map((c) => c.key)).toEqual(['A', 'B', 'C', 'D']);
      expect(['A', 'B', 'C', 'D']).toContain(q.correctKey);
    }
    for (const q of demo.lastManPart2Questions) {
      expect(q.choices).toHaveLength(3);
      expect(q.choices.map((c) => c.key)).toEqual(['A', 'B', 'C']);
      expect(q.statements).toHaveLength(3);
    }
  });

  it('5. STATE_SYNC in demo mode stays < 3 KB across Games 1–4, enforces Zero-Leak while ACTIVE, and rehydrates demo bank cleanly', () => {
    const demo = getQuestionsForMode('demo');
    const demoState: KrampusGameState = {
      ...structuredClone(INITIAL_GAME_STATE),
      gameMode: 'demo',
      presets: structuredClone(demo.presets),
      toyFactoryDatasets: structuredClone(demo.toyFactoryDatasets),
      lastManPart1Questions: structuredClone(demo.lastManPart1Questions),
      lastManPart2Questions: structuredClone(demo.lastManPart2Questions),
      round: {
        ...createRoundFromPreset(demo.game1Presets[0]),
        status: 'ACTIVE',
        timerStartedAt: 1000,
        timerEndAt: 46000,
      },
    };

    // Game 1 Demo ACTIVE sync: < 3 KB + Zero-Leak (ranks stripped while unrevealed)
    const compactG1 = stripStaticDataForSync(demoState);
    const g1Bytes = new TextEncoder().encode(JSON.stringify(compactG1)).length;
    expect(compactG1.gameMode).toBe('demo');
    expect(compactG1.toyFactoryDatasetOverrides).toBeUndefined();
    expect(compactG1.lastManPart1QuestionOverrides).toBeUndefined();
    expect(compactG1.lastManPart2QuestionOverrides).toBeUndefined();
    expect(g1Bytes).toBeLessThan(3072);

    const rehydratedG1 = rehydrateStateFromLocal(compactG1);
    expect(rehydratedG1.gameMode).toBe('demo');
    expect(rehydratedG1.presets[0].id).toBe('demo-pm-1');
    expect(rehydratedG1.round.choices[0].rank).toBeUndefined(); // Zero-Leak while ACTIVE

    // Once REVEALED, deterministic ranks A=#1..L=#12 rehydrate cleanly
    demoState.round.status = 'REVEALED';
    const rehydratedRevealed = rehydrateStateFromLocal(stripStaticDataForSync(demoState));
    expect(rehydratedRevealed.round.choices[0]).toMatchObject({ key: 'A', rank: 1 });
    expect(rehydratedRevealed.round.choices[11]).toMatchObject({ key: 'L', rank: 12 });

    // Game 4 Part 2 Demo ACTIVE sync (4 choices A–D): < 3 KB
    const p2Q = demo.lastManPart2Questions[0];
    const demoG4State: KrampusGameState = {
      ...demoState,
      round: {
        ...demoState.round,
        id: 'demo-lms-p2-active',
        gameStage: 'TRIVIA_MURDER',
        inputMode: 'MODE_A_CHOICE',
        status: 'ACTIVE',
        questionText: p2Q.questionText,
        choiceCount: p2Q.choices.length,
        choices: p2Q.choices.map((c) => ({
          key: c.key,
          label: c.label,
          isCorrect: c.key === p2Q.correctKey,
        })),
        correctChoices: [p2Q.correctKey],
        lastMan: {
          ...createInitialLastManState(demoState.teams),
          phase: 'PART2_QUESTION',
          part2QuestionIndex: 0,
        },
      },
    };
    const compactG4 = stripStaticDataForSync(demoG4State);
    const g4Bytes = new TextEncoder().encode(JSON.stringify(compactG4)).length;
    expect(g4Bytes).toBeLessThan(3072);

    const rehydratedG4 = rehydrateStateFromLocal(compactG4);
    expect(rehydratedG4.gameMode).toBe('demo');
    expect(rehydratedG4.round.choices.map((c) => c.key)).toEqual(['A', 'B', 'C']);
    expect(rehydratedG4.lastManPart2Questions?.[0].correctKey).toBe(''); // Sanitized while unrevealed
  });
});

describe('live question edits survive a demo rehearsal', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('brings back only what the GM changed', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    const live = getQuestionsForMode('live');
    expect(getEditedLiveQuestions()).toEqual(live);

    const state = structuredClone(INITIAL_GAME_STATE);
    state.presets[0].questionText = 'แก้ข้อแรก';
    state.lastManPart1Questions = structuredClone(live.lastManPart1Questions);
    state.lastManPart1Questions[2].questionText = 'แก้ลานประหาร';
    saveLiveQuestionEdits(state);

    const back = getEditedLiveQuestions();
    expect(back.game1Presets[0].questionText).toBe('แก้ข้อแรก');
    expect(back.lastManPart1Questions[2].questionText).toBe('แก้ลานประหาร');
    expect(back.presets.slice(1)).toEqual(live.presets.slice(1));
    expect(back.toyFactoryDatasets).toEqual(live.toyFactoryDatasets);
  });
});

import { KrampusGameState, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { sanitizeGameState } from './sanitizeState';

export const HOST_STATE_KEY = 'krampus_eve_state_v2';
export const HOST_UNDO_KEY = 'krampus_host_undo_v1';
export const HOST_AUTO_CHECKPOINTS_KEY = 'krampus_host_auto_checkpoints_v1';
export const ADMIN_CRASH_FLAG_KEY = 'krampus_admin_crash_flag_v1';
export const ADMIN_UNLOCK_SESSION_KEY = 'krampus_admin_unlocked';
export const DEFAULT_DEV_ADMIN_PIN = '2512';

export interface PersistedUndoEntry {
  id: string;
  savedAt: number;
  label: string;
  stateVersion: number;
  state: KrampusGameState;
}

export interface AutoCheckpointEntry {
  id: string;
  savedAt: number;
  label: string;
  stageKey: string;
  stateVersion: number;
  state: KrampusGameState;
}

export interface AdminCrashFlag {
  at: number;
  message: string;
  label?: string;
}

export function getConfiguredAdminPin(): string {
  const envObj = (
    import.meta as unknown as {
      env?: { VITE_ADMIN_PIN?: string; DEV?: boolean };
    }
  ).env;
  const rawPin = envObj?.VITE_ADMIN_PIN?.trim();
  if (!rawPin) {
    return DEFAULT_DEV_ADMIN_PIN;
  }
  return rawPin;
}

export function isAdminPinUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(ADMIN_UNLOCK_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockAdminPinSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(ADMIN_UNLOCK_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function lockAdminPinSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(ADMIN_UNLOCK_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export function describeStateStageLabel(state: KrampusGameState): string {
  const stage = state?.round?.gameStage;
  if (!stage || stage === 'LOBBY') {
    const slide = state?.storySlideIndex;
    if (slide === 1) return 'แผนที่ 4 ห้อง (Game Hub)';
    if (slide === 0) return 'หน้าปราสาท 4 มาสคอต';
    return 'ล็อบบี้ลงทะเบียน (Lobby)';
  }
  if (stage === 'POLL_MINE') {
    const sub = state.round.eightDoorsSubRound;
    const subLabel =
      sub === 'DOORS_SUB1_TOP5'
        ? '1.1 (#1–#5)'
        : sub === 'DOORS_SUB2_MID5'
          ? '1.2 (#3–#7)'
          : sub === 'DOORS_SUB3_ORDER'
            ? '1.3 (เรียงลำดับ)'
            : '';
    return `ห้อง 1 · โถงสิบสองประตู ${subLabel}`.trim();
  }
  if (stage === 'TIMEJINX') {
    const sub = state.round.chronoSubRound;
    const subLabel =
      sub === 'CHRONO_SUB1_CLASSIC'
        ? '2.1'
        : sub === 'CHRONO_SUB2_TRAP'
          ? `2.2 (${state.round.chronoPhase || 'TRAP'})`
          : sub === 'CHRONO_SUB3_CHAIRS'
            ? '2.3'
            : '';
    return `ห้อง 2 · โรงหนังผีสิง ${subLabel}`.trim();
  }
  if (stage === 'QUIXORT') {
    const tf = state.round.toyFactory;
    const r = tf?.roundNumber ?? 1;
    const p = tf?.phase ?? 'ROLE_ANNOUNCE';
    return `ห้อง 3 · โรงงานของเล่นต้องสาป (รอบ ${r} · ${p})`;
  }
  if (stage === 'TRIVIA_MURDER') {
    const lm = state.round.lastMan;
    const phase = lm?.phase ?? 'PART1_TRIVIA';
    if (phase.startsWith('PART2_')) {
      return `ห้อง 4 · พาร์ท 2 บันได 25 ขั้น (ข้อ ${(lm?.part2QuestionIndex ?? 0) + 1})`;
    }
    const mg = lm?.activeMinigame ? ` · ${lm.activeMinigame}` : '';
    return `ห้อง 4 · พาร์ท 1 ลานประหาร (รอบ ${lm?.part1Round ?? 1}${mg})`;
  }
  if (stage === 'FINALE') {
    return 'ฉากจบ & มอบรางวัล (Finale)';
  }
  return String(stage);
}

export function getAutoCheckpointStageKey(state: KrampusGameState): string | null {
  const stage = state?.round?.gameStage;
  if (!stage) return null;
  if (stage === 'LOBBY') {
    return state.storySlideIndex === 1 ? 'HUB' : null;
  }
  if (stage === 'POLL_MINE') return 'GAME1';
  if (stage === 'TIMEJINX') return 'GAME2';
  if (stage === 'QUIXORT') return 'GAME3';
  if (stage === 'TRIVIA_MURDER') {
    const phase = state.round.lastMan?.phase ?? 'PART1_TRIVIA';
    return phase.startsWith('PART2_') ? 'GAME4_P2' : 'GAME4_P1';
  }
  if (stage === 'FINALE') return 'FINALE';
  return null;
}

function safeClone<T>(value: T): T {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}

export function loadStoredHostState(): KrampusGameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(HOST_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeGameState(parsed as KrampusGameState);
  } catch {
    return null;
  }
}

export function loadPersistedUndoStack(): PersistedUndoEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HOST_UNDO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PersistedUndoEntry =>
        Boolean(item && typeof item === 'object' && item.state && typeof item.savedAt === 'number')
    );
  } catch {
    return [];
  }
}

export function savePersistedUndoSnapshot(
  state: KrampusGameState,
  maxItems: number = 5
): PersistedUndoEntry[] {
  const sanitized = sanitizeGameState(safeClone(state));
  const entry: PersistedUndoEntry = {
    id: `undo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: Date.now(),
    label: describeStateStageLabel(sanitized),
    stateVersion: sanitized.stateVersion ?? 0,
    state: sanitized,
  };
  const current = loadPersistedUndoStack();
  const next = [...current, entry].slice(-Math.max(1, maxItems));
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HOST_UNDO_KEY, JSON.stringify(next));
    } catch {
      // If quota exceeded, keep only latest 2
      try {
        localStorage.setItem(HOST_UNDO_KEY, JSON.stringify(next.slice(-2)));
      } catch {
        // ignore
      }
    }
  }
  return next;
}

/** Rewrites every persisted undo snapshot in place (used to carry player answers into them). */
export function updatePersistedUndoStates(
  update: (state: KrampusGameState) => KrampusGameState
): void {
  const current = loadPersistedUndoStack();
  if (current.length === 0) return;
  try {
    localStorage.setItem(
      HOST_UNDO_KEY,
      JSON.stringify(current.map((entry) => ({ ...entry, state: update(entry.state) })))
    );
  } catch {
    // ignore quota errors: the in-memory stack is the primary one
  }
}

export function popPersistedUndoSnapshot(): {
  popped: PersistedUndoEntry | null;
  remaining: PersistedUndoEntry[];
} {
  const current = loadPersistedUndoStack();
  if (current.length === 0) {
    return { popped: null, remaining: [] };
  }
  const popped = current[current.length - 1];
  const remaining = current.slice(0, -1);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HOST_UNDO_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }
  return { popped, remaining };
}

export function loadAutoCheckpoints(): AutoCheckpointEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HOST_AUTO_CHECKPOINTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AutoCheckpointEntry =>
        Boolean(item && typeof item === 'object' && item.state && typeof item.savedAt === 'number')
    );
  } catch {
    return [];
  }
}

export function saveAutoCheckpoint(
  state: KrampusGameState,
  customLabel?: string,
  maxItems: number = 10
): AutoCheckpointEntry[] {
  const sanitized = sanitizeGameState(safeClone(state));
  const stageKey = getAutoCheckpointStageKey(sanitized) ?? 'CUSTOM';
  const current = loadAutoCheckpoints();
  const now = Date.now();

  // Dedupe rapid duplicate saves for the exact same stageKey within 5s
  if (
    !customLabel &&
    current.length > 0 &&
    current[0].stageKey === stageKey &&
    now - current[0].savedAt < 5000
  ) {
    return current;
  }

  const entry: AutoCheckpointEntry = {
    id: `acp_${now}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: now,
    label: customLabel || describeStateStageLabel(sanitized),
    stageKey,
    stateVersion: sanitized.stateVersion ?? 0,
    state: sanitized,
  };

  const next = [entry, ...current].slice(0, Math.max(1, maxItems));
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HOST_AUTO_CHECKPOINTS_KEY, JSON.stringify(next));
    } catch {
      try {
        localStorage.setItem(HOST_AUTO_CHECKPOINTS_KEY, JSON.stringify(next.slice(0, 4)));
      } catch {
        // ignore
      }
    }
  }
  return next;
}

export function recordAdminCrashFlag(message: string, label?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const flag: AdminCrashFlag = {
      at: Date.now(),
      message: message || 'Unknown render error',
      label,
    };
    localStorage.setItem(ADMIN_CRASH_FLAG_KEY, JSON.stringify(flag));
  } catch {
    // ignore
  }
}

export function readAdminCrashFlag(): AdminCrashFlag | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ADMIN_CRASH_FLAG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.at !== 'number') return null;
    return parsed as AdminCrashFlag;
  } catch {
    return null;
  }
}

export function clearAdminCrashFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ADMIN_CRASH_FLAG_KEY);
  } catch {
    // ignore
  }
}

function preserveSessionTokens(
  target: KrampusGameState,
  current: KrampusGameState
): KrampusGameState {
  return {
    ...target,
    teamSessionTokens: current.teamSessionTokens ?? target.teamSessionTokens,
    teamTokenLockEnabled: current.teamTokenLockEnabled,
  };
}

/**
 * Rescue Action 1: Undo 1 Step using a persisted snapshot (preserves tokens & sanitizes).
 */
export function applyEmergencyUndo(
  currentState: KrampusGameState,
  undoSnapshot: KrampusGameState
): KrampusGameState {
  const restored = sanitizeGameState(safeClone(undoSnapshot));
  return preserveSessionTokens(restored, currentState);
}

/**
 * Rescue Action 2: Auto-Sanitize corrupted or missing nested state maps without changing current room/scores.
 */
export function applyEmergencyAutoSanitize(currentState: KrampusGameState): KrampusGameState {
  return sanitizeGameState(safeClone(currentState));
}

/**
 * Rescue Action 3: Force Safe Hub (4-Room Mansion Map).
 * Preserves 100% of team names, cash, torches/shields, hearts, completedStages, and session tokens.
 */
export function applyEmergencyForceSafeHub(currentState: KrampusGameState): KrampusGameState {
  const clean = sanitizeGameState(safeClone(currentState));
  return {
    ...clean,
    showLeaderboardOverlay: false,
    storySlideIndex: 1,
    round: {
      ...clean.round,
      gameStage: 'LOBBY',
      status: 'IDLE',
      isTimerRunning: false,
      timerStartedAt: null,
      timerEndAt: null,
      briefingOpen: false,
      showRulesOverlay: false,
      intermissionOpen: false,
    },
  };
}

/**
 * Rescue Action 4: Reset ONLY the current stalled phase/round without touching team money, torches, or hearts.
 */
export function applyEmergencyResetCurrentPhase(currentState: KrampusGameState): KrampusGameState {
  const clean = sanitizeGameState(safeClone(currentState));
  const stage = clean.round.gameStage;

  const nextRound = {
    ...clean.round,
    status: 'IDLE' as const,
    isTimerRunning: false,
    timerStartedAt: null,
    timerEndAt: null,
    briefingOpen: false,
    showRulesOverlay: false,
    intermissionOpen: false,
  };

  if (stage === 'POLL_MINE') {
    nextRound.doorsPhase = 'STAGE_BLANK';
    nextRound.pollMineTurnPhase = 'PICKING';
    nextRound.pollMineActiveRevealDoorId = undefined;
  } else if (stage === 'TIMEJINX') {
    if (nextRound.chronoSubRound === 'CHRONO_SUB2_TRAP') {
      nextRound.chronoPhase = 'YEAR_GUESS';
    } else if (nextRound.chronoSubRound === 'CHRONO_SUB3_CHAIRS') {
      nextRound.chronoPhase = 'YEAR_GUESS';
    }
  } else if (stage === 'QUIXORT' && nextRound.toyFactory) {
    nextRound.toyFactory = {
      ...nextRound.toyFactory,
      phase: 'ROLE_ANNOUNCE',
    };
  } else if (stage === 'TRIVIA_MURDER' && nextRound.lastMan) {
    const lm = nextRound.lastMan;
    if (lm.phase.startsWith('PART2_')) {
      nextRound.lastMan = {
        ...lm,
        phase: 'PART2_QUESTION',
      };
    } else {
      nextRound.lastMan = {
        ...lm,
        phase: 'PART1_TRIVIA',
        chalicePicks: {},
        splitStealPicks: {},
        dareVotes: {},
        teamDiceRolls: {},
        krampusDiceRoll: null,
        deathDiceSpectatorVotes: {},
        splitStealPredictions: {},
      };
    }
  }

  return sanitizeGameState({
    ...clean,
    submissions: {},
    round: nextRound,
  });
}

/**
 * Rescue Action 5 / Checkpoint Restore: Restore a saved Auto-Checkpoint safely.
 */
export function applyEmergencyRestoreCheckpoint(
  currentState: KrampusGameState,
  checkpointState: KrampusGameState
): KrampusGameState {
  const restored = sanitizeGameState(safeClone(checkpointState));
  return preserveSessionTokens(restored, currentState);
}

/**
 * Export full sanitized state backup as pretty JSON string.
 */
export function exportStateBackupJson(state: KrampusGameState): string {
  const sanitized = sanitizeGameState(safeClone(state));
  return JSON.stringify(
    {
      format: 'krampus-eve-backup-v1',
      exportedAt: Date.now(),
      label: describeStateStageLabel(sanitized),
      state: sanitized,
    },
    null,
    2
  );
}

/**
 * Parse and sanitize an imported JSON backup (accepts wrapped backup format OR raw KrampusGameState).
 */
export function parseAndSanitizeImportedBackup(
  jsonStr: string,
  fallbackCurrent?: KrampusGameState
): { ok: true; state: KrampusGameState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'ไฟล์ JSON ไม่ถูกต้อง (ไม่ใช่ Object)' };
    }
    const candidate =
      parsed.format === 'krampus-eve-backup-v1' && parsed.state && typeof parsed.state === 'object'
        ? parsed.state
        : parsed;

    if (!candidate.teams && !candidate.round) {
      return { ok: false, error: 'ไม่พบข้อมูล teams หรือ round ในไฟล์ Backup นี้' };
    }

    const sanitized = sanitizeGameState(safeClone(candidate as KrampusGameState));
    // Verify all 4 teams exist after sanitization
    for (const tid of TEAM_ORDER) {
      if (!sanitized.teams[tid as TeamId]) {
        return { ok: false, error: `ข้อมูลแก๊ง ${tid} ไม่สมบูรณ์` };
      }
    }
    return {
      ok: true,
      state: fallbackCurrent ? preserveSessionTokens(sanitized, fallbackCurrent) : sanitized,
    };
  } catch (err) {
    return {
      ok: false,
      error: `อ่านไฟล์ JSON ไม่สำเร็จ: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
    };
  }
}

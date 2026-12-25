export type TeamId = 'team1' | 'team2' | 'team3' | 'team4';

export type GameStage =
  | 'LOBBY'
  | 'WORLD_MAP'
  | 'POLL_MINE' // Game 1: The 8 Doors of Krampus (8 ประตูวัดใจครามปุส)
  | 'TIMEJINX'
  | 'QUIXORT'
  | 'TRIVIA_MURDER'
  | 'FINALE';

export type InputMode =
  | 'MODE_A_CHOICE' // Multiple Choice (4 to 8 choices: A - H)
  | 'MODE_B_YEAR'   // Number / Year Input (Numpad + ms Timestamp + Abs Diff)
  | 'MODE_C_BUZZER' // Buzzer / Reaction (Instant ms Queue 1-4)
  | 'MODE_D_SECRET'; // Wagering / Secret Number 1-10 / Quixort Bet / Cursed Finger

export type ModeDSubType =
  | 'UNIQUE_NUMBER_1_10' // Lowest or Highest Unique Number 1-10 (Trivia Murder Party)
  | 'COIN_WAGER'         // Secret Holy Coin Wager / Dark Auction
  | 'QUIXORT_BET'        // Bet Coins + Predict PASS or FAIL on Active Team
  | 'CURSED_CHALICE';    // Secretly pick 1 of 4 Cursed Vessels / Finger Trap

/**
 * Sub-round phases for Game 1: "The 8 Doors of Krampus (8 ประตูวัดใจครามปุส)"
 * - SUB1_SURVIVAL: ด่านย่อยที่ 1 เปิดทางรอด (หาอันดับ 1-3: ถูก +300🪙, ผิด -1🛡️)
 * - SUB2_AUCTION: ด่านย่อยที่ 2 (Phase 1) ประมูลชิงสิทธิ์เปิดประตู (บิดทีละ 50🪙, ล็อกผู้ชนะรอบ 2.1 ในรอบ 2.2)
 * - SUB2_DOOR_AND_BET: ด่านย่อยที่ 2 (Phase 2) ผู้ชนะประมูลเลือกประตู 1 บาน + อีก 3 ทีมแทงข้าง (รอด/พัง)
 * - SUB3_POLARITY: ด่านย่อยที่ 3 วัดใจขั้วตรงข้าม (เลือก 2 ประตู: อันดับ #1 และ อันดับ #8)
 */
export type EightDoorsSubRound =
  | 'SUB1_SURVIVAL'
  | 'SUB2_SNAKE_DRAFT'
  | 'SUB2_AUCTION'
  | 'SUB2_DOOR_AND_BET'
  | 'SUB3_POLARITY';

export type DoorRevealMode = 'instant' | 'after_all';

export type ChronoSubRound =
  | 'CHRONO_SUB1_CLASSIC'
  | 'CHRONO_SUB2_TRAP'
  | 'CHRONO_SUB3_FAST_FINGER';

export type Chrono22Phase =
  | 'SPIN_WHEEL'
  | 'GAME2_2_EVENT'
  | 'PRE_TRAP_WARNING'
  | 'GAME2_2_TACTICAL_ALLOCATE'
  | 'GAME2_2_TACTICAL_REVEAL'
  | 'YEAR_GUESS'
  | 'TRAP_PLACEMENT';

export type ChronoGachaEffectId =
  | 'FALSE_STOP_BOUNCE'
  | 'ARROW_TROLL'
  | 'BOUNCE'
  | 'SLIDE'
  | 'TEASE'
  | 'GLITCH'
  | 'FAKE_OUT'
  | 'ARROW_CHASE'
  | 'WEDGE_EXPAND';

export type ChronoSpinSpeed = 'fast' | 'normal' | 'suspense';

export type ChronoBrutalEventId =
  | 'HOARDER_TAX'
  | 'MANDATORY_MAYHEM'
  | 'MIRROR_CURSE'
  | 'SHIELD_SHATTER'
  | 'RICHEST_TARGET'
  | 'KRAMPUS_REDISTRIBUTION'
  | 'DOUBLE_BLOOD'
  | 'TRAP_SWAP';

export interface ChronoWheelWedge {
  index: number;
  name: string;
  label: string;
  traps: number;
  shields: number;
  weight?: number;
  color: string;
  accentColor: string;
}

export type ChronoSpinStatus = 'IDLE' | 'SPINNING' | 'SETTLED';

export interface ChronoSpinResult {
  teamId: TeamId;
  targetWedgeIndex: number;
  gachaEffect: ChronoGachaEffectId;
  spinId: string;
  timestamp: number;
  durationMs?: number;
  status?: ChronoSpinStatus;
  /** Non-zero needle angle locked in at end of ARROW_TROLL (resets only on next team's spin) */
  lockedArrowDeg?: number;
}

export interface ChronoKillFeedEntry {
  id: string;
  kind: 'ATTACK' | 'DEFENSE' | 'SHATTER' | 'EVENT_PENALTY';
  fromTeamId?: TeamId;
  toTeamId?: TeamId;
  count?: number;
  eventTitle?: string;
  text: string;
}

export interface ChronoRawAttack {
  fromTeamId: string;
  toTeamId: string;
  count: number;
}

export interface ChronoTacticalEventEffect {
  type: 'REFLECT' | 'FINE' | 'SHATTER' | 'ELF';
  teamId: string;
  value: number;
  label: string;
}

export interface ChronoTeamTacticalSummary {
  rawIncomingTraps: number;
  shieldsActivated: number;
  effectiveShields: number;
  netTrapsReceived: number;
}

export type YearUnit = 'AD' | 'BE';
export type ChronoAnswerType = 'year' | 'year_diff' | 'quantity';

/** The four games, by the number in their name. */
export type ElfGame = 1 | 2 | 3 | 4;

export type ToyFactoryPhase =
  | 'ROLE_ANNOUNCE'
  | 'TOPIC_SELECT'
  | 'TOPIC_REVEAL'
  | 'PREP_10S'
  | 'ACTION'
  | 'REVEAL_JUDGE'
  | 'ROUND_SUMMARY';

// ==========================================
// Game 4: THE LAST MAN STANDING (ลานประหารคริสต์มาส)
// ==========================================
export type LastManPhase =
  | 'KRAMPUS_TWIST'
  | 'PART1_TRIVIA'
  | 'PART1_TRIVIA_REVEAL'
  | 'PART1_MISERY_PULL'
  | 'PART1_BLACK_MARKET'
  | 'PART1_BARGAIN'
  | 'PART1_MINIGAME_POSTER'
  | 'MINIGAME_RULES'
  | 'PART1_MINIGAME'
  | 'PART1_MINIGAME_REVEAL'
  | 'PART1_GREED_TAX'
  | 'PART2_INTRO'
  | 'PART2_STAIRCASE_PREVIEW'
  | 'PART2_CLUE'
  | 'PART2_QUESTION'
  | 'PART2_REVEAL'
  | 'CHAMPION';

export type LastManShopItemId =
  | 'CURSE_BOX'
  | 'SNIPER_SHOT'
  | 'MIRROR_SHIELD'
  | 'HELL_CHAINS'
  | 'EXECUTIONER_BRIBE'
  | 'REVIVE_POTION'
  | 'JETPACK';

export type LastManCurseId =
  | 'BLIND_GM'
  | 'MUTE_TEAM'
  | 'FOREHEAD_PHONE'
  | 'PA_THONG_KO'
  | 'FREEZE_STATUE';

export type AmidakujiOutcome = 'EXECUTE' | 'SAFE_150' | 'JACKPOT_300';

export interface AmidakujiRung {
  row: number; // 0..31, from the start to the end of the ropes
  gap: number; // 0..6 (from lane gap+1 to the next one, or further with a chain)
  /**
   * Krampus's only; without it, it is a bridge. A chain ends on the second rope, a long one on the third,
   * and at a crossing the two ropes themselves change places.
   */
  kind?: 'CHAIN' | 'LONG_CHAIN' | 'CROSS';
  placedBy?: TeamId;
}

/** One of two holes of the same colour: whoever falls into one climbs out of the other. */
export interface AmidakujiHole {
  pair: number; // 0..5
  row: number;
  lane: number; // 1..8
}

export interface AmidakujiState {
  rungs: AmidakujiRung[];
  holes?: AmidakujiHole[];
  outcomes: AmidakujiOutcome[];
  /** Where each number begins, once Krampus has swapped the heads of two ropes: `starts[number - 1]`. */
  starts?: number[];
  lanePicks: Partial<Record<TeamId, number>>;
  /** Seconds left on the clock at the last change that Krampus made to the board. */
  lastMove?: number;
  /** Strictly manual Admin-triggered summary screen flag (NEVER auto-advances) */
  showSummary?: boolean;
}

/** What the gangs settle before the ghost ladder. Two lists: who answered wrong, and who got away with it. */
export interface LadderBargain {
  /** One gang fell and is offered money, two may each drag another one down, or three beg the last one. */
  kind: 'BRIBE' | 'DRAG' | 'BEG';
  /** GIVE only follows the begging. */
  step: 'CHOOSE' | 'GIVE' | 'DONE';
  fallen: TeamId[];
  safe: TeamId[];
  /** BRIBE: the money on the table */
  offer?: number;
  /** BRIBE: a secret, because the big screen always says that the money was taken. */
  answer?: 'TAKE' | 'REFUSE';
  /** DRAG: whom each of the two takes along */
  drags?: Partial<Record<TeamId, TeamId | 'NOBODY'>>;
  /** BEG: a secret until the end */
  asks?: Partial<Record<TeamId, number>>;
  /** BEG: what the gang that got away offers to each */
  gifts?: Partial<Record<TeamId, number>>;
}

export type LastManMinigameId =
  | 'DEATH_DICE'
  | 'POISONED_WINE'
  | 'AMIDAKUJI'
  | 'DARE_VOTE'
  | 'SPLIT_OR_STEAL';

export type SplitStealOutcome = 'ALL_SPLIT' | 'MIXED' | 'ALL_STEAL';

export interface LastManPart2Statement {
  index: 0 | 1 | 2;
  text: string;
  /** Canonical flag for Select / Don't Select ("ใช่ / ต้องเลือก") */
  isMatch?: boolean;
  /** Legacy alias kept in sync with isMatch for backwards compatibility */
  isTrue: boolean;
}

export interface Part2RevealBreakdownEntry {
  teamId: TeamId;
  isCorrect: boolean;
  answeredInMs: number | null;
  stepsClimbed: number;
  /** One character for each statement it saw: 1 if it judged it right, else 0. Missing if it didn't answer. */
  hits?: string;
  /** It ran for double or nothing. */
  isRun?: boolean;
  prevStep?: number;
  wasGhostBefore?: boolean;
}

export interface LastManPart1Question {
  id: string;
  questionText: string;
  imageUrl?: string;
  choices: Array<{ key: 'A' | 'B' | 'C' | 'D'; label: string }>;
  correctKey: 'A' | 'B' | 'C' | 'D';
}

export interface LastManPart2Question {
  id: string;
  clueText: string;
  imageUrl?: string;
  questionText: string;
  /** 3 independent True/False statements for Asymmetric Part 2 */
  statements?: LastManPart2Statement[];
  choices: Array<{ key: 'A' | 'B' | 'C' | 'D'; label: string }>;
  correctKey: 'A' | 'B' | 'C' | 'D';
  durationSeconds: number;
}

export interface LastManTeamState {
  hearts: number;          // 3 max (2 if cursed from Game 3)
  isGhost: boolean;        // true when hearts <= 0
  inKillingFloor: boolean; // true when dropped to Killing Floor
  mirrorShield: boolean;   // active for current round
  activeCurse: LastManCurseId | null;
  jetpacks: number;        // inventory for Part 2 (+3 steps)
  step: number;            // 0..25 in Part 2
  isDarkFogged?: boolean;  // true when Ghost is at step <= krampusStep
}

export interface LastManKillFeedEntry {
  id: string;
  timestamp: number;
  icon: string;
  message: string;
}

/** What happened to a gang that stopped on a mystery step. */
export interface StairsMystery {
  teamId: TeamId;
  step: number;
  effect: 'UP' | 'DOWN' | 'SWAP';
  to: number;
  withTeamId?: TeamId;
}

/** What the show after an answer has to know beyond where everybody ends up. */
export interface StairsShowExtras {
  krampusFrom: number;
  /** The statement that is called true before Krampus owns up. */
  flip?: number;
  /** The statement during whose climb the lights go out. */
  dark?: number;
  isTired?: boolean;
  mysteries?: StairsMystery[];
  /** Who sat on the throne before the question, and who threw it off. */
  throneBefore?: TeamId;
  kickedBy?: TeamId[];
  bribes?: Partial<Record<TeamId, number>>;
  /** The gang that paid the most. null: several did. */
  briber?: TeamId | null;
  /** Krampus had the briber and let it go. */
  isBriberSpared?: boolean;
}

/** Pranks on the stairs to the throne. */
export interface StairsPranks {
  /** Gangs that run in the coming question. */
  runs: TeamId[];
  runsUsed: Partial<Record<TeamId, number>>;
  bribes: Partial<Record<TeamId, number>>;
  haunts: Array<{ by: TeamId; target: TeamId; endsAt: number }>;
  /** Gangs with every statement right, who may each pull another one down. */
  pullers: TeamId[];
  pulls: Array<{ by: TeamId; target: TeamId; isBlocked?: boolean }>;
  pullEndsAt: number | null;
  /** The gang on the throne, which has to stay there for one more question. */
  throne: TeamId | null;
  hasFlipped: boolean;
  hasDarkened: boolean;
  show: StairsShowExtras | null;
}

export interface DareGift {
  id: number;
  from: TeamId;
  to: TeamId;
  amount: number;
}

export interface LastManStandingState {
  phase: LastManPhase;
  part1Round: number; // 1..4
  part2QuestionIndex: number; // 0-based
  /** Host-authoritative balanced shuffled question ID order for Game 4 Part 2 */
  part2QuestionOrder?: string[];
  krampusStep: number; // starts 0, +1.5 per Part 2 question
  winnerTeamId: TeamId | null;
  /** The team Elf To took the hit for in the minigame just revealed. */
  elfBlockedTeamId?: TeamId | null;
  miseryPullTeamId: TeamId | null;
  miseryEndsAt: number | null;
  roundStock: Record<LastManShopItemId, number>;
  gameStock: {
    HELL_CHAINS: number;
    JETPACK: number;
  };
  killFeed: LastManKillFeedEntry[];
  // Minigame state (Part 1)
  poisonedChalices: number[]; // 1..4
  chalicePicks: Partial<Record<TeamId, number>>;
  splitStealPicks: Partial<Record<TeamId, 'SPLIT' | 'STEAL'>>;
  dareVotes: Partial<Record<TeamId, 'SPARE' | 'EXECUTE'>>;
  /** Money that a gang under the blade handed to others while they vote, oldest first. */
  dareGifts?: DareGift[];
  krampusDiceRoll: number | null;
  teamDiceRolls: Partial<Record<TeamId, number>>;
  greedTaxReport: Array<{
    teamId: TeamId;
    before: number;
    after: number;
    lost: number;
    elfHelped?: boolean;
  }>;
  teamStates: Record<TeamId, LastManTeamState>;
  part2StartSteps?: Partial<Record<TeamId, number>>;
  /** Write-once idempotency flag so reloading/re-entering Part 2 never double-deducts coins */
  part2Initialized?: boolean;
  /** Per-team pre-run coin-to-starting-step conversion record for PART2_INTRO & PART2_STAIRCASE_PREVIEW */
  startingStepBreakdown?: Partial<Record<TeamId, { moneyBefore: number; bonusSteps: number }>>;
  // Game 4 Overhaul fields
  poisonConfirmedTeams?: Partial<Record<TeamId, boolean>>;
  poisonSources?: Partial<Record<number, TeamId>>;
  dareTieBreakerActive?: boolean;
  dareTieBreakResults?: Partial<Record<TeamId, 'SURVIVE' | 'EXECUTE'>>;
  /** Strictly non-repeating Dare Vote Troll Wheel slice history across rounds */
  usedDareWheelSliceIds?: string[];
  /** Authoritative selected slice ID for the active Dare Vote tie-breaker spin */
  activeDareWheelSliceId?: string | null;
  soulSacrificeUsedRound?: Partial<Record<TeamId, number>>;
  amidakuji?: AmidakujiState;
  bargain?: LadderBargain | null;
  part2RevealBreakdown?: Part2RevealBreakdownEntry[];
  curseRolledThisRound?: boolean;
  // Finalized 4-Group 48-Player Game 4 Overhaul fields
  activeMinigame?: LastManMinigameId | null;
  lastMinigame?: LastManMinigameId | null;
  usedMinigames?: LastManMinigameId[];
  part1RoundBonusAll?: number;
  deathDiceSpectatorVotes?: Partial<Record<TeamId, 1 | -1>>;
  deathDiceModifier?: -1 | 0 | 1;
  deathDiceBaseKrampusRoll?: number | null;
  // Death Dice Overhaul: Roll-Last Lock Gate + 2 Cursed Dice (Blood + Illusion)
  krampusRolled?: boolean;
  krampusDie1?: number | null;
  krampusDie2?: number | null;
  die2FakeFace?: number | null;
  krampusRollStartedAt?: number | null;
  splitStealPredictions?: Partial<Record<TeamId, SplitStealOutcome>>;
  splitStealOutcome?: SplitStealOutcome | null;
  part2HiddenStatementByTeam?: Partial<Record<TeamId, 0 | 1 | 2>>;
  part2PossessionPairs?: Array<{ ghostTeamId: TeamId; humanTeamId: TeamId; atStep: number }>;
  part2CollapsedCaughtTeams?: TeamId[];
  stairs?: StairsPranks;
}

export interface ToyFactoryItem {
  id: string;
  label: string;
  realValue: string;
  isMystery?: boolean;
  isMysteryWildcard?: boolean;
  mysteryClue?: string;
}

export interface ToyFactoryDataset {
  id: string;
  title: string;
  direction: string;
  /** Explicit metric unit appended to the mystery card (e.g. 'ล้านดาวน์โหลด', 'คน', 'สถานี', 'ตร.ม.') */
  unitLabel?: string;
  /** Optional illustrative image URL shown on /display for this topic */
  imageUrl?: string;
  items: ToyFactoryItem[];
}

export interface ToyFactoryAssignment {
  memberName: string;
  itemId: string;
  label: string;
  realValue: string;
  isMystery: boolean;
  isMysteryWildcard?: boolean;
  mysteryClue?: string;
}

export interface ToyFactoryRevealSlot {
  index: number;
  itemId: string;
  holderName: string;
  label: string;
  realValue: string;
  isMystery: boolean;
  isMysteryWildcard?: boolean;
  mysteryClue?: string;
  revealed: boolean;
  verdict?: 'CORRECT' | 'WRONG';
}

export interface ToyFactorySaboteurSubmission {
  orderedItemIds: string[];
  submittedAt: number;
  correctCount?: number;
  rewardCoins?: number;
}

export interface ToyFactoryState {
  roundIndex: number; // 1..4
  pairings: Array<{ sortingTeamId: TeamId; holdingTeamId: TeamId }>;
  usedDatasetIds: string[];
  selectedDatasetId: string | null;
  categoryBoxIndex?: number | null;
  categoryRevealEndsAt?: number | null;
  phase: ToyFactoryPhase;
  prepEndsAt: number | null;
  /** Authoritative Sorting phase duration (defaults to 120s — never inherits 20s from box select) */
  sortingDurationSec?: number;
  assignments: ToyFactoryAssignment[];
  /** Elves the GM sent to hold cards for a gang of fewer than 12; unset: the gang's own elf */
  elfHelpers?: Partial<Record<TeamId, string>>;
  /** Saboteur teams that have used their 1-per-round Clock Blackout charge */
  blackoutUsedByTeams: TeamId[];
  /** Authoritative epoch ms when the 20s visual Clock Blackout ends */
  blackoutEndAt: number | null;
  /** Who cut the lights last: a saboteur team, or Krampus when no team did */
  lastBlackoutTeamId?: TeamId | 'KRAMPUS' | null;
  /** The gang whose lights Elf To kept on, and when */
  darkGuard?: { by: TeamId; at: number } | null;
  /** Parallel Saboteur Co-Sorting submissions (write-once per saboteur team, strictly separate from Active Team) */
  saboteurSubmissions?: Partial<Record<TeamId, ToyFactorySaboteurSubmission>>;
  revealSlots: ToyFactoryRevealSlot[];
  mysterySpotlightActive?: boolean;
  /** Game 3: Host toggle to enlarge optional category imageUrl full-screen on /display */
  imageZoomOpen?: boolean;
  /** Game 3: Host toggle to unlock and reveal assigned player cards on /play after timer/round ends */
  game3CardsUnlocked?: boolean;
  /** Optional subtle note shown when Box Selection timed out and auto-picked a box */
  topicTimeoutMessage?: string | null;
}

export type RoundStatus = 'IDLE' | 'ACTIVE' | 'LOCKED' | 'REVEALED';

export interface TeamMember {
  id: string;
  name: string;
  dept: string;
  year: string;
  isSubGm?: boolean;
}

export interface Team {
  id: TeamId;
  number: 1 | 2 | 3 | 4;
  name: string;
  motto: string;
  color: string;             // hex or tailwind accent identifier
  icon: string;              // emoji/symbol
  coins: number;             // Holy Coins / Elf Gold (starts at 2,000)
  shields: number;           // เกราะเด็กดี (Nice Shields, starts at 3, 0 = Naughty List)
  candles: number;           // Legacy alias kept in sync with shields
  isInKillingFloor: boolean; // Trivia Murder Party penalty state
  isRegistered?: boolean;    // Sub-GM registration status for Lobby
  roster?: string[];         // Playable member nicknames for Game 3 (Toy Factory Chaos)
  members?: TeamMember[];    // Structured playable members (Name + Dept + Year) for Lobby & Admin
  subGm?: TeamMember;        // Non-playing Sub-GM staff for this team
  toyFactoryCurse?: boolean; // Curse from Game 3: -1 heart in Game 4
  elf?: ElfId;               // Sub-GM won in the auction before the castle
  elfSpent?: ElfPowerId[];   // What the elf has done in this game, once per use
  noAnswers?: number;        // Times the gang left something blank in this game; each one costs more
}

/** The four Sub-GMs that teams bid for: ไอ๊, ออมสิน, เรน, โต้. */
export type ElfId = 'AI' | 'OMSIN' | 'RAIN' | 'TO';

/** One thing an elf can do. Money, time, protection and knowledge each belong to one elf. */
export type ElfPowerId =
  | 'DOOR_DOUBLE' | 'GUESS_BONUS' | 'SORT_BONUS' | 'TAX_HALF' | 'STEP_HALF'
  | 'DOOR_AGAIN' | 'FREE_TIME'
  | 'DOOR_GUARD' | 'TRAP_GUARD' | 'GUESS_GUARD' | 'DARK_GUARD' | 'CURSE_GUARD' | 'HEART_GUARD' | 'PULL_GUARD'
  | 'DOOR_PEEK' | 'HALF' | 'SLOT' | 'CROSS_OUT' | 'TRUTH';

export interface ElfSale {
  teamId: TeamId;
  price: number;
  /** BID: won it. ELF_PICK: nobody bid, so the elf chose. LAST: the only team left. */
  how: 'BID' | 'ELF_PICK' | 'LAST';
}

/** Krampus counts the gangs' money after the auction; each announcement is called, then paid. */
export type OpeningMoneyStep =
  | 'START'
  | 'BRIGHT_CALL'
  | 'BRIGHT_PAID'
  | 'BARE_CALL'
  | 'BARE_PAID'
  | 'LONE';

export interface OpeningMoney {
  step: OpeningMoneyStep;
  /** Children in red or green, counted by the GM */
  bright: Record<TeamId, number>;
  /** Children with nothing on their head, counted by the GM */
  bare: Record<TeamId, number>;
  /** Names of the campers who came alone from their department */
  lone: Partial<Record<TeamId, string[]>>;
}

export interface ElfAuctionState {
  phase: 'OVERVIEW' | 'DRAWING' | 'BIDDING' | 'SOLD' | 'DONE';
  /** The elf on the block; null until the first draw. */
  current: ElfId | null;
  /** When the current elf was drawn, so every screen plays the same draw. */
  drawnAt: number | null;
  /** Highest bid so far, 0 before the first one. */
  price: number;
  leader: TeamId | null;
  /** End of the 5-second call, or null while the Host has not started it. */
  countdownEndsAt: number | null;
  sales: Partial<Record<ElfId, ElfSale>>;
  /** Set once the auction is over and the money page is up. */
  opening?: OpeningMoney;
}

export interface ChoiceOption {
  key: string;         // 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' .. 'L'
  label: string;       // Option text
  logoUrl?: string;    // Optional app/brand logo URL rendered next to label
  rank?: number;       // 8/12 Doors rank (1 = #1 most popular ... 12 = #12 least popular)
  votes?: number;      // Optional survey percentage or vote count
  isCorrect?: boolean; // Whether choosing this is correct / safe
  isTrap?: boolean;    // Whether choosing this triggers Krampus penalty
  isOpened?: boolean;  // For The Doors of Doom: whether this door is revealed on the persistent board
  openedByTeamId?: TeamId; // Which team opened this door in Game 1 (1.1, 1.2, 1.3)
}

/** Time is up and Krampus chooses for these gangs. */
export interface AutoPick {
  kind: 'DOOR' | 'BOX' | 'CUP' | 'ROPE' | 'FRIEND';
  /** A door letter, the number of a box, cup or rope, or the gang to drag along */
  picks: Partial<Record<TeamId, string>>;
  /** What the silence costs the gang */
  fine?: number;
  /** The time-up smash is over, and the page that tells the choice shows */
  showAt: number;
  /** The choice counts, and the game goes on */
  applyAt: number;
  /** The GM asked for the result of the minigame, so it follows right away */
  reveals?: boolean;
}

export interface RoundConfig {
  id: string;
  presetId?: string;
  gameStage: GameStage;
  inputMode: InputMode;
  modeDSubType?: ModeDSubType;

  // Game 1: THE DOORS OF DOOM state
  eightDoorsSubRound?: EightDoorsSubRound;
  auctionIteration?: 1 | 2;               // รอบประมูล 2.1 หรือ 2.2
  subRound2LockedTeamId?: TeamId | null;  // แก๊งที่ชนะประมูลรอบ 2.1 (ถูกล็อกในรอบ 2.2)
  auctionWinnerTeamId?: TeamId | null;    // แก๊งที่ชนะการประมูลในรอบปัจจุบัน
  auctionWinningBid?: number;             // ยอดบิดที่ชนะประมูลในรอบปัจจุบัน
  lastOpenedDoorKey?: string | null;      // ประตูที่แก๊งชนะประมูลเพิ่งเลือกในด่านย่อยที่ 2
  safeRankMin?: number;                   // อันดับต่ำสุดของโซนปลอดภัย (Auto-suggest & editable)
  safeRankMax?: number;                   // อันดับสูงสุดของโซนปลอดภัย (Auto-suggest & editable)
  snakeDraftOrder?: TeamId[];             // ลำดับเทิร์นทั้งข้อของเกม 1 (ทุกรอบต่อกัน)
  snakeDraftIndex?: number;               // index คิวปัจจุบันใน snakeDraftOrder
  snakeDraftPicks?: Array<{
    teamId: TeamId;
    doorKey: string;
    rank: number;
    isSafe: boolean;
    applied?: boolean;
    /** The gang went for double or nothing */
    isDouble?: boolean;
    /** The gang asked Elf Omsin to double this door */
    isElfDouble?: boolean;
    /** Wait mode: what the others bet, paid when the door opens */
    bets?: Partial<Record<TeamId, DoorBet>>;
    /** What the door gave or took, to undo it */
    coins?: number;
    torches?: number;
    betWinners?: TeamId[];
  }>;
  /** Game 1: what the waiting gangs bet on the door of this turn */
  doorBets?: Partial<Record<TeamId, DoorBet>>;
  autoPick?: AutoPick | null;
  /** Game 1: gangs that have had their double or nothing */
  doorDoublesUsed?: TeamId[];
  /** Game 1: `target` has only 10 seconds for its next turn; `isRunning` during that turn */
  doorCurse?: { by: TeamId; target: TeamId; isRunning?: boolean } | null;
  /** Game 1: the door that Krampus whispers about this turn, true or not */
  doorWhisper?: string | null;
  /** Game 1: colours in which the light behind a door has already lied */
  doorFalseLights?: DoorBet[];
  /** Game 1: Controls whether picked doors open immediately ('instant') or stay closed until Host clicks Reveal All ('after_all') */
  doorRevealMode?: DoorRevealMode;
  cowardFreePick?: boolean;               // true เมื่อประมูล 0 ฿ (Coward's Tax): เปิดฟรีแต่ไม่ได้เงินรางวัล
  polarityChairs?: Record<string, TeamId>; // สำหรับบันทึกการนั่งเก้าอี้หน้ากระดาน (12 ตัว)
  /** Game 1 Poll Mine Q3: Next expected descending rank (12 down to 1) */
  pollMineExpectedRank?: number;
  /** Game 1 Poll Mine Q3: Teams eliminated in <3 unopened doors endgame */
  pollMineEliminatedTeams?: TeamId[];
  /** Game 1 Poll Mine Q1/Q2: True when all 7 trap doors were opened ("หลบคำตอบหมด!") */
  pollMineTrapExhausted?: boolean;
  /** Game 1 Poll Mine: Winning team ID when Game 1 concludes */
  pollMineWinnerTeamIds?: TeamId[] | null;
  /** Game 1 Poll Mine: Latest immediate turn feedback banner */
  pollMineLastFeedback?: {
    teamId: TeamId;
    doorKey: string | null;
    isSafe: boolean;
    rank?: number;
    deltaCoins: number;
    deltaTorches: number;
    message: string;
    revived?: boolean;
    eliminated?: boolean;
  } | null;
  /** Unified Game 1 turn phase: PICKING -> AWAITING_NEXT_TURN -> QUESTION_REVEAL -> GAME1_SUMMARY */
  pollMineTurnPhase?: 'PICKING' | 'AWAITING_NEXT_TURN' | 'QUESTION_REVEAL' | 'GAME1_SUMMARY';
  /** Door key currently spotlighted in AWAITING_NEXT_TURN reveal */
  pollMineActiveRevealDoorKey?: string | null;
  /** True when the pick that triggered AWAITING_NEXT_TURN completes the question */
  pollMinePendingQuestionEnd?: boolean;
  /** Snapshot of team coins at start of question for round summary deltas */
  pollMineStartCoins?: Partial<Record<TeamId, number>>;
  /** Single source of truth for the latest turn's door reveal outcome (1.1, 1.2, 1.3) */
  pollMineLastTurnOutcome?: {
    teamId: TeamId;
    doorIndex: number;
    doorKey: string | null;
    isCorrect: boolean;
    coinDelta: number;
    torchDelta: number;
    revealedRank?: number;
    revived?: boolean;
    eliminated?: boolean;
    allTrapsTriggered?: boolean;
    /** The elf that stepped in on this turn */
    elfHelp?: ElfId;
    isTimeout?: boolean;
    isDouble?: boolean;
    /** The light in the crack has the wrong colour */
    isFalseLight?: boolean;
    /** Gangs that bet right on this door */
    betWinners?: TeamId[];
    timestamp: number;
  } | null;

  title: string;
  subtitle: string;
  questionText: string;
  choiceCount: number; // 4 to 12
  choices: ChoiceOption[];
  correctChoices: string[]; // Keys like ['A', 'C']
  trapChoices: string[];    // Keys that deduct coins/shields
  targetYear: number;       // For Mode B (THE CHRONO CRUSH)
  yearUnit?: YearUnit;      // 'AD' (ค.ศ.) or 'BE' (พ.ศ.)
  answerType?: ChronoAnswerType; // 'year' | 'year_diff' | 'quantity'
  unitLabel?: string;       // e.g., 'ปี', 'ร้อยล้านเครื่อง', 'สถานี', 'สาขา'
  yearMin?: number;         // Min bound for slider / board
  yearMax?: number;         // Max bound for slider / board
  /** 2.1 and 2.2: how far off a guess may be and still earn. Default 5. */
  nearMiss?: number;
  /** 2.1 and 2.2: past that, every this many units cost one more step. Default 1. */
  lossEvery?: number;
  /** Id of the round whose answer the GM wants without the joke on the big screen */
  cinemaSkipId?: string | null;
  chronoSubRound?: ChronoSubRound;
  chronoPhase?: Chrono22Phase;
  chronoTrapsPlaced?: Partial<Record<TeamId, Partial<Record<TeamId, number>>>>;
  chronoShields?: Partial<Record<TeamId, number>>;
  chronoQuotas?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Remaining shields in each team's inventory across the 3 questions */
  chronoShieldInventory?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Active shields deployed by each team in the current question */
  chronoShieldsActivated?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Turn order of teams spinning the 12-wedge wheel */
  chronoSpinOrder?: TeamId[];
  /** Game 2.2: Current team index in chronoSpinOrder (0..3) */
  chronoSpinIndex?: number;
  /** Game 2.2: Map of teams that have already spun the wheel -> their won wedge index (0..11) */
  chronoSpunWedges?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Anti-spoiler spin lifecycle status ('IDLE' | 'SPINNING' | 'SETTLED') */
  chronoSpinStatus?: ChronoSpinStatus;
  /** Game 2.2: Admin-gated active wheel spinner & explicit unlock flag */
  wheelActiveTeamId?: TeamId | null;
  wheelSpinUnlocked?: boolean;
  /** Game 2.2: Zero-spoiler event reveal gate (true only after /display finishes unveiling event) */
  chronoEventRevealedOnDisplay?: boolean;
  /** Game 2.2: Latest authoritative wheel spin result for /display animation */
  chronoLastSpin?: ChronoSpinResult | null;
  /** Game 2.2: Host-forced Gacha animation override ('AUTO' or null = Weighted RNG) */
  chronoForcedGachaEffect?: ChronoGachaEffectId | 'AUTO' | null;
  /** Game 2.2: Current Brutal Pre-Tactical Event active for this question */
  chronoActiveEvent?: ChronoBrutalEventId | null;
  /** Game 2.2: Brutal events already drawn in this Game 2.2 session */
  chronoUsedEvents?: ChronoBrutalEventId[];
  /** Game 2.2: Summary logs from the pre-tactical event & tactical reveal */
  chronoEventLogs?: string[];
  /** Game 2.2: True traps (e.g. reflected by MIRROR_CURSE) that bypass shields */
  chronoTrueTraps?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Structured Esports-style Tactical Kill Feed entries */
  chronoKillFeed?: ChronoKillFeedEntry[];
  /** Game 2.2: Pre-shield raw trap throws submitted per (fromTeamId, toTeamId) pair */
  chronoRawAttacks?: ChronoRawAttack[];
  /** Game 2.2: Brutal event effects triggered during Tactical Reveal (REFLECT | FINE | SHATTER) */
  chronoEventEffects?: ChronoTacticalEventEffect[];
  /** Game 2.2: Per-team tactical clash summary (rawIncomingTraps, shieldsActivated, effectiveShields, netTrapsReceived) */
  chronoTeamSummaries?: Record<string, ChronoTeamTacticalSummary>;
  /** Game 2.2: Host toggle to show/skip Tactical Kill Feed Reveal screen (default true) */
  chronoShowTacticalReveal?: boolean;
  /** Game 2.3: Host toggle for Offline Physical Musical Chairs display ('full_row' | 'anchors_only') */
  offlineChairMode?: 'full_row' | 'anchors_only';
  /** Legacy single-team seat map preserved for backwards compatibility */
  offlineChairAssignments?: Record<string, TeamId>;
  /** Unified multi-team & multi-chair occupancy map (`chairIndex 0..N-1 -> TeamId[]`) for Game 1.3 & Game 2.3 */
  chairAssignments?: Record<number, TeamId[]>;
  /** Tracks whether offline chair scores have been awarded for the current question */
  offlineChairsAwarded?: boolean;
  /** Game 2.3: gangs that the Host marked as not sitting anywhere */
  chairAbsent?: TeamId[];
  /** Game 2: what each gang paid for not answering this question */
  noAnswerFines?: Partial<Record<TeamId, number>>;
  /** Host-only snapshot of last awarded offline chair deltas per team so "แก้เก้าอี้" recalculates without double-awarding */
  offlineChairsAwardedDelta?: Partial<Record<TeamId, number>>;
  /** Game 2.2: Non-repeating gacha animations already used in the current Game 2.2 round */
  chronoUsedAnimations?: ChronoGachaEffectId[];
  /** Game 2.2: Host-configurable wheel spin speed ('fast' | 'normal' | 'suspense') */
  chronoSpinSpeed?: ChronoSpinSpeed;
  /** Game 2.2: Tracks whether the Host has paused for a door zoom reveal in Game 1 */
  doorZoomPaused?: boolean;
  /** Question-First Reveal Flow: true when Host has revealed the question on /display & /play before starting timer */
  questionPreviewOpen?: boolean;
  /** Game 2.3 (Chrono Musical Chairs): true once Admin reveals the 10 chair year choices after Question-Only */
  game23ChoicesRevealed?: boolean;
  /** Global non-destructive intermission screen across /display and /play */
  isIntermission?: boolean;
  /** Game 2.2: Tracks whether the Rules/Demo modal is open and blocking wheel spins */
  isDemoOpen?: boolean;
  /** Game 2.2: Timestamp/nonce when the current Brutal Event was drawn (triggers 3x3 Roulette animation on /display) */
  chronoEventDrawnAt?: number;
  /** Game 2.2: Set while the event reel spins freely, until the Host stops it */
  chronoEventSpinStartedAt?: number | null;
  /** Game 2.2: How long the reel takes to land after `chronoEventDrawnAt` */
  chronoEventSettleMs?: number;
  chronoFastFingerClaims?: Record<string, TeamId>;
  toyFactory?: ToyFactoryState;
  lastMan?: LastManStandingState;
  /** Sequential Finale reveal step (0 = suspense lineup, 1 = #4 WASTED, 2 = #3 WASTED, 3 = #2 WASTED, 4 = #1 CHAMPION) */
  finaleRevealStep?: number;
  /** Post-Registration Intro Sequence: Slide 1 ('MANSION') -> Slide 2 Single Game Hub ('HALL') */
  introStep?: 'AUCTION' | 'MANSION' | 'HALL';
  /** How many times each gang has knocked on the mansion's front door */
  doorKnocks?: Partial<Record<TeamId, number>>;
  /** The gangs that asked their elf for help with this door, question or sorting round before it counts */
  elfArmed?: Partial<Record<TeamId, ElfPowerId>>;
  /** The page with every team's elf power for this game is up */
  elfIntro?: boolean;
  /** When the big screen began to tell the result that is on it now. */
  showStart?: { key: string; at: number } | null;
  /** What an elf whispers to its own team; `removedKey` is a choice it crossed out */
  elfHint?: { teamId: TeamId; text: string; removedKey?: string } | null;
  yearPenaltyPerDiff: number; // Coins lost per 1 year off (e.g. 50 or 150)
  yearFastestBonus: number;   // Bonus coins for closest/fastest
  activeTeamId?: TeamId;      // For Quixort live action team on stage
  quixortRule?: string;       // e.g. "เรียงจากเกิดก่อน -> เกิดหลัง"
  quixortItems?: string[];    // Items to sort
  uniqueRule?: 'LOWEST' | 'HIGHEST'; // For Mode D Unique Number 1-10
  wagerMultiplier?: number;   // e.g. 2x payout on win
  rewardCoins: number;        // Default reward for correct choice
  penaltyCoins: number;       // Default penalty for wrong choice
  durationSeconds: number;
  timerStartedAt: number | null;
  timerEndAt: number | null;
  timerRemainingMs: number | null; // Used when paused or locked
  isTimerRunning?: boolean;
  /** Paid extra time: opened when a question's clock runs out, used by at most one team */
  extraTime?: ExtraTimeState;
  status: RoundStatus;
  rewardsApplied: boolean;
  briefingOpen?: boolean; // Controls whether Rules & Demo modal is visible before round start
}

export interface ExtraTimeState {
  /** The question this belongs to, so it never carries over to the next one */
  questionKey: string;
  openedAt: number;
  /** The team that bought the time; null while it is still for sale */
  teamId: TeamId | null;
  /** Paid for by Elf Rain */
  isFree?: boolean;
}

export interface TeamSubmission {
  teamId: TeamId;
  value: string | number;
  secondaryValue?: string; // e.g. 'PASS'|'FAIL' for Quixort, 'SAFE'|'FAIL' for Sub2 Side Bet, or Rank #8 door key for Sub3
  submittedAt: number;
  elapsedMs: number;
  locked: boolean;
  isAutoTimeout?: boolean;
}

export interface BuzzerEntry {
  teamId: TeamId;
  pressedAt: number;
  deltaMs: number;           // ms after #1 team
  elapsedFromStartMs: number;
  rank: number;              // 1, 2, 3, 4
}

export interface CoinTransaction {
  id: string;
  timestamp: number;
  teamId: TeamId | 'ALL';
  delta: number;
  reason: string;
  prevBalances: Record<TeamId, number>;
  prevShields?: Record<TeamId, number>;
}

/** A YouTube video and the second it starts at. */
export interface MusicVideo {
  id: string;
  start: number;
}

export interface QuestionPreset {
  id: string;
  gameStage: GameStage;
  inputMode: InputMode;
  modeDSubType?: ModeDSubType;
  eightDoorsSubRound?: EightDoorsSubRound;
  title: string;
  subtitle: string;
  questionText: string;
  choiceCount?: number;
  choices?: ChoiceOption[];
  correctChoices?: string[];
  trapChoices?: string[];
  targetYear?: number;
  yearUnit?: YearUnit;
  answerType?: ChronoAnswerType;
  unitLabel?: string;
  yearMin?: number;
  yearMax?: number;
  nearMiss?: number;
  lossEvery?: number;
  chronoSubRound?: ChronoSubRound;
  yearPenaltyPerDiff?: number;
  yearFastestBonus?: number;
  activeTeamId?: TeamId;
  quixortRule?: string;
  quixortItems?: string[];
  uniqueRule?: 'LOWEST' | 'HIGHEST';
  safeRankMin?: number;
  safeRankMax?: number;
  rewardCoins?: number;
  penaltyCoins?: number;
  durationSeconds: number;
}

export type DisplayMode = 'tv' | 'projector';

export type DisplayZoomMode = 'auto' | '1x' | '1.25x' | '1.5x' | '2x';

export type GameMode = 'live' | 'demo';

export interface SecurityWarningEntry {
  id: string;
  timestamp: number;
  teamId: TeamId;
  actionType: PlayerActionType;
  reason: string;
}

export type SoundboardSfxType =
  | 'DRUMROLL'
  | 'FANFARE'
  | 'KRAMPUS_LAUGH'
  | 'FAIL_HORN'
  | 'TIMEOUT_GONG';

export interface SoundboardCue {
  id: string;
  sfx: SoundboardSfxType;
  timestamp: number;
}

export interface HostCheckpoint {
  id: string;
  label: string;
  timestamp: number;
  stateSnapshot: KrampusGameState;
}

export interface KrampusGameState {
  version: number;
  stateVersion: number;
  updatedAt: number;
  serverTimestamp: number;
  roomCode: string;
  roomLocked?: boolean;
  clearedStages?: GameStage[];
  soundEnabled: boolean;
  /** Controls Main BGM on /display independently from SFX (soundEnabled) */
  bgmEnabled?: boolean;
  displayMode?: DisplayMode;
  /** Manual 4K /display zoom override ('auto' | '1x' | '1.25x' | '1.5x' | '2x') */
  displayZoom?: DisplayZoomMode;
  /** Active event question bank mode: 'live' (actual party) vs 'demo' (rehearsal/technical check) */
  gameMode?: GameMode;
  /** Locks Sub-GM profile/roster editing on /play once Game 1 starts */
  isProfileLocked?: boolean;
  /** Active 3-slide Story & Overall Rules tutorial index (0 | 1 | 2 | null) */
  storySlideIndex?: number | null;
  /** Configurable prefilled rosters per team */
  defaultRosters?: Record<TeamId, string[]>;
  /** Monotonic roster sync version bumped whenever Host/Sub-GM edits members */
  rosterVersion?: number;
  showLeaderboardOverlay: boolean;
  /** Phase to return to when Host closes a mid-game Leaderboard overlay */
  leaderboardReturnPhase?: GameStage | null;
  /** True when Leaderboard was opened by finishing a game stage (Close routes to WORLD_MAP / Staircase Hub) */
  isEndOfGameLeaderboard?: boolean;
  showQrOverlay?: boolean;
  /** Optional full-screen clue/answer image overlay URL shown on /display */
  imageOverlayUrl?: string | null;
  /** Optional title/caption for the full-screen image overlay on /display */
  imageOverlayCaption?: string | null;
  /** The GM's own music for the question that is up, instead of the game's */
  musicVideo?: MusicVideo | null;
  /** Ephemeral soundboard cue triggered by Host from /admin so /display plays it once */
  soundboardCue?: SoundboardCue | null;
  krampusAlertMessage: string | null;
  /** What the GM gave or took by hand just now, for a small animation on every screen */
  gmNote?: GmNote | null;
  /** The stop on Krampus's map that the gangs were at last, whether its game was finished or not */
  mapStop?: number;
  teams: Record<TeamId, Team>;
  /** Elf auction before the castle; its sales decide what each team starts Game 1 with. */
  elfAuction?: ElfAuctionState | null;
  round: RoundConfig;
  submissions: Partial<Record<TeamId, TeamSubmission>>;
  buzzerQueue: BuzzerEntry[];
  transactions: CoinTransaction[];
  presets: QuestionPreset[];
  toyFactoryDatasets?: ToyFactoryDataset[];
  lastManPart1Questions?: LastManPart1Question[];
  lastManPart2Questions?: LastManPart2Question[];
  processedActionIds?: string[];
  /** Host-only per-team 6-char session tokens to prevent URL team spoofing (never broadcast in STATE_SYNC) */
  teamSessionTokens?: Record<TeamId, string>;
  /** Fingerprints of the tokens, sent to everybody, so that a phone can tell whether its token still works. */
  teamSeals?: string;
  /** Host switch for token checks. Tokens are kept while it is off, so scanned QR codes stay valid. Unset = on. */
  teamTokenLockEnabled?: boolean;
  /** Host-only security warning log for rejected/invalid token actions */
  securityWarnings?: SecurityWarningEntry[];
}

// ==========================================
// Pure Functional Architecture Foundation (Lobby, Game 1 Doors, Game 2 Chrono)
// ==========================================

export type GamePhase = 'LOBBY' | 'GAME1_DOORS' | 'GAME2_CHRONO';

export interface TeamState {
  id: string;
  name: string;
  coins: number;        // Starts at 2,000 Holy Coins (฿)
  shields: number;      // Starts at 3 Nice Shields (🛡️)
  hearts: number;       // Starts at 4 Hearts (❤️)
  isRegistered: boolean;
  trapQuota?: number;   // Game 2 trap quota based on wealth ranking (3, 2, 1, 0)
}

export interface GameState {
  currentPhase: GamePhase;
  teams: Record<string, TeamState>;
  trapQuotas?: Record<string, number>;
  stateVersion?: number;
  updatedAt?: number;
}

// ==========================================
// Host-Authoritative Realtime Sync Protocol
// ==========================================

/** What a door turns out to be, as bet on in game 1. */
export type DoorBet = 'SAFE' | 'TRAP';

/** What the GM can give and take by hand. */
export type GmThing = 'MONEY' | 'TORCH' | 'TRAP' | 'SHIELD' | 'HEART' | 'STEP';
export interface GmChange {
  teamId: TeamId;
  thing: GmThing;
  delta: number;
}
export interface GmNote {
  at: number;
  changes: GmChange[];
}

export type ClientRole = 'HOST' | 'DISPLAY' | 'PLAYER' | 'HOME';

export type PlayerActionType =
  | 'STAIRS_RUN'
  | 'STAIRS_BRIBE'
  | 'STAIRS_HAUNT'
  | 'STAIRS_PULL'
  | 'REGISTER_TEAM'
  | 'SUBMIT_ANSWER'
  | 'CLEAR_TEAM_SUBMISSION'
  | 'PRESS_BUZZER'
  | 'BAILOUT_SHIELD'
  | 'SNAKE_PICK'
  | 'POLL_MINE_PICK'
  | 'DOOR_BET'
  | 'DOOR_CURSE'
  | 'SPIN_WHEEL'
  | 'SETTLE_WHEEL_SPIN'
  | 'PLACE_CHRONO_TRAPS'
  | 'CLAIM_CHRONO_YEAR'
  | 'SELECT_TOY_DATASET'
  | 'TOY_BLACKOUT'
  | 'TOY_SABOTEUR_SORT'
  | 'LMS_SOUL_SACRIFICE'
  | 'LMS_MISERY_PULL'
  | 'LMS_BUY_ITEM'
  | 'LMS_MINIGAME_ACTION'
  | 'LMS_USE_JETPACK'
  | 'BUY_EXTRA_TIME'
  | 'USE_ELF'
  | 'KNOCK_MANSION_DOOR'
  | 'PLAYER_HEARTBEAT';

export interface PlayerActionEvent {
  type: PlayerActionType;
  teamId: TeamId;
  payload: Record<string, unknown>;
  clientTimestamp: number;
  actionId: string;
  roundId?: string;
  /** Per-team 6-character session token required when Host token enforcement is active */
  teamToken?: string;
}

export interface PendingPlayerAction extends PlayerActionEvent {
  attempts: number;
  createdAt: number;
  lastSentAt: number;
}


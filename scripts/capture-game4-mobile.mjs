import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'screen-references', '04-game4-last-man-standing');
const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowserExecutable() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge executable found on system.');
}

function clone(obj) {
  return structuredClone(obj);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const vite = await createServer({
    root: ROOT,
    server: { port: PORT, strictPort: true, host: '127.0.0.1' },
    logLevel: 'silent',
  });
  await vite.listen();

  const browser = await chromium.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const initialData = await vite.ssrLoadModule('/src/data/initialData.ts');
    const game4 = await vite.ssrLoadModule('/src/logic/game4.ts');
    const amidakuji = await vite.ssrLoadModule('/src/logic/amidakuji.ts');

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const hostPage = await context.newPage();
    await hostPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await hostPage.evaluate(() => {
      localStorage.setItem('krampus_selected_team', 'team1');
      localStorage.setItem('krampus_team_token_team1', 'ref-token-1');
    });

    const playPage = await context.newPage();
    await playPage.setViewportSize({ width: 390, height: 844 });
    await playPage.goto(`${BASE_URL}/play?team=team1&token=ref-token-1`, { waitUntil: 'networkidle' });

    let versionCounter = 10;
    async function pushState(state) {
      versionCounter += 1;
      const stamped = {
        ...clone(state),
        stateVersion: versionCounter,
        updatedAt: Date.now(),
      };
      await hostPage.evaluate((st) => {
        localStorage.setItem('krampus_eve_state_v2', JSON.stringify(st));
        if (!window.__krampusBc) {
          window.__krampusBc = new BroadcastChannel('krampus_eve_sync');
        }
        window.__krampusBc.postMessage({ type: 'STATE_SYNC', state: st, serverNow: Date.now() });
      }, stamped);
      await playPage.waitForTimeout(300);
    }

    const cdp = await playPage.context().newCDPSession(playPage);
    const captured = [];

    async function snapFullPhone(filename) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await playPage.waitForTimeout(100);
      const fullHeight = await playPage.evaluate(() => {
        let maxH = Math.max(844, document.body?.scrollHeight || 0, document.documentElement?.scrollHeight || 0);
        const nodes = document.querySelectorAll('main, div, section');
        for (const el of nodes) {
          const style = window.getComputedStyle(el);
          if (
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight + 4
          ) {
            const extra = el.scrollHeight - el.clientHeight;
            maxH = Math.max(maxH, 844 + extra + 40);
          }
        }
        return Math.min(2200, Math.ceil(maxH));
      });
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: fullHeight,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await playPage.waitForTimeout(160);

      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
      });
      const filePath = path.join(OUT_DIR, filename);
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      captured.push(`${filename} (390x${fullHeight})`);
      console.log(`Captured ${filename} (390x${fullHeight})`);
    }

    // Build base registered state
    const baseState = clone(initialData.INITIAL_GAME_STATE);
    baseState.teamSessionTokens = {
      team1: 'ref-token-1',
      team2: 'ref-token-2',
      team3: 'ref-token-3',
      team4: 'ref-token-4',
    };
    ['team1', 'team2', 'team3', 'team4'].forEach((tid, idx) => {
      baseState.teams[tid].isRegistered = true;
      baseState.teams[tid].sessionToken = `ref-token-${idx + 1}`;
      baseState.teams[tid].name = `ทีมทดสอบ ${idx + 1}`;
      baseState.teams[tid].coins = [1400, 1200, 950, 700][idx];
    });

    let g4 = clone(baseState);
    g4.round.gameStage = 'TRIVIA_MURDER';
    g4.round.status = 'ACTIVE';
    g4.round.questionPreviewOpen = true;
    g4.round.briefingOpen = false;
    g4.round.lastMan = initialData.createInitialLastManState(g4.teams);
    g4.round.lastMan.phase = 'PART1_TRIVIA';
    const g4q1 = initialData.DEFAULT_LAST_MAN_PART1_QUESTIONS[0];
    g4.round.questionText = g4q1.questionText;
    g4.round.choices = g4q1.choices;
    g4.round.choiceCount = g4q1.choices.length;
    g4.round.correctChoices = [g4q1.correctKey];
    g4.round.timerEndAt = Date.now() + 45000;
    g4.round.isTimerRunning = true;

    // 1. Krampus Twist
    const g4Twist = clone(g4);
    g4Twist.round.lastMan.phase = 'KRAMPUS_TWIST';
    await pushState(g4Twist);
    await snapFullPhone('00b-play-krampus-twist-mobile.png');

    // 2. Part 1 Trivia Step 1 (Prompt Only — Choices hidden)
    const g4Prompt = clone(g4);
    g4Prompt.round.status = 'IDLE';
    g4Prompt.round.isTimerRunning = false;
    g4Prompt.round.timerEndAt = null;
    await pushState(g4Prompt);
    await snapFullPhone('02a-play-part1-trivia-prompt-mobile.png');

    // 3. Part 1 Trivia Step 2 (Choices Active)
    await pushState(g4);
    await snapFullPhone('02b-play-part1-trivia-mobile.png');

    // 4. Part 1 Trivia Locked In
    const g4Locked = clone(g4);
    g4Locked.submissions.team1 = { teamId: 'team1', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 2500, locked: true };
    await pushState(g4Locked);
    await snapFullPhone('02c-play-part1-trivia-locked-mobile.png');

    // 5. Part 1 Trivia Expired
    const g4Expired = clone(g4);
    g4Expired.round.timerEndAt = Date.now() - 1000;
    await pushState(g4Expired);
    await snapFullPhone('02d-play-part1-trivia-expired-mobile.png');

    // 6. Part 1 Trivia Reveal (Safe & KF)
    g4.submissions = {
      team1: { teamId: 'team1', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 2500, locked: true },
      team2: { teamId: 'team2', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 3200, locked: true },
      team3: { teamId: 'team3', value: g4q1.correctKey === 'A' ? 'B' : 'A', submittedAt: Date.now(), elapsedMs: 4100, locked: true },
      team4: { teamId: 'team4', value: g4q1.correctKey === 'A' ? 'C' : 'A', submittedAt: Date.now(), elapsedMs: 4800, locked: true },
    };
    g4 = game4.applyGame4Part1TriviaReveal(g4, g4q1, Date.now());
    await pushState(g4);
    await snapFullPhone('03b-play-part1-reveal-safe-mobile.png');

    const g4RevKf = clone(g4);
    g4RevKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(g4RevKf);
    await snapFullPhone('03c-play-part1-reveal-kf-mobile.png');

    const makeMinigameState = (mgId) => {
      const s = clone(g4);
      s.round.status = 'ACTIVE';
      s.round.timerEndAt = Date.now() + 28000;
      s.round.isTimerRunning = true;
      s.round.lastMan.phase = 'PART1_MINIGAME';
      s.round.lastMan.activeMinigame = mgId;
      s.round.lastMan.teamStates.team3.inKillingFloor = true;
      s.round.lastMan.teamStates.team4.inKillingFloor = true;
      if (mgId === 'AMIDAKUJI') {
        const am = amidakuji.generateAmidakujiState();
        s.round.lastMan.amidakuji = {
          ...am,
          lanePicks: { team3: 2, team4: 5 },
          teamRungs: {},
        };
      }
      if (mgId === 'DEATH_DICE') {
        s.round.lastMan.krampusRolled = false;
        s.round.lastMan.teamDiceRolls = { team3: 5 };
      }
      if (mgId === 'POISONED_WINE') {
        s.round.lastMan.poisonedChalices = [2, 4];
        s.round.lastMan.chalicePicks = { team3: 1 };
      }
      if (mgId === 'DARE_VOTE') {
        s.round.lastMan.teamStates.team4.inKillingFloor = false;
        s.round.lastMan.dareVotes = { team2: 'EXECUTE' };
      }
      if (mgId === 'SPLIT_OR_STEAL') {
        s.round.lastMan.splitStealPicks = { team3: 'SPLIT' };
      }
      return s;
    };

    // 7. Death Dice (Spectator & KF)
    await pushState(makeMinigameState('DEATH_DICE'));
    await snapFullPhone('04b-play-death-dice-spectator-mobile.png');

    const ddKf = makeMinigameState('DEATH_DICE');
    ddKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    ddKf.round.lastMan.teamDiceRolls.team1 = 5;
    await pushState(ddKf);
    await snapFullPhone('04c-play-death-dice-kf-mobile.png');

    // 8. Poisoned Wine (Spectator & KF)
    await pushState(makeMinigameState('POISONED_WINE'));
    await snapFullPhone('05c-play-poisoned-wine-spectator-mobile.png');

    const pwKf = makeMinigameState('POISONED_WINE');
    pwKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(pwKf);
    await snapFullPhone('05b-play-poisoned-wine-kf-mobile.png');

    // 9. Amidakuji (Spectator 15-slot mystery board & KF lane pick)
    await pushState(makeMinigameState('AMIDAKUJI'));
    await snapFullPhone('06c-play-amidakuji-spectator-mobile.png');

    const amKf = makeMinigameState('AMIDAKUJI');
    amKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(amKf);
    await snapFullPhone('06b-play-amidakuji-kf-mobile.png');

    // 10. Dare Vote (Spectator & KF)
    await pushState(makeMinigameState('DARE_VOTE'));
    await snapFullPhone('07b-play-dare-vote-spectator-mobile.png');

    const dvKf = makeMinigameState('DARE_VOTE');
    dvKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(dvKf);
    await snapFullPhone('07c-play-dare-vote-kf-mobile.png');

    // 11. Split or Steal (Spectator, KF, Reveal)
    await pushState(makeMinigameState('SPLIT_OR_STEAL'));
    await snapFullPhone('08b-play-split-steal-predict-mobile.png');

    const ssKf = makeMinigameState('SPLIT_OR_STEAL');
    ssKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(ssKf);
    await snapFullPhone('08d-play-split-steal-kf-mobile.png');

    const ssRev = game4.resolveGame4Minigame(makeMinigameState('SPLIT_OR_STEAL'), Date.now());
    await pushState(ssRev);
    await snapFullPhone('08e-play-minigame-reveal-mobile.png');

    // 12. Part 2 (Living, Ghost, Locked, Reveal, Champion)
    const g4p2Q = initialData.DEFAULT_LAST_MAN_PART2_QUESTIONS[0];
    let g4p2 = game4.startGame4Part2Escape(g4, g4p2Q, Date.now(), () => 0);
    g4p2.round.lastMan.teamStates.team1 = { hearts: 2, isGhost: false, inKillingFloor: false, step: 11, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team2 = { hearts: 1, isGhost: false, inKillingFloor: false, step: 8, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team3 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 9, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team4 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 3, isDarkFogged: true };
    g4p2.round.lastMan.krampusStep = 4;
    g4p2.round.timerEndAt = Date.now() + 38000;
    g4p2.round.isTimerRunning = true;
    g4p2.round.status = 'ACTIVE';

    await pushState(g4p2);
    await snapFullPhone('11-play-part2-mobile.png');

    const g4p2Ghost = clone(g4p2);
    g4p2Ghost.round.lastMan.teamStates.team1 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 9, isDarkFogged: false };
    await pushState(g4p2Ghost);
    await snapFullPhone('11b-play-part2-ghost-mobile.png');

    const g4p2Locked = clone(g4p2);
    g4p2Locked.submissions.team1 = { teamId: 'team1', value: '1', submittedAt: Date.now(), elapsedMs: 3120, locked: true };
    await pushState(g4p2Locked);
    await snapFullPhone('11c-play-part2-locked-mobile.png');

    const stmts = game4.getPart2Statements(g4p2Q);
    const trueIdx = stmts.map((s, i) => (s.isTrue ? i : -1)).filter((i) => i >= 0);
    g4p2.submissions = {
      team1: { teamId: 'team1', value: trueIdx.filter((i) => i !== 0).join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 3120, locked: true },
      team2: { teamId: 'team2', value: trueIdx.filter((i) => i !== 0).join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 4450, locked: true },
      team3: { teamId: 'team3', value: trueIdx.join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 2800, locked: true },
    };
    g4p2 = game4.resolveGame4Part2Round(g4p2, g4p2Q, Date.now(), () => 0);
    await pushState(g4p2);
    await snapFullPhone('12b-play-part2-reveal-mobile.png');

    const g4Champ = clone(g4p2);
    g4Champ.round.lastMan.phase = 'CHAMPION';
    g4Champ.round.lastMan.winnerTeamId = 'team1';
    g4Champ.round.lastMan.teamStates.team1.step = 25;
    await pushState(g4Champ);
    await snapFullPhone('13b-play-champion-mobile.png');

    console.log(`\nCaptured ${captured.length} full-height Game 4 mobile screenshots.`);
  } finally {
    await browser.close();
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

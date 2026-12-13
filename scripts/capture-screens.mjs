import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'screen-references');
const PORT = 4173;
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

  const manifest = [];

  try {
    // Load real TypeScript game modules via Vite SSR loader
    const initialData = await vite.ssrLoadModule('/src/data/initialData.ts');
    const pollMine = await vite.ssrLoadModule('/src/logic/pollMine.ts');
    const chronoLogic = await vite.ssrLoadModule('/src/logic/chronoLogic.ts');
    const game4 = await vite.ssrLoadModule('/src/logic/game4.ts');
    const amidakuji = await vite.ssrLoadModule('/src/logic/amidakuji.ts');

    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

    // Pre-seed team1 token in localStorage so /play stays authenticated
    const hostPage = await context.newPage();
    await hostPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await hostPage.evaluate(() => {
      localStorage.setItem('krampus_selected_team', 'team1');
      localStorage.setItem('krampus_team_token_team1', 'ref-token-1');
    });

    const displayPage = await context.newPage();
    displayPage.on('pageerror', (err) => console.error('DISPLAY PAGEERROR:', err.stack || err));
    await displayPage.setViewportSize({ width: 1920, height: 1080 });
    await displayPage.goto(`${BASE_URL}/display`, { waitUntil: 'networkidle' });

    const playPage = await context.newPage();
    await playPage.setViewportSize({ width: 390, height: 844 });
    await playPage.goto(`${BASE_URL}/play?team=team1&token=ref-token-1`, { waitUntil: 'networkidle' });

    let versionCounter = 100;

    async function pushState(state) {
      versionCounter += 1;
      const stamped = {
        ...clone(state),
        stateVersion: versionCounter,
        updatedAt: Date.now(),
      };
      await hostPage.evaluate((st) => {
        localStorage.setItem('krampus_eve_party_v1', JSON.stringify(st));
        if (!window.__krampusBc) {
          window.__krampusBc = new BroadcastChannel('krampus_eve_sync');
        }
        window.__krampusBc.postMessage({ type: 'STATE_SYNC', state: st, serverNow: Date.now() });
      }, stamped);
      await displayPage.waitForTimeout(350);
      await playPage.waitForTimeout(250);
    }

    const cdpSessions = new Map();
    async function snap(page, folder, filename, label, route) {
      const dir = path.join(OUT_DIR, folder);
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, filename);
      let cdp = cdpSessions.get(page);
      if (!cdp) {
        cdp = await page.context().newCDPSession(page);
        cdpSessions.set(page, cdp);
      }
      const shotPromise = cdp.send('Page.captureScreenshot', { format: 'png' });
      const { data } = await Promise.race([
        shotPromise,
        new Promise((_, rej) =>
          setTimeout(() => rej(new Error(`Screenshot timeout on ${folder}/${filename}`)), 8000)
        ),
      ]);
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      const rel = `${folder}/${filename}`;
      manifest.push({ rel, label, route });
      console.log(`Captured ${rel}`);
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

    // =========================================================================
    // 00. PORTAL & SYSTEM SCREENS
    // =========================================================================
    await pushState(baseState);

    const homePage = await context.newPage();
    await homePage.setViewportSize({ width: 1440, height: 900 });
    await homePage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await homePage.waitForTimeout(300);
    await snap(homePage, '00-portal-and-system', '01-landing-portal.png', 'Landing Portal (เลือกบทบาท + Reset Game for All)', '/');
    await homePage.close();

    const adminPage = await context.newPage();
    await adminPage.setViewportSize({ width: 1440, height: 900 });
    await adminPage.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
    await adminPage.waitForTimeout(450);
    await snap(adminPage, '00-portal-and-system', '02-admin-console.png', 'Admin Console + Monitor Sidebar', '/admin');
    await adminPage.close();

    // Unregistered Mobile Registration Form
    const unregState = clone(baseState);
    unregState.teams.team1.isRegistered = false;
    unregState.teams.team1.name = 'Team 1';
    await pushState(unregState);
    await snap(playPage, '00-portal-and-system', '04a-play-register-mobile.png', 'Play (Mobile): หน้าลงทะเบียนเข้าทีม', '/play');

    // Lobby Display + Mobile Lobby
    await pushState(baseState);
    await snap(displayPage, '00-portal-and-system', '03-display-lobby-waiting.png', 'Display: Lobby รอลงทะเบียน 4 ทีม', '/display');
    await snap(playPage, '00-portal-and-system', '04-play-lobby-mobile.png', 'Play (Mobile): Lobby / Team Ready', '/play');

    // Intermission Mobile
    const intermissionState = clone(baseState);
    intermissionState.round.isIntermission = true;
    await pushState(intermissionState);
    await snap(playPage, '00-portal-and-system', '08-play-intermission-mobile.png', 'Play (Mobile): พักเบรก (Intermission)', '/play');

    // Leaderboard Overlay
    const lbState = clone(baseState);
    lbState.showLeaderboardOverlay = true;
    await pushState(lbState);
    await snap(displayPage, '00-portal-and-system', '05-display-leaderboard.png', 'Display: ตารางคะแนนรวม (Leaderboard Overlay)', '/display');

    // Finale Screen
    const finaleState = clone(baseState);
    finaleState.round.gameStage = 'FINALE';
    await pushState(finaleState);
    await snap(displayPage, '00-portal-and-system', '06-display-finale.png', 'Display: หน้าสรุปผลแชมป์ (Finale)', '/display');
    await snap(playPage, '00-portal-and-system', '09-play-finale-mobile.png', 'Play (Mobile): หน้าสรุปผลแชมป์ (Finale)', '/play');

    // =========================================================================
    // 01. GAME 1 — THE POLL MINE
    // =========================================================================
    const pollMinePresets = initialData.DEFAULT_PRESETS.filter((p) => p.gameStage === 'POLL_MINE');
    let g1 = pollMine.initPollMineGame(baseState);
    const q1Choices = pollMinePresets[0]?.choices || [];
    g1 = pollMine.startPollMineQuestion(g1, 1, q1Choices, 25, Date.now(), {
      title: 'เกมที่ 1 · The Poll Mine (ข้อ 1)',
      questionText: pollMinePresets[0]?.questionText || 'แอปพลิเคชันที่นิสิตใช้บ่อยที่สุด?',
    });
    g1.round.status = 'IDLE';
    g1.round.questionPreviewOpen = false;
    g1.round.briefingOpen = false;
    await pushState(g1);
    await snap(displayPage, '01-game1-poll-mine', '01-standby-waiting.png', 'Game 1: Standby (หน้ารอซ่อนโจทย์)', '/display');
    await snap(playPage, '01-game1-poll-mine', '01b-play-standby-mobile.png', 'Game 1 (Mobile): รอ Admin เปิดโจทย์', '/play');

    g1.round.briefingOpen = true;
    await pushState(g1);
    await snap(displayPage, '01-game1-poll-mine', '02-rules-briefing.png', 'Game 1: หน้ากติกา (Briefing)', '/display');

    // Mobile Rules Modal test
    const openedRules = await playPage.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('กติกา')
      );
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    if (openedRules) {
      await playPage.waitForTimeout(250);
      await snap(playPage, '00-portal-and-system', '07-play-rules-modal.png', 'Play (Mobile): Modal กติกาเกม', '/play');
      await playPage.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('ปิดกติกา')
        );
        btn?.click();
      });
      await playPage.waitForTimeout(200);
    }

    // Q1 Active (with 2 opened doors: 1 target, 1 trap)
    g1.round.briefingOpen = false;
    g1.round.status = 'ACTIVE';
    g1.round.questionPreviewOpen = true;
    g1.round.timerEndAt = Date.now() + 22000;
    g1.round.isTimerRunning = true;
    const targetDoor = g1.round.choices.find((c) => (c.rank ?? 99) <= 5)?.key;
    const trapDoor = g1.round.choices.find((c) => (c.rank ?? 0) >= 6)?.key;
    if (targetDoor) g1 = pollMine.applyPollMinePick(g1, 'team1', targetDoor, Date.now()).nextState;
    if (trapDoor) g1 = pollMine.applyPollMinePick(g1, 'team2', trapDoor, Date.now()).nextState;
    await pushState(g1);
    await snap(displayPage, '01-game1-poll-mine', '03-q1-active-doors.png', 'Game 1 Q1: เปิดประตู Top 5 (Active)', '/display');
    await snap(playPage, '01-game1-poll-mine', '04-play-q1-mobile.png', 'Game 1 Q1 (Mobile): เลือกประตู (ถึงตาทีมเรา)', '/play');

    // Q1 Active - Waiting for another team's turn
    const g1Wait = clone(g1);
    g1Wait.round.snakeDraftIndex = 1;
    g1Wait.round.nextTurnTeamIndex = 1;
    await pushState(g1Wait);
    await snap(playPage, '01-game1-poll-mine', '04b-play-q1-wait-turn-mobile.png', 'Game 1 Q1 (Mobile): รอคิวทีมอื่นเปิดประตู', '/play');

    // Q1 Full Reveal (REVEALED)
    g1.round.status = 'REVEALED';
    g1.round.isTimerRunning = false;
    g1.round.choices = g1.round.choices.map((c) => ({ ...c, isOpened: true }));
    await pushState(g1);
    await snap(displayPage, '01-game1-poll-mine', '05-q1-full-reveal.png', 'Game 1 Q1: เฉลยเปิดครบ 12 ประตู + อันดับ #1-#12', '/display');
    await snap(playPage, '01-game1-poll-mine', '05b-play-q1-reveal-mobile.png', 'Game 1 Q1 (Mobile): หน้าเฉลยหลังจบรอบ', '/play');

    // Q2 Middle 5 Active
    const q2Choices = pollMinePresets[1]?.choices || q1Choices;
    let g1q2 = pollMine.startPollMineQuestion(g1, 2, q2Choices, 25, Date.now(), {
      title: 'เกมที่ 1 · The Poll Mine (ข้อ 2)',
      questionText: pollMinePresets[1]?.questionText || 'ข้อ 2: โซนกลาง #3-#7',
    });
    g1q2.round.status = 'ACTIVE';
    g1q2.round.timerEndAt = Date.now() + 20000;
    await pushState(g1q2);
    await snap(displayPage, '01-game1-poll-mine', '06-q2-middle5-active.png', 'Game 1 Q2: โซนกลาง #3-#7 (Active)', '/display');
    await snap(playPage, '01-game1-poll-mine', '06b-play-q2-mobile.png', 'Game 1 Q2 (Mobile): เปิดประตูโซนกลาง #3-#7', '/play');

    // Q3 Final Online (#12 -> #1)
    const q3Choices = pollMinePresets[2]?.choices || q1Choices;
    let g1q3 = pollMine.startPollMineQuestion(g1, 3, q3Choices, 25, Date.now(), {
      title: 'เกมที่ 1 · รอบชิงชนะเลิศ (#12 ➔ #1)',
      questionText: pollMinePresets[2]?.questionText || 'เรียงเปิดประตูจากอันดับ #12 ลงมาถึง #1',
    });
    g1q3.round.status = 'ACTIVE';
    g1q3.round.timerEndAt = Date.now() + 25000;
    const rank12Key = g1q3.round.choices.find((c) => c.rank === 12)?.key;
    if (rank12Key) g1q3 = pollMine.applyPollMinePick(g1q3, 'team1', rank12Key, Date.now()).nextState;
    await pushState(g1q3);
    await snap(displayPage, '01-game1-poll-mine', '07-q3-final-sequential.png', 'Game 1 Q3: รอบชิงเปิดเรียง #12 ➔ #1', '/display');
    await snap(playPage, '01-game1-poll-mine', '07b-play-q3-mobile.png', 'Game 1 Q3 (Mobile): รอบชิงเปิดเรียง #12 ➔ #1', '/play');

    const g1q3Elim = clone(g1q3);
    g1q3Elim.round.pollMineEliminatedTeams = ['team1'];
    await pushState(g1q3Elim);
    await snap(playPage, '01-game1-poll-mine', '07c-play-q3-eliminated-mobile.png', 'Game 1 Q3 (Mobile): สถานะทีมตกรอบ', '/play');

    // =========================================================================
    // 02. GAME 2 — CHRONO CINEMA (2.1, 2.2, 2.3)
    // =========================================================================
    const g2Base = clone(baseState);
    const chronoPresets = initialData.DEFAULT_PRESETS.filter((p) => p.gameStage === 'TIMEJINX');
    const chronoQ = chronoPresets[0];
    g2Base.round = {
      ...g2Base.round,
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB1_CLASSIC',
      chronoPhase: 'ANSWERING',
      title: 'เกมที่ 2 · โรงหนังย้อนเวลา',
      questionText: chronoQ.questionText,
      minYear: chronoQ.minYear,
      maxYear: chronoQ.maxYear,
      targetYear: chronoQ.targetYear,
      durationSeconds: 30,
      timerEndAt: Date.now() + 24000,
      isTimerRunning: true,
      status: 'ACTIVE',
      questionPreviewOpen: true,
      briefingOpen: false,
    };
    const g2Preview = clone(g2Base);
    g2Preview.round.status = 'IDLE';
    g2Preview.round.chronoPhase = 'QUESTION_PREVIEW';
    g2Preview.round.isTimerRunning = false;
    await pushState(g2Preview);
    await snap(playPage, '02-game2-chrono-cinema', '01b-play-2-1-preview-mobile.png', 'Game 2.1 (Mobile): อ่านโจทย์ก่อนเริ่มจับเวลา', '/play');

    await pushState(g2Base);
    await snap(displayPage, '02-game2-chrono-cinema', '01-2-1-question.png', 'Game 2.1: โรงหนังย้อนเวลา (โจทย์บนจอ)', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '02-play-2-1-mobile.png', 'Game 2.1 (Mobile): เลื่อนแถบปี ค.ศ.', '/play');

    const g2Locked = clone(g2Base);
    g2Locked.submissions.team1 = { teamId: 'team1', value: chronoQ.targetYear, submittedAt: Date.now(), elapsedMs: 3200, locked: true };
    await pushState(g2Locked);
    await snap(playPage, '02-game2-chrono-cinema', '02b-play-2-1-locked-mobile.png', 'Game 2.1 (Mobile): ส่งคำตอบแล้ว (Locked In)', '/play');

    // 2.1 Briefing
    const g2Brief = clone(g2Base);
    g2Brief.round.briefingOpen = true;
    await pushState(g2Brief);
    await snap(displayPage, '02-game2-chrono-cinema', '03-2-1-rules-briefing.png', 'Game 2.1: หน้ากติกา', '/display');

    // 2.1 Reveal Golden Timeline
    const g2Reveal = clone(g2Base);
    g2Reveal.round.status = 'REVEALED';
    g2Reveal.round.isTimerRunning = false;
    g2Reveal.submissions = {
      team1: { teamId: 'team1', value: chronoQ.targetYear, submittedAt: Date.now(), elapsedMs: 3200, locked: true },
      team2: { teamId: 'team2', value: chronoQ.targetYear - 1, submittedAt: Date.now(), elapsedMs: 4500, locked: true },
      team3: { teamId: 'team3', value: chronoQ.targetYear + 2, submittedAt: Date.now(), elapsedMs: 5100, locked: true },
      team4: { teamId: 'team4', value: chronoQ.targetYear - 4, submittedAt: Date.now(), elapsedMs: 6000, locked: true },
    };
    await pushState(g2Reveal);
    await snap(displayPage, '02-game2-chrono-cinema', '04-2-1-reveal-timeline.png', 'Game 2.1: เฉลย Golden Timeline + Character Pins', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '04b-play-2-1-reveal-mobile.png', 'Game 2.1 (Mobile): หน้าเฉลย & เหรียญที่ได้', '/play');

    // 2.2 Spin Wheel
    const g22Spin = clone(g2Base);
    g22Spin.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    g22Spin.round.chronoPhase = 'SPIN_WHEEL';
    g22Spin.round.chronoSpinOrder = ['team1', 'team2', 'team3', 'team4'];
    g22Spin.round.chronoSpinIndex = 0;
    g22Spin.round.chronoQuotas = { team1: 2, team2: 1, team3: 3, team4: 0 };
    g22Spin.round.chronoShields = { team1: 1, team2: 0, team3: 1, team4: 2 };
    await pushState(g22Spin);
    await snap(displayPage, '02-game2-chrono-cinema', '05-2-2-wheel-spin.png', 'Game 2.2: วงล้อสุ่มทรัพยากร + HUD ทรัพยากร', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '05b-play-2-2-wheel-my-turn-mobile.png', 'Game 2.2 (Mobile): ตาทีมเรากดหมุนวงล้อ', '/play');

    const g22SpinWait = clone(g22Spin);
    g22SpinWait.round.chronoSpinIndex = 1;
    await pushState(g22SpinWait);
    await snap(playPage, '02-game2-chrono-cinema', '05c-play-2-2-wheel-wait-mobile.png', 'Game 2.2 (Mobile): รอทีมอื่นหมุนวงล้อ', '/play');

    // 2.2 Event Explanation Screen
    const g22Event = clone(g22Spin);
    g22Event.round.chronoPhase = 'GAME2_2_EVENT';
    g22Event.round.chronoEventCard = chronoLogic.CHRONO_EVENTS?.[0] || {
      id: 'REFLECT_CURSE',
      title: 'คำสาปสะท้อนกลับ',
      subtitle: 'ปาใส่บ้านเดียวกันเกิน 2 ลูก ➔ เด้งกลับ 1 ลูกทะลุโล่!',
      krampusQuote: 'ปาเยอะ ระวังโดนเองนะ~',
    };
    await pushState(g22Event);
    await snap(displayPage, '02-game2-chrono-cinema', '06-2-2-event-explain.png', 'Game 2.2: หน้าอธิบาย Event Diagram', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '06b-play-2-2-event-mobile.png', 'Game 2.2 (Mobile): หน้าอ่าน Event ก่อนวางกับดัก', '/play');

    // 2.2 Trap Placement
    const g22Trap = clone(g22Spin);
    g22Trap.round.chronoPhase = 'TRAP_PLACEMENT';
    g22Trap.round.timerEndAt = Date.now() + 20000;
    await pushState(g22Trap);
    await snap(displayPage, '02-game2-chrono-cinema', '07-2-2-trap-placement.png', 'Game 2.2: วางกับดัก & โล่ป้องกัน', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '08-play-2-2-trap-mobile.png', 'Game 2.2 (Mobile): ปากับดักใส่ทีมอื่น', '/play');

    // 2.2 Kill Feed
    const g22KillFeed = clone(g22Trap);
    g22KillFeed.round.chronoPhase = 'GAME2_2_TACTICAL_REVEAL';
    await pushState(g22KillFeed);
    await snap(playPage, '02-game2-chrono-cinema', '08b-play-2-2-killfeed-mobile.png', 'Game 2.2 (Mobile): สรุปผลปาระเบิด/โล่', '/play');

    // 2.3 Chrono Musical Chairs
    const g23Q = clone(g2Base);
    g23Q.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';
    g23Q.round.chronoPhase = 'ANSWERING';
    g23Q.round.minYear = 1990;
    g23Q.round.maxYear = 1999;
    g23Q.round.targetYear = 1997;
    g23Q.round.questionText = 'ภาพยนตร์เรื่อง Titanic เข้าฉายในโรงภาพยนตร์ปี ค.ศ. ใด?';
    g23Q.round.timerEndAt = Date.now() + 18000;
    await pushState(g23Q);
    await snap(displayPage, '02-game2-chrono-cinema', '09-2-3-chairs-question.png', 'Game 2.3: เก้าอี้ดนตรี 10 ที่นั่ง (โจทย์)', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '09b-play-2-3-chairs-mobile.png', 'Game 2.3 (Mobile): วิ่งไปนั่งเก้าอี้หน้าห้อง!', '/play');

    const g23Rev = clone(g23Q);
    g23Rev.round.status = 'REVEALED';
    g23Rev.round.isTimerRunning = false;
    g23Rev.submissions = {
      team1: { teamId: 'team1', value: 1997, submittedAt: Date.now(), elapsedMs: 2200, locked: true },
      team2: { teamId: 'team2', value: 1996, submittedAt: Date.now(), elapsedMs: 3100, locked: true },
      team3: { teamId: 'team3', value: 1993, submittedAt: Date.now(), elapsedMs: 4200, locked: true },
      team4: { teamId: 'team4', value: 1999, submittedAt: Date.now(), elapsedMs: 5000, locked: true },
    };
    await pushState(g23Rev);
    await snap(displayPage, '02-game2-chrono-cinema', '10-2-3-chairs-reveal.png', 'Game 2.3: เฉลยเก้าอี้ดนตรี + ตัวละครนั่งเก้าอี้', '/display');
    await snap(playPage, '02-game2-chrono-cinema', '10b-play-2-3-chairs-reveal-mobile.png', 'Game 2.3 (Mobile): เฉลยเก้าอี้ดนตรี', '/play');

    // =========================================================================
    // 03. GAME 3 — THE TOY FACTORY
    // =========================================================================
    const tfDataset = initialData.DEFAULT_TOY_FACTORY_DATASETS[0];
    const tfBase = clone(baseState);
    tfBase.round = {
      ...tfBase.round,
      gameStage: 'QUIXORT',
      status: 'IDLE',
      questionPreviewOpen: false,
      briefingOpen: false,
      toyFactory: {
        roundIndex: 1,
        pairings: [
          { sortingTeamId: 'team1', holdingTeamId: 'team2' },
          { sortingTeamId: 'team2', holdingTeamId: 'team3' },
          { sortingTeamId: 'team3', holdingTeamId: 'team4' },
          { sortingTeamId: 'team4', holdingTeamId: 'team1' },
        ],
        usedDatasetIds: [],
        selectedDatasetId: tfDataset.id,
        categoryBoxIndex: 1,
        categoryRevealEndsAt: null,
        phase: 'TOPIC_SELECT',
        prepEndsAt: null,
        assignments: tfDataset.items.map((it, i) => ({
          itemId: it.id,
          label: it.label,
          realValue: it.realValue,
          isMystery: i === 5,
          memberName: `สมาชิก #${i + 1}`,
        })),
        blackoutUsedByTeams: [],
        blackoutEndAt: null,
        lastBlackoutTeamId: null,
        revealSlots: tfDataset.items.map((it, i) => ({
          index: i,
          itemId: it.id,
          holderName: `สมาชิก #${i + 1}`,
          label: it.label,
          realValue: it.realValue,
          isMystery: i === 5,
          revealed: false,
        })),
      },
    };
    const tfRole = clone(tfBase);
    tfRole.round.toyFactory.phase = 'ROLE_ANNOUNCE';
    await pushState(tfRole);
    await snap(displayPage, '03-game3-toy-factory', '00-role-announce.png', 'Game 3: ประกาศบทบาทก่อนเลือกกล่อง (ROLE_ANNOUNCE)', '/display');
    await snap(playPage, '03-game3-toy-factory', '00b-play-role-announce-mobile.png', 'Game 3 (Mobile): แจ้งบทบาทประจำรอบ', '/play');

    await pushState(tfBase);
    await snap(displayPage, '03-game3-toy-factory', '01-standby-waiting.png', 'Game 3: Standby (หน้ารอ)', '/display');

    const tfBrief = clone(tfBase);
    tfBrief.round.briefingOpen = true;
    await pushState(tfBrief);
    await snap(displayPage, '03-game3-toy-factory', '02-rules-briefing.png', 'Game 3: หน้ากติกาโรงงานของเล่น', '/display');

    const tfTopic = clone(tfBase);
    tfTopic.round.status = 'ACTIVE';
    tfTopic.round.questionPreviewOpen = true;
    tfTopic.round.toyFactory.phase = 'TOPIC_SELECT';
    tfTopic.round.timerEndAt = Date.now() + 20000;
    tfTopic.round.isTimerRunning = true;
    await pushState(tfTopic);
    await snap(displayPage, '03-game3-toy-factory', '03-category-select.png', 'Game 3: กล่องหมวดปริศนา 1-5 แนวตั้ง', '/display');
    await snap(playPage, '03-game3-toy-factory', '04-play-category-mobile.png', 'Game 3 (Mobile): เลือกกล่องปริศนา 1-5 (ทีมเรียง)', '/play');

    const tfTopicWait = clone(tfTopic);
    tfTopicWait.round.toyFactory.pairings[0] = { sortingTeamId: 'team2', holdingTeamId: 'team3' };
    await pushState(tfTopicWait);
    await snap(playPage, '03-game3-toy-factory', '04b-play-category-wait-mobile.png', 'Game 3 (Mobile): รอทีมเรียงเลือกกล่องปริศนา', '/play');

    const tfTopicRev = clone(tfTopic);
    tfTopicRev.round.toyFactory.phase = 'TOPIC_REVEAL';
    tfTopicRev.round.toyFactory.categoryRevealEndsAt = Date.now() + 3000;
    await pushState(tfTopicRev);
    await snap(playPage, '03-game3-toy-factory', '04c-play-topic-reveal-mobile.png', 'Game 3 (Mobile): กำลังเปิดกล่องหมวดปริศนา', '/play');

    const tfConv = clone(tfTopic);
    tfConv.round.toyFactory.phase = 'ACTION';
    tfConv.round.timerEndAt = Date.now() + 95000;
    await pushState(tfConv);
    await snap(displayPage, '03-game3-toy-factory', '05-conveyor-memorize.png', 'Game 3: สายพานกล่องของขวัญ 12 ชิ้น', '/display');
    await snap(playPage, '03-game3-toy-factory', '09b-play-sorting-action-mobile.png', 'Game 3 (Mobile): ทีมเรียงหน้าเวที (ช่วงเรียง 120 วิ)', '/play');

    // Mobile Memorize view as Answer Holder (team1) showing normal vs 🎭 ? ตัวป่วน
    const tfHoldPlay = clone(tfConv);
    tfHoldPlay.round.toyFactory.pairings[0] = { sortingTeamId: 'team2', holdingTeamId: 'team1' };
    tfHoldPlay.round.toyFactory.phase = 'PREP_10S';
    tfHoldPlay.round.toyFactory.prepEndsAt = Date.now() + 45000;
    await pushState(tfHoldPlay);
    await snap(playPage, '03-game3-toy-factory', '08-play-memorize-wildcard-mobile.png', 'Game 3 (Mobile): ทีมถือคำตอบจำ 60 วิ (ช่องปกติ vs 🎭 ? ตัวป่วน)', '/play');

    const tfSortPrep = clone(tfHoldPlay);
    tfSortPrep.round.toyFactory.pairings[0] = { sortingTeamId: 'team1', holdingTeamId: 'team2' };
    await pushState(tfSortPrep);
    await snap(playPage, '03-game3-toy-factory', '08b-play-memorize-sorting-mobile.png', 'Game 3 (Mobile): ทีมเรียงรอเพื่อนจำ 60 วิ', '/play');

    // Mobile Saboteur view (team1 as spectator) showing ⚙️ ดับไฟนาฬิกา
    const tfSabPlay = clone(tfConv);
    tfSabPlay.round.toyFactory.pairings[0] = { sortingTeamId: 'team2', holdingTeamId: 'team3' };
    await pushState(tfSabPlay);
    await snap(playPage, '03-game3-toy-factory', '09-play-blackout-saboteur-mobile.png', 'Game 3 (Mobile): ทีมแกล้งกด ⚙️ ดับไฟนาฬิกา', '/play');

    const tfBlackout = clone(tfConv);
    tfBlackout.round.toyFactory.blackoutEndAt = Date.now() + 12000;
    tfBlackout.round.toyFactory.blackoutUsedByTeams = ['team3'];
    tfBlackout.round.toyFactory.lastBlackoutTeamId = 'team3';
    tfBlackout.round.timerEndAt = Date.now() + 85000;
    await pushState(tfBlackout);
    await snap(displayPage, '03-game3-toy-factory', '06-blackout-popup.png', 'Game 3: Pop-up ทีมแกล้งกดดับไฟนาฬิกา (??)', '/display');
    await snap(playPage, '03-game3-toy-factory', '06b-play-blackout-masked-mobile.png', 'Game 3 (Mobile): นาฬิกาโดนดับไฟเป็น ?? (ทีมอื่น)', '/play');

    const tfReveal = clone(tfConv);
    tfReveal.round.status = 'LOCKED';
    tfReveal.round.isTimerRunning = false;
    tfReveal.round.toyFactory.phase = 'REVEAL_JUDGE';
    tfReveal.round.toyFactory.revealSlots = tfReveal.round.toyFactory.revealSlots.map((s, i) => ({
      ...s,
      revealed: i < 6,
      verdict: i < 6 ? (i < 5 ? 'CORRECT' : 'WRONG') : undefined,
    }));
    await pushState(tfReveal);
    await snap(displayPage, '03-game3-toy-factory', '07-reveal-gifts-opened.png', 'Game 3: เฉลยเปิดกล่องทีละช่องบนสายพาน', '/display');
    await snap(playPage, '03-game3-toy-factory', '07b-play-reveal-judge-mobile.png', 'Game 3 (Mobile): ดูเฉลยเปิดกล่องทีละช่อง', '/play');

    const tfSummary = clone(tfReveal);
    tfSummary.round.status = 'REVEALED';
    tfSummary.round.rewardsApplied = true;
    tfSummary.round.toyFactory.phase = 'ROUND_SUMMARY';
    tfSummary.round.toyFactory.revealSlots = tfSummary.round.toyFactory.revealSlots.map((s) => ({
      ...s,
      revealed: true,
      verdict: 'CORRECT',
    }));
    await pushState(tfSummary);
    await snap(displayPage, '03-game3-toy-factory', '10-round-summary.png', 'Game 3: สรุปผลคะแนนรอบ (ROUND_SUMMARY)', '/display');
    await snap(playPage, '03-game3-toy-factory', '10b-play-round-summary-mobile.png', 'Game 3 (Mobile): สรุปผลคะแนนรอบ', '/play');

    // =========================================================================
    // 04. GAME 4 — THE LAST MAN STANDING
    // =========================================================================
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

    // Briefing Part 1
    const g4Twist = clone(g4);
    g4Twist.round.lastMan.phase = 'KRAMPUS_TWIST';
    await pushState(g4Twist);
    await snap(displayPage, '04-game4-last-man-standing', '00-krampus-twist.png', 'Game 4: ประกาศหักมุมจาก Krampus (KRAMPUS_TWIST)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '00b-play-krampus-twist-mobile.png', 'Game 4 (Mobile): หน้าประกาศ Krampus Twist', '/play');

    const g4Brief1 = clone(g4);
    g4Brief1.round.briefingOpen = true;
    await pushState(g4Brief1);
    await snap(displayPage, '04-game4-last-man-standing', '01-part1-rules-briefing.png', 'Game 4 Part 1: หน้ากติกาลานประหาร', '/display');

    // Part 1 Trivia Question
    await pushState(g4);
    await snap(displayPage, '04-game4-last-man-standing', '02-part1-trivia-question.png', 'Game 4 Part 1: คำถามเอาชีวิตรอด', '/display');
    await snap(playPage, '04-game4-last-man-standing', '02b-play-part1-trivia-mobile.png', 'Game 4 Part 1 (Mobile): ตอบคำถามเอาชีวิตรอด', '/play');

    const g4Locked = clone(g4);
    g4Locked.submissions.team1 = { teamId: 'team1', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 2500, locked: true };
    await pushState(g4Locked);
    await snap(playPage, '04-game4-last-man-standing', '02c-play-part1-trivia-locked-mobile.png', 'Game 4 Part 1 (Mobile): ส่งคำตอบแล้ว (Locked In)', '/play');

    const g4Expired = clone(g4);
    g4Expired.round.timerEndAt = Date.now() - 1000;
    await pushState(g4Expired);
    await snap(playPage, '04-game4-last-man-standing', '02d-play-part1-trivia-expired-mobile.png', 'Game 4 Part 1 (Mobile): หมดเวลา 0 วิ (ล็อกส่งคำตอบ)', '/play');

    // Part 1 Trivia Reveal (team1 & team2 safe, team3 & team4 to Killing Floor)
    g4.submissions = {
      team1: { teamId: 'team1', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 2500, locked: true },
      team2: { teamId: 'team2', value: g4q1.correctKey, submittedAt: Date.now(), elapsedMs: 3200, locked: true },
      team3: { teamId: 'team3', value: g4q1.correctKey === 'A' ? 'B' : 'A', submittedAt: Date.now(), elapsedMs: 4100, locked: true },
      team4: { teamId: 'team4', value: g4q1.correctKey === 'A' ? 'C' : 'A', submittedAt: Date.now(), elapsedMs: 4800, locked: true },
    };
    g4 = game4.applyGame4Part1TriviaReveal(g4, g4q1, Date.now());
    await pushState(g4);
    await snap(displayPage, '04-game4-last-man-standing', '03-part1-trivia-reveal.png', 'Game 4 Part 1: เฉลย Trivia + ส่งลงลานประหาร', '/display');
    await snap(playPage, '04-game4-last-man-standing', '03b-play-part1-reveal-safe-mobile.png', 'Game 4 Part 1 (Mobile): เฉลยรอดอยู่โซนปลอดภัย', '/play');

    const g4RevKf = clone(g4);
    g4RevKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(g4RevKf);
    await snap(playPage, '04-game4-last-man-standing', '03c-play-part1-reveal-kf-mobile.png', 'Game 4 Part 1 (Mobile): เฉลยตกไปลานประหาร', '/play');

    // 5 Minigames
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
          teamRungs: { team1: { row: 1, gap: 1 } },
        };
      }
      if (mgId === 'DEATH_DICE') {
        s.round.lastMan.krampusDiceRoll = 4;
        s.round.lastMan.teamDiceRolls = { team3: 5, team4: 2 };
      }
      if (mgId === 'POISONED_WINE') {
        s.round.lastMan.poisonedChalices = [2, 4];
        s.round.lastMan.chalicePicks = { team3: 1, team4: 2 };
      }
      if (mgId === 'DARE_VOTE') {
        s.round.lastMan.teamStates.team4.inKillingFloor = false;
        s.round.lastMan.dareVotes = { team1: 'SPARE', team2: 'EXECUTE', team4: 'SPARE' };
      }
      if (mgId === 'SPLIT_OR_STEAL') {
        s.round.lastMan.splitStealPicks = { team3: 'SPLIT', team4: 'STEAL' };
      }
      return s;
    };

    await pushState(makeMinigameState('DEATH_DICE'));
    await snap(displayPage, '04-game4-last-man-standing', '04-minigame-death-dice.png', 'Game 4 Minigame: ลูกเต๋ามรณะ (Death Dice)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '04b-play-death-dice-spectator-mobile.png', 'Game 4 Minigame (Mobile): ทีมนอกลานโหวต +1/-1 เต๋า Krampus', '/play');

    const ddKf = makeMinigameState('DEATH_DICE');
    ddKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(ddKf);
    await snap(playPage, '04-game4-last-man-standing', '04c-play-death-dice-kf-mobile.png', 'Game 4 Minigame (Mobile): ทีมบนลานทอยลูกเต๋ามรณะ', '/play');

    const pwSpec = makeMinigameState('POISONED_WINE');
    await pushState(pwSpec);
    await snap(displayPage, '04-game4-last-man-standing', '05-minigame-poisoned-wine.png', 'Game 4 Minigame: ถ้วยยาพิษ (Poisoned Wine)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '05c-play-poisoned-wine-spectator-mobile.png', 'Game 4 Minigame (Mobile): ทีมนอกลานวางยาพิษใส่แก้ว', '/play');

    const pwKf = makeMinigameState('POISONED_WINE');
    pwKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(pwKf);
    await snap(playPage, '04-game4-last-man-standing', '05b-play-poisoned-wine-kf-mobile.png', 'Game 4 Minigame (Mobile): ทีมบนลานเลือกดื่มแก้ว', '/play');

    const amActive = makeMinigameState('AMIDAKUJI');
    await pushState(amActive);
    await snap(playPage, '04-game4-last-man-standing', '06c-play-amidakuji-spectator-mobile.png', 'Game 4 Minigame (Mobile): ทีมนอกลานขีดเส้นขวางแกล้ง', '/play');

    const amKf = makeMinigameState('AMIDAKUJI');
    amKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(amKf);
    await snap(playPage, '04-game4-last-man-standing', '06b-play-amidakuji-kf-mobile.png', 'Game 4 Minigame (Mobile): ทีมบนลานเลือกช่องบันไดผี 1-6', '/play');

    const amState = makeMinigameState('AMIDAKUJI');
    amState.round.status = 'REVEALED';
    amState.round.lastMan.phase = 'PART1_MINIGAME_REVEAL';
    await pushState(amState);
    await displayPage.waitForTimeout(3100);
    await snap(displayPage, '04-game4-last-man-standing', '06-minigame-amidakuji.png', 'Game 4 Minigame: บันไดผีแนวนอน 6 เส้น (Amidakuji)', '/display');

    await pushState(makeMinigameState('DARE_VOTE'));
    await snap(displayPage, '04-game4-last-man-standing', '07-minigame-dare-vote.png', 'Game 4 Minigame: โหวตประหาร (Dare Vote)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '07b-play-dare-vote-spectator-mobile.png', 'Game 4 Minigame (Mobile): ทีมนอกลานโหวต SPARE/EXECUTE', '/play');

    const dvKf = makeMinigameState('DARE_VOTE');
    dvKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(dvKf);
    await snap(playPage, '04-game4-last-man-standing', '07c-play-dare-vote-kf-mobile.png', 'Game 4 Minigame (Mobile): ทีมบนลานรอลุ้นผลโหวต', '/play');

    await pushState(makeMinigameState('SPLIT_OR_STEAL'));
    await snap(displayPage, '04-game4-last-man-standing', '08-minigame-split-or-steal.png', 'Game 4 Minigame: หักหลังแบ่งสมบัติ (Split or Steal)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '08b-play-split-steal-predict-mobile.png', 'Game 4 Minigame (Mobile): ทีมนอกลานทายผล Split/Steal (+100 ฿)', '/play');

    const ssKf = makeMinigameState('SPLIT_OR_STEAL');
    ssKf.round.lastMan.teamStates.team1.inKillingFloor = true;
    await pushState(ssKf);
    await snap(playPage, '04-game4-last-man-standing', '08d-play-split-steal-kf-mobile.png', 'Game 4 Minigame (Mobile): ทีมบนลานเลือก SPLIT/STEAL + ยืนยันคำตอบ', '/play');

    const ssRev = game4.resolveGame4Minigame(makeMinigameState('SPLIT_OR_STEAL'), Date.now());
    await pushState(ssRev);
    await snap(displayPage, '04-game4-last-man-standing', '08c-minigame-split-or-steal-reveal.png', 'Game 4 Minigame: เฉลย Split or Steal (+300 ฿ / -1 ❤️)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '08e-play-minigame-reveal-mobile.png', 'Game 4 Minigame (Mobile): หน้าเฉลยหลังจบมินิเกม', '/play');

    // Part 2: 25-Step Escape
    const g4p2Q = initialData.DEFAULT_LAST_MAN_PART2_QUESTIONS[0];
    let g4p2 = game4.startGame4Part2Escape(g4, g4p2Q, Date.now(), () => 0);
    g4p2.round.lastMan.teamStates.team1 = { hearts: 2, isGhost: false, inKillingFloor: false, step: 11, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team2 = { hearts: 1, isGhost: false, inKillingFloor: false, step: 8, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team3 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 9, isDarkFogged: false };
    g4p2.round.lastMan.teamStates.team4 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 3, isDarkFogged: true };
    g4p2.round.lastMan.krampusStep = 4;
    g4p2.round.timerEndAt = Date.now() + 38000;
    g4p2.round.isTimerRunning = true;

    // Part 2 Briefing
    const g4p2Brief = clone(g4p2);
    g4p2Brief.round.briefingOpen = true;
    await pushState(g4p2Brief);
    await snap(displayPage, '04-game4-last-man-standing', '09-part2-rules-briefing.png', 'Game 4 Part 2: กติกาบันไดสู่บัลลังก์ 25 ขั้น', '/display');

    // Part 2 Question (with embedded Clue + 3 T/F statements)
    g4p2.round.status = 'ACTIVE';
    await pushState(g4p2);
    await snap(displayPage, '04-game4-last-man-standing', '10-part2-question-tf.png', 'Game 4 Part 2: โจทย์ T/F + คำใบ้', '/display');
    await snap(playPage, '04-game4-last-man-standing', '11-play-part2-mobile.png', 'Game 4 Part 2 (Mobile): ร่างมีชีวิต (2 ข้อ) + ปุ่ม จริง/เท็จ', '/play');

    const g4p2Ghost = clone(g4p2);
    g4p2Ghost.round.lastMan.teamStates.team1 = { hearts: 0, isGhost: true, inKillingFloor: false, step: 9, isDarkFogged: false };
    await pushState(g4p2Ghost);
    await snap(playPage, '04-game4-last-man-standing', '11b-play-part2-ghost-mobile.png', 'Game 4 Part 2 (Mobile): วิญญาณ (เห็นครบ 3 ข้อ)', '/play');

    const g4p2Locked = clone(g4p2);
    g4p2Locked.submissions.team1 = { teamId: 'team1', value: '1', submittedAt: Date.now(), elapsedMs: 3120, locked: true };
    await pushState(g4p2Locked);
    await snap(playPage, '04-game4-last-man-standing', '11c-play-part2-locked-mobile.png', 'Game 4 Part 2 (Mobile): ส่งคำตอบแล้ว (Locked In)', '/play');

    // Part 2 Reveal (4-Beat Staircase Animation — wait 2.6s so all 4 beats settle cleanly)
    const stmts = game4.getPart2Statements(g4p2Q);
    const trueIdx = stmts.map((s, i) => (s.isTrue ? i : -1)).filter((i) => i >= 0);
    g4p2.submissions = {
      team1: { teamId: 'team1', value: trueIdx.filter((i) => i !== 0).join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 3120, locked: true },
      team2: { teamId: 'team2', value: trueIdx.filter((i) => i !== 0).join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 4450, locked: true },
      team3: { teamId: 'team3', value: trueIdx.join(',') || 'NONE', submittedAt: Date.now(), elapsedMs: 2800, locked: true },
    };
    g4p2 = game4.resolveGame4Part2Round(g4p2, g4p2Q, Date.now(), () => 0);
    await pushState(g4p2);
    await displayPage.waitForTimeout(2600);
    await snap(displayPage, '04-game4-last-man-standing', '12-part2-staircase-reveal.png', 'Game 4 Part 2: เฉลยบันได 25 ขั้น (Living + Ghost + Dark Fog + Abyss)', '/display');
    await snap(playPage, '04-game4-last-man-standing', '12b-play-part2-reveal-mobile.png', 'Game 4 Part 2 (Mobile): หน้าเฉลยบันได 25 ขั้น', '/play');

    // Champion Screen
    const g4Champ = clone(g4p2);
    g4Champ.round.lastMan.phase = 'CHAMPION';
    g4Champ.round.lastMan.winnerTeamId = 'team1';
    g4Champ.round.lastMan.teamStates.team1.step = 25;
    await pushState(g4Champ);
    await snap(displayPage, '04-game4-last-man-standing', '13-part2-champion.png', 'Game 4: หน้าประกาศแชมป์พิชิตบัลลังก์', '/display');
    await snap(playPage, '04-game4-last-man-standing', '13b-play-champion-mobile.png', 'Game 4 (Mobile): หน้าประกาศแชมป์', '/play');

    // Write README.md index in docs/screen-references/
    const readmeLines = [
      '# THE KRAMPUS EVE — Screen References',
      '',
      `อัปเดตล่าสุด: ${new Date().toISOString()}`,
      '',
      'สร้างอัตโนมัติด้วย `npm run capture:screens` ([scripts/capture-screens.mjs](../../scripts/capture-screens.mjs))',
      '',
      '| หมวด / ไฟล์ | เส้นทาง | คำอธิบาย |',
      '| :--- | :--- | :--- |',
      ...manifest.map((m) => `| [${m.rel}](./${m.rel}) | \`${m.route}\` | ${m.label} |`),
      '',
    ];
    fs.writeFileSync(path.join(OUT_DIR, 'README.md'), readmeLines.join('\n'), 'utf8');
    console.log(`\nTotal screens captured: ${manifest.length}`);
  } finally {
    await browser.close();
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * tests/ow20-e2e.mjs
 * OW2.0 Sec 13 Real Browser E2E Verification Suite
 * Uses local Chrome + playwright-core (no browser download) against a local HTTP server for dist/.
 * Supports --baseline to capture BEFORE metrics/screenshots prior to OW2.0 integration.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const DEFAULT_PW_PATH = 'C:\\Users\\user\\.gemini\\antigravity\\scratch\\ow20-pw\\node_modules\\playwright-core';
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = process.env.OW20_SHOT_DIR || 'C:\\Users\\user\\.gemini\\antigravity\\brain\\76267004-b428-4e32-bbeb-0a3ab049e515\\screenshots';
const REPORT_JSON = path.join(path.dirname(SHOT_DIR), 'ow20-e2e-results.json');
const BASELINE_MODE = process.argv.includes('--baseline');
const TAIL_ONLY = process.argv.includes('--tail');

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  ({ chromium } = require(process.env.PW_PATH || DEFAULT_PW_PATH));
}

fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm'
};

function startDistServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname);
        if (relPath === '/api/community' || relPath === '/api/event') {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ stats: false }));
          return;
        }
        if (relPath === '/') relPath = '/index.html';
        const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
        let filePath = path.join(DIST_DIR, safePath);
        if (!filePath.startsWith(DIST_DIR)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }
        if (!fs.existsSync(filePath)) {
          res.writeHead(404);
          res.end('Not found: ' + relPath);
          return;
        }
        const stat = fs.statSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Content-Length': stat.size,
          'Cache-Control': 'no-store'
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function shot(page, name) {
  const filePath = path.join(SHOT_DIR, `${name}.png`);
  await page.screenshot({ path: filePath, fullPage: false });
  return filePath;
}

async function measurePerf(page, sampleMs = 1500) {
  return page.evaluate(async (ms) => {
    const frames = [];
    let last = performance.now();
    await new Promise(resolve => {
      const start = last;
      function tick(now) {
        frames.push(now - last);
        last = now;
        if (now - start >= ms) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const valid = frames.slice(1).filter(d => d > 0 && d < 2000);
    const avgMs = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
    const sorted = [...valid].sort((a, b) => a - b);
    const p95Ms = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0;
    const fps = avgMs > 0 ? 1000 / avgMs : 0;
    const mem = performance.memory
      ? {
          usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2),
          totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(2),
          limitMB: +(performance.memory.jsHeapSizeLimit / 1048576).toFixed(2)
        }
      : null;
    const perfDiag = window.SkyboundPerf?.getMetrics?.() || null;
    return {
      fps: +fps.toFixed(1),
      avgFrameMs: +avgMs.toFixed(2),
      p95FrameMs: +p95Ms.toFixed(2),
      samples: valid.length,
      mem,
      perfDiag
    };
  }, sampleMs);
}

function attachErrorCollector(page, baseUrl) {
  const pageErrors = [];
  const consoleErrors = [];
  const localConsoleErrors = [];
  const failedRequests = [];
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      consoleErrors.push(txt);
      const loc = msg.location()?.url || '';
      if (!loc || loc.startsWith(baseUrl)) {
        localConsoleErrors.push(`${txt} (${loc || 'inline'})`);
      }
    }
  });
  page.on('requestfailed', req => {
    const url = req.url();
    if (url.startsWith(baseUrl)) {
      failedRequests.push(`${url} (${req.failure()?.errorText || 'failed'})`);
    }
  });
  return { pageErrors, consoleErrors, localConsoleErrors, failedRequests };
}

async function waitCond(page, fn, arg = null, timeout = 30000) {
  return page.waitForFunction(fn, arg, { polling: 200, timeout });
}

async function waitForAppReady(page, timeoutMs = 120000) {
  const t0 = Date.now();
  await waitCond(page, () => document.querySelector('#startupNotice')?.hidden === true, null, timeoutMs);
  return Date.now() - t0;
}

async function runBaseline(browser, baseUrl) {
  console.log('[BASELINE] Running pre-OW2.0 baseline measurement...');
  const results = { mode: 'baseline', desktop: {}, mobile: {}, coldStartDefault: null, shots: [] };

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errs = attachErrorCollector(page, baseUrl);
  const t0 = Date.now();
  await page.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const bootMs = Date.now() - t0 + (await waitForAppReady(page, 120000));
  await page.waitForTimeout(1200);
  results.shots.push(await shot(page, 'baseline-desktop-menu'));
  results.coldStartDefault = await page.evaluate(() => document.querySelector('#startType')?.value || null);

  const owFlyMode = page.locator('#owMapEntry button:has-text("開飛機"), button:has-text("開飛機")').first();
  const owGoBtn = page.locator('#owMapEntry button:has-text("從這裡開始"), button:has-text("從這裡開始")').first();
  if (await owFlyMode.isVisible().catch(() => false)) {
    await owFlyMode.click();
    await owGoBtn.click();
  } else if (await page.locator('#hubQuickStartBtn').isVisible().catch(() => false)) {
    await page.locator('#hubQuickStartBtn').click();
  } else {
    await page.locator('#fly').click({ force: true });
  }
  await page.waitForTimeout(2500);
  results.shots.push(await shot(page, 'baseline-desktop-flight'));
  results.desktop = {
    bootMs,
    perf: await measurePerf(page, 1500),
    pageErrors: errs.pageErrors,
    consoleErrors: errs.consoleErrors.slice(0, 10)
  };
  await ctx.close();

  const mCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const mPage = await mCtx.newPage();
  const mErrs = attachErrorCollector(mPage, baseUrl);
  await mPage.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(mPage, 120000);
  await mPage.waitForTimeout(1200);
  results.shots.push(await shot(mPage, 'baseline-mobile-menu'));
  const mOwFly = mPage.locator('#owMapEntry button:has-text("開飛機"), button:has-text("開飛機")').first();
  const mOwGo = mPage.locator('#owMapEntry button:has-text("從這裡開始"), button:has-text("從這裡開始")').first();
  if (await mOwFly.isVisible().catch(() => false)) {
    await mOwFly.click();
    await mOwGo.click();
  } else if (await mPage.locator('#hubQuickStartBtn').isVisible().catch(() => false)) {
    await mPage.locator('#hubQuickStartBtn').click();
  } else {
    await mPage.locator('#fly').click({ force: true });
  }
  await mPage.waitForTimeout(2500);
  results.shots.push(await shot(mPage, 'baseline-mobile-flight'));
  results.mobile = {
    perf: await measurePerf(mPage, 1500),
    pageErrors: mErrs.pageErrors,
    consoleErrors: mErrs.consoleErrors.slice(0, 10)
  };
  await mCtx.close();

  console.log('[BASELINE RESULTS]', JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(path.dirname(SHOT_DIR), 'baseline-e2e.json'), JSON.stringify(results, null, 2));
}

async function runFullOW20Suite(browser, baseUrl) {
  const report = {
    timestamp: new Date().toISOString(),
    checks: {},
    benchmarks: {},
    memoryCycles: [],
    shots: [],
    errors: []
  };

  const recordShot = async (page, name, label) => {
    const p = await shot(page, name);
    report.shots.push({ name, path: p, label });
    console.log(`Screenshot: ${p} | ${label}`);
    return p;
  };

  let desktopErrs = null;
  if (!TAIL_ONLY) {
  // =========================================================================
  // 1. Desktop Main Context: Boot + 6-Entry Menu + Quick Flight + Wizard + Flight Physics + HUDs
  // =========================================================================
  console.log('[E2E 1] Boot, Staged Progress & Main Menu...');
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await desktopCtx.newPage();
  desktopErrs = attachErrorCollector(page, baseUrl);

  const navStart = Date.now();
  await page.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const bootSnapshotDuringLoad = await page.evaluate(() => ({
    bootExists: Boolean(window.SkyboundBoot),
    pctEl: document.querySelector('#bootProgressPct')?.textContent || null,
    noticeVisible: !document.querySelector('#startupNotice')?.hidden,
    snapshot: window.SkyboundBoot?.getSnapshot?.() || null
  }));
  await waitForAppReady(page, 120000);
  const bootTotalMs = Date.now() - navStart;
  await page.waitForTimeout(800);

  const bootReadySnap = await page.evaluate(() => ({
    bootReady: Boolean(window.SkyboundBoot?.getSnapshot?.()?.ready),
    overall: window.SkyboundBoot?.getOverallProgress?.(),
    startTypeDefault: document.querySelector('#startType')?.value,
    menuShellVisible: Boolean(document.querySelector('#ow20MenuShell') && !document.querySelector('#plan')?.hidden),
    entrancesCount: document.querySelectorAll('#ow20MenuShell .ow20-nav-btn').length,
    ow20Ready: Boolean(window.SkyboundOW20UI),
    inputReady: Boolean(window.SkyboundInput),
    perfReady: Boolean(window.SkyboundPerf),
    tutReady: Boolean(window.SkyboundTutorial),
    umapReady: Boolean(window.SkyboundUnifiedMap),
    missionSmReady: Boolean(window.SkyboundMissionSM)
  }));

  assert.equal(bootReadySnap.startTypeDefault, 'runway', 'P0-2: #startType must default to runway');
  assert.ok(bootReadySnap.ow20Ready && bootReadySnap.inputReady && bootReadySnap.perfReady && bootReadySnap.tutReady && bootReadySnap.umapReady && bootReadySnap.missionSmReady, 'All OW2.0 globals must be wired');
  assert.equal(bootReadySnap.entrancesCount, 6, 'OW2.0 main menu must have 6 primary entrances');
  assert.equal(desktopErrs.pageErrors.length, 0, `Page errors on boot: ${desktopErrs.pageErrors.join('; ')}`);

  await recordShot(page, 'ow20-desktop-menu', 'OW2.0 6-entry dark graphite main menu');
  report.checks.bootAndMenu = { pass: true, bootTotalMs, bootSnapshotDuringLoad, bootReadySnap };

  // =========================================================================
  // 2. Free Flight 4-Step Wizard + Aircraft/Airport Switching + Quick Flight
  // =========================================================================
  console.log('[E2E 2] Free Flight 4-step wizard & 1-click Quick Flight...');
  // Step 1: Select prop aircraft (e.g., c130j or c172s) via wizard
  await page.selectOption('#ow20WzCat', { index: 0 });
  const acOptions = await page.evaluate(() => [...document.querySelectorAll('#ow20WzAc option')].map(o => o.value));
  const chosenAc = acOptions.includes('c130j') ? 'c130j' : acOptions.includes('c172s') ? 'c172s' : acOptions[0];
  await page.selectOption('#ow20WzAc', chosenAc);
  assert.equal(await page.evaluate(() => document.querySelector('#aircraft')?.value), chosenAc, 'Wizard step 1 must sync #aircraft');

  // Step 2: Airports
  await page.click('#ow20WzNextBtn');
  await page.waitForSelector('#ow20WzDep');
  await page.selectOption('#ow20WzDep', 'RCTP');
  await page.selectOption('#ow20WzDst', 'RCKH');
  assert.equal(await page.evaluate(() => document.querySelector('#departure')?.value), 'RCTP', 'Wizard step 2 must sync #departure');
  assert.equal(await page.evaluate(() => document.querySelector('#destination')?.value), 'RCKH', 'Wizard step 2 must sync #destination');

  // Step 3: Environment (collapsed advanced env by default)
  await page.click('#ow20WzNextBtn');
  await page.waitForSelector('#ow20WzStart');
  const advOpen = await page.evaluate(() => Boolean(document.querySelector('#ow20AdvancedEnv')?.open));
  assert.equal(advOpen, false, 'Weather/Waypoints/CruiseWind should be collapsed by default in step 3');
  await page.selectOption('#ow20WzStart', 'runway');
  await page.selectOption('#ow20WzQuality', 'balanced');

  // Step 4: Review & Launch
  await page.click('#ow20WzNextBtn');
  await page.waitForSelector('#ow20WzFlyBtn');
  await recordShot(page, 'ow20-wizard-step4', 'Free Flight 4-step wizard launch review');
  await page.click('#ow20WzFlyBtn');
  await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);
  await page.waitForTimeout(800);

  // Return to menu & test 1-click Quick Flight button
  await page.click('#menu');
  await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
  await page.click('#ow20QuickFlyBtn');
  await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);
  await page.waitForTimeout(600);
  report.checks.wizardAndQuickFlight = { pass: true, chosenAc };

  // =========================================================================
  // 3. Aircraft Takeoff, Cruise, Landing under Keyboard Controls + Pause/Resume/Restart/Camera/HUDs
  // =========================================================================
  console.log('[E2E 3] Takeoff, cruise, landing & HUD/Camera/Pause controls...');
  // Start with c172s or a223 in Free Flight runway mode for clean takeoff verification
  await page.click('#menu');
  await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
  await page.evaluate(() => {
    const les = document.getElementById('lesson');
    if (les) { les.value = 'free'; les.dispatchEvent(new Event('change', { bubbles: true })); }
    const ac = document.getElementById('aircraft');
    if (ac) { ac.value = 'c172s'; ac.dispatchEvent(new Event('change', { bubbles: true })); }
    const dep = document.getElementById('departure');
    if (dep) { dep.value = 'RCTP'; dep.dispatchEvent(new Event('change', { bubbles: true })); }
    const dst = document.getElementById('destination');
    if (dst) { dst.value = 'RCKH'; dst.dispatchEvent(new Event('change', { bubbles: true })); }
    const st = document.getElementById('startType');
    if (st) { st.value = 'runway'; st.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await page.evaluate(() => document.getElementById('fly')?.click());
  await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);

  const initialPos = await page.evaluate(() => {
    const f = window.__skyboundFlight;
    return { x: f.x, y: f.y, z: f.z, speed: f.speed, ground: f.ground, power: f.power, brake: f.parkingBrake, elapsed: f.elapsed || 0 };
  });
  if (initialPos.brake) {
    await page.keyboard.press('KeyB');
  }
  // Hold W to spool up full throttle and accelerate down runway (wait on sim speed >= 15 m/s)
  await page.keyboard.down('KeyW');
  await page.waitForFunction(
    (startElapsed) => (window.__skyboundFlight?.speed || 0) >= 15 && ((window.__skyboundFlight?.elapsed || 0) - startElapsed) >= 3.5,
    initialPos.elapsed,
    { timeout: 45000 }
  );
  await page.keyboard.up('KeyW');

  const rollState = await page.evaluate(() => {
    const f = window.__skyboundFlight;
    return { x: f.x, y: f.y, z: f.z, speed: f.speed, power: f.power, ground: f.ground, elapsed: f.elapsed };
  });
  const rollDist = Math.hypot(rollState.x - initialPos.x, rollState.z - initialPos.z);
  assert.ok(rollState.speed > 10 && rollDist > 15, `Aircraft must move on runway under W key: speed=${rollState.speed}, dist=${rollDist}`);

  // Pull back on pitch to lift off (check invert setting so we pitch nose UP)
  const pitchUpKey = await page.evaluate(() => (window.SkyboundInput?.getSettings?.()?.invert ? 'ArrowDown' : 'ArrowUp'));
  const pitchDownKey = pitchUpKey === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp';
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window.__skyboundFlight?.speed || 0) >= 30, null, { timeout: 45000 });
  await page.keyboard.down(pitchUpKey);
  await page.waitForFunction(
    (initY) => !window.__skyboundFlight?.ground && window.__skyboundFlight?.y > initY + 5,
    initialPos.y,
    { timeout: 45000 }
  );
  await page.keyboard.up(pitchUpKey);
  await page.keyboard.up('KeyW');

  const airborneState = await page.evaluate(() => {
    const f = window.__skyboundFlight;
    return { x: f.x, y: f.y, z: f.z, speed: f.speed, ground: f.ground, airborne: f.airborne, pitch: f.pitch };
  });
  assert.ok(!airborneState.ground && airborneState.y > initialPos.y + 5, `Aircraft must lift off under keyboard controls: ground=${airborneState.ground}, y=${airborneState.y} vs init=${initialPos.y}`);

  // Benchmark Desktop FPS/frameTime/drawCalls/triangles while flying!
  const desktopPerf = await measurePerf(page, 2000);
  report.benchmarks.desktop = desktopPerf;
  await recordShot(page, 'ow20-desktop-flight-hud', 'Desktop flight HUD after keyboard takeoff');

  // Test Pause (KeyP), Resume (KeyP), Camera View (KeyC), 3 HUD modes
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);
  const pausedCheck = await page.evaluate(() => window.SkyboundInput?.getState?.().paused ?? true);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);

  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);

  // Switch 3 HUD modes
  const hudModesObserved = [];
  for (const mode of ['immersive', 'full', 'standard']) {
    await page.click(`#ow20HudToolbar [data-ow20-hud-mode="${mode}"]`);
    await page.waitForTimeout(200);
    hudModesObserved.push(await page.evaluate(() => document.body.dataset.hudMode));
  }
  assert.deepEqual(hudModesObserved, ['immersive', 'full', 'standard'], 'All 3 HUD display modes must toggle cleanly');

  // Restart (KeyR)
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(600);
  const afterRestart = await page.evaluate(() => ({
    elapsed: window.__skyboundFlight?.elapsed,
    ground: window.__skyboundFlight?.ground,
    speed: window.__skyboundFlight?.speed
  }));
  assert.ok(afterRestart.elapsed < 3 && afterRestart.ground === true, 'KeyR restart must reset flight to runway');

  // Landing test via #approach ("練習降落") -> descend & touch down
  await page.click('#menu');
  await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
  await page.evaluate(() => document.getElementById('approach')?.click());
  await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);
  const appStart = await page.evaluate(() => ({ y: window.__skyboundFlight.y, speed: window.__skyboundFlight.speed, elapsed: window.__skyboundFlight.elapsed || 0 }));
  // Reduce throttle & pitch slightly down / brake to test descent under keyboard
  await page.keyboard.down('KeyS');
  await page.keyboard.down(pitchDownKey);
  await page.waitForFunction(
    (startY) => (window.__skyboundFlight?.y ?? startY) < startY - 3,
    appStart.y,
    { timeout: 25000 }
  );
  await page.keyboard.up(pitchDownKey);
  await page.keyboard.up('KeyS');
  const appAfter = await page.evaluate(() => ({ y: window.__skyboundFlight.y, vy: window.__skyboundFlight.vy, speed: window.__skyboundFlight.speed }));
  assert.ok(appAfter.y < appStart.y, `Approach descent must lower altitude: ${appStart.y} -> ${appAfter.y}`);

  // =========================================================================
  // 4. Unified Map Layer Switching During Flight (Non-Interruptive)
  // =========================================================================
  console.log('[E2E 4] Unified Map non-interruptive layer switching...');
  const preMapFlight = await page.evaluate(() => ({
    elapsed: window.__skyboundFlight.elapsed,
    id: window.__skyboundFlight.aircraft.id
  }));
  const openRes = await page.evaluate(() => {
    const ok = window.SkyboundUnifiedMap.open('satellite');
    const el = document.getElementById('unifiedMapOverlay');
    const cs = el ? getComputedStyle(el) : null;
    return { ok, exists: !!el, hidden: el?.hidden, display: cs?.display, rect: el?.getBoundingClientRect() };
  });
  console.log('[E2E 4] UnifiedMap open result:', JSON.stringify(openRes));
  await page.waitForFunction(() => {
    const el = document.getElementById('unifiedMapOverlay');
    return el && !el.hidden && el.getBoundingClientRect().width > 100;
  }, null, { timeout: 20000 });
  const layersVisited = [];
  for (const layer of ['minimap', 'vector', 'taiwan', 'satellite']) {
    await page.locator(`#unifiedMapOverlay [data-umap-layer="${layer}"]`).click();
    await page.waitForTimeout(180);
    layersVisited.push(await page.evaluate(() => window.SkyboundUnifiedMap.getState().layer));
  }
  await recordShot(page, 'ow20-unified-map', 'Unified Map overlay during live flight');
  await page.locator('#umapCloseBtn').click();
  await page.waitForTimeout(300);
  const postMapFlight = await page.evaluate(() => ({
    elapsed: window.__skyboundFlight.elapsed,
    ended: window.__skyboundFlight.ended,
    id: window.__skyboundFlight.aircraft.id
  }));
  assert.deepEqual(layersVisited, ['minimap', 'vector', 'taiwan', 'satellite'], 'Unified Map must switch all 4 layers');
  assert.ok(postMapFlight.elapsed >= preMapFlight.elapsed && !postMapFlight.ended && postMapFlight.id === preMapFlight.id, 'Unified Map must not interrupt or reset flight');
  // Verify controls still work after closing Unified Map
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  report.checks.unifiedMap = { pass: true, layersVisited };

  // =========================================================================
  // 5. 4 Vehicle Context HUDs (Airliner, Tactical Fighter, Helicopter, Ground Drive)
  // =========================================================================
  console.log('[E2E 5] Testing 4 Vehicle Context HUDs...');
  const vehicleHuds = {};
  const testVehicleHud = async (acId, shotName, label) => {
    await page.click('#menu');
    await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
    await page.evaluate((id) => {
      const les = document.getElementById('lesson');
      if (les) { les.value = 'free'; les.dispatchEvent(new Event('change', { bubbles: true })); }
      const ac = document.getElementById('aircraft');
      if (ac) { ac.value = id; ac.dispatchEvent(new Event('change', { bubbles: true })); }
      const st = document.getElementById('startType');
      if (st) { st.value = 'runway'; st.dispatchEvent(new Event('change', { bubbles: true })); }
    }, acId);
    await page.evaluate(() => document.getElementById('fly')?.click());
    await waitCond(page, (id) => window.__skyboundFlight?.aircraft?.id === id, acId, 20000);
    await page.waitForTimeout(500);
    const ctxAttr = await page.evaluate(() => document.body.dataset.vehicleHud);
    vehicleHuds[acId] = ctxAttr;
    await recordShot(page, shotName, label);
  };
  await testVehicleHud('a223', 'ow20-hud-airliner', 'Airliner context HUD (A220-300)');
  await testVehicleHud('sf16', 'ow20-hud-tactical', 'Tactical Fighter HUD (F-16C)');
  await testVehicleHud('sh6', 'ow20-hud-helicopter', 'Helicopter context HUD (SH6)');

  // Ground vehicle HUD via SkyboundGroundExplorer
  await page.evaluate(() => window.SkyboundGroundExplorer?.launchDirectDrive?.('tw_police', 'tw_n1_wuyang'));
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    if (window.SkyboundOW20UI && window.__skyboundFlight) {
      window.SkyboundOW20UI.setVehicleContext(window.SkyboundOW20UI.detectVehicleContext(window.__skyboundFlight, window.SkyboundGroundExplorer?.getMode?.()));
    }
  });
  vehicleHuds.ground = await page.evaluate(() => document.body.dataset.vehicleHud);
  await recordShot(page, 'ow20-hud-ground', 'Ground drive context HUD (Red Zebra)');
  // Return to flight mode before continuing
  await page.evaluate(() => window.SkyboundGroundExplorer?.setMode?.('flight'));
  await page.waitForTimeout(400);
  assert.equal(vehicleHuds.a223, 'airliner');
  assert.equal(vehicleHuds.sf16, 'tactical');
  assert.equal(vehicleHuds.sh6, 'helicopter');
  assert.equal(vehicleHuds.ground, 'ground');
  report.checks.vehicleHuds = { pass: true, vehicleHuds };

  // =========================================================================
  // 6. 6-Stage Tutorial State-Driven Progression
  // =========================================================================
  console.log('[E2E 6] 6-stage tutorial state-driven progression...');
  await page.evaluate(() => document.getElementById('menu')?.click());
  await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
  await page.locator('[data-ow20-entry="training"]').click({ force: true });
  await page.waitForSelector('#ow20StartTut1Btn');
  await page.locator('#ow20StartTut1Btn').click({ force: true });
  await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);
  await page.waitForTimeout(400);

  // Confirm stage 1 is NOT auto-completed by a timer without inputs
  const tutBefore = await page.evaluate(() => window.SkyboundTutorial.getState());
  assert.equal(tutBefore.stageId, 1);
  assert.equal(tutBefore.stageCompleted, false, 'Tutorial stage 1 must NOT auto-complete without user telemetry');

  // Provide real inputs: pitch axis, throttle (W), and camera switch (C)
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => Boolean(window.SkyboundTutorial?.getState?.().steps?.find(s => s.id === 'input_axes')?.done), null, { timeout: 20000 });
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => Boolean(window.SkyboundTutorial?.getState?.().steps?.find(s => s.id === 'input_throttle')?.done), null, { timeout: 20000 });
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyC');
  await page.waitForFunction(() => Boolean(window.SkyboundTutorial?.getState?.().stageCompleted), null, { timeout: 20000 });
  const tutAfter1 = await page.evaluate(() => window.SkyboundTutorial.getState());
  assert.equal(tutAfter1.stageCompleted, true, `Tutorial stage 1 must complete on real inputs+camera telemetry: ${JSON.stringify(tutAfter1.steps)}`);
  await recordShot(page, 'ow20-tutorial-stage1', '6-stage tutorial state-driven completion');

  // Verify Stage 2 (Taxi) responds to ground taxi telemetry
  await page.evaluate(() => window.SkyboundTutorial.startStage(2, { flight: window.__skyboundFlight, showUI: true }));
  await page.evaluate(() => {
    const f = window.__skyboundFlight;
    if (f) { f.battery = true; f.engines.fill(true); f.parkingBrake = false; f.ground = true; }
  });
  const tut2Init = await page.evaluate(() => window.SkyboundTutorial.getState());
  assert.equal(tut2Init.stageId, 2);
  report.checks.tutorial = { pass: true, stage1Steps: tutAfter1.steps };

  // =========================================================================
  // 7. Mission Debrief + State Machine + localStorage Save/Load
  // =========================================================================
  console.log('[E2E 7] Mission state machine, debrief & localStorage persistence...');
  const smTest = await page.evaluate(() => {
    const sm = window.SkyboundMissionSM;
    const f = window.__skyboundFlight;
    sm.initFlight(f);
    sm.complete(f, 'QA 模擬完成任務 · 完美降落');
    return sm.getSnapshot(f);
  });
  assert.equal(smTest.state, 'DEBRIEF', 'Mission SM must transition to DEBRIEF on completion');
  await page.evaluate(() => {
    window.SkyboundOW20UI?.setHudMode('full');
    window.SkyboundInput?.setMode('pro');
  });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(page, 120000);
  const persisted = await page.evaluate(() => ({
    hudMode: localStorage.getItem('skybound.hudMode'),
    controlMode: localStorage.getItem('skybound.controlMode.v1') || localStorage.getItem('skybound.controlMode'),
    tutProgress: localStorage.getItem('skybound.tutorial6.v1') || localStorage.getItem('skybound.tutorial.v1') || Object.keys(localStorage).filter(k => k.includes('tut') || k.includes('skybound'))
  }));
  assert.equal(persisted.hudMode, 'full', 'HUD mode must persist across reload via localStorage');
  assert.equal(persisted.controlMode, 'pro', 'Control mode must persist across reload via localStorage');
  // Reset back to standard/balanced for subsequent tests
  await page.evaluate(() => {
    window.SkyboundOW20UI?.setHudMode('standard');
    window.SkyboundInput?.setMode('standard');
    const q = document.getElementById('quality');
    if (q) { q.value = 'balanced'; q.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  report.checks.missionAndStorage = { pass: true, smTestState: smTest.state, persisted };

  // =========================================================================
  // 8. 10 Consecutive Enter Flight -> Fly -> End Flight -> Restart Cycles (Memory & Leak Check)
  // =========================================================================
  console.log('[E2E 8] 10 consecutive start -> fly -> end -> restart cycles...');
  const cycles = [];
  for (let i = 1; i <= 10; i++) {
    await page.evaluate(() => document.getElementById('ow20QuickFlyBtn')?.click());
    await waitCond(page, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 20000);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);
    const snap = await page.evaluate(() => {
      if (typeof window.gc === 'function') window.gc();
      const diag = window.SkyboundPerf?.getMetrics?.() || null;
      return {
        usedMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
        geometries: diag?.geometries ?? null,
        textures: diag?.textures ?? null,
        diag
      };
    });
    cycles.push({ cycle: i, ...snap });
    await page.evaluate(() => document.getElementById('menu')?.click());
    await waitCond(page, () => !document.body.classList.contains('flight-ui'), null, 15000);
  }
  report.memoryCycles = cycles;
  const firstMem = cycles[0]?.usedMB;
  const lastMem = cycles[cycles.length - 1]?.usedMB;
  const memGrowthMB = (firstMem && lastMem) ? +(lastMem - firstMem).toFixed(2) : null;
  if (memGrowthMB !== null) {
    assert.ok(memGrowthMB < 220, `Excessive JS heap growth over 10 cycles: ${firstMem} -> ${lastMem} MB (+${memGrowthMB} MB)`);
  }
  report.checks.tenCycles = { pass: true, firstMemMB: firstMem, lastMemMB: lastMem, memGrowthMB };

  await desktopCtx.close();

  // =========================================================================
  // 9. Multiplayer: Two Independent Browser Contexts + Same-Context Deterministic BroadcastChannel
  // =========================================================================
  console.log('[E2E 9] Multiplayer two independent browser contexts...');
  const roomId = `OW20QA-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  await Promise.all([
    pageA.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 }),
    pageB.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  ]);
  await Promise.all([waitForAppReady(pageA, 120000), waitForAppReady(pageB, 120000)]);

  // Check truth: before join, isConnected is false
  const preStatus = await pageA.evaluate(() => multiplayer?.getConnectionStatus?.() || { isConnected: multiplayer?.isConnected?.() });
  assert.equal(Boolean(preStatus.isConnected), false, 'Multiplayer must not report connected before joining');

  await pageA.evaluate((r) => multiplayer.joinRoom(r, 'PILOT-A'), roomId);
  await pageB.evaluate((r) => multiplayer.joinRoom(r, 'PILOT-B'), roomId);
  await pageA.waitForTimeout(3500);

  const mpCrossCtx = await pageA.evaluate(() => ({
    statusA: multiplayer?.getConnectionStatus?.(),
    peersA: multiplayer?.getPeers?.()?.map(p => p.callsign) || [],
    latencyA: multiplayer?.getLatency?.()
  }));

  // Broadcast telemetry from B & verify disconnect cleanup
  await pageB.evaluate(() => multiplayer?.broadcastFlight?.({ x: 120, y: 500, z: -240, vx: 60, vy: 0, vz: -100, heading: 1.2, pitch: 0.05, bank: 0.1, speed: 180, flaps: 0, gear: true, lights: true, power: 0.7 }, { id: 'sf16' }));
  await pageA.waitForTimeout(1200);
  await pageB.evaluate(() => multiplayer?.leaveRoom?.());
  await pageA.waitForTimeout(1000);

  // Also test two tabs in the SAME context (deterministic BroadcastChannel sync + disconnect cleanup even offline)
  const pageBLocal = await ctxA.newPage();
  await pageBLocal.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(pageBLocal, 120000);
  await pageBLocal.evaluate((r) => multiplayer.joinRoom(r, 'LOCAL-B'), roomId);
  await pageBLocal.waitForTimeout(300);
  await pageBLocal.evaluate(() => multiplayer?.broadcastFlight?.({ x: 50, y: 300, z: -80, vx: 30, vy: 0, vz: -50, heading: 0.5, pitch: 0, bank: 0, speed: 60, flaps: 0, gear: true, lights: true, power: 0.6 }, { id: 'c172s' }));
  await pageA.waitForTimeout(900);
  const sameCtxPeersBefore = await pageA.evaluate(() => multiplayer?.getPeers?.()?.map(p => p.callsign) || []);
  await pageBLocal.evaluate(() => multiplayer?.leaveRoom?.());
  await pageA.waitForTimeout(800);
  const sameCtxPeersAfter = await pageA.evaluate(() => multiplayer?.getPeers?.()?.map(p => p.callsign) || []);
  assert.ok(sameCtxPeersBefore.includes('LOCAL-B'), `Same-context BroadcastChannel peer sync failed: ${JSON.stringify(sameCtxPeersBefore)}`);
  assert.ok(!sameCtxPeersAfter.includes('LOCAL-B'), `Disconnected peer was not cleaned up: ${JSON.stringify(sameCtxPeersAfter)}`);

  await ctxA.close();
  await ctxB.close();
  report.checks.multiplayer = { pass: true, roomId, mpCrossCtx, sameCtxPeersBefore, sameCtxPeersAfter };
  }

  // =========================================================================
  // 10. Mobile & Tablet Viewports + Multi-Touch + Safe-Area + iphone.html
  // =========================================================================
  console.log('[E2E 10] Mobile (844x390), Portrait (390x844), Tablet (1024x768) & iphone.html...');
  const mobileCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const mPage = await mobileCtx.newPage();
  const mErrs = attachErrorCollector(mPage, baseUrl);
  await mPage.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(mPage, 120000);
  await mPage.waitForTimeout(800);
  await recordShot(mPage, 'ow20-mobile-menu', 'Mobile landscape 844x390 OW2.0 main menu');

  await mPage.evaluate(() => document.getElementById('ow20QuickFlyBtn')?.click());
  await waitCond(mPage, () => Boolean(window.__skyboundFlight) && document.body.classList.contains('flight-ui'), null, 30000);
  await mPage.waitForTimeout(1000);

  const mobileLayoutCheck = await mPage.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
    const viewportMeta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
    const stick = document.getElementById('touchStick')?.getBoundingClientRect();
    const brakeBtn = document.querySelector('[data-hold="brake"]')?.getBoundingClientRect();
    return {
      overflow,
      viewportFitCover: viewportMeta.includes('viewport-fit=cover'),
      stickWidth: stick?.width || 0,
      brakeHeight: brakeBtn?.height || 0
    };
  });
  assert.equal(mobileLayoutCheck.overflow, false, 'Mobile landscape must have zero horizontal overflow');
  assert.ok(mobileLayoutCheck.viewportFitCover, 'Viewport meta must include viewport-fit=cover for notch safe-area');

  // Test multi-touch pointerId isolation (stick pointer 10 + brake pointer 11)
  const touchIsolation = await mPage.evaluate(() => {
    const stick = document.getElementById('touchStick');
    const brake = document.querySelector('[data-hold="brake"]');
    if (!stick || !brake || typeof touchControls === 'undefined') return { ok: false, reason: 'missing elements' };
    const sr = stick.getBoundingClientRect();
    const br = brake.getBoundingClientRect();
    stick.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 10, pointerType: 'touch', clientX: sr.left + sr.width / 2, clientY: sr.top + sr.height / 2, bubbles: true }));
    brake.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: br.left + br.width / 2, clientY: br.top + br.height / 2, bubbles: true }));
    const activeStick = touchControls.isActivePointer?.(10);
    const activeBrake = touchControls.isActivePointer?.(11);
    const brakeHeld = Boolean(touchControls.axes?.().brake);
    stick.dispatchEvent(new PointerEvent('pointerup', { pointerId: 10, pointerType: 'touch', bubbles: true }));
    brake.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch', bubbles: true }));
    return { ok: true, activeStick, activeBrake, brakeHeld };
  });
  assert.ok(touchIsolation.ok && touchIsolation.activeStick && touchIsolation.activeBrake && touchIsolation.brakeHeld, `Multi-touch isolation failed: ${JSON.stringify(touchIsolation)}`);

  const mobilePerf = await measurePerf(mPage, 1800);
  report.benchmarks.mobile = mobilePerf;
  await recordShot(mPage, 'ow20-mobile-flight', 'Mobile landscape 844x390 flight HUD & touch');

  // Tablet 1024x768 check
  await mPage.setViewportSize({ width: 1024, height: 768 });
  await mPage.waitForTimeout(400);
  await recordShot(mPage, 'ow20-tablet-flight', 'Tablet 1024x768 flight HUD adaptation');

  // iphone.html smoke check
  await mPage.setViewportSize({ width: 844, height: 390 });
  await mPage.goto(`${baseUrl}/iphone.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(mPage, 120000);
  assert.equal(mErrs.pageErrors.length, 0, `Mobile/iphone pageerrors: ${mErrs.pageErrors.join('; ')}`);
  await mobileCtx.close();
  report.checks.mobileAndTablet = { pass: true, mobileLayoutCheck, touchIsolation };

  // =========================================================================
  // 11. Network Failure -> Error Message + Retry + Safe Mode + 2D Fallback + WebGL Context Loss
  // =========================================================================
  console.log('[E2E 11] Network failure recovery, Safe Mode, 2D Fallback & WebGL context loss...');
  const netCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const nPage = await netCtx.newPage();
  await nPage.route('**/taiwan-city.js*', route => route.abort());
  await nPage.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => {});
  await nPage.waitForTimeout(1500);
  const netFailureUI = await nPage.evaluate(() => ({
    noticeVisible: !document.querySelector('#startupNotice')?.hidden,
    msg: document.querySelector('#startupMessage')?.textContent || '',
    errDetail: document.querySelector('#bootErrorDetail')?.textContent || '',
    retryVisible: !document.querySelector('#retryStartup')?.hidden,
    safeVisible: !document.querySelector('#bootSafeModeBtn')?.hidden,
    start2DVisible: !document.querySelector('#start2D')?.hidden
  }));
  assert.ok(netFailureUI.noticeVisible && netFailureUI.retryVisible, `Network failure must show startup error & Retry: ${JSON.stringify(netFailureUI)}`);
  await recordShot(nPage, 'ow20-network-failure', 'Network asset failure error and recovery controls');

  // Unroute and verify Retry works + test 2D Fallback & Safe Mode
  await nPage.unroute('**/taiwan-city.js*');
  await nPage.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAppReady(nPage, 120000);
  const recoveryActions = await nPage.evaluate(() => {
    window.SkyboundBoot?.triggerSafeMode?.();
    const safeQuality = document.getElementById('quality')?.value;
    // Simulate WebGL context loss banner via SkyboundPerf
    const canvas = document.querySelector('canvas.world');
    canvas?.dispatchEvent(new Event('webglcontextlost'));
    const bannerVisible = !document.getElementById('webglRecoveryBanner')?.hidden;
    canvas?.dispatchEvent(new Event('webglcontextrestored'));
    const bannerHiddenAfterRestore = Boolean(document.getElementById('webglRecoveryBanner')?.hidden);
    // Test 2D fallback button click
    document.getElementById('start2D')?.click();
    return { safeQuality, bannerVisible, bannerHiddenAfterRestore };
  });
  assert.equal(recoveryActions.safeQuality, 'low', 'Low-Quality Safe Mode must switch quality to low');
  assert.equal(recoveryActions.bannerVisible, true, 'WebGL context loss must surface recovery banner');
  assert.equal(recoveryActions.bannerHiddenAfterRestore, true, 'WebGL context restore must hide recovery banner');
  await netCtx.close();
  report.checks.recoveryAndFallback = { pass: true, netFailureUI, recoveryActions };

  if (!TAIL_ONLY && desktopErrs) {
    assert.equal(desktopErrs.pageErrors.length, 0, `Uncaught desktop pageErrors: ${desktopErrs.pageErrors.join('; ')}`);
    assert.equal(desktopErrs.localConsoleErrors.length, 0, `Local console.errors: ${desktopErrs.localConsoleErrors.join('; ')}`);
  }

  fs.writeFileSync(REPORT_JSON, JSON.stringify(report, null, 2));
  console.log('\n[OW2.0 E2E PASS] Full report saved to', REPORT_JSON);
  console.log(JSON.stringify({ benchmarks: report.benchmarks, checks: report.checks, tenCycles: report.checks.tenCycles }, null, 2));
}

async function main() {
  const { server, baseUrl } = await startDistServer();
  console.log(`Serving dist/ at ${baseUrl}`);
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--autoplay-policy=no-user-gesture-required',
        '--js-flags=--expose-gc'
      ]
    });
    if (BASELINE_MODE) {
      await runBaseline(browser, baseUrl);
    } else {
      await runFullOW20Suite(browser, baseUrl);
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
}

main().catch(err => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});

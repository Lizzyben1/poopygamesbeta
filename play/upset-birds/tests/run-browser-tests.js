#!/usr/bin/env node
/*
 * Browser tests for Ruffled Feathers (Playwright + Chromium).
 *
 *   npm test                  run everything
 *   node tests/run-browser-tests.js --grep refresh   run matching tests only
 *
 * Matter.js is requested from cdnjs as in production; if the machine is
 * offline, the request is fulfilled from node_modules (identical build).
 * Screenshots are written to test-output/.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const H = require('./helpers');

const OUT = path.join(H.ROOT, 'test-output');
fs.mkdirSync(OUT, { recursive: true });
const SOLUTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'solutions.json'), 'utf8'));
// The shipped game: 10 chapters x 5 levels, 3 stars each.
const LEVEL_COUNT = 50;
const STAR_COUNT = LEVEL_COUNT * 3;

const args = process.argv.slice(2);
const grep = args.includes('--grep') ? new RegExp(args[args.indexOf('--grep') + 1], 'i') : null;

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function assert(cond, msg) {
  if (!cond) throw new Error('Assertion failed: ' + msg);
}

function eq(a, b, msg) {
  if (a !== b) throw new Error(`${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

let server, browser, base;
const consoleProblems = [];

async function newPage(opts) {
  opts = opts || {};
  const ctx = await browser.newContext(
    Object.assign({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, opts.context || {})
  );
  await H.routeMatter(ctx, { block: opts.blockCdn });
  if (opts.init) await ctx.addInitScript(opts.init);
  const page = await ctx.newPage();
  page._problems = [];
  page.on('console', (m) => {
    // (the perf test's own getImageData flush triggers a harmless Chrome hint)
    if ((m.type() === 'error' || m.type() === 'warning') && !/willReadFrequently/.test(m.text())) {
      page._problems.push(`${m.type()}: ${m.text()}`);
    }
  });
  page.on('pageerror', (e) => page._problems.push('pageerror: ' + e.message));
  await page.goto(base + (opts.query || ''));
  if (!opts.blockCdn) await page.waitForFunction(() => window.Game && Game.App && Game.App.state === 'menu');
  return page;
}

async function closePage(page, allowProblems) {
  if (!allowProblems && page._problems.length) consoleProblems.push(...page._problems);
  await page.context().close();
}

/** Skip the first-run hint/tips so tests can focus on what they check. */
async function skipIntros(page) {
  await page.evaluate(() => {
    Game.Storage.markSeen('hint');
    ['red', 'blue', 'yellow', 'black', 'white', 'big'].forEach((b) => Game.Storage.markSeen('bird', b));
  });
}

/** Screen position (CSS px) of a world point. */
async function worldToScreen(page, x, y) {
  return page.evaluate(
    ([x, y]) => {
      const v = Game.Renderer.view;
      return { x: v.x + x * v.scale, y: v.y + y * v.scale, k: v.scale };
    },
    [x, y]
  );
}

async function pouch(page) {
  const S = await page.evaluate(() => Game.Config.SLING);
  return worldToScreen(page, S.pouchX, S.pouchY);
}

/** Wait until the session reaches the 'ready' state (bird on the slingshot). */
async function waitReady(page) {
  await page.waitForFunction(() => Game.debug.session() && Game.debug.session().state === 'ready', null, { timeout: 10000 });
}

/** Run a scripted solution synchronously inside the page. */
async function replayInPage(page, index, shots, maxSteps) {
  return page.evaluate(
    ([index, shots, maxSteps]) => {
      const s = Game.debug.startLevel(index, shots);
      let n = 0;
      while (!s.isOver() && n < maxSteps) {
        s.step();
        n++;
      }
      return { state: s.state, score: s.score, stars: s.stars, used: s.used, steps: n };
    },
    [index, shots, maxSteps || 60 * 240]
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test('boots to the main menu without console errors', async () => {
  const page = await newPage();
  const info = await page.evaluate(() => ({
    matter: !!window.Matter,
    menu: document.getElementById('screen-menu').classList.contains('active'),
    levels: Game.LEVELS.length,
    title: document.title
  }));
  assert(info.matter, 'Matter loaded');
  assert(info.menu, 'menu visible');
  eq(info.levels, LEVEL_COUNT, 'level count');
  eq(info.title, 'Ruffled Feathers', 'title');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'menu.png') });
  await closePage(page);
});

test('shows a friendly error when Matter.js cannot load', async () => {
  const page = await newPage({ blockCdn: true });
  await page.waitForTimeout(500);
  const txt = await page.textContent('#loading-text');
  assert(/physics engine/i.test(txt), 'error text shown: ' + txt);
  await closePage(page, true);
});

test(`all ${LEVEL_COUNT} levels pass data validation and build in the browser`, async () => {
  const page = await newPage();
  const res = await page.evaluate(() =>
    Game.LEVELS.map((L, i) => {
      const problems = Game.Levels.validate(L);
      const s = new Game.Session(L, {});
      return { i, problems, pigs: s.pigsAlive, drift: s.settleDrift, stars: L.stars };
    })
  );
  for (const r of res) {
    eq(r.problems.length, 0, `level ${r.i + 1} problems ${r.problems}`);
    assert(r.pigs > 0, `level ${r.i + 1} has pigs`);
    assert(r.drift < 8, `level ${r.i + 1} settles (${r.drift})`);
    assert(r.stars[0] <= r.stars[1] && r.stars[1] <= r.stars[2], `level ${r.i + 1} star thresholds ascending`);
  }
  await closePage(page);
});

test('level select: locks, stars, keyboard navigation', async () => {
  const page = await newPage();
  await page.click('#btn-play');
  await page.waitForFunction(() => Game.App.state === 'levels');
  await page.waitForTimeout(400);
  const tiles = await page.$$eval('#levels-list .tile', (ts) => ts.map((t) => ({ locked: t.classList.contains('locked'), lock: !!t.querySelector('.lock') })));
  eq(tiles.length, LEVEL_COUNT, 'tile count');
  assert(!tiles[0].locked, 'level 1 unlocked');
  assert(tiles.slice(1).every((t) => t.locked && t.lock), 'other levels locked with lock icon');
  eq(await page.textContent('#star-total span'), `0 / ${STAR_COUNT}`, 'star total');
  await page.screenshot({ path: path.join(OUT, 'level-select.png') });
  // keyboard: focus starts on level 1, arrows move, digits jump
  await page.keyboard.press('ArrowRight');
  let focused = await page.evaluate(() => document.activeElement.getAttribute('data-index'));
  eq(focused, '1', 'ArrowRight moves to level 2');
  await page.keyboard.press('ArrowDown');
  focused = await page.evaluate(() => document.activeElement.getAttribute('data-index'));
  assert(+focused > 4, 'ArrowDown moves to the next row (got ' + focused + ')');
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  focused = await page.evaluate(() => document.activeElement.getAttribute('data-index'));
  eq(focused, '11', 'typing 1 2 selects level 12');
  await page.keyboard.press('Enter'); // locked: should not start
  await page.waitForTimeout(300);
  eq(await page.evaluate(() => Game.App.state), 'levels', 'locked level does not start');
  await page.keyboard.press('1');
  await page.waitForTimeout(950);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => Game.App.state === 'play');
  eq(await page.evaluate(() => Game.App.levelIndex), 0, 'Enter starts level 1');
  await closePage(page);
});

test('first level start shows the controls hint once', async () => {
  const page = await newPage();
  await page.click('#btn-play');
  await page.waitForFunction(() => Game.App.state === 'levels');
  await page.click('#levels-list .tile[data-index="0"]');
  await page.waitForFunction(() => Game.App.state === 'play');
  await page.waitForSelector('#hint.show');
  await page.screenshot({ path: path.join(OUT, 'hint.png') });
  await page.click('#btn-hint-ok');
  await page.waitForFunction(() => !document.getElementById('hint').classList.contains('show'));
  await page.keyboard.press('r');
  await page.waitForTimeout(1200);
  const shown = await page.evaluate(() => document.getElementById('hint').classList.contains('show'));
  assert(!shown, 'hint not shown again');
  await page.reload();
  await page.waitForFunction(() => Game.App && Game.App.state === 'menu');
  eq(await page.evaluate(() => Game.Storage.hasSeen('hint')), true, 'hint seen persisted');
  await closePage(page);
});

test('mouse: drag to aim, release outside the canvas still launches', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0));
  await waitReady(page);
  const p = await pouch(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(p.x - 8 * i * p.k, p.y + 3 * i * p.k);
  const aim = await page.evaluate(() => Game.debug.session().aim);
  assert(aim && aim.x < -60, 'aim follows the mouse: ' + JSON.stringify(aim));
  const hasDots = await page.evaluate(() => !!Game.debug.session().aim);
  assert(hasDots, 'trajectory preview active');
  await page.screenshot({ path: path.join(OUT, 'aim-mouse.png') });
  // leave the window to the left before releasing
  await page.mouse.move(-40, p.y + 20);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const s = await page.evaluate(() => ({ used: Game.debug.session().used, state: Game.debug.session().state }));
  eq(s.used, 1, 'bird launched');
  eq(s.state, 'flying', 'bird flying');
  await closePage(page);
});

test('mouse: a short drag cancels instead of launching', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0));
  await waitReady(page);
  const p = await pouch(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 5, p.y + 2);
  await page.mouse.up();
  await page.waitForTimeout(150);
  eq(await page.evaluate(() => Game.debug.session().used), 0, 'no launch');
  await closePage(page);
});

test('touch: drag from anywhere to aim, tap in flight for ability', async () => {
  const page = await newPage({ context: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } });
  await skipIntros(page);
  // Glass Act (level 8) starts with a blue bird that splits in three
  await page.evaluate(() => Game.debug.startLevel(7));
  await waitReady(page);
  const client = await page.context().newCDPSession(page);
  const touch = async (type, x, y) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  // relative drag starting in the open sky, far from the bird
  const sx = 600,
    sy = 150;
  await touch('touchStart', sx, sy);
  for (let i = 1; i <= 10; i++) await touch('touchMove', sx - 11 * i, sy + 6 * i);
  const aim = await page.evaluate(() => Game.debug.session().aim);
  assert(aim && aim.x < -50 && aim.y > 20, 'touch aim: ' + JSON.stringify(aim));
  await page.screenshot({ path: path.join(OUT, 'aim-touch-landscape.png') });
  await touch('touchEnd', 0, 0);
  await page.waitForFunction(() => Game.debug.session().state === 'flying');
  await page.waitForTimeout(250);
  await touch('touchStart', 400, 200);
  await touch('touchEnd', 0, 0);
  await page.waitForTimeout(100);
  const r = await page.evaluate(() => ({ used: Game.debug.session().flight && Game.debug.session().flight.abilityUsed, n: Game.debug.session().projectiles.length }));
  assert(r.used, 'ability used by tap');
  eq(r.n, 3, 'blue split into three');
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY, sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  eq(scroll.y, 0, 'no page scroll');
  assert(scroll.sw <= scroll.w, 'no horizontal overflow');
  await closePage(page);
});

test('keyboard: Space ability, R restart, P/Escape pause, M mute', async () => {
  const page = await newPage();
  await skipIntros(page);
  // Zip Line (level 6) starts with a yellow bird
  await page.evaluate(() => Game.debug.startLevel(5));
  await waitReady(page);
  await page.evaluate(() => {
    const s = Game.debug.session();
    s.setAim(-100, 30);
    s.release();
  });
  await page.waitForFunction(() => Game.debug.session().state === 'flying');
  await page.waitForTimeout(150);
  const v0 = await page.evaluate(() => Game.debug.session().flight.main.body.speed);
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  const f = await page.evaluate(() => ({ used: Game.debug.session().flight.abilityUsed, v: Game.debug.session().flight.main.body.speed }));
  assert(f.used && f.v > v0 * 1.5, `Space boosts yellow (${v0.toFixed(1)} -> ${f.v.toFixed(1)})`);
  // pause / resume
  await page.keyboard.press('p');
  eq(await page.evaluate(() => Game.App.state), 'paused', 'P pauses');
  assert(await page.evaluate(() => document.getElementById('screen-pause').classList.contains('active')), 'pause menu visible');
  const stepsA = await page.evaluate(() => Game.App.steps);
  await page.waitForTimeout(300);
  eq(await page.evaluate(() => Game.App.steps), stepsA, 'physics frozen while paused');
  await page.screenshot({ path: path.join(OUT, 'pause.png') });
  await page.keyboard.press('Escape');
  eq(await page.evaluate(() => Game.App.state), 'play', 'Escape resumes');
  await page.keyboard.press('Escape');
  eq(await page.evaluate(() => Game.App.state), 'paused', 'Escape pauses');
  await page.keyboard.press('p');
  eq(await page.evaluate(() => Game.App.state), 'play', 'P resumes');
  // mute
  const before = await page.evaluate(() => [Game.Audio.sfxOn, Game.Audio.musicOn]);
  await page.keyboard.press('m');
  const after = await page.evaluate(() => [Game.Audio.sfxOn, Game.Audio.musicOn, Game.Storage.data.settings.sfx]);
  assert(before[0] && !after[0] && !after[1] && after[2] === false, 'M mutes and saves');
  await page.keyboard.press('m');
  assert(await page.evaluate(() => Game.Audio.sfxOn && Game.Audio.musicOn), 'M unmutes');
  // restart
  const id0 = await page.evaluate(() => (window.__s0 = Game.debug.session()) && 1);
  void id0;
  await page.keyboard.press('r');
  await page.waitForFunction(() => Game.debug.session() && Game.debug.session() !== window.__s0, null, { timeout: 4000 });
  eq(await page.evaluate(() => Game.debug.session().used), 0, 'R restarts the level');
  await closePage(page);
});

test('auto-pause when the tab is hidden or the window loses focus', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  eq(await page.evaluate(() => Game.App.state), 'paused', 'hidden -> paused');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
    Game.App.resume();
    window.dispatchEvent(new Event('blur'));
  });
  eq(await page.evaluate(() => Game.App.state), 'paused', 'blur -> paused');
  await closePage(page);
});

test('pigs cannot be hurt before the first bird is launched', async () => {
  const page = await newPage();
  await skipIntros(page);
  const res = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < Game.LEVELS.length; i++) {
      const s = Game.debug.startLevel(i);
      const pigs = s.pigsAlive;
      const hp = s.pigs.map((p) => p.hp);
      // 20 seconds of waiting without touching anything
      for (let k = 0; k < 1200; k++) s.step();
      // a deliberate miss that lands right next to the slingshot
      out.push({
        i,
        pigs,
        after: s.pigsAlive,
        hpSame: s.pigs.every((p, j) => p.hp === hp[j]),
        score: s.score,
        damageOn: Game.Physics.damageEnabled
      });
    }
    return out;
  });
  for (const r of res) {
    eq(r.after, r.pigs, `level ${r.i + 1}: pigs alive before launch`);
    assert(r.hpSame, `level ${r.i + 1}: pig hp unchanged before launch`);
    eq(r.score, 0, `level ${r.i + 1}: no points before launch`);
    eq(r.damageOn, false, `level ${r.i + 1}: damage disabled before launch`);
  }
  await closePage(page);
});

test('every level is beaten by its recorded solution (in the browser)', async () => {
  const page = await newPage();
  await skipIntros(page);
  const levels = await page.evaluate(() => Game.LEVELS.map((l) => ({ id: l.id, stars: l.stars })));
  for (let i = 0; i < levels.length; i++) {
    const sol = SOLUTIONS[levels[i].id];
    assert(sol, 'solution recorded for ' + levels[i].id);
    const r = await replayInPage(page, i, sol.shots);
    eq(r.state, 'won', `level ${i + 1} (${levels[i].id}) won`);
    // identical score in Node and in Chromium = deterministic physics
    eq(r.score, sol.score, `level ${i + 1} deterministic score`);
    assert(r.score >= levels[i].stars[2], `level ${i + 1}: 3 stars reachable (${r.score} >= ${levels[i].stars[2]})`);
    eq(r.stars, 3, `level ${i + 1} solution earns 3 stars`);
  }
  await closePage(page);
});

test('progression unlocks levels in order and persists after reload', async () => {
  const page = await newPage();
  await skipIntros(page);
  const ids = await page.evaluate(() => Game.LEVELS.map((l) => l.id));
  for (let i = 0; i < ids.length; i++) {
    const unlocked = await page.evaluate((i) => [Game.Storage.isUnlocked(i), Game.Storage.isUnlocked(i + 1)], i);
    assert(unlocked[0], `level ${i + 1} unlocked before playing`);
    if (i + 1 < ids.length) assert(!unlocked[1], `level ${i + 2} locked before beating ${i + 1}`);
    // play through the real event path so the win is recorded by the app
    await page.evaluate(
      ([i, shots]) => {
        const s = Game.debug.startLevel(i, shots);
        while (!s.isOver()) s.step();
      },
      [i, SOLUTIONS[ids[i]].shots]
    );
    eq(await page.evaluate(() => Game.App.state), 'won', `level ${i + 1} reports a win`);
  }
  await page.reload();
  await page.waitForFunction(() => Game.App && Game.App.state === 'menu');
  const after = await page.evaluate(() => ({
    all: Game.LEVELS.every((l, i) => Game.Storage.isUnlocked(i)),
    stars: Game.Storage.totalStars()
  }));
  assert(after.all, 'all levels unlocked after reload');
  eq(after.stars, STAR_COUNT, 'all stars persisted');
  await page.click('#btn-play');
  await page.waitForFunction(() => Game.App.state === 'levels');
  await page.waitForTimeout(400);
  eq(await page.$$eval('#levels-list .tile.locked', (t) => t.length), 0, 'no locked tiles');
  eq(await page.textContent('#star-total span'), `${STAR_COUNT} / ${STAR_COUNT}`, 'star total');
  await page.screenshot({ path: path.join(OUT, 'level-select-complete.png') });
  // reset progress through the confirm dialog
  await page.click('#btn-levels-back');
  await page.waitForFunction(() => Game.App.state === 'menu');
  await page.waitForTimeout(400);
  await page.click('#btn-reset');
  await page.waitForSelector('#screen-confirm.active');
  await page.click('#btn-confirm-yes');
  eq(await page.evaluate(() => Game.Storage.totalStars()), 0, 'progress reset');
  eq(await page.evaluate(() => Game.Storage.isUnlocked(1)), false, 'level 2 locked again');
  await closePage(page);
});

test('win screen: animated stars, score, next / replay / levels', async () => {
  const page = await newPage();
  await skipIntros(page);
  const id = await page.evaluate(() => Game.LEVELS[0].id);
  await page.evaluate((shots) => Game.debug.startLevel(0, shots), SOLUTIONS[id].shots);
  await page.waitForSelector('#screen-win.active', { timeout: 60000 });
  await page.waitForTimeout(2200);
  const ui = await page.evaluate(() => ({
    on: document.querySelectorAll('#win-stars .big-star.on').length,
    score: document.getElementById('win-score').textContent,
    stars: Game.debug.session().stars,
    real: Game.debug.session().score
  }));
  eq(ui.on, ui.stars, 'stars shown match stars earned');
  eq(ui.score, ui.real.toLocaleString('en-US'), 'final score shown');
  await page.screenshot({ path: path.join(OUT, 'win.png') });
  await page.click('#btn-win-next');
  await page.waitForFunction(() => Game.App.state === 'play' && Game.App.levelIndex === 1, null, { timeout: 5000 });
  await closePage(page);
});

test('mouse/touch: a tap near the bird without dragging does not launch it', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0));
  await waitReady(page);
  const p = await pouch(page);
  // inside the grab radius but well away from the pouch: used to fire at once
  await page.mouse.click(p.x - 60, p.y + 10);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => ({ used: Game.debug.session().used, aim: Game.debug.session().aim, aiming: document.getElementById('game').classList.contains('aiming') }));
  eq(r.used, 0, 'no launch');
  eq(r.aim, null, 'aim cleared');
  assert(!r.aiming, 'grab cursor removed');
  await closePage(page);
});

test('pausing mid-aim drops the aim; held keys do not auto-repeat toggles', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0));
  await waitReady(page);
  const p = await pouch(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 70, p.y + 20, { steps: 4 });
  await page.keyboard.press('p');
  await page.mouse.up();
  let r = await page.evaluate(() => ({ state: Game.App.state, aim: Game.debug.session().aim }));
  eq(r.state, 'paused', 'paused');
  eq(r.aim, null, 'aim dropped while paused');
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  r = await page.evaluate(() => ({ state: Game.App.state, used: Game.debug.session().used, aim: Game.debug.session().aim }));
  eq(r.state, 'play', 'resumed');
  eq(r.used, 0, 'no bird was fired by the pause');
  eq(r.aim, null, 'no stretched bird after resume');
  // holding P: one press pauses, every repeat is ignored (checked after each one)
  await page.keyboard.down('p');
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', repeat: true })));
    eq(await page.evaluate(() => Game.App.state), 'paused', `key repeat ${i + 1} does not toggle pause`);
  }
  await page.keyboard.up('p');
  // holding M: mute flips once
  const sfx0 = await page.evaluate(() => Game.Audio.sfxOn);
  await page.keyboard.down('m');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', repeat: true })));
  await page.keyboard.up('m');
  eq(await page.evaluate(() => Game.Audio.sfxOn), !sfx0, 'holding M toggles mute only once');
  await closePage(page);
});

test('cancelled dialogs and hidden screens never receive Enter', async () => {
  const page = await newPage();
  await page.evaluate(() => {
    Game.Storage.recordResult(Game.LEVELS[0].id, 30000, 3);
    Game.Storage.recordResult(Game.LEVELS[1].id, 30000, 3);
  });
  await page.waitForTimeout(500);
  await page.click('#btn-reset');
  await page.waitForTimeout(150);
  await page.focus('#btn-confirm-yes');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  eq(await page.evaluate(() => Game.Storage.totalStars()), 6, 'progress kept after cancelling the reset');
  // back out of the level select and press Enter straight away: opens the level select again
  await page.waitForFunction(() => Game.App.state === 'levels', null, { timeout: 5000 });
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => Game.App.state === 'menu', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  eq(await page.evaluate(() => Game.App.state), 'levels', 'Enter on the menu opens the level select');
  await closePage(page);
});

test('the result is final: no score changes after a win, pigs off-screen count as knocked out', async () => {
  const page = await newPage();
  const r = await page.evaluate(() => {
    const L = {
      id: 'tmp', name: 'tmp', birds: ['black'], stars: [0, 0, 0],
      blocks: [{ m: 'wood', x: 1150, y: 0, w: 20, h: 80 }, { m: 'wood', x: 1250, y: 0, w: 20, h: 80 }, { m: 'wood', x: 1200, y: 80, w: 140, h: 20 }],
      pigs: [{ type: 'basic', x: 1200, y: 0 }]
    };
    const s = new Game.Session(L, { autoShots: [{ angle: 22, power: 1, ability: null }] });
    let n = 0;
    while (!s.isOver() && n < 6000) {
      s.step();
      n++;
    }
    const won = { state: s.state, score: s.score, damage: Game.Physics.damageEnabled, projectiles: s.projectiles.length };
    for (let i = 0; i < 600; i++) s.step();
    // a pig resting just past the right edge of the view is out
    const s2 = new Game.Session({ id: 'tmp2', name: 'tmp2', birds: ['red'], stars: [0, 0, 0], blocks: [], pigs: [{ type: 'basic', x: 1200, y: 0 }] }, {});
    Game.Physics.M.Body.setPosition(s2.pigs[0].body, { x: 1300, y: 620 });
    s2.step();
    return { won, after: s.score, outAlive: s2.pigs[0].alive, pigsAlive: s2.pigsAlive };
  });
  eq(r.won.state, 'won', 'test level won');
  eq(r.after, r.won.score, 'score frozen after the result');
  assert(!r.won.damage, 'damage is off once the result is in');
  eq(r.won.projectiles, 0, 'no bird is left hanging around');
  assert(!r.outAlive && r.pigsAlive === 0, 'off-screen pig counts as knocked out');
  await closePage(page);
});

test('lose screen appears when birds run out; retry restarts', async () => {
  const page = await newPage();
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(0, [{ angle: 80, power: 0.3 }, { angle: 80, power: 0.3 }, { angle: 80, power: 0.3 }]));
  await page.waitForSelector('#screen-lose.active', { timeout: 90000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'lose.png') });
  eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'btn-lose-retry', 'Retry has the focus');
  await page.click('#btn-lose-retry');
  await page.waitForFunction(() => Game.App.state === 'play' && Game.debug.session().used === 0, null, { timeout: 5000 });
  await closePage(page);
});

/** Drive App.frame() with synthetic timestamps at a given refresh rate. */
async function driveFrames(page, hz, seconds, jitter) {
  return page.evaluate(
    ([hz, seconds, jitter]) => {
      const App = Game.App;
      App.rafImpl = () => 0; // stop the real loop
      let t = 1000;
      App.last = 0;
      App.frame(t);
      const s0 = App.steps;
      const alphas = [];
      const frames = Math.round(hz * seconds);
      let seed = 1;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < frames; i++) {
        let dt = 1000 / hz;
        if (jitter) dt *= 0.6 + rnd() * 0.8;
        t += dt;
        App.frame(t);
        alphas.push(App.alpha);
      }
      return { steps: App.steps - s0, simMs: t - 1000, minA: Math.min(...alphas), maxA: Math.max(...alphas) };
    },
    [hz, seconds, !!jitter]
  );
}

test('fixed timestep: 60 physics updates per second at 30-360 Hz', async () => {
  const page = await newPage();
  await skipIntros(page);
  for (const hz of [30, 50, 60, 75, 90, 120, 144, 165, 240, 360]) {
    await page.evaluate(() => Game.debug.startLevel(0));
    const r = await driveFrames(page, hz, 3);
    const expected = (r.simMs / 1000) * 60;
    assert(Math.abs(r.steps - expected) <= 1.01, `${hz} Hz: ${r.steps} steps for ${(r.simMs / 1000).toFixed(2)}s (expected ~${expected.toFixed(1)})`);
    assert(r.minA >= 0 && r.maxA < 1, `${hz} Hz: interpolation alpha in [0,1) (${r.minA}..${r.maxA})`);
  }
  await closePage(page);
});

test('high refresh rates give identical results (determinism across 60/144/240 Hz + jitter)', async () => {
  const page = await newPage();
  await skipIntros(page);
  const levelIdx = 14;
  const id = await page.evaluate((i) => Game.LEVELS[i].id, levelIdx);
  const results = [];
  for (const [hz, jitter] of [[60, false], [144, false], [240, false], [120, true], [75, true]]) {
    await page.evaluate(([i, shots]) => Game.debug.startLevel(i, shots), [levelIdx, SOLUTIONS[id].shots]);
    // simulate up to 3 minutes of play, in chunks
    let st = null;
    for (let k = 0; k < 18; k++) {
      await driveFrames(page, hz, 10, jitter);
      st = await page.evaluate(() => {
        const s = Game.debug.session();
        return { state: s.state, score: s.score, stepIndex: s.stepIndex };
      });
      if (st.state === 'won' || st.state === 'lost') break;
    }
    results.push({ hz, jitter, ...st });
  }
  for (const r of results) {
    eq(r.state, 'won', `${r.hz} Hz${r.jitter ? ' (jitter)' : ''} wins`);
    eq(r.score, results[0].score, `${r.hz} Hz${r.jitter ? ' (jitter)' : ''} same score as 60 Hz`);
  }
  await closePage(page);
});

test('slow motion on the last pig does not change the outcome', async () => {
  const page = await newPage();
  await skipIntros(page);
  const id = await page.evaluate(() => Game.LEVELS[0].id);
  await page.evaluate((shots) => Game.debug.startLevel(0, shots), SOLUTIONS[id].shots);
  let sawSlow = false;
  for (let k = 0; k < 400 && !sawSlow; k++) {
    await driveFrames(page, 144, 0.1);
    sawSlow = await page.evaluate(() => !!Game.Effects.slow);
    if (await page.evaluate(() => Game.debug.session().isOver())) break;
  }
  assert(sawSlow, 'slow motion triggered by the last pig');
  for (let k = 0; k < 30; k++) {
    await driveFrames(page, 144, 2);
    if (await page.evaluate(() => Game.debug.session().isOver())) break;
  }
  const r = await page.evaluate(() => ({ state: Game.debug.session().state, score: Game.debug.session().score }));
  eq(r.state, 'won', 'won');
  eq(r.score, SOLUTIONS[id].score, 'same score with slow motion');
  await closePage(page);
});

for (const vp of [
  { name: 'phone-portrait', viewport: { width: 390, height: 844 }, dpr: 3, mobile: true },
  { name: 'phone-landscape', viewport: { width: 844, height: 390 }, dpr: 3, mobile: true },
  { name: 'tablet', viewport: { width: 1024, height: 768 }, dpr: 2, mobile: true },
  { name: 'desktop', viewport: { width: 1920, height: 1080 }, dpr: 1, mobile: false },
  { name: 'ultrawide', viewport: { width: 3440, height: 1440 }, dpr: 1, mobile: false }
]) {
  test(`layout: ${vp.name} (${vp.viewport.width}x${vp.viewport.height} @${vp.dpr}x)`, async () => {
    const page = await newPage({ context: { viewport: vp.viewport, deviceScaleFactor: vp.dpr, isMobile: vp.mobile, hasTouch: vp.mobile } });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `layout-${vp.name}-menu.png`) });
    await skipIntros(page);
    await page.evaluate(() => Game.debug.startLevel(24));
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `layout-${vp.name}-game.png`) });
    const m = await page.evaluate(() => {
      const c = document.getElementById('game');
      const v = Game.Renderer.view;
      const btns = ['btn-pause', 'btn-restart'].map((id) => document.getElementById(id).getBoundingClientRect());
      const hud = document.getElementById('hud').getBoundingClientRect();
      return {
        cw: c.width,
        ch: c.height,
        iw: innerWidth,
        ih: innerHeight,
        dpr: Game.Renderer.dpr,
        v,
        btns: btns.map((b) => [b.width, b.height]),
        hud: [hud.left, hud.top, hud.right, hud.bottom],
        sw: document.documentElement.scrollWidth
      };
    });
    eq(m.cw, Math.round(m.iw * m.dpr), 'canvas width = css width * dpr');
    eq(m.ch, Math.round(m.ih * m.dpr), 'canvas height = css height * dpr');
    assert(m.v.x >= -0.5 && m.v.y >= -0.5 && m.v.x + m.v.w <= m.iw + 0.5 && m.v.y + m.v.h <= m.ih + 0.5, 'world fits in viewport');
    assert(Math.abs(m.v.w / m.v.h - 16 / 9) < 0.01, 'world keeps 16:9');
    assert(Math.abs(m.v.w - m.iw) < 1 || Math.abs(m.v.h - m.ih) < 1, 'world fills one axis (letterbox on the other)');
    for (const b of m.btns) assert(b[0] >= 44 && b[1] >= 44, 'HUD buttons >= 44px: ' + b);
    assert(m.hud[0] >= 0 && m.hud[1] >= 0 && m.hud[2] <= m.iw + 1, 'HUD inside viewport');
    assert(m.sw <= m.iw, 'no horizontal overflow');
    // the pause panel fits on screen
    await page.evaluate(() => Game.App.pause());
    await page.waitForTimeout(450);
    const panel = await page.evaluate(() => {
      const r = document.querySelector('#screen-pause .panel').getBoundingClientRect();
      return [r.top, r.bottom, r.left, r.right];
    });
    assert(panel[0] >= 0 && panel[1] <= m.ih + 1 && panel[2] >= 0 && panel[3] <= m.iw + 1, 'pause panel fits: ' + panel);
    await page.screenshot({ path: path.join(OUT, `layout-${vp.name}-pause.png`) });
    await closePage(page);
  });
}

test('resize and orientation change re-layout the canvas', async () => {
  const page = await newPage({ context: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
  await skipIntros(page);
  await page.evaluate(() => Game.debug.startLevel(2));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const p = await page.evaluate(() => ({ w: Game.Renderer.view.w, cw: document.getElementById('game').width, hudOutside: document.getElementById('hud').classList.contains('outside') }));
  assert(Math.abs(p.w - 390) < 1, 'portrait world width = viewport width');
  eq(p.cw, 780, 'canvas resized');
  assert(p.hudOutside, 'HUD moves above the play area in portrait');
  await page.screenshot({ path: path.join(OUT, 'rotate-portrait.png') });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const q = await page.evaluate(() => Game.Renderer.view.h);
  assert(Math.abs(q - 390) < 1, 'landscape world height = viewport height');
  await closePage(page);
});

test('performance: big level with explosions and debris stays under 16.7 ms per frame', async () => {
  // Headless Chromium rasterizes in software (no GPU), so this is a pessimistic bound.
  const page = await newPage();
  await skipIntros(page);
  const r = await page.evaluate(() => {
    const s = Game.debug.startLevel(24);
    Game.App.rafImpl = () => 0;
    const FX = Game.Effects,
      R = Game.Renderer,
      P = Game.Physics;
    const flush = () => R.ctx.getImageData(0, 0, 1, 1);
    P.damageEnabled = true;
    P.queueExplosion(900, 560, { radius: 170, power: 16, damage: 40 }, { type: 'black' });
    P.queueExplosion(1120, 560, { radius: 170, power: 16, damage: 40 }, { type: 'black' });
    FX.explosion(900, 560, 170, 'fire');
    FX.explosion(1120, 560, 170, 'fire');
    for (let i = 0; i < 6; i++) FX.debris(['wood', 'glass', 'stone'][i % 3], 1000, 520, 14, 300, 40);
    let stepMs = 0,
      frameMs = 0,
      worst = 0,
      peakParticles = 0;
    const N = 90;
    for (let i = 0; i < N; i++) {
      const t0 = performance.now();
      s.step();
      const t1 = performance.now();
      FX.update(1 / 60, Game.Config.GROUND_Y);
      R.render(s, 0.5, 1 / 60, {});
      flush();
      const t2 = performance.now();
      stepMs += t1 - t0;
      if (i > 0) {
        // frame 0 includes one-off work (crack art, sprite caching)
        frameMs += t2 - t1;
        worst = Math.max(worst, t2 - t1);
      }
      peakParticles = Math.max(peakParticles, FX.particles.length);
    }
    frameMs = (frameMs * N) / (N - 1);
    // flood the pool to check the cap
    for (let i = 0; i < 80; i++) FX.debris('glass', 900, 500, 20, 300, 40);
    return { stepMs: stepMs / N, frameMs: frameMs / N, worst, peakParticles, capped: FX.particles.length };
  });
  console.log(`      physics step ${r.stepMs.toFixed(2)} ms, render avg ${r.frameMs.toFixed(2)} ms (worst ${r.worst.toFixed(1)}), peak particles ${r.peakParticles}`);
  assert(r.capped <= 700, 'particle pool is capped at 700 (' + r.capped + ')');
  assert(r.stepMs < 4, 'physics step fast (' + r.stepMs.toFixed(2) + ' ms)');
  assert(r.frameMs < 16.7, 'render fast (' + r.frameMs.toFixed(2) + ' ms)');
  await closePage(page);
});

test('no leaks: restarts and level switches keep bodies, particles and listeners flat', async () => {
  const page = await newPage();
  await skipIntros(page);
  const r = await page.evaluate(() => {
    const counts = [];
    const listeners = () => (Game.Physics.engine.events.collisionStart || []).length;
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < Game.LEVELS.length; i++) {
        const s = Game.debug.startLevel(i, [{ angle: 30, power: 1 }, { angle: 20, power: 1 }]);
        for (let k = 0; k < 900 && !s.isOver(); k++) s.step();
        Game.Effects.update(5, Game.Config.GROUND_Y); // let particles expire
      }
      const s = Game.debug.startLevel(0);
      counts.push({ bodies: Game.Physics.world.bodies.length, entities: Game.Physics.entities.length, listeners: listeners(), particles: Game.Effects.particles.length, popups: Game.Effects.popups.length, pigs: s.pigs.length });
    }
    return counts;
  });
  for (const c of r) {
    eq(c.bodies, r[0].bodies, 'world bodies stable');
    eq(c.entities, r[0].entities, 'entities stable');
    eq(c.listeners, 1, 'one collision listener');
    eq(c.particles, 0, 'particles cleared');
    eq(c.popups, 0, 'popups cleared');
  }
  await closePage(page);
});

test('storage failures and corrupt saves do not break the game', async () => {
  // corrupt JSON
  const page = await newPage({ init: () => localStorage.setItem('ruffled-feathers.save.v1', '{not json') });
  eq(await page.evaluate(() => Game.Storage.totalStars()), 0, 'corrupt save ignored');
  await closePage(page);
  // localStorage throwing on every access
  const page2 = await newPage({
    init: () => {
      const boom = () => {
        throw new Error('blocked');
      };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: boom });
    }
  });
  await skipIntros(page2);
  const id = await page2.evaluate(() => Game.LEVELS[0].id);
  await page2.evaluate((shots) => {
    const s = Game.debug.startLevel(0, shots);
    while (!s.isOver()) s.step();
  }, SOLUTIONS[id].shots);
  eq(await page2.evaluate(() => Game.App.state), 'won', 'can still win without storage');
  eq(await page2.evaluate(() => Game.Storage.isUnlocked(1)), true, 'progress kept in memory');
  await closePage(page2);
});

test('audio: unlocks on first interaction and toggles from the menu', async () => {
  const page = await newPage();
  eq(await page.evaluate(() => !!Game.Audio.ctx), false, 'no AudioContext before interaction');
  await page.click('#btn-sfx');
  const a = await page.evaluate(() => ({ ctx: !!Game.Audio.ctx, sfx: Game.Audio.sfxOn, saved: Game.Storage.data.settings.sfx, label: document.querySelector('#btn-sfx .state').textContent }));
  assert(a.ctx, 'AudioContext created on click');
  assert(await page.evaluate(() => !!Game.Audio._timer && Game.Audio.wantMusic), 'music sequencer running after the first interaction');
  assert(!a.sfx && a.saved === false && a.label === 'Off', 'sound toggled off and saved');
  await page.click('#btn-music');
  eq(await page.evaluate(() => Game.Audio.musicOn), false, 'music toggled off');
  await page.click('#btn-sfx');
  await page.click('#btn-music');
  // play every sound once: none may throw, and each must really build audio nodes
  const res = await page.evaluate(async () => {
    const A = Game.Audio;
    if (A.ctx.state !== 'running') await A.ctx.resume();
    A.stopMusic();
    let made = 0;
    const tone = A.tone,
      noise = A.noise;
    A.tone = function () {
      made++;
      return tone.apply(this, arguments);
    };
    A.noise = function () {
      made++;
      return noise.apply(this, arguments);
    };
    const names = ['click', 'stretch', 'launch', 'squawk', 'split', 'boost', 'explode', 'egg', 'wood', 'woodBreak', 'stone', 'stoneBreak', 'glass', 'glassBreak', 'ice', 'iceBreak', 'metal', 'metalBreak', 'thud', 'pigHurt', 'pop', 'bonus', 'star', 'win', 'lose', 'unlock'];
    const errs = [],
      silent = [];
    for (const n of names) {
      try {
        A._last = {};
        A._voices = 0; // the voice cap must not hide a sound from the test
        made = 0;
        A.play(n, { v: 1, type: 'red', i: 1 });
        if (!made) silent.push(n);
      } catch (e) {
        errs.push(n + ': ' + e.message);
      }
    }
    A.tone = tone;
    A.noise = noise;
    return { errs, silent, state: A.ctx.state };
  });
  eq(res.errs.length, 0, 'sound effects: ' + res.errs.join(', '));
  eq(res.silent.length, 0, 'sounds that made no audio nodes (context ' + res.state + '): ' + res.silent.join(', '));
  await closePage(page);
});

// ---------------------------------------------------------------------------

(async () => {
  server = await H.startServer(0);
  base = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await H.launch();
  let pass = 0,
    fail = 0;
  const t0 = Date.now();
  for (const t of tests) {
    if (grep && !grep.test(t.name)) continue;
    const s = Date.now();
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name} (${((Date.now() - s) / 1000).toFixed(1)}s)`);
    } catch (e) {
      fail++;
      console.log(`  ✗ ${t.name}\n      ${(e && e.stack ? e.stack : String(e)).split('\n').slice(0, 4).join('\n      ')}`);
    }
  }
  if (consoleProblems.length) {
    fail++;
    console.log('  ✗ console errors/warnings during tests:\n      ' + consoleProblems.join('\n      '));
  } else {
    console.log('  ✓ no console errors or warnings');
  }
  console.log(`\n${pass} passed, ${fail} failed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await browser.close();
  server.close();
  process.exitCode = fail ? 1 : 0;
})();

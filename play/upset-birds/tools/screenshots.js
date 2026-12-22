#!/usr/bin/env node
/*
 * screenshots.js — capture a fixed set of scenes for visual review.
 *
 *   node tools/screenshots.js <outDir> [--only name1,name2] [--levels id1,id2]
 *                             [--extra file1.js,file2.js]
 *
 * --levels adds one "level-<id>" scene per level id; --extra injects scripts
 * (for example a theme or level pack under development) after the page loads.
 *
 * Scenes are driven deterministically: the real requestAnimationFrame loop is
 * replaced by synthetic 60 Hz frames, gameplay uses recorded solutions, so the
 * same scene can be captured before and after a visual change and compared.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const H = require('../tests/helpers');

const SOLUTIONS = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'tests', 'solutions.json'), 'utf8'));

/** Drive N synthetic 60 Hz frames inside the page. */
async function frames(page, n) {
  await page.evaluate((n) => {
    const App = Game.App;
    App.rafImpl = () => 0;
    // the synthetic clock is the only clock: drop the real frame that may still
    // be queued and make the next frame continue from synthetic time
    if (App._rafId) cancelAnimationFrame(App._rafId);
    if (!window.__t) window.__t = 1000;
    App.last = window.__t;
    for (let i = 0; i < n; i++) {
      window.__t += 1000 / 60;
      App.frame(window.__t);
    }
  }, n);
}

async function skipIntros(page) {
  await page.evaluate(() => {
    Game.Storage.markSeen('hint');
    ['red', 'blue', 'yellow', 'black', 'white', 'big'].forEach((b) => Game.Storage.markSeen('bird', b));
  });
}

async function levelIndex(page, id) {
  return page.evaluate((id) => Game.Levels.indexOf(id), id);
}

/** Start a level (optionally with scripted shots) and let it settle a little. */
async function startLevel(page, id, shots) {
  const i = await levelIndex(page, id);
  if (i < 0) throw new Error('unknown level ' + id);
  await page.evaluate(([i, shots]) => Game.debug.startLevel(i, shots || null), [i, shots || null]);
  await frames(page, 70);
  return i;
}

/** Run a scripted level until fn(session) is true or maxFrames pass. */
async function runUntil(page, cond, maxFrames) {
  for (let f = 0; f < maxFrames; f += 4) {
    await frames(page, 4);
    const ok = await page.evaluate(cond);
    if (ok) return true;
  }
  return false;
}

const SCENES = [
  {
    name: 'menu',
    run: async (page) => {
      await frames(page, 90);
    }
  },
  {
    name: 'level-select',
    run: async (page) => {
      // a little progress so stars show
      await page.evaluate(() => {
        const L = Game.LEVELS;
        for (let i = 0; i < Math.min(7, L.length); i++) Game.Storage.recordResult(L[i].id, 30000 + i * 1000, (i % 3) + 1);
      });
      await page.click('#btn-play');
      await page.waitForFunction(() => Game.App.state === 'levels');
      await page.waitForTimeout(700);
      await frames(page, 10);
    }
  },
  { name: 'meadow-m5', run: (page) => startLevel(page, 'm5') },
  { name: 'desert-d4', run: (page) => startLevel(page, 'd4') },
  { name: 'ice-i5', run: (page) => startLevel(page, 'i5') },
  { name: 'sunset-s2', run: (page) => startLevel(page, 's2') },
  { name: 'night-n5', run: (page) => startLevel(page, 'n5') },
  { name: 'jungle-j3', run: (page) => startLevel(page, 'j3') },
  { name: 'autumn-a3', run: (page) => startLevel(page, 'a3') },
  { name: 'harbor-h3', run: (page) => startLevel(page, 'h3') },
  { name: 'volcano-v3', run: (page) => startLevel(page, 'v3') },
  { name: 'citadel-c5', run: (page) => startLevel(page, 'c5') },
  {
    name: 'aiming',
    run: async (page) => {
      await startLevel(page, 'm2');
      await page.evaluate(() => Game.debug.session().setAim(-92, 38));
      await frames(page, 6);
    }
  },
  {
    name: 'split-in-flight',
    run: async (page) => {
      await startLevel(page, 'd3', SOLUTIONS.d3 && SOLUTIONS.d3.shots);
      await runUntil(page, () => {
        const s = Game.debug.session();
        return s.flight && s.flight.abilityUsed;
      }, 600);
      await frames(page, 14);
    }
  },
  {
    name: 'explosion',
    run: async (page) => {
      await startLevel(page, 'i2', SOLUTIONS.i2 && SOLUTIONS.i2.shots);
      await runUntil(page, () => Game.Effects.particles.some((p) => p.kind === 'flashball'), 900);
      await frames(page, 5);
    }
  },
  {
    name: 'impact-debris',
    run: async (page) => {
      await startLevel(page, 'm1', SOLUTIONS.m1 && SOLUTIONS.m1.shots);
      await runUntil(page, () => Game.debug.session().stats.destroyed > 0, 600);
      await frames(page, 8);
    }
  },
  {
    name: 'win',
    run: async (page) => {
      await startLevel(page, 'm1', SOLUTIONS.m1 && SOLUTIONS.m1.shots);
      await runUntil(page, () => Game.App.state === 'won', 2400);
      await page.waitForTimeout(800);
      await frames(page, 140);
      await page.waitForTimeout(1800);
    }
  },
  {
    name: 'phone-landscape',
    context: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    run: (page) => startLevel(page, 'n3')
  }
];

async function main() {
  const out = path.resolve(process.argv[2] || path.join(H.ROOT, 'test-output', 'shots'));
  const onlyArg = process.argv.indexOf('--only');
  const only = onlyArg > 0 ? process.argv[onlyArg + 1].split(',') : null;
  const extra = process.argv.indexOf('--levels');
  const extraLevels = extra > 0 ? process.argv[extra + 1].split(',') : [];
  const scriptsArg = process.argv.indexOf('--extra');
  const scripts = scriptsArg > 0 ? process.argv[scriptsArg + 1].split(',').map((f) => path.resolve(f)) : [];
  fs.mkdirSync(out, { recursive: true });
  const server = await H.startServer(0);
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await H.launch();
  const scenes = SCENES.concat(extraLevels.map((id) => ({ name: 'level-' + id, extra: true, run: (page) => startLevel(page, id) })));
  for (const sc of scenes) {
    if (only && !only.includes(sc.name) && !sc.extra) continue;
    if (!only && extraLevels.length && !sc.extra) continue;
    const ctx = await browser.newContext(sc.context || { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    await H.routeMatter(ctx);
    // seeded randomness for particles and ambient life, so a scene renders the
    // same pixels every run (the simulation itself never uses Math.random)
    await ctx.addInitScript(() => {
      let seed = 1234567;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      window.__reseed = () => {
        seed = 1234567;
      };
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForFunction(() => window.Game && Game.App && Game.App.state === 'menu');
    // stop the real animation loop: from here on only synthetic frames run
    await page.evaluate(() => {
      Game.App.rafImpl = () => 0;
      if (Game.App._rafId) cancelAnimationFrame(Game.App._rafId);
      window.__t = 1000;
      Game.App.last = window.__t;
      // forget whatever the real frames animated so far
      window.__reseed();
      Game.Renderer.time = 0;
      Game.Renderer._initClouds();
      Game.Renderer._initAmbient();
    });
    for (const s of scripts) await page.addScriptTag({ path: s });
    if (sc.name !== 'menu') await skipIntros(page);
    try {
      await sc.run(page);
      await page.screenshot({ path: path.join(out, sc.name + '.png'), animations: 'disabled' });
      console.log('captured', sc.name, errors.length ? 'ERRORS: ' + errors.join('; ') : '');
      if (errors.length) process.exitCode = 1;
    } catch (e) {
      console.log('FAILED', sc.name, e.message);
      process.exitCode = 1;
    }
    await ctx.close();
  }
  await browser.close();
  server.close();
}

main();

/*
 * headless.js — runs the game's simulation core (config, levels, physics,
 * game) in Node without a browser. Used by validate-levels.js and tests.
 *
 *   const H = require('./headless');
 *   const Game = H.load();
 *   const s = new Game.Session(Game.LEVELS[0], { autoShots: [...] });
 *   while (!s.isOver()) s.step();
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const CORE_FILES = ['config.js', 'levels.js', 'physics.js', 'game.js'];

function requireMatter() {
  const candidates = [
    'matter-js',
    path.join(ROOT, 'node_modules', 'matter-js'),
    process.env.MATTER_JS_PATH || ''
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      return require(c);
    } catch (e) {
      /* try next */
    }
  }
  throw new Error('matter-js not found. Run "npm install" in the project root.');
}

// Deterministic sin/cos (js/detmath.js) for this Node realm, where Matter.js
// runs, so the tools simulate exactly what every browser does.
const DETMATH = path.join(ROOT, 'js', 'detmath.js');
vm.runInThisContext(fs.readFileSync(DETMATH, 'utf8'), { filename: DETMATH });

function load(options) {
  options = options || {};
  const Matter = requireMatter();
  const ctx = { console, Matter, setTimeout, clearTimeout };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(DETMATH, 'utf8'), ctx, { filename: DETMATH });
  for (const f of CORE_FILES) {
    const file = path.join(ROOT, 'js', f);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  }
  // Extra level packs: options.levelsFile, or RF_LEVELS_FILE (comma-separated)
  // so the command-line tools can check levels that are still in development.
  const extra = []
    .concat(options.levelsFile || [])
    .concat(process.env.RF_LEVELS_FILE ? process.env.RF_LEVELS_FILE.split(',') : []);
  // Remember levels a pack tried to register but that failed validation, so
  // the tools can report them instead of silently skipping them.
  const G = ctx.Game;
  const register = G.Levels.register;
  G.__rejected = [];
  G.Levels.register = function (level) {
    const problems = G.Levels.validate(level);
    const r = register.call(this, level);
    if (r < 0 && problems.length) G.__rejected.push({ id: level && level.id, problems });
    return r;
  };
  for (const f of extra) {
    vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  }
  ctx.Game.Physics.init();
  return ctx.Game;
}

/** Run a session until it ends (or maxSteps). Returns a summary. */
function play(Game, level, shots, maxSteps) {
  const s = new Game.Session(level, { autoShots: shots });
  const limit = maxSteps || 60 * 120;
  let n = 0;
  while (!s.isOver() && n < limit) {
    s.step();
    n++;
  }
  return {
    session: s,
    won: s.state === 'won',
    lost: s.state === 'lost',
    score: s.score,
    stars: s.stars,
    pigsAlive: s.pigsAlive,
    used: s.used,
    steps: n
  };
}

module.exports = { load, play, ROOT };

#!/usr/bin/env node
/*
 * validate-levels.js — headless level checker and solver.
 *
 * For every level it checks:
 *   1. Data: the level passes Game.Levels.validate().
 *   2. Stability: after load, with every body woken up, nothing drifts or
 *      topples on its own.
 *   3. Safety: no pig is defeated before the first launch, and a launch that
 *      misses everything does not collapse the structure.
 *   4. Solvability: a beam search over (angle, power, ability timing) finds a
 *      sequence of shots that defeats every pig with the birds provided.
 *   5. Stars: thresholds are ordered, 1 star is guaranteed on any win, and the
 *      3-star score was actually reached by the solver.
 *
 * Usage:
 *   node tools/validate-levels.js                 # all levels
 *   node tools/validate-levels.js --level 7       # one level (1-based index or id)
 *   node tools/validate-levels.js --quick         # skip the solver
 *   node tools/validate-levels.js --write         # save solutions to tests/solutions.json
 *   node tools/validate-levels.js --jobs 4        # parallel workers
 *   node tools/validate-levels.js --deep          # wider search for very hard levels
 *
 * Environment: RF_LEVELS_FILE=pack.js loads an extra level pack after
 * js/levels.js; RF_SOLUTIONS_FILE=file.json reads/writes solutions elsewhere.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const H = require('./headless');

const SOLUTIONS_FILE = process.env.RF_SOLUTIONS_FILE || path.join(H.ROOT, 'tests', 'solutions.json');

// ---------------------------------------------------------------------------
// Checks (run inside a worker)
// ---------------------------------------------------------------------------

function checkStability(Game, level) {
  const s = new Game.Session(level, {});
  const P = Game.Physics;
  const M = P.M;
  const start = P.entities
    .filter((e) => !e.body.isStatic)
    .map((e) => ({ e, x: e.body.position.x, y: e.body.position.y, a: e.body.angle }));
  for (const st of start) M.Sleeping.set(st.e.body, false);
  for (let i = 0; i < 600; i++) P.step();
  let drift = 0,
    spin = 0,
    worst = null;
  for (const st of start) {
    if (!st.e.alive) {
      drift = Infinity;
      worst = st.e;
      continue;
    }
    const d = Math.hypot(st.e.body.position.x - st.x, st.e.body.position.y - st.y);
    const r = Math.abs(st.e.body.angle - st.a);
    if (d > drift) {
      drift = d;
      worst = st.e;
    }
    spin = Math.max(spin, r);
  }
  return {
    settleDrift: s.settleDrift,
    drift,
    spin,
    worst: worst ? `${worst.kind}:${worst.mat || worst.type}@${Math.round(worst.body.position.x)}` : null
  };
}

function checkSafety(Game, level) {
  // a) idle for 30 s: nobody may die before a bird is flung
  const s = new Game.Session(level, {});
  const pigs = s.pigsAlive;
  for (let i = 0; i < 1800; i++) s.step();
  const idleOk = s.pigsAlive === pigs && s.score === 0;
  // b) a deliberate miss (a short lob that lands near the slingshot). Damage
  // is on from then on, so wake every body and let the level run: a structure
  // that only stands while asleep would now collapse and do damage.
  const r = H.play(Game, level, [{ angle: 80, power: 0.3 }], 60 * 12);
  const ms = r.session;
  for (const e of Game.Physics.entities) if (!e.body.isStatic) Game.Physics.M.Sleeping.set(e.body, false);
  for (let i = 0; i < 600; i++) ms.step();
  const pigHurt = ms.pigs.some((p) => p.dead || p.hp < p.maxHp);
  const missOk = ms.stats.pigsKilled === 0 && ms.stats.destroyed === 0 && ms.stats.damage === 0 && !pigHurt;
  return { idleOk, missOk, missScore: ms.score, missDamage: ms.stats.damage };
}

function pigDamage(session) {
  let d = 0;
  for (const p of session.pigs) d += p.dead ? 1 : Math.max(0, 1 - Math.max(0, p.hp) / p.maxHp);
  return d;
}

/** Run shots; stop when the session wants another bird, or the level ends. */
function runPrefix(Game, level, shots, track) {
  const s = new Game.Session(level, { autoShots: shots });
  let n = 0;
  let impactT = -1;
  const limit = 60 * 30 * (shots.length + 1);
  while (n < limit) {
    s.step();
    n++;
    if (track && impactT < 0 && s.flight && s.used === shots.length) {
      const m = s.flight.main;
      if (m && m.impacted) impactT = m.impactStep - s.flight.launchStep;
    }
    if (s.isOver()) break;
    if (s.state === 'ready' && s.auto.length === 0 && s.used === shots.length) {
      // let the world settle so delayed collapses are counted
      if (Game.Physics.isSettled() || s.readySteps > 240) break;
    }
    if (s.state === 'out' && s.used === shots.length && n > 0 && Game.Physics.isSettled() && s.timer > 60) break;
  }
  return {
    won: s.state === 'won' || s.pigsAlive === 0,
    pigsAlive: s.pigsAlive,
    killed: s.pigs.length - s.pigsAlive,
    dmg: pigDamage(s),
    score: s.score,
    impactT,
    session: s
  };
}

function finalScore(Game, level, shots) {
  const r = H.play(Game, level, shots, 60 * 200);
  return { won: r.won, score: r.score, stars: r.stars, used: r.used };
}

function candidateShots(Game, level, prefix, birdType, opts) {
  const C = Game.Config;
  const ability = C.BIRDS[birdType].ability;
  const angles = [];
  for (let a = opts.minAngle; a <= opts.maxAngle; a += opts.angleStep) angles.push(a);
  const powers = opts.powers;
  const out = [];
  for (const angle of angles) {
    for (const power of powers) {
      const base = { angle, power, ability: null };
      const needsT = ability === 'split' || ability === 'boost' || ability === 'egg' || ability === 'explode';
      const r = runPrefix(Game, level, prefix.concat([base]), needsT);
      out.push({ shot: base, r });
      if (!needsT || r.impactT <= 4) continue;
      const fr = ability === 'explode' ? [] : ability === 'egg' ? [0.45, 0.65, 0.8, 0.92] : [0.5, 0.7, 0.85];
      const delays = fr.map((f) => Math.max(3, Math.round(r.impactT * f)));
      if (ability === 'explode') delays.push(r.impactT + 1);
      for (const d of delays) {
        const shot = { angle, power, ability: d };
        out.push({ shot, r: runPrefix(Game, level, prefix.concat([shot]), false) });
      }
    }
  }
  return out;
}

function keyOf(r) {
  return r.killed * 1e6 + r.dmg * 1e4 + r.score * 0.01;
}

function solve(Game, level, opts) {
  const birds = level.birds;
  let beam = [{ shots: [], r: null }];
  let best = null;
  let sims = 0;
  for (let depth = 0; depth < birds.length; depth++) {
    const expansions = [];
    for (const node of beam) {
      const cands = candidateShots(Game, level, node.shots, birds[depth], opts);
      sims += cands.length;
      for (const c of cands) expansions.push({ shots: node.shots.concat([c.shot]), r: c.r });
    }
    const wins = expansions.filter((e) => e.r.won);
    if (wins.length) {
      // Pick the highest final score among a few winning lines.
      wins.sort((a, b) => b.r.score - a.r.score);
      for (const w of wins.slice(0, 6)) {
        const f = finalScore(Game, level, w.shots);
        if (f.won && (!best || f.score > best.score)) best = { shots: w.shots, score: f.score, used: f.used };
      }
      if (best) break;
    }
    expansions.sort((a, b) => keyOf(b.r) - keyOf(a.r));
    const next = [];
    const seen = new Set();
    for (const e of expansions) {
      const sig = e.r.killed + ':' + Math.round(e.r.dmg * 10) + ':' + Math.round(e.r.score / 400);
      if (seen.has(sig)) continue;
      seen.add(sig);
      next.push(e);
      if (next.length >= opts.beam) break;
    }
    beam = next;
  }
  return { best, sims };
}

function runLevel(index, opts) {
  const Game = H.load();
  const level = Game.LEVELS[index];
  const res = { index, id: level.id, name: level.name, problems: [] };
  const v = Game.Levels.validate(level);
  if (v.length) res.problems.push(...v.map((m) => 'data: ' + m));
  const st = checkStability(Game, level);
  res.stability = st;
  if (st.settleDrift > 8) res.problems.push(`settles ${st.settleDrift.toFixed(1)}px on load`);
  if (st.drift > 4 || st.spin > 0.06) {
    res.problems.push(`unstable when awake: drift ${st.drift.toFixed(1)}px spin ${st.spin.toFixed(3)} (${st.worst})`);
  }
  const sf = checkSafety(Game, level);
  res.safety = sf;
  if (!sf.idleOk) res.problems.push('a pig died (or points scored) before any launch');
  if (!sf.missOk) res.problems.push('a missed shot caused damage/kills (structure collapses on its own)');

  const t = level.stars || [];
  const pigPts = level.pigs.reduce((a, p) => a + Game.Config.PIGS[p.type || 'basic'].points, 0);
  if (!(t[0] <= t[1] && t[1] <= t[2])) res.problems.push('star thresholds not ascending');
  if (t[0] > pigPts) res.problems.push(`1-star threshold ${t[0]} exceeds pig points ${pigPts}`);

  if (!opts.quick) {
    let sol = solve(Game, level, opts.search);
    if (!sol.best && opts.search.fallback) sol = solve(Game, level, opts.search.fallback);
    res.sims = sol.sims;
    if (!sol.best) {
      res.problems.push('solver found no winning line');
    } else {
      res.solution = sol.best;
      if (sol.best.score < t[2]) res.problems.push(`3 stars (${t[2]}) above solver best ${sol.best.score}`);
      res.suggest = suggestStars(pigPts, sol.best.score, level.birds.length - sol.best.used, Game.Config.SCORING.birdLeft);
    }
  }
  return res;
}

/**
 * Star thresholds from the solver's best line:
 *   1 star  = points for the pigs alone (any win),
 *   3 stars = the solver's score minus 60% of a saved-bird bonus (or 92% of it when
 *             the solver needed every bird) — achievable, but it takes a clean run,
 *   2 stars = halfway between.
 */
function suggestStars(pigPts, best, saved, birdBonus) {
  const r1000 = (v) => Math.floor(v / 1000) * 1000;
  const raw = saved >= 1 ? best - birdBonus * 0.6 : best * 0.92;
  const three = Math.max(pigPts + 3000, r1000(raw));
  const two = Math.max(pigPts + 1000, r1000((pigPts + three) / 2));
  return [pigPts, two, three];
}

const SEARCH = {
  minAngle: -6,
  maxAngle: 74,
  angleStep: 4,
  powers: [0.6, 0.73, 0.86, 1.0],
  beam: 3,
  fallback: {
    minAngle: -8,
    maxAngle: 78,
    angleStep: 2,
    powers: [0.5, 0.6, 0.68, 0.76, 0.84, 0.92, 1.0],
    beam: 4
  }
};

// A slower, wider search for levels built to need every bird and precise aim.
const DEEP = {
  minAngle: -8,
  maxAngle: 78,
  angleStep: 3,
  powers: [0.55, 0.66, 0.77, 0.88, 1.0],
  beam: 5,
  fallback: {
    minAngle: -10,
    maxAngle: 80,
    angleStep: 2,
    powers: [0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 0.96, 1.0],
    beam: 7
  }
};

// ---------------------------------------------------------------------------
// Main / workers
// ---------------------------------------------------------------------------

if (!isMainThread) {
  parentPort.on('message', (msg) => {
    if (msg.type === 'run') {
      let out;
      try {
        out = runLevel(msg.index, msg.opts);
      } catch (e) {
        out = { index: msg.index, problems: ['crash: ' + (e && e.stack ? e.stack : e)] };
      }
      parentPort.postMessage({ type: 'done', res: out });
    }
  });
} else {
  main();
}

function main() {
  const args = process.argv.slice(2);
  const has = (f) => args.includes(f);
  const val = (f) => {
    const i = args.indexOf(f);
    return i >= 0 ? args[i + 1] : null;
  };
  const Game = H.load();
  // levels a pack tried to register but that failed validation
  const rejected = Game.__rejected || [];
  for (const r of rejected) {
    console.log(`FAIL  -- ${String(r.id).padEnd(4)} rejected by Levels.register`);
    for (const p of r.problems) console.log('       - data: ' + p);
  }
  let indices = Game.LEVELS.map((_, i) => i);
  const sel = val('--level');
  if (sel) {
    const unknown = [];
    indices = sel.split(',').map((s) => {
      const n = parseInt(s, 10);
      const i = String(n) === s ? n - 1 : Game.LEVELS.findIndex((l) => l.id === s);
      if (!(i >= 0 && i < Game.LEVELS.length)) unknown.push(s);
      return i;
    });
    if (unknown.length) {
      console.error('Unknown level(s): ' + unknown.join(', ') + ` (there are ${Game.LEVELS.length} levels)`);
      process.exitCode = 1;
      return;
    }
  }
  const opts = { quick: has('--quick'), search: has('--deep') ? DEEP : SEARCH };
  const jobsArg = parseInt(val('--jobs'), 10);
  const jobs = Number.isFinite(jobsArg) && jobsArg > 0 ? jobsArg : Math.min(4, os.cpus().length);
  const t0 = Date.now();
  const results = [];
  let next = 0;
  let active = 0;

  return new Promise((resolve) => {
    const startWorker = () => {
      const w = new Worker(__filename);
      active++;
      const feed = () => {
        if (next >= indices.length) {
          w.terminate();
          active--;
          if (active === 0) resolve();
          return;
        }
        const idx = indices[next++];
        w.current = idx;
        w.postMessage({ type: 'run', index: idx, opts });
      };
      w.on('message', (m) => {
        if (m.type === 'done') {
          results.push(m.res);
          report(m.res, Game);
          feed();
        }
      });
      w.on('error', (e) => {
        // a dying worker (e.g. out of memory) fails its level instead of
        // silently ending the run
        const res = { index: w.current, id: (Game.LEVELS[w.current] || {}).id, problems: ['worker crashed: ' + (e && e.message)] };
        results.push(res);
        report(res, Game);
        active--;
        if (next < indices.length) startWorker();
        else if (active === 0) resolve();
      });
      feed();
    };
    for (let i = 0; i < Math.min(jobs, indices.length); i++) startWorker();
  }).then(() => {
    results.sort((a, b) => a.index - b.index);
    const bad = results.filter((r) => r.problems.length).concat(rejected);
    console.log('\n' + '='.repeat(72));
    console.log(`${results.length} level(s) checked in ${((Date.now() - t0) / 1000).toFixed(1)}s — ${bad.length} with problems`);
    if (has('--write')) {
      let existing = {};
      try {
        existing = JSON.parse(fs.readFileSync(SOLUTIONS_FILE, 'utf8'));
      } catch (e) {
        /* new file */
      }
      for (const r of results) {
        if (r.solution) existing[r.id] = { shots: r.solution.shots, score: r.solution.score, used: r.solution.used };
      }
      fs.mkdirSync(path.dirname(SOLUTIONS_FILE), { recursive: true });
      fs.writeFileSync(SOLUTIONS_FILE, JSON.stringify(existing, null, 1) + '\n');
      console.log('Solutions written to ' + path.relative(process.cwd(), SOLUTIONS_FILE));
    }
    if (has('--json')) fs.writeFileSync(val('--json'), JSON.stringify(results, null, 1));
    process.exitCode = bad.length ? 1 : 0;
  });
}

function report(r, Game) {
  const L = Game.LEVELS[r.index] || {};
  const ok = r.problems.length === 0;
  const parts = [];
  parts.push(`${String(r.index + 1).padStart(2)} ${(L.id || '?').padEnd(4)} ${(L.name || '').padEnd(20)}`);
  if (r.stability) parts.push(`drift ${r.stability.drift.toFixed(1)}`);
  if (r.solution) {
    parts.push(`solved ${r.solution.used}/${L.birds.length} birds best ${r.solution.score}`);
    parts.push(`stars ${JSON.stringify(L.stars)} suggest ${JSON.stringify(r.suggest)}`);
  }
  if (r.sims) parts.push(`(${r.sims} sims)`);
  console.log((ok ? 'OK   ' : 'FAIL ') + parts.join('  '));
  for (const p of r.problems) console.log('       - ' + p);
}

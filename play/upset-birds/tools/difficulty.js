#!/usr/bin/env node
/*
 * difficulty.js — measure how hard each level is, so new levels can be slotted
 * into a smooth difficulty curve.
 *
 *   node tools/difficulty.js            # all levels, table + JSON summary
 *   node tools/difficulty.js --level 26,27
 *
 * Metrics (first bird only, over a grid of angle x power shots, plus one
 * ability timing for birds that have one):
 *   top10   mean fraction of pigs defeated by the best 10% of shots
 *   prec    fraction of shots that defeat at least half as many pigs as the
 *           best shot (how forgiving the aim is)
 *   slack   birds available minus birds the solver needed (tests/solutions.json)
 * and a single score combining them with the pig count:
 *   score = 3*(1 - top10) + 2*(1 - prec) + 1.5*(2 - min(2, slack)) + 0.12*pigs + armour
 * Higher is harder. The score is a guide for ordering, not a precise measure.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const os = require('os');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const H = require('./headless');

const SOLUTIONS_FILE = process.env.RF_SOLUTIONS_FILE || path.join(H.ROOT, 'tests', 'solutions.json');

function measure(index) {
  const Game = H.load();
  const level = Game.LEVELS[index];
  const C = Game.Config;
  const type = level.birds[0];
  const ability = C.BIRDS[type].ability;
  const pigs = level.pigs.length;
  const kills = [];
  for (let angle = -10; angle <= 80; angle += 2.5) {
    for (const power of [0.55, 0.65, 0.75, 0.85, 0.95, 1.0]) {
      const variants = [null];
      if (ability === 'split' || ability === 'boost' || ability === 'egg') variants.push('t70');
      if (ability === 'explode') variants.push('impact');
      let impactT = -1;
      for (const v of variants) {
        const shot = { angle, power, ability: null };
        if (v === 't70' && impactT > 4) shot.ability = Math.round(impactT * 0.7);
        else if (v === 'impact' && impactT > 0) shot.ability = impactT + 1;
        else if (v) continue;
        const s = new Game.Session(level, { autoShots: [shot] });
        let n = 0;
        while (n < 60 * 25) {
          s.step();
          n++;
          if (impactT < 0 && s.flight && s.flight.main && s.flight.main.impacted) {
            impactT = s.flight.main.impactStep - s.flight.launchStep;
          }
          if (s.isOver() || s.pigsAlive === 0) break;
          if (s.used === 1 && (s.state === 'ready' || s.state === 'out') && Game.Physics.isSettled() && !s.flight) break;
        }
        kills.push((pigs - s.pigsAlive) / pigs);
      }
    }
  }
  kills.sort((a, b) => b - a);
  const top = kills.slice(0, Math.max(1, Math.round(kills.length * 0.1)));
  const top10 = top.reduce((a, b) => a + b, 0) / top.length;
  const best = kills[0];
  const prec = kills.filter((k) => k > 0 && k >= best * 0.5).length / kills.length;
  const armour = level.pigs.reduce((a, p) => a + (p.type === 'king' ? 0.25 : p.type === 'helmet' ? 0.12 : 0), 0);
  return { index, id: level.id, name: level.name, birds: level.birds.length, pigs, top10, prec, best, armour, shots: kills.length };
}

if (!isMainThread) {
  parentPort.on('message', (m) => parentPort.postMessage(measure(m)));
} else {
  const args = process.argv.slice(2);
  const Game = H.load();
  let indices = Game.LEVELS.map((_, i) => i);
  const li = args.indexOf('--level');
  if (li >= 0) indices = args[li + 1].split(',').map((s) => (String(parseInt(s, 10)) === s ? parseInt(s, 10) - 1 : Game.Levels.indexOf(s)));
  let sol = {};
  try {
    sol = JSON.parse(fs.readFileSync(SOLUTIONS_FILE, 'utf8'));
  } catch (e) {
    /* no solutions yet */
  }
  const jobs = Math.min(4, os.cpus().length, indices.length);
  const results = [];
  let next = 0;
  let active = 0;
  const done = () => {
    results.sort((a, b) => a.index - b.index);
    for (const r of results) {
      const L = Game.LEVELS[r.index];
      const used = sol[L.id] ? sol[L.id].used : null;
      r.slack = used == null ? null : L.birds.length - used;
      r.score = 3 * (1 - r.top10) + 2 * (1 - r.prec) + 1.5 * (2 - Math.min(2, r.slack == null ? 1 : r.slack)) + 0.12 * r.pigs + r.armour;
      console.log(
        `${String(r.index + 1).padStart(2)} ${r.id.padEnd(4)} ${r.name.padEnd(22)} birds ${r.birds} pigs ${r.pigs} slack ${r.slack == null ? '?' : r.slack}  top10 ${r.top10.toFixed(2)}  prec ${r.prec.toFixed(3)}  score ${r.score.toFixed(2)}`
      );
    }
    const out = args.indexOf('--json');
    if (out >= 0) fs.writeFileSync(args[out + 1], JSON.stringify(results, null, 1));
  };
  const start = () => {
    const w = new Worker(__filename);
    active++;
    const feed = () => {
      if (next >= indices.length) {
        w.terminate();
        if (--active === 0) done();
        return;
      }
      w.postMessage(indices[next++]);
    };
    w.on('message', (r) => {
      results.push(r);
      feed();
    });
    feed();
  };
  for (let i = 0; i < jobs; i++) start();
}

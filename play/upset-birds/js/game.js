/*
 * game.js — a single level "session": slingshot, bird queue, abilities,
 * scoring, star rating and win/lose rules. Runs one fixed step at a time.
 *
 * Inputs are queued as commands and applied at the start of the next fixed
 * step, so play is deterministic and independent of display refresh rate.
 *
 * Key rule: block/pig damage is switched OFF until the first bird is launched,
 * and the level is silently pre-settled and put to sleep on load, so no pig
 * can ever be defeated before the player has flung a bird.
 *
 * Headless-safe: no DOM access. Presentation code subscribes via onEvent.
 */
(function (G) {
  'use strict';

  var C = G.Config;

  var STATES = {
    LOADING: 'loading', // first bird hopping onto the slingshot
    READY: 'ready', // bird on slingshot, can aim
    FLYING: 'flying', // projectiles in the air
    RELOADING: 'reloading', // next bird hopping on
    OUT: 'out', // no birds left, waiting for the dust to settle
    WINNING: 'winning', // all pigs down, settling
    BONUS: 'bonus', // counting leftover birds
    WON: 'won',
    LOST: 'lost'
  };

  /**
   * @param {object} level  level definition (see levels.js)
   * @param {object} [opts] { onEvent(type, data, session), autoShots: [{angle, power, ability}] }
   */
  function Session(level, opts) {
    opts = opts || {};
    this.level = level;
    this.onEvent = opts.onEvent || null;
    this.stepIndex = 0;
    this.score = 0;
    this.queue = (level.birds || ['red']).slice();
    this.used = 0; // birds launched so far
    this.state = STATES.LOADING;
    this.timer = 0;
    this.sling = null; // { type, hop } bird on / hopping to the slingshot
    this.aim = null; // current pull vector while aiming (visual)
    this.projectiles = [];
    this.flight = null;
    this.commands = [];
    this.log = []; // [{step, cmd}] applied commands (for replays/debugging)
    this.auto = opts.autoShots ? opts.autoShots.slice() : null;
    this._autoAbilityAt = -1;
    this.trail = []; // puffs from the most recent shot
    this.pigs = [];
    this.pigsAlive = 0;
    this.bonusQueue = [];
    this.bonusPopped = 0;
    this.stars = 0;
    this.launchedAt = -1;
    this.firstLaunch = false;
    this.muted = true;
    this.stats = { destroyed: 0, pigsKilled: 0, damage: 0 };
    this._build();
  }

  Session.STATES = STATES;

  var proto = Session.prototype;

  proto._build = function () {
    var P = G.Physics;
    P.reset();
    P.listener = this;
    P.damageEnabled = false;
    P.addGround();
    var blocks = this.level.blocks || [];
    for (var i = 0; i < blocks.length; i++) P.addBlock(blocks[i]);
    var pigs = this.level.pigs || [];
    for (var j = 0; j < pigs.length; j++) this.pigs.push(P.addPig(pigs[j]));
    this.pigsAlive = this.pigs.length;

    // Silent pre-settle with damage off, then freeze everything asleep so the
    // player sees a perfectly still structure and nothing can hurt a pig yet.
    var start = P.entities.map(function (e) {
      return { e: e, x: e.body.position.x, y: e.body.position.y, a: e.body.angle };
    });
    for (var s = 0; s < C.SETTLE_STEPS; s++) P.step();
    var drift = 0,
      spin = 0;
    for (var k = 0; k < start.length; k++) {
      var st = start[k];
      if (!st.e.alive) {
        drift = Infinity;
        continue;
      }
      var b = st.e.body;
      drift = Math.max(drift, Math.hypot(b.position.x - st.x, b.position.y - st.y));
      spin = Math.max(spin, Math.abs(b.angle - st.a));
    }
    this.settleDrift = drift; // used by the level validator
    this.settleSpin = spin;
    P.sleepAll();
    P.stepCount = 0;
    // Nothing that happened during the silent settle may count.
    this.score = 0;
    this.stats = { destroyed: 0, pigsKilled: 0, damage: 0 };
    this.muted = false;
  };

  proto.emit = function (type, data) {
    if (this.muted || !this.onEvent) return;
    this.onEvent(type, data || {}, this);
  };

  // ---------------------------------------------------------------------
  // Queries used by input / renderer / UI
  // ---------------------------------------------------------------------

  proto.isReady = function () {
    return this.state === STATES.READY;
  };

  proto.isOver = function () {
    return this.state === STATES.WON || this.state === STATES.LOST;
  };

  proto.birdsLeft = function () {
    return this.queue.length - this.used;
  };

  proto.currentType = function () {
    return this.sling ? this.sling.type : null;
  };

  /** Birds still waiting on the ground (not including the one on the slingshot). */
  proto.waitingTypes = function () {
    var start = this.used + (this.sling ? 1 : 0);
    return this.queue.slice(start);
  };

  // x of slot k in a queue of n birds, squeezed to fit between the left edge and the slingshot
  function slotX(k, n) {
    var spacing = n > 1 ? Math.min(46, (C.SLING.x - 62 - 34) / (n - 1)) : 46;
    return C.SLING.x - 62 - k * spacing;
  }

  /** Progress (0..1) of the hop onto the slingshot, interpolated between steps. */
  proto.hopAt = function (alpha) {
    var sl = this.sling;
    if (!sl) return 1;
    var p = sl.prevHop != null ? sl.prevHop : sl.hop;
    return p + (sl.hop - p) * (alpha == null ? 1 : alpha);
  };

  /** Ground position of the k-th waiting bird (k = 0 is next in line). */
  proto.waitingSlot = function (k, type, alpha) {
    var bc = C.BIRDS[type] || C.BIRDS.red;
    var n = this.queue.length - this.used - (this.sling ? 1 : 0);
    var x = slotX(k, n);
    // While a bird hops onto the slingshot the rest of the queue shuffles
    // forward from their old places instead of jumping there in one step.
    var t = this.hopAt(alpha);
    if (this.sling && t < 1) {
      var e = t * t * (3 - 2 * t),
        from = slotX(k + 1, n + 1);
      x = from + (x - from) * e;
    }
    return { x: x, y: C.GROUND_Y - bc.radius };
  };

  /** Where the bird now hopping onto the slingshot started: the front of the queue. */
  proto.hopFrom = function (type) {
    var bc = C.BIRDS[type] || C.BIRDS.red;
    return { x: slotX(0, this.queue.length - this.used), y: C.GROUND_Y - bc.radius };
  };

  /** Clamp a pull vector to the max pull and keep the bird above the ground. */
  proto.clampPull = function (px, py) {
    var S = C.SLING;
    var len = Math.sqrt(px * px + py * py);
    if (len > S.maxPull) {
      px = (px / len) * S.maxPull;
      py = (py / len) * S.maxPull;
    }
    var type = this.currentType() || 'red';
    var r = (C.BIRDS[type] || C.BIRDS.red).radius;
    var maxY = C.GROUND_Y - r - 4 - S.pouchY;
    if (py > maxY) py = maxY;
    return { x: px, y: py };
  };

  /** Launch position and velocity for a pull vector. */
  proto.launchFromPull = function (pull) {
    var S = C.SLING;
    var k = S.maxSpeed / S.maxPull;
    return { x: S.pouchX + pull.x, y: S.pouchY + pull.y, vx: -pull.x * k, vy: -pull.y * k };
  };

  /** Pull vector for an angle (degrees above horizontal) and power (0..1). */
  proto.pullFromAngle = function (angleDeg, power) {
    var a = (angleDeg * Math.PI) / 180;
    var len = C.SLING.maxPull * Math.max(0, Math.min(1, power));
    return this.clampPull(-Math.cos(a) * len, Math.sin(a) * len);
  };

  // ---------------------------------------------------------------------
  // Commands (from input, keyboard or automation)
  // ---------------------------------------------------------------------

  proto.setAim = function (px, py) {
    if (this.state !== STATES.READY) {
      this.aim = null;
      return null;
    }
    this.aim = this.clampPull(px, py);
    return this.aim;
  };

  proto.cancelAim = function () {
    this.aim = null;
  };

  /** Release the current aim. Returns true if a launch was queued. */
  proto.release = function () {
    var aim = this.aim;
    this.aim = null;
    if (!aim || this.state !== STATES.READY) return false;
    var len = Math.sqrt(aim.x * aim.x + aim.y * aim.y);
    if (len < C.SLING.minPull) return false;
    this.commands.push({ type: 'launch', pull: { x: aim.x, y: aim.y } });
    return true;
  };

  proto.useAbility = function () {
    this.commands.push({ type: 'ability' });
  };

  proto._applyCommands = function () {
    var cmds = this.commands;
    while (cmds.length) {
      var cmd = cmds.shift();
      var ok = false;
      if (cmd.type === 'launch') ok = this._launch(cmd.pull);
      else if (cmd.type === 'ability') ok = this._ability();
      if (ok) this.log.push({ step: this.stepIndex, cmd: cmd });
    }
  };

  proto._runAuto = function () {
    if (!this.auto) return;
    // Automation waits for the world to settle (like a careful player) so
    // replays are deterministic and each shot sees the previous shot's result.
    var calm = this.readySteps > 240 || G.Physics.isSettled();
    if (this.state === STATES.READY && this.auto.length && !this.commands.length && calm) {
      var shot = this.auto.shift();
      var pull = this.pullFromAngle(shot.angle, shot.power);
      this.commands.push({ type: 'launch', pull: pull });
      this._autoAbilityAt = shot.ability != null && shot.ability >= 0 ? this.stepIndex + shot.ability : -1;
    }
    if (this._autoAbilityAt >= 0 && this.stepIndex === this._autoAbilityAt) {
      this.commands.push({ type: 'ability' });
      this._autoAbilityAt = -1;
    }
  };

  proto._launch = function (pull) {
    if (this.state !== STATES.READY || !this.sling) return false;
    var P = G.Physics;
    var type = this.sling.type;
    var L = this.launchFromPull(pull);
    var ent = P.addBird(type, L.x, L.y);
    ent.spawnStep = this.stepIndex;
    P.setVelocity(ent, L.vx, L.vy);
    // From this moment on, impacts can damage blocks and pigs.
    P.damageEnabled = true;
    this.firstLaunch = true;
    this.used++;
    this.sling = null;
    this.aim = null;
    this.state = STATES.FLYING;
    this.launchedAt = this.stepIndex;
    this.flight = { type: type, main: ent, abilityUsed: false, launchStep: this.stepIndex };
    this.projectiles = [ent];
    this.trail = [];
    this.emit('launch', { type: type, x: L.x, y: L.y, vx: L.vx, vy: L.vy, pull: pull, ent: ent });
    return true;
  };

  proto._ability = function () {
    var f = this.flight;
    if (!f || f.abilityUsed) return false;
    var main = f.main;
    if (!main || !main.alive) return false;
    var bc = C.BIRDS[f.type];
    var P = G.Physics;
    var b = main.body;
    var v = { x: b.velocity.x, y: b.velocity.y };
    var speed = Math.sqrt(v.x * v.x + v.y * v.y) || 0.0001;
    var pos = { x: b.position.x, y: b.position.y };

    switch (bc.ability) {
      case 'split': {
        if (main.impacted) return false;
        f.abilityUsed = true;
        P.remove(main);
        var ang = Math.atan2(v.y, v.x);
        var kids = [];
        for (var k = -1; k <= 1; k++) {
          var a = ang + k * bc.spread;
          var ox = -Math.sin(ang) * k * 16,
            oy = Math.cos(ang) * k * 16;
          var kid = P.addBird(f.type, pos.x + ox, pos.y + oy, { mini: true, radius: bc.childRadius, group: -1 });
          kid.spawnStep = this.stepIndex;
          P.setVelocity(kid, Math.cos(a) * speed, Math.sin(a) * speed);
          kids.push(kid);
        }
        f.main = kids[1];
        this.projectiles = kids;
        this.emit('ability', { kind: 'split', type: f.type, x: pos.x, y: pos.y, ents: kids });
        return true;
      }
      case 'boost': {
        if (main.impacted) return false;
        f.abilityUsed = true;
        var ns = Math.max(bc.boostMin, Math.min(bc.boostMax, speed * bc.boost));
        P.setVelocity(main, (v.x / speed) * ns, (v.y / speed) * ns);
        main.boosted = true;
        this.emit('ability', { kind: 'boost', type: f.type, x: pos.x, y: pos.y, ent: main });
        return true;
      }
      case 'explode': {
        f.abilityUsed = true;
        this._explodeBird(main);
        return true;
      }
      case 'egg': {
        if (main.impacted) return false;
        f.abilityUsed = true;
        main.body.collisionFilter.group = -3;
        var egg = P.addEgg(pos.x, pos.y + main.r + C.BIRD_PARTS.egg.radius + 2, -3);
        egg.spawnStep = this.stepIndex;
        P.setVelocity(egg, 0, bc.egg.speed);
        // The bird rockets up and away and no longer interacts with anything.
        main.ghost = true;
        main.ghostStep = this.stepIndex;
        main.body.isSensor = true;
        P.setVelocity(main, Math.max(4, v.x * 0.9 + 4), -15);
        this.projectiles.push(egg);
        this.emit('ability', { kind: 'egg', type: f.type, x: pos.x, y: pos.y, ent: main, egg: egg });
        return true;
      }
      default:
        // Birds without an ability just squawk.
        f.abilityUsed = true;
        this.emit('ability', { kind: 'none', type: f.type, x: pos.x, y: pos.y, ent: main });
        return true;
    }
  };

  proto._explodeBird = function (ent) {
    if (ent.exploded || !ent.alive) return;
    ent.exploded = true;
    var P = G.Physics;
    var p = ent.body.position;
    var bc = C.BIRDS[ent.type];
    P.remove(ent);
    this.emit('ability', { kind: 'explode', type: ent.type, x: p.x, y: p.y, ent: ent });
    P.queueExplosion(p.x, p.y, bc.blast, { type: ent.type, ignore: ent });
  };

  // ---------------------------------------------------------------------
  // Physics listener callbacks
  // ---------------------------------------------------------------------

  proto.onImpact = function (ea, eb, speed, x, y) {
    this._projectileImpact(ea, eb, speed, x, y);
    this._projectileImpact(eb, ea, speed, x, y);
    if (speed > 1.2) this.emit('impact', { a: ea, b: eb, speed: speed, x: x, y: y });
  };

  proto._projectileImpact = function (p, other, speed, x, y) {
    if (!p.projectile || p.ghost || !p.alive) return;
    if (other.kind === 'bird' && other.mini && p.mini) return;
    if (!p.impacted) {
      p.impacted = true;
      p.impactStep = this.stepIndex;
      p.body.frictionAir = C.FLIGHT.impactAirFriction;
      p.squash = Math.min(1, speed / 14);
    }
    var P = G.Physics;
    if (p.kind === 'egg' && !p.exploded) {
      p.exploded = true;
      var pos = p.body.position;
      P.remove(p);
      P.queueExplosion(pos.x, pos.y, C.BIRDS.white.blast, { type: 'white', ignore: p, egg: true });
      return;
    }
    if (p.kind === 'bird' && p.type === 'big' && !p.splashed && P.damageEnabled) {
      var sp = C.BIRDS.big.splash;
      if (speed >= sp.minSpeed && other.kind !== 'ground') {
        p.splashed = true;
        P.queueExplosion(x, y, { radius: sp.radius, power: 2.5, damage: (speed - 4) * 4 * sp.factor }, {
          type: 'big',
          ignore: p,
          splash: true
        });
      }
    }
  };

  function stageFor(frac) {
    return frac > 0.7 ? 0 : frac > 0.38 ? 1 : 2;
  }

  proto.onDamage = function (ent, amount, source) {
    if (ent.kind === 'block') {
      this.stats.damage += amount;
      this.score += Math.round(amount * C.SCORING.damagePerHp);
      var st = stageFor(ent.hp / ent.maxHp);
      if (ent.hp > 0 && st > ent.stage) {
        ent.stage = st;
        this.emit('crack', { ent: ent });
      }
    } else if (ent.kind === 'pig') {
      ent.hurtStep = this.stepIndex;
      ent.stage = stageFor(ent.hp / ent.maxHp);
      if (ent.hp > 0) this.emit('pigHurt', { ent: ent, amount: amount });
    }
  };

  proto.onDestroyed = function (ent, source) {
    this.stats.destroyed++;
    var pts = ent.mc.points;
    this.score += pts;
    this.emit('destroy', { ent: ent, points: pts, source: source });
  };

  proto.onPigKilled = function (pig, source) {
    if (pig.dead) return;
    pig.dead = true;
    if (this.isOver()) {
      // the result is final; a pig that falls out afterwards just disappears
      this.pigsAlive--;
      G.Physics.remove(pig);
      return;
    }
    pig.killStep = this.stepIndex;
    this.pigsAlive--;
    this.stats.pigsKilled++;
    this.score += pig.points;
    var out = source && source.kind === 'out';
    if (this.pigsAlive === 0 && !out) {
      // Last pig: let it tumble for a moment in slow motion before the poof.
      pig.dying = C.END.lastPigDyingSteps;
      this.emit('lastPig', { ent: pig });
    } else {
      G.Physics.remove(pig);
      this.emit('pigPoof', { ent: pig, points: pig.points, out: out });
    }
  };

  proto.onExplosion = function (ex) {
    this.emit('explosion', ex);
  };

  proto.onOutOfBounds = function (ent) {
    if (ent.kind !== 'pig') return;
    if (ent.dying > 0) {
      // the last pig was knocked out while tumbling: give it its poof now
      ent.dying = 0;
      this.emit('pigPoof', { ent: ent, points: ent.points, last: true, out: true });
      return;
    }
    // A pig that leaves the world is always defeated, or the level could never be won.
    this.onPigKilled(ent, { kind: 'out' });
  };

  // ---------------------------------------------------------------------
  // Fixed step
  // ---------------------------------------------------------------------

  proto.step = function () {
    this.readySteps = this.state === STATES.READY ? (this.readySteps || 0) + 1 : 0;
    if (this.state === STATES.WON || this.state === STATES.LOST) {
      // Keep the world animating behind the result screen (damage is off).
      G.Physics.step();
      this._updatePigs();
      return;
    }
    this.stepIndex++;
    this._runAuto();
    this._applyCommands();
    this._updateSling();
    G.Physics.step();
    this._updateProjectiles();
    this._updatePigs();
    this._checkEnd();
  };

  proto._updateSling = function () {
    if (this.state !== STATES.LOADING && this.state !== STATES.RELOADING) return;
    if (!this.sling) {
      this.sling = { type: this.queue[this.used], hop: 0, prevHop: 0 };
      this.timer = 0;
    }
    this.timer++;
    this.sling.prevHop = this.sling.hop;
    this.sling.hop = Math.min(1, this.timer / C.FLIGHT.reloadSteps);
    if (this.timer >= C.FLIGHT.reloadSteps) {
      this.sling.prevHop = 1;
      this.state = STATES.READY;
      this.timer = 0;
      this.emit('birdReady', { type: this.sling.type });
    }
  };

  proto._updateProjectiles = function () {
    var F = C.FLIGHT;
    var list = this.projectiles;
    if (!list.length) return;
    var P = G.Physics;
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      if (!p.alive) {
        list.splice(i, 1);
        continue;
      }
      var b = p.body;
      if (this.flight && p === this.flight.main && !p.impacted && this.stepIndex % 3 === 0 && this.trail.length < 160) {
        this.trail.push({ x: b.position.x, y: b.position.y, big: this.trail.length % 4 === 0 });
      }
      var age = this.stepIndex - (p.spawnStep || 0);
      var slow = b.isSleeping || (b.speed < F.restSpeed && b.angularSpeed < 0.03);
      p.restCount = slow ? p.restCount + 1 : 0;

      if (p.kind === 'bird' && p.type === 'black' && !p.mini && !p.exploded) {
        if (p.impacted && this.stepIndex - p.impactStep >= C.BIRDS.black.fuseSteps) {
          if (this.flight) this.flight.abilityUsed = true;
          this._explodeBird(p);
          list.splice(i, 1);
          continue;
        }
        if (p.impacted) continue; // fuse is burning
      }

      var done = false,
        poof = true;
      if (p.ghost) {
        // gone once it has left the view; if it is still in view when its
        // escape arc turns downward, it poofs there (it never falls back
        // through the fort)
        var gp = b.position;
        poof = gp.x > -40 && gp.x < C.WORLD_W + 40 && gp.y > -40 && gp.y < C.WORLD_H + 40;
        done = !poof || b.velocity.y > 0 || this.stepIndex - p.ghostStep > 150;
      } else if (p.restCount >= F.restSteps) done = true;
      else if (p.impacted && this.stepIndex - p.impactStep > F.afterImpactSteps) done = true;
      else if (age > F.maxSteps) done = true;
      if (done) {
        if (poof && p.kind === 'bird') this.emit('birdPoof', { ent: p });
        P.remove(p);
        list.splice(i, 1);
      }
    }
    if (!list.length && this.flight) {
      this.flight = null;
      if (this.state === STATES.FLYING) {
        this.timer = 0;
        this.state = this.used < this.queue.length ? STATES.RELOADING : STATES.OUT;
      }
    }
  };

  proto._updatePigs = function () {
    var P = G.Physics;
    var main = this.flight && this.flight.main && this.flight.main.alive ? this.flight.main.body.position : null;
    for (var i = 0; i < this.pigs.length; i++) {
      var pig = this.pigs[i];
      if (!pig.alive) continue;
      if (pig.dying > 0) {
        pig.dying--;
        if (pig.dying === 0) {
          P.remove(pig);
          this.emit('pigPoof', { ent: pig, points: pig.points, last: true });
        }
        continue;
      }
      var scared = false;
      if (main) {
        var dx = main.x - pig.body.position.x,
          dy = main.y - pig.body.position.y;
        scared = dx * dx + dy * dy < 420 * 420;
      }
      if (pig.hurtStep && this.stepIndex - pig.hurtStep < 60) scared = true;
      if (!pig.body.isSleeping && pig.body.speed > 2) scared = true;
      pig.scared = scared;
    }
  };

  /** True while a landed Boomer's fuse is still burning. */
  proto._fuseBurning = function () {
    for (var i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      if (p.alive && p.kind === 'bird' && p.type === 'black' && !p.mini && p.impacted && !p.exploded) return true;
    }
    return false;
  };

  /** The result is in: freeze the score and send off any bird still around. */
  proto._finish = function () {
    G.Physics.damageEnabled = false;
    for (var i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      if (!p.alive) continue;
      if (p.kind === 'bird') this.emit('birdPoof', { ent: p });
      G.Physics.remove(p);
    }
    this.projectiles = [];
    this.flight = null;
  };

  proto._pigsDying = function () {
    for (var i = 0; i < this.pigs.length; i++) if (this.pigs[i].alive && this.pigs[i].dying > 0) return true;
    return false;
  };

  proto._checkEnd = function () {
    var E = C.END;
    var S = STATES;
    if (this.pigsAlive <= 0 && this.state !== S.WINNING && this.state !== S.BONUS) {
      this.state = S.WINNING;
      this.timer = 0;
      this.aim = null;
      // a bird caught mid-hop lands on the slingshot so it can take its bonus there
      if (this.sling) this.sling.hop = this.sling.prevHop = 1;
      this.emit('allClear', {});
    }
    if (this.state === S.WINNING) {
      this.timer++;
      var calm = !this._pigsDying() && !this._fuseBurning() && G.Physics.isSettled();
      if ((this.timer >= E.winDelayMin && calm) || this.timer >= E.winDelayMax) {
        this.state = S.BONUS;
        this.timer = 0;
        this.bonusQueue = [];
        for (var i = this.used; i < this.queue.length; i++) this.bonusQueue.push(i);
        this.bonusTotal = this.bonusQueue.length;
      }
    } else if (this.state === S.BONUS) {
      this.timer++;
      if (this.bonusQueue.length && this.timer % E.bonusInterval === 0) {
        var idx = this.bonusQueue.shift();
        this.bonusPopped++;
        this.score += C.SCORING.birdLeft;
        this.emit('birdBonus', { index: idx, order: this.bonusPopped - 1, type: this.queue[idx], points: C.SCORING.birdLeft });
      }
      var waited = this.timer >= (this.bonusTotal + 1) * E.bonusInterval;
      var fuse = this._fuseBurning() && this.timer < (this.bonusTotal + 1) * E.bonusInterval + C.BIRDS.black.fuseSteps;
      if (!this.bonusQueue.length && waited && !fuse) {
        this.state = S.WON;
        this._finish();
        this.stars = Session.starsFor(this.level, this.score, true);
        this.emit('won', { score: this.score, stars: this.stars });
      }
    } else if (this.state === S.OUT) {
      this.timer++;
      var settled = G.Physics.isSettled();
      if ((this.timer >= E.loseDelayMin && settled) || this.timer >= E.loseDelayMax) {
        this.state = S.LOST;
        this._finish();
        this.emit('lost', { score: this.score });
      }
    }
  };

  /** Stars for a score: thresholds level.stars = [one, two, three]. A win is always >= 1 star. */
  Session.starsFor = function (level, score, won) {
    if (!won) return 0;
    var t = level.stars || [0, 0, 0];
    if (score >= t[2]) return 3;
    if (score >= t[1]) return 2;
    return 1;
  };

  G.Session = Session;
})((window.Game = window.Game || {}));

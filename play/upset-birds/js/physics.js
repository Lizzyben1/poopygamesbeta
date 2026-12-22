/*
 * physics.js — Matter.js world: engine setup, body factories, collision
 * damage, explosions, out-of-bounds cleanup and interpolation snapshots.
 *
 * Every Matter body created here carries an "entity" in body.plugin.ent.
 * Entities hold gameplay state (hp, material, type) plus render state.
 * Game rules (scoring, win/lose) live in game.js, which registers itself as
 * Physics.listener and receives callbacks.
 *
 * Headless-safe: no DOM access, so tools/validate-levels.js can run it in Node.
 */
(function (G) {
  'use strict';

  var C = G.Config;
  var M = null; // Matter namespace, resolved in init()

  var Physics = {
    engine: null,
    world: null,
    entities: [], // live entities (including the ground)
    listener: null, // receives onImpact/onDamage/onDestroyed/onPigKilled/onExplosion/onOutOfBounds
    damageEnabled: false, // false until the first bird is launched
    stepCount: 0,
    _removals: [],
    _explosions: [],
    _nextId: 1,
    _inUpdate: false
  };

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  // Small deterministic hash -> [0,1) so visuals (grain, cracks) are stable per block.
  function hash01(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  Physics.init = function () {
    M = (typeof window !== 'undefined' && window.Matter) || null;
    if (!M) throw new Error('Matter.js is not loaded');
    var engine = M.Engine.create({
      enableSleeping: true,
      positionIterations: C.POSITION_ITERATIONS,
      velocityIterations: C.VELOCITY_ITERATIONS
    });
    engine.gravity.x = 0;
    engine.gravity.y = C.GRAVITY;
    engine.gravity.scale = C.GRAVITY_SCALE;
    M.Events.on(engine, 'collisionStart', function (e) {
      Physics._onCollisionStart(e.pairs);
    });
    this.engine = engine;
    this.world = engine.world;
    this.M = M;
  };

  /** Per-step gravity acceleration in world units / step^2 (for trajectory previews). */
  Physics.gravityPerStep = function () {
    return C.GRAVITY * C.GRAVITY_SCALE * C.STEP_MS * C.STEP_MS;
  };

  /** Remove every body and reset counters. */
  Physics.reset = function () {
    M.Composite.clear(this.world, false, true);
    M.Engine.clear(this.engine);
    this.engine.timing.timestamp = 0;
    this.entities.length = 0;
    this._removals.length = 0;
    this._explosions.length = 0;
    this.damageEnabled = false;
    this.stepCount = 0;
  };

  // ---------------------------------------------------------------------
  // Entity / body factories
  // ---------------------------------------------------------------------

  Physics._register = function (kind, body, props) {
    var e = props || {};
    e.id = this._nextId++;
    e.kind = kind;
    e.body = body;
    e.alive = true;
    e.px = body.position.x;
    e.py = body.position.y;
    e.pa = body.angle;
    e.seed = hash01(e.seedKey != null ? e.seedKey : e.id * 7.13);
    body.plugin = body.plugin || {};
    body.plugin.ent = e;
    this.entities.push(e);
    M.Composite.add(this.world, body);
    return e;
  };

  Physics.addGround = function () {
    var body = M.Bodies.rectangle(C.WORLD_W / 2, C.GROUND_Y + 200, C.WORLD_W + 1400, 400, {
      isStatic: true,
      friction: 0.9,
      frictionStatic: 1.2,
      restitution: 0,
      label: 'ground'
    });
    return this._register('ground', body, { mat: 'ground', w: C.WORLD_W + 1400, h: 400 });
  };

  /**
   * Block from level data. def: {m, x, y, w, h, shape?, a?, fixed?}
   * x = centre x, y = height of the block's bottom above the ground.
   */
  Physics.addBlock = function (def) {
    var matKey = C.MATERIALS[def.m] ? def.m : 'wood';
    var mc = C.MATERIALS[matKey];
    var shape = def.shape || 'rect';
    var w = def.w || 40;
    var h = shape === 'circle' ? w : def.h || 40;
    var bottom = C.GROUND_Y - (def.y || 0);
    var angle = ((def.a || 0) * Math.PI) / 180;
    var isStatic = matKey === 'terrain' || !!def.fixed;
    var opts = {
      density: mc.density,
      friction: mc.friction,
      frictionStatic: mc.frictionStatic,
      restitution: mc.restitution,
      isStatic: isStatic,
      label: 'block-' + matKey
    };
    var body;
    var verts = null;
    if (shape === 'circle') {
      body = M.Bodies.circle(def.x, bottom - w / 2, w / 2, opts);
    } else if (shape === 'tri') {
      // Isosceles triangle with its base on the bottom; centroid is h/3 above the base.
      verts = [
        { x: -w / 2, y: h / 3 },
        { x: w / 2, y: h / 3 },
        { x: 0, y: (-2 * h) / 3 }
      ];
      body = M.Bodies.fromVertices(def.x, bottom - h / 3, [verts], opts);
    } else {
      body = M.Bodies.rectangle(def.x, bottom - h / 2, w, h, opts);
    }
    if (angle) M.Body.setAngle(body, angle);
    // Bigger blocks are tougher: hp scales with area relative to a 20x120 plank.
    var area = shape === 'circle' ? w * w * 0.785 : shape === 'tri' ? w * h * 0.5 : w * h;
    var hp = isStatic ? Infinity : mc.hp * clamp(0.5 + (0.5 * area) / 2400, 0.6, 1.6);
    return this._register('block', body, {
      mat: matKey,
      mc: mc,
      shape: shape,
      w: w,
      h: h,
      verts: verts,
      hp: hp,
      maxHp: hp,
      threshold: mc.threshold,
      isStatic: isStatic,
      upsideDown: Math.cos(angle) < -0.5, // art: no grass cap on an inverted piece
      stage: 0,
      seedKey: def.x * 1.31 + (def.y || 0) * 2.71 + w * 0.113 + h * 0.377
    });
  };

  /** Pig from level data. def: {type, x, y, r?} — y = elevation of the pig's bottom. */
  Physics.addPig = function (def) {
    var type = C.PIGS[def.type] ? def.type : 'basic';
    var pc = C.PIGS[type];
    var r = def.r || pc.radius;
    var size = r / pc.radius;
    // A 12-sided polygon rolls a little less eagerly than a perfect circle.
    var body = M.Bodies.polygon(def.x, C.GROUND_Y - (def.y || 0) - r * 0.966, 12, r, {
      density: pc.density,
      friction: 0.8,
      frictionStatic: 1.0,
      restitution: 0.12,
      label: 'pig-' + type
    });
    var hp = pc.hp * Math.max(0.6, size * size);
    return this._register('pig', body, {
      type: type,
      pc: pc,
      r: r,
      hp: hp,
      maxHp: hp,
      threshold: pc.threshold,
      points: pc.points,
      seedKey: def.x * 0.77 + (def.y || 0) * 1.9
    });
  };

  /** Bird projectile body. opts: {mini, radius, group} */
  Physics.addBird = function (type, x, y, opts) {
    opts = opts || {};
    var bc = C.BIRDS[type] || C.BIRDS.red;
    var r = opts.radius || bc.radius;
    var density = opts.mini ? C.BIRD_PARTS.mini.density : bc.density;
    var body = M.Bodies.circle(x, y, r, {
      density: density,
      friction: 0.6,
      frictionStatic: 0.8,
      frictionAir: 0,
      restitution: 0.32,
      label: 'bird-' + type,
      collisionFilter: { group: opts.group || 0, category: 0x0001, mask: 0xffffffff }
    });
    return this._register('bird', body, {
      type: type,
      bc: bc,
      r: r,
      mini: !!opts.mini,
      projectile: true,
      impacted: false,
      restCount: 0
    });
  };

  Physics.addEgg = function (x, y, group) {
    var ec = C.BIRD_PARTS.egg;
    var body = M.Bodies.circle(x, y, ec.radius, {
      density: ec.density,
      friction: 0.5,
      frictionAir: 0,
      restitution: 0.1,
      label: 'egg',
      collisionFilter: { group: group || 0, category: 0x0001, mask: 0xffffffff }
    });
    return this._register('egg', body, { type: 'egg', r: ec.radius, projectile: true, impacted: false, restCount: 0 });
  };

  Physics.setVelocity = function (ent, vx, vy) {
    if (ent.body.isSleeping) M.Sleeping.set(ent.body, false);
    M.Body.setVelocity(ent.body, { x: vx, y: vy });
  };

  Physics.setAngularVelocity = function (ent, w) {
    M.Body.setAngularVelocity(ent.body, w);
  };

  // ---------------------------------------------------------------------
  // Stepping
  // ---------------------------------------------------------------------

  /** One fixed step: snapshot (for interpolation), integrate, then post-process. */
  Physics.step = function () {
    var ents = this.entities;
    for (var i = 0; i < ents.length; i++) {
      var b = ents[i].body;
      ents[i].px = b.position.x;
      ents[i].py = b.position.y;
      ents[i].pa = b.angle;
    }
    this._inUpdate = true;
    M.Engine.update(this.engine, C.STEP_MS);
    this._inUpdate = false;
    this._flushExplosions();
    this._checkBounds();
    this._flushRemovals();
    this.stepCount++;
  };

  /** Put every dynamic body to sleep (used after the silent pre-settle). */
  Physics.sleepAll = function () {
    var ents = this.entities;
    for (var i = 0; i < ents.length; i++) {
      var b = ents[i].body;
      if (!b.isStatic) {
        M.Body.setVelocity(b, { x: 0, y: 0 });
        M.Body.setAngularVelocity(b, 0);
        M.Sleeping.set(b, true);
      }
      ents[i].px = b.position.x;
      ents[i].py = b.position.y;
      ents[i].pa = b.angle;
    }
  };

  /** True when no block or pig is moving noticeably. */
  Physics.isSettled = function () {
    var ents = this.entities;
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (!e.alive || (e.kind !== 'block' && e.kind !== 'pig')) continue;
      var b = e.body;
      if (b.isStatic || b.isSleeping) continue;
      if (b.speed > 0.25 || b.angularSpeed > 0.012) return false;
    }
    return true;
  };

  Physics.countAlive = function (kind) {
    var n = 0;
    for (var i = 0; i < this.entities.length; i++) {
      if (this.entities[i].alive && this.entities[i].kind === kind) n++;
    }
    return n;
  };

  // ---------------------------------------------------------------------
  // Removal
  // ---------------------------------------------------------------------

  /** Remove an entity. Deferred while Matter is updating; immediate otherwise. */
  Physics.remove = function (ent) {
    if (ent._removed) return;
    ent._removed = true;
    ent.alive = false;
    if (this._inUpdate) this._removals.push(ent);
    else this._removeNow(ent);
  };

  Physics._removeNow = function (ent) {
    M.Composite.remove(this.world, ent.body);
    var i = this.entities.indexOf(ent);
    if (i >= 0) this.entities.splice(i, 1);
    this.wakeAround(ent.body.bounds, 40);
  };

  Physics._flushRemovals = function () {
    var list = this._removals;
    while (list.length) this._removeNow(list.shift());
  };

  /** Wake sleeping bodies near a region so nothing floats after support vanishes. */
  Physics.wakeAround = function (bounds, margin) {
    var minX = bounds.min.x - margin,
      maxX = bounds.max.x + margin,
      minY = bounds.min.y - margin * 4, // stacks above need waking too
      maxY = bounds.max.y + margin;
    var ents = this.entities;
    for (var i = 0; i < ents.length; i++) {
      var b = ents[i].body;
      if (!b.isSleeping || b.isStatic) continue;
      var bb = b.bounds;
      if (bb.max.x < minX || bb.min.x > maxX || bb.max.y < minY || bb.min.y > maxY) continue;
      M.Sleeping.set(b, false);
    }
  };

  Physics._checkBounds = function () {
    var KB = C.KILL_BOUNDS;
    var ents = this.entities.slice();
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (!e.alive || e.body.isStatic) continue;
      var p = e.body.position;
      var pig = e.kind === 'pig';
      var left = pig ? KB.pigLeft : KB.left,
        right = pig ? KB.pigRight : KB.right;
      if (p.x < left || p.x > right || p.y > KB.bottom || p.y < KB.top) {
        if (this.listener && this.listener.onOutOfBounds) this.listener.onOutOfBounds(e);
        if (e.alive) this.remove(e);
      }
    }
  };

  // ---------------------------------------------------------------------
  // Collisions & damage
  // ---------------------------------------------------------------------

  Physics._onCollisionStart = function (pairs) {
    for (var i = 0; i < pairs.length; i++) {
      var pair = pairs[i];
      var a = pair.bodyA.parent,
        b = pair.bodyB.parent;
      var ea = a.plugin && a.plugin.ent,
        eb = b.plugin && b.plugin.ent;
      if (!ea || !eb) continue;
      if (ea._removed || eb._removed) {
        pair.isActive = false;
        continue;
      }
      if (pair.isSensor) continue;
      var n = pair.collision.normal;
      var avx = a.isSleeping ? 0 : a.velocity.x,
        avy = a.isSleeping ? 0 : a.velocity.y,
        bvx = b.isSleeping ? 0 : b.velocity.x,
        bvy = b.isSleeping ? 0 : b.velocity.y;
      var speed = Math.abs((avx - bvx) * n.x + (avy - bvy) * n.y);
      var sup = pair.collision.supports;
      var x = sup && sup[0] ? sup[0].x : (a.position.x + b.position.x) / 2;
      var y = sup && sup[0] ? sup[0].y : (a.position.y + b.position.y) / 2;
      this._handleImpact(ea, eb, speed, x, y, pair);
    }
  };

  Physics._handleImpact = function (ea, eb, speed, x, y, pair) {
    var L = this.listener;
    if (L && L.onImpact) L.onImpact(ea, eb, speed, x, y);
    if (!this.damageEnabled) return;
    var dA = this.computeDamage(ea, eb, speed);
    var dB = this.computeDamage(eb, ea, speed);
    var killedA = dA > 0 && this.damage(ea, dA, eb);
    var killedB = dB > 0 && this.damage(eb, dB, ea);
    // A projectile smashes straight through whatever it just destroyed.
    if (killedB && ea.projectile && eb.kind === 'block') {
      pair.isActive = false;
      this._absorb(ea, eb);
    } else if (killedA && eb.projectile && ea.kind === 'block') {
      pair.isActive = false;
      this._absorb(eb, ea);
    }
  };

  Physics._absorb = function (proj, block) {
    var k = 1 - (block.mc ? block.mc.absorb : 0.3);
    var v = proj.body.velocity;
    M.Body.setVelocity(proj.body, { x: v.x * k, y: v.y * k });
  };

  /** Damage multiplier for a bird type against a material key (or 'pig'). */
  Physics.birdMult = function (birdType, matKey) {
    var bc = C.BIRDS[birdType];
    if (!bc || !bc.mult) return 1;
    var m = bc.mult[matKey];
    return typeof m === 'number' ? m : 1;
  };

  /** Damage dealt to `target` when `other` hits it with the given normal speed. */
  Physics.computeDamage = function (target, other, speed) {
    if ((target.kind !== 'block' && target.kind !== 'pig') || target.isStatic) return 0;
    if (!target.alive || target.dead) return 0;
    if (speed <= target.threshold) return 0;
    var D = C.DAMAGE;
    var ob = other.body;
    var mf;
    if (ob.isStatic) mf = D.staticMassFactor;
    else mf = clamp((2 * ob.mass) / (target.body.mass + ob.mass), D.minMassFactor, D.maxMassFactor);
    var dmg = (speed - target.threshold) * mf * D.scale;
    if (other.kind === 'bird' && !other.ghost) {
      dmg *= D.birdBonus * this.birdMult(other.type, target.kind === 'pig' ? 'pig' : target.mat);
    }
    return dmg;
  };

  /** Apply damage. Returns true if the entity was destroyed/killed. */
  Physics.damage = function (ent, amount, source) {
    if (!this.damageEnabled || !ent.alive || ent.dead || amount <= 0) return false;
    var L = this.listener;
    if (ent.kind === 'block') {
      if (ent.isStatic) return false;
      var applied = Math.min(ent.hp, amount);
      ent.hp -= amount;
      if (L && L.onDamage) L.onDamage(ent, applied, source);
      if (ent.hp <= 0) {
        this.destroyBlock(ent, source);
        return true;
      }
    } else if (ent.kind === 'pig') {
      ent.hp -= amount;
      if (L && L.onDamage) L.onDamage(ent, amount, source);
      if (ent.hp <= 0) {
        if (L && L.onPigKilled) L.onPigKilled(ent, source);
        else this.remove(ent);
        return true;
      }
    }
    return false;
  };

  Physics.destroyBlock = function (ent, source) {
    if (!ent.alive) return;
    this.remove(ent);
    if (this.listener && this.listener.onDestroyed) this.listener.onDestroyed(ent, source);
    if (ent.mat === 'tnt') {
      var p = ent.body.position;
      this.queueExplosion(p.x, p.y, ent.mc.blast, { type: 'tnt', ignore: ent });
    }
  };

  // ---------------------------------------------------------------------
  // Explosions
  // ---------------------------------------------------------------------

  /** Queue an explosion (safe from inside collision callbacks). */
  Physics.queueExplosion = function (x, y, blast, source) {
    this._explosions.push({ x: x, y: y, blast: blast, source: source || {} });
    if (!this._inUpdate) this._flushExplosions();
  };

  Physics._flushExplosions = function () {
    var guard = 0;
    while (this._explosions.length && guard++ < 32) {
      this._explode(this._explosions.shift());
    }
  };

  Physics._explode = function (ex) {
    var R = ex.blast.radius,
      P = ex.blast.power,
      DMG = ex.blast.damage;
    var src = ex.source || {};
    if (this.listener && this.listener.onExplosion) this.listener.onExplosion(ex);
    var ents = this.entities.slice();
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (!e.alive || e === src.ignore || e.ghost) continue;
      var b = e.body;
      if (b.isStatic) continue;
      var dx = b.position.x - ex.x,
        dy = b.position.y - ex.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var size = e.kind === 'block' ? Math.min(e.w, e.h) * 0.5 + Math.max(e.w, e.h) * 0.2 : e.r || 10;
      var d = Math.max(0, dist - size * 0.6);
      if (d >= R) continue;
      var f = 1 - d / R;
      var nx = dist > 0.001 ? dx / dist : 0,
        ny = dist > 0.001 ? dy / dist : -1;
      ny -= 0.3; // a little lift looks (and plays) better
      var nl = Math.sqrt(nx * nx + ny * ny) || 1;
      nx /= nl;
      ny /= nl;
      if (P > 0) {
        var dv = (P * f) / Math.sqrt(Math.max(1, b.mass));
        var vx = b.isSleeping ? 0 : b.velocity.x,
          vy = b.isSleeping ? 0 : b.velocity.y;
        M.Sleeping.set(b, false);
        M.Body.setVelocity(b, { x: vx + nx * dv, y: vy + ny * dv });
        M.Body.setAngularVelocity(b, (b.isSleeping ? 0 : b.angularVelocity) + (nx >= 0 ? 1 : -1) * dv * 0.01);
      } else if (b.isSleeping) {
        M.Sleeping.set(b, false);
      }
      if (this.damageEnabled && (e.kind === 'block' || e.kind === 'pig') && DMG > 0) {
        var mult = src.type ? this.birdMult(src.type, e.kind === 'pig' ? 'pig' : e.mat) : 1;
        this.damage(e, DMG * f * mult, { kind: 'explosion', type: src.type });
      }
    }
  };

  G.Physics = Physics;
})((window.Game = window.Game || {}));

/*
 * effects.js — purely visual effects: particles, score pop-ups, screen
 * shake, flashes and slow motion. Nothing here affects the physics, so it
 * can use Math.random freely and runs on real (frame) time, which keeps it
 * smooth at any display refresh rate.
 *
 * Particles live in a fixed-size pool, so memory stays flat over long sessions.
 */
(function (G) {
  'use strict';

  var MAX_POPUPS = 40;
  var GRAVITY = 900; // world units / s^2 (close to the physics world)

  var FX = {
    particles: [],
    popups: [],
    trauma: 0, // screen shake 0..1
    flash: 0, // white flash 0..1
    flashColor: '255,255,255',
    slow: null, // { t, hold, ramp, scale }
    timeScale: 1,
    focus: null, // slow-motion camera focus {x, y}
    reducedMotion: false,
    maxParticles: 700, // lowered automatically on slow devices (see Renderer.lowerQuality)
    _cursor: 0
  };

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  FX.clear = function () {
    this.particles.length = 0;
    this.popups.length = 0;
    this.trauma = 0;
    this.flash = 0;
    this.slow = null;
    this.timeScale = 1;
    this.focus = null;
  };

  /** Add one particle; reuses the oldest slot when the pool is full. */
  FX.spawn = function (p) {
    p.age = 0;
    p.life = p.life || 1;
    p.rot = p.rot || 0;
    p.vr = p.vr || 0;
    p.vx = p.vx || 0;
    p.vy = p.vy || 0;
    p.size = p.size || 4;
    p.g = p.g == null ? 1 : p.g;
    p.drag = p.drag == null ? 0.4 : p.drag;
    var max = this.maxParticles;
    if (this.particles.length < max) this.particles.push(p);
    else {
      if (this._cursor >= max) this._cursor = 0;
      this.particles[this._cursor] = p;
      this._cursor = (this._cursor + 1) % max;
    }
    return p;
  };

  /**
   * Score pop-up. Numbers that land close together within a moment are merged
   * into one growing total, so a collapsing tower doesn't print a pile of labels.
   */
  FX.popup = function (x, y, text, color, size) {
    var value = typeof text === 'number' ? text : null;
    if (value != null) {
      for (var i = this.popups.length - 1; i >= 0; i--) {
        var q = this.popups[i];
        if (q.value == null || q.age > 0.35 || q.color !== (color || '#ffffff')) continue;
        if (Math.abs(q.x - x) < 70 && Math.abs(q.y - y) < 60) {
          q.value += value;
          q.text = String(q.value);
          q.age = Math.min(q.age, 0.08);
          q.size = Math.min(48, Math.max(q.size, size || 30) + 2);
          return;
        }
      }
    }
    if (this.popups.length >= MAX_POPUPS) this.popups.shift();
    this.popups.push({ x: x, y: y, text: String(text), value: value, color: color || '#ffffff', size: size || 30, age: 0, life: 1.4 });
  };

  FX.shake = function (amount) {
    if (this.reducedMotion) amount *= 0.3;
    this.trauma = Math.min(1, this.trauma + amount);
  };

  FX.flashScreen = function (amount, rgb) {
    this.flash = Math.max(this.flash, amount);
    this.flashColor = rgb || '255,255,255';
  };

  /** Slow motion: ramps down to `scale`, holds, then ramps back (real seconds). */
  FX.slowMotion = function (hold, scale, focus) {
    this.slow = { t: 0, ramp: 0.12, hold: hold, out: 0.35, scale: scale };
    this.focus = focus || null;
  };

  // ---------------------------------------------------------------------
  // Emitters
  // ---------------------------------------------------------------------

  var MAT_FX = {
    wood: { kind: 'splinter', colors: ['#c98a4b', '#a86a35', '#e3ad6c', '#7a4a22'] },
    stone: { kind: 'chip', colors: ['#9aa1ab', '#7d8590', '#c3c9d1', '#5d646f'] },
    ice: { kind: 'shard', colors: ['#c8f0ff', '#9fdcf7', '#ffffff'] },
    glass: { kind: 'shard', colors: ['#d8f7ff', '#aeeaff', '#ffffff'] },
    tnt: { kind: 'splinter', colors: ['#d9443a', '#952820', '#f2c14e'] },
    metal: { kind: 'chip', colors: ['#8d99a8', '#56606d', '#dfe7ef', '#b8c3cf'] },
    terrain: { kind: 'chip', colors: ['#7a5a3a', '#5a3f26'] }
  };

  FX.matColors = function (mat) {
    return (MAT_FX[mat] || MAT_FX.wood).colors;
  };

  /** Debris burst for a block material (colors: optional palette, e.g. the theme's tint). */
  FX.debris = function (mat, x, y, n, power, area, colors) {
    var cfg = MAT_FX[mat] || MAT_FX.wood;
    var cols = colors && colors.length ? colors : cfg.colors;
    area = area || 20;
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var sp = rand(0.3, 1) * (power || 260);
      this.spawn({
        kind: cfg.kind,
        x: x + rand(-area, area),
        y: y + rand(-area * 0.6, area * 0.6),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rand(80, 220),
        rot: rand(0, 6.28),
        vr: rand(-12, 12),
        size: cfg.kind === 'chip' ? rand(3, 7) : cfg.kind === 'shard' ? rand(4, 9) : rand(5, 12),
        color: cols[(Math.random() * cols.length) | 0],
        life: rand(0.9, 1.6),
        bounce: true
      });
    }
    if (mat === 'glass' || mat === 'ice') this.sparkles(x, y, Math.ceil(n / 2), area);
  };

  FX.sparkles = function (x, y, n, area) {
    for (var i = 0; i < n; i++) {
      this.spawn({
        kind: 'sparkle',
        x: x + rand(-area, area),
        y: y + rand(-area, area),
        vx: rand(-40, 40),
        vy: rand(-80, 10),
        size: rand(3, 6),
        life: rand(0.4, 0.8),
        g: 0.15,
        color: '#ffffff'
      });
    }
  };

  FX.dust = function (x, y, n, color, size, spread) {
    for (var i = 0; i < n; i++) {
      var a = rand(Math.PI, Math.PI * 2);
      this.spawn({
        kind: 'dust',
        x: x + rand(-6, 6),
        y: y + rand(-4, 4),
        vx: Math.cos(a) * rand(20, spread || 90),
        vy: Math.sin(a) * rand(10, 60),
        size: rand(0.6, 1.2) * (size || 10),
        grow: rand(14, 28),
        life: rand(0.5, 0.9),
        g: -0.04,
        drag: 2.2,
        color: color || 'rgba(235,225,205,0.8)'
      });
    }
  };

  FX.feathers = function (x, y, n, color) {
    for (var i = 0; i < n; i++) {
      this.spawn({
        kind: 'feather',
        x: x + rand(-10, 10),
        y: y + rand(-10, 10),
        vx: rand(-160, 160),
        vy: rand(-240, -40),
        rot: rand(0, 6.28),
        vr: rand(-4, 4),
        size: rand(7, 12),
        life: rand(1.4, 2.4),
        g: 0.12,
        drag: 2.6,
        sway: rand(1.5, 3),
        phase: rand(0, 6),
        color: color
      });
    }
  };

  FX.poof = function (x, y, r, color) {
    var n = Math.round(10 + r * 0.4);
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var sp = rand(60, 160);
      this.spawn({
        kind: 'puff',
        x: x + Math.cos(a) * r * 0.4,
        y: y + Math.sin(a) * r * 0.4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        size: rand(0.5, 0.8) * r,
        grow: r * 0.9,
        life: rand(0.6, 0.95),
        g: -0.05,
        drag: 3,
        color: color || '#ffffff'
      });
    }
    for (var s = 0; s < 6; s++) {
      var b = rand(0, Math.PI * 2);
      this.spawn({
        kind: 'star',
        x: x,
        y: y,
        vx: Math.cos(b) * rand(120, 240),
        vy: Math.sin(b) * rand(120, 240) - 80,
        rot: rand(0, 6.28),
        vr: rand(-8, 8),
        size: rand(5, 9),
        life: rand(0.6, 1),
        g: 0.5,
        drag: 1.5,
        color: '#fff27a'
      });
    }
  };

  FX.explosion = function (x, y, radius, kind) {
    var splash = kind === 'splash';
    if (!splash) {
      this.spawn({ kind: 'flashball', x: x, y: y, size: radius * 0.35, grow: radius * 0.4, life: 0.22, g: 0, drag: 0 });
      for (var i = 0; i < 12; i++) {
        var a = rand(0, Math.PI * 2);
        var sp = rand(140, 420);
        this.spawn({
          kind: 'fire',
          x: x,
          y: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: rand(9, 18),
          grow: rand(8, 22),
          life: rand(0.3, 0.6),
          g: -0.2,
          drag: 3.5,
          color: Math.random() < 0.5 ? '#ffb22e' : '#ff6a1f'
        });
      }
      for (var k = 0; k < 14; k++) {
        var b = rand(0, Math.PI * 2);
        this.spawn({
          kind: 'spark',
          x: x,
          y: y,
          vx: Math.cos(b) * rand(300, 650),
          vy: Math.sin(b) * rand(300, 650),
          size: rand(2, 3.5),
          life: rand(0.3, 0.6),
          g: 0.6,
          drag: 1.6,
          color: '#fff1a8'
        });
      }
    }
    for (var j = 0; j < (splash ? 8 : 9); j++) {
      var c = rand(0, Math.PI * 2);
      this.spawn({
        kind: 'smoke',
        x: x + rand(-radius * 0.2, radius * 0.2),
        y: y + rand(-radius * 0.2, radius * 0.2),
        vx: Math.cos(c) * rand(40, 140),
        vy: Math.sin(c) * rand(40, 140) - 40,
        size: rand(12, 22),
        grow: rand(18, 36),
        life: rand(0.7, 1.2),
        g: -0.08,
        drag: 2.2,
        color: splash ? 'rgba(220,205,180,0.7)' : 'rgba(90,85,90,0.55)'
      });
    }
    this.spawn({ kind: 'ring', x: x, y: y, size: radius * 0.2, grow: radius * 0.75, life: 0.3, g: 0, drag: 0, color: splash ? '#f2e6c8' : '#ffe7b0' });
    // a few heavier chunks that arc out
    for (var ch = 0; ch < (splash ? 8 : 6); ch++) {
      var ca = rand(Math.PI * 1.1, Math.PI * 1.9);
      this.spawn({
        kind: 'chip',
        x: x,
        y: y,
        vx: Math.cos(ca) * rand(160, 360),
        vy: Math.sin(ca) * rand(220, 420),
        rot: rand(0, 6.28),
        vr: rand(-10, 10),
        size: rand(5, 9),
        life: rand(1, 1.6),
        bounce: true,
        color: splash ? '#c9a77a' : '#5b4a44'
      });
    }
  };

  FX.boostLines = function (x, y, vx, vy) {
    var sp = Math.sqrt(vx * vx + vy * vy) || 1;
    for (var i = 0; i < 8; i++) {
      this.spawn({
        kind: 'spark',
        x: x + rand(-12, 12),
        y: y + rand(-12, 12),
        vx: (-vx / sp) * rand(200, 400) + rand(-40, 40),
        vy: (-vy / sp) * rand(200, 400) + rand(-40, 40),
        size: rand(2, 3),
        life: rand(0.25, 0.45),
        g: 0,
        drag: 2,
        color: '#ffffff'
      });
    }
  };

  // ---------------------------------------------------------------------
  // Update (real seconds; particles follow slow motion)
  // ---------------------------------------------------------------------

  FX.update = function (dt, groundY) {
    // slow-motion envelope
    var s = this.slow;
    if (s) {
      s.t += dt;
      var k;
      if (s.t < s.ramp) k = s.t / s.ramp;
      else if (s.t < s.ramp + s.hold) k = 1;
      else k = 1 - (s.t - s.ramp - s.hold) / s.out;
      if (k <= 0 && s.t > s.ramp) {
        this.slow = null;
        this.timeScale = 1;
        this.focus = null;
      } else {
        k = Math.max(0, Math.min(1, k));
        this.timeScale = 1 + (s.scale - 1) * k;
      }
    } else {
      this.timeScale = 1;
    }
    var sdt = dt * this.timeScale;

    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 3);

    var ps = this.particles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.age += sdt;
      if (p.age >= p.life) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        if (this._cursor >= ps.length) this._cursor = 0;
        continue;
      }
      var damp = Math.max(0, 1 - p.drag * sdt);
      p.vx *= damp;
      p.vy = p.vy * damp + GRAVITY * p.g * sdt;
      if (p.kind === 'feather') p.vx += Math.sin(p.age * p.sway * 2 + p.phase) * 160 * sdt;
      p.x += p.vx * sdt;
      p.y += p.vy * sdt;
      p.rot += p.vr * sdt;
      if (p.bounce && p.y > groundY - p.size * 0.5) {
        p.y = groundY - p.size * 0.5;
        if (p.vy > 0) p.vy *= -0.32;
        p.vx *= 0.6;
        p.vr *= 0.6;
      }
    }
    var pu = this.popups;
    for (var j = pu.length - 1; j >= 0; j--) {
      pu[j].age += dt;
      if (pu[j].age >= pu[j].life) pu.splice(j, 1);
    }
  };

  /** Current shake offset in world units. */
  FX.shakeOffset = function (t) {
    var amt = this.trauma * this.trauma * 16;
    if (amt < 0.05) return { x: 0, y: 0 };
    return {
      x: amt * (Math.sin(t * 61.3) * 0.6 + Math.sin(t * 37.1) * 0.4),
      y: amt * (Math.sin(t * 53.7 + 1.3) * 0.6 + Math.sin(t * 29.3 + 0.4) * 0.4)
    };
  };

  G.Effects = FX;
})((window.Game = window.Game || {}));

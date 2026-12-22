/*
 * main.js — boot, the fixed-timestep game loop, and the wiring between the
 * simulation (game.js/physics.js) and presentation (renderer, audio, UI).
 *
 * Loop: physics advances in fixed 1/60 s steps from an accumulator; the
 * renderer draws every display frame with interpolation (alpha) between the
 * last two steps. This keeps physics identical on 30, 60, 120, 144 or 240 Hz
 * screens while motion stays smooth. Slow motion scales the accumulator, not
 * the step size, so it never changes the outcome of a shot.
 */
(function (G) {
  'use strict';

  var C = G.Config;

  var App = {
    state: 'boot', // boot | menu | levels | play | paused | won | lost
    session: null,
    levelIndex: 0,
    acc: 0,
    last: 0,
    alpha: 0,
    frames: 0,
    steps: 0,
    menuTheme: 'meadow',
    _pendingResult: null,
    _rafId: 0,
    rafImpl: null // override for tests (simulated refresh rates)
  };

  var STATES_PLAYING = { play: 1, won: 1, lost: 1 };

  // ---------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------

  App.boot = function () {
    if (!window.Matter) {
      G.UI.showError('Could not load the physics engine (Matter.js). Please check your internet connection and reload the page.');
      return;
    }
    G.Storage.load();
    G.Audio.init(G.Storage.data.settings);
    G.Physics.init();
    var canvas = document.getElementById('game');
    G.Renderer.init(canvas);
    G.Effects.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    G.UI.init(this.uiHandlers());
    G.Input.init(canvas, this.inputHandlers());
    G.UI.syncSettings(G.Audio.sfxOn, G.Audio.musicOn);

    var self = this;
    var onResize = function () {
      G.Renderer.resize();
      G.UI.layout();
    };
    window.addEventListener('resize', onResize);
    // Moving the window to a screen with another pixel density fires no resize.
    var watchDpr = function () {
      if (!window.matchMedia) return;
      var mq = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
      var onChange = function () {
        if (mq.removeEventListener) mq.removeEventListener('change', onChange);
        else if (mq.removeListener) mq.removeListener(onChange);
        onResize();
        watchDpr();
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    };
    watchDpr();
    window.addEventListener('orientationchange', function () {
      setTimeout(onResize, 120);
    });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        self.autoPause();
        G.Audio.suspend();
      } else {
        G.Audio.resume();
        self.last = 0; // don't simulate the time we were hidden
      }
    });
    window.addEventListener('blur', function () {
      self.autoPause();
    });
    window.addEventListener('focus', function () {
      self._pauseAfterCurtain = false;
    });
    window.addEventListener('pagehide', function () {
      self.autoPause();
    });

    this.showMenu(true);
    this.last = 0;
    this._loop = function (now) {
      self.frame(now);
    };
    this.requestFrame();
  };

  App.requestFrame = function () {
    var raf = this.rafImpl || window.requestAnimationFrame.bind(window);
    this._rafId = raf(this._loop);
  };

  // ---------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------

  App.frame = function (now) {
    var workStart = typeof performance !== 'undefined' ? performance.now() : 0;
    var dtMs = this.last ? now - this.last : C.STEP_MS;
    this.last = now;
    if (dtMs < 0) dtMs = 0;
    if (dtMs > C.MAX_FRAME_MS) dtMs = C.MAX_FRAME_MS;
    var paused = this.state === 'paused';
    var dt = paused ? 0 : dtMs / 1000;
    var FX = G.Effects;

    FX.update(dt, C.GROUND_Y);

    var s = this.session;
    if (s && STATES_PLAYING[this.state]) {
      this.acc += dtMs * FX.timeScale;
      var n = 0;
      while (this.acc >= C.STEP_MS && n < C.MAX_STEPS_PER_FRAME) {
        s.step();
        this.acc -= C.STEP_MS;
        n++;
      }
      if (this.acc >= C.STEP_MS) this.acc = this.acc % C.STEP_MS; // drop backlog after a stall
      this.steps += n;
      this.alpha = this.acc / C.STEP_MS;
      G.UI.setScore(s.score);
      G.UI.setPigs(s.pigsAlive);
    }

    var menuScene = this.state === 'menu' || this.state === 'levels' || this.state === 'boot';
    G.Renderer.render(menuScene ? null : s, this.alpha, dt, { menu: menuScene });
    G.UI.tick(dtMs / 1000);
    this.watchPerformance(dtMs, workStart ? performance.now() - workStart : 0);
    this.frames++;
    this.requestFrame();
  };

  /**
   * Automatic quality: if the device can't hold ~45 fps for about 1.5 s of
   * gameplay, lower the particle budget and canvas resolution (one step at a
   * time, never below the lowest tier). A display or battery saver that caps
   * frames at a steady 30 Hz while each frame is cheap is not a slow device.
   */
  App.watchPerformance = function (dtMs, workMs) {
    if (this.state !== 'play' || document.hidden) {
      this._slow = 0;
      return;
    }
    var capped30 = Math.abs(dtMs - 1000 / 30) < 2.5 && workMs < 12;
    if (dtMs > 1000 / 45 && dtMs < C.MAX_FRAME_MS && !capped30) this._slow = (this._slow || 0) + 1;
    else this._slow = Math.max(0, (this._slow || 0) - 0.5);
    if (this._slow > 90) {
      this._slow = 0;
      if (G.Renderer.lowerQuality()) G.UI.layout();
    }
  };

  // ---------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------

  App.showMenu = function (instant) {
    var self = this;
    var go = function () {
      self.endSession();
      self.state = 'menu';
      self._pauseAfterCurtain = false;
      G.Renderer.setTheme(self.menuTheme);
      G.UI.hideAllOverlays();
      G.UI.hideHud();
      G.UI.showScreen('screen-menu');
      G.UI.layout();
      G.Audio.startMusic('meadow');
      if (!('ontouchstart' in window)) {
        setTimeout(function () {
          var b = document.getElementById('btn-play');
          if (b && self.state === 'menu') b.focus({ preventScroll: true });
        }, 400);
      }
    };
    if (instant) go();
    else G.UI.curtain(go, true);
  };

  App.showLevels = function () {
    var self = this;
    G.UI.curtain(function () {
      self.endSession();
      self.state = 'levels';
      self._pauseAfterCurtain = false;
      G.UI.hideAllOverlays();
      G.UI.hideHud();
      G.UI.buildLevelSelect();
      G.UI.showScreen('screen-levels');
      G.UI.layout();
      G.Audio.startMusic('meadow');
      var cur = G.Storage.highestUnlocked();
      setTimeout(function () {
        if ('ontouchstart' in window) {
          var t = document.querySelector('#levels-list .tile[data-index="' + cur + '"]');
          if (t) t.scrollIntoView({ block: 'center' });
        } else G.UI.focusLevelTile(cur);
      }, 60);
    }, true);
  };

  App.endSession = function () {
    G.Input.cancel();
    this.session = null;
    this._pendingResult = null;
    this._clearIntro();
    G.Input.enabled = false;
    G.Effects.clear();
    G.UI.hideTip();
    G.UI.hideHint();
  };

  App.startLevel = function (index, quick, force) {
    var L = G.LEVELS[index];
    if (!L) return;
    if (!force && !G.Storage.isUnlocked(index)) {
      G.UI.toast('That level is still locked');
      return;
    }
    var self = this;
    G.UI.curtain(function () {
      self.endSession();
      self.levelIndex = index;
      var theme = G.Levels.themeOf(L);
      G.Renderer.setTheme(theme, G.Levels.skyTimeOf(L));
      self.session = new G.Session(L, {
        onEvent: function (type, d, s) {
          self.onGameEvent(type, d, s);
        }
      });
      self.acc = 0;
      self.alpha = 0;
      self.state = 'play';
      G.Input.enabled = true;
      G.UI.hideAllOverlays();
      G.UI.showScreen(null);
      G.UI.showHud(L, index);
      G.UI.updateBirds(self.session);
      G.UI.layout();
      G.Audio.startMusic(theme);
      self.levelIntro(L);
      if (self._pauseAfterCurtain || document.hidden) self.pause();
      self._pauseAfterCurtain = false;
    }, quick);
  };

  /**
   * First-time controls hint, new-bird introductions and level tips. Each is
   * shown only while this level is still being played (a pause postpones it).
   */
  App.levelIntro = function (L) {
    var S = G.Storage;
    var self = this;
    var sess = this.session;
    var later = function (ms, show) {
      var run = function () {
        if (self.session !== sess) return;
        if (self.state === 'paused') self._introTimers.push(setTimeout(run, 400));
        else if (self.state === 'play') show();
      };
      self._introTimers.push(setTimeout(run, ms));
    };
    this._clearIntro();
    if (!S.hasSeen('hint')) {
      later(450, function () {
        G.UI.showHint();
      });
      return;
    }
    for (var i = 0; i < L.birds.length; i++) {
      var t = L.birds[i];
      if (!S.hasSeen('bird', t)) {
        var bc = C.BIRDS[t];
        later(500, function () {
          S.markSeen('bird', t);
          G.UI.showTip('New bird: ' + bc.name + '!', bc.tip, 'bird', t, 7);
        });
        return;
      }
    }
    if (L.hint) {
      later(500, function () {
        G.UI.showTip(L.name, L.hint, null, null, 5);
      });
    }
  };

  App._clearIntro = function () {
    (this._introTimers || []).forEach(clearTimeout);
    this._introTimers = [];
  };

  App.restart = function () {
    if (this.session || this.state === 'won' || this.state === 'lost' || this.state === 'paused') {
      this.startLevel(this.levelIndex, true, true);
    }
  };

  App.next = function () {
    var n = this.levelIndex + 1;
    if (n < G.LEVELS.length && G.Storage.isUnlocked(n)) this.startLevel(n);
    else this.showLevels();
  };

  App.pause = function () {
    if (this.state !== 'play') return;
    G.Input.cancel();
    this.state = 'paused';
    G.UI.hideHint();
    G.UI.showOverlay('screen-pause');
  };

  App.resume = function () {
    if (this.state !== 'paused') return;
    G.UI.hideOverlay('screen-pause');
    this.state = 'play';
    this.last = 0;
  };

  App.autoPause = function () {
    // focus lost mid-transition (even a restart from play): pause as soon as
    // the new level is up
    if (G.UI._curtainBusy) this._pauseAfterCurtain = true;
    if (this.state === 'play') this.pause();
  };

  // ---------------------------------------------------------------------
  // Game events -> sound, particles, HUD
  // ---------------------------------------------------------------------

  var BREAK_SOUND = { wood: 'woodBreak', stone: 'stoneBreak', glass: 'glassBreak', ice: 'iceBreak', tnt: 'woodBreak', metal: 'metalBreak' };
  var POINT_COLOR = { wood: '#ffd27a', stone: '#d9e2f0', glass: '#bff3ff', ice: '#d8f6ff', tnt: '#ffb38a', metal: '#e6edf5' };

  /** The current theme's tint for a material (desert sandstone, night timber...), or null. */
  function themedBlock(mat) {
    var th = G.Renderer.theme;
    if (!th || !th.blocks || !th.blocks[mat]) return null;
    return G.Sprites.matColors(mat, th);
  }

  function debrisColors(mat) {
    var c = themedBlock(mat);
    return c ? [c.base, c.light, c.dark, c.grain || c.dark] : null;
  }

  App.onGameEvent = function (type, d, s) {
    var FX = G.Effects,
      A = G.Audio,
      UI = G.UI;
    var pos, e;
    switch (type) {
      case 'launch':
        A.play('launch', { type: d.type });
        A.play('squawk', { type: d.type });
        G.Renderer.onLaunch(d.pull);
        FX.dust(C.SLING.pouchX, C.SLING.pouchY + 6, 4, 'rgba(255,255,255,0.7)', 6, 60);
        UI.hideHint();
        UI.hideTip();
        UI.updateBirds(s);
        break;
      case 'birdReady':
        UI.updateBirds(s);
        break;
      case 'ability':
        this.onAbility(d, s);
        break;
      case 'impact':
        this.onImpact(d, s);
        break;
      case 'crack':
        e = d.ent;
        pos = e.body.position;
        FX.debris(e.mat, pos.x, pos.y, 4, 140, Math.min(e.w, e.h) * 0.5, debrisColors(e.mat));
        break;
      case 'destroy':
        e = d.ent;
        pos = e.body.position;
        var area = Math.max(e.w, e.h || e.w) * 0.4;
        FX.debris(e.mat, pos.x, pos.y, Math.min(12, 5 + Math.round(area / 8)), 240, area, debrisColors(e.mat));
        FX.dust(pos.x, pos.y, 2, 'rgba(240,230,210,0.6)', 10, 70);
        A.play(BREAK_SOUND[e.mat] || 'woodBreak', { v: 0.8 });
        var tinted = themedBlock(e.mat);
        FX.popup(pos.x, pos.y - 10, d.points, (tinted && tinted.light) || POINT_COLOR[e.mat] || '#fff', 24);
        FX.shake(0.06);
        break;
      case 'pigHurt':
        A.play('pigHurt');
        break;
      case 'lastPig':
        FX.slowMotion(0.75, 0.25, { ent: d.ent });
        A.play('pigHurt');
        break;
      case 'pigPoof':
        e = d.ent;
        pos = e.body.position;
        // a pig knocked out across the edge of the view still poofs if any of it shows
        var inView = pos.x - e.r < C.WORLD_W && pos.x + e.r > 0 && pos.y + e.r > 0 && pos.y - e.r < C.GROUND_Y;
        if (!d.out || inView) {
          FX.poof(Math.max(0, Math.min(C.WORLD_W, pos.x)), pos.y, e.r * 1.4, '#ffd6e0');
          A.play('pop');
          if (!d.out) FX.shake(0.12);
        }
        // pigs knocked out of the world get their points at the edge of the view
        var px = Math.max(40, Math.min(C.WORLD_W - 40, pos.x)),
          py = Math.max(60, Math.min(C.GROUND_Y - 20, pos.y - e.r));
        FX.popup(px, py, d.points, '#8dff7a', d.last ? 40 : 32);
        break;
      case 'explosion':
        var splash = d.source && d.source.splash;
        FX.explosion(d.x, d.y, d.blast.radius, splash ? 'splash' : 'fire');
        if (splash) {
          A.play('stoneBreak', { v: 0.9 });
          A.play('thud', { v: 1 });
          FX.shake(0.35);
        } else {
          A.play('explode', { v: 1 });
          FX.shake(0.6);
          FX.flashScreen(0.22, '255,235,190');
        }
        break;
      case 'birdPoof':
        e = d.ent;
        pos = e.body.position;
        FX.feathers(pos.x, pos.y, 7, G.Sprites.BIRD_LOOK[e.type].body);
        FX.poof(pos.x, pos.y, e.r * 0.9, '#ffffff');
        A.play('pop', { v: 0.5 });
        break;
      case 'birdBonus':
        var waitingIndex = d.order - (s.sling ? 1 : 0);
        var slot = d.order === 0 && s.sling ? { x: C.SLING.pouchX, y: C.SLING.pouchY } : s.waitingSlot(Math.max(0, waitingIndex), d.type);
        FX.feathers(slot.x, slot.y, 6, G.Sprites.BIRD_LOOK[d.type].body);
        FX.poof(slot.x, slot.y, 22, '#fff8d0');
        FX.popup(slot.x, slot.y - 40, d.points, '#ffe14d', 30);
        A.play('bonus', { type: d.type });
        UI.updateBirds(s);
        break;
      case 'won':
        this.finishLevel(true, d);
        break;
      case 'lost':
        this.finishLevel(false, d);
        break;
    }
  };

  App.onAbility = function (d, s) {
    var FX = G.Effects,
      A = G.Audio;
    var col = G.Sprites.BIRD_LOOK[d.type] ? G.Sprites.BIRD_LOOK[d.type].body : '#fff';
    switch (d.kind) {
      case 'split':
        A.play('split');
        FX.feathers(d.x, d.y, 6, col);
        FX.dust(d.x, d.y, 4, 'rgba(255,255,255,0.8)', 8, 60);
        break;
      case 'boost':
        A.play('boost');
        var v = d.ent.body.velocity;
        FX.boostLines(d.x, d.y, v.x, v.y);
        FX.shake(0.08);
        break;
      case 'egg':
        A.play('egg');
        FX.feathers(d.x, d.y, 8, '#ffffff');
        break;
      case 'explode':
        // the explosion event handles the boom
        FX.feathers(d.x, d.y, 10, col);
        break;
      default:
        A.play('squawk', { type: d.type });
    }
  };

  var IMPACT_SOUND = { wood: 'wood', stone: 'stone', glass: 'glass', ice: 'ice', tnt: 'wood', metal: 'metal', terrain: 'thud', ground: 'thud' };

  App.onImpact = function (d, s) {
    var a = d.a,
      b = d.b;
    var speed = d.speed;
    if (speed < 1.8) return;
    var v = Math.min(1, (speed - 1.5) / 10);
    // pick the "interesting" body for the sound
    var block = a.kind === 'block' ? a : b.kind === 'block' ? b : null;
    var bird = a.kind === 'bird' ? a : b.kind === 'bird' ? b : null;
    var other = bird === a ? b : a;
    if (block) G.Audio.play(IMPACT_SOUND[block.mat] || 'wood', { v: v });
    else if (a.kind === 'ground' || b.kind === 'ground') G.Audio.play('thud', { v: v * 0.8 });
    if (bird && speed > 4) {
      G.Effects.feathers(d.x, d.y, Math.min(5, 1 + Math.round(speed / 5)), G.Sprites.BIRD_LOOK[bird.type].body);
      G.Effects.shake(Math.min(0.4, speed * 0.018) * (bird.type === 'big' ? 1.8 : 1));
      if (speed > 7) G.Audio.play('squawk', { type: bird.type });
    }
    if (speed > 4.5) {
      var col = other.kind === 'ground' ? 'rgba(235,220,190,0.75)' : 'rgba(255,255,255,0.6)';
      G.Effects.dust(d.x, d.y, Math.min(6, Math.round(speed / 3)), col, 7, 80);
    }
  };

  App.finishLevel = function (won, d) {
    var self = this;
    var idx = this.levelIndex;
    var L = G.LEVELS[idx];
    G.Input.cancel();
    G.Input.enabled = false;
    if (won) {
      this.state = 'won';
      var wasUnlocked = idx + 1 < G.LEVELS.length && G.Storage.isUnlocked(idx + 1);
      var res = G.Storage.recordResult(L.id, d.score, d.stars);
      var unlockedNow = idx + 1 < G.LEVELS.length && G.Storage.isUnlocked(idx + 1) && !wasUnlocked;
      G.Audio.play('win');
      setTimeout(function () {
        if (self.state !== 'won' || self.levelIndex !== idx) return;
        G.UI.showWin(d.score, d.stars, res.newBest && res.prevBest > 0, idx + 1 < G.LEVELS.length, function (k) {
          G.Audio.play('star', { i: k });
        });
        if (unlockedNow) {
          setTimeout(function () {
            if (self.state === 'won' && self.levelIndex === idx) G.Audio.play('unlock');
          }, 500 + d.stars * 420);
        }
        if (idx === G.LEVELS.length - 1) {
          G.UI.toast('You cleared every level! Can you three-star them all?', 4);
        }
      }, 650);
    } else {
      this.state = 'lost';
      G.Audio.play('lose');
      setTimeout(function () {
        if (self.state !== 'lost' || self.levelIndex !== idx) return;
        G.UI.showLose();
      }, 600);
    }
  };

  // ---------------------------------------------------------------------
  // Handlers for UI and input
  // ---------------------------------------------------------------------

  App.toggleSfx = function () {
    var on = !G.Audio.sfxOn;
    G.Audio.setSfx(on);
    G.Storage.setSetting('sfx', on);
    G.UI.syncSettings(G.Audio.sfxOn, G.Audio.musicOn);
  };

  App.toggleMusic = function () {
    var on = !G.Audio.musicOn;
    G.Audio.setMusic(on);
    G.Storage.setSetting('music', on);
    G.UI.syncSettings(G.Audio.sfxOn, G.Audio.musicOn);
  };

  App.toggleMute = function () {
    var muted = G.Audio.toggleMute();
    G.Storage.setSetting('sfx', G.Audio.sfxOn);
    G.Storage.setSetting('music', G.Audio.musicOn);
    G.UI.syncSettings(G.Audio.sfxOn, G.Audio.musicOn);
    G.UI.toast(muted ? 'Sound muted (M)' : 'Sound on (M)');
  };

  App.uiHandlers = function () {
    var self = this;
    return {
      click: function () {
        G.Audio.unlock();
        G.Audio.play('click');
      },
      play: function () {
        self.showLevels();
      },
      toggleSfx: function () {
        self.toggleSfx();
      },
      toggleMusic: function () {
        self.toggleMusic();
      },
      resetProgress: function () {
        G.Storage.reset();
        G.UI.toast('Progress reset');
      },
      toMenu: function () {
        self.showMenu();
      },
      toLevels: function () {
        self.showLevels();
      },
      startLevel: function (i) {
        self.startLevel(i);
      },
      pause: function () {
        self.pause();
      },
      resume: function () {
        self.resume();
      },
      restart: function () {
        self.restart();
      },
      next: function () {
        self.next();
      }
    };
  };

  App.inputHandlers = function () {
    var self = this;
    return {
      session: function () {
        return self.state === 'play' ? self.session : null;
      },
      anyInput: function () {
        G.Audio.unlock();
      },
      ability: function () {
        if (self.state === 'play' && self.session) self.session.useAbility();
      },
      aimStart: function () {
        G.UI.hideHint();
        G.UI.hideTip();
        document.getElementById('game').classList.add('aiming');
      },
      cancelAim: function () {
        // whatever the app state: a pause or screen change must drop the aim
        document.getElementById('game').classList.remove('aiming');
        if (self.session) self.session.cancelAim();
      },
      aimStretch: function (k) {
        G.Audio.play('stretch', { v: k });
      },
      release: function () {
        document.getElementById('game').classList.remove('aiming');
        if (self.state === 'play' && self.session) self.session.release();
      },
      key: function (k, e) {
        return self.onKey(k, e);
      }
    };
  };

  App.onKey = function (k, e) {
    var st = this.state;
    var lower = k.length === 1 ? k.toLowerCase() : k;
    if (lower === 'm') {
      this.toggleMute();
      return true;
    }
    if (G.UI.overlayOpen('screen-confirm')) {
      if (k === 'Escape') {
        G.UI.hideOverlay('screen-confirm');
        return true;
      }
      return false;
    }
    if (st === 'play') {
      if (k === ' ' || k === 'Enter' || k === 'Spacebar') {
        if (G.UI.hintVisible()) G.UI.hideHint();
        else if (this.session) this.session.useAbility();
        return true;
      }
      if (lower === 'r') {
        this.restart();
        return true;
      }
      if (lower === 'p' || k === 'Escape') {
        this.pause();
        return true;
      }
      return false;
    }
    if (st === 'paused') {
      if (lower === 'p' || k === 'Escape') {
        this.resume();
        return true;
      }
      if (lower === 'r') {
        this.restart();
        return true;
      }
      return false;
    }
    if (st === 'won') {
      if (lower === 'r') {
        this.restart();
        return true;
      }
      if (lower === 'n') {
        this.next();
        return true;
      }
      if (k === 'Escape') {
        this.showLevels();
        return true;
      }
      return false;
    }
    if (st === 'lost') {
      if (lower === 'r') {
        this.restart();
        return true;
      }
      if (k === 'Escape') {
        this.showLevels();
        return true;
      }
      return false;
    }
    if (st === 'levels') {
      var dirs = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      if (dirs[k]) {
        G.UI.moveLevelFocus(dirs[k]);
        return true;
      }
      if (/^[0-9]$/.test(k)) {
        G.UI.levelDigit(k);
        return true;
      }
      if (k === 'Escape' || k === 'Backspace') {
        this.showMenu();
        return true;
      }
      if (k === 'Enter' || k === ' ') {
        var a = document.activeElement;
        if (a && a.classList && a.classList.contains('tile')) {
          G.UI._tileClick(a);
          return true;
        }
      }
      return false;
    }
    if (st === 'menu') {
      var ae = document.activeElement;
      var menuFocus = ae && ae !== document.body && ae.closest && ae.closest('#screen-menu');
      if (k === 'Enter' && !menuFocus) {
        G.Audio.play('click');
        this.showLevels();
        return true;
      }
    }
    return false;
  };

  // ---------------------------------------------------------------------
  // Debug / test hooks (used by the automated browser tests)
  // ---------------------------------------------------------------------

  G.debug = {
    app: App,
    session: function () {
      return App.session;
    },
    /** Start a level immediately (no curtain), optionally with scripted shots. */
    startLevel: function (index, shots) {
      App.endSession();
      App.levelIndex = index;
      var L = G.LEVELS[index];
      G.Renderer.setTheme(G.Levels.themeOf(L), G.Levels.skyTimeOf(L));
      App.session = new G.Session(L, {
        autoShots: shots || null,
        onEvent: function (type, d, s) {
          App.onGameEvent(type, d, s);
        }
      });
      App.acc = 0;
      App.state = 'play';
      G.Input.enabled = true;
      G.UI.hideAllOverlays();
      G.UI.showScreen(null);
      G.UI.showHud(L, index);
      G.UI.updateBirds(App.session);
      G.UI.layout();
      return App.session;
    },
    stats: function () {
      return {
        frames: App.frames,
        steps: App.steps,
        particles: G.Effects.particles.length,
        popups: G.Effects.popups.length,
        bodies: G.Physics.world ? G.Physics.world.bodies.length : 0,
        entities: G.Physics.entities.length,
        state: App.state,
        renderMs: G.Renderer.stats.lastRenderMs
      };
    }
  };

  G.App = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      App.boot();
    });
  } else {
    App.boot();
  }
})((window.Game = window.Game || {}));

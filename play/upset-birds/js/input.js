/*
 * input.js — pointer (mouse, touch, pen) and keyboard input.
 *
 * Aiming: press on/near the bird and drag (direct), or press anywhere in the
 * play area and drag (relative — handy on small phone screens). Release to
 * launch. While a bird is flying, a tap/click (or Space/Enter) uses its ability.
 * Pointer capture keeps the drag alive when the pointer leaves the canvas,
 * and window-level listeners catch a mouse-up outside the window.
 */
(function (G) {
  'use strict';

  var C = G.Config;

  var Input = {
    enabled: false,
    drag: null, // { id, mode: 'direct'|'relative', startX, startY, grabX, grabY }
    handlers: null,
    lastAimSoundPull: 0
  };

  Input.init = function (canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    var self = this;
    canvas.addEventListener('pointerdown', function (e) {
      self._down(e);
    });
    canvas.addEventListener('pointermove', function (e) {
      self._move(e);
    });
    canvas.addEventListener('pointerup', function (e) {
      self._up(e, false);
    });
    canvas.addEventListener('pointercancel', function (e) {
      self._up(e, true);
    });
    canvas.addEventListener('lostpointercapture', function (e) {
      if (self.drag && self.drag.id === e.pointerId) self._up(e, false);
    });
    // Fallbacks for releases outside the canvas / window.
    window.addEventListener('pointerup', function (e) {
      if (self.drag && self.drag.id === e.pointerId) self._up(e, false);
    });
    window.addEventListener('blur', function () {
      self.cancel();
    });
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    // Block page gestures (scroll, pinch, double-tap zoom) on the play area.
    ['touchstart', 'touchmove'].forEach(function (type) {
      canvas.addEventListener(
        type,
        function (e) {
          e.preventDefault();
        },
        { passive: false }
      );
    });
    document.addEventListener(
      'gesturestart',
      function (e) {
        e.preventDefault();
      },
      { passive: false }
    );
    window.addEventListener('keydown', function (e) {
      self._key(e);
    });
  };

  /** Drop any aim in progress (pause, blur, leaving the level...). */
  Input.cancel = function () {
    this.drag = null;
    this.lastAimSoundPull = 0;
    if (this.handlers) this.handlers.cancelAim();
  };

  Input._down = function (e) {
    var h = this.handlers;
    h.anyInput();
    if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var s = h.session();
    if (!s) return;
    if (this.drag) return; // ignore extra fingers while aiming
    e.preventDefault();
    if (s.flight && !s.flight.abilityUsed) {
      h.ability();
      return;
    }
    if (!s.isReady()) return;
    var R = G.Renderer;
    var w = R.toWorld(e.clientX, e.clientY);
    var S = C.SLING;
    var dx = w.x - S.pouchX,
      dy = w.y - S.pouchY;
    var grab = Math.max(S.grabRadius, 46 / R.cssPerWorld());
    var mode = dx * dx + dy * dy <= grab * grab ? 'direct' : 'relative';
    // Direct mode measures the pull from the press point, so the bird never
    // jumps toward the finger and a plain tap cannot launch it.
    this.drag = { id: e.pointerId, mode: mode, startX: e.clientX, startY: e.clientY, pressX: w.x, pressY: w.y, travel: 0 };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* not critical */
    }
    this._aim(e);
    h.aimStart();
  };

  Input._pullFor = function (e) {
    var R = G.Renderer;
    var S = C.SLING;
    var d = this.drag;
    if (d.mode === 'direct') {
      var w = R.toWorld(e.clientX, e.clientY);
      return { x: w.x - d.pressX, y: w.y - d.pressY };
    }
    // relative: full power needs at least ~130 CSS px of drag on any screen
    var cssFull = Math.max(S.maxPull * R.cssPerWorld(), 130);
    var k = S.maxPull / cssFull;
    return { x: (e.clientX - d.startX) * k, y: (e.clientY - d.startY) * k };
  };

  Input._aim = function (e) {
    var s = this.handlers.session();
    if (!s || !this.drag) return;
    if (!s.isReady()) {
      this.cancel();
      return;
    }
    var p = this._pullFor(e);
    var a = s.setAim(p.x, p.y);
    if (a) {
      var pull = Math.sqrt(a.x * a.x + a.y * a.y);
      if (Math.abs(pull - this.lastAimSoundPull) > 45) {
        this.lastAimSoundPull = pull;
        this.handlers.aimStretch(pull / C.SLING.maxPull);
      }
    }
  };

  Input._move = function (e) {
    var d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    d.travel = Math.max(d.travel, Math.hypot(e.clientX - d.startX, e.clientY - d.startY));
    this._aim(e);
  };

  // A press that never travels further than this (CSS px) is a tap, not a shot.
  var TAP_SLOP = 6;

  Input._up = function (e, cancelled) {
    var d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!cancelled && e.clientX != null && this.enabled) {
      d.travel = Math.max(d.travel, Math.hypot(e.clientX - d.startX, e.clientY - d.startY));
      this._aim(e); // final position
    }
    try {
      if (this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    if (!this.drag) return; // the aim was cancelled meanwhile
    if (cancelled || d.travel < TAP_SLOP || !this.handlers.session()) {
      this.cancel();
      return;
    }
    this.drag = null;
    this.lastAimSoundPull = 0;
    this.handlers.release();
  };

  // ---------------------------------------------------------------------
  // Keyboard
  // ---------------------------------------------------------------------

  var REPEAT_BLOCKED = ['p', 'm', 'r', 'n', 'Escape', 'Enter', ' ', 'Spacebar', 'Backspace'];

  Input._key = function (e) {
    var h = this.handlers;
    h.anyInput();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    // Holding a toggle key must not flip it at the key-repeat rate.
    if (e.repeat && REPEAT_BLOCKED.indexOf(k.length === 1 ? k.toLowerCase() : k) >= 0) {
      e.preventDefault();
      return;
    }
    var handled = h.key(k, e);
    if (handled) e.preventDefault();
  };

  G.Input = Input;
})((window.Game = window.Game || {}));

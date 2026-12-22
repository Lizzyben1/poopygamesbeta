/*
 * ui.js — DOM screens: menu, level select, HUD, pause/win/lose panels,
 * hints, toasts and screen transitions. Game logic lives elsewhere; this
 * module only reflects state and forwards button presses to App handlers.
 */
(function (G) {
  'use strict';

  var C = G.Config;

  function $(id) {
    return document.getElementById(id);
  }

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  var UI = {
    current: null, // id of the active full screen
    overlays: {},
    handlers: null,
    shownScore: 0,
    targetScore: 0,
    _toastTimer: null,
    _tipTimer: null,
    _digitBuf: '',
    _digitTimer: null,
    _birdKey: ''
  };

  UI.init = function (handlers) {
    this.handlers = handlers;
    var h = handlers;
    var self0 = this;
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        self0.fitHud();
      }).observe($('hud'));
    }
    var bind = function (id, fn) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('click', function (e) {
        h.click();
        fn(e);
        // keep keyboard shortcuts (Space/Enter) for the game, not the last button
        if (el.closest('.hud')) el.blur();
      });
    };
    bind('btn-play', h.play);
    bind('btn-sfx', h.toggleSfx);
    bind('btn-music', h.toggleMusic);
    bind('btn-pause-sfx', h.toggleSfx);
    bind('btn-pause-music', h.toggleMusic);
    bind('btn-reset', function () {
      UI.showOverlay('screen-confirm');
    });
    bind('btn-confirm-no', function () {
      UI.hideOverlay('screen-confirm');
    });
    bind('btn-confirm-yes', function () {
      UI.hideOverlay('screen-confirm');
      h.resetProgress();
    });
    bind('btn-levels-back', h.toMenu);
    bind('btn-pause', h.pause);
    bind('btn-restart', h.restart);
    bind('btn-resume', h.resume);
    bind('btn-pause-restart', h.restart);
    bind('btn-pause-levels', h.toLevels);
    bind('btn-win-levels', h.toLevels);
    bind('btn-win-replay', h.restart);
    bind('btn-win-next', h.next);
    bind('btn-lose-levels', h.toLevels);
    bind('btn-lose-retry', h.restart);
    bind('btn-hint-ok', function () {
      UI.hideHint();
    });
    bind('btn-rotate-close', function () {
      UI.rotateDismissed = true;
      $('rotate-hint').classList.remove('show');
    });
    $('tip').addEventListener('click', function () {
      UI.hideTip();
    });
    // Keep taps on overlays from reaching the canvas.
    ['hud', 'hint', 'tip'].forEach(function (id) {
      $(id).addEventListener('pointerdown', function (e) {
        e.stopPropagation();
      });
    });
    var touch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    document.documentElement.classList.toggle('touch-device', touch);
    var keys = document.querySelectorAll('.hint-key');
    for (var i = 0; i < keys.length; i++) keys[i].textContent = keys[i].getAttribute(touch ? 'data-touch' : 'data-mouse');
    this.layout();
  };

  // ---------------------------------------------------------------------
  // Screen management
  // ---------------------------------------------------------------------

  /** Switch the main screen (menu / levels / none during play). */
  /** Move focus out of an element that is being hidden (it fades out but stays clickable for a moment). */
  function releaseFocus(el) {
    var a = document.activeElement;
    if (el && a && a !== document.body && el.contains(a) && a.blur) a.blur();
  }

  UI.showScreen = function (id) {
    var screens = ['screen-loading', 'screen-menu', 'screen-levels'];
    for (var i = 0; i < screens.length; i++) {
      var el = $(screens[i]);
      if (screens[i] === id) el.classList.add('active');
      else {
        releaseFocus(el);
        el.classList.remove('active');
      }
    }
    this.current = id;
  };

  UI.showOverlay = function (id) {
    $(id).classList.add('active');
    this.overlays[id] = true;
    var first = $(id).querySelector('button');
    if (first && !('ontouchstart' in window)) {
      setTimeout(function () {
        try {
          first.focus({ preventScroll: true });
        } catch (e) {
          first.focus();
        }
      }, 60);
    }
  };

  UI.hideOverlay = function (id) {
    releaseFocus($(id));
    $(id).classList.remove('active');
    delete this.overlays[id];
  };

  UI.hideAllOverlays = function () {
    for (var id in this.overlays) {
      releaseFocus($(id));
      $(id).classList.remove('active');
    }
    this.overlays = {};
  };

  UI.overlayOpen = function (id) {
    return !!this.overlays[id];
  };

  /** Fade to dark, run fn, fade back in. */
  UI.curtain = function (fn, quick) {
    if (this._curtainBusy) return false; // ignore double clicks mid-transition
    this._curtainBusy = true;
    var self = this;
    var c = $('curtain');
    var t = quick ? 160 : 280;
    c.style.transitionDuration = t + 'ms';
    c.classList.add('on');
    setTimeout(function () {
      try {
        fn();
      } finally {
        self._curtainBusy = false;
        // next frame, so the new scene renders under the curtain first
        setTimeout(function () {
          c.classList.remove('on');
        }, 16);
      }
    }, t);
    return true;
  };

  UI.showError = function (msg) {
    $('loading-text').textContent = msg;
    this.showScreen('screen-loading');
  };

  // ---------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------

  /** Paint the chapter banners; unless forced, only those whose size changed (resize, rotation). */
  UI.repaintBanners = function (force) {
    var arts = document.querySelectorAll('#levels-list canvas.chapter-art');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (var a = 0; a < arts.length; a++) {
      var c = arts[a];
      if (!force && c.width === Math.max(1, Math.round(c.clientWidth * dpr)) && c.height === Math.max(1, Math.round(c.clientHeight * dpr))) continue;
      try {
        G.Renderer.themeThumb(c, c.getAttribute('data-theme'));
      } catch (e) {
        /* decorative only */
      }
    }
  };

  /**
   * The HUD placed above the play area grows upward; if it would run off the
   * top of the screen (it wraps into two rows on narrow screens, or after its
   * contents or fonts change) it moves inside the play area instead.
   */
  UI.fitHud = function () {
    var hud = $('hud');
    if (!hud.classList.contains('outside')) return;
    var R = G.Renderer;
    var k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-k')) || 1;
    var top = (R.insets && R.insets.t) || 0;
    if (hud.offsetHeight * k > R.view.y - 8 - top) hud.classList.remove('outside');
  };

  UI.layout = function () {
    var R = G.Renderer;
    var v = R.view;
    var hud = $('hud');
    hud.classList.toggle('outside', v.y > 70);
    this.fitHud();
    var portrait = window.innerHeight > window.innerWidth * 1.1;
    var small = v.w < 700;
    var rh = $('rotate-hint');
    var playing = $('hud').classList.contains('show');
    rh.classList.toggle('show', portrait && small && playing && !this.rotateDismissed);
    if (this.current === 'screen-levels') this.repaintBanners(false);
  };

  // ---------------------------------------------------------------------
  // Settings buttons
  // ---------------------------------------------------------------------

  UI.syncSettings = function (sfx, music) {
    [['btn-sfx', sfx], ['btn-pause-sfx', sfx], ['btn-music', music], ['btn-pause-music', music]].forEach(function (p) {
      var b = $(p[0]);
      b.setAttribute('aria-pressed', p[1] ? 'true' : 'false');
      b.querySelector('.state').textContent = p[1] ? 'On' : 'Off';
    });
  };

  // ---------------------------------------------------------------------
  // Level select
  // ---------------------------------------------------------------------

  function starSvg(on) {
    return '<svg class="' + (on ? 'on' : '') + '" aria-hidden="true"><use href="#i-star"/></svg>';
  }

  UI.buildLevelSelect = function () {
    var S = G.Storage;
    var list = $('levels-list');
    var groups = G.Levels.grouped();
    var html = '';
    var current = S.highestUnlocked();
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      var chStars = 0;
      grp.levels.forEach(function (it) {
        chStars += S.levelRecord(it.level.id).stars;
      });
      var theme = grp.chapter.theme;
      var th = G.Themes.get(theme);
      var c1 = th.sky[Math.min(1, th.sky.length - 1)][1],
        c2 = th.ground.topDark || th.ground.top;
      html += '<section class="chapter" data-theme="' + esc(theme) + '" style="--ch-a:' + esc(c1) + ';--ch-b:' + esc(c2) + '">';
      html += '<div class="chapter-banner"><canvas class="chapter-art" data-theme="' + esc(theme) + '" aria-hidden="true"></canvas>';
      html += '<div class="chapter-head"><h3>' + esc(grp.chapter.title) + '</h3><span>★ ' + chStars + ' / ' + grp.levels.length * 3 + '</span></div></div>';
      html += '<div class="tiles">';
      for (var i = 0; i < grp.levels.length; i++) {
        var it = grp.levels[i];
        var rec = S.levelRecord(it.level.id);
        var unlocked = S.isUnlocked(it.index);
        var n = it.index + 1;
        if (unlocked) {
          html +=
            '<button class="tile' + (it.index === current && !rec.stars ? ' current' : '') + '" type="button" data-index="' + it.index + '" title="' + esc(it.level.name) + '" aria-label="Level ' + n + ', ' + esc(it.level.name) + ', ' + rec.stars + ' of 3 stars' + (rec.best ? ', best ' + rec.best : '') + '">' +
            '<span class="num">' + n + '</span><span class="tile-stars">' + starSvg(rec.stars > 0) + starSvg(rec.stars > 1) + starSvg(rec.stars > 2) + '</span>' +
            (rec.best ? '<span class="tile-best">' + fmt(rec.best) + '</span>' : '') +
            '</button>';
        } else {
          html +=
            '<button class="tile locked" type="button" data-index="' + it.index + '" aria-disabled="true" aria-label="Level ' + n + ', locked">' +
            '<svg class="lock" aria-hidden="true"><use href="#i-lock"/></svg></button>';
        }
      }
      html += '</div></section>';
    }
    list.innerHTML = html;
    // paint each chapter's landscape into its banner
    this.repaintBanners(true);
    var total = S.totalStars();
    $('star-total').querySelector('span').textContent = total + ' / ' + G.LEVELS.length * 3;
    var self = this;
    var tiles = list.querySelectorAll('.tile');
    for (var t = 0; t < tiles.length; t++) {
      tiles[t].addEventListener('click', function (e) {
        self._tileClick(e.currentTarget);
      });
    }
  };

  UI._tileClick = function (tile) {
    var idx = parseInt(tile.getAttribute('data-index'), 10);
    if (tile.classList.contains('locked')) {
      tile.classList.remove('shake');
      void tile.offsetWidth;
      tile.classList.add('shake');
      this.toast('Clear level ' + idx + ' to unlock this one');
      this.handlers.click();
      return;
    }
    this.handlers.click();
    this.handlers.startLevel(idx);
  };

  UI.focusLevelTile = function (index) {
    var tile = document.querySelector('#levels-list .tile[data-index="' + index + '"]');
    if (!tile) return false;
    try {
      tile.focus({ preventScroll: true });
    } catch (e) {
      tile.focus();
    }
    tile.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return true;
  };

  /** Arrow-key navigation over the level grid (works with any number of chapters/columns). */
  UI.moveLevelFocus = function (dir) {
    var tiles = Array.prototype.slice.call(document.querySelectorAll('#levels-list .tile'));
    if (!tiles.length) return;
    var active = document.activeElement;
    var i = tiles.indexOf(active);
    if (i < 0) {
      this.focusLevelTile(G.Storage.highestUnlocked());
      return;
    }
    if (dir === 'left' || dir === 'right') {
      var ni = Math.max(0, Math.min(tiles.length - 1, i + (dir === 'left' ? -1 : 1)));
      this.focusLevelTile(tiles[ni].getAttribute('data-index'));
      return;
    }
    var r0 = active.getBoundingClientRect();
    var cx = r0.left + r0.width / 2,
      cy = r0.top + r0.height / 2;
    var best = null,
      bestScore = Infinity;
    for (var k = 0; k < tiles.length; k++) {
      if (k === i) continue;
      var r = tiles[k].getBoundingClientRect();
      var tx = r.left + r.width / 2,
        ty = r.top + r.height / 2;
      var dy = ty - cy;
      if (dir === 'down' ? dy <= 4 : dy >= -4) continue;
      var score = Math.abs(dy) * 3 + Math.abs(tx - cx);
      if (score < bestScore) {
        bestScore = score;
        best = tiles[k];
      }
    }
    if (best) this.focusLevelTile(best.getAttribute('data-index'));
  };

  /** Number keys: type a level number (e.g. 1 then 2 for level 12). */
  UI.levelDigit = function (d) {
    var self = this;
    this._digitBuf += d;
    clearTimeout(this._digitTimer);
    var n = parseInt(this._digitBuf, 10);
    if (n >= 1 && n <= G.LEVELS.length) {
      this.focusLevelTile(n - 1);
      this.toast('Level ' + n + (G.Storage.isUnlocked(n - 1) ? ' — press Enter to play' : ' is locked'));
    } else {
      this._digitBuf = d;
      var m = parseInt(d, 10);
      if (m >= 1) this.focusLevelTile(m - 1);
    }
    this._digitTimer = setTimeout(function () {
      self._digitBuf = '';
    }, 900);
  };

  // ---------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------

  UI.showHud = function (level, index) {
    $('hud-level-num').textContent = index + 1;
    $('hud-level-name').textContent = level.name;
    this.shownScore = 0;
    this.targetScore = 0;
    $('hud-score').textContent = '0';
    this._birdKey = '';
    this._pigsShown = -1;
    G.Renderer.portrait($('hud-pig-icon'), 'pig', 'basic');
    $('hud').classList.add('show');
    $('hud').setAttribute('aria-hidden', 'false');
    this.layout();
  };

  UI.hideHud = function () {
    $('hud').classList.remove('show');
    $('hud').setAttribute('aria-hidden', 'true');
    this.layout();
  };

  /** Pigs-left counter next to the birds. */
  UI.setPigs = function (n) {
    if (n === this._pigsShown) return;
    this._pigsShown = n;
    $('hud-pig-count').textContent = '×' + n;
    $('hud-pigs').classList.toggle('cleared', n === 0);
    $('hud-pigs').setAttribute('aria-label', n + ' pigs left');
  };

  UI.setScore = function (score) {
    if (score !== this.targetScore) {
      if (score > this.targetScore) {
        var el = $('hud-score');
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
      this.targetScore = score;
    }
  };

  /** Called every frame: animates the score counter towards its target. */
  UI.tick = function (dt) {
    if (this.shownScore !== this.targetScore) {
      var diff = this.targetScore - this.shownScore;
      var step = Math.max(Math.abs(diff) * Math.min(1, dt * 8), 40 * dt * 60);
      if (Math.abs(diff) <= step) this.shownScore = this.targetScore;
      else this.shownScore += Math.sign(diff) * step;
      $('hud-score').textContent = fmt(this.shownScore);
    }
  };

  /** Bird icons for the birds not yet launched. */
  UI.updateBirds = function (session) {
    var types = session ? session.queue.slice(session.used) : [];
    if (session && (session.state === 'bonus' || session.state === 'won')) types = types.slice(session.bonusPopped);
    var key = types.join(',');
    if (key === this._birdKey) return;
    this._birdKey = key;
    var box = $('hud-birds');
    box.innerHTML = '';
    var max = 6;
    for (var i = 0; i < Math.min(types.length, max); i++) {
      var c = document.createElement('canvas');
      c.width = 30;
      c.height = 30;
      box.appendChild(c);
      G.Renderer.portrait(c, 'bird', types[i]);
    }
    if (types.length > max) {
      var more = document.createElement('span');
      more.className = 'more';
      more.textContent = '+' + (types.length - max);
      box.appendChild(more);
    }
    box.style.display = types.length ? '' : 'none';
    box.setAttribute('aria-label', types.length + ' birds remaining');
  };

  // ---------------------------------------------------------------------
  // Hints & tips
  // ---------------------------------------------------------------------

  UI.showHint = function () {
    $('hint').classList.add('show');
  };

  UI.hideHint = function () {
    if (!$('hint').classList.contains('show')) return;
    $('hint').classList.remove('show');
    G.Storage.markSeen('hint');
  };

  UI.hintVisible = function () {
    return $('hint').classList.contains('show');
  };

  /** Small card with a portrait, title and text. kind: 'bird' | 'pig' | null */
  UI.showTip = function (title, body, kind, type, seconds) {
    $('tip-title').textContent = title;
    $('tip-body').textContent = body;
    var pc = $('tip-portrait');
    pc.style.display = kind ? '' : 'none';
    if (kind) G.Renderer.portrait(pc, kind, type);
    $('tip').classList.add('show');
    clearTimeout(this._tipTimer);
    var self = this;
    this._tipTimer = setTimeout(function () {
      self.hideTip();
    }, (seconds || 6) * 1000);
  };

  UI.hideTip = function () {
    clearTimeout(this._tipTimer);
    $('tip').classList.remove('show');
  };

  UI.toast = function (msg, seconds) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(function () {
      t.classList.remove('show');
    }, (seconds || 1.8) * 1000);
  };

  // ---------------------------------------------------------------------
  // Result screens
  // ---------------------------------------------------------------------

  /** Burst of paper confetti behind the win panel. */
  UI.confetti = function (count) {
    var host = $('confetti');
    if (!host) return;
    host.innerHTML = '';
    var colors = ['#ffd23a', '#ff6b57', '#5bd04a', '#4fb0f2', '#b58bff', '#ff8fb1'];
    for (var i = 0; i < count; i++) {
      var d = document.createElement('i');
      var x = 50 + (Math.random() - 0.5) * 70;
      d.style.left = x + '%';
      d.style.background = colors[i % colors.length];
      d.style.setProperty('--dx', ((Math.random() - 0.5) * 60).toFixed(1) + 'vw');
      d.style.setProperty('--rot', ((Math.random() - 0.5) * 1440).toFixed(0) + 'deg');
      d.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      d.style.animationDuration = (2.2 + Math.random() * 1.6).toFixed(2) + 's';
      d.style.width = (6 + Math.random() * 8).toFixed(0) + 'px';
      d.style.height = (10 + Math.random() * 10).toFixed(0) + 'px';
      host.appendChild(d);
    }
  };

  UI.showWin = function (score, stars, newBest, hasNext, onStar) {
    var starsEls = document.querySelectorAll('#win-stars .big-star');
    for (var i = 0; i < starsEls.length; i++) starsEls[i].classList.remove('on');
    $('win-best').classList.remove('show');
    $('win-score').textContent = '0';
    $('win-title').textContent = stars === 3 ? 'Perfect!' : stars === 2 ? 'Great Shot!' : 'Level Cleared!';
    var next = $('btn-win-next');
    next.querySelector('span').textContent = hasNext ? 'Next' : 'Levels';
    this.showOverlay('screen-win');
    this.confetti(stars >= 2 ? 60 : 30);
    // stars pop in one by one
    var self = this;
    for (var s = 0; s < stars; s++) {
      (function (k) {
        setTimeout(function () {
          if (!self.overlayOpen('screen-win')) return;
          starsEls[k].classList.add('on');
          if (onStar) onStar(k);
        }, 450 + k * 420);
      })(s);
    }
    // score counts up
    var t0 = performance.now();
    var dur = 900;
    var tick = function (now) {
      if (!self.overlayOpen('screen-win')) return;
      var k = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      $('win-score').textContent = fmt(score * e);
      if (k < 1) requestAnimationFrame(tick);
      else if (newBest) $('win-best').classList.add('show');
    };
    requestAnimationFrame(tick);
    setTimeout(function () {
      if (self.overlayOpen('screen-win') && !('ontouchstart' in window)) next.focus();
    }, 80);
  };

  UI.showLose = function () {
    this.showOverlay('screen-lose');
    G.Renderer.portrait($('lose-pig'), 'pig', 'basic', 'laugh');
    // Retry is the primary action, so Enter/Space retries
    var self = this;
    setTimeout(function () {
      if (self.overlayOpen('screen-lose') && !('ontouchstart' in window)) $('btn-lose-retry').focus();
    }, 80);
  };

  G.UI = UI;
})((window.Game = window.Game || {}));

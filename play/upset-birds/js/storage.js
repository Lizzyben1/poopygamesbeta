/*
 * storage.js — saved progress and settings in localStorage.
 *
 * Progress is keyed by level id, so inserting or appending levels never
 * scrambles existing saves. Every storage access is wrapped in try/catch;
 * when storage is unavailable (private mode, blocked cookies) the game keeps
 * working with an in-memory copy.
 */
(function (G) {
  'use strict';

  var KEY = 'ruffled-feathers.save.v1';

  function defaults() {
    return {
      version: 1,
      levels: {}, // id -> { stars, best }
      settings: { sfx: true, music: true },
      seen: { hint: false, birds: {} }
    };
  }

  var Storage = {
    data: defaults(),
    available: false
  };

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  Storage.load = function () {
    var d = defaults();
    try {
      var raw = window.localStorage.getItem(KEY);
      this.available = true;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (isObj(parsed.levels)) d.levels = parsed.levels;
          if (parsed.settings) {
            d.settings.sfx = parsed.settings.sfx !== false;
            d.settings.music = parsed.settings.music !== false;
          }
          if (parsed.seen) {
            d.seen.hint = !!parsed.seen.hint;
            d.seen.birds = isObj(parsed.seen.birds) ? parsed.seen.birds : {};
          }
        }
      }
    } catch (e) {
      this.available = false;
    }
    this.data = d;
    return d;
  };

  Storage.save = function () {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      return false;
    }
  };

  Storage.levelRecord = function (id) {
    var r = this.data.levels[id];
    return r && typeof r === 'object' ? { stars: r.stars | 0, best: r.best | 0 } : { stars: 0, best: 0 };
  };

  Storage.isCompleted = function (id) {
    return this.levelRecord(id).stars > 0;
  };

  /**
   * Level i is unlocked when it is the first level, it was beaten already, or
   * the previous one is completed (so a level added later never locks one the
   * player has beaten).
   */
  Storage.isUnlocked = function (index) {
    if (index <= 0) return true;
    var cur = G.LEVELS[index],
      prev = G.LEVELS[index - 1];
    return (!!cur && this.isCompleted(cur.id)) || (!!prev && this.isCompleted(prev.id));
  };

  /** Highest unlocked level index. */
  Storage.highestUnlocked = function () {
    var n = 0;
    for (var i = 0; i < G.LEVELS.length; i++) if (this.isUnlocked(i)) n = i;
    return n;
  };

  Storage.totalStars = function () {
    var t = 0;
    for (var i = 0; i < G.LEVELS.length; i++) t += this.levelRecord(G.LEVELS[i].id).stars;
    return t;
  };

  /** Record a finished level. Returns { newBest, prevBest, prevStars }. */
  Storage.recordResult = function (id, score, stars) {
    var prev = this.levelRecord(id);
    var rec = {
      stars: Math.max(prev.stars, stars | 0),
      best: Math.max(prev.best, score | 0)
    };
    this.data.levels[id] = rec;
    this.save();
    return { newBest: score > prev.best, prevBest: prev.best, prevStars: prev.stars };
  };

  Storage.getSetting = function (name) {
    return this.data.settings[name];
  };

  Storage.setSetting = function (name, value) {
    this.data.settings[name] = value;
    this.save();
  };

  Storage.markSeen = function (what, key) {
    if (what === 'hint') this.data.seen.hint = true;
    else if (what === 'bird') this.data.seen.birds[key] = true;
    this.save();
  };

  Storage.hasSeen = function (what, key) {
    if (what === 'hint') return !!this.data.seen.hint;
    if (what === 'bird') return !!this.data.seen.birds[key];
    return false;
  };

  /** Wipe progress (settings are kept). */
  Storage.reset = function () {
    var settings = this.data.settings;
    this.data = defaults();
    this.data.settings = settings;
    try {
      window.localStorage.removeItem(KEY);
    } catch (e) {
      /* ignore */
    }
    this.save();
  };

  G.Storage = Storage;
})((window.Game = window.Game || {}));

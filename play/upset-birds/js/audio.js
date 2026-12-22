/*
 * audio.js — all sound is synthesized with the Web Audio API.
 *
 *   Audio.unlock()            call from the first user gesture (autoplay rules)
 *   Audio.play(name, opts)    one-shot sound effect
 *   Audio.startMusic(theme)   looping background track (per-theme flavour)
 *   Audio.setSfx(on) / setMusic(on) / toggleMute()
 *
 * Nothing is created until the first user interaction.
 */
(function (G) {
  'use strict';

  var A = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    sfxOn: true,
    musicOn: true,
    unlocked: false,
    theme: 'meadow',
    wantMusic: false,
    _noise: null,
    _last: {},
    _voices: 0,
    _timer: null,
    _step: 0,
    _nextTime: 0,
    _muteMemory: null
  };

  function midi(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  A.init = function (settings) {
    this.sfxOn = settings ? settings.sfx !== false : true;
    this.musicOn = settings ? settings.music !== false : true;
  };

  /** Create/resume the AudioContext. Must be called from a user gesture. */
  A.unlock = function () {
    try {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.8;
        var comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxOn ? 1 : 0;
        this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = this.musicOn ? 0.55 : 0;
        this.musicBus.connect(this.master);
        var len = this.ctx.sampleRate;
        this._noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var d = this._noise.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.unlocked = true;
      if (this.wantMusic) this._startScheduler();
    } catch (e) {
      /* audio unavailable — the game stays silent */
    }
  };

  A.suspend = function () {
    try {
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
    } catch (e) {
      /* ignore */
    }
  };

  A.resume = function () {
    try {
      if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) this.ctx.resume();
    } catch (e) {
      /* ignore */
    }
  };

  A.setSfx = function (on) {
    this.sfxOn = !!on;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02);
  };

  A.setMusic = function (on) {
    this.musicOn = !!on;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05);
  };

  /** M key: mute everything, or restore what was on before. Returns true if now muted. */
  A.toggleMute = function () {
    if (this.sfxOn || this.musicOn) {
      this._muteMemory = { sfx: this.sfxOn, music: this.musicOn };
      this.setSfx(false);
      this.setMusic(false);
      return true;
    }
    var m = this._muteMemory || { sfx: true, music: true };
    this.setSfx(m.sfx || !m.music);
    this.setMusic(m.music);
    return false;
  };

  // ---------------------------------------------------------------------
  // Building blocks
  // ---------------------------------------------------------------------

  A._ok = function (name, minGap) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return false;
    var now = this.ctx.currentTime;
    if (minGap && this._last[name] && now - this._last[name] < minGap) return false;
    if (this._voices > 28) return false;
    this._last[name] = now;
    return true;
  };

  A._track = function (node, dur) {
    var self = this;
    this._voices++;
    setTimeout(function () {
      self._voices = Math.max(0, self._voices - 1);
    }, (dur + 0.1) * 1000);
    return node;
  };

  /** Oscillator voice with an attack/decay envelope and optional pitch slide. */
  A.tone = function (o) {
    var c = this.ctx;
    var t = (o.at || c.currentTime) + (o.delay || 0);
    var osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || o.dur));
    if (o.vibrato) {
      var lfo = c.createOscillator();
      var lg = c.createGain();
      lfo.frequency.value = o.vibrato;
      lg.gain.value = o.vibratoDepth || 30;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + o.dur + 0.05);
    }
    var g = c.createGain();
    var att = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol != null ? o.vol : 0.2), t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    var node = osc;
    if (o.filter) {
      var f = c.createBiquadFilter();
      f.type = o.filter;
      f.frequency.value = o.cutoff || 1200;
      f.Q.value = o.q || 0.8;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.bus || this.sfxBus);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
    this._track(osc, o.dur);
  };

  /** Filtered noise burst. */
  A.noise = function (o) {
    var c = this.ctx;
    var t = (o.at || c.currentTime) + (o.delay || 0);
    var src = c.createBufferSource();
    src.buffer = this._noise;
    src.loop = true;
    var f = c.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + o.dur);
    f.Q.value = o.q || 1;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol != null ? o.vol : 0.2), t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.bus || this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.dur + 0.05);
    this._track(src, o.dur);
  };

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }

  var BIRD_PITCH = { red: 1, blue: 1.35, yellow: 1.2, black: 0.8, white: 1.1, big: 0.62 };

  // ---------------------------------------------------------------------
  // Sound effects
  // ---------------------------------------------------------------------

  /**
   * Play a named effect. opts.v (0..1) scales loudness; opts.type = bird type.
   */
  A.play = function (name, opts) {
    opts = opts || {};
    var v = opts.v == null ? 1 : Math.max(0.05, Math.min(1, opts.v));
    var self = this;
    var p = BIRD_PITCH[opts.type] || 1;
    switch (name) {
      case 'click':
        if (!this._ok(name, 0.03)) return;
        this.tone({ freq: 760, to: 1100, dur: 0.07, type: 'triangle', vol: 0.18 });
        break;
      case 'stretch':
        if (!this._ok(name, 0.25)) return;
        this.noise({ freq: 300, to: 900, dur: 0.28, vol: 0.06, q: 4 });
        this.tone({ freq: 110, to: 190, dur: 0.3, type: 'sawtooth', vol: 0.04, filter: 'lowpass', cutoff: 500 });
        break;
      case 'launch':
        if (!this._ok(name, 0.05)) return;
        this.noise({ freq: 400, to: 2600, dur: 0.38, vol: 0.32 * v, q: 1.2 });
        this.tone({ freq: 170, to: 55, dur: 0.18, type: 'sine', vol: 0.45 });
        this.tone({ freq: 900 * p, to: 1500 * p, dur: 0.14, type: 'square', vol: 0.07, filter: 'lowpass', cutoff: 2600, delay: 0.03 });
        break;
      case 'squawk':
        if (!this._ok(name, 0.12)) return;
        this.tone({ freq: 620 * p, to: 950 * p, slide: 0.08, dur: 0.22, type: 'sawtooth', vol: 0.09, filter: 'lowpass', cutoff: 2400, vibrato: 28, vibratoDepth: 60 });
        break;
      case 'split':
        if (!this._ok(name, 0.1)) return;
        [1200, 1500, 1850].forEach(function (f, i) {
          self.tone({ freq: f, to: f * 1.25, dur: 0.09, type: 'square', vol: 0.07, filter: 'lowpass', cutoff: 3000, delay: i * 0.05 });
        });
        this.noise({ freq: 2000, dur: 0.12, vol: 0.12, q: 2 });
        break;
      case 'boost':
        if (!this._ok(name, 0.1)) return;
        this.tone({ freq: 260, to: 1900, dur: 0.28, type: 'sawtooth', vol: 0.09, filter: 'lowpass', cutoff: 3200 });
        this.noise({ freq: 800, to: 4000, dur: 0.3, vol: 0.22, q: 1.5 });
        break;
      case 'explode':
        if (!this._ok(name, 0.05)) return;
        this.noise({ filter: 'lowpass', freq: 1600, to: 90, dur: 1.1, vol: 0.9 * v, q: 0.7 });
        this.tone({ freq: 95, to: 32, dur: 0.7, type: 'sine', vol: 0.8 * v });
        this.noise({ filter: 'highpass', freq: 3000, dur: 0.18, vol: 0.25 * v });
        break;
      case 'egg':
        if (!this._ok(name, 0.1)) return;
        this.tone({ freq: 720, to: 260, dur: 0.18, type: 'triangle', vol: 0.25 });
        this.tone({ freq: 1600, to: 700, dur: 0.45, type: 'sine', vol: 0.07, delay: 0.05 });
        break;
      case 'wood':
        if (!this._ok(name, 0.035)) return;
        this.noise({ freq: rnd(600, 900), dur: 0.09, vol: 0.32 * v, q: 2.2 });
        this.tone({ freq: rnd(190, 240), to: 130, dur: 0.1, type: 'triangle', vol: 0.3 * v });
        break;
      case 'woodBreak':
        if (!this._ok(name, 0.05)) return;
        this.noise({ freq: 1400, to: 500, dur: 0.28, vol: 0.4 * v, q: 1.4 });
        for (var i = 0; i < 4; i++) this.noise({ freq: rnd(1500, 3000), dur: 0.035, vol: 0.25 * v, q: 3, delay: i * rnd(0.03, 0.06) });
        this.tone({ freq: 160, to: 90, dur: 0.15, type: 'triangle', vol: 0.3 * v });
        break;
      case 'stone':
        if (!this._ok(name, 0.04)) return;
        this.tone({ freq: rnd(100, 130), to: 60, dur: 0.18, type: 'sine', vol: 0.5 * v });
        this.noise({ filter: 'lowpass', freq: 700, dur: 0.12, vol: 0.3 * v });
        this.noise({ freq: 2400, dur: 0.03, vol: 0.12 * v, q: 3 });
        break;
      case 'stoneBreak':
        if (!this._ok(name, 0.05)) return;
        this.noise({ filter: 'lowpass', freq: 1100, to: 200, dur: 0.55, vol: 0.55 * v });
        for (var j = 0; j < 5; j++) this.noise({ freq: rnd(1200, 2600), dur: 0.04, vol: 0.18 * v, q: 4, delay: j * rnd(0.04, 0.08) });
        break;
      case 'glass':
        if (!this._ok(name, 0.04)) return;
        for (var k = 0; k < 2; k++) this.tone({ freq: rnd(2600, 4800), dur: rnd(0.15, 0.3), type: 'sine', vol: 0.07 * v, delay: k * 0.02 });
        this.noise({ filter: 'highpass', freq: 4500, dur: 0.06, vol: 0.12 * v });
        break;
      case 'glassBreak':
        if (!this._ok(name, 0.05)) return;
        for (var m = 0; m < 6; m++) this.tone({ freq: rnd(2200, 6000), dur: rnd(0.2, 0.5), type: 'sine', vol: 0.07 * v, delay: m * rnd(0.01, 0.04) });
        this.noise({ filter: 'highpass', freq: 3500, dur: 0.4, vol: 0.32 * v });
        break;
      case 'ice':
        if (!this._ok(name, 0.04)) return;
        this.tone({ freq: rnd(1300, 2400), dur: 0.22, type: 'sine', vol: 0.09 * v });
        this.tone({ freq: rnd(2600, 3600), dur: 0.15, type: 'triangle', vol: 0.04 * v });
        this.noise({ freq: 3200, dur: 0.07, vol: 0.12 * v, q: 2 });
        break;
      case 'iceBreak':
        if (!this._ok(name, 0.05)) return;
        for (var n = 0; n < 5; n++) this.tone({ freq: rnd(1200, 3000), dur: rnd(0.2, 0.4), type: 'sine', vol: 0.08 * v, delay: n * 0.025 });
        this.noise({ freq: 2800, to: 1200, dur: 0.35, vol: 0.3 * v, q: 1 });
        break;
      case 'metal':
        if (!this._ok(name, 0.04)) return;
        this.tone({ freq: rnd(520, 680), dur: 0.35, type: 'triangle', vol: 0.12 * v });
        this.tone({ freq: rnd(1300, 1700), dur: 0.25, type: 'sine', vol: 0.06 * v });
        this.noise({ freq: 3000, dur: 0.05, vol: 0.15 * v, q: 3 });
        break;
      case 'metalBreak':
        if (!this._ok(name, 0.05)) return;
        this.tone({ freq: 420, to: 260, dur: 0.6, type: 'triangle', vol: 0.18 * v });
        this.tone({ freq: 1250, to: 900, dur: 0.4, type: 'sine', vol: 0.08 * v });
        this.noise({ filter: 'lowpass', freq: 1400, to: 300, dur: 0.4, vol: 0.4 * v });
        break;
      case 'thud':
        if (!this._ok(name, 0.06)) return;
        this.tone({ freq: 130, to: 55, dur: 0.14, type: 'sine', vol: 0.35 * v });
        this.noise({ filter: 'lowpass', freq: 500, dur: 0.08, vol: 0.15 * v });
        break;
      case 'pigHurt':
        if (!this._ok(name, 0.15)) return;
        this.tone({ freq: rnd(480, 560), to: rnd(760, 880), slide: 0.1, dur: 0.24, type: 'sawtooth', vol: 0.08, filter: 'lowpass', cutoff: 2200, vibrato: 22, vibratoDepth: 50 });
        break;
      case 'pop':
        if (!this._ok(name, 0.04)) return;
        this.tone({ freq: 620, to: 140, dur: 0.16, type: 'sine', vol: 0.45 });
        this.noise({ freq: 1600, dur: 0.1, vol: 0.18, q: 1.2 });
        this.tone({ freq: rnd(700, 820), to: 1100, slide: 0.05, dur: 0.16, type: 'sawtooth', vol: 0.05, filter: 'lowpass', cutoff: 2400, delay: 0.02 });
        break;
      case 'bonus':
        if (!this._ok(name, 0.08)) return;
        this.tone({ freq: 1046, dur: 0.2, type: 'triangle', vol: 0.16 });
        this.tone({ freq: 1568, dur: 0.3, type: 'sine', vol: 0.12, delay: 0.06 });
        this.tone({ freq: 900 * p, to: 1300 * p, dur: 0.1, type: 'square', vol: 0.05, filter: 'lowpass', cutoff: 2500 });
        break;
      case 'star':
        if (!this._ok(name + (opts.i || 0), 0.05)) return;
        var f0 = [784, 988, 1175][opts.i || 0];
        this.tone({ freq: f0, dur: 0.9, type: 'sine', vol: 0.22 });
        this.tone({ freq: f0 * 2.76, dur: 0.5, type: 'sine', vol: 0.05 });
        this.tone({ freq: f0 * 2, dur: 0.6, type: 'triangle', vol: 0.06 });
        break;
      case 'win':
        if (!this._ok(name, 0.5)) return;
        [523, 659, 784, 1046].forEach(function (f, i2) {
          self.tone({ freq: f, dur: 0.22, type: 'square', vol: 0.07, filter: 'lowpass', cutoff: 3000, delay: i2 * 0.11 });
          self.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.12, delay: i2 * 0.11 });
        });
        [523, 659, 784].forEach(function (f) {
          self.tone({ freq: f * 2, dur: 0.9, type: 'triangle', vol: 0.08, delay: 0.5, attack: 0.02 });
        });
        break;
      case 'lose':
        if (!this._ok(name, 0.5)) return;
        [392, 370, 349, 330].forEach(function (f, i3) {
          self.tone({ freq: f, to: i3 === 3 ? f * 0.94 : f, dur: i3 === 3 ? 0.9 : 0.32, type: 'sawtooth', vol: 0.09, filter: 'lowpass', cutoff: 1100, delay: i3 * 0.34, vibrato: i3 === 3 ? 6 : 0, vibratoDepth: 8 });
        });
        break;
      case 'unlock':
        if (!this._ok(name, 0.2)) return;
        [880, 1318].forEach(function (f, i4) {
          self.tone({ freq: f, dur: 0.35, type: 'triangle', vol: 0.12, delay: i4 * 0.08 });
        });
        break;
    }
  };

  // ---------------------------------------------------------------------
  // Music: a tiny step sequencer with per-theme progressions
  // ---------------------------------------------------------------------

  var SONGS = {
    meadow: { bpm: 112, chords: [[48, 'M'], [43, 'M'], [45, 'm'], [41, 'M']], lead: 'square', drums: 1 },
    desert: { bpm: 100, chords: [[50, 'm'], [48, 'M'], [46, 'M'], [45, 'M']], lead: 'sawtooth', drums: 1 },
    ice: { bpm: 90, chords: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], lead: 'sine', drums: 0.5 },
    sunset: { bpm: 96, chords: [[41, 'M'], [45, 'm'], [46, 'M'], [48, 'M']], lead: 'triangle', drums: 0.8 },
    night: { bpm: 88, chords: [[40, 'm'], [48, 'M'], [50, 'M'], [47, 'M']], lead: 'square', drums: 0.7 }
  };
  var ARP = [0, 1, 2, 1, 2, 3, 2, 1];
  var RESTS = [0, 0, 0, 1, 0, 0, 1, 0];

  /** Song for a theme: the theme's own music block, else a built-in preset. */
  A.songFor = function (theme) {
    var th = G.Themes && G.Themes.has && G.Themes.has(theme) ? G.Themes.get(theme) : null;
    var m = (th && th.music) || SONGS[theme] || SONGS.meadow;
    // a theme may give only part of a song: fill in the rest from the default
    if (m !== SONGS.meadow && !m._checked) {
      var def = SONGS.meadow;
      for (var k in def) if (m[k] == null) m[k] = def[k];
      if (!Array.isArray(m.chords) || m.chords.length !== 4) m.chords = def.chords;
      m._checked = true;
    }
    return m;
  };

  A.startMusic = function (theme) {
    this.theme = theme || 'meadow';
    this.wantMusic = true;
    if (this.ctx && this.unlocked) this._startScheduler();
  };

  A.stopMusic = function () {
    this.wantMusic = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  };

  A._startScheduler = function () {
    if (this._timer || !this.ctx) return;
    var self = this;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.1;
    this._timer = setInterval(function () {
      self._schedule();
    }, 30);
  };

  A._schedule = function () {
    var c = this.ctx;
    if (!c || c.state !== 'running') return;
    var song = this.songFor(this.theme);
    var stepDur = 60 / song.bpm / 4; // 16th notes
    // Behind schedule (a busy main thread or a suspension): skip whole steps
    // so nothing is scheduled in the past and the beat stays on the grid.
    if (this._nextTime < c.currentTime + 0.02) {
      var skip = Math.ceil((c.currentTime + 0.02 - this._nextTime) / stepDur);
      this._nextTime += skip * stepDur;
      this._step = (this._step + skip) % 64;
    }
    while (this._nextTime < c.currentTime + 0.15) {
      this._playStep(this._step, this._nextTime, song, stepDur);
      this._nextTime += stepDur;
      this._step = (this._step + 1) % 64;
    }
  };

  A._playStep = function (step, t, song, sd) {
    if (!this.musicOn) return;
    var bus = this.musicBus;
    var bar = Math.floor(step / 16);
    var s = step % 16;
    var ch = song.chords[bar];
    var root = ch[0];
    var third = ch[1] === 'm' ? 3 : 4;
    var tones = [0, third, 7, 12];
    // bass
    if (s === 0 || s === 8 || s === 11) {
      this.tone({ at: t, freq: midi(root - 12 + (s === 11 ? 7 : 0)), dur: sd * 3.2, type: 'triangle', vol: 0.2, bus: bus });
    }
    // pad
    if (s === 0) {
      for (var i = 0; i < 3; i++) {
        this.tone({ at: t, freq: midi(root + 12 + tones[i]), dur: sd * 15, type: 'triangle', vol: 0.028, attack: 0.25, bus: bus, filter: 'lowpass', cutoff: 1400 });
      }
    }
    // lead arpeggio on 8th notes, with a melodic lift on bars 2 and 4
    if (s % 2 === 0) {
      var idx = (s / 2) | 0;
      if (!RESTS[(idx + bar) % 8]) {
        var n = root + 24 + tones[ARP[idx]] + (bar % 2 === 1 && idx > 5 ? 2 : 0);
        this.tone({ at: t, freq: midi(n), dur: sd * 1.6, type: song.lead, vol: song.lead === 'sine' ? 0.06 : 0.035, bus: bus, filter: 'lowpass', cutoff: 2200 });
      }
    }
    var d = song.drums;
    if (!(d > 0)) return;
    // kick
    if (s === 0 || s === 8 || (s === 10 && bar % 2)) {
      this.tone({ at: t, freq: 140, to: 42, dur: 0.14, type: 'sine', vol: 0.28 * d, bus: bus });
    }
    // snare / clap
    if (s === 4 || s === 12) {
      this.noise({ at: t, freq: 1900, dur: 0.11, vol: 0.07 * d, q: 0.9, bus: bus });
    }
    // hats
    if (s % 2 === 0) {
      this.noise({ at: t, filter: 'highpass', freq: 7500, dur: 0.035, vol: (s % 4 === 2 ? 0.035 : 0.018) * d, bus: bus });
    }
  };

  G.Audio = A;
})((window.Game = window.Game || {}));

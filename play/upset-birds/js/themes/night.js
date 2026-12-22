/* Moonlit Keep — castles with lit windows under a starry sky. */
(function (G) {
  'use strict';

  function deadTree(g, x, y, s) {
    g.strokeStyle = '#141b2b';
    g.lineCap = 'round';
    g.lineWidth = 9 * s;
    g.beginPath();
    g.moveTo(x, y + 40 * s);
    g.lineTo(x + 4 * s, y - 60 * s);
    g.stroke();
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(x + 3 * s, y - 30 * s);
    g.lineTo(x - 30 * s, y - 70 * s);
    g.moveTo(x + 4 * s, y - 45 * s);
    g.lineTo(x + 34 * s, y - 85 * s);
    g.moveTo(x + 4 * s, y - 58 * s);
    g.lineTo(x - 10 * s, y - 96 * s);
    g.stroke();
  }

  function lantern(g, K, x, y) {
    g.fillStyle = 'rgba(255,210,110,0.22)';
    g.beginPath();
    g.arc(x, y - 52, 26, 0, K.TAU);
    g.fill();
    g.strokeStyle = '#141826';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 46);
    g.stroke();
    g.fillStyle = '#ffd56a';
    K.roundRect(g, x - 7, y - 62, 14, 16, 3);
    g.fill();
    g.lineWidth = 2;
    g.stroke();
  }

  G.Themes.register({
    id: 'night',
    name: 'Moonlit Keep',
    sky: [[0, '#060922'], [0.45, '#17204e'], [0.8, '#323879'], [1, '#4a4688']],
    dusk: { color: '#000008', amount: 0.5, sunDrop: -40 },
    sun: { x: 1320, y: 140, r: 48, color: '#fdf6d8', glow: 'rgba(200,210,255,0.4)', moon: true, halo: true },
    stars: 170,
    cloud: { top: '#525a98', bottom: '#2c3164', shade: '#22264f', rim: 'rgba(200,210,255,0.55)', alpha: 0.75 },
    ground: { top: '#3d6b4f', topLight: '#5f9474', topDark: '#28493a', soil: '#2c3044', soilDark: '#13151f', edge: 'grass' },
    ambient: 'fireflies',
    vignette: 'rgba(0,0,20,0.42)',
    blocks: {
      wood: { base: '#a8703e', light: '#c98f58', dark: '#6e4522' },
      stone: { base: '#7f879a', light: '#a7afc2', dark: '#555c70', line: '#22263a' },
      terrain: { base: '#414a66', light: '#566086', dark: '#2a3048', line: '#141826', grain: '#3d6b4f' }
    },
    music: { bpm: 88, chords: [[40, 'm'], [48, 'M'], [50, 'M'], [47, 'M']], lead: 'square', drums: 0.7 },

    paintSky: function (g, K) {
      // a faint band of distant stars
      var rr = K.rng(0.913);
      g.save();
      g.translate(800, 260);
      g.rotate(-0.35);
      var band = g.createLinearGradient(0, -90, 0, 90);
      band.addColorStop(0, 'rgba(160,170,255,0)');
      band.addColorStop(0.5, 'rgba(170,180,255,0.12)');
      band.addColorStop(1, 'rgba(160,170,255,0)');
      g.fillStyle = band;
      g.fillRect(-1100, -90, 2200, 180);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (var i = 0; i < 260; i++) {
        g.fillRect((rr() - 0.5) * 2000, (rr() - 0.5) * 150, 1.1, 1.1);
      }
      g.restore();
    },

    paintFar: function (g, K) {
      K.hills(g, { base: 640, amp: 30, freq: 0.004, phase: 2.1, top: '#262d5c', bottom: '#20264e', rim: 'rgba(140,150,230,0.3)' });
      K.castle(g, 330, 650, 1.0, '#1b2147', '#ffd76a', 0.21);
      K.castle(g, 1230, 640, 0.85, '#1b2147', '#ffcf5a', 0.67);
      K.haze(g, 660, 60, '#3a3f80');
    },

    paintMid: function (g, K) {
      K.hills(g, { base: 712, amp: 30, freq: 0.006, phase: 0.6, top: '#203048', bottom: '#172235', rim: '#2f4562' });
      deadTree(g, 120, 720, 1);
      deadTree(g, 880, 715, 0.9);
      deadTree(g, 1560, 720, 1);
      lantern(g, K, 620, 780);
      lantern(g, K, 1110, 782);
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      K.cobbles(g, rr, '#2f3550', 'rgba(0,0,0,0.45)');
      K.blades(g, rr, 800, ['#2c5a40', '#3d6b4f', '#4f8461'], 120, 11);
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#1d3a2b', '#264a37'], 70, 11);
      // glowing mushrooms
      [[40, 824], [1575, 822]].forEach(function (m) {
        g.fillStyle = 'rgba(120,255,220,0.18)';
        g.beginPath();
        g.arc(m[0], m[1] - 8, 16, 0, K.TAU);
        g.fill();
        g.fillStyle = '#d8fff4';
        g.fillRect(m[0] - 2, m[1] - 8, 4, 10);
        g.fillStyle = '#5fe0c0';
        g.beginPath();
        g.arc(m[0], m[1] - 8, 8, Math.PI, 0);
        g.closePath();
        g.fill();
      });
    }
  });
})((window.Game = window.Game || {}));

/* Sunset Cove — a glowing sea, island silhouettes and swaying palms. */
(function (G) {
  'use strict';

  function hut(g, K, x, y, s) {
    g.fillStyle = '#4a2a5c';
    g.fillRect(x - 30 * s, y - 40 * s, 4 * s, 40 * s);
    g.fillRect(x + 26 * s, y - 40 * s, 4 * s, 40 * s);
    g.fillRect(x - 32 * s, y - 44 * s, 64 * s, 30 * s);
    g.beginPath();
    g.moveTo(x - 44 * s, y - 40 * s);
    g.lineTo(x, y - 74 * s);
    g.lineTo(x + 44 * s, y - 40 * s);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,190,110,0.85)';
    g.fillRect(x - 8 * s, y - 36 * s, 16 * s, 14 * s);
  }

  G.Themes.register({
    id: 'sunset',
    name: 'Sunset Cove',
    sky: [[0, '#33266a'], [0.32, '#8e3d88'], [0.55, '#ee6f6c'], [0.68, '#ffad6a'], [1, '#ffda9c']],
    dusk: { color: '#1e1240', amount: 0.45, sunDrop: 25 },
    sun: { x: 1020, y: 610, r: 92, color: '#ffdf86', glow: 'rgba(255,190,110,0.6)' },
    cloud: { top: '#ffd0ae', bottom: '#d77a92', shade: '#a65584', rim: 'rgba(255,230,190,0.95)', alpha: 0.9 },
    ground: { top: '#f3b97c', topLight: '#ffdcae', topDark: '#d4894f', soil: '#d48a52', soilDark: '#82462a', edge: 'sand' },
    ambient: 'gulls',
    vignette: 'rgba(60,20,60,0.3)',
    blocks: {
      wood: { base: '#c97f45', light: '#eaa66a', dark: '#8d4f25' },
      stone: { base: '#a59aa6', light: '#cfc4cf', dark: '#766a78', line: '#3a2f3c' },
      terrain: { base: '#9c5c3e', light: '#bd7a55', dark: '#6b3a24', line: '#3e1f12', grain: '#f3b97c' }
    },
    music: { bpm: 96, chords: [[41, 'M'], [45, 'm'], [46, 'M'], [48, 'M']], lead: 'triangle', drums: 0.8 },

    paintSky: function (g, K) {
      g.fillStyle = 'rgba(255,220,180,0.22)';
      for (var b = 0; b < 4; b++) g.fillRect(K.X0, 470 + b * 34, K.X1 - K.X0, 6);
    },

    paintFar: function (g, K) {
      // sea
      g.fillStyle = K.linear(g, 615, 770, [[0, '#f79a72'], [0.35, '#c4607e'], [1, '#553877']]);
      g.fillRect(K.X0, 615, K.X1 - K.X0, 170);
      // glitter path under the sun
      for (var r = 0; r < 12; r++) {
        var ww = 170 - r * 12;
        g.fillStyle = 'rgba(255,226,150,' + (0.85 - r * 0.05).toFixed(2) + ')';
        K.roundRect(g, 1020 - ww / 2 + Math.sin(r * 1.7) * 12, 621 + r * 11, ww, 4, 2);
        g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 2;
      for (var w = 0; w < 30; w++) {
        var wx = (w * 97) % 1700 - 50,
          wy = 640 + ((w * 37) % 120);
        g.beginPath();
        g.moveTo(wx, wy);
        g.lineTo(wx + 30, wy);
        g.stroke();
      }
      // islands sit on the horizon, with a soft reflection below
      [[300, 130, 30, '#6e3a72'], [345, 55, 44, '#5a2e62'], [1420, 95, 22, '#6e3a72']].forEach(function (is) {
        g.fillStyle = is[3];
        g.beginPath();
        g.ellipse(is[0], 618, is[1], is[2], 0, Math.PI, 0);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(80,30,90,0.22)';
        g.beginPath();
        g.ellipse(is[0], 618, is[1] * 0.95, is[2] * 0.45, 0, 0, Math.PI);
        g.closePath();
        g.fill();
      });
      K.palm(g, 330, 600, 0.45, '#5a2e62');
      K.haze(g, 618, 30, '#ffd3a0');
    },

    paintMid: function (g, K) {
      var dune = K.hills(g, { base: 745, amp: 18, freq: 0.006, phase: 1.0, top: '#eba56c', bottom: '#cf8150', rim: '#ffd4a0' });
      hut(g, K, 760, K.heightAt(dune, 760) + 6, 0.9);
      K.palm(g, 70, 790, 1.05, '#3d2050');
      K.palm(g, 150, 790, 0.75, '#4a2a5c');
      K.palm(g, 1555, 790, 1.0, '#3d2050');
      K.palm(g, 1460, 792, 0.6, '#4a2a5c');
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      for (var sh = 0; sh < 18; sh++) {
        var x = rr() * 1600,
          y = 830 + rr() * 55;
        g.fillStyle = rr() < 0.5 ? '#fff0e0' : '#ffc4b0';
        g.beginPath();
        g.arc(x, y, 5, Math.PI, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(120,60,40,0.5)';
        g.lineWidth = 1;
        g.stroke();
      }
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#8a6a3a', '#a07a44', '#6f5530'], 34, 12);
      // a starfish in the corner
      g.save();
      g.translate(1540, 840);
      g.fillStyle = '#ff8a6a';
      g.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = (i / 10) * K.TAU - Math.PI / 2;
        var r = i % 2 ? 5 : 13;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = '#a84a3a';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }
  });
})((window.Game = window.Game || {}));

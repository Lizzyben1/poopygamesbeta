/* Frost Fortress — snowy peaks, frosted pines and glittering ice spires. */
(function (G) {
  'use strict';

  function spire(g, K, x, base, h, w) {
    g.beginPath();
    g.moveTo(x - w, base);
    g.lineTo(x - w * 0.2, base - h * 0.55);
    g.lineTo(x, base - h);
    g.lineTo(x + w * 0.3, base - h * 0.5);
    g.lineTo(x + w, base);
    g.closePath();
    g.fillStyle = K.linear(g, base - h, base, [[0, 'rgba(225,248,255,0.95)'], [1, 'rgba(130,200,240,0.9)']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#5ea8d6';
    g.stroke();
    g.beginPath();
    g.moveTo(x, base - h);
    g.lineTo(x + w * 0.05, base);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.stroke();
  }

  G.Themes.register({
    id: 'ice',
    name: 'Frost Fortress',
    sky: [[0, '#5aaeea'], [0.45, '#9fd6fd'], [0.78, '#dcf2ff'], [1, '#f6fcff']],
    dusk: { color: '#c3a2ff', amount: 0.5, sunDrop: 40, horizon: true },
    sun: { x: 300, y: 130, r: 44, color: '#ffffff', glow: 'rgba(220,240,255,0.75)', halo: true },
    cloud: { top: '#ffffff', bottom: '#e6f1fa', shade: '#bcd5ea', rim: 'rgba(255,255,255,0.95)', alpha: 0.96 },
    ground: { top: '#f4fbff', topLight: '#ffffff', topDark: '#bcd9ef', soil: '#a9cbe6', soilDark: '#6b93bc', edge: 'snow' },
    ambient: 'snow',
    vignette: 'rgba(20,60,110,0.24)',
    blocks: {
      stone: { base: '#94a3b8', light: '#c2cedc', dark: '#64728a', line: '#2e3748', grain: '#56637a', snow: '#ffffff' },
      wood: { base: '#b98455', light: '#d9a777', dark: '#7f5330' },
      terrain: { base: '#8ea6c4', light: '#b3c8e0', dark: '#5f7795', line: '#33445c', grain: '#f4fbff' }
    },
    music: { bpm: 90, chords: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], lead: 'sine', drums: 0.5 },

    paintFar: function (g, K) {
      K.mountains(g, {
        peaks: [[0, 470, 270], [330, 430, 300], [760, 490, 250], [1180, 410, 330], [1560, 470, 250]],
        base: 760,
        top: '#9ebde4',
        bottom: '#c3d9f0',
        shadow: 'rgba(60,80,140,0.2)',
        snow: '#ffffff',
        rim: 'rgba(255,255,255,0.55)',
        seed: 0.57
      });
      K.haze(g, 690, 140, '#f2faff');
    },

    paintMid: function (g, K, rr) {
      var back = K.hills(g, { base: 705, amp: 26, freq: 0.005, phase: 0.4, top: '#f5fbff', bottom: '#d3e7f6', rim: '#ffffff', rimWidth: 3 });
      spire(g, K, 560, 765, 110, 18);
      spire(g, K, 600, 770, 80, 14);
      spire(g, K, 1500, 765, 120, 20);
      [[80, 1.2], [150, 0.9], [700, 1.0], [1080, 0.75], [1590, 1.1]].forEach(function (t) {
        K.pine(g, t[0], K.heightAt(back, t[0]) + 60, t[1], { trunk: '#5a3a22', leaf: '#2f6f6a', leafLight: '#4f938b', leafDark: '#1b4743' }, '#ffffff');
      });
      // frozen pond sheen
      K.ellipse(g, 930, 772, 150, 12);
      g.fillStyle = K.linear(g, 760, 784, [[0, 'rgba(190,230,255,0.9)'], [1, 'rgba(140,200,240,0.9)']]);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(830, 768);
      g.lineTo(900, 768);
      g.moveTo(960, 776);
      g.lineTo(1010, 776);
      g.stroke();
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      for (var k = 0; k < 16; k++) {
        var kx = rr() * 1600;
        g.fillStyle = 'rgba(170,225,255,0.9)';
        g.strokeStyle = '#5ea8d6';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(kx - 5, 802);
        g.lineTo(kx, 788 - rr() * 8);
        g.lineTo(kx + 5, 802);
        g.closePath();
        g.fill();
        g.stroke();
      }
    },

    paintNear: function (g, K, rr) {
      // one continuous, lumpy snowbank along the front edge
      var pts = [];
      for (var x = -80; x <= 1700; x += 40 + rr() * 50) pts.push([x, 812 - rr() * 9]);
      g.beginPath();
      g.moveTo(-80, 836);
      g.lineTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) {
        var mx = (pts[i - 1][0] + pts[i][0]) / 2;
        g.quadraticCurveTo(mx, Math.min(pts[i - 1][1], pts[i][1]) - 7, pts[i][0], pts[i][1]);
      }
      g.lineTo(1700, 836);
      g.closePath();
      g.fillStyle = K.linear(g, 800, 836, [[0, 'rgba(255,255,255,0.97)'], [0.6, 'rgba(236,246,255,0.95)'], [1, 'rgba(200,224,245,0.0)']]);
      g.fill();
      g.strokeStyle = 'rgba(150,190,225,0.55)';
      g.lineWidth = 1.5;
      g.stroke();
      // sparkle glints on the bank
      g.fillStyle = 'rgba(255,255,255,0.95)';
      for (var k = 0; k < 40; k++) {
        var sx = rr() * 1600,
          sy = 810 + rr() * 14;
        g.fillRect(sx - 2, sy, 4, 1);
        g.fillRect(sx, sy - 2, 1, 4);
      }
    }
  });
})((window.Game = window.Game || {}));

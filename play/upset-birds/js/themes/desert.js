/* Dusty Dunes — layered mesas, rippled dunes and cacti under a big sun. */
(function (G) {
  'use strict';

  function mesa(g, K, x, top, w, base, col) {
    g.beginPath();
    g.moveTo(x - w / 2 - 50, base);
    g.lineTo(x - w / 2 - 8, top + 22);
    g.lineTo(x - w / 2 + 10, top);
    g.lineTo(x + w / 2 - 12, top);
    g.lineTo(x + w / 2 + 6, top + 18);
    g.lineTo(x + w / 2 + 52, base);
    g.closePath();
    g.fillStyle = K.linear(g, top, base, [[0, col[0]], [1, col[1]]]);
    g.fill();
    g.save();
    g.clip();
    // strata
    for (var i = 0; i < 6; i++) {
      g.fillStyle = K.rgba(col[2], 0.25 + (i % 2) * 0.1);
      g.fillRect(x - w, top + 18 + i * 22, w * 2, 6);
    }
    // shadowed right face
    g.beginPath();
    g.moveTo(x + w * 0.18, top);
    g.lineTo(x + w / 2 + 60, top);
    g.lineTo(x + w / 2 + 60, base);
    g.lineTo(x + w * 0.1, base);
    g.closePath();
    g.fillStyle = 'rgba(120,50,30,0.18)';
    g.fill();
    g.restore();
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(255,236,200,0.6)';
    g.beginPath();
    g.moveTo(x - w / 2 - 8, top + 22);
    g.lineTo(x - w / 2 + 10, top);
    g.lineTo(x + w / 2 - 12, top);
    g.stroke();
  }

  function arch(g, K, x, y) {
    g.beginPath();
    g.moveTo(x - 80, y);
    g.quadraticCurveTo(x - 92, y - 120, x - 10, y - 140);
    g.quadraticCurveTo(x + 80, y - 150, x + 86, y);
    g.lineTo(x + 50, y);
    g.quadraticCurveTo(x + 46, y - 96, x, y - 98);
    g.quadraticCurveTo(x - 44, y - 92, x - 42, y);
    g.closePath();
    g.fillStyle = K.linear(g, y - 150, y, [[0, '#e49660'], [1, '#c4703e']]);
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = '#8f4a26';
    g.stroke();
  }

  G.Themes.register({
    id: 'desert',
    name: 'Dusty Dunes',
    sky: [[0, '#ff8a4c'], [0.4, '#ffbb72'], [0.75, '#ffe2a2'], [1, '#fff4d2']],
    dusk: { color: '#ff5a3a', amount: 0.5, sunDrop: 60, horizon: true },
    sun: { x: 1180, y: 215, r: 78, color: '#fff2c6', glow: 'rgba(255,236,170,0.65)', halo: true },
    cloud: { top: '#fff6e6', bottom: '#fbd9ad', shade: '#eab27d', rim: 'rgba(255,255,255,0.9)', alpha: 0.88 },
    ground: { top: '#f4cf87', topLight: '#fff1c6', topDark: '#d9a85c', soil: '#e2a75f', soilDark: '#a96d31', edge: 'sand' },
    ambient: 'dust',
    vignette: 'rgba(110,50,10,0.24)',
    blocks: {
      wood: { base: '#d39a5c', light: '#efc38a', dark: '#9a6634', grain: '#8c5a2c' },
      stone: { base: '#d3a874', light: '#efcb98', dark: '#a67b4b', line: '#5a3b1c', grain: '#9c7244' },
      terrain: { base: '#d18b53', light: '#e8a76b', dark: '#9c5f32', line: '#5c3317', grain: '#f4cf87' }
    },
    music: { bpm: 100, chords: [[50, 'm'], [48, 'M'], [46, 'M'], [45, 'M']], lead: 'sawtooth', drums: 1 },

    paintFar: function (g, K) {
      mesa(g, K, 120, 500, 300, 760, ['#efb07c', '#e39a64', '#c46a3a']);
      mesa(g, K, 560, 560, 200, 760, ['#f2bb88', '#e6a46f', '#c97945']);
      mesa(g, K, 1340, 480, 320, 760, ['#efae78', '#df955d', '#c26637']);
      K.haze(g, 690, 140, '#ffe7c0');
    },

    paintMid: function (g, K, rr) {
      var back = K.hills(g, { base: 690, amp: 30, freq: 0.0034, phase: 0.8, top: '#f6cd8c', bottom: '#e8b06a', rim: 'rgba(255,248,224,0.8)' });
      arch(g, K, 900, K.heightAt(back, 900) + 30);
      // dune ripples
      g.strokeStyle = 'rgba(190,120,60,0.25)';
      g.lineWidth = 2;
      for (var r = 0; r < 18; r++) {
        var x = rr() * 1600,
          y = 712 + rr() * 50;
        g.beginPath();
        g.moveTo(x - 40, y);
        g.quadraticCurveTo(x, y - 7, x + 40, y);
        g.stroke();
      }
      var front = K.hills(g, { base: 745, amp: 22, freq: 0.005, phase: 2.2, top: '#f3c681', bottom: '#dfa35b', rim: '#fff0c8' });
      [[120, 1.1], [640, 0.8], [1560, 0.95], [1020, 0.6]].forEach(function (c) {
        K.cactus(g, c[0], K.heightAt(front, c[0]) + 22, c[1], { leaf: '#5fa04a', line: '#2f5a24', flower: '#ff6f8e' });
      });
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      g.strokeStyle = 'rgba(170,110,50,0.35)';
      g.lineWidth = 2;
      for (var i = 0; i < 30; i++) {
        var x = rr() * 1600,
          y = 830 + rr() * 60;
        g.beginPath();
        g.moveTo(x - 30, y);
        g.quadraticCurveTo(x, y - 6, x + 30, y);
        g.stroke();
      }
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#c9a24c', '#b88d3a', '#d8b65e'], 40, 11);
      K.rocks(g, rr, 14, 808, 822, '#c98d52');
    }
  });
})((window.Game = window.Game || {}));

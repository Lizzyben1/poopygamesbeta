/* Ember Peak — a smouldering volcano, basalt spires and rivers of lava. */
(function (G) {
  'use strict';

  function volcanoCone(g, K, x, base, hw, h) {
    var top = base - h;
    g.beginPath();
    g.moveTo(x - hw, base);
    g.quadraticCurveTo(x - hw * 0.35, base - h * 0.55, x - hw * 0.16, top);
    g.lineTo(x + hw * 0.14, top + 4);
    g.quadraticCurveTo(x + hw * 0.4, base - h * 0.5, x + hw, base);
    g.closePath();
    g.fillStyle = K.linear(g, top, base, [[0, '#3d2a32'], [1, '#55343a']]);
    g.fill();
    // lit (left) slope from the lava glow
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,120,60,0.12)';
    g.fillRect(x - hw, top, hw * 0.9, h);
    // lava streams down the flanks
    g.strokeStyle = '#ff7a2a';
    g.lineCap = 'round';
    [[-0.08, -0.5, 4], [0.05, 0.42, 3], [-0.02, -0.15, 2.5]].forEach(function (st) {
      g.lineWidth = st[2];
      g.beginPath();
      g.moveTo(x + hw * st[0], top + 4);
      g.bezierCurveTo(x + hw * st[0] + st[1] * 40, top + h * 0.3, x + hw * st[1] * 0.6, top + h * 0.6, x + hw * st[1], base);
      g.stroke();
    });
    g.restore();
    // crater glow
    var cg = g.createRadialGradient(x, top, 4, x, top, hw * 0.5);
    cg.addColorStop(0, 'rgba(255,190,90,0.9)');
    cg.addColorStop(0.4, 'rgba(255,110,40,0.45)');
    cg.addColorStop(1, 'rgba(255,80,30,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(x, top, hw * 0.5, 0, K.TAU);
    g.fill();
  }

  /** A soft column of smoke and ash rising from the crater. */
  function plume(g, K, x, y, rr) {
    for (var i = 0; i < 16; i++) {
      var k = i / 16;
      var px = x + Math.sin(k * 5) * 30 + k * 160,
        py = y - k * 380;
      var r = 30 + k * 90;
      var gr = g.createRadialGradient(px, py, r * 0.2, px, py, r);
      gr.addColorStop(0, 'rgba(70,50,58,' + (0.5 - k * 0.25).toFixed(2) + ')');
      gr.addColorStop(1, 'rgba(70,50,58,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(px, py, r, 0, K.TAU);
      g.fill();
    }
  }

  function spire(g, K, x, base, w, h, lean) {
    g.beginPath();
    g.moveTo(x - w / 2, base);
    g.lineTo(x - w * 0.3 + lean * 0.4, base - h * 0.55);
    g.lineTo(x + lean - 4, base - h);
    g.lineTo(x + lean + 6, base - h + 10);
    g.lineTo(x + w * 0.32 + lean * 0.3, base - h * 0.45);
    g.lineTo(x + w / 2, base);
    g.closePath();
    g.fillStyle = K.linear(g, base - h, base, [[0, '#4a3b42'], [1, '#2a2025']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,140,80,0.35)';
    g.beginPath();
    g.moveTo(x - w / 2, base);
    g.lineTo(x - w * 0.3 + lean * 0.4, base - h * 0.55);
    g.lineTo(x + lean - 4, base - h);
    g.stroke();
  }

  function lavaRiver(g, K, y0, y1, rr) {
    g.beginPath();
    g.moveTo(K.X0, y0);
    for (var x = K.X0; x <= K.X1; x += 40) g.lineTo(x, y0 + Math.sin(x * 0.01) * 5);
    g.lineTo(K.X1, y1);
    for (var x2 = K.X1; x2 >= K.X0; x2 -= 40) g.lineTo(x2, y1 + Math.sin(x2 * 0.013 + 1) * 4);
    g.closePath();
    g.fillStyle = K.linear(g, y0, y1, [[0, '#ffcf5a'], [0.4, '#ff8a2a'], [1, '#c9361e']]);
    g.fill();
    // cooling crust plates
    for (var i = 0; i < 26; i++) {
      var px = K.X0 + rr() * (K.X1 - K.X0),
        py = y0 + 4 + rr() * (y1 - y0 - 8);
      K.ellipse(g, px, py, 14 + rr() * 22, 3 + rr() * 3);
      g.fillStyle = 'rgba(70,30,25,0.55)';
      g.fill();
    }
    K.haze(g, y0, 50, '#ff9a4a');
  }

  G.Themes.register({
    id: 'volcano',
    name: 'Ember Peak',
    sky: [[0, '#1b0f1e'], [0.35, '#45192a'], [0.7, '#9a3a27'], [1, '#ec8a3c']],
    dusk: { color: '#000000', amount: 0.3, sunDrop: 0 },
    sun: { x: 1290, y: 175, r: 46, color: '#ffb36b', glow: 'rgba(255,110,50,0.45)', halo: true },
    stars: 40,
    cloud: { top: '#6b4c55', bottom: '#38242b', shade: '#2a1a20', rim: 'rgba(255,140,80,0.55)', alpha: 0.85 },
    ground: { top: '#3f3337', topLight: '#6e5a5c', topDark: '#261d21', soil: '#2b2125', soilDark: '#110c0e', edge: 'rock' },
    ambient: 'embers',
    vignette: 'rgba(35,0,0,0.42)',
    blocks: {
      stone: { base: '#77737b', light: '#9a96a0', dark: '#504c56', line: '#1d1a20', grain: '#46424b' },
      wood: { base: '#956246', light: '#b47d58', dark: '#5f3a27', grain: '#4f2e1e' },
      terrain: { base: '#3d3236', light: '#584a4f', dark: '#241c20', line: '#120e10', grain: '#7a3a2a' }
    },
    music: { bpm: 120, chords: [[40, 'm'], [36, 'M'], [38, 'M'], [35, 'M']], lead: 'sawtooth', drums: 1 },

    paintFar: function (g, K, rr) {
      // jagged far ridges
      K.mountains(g, {
        peaks: [[80, 520, 220], [420, 560, 200], [1500, 530, 230]],
        base: 760,
        top: '#3a2630',
        bottom: '#4a2c33',
        shadow: 'rgba(0,0,0,0.25)',
        rim: 'rgba(255,130,70,0.35)',
        seed: 0.83
      });
      plume(g, K, 900, 380, rr);
      volcanoCone(g, K, 900, 760, 330, 380);
      K.haze(g, 680, 120, '#c9562e');
    },

    paintMid: function (g, K, rr) {
      lavaRiver(g, K, 742, 770, rr);
      spire(g, K, 130, 760, 90, 190, -8);
      spire(g, K, 220, 760, 60, 120, 10);
      spire(g, K, 1390, 760, 110, 230, 12);
      spire(g, K, 1520, 760, 70, 140, -10);
      spire(g, K, 640, 760, 56, 100, 6);
      var front = K.hills(g, { base: 784, amp: 12, freq: 0.007, phase: 1.2, top: '#3a2e32', bottom: '#241b1f', rim: 'rgba(255,140,80,0.45)', rimWidth: 2 });
      // charred dead trees
      [[330, 1.0], [1080, 0.8]].forEach(function (t) {
        var x = t[0],
          y = K.heightAt(front, x) + 8,
          s = t[1];
        g.strokeStyle = '#1b1215';
        g.lineCap = 'round';
        g.lineWidth = 7 * s;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 3 * s, y - 70 * s);
        g.stroke();
        g.lineWidth = 3.5 * s;
        g.beginPath();
        g.moveTo(x + 2 * s, y - 40 * s);
        g.lineTo(x - 26 * s, y - 64 * s);
        g.moveTo(x + 3 * s, y - 56 * s);
        g.lineTo(x + 28 * s, y - 86 * s);
        g.stroke();
      });
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      // glowing cracks in the basalt
      for (var i = 0; i < 14; i++) {
        var x = rr() * 1600,
          y = 830 + rr() * 50;
        g.beginPath();
        g.moveTo(x, y);
        for (var k = 0; k < 4; k++) {
          x += 14 + rr() * 22;
          y += (rr() - 0.5) * 14;
          g.lineTo(x, y);
        }
        g.lineCap = 'round';
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(255,110,40,0.25)';
        g.stroke();
        g.lineWidth = 2;
        g.strokeStyle = '#ffa04a';
        g.stroke();
      }
    },

    paintNear: function (g, K, rr) {
      // dark boulders in the corners, rim-lit by the lava
      [[30, 846, 46, 26], [96, 856, 26, 14], [1570, 846, 50, 28], [1500, 858, 24, 13]].forEach(function (b) {
        K.ellipse(g, b[0], b[1], b[2], b[3]);
        g.fillStyle = '#1f171a';
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(255,130,70,0.55)';
        g.beginPath();
        g.ellipse(b[0], b[1], b[2], b[3], 0, Math.PI * 1.05, Math.PI * 1.7);
        g.stroke();
      });
    }
  });
})((window.Game = window.Game || {}));

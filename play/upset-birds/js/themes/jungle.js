/* Jungle Ruins — misty karst peaks, a waterfall, and an overgrown temple. */
(function (G) {
  'use strict';

  /** Tall, round-shouldered limestone peaks. */
  function karst(g, K, peaks, base, top, bottom, rim) {
    peaks.forEach(function (p) {
      var x = p[0],
        ty = p[1],
        hw = p[2];
      g.beginPath();
      g.moveTo(x - hw * 1.3, base);
      g.bezierCurveTo(x - hw * 1.05, base - (base - ty) * 0.55, x - hw * 0.95, ty + 10, x - hw * 0.35, ty);
      g.quadraticCurveTo(x, ty - 22, x + hw * 0.4, ty + 4);
      g.bezierCurveTo(x + hw * 0.95, ty + 16, x + hw * 1.05, base - (base - ty) * 0.5, x + hw * 1.3, base);
      g.closePath();
      g.fillStyle = K.linear(g, ty, base, [[0, top], [1, bottom]]);
      g.fill();
      if (rim) {
        g.lineWidth = 2.5;
        g.strokeStyle = rim;
        g.stroke();
      }
      // a darker vertical cleft on the shadow side
      g.save();
      g.clip();
      g.fillStyle = 'rgba(20,60,60,0.14)';
      g.beginPath();
      g.moveTo(x + hw * 0.15, ty);
      g.quadraticCurveTo(x + hw * 0.05, ty + (base - ty) * 0.5, x + hw * 0.3, base);
      g.lineTo(x + hw * 1.4, base);
      g.lineTo(x + hw * 1.4, ty);
      g.closePath();
      g.fill();
      g.restore();
    });
  }

  /** A stepped temple pyramid with a shrine on top. */
  function pyramid(g, K, x, base, s, color, light) {
    for (var i = 0; i < 5; i++) {
      var w = (190 - i * 32) * s,
        h = 20 * s;
      var y = base - (i + 1) * h;
      g.fillStyle = color;
      g.fillRect(x - w / 2, y, w, h + 1);
      g.fillStyle = light;
      g.fillRect(x - w / 2, y, w, 3 * s);
    }
    g.fillStyle = color;
    g.fillRect(x - 22 * s, base - 140 * s, 44 * s, 42 * s);
    g.fillStyle = light;
    g.fillRect(x - 26 * s, base - 144 * s, 52 * s, 6 * s);
    g.fillStyle = K.shade(color, -0.25);
    K.roundRect(g, x - 7 * s, base - 128 * s, 14 * s, 30 * s, 6 * s);
    g.fill();
    // the central stair
    g.fillStyle = K.rgba('#000000', 0.08);
    g.fillRect(x - 12 * s, base - 100 * s, 24 * s, 100 * s);
  }

  /** A bumpy wall of canopy (many overlapping crowns). */
  function canopy(g, K, rr, base, amp, cols) {
    var crowns = [];
    for (var x = K.X0 - 20; x < K.X1 + 40; x += 38 + rr() * 30) {
      crowns.push([x, base - rr() * amp, 34 + rr() * 30]);
    }
    g.fillStyle = cols.dark;
    g.fillRect(K.X0, base, K.X1 - K.X0, 200);
    crowns.forEach(function (c) {
      g.fillStyle = cols.line;
      g.beginPath();
      g.arc(c[0], c[1], c[2] + 2.5, 0, K.TAU);
      g.fill();
    });
    crowns.forEach(function (c) {
      g.fillStyle = K.linear(g, c[1] - c[2], c[1] + c[2], [[0, cols.light], [0.55, cols.base], [1, cols.dark]]);
      g.beginPath();
      g.arc(c[0], c[1], c[2], 0, K.TAU);
      g.fill();
    });
    crowns.forEach(function (c) {
      g.fillStyle = K.rgba(cols.light, 0.55);
      g.beginPath();
      g.arc(c[0] - c[2] * 0.3, c[1] - c[2] * 0.35, c[2] * 0.35, 0, K.TAU);
      g.fill();
    });
    return crowns;
  }

  function vine(g, x, y, len, sway, color) {
    g.strokeStyle = color;
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + sway, y + len * 0.35, x - sway, y + len * 0.7, x + sway * 0.4, y + len);
    g.stroke();
    g.fillStyle = color;
    for (var k = 0.2; k < 1; k += 0.18) {
      var vx = x + Math.sin(k * 6) * sway * 0.6,
        vy = y + len * k;
      g.beginPath();
      g.ellipse(vx + 4, vy, 5, 2.4, 0.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Weathered stone pillar, optionally broken, with moss and a vine. */
  function pillar(g, K, x, base, h, broken) {
    var w = 30;
    g.fillStyle = K.linear(g, base - h, base, [[0, '#a7ad97'], [1, '#6f7766']]);
    g.beginPath();
    g.moveTo(x - w / 2, base);
    g.lineTo(x - w / 2, base - h + (broken ? 8 : 0));
    if (broken) {
      g.lineTo(x - 4, base - h - 6);
      g.lineTo(x + 3, base - h + 4);
      g.lineTo(x + w / 2, base - h - 2);
    } else g.lineTo(x + w / 2, base - h);
    g.lineTo(x + w / 2, base);
    g.closePath();
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#3e4536';
    g.stroke();
    for (var s = base - 26; s > base - h + 10; s -= 26) {
      g.beginPath();
      g.moveTo(x - w / 2, s);
      g.lineTo(x + w / 2, s);
      g.strokeStyle = 'rgba(40,50,35,0.35)';
      g.stroke();
    }
    if (!broken) {
      g.fillStyle = '#8e957f';
      g.fillRect(x - w / 2 - 6, base - h - 9, w + 12, 10);
      g.strokeStyle = '#3e4536';
      g.strokeRect(x - w / 2 - 6, base - h - 9, w + 12, 10);
    }
    g.fillStyle = 'rgba(80,160,60,0.75)';
    K.ellipse(g, x - 4, base - h + (broken ? 4 : -10), 16, 6);
    g.fill();
    vine(g, x + 8, base - h + 2, h * 0.55, 6, '#3e8f3a');
  }

  /** A carved stone face half swallowed by the jungle (original design). */
  function idol(g, K, x, base, s) {
    g.save();
    g.translate(x, base);
    g.scale(s, s);
    g.fillStyle = K.linear(g, -120, 0, [[0, '#a9ae98'], [1, '#727a68']]);
    K.roundRect(g, -52, -120, 104, 124, 22);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#3d4436';
    g.stroke();
    // brow, eyes, nose and a stern mouth
    g.fillStyle = '#5c6454';
    g.fillRect(-40, -92, 80, 10);
    g.fillStyle = '#2d3229';
    K.roundRect(g, -34, -78, 22, 14, 5);
    g.fill();
    K.roundRect(g, 12, -78, 22, 14, 5);
    g.fill();
    g.fillStyle = '#868d78';
    g.beginPath();
    g.moveTo(-8, -64);
    g.lineTo(8, -64);
    g.lineTo(12, -38);
    g.lineTo(-12, -38);
    g.closePath();
    g.fill();
    g.fillStyle = '#2d3229';
    K.roundRect(g, -26, -28, 52, 9, 4);
    g.fill();
    // moss cap and creepers
    g.fillStyle = '#4c9c3c';
    K.ellipse(g, -10, -118, 46, 14);
    g.fill();
    g.fillStyle = '#6cbf4f';
    K.ellipse(g, -18, -122, 26, 8);
    g.fill();
    vine(g, 36, -112, 90, 8, '#3a8a35');
    vine(g, -44, -108, 70, 6, '#3a8a35');
    g.restore();
  }

  function waterfall(g, K, x, top, base, w) {
    // a rocky cliff with ledges
    g.fillStyle = K.linear(g, top - 30, base, [[0, '#7d9a86'], [1, '#4c6a59']]);
    g.beginPath();
    g.moveTo(x - w - 90, base);
    g.lineTo(x - w - 70, top + 60);
    g.lineTo(x - w - 40, top + 40);
    g.lineTo(x - w - 30, top + 6);
    g.quadraticCurveTo(x - w, top - 20, x, top - 14);
    g.quadraticCurveTo(x + w + 20, top - 22, x + w + 40, top + 4);
    g.lineTo(x + w + 56, top + 50);
    g.lineTo(x + w + 80, top + 70);
    g.lineTo(x + w + 100, base);
    g.closePath();
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(40,60,50,0.5)';
    g.stroke();
    g.fillStyle = 'rgba(30,50,40,0.18)';
    g.fillRect(x + w / 2 + 4, top + 10, w + 50, base - top);
    // a crown of foliage on top
    [[-w - 40, 2, 26], [-w - 6, -14, 30], [w * 0.2, -18, 26], [w + 24, -10, 28], [w + 52, 6, 22]].forEach(function (b) {
      g.fillStyle = '#2f7a2c';
      g.beginPath();
      g.arc(x + b[0], top + b[1], b[2] + 2, 0, K.TAU);
      g.fill();
      g.fillStyle = '#4fa63f';
      g.beginPath();
      g.arc(x + b[0], top + b[1], b[2], 0, K.TAU);
      g.fill();
      g.fillStyle = 'rgba(150,220,110,0.7)';
      g.beginPath();
      g.arc(x + b[0] - b[2] * 0.3, top + b[1] - b[2] * 0.35, b[2] * 0.38, 0, K.TAU);
      g.fill();
    });
    // water
    g.fillStyle = K.linear(g, top, base, [[0, 'rgba(225,250,255,0.95)'], [1, 'rgba(160,220,235,0.9)']]);
    g.fillRect(x - w / 2, top - 14, w, base - top + 14);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 2;
    for (var i = 0; i < 6; i++) {
      var sx = x - w / 2 + 4 + (i * (w - 8)) / 5;
      g.beginPath();
      g.moveTo(sx, top);
      g.lineTo(sx + (i % 2 ? 1 : -1), base - 6);
      g.stroke();
    }
    // foam
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (var f = 0; f < 7; f++) {
      g.beginPath();
      g.arc(x - w / 2 - 6 + f * ((w + 12) / 6), base - 4 + (f % 2) * 3, 9 + (f % 3) * 3, 0, K.TAU);
      g.fill();
    }
  }

  G.Themes.register({
    id: 'jungle',
    name: 'Jungle Ruins',
    sky: [[0, '#1d7a8a'], [0.4, '#4cb0a4'], [0.74, '#c4ebbd'], [1, '#f2f9d6']],
    dusk: { color: '#ff9b5e', amount: 0.45, sunDrop: 50, horizon: true },
    sun: { x: 1240, y: 165, r: 60, color: '#fff7cc', glow: 'rgba(255,248,190,0.6)', halo: true },
    cloud: { top: '#ffffff', bottom: '#def3e6', shade: '#a9d4c0', rim: 'rgba(255,255,255,0.9)', alpha: 0.88 },
    ground: { top: '#4fae3c', topLight: '#94dd66', topDark: '#2d7a28', soil: '#7b4f2d', soilDark: '#3d2614', edge: 'grass' },
    ambient: 'pollen',
    vignette: 'rgba(0,45,35,0.3)',
    blocks: {
      stone: { base: '#959d8b', light: '#bcc4b0', dark: '#666f5f', line: '#2c3329', grain: '#58614f', moss: '#5aa83f' },
      wood: { base: '#b9773e', light: '#d99a5c', dark: '#7d4b22', grain: '#6e401c' },
      terrain: { base: '#6e5a3c', light: '#8d7750', dark: '#4b3c28', line: '#2a2014', grain: '#4fae3c' }
    },
    music: { bpm: 104, chords: [[45, 'm'], [43, 'M'], [41, 'M'], [40, 'm']], lead: 'triangle', drums: 1 },

    paintSky: function (g, K) {
      // soft light shafts through the humid air
      g.save();
      g.globalAlpha = 0.12;
      g.fillStyle = '#fffbe0';
      [[1240, -0.32], [1240, -0.12], [1240, 0.1]].forEach(function (r) {
        g.save();
        g.translate(r[0], 165);
        g.rotate(Math.PI / 2 + 0.55 + r[1]);
        g.beginPath();
        g.moveTo(0, -8);
        g.lineTo(900, -70);
        g.lineTo(900, 70);
        g.lineTo(0, 8);
        g.closePath();
        g.fill();
        g.restore();
      });
      g.restore();
    },

    paintFar: function (g, K) {
      karst(g, K, [[140, 470, 90], [380, 420, 110], [1020, 440, 95], [1300, 400, 120], [1560, 470, 90]], 760, '#7fb7a6', '#a9d4c0', 'rgba(255,255,255,0.35)');
      K.haze(g, 600, 120, '#d8f1e2');
      karst(g, K, [[640, 520, 80], [860, 545, 70], [1440, 540, 70]], 760, '#6aa592', '#8fc4ae', 'rgba(255,255,255,0.3)');
      pyramid(g, K, 860, 548, 0.75, '#6a9c8a', '#8ec0ab');
      K.haze(g, 690, 110, '#e4f6e6');
    },

    paintMid: function (g, K, rr) {
      waterfall(g, K, 470, 520, 760, 40);
      canopy(g, K, rr, 712, 56, { light: '#7ccf62', base: '#3f9a3f', dark: '#256b31', line: '#1d4f26' });
      [[110, 1.25], [700, 1.05], [1330, 1.2], [1560, 0.95]].forEach(function (t) {
        K.palm(g, t[0], 780, t[1], '#24603a');
      });
      pillar(g, K, 820, 790, 120, false);
      pillar(g, K, 900, 792, 86, true);
      pillar(g, K, 1240, 790, 104, true);
      idol(g, K, 1090, 796, 0.9);
      var front = K.hills(g, { base: 772, amp: 14, freq: 0.006, phase: 2.0, top: '#52a842', bottom: '#2f7a2c', rim: '#8bd86a', rimWidth: 3 });
      [[300, 1.0], [620, 0.85], [1420, 1.1]].forEach(function (b) {
        K.bush(g, b[0], K.heightAt(front, b[0]) + 8, b[1], { leaf: '#3c9a3a', leafLight: '#7fd062' });
      });
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      // old temple paving peeking through the soil
      for (var i = 0; i < 9; i++) {
        var x = rr() * 1600,
          y = 836 + rr() * 40;
        K.roundRect(g, x, y, 46 + rr() * 30, 16, 4);
        g.fillStyle = 'rgba(150,158,135,0.55)';
        g.fill();
        g.strokeStyle = 'rgba(40,40,30,0.35)';
        g.lineWidth = 1.5;
        g.stroke();
      }
      K.blades(g, rr, 800, ['#2d7a28', '#3f9a33', '#5fbf45'], 200, 15);
      K.flowers(g, rr, 800, 22, ['#ff5a4a', '#ff9f2e', '#f7e14a', '#ff7ac8']);
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#1f5e25', '#2d7a28', '#3a8a30'], 80, 14);
      // broad tropical leaves in the corners
      // (kept low, in the ground band, so they never hide a block or a pig)
      [[-30, 872, -0.3, 1.0], [30, 884, -0.12, 0.8], [1630, 872, Math.PI + 0.3, 1.0], [1570, 884, Math.PI + 0.12, 0.8]].forEach(function (f) {
        g.save();
        g.translate(f[0], f[1]);
        g.rotate(f[2]);
        g.scale(f[3], f[3]);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(30, -34, 92, -36, 124, -6);
        g.bezierCurveTo(92, 22, 34, 22, 0, 0);
        g.closePath();
        g.fillStyle = K.linear(g, -30, 20, [[0, '#5cb847'], [1, '#2a7a2c']]);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = '#1e5a22';
        g.stroke();
        g.strokeStyle = 'rgba(200,255,170,0.55)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(4, 0);
        g.quadraticCurveTo(60, -8, 120, -6);
        for (var v = 24; v < 110; v += 18) {
          g.moveTo(v, -4 - v * 0.02);
          g.lineTo(v + 14, -18 + v * 0.06);
          g.moveTo(v, -4 - v * 0.02);
          g.lineTo(v + 14, 10 - v * 0.03);
        }
        g.stroke();
        g.restore();
      });
    }
  });
})((window.Game = window.Game || {}));

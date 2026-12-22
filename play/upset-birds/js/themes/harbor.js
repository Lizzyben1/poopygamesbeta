/* Stormy Harbor — a rolling grey sea, a lighthouse in the rain, a wet stone quay. */
(function (G) {
  'use strict';

  function lighthouse(g, K, x, base, s) {
    // rocky outcrop
    g.fillStyle = '#3c4552';
    g.beginPath();
    g.moveTo(x - 90 * s, base + 10);
    g.quadraticCurveTo(x - 60 * s, base - 34 * s, x - 10 * s, base - 30 * s);
    g.quadraticCurveTo(x + 50 * s, base - 40 * s, x + 96 * s, base + 10);
    g.closePath();
    g.fill();
    // tower with red bands
    var top = base - 190 * s;
    g.save();
    g.beginPath();
    g.moveTo(x - 24 * s, base - 28 * s);
    g.lineTo(x - 15 * s, top);
    g.lineTo(x + 15 * s, top);
    g.lineTo(x + 24 * s, base - 28 * s);
    g.closePath();
    g.fillStyle = '#e8e4dc';
    g.fill();
    g.clip();
    g.fillStyle = '#c6453a';
    for (var b = 0; b < 3; b++) g.fillRect(x - 30 * s, base - 70 * s - b * 50 * s, 60 * s, 22 * s);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(x + 4 * s, top, 30 * s, base - top);
    g.restore();
    // lamp room
    g.fillStyle = '#2d3440';
    g.fillRect(x - 20 * s, top - 6 * s, 40 * s, 6 * s);
    g.fillStyle = '#ffe9a0';
    g.fillRect(x - 12 * s, top - 26 * s, 24 * s, 20 * s);
    g.fillStyle = '#2d3440';
    g.beginPath();
    g.moveTo(x - 16 * s, top - 26 * s);
    g.lineTo(x, top - 42 * s);
    g.lineTo(x + 16 * s, top - 26 * s);
    g.closePath();
    g.fill();
    // glow and a beam sweeping over the sea
    var gl = g.createRadialGradient(x, top - 16 * s, 2, x, top - 16 * s, 60 * s);
    gl.addColorStop(0, 'rgba(255,240,170,0.8)');
    gl.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = gl;
    g.beginPath();
    g.arc(x, top - 16 * s, 60 * s, 0, K.TAU);
    g.fill();
    var bm = g.createLinearGradient(x, 0, x + 560, 0);
    bm.addColorStop(0, 'rgba(255,240,180,0.3)');
    bm.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = bm;
    g.beginPath();
    g.moveTo(x, top - 18 * s);
    g.lineTo(x + 560, top - 90 * s);
    g.lineTo(x + 560, top + 30 * s);
    g.closePath();
    g.fill();
  }

  function ship(g, K, x, y, s, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - 60 * s, y);
    g.lineTo(x + 60 * s, y);
    g.lineTo(x + 46 * s, y + 16 * s);
    g.lineTo(x - 50 * s, y + 16 * s);
    g.closePath();
    g.fill();
    g.fillRect(x - 2 * s, y - 70 * s, 3 * s, 70 * s);
    g.beginPath();
    g.moveTo(x + 2 * s, y - 66 * s);
    g.lineTo(x + 40 * s, y - 10 * s);
    g.lineTo(x + 2 * s, y - 10 * s);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(x - 3 * s, y - 60 * s);
    g.lineTo(x - 32 * s, y - 12 * s);
    g.lineTo(x - 3 * s, y - 12 * s);
    g.closePath();
    g.fill();
  }

  function crane(g, K, x, base, s) {
    g.strokeStyle = '#2e3742';
    g.lineWidth = 5 * s;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x - 22 * s, base);
    g.lineTo(x - 8 * s, base - 170 * s);
    g.lineTo(x + 8 * s, base - 170 * s);
    g.lineTo(x + 22 * s, base);
    g.stroke();
    g.lineWidth = 2 * s;
    for (var y = base - 20 * s; y > base - 160 * s; y -= 24 * s) {
      g.beginPath();
      g.moveTo(x - 20 * s, y);
      g.lineTo(x + 18 * s, y - 20 * s);
      g.stroke();
    }
    g.lineWidth = 5 * s;
    g.beginPath();
    g.moveTo(x - 50 * s, base - 168 * s);
    g.lineTo(x + 150 * s, base - 176 * s);
    g.stroke();
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x + 120 * s, base - 174 * s);
    g.lineTo(x + 120 * s, base - 96 * s);
    g.stroke();
    g.fillStyle = '#b5532f';
    g.fillRect(x + 108 * s, base - 96 * s, 24 * s, 18 * s);
  }

  function pier(g, K, x0, x1, deck) {
    g.fillStyle = '#4a3a2c';
    for (var x = x0; x <= x1; x += 46) {
      g.fillRect(x - 5, deck, 10, 70);
    }
    g.fillStyle = K.linear(g, deck - 10, deck + 6, [[0, '#8a6c4e'], [1, '#5e4734']]);
    g.fillRect(x0 - 20, deck - 10, x1 - x0 + 40, 14);
    g.strokeStyle = 'rgba(30,20,10,0.5)';
    g.lineWidth = 1.2;
    for (var p = x0 - 20; p < x1 + 20; p += 22) {
      g.beginPath();
      g.moveTo(p, deck - 10);
      g.lineTo(p, deck + 4);
      g.stroke();
    }
  }

  function boat(g, K, x, y, s) {
    g.beginPath();
    g.moveTo(x - 46 * s, y - 14 * s);
    g.lineTo(x + 50 * s, y - 14 * s);
    g.quadraticCurveTo(x + 44 * s, y + 8 * s, x + 30 * s, y + 10 * s);
    g.lineTo(x - 34 * s, y + 10 * s);
    g.quadraticCurveTo(x - 44 * s, y + 4 * s, x - 46 * s, y - 14 * s);
    g.closePath();
    g.fillStyle = K.linear(g, y - 14 * s, y + 10 * s, [[0, '#2f6f8f'], [1, '#1d4a62']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#142b38';
    g.stroke();
    g.fillStyle = '#e9e2d0';
    g.fillRect(x - 46 * s, y - 17 * s, 96 * s, 4 * s);
    g.fillStyle = '#d9d0bc';
    g.fillRect(x - 10 * s, y - 36 * s, 26 * s, 22 * s);
    g.fillStyle = '#ffe9a0';
    g.fillRect(x - 5 * s, y - 31 * s, 7 * s, 7 * s);
    g.fillRect(x + 6 * s, y - 31 * s, 7 * s, 7 * s);
  }

  G.Themes.register({
    id: 'harbor',
    name: 'Stormy Harbor',
    sky: [[0, '#262f40'], [0.4, '#465469'], [0.76, '#7a8796'], [1, '#a3adb6']],
    dusk: { color: '#1a1f33', amount: 0.4, sunDrop: 0 },
    sun: { x: 300, y: 150, r: 38, color: '#e8edf2', glow: 'rgba(220,230,240,0.28)' },
    cloud: { top: '#838d9a', bottom: '#4d5664', shade: '#3a414d', rim: 'rgba(205,215,230,0.5)', alpha: 0.96 },
    ground: { top: '#6f7a82', topLight: '#a4afb6', topDark: '#4b545b', soil: '#4a5058', soilDark: '#22262b', edge: 'rock' },
    ambient: 'rain',
    vignette: 'rgba(5,10,25,0.42)',
    blocks: {
      wood: { base: '#a07d58', light: '#c19c74', dark: '#6d5237', grain: '#5e4530' },
      stone: { base: '#8e98a3', light: '#b6c0ca', dark: '#626b76', line: '#2a3038', grain: '#56606a' },
      terrain: { base: '#55606b', light: '#717d89', dark: '#3a434c', line: '#1e242a', grain: '#7d8a93' }
    },
    music: { bpm: 86, chords: [[38, 'm'], [41, 'M'], [36, 'M'], [43, 'M']], lead: 'sawtooth', drums: 0.9 },

    paintSky: function (g, K, th) {
      // heavy, layered storm clouds baked into the sky
      var rr = K.rng(0.55);
      for (var row = 0; row < 3; row++) {
        for (var i = 0; i < 16; i++) {
          var x = K.X0 + i * 120 + rr() * 60,
            y = 40 + row * 90 + rr() * 40;
          var r = 60 + rr() * 50;
          var gr = g.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
          gr.addColorStop(0, 'rgba(110,120,135,' + (0.35 - row * 0.08) + ')');
          gr.addColorStop(1, 'rgba(60,68,82,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(x, y, r, 0, K.TAU);
          g.fill();
        }
      }
      // distant rain curtains
      g.strokeStyle = 'rgba(160,175,195,0.12)';
      g.lineWidth = 2;
      for (var c = 0; c < 60; c++) {
        var cx = K.X0 + rr() * (K.X1 - K.X0);
        g.beginPath();
        g.moveTo(cx, 260 + rr() * 80);
        g.lineTo(cx - 40, 640);
        g.stroke();
      }
    },

    paintFar: function (g, K, rr) {
      // the sea
      g.fillStyle = K.linear(g, 600, 800, [[0, '#4f6676'], [0.5, '#344a5a'], [1, '#22323f']]);
      g.fillRect(K.X0, 600, K.X1 - K.X0, 220);
      // rolling swells with foam crests
      for (var row = 0; row < 7; row++) {
        var y = 612 + row * 20;
        g.beginPath();
        g.moveTo(K.X0, y + 10);
        for (var x = K.X0; x <= K.X1; x += 30) g.quadraticCurveTo(x + 15, y - 6 - row, x + 30, y + Math.sin(x * 0.02 + row) * 3);
        g.lineTo(K.X1, y + 30);
        g.lineTo(K.X0, y + 30);
        g.closePath();
        g.fillStyle = 'rgba(30,48,62,' + (0.25 + row * 0.05) + ')';
        g.fill();
        g.strokeStyle = 'rgba(220,235,245,' + (0.18 + row * 0.03) + ')';
        g.lineWidth = 1.5;
        g.stroke();
      }
      ship(g, K, 1010, 612, 0.6, '#3a4655');
      ship(g, K, 1290, 608, 0.42, '#46525f');
      lighthouse(g, K, 560, 640, 0.95);
      K.haze(g, 606, 60, '#9aa6b2');
    },

    paintMid: function (g, K, rr) {
      // harbour wall and pier
      g.fillStyle = K.linear(g, 740, 800, [[0, '#5c6670'], [1, '#3e464e']]);
      g.fillRect(K.X0, 752, K.X1 - K.X0, 60);
      for (var bx = K.X0; bx < K.X1; bx += 56) {
        g.strokeStyle = 'rgba(20,26,32,0.4)';
        g.lineWidth = 1.5;
        g.strokeRect(bx, 752, 56, 24);
        g.strokeRect(bx + 28, 776, 56, 24);
      }
      pier(g, K, 760, 1080, 724);
      boat(g, K, 930, 744, 1.0);
      crane(g, K, 1120, 752, 1.0);
      // stacked cargo containers
      [[1230, 752, '#b5532f'], [1290, 752, '#2f6f8f'], [1260, 722, '#c9a03a']].forEach(function (c) {
        g.fillStyle = c[2];
        g.fillRect(c[0] - 28, c[1] - 30, 56, 30);
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = 2;
        g.strokeRect(c[0] - 28, c[1] - 30, 56, 30);
        for (var k = -20; k <= 20; k += 8) {
          g.beginPath();
          g.moveTo(c[0] + k, c[1] - 28);
          g.lineTo(c[0] + k, c[1] - 2);
          g.stroke();
        }
      });
      // bollards and lamp posts
      [[180, 760], [860, 760], [1500, 760]].forEach(function (p) {
        g.fillStyle = '#2b3138';
        g.fillRect(p[0] - 2, p[1] - 70, 4, 70);
        g.fillStyle = '#ffe28a';
        g.beginPath();
        g.arc(p[0], p[1] - 74, 6, 0, K.TAU);
        g.fill();
        g.fillStyle = 'rgba(255,226,138,0.18)';
        g.beginPath();
        g.arc(p[0], p[1] - 74, 22, 0, K.TAU);
        g.fill();
      });
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      K.cobbles(g, rr, '#59626b', 'rgba(15,18,22,0.55)');
      // puddles catching the light
      for (var i = 0; i < 9; i++) {
        var x = rr() * 1600,
          y = 828 + rr() * 50;
        K.ellipse(g, x, y, 30 + rr() * 30, 5 + rr() * 3);
        g.fillStyle = 'rgba(150,170,190,0.35)';
        g.fill();
        K.ellipse(g, x - 8, y - 1, 12, 1.5);
        g.fillStyle = 'rgba(230,240,250,0.5)';
        g.fill();
      }
    },

    paintNear: function (g, K, rr) {
      // a coil of rope and a mooring bollard in the corners
      g.lineWidth = 4;
      g.strokeStyle = '#c2a36d';
      for (var r = 6; r < 30; r += 6) {
        K.ellipse(g, 46, 850, r * 1.6, r * 0.55);
        g.stroke();
      }
      g.fillStyle = '#2b3138';
      K.roundRect(g, 1540, 818, 36, 34, 8);
      g.fill();
      g.fillStyle = '#3c444d';
      K.ellipse(g, 1558, 818, 24, 7);
      g.fill();
    }
  });
})((window.Game = window.Game || {}));

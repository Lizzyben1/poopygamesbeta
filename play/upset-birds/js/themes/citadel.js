/* Sky Citadel — the pig empire's golden-domed fortress above a sea of clouds. */
(function (G) {
  'use strict';

  /** A floating island: grassy top, a rocky underside tapering to a point. */
  function island(g, K, x, y, w, depth, falls) {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x - w * 0.38, y + depth * 0.55, x - w * 0.08, y + depth);
    g.lineTo(x + w * 0.04, y + depth * 0.9);
    g.quadraticCurveTo(x + w * 0.36, y + depth * 0.5, x + w / 2, y);
    g.closePath();
    g.fillStyle = K.linear(g, y, y + depth, [[0, '#a8957c'], [1, '#6e5e4e']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(60,50,40,0.5)';
    g.stroke();
    g.fillStyle = 'rgba(40,30,25,0.18)';
    g.beginPath();
    g.moveTo(x + w * 0.05, y);
    g.quadraticCurveTo(x + w * 0.3, y + depth * 0.45, x + w * 0.04, y + depth * 0.9);
    g.quadraticCurveTo(x + w * 0.36, y + depth * 0.5, x + w / 2, y);
    g.closePath();
    g.fill();
    K.ellipse(g, x, y, w / 2 + 4, 9);
    g.fillStyle = '#6fbf5c';
    g.fill();
    K.ellipse(g, x - w * 0.1, y - 3, w * 0.32, 4);
    g.fillStyle = '#a7e48a';
    g.fill();
    if (falls) {
      g.fillStyle = 'rgba(225,245,255,0.75)';
      g.fillRect(x + w * 0.18, y + 4, 6, depth * 1.4);
      g.fillStyle = 'rgba(225,245,255,0.35)';
      g.fillRect(x + w * 0.18 - 3, y + depth * 1.1, 12, depth * 0.5);
    }
  }

  /** A slender tower with a golden onion dome and a banner (original pig crest). */
  function domeTower(g, K, x, base, h, w, color, gold) {
    g.fillStyle = K.linear(g, base - h, base, [[0, K.shade(color, 0.12)], [1, K.shade(color, -0.12)]]);
    g.fillRect(x - w / 2, base - h, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(x + w * 0.15, base - h, w * 0.35, h);
    // windows
    g.fillStyle = 'rgba(60,70,120,0.55)';
    for (var y = base - h + 22; y < base - 20; y += 34) {
      K.roundRect(g, x - 4, y, 8, 14, 4);
      g.fill();
    }
    // dome
    var top = base - h;
    g.beginPath();
    g.moveTo(x - w / 2 - 4, top);
    g.bezierCurveTo(x - w * 0.9, top - w * 0.5, x - w * 0.1, top - w * 0.9, x, top - w * 1.3);
    g.bezierCurveTo(x + w * 0.1, top - w * 0.9, x + w * 0.9, top - w * 0.5, x + w / 2 + 4, top);
    g.closePath();
    var dg = g.createLinearGradient(x - w, 0, x + w, 0);
    dg.addColorStop(0, K.shade(gold, 0.35));
    dg.addColorStop(0.45, gold);
    dg.addColorStop(1, K.shade(gold, -0.35));
    g.fillStyle = dg;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = K.shade(gold, -0.5);
    g.stroke();
    // spire and pennant
    g.fillStyle = K.shade(gold, -0.2);
    g.fillRect(x - 1.2, top - w * 1.3 - 26, 2.4, 28);
    g.fillStyle = '#d9465a';
    g.beginPath();
    g.moveTo(x + 1, top - w * 1.3 - 26);
    g.lineTo(x + 24, top - w * 1.3 - 20);
    g.lineTo(x + 1, top - w * 1.3 - 13);
    g.closePath();
    g.fill();
  }

  /** The distant pig fortress skyline on its own island. */
  function fortress(g, K, x, base) {
    var stone = '#b9b2cf',
      gold = '#e8c25a';
    g.fillStyle = K.linear(g, base - 90, base, [[0, '#c4bdd8'], [1, '#9d96b6']]);
    g.fillRect(x - 170, base - 70, 340, 70);
    for (var c = x - 170; c < x + 170; c += 20) g.fillRect(c, base - 80, 11, 12);
    domeTower(g, K, x - 130, base - 40, 120, 34, stone, gold);
    domeTower(g, K, x + 132, base - 40, 110, 32, stone, gold);
    domeTower(g, K, x - 50, base - 50, 160, 40, stone, gold);
    domeTower(g, K, x + 50, base - 50, 180, 46, stone, gold);
    // great gate with a snout crest
    g.fillStyle = '#6d6688';
    K.roundRect(g, x - 26, base - 60, 52, 60, 24);
    g.fill();
    g.fillStyle = gold;
    K.ellipse(g, x, base - 78, 13, 9);
    g.fill();
    g.fillStyle = K.shade(gold, -0.45);
    K.ellipse(g, x - 4, base - 78, 2.4, 3);
    g.fill();
    K.ellipse(g, x + 4, base - 78, 2.4, 3);
    g.fill();
  }

  /** A broad bank of cloud tops (the "ground" far below). */
  function cloudSea(g, K, rr, y, color, shade, step) {
    g.fillStyle = shade;
    g.fillRect(K.X0, y + 10, K.X1 - K.X0, 200);
    for (var x = K.X0 - 40; x < K.X1 + 60; x += step + rr() * step * 0.6) {
      var r = step * (0.7 + rr() * 0.6);
      g.fillStyle = shade;
      g.beginPath();
      g.arc(x + 6, y + 8, r, 0, K.TAU);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, K.TAU);
      g.fill();
    }
  }

  G.Themes.register({
    id: 'citadel',
    name: 'Sky Citadel',
    sky: [[0, '#1c2b6e'], [0.35, '#3f61bb'], [0.7, '#93b6ec'], [1, '#e9f1ff']],
    dusk: { color: '#ff8fb0', amount: 0.45, sunDrop: 50, horizon: true },
    sun: { x: 1300, y: 130, r: 54, color: '#ffffff', glow: 'rgba(255,248,225,0.7)', rays: true },
    stars: 22,
    cloud: { top: '#ffffff', bottom: '#e6eeff', shade: '#b9c8ee', rim: 'rgba(255,255,255,0.95)', alpha: 0.97 },
    ground: { top: '#73c460', topLight: '#b4ea96', topDark: '#4b9442', soil: '#b7a588', soilDark: '#6f5f4c', edge: 'grass' },
    ambient: 'sparkles',
    vignette: 'rgba(20,30,90,0.3)',
    blocks: {
      stone: { base: '#d7d3e4', light: '#f3f1fa', dark: '#a9a3bd', line: '#4a4560', grain: '#bab4cc' },
      metal: { base: '#c5a35a', light: '#f2dc96', dark: '#86692e', line: '#3d2f12', grain: '#dcc070' },
      terrain: { base: '#a08f78', light: '#c0ae94', dark: '#716150', line: '#3b3127', grain: '#73c460' }
    },
    music: { bpm: 110, chords: [[43, 'M'], [38, 'M'], [40, 'm'], [36, 'M']], lead: 'square', drums: 1 },

    paintFar: function (g, K, rr) {
      cloudSea(g, K, rr, 700, '#f4f7ff', '#cdd8f2', 46);
      island(g, K, 470, 500, 130, 70, true);
      island(g, K, 1460, 520, 120, 70, true);
      island(g, K, 840, 610, 470, 110, false);
      fortress(g, K, 840, 606);
      K.haze(g, 700, 90, '#ffffff');
    },

    paintMid: function (g, K, rr) {
      cloudSea(g, K, rr, 772, '#ffffff', '#dfe7fb', 34);
      // marble colonnade ruins on the near rim
      [[120, 120], [190, 90], [1380, 110], [1450, 80]].forEach(function (c) {
        var x = c[0],
          h = c[1],
          base = 790;
        g.fillStyle = K.linear(g, base - h, base, [[0, '#f3f1fa'], [1, '#bdb7d0']]);
        g.fillRect(x - 11, base - h, 22, h);
        g.strokeStyle = 'rgba(80,75,110,0.35)';
        g.lineWidth = 1.2;
        for (var f = -6; f <= 6; f += 6) {
          g.beginPath();
          g.moveTo(x + f, base - h + 6);
          g.lineTo(x + f, base - 4);
          g.stroke();
        }
        g.fillStyle = '#e8c25a';
        g.fillRect(x - 15, base - h - 8, 30, 8);
      });
      g.fillStyle = '#ece9f5';
      g.fillRect(100, 662, 110, 10);
      g.fillStyle = '#e8c25a';
      g.fillRect(100, 672, 110, 3);
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      K.cobbles(g, rr, '#d6d1e3', 'rgba(70,64,96,0.45)');
      // a gold inlay line along the courtyard
      g.fillStyle = '#e1bd55';
      g.fillRect(K.X0, 818, K.X1 - K.X0, 4);
      K.flowers(g, rr, 800, 14, ['#ffffff', '#ffd23a', '#b58bff']);
    },

    paintNear: function (g, K, rr) {
      // wisps of cloud drifting past the courtyard edge
      [[20, 870, 90, 26], [120, 884, 60, 16], [1590, 868, 100, 28], [1480, 886, 56, 15]].forEach(function (w) {
        K.ellipse(g, w[0], w[1], w[2], w[3]);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.fill();
        K.ellipse(g, w[0] + 6, w[1] + w[3] * 0.4, w[2] * 0.8, w[3] * 0.4);
        g.fillStyle = 'rgba(200,215,245,0.6)';
        g.fill();
      });
    }
  });
})((window.Game = window.Game || {}));

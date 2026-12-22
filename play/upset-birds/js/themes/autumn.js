/* Maple Hollow — golden-hour farmland: patchwork fields, a red barn, maples. */
(function (G) {
  'use strict';

  var MAPLE = [
    { trunk: '#6b4126', leaf: '#e8792f', leafLight: '#f8b04f', leafDark: '#b9471e' },
    { trunk: '#6b4126', leaf: '#d9472b', leafLight: '#f27a4a', leafDark: '#9e2a1c' },
    { trunk: '#6b4126', leaf: '#f2b531', leafLight: '#ffe07a', leafDark: '#c7801a' }
  ];

  function barn(g, K, x, base, s) {
    var w = 150 * s,
      h = 92 * s;
    // body
    g.fillStyle = K.linear(g, base - h, base, [[0, '#c9402f'], [1, '#97291f']]);
    g.fillRect(x - w / 2, base - h, w, h);
    // boards
    g.strokeStyle = 'rgba(70,15,10,0.35)';
    g.lineWidth = 1.5;
    for (var bx = x - w / 2 + 12 * s; bx < x + w / 2; bx += 12 * s) {
      g.beginPath();
      g.moveTo(bx, base - h);
      g.lineTo(bx, base);
      g.stroke();
    }
    // gambrel roof
    g.beginPath();
    g.moveTo(x - w / 2 - 10 * s, base - h);
    g.lineTo(x - w / 2 + 10 * s, base - h - 44 * s);
    g.lineTo(x, base - h - 64 * s);
    g.lineTo(x + w / 2 - 10 * s, base - h - 44 * s);
    g.lineTo(x + w / 2 + 10 * s, base - h);
    g.closePath();
    g.fillStyle = K.linear(g, base - h - 64 * s, base - h, [[0, '#6b4d3d'], [1, '#4a3328']]);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#f7efe0';
    g.stroke();
    // white trim, doors and hay loft
    g.strokeStyle = '#f7efe0';
    g.lineWidth = 3.5 * s;
    g.strokeRect(x - 28 * s, base - 58 * s, 56 * s, 58 * s);
    g.beginPath();
    g.moveTo(x - 28 * s, base - 58 * s);
    g.lineTo(x + 28 * s, base);
    g.moveTo(x + 28 * s, base - 58 * s);
    g.lineTo(x - 28 * s, base);
    g.stroke();
    g.fillStyle = '#3a221a';
    g.fillRect(x - 14 * s, base - h - 30 * s, 28 * s, 24 * s);
    g.strokeRect(x - 14 * s, base - h - 30 * s, 28 * s, 24 * s);
    g.fillStyle = '#e9c35a';
    g.fillRect(x - 12 * s, base - h - 14 * s, 24 * s, 8 * s);
  }

  function silo(g, K, x, base, s) {
    var w = 42 * s,
      h = 140 * s;
    var gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    gr.addColorStop(0, '#c9ccd2');
    gr.addColorStop(0.35, '#f1f2f4');
    gr.addColorStop(1, '#8e939c');
    g.fillStyle = gr;
    g.fillRect(x - w / 2, base - h, w, h);
    g.strokeStyle = 'rgba(60,64,72,0.35)';
    g.lineWidth = 1.5;
    for (var y = base - h + 14 * s; y < base; y += 14 * s) {
      g.beginPath();
      g.moveTo(x - w / 2, y);
      g.lineTo(x + w / 2, y);
      g.stroke();
    }
    g.beginPath();
    g.arc(x, base - h, w / 2, Math.PI, 0);
    g.closePath();
    g.fillStyle = '#7b8189';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#4b5058';
    g.stroke();
    g.strokeRect(x - w / 2, base - h, w, h);
  }

  function hayBale(g, K, x, base, r) {
    g.beginPath();
    g.ellipse(x, base - r, r * 1.25, r, 0, 0, K.TAU);
    g.fillStyle = K.linear(g, base - 2 * r, base, [[0, '#f3d37a'], [1, '#c99a3a']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#8a6420';
    g.stroke();
    g.beginPath();
    g.ellipse(x + r * 0.55, base - r, r * 0.5, r * 0.85, 0, 0, K.TAU);
    g.fillStyle = '#e6c066';
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(140,100,30,0.6)';
    g.lineWidth = 1;
    for (var k = 0.25; k < 0.8; k += 0.2) {
      g.beginPath();
      g.ellipse(x + r * 0.55, base - r, r * 0.5 * k, r * 0.85 * k, 0, 0, K.TAU);
      g.stroke();
    }
  }

  function pumpkin(g, K, x, base, r) {
    for (var i = -1; i <= 1; i++) {
      g.beginPath();
      g.ellipse(x + i * r * 0.45, base - r * 0.85, r * 0.62, r * 0.85, 0, 0, K.TAU);
      g.fillStyle = i ? '#e2741f' : '#f08a2c';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#9a4512';
      g.stroke();
    }
    g.fillStyle = '#4f6b2a';
    g.fillRect(x - 2, base - r * 1.9, 4, r * 0.4);
  }

  function fence(g, K, x0, x1, base) {
    g.strokeStyle = '#5c3b22';
    g.lineWidth = 1.5;
    for (var x = x0; x <= x1; x += 34) {
      K.roundRect(g, x, base - 40, 8, 42, 2);
      g.fillStyle = '#9a6b45';
      g.fill();
      g.stroke();
    }
    [base - 32, base - 16].forEach(function (y) {
      K.roundRect(g, x0 - 4, y, x1 - x0 + 16, 6, 2);
      g.fillStyle = '#b07d50';
      g.fill();
      g.stroke();
    });
  }

  G.Themes.register({
    id: 'autumn',
    name: 'Maple Hollow',
    sky: [[0, '#3f78bf'], [0.42, '#8fbbe0'], [0.76, '#f3d6ad'], [1, '#ffe6bf']],
    dusk: { color: '#ff7a3c', amount: 0.55, sunDrop: 70, horizon: true },
    sun: { x: 360, y: 250, r: 64, color: '#fff1b8', glow: 'rgba(255,205,130,0.6)', halo: true },
    cloud: { top: '#fffaf0', bottom: '#f6dcc0', shade: '#d9ae8c', rim: 'rgba(255,248,230,0.95)', alpha: 0.92 },
    ground: { top: '#a7a84a', topLight: '#d8d27a', topDark: '#737a2e', soil: '#8a5a35', soilDark: '#4c2e1a', edge: 'grass' },
    ambient: 'leaves',
    vignette: 'rgba(80,30,10,0.26)',
    blocks: {
      wood: { base: '#c58448', light: '#e5a86a', dark: '#8a5126', grain: '#7a4520' },
      terrain: { base: '#8a5a35', light: '#a8744a', dark: '#5f3c22', line: '#3a2414', grain: '#a7a84a' }
    },
    music: { bpm: 94, chords: [[43, 'M'], [47, 'm'], [48, 'M'], [50, 'M']], lead: 'triangle', drums: 0.7 },

    paintFar: function (g, K, rr) {
      K.hills(g, { base: 620, amp: 46, freq: 0.0032, phase: 0.9, top: '#9b9fc8', bottom: '#b9b7cf', rim: 'rgba(255,255,255,0.35)' });
      // distant forest in fall colours
      for (var i = 0; i < 70; i++) {
        var x = K.X0 + (i / 70) * (K.X1 - K.X0) + (rr() - 0.5) * 20;
        var y = 640 + Math.sin(x * 0.006) * 14 + rr() * 10;
        g.fillStyle = ['#c98a63', '#d6a26b', '#b97a63', '#cfae74'][(rr() * 4) | 0];
        g.beginPath();
        g.arc(x, y, 14 + rr() * 10, 0, K.TAU);
        g.fill();
      }
      // a far church steeple
      g.fillStyle = '#a08fae';
      g.fillRect(1180, 560, 30, 70);
      g.beginPath();
      g.moveTo(1176, 562);
      g.lineTo(1195, 506);
      g.lineTo(1214, 562);
      g.closePath();
      g.fill();
      K.haze(g, 660, 110, '#ffe9cc');
    },

    paintMid: function (g, K, rr) {
      // patchwork fields on the rolling back hill
      var back = K.hills(g, { base: 690, amp: 34, freq: 0.0045, phase: 2.2, top: '#c8b75a', bottom: '#a08d3e', rim: 'rgba(255,245,200,0.6)' });
      g.save();
      g.beginPath();
      g.moveTo(back[0][0], back[0][1]);
      for (var i = 1; i < back.length; i++) g.lineTo(back[i][0], back[i][1]);
      g.lineTo(K.X1, 900);
      g.lineTo(K.X0, 900);
      g.closePath();
      g.clip();
      var cols = ['rgba(150,120,40,0.35)', 'rgba(210,170,70,0.35)', 'rgba(120,140,50,0.3)', 'rgba(190,110,60,0.3)'];
      for (var f = 0; f < 9; f++) {
        g.fillStyle = cols[f % cols.length];
        g.beginPath();
        g.moveTo(K.X0 + f * 200, 900);
        g.lineTo(K.X0 + f * 200 + 140, 640);
        g.lineTo(K.X0 + f * 200 + 330, 640);
        g.lineTo(K.X0 + f * 200 + 230, 900);
        g.closePath();
        g.fill();
      }
      // furrows
      g.strokeStyle = 'rgba(110,80,30,0.25)';
      g.lineWidth = 2;
      for (var y = 680; y < 760; y += 9) {
        g.beginPath();
        g.moveTo(K.X0, y);
        g.lineTo(K.X1, y + 6);
        g.stroke();
      }
      g.restore();
      silo(g, K, 1080, K.heightAt(back, 1080) + 30, 0.9);
      barn(g, K, 980, K.heightAt(back, 980) + 32, 0.85);
      [[180, 1.0, 0], [300, 0.75, 2], [640, 0.85, 1], [1290, 0.9, 0], [1460, 1.1, 1]].forEach(function (t) {
        K.tree(g, t[0], K.heightAt(back, t[0]) + 14, t[1], MAPLE[t[2]]);
      });
      var front = K.hills(g, { base: 760, amp: 16, freq: 0.006, phase: 0.4, top: '#a9a54a', bottom: '#7f7c32', rim: '#d6d07a', rimWidth: 3 });
      fence(g, K, 380, 760, K.heightAt(front, 560) + 18);
      hayBale(g, K, 860, K.heightAt(front, 860) + 16, 20);
      hayBale(g, K, 905, K.heightAt(front, 905) + 16, 17);
      [[90, 1.25, 1], [1560, 1.2, 2], [1190, 0.9, 0]].forEach(function (t) {
        K.tree(g, t[0], K.heightAt(front, t[0]) + 22, t[1], MAPLE[t[2]]);
      });
      pumpkin(g, K, 700, K.heightAt(front, 700) + 22, 12);
      pumpkin(g, K, 726, K.heightAt(front, 726) + 22, 9);
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      K.blades(g, rr, 800, ['#8a8c34', '#a7a84a', '#c2b85a'], 160, 13);
      // fallen leaves
      var LEAF = ['#e8792f', '#d9472b', '#f2b531', '#b9471e'];
      for (var i = 0; i < 70; i++) {
        var x = K.X0 + rr() * (K.X1 - K.X0),
          y = 796 + rr() * 12;
        g.fillStyle = LEAF[(rr() * LEAF.length) | 0];
        K.ellipse(g, x, y, 4 + rr() * 3, 2 + rr() * 1.5, rr() * 3);
        g.fill();
      }
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#6f7a2e', '#8a8c34'], 60, 12);
      // leaf piles in the corners
      var LEAF = ['#e8792f', '#d9472b', '#f2b531', '#c45a24'];
      [[40, 70], [1560, 70]].forEach(function (pile) {
        for (var i = 0; i < 60; i++) {
          var a = rr() * Math.PI,
            d = rr() * pile[1];
          var x = pile[0] + Math.cos(a) * d * 1.3,
            y = 845 - Math.sin(a) * d * 0.35;
          g.fillStyle = LEAF[(rr() * LEAF.length) | 0];
          K.ellipse(g, x, y, 6 + rr() * 4, 3 + rr() * 2, rr() * 3);
          g.fill();
        }
      });
    }
  });
})((window.Game = window.Game || {}));

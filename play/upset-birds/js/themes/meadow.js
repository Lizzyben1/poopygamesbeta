/* Sunny Meadow — rolling hills, a windmill, and wildflowers. */
(function (G) {
  'use strict';

  function windmill(g, K, x, y, s) {
    // tower
    g.beginPath();
    g.moveTo(x - 16 * s, y);
    g.lineTo(x - 9 * s, y - 70 * s);
    g.lineTo(x + 9 * s, y - 70 * s);
    g.lineTo(x + 16 * s, y);
    g.closePath();
    g.fillStyle = K.linear(g, y - 70 * s, y, [[0, '#f6ead6'], [1, '#d9c3a3']]);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#8f7356';
    g.stroke();
    // roof
    g.beginPath();
    g.moveTo(x - 13 * s, y - 68 * s);
    g.lineTo(x, y - 86 * s);
    g.lineTo(x + 13 * s, y - 68 * s);
    g.closePath();
    g.fillStyle = '#c2553c';
    g.fill();
    g.stroke();
    // door + window
    g.fillStyle = '#7a5a3a';
    K.roundRect(g, x - 4 * s, y - 14 * s, 8 * s, 14 * s, 3 * s);
    g.fill();
    g.beginPath();
    g.arc(x, y - 46 * s, 3.5 * s, 0, K.TAU);
    g.fill();
    // sails
    g.save();
    g.translate(x, y - 74 * s);
    g.rotate(0.35);
    for (var i = 0; i < 4; i++) {
      g.rotate(K.TAU / 4);
      g.fillStyle = '#fff8ea';
      g.strokeStyle = '#8f7356';
      g.lineWidth = 1.5;
      g.beginPath();
      g.rect(3 * s, -4 * s, 44 * s, 9 * s);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(3 * s, 0);
      g.lineTo(47 * s, 0);
      g.stroke();
    }
    g.fillStyle = '#7a5a3a';
    g.beginPath();
    g.arc(0, 0, 4 * s, 0, K.TAU);
    g.fill();
    g.restore();
  }

  G.Themes.register({
    id: 'meadow',
    name: 'Sunny Meadow',
    sky: [[0, '#2f97e6'], [0.42, '#74c3fa'], [0.74, '#c2eaff'], [1, '#f0fbff']],
    dusk: { color: '#ffb35c', amount: 0.6, sunDrop: 70, horizon: true },
    sun: { x: 1330, y: 135, r: 56, color: '#fff3a6', glow: 'rgba(255,243,170,0.6)', rays: true },
    cloud: { top: '#ffffff', bottom: '#e3f1fb', shade: '#b4d3ec', rim: 'rgba(255,255,255,0.95)', alpha: 0.97 },
    ground: { top: '#5cbd47', topLight: '#a8ea7f', topDark: '#3a9531', soil: '#a46d40', soilDark: '#5f3a1f', edge: 'grass' },
    ambient: 'butterflies',
    vignette: 'rgba(10,40,80,0.24)',
    blocks: {
      stone: { moss: '#6cbf4f' },
      terrain: { base: '#8a6440', light: '#a87d52', dark: '#5f4129', line: '#3b2614', grain: '#5cbd47' }
    },
    music: { bpm: 112, chords: [[48, 'M'], [43, 'M'], [45, 'm'], [41, 'M']], lead: 'square', drums: 1 },

    paintFar: function (g, K) {
      K.mountains(g, {
        peaks: [[180, 520, 260], [560, 560, 230], [1010, 500, 300], [1420, 545, 260]],
        base: 720,
        top: '#a7cfe3',
        bottom: '#c3e2ee',
        shadow: 'rgba(60,110,150,0.16)',
        rim: 'rgba(255,255,255,0.5)',
        seed: 0.12
      });
      K.haze(g, 640, 120, '#e8f6ff');
    },

    paintMid: function (g, K, rr) {
      var back = K.hills(g, { base: 640, amp: 40, freq: 0.0042, phase: 1.3, top: '#9fd68a', bottom: '#7cbe69', rim: 'rgba(255,255,255,0.45)' });
      windmill(g, K, 520, K.heightAt(back, 520) + 6, 1.05);
      [[90, 0.7], [300, 0.55], [880, 0.6], [1260, 0.5], [1500, 0.65]].forEach(function (t) {
        K.tree(g, t[0], K.heightAt(back, t[0]) + 6, t[1], { trunk: '#7a5636', leaf: '#6dbb57', leafLight: '#9bd87a', leafDark: '#4e9a43' });
      });
      K.haze(g, 700, 70, '#eaffdf');
      var front = K.hills(g, { base: 712, amp: 34, freq: 0.0055, phase: 0.2, top: '#7ccb5f', bottom: '#4f9e3f', rim: '#a9e48a', rimWidth: 3 });
      [[60, 1.25], [460, 1.0], [800, 0.85], [1555, 1.15]].forEach(function (t) {
        K.tree(g, t[0], K.heightAt(front, t[0]) + 18, t[1], { trunk: '#6b4424', leaf: '#4fae45', leafLight: '#8ad86b', leafDark: '#2f7a2c' });
      });
      K.bush(g, 690, 770, 1.0, { leaf: '#58b84b', leafLight: '#93dc73' });
      K.bush(g, 1120, 772, 0.8, { leaf: '#4fae45', leafLight: '#8ad86b' });
      // fence
      g.strokeStyle = '#7a4f2a';
      g.lineWidth = 2;
      for (var fx = 300; fx < 760; fx += 36) {
        K.roundRect(g, fx, 754, 10, 48, 3);
        g.fillStyle = K.linear(g, 754, 800, [[0, '#d9a56a'], [1, '#b47c45']]);
        g.fill();
        g.stroke();
      }
      [762, 780].forEach(function (y) {
        K.roundRect(g, 296, y, 470, 7, 3);
        g.fillStyle = '#c99257';
        g.fill();
        g.stroke();
      });
    },

    paintGround: function (g, K, rr, th) {
      K.ground(g, rr, th.ground);
      K.blades(g, rr, 800, ['#3a9531', '#4fae45', '#6cc756'], 220, 13);
      K.flowers(g, rr, 800, 34, ['#ffffff', '#ffe14d', '#ff8fb1', '#b58bff']);
    },

    paintNear: function (g, K, rr) {
      K.blades(g, rr, 812, ['#2f7f2a', '#3a9531', '#48a63d'], 90, 12);
      K.flowers(g, rr, 814, 8, ['#ffffff', '#ff8fb1']);
    }
  });
})((window.Game = window.Game || {}));

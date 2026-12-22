/*
 * sprites.js — every character and object drawn with Canvas paths.
 *
 *   Sprites.drawBird(ctx, type, opts)   birds (all six types + minis)
 *   Sprites.drawPig(ctx, type, r, opts) pigs (basic, helmet, king)
 *   Sprites.blockCanvas(ent, theme, scale) cached block artwork per damage stage
 *   Sprites.drawSlingBack / drawSlingFront   the slingshot
 *   Sprites.drawEgg(ctx, r)
 *
 * All drawing functions draw centred on (0,0) in world units; callers set
 * up the transform. No images are loaded — everything is generated here.
 */
(function (G) {
  'use strict';

  var TAU = Math.PI * 2;

  // ---------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------

  function rng(seed) {
    // mulberry32 — deterministic per block so cracks and grain stay put.
    var t = Math.floor(seed * 4294967295) >>> 0;
    return function () {
      t += 0x6d2b79f5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function ellipse(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU);
  }

  function shade(hex, amt) {
    // amt -1..1: darken / lighten
    var c = parseInt(hex.slice(1), 16);
    var r = (c >> 16) & 255,
      g = (c >> 8) & 255,
      b = c & 255;
    if (amt < 0) {
      r *= 1 + amt;
      g *= 1 + amt;
      b *= 1 + amt;
    } else {
      r += (255 - r) * amt;
      g += (255 - g) * amt;
      b += (255 - b) * amt;
    }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // ---------------------------------------------------------------------
  // Birds
  // ---------------------------------------------------------------------

  var BIRD_LOOK = {
    red: { body: '#e8473b', dark: '#9e2420', belly: '#ffe3c4', beak: '#ffb52e', crest: '#c7302a', line: '#5a1512' },
    blue: { body: '#4fb0f2', dark: '#2370b5', belly: '#dff3ff', beak: '#ffab2e', crest: '#2f86cf', line: '#123a63' },
    yellow: { body: '#ffd436', dark: '#d79b0e', belly: '#fff5c9', beak: '#ff8a23', crest: '#f0a90f', line: '#6a4a05' },
    black: { body: '#33343f', dark: '#16161d', belly: '#5f6172', beak: '#ffb12e', crest: '#ff7a1a', line: '#0b0b10' },
    white: { body: '#f7f4ea', dark: '#cfc7b0', belly: '#ffffff', beak: '#ffb52e', crest: '#ef4a43', line: '#5e5646' },
    big: { body: '#7e4cc2', dark: '#4b2584', belly: '#e1cdfb', beak: '#ffb02e', crest: '#5d33a0', line: '#24103f' }
  };

  /**
   * Draw a bird facing +x, centred at the origin.
   * opts: r, squint (0..1), blink (0..1), lookX/lookY (-1..1), mood ('idle'|'aim'|'fly'|'hit'|'dizzy'),
   *       glow (0..1, used by Boomer's fuse), mini (bool), t (seconds for wobble)
   */
  function drawBird(ctx, type, opts) {
    var L = BIRD_LOOK[type] || BIRD_LOOK.red;
    var r = opts.r;
    var lw = Math.max(1.6, r * 0.11);
    var mood = opts.mood || 'idle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // --- tail feathers (behind body)
    ctx.fillStyle = L.dark;
    ctx.strokeStyle = L.line;
    ctx.lineWidth = lw * 0.8;
    for (var i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(-r * 0.86, r * 0.1);
      ctx.rotate(Math.PI + i * 0.38);
      ellipse(ctx, r * 0.32, 0, r * 0.36, r * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // --- crest (per type)
    drawCrest(ctx, type, r, L, lw);

    // --- body
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, shade(L.body, 0.35));
    g.addColorStop(0.55, L.body);
    g.addColorStop(1, shade(L.body, -0.28));
    if (type === 'white') {
      ellipse(ctx, 0, r * 0.04, r * 0.98, r * 1.04);
    } else {
      ellipse(ctx, 0, 0, r, r);
    }
    ctx.fillStyle = g;
    ctx.fill();
    if (opts.glow > 0) {
      ctx.fillStyle = 'rgba(255,90,40,' + (0.45 * opts.glow).toFixed(3) + ')';
      ctx.fill();
    }
    ctx.lineWidth = lw;
    ctx.strokeStyle = L.line;
    ctx.stroke();

    // --- belly
    ctx.save();
    ellipse(ctx, 0, 0, r - lw * 0.5, r - lw * 0.5);
    ctx.clip();
    ellipse(ctx, r * 0.12, r * 0.62, r * 0.78, r * 0.55);
    ctx.fillStyle = L.belly;
    ctx.fill();
    // body markings
    if (type === 'yellow') {
      ctx.strokeStyle = L.dark;
      ctx.lineWidth = r * 0.09;
      for (var s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.95, -r * 0.25 + s * r * 0.22);
        ctx.lineTo(-r * 0.45, -r * 0.18 + s * r * 0.22);
        ctx.stroke();
      }
    } else if (type === 'black') {
      ctx.fillStyle = 'rgba(255,140,60,0.55)';
      for (var f = 0; f < 5; f++) {
        ellipse(ctx, -r * 0.5 + f * r * 0.18, -r * 0.62 + (f % 2) * r * 0.1, r * 0.05, r * 0.05);
        ctx.fill();
      }
    } else if (type === 'big') {
      ctx.fillStyle = shade(L.body, -0.15);
      ellipse(ctx, -r * 0.55, -r * 0.1, r * 0.25, r * 0.5, 0.3);
      ctx.fill();
    }
    // feather texture on the back of the head
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = r * 0.05;
    ctx.lineCap = 'round';
    for (var ft = 0; ft < 3; ft++) {
      var fx = -r * 0.62 + ft * r * 0.16,
        fy = -r * 0.05 + (ft % 2) * r * 0.12;
      ctx.beginPath();
      ctx.moveTo(fx - r * 0.07, fy - r * 0.06);
      ctx.lineTo(fx, fy);
      ctx.lineTo(fx + r * 0.07, fy - r * 0.06);
      ctx.stroke();
    }
    // ambient occlusion towards the lower right, rim light on the upper left
    var ao = ctx.createRadialGradient(-r * 0.32, -r * 0.42, r * 0.45, -r * 0.1, -r * 0.1, r * 1.3);
    ao.addColorStop(0, 'rgba(0,0,0,0)');
    ao.addColorStop(1, 'rgba(10,0,20,0.26)');
    ctx.fillStyle = ao;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    // top highlight
    ellipse(ctx, -r * 0.3, -r * 0.55, r * 0.42, r * 0.22, -0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fill();
    ellipse(ctx, -r * 0.42, -r * 0.62, r * 0.12, r * 0.07, -0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    ctx.restore();

    // --- cheek blush
    ellipse(ctx, r * 0.18, r * 0.26, r * 0.15, r * 0.09);
    ctx.fillStyle = type === 'black' ? 'rgba(255,120,60,0.45)' : 'rgba(255,120,140,0.45)';
    ctx.fill();

    // --- eyes
    drawBirdEyes(ctx, type, r, L, lw, opts, mood);

    // --- beak
    var open = mood === 'fly' ? 0.35 : mood === 'hit' ? 0.5 : mood === 'aim' ? 0.05 : 0.12;
    if (opts.squawk) open = Math.max(open, opts.squawk);
    var bx = r * 0.62,
      by = r * 0.1;
    var bl = type === 'yellow' ? r * 0.66 : r * 0.5;
    ctx.lineWidth = lw * 0.8;
    ctx.strokeStyle = shade(L.beak, -0.55);
    // lower beak
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.08, by + r * 0.02);
    ctx.quadraticCurveTo(bx + bl * 0.6, by + r * (0.12 + open * 0.3), bx + bl * 0.75, by + r * (0.06 + open * 0.28));
    ctx.quadraticCurveTo(bx + bl * 0.3, by + r * (0.24 + open * 0.3), bx - r * 0.1, by + r * 0.2);
    ctx.closePath();
    ctx.fillStyle = shade(L.beak, -0.15);
    ctx.fill();
    ctx.stroke();
    // upper beak
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.12, by - r * 0.18);
    ctx.quadraticCurveTo(bx + bl * 0.7, by - r * 0.16, bx + bl, by + r * 0.02);
    ctx.quadraticCurveTo(bx + bl * 0.4, by + r * 0.08, bx - r * 0.1, by + r * 0.06);
    ctx.closePath();
    var bg = ctx.createLinearGradient(0, by - r * 0.2, 0, by + r * 0.1);
    bg.addColorStop(0, shade(L.beak, 0.3));
    bg.addColorStop(1, L.beak);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.stroke();

    // --- white hen wattle
    if (type === 'white') {
      ellipse(ctx, bx + r * 0.05, by + r * 0.34, r * 0.09, r * 0.14);
      ctx.fillStyle = L.crest;
      ctx.fill();
      ctx.lineWidth = lw * 0.6;
      ctx.stroke();
    }
  }

  function drawCrest(ctx, type, r, L, lw) {
    ctx.fillStyle = L.crest;
    ctx.strokeStyle = L.line;
    ctx.lineWidth = lw * 0.8;
    if (type === 'white') {
      // hen comb
      for (var i = 0; i < 3; i++) {
        ellipse(ctx, -r * 0.12 + i * r * 0.2, -r * 0.98 + Math.abs(i - 1) * r * 0.08, r * 0.13, r * 0.18);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }
    if (type === 'black') {
      // ember mohawk
      var fg = ctx.createLinearGradient(0, -r * 1.5, 0, -r * 0.7);
      fg.addColorStop(0, '#ffe066');
      fg.addColorStop(1, '#ff5a1a');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.82);
      ctx.lineTo(-r * 0.36, -r * 1.32);
      ctx.lineTo(-r * 0.15, -r * 1.02);
      ctx.lineTo(0, -r * 1.48);
      ctx.lineTo(r * 0.14, -r * 1.02);
      ctx.lineTo(r * 0.34, -r * 1.3);
      ctx.lineTo(r * 0.42, -r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }
    if (type === 'yellow') {
      // swept-back spikes
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.05 - k * r * 0.18, -r * 0.88 + k * r * 0.08);
        ctx.quadraticCurveTo(-r * 0.4 - k * r * 0.25, -r * 1.25 + k * r * 0.1, -r * 0.75 - k * r * 0.2, -r * 1.12 + k * r * 0.18);
        ctx.quadraticCurveTo(-r * 0.4 - k * r * 0.2, -r * 0.98 + k * r * 0.1, -r * 0.3 - k * r * 0.18, -r * 0.8 + k * r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }
    var n = type === 'blue' ? 3 : type === 'big' ? 2 : 2;
    for (var j = 0; j < n; j++) {
      ctx.save();
      ctx.translate(-r * 0.05 + j * r * 0.14, -r * 0.86);
      ctx.rotate(-0.5 + j * 0.42);
      ellipse(ctx, 0, -r * 0.24, r * 0.12, r * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBirdEyes(ctx, type, r, L, lw, opts, mood) {
    var squint = opts.squint || 0;
    var blink = opts.blink || 0;
    var lx = opts.lookX || 0,
      ly = opts.lookY || 0;
    var eyes = [
      { x: r * 0.22, y: -r * 0.2, s: 1 },
      { x: r * 0.55, y: -r * 0.22, s: 0.88 }
    ];
    var ew = type === 'big' ? 0.22 : 0.26,
      eh = type === 'big' ? 0.24 : 0.3;
    for (var i = 0; i < 2; i++) {
      var e = eyes[i];
      var rx = r * ew * e.s,
        ry = r * eh * e.s;
      if (mood === 'dizzy') {
        // spiral eyes
        ellipse(ctx, e.x, e.y, rx, ry);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.lineWidth = lw * 0.6;
        ctx.strokeStyle = L.line;
        ctx.stroke();
        ctx.beginPath();
        for (var a = 0; a < 9; a++) {
          var ang = a * 0.9 + (opts.t || 0) * 8;
          var rr = (a / 9) * rx * 0.85;
          ctx.lineTo(e.x + Math.cos(ang) * rr, e.y + Math.sin(ang) * rr);
        }
        ctx.stroke();
        continue;
      }
      ellipse(ctx, e.x, e.y, rx, ry);
      ctx.fillStyle = type === 'black' ? '#fff3e0' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = lw * 0.6;
      ctx.strokeStyle = type === 'black' ? '#ff8a2a' : L.line;
      ctx.stroke();
      // pupil
      var pr = rx * (mood === 'hit' ? 0.32 : 0.48);
      ellipse(ctx, e.x + rx * 0.35 * (0.6 + lx * 0.4), e.y + ry * 0.2 * (0.4 + ly), pr, pr * 1.1);
      ctx.fillStyle = '#1b1320';
      ctx.fill();
      ellipse(ctx, e.x + rx * 0.2, e.y - ry * 0.15, pr * 0.32, pr * 0.32);
      ctx.fillStyle = '#fff';
      ctx.fill();
      // eyelid (blink / squint)
      var lid = Math.max(blink, squint * 0.55);
      if (lid > 0.02) {
        ctx.save();
        ellipse(ctx, e.x, e.y, rx + 0.5, ry + 0.5);
        ctx.clip();
        ctx.fillStyle = shade(L.body, -0.1);
        ctx.fillRect(e.x - rx - 1, e.y - ry - 1, rx * 2 + 2, ry * 2 * lid + 1);
        ctx.beginPath();
        ctx.moveTo(e.x - rx, e.y - ry + ry * 2 * lid);
        ctx.lineTo(e.x + rx, e.y - ry + ry * 2 * lid);
        ctx.lineWidth = lw * 0.6;
        ctx.strokeStyle = L.line;
        ctx.stroke();
        ctx.restore();
      }
    }
    // brows: furrow more while aiming
    var furrow = mood === 'aim' ? 0.32 + squint * 0.25 : mood === 'fly' ? 0.3 : mood === 'hit' ? -0.1 : 0.18;
    ctx.strokeStyle = type === 'black' ? '#0b0b10' : shade(L.body, -0.6);
    ctx.lineWidth = r * (type === 'big' ? 0.17 : 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eyes[0].x - r * 0.2, -r * 0.5 - furrow * r * 0.2);
    ctx.lineTo(eyes[0].x + r * 0.18, -r * 0.44 + furrow * r * 0.2);
    ctx.moveTo(eyes[1].x - r * 0.08, -r * 0.45 + furrow * r * 0.2);
    ctx.lineTo(eyes[1].x + r * 0.22, -r * 0.52 - furrow * r * 0.18);
    ctx.stroke();
  }

  function drawEgg(ctx, r) {
    ctx.save();
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.3);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#e8dcc0');
    ctx.beginPath();
    ctx.ellipse(0, r * 0.05, r * 0.85, r * 1.05, 0, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6b604c';
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,170,120,0.5)';
    ellipse(ctx, r * 0.25, r * 0.25, r * 0.12, r * 0.1);
    ctx.fill();
    ellipse(ctx, -r * 0.2, r * 0.45, r * 0.09, r * 0.07);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Pigs
  // ---------------------------------------------------------------------

  var PIG = {
    body: '#f5a7b8',
    light: '#ffd3dc',
    dark: '#d16d88',
    line: '#6b2238',
    snout: '#f78ea6',
    nostril: '#7a2840'
  };

  /**
   * Draw a pig centred at origin. opts: mood ('idle'|'scared'|'hurt'|'laugh'|'dizzy'),
   * blink (0..1), lookX, lookY, hp (0..1), hit (0..1 white flash), t (seconds)
   */
  function drawPig(ctx, type, r, opts) {
    var lw = Math.max(1.6, r * 0.1);
    var mood = opts.mood || 'idle';
    var hp = opts.hp == null ? 1 : opts.hp;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // ears
    for (var s = -1; s <= 1; s += 2) {
      ctx.save();
      ctx.translate(s * r * 0.58, -r * 0.68);
      ctx.rotate(s * 0.55);
      ctx.beginPath();
      ctx.moveTo(-r * 0.27, r * 0.14);
      ctx.quadraticCurveTo(-r * 0.16, -r * 0.5, s * r * 0.1, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.16, r * 0.27, r * 0.14);
      ctx.closePath();
      ctx.fillStyle = PIG.dark;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = PIG.line;
      ctx.stroke();
      ellipse(ctx, s * r * 0.02, -r * 0.08, r * 0.11, r * 0.19);
      ctx.fillStyle = PIG.snout;
      ctx.fill();
      ctx.restore();
    }

    // body
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, PIG.light);
    g.addColorStop(0.6, PIG.body);
    g.addColorStop(1, PIG.dark);
    ellipse(ctx, 0, 0, r, r * 0.97);
    ctx.fillStyle = g;
    ctx.fill();
    if (opts.hit > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (opts.hit * 0.6).toFixed(3) + ')';
      ctx.fill();
    }
    ctx.lineWidth = lw;
    ctx.strokeStyle = PIG.line;
    ctx.stroke();

    // freckles / bruises
    ctx.save();
    ellipse(ctx, 0, 0, r - lw * 0.5, r * 0.97 - lw * 0.5);
    ctx.clip();
    ctx.fillStyle = 'rgba(214,110,140,0.55)';
    ellipse(ctx, -r * 0.62, r * 0.18, r * 0.06, r * 0.05);
    ctx.fill();
    ellipse(ctx, -r * 0.5, r * 0.3, r * 0.05, r * 0.04);
    ctx.fill();
    ellipse(ctx, r * 0.6, r * 0.22, r * 0.05, r * 0.045);
    ctx.fill();
    if (hp < 0.7) {
      ctx.fillStyle = 'rgba(120,70,160,0.4)';
      ellipse(ctx, r * 0.45, -r * 0.42, r * 0.22, r * 0.17, 0.4);
      ctx.fill();
    }
    if (hp < 0.4) {
      ctx.fillStyle = 'rgba(110,60,150,0.45)';
      ellipse(ctx, -r * 0.5, -r * 0.05, r * 0.2, r * 0.25, -0.3);
      ctx.fill();
    }
    var pao = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.5, -r * 0.1, -r * 0.1, r * 1.3);
    pao.addColorStop(0, 'rgba(0,0,0,0)');
    pao.addColorStop(1, 'rgba(90,10,40,0.22)');
    ctx.fillStyle = pao;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    ellipse(ctx, -r * 0.32, -r * 0.55, r * 0.35, r * 0.18, -0.45);
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fill();
    ellipse(ctx, -r * 0.45, -r * 0.6, r * 0.1, r * 0.06, -0.45);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fill();
    ctx.restore();

    // eyes
    var scared = mood === 'scared';
    var eyeY = -r * 0.24;
    var lx = opts.lookX || 0,
      ly = opts.lookY || 0;
    for (var e = -1; e <= 1; e += 2) {
      var ex = e * r * 0.36;
      var erx = r * (scared ? 0.21 : 0.17),
        ery = r * (scared ? 0.24 : 0.19);
      ellipse(ctx, ex, eyeY, erx, ery);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = lw * 0.6;
      ctx.strokeStyle = PIG.line;
      ctx.stroke();
      if (mood === 'dizzy') {
        ctx.beginPath();
        ctx.moveTo(ex - erx * 0.5, eyeY - ery * 0.5);
        ctx.lineTo(ex + erx * 0.5, eyeY + ery * 0.5);
        ctx.moveTo(ex + erx * 0.5, eyeY - ery * 0.5);
        ctx.lineTo(ex - erx * 0.5, eyeY + ery * 0.5);
        ctx.lineWidth = lw * 0.7;
        ctx.stroke();
        continue;
      }
      var pr = scared ? erx * 0.32 : erx * 0.52;
      if (mood === 'laugh') {
        // happy closed eyes
        ctx.save();
        ellipse(ctx, ex, eyeY, erx + 0.5, ery + 0.5);
        ctx.fillStyle = PIG.body;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex, eyeY + ery * 0.3, erx * 0.7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ellipse(ctx, ex + lx * erx * 0.35, eyeY + ly * ery * 0.3, pr, pr * 1.1);
      ctx.fillStyle = '#1d1220';
      ctx.fill();
      ellipse(ctx, ex + lx * erx * 0.35 - pr * 0.3, eyeY + ly * ery * 0.3 - pr * 0.35, pr * 0.32, pr * 0.32);
      ctx.fillStyle = '#fff';
      ctx.fill();
      // eyelids: blink, or a droopy lid when hurt
      var lid = Math.max(opts.blink || 0, mood === 'hurt' && e > 0 ? 0.45 : 0, hp < 0.4 && e < 0 ? 0.35 : 0);
      if (lid > 0.02 && !scared) {
        ctx.save();
        ellipse(ctx, ex, eyeY, erx + 0.5, ery + 0.5);
        ctx.clip();
        ctx.fillStyle = PIG.body;
        ctx.fillRect(ex - erx - 1, eyeY - ery - 1, erx * 2 + 2, ery * 2 * lid + 1);
        ctx.beginPath();
        ctx.moveTo(ex - erx, eyeY - ery + ery * 2 * lid);
        ctx.lineTo(ex + erx, eyeY - ery + ery * 2 * lid);
        ctx.lineWidth = lw * 0.6;
        ctx.strokeStyle = PIG.line;
        ctx.stroke();
        ctx.restore();
      }
    }
    // brows
    ctx.strokeStyle = PIG.line;
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    var bRaise = scared ? -r * 0.14 : 0;
    var smug = mood === 'idle' ? r * 0.05 : 0;
    ctx.moveTo(-r * 0.52, -r * 0.5 + bRaise - smug);
    ctx.lineTo(-r * 0.22, -r * 0.46 + bRaise + smug * 0.5);
    ctx.moveTo(r * 0.22, -r * 0.46 + bRaise + smug * 0.5);
    ctx.lineTo(r * 0.52, -r * 0.5 + bRaise - smug);
    ctx.stroke();

    // snout
    var sy = r * 0.16;
    ellipse(ctx, 0, sy, r * 0.36, r * 0.25);
    var sg = ctx.createLinearGradient(0, sy - r * 0.25, 0, sy + r * 0.25);
    sg.addColorStop(0, '#ffc1cf');
    sg.addColorStop(1, PIG.snout);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.lineWidth = lw * 0.8;
    ctx.strokeStyle = PIG.line;
    ctx.stroke();
    ellipse(ctx, -r * 0.12, sy - r * 0.13, r * 0.13, r * 0.05, -0.2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    for (var n = -1; n <= 1; n += 2) {
      ellipse(ctx, n * r * 0.12, sy + r * 0.01, r * 0.06, r * 0.1);
      ctx.fillStyle = PIG.nostril;
      ctx.fill();
    }

    // mouth
    var my = r * 0.55;
    ctx.lineWidth = lw * 0.8;
    ctx.strokeStyle = PIG.line;
    ctx.fillStyle = '#7a1f38';
    if (mood === 'scared') {
      ellipse(ctx, 0, my, r * 0.1, r * 0.12);
      ctx.fill();
      ctx.stroke();
      // sweat drop
      ctx.beginPath();
      ctx.moveTo(r * 0.78, -r * 0.48);
      ctx.quadraticCurveTo(r * 0.92, -r * 0.24, r * 0.8, -r * 0.18);
      ctx.quadraticCurveTo(r * 0.66, -r * 0.24, r * 0.78, -r * 0.48);
      ctx.fillStyle = 'rgba(140,210,255,0.9)';
      ctx.fill();
      ctx.lineWidth = lw * 0.5;
      ctx.strokeStyle = '#3a77a8';
      ctx.stroke();
    } else if (mood === 'laugh') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, my - r * 0.08);
      ctx.quadraticCurveTo(0, my + r * 0.42, r * 0.32, my - r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ellipse(ctx, 0, my + r * 0.12, r * 0.12, r * 0.06);
      ctx.fillStyle = '#ff7a96';
      ctx.fill();
    } else if (mood === 'hurt' || mood === 'dizzy') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, my);
      ctx.quadraticCurveTo(-r * 0.11, my - r * 0.08, 0, my);
      ctx.quadraticCurveTo(r * 0.11, my + r * 0.08, r * 0.22, my);
      ctx.stroke();
    } else {
      // smug grin
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, my - r * 0.04);
      ctx.quadraticCurveTo(r * 0.02, my + r * 0.14, r * 0.28, my - r * 0.1);
      ctx.stroke();
    }

    if (type === 'helmet') drawHelmet(ctx, r, hp, lw);
    else if (type === 'king') drawCrown(ctx, r, lw);
  }

  function drawHelmet(ctx, r, hp, lw) {
    ctx.save();
    var g = ctx.createLinearGradient(-r, -r * 1.1, r, -r * 0.3);
    g.addColorStop(0, '#e9eef4');
    g.addColorStop(0.45, '#a9b4c2');
    g.addColorStop(1, '#6b7686');
    ctx.beginPath();
    ctx.moveTo(-r * 0.98, -r * 0.34);
    ctx.bezierCurveTo(-r * 1.0, -r * 1.25, r * 1.0, -r * 1.25, r * 0.98, -r * 0.34);
    ctx.quadraticCurveTo(0, -r * 0.48, -r * 0.98, -r * 0.34);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#2f3542';
    ctx.stroke();
    // brim
    roundRect(ctx, -r * 1.05, -r * 0.44, r * 2.1, r * 0.16, r * 0.08);
    ctx.fillStyle = '#7d8898';
    ctx.fill();
    ctx.lineWidth = lw * 0.8;
    ctx.stroke();
    // rivets
    ctx.fillStyle = '#dfe5ec';
    for (var i = -2; i <= 2; i++) {
      ellipse(ctx, i * r * 0.36, -r * 0.36, r * 0.045, r * 0.045);
      ctx.fill();
    }
    // shine
    ellipse(ctx, -r * 0.35, -r * 0.88, r * 0.22, r * 0.08, -0.35);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    // dents / cracks with damage
    if (hp < 0.75) {
      ctx.strokeStyle = '#2f3542';
      ctx.lineWidth = lw * 0.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 1.02);
      ctx.lineTo(r * 0.28, -r * 0.82);
      ctx.lineTo(r * 0.2, -r * 0.7);
      ctx.lineTo(r * 0.36, -r * 0.55);
      ctx.stroke();
    }
    if (hp < 0.45) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.9);
      ctx.lineTo(-r * 0.45, -r * 0.7);
      ctx.lineTo(-r * 0.58, -r * 0.55);
      ctx.moveTo(-r * 0.45, -r * 0.7);
      ctx.lineTo(-r * 0.25, -r * 0.66);
      ctx.stroke();
      ellipse(ctx, r * 0.55, -r * 0.7, r * 0.12, r * 0.08, 0.5);
      ctx.fillStyle = 'rgba(40,46,58,0.45)';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrown(ctx, r, lw) {
    ctx.save();
    var base = -r * 0.78;
    var g = ctx.createLinearGradient(0, base - r * 0.55, 0, base + r * 0.1);
    g.addColorStop(0, '#fff3a0');
    g.addColorStop(0.5, '#ffc928');
    g.addColorStop(1, '#d48a0c');
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, base + r * 0.12);
    ctx.lineTo(-r * 0.58, base - r * 0.42);
    ctx.lineTo(-r * 0.3, base - r * 0.16);
    ctx.lineTo(-r * 0.12, base - r * 0.56);
    ctx.lineTo(0, base - r * 0.2);
    ctx.lineTo(r * 0.12, base - r * 0.56);
    ctx.lineTo(r * 0.3, base - r * 0.16);
    ctx.lineTo(r * 0.58, base - r * 0.42);
    ctx.lineTo(r * 0.5, base + r * 0.12);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = lw * 0.8;
    ctx.strokeStyle = '#7a4a05';
    ctx.stroke();
    // velvet band and gems
    roundRect(ctx, -r * 0.52, base - r * 0.04, r * 1.04, r * 0.16, r * 0.05);
    ctx.fillStyle = '#b8323f';
    ctx.fill();
    ctx.stroke();
    var gems = [
      [-r * 0.3, '#43c6ff'],
      [0, '#ff4d6d'],
      [r * 0.3, '#5be07a']
    ];
    for (var i = 0; i < gems.length; i++) {
      ellipse(ctx, gems[i][0], base + r * 0.04, r * 0.07, r * 0.06);
      ctx.fillStyle = gems[i][1];
      ctx.fill();
      ctx.lineWidth = lw * 0.4;
      ctx.stroke();
    }
    var tips = [-r * 0.58, -r * 0.12, r * 0.12, r * 0.58];
    var ty = [-r * 0.42, -r * 0.56, -r * 0.56, -r * 0.42];
    ctx.fillStyle = '#fffbe0';
    for (var k = 0; k < 4; k++) {
      ellipse(ctx, tips[k], base + ty[k], r * 0.05, r * 0.05);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Blocks (cached per damage stage)
  // ---------------------------------------------------------------------

  // Base palettes; themes may tint wood/stone (see renderer THEMES[x].blocks).
  var MAT = {
    wood: { base: '#c98a4b', light: '#e3ad6c', dark: '#8a5428', line: '#4f2d12', grain: '#7a4a22' },
    stone: { base: '#9aa1ab', light: '#c3c9d1', dark: '#6b737f', line: '#353a43', grain: '#59606b' },
    ice: { base: '#a8e4ff', light: '#effbff', dark: '#6fc0ea', line: '#2f7fb0', grain: '#ffffff' },
    glass: { base: '#bfefff', light: '#ffffff', dark: '#7fd0ea', line: '#3c9fc0', grain: '#ffffff' },
    tnt: { base: '#d9443a', light: '#ff7a5e', dark: '#952820', line: '#4a120e', grain: '#f2c14e' },
    metal: { base: '#8d99a8', light: '#dfe7ef', dark: '#56606d', line: '#262c35', grain: '#b8c3cf' },
    terrain: { base: '#7a5a3a', light: '#9b7650', dark: '#5a3f26', line: '#3a2715', grain: '#5cb84a' }
  };

  function matColors(mat, theme) {
    var base = MAT[mat] || MAT.wood;
    var t = theme && theme.blocks && theme.blocks[mat];
    if (!t) return base;
    var out = {};
    for (var k in base) out[k] = t[k] || base[k];
    for (var j in t) if (!(j in out)) out[j] = t[j]; // extras such as moss / snow
    return out;
  }

  /** Build the outline path of a block in local coordinates (centred). */
  function blockPath(ctx, ent, chips) {
    var w = ent.w,
      h = ent.h;
    if (ent.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, w / 2, 0, TAU);
      return;
    }
    if (ent.shape === 'tri') {
      ctx.beginPath();
      ctx.moveTo(-w / 2, h / 3);
      ctx.lineTo(w / 2, h / 3);
      ctx.lineTo(0, (-2 * h) / 3);
      ctx.closePath();
      return;
    }
    var r = Math.min(4, w * 0.2, h * 0.2);
    if (!chips || !chips.length) {
      roundRect(ctx, -w / 2, -h / 2, w, h, r);
      return;
    }
    // Rectangle with chipped corners (damage stage 2).
    var c = chips; // sizes per corner [tl, tr, br, bl]
    ctx.beginPath();
    ctx.moveTo(-w / 2 + c[0], -h / 2);
    ctx.lineTo(w / 2 - c[1], -h / 2);
    ctx.lineTo(w / 2 - c[1] * 0.2, -h / 2 + c[1] * 0.5);
    ctx.lineTo(w / 2, -h / 2 + c[1]);
    ctx.lineTo(w / 2, h / 2 - c[2]);
    ctx.lineTo(w / 2 - c[2] * 0.6, h / 2 - c[2] * 0.3);
    ctx.lineTo(w / 2 - c[2], h / 2);
    ctx.lineTo(-w / 2 + c[3], h / 2);
    ctx.lineTo(-w / 2 + c[3] * 0.3, h / 2 - c[3] * 0.6);
    ctx.lineTo(-w / 2, h / 2 - c[3]);
    ctx.lineTo(-w / 2, -h / 2 + c[0]);
    ctx.lineTo(-w / 2 + c[0] * 0.5, -h / 2 + c[0] * 0.2);
    ctx.closePath();
  }

  /**
   * Returns a cached canvas with the block art for its current damage stage.
   * scale = device pixels per world unit. The canvas is centred on the block.
   */
  function blockCanvas(ent, theme, scale) {
    var stage = ent.stage || 0;
    var key = stage + '|' + scale.toFixed(3) + '|' + (theme ? theme.id : '');
    if (ent._art && ent._artKey === key) return ent._art;
    var pad = 7;
    var bw = ent.shape === 'circle' ? ent.w : ent.w;
    var bh = ent.shape === 'circle' ? ent.w : ent.h;
    var cw = (bw + pad * 2) * scale,
      ch = (bh + pad * 2) * scale;
    var cv = ent._art && ent._art.width === Math.ceil(cw) && ent._art.height === Math.ceil(ch) ? ent._art : makeCanvas(cw, ch);
    var ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(scale, 0, 0, scale, cv.width / 2, cv.height / 2);
    // triangles are positioned by their centroid; centre the canvas on the bounding box
    if (ent.shape === 'tri') ctx.translate(0, ent.h / 6);
    // soft contact shadow / ambient occlusion around the block. Only the blur
    // is drawn: the shape itself is filled far off-canvas and its shadow is
    // offset back, so chipped corners stay see-through.
    if (ent.mat !== 'glass') {
      var far = 4000;
      ctx.save();
      ctx.shadowColor = 'rgba(15,10,25,0.38)';
      ctx.shadowBlur = 5 * scale;
      ctx.shadowOffsetX = far * scale;
      ctx.shadowOffsetY = 1.5 * scale;
      ctx.translate(-far, 0);
      blockPath(ctx, ent, chipsFor(ent, stage));
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
    }
    paintBlock(ctx, ent, matColors(ent.mat, theme), stage);
    ent._art = cv;
    ent._artKey = key;
    ent._artPad = pad;
    return cv;
  }

  /** Corner chips of a badly damaged rectangle (stage 2+), or null. Stable per block. */
  function chipsFor(ent, stage) {
    if (stage < 2 || ent.shape === 'circle' || ent.shape === 'tri') return null;
    var RC = rng(((ent.seed || 0.5) * 1.37 + 0.11) % 1);
    var cs = Math.min(Math.min(ent.w, ent.h) * 0.45, 9);
    var chips = [RC() < 0.5 ? cs * (0.6 + RC() * 0.4) : 0, RC() < 0.6 ? cs * (0.5 + RC() * 0.5) : 0, RC() < 0.4 ? cs * 0.7 : 0, RC() < 0.5 ? cs * 0.8 : 0];
    if (!chips[0] && !chips[1] && !chips[2] && !chips[3]) chips[1] = cs;
    return chips;
  }

  function paintBlock(ctx, ent, col, stage) {
    // separate streams so texture, chips and cracks stay put as damage grows
    var R = rng(ent.seed || 0.5);
    var w = ent.w,
      h = ent.shape === 'circle' ? ent.w : ent.h;
    var long = Math.max(w, h),
      short = Math.min(w, h);
    var vertical = h > w && ent.shape !== 'circle' && ent.shape !== 'tri';
    var chips = chipsFor(ent, stage);
    var mat = ent.mat;
    ctx.save();
    blockPath(ctx, ent, chips);
    ctx.save();
    ctx.clip();

    if (mat === 'glass') {
      var gg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      gg.addColorStop(0, 'rgba(235,252,255,0.75)');
      gg.addColorStop(0.5, 'rgba(170,230,250,0.42)');
      gg.addColorStop(1, 'rgba(120,200,235,0.6)');
      ctx.fillStyle = gg;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      // diagonal shine streaks
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      var sx = -long * 0.2;
      ctx.save();
      if (vertical) ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(sx, -short);
      ctx.lineTo(sx + short * 0.45, -short);
      ctx.lineTo(sx - short * 0.3, short);
      ctx.lineTo(sx - short * 0.75, short);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(sx + short * 0.7, -short);
      ctx.lineTo(sx + short * 0.85, -short);
      ctx.lineTo(sx + short * 0.1, short);
      ctx.lineTo(sx - short * 0.05, short);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (mat === 'ice') {
      var ig = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      ig.addColorStop(0, col.light);
      ig.addColorStop(0.55, col.base);
      ig.addColorStop(1, col.dark);
      ctx.fillStyle = ig;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.globalAlpha = 1;
      // frost speckles
      for (var f = 0; f < (w * h) / 60; f++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + R() * 0.5).toFixed(2) + ')';
        var fx = (R() - 0.5) * w,
          fy = (R() - 0.5) * h;
        ctx.fillRect(fx, fy, 1 + R() * 1.6, 1 + R() * 1.6);
      }
      // frosted rim
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      blockPath(ctx, ent, chips);
      ctx.stroke();
      if (ent.shape !== 'circle' && ent.shape !== 'tri') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.save();
        if (vertical) ctx.rotate(Math.PI / 2);
        ctx.fillRect(-long / 2 + 4, -short / 2 + 3, long * 0.5, Math.max(1.5, short * 0.12));
        ctx.restore();
      }
    } else if (mat === 'stone') {
      var sg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      sg.addColorStop(0, col.light);
      sg.addColorStop(0.5, col.base);
      sg.addColorStop(1, col.dark);
      ctx.fillStyle = sg;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      // speckles
      for (var sp = 0; sp < (w * h) / 40; sp++) {
        ctx.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(30,35,45,0.18)';
        ctx.beginPath();
        ctx.arc((R() - 0.5) * w, (R() - 0.5) * h, 0.6 + R() * 1.6, 0, TAU);
        ctx.fill();
      }
      // masonry seams on long blocks
      if (long >= 70 && ent.shape !== 'circle' && ent.shape !== 'tri') {
        ctx.save();
        if (vertical) ctx.rotate(Math.PI / 2);
        ctx.strokeStyle = 'rgba(40,45,55,0.35)';
        ctx.lineWidth = 1.4;
        var seg = long / Math.round(long / 40);
        for (var sx2 = -long / 2 + seg; sx2 < long / 2 - 1; sx2 += seg) {
          ctx.beginPath();
          ctx.moveTo(sx2 + (R() - 0.5) * 3, -short / 2);
          ctx.lineTo(sx2 + (R() - 0.5) * 3, short / 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      // bevel
      if (ent.shape !== 'circle' && ent.shape !== 'tri') {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 2, h / 2 - 2);
        ctx.lineTo(-w / 2 + 2, -h / 2 + 2);
        ctx.lineTo(w / 2 - 2, -h / 2 + 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.moveTo(w / 2 - 2, -h / 2 + 2);
        ctx.lineTo(w / 2 - 2, h / 2 - 2);
        ctx.lineTo(-w / 2 + 2, h / 2 - 2);
        ctx.stroke();
      }
    } else if (mat === 'metal') {
      ctx.save();
      if (vertical) ctx.rotate(Math.PI / 2);
      var mg = ctx.createLinearGradient(0, -short / 2, 0, short / 2);
      mg.addColorStop(0, col.light);
      mg.addColorStop(0.28, col.grain);
      mg.addColorStop(0.5, col.base);
      mg.addColorStop(0.62, col.light);
      mg.addColorStop(1, col.dark);
      ctx.fillStyle = mg;
      ctx.fillRect(-long, -long, long * 2, long * 2);
      // brushed lines
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      for (var bl = 0; bl < short; bl += 2.2) {
        ctx.beginPath();
        ctx.moveTo(-long / 2 + R() * 6, -short / 2 + bl);
        ctx.lineTo(long / 2 - R() * 6, -short / 2 + bl);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (ent.shape !== 'circle' && ent.shape !== 'tri') {
        // riveted end plates
        ctx.fillStyle = 'rgba(30,36,45,0.25)';
        ctx.fillRect(-long / 2, -short / 2, Math.min(10, long * 0.15), short);
        ctx.fillRect(long / 2 - Math.min(10, long * 0.15), -short / 2, Math.min(10, long * 0.15), short);
        var rv = [-long / 2 + 5, long / 2 - 5];
        for (var ri = 0; ri < rv.length; ri++) {
          for (var rj = -1; rj <= 1; rj += 2) {
            if (short < 18 && rj > 0) continue;
            var ry = short < 18 ? 0 : (rj * short) / 4;
            ctx.beginPath();
            ctx.arc(rv[ri], ry, 1.9, 0, TAU);
            ctx.fillStyle = col.light;
            ctx.fill();
            ctx.lineWidth = 0.8;
            ctx.strokeStyle = col.line;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    } else if (mat === 'tnt') {
      ctx.fillStyle = col.base;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.fillStyle = col.dark;
      ctx.fillRect(-w / 2, -h / 2, w, h * 0.16);
      ctx.fillRect(-w / 2, h / 2 - h * 0.16, w, h * 0.16);
      ctx.fillRect(-w / 2, -h / 2, w * 0.14, h);
      ctx.fillRect(w / 2 - w * 0.14, -h / 2, w * 0.14, h);
      // hazard burst label
      ctx.fillStyle = col.grain;
      ctx.beginPath();
      var pts = 10,
        ro = Math.min(w, h) * 0.32,
        ri = ro * 0.55;
      for (var k = 0; k < pts * 2; k++) {
        var ang = (k / (pts * 2)) * TAU - Math.PI / 2;
        var rr = k % 2 ? ri : ro;
        ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = col.line;
      ctx.stroke();
      ctx.fillStyle = col.line;
      ctx.beginPath();
      ctx.arc(0, 0, ri * 0.45, 0, TAU);
      ctx.fill();
    } else if (mat === 'terrain') {
      var tg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      tg.addColorStop(0, col.light);
      tg.addColorStop(1, col.dark);
      ctx.fillStyle = tg;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      for (var q = 0; q < (w * h) / 300; q++) {
        ctx.fillStyle = 'rgba(0,0,0,' + (0.08 + R() * 0.1).toFixed(2) + ')';
        ellipse(ctx, (R() - 0.5) * w, (R() - 0.3) * h, 2 + R() * 6, 1.5 + R() * 4);
        ctx.fill();
      }
      // grassy / sandy / snowy cap (none on a piece turned upside down, such
      // as the rocky underside of a floating island)
      if (ent.upsideDown) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(-w, 0, w * 2, h);
      } else if (ent.shape === 'tri') {
        ctx.strokeStyle = col.grain;
        ctx.lineWidth = 16;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-w / 2, h / 3);
        ctx.lineTo(0, (-2 * h) / 3);
        ctx.lineTo(w / 2, h / 3);
        ctx.stroke();
      } else {
      ctx.fillStyle = col.grain;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2, -h / 2);
      ctx.lineTo(w / 2, -h / 2 + 10);
      for (var gx = w / 2; gx > -w / 2; gx -= 12) {
        ctx.quadraticCurveTo(gx - 6, -h / 2 + 18 + R() * 4, gx - 12, -h / 2 + 10);
      }
      ctx.closePath();
      ctx.fill();
      }
    } else {
      // wood
      var wg = ctx.createLinearGradient(0, -short / 2, 0, short / 2);
      wg.addColorStop(0, col.light);
      wg.addColorStop(0.5, col.base);
      wg.addColorStop(1, col.dark);
      ctx.save();
      if (vertical) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = wg;
      ctx.fillRect(-long, -long, long * 2, long * 2);
      if (ent.shape === 'circle') {
        // log end: rings
        ctx.strokeStyle = col.grain;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.2;
        for (var ring = w * 0.12; ring < w / 2; ring += w * 0.12) {
          ctx.beginPath();
          ctx.arc(R() * 1.5, R() * 1.5, ring, 0, TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else {
        // grain lines along the long axis
        ctx.strokeStyle = col.grain;
        ctx.lineWidth = 1.1;
        var lines = Math.max(2, Math.round(short / 6));
        for (var gl = 0; gl < lines; gl++) {
          var gy = -short / 2 + ((gl + 0.5) / lines) * short + (R() - 0.5) * 2;
          ctx.globalAlpha = 0.35 + R() * 0.25;
          ctx.beginPath();
          ctx.moveTo(-long / 2, gy);
          var amp = 0.8 + R() * 1.6,
            per = 18 + R() * 30,
            ph = R() * 10;
          for (var gx2 = -long / 2; gx2 <= long / 2; gx2 += 6) {
            ctx.lineTo(gx2, gy + Math.sin(gx2 / per + ph) * amp);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // knots
        var knots = Math.floor(long / 70 + R());
        for (var kn = 0; kn < knots; kn++) {
          var kx = (R() - 0.5) * long * 0.7,
            ky = (R() - 0.5) * short * 0.3;
          ellipse(ctx, kx, ky, Math.min(5, short * 0.22), Math.min(2.6, short * 0.12));
          ctx.fillStyle = col.grain;
          ctx.globalAlpha = 0.6;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // nails on planks
        if (long >= 90 && short <= 24) {
          ctx.fillStyle = 'rgba(60,40,25,0.75)';
          for (var nl = -1; nl <= 1; nl += 2) {
            ctx.beginPath();
            ctx.arc(nl * (long / 2 - 7), 0, 1.6, 0, TAU);
            ctx.fill();
          }
        }
        // highlight edge (rectangles; triangles get the shared sloped bevel)
        if (ent.shape !== 'tri') {
          ctx.fillStyle = 'rgba(255,240,210,0.35)';
          ctx.fillRect(-long / 2, -short / 2, long, Math.max(1.5, short * 0.14));
        }
      }
      ctx.restore();
    }

    // ---- bevel: light top-left edge, dark bottom-right edge
    if (mat !== 'glass' && mat !== 'terrain' && ent.shape !== 'circle') {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(255,255,255,' + (mat === 'ice' ? 0.55 : 0.28) + ')';
      ctx.beginPath();
      if (ent.shape === 'tri') {
        ctx.moveTo(-w / 2 + 3, h / 3 - 2);
        ctx.lineTo(0, (-2 * h) / 3 + 4);
      } else {
        ctx.moveTo(-w / 2 + 1.6, h / 2 - 2);
        ctx.lineTo(-w / 2 + 1.6, -h / 2 + 1.6);
        ctx.lineTo(w / 2 - 2, -h / 2 + 1.6);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      if (ent.shape === 'tri') {
        ctx.moveTo(0, (-2 * h) / 3 + 4);
        ctx.lineTo(w / 2 - 3, h / 3 - 2);
        ctx.lineTo(-w / 2 + 3, h / 3 - 2);
      } else {
        ctx.moveTo(w / 2 - 1.6, -h / 2 + 2);
        ctx.lineTo(w / 2 - 1.6, h / 2 - 1.6);
        ctx.lineTo(-w / 2 + 2, h / 2 - 1.6);
      }
      ctx.stroke();
    } else if (ent.shape === 'circle' && mat !== 'glass') {
      var sg2 = ctx.createRadialGradient(-w * 0.18, -w * 0.2, w * 0.05, 0, 0, w * 0.55);
      sg2.addColorStop(0, 'rgba(255,255,255,0.28)');
      sg2.addColorStop(0.6, 'rgba(255,255,255,0)');
      sg2.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = sg2;
      ctx.fillRect(-w, -w, w * 2, w * 2);
    }

    // ---- theme touches: moss on stone, snow on top faces
    if (col.moss && mat === 'stone' && ent.shape !== 'circle' && ent.shape !== 'tri') {
      ctx.fillStyle = col.moss;
      for (var mo = 0; mo < Math.max(2, w / 18); mo++) {
        var mx = -w / 2 + R() * w,
          mr = 2 + R() * 4;
        ellipse(ctx, mx, -h / 2 + 1, mr * 1.6, mr * 0.9);
        ctx.fill();
      }
    }
    if (col.snow && (mat === 'stone' || mat === 'wood') && ent.shape !== 'circle' && ent.shape !== 'tri' && w >= h) {
      ctx.fillStyle = col.snow;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2 + 4);
      for (var sx3 = -w / 2; sx3 <= w / 2; sx3 += 8) ctx.quadraticCurveTo(sx3 + 4, -h / 2 + 6 + R() * 3, sx3 + 8, -h / 2 + 3);
      ctx.lineTo(w / 2, -h / 2 - 2);
      ctx.lineTo(-w / 2, -h / 2 - 2);
      ctx.closePath();
      ctx.fill();
    }

    // ---- cracks (stage 1+), drawn inside the clip
    if (stage >= 1) drawCracks(ctx, ent, rng(((ent.seed || 0.5) * 2.71 + 0.3) % 1), stage, col);
    ctx.restore(); // clip

    // ---- outline
    blockPath(ctx, ent, chips);
    ctx.lineJoin = 'round';
    ctx.lineWidth = mat === 'glass' ? 2.2 : 2.6;
    ctx.strokeStyle = mat === 'glass' ? 'rgba(40,140,175,0.95)' : col.line;
    ctx.stroke();
    if (mat === 'glass') {
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.save();
      ctx.scale(Math.max(0.5, (w - 5) / w), Math.max(0.5, (h - 5) / h));
      blockPath(ctx, ent, null);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCracks(ctx, ent, R, stage, col) {
    var w = ent.w,
      h = ent.shape === 'circle' ? ent.w : ent.h;
    if (ent.mat === 'metal') {
      // dents and scratches instead of cracks
      for (var d = 0; d < stage * 2; d++) {
        var dx = (R() - 0.5) * w * 0.7,
          dy = (R() - 0.5) * h * 0.6,
          dr = Math.min(w, h) * (0.16 + R() * 0.12);
        var dg = ctx.createRadialGradient(dx - dr * 0.3, dy - dr * 0.3, 0, dx, dy, dr);
        dg.addColorStop(0, 'rgba(20,24,30,0.45)');
        dg.addColorStop(0.7, 'rgba(20,24,30,0.15)');
        dg.addColorStop(1, 'rgba(255,255,255,0.18)');
        ctx.fillStyle = dg;
        ellipse(ctx, dx, dy, dr, dr * 0.8);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.9;
      for (var sc2 = 0; sc2 < stage * 3; sc2++) {
        var sx = (R() - 0.5) * w,
          sy = (R() - 0.5) * h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (R() - 0.5) * 14, sy + (R() - 0.5) * 6);
        ctx.stroke();
      }
      return;
    }
    var dark = ent.mat === 'glass' || ent.mat === 'ice' ? 'rgba(255,255,255,0.95)' : 'rgba(30,20,15,0.75)';
    var n = stage === 1 ? 2 : 5;
    ctx.strokeStyle = dark;
    ctx.lineCap = 'round';
    if (ent.mat === 'glass' || ent.mat === 'ice') {
      // spider-web from an impact point
      var cx = (R() - 0.5) * w * 0.5,
        cy = (R() - 0.5) * h * 0.5;
      ctx.lineWidth = 1.1;
      for (var i = 0; i < n + 2; i++) {
        var a = R() * TAU,
          len = Math.max(w, h) * (0.3 + R() * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        var px = cx,
          py = cy;
        for (var s = 1; s <= 3; s++) {
          px = cx + Math.cos(a + (R() - 0.5) * 0.5) * (len * s) / 3;
          py = cy + Math.sin(a + (R() - 0.5) * 0.5) * (len * s) / 3;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      if (stage >= 2) {
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(w, h) * 0.3, 0, TAU);
        ctx.stroke();
      }
      return;
    }
    ctx.lineWidth = ent.mat === 'stone' ? 1.6 : 1.4;
    for (var c = 0; c < n; c++) {
      // start on an edge, wander inward
      var side = Math.floor(R() * 4);
      var x = side === 0 ? -w / 2 : side === 1 ? w / 2 : (R() - 0.5) * w;
      var y = side === 2 ? -h / 2 : side === 3 ? h / 2 : (R() - 0.5) * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      var dx = -x * 0.5,
        dy = -y * 0.5;
      var steps = 3 + Math.floor(R() * 3);
      for (var k = 0; k < steps; k++) {
        x += dx / steps + (R() - 0.5) * Math.min(w, h) * 0.35;
        y += dy / steps + (R() - 0.5) * Math.min(w, h) * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (stage >= 2) {
      // darker gouges
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (var gg = 0; gg < 3; gg++) {
        ellipse(ctx, (R() - 0.5) * w * 0.8, (R() - 0.5) * h * 0.8, Math.min(w, h) * 0.12, Math.min(w, h) * 0.08, R() * 3);
        ctx.fill();
      }
    }
  }

  // ---------------------------------------------------------------------
  // Slingshot
  // ---------------------------------------------------------------------

  function woodGrad(ctx, x0, x1) {
    var g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#6b3f1b');
    g.addColorStop(0.3, '#b9773f');
    g.addColorStop(0.55, '#d08a4c');
    g.addColorStop(1, '#5a3212');
    return g;
  }

  // One curved arm of the Y: a thick tapered stroke from the crotch to a tip.
  function slingArm(ctx, x0, y0, cx, cy, x1, y1, w0, w1) {
    var dx = x1 - x0,
      dy = y1 - y0;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len,
      ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
    ctx.quadraticCurveTo(cx + nx * (w0 + w1) * 0.5, cy + ny * (w0 + w1) * 0.5, x1 + nx * w1, y1 + ny * w1);
    ctx.arc(x1, y1, w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
    ctx.quadraticCurveTo(cx - nx * (w0 + w1) * 0.5, cy - ny * (w0 + w1) * 0.5, x0 - nx * w0, y0 - ny * w0);
    ctx.closePath();
  }

  function strap(ctx, x, y, a) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    roundRect(ctx, -10, -6, 20, 12, 4);
    ctx.fillStyle = '#6a3424';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#2a120a';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,200,170,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.stroke();
    ctx.restore();
  }

  /** Trunk and back arm (drawn behind the bird). S = Config.SLING. */
  function drawSlingBack(ctx, S, groundY) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var cx = S.x,
      crotchY = S.forkY + 74;
    // trunk
    ctx.beginPath();
    ctx.moveTo(cx - 14, groundY + 6);
    ctx.quadraticCurveTo(cx - 10, crotchY + 40, cx - 12, crotchY);
    ctx.lineTo(cx + 12, crotchY);
    ctx.quadraticCurveTo(cx + 10, crotchY + 40, cx + 14, groundY + 6);
    ctx.closePath();
    ctx.fillStyle = woodGrad(ctx, cx - 14, cx + 14);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a1f0a';
    ctx.stroke();
    // back arm
    slingArm(ctx, cx - 4, crotchY + 6, cx - 20, crotchY - 34, S.backTipX, S.forkY + 6, 11, 8.5);
    ctx.fillStyle = woodGrad(ctx, S.backTipX - 10, cx + 6);
    ctx.fill();
    ctx.stroke();
    // bark detail
    ctx.strokeStyle = 'rgba(50,24,6,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 5, groundY - 6);
    ctx.quadraticCurveTo(cx - 3, crotchY + 40, cx - 6, crotchY + 8);
    ctx.moveTo(cx + 5, groundY - 20);
    ctx.lineTo(cx + 4, crotchY + 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,170,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - 2, crotchY + 46, 3, 6, 0, 0, TAU);
    ctx.fill();
    strap(ctx, S.backTipX + 1, S.forkY + 14, -0.35);
    ctx.restore();
  }

  /** Front arm (drawn in front of the bird). */
  function drawSlingFront(ctx, S, groundY) {
    ctx.save();
    ctx.lineJoin = 'round';
    var cx = S.x,
      crotchY = S.forkY + 74;
    slingArm(ctx, cx + 4, crotchY + 6, cx + 22, crotchY - 34, S.frontTipX, S.forkY + 8, 11, 8.5);
    ctx.fillStyle = woodGrad(ctx, cx - 4, S.frontTipX + 10);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a1f0a';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,225,180,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 6, crotchY - 4);
    ctx.quadraticCurveTo(cx + 18, crotchY - 34, S.frontTipX - 4, S.forkY + 14);
    ctx.stroke();
    strap(ctx, S.frontTipX - 1, S.forkY + 16, 0.35);
    ctx.restore();
  }

  /**
   * Rubber band from a fork tip to the pouch. Thins as it stretches and sags
   * slightly when slack. tension 0..1.
   */
  function drawBand(ctx, x0, y0, x1, y1, restLen, front) {
    var dx = x1 - x0,
      dy = y1 - y0;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var stretch = Math.max(1, len / restLen);
    var width = Math.max(2.4, 8 / Math.sqrt(stretch));
    var sag = Math.max(0, 10 - (stretch - 1) * 14);
    var mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2 + sag;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2a0f0a';
    ctx.lineWidth = width + 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = front ? '#7a2e22' : '#5e2219';
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,140,0.35)';
    ctx.lineWidth = Math.max(1, width * 0.3);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - width * 0.2);
    ctx.quadraticCurveTo(mx, my - width * 0.25, x1, y1 - width * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPouch(ctx, x, y, angle, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(-r * 0.75, 0, r * 0.38, r * 0.95, 0, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#3d1a10';
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#6b3424';
    ctx.stroke();
    ctx.restore();
  }

  G.Sprites = {
    BIRD_LOOK: BIRD_LOOK,
    PIG: PIG,
    MAT: MAT,
    rng: rng,
    shade: shade,
    roundRect: roundRect,
    ellipse: ellipse,
    makeCanvas: makeCanvas,
    drawBird: drawBird,
    drawEgg: drawEgg,
    drawPig: drawPig,
    blockCanvas: blockCanvas,
    blockPath: blockPath,
    matColors: matColors,
    drawSlingBack: drawSlingBack,
    drawSlingFront: drawSlingFront,
    drawBand: drawBand,
    drawPouch: drawPouch
  };
})((window.Game = window.Game || {}));

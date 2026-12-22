/*
 * themes.js — the theme registry and a shared "painting kit".
 *
 * Each theme lives in its own file under js/themes/ and calls
 * Game.Themes.register({...}). A chapter in levels.js picks a theme by id.
 *
 * Theme definition
 *   id, name
 *   sky:      gradient stops [[0..1, '#hex'], ...] from top to bottom
 *   dusk:     { color, amount, sunDrop, horizon } — per-level time of day tints the sky
 *   sun:      { x, y, r, color, glow, rays?, moon?, halo? }   (design space, see below)
 *   stars:    number of stars to sprinkle (0 for day themes)
 *   cloud:    { top, bottom, shade, rim, alpha }
 *   ground:   palette for kit.ground(): { top, topLight, topDark, soil, soilDark, edge, deco }
 *   ambient:  'butterflies' | 'dust' | 'snow' | 'gulls' | 'fireflies' | 'leaves' | 'rain' | 'embers' | 'sparkles' | null
 *   vignette: 'rgba(...)' colour of the darkened frame corners
 *   blocks:   per-material palette overrides, e.g. { wood: { base, light, dark, line, grain } }
 *   music:    { bpm, chords: [[midiRoot, 'M'|'m'] x4], lead: oscillator type, drums: 0..1 }
 *   paintSky(g, K, th)          optional extras on the sky (aurora, sun reflection ...)
 *   paintFar(g, K, rr, th)      distant silhouettes (far parallax layer)
 *   paintMid(g, K, rr, th)      hills, trees, buildings (mid layer, under the ground)
 *   paintGround(g, K, rr, th)   optional; defaults to K.ground(g, rr, th.ground)
 *   paintNear(g, K, rr, th)     optional foreground drawn OVER the gameplay. Keep it to the
 *                               ground band (y > 805) and the far left/right corners.
 *
 * Painters draw in a 1600 x 900 design space with the ground surface at y = 800
 * (the renderer scales it to the world). Paint from K.X0 to K.X1 (a little past
 * both edges) so screen shake never reveals an uncovered strip.
 */
(function (G) {
  'use strict';

  var TAU = Math.PI * 2;

  // ---------------------------------------------------------------------
  // Colour helpers
  // ---------------------------------------------------------------------

  function parse(hex) {
    var c = parseInt(hex.slice(1), 16);
    return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  }

  function toHex(r, g, b) {
    return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
  }

  function mix(a, b, k) {
    var x = parse(a),
      y = parse(b);
    return toHex(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
  }

  function shade(hex, amt) {
    return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt);
  }

  function rgba(hex, a) {
    var c = parse(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  function rng(seed) {
    var t = Math.floor((seed % 1) * 4294967295) >>> 0;
    return function () {
      t += 0x6d2b79f5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------------
  // The painting kit
  // ---------------------------------------------------------------------

  var K = {
    AW: 1600,
    AH: 900,
    AGY: 800,
    X0: -90,
    X1: 1690,
    TAU: TAU,
    rng: rng,
    mix: mix,
    shade: shade,
    rgba: rgba
  };

  K.linear = function (g, y0, y1, stops) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  };

  K.ellipse = function (g, x, y, rx, ry, rot) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU);
  };

  K.roundRect = function (g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };

  /** Soft horizontal band of haze (atmospheric perspective). */
  K.haze = function (g, y, h, color) {
    var gr = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    gr.addColorStop(0, rgba(color, 0));
    gr.addColorStop(0.5, rgba(color, 0.55));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(K.X0, y - h / 2, K.X1 - K.X0, h);
  };

  /**
   * Rolling hills filled to the bottom of the picture.
   * o: { base, amp, freq, phase, top, bottom, rim, rimWidth, bumps }
   */
  K.hills = function (g, o) {
    var pts = [];
    var f = o.freq || 0.004,
      p = o.phase || 0,
      amp = o.amp || 40;
    for (var x = K.X0; x <= K.X1; x += 8) {
      var y = o.base - (Math.sin(x * f + p) * 0.6 + Math.sin(x * f * 2.3 + p * 1.7) * 0.32 + Math.sin(x * f * 5.1 + p * 0.4) * 0.08) * amp;
      pts.push([x, y]);
    }
    g.beginPath();
    g.moveTo(K.X0, K.AH + 40);
    for (var i = 0; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.lineTo(K.X1, K.AH + 40);
    g.closePath();
    g.fillStyle = K.linear(g, o.base - amp, o.base + (o.depth || 160), [[0, o.top], [1, o.bottom || o.top]]);
    g.fill();
    if (o.rim) {
      g.beginPath();
      for (var j = 0; j < pts.length; j++) {
        if (j === 0) g.moveTo(pts[j][0], pts[j][1]);
        else g.lineTo(pts[j][0], pts[j][1]);
      }
      g.lineWidth = o.rimWidth || 3;
      g.strokeStyle = o.rim;
      g.lineJoin = 'round';
      g.stroke();
    }
    return pts;
  };

  /** Height of a hills() line at x (linear interpolation over its points). */
  K.heightAt = function (pts, x) {
    for (var i = 1; i < pts.length; i++) {
      if (pts[i][0] >= x) {
        var a = pts[i - 1],
          b = pts[i];
        return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
      }
    }
    return pts[pts.length - 1][1];
  };

  /**
   * Jagged mountains with a lit and a shadowed face and optional snow caps.
   * o: { peaks: [[x, topY, halfWidth]], base, top, bottom, shadow, snow, rim, seed }
   */
  K.mountains = function (g, o) {
    var rr = rng(o.seed || 0.31);
    for (var i = 0; i < o.peaks.length; i++) {
      var pk = o.peaks[i];
      var x = pk[0],
        ty = pk[1],
        hw = pk[2];
      var base = o.base || 780;
      // jagged outline
      var left = [],
        right = [];
      var steps = 7;
      for (var s = 0; s <= steps; s++) {
        var k = s / steps;
        var jag = s === 0 || s === steps ? 0 : (rr() - 0.5) * hw * 0.12;
        left.push([x - hw * k + jag, ty + (base - ty) * k + (rr() - 0.5) * 10 * (s ? 1 : 0)]);
        right.push([x + hw * k + jag, ty + (base - ty) * k + (rr() - 0.5) * 10 * (s ? 1 : 0)]);
      }
      g.beginPath();
      g.moveTo(left[steps][0], base + 40);
      for (var a = steps; a >= 0; a--) g.lineTo(left[a][0], left[a][1]);
      for (var b = 1; b <= steps; b++) g.lineTo(right[b][0], right[b][1]);
      g.lineTo(right[steps][0], base + 40);
      g.closePath();
      g.fillStyle = K.linear(g, ty, base, [[0, o.top], [1, o.bottom || o.top]]);
      g.fill();
      // shadow face (right side)
      g.save();
      g.clip();
      g.beginPath();
      g.moveTo(x, ty);
      g.lineTo(x + hw * 0.18, ty + (base - ty) * 0.35);
      g.lineTo(x - hw * 0.05, ty + (base - ty) * 0.6);
      g.lineTo(x + hw * 0.1, base + 40);
      g.lineTo(x + hw * 1.3, base + 40);
      g.lineTo(x + hw * 1.3, ty);
      g.closePath();
      g.fillStyle = o.shadow || 'rgba(20,30,60,0.16)';
      g.fill();
      // snow cap
      if (o.snow) {
        var sy = ty + (base - ty) * 0.26;
        g.beginPath();
        g.moveTo(x, ty - 2);
        g.lineTo(x + hw * 0.27, sy);
        for (var z = 0; z < 5; z++) {
          var zx = x + hw * 0.27 - (z + 1) * (hw * 0.54) / 5;
          g.lineTo(zx + hw * 0.05, sy + (z % 2 ? 18 : 4));
        }
        g.lineTo(x - hw * 0.27, sy);
        g.closePath();
        g.fillStyle = o.snow;
        g.fill();
      }
      g.restore();
      if (o.rim) {
        g.beginPath();
        for (var r2 = steps; r2 >= 0; r2--) g.lineTo(left[r2][0], left[r2][1]);
        for (var r3 = 1; r3 <= steps; r3++) g.lineTo(right[r3][0], right[r3][1]);
        g.lineWidth = 2.5;
        g.strokeStyle = o.rim;
        g.stroke();
      }
    }
  };

  /** A rounded deciduous tree with three-tone canopy. pal: { trunk, leaf, leafLight, leafDark, line } */
  K.tree = function (g, x, y, s, pal) {
    var line = pal.line || shade(pal.leafDark || pal.leaf, -0.45);
    g.lineJoin = 'round';
    // trunk
    g.beginPath();
    g.moveTo(x - 5 * s, y + 2);
    g.quadraticCurveTo(x - 3 * s, y - 20 * s, x - 6 * s, y - 34 * s);
    g.lineTo(x + 6 * s, y - 34 * s);
    g.quadraticCurveTo(x + 3 * s, y - 20 * s, x + 5 * s, y + 2);
    g.closePath();
    g.fillStyle = K.linear(g, y - 34 * s, y, [[0, shade(pal.trunk, 0.15)], [1, shade(pal.trunk, -0.25)]]);
    g.fill();
    g.lineWidth = 2 * Math.max(0.7, s);
    g.strokeStyle = shade(pal.trunk, -0.55);
    g.stroke();
    var blobs = [
      [0, -50, 24],
      [-18, -38, 17],
      [18, -38, 17],
      [-10, -66, 16],
      [12, -64, 15]
    ];
    // outline pass
    g.fillStyle = line;
    for (var i = 0; i < blobs.length; i++) {
      g.beginPath();
      g.arc(x + blobs[i][0] * s, y + blobs[i][1] * s, blobs[i][2] * s + 2.2, 0, TAU);
      g.fill();
    }
    // body
    g.fillStyle = pal.leaf;
    for (var j = 0; j < blobs.length; j++) {
      g.beginPath();
      g.arc(x + blobs[j][0] * s, y + blobs[j][1] * s, blobs[j][2] * s, 0, TAU);
      g.fill();
    }
    // shadow side and highlights
    g.fillStyle = rgba(pal.leafDark || shade(pal.leaf, -0.3), 0.55);
    for (var k = 0; k < blobs.length; k++) {
      g.beginPath();
      g.arc(x + blobs[k][0] * s + 5 * s, y + blobs[k][1] * s + 5 * s, blobs[k][2] * s * 0.72, 0, TAU);
      g.fill();
    }
    g.fillStyle = pal.leafLight || shade(pal.leaf, 0.25);
    for (var m = 0; m < blobs.length; m++) {
      g.beginPath();
      g.arc(x + blobs[m][0] * s - 6 * s, y + blobs[m][1] * s - 6 * s, blobs[m][2] * s * 0.42, 0, TAU);
      g.fill();
    }
  };

  /** Layered pine tree, optionally snow-laden. */
  K.pine = function (g, x, y, s, pal, snow) {
    g.fillStyle = shade(pal.trunk, -0.1);
    g.fillRect(x - 4 * s, y - 18 * s, 8 * s, 20 * s);
    for (var i = 0; i < 4; i++) {
      var w = (36 - i * 7) * s,
        top = y - (44 + i * 22) * s,
        bot = y - (12 + i * 21) * s;
      g.beginPath();
      g.moveTo(x - w, bot);
      g.quadraticCurveTo(x - w * 0.4, bot - 4 * s, x, top);
      g.quadraticCurveTo(x + w * 0.4, bot - 4 * s, x + w, bot);
      g.quadraticCurveTo(x, bot + 6 * s, x - w, bot);
      g.closePath();
      g.fillStyle = K.linear(g, top, bot, [[0, pal.leafLight || shade(pal.leaf, 0.2)], [1, pal.leaf]]);
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = pal.line || shade(pal.leaf, -0.45);
      g.stroke();
      g.fillStyle = rgba(pal.leafDark || shade(pal.leaf, -0.3), 0.6);
      g.beginPath();
      g.moveTo(x + 2 * s, top + 6 * s);
      g.quadraticCurveTo(x + w * 0.45, bot - 4 * s, x + w - 3 * s, bot - 1);
      g.quadraticCurveTo(x + w * 0.3, bot + 3 * s, x + 4 * s, bot);
      g.closePath();
      g.fill();
      if (snow) {
        g.beginPath();
        g.moveTo(x - w * 0.62, top + (bot - top) * 0.62);
        g.quadraticCurveTo(x - w * 0.25, top + (bot - top) * 0.18, x, top);
        g.quadraticCurveTo(x + w * 0.25, top + (bot - top) * 0.18, x + w * 0.62, top + (bot - top) * 0.62);
        g.quadraticCurveTo(x + w * 0.3, top + (bot - top) * 0.45, x + w * 0.1, top + (bot - top) * 0.6);
        g.quadraticCurveTo(x - w * 0.2, top + (bot - top) * 0.42, x - w * 0.62, top + (bot - top) * 0.62);
        g.fillStyle = snow;
        g.fill();
      }
    }
  };

  /** Saguaro cactus with ribs and spines. */
  K.cactus = function (g, x, y, s, pal) {
    var body = pal.leaf,
      line = pal.line || shade(body, -0.5);
    var parts = [
      [x - 10 * s, y - 96 * s, 20 * s, 98 * s],
      [x - 34 * s, y - 66 * s, 13 * s, 36 * s],
      [x - 34 * s, y - 38 * s, 30 * s, 12 * s],
      [x + 20 * s, y - 80 * s, 13 * s, 34 * s],
      [x + 4 * s, y - 56 * s, 29 * s, 12 * s]
    ];
    g.lineWidth = 2.5;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      K.roundRect(g, p[0], p[1], p[2], p[3], Math.min(p[2], p[3]) / 2);
      g.fillStyle = K.linear(g, p[1], p[1] + p[3], [[0, shade(body, 0.12)], [1, shade(body, -0.15)]]);
      g.fill();
      g.strokeStyle = line;
      g.stroke();
    }
    g.strokeStyle = rgba('#ffffff', 0.28);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 4 * s, y - 88 * s);
    g.lineTo(x - 4 * s, y - 6 * s);
    g.moveTo(x + 3 * s, y - 88 * s);
    g.lineTo(x + 3 * s, y - 6 * s);
    g.stroke();
    // flower on top
    if (pal.flower) {
      g.fillStyle = pal.flower;
      g.beginPath();
      g.arc(x, y - 97 * s, 5 * s, 0, TAU);
      g.fill();
    }
  };

  /** Palm tree silhouette. */
  K.palm = function (g, x, y, s, color) {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineCap = 'round';
    g.lineWidth = 12 * s;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 30 * s, y - 120 * s, x + 10 * s, y - 210 * s);
    g.stroke();
    var tx = x + 10 * s,
      ty = y - 210 * s;
    for (var i = 0; i < 7; i++) {
      var a = -Math.PI / 2 + (i - 3) * 0.55;
      var lx = tx + Math.cos(a) * 95 * s,
        ly = ty + Math.sin(a) * 50 * s + 40 * s;
      g.lineWidth = 3 * s;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * 60 * s, ty + Math.sin(a) * 60 * s - 20 * s, lx, ly);
      g.quadraticCurveTo(tx + Math.cos(a) * 50 * s, ty + Math.sin(a) * 40 * s, tx, ty);
      g.fill();
      g.stroke();
    }
  };

  /** Round bush (three-tone). */
  K.bush = function (g, x, y, s, pal) {
    var blobs = [
      [-16, -10, 14],
      [0, -16, 17],
      [16, -10, 13]
    ];
    g.fillStyle = pal.line || shade(pal.leaf, -0.45);
    blobs.forEach(function (b) {
      g.beginPath();
      g.arc(x + b[0] * s, y + b[1] * s, b[2] * s + 2, 0, TAU);
      g.fill();
    });
    g.fillStyle = pal.leaf;
    blobs.forEach(function (b) {
      g.beginPath();
      g.arc(x + b[0] * s, y + b[1] * s, b[2] * s, 0, TAU);
      g.fill();
    });
    g.fillStyle = pal.leafLight || shade(pal.leaf, 0.25);
    blobs.forEach(function (b) {
      g.beginPath();
      g.arc(x + b[0] * s - 4 * s, y + b[1] * s - 5 * s, b[2] * s * 0.4, 0, TAU);
      g.fill();
    });
  };

  /** Castle silhouette with towers, crenellations and lit windows. */
  K.castle = function (g, x, baseY, s, color, windows, seed) {
    g.fillStyle = color;
    var towers = [
      [-120, 220, 46],
      [-40, 160, 70],
      [60, 260, 52],
      [150, 190, 40]
    ];
    for (var i = 0; i < towers.length; i++) {
      var tx = x + towers[i][0] * s,
        th = towers[i][1] * s,
        tw = towers[i][2] * s;
      g.fillRect(tx - tw / 2, baseY - th, tw, th);
      for (var c = 0; c < 4; c++) g.fillRect(tx - tw / 2 + c * (tw / 3.5), baseY - th - 10 * s, tw / 7, 10 * s);
      if (i % 2 === 0) {
        g.beginPath();
        g.moveTo(tx - tw / 2 - 6 * s, baseY - th);
        g.lineTo(tx, baseY - th - 60 * s);
        g.lineTo(tx + tw / 2 + 6 * s, baseY - th);
        g.closePath();
        g.fill();
        // pennant
        g.fillRect(tx - 1, baseY - th - 84 * s, 2, 26 * s);
        g.beginPath();
        g.moveTo(tx + 1, baseY - th - 84 * s);
        g.lineTo(tx + 20 * s, baseY - th - 78 * s);
        g.lineTo(tx + 1, baseY - th - 72 * s);
        g.closePath();
        g.fill();
      }
    }
    g.fillRect(x - 150 * s, baseY - 100 * s, 330 * s, 100 * s + 60);
    if (windows) {
      var rr = rng(seed || x * 0.0013 + 0.17);
      for (var w = 0; w < 14; w++) {
        var t = towers[Math.floor(rr() * towers.length)];
        var wx = x + t[0] * s + (rr() - 0.5) * t[2] * 0.5 * s,
          wy = baseY - rr() * (t[1] - 30) * s - 20 * s;
        g.fillStyle = rgba(windows, 0.25);
        g.beginPath();
        g.arc(wx, wy - 1 * s, 9 * s, 0, TAU);
        g.fill();
        g.fillStyle = windows;
        K.roundRect(g, wx - 3 * s, wy - 6 * s, 6 * s, 10 * s, 3 * s);
        g.fill();
      }
      g.fillStyle = color;
    }
  };

  /** Grass blades along y = AGY (in front of the ground band edge). */
  K.blades = function (g, rr, y, colors, count, height) {
    g.lineCap = 'round';
    for (var i = 0; i < count; i++) {
      var x = K.X0 + rr() * (K.X1 - K.X0);
      var h = height * (0.5 + rr() * 0.8);
      var lean = (rr() - 0.5) * 8;
      g.strokeStyle = colors[(rr() * colors.length) | 0];
      g.lineWidth = 1.6 + rr() * 1.6;
      g.beginPath();
      g.moveTo(x, y + 3);
      g.quadraticCurveTo(x + lean * 0.3, y - h * 0.5, x + lean, y - h);
      g.stroke();
    }
  };

  K.flowers = function (g, rr, y, count, colors) {
    for (var i = 0; i < count; i++) {
      var x = K.X0 + rr() * (K.X1 - K.X0);
      var h = 8 + rr() * 10;
      g.strokeStyle = '#3d8f32';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y + 2);
      g.lineTo(x + 1, y - h);
      g.stroke();
      var c = colors[(rr() * colors.length) | 0];
      for (var p = 0; p < 5; p++) {
        var a = (p / 5) * TAU;
        g.fillStyle = c;
        g.beginPath();
        g.arc(x + 1 + Math.cos(a) * 2.6, y - h + Math.sin(a) * 2.6, 2.2, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#ffd23a';
      g.beginPath();
      g.arc(x + 1, y - h, 1.6, 0, TAU);
      g.fill();
    }
  };

  /** Scattered rocks/pebbles with a highlight. */
  K.rocks = function (g, rr, count, yMin, yMax, base) {
    for (var i = 0; i < count; i++) {
      var x = K.X0 + rr() * (K.X1 - K.X0),
        y = yMin + rr() * (yMax - yMin);
      var rx = 3 + rr() * 9,
        ry = rx * (0.45 + rr() * 0.3);
      K.ellipse(g, x, y, rx, ry);
      g.fillStyle = shade(base, -0.1 - rr() * 0.2);
      g.fill();
      K.ellipse(g, x - rx * 0.25, y - ry * 0.35, rx * 0.5, ry * 0.35);
      g.fillStyle = rgba('#ffffff', 0.18);
      g.fill();
    }
  };

  /**
   * Default ground: soil strata, pebbles and a shaped top band.
   * p: { top, topLight, topDark, soil, soilDark, edge: 'grass'|'sand'|'snow'|'rock', deco }
   */
  K.ground = function (g, rr, p) {
    var Y = K.AGY;
    g.fillStyle = K.linear(g, Y, K.AH + 40, [[0, p.soil], [1, p.soilDark]]);
    g.fillRect(K.X0, Y, K.X1 - K.X0, K.AH - Y + 60);
    // strata
    for (var s = 0; s < 3; s++) {
      var sy = Y + 40 + s * 22 + rr() * 6;
      g.beginPath();
      g.moveTo(K.X0, sy);
      for (var x = K.X0; x <= K.X1; x += 40) g.lineTo(x, sy + Math.sin(x * 0.01 + s * 2) * 4);
      g.lineWidth = 3;
      g.strokeStyle = rgba(p.soilDark, 0.35);
      g.stroke();
    }
    K.rocks(g, rr, 70, Y + 30, K.AH + 10, p.soil);
    // top band
    var edge = p.edge || 'grass';
    var bandH = edge === 'snow' ? 24 : 20;
    g.beginPath();
    g.moveTo(K.X0, Y - 3);
    g.lineTo(K.X1, Y - 3);
    g.lineTo(K.X1, Y + bandH - 6);
    for (var bx = K.X1; bx > K.X0; bx -= 18) {
      var dip = edge === 'sand' ? 4 : 10;
      g.quadraticCurveTo(bx - 9, Y + bandH + dip * (0.6 + rr() * 0.6), bx - 18, Y + bandH - 6);
    }
    g.closePath();
    g.fillStyle = K.linear(g, Y - 3, Y + bandH + 10, [[0, p.topLight], [0.3, p.top], [1, p.topDark]]);
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = rgba('#000000', 0.22);
    g.stroke();
    // light line on the very top edge
    g.beginPath();
    g.moveTo(K.X0, Y - 2);
    g.lineTo(K.X1, Y - 2);
    g.lineWidth = 2;
    g.strokeStyle = rgba('#ffffff', 0.35);
    g.stroke();
  };

  /** Regular cobblestones in the soil (castle courtyards, harbours). */
  K.cobbles = function (g, rr, color, line) {
    for (var row = 0; row < 5; row++) {
      for (var cx = K.X0 + (row % 2) * 30; cx < K.X1; cx += 60) {
        var y = K.AGY + 26 + row * 20;
        K.roundRect(g, cx + 3, y, 54, 17, 6);
        g.fillStyle = shade(color, (rr() - 0.5) * 0.18);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = line;
        g.stroke();
        g.fillStyle = rgba('#ffffff', 0.08);
        g.fillRect(cx + 8, y + 3, 40, 3);
      }
    }
  };

  // ---------------------------------------------------------------------
  // Registry
  // ---------------------------------------------------------------------

  var Themes = { list: {}, order: [], kit: K };

  var DEFAULTS = {
    name: 'Untitled',
    sky: [[0, '#3fa9f0'], [1, '#eafaff']],
    dusk: { color: '#ffb35c', amount: 0.5, sunDrop: 50, horizon: true },
    sun: { x: 1330, y: 135, r: 56, color: '#fff7b8', glow: 'rgba(255,243,170,0.55)' },
    stars: 0,
    cloud: { top: '#ffffff', bottom: '#d5ebfa', shade: '#b9d6ee', rim: 'rgba(255,255,255,0.9)', alpha: 0.95 },
    ground: { top: '#63c24d', topLight: '#9be47a', topDark: '#3f9b34', soil: '#a46d40', soilDark: '#6a4224', edge: 'grass' },
    ambient: null,
    vignette: 'rgba(10,30,60,0.25)',
    blocks: {},
    music: null
  };

  Themes.register = function (def) {
    if (!def || !def.id) throw new Error('theme needs an id');
    var th = {};
    for (var k in DEFAULTS) th[k] = DEFAULTS[k];
    for (var j in def) th[j] = def[j];
    if (!this.list[def.id]) this.order.push(def.id);
    this.list[def.id] = th;
    return th;
  };

  Themes.get = function (id) {
    return this.list[id] || this.list.meadow || this.list[this.order[0]];
  };

  Themes.has = function (id) {
    return !!this.list[id];
  };

  G.Themes = Themes;
})((window.Game = window.Game || {}));

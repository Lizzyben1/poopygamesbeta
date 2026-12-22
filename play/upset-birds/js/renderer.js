/*
 * renderer.js — composes the scene on one canvas.
 *
 *  - Sizes the canvas to the viewport with devicePixelRatio for sharp output.
 *  - Fits the 1280x720 world inside the safe area (letterboxed, dark surround).
 *  - Pre-renders the sky and landscape per theme into offscreen canvases;
 *    clouds drift on separate parallax layers on top of the sky.
 *  - Interpolates physics bodies between fixed steps (alpha), so motion is
 *    smooth on 60/90/120/144/240 Hz displays.
 */
(function (G) {
  'use strict';

  var C = G.Config;
  var SP = G.Sprites;
  var W = C.WORLD_W,
    H = C.WORLD_H,
    GY = C.GROUND_Y;
  var TAU = Math.PI * 2;
  // Background art is authored in a 1600x900 design space and scaled to the world.
  var AW = 1600,
    AH = 900,
    AGY = 800,
    ART = W / AW;
  var FONT = '"Arial Rounded MT Bold", "Nunito", "Varela Round", ui-rounded, "Trebuchet MS", system-ui, sans-serif';

  // Quality tiers; the game steps down automatically on slow devices.
  var NO_SHAKE = { x: 0, y: 0 };
  var QUALITY = [
    { dpr: 3, particles: 700, ambient: true },
    { dpr: 2, particles: 400, ambient: true },
    { dpr: 1.5, particles: 220, ambient: false }
  ];

  var R = {
    quality: 0,
    canvas: null,
    ctx: null,
    dpr: 1,
    cssW: 0,
    cssH: 0,
    view: { x: 0, y: 0, w: W, h: H, scale: 1 },
    ds: 1, // device pixels per world unit
    theme: null,
    sky: null,
    land: null,
    clouds: [],
    ambient: [],
    time: 0,
    cam: { zoom: 1, x: 0, y: 0 },
    snap: null,
    stats: { frames: 0, lastRenderMs: 0 },
    FONT: FONT
  };

  // ---------------------------------------------------------------------
  // Setup & sizing
  // ---------------------------------------------------------------------

  R.init = function (canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.probe = document.getElementById('safe-probe');
    this.resize();
  };

  R.measureInsets = function () {
    var p = this.probe;
    if (!p || !window.getComputedStyle) return { t: 0, r: 0, b: 0, l: 0 };
    var cs = window.getComputedStyle(p);
    return {
      t: parseFloat(cs.paddingTop) || 0,
      r: parseFloat(cs.paddingRight) || 0,
      b: parseFloat(cs.paddingBottom) || 0,
      l: parseFloat(cs.paddingLeft) || 0
    };
  };

  R.resize = function () {
    var cssW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    var cssH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    var dpr = Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].dpr);
    var maxPixels = 9.5e6; // keep huge 5K/8K screens fast
    if (cssW * cssH * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (cssW * cssH));
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    this._surKey = null; // resizing clears the canvas, letterbox included
    this._corners = null;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';

    var ins = this.measureInsets();
    this.insets = ins;
    var aw = Math.max(50, cssW - ins.l - ins.r),
      ah = Math.max(50, cssH - ins.t - ins.b);
    var portrait = cssH > cssW;
    // In portrait, reserve room for the HUD above the world when there is space.
    var hudRoom = portrait ? Math.min(64, Math.max(0, ah - (aw * H) / W) / 2) : 0;
    var scale = Math.min(aw / W, (ah - hudRoom * 2 > 0 ? ah : ah) / H);
    var vw = W * scale,
      vh = H * scale;
    var vx = ins.l + (aw - vw) / 2,
      vy = ins.t + (ah - vh) / 2;
    // snap to whole device pixels so the frame edge stays crisp
    vx = Math.round(vx * dpr) / dpr;
    vy = Math.round(vy * dpr) / dpr;
    this.view = { x: vx, y: vy, w: vw, h: vh, scale: scale };
    this.ds = scale * dpr;
    var root = document.documentElement.style;
    root.setProperty('--frame-x', vx + 'px');
    root.setProperty('--frame-y', vy + 'px');
    root.setProperty('--frame-w', vw + 'px');
    root.setProperty('--frame-h', vh + 'px');
    root.setProperty('--frame-scale', String(scale));
    root.setProperty('--frame-bottom-gap', cssH - vy + 'px');
    // UI scale: grows a little on big screens so the HUD/panels stay proportional
    var uiK = Math.max(1, Math.min(1.6, 1 + (vh - 720) / 900));
    root.setProperty('--ui-k', uiK.toFixed(3));
    this.back = null;
    this.land = null;
    this._cloudArt = null;
    this.ctx.imageSmoothingEnabled = true;
  };

  /** Step down one quality tier. Returns false when already at the lowest. */
  R.lowerQuality = function () {
    if (this.quality >= QUALITY.length - 1) return false;
    this.quality++;
    var q = QUALITY[this.quality];
    G.Effects.maxParticles = q.particles;
    if (G.Effects.particles.length > q.particles) G.Effects.particles.length = q.particles;
    this.resize();
    return true;
  };

  function mixHex(a, b, k) {
    var x = parseInt(a.slice(1), 16),
      y = parseInt(b.slice(1), 16);
    var r = Math.round(((x >> 16) & 255) * (1 - k) + ((y >> 16) & 255) * k),
      g = Math.round(((x >> 8) & 255) * (1 - k) + ((y >> 8) & 255) * k),
      bl = Math.round((x & 255) * (1 - k) + (y & 255) * k);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  /** Theme with its sky shifted towards dusk by `t` (0 = morning, 1 = evening). */
  function themeAt(base, t) {
    t = Math.max(0, Math.min(1, t || 0));
    var th = {};
    for (var k in base) th[k] = base[k];
    var d = base.dusk;
    th.sky = base.sky.map(function (st) {
      // warm tints gather at the horizon; dark tints dim the whole sky
      var w = d.horizon ? 0.12 + 0.88 * Math.pow(st[0], 1.4) : 1;
      return [st[0], mixHex(st[1], d.color, t * d.amount * w)];
    });
    th.sun = {};
    for (var j in base.sun) th.sun[j] = base.sun[j];
    th.sun.y = base.sun.y + t * d.sunDrop;
    th.key = base.id + '@' + t.toFixed(2);
    return th;
  }

  /** Select a theme; `time` (0..1) gives each level its own sky (time of day). */
  R.setTheme = function (id, time) {
    var base = G.Themes.get(id);
    var key = base.id + '@' + Math.max(0, Math.min(1, time || 0)).toFixed(2);
    if (this.theme && this.theme.key === key && this.back) return;
    var th = themeAt(base, time);
    var sameBase = this.theme && this.theme.id === th.id;
    this.theme = th;
    this.back = null;
    this.land = null;
    this.near = null;
    this._cloudArt = null;
    if (!sameBase) {
      this._initAmbient();
      this._initClouds();
    }
  };

  /** Convert a client (CSS px) point to world units (ignores screen shake). */
  R.toWorld = function (cx, cy) {
    var v = this.view,
      z = this.cam.zoom;
    return {
      x: (cx - v.x) / (v.scale * z) + this.cam.x,
      y: (cy - v.y) / (v.scale * z) + this.cam.y
    };
  };

  R.cssPerWorld = function () {
    return this.view.scale;
  };

  // ---------------------------------------------------------------------
  // Background caches
  // ---------------------------------------------------------------------

  var OV = 30; // overscan (world units) so screen shake never reveals an edge

  function layerCanvas(ds) {
    var c = SP.makeCanvas((W + OV * 2) * ds, (H + OV * 2) * ds);
    var g = c.getContext('2d');
    g.setTransform(ds * ART, 0, 0, ds * ART, OV * ds, OV * ds);
    return { c: c, g: g };
  }

  /** Sky gradient, stars, sun or moon (plus the theme's own sky extras). */
  function paintSky(g, th, K) {
    g.fillStyle = K.linear(g, 0, K.AH, th.sky);
    g.fillRect(K.X0, -80, K.X1 - K.X0, K.AH + 160);
    var s = th.sun;
    if (th.stars) {
      var rr = K.rng(0.77);
      for (var i = 0; i < th.stars; i++) {
        var x = K.X0 + rr() * (K.X1 - K.X0),
          y = -40 + rr() * 640;
        var a = 0.25 + rr() * 0.75,
          r = 0.6 + rr() * 1.5;
        g.fillStyle = 'rgba(255,255,240,' + a.toFixed(2) + ')';
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
        if (r > 1.7) {
          g.strokeStyle = 'rgba(255,255,255,' + (a * 0.5).toFixed(2) + ')';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(x - r * 3, y);
          g.lineTo(x + r * 3, y);
          g.moveTo(x, y - r * 3);
          g.lineTo(x, y + r * 3);
          g.stroke();
        }
      }
    }
    if (th.paintSky) th.paintSky(g, K, th);
    // glow
    var gl = g.createRadialGradient(s.x, s.y, s.r * 0.4, s.x, s.y, s.r * 3.8);
    gl.addColorStop(0, s.glow);
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.fillRect(s.x - s.r * 4, s.y - s.r * 4, s.r * 8, s.r * 8);
    if (s.halo) {
      g.lineWidth = s.r * 0.12;
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.beginPath();
      g.arc(s.x, s.y, s.r * 2.2, 0, TAU);
      g.stroke();
      g.lineWidth = s.r * 0.05;
      g.strokeStyle = 'rgba(255,255,255,0.1)';
      g.beginPath();
      g.arc(s.x, s.y, s.r * 2.9, 0, TAU);
      g.stroke();
    }
    // disc
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, TAU);
    var dg = g.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.1, s.x, s.y, s.r);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.55, s.color);
    dg.addColorStop(1, K.shade(s.color.charAt(0) === '#' ? s.color : '#fff3a6', -0.06));
    g.fillStyle = dg;
    g.fill();
    if (s.moon) {
      var craters = [[-14, -10, 9], [12, 8, 12], [-6, 18, 6], [16, -16, 5], [-20, 10, 4]];
      for (var c = 0; c < craters.length; c++) {
        K.ellipse(g, s.x + craters[c][0], s.y + craters[c][1], craters[c][2], craters[c][2]);
        g.fillStyle = 'rgba(170,165,140,0.45)';
        g.fill();
        K.ellipse(g, s.x + craters[c][0] - 1.5, s.y + craters[c][1] - 1.5, craters[c][2] * 0.7, craters[c][2] * 0.7);
        g.fillStyle = 'rgba(255,255,240,0.25)';
        g.fill();
      }
      // terminator shading
      g.save();
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.clip();
      g.beginPath();
      g.arc(s.x + s.r * 0.55, s.y + s.r * 0.25, s.r * 1.05, 0, TAU);
      g.fillStyle = 'rgba(40,40,80,0.18)';
      g.fill();
      g.restore();
    }
  }

  R._buildCaches = function () {
    var th = this.theme;
    var ds = this.ds;
    var K = G.Themes.kit;
    // Sky and far scenery share one opaque layer (clouds float in front of it).
    var b = layerCanvas(ds);
    paintSky(b.g, th, K);
    b.g.setTransform(ds * ART, 0, 0, ds * ART, OV * ds, OV * ds);
    if (th.paintFar) th.paintFar(b.g, K, K.rng(0.137), th);
    this.back = b.c;
    var l = layerCanvas(ds);
    if (th.paintMid) th.paintMid(l.g, K, K.rng(0.271), th);
    if (th.paintGround) th.paintGround(l.g, K, K.rng(0.4242), th);
    else K.ground(l.g, K.rng(0.4242), th.ground);
    this.land = l.c;
    this.landTop = contentTop(l.c);
    var n = layerCanvas(ds);
    if (th.paintNear) th.paintNear(n.g, K, K.rng(0.613), th);
    // The vignette lives in the foreground layer so it frames everything.
    var nw = n.c.width,
      nh = n.c.height;
    n.g.setTransform(1, 0, 0, 1, 0, 0);
    var vg = n.g.createRadialGradient(nw / 2, nh / 2, Math.min(nw, nh) * 0.42, nw / 2, nh / 2, Math.max(nw, nh) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, th.vignette);
    n.g.fillStyle = vg;
    n.g.fillRect(0, 0, nw, nh);
    this.near = n.c;
    this._spriteCache.clear();
    this._spritePixels = 0;
    this._buildCloudArt();
  };

  /** First row (in layer pixels) with any visible pixel, so empty sky above hills is never blitted. */
  function contentTop(c) {
    // exact scan of every pixel (a downscaled probe misses thin details such
    // as windmill sails and branch tips); done once per cache build
    var g = c.getContext('2d');
    var h = Math.ceil(c.height * 0.75),
      w = c.width;
    var data;
    try {
      data = g.getImageData(0, 0, w, h).data;
    } catch (e) {
      return 0;
    }
    for (var y = 0; y < h; y++) {
      for (var i = y * w * 4 + 3, end = i + w * 4; i < end; i += 4) if (data[i] > 0) return Math.max(0, y - 2);
    }
    return 0;
  }

  /** Draw a cached layer with a parallax share of the screen shake. */
  R._drawLayer = function (ctx, canvas, cds, depth, shake, top) {
    var k = this._k;
    var sc = k / cds;
    var tx = this._ox - OV * k + shake.x * k * depth,
      ty = this._oy - OV * k + shake.y * k * depth;
    // At 1:1 scale snap to whole pixels: a straight copy is several times
    // cheaper than resampling a full-screen image every frame of a shake.
    if (sc === 1) {
      tx = Math.round(tx);
      ty = Math.round(ty);
    }
    ctx.setTransform(sc, 0, 0, sc, tx, ty);
    if (top > 0) ctx.drawImage(canvas, 0, top, canvas.width, canvas.height - top, 0, top, canvas.width, canvas.height - top);
    else ctx.drawImage(canvas, 0, 0);
  };

  // ---------------------------------------------------------------------
  // Clouds & ambient life
  // ---------------------------------------------------------------------

  R._initClouds = function () {
    var rr = SP.rng(0.913);
    this.clouds = [];
    // three parallax layers: far (small, slow) .. near (big, faster)
    var layers = [
      { n: 4, scale: 0.45, speed: 4, yMin: 60, yMax: 210, alpha: 0.7 },
      { n: 3, scale: 0.7, speed: 9, yMin: 50, yMax: 240, alpha: 0.85 },
      { n: 2, scale: 1.0, speed: 15, yMin: 30, yMax: 180, alpha: 1 }
    ];
    for (var l = 0; l < layers.length; l++) {
      var L = layers[l];
      for (var i = 0; i < L.n; i++) {
        this.clouds.push({
          layer: l,
          x: rr() * (W + 400) - 200,
          y: L.yMin + rr() * (L.yMax - L.yMin),
          scale: L.scale * (0.8 + rr() * 0.4),
          speed: L.speed * (0.8 + rr() * 0.4),
          alpha: L.alpha,
          shape: Math.floor(rr() * 3)
        });
      }
    }
  };

  // Cloud shapes: overlapping lobes; the lower row gives every cloud a soft, round base.
  var CLOUD_SHAPES = [
    [[-46, 8, 22], [-18, 10, 26], [16, 10, 27], [50, 8, 23], [78, 10, 16], [-26, -12, 28], [12, -24, 36], [48, -10, 27]],
    [[-36, 8, 20], [-8, 10, 24], [24, 9, 22], [48, 9, 16], [-14, -14, 26], [20, -18, 28]],
    [[-26, 8, 17], [0, 9, 20], [26, 8, 16], [-6, -10, 21], [16, -6, 17]]
  ];

  R._buildCloudArt = function () {
    var pal = this.theme.cloud;
    var ds = this.ds;
    var K = G.Themes.kit;
    this._cloudArt = CLOUD_SHAPES.map(function (lobes) {
      var minX = 1e9,
        maxX = -1e9,
        minY = 1e9,
        maxY = -1e9;
      lobes.forEach(function (b) {
        minX = Math.min(minX, b[0] - b[2]);
        maxX = Math.max(maxX, b[0] + b[2]);
        minY = Math.min(minY, b[1] - b[2]);
        maxY = Math.max(maxY, b[1] + b[2]);
      });
      var pad = 8;
      var kk = ds * 1.25; // cached a little larger than base size (near clouds scale up)
      var cw = (maxX - minX + pad * 2) * kk,
        ch = (maxY - minY + pad * 2) * kk;
      var c = SP.makeCanvas(cw, ch);
      var g = c.getContext('2d');
      g.setTransform(kk, 0, 0, kk, (-minX + pad) * kk, (-minY + pad) * kk);
      var path = function (dy, grow) {
        g.beginPath();
        lobes.forEach(function (b) {
          g.moveTo(b[0] + b[2] + grow, b[1] + dy);
          g.arc(b[0], b[1] + dy, b[2] + grow, 0, TAU);
        });
      };
      // soft shadow under the cloud
      path(5, 0);
      g.fillStyle = K.rgba(pal.shade || pal.bottom, 0.35);
      g.fill();
      // body
      path(0, 0);
      g.fillStyle = K.linear(g, minY, maxY, [[0, pal.top], [0.5, pal.top], [1, pal.bottom]]);
      g.fill();
      // shaded underside
      g.save();
      path(0, 0);
      g.clip();
      var cx = (minX + maxX) / 2;
      var ug = g.createRadialGradient(cx, maxY + 10, 4, cx, maxY + 10, (maxX - minX) * 0.6);
      ug.addColorStop(0, K.rgba(pal.shade || pal.bottom, 0.55));
      ug.addColorStop(1, K.rgba(pal.shade || pal.bottom, 0));
      g.fillStyle = ug;
      g.fillRect(minX - 10, minY - 10, maxX - minX + 20, maxY - minY + 20);
      g.restore();
      // rim light on the upper lobes
      g.lineCap = 'round';
      lobes.forEach(function (b) {
        if (b[1] > 0) return;
        g.beginPath();
        g.arc(b[0], b[1], b[2] - 3, Math.PI * 1.08, Math.PI * 1.62);
        g.lineWidth = 3;
        g.strokeStyle = pal.rim || 'rgba(255,255,255,0.9)';
        g.stroke();
      });
      return { c: c, w: cw / ds, h: ch / ds, ox: (-minX + pad), oy: (-minY + pad) };
    });
  };

  R._initAmbient = function () {
    var kind = this.theme.ambient;
    this.ambient = [];
    var COUNTS = { snow: 70, fireflies: 18, dust: 26, butterflies: 4, gulls: 3, leaves: 16, rain: 110, embers: 40, sparkles: 34, pollen: 28 };
    var n = COUNTS[kind] || 0;
    for (var i = 0; i < n; i++) {
      this.ambient.push({
        x: Math.random() * W,
        y:
          kind === 'gulls'
            ? 90 + Math.random() * 160
            : kind === 'butterflies'
            ? GY - 140 + Math.random() * 110
            : kind === 'fireflies' || kind === 'pollen'
            ? GY - 340 + Math.random() * 300
            : Math.random() * H,
        s: 0.5 + Math.random(),
        p: Math.random() * 10,
        v: 0.5 + Math.random(),
        c: (Math.random() * 3) | 0
      });
    }
    this._lightning = 0;
    this._nextBolt = 4 + Math.random() * 6;
  };

  /** Draw (and drift) the clouds of layers [l0, l1]. */
  R._drawClouds = function (ctx, dt, shake, l0, l1) {
    var art = this._cloudArt;
    var th = this.theme.cloud;
    for (var i = 0; i < this.clouds.length; i++) {
      var c = this.clouds[i];
      if (c.layer < l0 || c.layer > l1) continue;
      c.x += c.speed * dt;
      var a = art[c.shape];
      var w = (a.w / 1.25) * c.scale;
      if (c.x > W + 80) c.x = -w - 80;
      var depth = 0.15 + c.layer * 0.2;
      ctx.globalAlpha = c.alpha * th.alpha;
      ctx.drawImage(a.c, c.x + shake.x * depth, c.y + shake.y * depth, w, (a.h / 1.25) * c.scale);
    }
    ctx.globalAlpha = 1;
  };

  R._drawAmbient = function (ctx, dt, front) {
    var kind = this.theme.ambient;
    var t = this.time;
    var list = this.ambient;
    if (kind === 'snow' && front) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        f.y += (25 + f.v * 30) * dt;
        f.x += Math.sin(t * f.v + f.p) * 18 * dt - 6 * dt;
        if (f.y > H) {
          f.y = -5;
          f.x = Math.random() * W;
        }
        if (f.x < -5) f.x = W + 5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.2 + f.s * 1.6, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 'fireflies' && !front) {
      for (var j = 0; j < list.length; j++) {
        var ff = list[j];
        ff.x += Math.sin(t * 0.6 * ff.v + ff.p) * 14 * dt;
        ff.y += Math.cos(t * 0.5 * ff.v + ff.p * 2) * 10 * dt;
        if (ff.y < GY - 360 || ff.y > GY - 16) ff.y = GY - 340 + Math.random() * 300;
        var glow = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 * ff.v + ff.p));
        ctx.fillStyle = 'rgba(220,255,120,' + (0.18 * glow).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(ff.x, ff.y, 9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(240,255,170,' + (0.9 * glow).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(ff.x, ff.y, 2.2, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 'dust' && front) {
      ctx.fillStyle = 'rgba(255,240,210,0.45)';
      for (var d = 0; d < list.length; d++) {
        var m = list[d];
        m.x += (30 + m.v * 40) * dt;
        m.y += Math.sin(t + m.p) * 8 * dt;
        if (m.x > W + 5) {
          m.x = -5;
          m.y = GY - 380 + Math.random() * 360;
        }
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1 + m.s, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 'butterflies' && !front) {
      for (var b = 0; b < list.length; b++) {
        var bf = list[b];
        bf.x += (Math.sin(t * 0.3 + bf.p) * 30 + 10) * dt;
        bf.y = GY - 110 + Math.sin(t * 0.8 + bf.p) * 45 + bf.s * 30;
        if (bf.x > W + 10) bf.x = -10;
        var flap = Math.abs(Math.sin(t * 14 + bf.p));
        ctx.fillStyle = b % 2 ? '#ffd23f' : '#ff8fb1';
        ctx.save();
        ctx.translate(bf.x, bf.y);
        SP.ellipse(ctx, -4, 0, 5 * flap + 1, 6);
        ctx.fill();
        SP.ellipse(ctx, 4, 0, 5 * flap + 1, 6);
        ctx.fill();
        ctx.restore();
      }
    } else if (kind === 'leaves' && front) {
      var LEAF = ['#e8792f', '#d9472b', '#f2b531'];
      for (var lv = 0; lv < list.length; lv++) {
        var le = list[lv];
        le.y += (22 + le.v * 22) * dt;
        le.x += (Math.sin(t * 1.3 * le.v + le.p) * 40 - 12) * dt;
        if (le.y > GY + 30) {
          le.y = -10;
          le.x = Math.random() * (W + 100);
        }
        ctx.save();
        ctx.translate(le.x, le.y);
        ctx.rotate(t * le.v * 2 + le.p);
        ctx.scale(1, Math.sin(t * 3 * le.v + le.p));
        ctx.fillStyle = LEAF[le.c];
        SP.ellipse(ctx, 0, 0, 6 * le.s + 2, 3 * le.s + 1);
        ctx.fill();
        ctx.restore();
      }
    } else if (kind === 'rain' && front) {
      ctx.strokeStyle = 'rgba(200,220,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var r = 0; r < list.length; r++) {
        var rd = list[r];
        rd.y += (520 + rd.v * 260) * dt;
        rd.x -= (120 + rd.v * 40) * dt;
        if (rd.y > GY + 20) {
          rd.y = -20 - Math.random() * 100;
          rd.x = Math.random() * (W + 200);
        }
        ctx.moveTo(rd.x, rd.y);
        ctx.lineTo(rd.x + 6, rd.y - 18 * rd.s);
      }
      ctx.stroke();
      // lightning
      this._nextBolt -= dt;
      if (this._nextBolt <= 0) {
        this._lightning = 1;
        this._nextBolt = 6 + Math.random() * 9;
      }
    } else if (kind === 'embers' && front) {
      for (var e = 0; e < list.length; e++) {
        var em = list[e];
        em.y -= (30 + em.v * 40) * dt;
        em.x += Math.sin(t * em.v + em.p) * 20 * dt;
        if (em.y < -10) {
          em.y = GY + 10;
          em.x = Math.random() * W;
        }
        var fl = 0.5 + 0.5 * Math.sin(t * 6 * em.v + em.p);
        ctx.fillStyle = 'rgba(255,' + (120 + ((fl * 80) | 0)) + ',40,' + (0.35 + fl * 0.5).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(em.x, em.y, 1 + em.s * 1.3, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 'sparkles' && !front) {
      for (var sp = 0; sp < list.length; sp++) {
        var sk = list[sp];
        sk.x += (6 + sk.v * 6) * dt;
        if (sk.x > W + 10) sk.x = -10;
        var tw = Math.max(0, Math.sin(t * 2.2 * sk.v + sk.p));
        if (tw < 0.05) continue;
        var sz = 2 + sk.s * 3 * tw;
        ctx.fillStyle = 'rgba(255,250,220,' + (0.8 * tw).toFixed(2) + ')';
        ctx.beginPath();
        ctx.moveTo(sk.x, sk.y * 0.75 - sz);
        ctx.quadraticCurveTo(sk.x, sk.y * 0.75, sk.x + sz, sk.y * 0.75);
        ctx.quadraticCurveTo(sk.x, sk.y * 0.75, sk.x, sk.y * 0.75 + sz);
        ctx.quadraticCurveTo(sk.x, sk.y * 0.75, sk.x - sz, sk.y * 0.75);
        ctx.quadraticCurveTo(sk.x, sk.y * 0.75, sk.x, sk.y * 0.75 - sz);
        ctx.fill();
      }
    } else if (kind === 'pollen' && !front) {
      // drifting seeds and pollen, catching the light
      for (var pI = 0; pI < list.length; pI++) {
        var po = list[pI];
        po.y -= (6 + po.v * 8) * dt;
        po.x += (Math.sin(t * 0.7 * po.v + po.p) * 16 + 8) * dt;
        if (po.y < GY - 420 || po.x > W + 10) {
          po.y = GY - 20 - Math.random() * 120;
          po.x = Math.random() * W;
        }
        var pg = 0.5 + 0.5 * Math.sin(t * 1.6 * po.v + po.p);
        ctx.fillStyle = 'rgba(255,250,190,' + (0.16 * pg).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(po.x, po.y, 5 + po.s * 2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,225,' + (0.5 + 0.4 * pg).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(po.x, po.y, 1.1 + po.s * 0.7, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 'gulls' && !front) {
      ctx.strokeStyle = 'rgba(60,30,60,0.75)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (var gI = 0; gI < list.length; gI++) {
        var gu = list[gI];
        gu.x += (20 + gu.v * 18) * dt;
        if (gu.x > W + 30) gu.x = -30;
        var wy = Math.sin(t * 3 * gu.v + gu.p) * 5;
        ctx.beginPath();
        ctx.moveTo(gu.x - 14, gu.y - wy);
        ctx.quadraticCurveTo(gu.x - 6, gu.y - 6, gu.x, gu.y);
        ctx.quadraticCurveTo(gu.x + 6, gu.y - 6, gu.x + 14, gu.y - wy);
        ctx.stroke();
      }
    }
  };

  // ---------------------------------------------------------------------
  // Frame
  // ---------------------------------------------------------------------

  /**
   * Render one frame.
   * @param {Session|null} session  active level (null for menu backdrop)
   * @param {number} alpha  interpolation factor between the last two physics steps
   * @param {number} dt  real seconds since last frame
   * @param {object} [opts] { menu: true } draws the decorative menu scene
   */
  R.render = function (session, alpha, dt, opts) {
    var t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    opts = opts || {};
    this.time += dt;
    this._dt = dt;
    var ctx = this.ctx;
    var v = this.view,
      dpr = this.dpr;
    if (!this.theme) this.setTheme('meadow');
    if (!this.back || !this.land || !this.near) this._buildCaches();

    // surround
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    var hasMargin = v.x > 6 || v.y > 6;
    // whole device pixels, so the frame's straight edges have no soft fringe
    var fx = Math.round(v.x * dpr),
      fy = Math.round(v.y * dpr),
      fw = Math.round((v.x + v.w) * dpr) - fx,
      fh = Math.round((v.y + v.h) * dpr) - fy;
    var rad = hasMargin ? 14 * dpr : 0;
    if (!hasMargin) {
      // a sliver of a few pixels is covered by the layers' overscan
      fx = fy = 0;
      fw = this.canvas.width;
      fh = this.canvas.height;
    }
    // The letterbox never changes between frames (the world is clipped to its
    // frame), so the glow and the blurred frame shadow are drawn only when the
    // size or theme changes. Without a letterbox the opaque sky covers every pixel.
    if (hasMargin) this._drawSurround(ctx, fx, fy, fw, fh, rad);
    else this._surKey = null;

    var FX = G.Effects;
    var shake = dt > 0 ? FX.shakeOffset(this.time) : NO_SHAKE;
    this._updateCamera(dt, session);
    var cam = this.cam;
    var k = this.ds * cam.zoom;
    var ox = v.x * dpr - cam.x * k,
      oy = v.y * dpr - cam.y * k;

    // world frame: a pixel-aligned clip; rounded corners are laid over it
    // afterwards (see _drawSurround), so their anti-aliasing never builds up
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();

    this._k = k;
    this._ox = ox;
    this._oy = oy;
    var self = this;
    var setWorld = function (depth) {
      self._wx = ox + shake.x * k * depth;
      self._wy = oy + shake.y * k * depth;
      ctx.setTransform(k, 0, 0, k, self._wx, self._wy);
    };

    // sky, sun and distant clouds
    this._drawLayer(ctx, this.back, this.ds, 0.1, shake);
    setWorld(0.15);
    this._drawSunFx(ctx);
    this._drawClouds(ctx, dt, shake, 0, 1);
    setWorld(0.3);
    this._drawClouds(ctx, dt, shake, 2, 2);
    // hills and ground
    // (the ground shakes with the bodies resting on it)
    this._drawLayer(ctx, this.land, this.ds, 1, shake, this.landTop);

    setWorld(1);
    this._drawAmbientWrap(ctx, dt, false);
    if (opts.menu) this._drawMenuScene(ctx);
    if (session) this._drawSession(ctx, session, alpha);
    this._drawParticles(ctx);
    // foreground decoration + vignette, in front of the action
    this._drawLayer(ctx, this.near, this.ds, 1.1, shake);
    setWorld(1);
    this._drawPopups(ctx);
    this._drawAmbientWrap(ctx, dt, true);

    // overlays in screen space
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (FX.slow) {
      var sl = 1 - FX.timeScale;
      ctx.fillStyle = 'rgba(20,10,40,' + (0.28 * sl).toFixed(3) + ')';
      ctx.fillRect(fx, fy, fw, fh);
    }
    if (this._lightning > 0.01) {
      // one soft pulse (no strobing; skipped entirely for reduced motion)
      if (!FX.reducedMotion) {
        ctx.fillStyle = 'rgba(230,240,255,' + (0.22 * this._lightning).toFixed(3) + ')';
        ctx.fillRect(fx, fy, fw, fh);
      }
      this._lightning = Math.max(0, this._lightning - dt * 2.5);
    }
    if (FX.flash > 0.01) {
      ctx.fillStyle = 'rgba(' + FX.flashColor + ',' + (FX.flash * 0.7).toFixed(3) + ')';
      ctx.fillRect(fx, fy, fw, fh);
    }
    ctx.restore();
    if (hasMargin && this._corners) {
      for (var ci = 0; ci < this._corners.length; ci++) ctx.drawImage(this._corners[ci].c, this._corners[ci].x, this._corners[ci].y);
    }
    this.stats.frames++;
    if (t0) this.stats.lastRenderMs = performance.now() - t0;
  };

  /** Soft glow in the letterbox area, tinted by the current theme's sky. */
  R._drawSurround = function (ctx, fx, fy, fw, fh, rad) {
    var key = [this.canvas.width, this.canvas.height, fx, fy, fw, fh, this.theme.key].join(',');
    if (this._surKey === key) return;
    this._surKey = key;
    var v = this.view,
      d = this.dpr;
    ctx.fillStyle = '#0a0c16';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    var cx = (v.x + v.w / 2) * d,
      cy = (v.y + v.h / 2) * d;
    var g = ctx.createRadialGradient(cx, cy, Math.min(v.w, v.h) * 0.4 * d, cx, cy, Math.max(this.cssW, this.cssH) * 0.75 * d);
    g.addColorStop(0, this.theme.sky[1][1]);
    g.addColorStop(1, 'rgba(10,12,22,0)');
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 30 * d;
    ctx.fillStyle = '#000';
    SP.roundRect(ctx, fx, fy, fw, fh, rad);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    // keep the four rounded corners (surround outside the arc, transparent
    // inside) to lay over every frame
    var s = Math.ceil(rad) + 2;
    var canvas = this.canvas;
    this._corners = [
      [fx, fy],
      [fx + fw - s, fy],
      [fx, fy + fh - s],
      [fx + fw - s, fy + fh - s]
    ].map(function (p) {
      var c = SP.makeCanvas(s, s),
        g = c.getContext('2d');
      g.drawImage(canvas, p[0], p[1], s, s, 0, 0, s, s);
      g.globalCompositeOperation = 'destination-out';
      g.translate(-p[0], -p[1]);
      SP.roundRect(g, fx, fy, fw, fh, rad);
      g.fill();
      return { c: c, x: p[0], y: p[1] };
    });
  };

  R._drawAmbientWrap = function (ctx, dt, front) {
    if (this.theme.ambient && QUALITY[this.quality].ambient) this._drawAmbient(ctx, dt, front);
  };

  R._drawSunFx = function (ctx) {
    var s = this.theme.sun;
    if (!s.rays) return;
    ctx.save();
    ctx.translate(s.x * ART, s.y * ART);
    ctx.scale(ART, ART);
    ctx.rotate(this.time * 0.05);
    ctx.fillStyle = 'rgba(255,250,200,0.18)';
    for (var i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath();
      ctx.moveTo(s.r * 1.1, -7);
      ctx.lineTo(s.r * 2.4, -16);
      ctx.lineTo(s.r * 2.4, 16);
      ctx.lineTo(s.r * 1.1, 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  R._updateCamera = function (dt, session) {
    var FX = G.Effects;
    var cam = this.cam;
    var targetZoom = 1,
      fxp = W / 2,
      fyp = H / 2;
    if (FX.slow && FX.focus && !FX.reducedMotion) {
      targetZoom = 1 + 0.14 * (1 - FX.timeScale) / 0.75;
      var fe = FX.focus.ent;
      if (fe && fe.body) {
        fxp = fe.body.position.x;
        fyp = fe.body.position.y;
      } else {
        fxp = FX.focus.x;
        fyp = FX.focus.y;
      }
    }
    var ease = Math.min(1, dt * 8);
    cam.zoom += (targetZoom - cam.zoom) * ease;
    if (Math.abs(cam.zoom - 1) < 0.001 && targetZoom === 1) cam.zoom = 1;
    var vw = W / cam.zoom,
      vh = H / cam.zoom;
    var tx = Math.max(0, Math.min(W - vw, fxp - vw / 2)),
      ty = Math.max(0, Math.min(H - vh, fyp - vh / 2));
    if (cam.zoom === 1) {
      tx = 0;
      ty = 0;
    }
    cam.x += (tx - cam.x) * ease;
    cam.y += (ty - cam.y) * ease;
    cam.x = Math.max(0, Math.min(W - vw, cam.x));
    cam.y = Math.max(0, Math.min(H - vh, cam.y));
  };

  // ---------------------------------------------------------------------
  // Session drawing
  // ---------------------------------------------------------------------

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  R._drawSession = function (ctx, s, alpha) {
    var P = G.Physics;
    var ents = P.entities;
    var th = this.theme;
    var S = C.SLING;
    var i, e;

    // previous shot trail
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (i = 0; i < s.trail.length; i++) {
      var tp = s.trail[i];
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tp.big ? 4.2 : 2.6, 0, TAU);
      ctx.fill();
    }

    // soft contact shadows on the ground (drawn under everything)
    this._drawShadows(ctx, alpha, s);

    // terrain first, then blocks
    for (var pass = 0; pass < 2; pass++) {
      for (i = 0; i < ents.length; i++) {
        e = ents[i];
        if (e.kind !== 'block' || !e.alive) continue;
        if ((e.mat === 'terrain') !== (pass === 0)) continue;
        this._drawBlock(ctx, e, alpha, th);
      }
    }

    // slingshot back arm + band
    var pouch = this._pouch(s);
    SP.drawSlingBack(ctx, S, GY);
    var slingType = s.sling ? s.sling.type : null;
    var slingR = slingType ? C.BIRDS[slingType].radius : 16;
    var hopping = s.sling && s.hopAt(alpha) < 1;
    if (!hopping) {
      SP.drawBand(ctx, S.backTipX, S.forkY + 12, pouch.x - slingR * 0.7 * pouch.dirX, pouch.y - slingR * 0.7 * pouch.dirY, 30, false);
    }

    // waiting birds on the ground
    this._drawWaitingBirds(ctx, s, alpha);

    // pigs
    var target = this._lookTarget(s);
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      if (e.kind === 'pig' && e.alive) this._drawPig(ctx, e, alpha, s, target);
    }

    // bird on the slingshot (or hopping to it)
    if (s.sling) this._drawSlingBird(ctx, s, pouch, alpha);

    // projectiles
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      if (!e.alive) continue;
      if (e.kind === 'bird') this._drawFlyingBird(ctx, e, alpha, s);
      else if (e.kind === 'egg') {
        ctx.save();
        ctx.translate(lerp(e.px, e.body.position.x, alpha), lerp(e.py, e.body.position.y, alpha));
        ctx.rotate(lerp(e.pa, e.body.angle, alpha));
        SP.drawEgg(ctx, e.r);
        ctx.restore();
      }
    }

    // markers for birds that fly above the top of the view
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      if (!e.alive || (e.kind !== 'bird' && e.kind !== 'egg')) continue;
      var by = lerp(e.py, e.body.position.y, alpha);
      if (by < this.cam.y - e.r) this._drawOffscreenMarker(ctx, e, this.cam.y - by, lerp(e.px, e.body.position.x, alpha));
    }

    // front band + arm
    if (!hopping) {
      if (s.sling && !hopping) SP.drawPouch(ctx, pouch.x, pouch.y, Math.atan2(pouch.dirY, pouch.dirX), slingR);
      SP.drawBand(ctx, S.frontTipX, S.forkY + 14, pouch.x - slingR * 0.7 * pouch.dirX, pouch.y - slingR * 0.7 * pouch.dirY, 30, true);
    }
    SP.drawSlingFront(ctx, S, GY);

    // trajectory preview
    if (s.aim) this._drawTrajectory(ctx, s);
  };

  function shadowSprite() {
    var c = SP.makeCanvas(128, 40);
    var g = c.getContext('2d');
    g.setTransform(1, 0, 0, 40 / 128, 0, 0);
    var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(10,8,20,0.55)');
    gr.addColorStop(0.55, 'rgba(10,8,20,0.28)');
    gr.addColorStop(1, 'rgba(10,8,20,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return c;
  }

  /** Ellipse shadow on the ground under a point; d = height above the ground. */
  R._shadow = function (ctx, x, width, d) {
    var spr = this._shadowSpr || (this._shadowSpr = shadowSprite());
    var k = 1 - Math.max(0, Math.min(1, d / 150));
    if (k <= 0) return;
    var sw = width * (1.25 + (1 - k) * 0.6) + 10,
      sh = Math.max(12, width * 0.26);
    ctx.globalAlpha = Math.min(1, 1.1 * k * k);
    ctx.drawImage(spr, x - sw / 2, GY - sh * 0.5, sw, sh);
    ctx.globalAlpha = 1;
  };

  R._drawShadows = function (ctx, alpha, s) {
    var ents = G.Physics.entities;
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (!e.alive || e.kind === 'ground' || e.mat === 'terrain') continue;
      var b = e.body;
      var bottom = b.bounds.max.y;
      var d = GY - bottom;
      if (d < -6 || d > 150) continue;
      this._shadow(ctx, lerp(e.px, b.position.x, alpha), b.bounds.max.x - b.bounds.min.x, Math.max(0, d));
    }
    // slingshot base
    this._shadow(ctx, C.SLING.x + 4, 46, 0);
  };

  /** Pouch position & launch direction (unit vector) for band drawing. */
  R._pouch = function (s) {
    var S = C.SLING;
    var px = S.pouchX,
      py = S.pouchY;
    var dirX = 1,
      dirY = 0;
    if (s.aim) {
      px += s.aim.x;
      py += s.aim.y;
      var l = Math.sqrt(s.aim.x * s.aim.x + s.aim.y * s.aim.y);
      if (l > 1) {
        dirX = -s.aim.x / l;
        dirY = -s.aim.y / l;
      }
    } else if (this.snap) {
      var t = this.time - this.snap.t0;
      if (t > 0.6) this.snap = null;
      else {
        var amp = Math.exp(-t * 7) * Math.cos(t * 34);
        px += this.snap.x * amp;
        py += this.snap.y * amp;
      }
    }
    return { x: px, y: py, dirX: dirX, dirY: dirY };
  };

  R.onLaunch = function (pull) {
    this.snap = { t0: this.time, x: -pull.x * 0.35, y: -pull.y * 0.35 };
  };

  R._lookTarget = function (s) {
    if (s.flight && s.flight.main && s.flight.main.alive) return s.flight.main.body.position;
    return { x: C.SLING.pouchX, y: C.SLING.pouchY };
  };

  R._drawBlock = function (ctx, e, alpha, th) {
    var b = e.body;
    var art = SP.blockCanvas(e, th, this.ds);
    var x = lerp(e.px, b.position.x, alpha),
      y = lerp(e.py, b.position.y, alpha),
      a = lerp(e.pa, b.angle, alpha);
    var ds = this.ds;
    ctx.save();
    ctx.translate(x, y);
    if (a) ctx.rotate(a);
    var offY = e.shape === 'tri' ? -e.h / 6 : 0;
    ctx.drawImage(art, -art.width / (2 * ds), offY - art.height / (2 * ds), art.width / ds, art.height / ds);
    ctx.restore();
  };

  // ---------------------------------------------------------------------
  // Character sprite cache: common poses are rendered once at device
  // resolution and reused, so a busy scene stays cheap at 120-240 Hz.
  // ---------------------------------------------------------------------
  R._spriteCache = new Map();
  R._spritePixels = 0;
  R._spriteScale = 0;

  R.cachedSprite = function (key, half, draw) {
    var ds = this.ds;
    if (this._spriteScale !== ds) {
      this._spriteCache.clear();
      this._spritePixels = 0;
      this._spriteScale = ds;
    }
    var cache = this._spriteCache;
    var hit = cache.get(key);
    if (hit) {
      // keep recently used poses at the back of the (insertion-ordered) map
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    var px = Math.max(2, Math.ceil(half * 2 * ds));
    // evict the least recently used poses only, never the whole set at once
    var it = cache.keys();
    while (this._spritePixels + px * px > 6e6 && cache.size) {
      var old = it.next().value;
      var oc = cache.get(old).c;
      this._spritePixels -= oc.width * oc.height;
      cache.delete(old);
    }
    var c = SP.makeCanvas(px, px);
    var g = c.getContext('2d');
    g.setTransform(ds, 0, 0, ds, px / 2, px / 2);
    draw(g);
    var out = { c: c, half: half };
    this._spriteCache.set(key, out);
    this._spritePixels += px * px;
    return out;
  };

  function drawSprite(ctx, spr) {
    ctx.drawImage(spr.c, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
  }

  var HP_BINS = [0.3, 0.42, 0.6, 0.72, 1];
  function hpBin(hp) {
    return hp >= 0.75 ? 4 : hp >= 0.7 ? 3 : hp >= 0.45 ? 2 : hp >= 0.4 ? 1 : 0;
  }

  /** Draw a bird at the current transform, cached unless its face is animating. */
  R.bird = function (ctx, type, o) {
    if (o.mood === 'dizzy') return SP.drawBird(ctx, type, o);
    var blink = Math.round((o.blink || 0) * 2) / 2;
    var squint = Math.round((o.squint || 0) * 10) / 10;
    var glow = Math.round((o.glow || 0) * 5) / 5;
    var squawk = o.squawk ? 1 : 0;
    var key = 'b|' + type + '|' + o.r + '|' + (o.mood || 'idle') + '|' + blink + '|' + squint + '|' + glow + '|' + squawk;
    var spr = this.cachedSprite(key, o.r * 1.6, function (g) {
      SP.drawBird(g, type, { r: o.r, mood: o.mood, blink: blink, squint: squint, glow: glow, lookX: 1, squawk: squawk ? 0.6 : 0 });
    });
    drawSprite(ctx, spr);
  };

  /** Draw a pig at the current transform (cached by expression, gaze and damage). */
  R.pig = function (ctx, type, r, o) {
    var mood = o.mood || 'idle';
    var blink = Math.round((o.blink || 0) * 2) / 2;
    var hit = Math.round((o.hit || 0) * 2) / 2;
    var hb = hpBin(o.hp == null ? 1 : o.hp);
    var ang = Math.atan2(o.lookY || 0, o.lookX || 0);
    var aq = Math.round((ang / TAU) * 16);
    var key = 'p|' + type + '|' + r + '|' + mood + '|' + blink + '|' + hit + '|' + hb + '|' + aq;
    var spr = this.cachedSprite(key, r * 1.5, function (g) {
      var a = (aq / 16) * TAU;
      SP.drawPig(g, type, r, { mood: mood, blink: blink, hit: hit, hp: HP_BINS[hb], lookX: Math.cos(a), lookY: Math.sin(a) });
    });
    drawSprite(ctx, spr);
  };

  function blinkAt(t, seed) {
    var cycle = 2.6 + seed * 3.1;
    var ph = (t + seed * 17) % cycle;
    return ph < 0.13 ? Math.sin((ph / 0.13) * Math.PI) : 0;
  }

  R._drawPig = function (ctx, e, alpha, s, target) {
    var b = e.body;
    var x = lerp(e.px, b.position.x, alpha),
      y = lerp(e.py, b.position.y, alpha),
      a = lerp(e.pa, b.angle, alpha);
    var mood = 'idle';
    if (e.dying > 0) mood = 'dizzy';
    else if (e.scared) mood = 'scared';
    else if (e.hp / e.maxHp < 0.55) mood = 'hurt';
    if (s.state === 'lost') mood = 'laugh';
    var dx = target.x - x,
      dy = target.y - y;
    var dl = Math.sqrt(dx * dx + dy * dy) || 1;
    var hit = e.hurtStep ? Math.max(0, 1 - (s.stepIndex - e.hurtStep) / 8) : 0;
    ctx.save();
    ctx.translate(x, y);
    // pigs stay mostly upright visually; full rotation once they tumble
    // gently understate small tilts, continuously reaching the true angle at 1 rad
    ctx.rotate(a * (0.6 + 0.4 * Math.min(1, Math.abs(a))));
    var wob = mood === 'laugh' ? Math.abs(Math.sin(this.time * 9)) * 0.06 : mood === 'scared' ? Math.sin(this.time * 40) * 0.02 : Math.sin(this.time * 2.2 + e.seed * 9) * 0.018;
    ctx.scale(1 + wob, 1 - wob);
    this.pig(ctx, e.type, e.r, {
      mood: mood,
      blink: mood === 'idle' || mood === 'hurt' ? blinkAt(this.time, e.seed) : 0,
      lookX: dx / dl,
      lookY: dy / dl,
      hp: Math.max(0, e.hp / e.maxHp),
      hit: hit
    });
    ctx.restore();
  };

  R._drawWaitingBirds = function (ctx, s, alpha) {
    var waiting = s.waitingTypes();
    var popped = s.bonusPopped;
    var bonusStart = s.sling ? 1 : 0; // the slingshot bird pops first
    // draw the back of the queue first so nearer birds overlap farther ones
    for (var k = waiting.length - 1; k >= 0; k--) {
      if (s.state === 'bonus' || s.state === 'won') {
        if (k + bonusStart < popped) continue;
      }
      var type = waiting[k];
      var pos = s.waitingSlot(k, type, alpha);
      var r = C.BIRDS[type].radius;
      var seed = (k * 0.37 + 0.1) % 1;
      var hopT = (this.time * 0.8 + seed * 5) % 3.2;
      var hop = hopT < 0.45 ? Math.sin((hopT / 0.45) * Math.PI) * 14 : 0;
      var squash = hopT < 0.08 ? 0.12 : hopT > 0.4 && hopT < 0.5 ? -0.1 : 0;
      this._shadow(ctx, pos.x, r * 2, hop);
      ctx.save();
      ctx.translate(pos.x, pos.y - hop + r * squash);
      ctx.scale(1 + squash, 1 - squash);
      this.bird(ctx, type, { r: r, blink: blinkAt(this.time, seed), mood: 'idle' });
      ctx.restore();
    }
  };

  R._drawSlingBird = function (ctx, s, pouch, alpha) {
    var type = s.sling.type;
    var r = C.BIRDS[type].radius;
    if ((s.state === 'bonus' || s.state === 'won') && s.bonusPopped > 0) return;
    var S = C.SLING;
    var t = s.hopAt(alpha);
    if (t < 1) {
      // hop from the front of the queue to the pouch
      var from = s.hopFrom(type);
      var e = t * t * (3 - 2 * t);
      var x = lerp(from.x, S.pouchX, e);
      var y = lerp(from.y, S.pouchY, e) - Math.sin(t * Math.PI) * 70;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * Math.PI) * -0.4);
      this.bird(ctx, type, { r: r, mood: 'idle' });
      ctx.restore();
      return;
    }
    var aiming = !!s.aim;
    var pull = aiming ? Math.min(1, Math.sqrt(s.aim.x * s.aim.x + s.aim.y * s.aim.y) / S.maxPull) : 0;
    var ang = aiming ? Math.atan2(pouch.dirY, pouch.dirX) : 0;
    var flip = aiming && pouch.dirX < 0;
    ctx.save();
    ctx.translate(pouch.x, pouch.y);
    if (flip) {
      ctx.scale(-1, 1);
      ang = Math.atan2(pouch.dirY, -pouch.dirX);
    }
    ctx.rotate(ang);
    // tension: squash against the pouch while pulled
    var sq = 0.13 * pull;
    ctx.scale(1 - sq, 1 + sq * 0.7);
    var breathe = aiming ? 0 : Math.sin(this.time * 3) * 0.02;
    ctx.scale(1 + breathe, 1 - breathe);
    this.bird(ctx, type, {
      r: r,
      mood: aiming ? 'aim' : 'idle',
      squint: pull,
      blink: aiming ? 0 : blinkAt(this.time, 0.42)
    });
    ctx.restore();
  };

  R._drawFlyingBird = function (ctx, e, alpha, s) {
    var b = e.body;
    var x = lerp(e.px, b.position.x, alpha),
      y = lerp(e.py, b.position.y, alpha);
    var vx = b.velocity.x,
      vy = b.velocity.y;
    var speed = Math.sqrt(vx * vx + vy * vy);
    var mood, ang, flip = false;
    if (!e.impacted || e.ghost) {
      mood = 'fly';
      flip = vx < -0.5;
      ang = Math.atan2(vy, flip ? -vx : vx);
    } else {
      ang = lerp(e.pa, b.angle, alpha);
      var since = s.stepIndex - (e.impactStep || 0);
      mood = since < 30 ? 'hit' : e.restCount > 10 ? 'dizzy' : 'hit';
    }
    // squash & stretch
    e.squash = Math.max(0, (e.squash || 0) - (this._dt || 0) * 4.8);
    var stretch = !e.impacted ? Math.min(0.22, speed * 0.011) : 0;
    var sq = e.squash || 0;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(ang);
    ctx.scale(1 + stretch - sq * 0.25, 1 - stretch * 0.6 + sq * 0.25);
    var glow = 0;
    if (e.type === 'black' && e.impacted && !e.exploded) {
      var fuse = (s.stepIndex - e.impactStep) / C.BIRDS.black.fuseSteps;
      glow = 0.5 + 0.5 * Math.sin(this.time * (10 + fuse * 30));
      glow *= Math.min(1, fuse * 1.5);
    }
    this.bird(ctx, e.type, { r: e.r, mood: mood, lookX: 1, glow: glow, t: this.time, squawk: e.boosted && !e.impacted ? 0.6 : 0 });
    ctx.restore();

    // "ability ready" ring
    var f = s.flight;
    if (f && f.main === e && !f.abilityUsed && !e.impacted && C.BIRDS[e.type].ability !== 'none') {
      var pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.35 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, e.r + 8 + pulse * 4, 0, TAU);
      ctx.stroke();
    }
  };

  R._drawOffscreenMarker = function (ctx, e, above, x) {
    var y = this.cam.y + 26;
    var k = Math.max(0.55, 1 - above / 1400);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(11, -10);
    ctx.lineTo(-11, -10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 8, 16, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(40,30,60,0.6)';
    ctx.stroke();
    if (e.kind === 'bird') {
      ctx.translate(0, 8);
      SP.drawBird(ctx, e.type, { r: 10, mood: 'fly', lookX: 1 });
    }
    ctx.restore();
  };

  R._drawTrajectory = function (ctx, s) {
    var aim = s.aim;
    var len = Math.sqrt(aim.x * aim.x + aim.y * aim.y);
    if (len < C.SLING.minPull) return;
    var L = s.launchFromPull(aim);
    var g = G.Physics.gravityPerStep();
    var x = L.x,
      y = L.y,
      vx = L.vx,
      vy = L.vy;
    var dots = 0;
    for (var i = 1; i <= 95; i++) {
      vy += g;
      x += vx;
      y += vy;
      if (y > GY || x > W + 20 || x < -20) break;
      if (i % 4 === 0) {
        var k = dots / 26;
        var r = Math.max(1.6, 5.2 - k * 3.4);
        ctx.globalAlpha = Math.max(0.15, 0.95 - k * 0.75);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(40,40,60,0.55)';
        ctx.stroke();
        dots++;
      }
    }
    ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------------------
  // Particles & pop-ups
  // ---------------------------------------------------------------------

  function star(ctx, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = (i / 10) * TAU - Math.PI / 2;
      var rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  R._drawParticles = function (ctx) {
    var ps = G.Effects.particles;
    var fires = 0;
    // Rotated particles set the full transform directly (no save/restore per
    // particle) and only the larger ones get an outline: hundreds of tiny
    // anti-aliased strokes are the slowest part of a big explosion.
    var K = this._k,
      WX = this._wx,
      WY = this._wy;
    var place = function (x, y, rot) {
      var c = Math.cos(rot) * K,
        sn = Math.sin(rot) * K;
      ctx.setTransform(c, sn, -sn, c, WX + x * K, WY + y * K);
    };
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      var k = p.age / p.life;
      var fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      switch (p.kind) {
        case 'splinter':
          place(p.x, p.y, p.rot);
          ctx.globalAlpha = fade;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size * 0.16, p.size, p.size * 0.32);
          if (p.size > 8) {
            ctx.strokeStyle = 'rgba(60,30,10,0.7)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(-p.size / 2, -p.size * 0.16, p.size, p.size * 0.32);
          }
          break;
        case 'chip':
          place(p.x, p.y, p.rot);
          ctx.globalAlpha = fade;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.5, -p.size * 0.3);
          ctx.lineTo(p.size * 0.2, -p.size * 0.5);
          ctx.lineTo(p.size * 0.5, p.size * 0.2);
          ctx.lineTo(-p.size * 0.2, p.size * 0.5);
          ctx.closePath();
          ctx.fill();
          if (p.size > 5) {
            ctx.strokeStyle = 'rgba(30,30,40,0.6)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
          break;
        case 'shard':
          place(p.x, p.y, p.rot);
          ctx.globalAlpha = 0.85 * fade;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.6);
          ctx.lineTo(p.size * 0.4, p.size * 0.5);
          ctx.lineTo(-p.size * 0.35, p.size * 0.3);
          ctx.closePath();
          ctx.fill();
          if (p.size > 6) {
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
          break;
        case 'sparkle':
          place(p.x, p.y, 0);
          ctx.globalAlpha = Math.sin(k * Math.PI);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          var sz = p.size;
          ctx.moveTo(0, -sz);
          ctx.quadraticCurveTo(0, 0, sz, 0);
          ctx.quadraticCurveTo(0, 0, 0, sz);
          ctx.quadraticCurveTo(0, 0, -sz, 0);
          ctx.quadraticCurveTo(0, 0, 0, -sz);
          ctx.fill();
          break;
        case 'dust':
        case 'smoke':
          ctx.setTransform(K, 0, 0, K, WX, WY);
          // soft-edged sprite: cheaper than a path and looks like real smoke
          var rad0 = p.size + (p.grow || 0) * k;
          ctx.globalAlpha = 0.9 * (1 - k) * (1 - k * 0.3);
          ctx.drawImage(this._softPuff(p.color), p.x - rad0 * 1.25, p.y - rad0 * 1.25, rad0 * 2.5, rad0 * 2.5);
          break;
        case 'puff':
          ctx.setTransform(K, 0, 0, K, WX, WY);
          ctx.globalAlpha = 0.95 * (1 - k) * (1 - k * 0.3);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + (p.grow || 0) * k, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(160,90,120,' + (0.35 * (1 - k)).toFixed(3) + ')';
          ctx.lineWidth = 2;
          ctx.stroke();
          break;
        case 'fire':
          fires++; // drawn in one additive pass below
          break;
        case 'flashball':
          ctx.setTransform(K, 0, 0, K, WX, WY);
          var rad = p.size + p.grow * k;
          var gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          gr.addColorStop(0, 'rgba(255,255,230,' + (1 - k).toFixed(3) + ')');
          gr.addColorStop(0.5, 'rgba(255,200,90,' + (0.7 * (1 - k)).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, TAU);
          ctx.fill();
          break;
        case 'ring':
          ctx.setTransform(K, 0, 0, K, WX, WY);
          // soft shockwave: a wide, fading band rather than a thin outline
          var rr2 = p.size + p.grow * Math.sqrt(k);
          ctx.globalAlpha = 0.55 * (1 - k) * (1 - k);
          ctx.strokeStyle = p.color || '#fff';
          ctx.lineWidth = 12 * (1 - k) + 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr2, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 0.35 * (1 - k);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr2 + 9 * (1 - k), 0, TAU);
          ctx.stroke();
          break;
        case 'spark':
          ctx.setTransform(K, 0, 0, K, WX, WY);
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
          break;
        case 'feather':
          place(p.x, p.y, p.rot + Math.sin(p.age * 4 + p.phase) * 0.6);
          ctx.globalAlpha = fade;
          ctx.fillStyle = p.color;
          SP.ellipse(ctx, 0, 0, p.size, p.size * 0.38);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.lineTo(p.size * 0.9, 0);
          ctx.stroke();
          break;
        case 'star':
          place(p.x, p.y, p.rot);
          ctx.globalAlpha = fade;
          star(ctx, p.size);
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.strokeStyle = '#b07a00';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          break;
      }
    }
    ctx.setTransform(K, 0, 0, K, WX, WY);
    if (fires) {
      ctx.globalCompositeOperation = 'lighter';
      for (var f = 0; f < ps.length; f++) {
        var q = ps[f];
        if (q.kind !== 'fire') continue;
        var kk = q.age / q.life;
        ctx.globalAlpha = 0.85 * (1 - kk);
        ctx.fillStyle = q.color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size + (q.grow || 0) * kk, 0, TAU);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  };

  /** Soft round puff sprite tinted with `color` (cached per colour). */
  R._softPuff = function (color) {
    var cache = this._puffs || (this._puffs = {});
    if (cache[color]) return cache[color];
    var c = SP.makeCanvas(64, 64);
    var g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 64);
    // keep the colour, shape the alpha with a radial mask
    g.globalCompositeOperation = 'destination-in';
    var gr = g.createRadialGradient(28, 26, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    // a little shading on the underside
    g.globalCompositeOperation = 'source-atop';
    var sh = g.createLinearGradient(0, 16, 0, 64);
    sh.addColorStop(0, 'rgba(255,255,255,0.18)');
    sh.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = sh;
    g.fillRect(0, 0, 64, 64);
    cache[color] = c;
    return c;
  };

  R._drawPopups = function (ctx) {
    var pu = G.Effects.popups;
    if (!pu.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (var i = 0; i < pu.length; i++) {
      var p = pu[i];
      var k = p.age / p.life;
      var pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : k < 0.22 ? 1.15 - ((k - 0.12) / 0.1) * 0.15 : 1;
      var alpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y - 50 * k);
      ctx.scale(pop, pop);
      ctx.font = '900 ' + p.size + 'px ' + FONT;
      // drop shadow, outline, then a two-tone fill with a shine
      ctx.lineWidth = p.size * 0.26;
      ctx.strokeStyle = 'rgba(20,10,30,0.35)';
      ctx.strokeText(p.text, 2, 3);
      ctx.strokeStyle = 'rgba(30,20,40,0.95)';
      ctx.strokeText(p.text, 0, 0);
      var tg = ctx.createLinearGradient(0, -p.size * 0.5, 0, p.size * 0.5);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.45, p.color);
      tg.addColorStop(1, SP.shade(p.color.charAt(0) === '#' ? p.color : '#ffffff', -0.25));
      ctx.fillStyle = tg;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------------
  // Decorative menu scene
  // ---------------------------------------------------------------------

  R._drawMenuScene = function (ctx) {
    var t = this.time;
    var S = C.SLING;
    this._shadow(ctx, S.x + 4, 46, 0);
    [140, 98, 56, 300, 368].forEach(function (x, i) {
      this._shadow(ctx, x, [30, 38, 48, 44, 64][i], 0);
    }, this);
    this._shadow(ctx, 970, 30, 0);
    this._shadow(ctx, 1110, 30, 0);
    this._shadow(ctx, 1040, 64, 0);
    this._shadow(ctx, 1180, 44, 0);
    SP.drawSlingBack(ctx, S, GY);
    SP.drawBand(ctx, S.backTipX, S.forkY + 12, S.pouchX - 14, S.pouchY, 30, false);
    var types = ['blue', 'yellow', 'black', 'white', 'big'];
    var xs = [140, 98, 56, 300, 368];
    for (var i = 0; i < types.length; i++) {
      var r = C.BIRDS[types[i]].radius;
      var ph = (t * 0.9 + i * 0.7) % 3;
      var hop = ph < 0.45 ? Math.sin((ph / 0.45) * Math.PI) * 18 : 0;
      ctx.save();
      ctx.translate(xs[i], GY - r - hop);
      this.bird(ctx, types[i], { r: r, blink: blinkAt(t, i * 0.21) });
      ctx.restore();
    }
    ctx.save();
    ctx.translate(S.pouchX, S.pouchY);
    this.bird(ctx, 'red', { r: 20, blink: blinkAt(t, 0.5), mood: 'aim', squint: 0.3 });
    ctx.restore();
    SP.drawPouch(ctx, S.pouchX, S.pouchY, 0, 20);
    SP.drawBand(ctx, S.frontTipX, S.forkY + 14, S.pouchX - 14, S.pouchY, 30, true);
    SP.drawSlingFront(ctx, S, GY);

    // the pigs' little fort
    if (!this._menuBlocks) {
      var blocks = [
        { kind: 'block', mat: 'wood', w: 20, h: 110, x: 970, y: GY - 55, seed: 0.11 },
        { kind: 'block', mat: 'wood', w: 20, h: 110, x: 1110, y: GY - 55, seed: 0.23 },
        { kind: 'block', mat: 'wood', w: 180, h: 20, x: 1040, y: GY - 120, seed: 0.37 },
        { kind: 'block', mat: 'glass', w: 20, h: 70, x: 985, y: GY - 165, seed: 0.41 },
        { kind: 'block', mat: 'glass', w: 20, h: 70, x: 1095, y: GY - 165, seed: 0.53 },
        { kind: 'block', mat: 'stone', w: 150, h: 20, x: 1040, y: GY - 210, seed: 0.61 },
        { kind: 'block', mat: 'wood', w: 160, h: 60, x: 1040, y: GY - 240, seed: 0.7, shape: 'tri' }
      ];
      blocks.forEach(function (b) {
        b.stage = 0;
        if (b.shape === 'tri') b.y = GY - 220 - 20;
      });
      this._menuBlocks = blocks;
    }
    var ds = this.ds;
    var th = this.theme;
    for (var b = 0; b < this._menuBlocks.length; b++) {
      var e = this._menuBlocks[b];
      var art = SP.blockCanvas(e, th, ds);
      var offY = e.shape === 'tri' ? -e.h / 6 : 0;
      ctx.drawImage(art, e.x - art.width / (2 * ds), e.y + offY - art.height / (2 * ds), art.width / ds, art.height / ds);
    }
    var pigs = [
      [1040, GY - 30, 'king', 30],
      [1040, GY - 150, 'basic', 20],
      [1180, GY - 22, 'helmet', 22]
    ];
    for (var p = 0; p < pigs.length; p++) {
      ctx.save();
      ctx.translate(pigs[p][0], pigs[p][1] - (p === 2 ? Math.abs(Math.sin(t * 2.2)) * 6 : 0));
      this.pig(ctx, pigs[p][2], pigs[p][3], { blink: blinkAt(t, p * 0.33 + 0.1), lookX: -1, lookY: 0.1 });
      ctx.restore();
    }
  };

  /**
   * Paint a small landscape of a theme into `canvas` (level-select banners).
   * Uses the same painters as the game, scaled down.
   */
  R.themeThumb = function (canvas, themeId) {
    var th = G.Themes.get(themeId);
    var K = G.Themes.kit;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || canvas.width,
      cssH = canvas.clientHeight || canvas.height;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    var g = canvas.getContext('2d');
    // painting a whole landscape is slow, so it is cached (one size per theme)
    var size = canvas.width + 'x' + canvas.height;
    var cache = this._thumbs || (this._thumbs = {});
    var key = th.id;
    if (!cache[key] || cache[key].size !== size) {
      var c = SP.makeCanvas(canvas.width, canvas.height);
      var cg = c.getContext('2d');
      // fill the width and keep the horizon (ground line ~ y 800) near the bottom
      var sc = Math.max(canvas.width / 1600, canvas.height / 560);
      cg.setTransform(sc, 0, 0, sc, (canvas.width - 1600 * sc) / 2, canvas.height - 812 * sc);
      paintSky(cg, th, K);
      if (th.paintFar) th.paintFar(cg, K, K.rng(0.137), th);
      if (th.paintMid) th.paintMid(cg, K, K.rng(0.271), th);
      if (th.paintGround) th.paintGround(cg, K, K.rng(0.4242), th);
      else K.ground(cg, K.rng(0.4242), th.ground);
      if (th.paintNear) th.paintNear(cg, K, K.rng(0.613), th);
      cache[key] = { c: c, size: size };
    }
    g.drawImage(cache[key].c, 0, 0);
  };

  /** Draw a single bird or pig portrait into a small canvas (HUD icons, dialogs). */
  R.portrait = function (canvas, what, type, mood) {
    var g = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var cssW = canvas.clientWidth || canvas.width,
      cssH = canvas.clientHeight || canvas.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cssW, cssH);
    var r = Math.min(cssW, cssH) * (what === 'pig' ? 0.33 : 0.34);
    g.translate(cssW / 2, cssH / 2 + (what === 'pig' ? r * 0.12 : r * 0.08));
    if (what === 'pig') SP.drawPig(g, type, r, { mood: mood || 'idle' });
    else SP.drawBird(g, type, { r: r, mood: mood || 'idle', lookX: 1 });
  };

  G.Renderer = R;
})((window.Game = window.Game || {}));

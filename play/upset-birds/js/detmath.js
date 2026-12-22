/*
 * detmath.js — deterministic Math.sin and Math.cos.
 *
 * Browsers (and Node) ship different sin/cos implementations, so the same
 * physics step can differ in the last bit between Chrome, Firefox, Safari or
 * two versions of one engine. Matter.js rotates every body with sin/cos each
 * step, and a one-bit difference can grow until a shot that wins in one
 * browser loses in another. These replacements use only + - * / and
 * Math.round, which IEEE 754 makes bit-identical everywhere, so the whole
 * simulation is reproducible on every engine (and in Node for the tools).
 *
 * Port of musl libc's __sin/__cos kernels and the medium case of __rem_pio2
 * (FreeBSD/fdlibm lineage). Accurate to well under 1 ulp for the arguments a
 * game produces; beyond |x| ~ 1.6e6 it falls back to the built-in functions.
 *
 * Must load before Matter.js and the game scripts.
 */
(function () {
  'use strict';

  var M = Math;
  if (M.sin.deterministic) return;
  var nativeSin = M.sin,
    nativeCos = M.cos;

  var buf = new ArrayBuffer(8);
  var f64 = new Float64Array(buf);
  var u32 = new Uint32Array(buf);
  var HI = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1 ? 1 : 0; // little-endian: high word at index 1

  function highWord(x) {
    f64[0] = x;
    return u32[HI];
  }

  var S1 = -1.66666666666666324348e-1,
    S2 = 8.33333333332248946124e-3,
    S3 = -1.98412698298579493134e-4,
    S4 = 2.75573137070700676789e-6,
    S5 = -2.50507602534068634195e-8,
    S6 = 1.58969099521155010221e-10;

  var C1 = 4.16666666666666019037e-2,
    C2 = -1.38888888888741095749e-3,
    C3 = 2.48015872894767294178e-5,
    C4 = -2.75573143513906633035e-7,
    C5 = 2.08757232129817482790e-9,
    C6 = -1.13596475577881948265e-11;

  function kSin(x, y, iy) {
    var z = x * x,
      w = z * z,
      r = S2 + z * (S3 + z * S4) + z * w * (S5 + z * S6),
      v = z * x;
    if (iy === 0) return x + v * (S1 + z * r);
    return x - (z * (0.5 * y - v * r) - y - v * S1);
  }

  function kCos(x, y) {
    var z = x * x,
      w = z * z,
      r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6)),
      hz = 0.5 * z;
    w = 1.0 - hz;
    return w + (1.0 - w - hz + (z * r - x * y));
  }

  var TOINT = 1.5 / 2.220446049250313e-16,
    INVPIO2 = 6.36619772367581382433e-1,
    PIO2_1 = 1.57079632673412561417,
    PIO2_1T = 6.07710050650619224932e-11,
    PIO2_2 = 6.07710050630396597660e-11,
    PIO2_2T = 2.02226624879595063154e-21,
    PIO2_3 = 2.02226624871116645580e-21,
    PIO2_3T = 8.47842766036889956997e-32;

  var Y = [0, 0];

  /** x = n*pi/2 + (Y[0] + Y[1]); returns n (mod 4 is what matters). */
  function remPio2(x, ix) {
    var fn = x * INVPIO2 + TOINT - TOINT;
    var r = x - fn * PIO2_1,
      w = fn * PIO2_1T,
      y0 = r - w,
      t;
    var ex = ix >>> 20,
      ey = (highWord(y0) >>> 20) & 0x7ff;
    if (ex - ey > 16) {
      t = r;
      w = fn * PIO2_2;
      r = t - w;
      w = fn * PIO2_2T - (t - r - w);
      y0 = r - w;
      ey = (highWord(y0) >>> 20) & 0x7ff;
      if (ex - ey > 49) {
        t = r;
        w = fn * PIO2_3;
        r = t - w;
        w = fn * PIO2_3T - (t - r - w);
        y0 = r - w;
      }
    }
    Y[0] = y0;
    Y[1] = r - y0 - w;
    return fn;
  }

  function sin(x) {
    x = +x;
    var ix = highWord(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) {
      // |x| < ~pi/4
      if (ix < 0x3e500000) return x; // |x| < 2^-26
      return kSin(x, 0, 0);
    }
    if (ix >= 0x7ff00000) return NaN;
    if (ix >= 0x413921fb) return nativeSin(x); // huge: never reached by the game
    var n = remPio2(x, ix) & 3;
    var y0 = Y[0],
      y1 = Y[1];
    if (n === 0) return kSin(y0, y1, 1);
    if (n === 1) return kCos(y0, y1);
    if (n === 2) return -kSin(y0, y1, 1);
    return -kCos(y0, y1);
  }

  function cos(x) {
    x = +x;
    var ix = highWord(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) {
      if (ix < 0x3e46a09e) return 1.0; // |x| < 2^-27 * sqrt(2)
      return kCos(x, 0);
    }
    if (ix >= 0x7ff00000) return NaN;
    if (ix >= 0x413921fb) return nativeCos(x);
    var n = remPio2(x, ix) & 3;
    var y0 = Y[0],
      y1 = Y[1];
    if (n === 0) return kCos(y0, y1);
    if (n === 1) return -kSin(y0, y1, 1);
    if (n === 2) return -kCos(y0, y1);
    return kSin(y0, y1, 1);
  }

  sin.deterministic = cos.deterministic = true;
  M.sin = sin;
  M.cos = cos;
  M.nativeSin = nativeSin;
  M.nativeCos = nativeCos;
})();

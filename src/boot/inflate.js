/* Raw DEFLATE decoder (RFC 1951), synchronous, no dependencies. The build compresses the app and content
   scripts with zlib's deflateRaw and the loader (src/boot/loader.js) decodes them with this before the app
   starts, so the course file stays small without any asynchronous step or browser API beyond Uint8Array.
   Global `Inflate` in the browser, module.exports in Node (tests/unit/inflate.test.mjs). Original code. */
(function (root) {
  'use strict';
  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  // A lookup table indexed by the next `max` bits of input (least significant bit first, as DEFLATE
  // stores them). Each entry holds (code length << 16) | symbol; 0 means "no such code".
  function table(lengths, n) {
    var max = 0, i;
    for (i = 0; i < n; i += 1) if (lengths[i] > max) max = lengths[i];
    var size = 1 << max;
    var t = new Uint32Array(size);
    if (!max) return { t: t, max: 0, mask: 0 };
    var count = new Uint16Array(16), next = new Uint16Array(16);
    for (i = 0; i < n; i += 1) count[lengths[i]] += 1;
    count[0] = 0;
    var code = 0;
    for (i = 1; i <= 15; i += 1) { code = (code + count[i - 1]) << 1; next[i] = code; }
    for (i = 0; i < n; i += 1) {
      var l = lengths[i];
      if (!l) continue;
      var c = next[l]++, r = 0;
      for (var k = 0; k < l; k += 1) { r = (r << 1) | (c & 1); c >>>= 1; }
      for (var j = r; j < size; j += 1 << l) t[j] = (l << 16) | i;
    }
    return { t: t, max: max, mask: size - 1 };
  }

  var FIXED_L = null, FIXED_D = null;
  function fixedTables() {
    if (FIXED_L) return;
    var l = new Uint8Array(288), i;
    for (i = 0; i < 144; i += 1) l[i] = 8;
    for (; i < 256; i += 1) l[i] = 9;
    for (; i < 280; i += 1) l[i] = 7;
    for (; i < 288; i += 1) l[i] = 8;
    FIXED_L = table(l, 288);
    var d = new Uint8Array(30);
    for (i = 0; i < 30; i += 1) d[i] = 5;
    FIXED_D = table(d, 30);
  }

  // data: Uint8Array of raw DEFLATE data; size: the exact decompressed length (the build records it).
  function inflateRaw(data, size) {
    var out = new Uint8Array(size), op = 0, ip = 0, bb = 0, bc = 0, len = data.length;
    // Past the end of the input, zero bits are supplied for at most 4 bytes (a final code can end early in
    // the last byte); reading further means the data is truncated.
    function need(n) { while (bc < n) { if (ip >= len + 4) throw new Error('inflate: unexpected end of data'); bb |= (ip < len ? data[ip] : 0) << bc; ip += 1; bc += 8; } }
    function bits(n) { if (!n) return 0; need(n); var v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; }
    function sym(h) {
      need(h.max);
      var e = h.t[bb & h.mask], l = e >>> 16;
      if (!l) throw new Error('inflate: invalid code');
      bb >>>= l; bc -= l;
      return e & 0xffff;
    }
    var last;
    do {
      last = bits(1);
      var type = bits(2);
      if (type === 0) {
        // Stored block: skip to the byte boundary, read LEN and NLEN, copy LEN bytes.
        bits(bc & 7);
        var n = bits(16), nn = bits(16);
        if ((n ^ 0xffff) !== nn) throw new Error('inflate: bad stored block');
        while (n > 0 && bc >= 8) { out[op++] = bb & 255; bb >>>= 8; bc -= 8; n -= 1; }
        if (ip + n > len || op + n > size) throw new Error('inflate: truncated stored block');
        out.set(data.subarray(ip, ip + n), op); op += n; ip += n;
      } else if (type === 1 || type === 2) {
        var lt, dt, i;
        if (type === 1) { fixedTables(); lt = FIXED_L; dt = FIXED_D; }
        else {
          var hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
          var cl = new Uint8Array(19);
          for (i = 0; i < hclen; i += 1) cl[ORDER[i]] = bits(3);
          var ct = table(cl, 19);
          var lens = new Uint8Array(hlit + hdist);
          for (i = 0; i < hlit + hdist;) {
            var s = sym(ct);
            if (s < 16) { lens[i++] = s; continue; }
            var rep, val = 0;
            if (s === 16) { if (!i) throw new Error('inflate: repeat with no length'); val = lens[i - 1]; rep = 3 + bits(2); }
            else if (s === 17) rep = 3 + bits(3);
            else rep = 11 + bits(7);
            if (i + rep > hlit + hdist) throw new Error('inflate: too many lengths');
            while (rep--) lens[i++] = val;
          }
          lt = table(lens.subarray(0, hlit), hlit);
          dt = table(lens.subarray(hlit), hdist);
        }
        for (;;) {
          var c = sym(lt);
          if (c < 256) { if (op >= size) throw new Error('inflate: output longer than expected'); out[op++] = c; continue; }
          if (c === 256) break;
          c -= 257;
          if (c >= 29) throw new Error('inflate: bad length code');
          var L = LBASE[c] + bits(LEXT[c]);
          var dc = sym(dt);
          if (dc >= 30) throw new Error('inflate: bad distance code');
          var D = DBASE[dc] + bits(DEXT[dc]);
          if (D > op) throw new Error('inflate: distance too far back');
          if (op + L > size) throw new Error('inflate: output longer than expected');
          for (var k = 0; k < L; k += 1) { out[op] = out[op - D]; op += 1; }
        }
      } else {
        throw new Error('inflate: bad block type');
      }
    } while (!last);
    if (op !== size) throw new Error('inflate: expected ' + size + ' bytes, got ' + op);
    return out;
  }

  // Base64 text to bytes without atob's intermediate string limits.
  function fromBase64(s) {
    var bin = (typeof atob === 'function') ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  var api = { inflateRaw: inflateRaw, fromBase64: fromBase64 };
  root.Inflate = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// SDModels.core: seeded randomness, hashing, sampling, an event queue, config handling and number
// formatting shared by every model and by the estimator (docs/MODELS.md §1 and §11).
// Pure and deterministic: no DOM, no Math.random(), no clock. Loads as a classic script in the page and as a
// side-effect import in Node (`await import('src/shared/models/00-core.js')`, then read globalThis.SDModels).
(function (root) {
  'use strict';

  const TWO32 = 4294967296;

  // ---------------------------------------------------------------- hashing
  /**
   * FNV-1a, 32 bits, over the UTF-8 bytes of the string; returns an unsigned integer (0 … 2^32 − 1).
   * Identical to example.sangam.shard.Fnv1a in the Java mirrors. Lone surrogates encode as U+FFFD (as TextEncoder does).
   */
  function hash32(str) {
    const s = String(str);
    let h = 0x811c9dc5;
    const add = (b) => { h = Math.imul(h ^ b, 0x01000193); };
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) { add(c); continue; }
      if (c >= 0xd800 && c <= 0xdfff) {
        const d = i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
        if (c <= 0xdbff && d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
        else c = 0xfffd;
      }
      if (c < 0x800) { add(0xc0 | (c >> 6)); add(0x80 | (c & 63)); }
      else if (c < 0x10000) { add(0xe0 | (c >> 12)); add(0x80 | ((c >> 6) & 63)); add(0x80 | (c & 63)); }
      else { add(0xf0 | (c >> 18)); add(0x80 | ((c >> 12) & 63)); add(0x80 | ((c >> 6) & 63)); add(0x80 | (c & 63)); }
    }
    return h >>> 0;
  }

  /** A 32-bit integer finaliser (MurmurHash3 fmix32); used to derive independent indexes from one hash. */
  function mix32(x) {
    let h = x | 0;
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  // ---------------------------------------------------------------- seeded randomness
  /**
   * Seeds: a number is used as an unsigned 32-bit integer (seed >>> 0); a string is hashed with hash32 (as
   * SD.util.rng does in the app); null or undefined gives 42.
   */
  function seedOf(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
    if (seed == null) return 42;
    return hash32(String(seed));
  }

  /**
   * mulberry32 on a 32-bit unsigned state. Returns rand() → float in [0, 1) with helpers:
   * rand.uint32() → the raw 32-bit output, rand.int(n) → integer in [0, n), rand.range(lo, hi) → integer in
   * [lo, hi], rand.pick(array), rand.chance(p), rand.exp(mean) → exponential sample, rand.state() → current state.
   * Identical to example.sangam.shard.Mulberry32 (Java int arithmetic): rand() = uint32 / 2^32, int(n) = floor(rand() × n).
   */
  function rng(seed) {
    let a = seedOf(seed);
    function uint32() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (t ^ (t >>> 14)) >>> 0;
    }
    const rand = () => uint32() / TWO32;
    rand.uint32 = uint32;
    rand.int = (n) => Math.floor(rand() * n);
    rand.range = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    rand.pick = (arr) => arr[Math.floor(rand() * arr.length)];
    rand.chance = (p) => rand() < p;
    rand.exp = (mean) => -mean * Math.log(1 - rand());
    rand.state = () => a;
    return rand;
  }

  // ---------------------------------------------------------------- sampling
  const zipfTables = new Map();
  /** Cumulative probabilities of ranks 1..n under Zipf with exponent s (P(k) ∝ 1 / k^s); cached (16 tables). */
  function zipfTable(n, s) {
    n = Math.max(1, Math.floor(n));
    const key = `${n}:${s}`;
    let cdf = zipfTables.get(key);
    if (cdf) return cdf;
    cdf = new Float64Array(n);
    let sum = 0;
    for (let k = 1; k <= n; k++) { sum += 1 / Math.pow(k, s); cdf[k - 1] = sum; }
    for (let k = 0; k < n; k++) cdf[k] /= sum;
    cdf[n - 1] = 1;
    if (zipfTables.size >= 16) zipfTables.delete(zipfTables.keys().next().value);
    zipfTables.set(key, cdf);
    return cdf;
  }

  /** zipf(n, s, rand) → sample() returning a rank 1..n; inverse CDF over the precomputed table (binary search). */
  function zipf(n, s, rand) {
    const cdf = zipfTable(n, s);
    const last = cdf.length - 1;
    return function sample() {
      const u = rand();
      let lo = 0, hi = last;
      while (lo < hi) { const mid = (lo + hi) >>> 1; if (cdf[mid] > u) hi = mid; else lo = mid + 1; }
      return lo + 1;
    };
  }

  /** Probability of rank k (1-based) under Zipf(n, s). */
  function zipfProb(n, s, k) {
    const cdf = zipfTable(n, s);
    if (k < 1 || k > cdf.length) return 0;
    return cdf[k - 1] - (k > 1 ? cdf[k - 2] : 0);
  }

  // ---------------------------------------------------------------- event queue
  /**
   * A min-heap of timed events for discrete-event simulations. Events at the same time come out in insertion
   * order (a sequence number breaks ties), so runs are deterministic. push(t, item) → node; pop() → { t, seq, item }.
   */
  function queue() {
    const heap = [];
    let seq = 0;
    const less = (a, b) => a.t < b.t || (a.t === b.t && a.seq < b.seq);
    function up(i) {
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!less(heap[i], heap[p])) break;
        [heap[i], heap[p]] = [heap[p], heap[i]];
        i = p;
      }
    }
    function down(i) {
      const n = heap.length;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < n && less(heap[l], heap[m])) m = l;
        if (r < n && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return {
      push(t, item) { const node = { t, seq: seq++, item }; heap.push(node); up(heap.length - 1); return node; },
      pop() {
        if (!heap.length) return undefined;
        const top = heap[0];
        const end = heap.pop();
        if (heap.length) { heap[0] = end; down(0); }
        return top;
      },
      peek() { return heap[0]; },
      get size() { return heap.length; },
      clear() { heap.length = 0; },
    };
  }

  // ---------------------------------------------------------------- statistics
  /** Nearest-rank percentile (p in 0–100) of an array of numbers; null for an empty array. */
  function percentile(values, p) {
    if (!values || !values.length) return null;
    const a = Array.from(values).sort((x, y) => x - y);
    const idx = Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1));
    return a[idx];
  }
  const sum = (values) => { let s = 0; for (const v of values) s += v; return s; };
  const mean = (values) => (values && values.length ? sum(values) / values.length : null);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const round = (x, dp = 0) => { const f = Math.pow(10, dp); return Math.round(x * f) / f; };

  // ---------------------------------------------------------------- config (widget embed keys)
  /**
   * Normalises a model config against its parameter list. Each parameter is
   * { key, type: number|int|bool|enum|string|list|numbers|any, default, min, max, options, help }.
   * Values may arrive as strings from embeds ("5,20,80", "true"); they are coerced, clamped to min/max and
   * checked against options. Returns { config, warnings } (unknown keys and corrected values are warnings, never errors).
   */
  function config(params, given, name = 'model') {
    const out = {};
    const warnings = [];
    const byKey = new Map(params.map((p) => [p.key, p]));
    for (const p of params) out[p.key] = cloneValue(p.default);
    if (given && typeof given === 'object') {
      for (const k of Object.keys(given)) {
        const p = byKey.get(k);
        if (!p) { warnings.push(`${name}: unknown setting "${k}" (ignored)`); continue; }
        const v = given[k];
        if (v === undefined) continue;
        const r = coerce(p, v);
        if (r.warning) warnings.push(`${name}: ${k} ${r.warning}`);
        out[k] = r.value;
      }
    }
    return { config: out, warnings };
  }

  function cloneValue(v) {
    if (Array.isArray(v)) return v.map(cloneValue);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = cloneValue(v[k]); return o; }
    return v;
  }

  function coerce(p, v) {
    const dflt = { value: cloneValue(p.default) };
    switch (p.type) {
      case 'number':
      case 'int': {
        let n = typeof v === 'number' ? v : Number(String(v).replace(/[_,\s]/g, ''));
        if (!Number.isFinite(n)) return { ...dflt, warning: `"${v}" is not a number; using ${p.default}` };
        if (p.type === 'int') n = Math.round(n);
        let warning;
        if (p.min != null && n < p.min) { warning = `${n} is below the minimum ${p.min}; using ${p.min}`; n = p.min; }
        if (p.max != null && n > p.max) { warning = `${n} is above the maximum ${p.max}; using ${p.max}`; n = p.max; }
        return { value: n, warning };
      }
      case 'bool': {
        if (typeof v === 'boolean') return { value: v };
        const s = String(v).trim().toLowerCase();
        if (['true', 'yes', 'on', '1'].includes(s)) return { value: true };
        if (['false', 'no', 'off', '0'].includes(s)) return { value: false };
        return { ...dflt, warning: `"${v}" is not true or false; using ${p.default}` };
      }
      case 'enum': {
        const s = String(v).trim();
        const hit = (p.options || []).find((o) => String(o).toLowerCase() === s.toLowerCase());
        if (hit !== undefined) return { value: hit };
        return { ...dflt, warning: `"${v}" is not one of ${(p.options || []).join(', ')}; using ${p.default}` };
      }
      case 'list': {
        const arr = Array.isArray(v) ? v.map(String) : String(v).split(',').map((x) => x.trim()).filter(Boolean);
        return { value: arr };
      }
      case 'numbers': {
        const arr = Array.isArray(v) ? v : String(v).split(',').map((x) => x.trim()).filter(Boolean);
        const nums = arr.map(Number);
        if (nums.some((n) => !Number.isFinite(n))) return { ...dflt, warning: `"${v}" is not a list of numbers; using ${JSON.stringify(p.default)}` };
        return { value: nums };
      }
      case 'string': return { value: String(v) };
      default: return { value: cloneValue(v) };
    }
  }

  // ---------------------------------------------------------------- formatting
  // Decimal units throughout (KB = 1,000 bytes), as interviewers estimate. International digit grouping
  // (150,000); fmtIndian and fmtInr give lakh and crore.
  const group = (intStr) => intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = (n) => (n < 0 ? '-' : '');
  const precise = (x, sig) => Number(Number(x).toPrecision(sig));

  /** 3,333,333 for |n| ≥ 100 (rounded to an integer); `sig` significant digits below 100 (38.6, 0.0123). */
  function fmtNum(n, sig = 3) {
    if (n == null || Number.isNaN(n)) return '–';
    if (!Number.isFinite(n)) return n > 0 ? '∞' : '-∞';
    const a = Math.abs(n);
    if (a >= 100) return sign(n) + group(String(Math.round(a)));
    if (a === 0) return '0';
    return sign(n) + String(precise(a, sig));
  }

  /** Short form for big numbers: 950, 1,157, 11.6K, 3.33M, 24.7B, 1.2T (`sig` significant digits from 10,000). */
  function fmtCompact(n, sig = 3) {
    if (n == null || !Number.isFinite(n)) return fmtNum(n);
    const a = Math.abs(n);
    if (a < 10000) return fmtNum(n, sig);
    const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (let i = 0; i < units.length; i++) {
      const [f, u] = units[i];
      if (a >= f * 0.9995 || i === units.length - 1) {
        const v = precise(a / f, sig);
        if (v >= 1000 && i > 0) return sign(n) + `${precise(v / 1000, sig)}${units[i - 1][1]}`;
        return sign(n) + `${v >= 100 ? Math.round(v) : v}${u}`;
      }
    }
    return fmtNum(n);
  }

  /** Counts in words: 11,574; 3.33 million; 24.7 billion (`sig` significant digits from one million). */
  function fmtCount(n, sig = 3) {
    if (n == null || !Number.isFinite(n)) return fmtNum(n);
    const a = Math.abs(n);
    if (a < 1e6) return fmtNum(n, sig);
    const units = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']];
    for (let i = 0; i < units.length; i++) {
      const [f, u] = units[i];
      if (a >= f * 0.9995 || i === units.length - 1) {
        const v = precise(a / f, sig);
        if (v >= 1000 && i > 0) return sign(n) + `${precise(v / 1000, sig)} ${units[i - 1][1]}`;
        return sign(n) + `${v >= 1000 ? group(String(Math.round(v))) : v} ${u}`;
      }
    }
    return fmtNum(n);
  }

  /** Indian units for counts: 95,000; 1.5 lakh; 2.47 crore; 2,472 crore. */
  function fmtIndian(n, sig = 3) {
    if (n == null || !Number.isFinite(n)) return fmtNum(n);
    const a = Math.abs(n);
    if (a < 1e5) return fmtNum(n, sig);
    if (a < 1e7) {
      const v = precise(a / 1e5, sig);
      if (v >= 100) return fmtIndian(sign(n) === '-' ? -1e7 : 1e7, sig);
      return `${sign(n)}${v} lakh`;
    }
    const v = precise(a / 1e7, sig);
    return `${sign(n)}${v >= 1000 ? group(String(Math.round(a / 1e7))) : v} crore`;
  }

  /** Rupees: ₹2.25, ₹950, ₹49,000, ₹2.44 lakh, ₹1.23 crore, ₹1,500 crore. */
  function fmtInr(n, sig = 3) {
    if (n == null || !Number.isFinite(n)) return `₹${fmtNum(n)}`;
    const a = Math.abs(n);
    const s = n < 0 ? '-' : '';
    if (a < 100 && !Number.isInteger(a)) return `${s}₹${a.toFixed(2)}`;
    if (Math.round(a) < 1e5) return `${s}₹${group(String(Math.round(a)))}`;
    if (a < 1e7) {
      const v = precise(a / 1e5, sig);
      if (v < 100) return `${s}₹${v} lakh`;
    }
    const v = precise(a / 1e7, sig);
    return `${s}₹${v >= 1000 ? group(String(Math.round(a / 1e7))) : v} crore`;
  }

  function scaled(n, units, step, sig) {
    if (n == null || !Number.isFinite(n)) return fmtNum(n);
    const a = Math.abs(n);
    let i = 0;
    let v = a;
    while (v >= step && i < units.length - 1) { v /= step; i++; }
    let r = i === 0 ? Math.round(v) : precise(v, sig);
    if (r >= step && i < units.length - 1) { i++; r = precise(r / step, sig); }
    const shown = r >= 1000 ? group(String(Math.round(r))) : String(r);
    return `${sign(n)}${shown} ${units[i]}`;
  }

  const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB'];
  /** Bytes in decimal units: 500 B, 1.5 KB, 2.37 TB (`sig` significant digits). */
  const fmtBytes = (n, sig = 3) => scaled(n, BYTE_UNITS, 1000, sig);
  /** Bytes per second: 1.93 MB/s (capital B = bytes). */
  const fmtBytesPerSec = (n, sig = 3) => `${fmtBytes(n, sig)}/s`;
  /** Bits per second: 15.4 Mbit/s (spelt "bit" so it cannot be mistaken for bytes). */
  const fmtBitsPerSec = (n, sig = 3) => scaled(n, ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s', 'Tbit/s', 'Pbit/s'], 1000, sig);
  /** Requests a second: 38.6 QPS, 1,157 QPS, 11.6K QPS. */
  const fmtQps = (n, sig = 3) => `${fmtCompact(n, sig)} QPS`;
  /** A fraction as a percentage: 0.125 → 12.5%. */
  const fmtPct = (fraction, sig = 3) => (fraction == null || !Number.isFinite(fraction) ? '–' : `${fmtNum(fraction * 100, sig)}%`);

  /** Durations from milliseconds: 250 ns, 20 µs, 1.25 ms, 120 ms, 1.5 s, 2.5 min, 3.2 h, 4.5 days, 2.1 years. */
  function fmtDuration(ms, sig = 3) {
    if (ms == null || !Number.isFinite(ms)) return fmtNum(ms);
    const a = Math.abs(ms);
    const s = ms < 0 ? '-' : '';
    const f = (v, u) => `${s}${v >= 100 ? group(String(Math.round(v))) : precise(v, sig)} ${u}`;
    if (a === 0) return '0 ms';
    if (a < 0.001) return f(a * 1e6, 'ns');
    if (a < 1) return f(a * 1e3, 'µs');
    if (a < 1000) return f(a, 'ms');
    if (a < 60000) return f(a / 1000, 's');
    if (a < 3600000) return f(a / 60000, 'min');
    if (a < 86400000) return f(a / 3600000, 'h');
    if (a < 365 * 86400000) return f(a / 86400000, 'days');
    return f(a / (365 * 86400000), 'years');
  }

  const fmt = {
    num: fmtNum, compact: fmtCompact, count: fmtCount, indian: fmtIndian, inr: fmtInr, bytes: fmtBytes,
    bytesPerSec: fmtBytesPerSec, bitsPerSec: fmtBitsPerSec, qps: fmtQps, pct: fmtPct, duration: fmtDuration,
  };

  const api = {
    version: 1,
    hash32, mix32, seedOf, rng, zipf, zipfTable, zipfProb, queue,
    percentile, sum, mean, clamp, round, config,
    fmt, fmtNum, fmtCompact, fmtCount, fmtIndian, fmtInr, fmtBytes, fmtBytesPerSec, fmtBitsPerSec, fmtQps, fmtPct, fmtDuration,
  };
  root.SDModels = Object.assign(root.SDModels || {}, { core: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

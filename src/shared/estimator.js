// SDEstimator: back-of-the-envelope estimates as real arithmetic (docs/MODELS.md §2 and §11).
// compute(inputs) → every output with the formula that produced it, written out with the actual numbers.
// Pure: no DOM, no clock, no randomness. Formatting comes from SDModels.core (src/shared/models/00-core.js),
// resolved at call time because the build loads this file before src/shared/models/; the page and the
// validator (tools/lib/shared.mjs) load every src/shared file, and Node tests import both files.
// Default prices: COURSE.presets["prices-2026-12"].inputs.prices when the page (or the validator) provides
// SD.C.presets, otherwise the built-in copy below, which must stay equal to src/content/presets.yaml.
(function (root) {
  'use strict';

  const DAY_S = 86400;
  const MONTH_DAYS = 30;
  const YEAR_DAYS = 365;
  const PRICE_PRESET = 'prices-2026-12';
  // Rough monthly prices in rupees (provisional, Mumbai region, on-demand). Keep equal to the prices-2026-12
  // preset in src/content/presets.yaml; tests/unit/estimator.test.mjs fails when they differ.
  const BUILTIN_PRICES = Object.freeze({ serverMonth: 7000, storageGbMonth: 2.2, egressGb: 9.5, cacheGbMonth: 1000 });
  const PRICE_KEYS = ['serverMonth', 'storageGbMonth', 'egressGb', 'cacheGbMonth'];

  // Inputs (MODELS.md §2). `default: null` means "derived" (see the formulas) or "not used unless given".
  const INPUTS = [
    { name: 'dau', label: 'Daily active users', kind: 'count', default: null, min: 0, help: 'users active on a typical day' },
    { name: 'writesPerUser', label: 'Writes per user a day', kind: 'count', default: 0, min: 0, help: 'actions that store data, per user per day' },
    { name: 'readsPerUser', label: 'Reads per user a day', kind: 'count', default: 0, min: 0, help: 'actions that read data, per user per day' },
    { name: 'writesPerDay', label: 'Writes a day', kind: 'count', default: null, min: 0, help: 'overrides dau × writesPerUser and writesPerMonth' },
    { name: 'readsPerDay', label: 'Reads a day', kind: 'count', default: null, min: 0, help: 'overrides readsPerWrite and dau × readsPerUser' },
    { name: 'writesPerMonth', label: 'Writes a month', kind: 'count', default: null, min: 0, help: 'a monthly total; writesPerDay = writesPerMonth ÷ 30 (addition to §2)' },
    { name: 'readsPerWrite', label: 'Reads per write', kind: 'factor', default: null, min: 0, help: 'readsPerDay = writesPerDay × readsPerWrite (addition to §2)' },
    { name: 'peakFactor', label: 'Peak factor', kind: 'factor', default: 3, min: 1, help: 'peak ÷ average (evening, festival sale, match start)' },
    { name: 'writeSize', label: 'Bytes per write', kind: 'bytes', default: 1000, min: 0, help: 'payload plus row or object metadata' },
    { name: 'readSize', label: 'Bytes per read', kind: 'bytes', default: null, min: 0, help: 'response size; defaults to writeSize' },
    { name: 'indexOverhead', label: 'Index overhead', kind: 'fraction', default: 0.3, min: 0, help: '0.3 = +30% for indexes and metadata' },
    { name: 'replication', label: 'Copies', kind: 'factor', default: 3, min: 1, help: 'stored copies' },
    { name: 'retentionYears', label: 'Retention (years)', kind: 'years', default: 5, min: 0.001, help: 'years kept; storage is cumulative; fractions allowed (0.25 = 3 months)' },
    { name: 'growthPerYear', label: 'Growth a year', kind: 'fraction', default: 0, min: -0.99, help: '0.2 = writes grow 20% a year' },
    { name: 'cacheRule', label: 'Cache rule', kind: 'enum', default: 'pareto', options: ['pareto', 'items', 'none'], help: 'pareto: a share of one day of read bytes; items: cacheItems × item size; none' },
    { name: 'cacheFraction', label: 'Hot share', kind: 'fraction', default: 0.2, min: 0, max: 1, help: 'share of a day of read bytes kept in the cache (pareto)' },
    { name: 'cacheItems', label: 'Cached items', kind: 'count', default: null, min: 0, help: 'number of cached items (items rule)' },
    { name: 'cacheItemSize', label: 'Bytes per cached item', kind: 'bytes', default: null, min: 0, help: 'items rule only; defaults to readSize (addition to §2)' },
    { name: 'cacheOverhead', label: 'Cache overhead', kind: 'factor', default: 1.5, min: 0, help: 'memory overhead of keys and data structures (both rules)' },
    { name: 'perServerQps', label: 'QPS per server', kind: 'qps', default: 1000, min: 0.000001, help: 'sustainable requests a second per application server' },
    { name: 'targetUtilisation', label: 'Target utilisation', kind: 'fraction', default: 0.6, min: 0.01, max: 1, help: 'plan servers to run at this share of capacity at peak' },
    { name: 'minServers', label: 'Minimum servers', kind: 'count', default: 2, min: 0, help: 'never fewer (availability)' },
    { name: 'prices', label: 'Prices (₹)', kind: 'prices', default: null, help: '{ serverMonth, storageGbMonth, egressGb, cacheGbMonth }; missing keys come from prices-2026-12' },
  ];
  const KNOWN = new Set(INPUTS.map((d) => d.name));
  const DEFAULTS = Object.freeze(Object.fromEntries(INPUTS.filter((d) => d.name !== 'prices').map((d) => [d.name, d.default])));

  // Outputs (MODELS.md §2; names are stable because content expect: blocks use them).
  const OUTPUTS = [
    { name: 'writesPerDay', label: 'Writes a day', unit: 'count' },
    { name: 'readsPerDay', label: 'Reads a day', unit: 'count' },
    { name: 'writeQps', label: 'Average write QPS', unit: 'qps' },
    { name: 'readQps', label: 'Average read QPS', unit: 'qps' },
    { name: 'totalQps', label: 'Average total QPS', unit: 'qps' },
    { name: 'peakWriteQps', label: 'Peak write QPS', unit: 'qps' },
    { name: 'peakReadQps', label: 'Peak read QPS', unit: 'qps' },
    { name: 'peakQps', label: 'Peak total QPS', unit: 'qps' },
    { name: 'readWriteRatio', label: 'Reads per write', unit: 'ratio' },
    { name: 'storageYear1', label: 'Storage after year 1', unit: 'bytes' },
    { name: 'storageByYear', label: 'Storage by year (cumulative)', unit: 'bytesList' },
    { name: 'storageTotal', label: 'Storage at the end of retention', unit: 'bytes' },
    { name: 'ingressBps', label: 'Average ingress', unit: 'Bps' },
    { name: 'peakIngressBps', label: 'Peak ingress', unit: 'Bps' },
    { name: 'egressBps', label: 'Average egress', unit: 'Bps' },
    { name: 'peakEgressBps', label: 'Peak egress', unit: 'Bps' },
    { name: 'egressGbMonth', label: 'Egress a month', unit: 'gb' },
    { name: 'cacheBytes', label: 'Cache memory', unit: 'bytes' },
    { name: 'servers', label: 'Application servers', unit: 'servers' },
    { name: 'costMonthlyInr', label: 'Monthly cost', unit: 'inr' },
    { name: 'costBreakdown', label: 'Monthly cost by part', unit: 'inrBreakdown' },
    { name: 'formulas', label: 'Formulas', unit: 'formulas' },
    { name: 'driver', label: 'Input that moves the cost most', unit: 'driver' },
  ];
  const OUTPUT_UNITS = Object.fromEntries(OUTPUTS.map((o) => [o.name, o.unit]));

  function core() {
    const c = root.SDModels && root.SDModels.core;
    if (!c) throw new Error('SDEstimator needs SDModels.core: load src/shared/models/00-core.js as well (the page and tools/lib/shared.mjs load every src/shared file)');
    return c;
  }

  // ---------------------------------------------------------------- presets and prices
  function coursePresets() {
    const C = root.SD && root.SD.C;
    return (C && C.presets && typeof C.presets === 'object') ? C.presets : null;
  }
  /** A preset from COURSE.presets (page or validator), or null. */
  function preset(id) {
    const all = coursePresets();
    return (all && all[id]) || null;
  }
  const validPrices = (p) => p && typeof p === 'object' && PRICE_KEYS.every((k) => p[k] == null || (Number.isFinite(Number(p[k])) && Number(p[k]) >= 0));
  /** The default prices: { prices, source }. */
  function defaultPrices() {
    const p = preset(PRICE_PRESET);
    const fromCourse = p && p.inputs && p.inputs.prices;
    if (validPrices(fromCourse) && PRICE_KEYS.every((k) => fromCourse[k] != null)) {
      return { prices: Object.fromEntries(PRICE_KEYS.map((k) => [k, Number(fromCourse[k])])), source: `${PRICE_PRESET} (COURSE.presets)` };
    }
    return { prices: { ...BUILTIN_PRICES }, source: `${PRICE_PRESET} (built-in copy)` };
  }

  // ---------------------------------------------------------------- inputs
  function normalise(raw) {
    if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('SDEstimator.compute needs an object of inputs (MODELS.md §2)');
    const n = {};
    const warnings = [];
    for (const d of INPUTS) {
      if (d.name === 'prices') continue;
      const v = raw[d.name];
      if (v === undefined || v === null || v === '') { n[d.name] = d.default; continue; }
      if (d.kind === 'enum') {
        const s = String(v).trim().toLowerCase();
        if (!d.options.includes(s)) throw new Error(`estimator input "${d.name}" must be one of ${d.options.join(', ')} (got ${JSON.stringify(v)})`);
        n[d.name] = s;
        continue;
      }
      const x = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v.replace(/[_,\s]/g, '')) : NaN);
      if (!Number.isFinite(x)) throw new Error(`estimator input "${d.name}" must be a number (got ${JSON.stringify(v)})`);
      if (d.min != null && x < d.min) throw new Error(`estimator input "${d.name}" must be at least ${d.min} (got ${x})`);
      if (d.max != null && x > d.max) throw new Error(`estimator input "${d.name}" must be at most ${d.max} (got ${x})`);
      n[d.name] = x;
    }
    for (const k of Object.keys(raw)) if (!KNOWN.has(k)) warnings.push(`"${k}" is not an estimator input and was ignored`);
    if (n.dau == null && n.writesPerDay == null && n.writesPerMonth == null && n.readsPerDay == null) {
      throw new Error('give dau (with writesPerUser and readsPerUser) or writesPerDay, writesPerMonth or readsPerDay (MODELS.md §2)');
    }
    if (n.cacheRule === 'items' && n.cacheItems == null) warnings.push('cacheRule is items but cacheItems is not given, so the cache is 0 bytes');
    const base = defaultPrices();
    let prices = base.prices;
    let pricesSource = base.source;
    if (raw.prices != null) {
      if (!validPrices(raw.prices)) throw new Error('estimator input "prices" must be { serverMonth, storageGbMonth, egressGb, cacheGbMonth } with non-negative numbers in rupees');
      const given = PRICE_KEYS.filter((k) => raw.prices[k] != null);
      prices = { ...prices };
      for (const k of given) prices[k] = Number(raw.prices[k]);
      for (const k of Object.keys(raw.prices)) if (!PRICE_KEYS.includes(k)) warnings.push(`prices.${k} is not a price (use ${PRICE_KEYS.join(', ')})`);
      if (given.length) pricesSource = given.length === PRICE_KEYS.length ? 'inputs' : `inputs (${given.join(', ')}) and ${base.source}`;
    }
    return { n, prices, pricesSource, warnings };
  }

  // ---------------------------------------------------------------- the arithmetic
  function derive(n, prices) {
    const writesFrom = n.writesPerDay != null ? 'given' : n.writesPerMonth != null ? 'month' : 'users';
    const readsFrom = n.readsPerDay != null ? 'given' : n.readsPerWrite != null ? 'perWrite' : 'users';
    const writesPerDay = writesFrom === 'given' ? n.writesPerDay : writesFrom === 'month' ? n.writesPerMonth / MONTH_DAYS : (n.dau || 0) * n.writesPerUser;
    const readsPerDay = readsFrom === 'given' ? n.readsPerDay : readsFrom === 'perWrite' ? writesPerDay * n.readsPerWrite : (n.dau || 0) * n.readsPerUser;
    const readSize = n.readSize != null ? n.readSize : n.writeSize;
    const pf = n.peakFactor;
    const writeQps = writesPerDay / DAY_S;
    const readQps = readsPerDay / DAY_S;
    const totalQps = writeQps + readQps;
    const peakWriteQps = writeQps * pf;
    const peakReadQps = readQps * pf;
    const peakQps = totalQps * pf;
    const readWriteRatio = writesPerDay > 0 ? readsPerDay / writesPerDay : null;
    // Storage for year y = writesPerDay × 365 × (1 + growth)^(y−1) × writeSize × (1 + indexOverhead) × replication;
    // a fractional last year counts only its share (retentionYears 2.5 → years 1, 2 and half of year 3).
    const yearBase = writesPerDay * YEAR_DAYS * n.writeSize * (1 + n.indexOverhead) * n.replication;
    const years = Math.max(1, Math.ceil(n.retentionYears - 1e-9));
    const storageByYear = [];
    let total = 0;
    for (let y = 1; y <= years; y++) {
      const share = Math.min(1, n.retentionYears - (y - 1));
      total += yearBase * Math.pow(1 + n.growthPerYear, y - 1) * share;
      storageByYear.push(total);
    }
    const storageYear1 = storageByYear[0];
    const storageTotal = total;
    const ingressBps = writeQps * n.writeSize;
    const peakIngressBps = ingressBps * pf;
    const egressBps = readQps * readSize;
    const peakEgressBps = egressBps * pf;
    const egressGbMonth = egressBps * DAY_S * MONTH_DAYS / 1e9;
    const cacheItemSize = n.cacheItemSize != null ? n.cacheItemSize : readSize;
    let cacheBytes = 0;
    if (n.cacheRule === 'pareto') cacheBytes = readsPerDay * readSize * n.cacheFraction * n.cacheOverhead;
    else if (n.cacheRule === 'items') cacheBytes = (n.cacheItems || 0) * cacheItemSize * n.cacheOverhead;
    const serverCapacity = n.perServerQps * n.targetUtilisation;
    const serversRaw = peakQps / serverCapacity;
    // The small tolerance keeps 2.0000000000000004 from becoming 3 servers.
    const servers = Math.max(n.minServers, Math.ceil(serversRaw - 1e-9));
    const costBreakdown = {
      servers: servers * prices.serverMonth,
      storage: (storageYear1 / 1e9) * prices.storageGbMonth,
      egress: egressGbMonth * prices.egressGb,
      cache: (cacheBytes / 1e9) * prices.cacheGbMonth,
    };
    const costMonthlyInr = costBreakdown.servers + costBreakdown.storage + costBreakdown.egress + costBreakdown.cache;
    return {
      writesFrom, readsFrom, readSize, cacheItemSize, serverCapacity, serversRaw, years,
      writesPerDay, readsPerDay, writeQps, readQps, totalQps, peakWriteQps, peakReadQps, peakQps, readWriteRatio,
      storageYear1, storageByYear, storageTotal, ingressBps, peakIngressBps, egressBps, peakEgressBps, egressGbMonth,
      cacheBytes, servers, costMonthlyInr, costBreakdown,
    };
  }

  // The inputs that the formulas actually use for these inputs (doubling the others changes nothing).
  function inEffect(n) {
    const c = [];
    if (n.writesPerDay != null) c.push('writesPerDay');
    else if (n.writesPerMonth != null) c.push('writesPerMonth');
    else if (n.dau != null) c.push('dau', 'writesPerUser');
    if (n.readsPerDay != null) c.push('readsPerDay');
    else if (n.readsPerWrite != null) c.push('readsPerWrite');
    else if (n.dau != null) { if (!c.includes('dau')) c.push('dau'); c.push('readsPerUser'); }
    c.push('peakFactor', 'writeSize');
    if (n.readSize != null) c.push('readSize');
    c.push('indexOverhead', 'replication');
    if (n.cacheRule === 'pareto') c.push('cacheFraction', 'cacheOverhead');
    else if (n.cacheRule === 'items') { c.push('cacheItems'); if (n.cacheItemSize != null) c.push('cacheItemSize'); c.push('cacheOverhead'); }
    c.push('perServerQps', 'targetUtilisation', 'minServers');
    return c;
  }

  // Doubles each input in effect, one at a time, and measures the monthly cost.
  function sensitivity(n, prices, baseCost) {
    const out = [];
    for (const k of inEffect(n)) {
      if (n[k] == null || n[k] === 0) continue;
      const m = { ...n, [k]: n[k] * 2 };
      const cost = derive(m, prices).costMonthlyInr;
      const factor = baseCost > 0 ? cost / baseCost : 1;
      out.push({ input: k, from: n[k], to: n[k] * 2, costMonthlyInr: cost, factor });
    }
    const weight = (x) => Math.abs(Math.log(x.factor > 0 ? x.factor : 1e-12));
    return out.map((x, i) => ({ x, i })).sort((a, b) => (weight(b.x) - weight(a.x)) || (a.i - b.i)).map((e) => e.x);
  }

  // ---------------------------------------------------------------- formulas in words
  function formulas(n, d, prices, driver) {
    const c = core();
    const N = (x) => c.fmtNum(x, 4);
    const B = (x) => c.fmtBytes(x);
    const R = (x) => c.fmtInr(x);
    const rate = (bps) => `${c.fmtBytesPerSec(bps)} (${c.fmtBitsPerSec(bps * 8)})`;
    const list = [];
    const add = (name, label, formula, value, unit) => list.push({ name, label, formula, value, unit, display: format(name, value, unit) });
    const wDay = { given: `${N(d.writesPerDay)} writes a day (given)`,
      month: `${N(n.writesPerMonth)} writes a month ÷ ${MONTH_DAYS} days = ${N(d.writesPerDay)} writes a day`,
      users: `${N(n.dau || 0)} daily users × ${N(n.writesPerUser)} writes each = ${N(d.writesPerDay)} writes a day` }[d.writesFrom];
    add('writesPerDay', 'Writes a day', wDay, d.writesPerDay, 'count');
    const rDay = { given: `${N(d.readsPerDay)} reads a day (given)`,
      perWrite: `${N(d.writesPerDay)} writes a day × ${N(n.readsPerWrite)} reads per write = ${N(d.readsPerDay)} reads a day`,
      users: `${N(n.dau || 0)} daily users × ${N(n.readsPerUser)} reads each = ${N(d.readsPerDay)} reads a day` }[d.readsFrom];
    add('readsPerDay', 'Reads a day', rDay, d.readsPerDay, 'count');
    add('writeQps', 'Average write QPS', `${N(d.writesPerDay)} writes a day ÷ 86,400 s = ${N(d.writeQps)} writes/s`, d.writeQps, 'qps');
    add('readQps', 'Average read QPS', `${N(d.readsPerDay)} reads a day ÷ 86,400 s = ${N(d.readQps)} reads/s`, d.readQps, 'qps');
    add('totalQps', 'Average total QPS', `${N(d.writeQps)} + ${N(d.readQps)} = ${N(d.totalQps)} requests/s`, d.totalQps, 'qps');
    add('peakWriteQps', 'Peak write QPS', `${N(d.writeQps)} writes/s × peak factor ${N(n.peakFactor)} = ${N(d.peakWriteQps)} writes/s`, d.peakWriteQps, 'qps');
    add('peakReadQps', 'Peak read QPS', `${N(d.readQps)} reads/s × peak factor ${N(n.peakFactor)} = ${N(d.peakReadQps)} reads/s`, d.peakReadQps, 'qps');
    add('peakQps', 'Peak total QPS', `${N(d.totalQps)} requests/s × peak factor ${N(n.peakFactor)} = ${N(d.peakQps)} requests/s`, d.peakQps, 'qps');
    add('readWriteRatio', 'Reads per write', d.readWriteRatio == null ? 'no writes, so there is no ratio'
      : `${N(d.readsPerDay)} reads ÷ ${N(d.writesPerDay)} writes = ${N(d.readWriteRatio)} reads per write`, d.readWriteRatio, 'ratio');
    const partial = n.retentionYears < 1 ? ` × ${N(n.retentionYears)} of a year kept (${years(n.retentionYears)})` : '';
    add('storageYear1', 'Storage after year 1', `${N(d.writesPerDay)} writes a day × 365 days × ${B(n.writeSize)} × (1 + ${N(n.indexOverhead)} for indexes) × ${N(n.replication)} copies${partial} = ${B(d.storageYear1)}`, d.storageYear1, 'bytes');
    const growth = n.growthPerYear ? `; each year writes ${N(n.growthPerYear * 100)}% more than the year before` : '; the same writes every year';
    add('storageByYear', 'Storage by year (cumulative)', `${d.storageByYear.map((v, i) => `year ${i + 1}: ${B(v)}`).join(', ')}${growth}`, d.storageByYear.slice(), 'bytesList');
    add('storageTotal', 'Storage at the end of retention', `after ${years(n.retentionYears)}: ${B(d.storageTotal)}`, d.storageTotal, 'bytes');
    add('ingressBps', 'Average ingress', `${N(d.writeQps)} writes/s × ${B(n.writeSize)} = ${rate(d.ingressBps)}`, d.ingressBps, 'Bps');
    add('peakIngressBps', 'Peak ingress', `${c.fmtBytesPerSec(d.ingressBps)} × peak factor ${N(n.peakFactor)} = ${rate(d.peakIngressBps)}`, d.peakIngressBps, 'Bps');
    add('egressBps', 'Average egress', `${N(d.readQps)} reads/s × ${B(d.readSize)} = ${rate(d.egressBps)}`, d.egressBps, 'Bps');
    add('peakEgressBps', 'Peak egress', `${c.fmtBytesPerSec(d.egressBps)} × peak factor ${N(n.peakFactor)} = ${rate(d.peakEgressBps)}`, d.peakEgressBps, 'Bps');
    add('egressGbMonth', 'Egress a month', `${c.fmtBytesPerSec(d.egressBps)} × 86,400 s × ${MONTH_DAYS} days ÷ 10⁹ = ${N(d.egressGbMonth)} GB a month`, d.egressGbMonth, 'gb');
    const cacheText = {
      pareto: `${N(d.readsPerDay)} reads a day × ${B(d.readSize)} × ${N(n.cacheFraction * 100)}% hot × ${N(n.cacheOverhead)} overhead = ${B(d.cacheBytes)}`,
      items: `${N(n.cacheItems || 0)} items × ${B(d.cacheItemSize)} × ${N(n.cacheOverhead)} overhead = ${B(d.cacheBytes)}`,
      none: 'no cache (cacheRule: none) = 0 B',
    }[n.cacheRule];
    add('cacheBytes', 'Cache memory', cacheText, d.cacheBytes, 'bytes');
    add('servers', 'Application servers', `max(${N(n.minServers)}, ceil(${N(d.peakQps)} QPS ÷ (${N(n.perServerQps)} QPS × ${N(n.targetUtilisation)} utilisation))) = max(${N(n.minServers)}, ceil(${N(d.serversRaw)})) = ${N(d.servers)} servers`, d.servers, 'servers');
    const cb = d.costBreakdown;
    add('costBreakdown.servers', 'Servers a month', `${N(d.servers)} servers × ${R(prices.serverMonth)} a month = ${R(cb.servers)}`, cb.servers, 'inr');
    add('costBreakdown.storage', 'Storage a month', `${N(d.storageYear1 / 1e9)} GB (year 1) × ${R(prices.storageGbMonth)} per GB-month = ${R(cb.storage)}`, cb.storage, 'inr');
    add('costBreakdown.egress', 'Egress a month', `${N(d.egressGbMonth)} GB × ${R(prices.egressGb)} per GB = ${R(cb.egress)}`, cb.egress, 'inr');
    add('costBreakdown.cache', 'Cache a month', `${N(d.cacheBytes / 1e9)} GB × ${R(prices.cacheGbMonth)} per GB-month = ${R(cb.cache)}`, cb.cache, 'inr');
    add('costMonthlyInr', 'Monthly cost', `${R(cb.servers)} + ${R(cb.storage)} + ${R(cb.egress)} + ${R(cb.cache)} = ${R(d.costMonthlyInr)} a month`, d.costMonthlyInr, 'inr');
    if (driver && driver.input) add('driver', 'Input that moves the cost most', driver.text, driver.factor, 'factor');
    return list;
  }

  /** Retention in words: 5 years, 1 year, 3 months, 30 days. */
  function years(y) {
    const c = core();
    if (y >= 1) return `${c.fmtNum(y, 3)} year${y === 1 ? '' : 's'}`;
    const days = y * YEAR_DAYS;
    const months = days / 30.4375;
    if (Math.abs(months - Math.round(months)) < 0.02 && Math.round(months) >= 2) return `${Math.round(months)} months`;
    return `${c.fmtNum(Math.round(days), 3)} day${Math.round(days) === 1 ? '' : 's'}`;
  }

  /** Display string for an output value by name (or by an explicit unit). */
  function format(name, value, unit) {
    const c = core();
    const u = unit || OUTPUT_UNITS[name] || (String(name).startsWith('costBreakdown') ? 'inr' : 'num');
    if (value == null) return '–';
    switch (u) {
      case 'qps': return c.fmtQps(value);
      case 'count': return c.fmtCount(value);
      case 'ratio': return `${c.fmtNum(value, 3)} : 1`;
      case 'bytes': return c.fmtBytes(value);
      case 'bytesList': return value.map((v) => c.fmtBytes(v)).join(', ');
      case 'Bps': return `${c.fmtBytesPerSec(value)} (${c.fmtBitsPerSec(value * 8)})`;
      case 'gb': return `${c.fmtNum(value, 3)} GB`;
      case 'servers': return `${c.fmtNum(value)} server${value === 1 ? '' : 's'}`;
      case 'inr': return c.fmtInr(value);
      case 'inrBreakdown': return Object.entries(value).map(([k, v]) => `${k} ${c.fmtInr(v)}`).join(', ');
      case 'factor': return `× ${c.fmtNum(value, 3)}`;
      case 'driver': return value && value.text ? value.text : '–';
      default: return typeof value === 'number' ? c.fmtNum(value, 4) : String(value);
    }
  }

  // ---------------------------------------------------------------- public API
  /**
   * compute(inputs) → { <every output in MODELS.md §2>, peakIngressBps, writesPerDay, readsPerDay, sensitivity,
   * summary, resolved, prices, pricesSource, warnings }. Throws an Error with a readable message on bad inputs.
   */
  function compute(inputs) {
    const { n, prices, pricesSource, warnings } = normalise(inputs);
    const d = derive(n, prices);
    const sens = sensitivity(n, prices, d.costMonthlyInr);
    const top = sens.find((s) => Math.abs(s.factor - 1) > 1e-12) || null;
    const c = core();
    const driver = top ? {
      input: top.input, factor: top.factor, from: top.from, to: top.to, costMonthlyInr: top.costMonthlyInr,
      text: `doubling ${top.input} (${c.fmtNum(top.from, 4)} → ${c.fmtNum(top.to, 4)}) multiplies the monthly cost by ${c.fmtNum(top.factor, 3)} (${c.fmtInr(d.costMonthlyInr)} → ${c.fmtInr(top.costMonthlyInr)})`,
    } : { input: null, factor: 1, from: null, to: null, costMonthlyInr: d.costMonthlyInr, text: 'no input changes the monthly cost when doubled' };
    const out = {
      writesPerDay: d.writesPerDay, readsPerDay: d.readsPerDay,
      writeQps: d.writeQps, readQps: d.readQps, totalQps: d.totalQps,
      peakWriteQps: d.peakWriteQps, peakReadQps: d.peakReadQps, peakQps: d.peakQps, readWriteRatio: d.readWriteRatio,
      storageYear1: d.storageYear1, storageByYear: d.storageByYear, storageTotal: d.storageTotal,
      ingressBps: d.ingressBps, peakIngressBps: d.peakIngressBps, egressBps: d.egressBps, peakEgressBps: d.peakEgressBps, egressGbMonth: d.egressGbMonth,
      cacheBytes: d.cacheBytes, servers: d.servers,
      costMonthlyInr: d.costMonthlyInr, costBreakdown: d.costBreakdown,
      formulas: null, driver, sensitivity: sens,
      summary: `peak ${c.fmtQps(d.peakQps)}; ${c.fmtBytes(d.storageTotal)} after ${years(n.retentionYears)}; ${c.fmtBytes(d.cacheBytes)} of cache; ${format('servers', d.servers)}; about ${c.fmtInr(d.costMonthlyInr)} a month`,
      resolved: { ...n, readSize: d.readSize, cacheItemSize: d.cacheItemSize, prices: { ...prices } },
      prices: { ...prices }, pricesSource, warnings,
    };
    out.formulas = formulas(n, d, prices, driver);
    return out;
  }

  /** compute() on a COURSE preset's inputs with optional overrides. */
  function fromPreset(id, overrides) {
    const p = preset(id);
    if (!p) throw new Error(`"${id}" is not a preset in COURSE.presets`);
    return compute({ ...(p.inputs || {}), ...(overrides || {}) });
  }

  /** The factor-of-two check for a committed estimate: { ok, ratio, low, high }. */
  function check(guess, value) {
    const g = typeof guess === 'number' ? guess : Number(guess);
    const low = value / 2, high = value * 2;
    if (!Number.isFinite(g) || !Number.isFinite(value)) return { ok: false, ratio: null, low, high };
    if (value === 0) return { ok: g === 0, ratio: g === 0 ? 1 : null, low: 0, high: 0 };
    return { ok: g >= low && g <= high, ratio: g / value, low, high };
  }

  /** The value of an output by name: "peakReadQps", "costBreakdown.servers", "storageByYear[4]". */
  function value(result, name) {
    const parts = String(name).split('.').flatMap((p) => p.split(/\[(\d+)\]/).filter((x) => x !== ''));
    let v = result;
    for (const p of parts) { if (v == null || typeof v !== 'object') return undefined; v = v[p]; }
    return v;
  }

  root.SDEstimator = {
    version: 1,
    compute, fromPreset, check, value, format, preset,
    prices: () => defaultPrices(),
    inputs: INPUTS.map((d) => ({ ...d, options: d.options ? d.options.slice() : undefined })),
    outputs: OUTPUTS.map((o) => ({ ...o })),
    defaults: DEFAULTS,
    builtinPrices: BUILTIN_PRICES,
    pricePreset: PRICE_PRESET,
    // The formatting helpers of SDModels.core (undefined until src/shared/models/00-core.js has loaded).
    get fmt() { const c = root.SDModels && root.SDModels.core; return c ? c.fmt : undefined; },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Diagram and estimate checks that run the shared scripts (DIAGRAMS.md §13, MODELS.md §2 and §10, BRIEF A13).
// When src/shared/diagram.js or src/shared/estimator.js is not there yet, the checks fall back to field
// checks and report one warning each.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './content.mjs';
import { loadShared } from './shared.mjs';
import { isObj, str } from './rules.mjs';

export const DIAGRAM_KINDS = ['arch', 'seq', 'state', 'class', 'bars', 'timeline', 'grid', 'ring', 'stack', 'tree', 'raw'];
// MODELS.md §2 (used when the estimator script is missing, and to spot misspelt input names).
export const ESTIMATOR_INPUTS = ['dau', 'writesPerUser', 'readsPerUser', 'writesPerDay', 'readsPerDay', 'peakFactor', 'writeSize', 'readSize',
  'indexOverhead', 'replication', 'retentionYears', 'growthPerYear', 'cacheRule', 'cacheFraction', 'cacheItems', 'cacheOverhead',
  'perServerQps', 'targetUtilisation', 'minServers', 'prices'];
export const ESTIMATOR_OUTPUTS = ['writeQps', 'readQps', 'totalQps', 'peakWriteQps', 'peakReadQps', 'peakQps', 'readWriteRatio', 'storageYear1',
  'storageByYear', 'storageTotal', 'ingressBps', 'egressBps', 'peakEgressBps', 'egressGbMonth', 'cacheBytes', 'servers', 'costMonthlyInr',
  'costBreakdown', 'formulas', 'driver'];
export const TOLERANCE = 0.02;

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const CACHE_FILE = path.join(ROOT, 'node_modules', '.cache', 'sd-validate', 'diagrams.json');

function sharedFor(ctx) {
  if (!ctx.shared) ctx.shared = loadShared(ctx.root);
  return ctx.shared;
}

/** Reports shared scripts that fail to load in Node (they would also break the page's single script). */
export function checkSharedScripts(ctx) {
  const sh = sharedFor(ctx);
  for (const e of sh.errors) ctx.error(e.file, '', '', `does not load as a classic script in Node: ${e.msg}; the page concatenates every src/shared and src/app file into one script, so this breaks the build`, 'shared');
}

// ---------------------------------------------------------------- diagrams
export function checkDiagrams(ctx) {
  const specs = (ctx.raw.banks.diagrams || []).filter((x) => isObj(x.data));
  const sh = sharedFor(ctx);
  const has = sh.has('SDDiagram') && sh.has('SDDiagram.render');
  const hasValidate = has && sh.has('SDDiagram.validate');
  const kinds = (has && Array.isArray(safeGet(sh, 'SDDiagram.kinds')) && safeGet(sh, 'SDDiagram.kinds').length) ? safeGet(sh, 'SDDiagram.kinds') : DIAGRAM_KINDS;
  const present = sh.files.some((f) => /^src\/shared\/diagram(\.js$|\/)/.test(f));
  if (!has) ctx.warn('src/shared/diagram.js', '', '', `${present ? 'the diagram renderer is there but did not define SDDiagram.render (see its load error)' : 'the diagram renderer is not there yet (SDDiagram.render)'}, so ${specs.length} diagram spec(s) were checked only for id, kind, title and alt; rendering and layout checks run once it works`, 'diagrams');
  else if (!hasValidate) ctx.warn('src/shared/diagram.js', '', '', 'SDDiagram.validate is missing, so specs were only rendered (DIAGRAMS.md §13)', 'diagrams');

  // Page ids per file, for the id-prefix convention (AUTHORING §2: diagram ids start with the page id).
  const prefixes = new Map();
  const addPrefix = (file, id) => { if (!file || !id) return; (prefixes.get(file) || prefixes.set(file, []).get(file)).push(String(id)); };
  for (const [id, p] of Object.entries(ctx.raw.pages)) addPrefix(p.file, id);
  for (const m of ctx.modulesById.values()) addPrefix(`src/content/${m.id}/module.yaml`, m.id);
  for (const { data, file } of ctx.raw.banks.cheatsheets || []) if (isObj(data)) addPrefix(file, data.id);
  for (const { data, file } of ctx.raw.banks.projects || []) if (isObj(data)) addPrefix(file, data.id);

  const cache = has ? readCache(sh.hash) : null;
  let rendered = 0;
  for (const { data: d, file } of specs) {
    const id = d.id || '';
    const E = (field, msg) => ctx.error(file, id, field ? `diagrams (${id || '?'}).${field}` : `diagrams (${id || '?'})`, msg, 'diagrams');
    if (!kinds.includes(d.kind)) E('kind', `${d.kind == null ? 'missing' : `"${d.kind}"`}; use one of ${kinds.join(', ')} (DIAGRAMS.md)`);
    if (!str(d.title)) E('title', 'missing: a short title (the SVG <title>)');
    if (!str(d.alt)) E('alt', 'missing: 1–4 sentences describing what the diagram shows, for screen readers (the SVG <desc>)');
    if (d.narrow != null && !['transpose', 'scroll'].includes(d.narrow)) E('narrow', `"${d.narrow}"; use transpose or scroll`);
    const pre = prefixes.get(file) || [];
    if (id && pre.length && !pre.some((p) => id === p || id.startsWith(`${p}-`))) ctx.warn(file, id, `diagrams (${id})`, `id should start with the page id (${pre[0]}-…, AUTHORING §2)`, 'diagrams');
    if (!has || !id || !ctx.wants(file, id)) continue;
    // Validate and render (cached by renderer hash + spec hash).
    const key = sha(JSON.stringify(d));
    let res = cache.specs[key];
    if (!res) {
      res = { v: [], r: [] };
      if (hasValidate) {
        try {
          const out = sh.call('SDDiagram.validate', d, { warnings: true });
          res.v = (Array.isArray(out) ? out : out ? [out] : []).map((x) => (typeof x === 'string' ? { msg: x } : isObj(x) ? { msg: String(x.msg || x.message || JSON.stringify(x)), level: x.level } : { msg: String(x) }));
        } catch (e) { res.v = [{ msg: `SDDiagram.validate threw: ${e.message}` }]; }
      }
      for (const width of [960, 360]) {
        try {
          const svg = sh.call('SDDiagram.render', d, { width });
          if (typeof svg !== 'string' || !/<svg[\s>]/.test(svg)) res.r.push(`render at width ${width} did not return SVG markup`);
        } catch (e) { res.r.push(`render at width ${width} threw: ${e.message}`); }
      }
      cache.specs[key] = res;
      rendered++;
    }
    cache.used.add(key);
    for (const v of res.v) {
      const msg = v.msg.startsWith(`${id}:`) ? v.msg.slice(id.length + 1).trim() : v.msg;
      if (v.level === 'warn' || v.level === 'warning') ctx.warn(file, id, `diagrams (${id})`, msg, 'diagrams');
      else E('', `${msg} (SDDiagram.validate)`);
    }
    for (const r of res.r) E('', r);
  }
  if (has) writeCache(sh.hash, cache, rendered);

  // References from walkthroughs (design.diagram, kind arch) and machine-coding pages (how.diagrams).
  for (const r of ctx.diagramRefs || []) {
    const d = ctx.loaded.diagrams[r.ref];
    if (!d) ctx.error(r.file, r.id, r.field, `"${r.ref}" is not a diagram id; define it under diagrams: in this file (DIAGRAMS.md)`, 'refs');
    else if (r.kind && d.kind !== r.kind) ctx.error(r.file, r.id, r.field, `"${r.ref}" is a ${d.kind} diagram; this needs kind: ${r.kind}`, 'refs');
  }
  // Unused diagrams
  const used = new Set([...(ctx.embeddedDiagrams || []), ...(ctx.diagramRefs || []).map((r) => r.ref)]);
  for (const { data: d, file } of specs) if (d.id && !used.has(d.id) && ctx.loaded.diagrams[d.id] && ctx.loaded.diagrams[d.id]._file === file) {
    ctx.warn(file, d.id, `diagrams (${d.id})`, `defined but never shown: embed it with {{diagram:${d.id}}} or remove it`, 'diagrams');
  }
}

function safeGet(sh, p) { try { return sh.get(p); } catch { return undefined; } }

function readCache(hash) {
  let all = {};
  try { all = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { all = {}; }
  const r = all && all.renderers && all.renderers[hash];
  return { specs: (r && r.specs) || {}, used: new Set(), all };
}

function writeCache(hash, cache, rendered) {
  if (!rendered) return;
  try {
    const all = cache.all && cache.all.renderers ? cache.all : { v: 1, renderers: {} };
    const specs = {};
    for (const [k, v] of Object.entries(cache.specs)) if (cache.used.has(k) || Object.keys(specs).length < 5000) specs[k] = v;
    all.renderers[hash] = { at: new Date().toISOString(), specs };
    const keep = Object.entries(all.renderers).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at))).slice(0, 3);
    all.renderers = Object.fromEntries(keep);
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(all));
  } catch { /* the cache is an optimisation only */ }
}

// ---------------------------------------------------------------- estimates
/** Value of an estimator output by name: `peakReadQps`, `costBreakdown.servers`, `storageByYear[4]` or `storageByYear.4`. */
export function outputValue(result, name) {
  const parts = String(name).split('.').flatMap((p) => p.split(/\[(\d+)\]/).filter((x) => x !== ''));
  for (const base of [result, result && result.outputs, result && result.values]) {
    if (!isObj(base)) continue;
    let v = base;
    for (const p of parts) { if (v == null || typeof v !== 'object') { v = undefined; break; } v = v[p]; }
    if (v !== undefined) return isObj(v) && 'value' in v ? v.value : v;
  }
  return undefined;
}

function outputNames(result) {
  const names = new Set();
  for (const base of [result, result && result.outputs, result && result.values]) if (isObj(base)) Object.keys(base).forEach((k) => names.add(k));
  names.delete('outputs'); names.delete('values');
  return [...names];
}

export function checkEstimates(ctx) {
  const sh = sharedFor(ctx);
  const has = sh.has('SDEstimator') && sh.has('SDEstimator.compute');
  const entries = ctx.estimates || [];
  const asks = ctx.estimateAsks || [];
  if (!has) {
    const what = sh.files.includes('src/shared/estimator.js') ? 'the estimator is there but did not define SDEstimator.compute (see its load error)' : 'the estimator is not there yet (SDEstimator.compute)';
    if (entries.length || asks.length) ctx.warn('src/shared/estimator.js', '', '', `${what}, so ${entries.length} estimate block(s) were not recomputed; output names were checked against MODELS.md §2`, 'estimates');
    else ctx.warn('src/shared/estimator.js', '', '', `${what}; estimates will be recomputed once it works`, 'estimates');
  }
  const inputNames = (() => {
    if (!has) return ESTIMATOR_INPUTS;
    for (const p of ['SDEstimator.inputs', 'SDEstimator.defaults', 'SDEstimator.INPUTS']) {
      const v = safeGet(sh, p);
      if (Array.isArray(v) && v.length) return [...new Set([...v.map((x) => (isObj(x) ? x.name || x.id : x)).filter(Boolean), ...ESTIMATOR_INPUTS])];
      if (isObj(v) && Object.keys(v).length) return [...new Set([...Object.keys(v), ...ESTIMATOR_INPUTS])];
    }
    return ESTIMATOR_INPUTS;
  })();
  const resolve = (e) => {
    const preset = e.preset != null ? ctx.loaded.presets[e.preset] : null;
    if (e.preset != null && !preset) return null;   // reported where the preset is referenced
    return { ...((preset && isObj(preset.inputs)) ? preset.inputs : {}), ...(isObj(e.inputs) ? e.inputs : {}) };
  };
  const unknownInputs = (e, inputs) => {
    for (const k of Object.keys(isObj(e.inputs) ? e.inputs : {})) if (!inputNames.includes(k)) ctx.warn(e.file, e.id, `${e.field}.inputs.${k}`, `"${k}" is not an estimator input (MODELS.md §2: ${inputNames.join(', ')})`, 'estimates');
    void inputs;
  };
  // In the page, SD.C (COURSE) exists when widgets call the estimator; give the Node context the same
  // presets and facts so an estimator that reads its default prices from COURSE.presets works here too.
  if (has) {
    const sd = sh.context.SD && typeof sh.context.SD === 'object' ? sh.context.SD : (sh.context.SD = {});
    sd.C = { ...(sd.C || {}), presets: JSON.parse(JSON.stringify((ctx.C && ctx.C.presets) || {})), facts: JSON.parse(JSON.stringify((ctx.C && ctx.C.facts) || [])) };
  }
  const compute = (inputs) => sh.call('SDEstimator.compute', inputs);
  let lastErr = null;
  for (const e of entries) {
    const inputs = resolve(e);
    if (!inputs) continue;
    unknownInputs(e, inputs);
    const expect = isObj(e.expect) ? e.expect : {};
    if (!has) {
      for (const k of Object.keys(expect)) if (!ESTIMATOR_OUTPUTS.includes(String(k).split(/[.[]/)[0])) ctx.error(e.file, e.id, `${e.field}.expect.${k}`, `"${k}" is not an estimator output (MODELS.md §2: ${ESTIMATOR_OUTPUTS.join(', ')})`, 'estimates');
      continue;
    }
    let result;
    try { result = compute(inputs); }
    catch (err) { ctx.error(e.file, e.id, e.field, `SDEstimator.compute failed on these inputs: ${err.message}`, 'estimates'); lastErr = err; continue; }
    const names = outputNames(result);
    for (const [k, want] of Object.entries(expect)) {
      const got = outputValue(result, k);
      if (got === undefined) { ctx.error(e.file, e.id, `${e.field}.expect.${k}`, `"${k}" is not an estimator output (outputs: ${names.join(', ')})`, 'estimates'); continue; }
      if (typeof want !== 'number' || !Number.isFinite(want)) { ctx.error(e.file, e.id, `${e.field}.expect.${k}`, `must be a plain number (it is ${JSON.stringify(want)}); write 115741 rather than "116K"`, 'estimates'); continue; }
      if (typeof got !== 'number' || !Number.isFinite(got)) { ctx.error(e.file, e.id, `${e.field}.expect.${k}`, `the estimator's ${k} is not a single number (${JSON.stringify(got).slice(0, 80)}); expect a numeric output or a path such as ${k}.servers or ${k}[4]`, 'estimates'); continue; }
      const diff = Math.abs(want - got);
      const ok = got === 0 ? Math.abs(want) < 1e-9 : diff <= TOLERANCE * Math.abs(got);
      if (!ok) ctx.error(e.file, e.id, `${e.field}.expect.${k}`, `the page expects ${fmt(want)} but the estimator computes ${fmt(got)} (${got ? `${((diff / Math.abs(got)) * 100).toFixed(1)}% off` : 'not zero'}; the limit is ${TOLERANCE * 100}%); fix the inputs or the quoted number`, 'estimates');
    }
  }
  void lastErr;
  // Output names asked by estimate questions and sprint presets
  let names = ESTIMATOR_OUTPUTS;
  if (has) {
    const sample = entries.map(resolve).find(Boolean) || { dau: 1000000, writesPerUser: 1, readsPerUser: 10 };
    try { names = [...new Set([...outputNames(compute(sample)), ...names])]; } catch { /* keep the documented list */ }
  }
  for (const a of asks) {
    if (!names.includes(String(a.ask).split(/[.[]/)[0])) ctx.error(a.file, a.id, a.field, `"${a.ask}" is not an estimator output (${names.join(', ')})`, 'estimates');
    else if (has && (isObj(a.inputs) || a.preset != null)) {
      const inputs = resolve(a);
      if (!inputs) continue;
      try { const v = outputValue(compute(inputs), a.ask); if (typeof v !== 'number' || !Number.isFinite(v)) ctx.error(a.file, a.id, a.field, `the estimator's ${a.ask} is not a single number for these inputs, so the learner's estimate cannot be checked`, 'estimates'); }
      catch (err) { ctx.error(a.file, a.id, a.field, `SDEstimator.compute failed on these inputs: ${err.message}`, 'estimates'); }
    }
  }
}

const fmt = (n) => (Math.abs(n) >= 1000 ? Math.round(n).toLocaleString('en-GB') : String(Number(n.toPrecision(6))));

// Recomputes every estimate the course quotes (BRIEF A13): walkthrough design.estimates and prompts[].estimate
// expect blocks must match src/shared/estimator.js within the validator's tolerance (2%), and every estimate
// question and sprint preset must ask for an output that computes to a number. Passes trivially while there is
// no content and picks new pages up automatically.
// Run: node --test tests/unit/estimates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../../tools/lib/content.mjs';
import { outputValue, TOLERANCE } from '../../tools/lib/rules-render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
await import(new URL('../../src/shared/models/00-core.js', import.meta.url));
await import(new URL('../../src/shared/estimator.js', import.meta.url));
const E = globalThis.SDEstimator;

const isObj = (x) => x != null && typeof x === 'object' && !Array.isArray(x);

/** Every expect block and every estimate ask in a loaded content tree. */
function collect(loaded) {
  const expects = [];
  const asks = [];
  for (const [id, page] of Object.entries(loaded.raw.pages || {})) {
    const es = page.data && page.data.design && page.data.design.estimates;
    if (isObj(es) && isObj(es.expect)) expects.push({ where: `${page.file} (${id}) design.estimates`, preset: es.preset, inputs: es.inputs, expect: es.expect });
  }
  for (const { data, file } of (loaded.raw.banks && loaded.raw.banks.prompts) || []) {
    if (isObj(data) && isObj(data.estimate) && isObj(data.estimate.expect)) {
      expects.push({ where: `${file} (${data.id}) estimate`, preset: data.estimate.preset, inputs: data.estimate.inputs, expect: data.estimate.expect });
    }
  }
  // Estimate questions anywhere in the YAML (quick, tryit, quizzes, reviews, checkpoints, placement).
  for (const [file, data] of Object.entries(loaded.raw.files || {})) {
    (function walk(x, at) {
      if (Array.isArray(x)) { x.forEach((y, i) => walk(y, `${at}[${i}]`)); return; }
      if (!isObj(x)) return;
      if (x.type === 'estimate' && typeof x.ask === 'string') asks.push({ where: `${file} ${at}${x.id ? ` (${x.id})` : ''}`, preset: x.preset, inputs: x.inputs, ask: x.ask });
      for (const [k, v] of Object.entries(x)) walk(v, at ? `${at}.${k}` : k);
    })(data, '');
  }
  for (const [id, p] of Object.entries(loaded.presets || {})) {
    if (Array.isArray(p.ask)) for (const a of p.ask) asks.push({ where: `${p._file} (${id}) ask`, preset: id, inputs: null, ask: a });
  }
  return { expects, asks };
}

/** Recomputes the blocks; returns readable problems (an empty list when everything matches). */
function check(loaded) {
  const { expects, asks } = collect(loaded);
  const problems = [];
  const resolve = (x) => {
    if (x.preset != null && !loaded.presets[x.preset]) { problems.push(`${x.where}: "${x.preset}" is not a preset`); return null; }
    const base = x.preset != null ? loaded.presets[x.preset].inputs || {} : {};
    return { ...base, ...(isObj(x.inputs) ? x.inputs : {}) };
  };
  // The page and the validator give the estimator COURSE.presets (for the default prices); do the same here.
  globalThis.SD = { C: { presets: JSON.parse(JSON.stringify(loaded.presets || {})) } };
  try {
    for (const x of expects) {
      const inputs = resolve(x);
      if (!inputs) continue;
      let r;
      try { r = E.compute(inputs); } catch (e) { problems.push(`${x.where}: the estimator failed: ${e.message}`); continue; }
      for (const [name, want] of Object.entries(x.expect)) {
        const got = outputValue(r, name);
        if (typeof got !== 'number' || !Number.isFinite(got)) { problems.push(`${x.where}: ${name} is not a numeric estimator output`); continue; }
        if (typeof want !== 'number') { problems.push(`${x.where}: expect.${name} must be a plain number, not ${JSON.stringify(want)}`); continue; }
        const ok = got === 0 ? Math.abs(want) < 1e-9 : Math.abs(want - got) <= TOLERANCE * Math.abs(got);
        if (!ok) problems.push(`${x.where}: expect.${name} is ${want}, but the estimator computes ${got} (${((Math.abs(want - got) / Math.abs(got || 1)) * 100).toFixed(1)}% off)`);
      }
    }
    for (const a of asks) {
      const inputs = resolve(a);
      if (!inputs || !Object.keys(inputs).length) { if (inputs) problems.push(`${a.where}: no inputs or preset to compute ${a.ask} from`); continue; }
      try {
        const v = outputValue(E.compute(inputs), a.ask);
        if (typeof v !== 'number' || !Number.isFinite(v)) problems.push(`${a.where}: ${a.ask} is not a numeric estimator output`);
      } catch (e) { problems.push(`${a.where}: the estimator failed: ${e.message}`); }
    }
  } finally { delete globalThis.SD; }
  return { problems, expects: expects.length, values: expects.reduce((n, x) => n + Object.keys(x.expect).length, 0), asks: asks.length };
}

test('every estimate quoted in the course matches the estimator', (t) => {
  const loaded = loadContent({ dev: true, root: ROOT });
  const r = check(loaded);
  t.diagnostic(`${r.expects} expect block(s) with ${r.values} value(s), ${r.asks} estimate question(s) and sprint ask(s) checked`);
  assert.deepEqual(r.problems, []);
});

test('the collector finds walkthrough and prompt estimates (pipeline fixture)', () => {
  const loaded = loadContent({ dev: true, root: path.join(ROOT, 'tests', 'fixtures', 'content') });
  const r = check(loaded);
  assert.equal(r.expects, 2, 'one walkthrough and one prompt');
  assert.ok(r.asks >= 2, 'the fixture has estimate questions and a sprint preset');
  assert.deepEqual(r.problems, []);
  // A wrong number is caught.
  const page = Object.values(loaded.raw.pages).find((p) => p.data.design);
  page.data.design.estimates.expect.peakReadQps = 500;
  assert.match(check(loaded).problems.join('\n'), /expect\.peakReadQps is 500, but the estimator computes 347\.2/);
});

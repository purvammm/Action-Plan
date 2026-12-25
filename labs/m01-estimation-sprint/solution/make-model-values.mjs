#!/usr/bin/env node
// Course maintainers only: computes the model values of the M1 lab's estimation sprint with the course's own
// estimator (src/shared/estimator.js) from the sprint presets in src/content/presets.yaml (sprint-01 … sprint-10,
// each with `prompt` and `ask`), and writes the files that depend on them:
//
//   starter/estimates.csv        the learner's worksheet: one row per prompt and asked output, estimate empty
//   starter/prompts.md           the ten prompts, for reading away from the course app
//   check/model-ranges.csv       model value and factor-of-two range per row (read by verify.sh and verify.ps1)
//   solution/estimates.csv       the worksheet filled with the model values, rounded to three figures
//   solution/worked-answers.md   the estimator's arithmetic for every asked number
//
// Run from anywhere inside the course repository (it needs src/ and node_modules/):
//   node labs/m01-estimation-sprint/solution/make-model-values.mjs           write the files
//   node labs/m01-estimation-sprint/solution/make-model-values.mjs --check   exit 1 if any file is out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as yaml from 'js-yaml';

const LAB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(LAB, '..', '..');
await import(pathToFileURL(path.join(ROOT, 'src/shared/models/00-core.js')).href);
await import(pathToFileURL(path.join(ROOT, 'src/shared/estimator.js')).href);
const E = globalThis.SDEstimator;
const presets = yaml.load(fs.readFileSync(path.join(ROOT, 'src/content/presets.yaml'), 'utf8'));
const sprints = presets.filter((p) => /^sprint-\d+$/.test(p.id) && p.prompt && p.ask).sort((a, b) => a.id.localeCompare(b.id));
if (sprints.length !== 10) throw new Error(`expected 10 sprint presets in src/content/presets.yaml, found ${sprints.length}`);

// How each asked output is named, which unit the worksheet uses and which parser family verify applies.
const FAMILY_UNIT = { qps: 'requests a second', bytes: 'bytes', rate: 'bytes a second', gbmonth: 'GB a month', count: 'servers', inr: 'rupees a month' };
const ASK = {
  writeQps: ['Average write QPS', 'qps'],
  peakWriteQps: ['Peak write QPS', 'qps'],
  peakReadQps: ['Peak read QPS', 'qps'],
  peakQps: ['Peak total QPS (reads and writes)', 'qps'],
  storageYear1: ['Storage added in the first year', 'bytes'],
  storageTotal: [null, 'bytes'],
  ingressBps: ['Average upload (ingress) bandwidth', 'rate'],
  peakEgressBps: ['Peak egress bandwidth', 'rate'],
  egressGbMonth: ['Egress a month', 'gbmonth'],
  cacheBytes: ['Cache memory', 'bytes'],
  servers: ['Application servers', 'count'],
  costMonthlyInr: ['Rough monthly cost', 'inr'],
};
// The formula lines that lead to each output (direct dependencies; collected recursively).
const DEPS = {
  readsPerDay: [], writeQps: ['writesPerDay'], readQps: ['readsPerDay'], totalQps: ['writeQps', 'readQps'],
  peakWriteQps: ['writeQps'], peakReadQps: ['readQps'], peakQps: ['totalQps'], storageYear1: ['writesPerDay'],
  storageByYear: ['storageYear1'], storageTotal: ['storageByYear'], ingressBps: ['writeQps'], egressBps: ['readQps'],
  peakEgressBps: ['egressBps'], egressGbMonth: ['egressBps'], cacheBytes: ['readsPerDay'], servers: ['peakQps'],
  'costBreakdown.servers': ['servers'], 'costBreakdown.storage': ['storageYear1'], 'costBreakdown.egress': ['egressGbMonth'],
  'costBreakdown.cache': ['cacheBytes'],
  costMonthlyInr: ['costBreakdown.servers', 'costBreakdown.storage', 'costBreakdown.egress', 'costBreakdown.cache'],
};

/** "after 5 years", "held for 30 days", "held for 3 months" from the preset's retention. */
function retentionText(r) {
  const y = r.resolved.retentionYears;
  if (y >= 1) return `after ${y} year${y === 1 ? '' : 's'}`;
  const days = Math.round(y * 365);
  const months = days / 30.4375;
  if (Math.abs(months - Math.round(months)) < 0.02 && Math.round(months) >= 2) return `held for ${Math.round(months)} months`;
  return `held for ${days} days`;
}
const whatOf = (ask, r) => (ask === 'storageTotal' ? `Storage ${retentionText(r)}` : ASK[ask][0]);

/** Three significant figures without an exponent: 11574.07 → "11.6", 3000 → "3000". */
function sig3(x) {
  const v = Number(x.toPrecision(3));
  return v >= 100 ? String(Math.round(v)) : String(v);
}
/** The model value written the way a candidate would say it, in a form verify reads back. */
function spoken(value, fam) {
  const v = value;
  switch (fam) {
    case 'qps': case 'count':
      if (v >= 1e6) return `${sig3(v / 1e6)} million`;
      if (v >= 1e4) return `${sig3(v / 1e3)}k`;
      return sig3(v);
    case 'bytes': {
      const units = [[1e15, 'PB'], [1e12, 'TB'], [1e9, 'GB'], [1e6, 'MB'], [1e3, 'KB']];
      const [d, u] = units.find(([f]) => v >= f) || [1, 'B'];
      return `${sig3(v / d)} ${u}`;
    }
    case 'rate': {
      const units = [[1e12, 'TB/s'], [1e9, 'GB/s'], [1e6, 'MB/s'], [1e3, 'KB/s']];
      const [d, u] = units.find(([f]) => v >= f) || [1, 'B/s'];
      return `${sig3(v / d)} ${u}`;
    }
    case 'gbmonth': return v >= 1e6 ? `${sig3(v / 1e6)} million` : sig3(v);
    case 'inr':
      if (v >= 1e7) return `${sig3(v / 1e7)} crore`;
      if (v >= 1e5) return `${sig3(v / 1e5)} lakh`;
      return sig3(v);
    default: throw new Error(`unknown family ${fam}`);
  }
}
const csvCell = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const csvLine = (cells) => cells.map(csvCell).join(',');

// ---------------------------------------------------------------- compute
const rows = [];
for (const p of sprints) {
  const r = E.compute(p.inputs);
  if (r.warnings.length) throw new Error(`${p.id}: ${r.warnings.join('; ')}`);
  for (const ask of p.ask) {
    if (!ASK[ask]) throw new Error(`${p.id}: no worksheet unit for the output "${ask}"; add it to ASK`);
    const value = r[ask];
    if (!Number.isFinite(value) || value <= 0) throw new Error(`${p.id}: ${ask} is ${value}`);
    rows.push({ p, r, ask, value, fam: ASK[ask][1], what: whatOf(ask, r) });
  }
}

// ---------------------------------------------------------------- files
const header = 'prompt,output,what,unit,estimate';
const starterCsv = [header, ...rows.map((x) => csvLine([x.p.id, x.ask, x.what, FAMILY_UNIT[x.fam], '']))].join('\n') + '\n';
const solutionCsv = [header, ...rows.map((x) => csvLine([x.p.id, x.ask, x.what, FAMILY_UNIT[x.fam], spoken(x.value, x.fam)]))].join('\n') + '\n';
const rangesCsv = ['prompt,title,output,unit,family,model,low,high,display',
  ...rows.map((x) => csvLine([x.p.id, x.p.title, x.ask, FAMILY_UNIT[x.fam], x.fam, String(x.value), String(x.value / 2), String(x.value * 2), E.format(x.ask, x.value)]))].join('\n') + '\n';

const HOW = {
  qps: 'in requests a second, such as `12k` or `11600`',
  bytes: 'as a size, such as `12 TB`, `2.5 PB` or `135 GB`',
  rate: 'in bytes a second, such as `1.5 GB/s`, or in bits a second, such as `12 Gbit/s`',
  gbmonth: 'in GB a month, such as `3000` or `12 million`',
  count: 'as a number of servers, such as `20`',
  inr: 'in rupees a month, such as `3.7 lakh` or `1.7 crore`',
};
const promptsMd = [
  '<!-- Generated by solution/make-model-values.mjs from src/content/presets.yaml (sprint-01 to sprint-10); do not edit by hand -->',
  '# The ten estimation prompts',
  '',
  'These are the prompts of the estimation sprint. In the course app they are under **Practice → Estimation sprints**, one page per prompt with a timer, where you commit each number and then see the model value and its factor-of-two band.',
  '',
  'Give each prompt about two minutes. Write your numbers in `estimates.csv` first, then type them into the sprint page. Round hard: within a factor of two of the model value counts.',
  '',
  ...sprints.flatMap((p) => {
    const mine = rows.filter((x) => x.p === p);
    return [
      `## ${p.title}`, '',
      p.prompt, '',
      p.source ? `Calibration source: ${p.source}${p.checked ? `, checked ${p.checked}` : ''}.\n` : null,
      'Estimate:', '',
      ...mine.map((x) => `- ${x.what}, ${HOW[x.fam]} (row \`${p.id},${x.ask}\`)`), '',
    ].filter((l) => l !== null);
  }),
].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';

function linesFor(r, ask) {
  const want = new Set();
  const visit = (name) => {
    if (want.has(name)) return;
    want.add(name);
    let deps = DEPS[name] || [];
    if (name === 'readsPerDay' && r.resolved.readsPerDay == null && r.resolved.readsPerWrite != null) deps = ['writesPerDay'];
    deps.forEach(visit);
  };
  visit(ask);
  return r.formulas.filter((f) => want.has(f.name));
}
const worked = [
  '<!-- Generated by solution/make-model-values.mjs with src/shared/estimator.js; do not edit by hand -->',
  '# Worked answers: the estimation sprint',
  '',
  'Every model value below comes from the course\'s estimation calculator (`src/shared/estimator.js`, real arithmetic) with the inputs of the sprint preset. The accepted range is half to twice the model value. When your number missed, find the first line where your working differed: that is usually a unit (bits and bytes, a day and a second, GB and TB) or a factor the prompt states (the peak, the copies, the index overhead, the retention).',
  '',
  ...sprints.flatMap((p) => {
    const r = E.compute(p.inputs);
    return [
      `## ${p.title}`, '',
      `> ${p.prompt}`, '',
      ...rows.filter((x) => x.p === p).flatMap((x) => [
        `### ${x.what}: ${E.format(x.ask, x.value)}`, '',
        `Accepted: ${E.format(x.ask, x.value / 2)} to ${E.format(x.ask, x.value * 2)}.`, '',
        ...linesFor(r, x.ask).map((f) => `- ${f.label}: ${f.formula}`), '',
      ]),
    ];
  }),
].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';

const outputs = {
  'starter/estimates.csv': starterCsv,
  'starter/prompts.md': promptsMd,
  'check/model-ranges.csv': rangesCsv,
  'solution/estimates.csv': solutionCsv,
  'solution/worked-answers.md': worked,
};

const check = process.argv.includes('--check');
let stale = 0;
for (const [rel, text] of Object.entries(outputs)) {
  const abs = path.join(LAB, rel);
  const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (current === text) { console.log(`up to date  ${rel}`); continue; }
  if (check) { console.log(`OUT OF DATE ${rel}`); stale++; continue; }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
  console.log(`wrote       ${rel}`);
}
console.log(`${rows.length} numbers from ${sprints.length} prompts, computed with SDEstimator v${E.version}`);
if (stale) { console.log(`${stale} file(s) differ from the estimator's values: run without --check to rewrite them`); process.exitCode = 1; }

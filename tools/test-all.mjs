#!/usr/bin/env node
// npm test: every check in order, then a summary (BRIEF B9).
//
//   node tools/test-all.mjs                       all steps
//   node tools/test-all.mjs --skip e2e            skip steps (repeat --skip or use a comma list: --skip examples,e2e)
//   node tools/test-all.mjs --only unit,validate  run only these steps
//   node tools/test-all.mjs --dev                 validate and build in dev mode (content not written yet is a warning)
//   node tools/test-all.mjs --list                list the steps
//   npm test -- --skip e2e
//
// Steps: unit (node --test tests/unit/*.test.*), validate, examples (run-examples --check), models
// (tools/compare-models.mjs, if present), labdocs (gen-lab-docs --check), build, e2e (tests/e2e/run.mjs: it builds the
// course once into a scratch folder, --dev with --dev and a full build otherwise, and runs every browser suite on it).
// Every step runs even when an earlier one fails; the exit code is 1 when any step failed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from './lib/content.mjs';

const args = process.argv.slice(2);
const listOf = (flag) => args.flatMap((a, i) => (args[i - 1] === flag ? a.split(',') : a.startsWith(`${flag}=`) ? a.slice(flag.length + 1).split(',') : [])).map((s) => s.trim()).filter(Boolean);
const skip = new Set(listOf('--skip'));
const only = new Set(listOf('--only'));
const dev = args.includes('--dev');

function unitFiles() {
  const dir = path.join(ROOT, 'tests', 'unit');
  const out = [];
  (function rec(d) {
    if (!fs.existsSync(d)) return;
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) { if (ent.name !== 'fixtures') rec(p); }
      else if (/\.test\.(mjs|cjs|js)$/.test(ent.name)) out.push(path.relative(ROOT, p));
    }
  })(dir);
  return out;
}

const node = process.execPath;
const STEPS = [
  { name: 'unit', what: 'unit tests', cmd: () => { const f = unitFiles(); return f.length ? [node, '--test', ...f] : null; }, missing: 'no tests/unit/*.test.mjs files' },
  { name: 'validate', what: 'content validator', cmd: () => [node, 'tools/validate.mjs', ...(dev ? ['--dev'] : [])] },
  { name: 'examples', what: 'example runner (compare with recordings)', cmd: () => [node, 'tools/run-examples.mjs', '--check'] },
  { name: 'models', what: 'JS models against the Java mirrors', cmd: () => (fs.existsSync(path.join(ROOT, 'tools', 'compare-models.mjs')) ? [node, 'tools/compare-models.mjs'] : null), missing: 'tools/compare-models.mjs is not there yet' },
  { name: 'labdocs', what: 'lab READMEs up to date', cmd: () => [node, 'tools/gen-lab-docs.mjs', '--check'] },
  { name: 'sprint', what: 'M1 lab model ranges match the estimator', cmd: () => (fs.existsSync(path.join(ROOT, 'labs', 'm01-estimation-sprint', 'solution', 'make-model-values.mjs')) ? [node, 'labs/m01-estimation-sprint/solution/make-model-values.mjs', '--check'] : null), missing: 'the M1 lab is not there yet' },
  { name: 'build', what: `build system-design-course.html${dev ? ' (dev)' : ''}`, cmd: () => [node, 'tools/build.mjs', ...(dev ? ['--dev'] : [])] },
  { name: 'e2e', what: `browser tests on a scratch build${dev ? ' (dev)' : ''}`, cmd: () => (fs.existsSync(path.join(ROOT, 'tests', 'e2e', 'run.mjs')) ? [node, 'tests/e2e/run.mjs', ...(dev ? [] : ['--full'])] : null), missing: 'tests/e2e/run.mjs is not there yet' },
];

const unknown = [...skip, ...only].filter((s) => !STEPS.some((x) => x.name === s));
if (unknown.length) { console.error(`Unknown step(s): ${unknown.join(', ')}. Steps: ${STEPS.map((s) => s.name).join(', ')}`); process.exit(2); }
if (args.includes('--list')) { for (const s of STEPS) console.log(`${s.name.padEnd(9)} ${s.what}`); process.exit(0); }

const run = (argv) => new Promise((resolve) => {
  const child = spawn(argv[0], argv.slice(1), { cwd: ROOT, stdio: 'inherit', env: process.env });
  child.on('error', (e) => { console.error(e.message); resolve(1); });
  child.on('close', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
});

const results = [];
const t0 = Date.now();
for (const step of STEPS) {
  if (skip.has(step.name) || (only.size && !only.has(step.name))) { results.push({ step, status: 'skipped', note: only.size ? 'not in --only' : '--skip' }); continue; }
  const argv = step.cmd();
  if (!argv) { results.push({ step, status: 'not run', note: step.missing }); continue; }
  const shown = argv.map((a) => (a === node ? 'node' : a)).join(' ');
  console.log(`\n━━ ${step.name}: ${step.what}\n$ ${shown.length > 160 ? `${shown.slice(0, 157)}...` : shown}`);
  const s = Date.now();
  const code = await run(argv);
  results.push({ step, status: code === 0 ? 'passed' : 'failed', note: code === 0 ? '' : `exit code ${code}`, ms: Date.now() - s });
}

const sec = (ms) => (ms == null ? '' : `${(ms / 1000).toFixed(1)} s`);
console.log('\n━━ summary');
for (const r of results) console.log(`  ${r.status === 'passed' ? '✓' : r.status === 'failed' ? '✗' : '–'} ${r.step.name.padEnd(9)} ${r.status.padEnd(8)} ${sec(r.ms).padStart(7)}  ${r.note || r.step.what}`);
const failed = results.filter((r) => r.status === 'failed');
console.log(`\n${failed.length ? `✗ ${failed.length} step(s) failed: ${failed.map((r) => r.step.name).join(', ')}` : '✓ all steps that ran passed'} in ${sec(Date.now() - t0)}${dev ? ' (dev mode)' : ''}`);
process.exitCode = failed.length ? 1 : 0;

#!/usr/bin/env node
// Browser tests in one go: builds the course once into a scratch folder and runs every suite against that file.
//   node tests/e2e/run.mjs                      build with --dev (content that is not written yet is only a warning)
//   node tests/e2e/run.mjs --full               a full build instead: validation errors stop the run
//   node tests/e2e/run.mjs --html <file>        test an existing build of the course instead of building one
//   node tests/e2e/run.mjs --only smoke-core,canvas   run some suites (repeat --only or use a comma list)
//   node tests/e2e/run.mjs --out <folder>       keep the builds in <folder> (default: a temporary folder, removed after)
//   node tests/e2e/run.mjs --list               list the suites
// Suites: smoke-core, learn, widgets-a, widgets-b, canvas (each takes the HTML path as its argument; learn also gets
// the fixture course, built here with --dev from tests/fixtures/content). Each suite's output is shown as it runs,
// then a summary of the checks passed per suite. Exits with 1 when a build or any suite fails.
// Environment: SD_SHOTS=<folder> and the suites' other variables are passed through.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const node = process.execPath;
const args = process.argv.slice(2);
const valueOf = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
const listOf = (flag) => args.flatMap((a, i) => (args[i - 1] === flag ? a.split(',') : a.startsWith(`${flag}=`) ? a.slice(flag.length + 1).split(',') : [])).map((s) => s.trim()).filter(Boolean);

const SUITES = [
  { name: 'smoke-core', file: 'smoke-core.mjs', what: 'app core: first run, storage, other tabs, layouts, keyboard, print, axe' },
  { name: 'learn', file: 'learn.mjs', what: 'content screens on the fixture course and the real course', fixture: true },
  { name: 'widgets-a', file: 'widgets-a.mjs', what: 'estimator, latency, load balancer and cache widgets' },
  { name: 'widgets-b', file: 'widgets-b.mjs', what: 'ring, quorum, shards and rate-limiter widgets' },
  { name: 'canvas', file: 'canvas.mjs', what: 'design canvas and timed mock round' },
];
if (args.includes('--list')) { for (const s of SUITES) console.log(`${s.name.padEnd(11)} ${s.what}`); process.exit(0); }
const only = new Set(listOf('--only'));
const unknown = [...only].filter((n) => !SUITES.some((s) => s.name === n));
if (unknown.length) { console.error(`Unknown suite(s): ${unknown.join(', ')}. Suites: ${SUITES.map((s) => s.name).join(', ')}`); process.exit(2); }
const suites = SUITES.filter((s) => !only.size || only.has(s.name));
const full = args.includes('--full');
const given = valueOf('--html');
if (args.includes('--html') && !given) { console.error('--html needs a file'); process.exit(2); }
if (given && !fs.existsSync(given)) { console.error(`--html ${given}: no such file`); process.exit(2); }
const keep = valueOf('--out');
const OUT = keep ? path.resolve(keep) : fs.mkdtempSync(path.join(os.tmpdir(), 'sd-e2e-'));
fs.mkdirSync(OUT, { recursive: true });

const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
/** Runs a command with its output shown live; resolves { code, tail } (tail: the last lines of stdout). */
function run(argv) {
  return new Promise((resolve) => {
    let tail = '';
    const child = spawn(argv[0], argv.slice(1), { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (b) => { process.stdout.write(b); tail = (tail + b.toString()).slice(-4000); });
    child.stderr.on('data', (b) => process.stderr.write(b));
    child.on('error', (e) => { console.error(e.message); resolve({ code: 1, tail }); });
    child.on('close', (code, signal) => resolve({ code: code ?? (signal ? 1 : 0), tail }));
  });
}
const shown = (argv) => argv.map((a) => (a === node ? 'node' : path.isAbsolute(a) && a.startsWith(ROOT) ? path.relative(ROOT, a) : a)).join(' ');

const rows = [];
const t0 = Date.now();
async function build(label, out, extra) {
  const argv = [node, 'tools/build.mjs', ...extra, '--out', out];
  console.log(`\n━━ build: ${label}\n$ ${shown(argv)}`);
  const s = Date.now();
  const r = await run(argv);
  rows.push({ name: `build ${label}`, ok: r.code === 0 && fs.existsSync(out), note: r.code === 0 ? path.relative(ROOT, out) : `exit code ${r.code}`, ms: Date.now() - s });
  return r.code === 0 && fs.existsSync(out);
}

let failed = false;
try {
  const course = given ? path.resolve(given) : path.join(OUT, 'course.html');
  let ok = !!given || (await build(full ? 'course' : 'course (--dev)', course, full ? [] : ['--dev']));
  const fixture = path.join(OUT, 'fixture.html');
  if (ok && suites.some((s) => s.fixture)) ok = await build('fixture course (--dev)', fixture, ['--dev', '--root', path.join(ROOT, 'tests', 'fixtures', 'content')]);
  if (!ok) {
    failed = true;
    for (const s of suites) rows.push({ name: s.name, ok: false, note: 'not run: the build failed' });
  } else {
    for (const s of suites) {
      const argv = [node, path.join('tests', 'e2e', s.file), ...(s.fixture ? [fixture, course] : [course])];
      console.log(`\n━━ ${s.name}: ${s.what}\n$ ${shown(argv)}`);
      const st = Date.now();
      const r = await run(argv);
      const counts = [...r.tail.matchAll(/(\d+) of (\d+) checks passed/g)].pop();
      const note = counts ? `${counts[1]} of ${counts[2]} checks passed` : 'no summary line';
      const passed = r.code === 0 && !!counts && counts[1] === counts[2];
      if (!passed) failed = true;
      rows.push({ name: s.name, ok: passed, note: r.code === 0 ? note : `${note} (exit code ${r.code})`, ms: Date.now() - st });
    }
  }
} finally {
  if (!keep) fs.rmSync(OUT, { recursive: true, force: true });
}

console.log('\n━━ summary');
for (const r of rows) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name.padEnd(30)} ${r.ms != null ? sec(r.ms).padStart(7) : ''.padStart(7)}  ${r.note}`);
const bad = rows.filter((r) => !r.ok);
console.log(`\n${bad.length ? `✗ ${bad.length} of ${rows.length} failed: ${bad.map((r) => r.name).join(', ')}` : `✓ every build and suite passed`} in ${sec(Date.now() - t0)}${full ? ' (full build)' : given ? '' : ' (dev build)'}${keep ? `; builds kept in ${path.relative(process.cwd(), OUT) || OUT}` : ''}`);
process.exit(failed || bad.length ? 1 : 0);

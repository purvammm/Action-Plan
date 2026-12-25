#!/usr/bin/env node
// Cross-checks the JavaScript models against their Java mirrors (BRIEF A13, docs/MODELS.md §10).
//
//   node tools/compare-models.mjs            build each Java solution in a scratch copy, run its ModelDump, replay
//                                            every case in the JS models, print a table; exit 1 on any difference
//   node tools/compare-models.mjs --only ring,lru      only these models (ring, quorum, lru, limiter)
//   node tools/compare-models.mjs --rebuild  ignore the build cache (rebuild even if the sources did not change)
//   node tools/compare-models.mjs --json     print the comparison as JSON
//
// Each solution folder is copied to /projects/sandbox/.work/compare-models/<name>/ (or $SD_COMPARE_DIR, or the
// system temp folder off the sandbox) and built there with `./mvnw -q -B -DskipTests package`, so no target/
// folder appears in the repository. A build is reused while the solution's files are unchanged. The dumps print
// each case's parameters in the JS models' terms; this script recomputes the result with src/shared/models and
// compares the two field by field.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const onlyArg = args.find((a, i) => args[i - 1] === '--only' || a.startsWith('--only='));
const only = onlyArg ? new Set((onlyArg.startsWith('--only=') ? onlyArg.slice(7) : onlyArg).split(',').map((s) => s.trim())) : null;

const SOLUTIONS = [
  { name: 'm04-shard-it-yourself', dir: 'labs/m04-shard-it-yourself/solution', main: 'example.sangam.shard.ModelDump', models: ['ring', 'quorum'] },
  { name: 'mc-01-lru-cache', dir: 'labs/mc/01-lru-cache/solution', main: 'example.sangam.lru.LruModelDump', models: ['lru'] },
  { name: 'mc-02-rate-limiter', dir: 'labs/mc/02-rate-limiter/solution', main: 'example.sangam.ratelimit.LimiterModelDump', models: ['limiter'] },
];
const KNOWN = new Set(SOLUTIONS.flatMap((s) => s.models));
if (only) for (const m of only) if (!KNOWN.has(m)) { console.error(`Unknown model "${m}"; use ${[...KNOWN].join(', ')}`); process.exit(2); }

function workDir() {
  if (process.env.SD_COMPARE_DIR) return path.resolve(process.env.SD_COMPARE_DIR);
  const sandbox = '/projects/sandbox/.work';
  if (fs.existsSync(sandbox)) return path.join(sandbox, 'compare-models');
  return path.join(os.tmpdir(), 'sd-compare-models');
}

// ---------------------------------------------------------------- the JS models
async function loadModels() {
  const dir = path.join(ROOT, 'src', 'shared', 'models');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) await import(pathToFileURL(path.join(dir, f)).href);
  return globalThis.SDModels;
}

// Each function turns a case's params into the same result shape the Java dump prints.
const JS = {
  ring(M, p) {
    const R = M.ring;
    const keys = R.keys(p.keySeed, p.count);
    const cmp = R.compare({ nodes: p.nodes, vnodes: p.vnodes, keys, add: p.add, remove: p.remove });
    const ring = R.build(p.nodes, p.vnodes);
    const after = R.build(cmp.next, p.vnodes);
    const pick = (x) => ({ before: x.before, after: x.after, moved: x.moved });
    return {
      ring: pick(cmp.ring), modulo: pick(cmp.modulo), rendezvous: pick(cmp.rendezvous),
      arcsBefore: R.arcs(ring), arcsAfter: R.arcs(after),
      owners: Object.fromEntries(keys.slice(0, 25).map((k) => [k, R.owner(ring, k)])),
      replicas: Object.fromEntries(keys.slice(0, 10).map((k) => [k, R.replicas(ring, k, 3)])),
    };
  },
  quorum(M, p) {
    const r = M.quorum.simulate(p);
    const results = {}, expected = {};
    for (const o of r.snapshot.ops) if (o.type === 'read' && o.result) { results[o.id] = o.result; expected[o.id] = o.expected; }
    return { reads: r.reads, results, expected, writes: r.writes, lost: r.lost };
  },
  lru(M, p) {
    const ops = M.cache.ops(p.seed, p);
    const r = M.cache.replay('lru', p.capacity, ops);
    return { evictions: r.evictions, hits: r.hits, size: r.size, order: r.order };
  },
  limiter(M, p) {
    const L = M.limiter;
    const tr = L.trace(p.seed, p);
    const out = {};
    for (const a of L.algorithms) out[a] = L.decide(a, p, tr).map((x) => (x ? '1' : '0')).join('');
    return out;
  },
};

// ---------------------------------------------------------------- comparing
/** Differences between two JSON values: [{ path, java, js }]; numbers equal within 1e-9 relative. */
function diff(a, b, at = '', out = []) {
  if (out.length >= 5) return out;
  if (typeof a === 'number' && typeof b === 'number') {
    if (a !== b && Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))) out.push({ path: at, java: a, js: b });
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) { out.push({ path: `${at}.length`, java: a.length, js: b.length }); return out; }
    a.forEach((x, i) => diff(x, b[i], `${at}[${i}]`, out));
    return out;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a)) out.push({ path: `${at}.${k}`, java: undefined, js: b[k] });
      else if (!(k in b)) out.push({ path: `${at}.${k}`, java: a[k], js: undefined });
      else diff(a[k], b[k], `${at}.${k}`, out);
    }
    return out;
  }
  if (a !== b) out.push({ path: at, java: a, js: b });
  return out;
}
const short = (v) => { const s = JSON.stringify(v); return s === undefined ? 'missing' : s.length > 60 ? `${s.slice(0, 57)}...` : s; };

// ---------------------------------------------------------------- building and running Java
function digest(dir) {
  const h = crypto.createHash('sha256');
  (function rec(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
      if (e.name === 'target') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else h.update(path.relative(dir, p)).update('\0').update(fs.readFileSync(p)).update('\0');
    }
  })(dir);
  return h.digest('hex');
}

function copyDir(from, to) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  fs.cpSync(from, to, { recursive: true, filter: (src) => path.basename(src) !== 'target' });
}

function run(cmd, argv, opts) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) return { code: 127, out: '', err: String(r.error.message || r.error) };
  return { code: r.status == null ? 1 : r.status, out: r.stdout || '', err: r.stderr || '' };
}

// Several people may run the tests at once: a lock directory per solution serialises the copy, build and run.
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function withLock(dir, fn) {
  const lock = `${dir}.lock`;
  const deadline = Date.now() + 10 * 60 * 1000;
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let stale = false;
      try { stale = Date.now() - fs.statSync(lock).mtimeMs > 15 * 60 * 1000; } catch { /* just released */ }
      if (stale) { fs.rmSync(lock, { recursive: true, force: true }); continue; }
      if (Date.now() > deadline) return { error: `another compare-models run has held ${lock} for 10 minutes; remove it if no run is active` };
      sleep(250);
    }
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

function javaDump(sol, base) {
  return withLock(path.join(base, sol.name), () => javaDumpUnlocked(sol, base));
}

function javaDumpUnlocked(sol, base) {
  const src = path.join(ROOT, sol.dir);
  if (!fs.existsSync(path.join(src, 'pom.xml'))) return { error: `${sol.dir}/pom.xml not found` };
  const work = path.join(base, sol.name);
  const sum = digest(src);
  const stamp = path.join(work, '.sd-compare-sha');
  const cached = !flag('--rebuild') && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === sum && fs.existsSync(path.join(work, 'target', 'classes'));
  if (!cached) {
    copyDir(src, work);
    const mvnw = path.join(work, 'mvnw');
    const useWrapper = fs.existsSync(mvnw);
    if (useWrapper) fs.chmodSync(mvnw, 0o755);
    const b = run(useWrapper ? './mvnw' : 'mvn', ['-q', '-B', '-DskipTests', 'package'], { cwd: work, env: process.env });
    if (b.code !== 0) return { error: `build failed (${useWrapper ? './mvnw' : 'mvn'} -q -B -DskipTests package in ${work}):\n${(b.out + b.err).trim().split('\n').slice(-25).join('\n')}` };
    fs.writeFileSync(stamp, sum);
  }
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
  const r = run(java, ['-cp', path.join(work, 'target', 'classes'), sol.main], { cwd: work, env: process.env });
  if (r.code !== 0) return { error: `${sol.main} exited with ${r.code}:\n${(r.out + r.err).trim().split('\n').slice(-15).join('\n')}` };
  try { return { dump: JSON.parse(r.out), cached }; } catch (e) { return { error: `${sol.main} did not print JSON: ${e.message}\n${r.out.slice(0, 300)}` }; }
}

// ---------------------------------------------------------------- main
async function main() {
  const M = await loadModels();
  const base = workDir();
  fs.mkdirSync(base, { recursive: true });
  const rows = [];
  let failures = 0;
  for (const sol of SOLUTIONS) {
    const models = sol.models.filter((m) => !only || only.has(m));
    if (!models.length) continue;
    const t0 = Date.now();
    const res = javaDump(sol, base);
    if (res.error) {
      failures++;
      rows.push({ model: models.join(', '), name: `(${sol.dir})`, ok: false, note: res.error });
      continue;
    }
    for (const model of models) {
      const cases = res.dump[model];
      if (!Array.isArray(cases) || !cases.length) {
        failures++;
        rows.push({ model, name: `(${sol.main})`, ok: false, note: `the dump has no "${model}" cases` });
        continue;
      }
      for (const c of cases) {
        let js, error;
        try { js = JS[model](M, c.params); } catch (e) { error = `the JS model threw: ${e.message}`; }
        const d = error ? [] : diff(c.result, js);
        const ok = !error && d.length === 0;
        if (!ok) failures++;
        rows.push({ model, name: c.name, ok, note: error || (d.length ? d.map((x) => `${x.path || '(root)'}: Java ${short(x.java)}, JS ${short(x.js)}`).join('; ') : summary(model, c.result)) });
      }
    }
    rows.push({ sep: true, ms: Date.now() - t0, cached: res.cached, sol });
  }
  if (flag('--json')) { process.stdout.write(JSON.stringify(rows.filter((r) => !r.sep), null, 2) + '\n'); process.exitCode = failures ? 1 : 0; return; }
  const w1 = Math.max(5, ...rows.filter((r) => !r.sep).map((r) => r.model.length));
  const w2 = Math.max(4, ...rows.filter((r) => !r.sep).map((r) => r.name.length));
  console.log(`${'model'.padEnd(w1)}  ${'case'.padEnd(w2)}  result     details`);
  console.log(`${'-'.repeat(w1)}  ${'-'.repeat(w2)}  ---------  ${'-'.repeat(40)}`);
  for (const r of rows) {
    if (r.sep) { console.log(`${''.padEnd(w1)}  ${`(${r.sol.dir}: ${r.cached ? 'cached build' : 'built'}, ${(r.ms / 1000).toFixed(1)} s)`}`); continue; }
    console.log(`${r.model.padEnd(w1)}  ${r.name.padEnd(w2)}  ${r.ok ? 'equal    ' : 'DIFFERENT'}  ${r.note.split('\n').join(`\n${' '.repeat(w1 + w2 + 15)}`)}`);
  }
  const total = rows.filter((r) => !r.sep).length;
  console.log(`\n${failures ? `✗ ${failures} of ${total} case(s) differ or failed` : `✓ all ${total} cases equal`} (Java builds in ${base})`);
  process.exitCode = failures ? 1 : 0;
}

function summary(model, r) {
  switch (model) {
    case 'ring': return `moved ${r.ring.moved} (modulo ${r.modulo.moved}, rendezvous ${r.rendezvous.moved})`;
    case 'quorum': { const v = Object.values(r.reads); return `${v.filter((x) => x === 'stale').length} stale, ${v.filter((x) => x === 'failed').length} failed of ${v.length} reads; ${r.lost.length} lost writes`; }
    case 'lru': return `${r.evictions.length} evictions, ${r.hits.length} hits`;
    case 'limiter': return Object.entries(r).map(([k, v]) => `${k.replace(/-([a-z])/g, (m, x) => x.toUpperCase())} ${[...v].filter((x) => x === '1').length}/${v.length}`).join(', ');
    default: return '';
  }
}

await main();

#!/usr/bin/env node
// Example runner. Executes every runnable example in the content and stores the real output,
// which the page shows next to the code. In --check mode it re-runs and compares instead.
//
//   node tools/run-examples.mjs --module m06        run (and record) every example of module m06
//   node tools/run-examples.mjs --only m06-l1-ls     run the group (lesson or lab) that contains this id
//   node tools/run-examples.mjs --part reference     run examples in cheat sheets, pages, designs ...
//   node tools/run-examples.mjs --check [--module m06]   re-run and compare with the stored outputs
//   node tools/run-examples.mjs --list [--module m06]    list runnables without running
// Options: --jobs 4 (groups in parallel), --keep (keep work directories for debugging)
//
// Outputs are stored in src/content/generated/outputs/<group id>.json (one file per group, so
// writers working on different lessons never overwrite each other).
// Groups: each lesson, lab, review, checkpoint, page or cheat sheet is one group. A group gets
// one fresh working directory and, if any of its runs needs it, one fresh AWS Emulator process.
// Within a group, "file" tabs/blocks are written and "run" blocks executed in document order.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { loadContent, ROOT, OUTPUTS_DIR } from './load-content.mjs';

const args = process.argv.slice(2);
const argVal = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const CHECK = args.includes('--check');
const LIST = args.includes('--list');
const KEEP = args.includes('--keep');
const onlyModule = argVal('--module');
const onlyId = argVal('--only');
const onlyPart = argVal('--part');
const JOBS = parseInt(argVal('--jobs') || '4', 10);

const EMULATOR_BIN = process.env.EMULATOR_BIN || 'aws-emulator';
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';
const MAX_OUT = 8000;
const TODAY = new Date().toISOString().slice(0, 10);

const C = loadContent({ withOutputs: true });
for (const le of C._loadErrors || []) console.log(`warning: skipped ${le.file} (it failed to load)`);

// ------------------------------------------------------------------ collect groups
function collect(container, groupId, fileKey) {
  const items = [];
  const visit = (v) => {
    if (Array.isArray(v)) { v.forEach(visit); return; }
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.tabs)) {
      v.tabs.forEach((t) => {
        if (t.file && t.code) items.push({ kind: 'file', name: t.file, code: t.code });
        if (t.run && t.code) items.push({ kind: 'run', spec: t.run, code: t.code, lang: t.lang });
      });
      return;
    }
    if (typeof v.code === 'string' && (v.run || v.file)) {
      if (v.file) items.push({ kind: 'file', name: v.file, code: v.code });
      if (v.run) items.push({ kind: 'run', spec: v.run, code: v.code, lang: v.lang });
      return;
    }
    for (const val of Object.values(v)) visit(val);
  };
  visit(container);
  return { id: groupId, fileKey, items };
}

const groups = [];
for (const m of C.modules) {
  for (const l of m.lessons || []) groups.push(collect(l, l.id, m.id));
  if (m.lab) groups.push(collect(m.lab, m.lab.id, m.id));
  if (m.review) groups.push(collect(m.review, m.review.id, m.id));
  if (m.checkpoint) groups.push(collect(m.checkpoint, m.checkpoint.id, m.id));
  if (m.cheatsheet) groups.push(collect(m.cheatsheet, `${m.id}-cheatsheet`, m.id));
}
for (const c of C.cheatsheets) groups.push(collect(c, `cheatsheet-${c.id}`, c.module || 'reference'));
for (const p of C.pages) groups.push(collect(p, `page-${p.id}`, 'pages'));
for (const d of C.designs) groups.push(collect(d, d.id, 'interview'));
for (const d of C.drills) groups.push(collect(d, d.id, 'interview'));
for (const p of C.projects) groups.push(collect(p, `project-${p.id}`, 'projects'));

let selected = groups.filter((g) => g.items.some((i) => i.kind === 'run'));
if (onlyModule) selected = selected.filter((g) => g.fileKey === onlyModule);
if (onlyPart) selected = selected.filter((g) => g.fileKey === onlyPart);
if (onlyId) selected = selected.filter((g) => g.id === onlyId || g.items.some((i) => i.kind === 'run' && i.spec.id === onlyId));

if (LIST) {
  for (const g of selected) {
    console.log(`${g.id} (${g.fileKey})`);
    for (const it of g.items) console.log(`  ${it.kind === 'run' ? `run  ${it.spec.id} [${it.spec.env}]` : `file ${it.name}`}`);
  }
  process.exit(0);
}
if (!selected.length) { console.log('Nothing to run.'); process.exit(0); }

// ------------------------------------------------------------------ tool versions
function firstLine(cmd, a) {
  const r = spawnSync(cmd, a, { encoding: 'utf8' });
  return ((r.stdout || '') + (r.stderr || '')).split('\n').find((x) => x.trim()) || 'unknown';
}
const versions = {
  awsCli: firstLine('aws', ['--version']).split(' ')[0].replace('aws-cli/', ''),
  emulator: firstLine(EMULATOR_BIN, ['-v']).replace(/^Version:\s*/, ''),
  java: (firstLine('java', ['-version']).match(/"([^"]+)"/) || [null, 'unknown'])[1],
  python: firstLine(PYTHON_BIN, ['--version']).replace('Python ', ''),
  node: process.version.replace('v', '')
};
const toolsLine = `AWS CLI ${versions.awsCli} · AWS Emulator ${versions.emulator} · Java ${versions.java} · Python ${versions.python} · Node.js ${versions.node}`;

// ------------------------------------------------------------------ emulator
async function startEmulator(home) {
  const log = path.join(home, 'emulator.log');
  const fd = fs.openSync(log, 'w');
  const child = spawn(EMULATOR_BIN, ['-p', '0'], { env: { ...process.env, HOME: home, EMULATOR_TELEMETRY: 'off' }, stdio: ['ignore', fd, fd], detached: false });
  const deadline = Date.now() + 30000;
  let port = null;
  while (Date.now() < deadline) {
    const txt = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    const m = /"endpoint_url":"https:\/\/127\.0\.0\.1:(\d+)"/.exec(txt);
    if (m) { port = m[1]; break; }
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!port) throw new Error(`AWS Emulator did not start: ${fs.existsSync(log) ? fs.readFileSync(log, 'utf8').slice(-800) : 'no log'}`);
  const dir = path.join(home, '.aws', 'emulator', port);
  for (let i = 0; i < 60; i += 1) {
    const r = spawnSync('curl', ['-sf', '--cacert', path.join(dir, 'ca.pem'), `https://127.0.0.1:${port}/__admin/health`], { encoding: 'utf8' });
    if (r.status === 0) break;
    await new Promise((res) => setTimeout(res, 200));
  }
  const env = {
    AWS_ENDPOINT_URL: `https://127.0.0.1:${port}`,
    EMULATOR_PORT: String(port),
    AWS_SHARED_CREDENTIALS_FILE: path.join(dir, 'emulator_credentials'),
    AWS_CONFIG_FILE: path.join(dir, 'config'),
    AWS_CA_BUNDLE: path.join(dir, 'ca.pem'),
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_DISABLE_HOST_PREFIX_INJECTION: 'true',
    AWS_REGION: 'ap-south-1',
    AWS_DEFAULT_REGION: 'ap-south-1',
    AWS_PAGER: '',
    JAVA_TOOL_OPTIONS: `-Djavax.net.ssl.trustStore=${path.join(dir, 'truststore.p12')} -Djavax.net.ssl.trustStoreType=PKCS12`,
    NODE_EXTRA_CA_CERTS: path.join(dir, 'ca.pem')
  };
  return { child, port, dir, env };
}

// ------------------------------------------------------------------ script building
function splitCommands(code) {
  const lines = code.replace(/\r/g, '').split('\n');
  const chunks = [];
  let cur = [];
  let heredoc = null;
  let quoteOpen = false;
  let depth = 0; // open for/while/until/if/case/{ blocks: keep them in one chunk
  for (const line of lines) {
    if (!cur.length && !heredoc && (/^\s*$/.test(line) || /^\s*#/.test(line))) { chunks.push({ text: line, comment: true }); continue; }
    cur.push(line);
    if (heredoc) { if (line.trim() === heredoc) heredoc = null; else continue; }
    const hd = /<<-?\s*['"]?(\w+)['"]?/.exec(line);
    if (hd && !heredoc && cur.length && line.trim() !== hd[1]) { heredoc = hd[1]; continue; }
    const singles = (line.replace(/\\'/g, '').match(/'/g) || []).length;
    if (singles % 2 === 1) quoteOpen = !quoteOpen;
    if (!quoteOpen) {
      const code = line.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""').replace(/#.*$/, '');
      const opens = (code.match(/(^|[;&|(\s])(for|while|until|select|if|case)\s/g) || []).length + (/\{\s*$/.test(code) ? 1 : 0);
      const closes = (code.match(/(^|[;&\s])(done|fi|esac)(\s|;|$)/g) || []).length + (/^\s*\}/.test(code) ? 1 : 0);
      depth = Math.max(0, depth + opens - closes);
    }
    if (quoteOpen || depth > 0 || /\\\s*$/.test(line)) continue;
    chunks.push({ text: cur.join('\n') });
    cur = [];
  }
  if (cur.length) chunks.push({ text: cur.join('\n') });
  return chunks;
}

function b64(s) { return Buffer.from(s, 'utf8').toString('base64'); }

function bashScript(code, transcript) {
  if (!transcript) return `exec 2>&1\n${code}\n`;
  const parts = ['exec 2>&1'];
  for (const ch of splitCommands(code)) {
    if (ch.comment) continue;
    parts.push(`printf '$ %s\\n' "$(printf '%s' '${b64(ch.text)}' | base64 -d)"`);
    parts.push(ch.text);
  }
  return parts.join('\n') + '\n';
}

function runProcess(cmd, cmdArgs, { cwd, env, timeout }) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(cmd, cmdArgs, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => { out += `\n[timed out after ${timeout}s]`; child.kill('SIGKILL'); }, timeout * 1000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ out, exit: code === null ? 124 : code, ms: Date.now() - started }); });
  });
}

function cleanOutput(raw, ctx) {
  let s = raw.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  s = s.split('\n').filter((l) => !/^Picked up JAVA_TOOL_OPTIONS/.test(l)).join('\n');
  if (ctx.work) s = s.split(ctx.work).join('~/aws-course/work');
  if (ctx.home) s = s.split(ctx.home).join('~');
  if (ctx.port) s = s.replace(new RegExp(`127\\.0\\.0\\.1:${ctx.port}`, 'g'), '127.0.0.1:9297');
  // Some emulated endpoints (for example ECR repository URIs) use the host name localhost with the same port.
  if (ctx.port) s = s.replace(new RegExp(`localhost:${ctx.port}\\b`, 'g'), 'localhost:9297');
  s = s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  if (s.length > MAX_OUT) s = s.slice(0, MAX_OUT) + '\n… (output truncated)';
  return s;
}

export function normalise(s) {
  return String(s || '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\b\d{8}T\d{6}Z\b/g, '<amzdate>')
    .replace(/\/\d{8}\/([a-z]{2}-[a-z]+-\d)\//g, '/<yyyymmdd>/$1/')
    .replace(/\b(AIDA|AROA|AKIA|ASIA|EMULATOR)[A-Z0-9]{8,24}\b/g, '<id>')
    .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, '<time>')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, '<date>')
    .replace(/\b\d{10}(\.\d+)?\b/g, '<epoch>')
    .replace(/\b(vpc|subnet|rtb|igw|sg|acl|eni|i|vol|snap|ami|nat|eipalloc|vpce|tgw|pl)-[0-9a-f]{8,17}\b/g, '$1-<id>')
    .replace(/X-Amz-[A-Za-z-]+=[^&\s"]+/g, 'X-Amz-<sig>')
    .replace(/"?ETag"?:\s*"[^"]*"/g, 'ETag: <etag>')
    .replace(/\b[A-Z0-9]{20}\b/g, '<key>')
    .replace(/\b[0-9a-f]{32,64}\b/g, '<hex>')
    .replace(/\b\d+(\.\d+)?\s?(ms|s)\b/g, '<dur>')
    .replace(/real\s+\S+|user\s+\S+|sys\s+\S+/g, '<time>')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// ------------------------------------------------------------------ run one group
async function runGroup(g) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'klrun-'));
  const home = path.join(base, 'home');
  const work = path.join(base, 'work');
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  const results = {};
  let emu = null;
  const needsEmu = g.items.some((i) => i.kind === 'run' && (i.spec.env === 'emulator' || i.spec.emulator));
  try {
    if (needsEmu) emu = await startEmulator(home);
    const cp = process.env.JAVA_RUNNER_CP_FILE && fs.existsSync(process.env.JAVA_RUNNER_CP_FILE)
      ? fs.readFileSync(process.env.JAVA_RUNNER_CP_FILE, 'utf8').trim()
      : (fs.existsSync(path.join(ROOT, 'tools/java-runner/classpath.txt')) ? fs.readFileSync(path.join(ROOT, 'tools/java-runner/classpath.txt'), 'utf8').trim() : '');
    let step = 0;
    for (const it of g.items) {
      if (it.kind === 'file') {
        const target = path.join(work, it.name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, it.code.endsWith('\n') ? it.code : it.code + '\n');
        continue;
      }
      step += 1;
      const r = it.spec;
      const useEmu = r.env === 'emulator' || r.emulator;
      const env = { ...process.env, HOME: home, REPO: ROOT, WORK: work, ...(useEmu && emu ? emu.env : {}) };
      if (!useEmu) { delete env.AWS_ENDPOINT_URL; }
      const cwd = r.cwd ? path.join(ROOT, r.cwd) : work;
      const timeout = r.timeout || 180;
      if (r.setup) {
        const sf = path.join(base, `setup-${step}.sh`);
        fs.writeFileSync(sf, `exec 2>&1\nset -e\n${r.setup}\n`);
        const sr = await runProcess('bash', [sf], { cwd, env, timeout });
        if (sr.exit !== 0) { results[r.id] = { error: `setup failed (exit ${sr.exit}): ${cleanOutput(sr.out, { work, home, port: emu && emu.port }).slice(-1500)}` }; continue; }
      }
      let res;
      if (r.env === 'emulator' || r.env === 'bash') {
        const f = path.join(base, `step-${step}.sh`);
        fs.writeFileSync(f, bashScript(it.code, !!r.transcript));
        res = await runProcess('bash', ['-o', 'pipefail', f], { cwd, env, timeout });
      } else if (r.env === 'python') {
        const f = path.join(work, r.filename || 'main.py');
        fs.writeFileSync(f, it.code);
        res = await runProcess(PYTHON_BIN, [f].concat(r.args || []), { cwd, env, timeout });
      } else if (r.env === 'java') {
        const cls = (/public\s+(?:final\s+)?class\s+(\w+)/.exec(it.code) || /class\s+(\w+)/.exec(it.code) || [null, 'Main'])[1];
        const f = path.join(work, `${cls}.java`);
        fs.writeFileSync(f, it.code);
        res = await runProcess('java', (cp ? ['-cp', cp] : []).concat([f]).concat(r.args || []), { cwd, env, timeout });
      } else if (r.env === 'node') {
        const f = path.join(work, r.filename || (/\bimport\s|export\s/.test(it.code) ? 'main.mjs' : 'main.js'));
        fs.writeFileSync(f, it.code);
        res = await runProcess(process.execPath, [f].concat(r.args || []), { cwd, env, timeout });
      } else {
        results[r.id] = { error: `unknown env ${r.env}` };
        continue;
      }
      results[r.id] = { out: cleanOutput(res.out, { work, home, port: emu && emu.port }), exit: res.exit, ms: res.ms, env: r.env, group: g.id };
    }
  } catch (e) {
    for (const it of g.items) if (it.kind === 'run' && !results[it.spec.id]) results[it.spec.id] = { error: e.message };
  } finally {
    if (emu) { try { emu.child.kill('SIGTERM'); } catch { /* already gone */ } }
    if (!KEEP) fs.rmSync(base, { recursive: true, force: true });
    else console.log(`  kept ${base}`);
  }
  return results;
}

// ------------------------------------------------------------------ main
async function main() {
  const queue = selected.slice();
  const all = {};
  let done = 0;
  async function worker() {
    while (queue.length) {
      const g = queue.shift();
      const res = await runGroup(g);
      Object.assign(all, Object.fromEntries(Object.entries(res).map(([k, v]) => [k, { ...v, fileKey: g.fileKey }])));
      done += 1;
      const bad = Object.entries(res).filter(([, v]) => v.error).map(([k]) => k);
      console.log(`[${done}/${selected.length}] ${g.id}: ${Object.keys(res).length} run(s)${bad.length ? ` · FAILED: ${bad.join(', ')}` : ''}`);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, JOBS) }, worker));

  let problems = 0;
  // expected exit codes
  const specById = {};
  for (const g of selected) for (const it of g.items) if (it.kind === 'run') specById[it.spec.id] = it.spec;
  for (const [id, r] of Object.entries(all)) {
    if (r.error) { problems += 1; console.log(`ERROR ${id}: ${r.error}`); continue; }
    const want = specById[id].expectExit === undefined ? 0 : specById[id].expectExit;
    const ok = want === 'nonzero' ? r.exit !== 0 : r.exit === want;
    if (!ok) { problems += 1; console.log(`ERROR ${id}: exit ${r.exit}, expected ${want}\n${r.out.split('\n').slice(-15).join('\n')}`); }
  }

  if (CHECK) {
    let mismatches = 0;
    for (const [id, r] of Object.entries(all)) {
      if (r.error) continue;
      const stored = C.outputs[id];
      if (!stored) { mismatches += 1; console.log(`MISSING ${id}: no stored output to compare with`); continue; }
      const spec = specById[id];
      let a = normalise(stored.out);
      let b = normalise(r.out);
      for (const [re, rep] of (spec.normalize || [])) { a = a.replace(new RegExp(re, 'g'), rep); b = b.replace(new RegExp(re, 'g'), rep); }
      if (a !== b || stored.exit !== r.exit) {
        mismatches += 1;
        console.log(`MISMATCH ${id} (stored exit ${stored.exit}, now ${r.exit})\n--- page shows\n${stored.out.slice(0, 600)}\n--- run now gives\n${r.out.slice(0, 600)}`);
      }
    }
    console.log(`\nChecked ${Object.keys(all).length} runs in ${selected.length} groups: ${mismatches} mismatch(es), ${problems} failure(s).`);
    process.exit(mismatches || problems ? 1 : 0);
  }

  // write per-file outputs, merging with existing records
  fs.mkdirSync(OUTPUTS_DIR, { recursive: true });
  const byFile = {};
  for (const [id, r] of Object.entries(all)) {
    if (r.error) continue;
    (byFile[r.group] = byFile[r.group] || {})[id] = { out: r.out, exit: r.exit, env: r.env, ms: r.ms, ranAt: TODAY, tools: toolsLine };
  }
  for (const [key, outs] of Object.entries(byFile)) {
    const f = path.join(OUTPUTS_DIR, `${key}.json`);
    const existing = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { outputs: {} };
    const merged = { ranAt: TODAY, tools: toolsLine, outputs: { ...(existing.outputs || {}), ...outs } };
    // drop records whose run id no longer exists in the content
    const live = new Set(groups.flatMap((g) => g.items.filter((i) => i.kind === 'run').map((i) => i.spec.id)));
    for (const k of Object.keys(merged.outputs)) if (!live.has(k)) delete merged.outputs[k];
    const sorted = Object.fromEntries(Object.entries(merged.outputs).sort(([x], [y]) => (x < y ? -1 : 1)));
    fs.writeFileSync(f, JSON.stringify({ ranAt: merged.ranAt, tools: merged.tools, outputs: sorted }, null, 1) + '\n');
    console.log(`wrote ${path.relative(ROOT, f)} (${Object.keys(outs).length} updated)`);
  }
  console.log(`\n${Object.keys(all).length} run(s) in ${selected.length} group(s); ${problems} problem(s). Tools: ${toolsLine}`);
  process.exit(problems ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });

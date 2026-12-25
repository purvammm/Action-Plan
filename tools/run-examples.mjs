#!/usr/bin/env node
// Example runner (BRIEF B8 "run what can run", B9 "compares the result with what the page shows").
//
//   node tools/run-examples.mjs                   run every runnable example and record its output
//   node tools/run-examples.mjs --only m04-l7     one page (or every page whose id starts with m04)
//   node tools/run-examples.mjs --only m04-l7 --tab ring
//   node tools/run-examples.mjs --check           re-run and compare with the recordings; exit 1 on a difference
//   node tools/run-examples.mjs --list            list the runnable examples and the state of their recordings
//   options: --jobs <n> (parallel runs), --keep (keep work folders), --root <dir> (another content root)
//
// What runs: lesson example tabs with `run` or `commands`, and machine-coding `example.run`.
// Recordings: generated/examples/<pageId>.json = { <tabId>: { output, exitCode, ms, ranAt, sha, java, commands?, summary? } }
// (`run` holds a machine-coding page's test run). `sha` is exampleSha()/runSha() from tools/lib/content.mjs:
// it covers the shown code, the command and every file in the copied folder, so the validator can tell
// when a recording is out of date. Failed runs are not recorded (the previous recording stays).
//
// How a run works:
//   - The example's folder is copied to a work folder under $SD_RUN_DIR, $WORK/run-examples or the system
//     temporary folder (never inside the repository): examples/mNN/lN/<name>, labs/mc/NN-problem, labs/mNN-name,
//     or the `run.cwd` folder when it lies elsewhere under labs/ (tools/lib/content.mjs exampleLayout).
//   - `run.cmd` runs with bash in the source file's folder inside the copy, or in `run.cwd` (relative to the
//     copy, then to the source folder, then to the repository). stdout and stderr are captured together, in order.
//   - Inline `code:` (no source file) is written to `run.file`, or <JavaType>.java, or <tabId>.<ext>.
//   - Console tabs run each `commands[].cmd` in one bash session (cd and export carry over) and record each
//     output; `commands[].expectExit` allows an expected failure. Code tabs may set `run.expectExit`.
//   - `run.needs` services (postgres, valkey, kafka, haproxy) are started by tools/sandbox/with-services.sh
//     (docs/ENV.md; SD_WITH_SERVICES overrides the path); when the wrapper is missing the tab is reported as
//     skipped. `network` only notes that the run talks to the internet.
//   - Maven runs (./mvnw, mvn) record the Surefire summary from target/surefire-reports and the last 60 lines.
//   - Output for display: ANSI colours removed, the work folder shown as ~/sangam/<page>; timings stay.
//   - --check compares with the tab's run.compare mode: exact (the default), digits (every run of digits
//     becomes #) or none (exit codes only).
//   - Timeouts: run.timeout seconds (default 120, Maven runs 900). The command sees SD_EXAMPLE_PAGE and SD_EXAMPLE_TAB.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { loadContent, ROOT } from './lib/content.mjs';
import {
  collectRuns, normaliseOutput, compareRun, surefireSummary, tailLines, clipLines, readRecordings, writeRecordings, inlineFileName,
} from './lib/examples.mjs';

// The services wrapper (docs/ENV.md); SD_WITH_SERVICES points at another one (tests use a stand-in).
export const WRAPPER = path.join(ROOT, 'tools', 'sandbox', 'with-services.sh');
export const wrapperPath = () => process.env.SD_WITH_SERVICES || WRAPPER;
const COPY_SKIP = new Set(['target', 'node_modules', '.git', '.idea', '.gradle']);

function parseArgs(argv) {
  const a = { only: null, tab: null, check: false, list: false, keep: false, jobs: 1, root: ROOT };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    const val = () => { const v = argv[++i]; if (v == null) { console.error(`${x} needs a value`); process.exit(2); } return v; };
    if (x === '--only') a.only = val();
    else if (x === '--tab') a.tab = val();
    else if (x === '--check') a.check = true;
    else if (x === '--list') a.list = true;
    else if (x === '--keep') a.keep = true;
    else if (x === '--jobs') a.jobs = Math.max(1, parseInt(val(), 10) || 1);
    else if (x === '--root') a.root = path.resolve(val());
    else if (x === '--help' || x === '-h') a.help = true;
    else { console.error(`Unknown argument ${x}; see node tools/run-examples.mjs --help`); process.exit(2); }
  }
  return a;
}

export function workRoot() {
  const base = process.env.SD_RUN_DIR || (process.env.WORK ? path.join(process.env.WORK, 'run-examples') : path.join(os.tmpdir(), 'sd-run-examples'));
  return path.resolve(base);
}

const inside = (child, parent) => { const r = path.relative(parent, child); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

let javaVersion;
export function javaInfo() {
  if (javaVersion !== undefined) return javaVersion;
  const r = spawnSync('java', ['-XshowSettings:properties', '-version'], { encoding: 'utf8' });
  const text = `${r.stdout || ''}${r.stderr || ''}`;
  const prop = (k) => ((new RegExp(`^\\s*${k.replace(/\./g, '\\.')} = (.+)$`, 'm').exec(text) || [])[1] || '').trim();
  const v = prop('java.runtime.version') || prop('java.version');
  const vendor = prop('java.vendor.version') || prop('java.vendor');
  javaVersion = v ? `${v}${vendor ? ` (${vendor})` : ''}` : null;
  return javaVersion;
}

function copyFolder(src, dest) {
  fs.cpSync(src, dest, { recursive: true, dereference: false, filter: (p) => !COPY_SKIP.has(path.basename(p)) || p === src });
}

/** Runs one collected item. Returns { status, result?, reason?, log } (status: ok, failed, timeout, skipped). */
export async function execute(r, { root = ROOT, keep = false } = {}) {
  const t0 = Date.now();
  if (r.layout.error) return { status: 'failed', reason: r.layout.error, ms: 0 };
  if (r.services.length && !fs.existsSync(wrapperPath())) return { status: 'skipped', reason: `needs ${r.services.join(', ')}; ${path.relative(ROOT, wrapperPath())} is not there yet (docs/ENV.md)`, ms: 0 };
  const cmd = r.kind === 'mc' ? (r.run.cmd || './mvnw -q -B verify') : r.run.cmd;
  if (r.kind !== 'console' && !cmd) return { status: 'failed', reason: 'run.cmd is missing', ms: 0 };
  if (r.layout.copyDir && !fs.existsSync(path.join(root, r.layout.copyDir))) return { status: 'failed', reason: `the example folder ${r.layout.copyDir} does not exist`, ms: 0 };
  const wr = workRoot();
  if (inside(wr, ROOT) || inside(wr, root)) return { status: 'failed', reason: `the work folder ${wr} is inside the repository; set SD_RUN_DIR elsewhere`, ms: 0 };
  fs.mkdirSync(wr, { recursive: true });
  const base = fs.mkdtempSync(path.join(wr, `${r.pageId}-${r.tabId}-`));
  const work = path.join(base, 'work');
  try {
    if (r.layout.copyDir) copyFolder(path.join(root, r.layout.copyDir), work);
    else fs.mkdirSync(work, { recursive: true });
    const runDir = path.join(work, r.layout.runDir || '');
    fs.mkdirSync(runDir, { recursive: true });
    if (r.kind === 'code' && !r.tab.source && typeof r.tab.code === 'string') fs.writeFileSync(path.join(runDir, inlineFileName(r.tab)), r.tab.code);
    // The driver script lives next to the copy, so the example never sees it.
    const lines = ['#!/usr/bin/env bash'];
    if (!process.env.WORK && fs.existsSync('/projects/sandbox/.work/env.sh')) lines.push('source /projects/sandbox/.work/env.sh >/dev/null 2>&1');
    lines.push(`cd ${q(runDir)} || exit 97`);
    const commands = r.kind === 'console' ? r.tab.commands.filter((c) => c && c.cmd) : [];
    if (r.kind === 'console') {
      // Milliseconds from bash 5's EPOCHREALTIME, or whole seconds from date where it is missing.
      lines.push('exec </dev/null',
        '__sd_ms() { if [ -n "${EPOCHREALTIME:-}" ]; then local t="${EPOCHREALTIME/[.,]/}"; echo $(( 10#$t / 1000 )); else echo $(( $(date +%s) * 1000 )); fi; }');
      commands.forEach((c, i) => {
        lines.push('__sd_t=$(__sd_ms)', '{', String(c.cmd), `} >${q(path.join(base, `c${i}.out`))} 2>&1`,
          `echo "$? $(( $(__sd_ms) - __sd_t ))" >${q(path.join(base, `c${i}.status`))}`);
      });
    } else {
      lines.push(`exec </dev/null >${q(path.join(base, 'out.txt'))} 2>&1`, String(cmd));
    }
    const driver = path.join(base, 'run.sh');
    fs.writeFileSync(driver, lines.join('\n') + '\n', { mode: 0o755 });
    const argv = r.services.length ? ['bash', wrapperPath(), r.services.join(','), '--', 'bash', driver] : ['bash', driver];
    const env = { ...process.env, SD_EXAMPLE_PAGE: r.pageId, SD_EXAMPLE_TAB: r.tabId };
    const { code, timedOut, log } = await spawnWithTimeout(argv, { env, cwd: base, timeoutMs: r.timeout * 1000 });
    const ms = Date.now() - t0;
    const norm = (s) => normaliseOutput(s, { workDir: work, pageId: r.pageId });
    const ranAt = new Date().toISOString();
    let result;
    if (r.kind === 'console') {
      const cmds = commands.map((c, i) => {
        const out = readIf(path.join(base, `c${i}.out`));
        const st = readIf(path.join(base, `c${i}.status`));
        const [ec, cms] = st ? st.trim().split(/\s+/).map(Number) : [null, null];
        return { cmd: String(c.cmd), output: clipLines(norm(out ?? '')), exitCode: st ? ec : null, ms: st ? cms : null, expectExit: Number.isInteger(c.expectExit) ? c.expectExit : 0 };
      });
      const bad = cmds.find((c) => c.exitCode !== c.expectExit);
      result = {
        output: cmds.map((c) => [`$ ${c.cmd}`, c.output].filter((x) => x !== '').join('\n')).join('\n'),
        exitCode: bad ? (bad.exitCode == null ? (code ?? 1) : bad.exitCode) : 0,
        ms, ranAt, sha: r.sha, java: javaInfo(),
        commands: cmds.map(({ expectExit, ...c }) => c),
      };
    } else {
      const rawOut = readIf(path.join(base, 'out.txt')) ?? '';
      result = { output: r.maven ? tailLines(norm(rawOut)) : clipLines(norm(rawOut)), exitCode: code, ms, ranAt, sha: r.sha, java: javaInfo() };
      if (r.maven) { const s = surefireSummary(work, rawOut); if (s) result.summary = s.line; }
    }
    const expected = r.kind === 'console' ? 0 : r.expectExit;
    if (timedOut) return { status: 'timeout', result, reason: `did not finish within ${r.timeout} s (run.timeout)`, log, ms };
    if (code === 97 && !fs.existsSync(runDir)) return { status: 'failed', result, reason: `cannot enter ${r.layout.runDir}`, log, ms };
    if (result.exitCode !== expected) return { status: 'failed', result, reason: `exit code ${result.exitCode}, expected ${expected}`, log, ms };
    return { status: 'ok', result, log, ms };
  } finally {
    if (!keep) fs.rmSync(base, { recursive: true, force: true });
  }
}

function readIf(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }

function spawnWithTimeout(argv, { env, cwd, timeoutMs }) {
  return new Promise((resolve) => {
    const child = spawn(argv[0], argv.slice(1), { env, cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    const keepLog = (b) => { log += b.toString(); if (log.length > 20000) log = log.slice(-20000); };
    child.stdout.on('data', keepLog);
    child.stderr.on('data', keepLog);
    let timedOut = false;
    const kill = (sig) => { try { process.kill(-child.pid, sig); } catch { /* already gone */ } };
    const timer = setTimeout(() => { timedOut = true; kill('SIGTERM'); setTimeout(() => kill('SIGKILL'), 5000).unref(); }, timeoutMs);
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: 127, timedOut, log: `${log}\n${e.message}` }); });
    child.on('close', (code, signal) => { clearTimeout(timer); resolve({ code: code ?? (signal ? 128 + (os.constants.signals[signal] || 0) : 1), timedOut, log }); });
  });
}

function table(rows, headers) {
  const w = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)));
  const line = (r) => r.map((c, i) => String(c ?? '').padEnd(w[i])).join('  ').trimEnd();
  return [line(headers), line(w.map((n) => '-'.repeat(n))), ...rows.map(line)].join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    const lines = fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1); console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }
  const loaded = loadContent({ dev: true, root: args.root });
  for (const i of loaded.issues.filter((x) => x.rule === 'yaml')) console.warn(`warning: ${i.file}: ${i.msg} (its examples are not collected)`);
  const runs = collectRuns(loaded, { only: args.only, tab: args.tab });
  if (!runs.length) {
    console.log(`No runnable examples${args.only ? ` for ${args.only}` : ''}${args.tab ? ` (tab ${args.tab})` : ''}.`);
    return;
  }
  if (args.list) {
    const rows = runs.map((r) => {
      const rec = readRecordings(args.root, r.pageId)[r.tabId];
      const state = !rec ? 'missing' : rec.sha !== r.sha ? 'stale' : 'current';
      const cmd = r.kind === 'console' ? r.tab.commands.map((c) => c && c.cmd).join(' && ') : r.run.cmd || './mvnw -q -B verify';
      return [r.pageId, r.tabId, r.maven ? `${r.kind} (maven)` : r.kind, r.needs.join(',') || '-', state, cmd.length > 60 ? `${cmd.slice(0, 57)}...` : cmd];
    });
    console.log(table(rows, ['page', 'tab', 'kind', 'needs', 'recording', 'command']));
    return;
  }
  const results = new Array(runs.length);
  let next = 0;
  const worker = async () => {
    while (next < runs.length) {
      const i = next++;
      const r = runs[i];
      process.stdout.write(`${args.check ? 'checking' : 'running '} ${r.pageId} ${r.tabId}${r.services.length ? ` [${r.services.join(',')}]` : ''} …\n`);
      try { results[i] = await execute(r, { root: args.root, keep: args.keep }); }
      catch (e) { results[i] = { status: 'failed', reason: `the runner failed: ${e.message}`, ms: 0 }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(args.jobs, runs.length) }, worker));

  const rows = [];
  let failed = 0, skipped = 0;
  const byPage = new Map();
  runs.forEach((r, i) => {
    const res = results[i];
    let status = res.status, note = res.reason || '';
    if (args.check && res.status !== 'skipped') {
      const rec = readRecordings(args.root, r.pageId)[r.tabId];
      if (!rec) { status = 'missing'; note = 'no recording; run without --check to record it'; }
      else if (res.status === 'ok') {
        const diffs = compareRun(rec, res.result, r.compare);
        if (rec.sha !== r.sha) { status = 'stale'; note = `the recording is out of date; re-record with --only ${r.pageId}${diffs.length ? `; ${diffs[0]}` : ''}`; }
        else if (diffs.length) { status = 'differs'; note = diffs.join('; '); }
      }
    }
    if (!args.check && res.status === 'ok') {
      const page = byPage.get(r.pageId) || byPage.set(r.pageId, { updates: {} }).get(r.pageId);
      page.updates[r.tabId] = res.result;
    }
    if (status === 'skipped') skipped++;
    else if (status !== 'ok') failed++;
    if ((res.status === 'failed' || res.status === 'timeout') && res.result) {
      const out = String(res.result.output || '').split('\n').slice(-25).join('\n');
      console.log(`\n--- ${r.pageId} ${r.tabId}: ${res.reason}\n${out || '(no output)'}${res.log && res.log.trim() ? `\n--- runner and service log (last lines)\n${res.log.trim().split('\n').slice(-15).join('\n')}` : ''}\n---`);
    }
    rows.push([r.pageId, r.tabId, r.compare, status, res.ms != null ? res.ms : '', note.length > 140 ? `${note.slice(0, 137)}...` : note]);
  });
  // Write recordings (record mode): merge with existing entries; prune tabs that are no longer runnable
  // when the whole page was processed.
  if (!args.check) {
    const all = collectRuns(loaded, {});
    for (const [pageId, { updates }] of byPage) {
      const rec = { ...readRecordings(args.root, pageId), ...updates };
      if (!args.tab) {
        const live = new Set(all.filter((r) => r.pageId === pageId).map((r) => r.tabId));
        for (const k of Object.keys(rec)) if (!live.has(k)) delete rec[k];
      }
      writeRecordings(args.root, pageId, rec);
    }
  }
  console.log('\n' + table(rows, ['page', 'tab', 'compare', 'status', 'ms', 'note']));
  const ok = rows.length - failed - skipped;
  console.log(`\n${failed ? '✗' : '✓'} ${ok} ok, ${failed} failed${skipped ? `, ${skipped} skipped (services wrapper missing)` : ''}${args.check ? ' (compared with the recordings)' : `; recordings in ${path.relative(process.cwd(), path.join(args.root, 'generated', 'examples')) || 'generated/examples'}`}`);
  process.exitCode = failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();

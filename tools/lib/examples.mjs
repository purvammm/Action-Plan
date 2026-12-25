// Helpers for the example runner (tools/run-examples.mjs): which tabs run, how their output is normalised
// and compared, and how Maven runs are summarised. Pure functions where possible, so tests can use them.
import fs from 'node:fs';
import path from 'node:path';
import { exampleLayout, exampleSha, runSha } from './content.mjs';

export const SERVICES = ['postgres', 'valkey', 'kafka', 'haproxy'];
export const COMPARE_MODES = ['exact', 'digits', 'none'];
export const DEFAULT_TIMEOUT = 120;        // seconds, plain runs
export const MAVEN_TIMEOUT = 900;          // seconds, Maven runs (first runs resolve dependencies)
export const MAVEN_TAIL = 60;              // lines of Maven output kept
export const MAX_LINES = 400;              // other runs: longer output is cut in the middle

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
export const isMaven = (cmd) => /(^|[\s;&|(])(\.\/mvnw|mvnw|mvn)(\s|$)/.test(String(cmd || ''));

/** The file name inline code is written to before it runs: run.file, the Java type name, or <tabId>.<ext>. */
export function inlineFileName(tab) {
  const run = isObj(tab.run) ? tab.run : {};
  if (run.file) return String(run.file);
  const ext = { java: 'java', sql: 'sql', bash: 'sh', powershell: 'ps1', yaml: 'yaml', json: 'json', http: 'http', properties: 'properties', lua: 'lua', xml: 'xml' }[tab.lang] || 'txt';
  if (tab.lang === 'java') {
    const m = /^\s*(?:public\s+|final\s+|abstract\s+|sealed\s+)*(?:class|record|interface|enum)\s+([A-Za-z_]\w*)/m.exec(String(tab.code || ''));
    if (m) return `${m[1]}.java`;
  }
  return `${tab.id || 'snippet'}.${ext}`;
}

/**
 * Every runnable item in the loaded content: lesson example tabs with run or commands, and machine-coding
 * example.run. Returns [{ pageId, tabId, kind: 'code'|'console'|'mc', file, tab, run, layout, sha, needs,
 * services, network, compare, timeout, expectExit, maven, recorded }].
 */
export function collectRuns(loaded, { only = null, tab: tabFilter = null } = {}) {
  const out = [];
  const root = loaded.root;
  const pageMatches = (id) => !only || id === only || id.startsWith(`${only}-`);
  for (const [pageId, page] of Object.entries(loaded.raw.pages)) {
    const d = page.data;
    if (!isObj(d) || !pageMatches(pageId) || !loaded.course.lessons[pageId]) continue;
    const conv = loaded.course.lessons[pageId];
    const tabs = isObj(d.example) && Array.isArray(d.example.tabs) ? d.example.tabs : [];
    tabs.forEach((t, i) => {
      if (!isObj(t) || !(t.run || t.commands)) return;
      if (tabFilter && t.id !== tabFilter) return;
      const run = isObj(t.run) ? t.run : {};
      const needs = Array.isArray(run.needs) ? run.needs : [];
      const convTab = conv.example && Array.isArray(conv.example.tabs) ? conv.example.tabs.find((x) => x && x.id === t.id) : null;
      out.push({
        pageId, tabId: t.id || `tab${i + 1}`, index: i, kind: Array.isArray(t.commands) ? 'console' : 'code', file: page.file, tab: t, run,
        layout: exampleLayout(t, root), sha: exampleSha(t, root), needs,
        services: needs.filter((n) => SERVICES.includes(n)), network: needs.includes('network'),
        compare: COMPARE_MODES.includes(run.compare) ? run.compare : 'exact',
        timeout: Number(run.timeout) > 0 ? Number(run.timeout) : (isMaven(run.cmd) ? MAVEN_TIMEOUT : DEFAULT_TIMEOUT),
        expectExit: Number.isInteger(run.expectExit) ? run.expectExit : 0,
        maven: isMaven(run.cmd), recorded: convTab ? convTab.recorded : null,
        code: convTab ? convTab.code : t.code,
      });
    });
    if (d.kind === 'mc' && isObj(d.example) && isObj(d.example.run) && (!tabFilter || tabFilter === 'run')) {
      const run = d.example.run;
      const needs = Array.isArray(run.needs) ? run.needs : [];
      out.push({
        pageId, tabId: 'run', kind: 'mc', file: page.file, tab: { id: 'run', run }, run,
        layout: exampleLayout({ run }, root), sha: runSha(run, root), needs,
        services: needs.filter((n) => SERVICES.includes(n)), network: needs.includes('network'),
        compare: COMPARE_MODES.includes(run.compare) ? run.compare : 'exact',
        timeout: Number(run.timeout) > 0 ? Number(run.timeout) : MAVEN_TIMEOUT,
        expectExit: Number.isInteger(run.expectExit) ? run.expectExit : 0,
        maven: isMaven(run.cmd || './mvnw -q -B verify'), recorded: conv.example ? conv.example.recorded : null,
      });
    }
  }
  return out.sort((a, b) => a.pageId.localeCompare(b.pageId) || (a.index ?? 99) - (b.index ?? 99));
}

const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b[@-Z\\-_]/g;

/**
 * Display form of a run's output: ANSI colours stripped, carriage-return progress lines collapsed, the
 * temporary work directory replaced by ~/sangam/<page>, other sandbox paths shortened, trailing spaces and
 * blank lines at the end removed. Timings stay (the page labels the output as a recorded run with its date).
 */
export function normaliseOutput(text, { workDir = null, pageId = 'example', home = null } = {}) {
  let s = String(text ?? '').replace(/\r\n/g, '\n').replace(ANSI, '');
  s = s.split('\n').map((line) => (line.includes('\r') ? line.split('\r').filter(Boolean).pop() || '' : line)).join('\n');
  const repl = [];
  if (workDir) {
    repl.push([workDir, `~/sangam/${pageId}`]);
    try { const real = fs.realpathSync(workDir); if (real !== workDir) repl.push([real, `~/sangam/${pageId}`]); } catch { /* gone already */ }
  }
  const m2 = /-Dmaven\.repo\.local=(\S+)/.exec(process.env.MAVEN_ARGS || '');
  if (m2) repl.push([m2[1], '~/.m2/repository']);
  if (home) repl.push([home, '~']);
  for (const [from, to] of repl.sort((a, b) => b[0].length - a[0].length)) if (from) s = s.split(from).join(to);
  return s.split('\n').map((l) => l.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '');
}

/** Masks every run of digits as # (compare mode `digits`). */
export const maskDigits = (s) => String(s ?? '').replace(/\d+/g, '#');

/**
 * Compares a recorded output with a fresh one: exact (after normalisation), digits (every run of digits
 * masked) or none (always equal; exit codes are compared by the caller). Returns { ok, line, recorded, fresh }
 * where line is the first differing line (1-based) when they differ.
 */
export function compareOutput(recorded, fresh, mode = 'exact') {
  if (mode === 'none') return { ok: true };
  const prep = (s) => {
    const t = String(s ?? '').replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '');
    return mode === 'digits' ? maskDigits(t) : t;
  };
  const a = prep(recorded), b = prep(fresh);
  if (a === b) return { ok: true };
  const la = a.split('\n'), lb = b.split('\n');
  let i = 0;
  while (i < la.length && i < lb.length && la[i] === lb[i]) i++;
  return { ok: false, line: i + 1, recorded: la[i] ?? '(end of output)', fresh: lb[i] ?? '(end of output)' };
}

/** Compares a recording with a fresh result (output, per-command outputs, exit codes, Maven summary). */
export function compareRun(rec, fresh, mode) {
  const diffs = [];
  if (!rec) return ['no recording'];
  if (rec.exitCode !== fresh.exitCode) diffs.push(`exit code ${fresh.exitCode}, recorded ${rec.exitCode}`);
  if (Array.isArray(rec.commands) || Array.isArray(fresh.commands)) {
    const a = rec.commands || [], b = fresh.commands || [];
    if (a.length !== b.length) diffs.push(`${b.length} commands, recorded ${a.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i].exitCode !== b[i].exitCode) diffs.push(`command ${i + 1} exit code ${b[i].exitCode}, recorded ${a[i].exitCode}`);
      const c = compareOutput(a[i].output, b[i].output, mode);
      if (!c.ok) diffs.push(`command ${i + 1} (${b[i].cmd}) output differs at line ${c.line}: recorded "${c.recorded}", now "${c.fresh}"`);
    }
  } else {
    const c = compareOutput(rec.output, fresh.output, mode);
    if (!c.ok) diffs.push(`output differs at line ${c.line}: recorded "${c.recorded}", now "${c.fresh}"`);
  }
  if (mode !== 'none' && (rec.summary || fresh.summary) && rec.summary !== fresh.summary) diffs.push(`test summary "${fresh.summary || 'none'}", recorded "${rec.summary || 'none'}"`);
  return diffs;
}

/** Keeps the last n lines (Maven runs) with a note of how many were dropped. */
export function tailLines(s, n = MAVEN_TAIL) {
  const lines = String(s ?? '').split('\n');
  if (lines.length <= n) return lines.join('\n');
  return [`[… ${lines.length - n} earlier lines not shown]`, ...lines.slice(-n)].join('\n');
}

/** Keeps the first and last lines of a long output (other runs). */
export function clipLines(s, max = MAX_LINES) {
  const lines = String(s ?? '').split('\n');
  if (lines.length <= max) return lines.join('\n');
  const head = Math.floor(max * 0.75), tail = max - head;
  return [...lines.slice(0, head), `[… ${lines.length - max} lines not shown …]`, ...lines.slice(-tail)].join('\n');
}

/**
 * Surefire summary from target/surefire-reports/TEST-*.xml anywhere under dir (several modules add up):
 * { tests, failures, errors, skipped, line: "Tests run: 12, Failures: 0, Errors: 0, Skipped: 0" } or null.
 * Falls back to the last "Tests run:" line of the output when there are no reports.
 */
export function surefireSummary(dir, output = '') {
  const reports = [];
  (function rec(d, depth) {
    if (depth > 8) return;
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!['node_modules', '.git', '.mvn'].includes(e.name)) rec(p, depth + 1); }
      else if (/^TEST-.*\.xml$/.test(e.name) && /surefire-reports|failsafe-reports/.test(d)) reports.push(p);
    }
  })(dir, 0);
  const t = { tests: 0, failures: 0, errors: 0, skipped: 0 };
  let found = false;
  for (const r of reports) {
    const xml = fs.readFileSync(r, 'utf8');
    const m = /<testsuite\b([^>]*)>/.exec(xml);
    if (!m) continue;
    const attr = (k) => Number((new RegExp(`\\b${k}="(\\d+)"`).exec(m[1]) || [])[1] || 0);
    t.tests += attr('tests'); t.failures += attr('failures'); t.errors += attr('errors'); t.skipped += attr('skipped');
    found = true;
  }
  if (found) return { ...t, line: `Tests run: ${t.tests}, Failures: ${t.failures}, Errors: ${t.errors}, Skipped: ${t.skipped}` };
  const lines = String(output).split('\n').filter((l) => /Tests run:\s*\d+,\s*Failures:\s*\d+,\s*Errors:\s*\d+/.test(l));
  if (!lines.length) return null;
  const last = lines[lines.length - 1].replace(/^.*?(Tests run:)/, '$1').replace(/,\s*Time elapsed.*$/, '').trim();
  const n = (k) => Number((new RegExp(`${k}:\\s*(\\d+)`).exec(last) || [])[1] || 0);
  return { tests: n('Tests run'), failures: n('Failures'), errors: n('Errors'), skipped: n('Skipped'), line: last };
}

/** Reads generated/examples/<pageId>.json (or {}). */
export function readRecordings(root, pageId) {
  const f = path.join(root, 'generated', 'examples', `${pageId}.json`);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')) || {}; } catch { return {}; }
}

/** Writes generated/examples/<pageId>.json with sorted keys and a trailing newline. */
export function writeRecordings(root, pageId, data) {
  const dir = path.join(root, 'generated', 'examples');
  fs.mkdirSync(dir, { recursive: true });
  const sorted = Object.fromEntries(Object.keys(data).sort().map((k) => [k, data[k]]));
  fs.writeFileSync(path.join(dir, `${pageId}.json`), JSON.stringify(sorted, null, 2) + '\n');
}

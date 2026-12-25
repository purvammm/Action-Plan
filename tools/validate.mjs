#!/usr/bin/env node
// Content validator (docs/AUTHORING.md §13, BRIEF B9 and A13).
//
//   node tools/validate.mjs                    validate everything; exit 1 on any error
//   node tools/validate.mjs --dev              pages and banks not written yet are warnings, not errors
//   node tools/validate.mjs --only m03-l4      report only one page (an id, an id prefix such as m03, or a path substring);
//                                              everything is still loaded so cross-references resolve
//   node tools/validate.mjs --json             print the issues as JSON
//   node tools/validate.mjs --root <dir>       validate another project root (tests use tests/fixtures/content);
//                                              <dir>/validator-profile.yaml overrides the course-shape numbers
//   node tools/validate.mjs --verbose          list every page that is not written yet (dev mode groups them)
//
// The build (tools/build.mjs) calls validate(loaded, { dev }) and fails on errors.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as yaml from 'js-yaml';
import { loadContent, ROOT } from './lib/content.mjs';
import {
  createContext, matchesOnly, checkFiles, checkCourse, checkMissing, checkLessons, checkModules, checkLabs, checkClosers,
  checkBanks, checkIds, checkRecordings,
} from './lib/rules.mjs';
import { checkSharedScripts, checkDiagrams, checkEstimates } from './lib/rules-render.mjs';
import { checkHtml, checkText } from './lib/rules-text.mjs';

/** Reads <root>/validator-profile.yaml when it exists (course-shape overrides for other content roots). */
export function readProfile(root) {
  const f = path.join(root, 'validator-profile.yaml');
  if (!fs.existsSync(f)) return {};
  return yaml.load(fs.readFileSync(f, 'utf8')) || {};
}

/**
 * Validates loaded content (the result of loadContent()). Returns [{ level, file, id, msg, field, rule }],
 * including the loader's own issues. Options: dev (missing content is a warning), profile (course-shape
 * overrides; defaults to <root>/validator-profile.yaml), only (limit expensive checks and the result to
 * matching files and ids).
 */
export function validate(loaded, { dev = false, profile, only = null } = {}) {
  const root = loaded.root || loaded.raw.root || ROOT;
  const ctx = createContext(loaded, { dev, profile: profile || readProfile(root), only });
  // Loader issues first (YAML errors, shapes, missing example sources); missing files are reported by checkMissing.
  for (const i of loaded.issues || []) {
    if (i.rule === 'missing') continue;
    ctx.issues.push({ level: i.level || 'error', file: i.file || '', id: i.id || '', field: i.field || '', msg: i.msg, rule: i.rule || 'load' });
  }
  const checks = [checkFiles, checkCourse, checkMissing, checkLessons, checkModules, checkLabs, checkClosers, checkBanks, checkIds,
    checkSharedScripts, checkHtml, checkText, checkDiagrams, checkEstimates, checkRecordings];
  for (const check of checks) {
    try { check(ctx); }
    catch (e) { ctx.issues.push({ level: 'error', file: 'tools/validate.mjs', id: '', field: '', msg: `the ${check.name} check crashed: ${e.stack || e.message}`, rule: 'validator' }); }
  }
  // De-duplicate (the same problem can be reached through two paths) and filter.
  const seen = new Set();
  const out = [];
  for (const i of ctx.issues) {
    const key = `${i.level}|${i.file}|${i.id}|${i.msg}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (only && !matchesOnly(only, i, ctx)) continue;
    out.push(i);
  }
  return out;
}

// ---------------------------------------------------------------- CLI
function parseArgs(argv) {
  const a = { dev: false, json: false, only: null, root: ROOT, verbose: false };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--dev') a.dev = true;
    else if (x === '--json') a.json = true;
    else if (x === '--verbose' || x === '-v') a.verbose = true;
    else if (x === '--only') a.only = argv[++i];
    else if (x.startsWith('--only=')) a.only = x.slice(7);
    else if (x === '--root') a.root = path.resolve(argv[++i]);
    else if (x.startsWith('--root=')) a.root = path.resolve(x.slice(7));
    else if (x === '--help' || x === '-h') a.help = true;
    else { console.error(`Unknown argument ${x}; see node tools/validate.mjs --help`); process.exit(2); }
  }
  if (a.only != null && !String(a.only).trim()) { console.error('--only needs an id or a path substring'); process.exit(2); }
  return a;
}

function printReport(issues, { dev, only, verbose, ms, root }) {
  const tty = process.stdout.isTTY && !process.env.NO_COLOR;
  const red = (s) => (tty ? `\x1b[31m${s}\x1b[0m` : s), yellow = (s) => (tty ? `\x1b[33m${s}\x1b[0m` : s), bold = (s) => (tty ? `\x1b[1m${s}\x1b[0m` : s), dim = (s) => (tty ? `\x1b[2m${s}\x1b[0m` : s);
  const notWritten = dev && !verbose && !only ? issues.filter((i) => i.rule === 'missing' && i.level === 'warn') : [];
  const shown = issues.filter((i) => !notWritten.includes(i));
  const byFile = new Map();
  for (const i of shown) (byFile.get(i.file) || byFile.set(i.file, []).get(i.file)).push(i);
  for (const file of [...byFile.keys()].sort()) {
    const list = byFile.get(file).sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
    console.log(bold(file || '(course)'));
    for (const i of list) console.log(`  ${i.level === 'error' ? red('error') : yellow('warn ')} ${i.id ? dim(`[${i.id}] `) : ''}${i.msg}`);
  }
  if (notWritten.length) {
    console.log(bold(`Not written yet (${notWritten.length}, warnings in --dev; use --verbose for the file names):`));
    const ids = notWritten.map((i) => i.id || i.field || i.file).filter(Boolean);
    const lines = [];
    let line = ' ';
    for (const id of ids) { if ((line + ' ' + id).length > 110) { lines.push(line); line = ' '; } line += ' ' + id; }
    if (line.trim()) lines.push(line);
    lines.forEach((l) => console.log(dim(l)));
  }
  const errors = issues.filter((i) => i.level === 'error').length;
  const warns = issues.length - errors;
  const files = new Set(issues.map((i) => i.file)).size;
  const where = root !== ROOT ? ` in ${path.relative(process.cwd(), root) || '.'}` : '';
  const summary = `${errors ? red(`${errors} error${errors === 1 ? '' : 's'}`) : 'no errors'}, ${warns ? yellow(`${warns} warning${warns === 1 ? '' : 's'}`) : 'no warnings'}` +
    `${issues.length ? ` in ${files} file${files === 1 ? '' : 's'}` : ''}${where}${only ? ` (only ${only})` : ''}${dev ? ' (dev: content not written yet is a warning)' : ''} · ${ms} ms`;
  console.log((errors ? '✗ ' : '✓ ') + summary);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    const lines = fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1); console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }
  const t0 = Date.now();
  let loaded;
  try { loaded = loadContent({ dev: args.dev, root: args.root }); }
  catch (e) { console.error(`Could not load the content: ${e.message}`); process.exit(1); }
  const issues = validate(loaded, { dev: args.dev, only: args.only });
  const ms = Date.now() - t0;
  if (args.only && !args.json) {
    const o = args.only;
    const known = Object.keys(loaded.raw.files).some((f) => f.includes(o)) || Object.keys(loaded.raw.pages).some((id) => id === o || id.startsWith(`${o}-`))
      || (loaded.raw.course.modules || []).some((m) => m.id === o || (m.lessons || []).some((l) => l.id === o || String(l.id).startsWith(`${o}-`)));
    if (!known) console.log(`note: nothing in the course matches --only ${o} (use a page id such as m03-l4, a module id such as m03, or part of a file path)`);
  }
  if (args.json) process.stdout.write(JSON.stringify(issues, null, 2) + '\n');
  else printReport(issues, { ...args, ms });
  process.exitCode = issues.some((i) => i.level === 'error') ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();

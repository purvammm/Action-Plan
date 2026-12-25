#!/usr/bin/env node
// Builds system-design-course.html from src/ (docs/ARCHITECTURE.md §1).
//   node tools/build.mjs            validate (fail on errors), then build
//   node tools/build.mjs --dev      build even with content errors (printed as warnings); COURSE.meta.dev = true
//   node tools/build.mjs --minify   minify scripts with terser (default for full builds; --no-minify keeps them readable)
//   node tools/build.mjs --out <file>
//   node tools/build.mjs --root <dir>  take the content (src/content, examples/, labs/, generated/, research/) from another
//                                      project root, for example tests/fixtures/content; the app, styles and shared
//                                      scripts still come from this repository. Needs --out (the course file is kept).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { loadContent, ROOT } from './lib/content.mjs';

const args = process.argv.slice(2);
const dev = args.includes('--dev');
// Full builds minify scripts with terser (a dev dependency); dev builds keep them readable. --minify / --no-minify override.
const minify = args.includes('--minify') || (!dev && !args.includes('--no-minify'));
const outIdx = args.indexOf('--out');
const OUT = path.resolve(ROOT, outIdx >= 0 ? args[outIdx + 1] : 'system-design-course.html');
const rootArg = args.find((a) => a.startsWith('--root='));
const rootIdx = args.indexOf('--root');
// Relative to the working directory, as --root is in validate.mjs, run-examples.mjs and gen-lab-docs.mjs.
const CONTENT_ROOT = rootArg ? path.resolve(rootArg.slice(7)) : rootIdx >= 0 ? path.resolve(args[rootIdx + 1] || '.') : ROOT;
if (!fs.existsSync(path.join(CONTENT_ROOT, 'src', 'content'))) {
  console.error(`--root ${path.relative(process.cwd(), CONTENT_ROOT) || '.'} has no src/content folder`);
  process.exit(2);
}
if (CONTENT_ROOT !== ROOT && outIdx < 0) {
  console.error('--root needs --out <file>, so that system-design-course.html is not replaced by another course');
  process.exit(2);
}
const t0 = Date.now();

function walk(dir, ext) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  const out = [];
  (function rec(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) rec(p);
      else if (ent.name.endsWith(ext)) out.push(p);
    }
  })(abs);
  return out;
}

const loaded = loadContent({ dev, root: CONTENT_ROOT });
const { course, issues } = loaded;

// Validation (tools/validate.mjs exports validate(loaded, { dev }) → issues; it does not modify `loaded`)
let allIssues = [...issues];
const validatorPath = path.join(ROOT, 'tools', 'validate.mjs');
if (fs.existsSync(validatorPath)) {
  try {
    const mod = await import(pathToFileURL(validatorPath).href + '?t=' + Date.now());
    if (typeof mod.validate === 'function') {
      allIssues = await mod.validate(loaded, { dev });
    }
  } catch (e) {
    allIssues.push({ level: 'error', file: 'tools/validate.mjs', msg: `validator crashed: ${e.stack || e.message}` });
  }
}
const errors = allIssues.filter((i) => i.level === 'error');
const warnings = allIssues.filter((i) => i.level !== 'error');
const show = (i) => `  ${i.level === 'error' ? 'ERROR' : 'warn '} ${i.file || ''}${i.file ? ': ' : ''}${i.id ? `[${i.id}] ` : ''}${i.msg}`;
if (errors.length && !dev) {
  console.error(`Validation failed with ${errors.length} error(s):`);
  errors.slice(0, 200).forEach((i) => console.error(show(i)));
  if (errors.length > 200) console.error(`  … and ${errors.length - 200} more`);
  process.exit(1);
}
if (dev && (errors.length || warnings.length)) {
  console.warn(`Dev build: ${errors.length} error(s), ${warnings.length} warning(s) (run node tools/validate.mjs for the list)`);
}

// Styles and scripts
const cssFiles = walk('src/styles', '.css');
const styles = cssFiles.map((f) => `/* ${path.relative(ROOT, f)} */\n` + fs.readFileSync(f, 'utf8')).join('\n');
const jsFiles = [...walk('src/shared', '.js'), ...walk('src/app', '.js')];
let script = jsFiles.map((f) => `// ---- ${path.relative(ROOT, f)}\n` + fs.readFileSync(f, 'utf8')).join('\n;\n');
if (minify) {
  try {
    const { minify: terser } = await import('terser');
    const r = await terser(script, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
    script = r.code;
  } catch (e) {
    console.warn('terser not available or failed; building unminified:', e.message);
  }
}
script = script.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

// Downloadable files: store each distinct text once (labs repeat the Maven wrapper scripts, about 115 KB a copy).
if (course.files && typeof course.files === 'object') {
  const index = new Map();
  const blobs = [];
  const files = {};
  for (const [p, text] of Object.entries(course.files)) {
    if (!index.has(text)) { index.set(text, blobs.length); blobs.push(text); }
    files[p] = index.get(text);
  }
  course.files = files;
  course.fileBlobs = blobs;
}

// Data: gzip + base64 (dev builds keep plain JSON for easier debugging)
const json = JSON.stringify(course);
let dataTag;
let dataBytes;
if (dev && !args.includes('--gzip')) {
  const safe = json.replace(/</g, '\\u003c');
  dataTag = `<script id="course-data" type="application/json">${safe}</script>`;
  dataBytes = Buffer.byteLength(safe);
} else {
  const b64 = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
  dataTag = `<script id="course-data" type="application/octet-stream" data-encoding="gzip-base64">${b64}</script>`;
  dataBytes = b64.length;
}

const hash = crypto.createHash('sha256').update(script, 'utf8').digest('base64');
const CSP = [
  "default-src 'none'", `script-src 'sha256-${hash}'`, "style-src 'unsafe-inline'", 'img-src data: blob:',
  'font-src data:', "connect-src 'none'", "media-src 'none'", "object-src 'none'", "frame-src 'none'",
  "worker-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

const templatePath = path.join(ROOT, 'src', 'template.html');
const template = fs.existsSync(templatePath) ? fs.readFileSync(templatePath, 'utf8') : `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{{CSP}}">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{{TITLE}}</title><style>{{STYLES}}</style></head>
<body><main id="main"><p>Loading…</p></main>{{DATA}}<script>{{SCRIPTS}}</script>{{BUILD_INFO}}</body></html>`;

const buildInfo = `<!-- Built ${course.meta.builtAt} by tools/build.mjs${dev ? ' (dev)' : ''}. Do not edit by hand: edit src/ and rebuild. -->`;
// Replace placeholders with functions so `$` sequences in content are not treated as patterns.
let html = template
  .replace('{{CSP}}', () => CSP)
  .replace('{{TITLE}}', () => course.meta.title.replace(/&/g, '&amp;').replace(/</g, '&lt;'))
  .replace('{{STYLES}}', () => styles)
  .replace('{{DATA}}', () => dataTag)
  .replace('{{SCRIPTS}}', () => script)
  .replace('{{BUILD_INFO}}', () => buildInfo);

fs.writeFileSync(OUT, html);
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const total = Buffer.byteLength(html);
console.log(`Wrote ${path.relative(ROOT, OUT)}${CONTENT_ROOT !== ROOT ? ` (content from ${path.relative(ROOT, CONTENT_ROOT) || '.'})` : ''}: ${(total / 1024 / 1024).toFixed(2)} MB ` +
  `(scripts ${kb(Buffer.byteLength(script))} from ${jsFiles.length} files, styles ${kb(Buffer.byteLength(styles))}, ` +
  `data ${kb(dataBytes)} from ${kb(Buffer.byteLength(json))} JSON) in ${Date.now() - t0} ms` +
  (errors.length ? ` with ${errors.length} validation error(s)` : ''));
if (total > 8 * 1024 * 1024) { console.error('File is over the 8 MB limit'); process.exit(1); }

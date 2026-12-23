#!/usr/bin/env node
// Builds aws-cloud-course.html: validates the content, regenerates the lab README.md and
// cost.md files from the content, then inlines CSS, JavaScript, content, captured example
// outputs and lab starter files into one self-contained HTML file.
//   node tools/build.mjs            validate (drafting mode) and build
//   node tools/build.mjs --final    strict validation, fail on any error
//   node tools/build.mjs --no-validate
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, contentFiles, loadContent, loadOutputs } from './load-content.mjs';
import { generateLabDocs } from './gen-labs.mjs';

const args = process.argv.slice(2);
const FINAL = args.includes('--final');
const OUT = path.join(ROOT, 'aws-cloud-course.html');

if (!args.includes('--no-validate')) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/validate.mjs'), '--quiet'].concat(FINAL ? ['--final'] : []), { stdio: 'inherit' });
  if (r.status !== 0) {
    if (FINAL) { console.error('Validation failed; not building (--final).'); process.exit(1); }
    console.warn('Validation reported errors; building anyway (drafting mode).');
  }
}

const read = (p) => fs.readFileSync(p, 'utf8');
const list = (dir, ext) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => path.join(dir, f)) : []);

// 1. lab docs (README.md and cost.md per lab) from content
const COURSE = loadContent();
const labDocs = generateLabDocs(COURSE);

// 2. lab files to embed for download
const TEXT_EXT = new Set(['.md', '.sh', '.java', '.xml', '.json', '.yaml', '.yml', '.py', '.js', '.mjs', '.ts', '.txt', '.csv', '.properties', '.toml', '.ps1', '.sql', '.html', '.css', '.tf', '.env', '.example', '.cfg', '.ini', '.jsonl', '.http']);
const TEXT_NAMES = new Set(['Dockerfile', '.gitignore', '.dockerignore', 'Makefile', 'cdk.json', '.npmignore']);
const SKIP_DIRS = new Set(['target', 'cdk.out', 'node_modules', '.idea', '.vscode', '__pycache__', '.gradle', 'build']);
const labFiles = {};
let labBytes = 0;
function addLabDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) addLabDir(full); continue; }
    const ext = path.extname(entry.name);
    if (!TEXT_EXT.has(ext) && !TEXT_NAMES.has(entry.name)) continue;
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    const txt = read(full);
    if (txt.length > 400000) { console.warn(`skipping large lab file ${rel}`); continue; }
    labFiles[rel] = txt;
    labBytes += txt.length;
  }
}
if (fs.existsSync(path.join(ROOT, 'labs'))) addLabDir(path.join(ROOT, 'labs'));

// 3. scripts in load order
const scriptFiles = [
  ...list(path.join(ROOT, 'src/lib'), '.js'),
  ...list(path.join(ROOT, 'src/widgets'), '.js'),
  ...list(path.join(ROOT, 'src/app'), '.js'),
  ...contentFiles()
];
const outputs = loadOutputs();
const parts = scriptFiles.map((f) => `/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`);
parts.push(`/* ---- generated: example outputs ---- */\nCOURSE.addOutputs(${JSON.stringify(outputs)});`);
parts.push(`/* ---- generated: lab files ---- */\nCOURSE.addLabFiles(${JSON.stringify(labFiles)});`);
parts.push(`/* ---- generated: build info ---- */\nCOURSE.setMeta({ build: ${JSON.stringify({ at: new Date().toISOString(), files: scriptFiles.length, labFiles: Object.keys(labFiles).length })} });`);
parts.push('if (typeof App !== "undefined" && App.boot) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { App.boot(); }); else App.boot(); }');
const js = parts.join('\n\n').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

// 4. styles
const css = list(path.join(ROOT, 'src/styles'), '.css').map((f) => `/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`).join('\n\n');

// 5. template
const tplPath = path.join(ROOT, 'src/template.html');
if (!fs.existsSync(tplPath)) { console.error('src/template.html is missing'); process.exit(1); }
let html = read(tplPath);
if (!html.includes('<!-- @styles -->') || !html.includes('<!-- @scripts -->')) { console.error('template needs <!-- @styles --> and <!-- @scripts --> markers'); process.exit(1); }
html = html.replace('<!-- @styles -->', () => `<style>\n${css}\n</style>`).replace('<!-- @scripts -->', () => `<script>\n${js}\n</script>`);
fs.writeFileSync(OUT, html);

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`Built ${path.relative(ROOT, OUT)}: ${kb(Buffer.byteLength(html))} (scripts ${kb(Buffer.byteLength(js))}, styles ${kb(Buffer.byteLength(css))}, lab files ${Object.keys(labFiles).length} = ${kb(labBytes)}, outputs ${Object.keys(outputs).length}, lab docs ${labDocs.length})`);
if (Buffer.byteLength(html) > 8 * 1024 * 1024) { console.error('Output exceeds 8 MB'); process.exit(1); }

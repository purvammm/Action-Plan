#!/usr/bin/env node
// Builds aws-cloud-course.html: validates the content, regenerates the lab README.md and
// cost.md files from the content, then inlines CSS, JavaScript, content, captured example
// outputs and lab starter files into one self-contained HTML file.
//   node tools/build.mjs            validate (drafting mode) and build
//   node tools/build.mjs --final    strict validation, fail on any error
//   node tools/build.mjs --no-validate
//   node tools/build.mjs --out .work/check.html   write the page somewhere else (for checks while others build)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, contentFiles, loadContent, loadOutputs } from './load-content.mjs';
import { generateLabDocs } from './gen-labs.mjs';

const args = process.argv.slice(2);
const FINAL = args.includes('--final');
const outArg = args.indexOf('--out') >= 0 ? args[args.indexOf('--out') + 1] : null;
const OUT = outArg ? path.resolve(outArg) : path.join(ROOT, 'aws-cloud-course.html');
if (outArg) fs.mkdirSync(path.dirname(OUT), { recursive: true });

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

// 3. scripts in load order. The app is one <script>; every content file gets its own guarded
// <script> so a broken content file is reported (window.__contentErrors) instead of stopping the app.
// Widget logic (src/widgets) and widget UIs (src/app/6x-w-*.js) are also isolated, so one broken
// simulator cannot stop the app.
const isWidgetUi = (f) => /^6\d-w-/.test(path.basename(f));
const appFiles = [
  ...list(path.join(ROOT, 'src/lib'), '.js'),
  ...list(path.join(ROOT, 'src/app'), '.js').filter((f) => !isWidgetUi(f))
];
const widgetFiles = [...list(path.join(ROOT, 'src/widgets'), '.js'), ...list(path.join(ROOT, 'src/app'), '.js').filter(isWidgetUi)];
const cFiles = widgetFiles.concat(contentFiles());
const scriptFiles = appFiles.concat(cFiles);
const outputs = loadOutputs();
const safe = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const appJs = appFiles.map((f) => `/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`).join('\n\n');
const contentScripts = cFiles.map((f) => {
  const rel = path.relative(ROOT, f);
  // Widget files define globals with var/function at top level, so they are not wrapped in a block.
  const body = rel.startsWith('src/content/') ? `try {\n${read(f)}\n} catch (e) { (window.__contentErrors = window.__contentErrors || []).push({ file: ${JSON.stringify(rel)}, message: String(e && e.message || e) }); if (window.console) console.error('${rel}', e); }` : read(f);
  return `<script>\n/* ---- ${rel} ---- */\n${body}\n</script>`;
});
const tail = [
  `/* ---- generated: example outputs ---- */\nCOURSE.addOutputs(${JSON.stringify(outputs)});`,
  `/* ---- generated: lab files ---- */\nCOURSE.addLabFiles(${JSON.stringify(labFiles)});`,
  `/* ---- generated: build info ---- */\nCOURSE.setMeta({ build: ${JSON.stringify({ at: new Date().toISOString(), files: scriptFiles.length, labFiles: Object.keys(labFiles).length })} });`,
  'window.addEventListener("error", function (e) { if (e && e.filename === "" && e.message && /SyntaxError/.test(e.message)) (window.__contentErrors = window.__contentErrors || []).push({ file: "inline script", message: e.message }); });',
  'if (typeof App !== "undefined" && App.boot) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { App.boot(); }); else App.boot(); }'
].join('\n\n');
const scriptsHtml = [`<script>\n${safe(appJs)}\n</script>`].concat(contentScripts.map((c) => c.replace(/^<script>\n([\s\S]*)\n<\/script>$/, (all, body) => `<script>\n${safe(body)}\n</script>`))).concat([`<script>\n${safe(tail)}\n</script>`]).join('\n');
const js = appJs + contentScripts.join('') + tail;

// 4. styles
const css = list(path.join(ROOT, 'src/styles'), '.css').map((f) => `/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`).join('\n\n');

// 5. template
const tplPath = path.join(ROOT, 'src/template.html');
if (!fs.existsSync(tplPath)) { console.error('src/template.html is missing'); process.exit(1); }
let html = read(tplPath);
if (!html.includes('<!-- @styles -->') || !html.includes('<!-- @scripts -->')) { console.error('template needs <!-- @styles --> and <!-- @scripts --> markers'); process.exit(1); }
html = html.replace('<!-- @styles -->', () => `<style>\n${css}\n</style>`).replace('<!-- @scripts -->', () => scriptsHtml);
fs.writeFileSync(OUT, html);

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`Built ${path.relative(ROOT, OUT)}: ${kb(Buffer.byteLength(html))} (scripts ${kb(Buffer.byteLength(js))}, styles ${kb(Buffer.byteLength(css))}, lab files ${Object.keys(labFiles).length} = ${kb(labBytes)}, outputs ${Object.keys(outputs).length}, lab docs ${labDocs.length})`);
if (Buffer.byteLength(html) > 8 * 1024 * 1024) { console.error('Output exceeds 8 MB'); process.exit(1); }

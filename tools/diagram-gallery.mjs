#!/usr/bin/env node
// Diagram gallery (DIAGRAMS.md §13): renders diagram specs in Chromium with the page's figure markup and the
// real --d-* theme tokens, then screenshots every diagram at each width and theme so you can look at them.
//
//   node tools/diagram-gallery.mjs                     the fixtures in tests/unit/diagram-fixtures.yaml
//   node tools/diagram-gallery.mjs --page m03-l4       the diagrams of one page (or every page whose id starts with m03)
//   node tools/diagram-gallery.mjs --spec file.yaml    specs from a file: a list, or a mapping with diagrams:
//   options: --only id1,id2   --widths 1280,360   --themes light,dark   --column 680 (lesson column at wide widths)
//            --out <dir>      --no-shots (write the HTML only)   --broken (also show the fixtures' broken specs)
//            --root <dir>     read --page content from another project root (the renderer is always this one)
//
// Output goes to /projects/sandbox/.work/diagrams/<name>/ (or $SD_GALLERY_DIR/<name>/): gallery.html and
// <id>--<width>-<theme>.png per diagram. The run prints every PNG path, validation messages and layout notes,
// and checks the rendered SVG in the browser: overlapping text, text outside the drawing, and text wider than
// SDDiagram.measure estimated (the estimate must stay pessimistic). Exit code 1 when a spec has validation
// errors (except --broken ones) or any of those checks fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); if (i >= 0 && args[i + 1] && !args[i + 1].startsWith('--')) return args[i + 1]; const eq = args.find((a) => a.startsWith(`--${name}=`)); return eq ? eq.slice(name.length + 3) : def; };
const flag = (name) => args.includes(`--${name}`);
if (flag('help') || flag('h')) {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
  const head = [];
  for (const l of lines) { if (!l.startsWith('//')) break; head.push(l.slice(3)); }
  console.log(head.join('\n'));
  process.exit(0);
}

const widths = opt('widths', '1280,360').split(',').map(Number).filter((n) => n > 0);
const themes = opt('themes', 'light,dark').split(',').filter((t) => t === 'light' || t === 'dark');
const column = Number(opt('column', '680'));
const only = opt('only', '') ? new Set(opt('only', '').split(',')) : null;

// ------------------------------------------------------------------ specs
function readYamlFile(file) { return yaml.load(fs.readFileSync(file, 'utf8')); }
function listYaml(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function rec(d) { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); if (e.isDirectory()) rec(p); else if (/\.ya?ml$/.test(e.name)) out.push(p); } })(dir);
  return out;
}
let specs = [];
let name = 'fixtures';
const brokenSpecs = [];
if (opt('spec')) {
  const file = path.resolve(opt('spec'));
  const d = readYamlFile(file);
  specs = Array.isArray(d) ? d : (d && Array.isArray(d.diagrams) ? d.diagrams : d && Array.isArray(d.valid) ? d.valid : []);
  name = path.basename(file).replace(/\.ya?ml$/, '');
} else if (opt('page')) {
  const want = opt('page');
  const contentRoot = path.resolve(opt('root', ROOT));
  name = want;
  for (const f of listYaml(path.join(contentRoot, 'src', 'content'))) {
    let d;
    try { d = readYamlFile(f); } catch (e) { console.error(`${path.relative(contentRoot, f)}: ${e.message}`); continue; }
    const rel = path.relative(path.join(contentRoot, 'src', 'content'), f).replace(/\\/g, '/').replace(/\.ya?ml$/, '');
    const pid = d && !Array.isArray(d) && d.id ? String(d.id) : '';
    const fileId = rel.replace('/', '-');
    const hit = pid === want || fileId === want || pid.startsWith(`${want}-`) || fileId.startsWith(`${want}-`) || rel.startsWith(`${want}/`);
    if (hit && d && Array.isArray(d.diagrams)) specs.push(...d.diagrams);
  }
  if (!specs.length) { console.error(`No diagrams found for page "${want}" under src/content (looked for a file with id: ${want} or src/content/${want.replace('-', '/')}.yaml)`); process.exit(2); }
} else {
  const d = readYamlFile(path.join(ROOT, 'tests', 'unit', 'diagram-fixtures.yaml'));
  specs = d.valid || [];
  if (flag('broken')) for (const b of d.broken || []) brokenSpecs.push(b.spec);
}
specs = specs.concat(brokenSpecs).filter((s) => s && typeof s === 'object' && (!only || only.has(s.id)));
if (!specs.length) { console.error('No specs to render'); process.exit(2); }

const baseOut = process.env.SD_GALLERY_DIR || (fs.existsSync('/projects/sandbox/.work') ? '/projects/sandbox/.work/diagrams' : path.join(os.tmpdir(), 'sd-diagrams'));
const out = path.resolve(opt('out', path.join(baseOut, name.replace(/[^A-Za-z0-9_.-]+/g, '-'))));
fs.mkdirSync(out, { recursive: true });

// ------------------------------------------------------------------ validation in Node
const rendererFile = path.join(ROOT, 'src', 'shared', 'diagram.js');
await import(rendererFile);
const D = globalThis.SDDiagram;
const messages = new Map();
for (const s of specs) {
  let v;
  try { v = D.validate(s, { warnings: true }); } catch (e) { v = [`validate threw: ${e.message}`]; }
  messages.set(s.id, v.map((m) => (typeof m === 'string' ? { level: 'error', msg: m } : { level: m.level || 'warn', msg: m.msg })));
}

// ------------------------------------------------------------------ theme tokens (src/styles/00-tokens.css)
const FALLBACK = {
  light: { '--d-ink': '#0f172a', '--d-line': '#475569', '--d-fill': '#ffffff', '--d-fill-2': '#f1f5f9', '--d-accent': '#1d4ed8', '--d-muted': '#64748b', '--d-hot': '#b91c1c', '--d-ok': '#15803d', '--d-warn': '#b45309', '--d-region': '#eff6ff' },
  dark: { '--d-ink': '#e2e8f0', '--d-line': '#94a3b8', '--d-fill': '#0f172a', '--d-fill-2': '#1e293b', '--d-accent': '#93c5fd', '--d-muted': '#94a3b8', '--d-hot': '#fca5a5', '--d-ok': '#86efac', '--d-warn': '#fcd34d', '--d-region': '#172554' },
};
function tokens() {
  const f = path.join(ROOT, 'src', 'styles', '00-tokens.css');
  const res = { light: { ...FALLBACK.light }, dark: { ...FALLBACK.dark }, page: { light: {}, dark: {} } };
  if (!fs.existsSync(f)) return res;
  const css = fs.readFileSync(f, 'utf8');
  const cut = css.search(/\[data-theme="dark"\]|\.theme-dark\s*\{/);
  const parts = { light: cut > 0 ? css.slice(0, cut) : css, dark: cut > 0 ? css.slice(cut) : '' };
  for (const t of ['light', 'dark']) {
    for (const m of parts[t].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
      if (m[1].startsWith('--d-')) res[t][m[1]] = m[2].trim();
      else if (['--bg', '--text', '--text-2', '--muted', '--border'].includes(m[1]) && !res.page[t][m[1]]) res.page[t][m[1]] = m[2].trim();
    }
  }
  return res;
}
const T = tokens();
const vars = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');

// ------------------------------------------------------------------ HTML
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const items = specs.map((s, i) => {
  const msgs = messages.get(s.id) || [];
  return `<section class="item" data-i="${i}" id="d-${esc(s.id)}"><p class="meta">${esc(s.id)} · ${esc(s.kind)}<span class="info"></span></p>
<figure class="diagram"><p class="diagram-title">${esc(s.title)}</p><div class="diagram-scroll"><div class="diagram-svg"></div></div>${s.caption ? `<figcaption class="diagram-caption">${esc(s.caption)}</figcaption>` : ''}</figure>
${msgs.length ? `<ul class="msgs">${msgs.map((m) => `<li class="${m.level}">${esc(m.msg)}</li>`).join('')}</ul>` : ''}<ul class="qa"></ul></section>`;
}).join('\n');
const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Diagram gallery: ${esc(name)}</title>
<style>
.theme-light{${vars(T.light)};--bg:${T.page.light['--bg'] || '#fff'};--text:${T.page.light['--text'] || '#0f172a'};--text-2:${T.page.light['--text-2'] || '#334155'};--muted:${T.page.light['--muted'] || '#5b6b80'};--border:${T.page.light['--border'] || '#e2e8f0'};color-scheme:light}
.theme-dark{${vars(T.dark)};--bg:${T.page.dark['--bg'] || '#0b1120'};--text:${T.page.dark['--text'] || '#e6ebf2'};--text-2:${T.page.dark['--text-2'] || '#c3cdda'};--muted:${T.page.dark['--muted'] || '#9aa8bb'};--border:${T.page.dark['--border'] || '#243149'};color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;font-size:16px;line-height:1.6}
main{max-width:${column + 32}px;margin:0 auto;padding:24px 16px}
h1{font-size:20px;margin:0 0 20px}
.item{margin:0 0 36px}
.meta{margin:0 0 6px;font:600 12px/1.4 ui-monospace,Menlo,Consolas,monospace;color:var(--muted)}
.meta .info{font-weight:400;margin-left:8px}
figure.diagram{margin:0}
.diagram-title{margin:0 0 8px;font-weight:700;font-size:.92rem;color:var(--text-2)}
.diagram-scroll{border:1px solid var(--border);border-radius:16px;background:var(--d-fill);padding:16px;overflow:hidden}
.diagram-scroll.is-scroll{overflow-x:auto}
img,svg{display:block;max-width:100%}
.diagram-svg>svg{width:100%;height:auto;margin:0 auto}
.diagram-caption{margin-top:8px;color:var(--muted);font-size:.875rem}
.msgs,.qa{margin:8px 0 0;padding:0 0 0 18px;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace}
.msgs .error,.qa li{color:#dc2626}.msgs .warn{color:#b45309}
</style></head><body class="theme-light"><main><h1>Diagram gallery: ${esc(name)} (${specs.length})</h1>
${items}
</main>
<script id="specs" type="application/json">${JSON.stringify(specs).replace(/</g, '\\u003c')}</script>
<script>${fs.readFileSync(rendererFile, 'utf8').replace(/<\/script/gi, '<\\/script')}</script>
<script>
(function () {
  const specs = JSON.parse(document.getElementById('specs').textContent);
  function qa(svg) {
    const found = [];
    const texts = Array.from(svg.querySelectorAll('text'));
    const vb = svg.viewBox.baseVal;
    const boxes = texts.map((t) => { const b = t.getBBox(); return { t, x: b.x, y: b.y, w: b.width, h: b.height }; });
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i];
      if (a.x < vb.x - 0.5 || a.y < vb.y - 0.5 || a.x + a.w > vb.x + vb.width + 0.5 || a.y + a.h > vb.y + vb.height + 0.5) found.push('text outside the drawing: "' + a.t.textContent + '"');
      const fs = Number(a.t.getAttribute('font-size')) || 13;
      const est = SDDiagram.measure(a.t.textContent, fs, Number(a.t.getAttribute('font-weight')) || 400);
      const adv = a.t.getComputedTextLength();
      if (!a.t.classList.contains('d-mono') && adv > est + 0.3) found.push('text wider than its estimate (' + adv.toFixed(1) + ' > ' + est.toFixed(1) + '): "' + a.t.textContent + '"');
      for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j];
        const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ix > 1 && iy > 2.5) found.push('overlapping text: "' + a.t.textContent + '" and "' + b.t.textContent + '"');
      }
    }
    return found;
  }
  window.drawAll = function () {
    const report = [];
    document.querySelectorAll('.item').forEach((it) => {
      const spec = specs[Number(it.dataset.i)];
      const box = it.querySelector('.diagram-svg'), sc = it.querySelector('.diagram-scroll');
      sc.classList.remove('is-scroll');
      box.innerHTML = '';
      const w = Math.round(box.clientWidth);
      const r = { id: spec.id, width: w, qa: [] };
      try {
        box.innerHTML = SDDiagram.render(spec, { width: w });
        const svg = box.querySelector('svg');
        const min = Number(svg.getAttribute('data-min-width'));
        const vbw = svg.viewBox.baseVal.width;
        if (min > w) { svg.style.minWidth = min + 'px'; sc.classList.add('is-scroll'); }
        r.layout = svg.getAttribute('data-layout') || '';
        r.natural = Math.round(vbw);
        r.scroll = min > w;
        r.scale = Math.min(1, (r.scroll ? min : w) / vbw);
        r.qa = qa(svg);
      } catch (e) { r.error = e.message; box.textContent = 'render failed: ' + e.message; }
      it.querySelector('.info').textContent = 'width ' + w + ' · ' + (r.layout || '') + ' · natural ' + (r.natural || '?') + (r.scroll ? ' · scrolls' : '') + (r.scale < 1 ? ' · scale ' + r.scale.toFixed(2) : '');
      it.querySelector('.qa').innerHTML = r.qa.map((q) => '<li>' + q.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</li>').join('');
      report.push(r);
    });
    document.documentElement.dataset.ready = '1';
    return report;
  };
  window.drawAll();
})();
</script></body></html>`;
const htmlFile = path.join(out, 'gallery.html');
fs.writeFileSync(htmlFile, html);
console.log(`HTML: ${htmlFile}`);

// ------------------------------------------------------------------ screenshots
let problems = 0;
for (const s of specs) for (const m of messages.get(s.id) || []) { console.log(`${m.level === 'error' ? '✗' : '!'} ${m.msg}`); if (m.level === 'error' && !brokenSpecs.includes(s)) problems++; }
if (!flag('no-shots')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const consoleErrors = [];
  try {
    for (const theme of themes) {
      for (const width of widths) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: width < 600 ? 2 : 1 });
        page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
        page.on('pageerror', (e) => consoleErrors.push(e.message));
        await page.goto(`file://${htmlFile}`);
        await page.evaluate((t) => { document.body.className = `theme-${t}`; }, theme);
        const report = await page.evaluate(() => window.drawAll());
        for (const r of report) {
          const tag = `${r.id} @${width} ${theme}`;
          if (r.error) { console.log(`✗ ${tag}: render failed: ${r.error}`); problems++; continue; }
          const file = path.join(out, `${r.id}--${width}-${theme}.png`);
          await page.locator(`section[id="d-${r.id}"] figure`).screenshot({ path: file });
          const note = `${r.layout}, natural ${r.natural} px in ${r.width} px${r.scroll ? ', scrolls' : ''}${r.scale < 1 ? `, scale ${r.scale.toFixed(2)}` : ''}`;
          console.log(`${r.qa.length ? '✗' : '✓'} ${file} (${note})`);
          if (theme === themes[0]) for (const q of r.qa) { console.log(`    ${q}`); problems++; }
        }
        await page.close();
      }
    }
  } finally { await browser.close(); }
  for (const e of [...new Set(consoleErrors)]) { console.log(`✗ console: ${e}`); problems++; }
}
console.log(problems ? `${problems} problem(s) found` : 'No problems found');
process.exitCode = problems ? 1 : 0;

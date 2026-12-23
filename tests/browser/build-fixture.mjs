#!/usr/bin/env node
// Builds a test variant of the course: the real app (src/template.html, src/styles, src/lib, src/widgets,
// src/app) with small, stable fixture content (src/content/00-registry.js, 01-course.js, the facts files
// and tests/fixtures/content/*.js) instead of the full course, so browser tests are deterministic while
// the content is still being written. It inlines everything the same way as tools/build.mjs.
//   node tests/browser/build-fixture.mjs             -> tests/browser/.out/fixture.html (fixture content)
//   node tests/browser/build-fixture.mjs --content   -> tests/browser/.out/content.html (the real src/content)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FIXTURE_HTML = path.join(ROOT, 'tests', 'browser', '.out', 'fixture.html');
export const CONTENT_HTML = path.join(ROOT, 'tests', 'browser', '.out', 'content.html');

const read = (p) => fs.readFileSync(p, 'utf8');
const list = (dir, ext) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => path.join(dir, f)) : []);
const safe = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

// Captured example outputs, read the same way as tools/load-content.mjs (one JSON file per group).
function realOutputs() {
  const dir = path.join(ROOT, 'src/content/generated/outputs');
  const all = {};
  for (const f of list(dir, '.json')) {
    try {
      const data = JSON.parse(read(f));
      for (const [k, v] of Object.entries(data.outputs || data)) { if (k !== 'tools' && k !== 'ranAt') all[k] = Object.assign({ tools: data.tools, ranAt: data.ranAt }, v); }
    } catch (e) { /* a half-written output file is left out */ }
  }
  return all;
}

// Files other agents are still writing may not parse yet; the fixture build leaves those out (and says
// so) instead of failing, and gives every source file its own <script> so one problem stays contained.
function parses(file) {
  try { new vm.Script(read(file), { filename: file }); return true; } catch (e) { return false; }
}

// opts.content: 'fixture' (default) or 'real' (every src/content file, its outputs and no lab files).
export function buildFixture(opts = {}) {
  const real = opts.content === 'real';
  const all = [...list(path.join(ROOT, 'src/lib'), '.js'), ...list(path.join(ROOT, 'src/widgets'), '.js'), ...list(path.join(ROOT, 'src/app'), '.js')];
  const skipped = all.filter((f) => !parses(f)).map((f) => path.relative(ROOT, f));
  const appFiles = all.filter((f) => skipped.indexOf(path.relative(ROOT, f)) < 0);
  const shared = list(path.join(ROOT, 'src/content'), '.js').filter((f) => real || /^(00-registry|01-course|02-facts|03-facts)/.test(path.basename(f)));
  const fixtures = real ? [] : list(path.join(ROOT, 'tests/fixtures/content'), '.js');
  const contentFiles = shared.concat(fixtures).sort((a, b) => (path.basename(a) < path.basename(b) ? -1 : 1));
  const scripts = appFiles.map((f) => `<script>\n${safe(`/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`)}\n</script>`).concat(contentFiles.map((f) => {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    return `<script>\n${safe(`/* ---- ${rel} ---- */\ntry {\n${read(f)}\n} catch (e) { (window.__contentErrors = window.__contentErrors || []).push({ file: ${JSON.stringify(rel)}, message: String(e && e.message || e) }); if (window.console) console.error('${rel}', e); }`)}\n</script>`;
  }));
  const tail = [
    real ? `COURSE.addOutputs(${JSON.stringify(realOutputs())});` : 'COURSE.addOutputs({});',
    real ? 'COURSE.addLabFiles({});' : 'COURSE.addLabFiles({ "labs/m01-account/verify.sh": "#!/usr/bin/env bash\\necho PASS fixture\\n" });',
    `COURSE.setMeta({ build: ${JSON.stringify({ at: new Date().toISOString(), files: appFiles.length + contentFiles.length, labFiles: 1, fixture: true })} });`,
    'if (typeof App !== "undefined" && App.boot) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { App.boot(); }); else App.boot(); }'
  ].join('\n');
  scripts.push(`<script>\n${safe(tail)}\n</script>`);
  const css = list(path.join(ROOT, 'src/styles'), '.css').map((f) => `/* ---- ${path.relative(ROOT, f)} ---- */\n${read(f)}`).join('\n\n');
  let html = read(path.join(ROOT, 'src/template.html'));
  html = html.replace('<!-- @styles -->', () => `<style>\n${css}\n</style>`).replace('<!-- @scripts -->', () => scripts.join('\n'));
  const out = real ? CONTENT_HTML : FIXTURE_HTML;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  return { file: out, bytes: Buffer.byteLength(html), content: contentFiles.map((f) => path.basename(f)), skipped };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = buildFixture({ content: process.argv.includes('--content') ? 'real' : 'fixture' });
  console.log(`Built ${path.relative(ROOT, r.file)}: ${(r.bytes / 1024).toFixed(0)} KB with content ${r.content.join(', ')}`);
  if (r.skipped.length) console.warn(`Left out (does not parse yet): ${r.skipped.join(', ')}`);
}

// Renders every diagram in src/content (plus built-in fixtures of each type) to build/diagram-preview.html.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
globalThis.window = globalThis;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
eval(fs.readFileSync(path.join(root, 'src/app/40-diagram.js'), 'utf8'));
eval(fs.readFileSync(path.join(root, 'src/app/41-highlight.js'), 'utf8'));
const specs = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.ya?ml$/.test(f)) { try { const doc = yaml.load(fs.readFileSync(p, 'utf8')); for (const s of (doc && doc.diagrams) || []) specs.push([path.relative(root, p), s]); } catch (e) { console.error('yaml', p, e.message); } } } };
walk(path.join(root, 'src/content'));
const fx = JSON.parse(fs.readFileSync(path.join(root, 'tests/unit/diagram-fixtures.json'), 'utf8'));
for (const s of fx) specs.push(['fixture', s]);
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
let html = `<!doctype html><meta charset=utf-8><style>${css} body{padding:12px} .col{display:grid;gap:16px} .pair{display:grid;grid-template-columns:1024px 320px;gap:16px;align-items:start} .box{border:1px solid var(--border);padding:8px;border-radius:12px;background:var(--surface)}</style>`;
for (const theme of ['light', 'dark']) {
  html += `<section data-theme="${theme}" style="background:var(--bg);color:var(--fg);padding:12px"><h2>${theme}</h2><div class=col>`;
  for (const [src, s] of specs) html += `<div><p class=small>${src} · ${s.id} (${s.type})</p><div class=pair><div class=box>${GA.diagram.render(s, { narrow: false })}</div><div class=box>${GA.diagram.render(s, { narrow: true })}</div></div></div>`;
  html += `<div class="code"><pre><code>${GA.highlight('import numpy as np\n# comment\ndef f(x: int) -> str:\n    return f"{x}" + \'s\'  # ok\nprint(f(3), 0.5, None)', 'python')}</code></pre></div>`;
  html += `<div class="code"><pre><code>${GA.highlight('$ uv add httpx --dev\nResolved 12 packages in 31ms\n$ ollama pull qwen3.5:4b\nsuccess', 'console')}</code></pre></div>`;
  html += `<div class="code"><pre><code>${GA.highlight("CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);\nSET hnsw.ef_search = 80; -- recall\nSELECT id FROM chunks ORDER BY embedding <=> '[1,2,3]' LIMIT 5;", 'sql')}</code></pre></div>`;
  html += `</div></section>`;
}
fs.mkdirSync(path.join(root, 'build'), { recursive: true });
fs.writeFileSync(path.join(root, 'build/diagram-preview.html'), html);
console.log('diagrams:', specs.length);

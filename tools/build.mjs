// Builds the single-file guide: The-Art-of-Feeling-Better.html. No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, dataFiles, appFiles } from './load.mjs';

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// Count unique sources screened in research/notes (by DOI, else URL), so the guide states a real number.
function screenedCount() {
  const keys = new Set();
  const dir = path.join(ROOT, 'research/notes');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    const re = /^### (\S+)\s*\n([\s\S]*?)(?=^### |^## |(?![\s\S]))/gm;
    let m;
    while ((m = re.exec(t))) {
      const link = /^- link:\s*(.*)$/m.exec(m[2]);
      const line = link ? link[1] : '';
      const doi = /(10\.\d{4,9}\/[^\s|)]+)/.exec(line);
      const url = /(https?:\/\/[^\s|)]+)/.exec(line);
      keys.add(doi ? 'doi:' + doi[1].toLowerCase().replace(/[.,;]+$/, '') : url ? 'url:' + url[1].toLowerCase().replace(/\/+$/, '') : 'key:' + m[1]);
    }
  }
  return keys.size;
}

const css = read('src/styles-1.css') + '\n' + read('src/styles-2.css');
const parts = [];
for (const f of dataFiles()) parts.push(`/* ${f} */\n` + read(f));
parts.push(`TAFB.meta.screened = ${screenedCount()};`);
for (const f of appFiles()) parts.push(`/* ${f} */\n` + read(f));
let js = '(function () {\n"use strict";\nvar TAFB = {};\nwindow.TAFB = TAFB;\n' + parts.join('\n') + '\n})();';
if (/<\/script/i.test(js)) throw new Error('Script content contains </script');
new vm.Script(js, { filename: 'embedded.js' }); // throws on any syntax error
let html = read('src/index.html');
html = html.replace('/*STYLES*/', () => css).replace('/*SCRIPT*/', () => js);
const out = path.join(ROOT, 'The-Art-of-Feeling-Better.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.basename(out)} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);

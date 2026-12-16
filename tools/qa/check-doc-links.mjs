// Checks that every https link in the Markdown docs matches a URL in the app's source list,
// so citations in the reports can't drift from the verified data. Usage: node tools/qa/check-doc-links.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { root } from './lib.mjs';

const ctx = { AOB: { data: {} } }; vm.createContext(ctx);
vm.runInContext(readFileSync(join(root, 'src/data/40-sources.js'), 'utf8'), ctx);
const known = ctx.AOB.data.sources.map((s) => s.url).filter(Boolean).sort((a, b) => b.length - a.length);
// Links in the docs that are not citations (navigation, tools, services) and are allowed.
const allowed = ['https://pubmed.ncbi.nlm.nih.gov/34054628/', 'https://pubmed.ncbi.nlm.nih.gov/26479070/', 'https://assumeschool.com/'];
let bad = 0, total = 0;
for (const f of ['research/RESEARCH-REPORT.md', 'research/METHODOLOGY.md', 'research/QA-REPORT.md', 'README.md']) {
  let md; try { md = readFileSync(join(root, f), 'utf8'); } catch { continue; }
  for (let i = md.indexOf('](https://'); i !== -1; i = md.indexOf('](https://', i + 1)) {
    total++;
    const at = i + 2;
    const hit = known.find((u) => md.startsWith(u, at) && md[at + u.length] === ')') || allowed.find((u) => md.startsWith(u, at) && md[at + u.length] === ')');
    if (!hit) { bad++; console.log(`  ✗ ${f}: ${md.slice(at, md.indexOf(')', at + 30) + 1)}`); }
  }
}
console.log(`${total} links checked in docs, ${bad} not matching the verified source list.`);
if (bad) process.exit(1);

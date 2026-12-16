// Link check for the Research & Sources data.
// DOIs are checked against the doi.org handle API (does the DOI exist?), so publisher bot-blocking does not
// cause false alarms. Other URLs are fetched with GET and redirects followed.
// Usage: node tools/qa/links.mjs            (writes a JSON report next to the other QA output)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { root, OUT } from './lib.mjs';

const ctx = { AOB: { data: {} } };
vm.createContext(ctx);
vm.runInContext(readFileSync(join(root, 'src/data/40-sources.js'), 'utf8'), ctx);
const sources = ctx.AOB.data.sources;

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 (link check)';
const withTimeout = (ms) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; };

async function checkDoi(url) {
  const doi = decodeURIComponent(url.replace(/^https?:\/\/(dx\.)?doi\.org\//i, ''));
  const t = withTimeout(20000);
  try {
    const r = await fetch('https://doi.org/api/handles/' + encodeURI(doi), { signal: t.signal, headers: { 'User-Agent': UA } });
    const j = await r.json().catch(() => ({}));
    if (j.responseCode === 1) return { ok: true, status: 'DOI registered' };
    if (j.responseCode === 100) return { ok: false, status: 'DOI not found' };
    return { ok: null, status: 'doi.org HTTP ' + r.status + ' code ' + j.responseCode };
  } catch (e) { return { ok: null, status: 'error: ' + (e.name === 'AbortError' ? 'timeout' : e.message) }; }
  finally { t.done(); }
}

async function checkUrl(url) {
  const t = withTimeout(20000);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: t.signal, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } });
    // 401/403/429 usually mean bot protection rather than a missing page.
    const ok = r.ok ? true : r.status === 404 || r.status === 410 ? false : null;
    return { ok, status: 'HTTP ' + r.status + (r.url && r.url !== url ? ' → ' + r.url : '') };
  } catch (e) { return { ok: null, status: 'error: ' + (e.name === 'AbortError' ? 'timeout' : (e.cause && e.cause.code) || e.message) }; }
  finally { t.done(); }
}

const queue = sources.filter((s) => s.url).map((s) => ({ id: s.id, url: s.url }));
const results = [];
async function worker() {
  while (queue.length) {
    const s = queue.shift();
    const r = /doi\.org\//i.test(s.url) ? await checkDoi(s.url) : await checkUrl(s.url);
    results.push({ ...s, ...r });
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
results.sort((a, b) => String(a.ok).localeCompare(String(b.ok)) || a.id.localeCompare(b.id));
const ok = results.filter((r) => r.ok === true), bad = results.filter((r) => r.ok === false), unknown = results.filter((r) => r.ok === null);
for (const r of [...bad, ...unknown]) console.log((r.ok === false ? '  ✗ ' : '  ? ') + r.id + '  ' + r.url + '  ' + r.status);
console.log(`\n${results.length} links: ${ok.length} OK, ${bad.length} broken, ${unknown.length} could not be confirmed (blocked, timeout or bot protection).`);
writeFileSync(join(OUT, 'links.json'), JSON.stringify(results, null, 2));
if (bad.length) process.exit(1);

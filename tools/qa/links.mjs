// Checks that every cited source link resolves (needs internet). DOIs are also checked against Crossref.
import { loadTAFB } from '../load.mjs';

const T = loadTAFB();
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, headers) {
  for (let i = 0; i < 4; i++) { const r = await fetch(url, { headers, redirect: 'follow' }); if (r.status !== 429) return r; await sleep(2000 * (i + 1)); }
  return fetch(url, { headers, redirect: 'follow' });
}
let ok = 0;
const problems = [];
for (const s of T.sources) {
  const urls = [s.url].concat((s.also || []).map((a) => a.url));
  for (const url of urls) {
    let status = 0;
    try {
      const doi = /^https:\/\/doi\.org\/(.+)$/.exec(url);
      if (doi) {
        await sleep(700);
        const r = await get('https://api.crossref.org/works/' + doi[1], { 'User-Agent': 'TheArtOfFeelingBetter-linkcheck/1.0 (mailto:noreply@example.org)' });
        status = r.status;
        if (r.ok) { const j = await r.json(); const title = (j.message.title || [''])[0]; if (!title) status = 0; }
      } else {
        const r = await get(url, { 'User-Agent': UA });
        status = r.status;
      }
    } catch (e) { status = 'error: ' + ((e.cause && e.cause.code) || e.message).toString().slice(0, 60); }
    if (status === 200) ok++; else problems.push(`${s.id} ${url} -> ${status}`);
  }
}
console.log(`${ok} links confirmed.`);
if (problems.length) console.log('Not confirmed automatically:\n  ' + problems.join('\n  '));

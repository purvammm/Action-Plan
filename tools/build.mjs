// Build: inline CSS and JS into one standalone HTML file, plus an optional hostable copy in /docs.
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const OUT = 'The-Art-of-Becoming-60-Day-Journey.html';

const read = (p) => readFileSync(p, 'utf8');
const listJs = (dir) => readdirSync(join(src, dir)).filter((f) => f.endsWith('.js')).sort().map((f) => join(dir, f));

const files = [...listJs('data'), ...listJs('app')];
let js = '';
for (const f of files) js += `\n/* ===== ${f} ===== */\n` + read(join(src, f)) + '\n';
// Keep the inline script safe inside HTML: never allow a literal closing script tag or comment opener.
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const css = read(join(src, 'styles.css'));
const template = read(join(src, 'index.html'));
if (!template.includes('/*STYLES*/') || !template.includes('/*SCRIPTS*/')) throw new Error('Template placeholders missing');

const assemble = (headExtra) => template
  .replace('<!--HEAD_EXTRA-->', headExtra || '')
  .replace('/*STYLES*/', () => css)
  .replace('/*SCRIPTS*/', () => js);

const single = assemble('');
writeFileSync(join(root, OUT), single);

// Hostable copy (GitHub Pages / Netlify): same app + manifest + offline service worker.
const docs = join(root, 'docs');
if (!existsSync(docs)) mkdirSync(docs, { recursive: true });
const iconLinks = existsSync(join(docs, 'icon-180.png'))
  ? '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">'
  : '<link rel="manifest" href="manifest.webmanifest">';
const hosted = assemble(iconLinks);
writeFileSync(join(docs, 'index.html'), hosted);
// Cache name changes only when the app changes, so rebuilding without edits produces no diff.
const version = createHash('sha256').update(hosted).digest('hex').slice(0, 10);
const icons = ['icon-180.png', 'icon-192.png', 'icon-512.png'].filter((f) => existsSync(join(docs, f)));
writeFileSync(join(docs, 'manifest.webmanifest'), JSON.stringify({
  name: 'The Art of Becoming', short_name: 'Becoming', start_url: './', scope: './', display: 'standalone',
  background_color: '#FBF8F1', theme_color: '#FBF8F1', description: 'A private, offline 60-day practice.',
  icons: existsSync(join(docs, 'icon-512.png')) ? [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] : []
}, null, 2));
writeFileSync(join(docs, 'sw.js'), `// Offline support for the hosted copy. Caches the app shell; your data stays in localStorage.
const CACHE = 'aob-${version}';
const ASSETS = ${JSON.stringify(['./', './index.html', './manifest.webmanifest', ...icons.map((f) => './' + f)])};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html'))));
});
`);
writeFileSync(join(docs, '.nojekyll'), '');

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
console.log(`Built ${OUT} (${kb(single)}) from ${files.length} JS files; docs/index.html (${kb(read(join(docs, 'index.html')))}).`);

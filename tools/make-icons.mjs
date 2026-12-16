// Render the home-screen icons for the hosted copy (docs/) with Playwright.
// Usage: node tools/make-icons.mjs   then   node tools/build.mjs   (the build links the icons when they exist)
import { join } from 'node:path';
import { loadPlaywright, root } from './qa/lib.mjs';

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <path d="M16 6c3.6 4 3.6 9.8 0 14-3.6-4.2-3.6-10 0-14z" fill="none" stroke="#7B6DC9" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M8 13c4.8.4 8 4.1 8 9-4.9-.3-8-4.1-8-9zM24 13c-4.8.4-8 4.1-8 9 4.9-.3 8-4.1 8-9z" fill="none" stroke="#6E8E71" stroke-width="1.7" stroke-linejoin="round"/>
  <circle cx="16" cy="25.5" r="1.4" fill="#C9A04A"/></svg>`;
// Full-bleed, opaque square (iOS rounds the corners itself). The mark stays inside the central 60% so the
// same artwork also works as a maskable Android icon.
const html = (size) => `<!doctype html><html><body style="margin:0">
  <div style="width:${size}px;height:${size}px;display:grid;place-items:center;
    background:radial-gradient(circle at 30% 20%, #EFE9FB 0%, #FBF8F1 55%), #FBF8F1;">
    <div style="width:${Math.round(size * 0.6)}px;height:${Math.round(size * 0.6)}px">${mark.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
  </div></body></html>`;

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(html(size));
  await page.screenshot({ path: join(root, 'docs', `icon-${size}.png`), omitBackground: false });
  await page.close();
}
await browser.close();
console.log('Icons written to docs/: icon-180.png, icon-192.png, icon-512.png');

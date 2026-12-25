// Starts each Playwright browser headless, renders a small page and prints one
// line per browser, for example "firefox 162.0.1: ok". Used by setup.sh.
//
//   LD_LIBRARY_PATH=$SD_BROWSER_LIBS node tools/sandbox/browser-smoke.mjs [chromium,firefox,webkit]
//
// Firefox needs the GTK 3 libraries in $SD_BROWSER_LIBS (docs/ENV.md). Exits 1
// when a browser fails, so it also works as a check.
import { chromium, firefox, webkit } from 'playwright';

const all = { chromium, firefox, webkit };
const names = (process.argv[2] || 'chromium,firefox,webkit').split(',').filter(Boolean);
let failed = 0;
for (const name of names) {
  const type = all[name];
  if (!type) { console.log(`${name}: unknown browser`); failed++; continue; }
  let browser;
  try {
    browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent('<main><h1>ok</h1></main>');
    const text = await page.textContent('h1');
    console.log(`${name} ${browser.version()}: ${text === 'ok' ? 'ok' : 'unexpected page text'}`);
    if (text !== 'ok') failed++;
  } catch (e) {
    const lines = String(e.message).split('\n').map((l) => l.replace(/[║╔╗╚╝═]/g, '').trim()).filter(Boolean);
    const missing = lines.filter((l) => /\.so[.\d]*$/.test(l));
    console.log(`${name}: cannot start (${missing.length ? `missing ${missing.join(', ')}` : lines.slice(0, 3).join(' ')})`);
    failed++;
  } finally {
    if (browser) await browser.close();
  }
}
process.exitCode = failed ? 1 : 0;

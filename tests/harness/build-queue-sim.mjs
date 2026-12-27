// Visual and behaviour harness for the 'queue-sim' widget (queue and retry simulator).
//   node tests/harness/build-queue-sim.mjs           writes tests/harness/queue-sim.html (open it in a browser; add ?theme=dark or ?motion=reduce)
//   node tests/harness/build-queue-sim.mjs --shots   also runs checks in Playwright Chromium at 390 and 1280 px, light and dark (no
//                                                    page-level sideways scroll, axe serious/critical, the label, predict first, the
//                                                    lesson outcome of every preset scored against a right prediction, the lane view
//                                                    and its text alternative, play/pause/step/reset and their keys, the main levers,
//                                                    the runs table, fix and redrive, settings), then at 320 px and with reduced and
//                                                    full motion, and writes screenshots to tests/harness/out/queue-sim/ (git-ignored;
//                                                    review them, then delete the folder).
//   node tests/harness/build-queue-sim.mjs --app .work/<task>/check.html
//                                                    opens lessons 8.3, 9.1 and 9.5 in a private build of the app (from tools/build.mjs
//                                                    --out), checks that every queue-sim embed mounts without a "not available" notice
//                                                    or console errors, in both themes.
// In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'queue-sim.html');
const OUT_DIR = path.join(HERE, 'out', 'queue-sim');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);
const { CATALOG } = require(path.join(ROOT, 'src/lib/widget-catalog.js'));
const args = process.argv.slice(2);

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/25-components.css', 'src/styles/65-w-queue-sim.css'];
const JS = ['src/lib/widget-catalog.js', 'src/app/05-widgets.js', 'src/widgets/queue-sim.js', 'src/app/65-w-queue-sim.js'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const have = (rel) => fs.existsSync(path.join(ROOT, rel));
const sections = Object.entries(CATALOG['queue-sim'].presets).map(([preset, desc]) => ({ preset, desc, key: 'queue-sim-' + preset }));

const PAGE_CSS = `
.hn-main { max-width: 900px; margin: 0 auto; padding: 16px; }
.hn-main > h1 { font-size: 1.5rem; margin: 0 0 8px; }
.hn-sec { margin: 0 0 36px; }
.hn-sec > h2 { font-size: 1.15rem; margin: 0 0 4px; }
.hn-sec > p { margin: 0 0 10px; }
.blk-widget-fig { margin: 0; padding: 12px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow-sm); }
`;
const BOOT = `
(function () {
  var q = new URLSearchParams(location.search);
  var root = document.documentElement;
  if (q.get('theme') === 'dark') root.setAttribute('data-theme', 'dark');
  if (q.get('motion')) root.setAttribute('data-motion', q.get('motion'));
  window.__inst = {};
  Array.prototype.forEach.call(document.querySelectorAll('[data-widget]'), function (el) {
    var key = el.getAttribute('data-key');
    var o = { preset: el.getAttribute('data-preset'), onEvent: function (ev) { (window.__events = window.__events || []).push(Object.assign({ key: key }, ev)); } };
    window.__inst[key] = Widgets.mount(el.getAttribute('data-widget'), el, o);
  });
})();`;

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Queue and retry simulator harness</title>
<style>
${CSS.filter(have).map(read).join('\n')}
${PAGE_CSS}
</style>
</head>
<body>
<main id="main" class="hn-main">
<h1>Queue and retry simulator harness</h1>
<p class="muted small">Every catalogue preset of the queue-sim widget, mounted with Widgets.mount. Add ?theme=dark or ?motion=reduce to the address.</p>
${sections.map((s) => `<section class="hn-sec" id="sec-${s.key}">
<h2>${esc(CATALOG['queue-sim'].title)} · ${esc(s.preset)}</h2>
<p class="muted small">${esc(s.desc)}</p>
<div class="blk-widget-fig"><div class="blk-widget" data-widget="queue-sim" data-preset="${s.preset}" data-key="${s.key}"></div></div>
</section>`).join('\n')}
</main>
<script>
${JS.filter(have).map((f) => `/* ${f} */\n${read(f)}`).join('\n')}
${BOOT}
</script>
</body>
</html>
`;
fs.writeFileSync(OUT_HTML, html);
console.log(`wrote ${path.relative(ROOT, OUT_HTML)} (${Math.round(html.length / 1024)} KB, ${sections.length} widgets)`);

async function loadPlaywright() {
  return import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
}

// The outcome each lesson describes, as the prediction that must score right: [preset, count, where, category badge]
const EXPECT = [
  ['standard-retry', 2, 'deleted', 'Processed more than once'],
  ['visibility-too-short', 2, 'deleted', 'Processed more than once'],
  ['poison-dlq', 3, 'dlq', 'In the DLQ'],
  ['fifo-groups', 1, 'deleted', 'Processed once'],
  ['idempotent-consumer', 1, 'deleted', 'Processed more than once'],
  ['partial-batch', 5, 'dlq', 'In the DLQ']
];

async function shots() {
  const { chromium } = await loadPlaywright();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const problems = [];
  const notes = [];
  const url = (q) => pathToFileURL(OUT_HTML).href + (q ? '?' + q : '');
  const browser = await chromium.launch();
  const expect = (cond, msg) => { if (!cond) problems.push(msg); };
  const text = (page, sel) => page.$eval(sel, (el) => el.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  const count = (page, sel) => page.$$eval(sel, (els) => els.length);
  const sec = (preset) => '#sec-queue-sim-' + preset;
  const ready = (page) => page.waitForSelector(sec('partial-batch') + ' .wqs-svg');
  const settle = (page, ms) => page.waitForTimeout(ms || 250);
  const hscroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const minSvgFont = (page) => page.$$eval('.wqs-svg text', (ts) => {
    const shown = ts.filter((t) => t.ownerSVGElement.getBoundingClientRect().width > 0);
    return shown.length ? Math.min(...shown.map((t) => parseFloat(getComputedStyle(t).fontSize) * (t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width))) : 99;
  });
  const predict = async (page, preset, n, where) => {
    await page.fill(`${sec(preset)} [data-key="pred:count"]`, String(n));
    await page.check(`${sec(preset)} [data-key="pred:where:${where}"]`);
  };
  const head = (page, preset) => text(page, `${sec(preset)} .wqs-nowhead`);
  const live = (page, preset) => text(page, `${sec(preset)} .wqs-nowtext[aria-live]`);
  const stepNo = async (page, preset) => parseInt(((await head(page, preset)).match(/Step (\d+)/) || [0, -1])[1], 10);
  try {
    for (const width of [390, 1280]) {
      for (const theme of ['light', 'dark']) {
        const label = `${width}-${theme}`;
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(url('theme=' + theme));
        await ready(page);
        expect(await hscroll(page) <= 1, `${label}: the page scrolls sideways by ${await hscroll(page)}px`);
        // screenshots of the untouched presets (before the run)
        for (const s of sections) await (await page.$(`#sec-${s.key}`)).screenshot({ path: path.join(OUT_DIR, `${s.preset}-setup-${label}.png`) });
        for (const s of sections) {
          const lbl = await text(page, `#sec-${s.key} .wqs-label`);
          expect(/^Simulation of documented behaviour\. Confirm real cases with the SQS console/.test(lbl), `${label}: ${s.preset} label is "${lbl}"`);
          expect(await head(page, s.preset) === 'Before the run', `${label}: ${s.preset} starts before the run (${await head(page, s.preset)})`);
          expect(await count(page, `#sec-${s.key} .wqs-log li`) === 0 && await page.isHidden(`#sec-${s.key} .wqs-result`), `${label}: ${s.preset} shows no result before the run`);
          const svg = await page.$eval(`#sec-${s.key} .wqs-svg`, (el) => ({ role: el.getAttribute('role'), title: (el.querySelector('title') || {}).textContent || '', desc: (el.querySelector('desc') || {}).textContent || '' }));
          expect(svg.role === 'img' && /before the run/.test(svg.title) && /^Before the run\. Still to send: /.test(svg.desc), `${label}: ${s.preset} lane view text alternative: ${svg.title} | ${svg.desc.slice(0, 80)}`);
        }

        // ---- predict first: Run without a prediction does nothing but ask for one
        const SR = 'standard-retry';
        await page.click(`${sec(SR)} [data-key="run"]`);
        expect(/^Predict first/.test(await text(page, `${sec(SR)} .wqs-predwarn`)) && await head(page, SR) === 'Before the run', `${label}: Run without a prediction should ask for one (${await text(page, `${sec(SR)} .wqs-predwarn`)})`);
        await page.click(`${sec(SR)} .sim-step`);
        expect(await head(page, SR) === 'Before the run', `${label}: Step without a prediction should not start the run`);

        // ---- every preset: the lesson's outcome, predicted right, then skip to the end
        for (const [preset, n, where, cat] of EXPECT) {
          await predict(page, preset, n, where);
          await page.click(`${sec(preset)} [data-key="to-end"]`);
          await settle(page, 100);
          const res = await text(page, `${sec(preset)} .wqs-result`);
          expect(res.includes('Prediction right'), `${label}: ${preset}: the lesson's outcome (${n}, ${where}) should score right: ${res.slice(0, 260)}`);
          expect(res.includes(cat), `${label}: ${preset}: the result should say "${cat}": ${res.slice(0, 160)}`);
          expect(/^Step \d+ of \d+ · at \d+:\d\d/.test(await head(page, preset)) && /End of the run/.test(await head(page, preset)), `${label}: ${preset}: at the end (${await head(page, preset)})`);
          expect(await count(page, `${sec(preset)} .wqs-log li`) >= 4, `${label}: ${preset}: the event log lists the run`);
          expect(await count(page, `${sec(preset)} .wqs-runs tbody tr`) === 1, `${label}: ${preset}: one row in Your runs`);
          await (await page.$(sec(preset))).screenshot({ path: path.join(OUT_DIR, `${preset}-end-${label}.png`) });
        }
        // the numbers the lessons give
        expect(/kl-inventory-reserve reserves 2 bags of atta for ORD-2026-000187 to ORD-2026-000195/.test(await text(page, `${sec('partial-batch')} .wqs-log`)), `${label}: partial-batch log`);
        expect((await page.$$eval(`${sec('partial-batch')} .wqs-stat-value`, (els) => els.map((e) => e.textContent))).join('/') === '10/50/50/36/10', `${label}: partial-batch counters ${(await page.$$eval(`${sec('partial-batch')} .wqs-stat-value`, (els) => els.map((e) => e.textContent))).join('/')}`);
        expect(/ORD-2026-000187 was processed 3 times \(received 3 times\), and it was deleted\. Its side effect happened once/.test(await text(page, `${sec('idempotent-consumer')} .wqs-result`)), `${label}: idempotent result wording`);
        expect(/once more after it is deleted/.test(await text(page, `${sec('idempotent-consumer')} .wqs-setup`)), `${label}: idempotent setup lists the extra copy`);

        // ---- the levers: run partial-batch with partial batch responses, idempotent without the store
        await page.click(`${sec('partial-batch')} [data-key="lever"]`);
        expect(await page.getAttribute(`${sec('partial-batch')} [data-key="lever"]`, 'aria-checked') === 'true' && await head(page, 'partial-batch') === 'Before the run', `${label}: the partial lever resets the run`);
        expect(await page.evaluate((s) => document.activeElement && document.activeElement.matches(s + ' [data-key="lever"]'), sec('partial-batch')), `${label}: focus stays on the lever`);
        await predict(page, 'partial-batch', 1, 'deleted');
        await page.click(`${sec('partial-batch')} [data-key="to-end"]`);
        await settle(page, 100);
        expect(/Prediction right/.test(await text(page, `${sec('partial-batch')} .wqs-result`)) && /Processed once/.test(await text(page, `${sec('partial-batch')} .wqs-result`)), `${label}: with partial batch responses ORD-2026-000187 is processed once`);
        const rows = await page.$$eval(`${sec('partial-batch')} .wqs-runs tbody tr`, (trs) => trs.map((tr) => tr.textContent));
        expect(rows.length === 2 && /Without partial batch responses/.test(rows[0]) && /With partial batch responses/.test(rows[1]) && /side effect 5 times, then the DLQ/.test(rows[0]) && /side effect once, then deleted/.test(rows[1]), `${label}: the runs table compares both: ${rows.join(' || ').slice(0, 300)}`);
        await page.click(`${sec('idempotent-consumer')} [data-key="lever"]`);
        await predict(page, 'idempotent-consumer', 3, 'deleted');
        await page.click(`${sec('idempotent-consumer')} [data-key="to-end"]`);
        await settle(page, 100);
        expect(/Prediction right/.test(await text(page, `${sec('idempotent-consumer')} .wqs-result`)), `${label}: without the store the side effect happens 3 times: ${(await text(page, `${sec('idempotent-consumer')} .wqs-result`)).slice(0, 200)}`);
        expect(/12 bags instead of 4/.test(await page.$eval(`${sec('idempotent-consumer')} .wqs-svg`, (el) => el.textContent)), `${label}: the side-effects lane shows 12 bags instead of 4`);

        // ---- fix and redrive after the poison message reached the DLQ
        await page.click(`${sec('poison-dlq')} [data-key="redrive-now"]`);
        await page.waitForFunction((s) => /After the fix and the redrive/.test((document.querySelector(s + ' .wqs-result') || {}).textContent || ''), sec('poison-dlq'), { timeout: 15000 }).catch(() => null);
        const pr = await text(page, `${sec('poison-dlq')} .wqs-result`);
        expect(/After the fix and the redrive: ORD-2026-000187 was processed 4 times/.test(pr) && /Prediction right/.test(pr), `${label}: poison-dlq redrive: ${pr.slice(0, 300)}`);
        expect(/StartMessageMoveTask moves msg-01/.test(await text(page, `${sec('poison-dlq')} .wqs-log`)), `${label}: the log shows the redrive`);
        expect(await count(page, `${sec('poison-dlq')} .wqs-runs tbody tr`) === 1, `${label}: the redrive continues the same run`);

        // ---- step, keys, play, pause, reset on visibility-too-short
        const VT = 'visibility-too-short';
        await page.click(`${sec(VT)} [data-key="predict-again"]`);
        expect(await head(page, VT) === 'Before the run', `${label}: Predict and run again goes back to the start`);
        await predict(page, VT, 2, 'deleted');
        await page.click(`${sec(VT)} .sim-step`);
        expect(/^Step 1 of \d+ · at 0:00/.test(await head(page, VT)) && /^At 0:00: The order API sends OrderPlaced for ORD-2026-000187/.test(await live(page, VT)), `${label}: Step shows the first moment (${await head(page, VT)} | ${(await live(page, VT)).slice(0, 80)})`);
        const desc1 = await page.$eval(`${sec(VT)} .wqs-svg desc`, (d) => d.textContent);
        expect(/In flight: msg-01 \(ORD-187, receive count 1, hidden until 0:30\)/.test(desc1) && /Worker A: working on msg-01 until 0:45/.test(desc1), `${label}: the lane view text after step 1: ${desc1.slice(0, 260)}`);
        await page.focus(`${sec(VT)} .sim-step`);
        await page.keyboard.press('ArrowRight');
        expect(await stepNo(page, VT) === 2 && /while Worker A is still working on it/.test(await live(page, VT)), `${label}: ArrowRight steps to the timeout (${await head(page, VT)})`);
        const box = await page.$eval(`${sec(VT)} .wqs-svg`, (svg) => Array.from(svg.querySelectorAll('.wqs-box')).map((g) => g.textContent));
        expect(/Old receive, busy until 0:45/.test(box[0] || '') && /Worker B/.test(box[1] || ''), `${label}: Worker A works on an old receive: ${box.join(' | ')}`);
        await page.keyboard.press('Space');
        await page.waitForTimeout(1900);
        const n1 = await stepNo(page, VT);
        expect(n1 >= 3 && await page.getAttribute(`${sec(VT)} .sim-play`, 'aria-pressed') === 'true', `${label}: Space plays (now ${n1})`);
        await page.keyboard.press('Space');
        const n2 = await stepNo(page, VT);
        await page.waitForTimeout(1800);
        expect(await stepNo(page, VT) === n2 && await page.getAttribute(`${sec(VT)} .sim-play`, 'aria-pressed') === 'false', `${label}: Space pauses (${n2})`);
        await page.keyboard.press('r');
        expect(/^Step 0 of/.test(await head(page, VT)) && /Back to the start/.test(await live(page, VT)), `${label}: R resets (${await head(page, VT)})`);
        expect(await count(page, `${sec(VT)} .wqs-log li`) === 0, `${label}: after Reset the log starts again`);
        await page.selectOption(`${sec(VT)} .sim-speed select`, '4');
        await page.click(`${sec(VT)} .sim-play`);
        await page.waitForTimeout(1500);
        expect(await stepNo(page, VT) >= 3, `${label}: at 4x Play moves fast (${await head(page, VT)})`);
        await page.click(`${sec(VT)} .sim-play`).catch(() => null);
        await page.click(`${sec(VT)} .wqs-log li:first-child .wqs-evbtn`);
        expect(await stepNo(page, VT) === 1, `${label}: an event in the log jumps to its step (${await head(page, VT)})`);
        // Space on a switch keeps its own action
        await page.focus(`${sec(VT)} [data-key="predict-first"]`);
        await page.keyboard.press('Space');
        expect(await page.getAttribute(`${sec(VT)} [data-key="predict-first"]`, 'aria-checked') === 'false' && await page.getAttribute(`${sec(VT)} .sim-play`, 'aria-pressed') === 'false', `${label}: Space on the Predict first switch toggles it without playing`);
        await page.keyboard.press('Space');

        // ---- settings: a longer visibility timeout fixes visibility-too-short
        await page.click(`${sec(VT)} .wqs-settings > summary`);
        await page.fill(`${sec(VT)} [data-key="in:visibility"]`, '60');
        await page.press(`${sec(VT)} [data-key="in:visibility"]`, 'Tab');
        expect(await head(page, VT) === 'Before the run' && /Visibility timeout \(s\) is now 60/.test(await text(page, `${sec(VT)} .wqs-formstatus`)), `${label}: a settings change resets the run (${await text(page, `${sec(VT)} .wqs-formstatus`)})`);
        await predict(page, VT, 1, 'deleted');
        await page.click(`${sec(VT)} [data-key="to-end"]`);
        expect(/Prediction right/.test(await text(page, `${sec(VT)} .wqs-result`)) && /Processed once/.test(await text(page, `${sec(VT)} .wqs-result`)), `${label}: a 60-second timeout: processed once`);
        expect(/visibility 60 s/i.test(await text(page, `${sec(VT)} .wqs-runs`)), `${label}: the runs table names the change (${(await text(page, `${sec(VT)} .wqs-runs`)).slice(0, 200)})`);
        // a FIFO version of the same scenario: the late delete fails with an error
        await page.check(`${sec(VT)} [data-key="in:type:fifo"]`);
        await page.fill(`${sec(VT)} [data-key="in:visibility"]`, '30');
        await page.press(`${sec(VT)} [data-key="in:visibility"]`, 'Tab');
        await predict(page, VT, 2, 'deleted');
        await page.click(`${sec(VT)} [data-key="to-end"]`);
        expect(/On a FIFO queue the call fails with an error/.test(await text(page, `${sec(VT)} .wqs-log`)), `${label}: FIFO late delete`);

        // ---- FIFO groups: worker C waits, the duplicate send is dropped, chips name the groups
        const FG = 'fifo-groups';
        await page.click(`${sec(FG)} [data-key="predict-again"]`);
        await predict(page, FG, 1, 'deleted');
        await page.click(`${sec(FG)} .sim-step`);
        const fbox = await page.$eval(`${sec(FG)} .wqs-svg`, (svg) => Array.from(svg.querySelectorAll('.wqs-box')).map((g) => g.textContent));
        expect(/Worker C.*Idle, long polling/.test(fbox[2] || ''), `${label}: worker C is idle at 0:00: ${fbox.join(' | ')}`);
        await page.click(`${sec(FG)} .sim-step`);
        await page.click(`${sec(FG)} .sim-step`);
        expect(/Duplicate send dropped/.test(await head(page, FG)), `${label}: the third step drops the duplicate (${await head(page, FG)})`);
        expect(/dropped/.test(await page.$eval(`${sec(FG)} .wqs-svg`, (svg) => svg.textContent)), `${label}: the dropped send is drawn`);
        // the settings panel and the per-message table open without sideways scroll
        await page.click(`${sec('partial-batch')} .wqs-settings > summary`);
        await page.click(`${sec('partial-batch')} .wqs-table > summary`);
        expect(await count(page, `${sec('partial-batch')} .wqs-table tbody tr`) === 10, `${label}: the per-message table has 10 rows`);

        expect(await hscroll(page) <= 1, `${label}: after the interactions the page scrolls sideways by ${await hscroll(page)}px`);
        const wide = await page.evaluate(() => Array.from(document.querySelectorAll('.w-queue-sim')).filter((el) => el.scrollWidth > el.clientWidth + 1).length);
        expect(wide === 0, `${label}: ${wide} widget(s) are wider than their box`);
        const mf = await minSvgFont(page);
        expect(mf >= 10.9, `${label}: lane text renders at ${mf.toFixed(1)}px (under 11px)`);

        await page.addScriptTag({ path: path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js') });
        const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes.slice(0, 2).map((nd) => nd.target.join(' ')) })));
        for (const x of v) (x.impact === 'serious' || x.impact === 'critical' ? problems : notes).push(`${label}: axe ${x.impact} ${x.id} (${x.n}): ${x.sample.join(' | ')}`);
        // mid-run screenshots
        await (await page.$(sec(FG))).screenshot({ path: path.join(OUT_DIR, `${FG}-step3-${label}.png`) });
        await (await page.$(sec(VT))).screenshot({ path: path.join(OUT_DIR, `${VT}-fifo-${label}.png`) });
        expect(!errors.length, `${label}: console or page errors: ${errors.join(' | ')}`);
        await ctx.close();
      }
    }

    // ---- 320 px: no page-level sideways scroll, with the settings and tables open
    const c320 = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const p320 = await c320.newPage();
    const e320 = [];
    p320.on('pageerror', (e) => e320.push(String(e)));
    p320.on('console', (m) => { if (m.type() === 'error') e320.push(m.text()); });
    await p320.goto(url(''));
    await ready(p320);
    for (const [preset, n, where] of EXPECT) {
      await predict(p320, preset, n, where);
      await p320.click(`${sec(preset)} [data-key="to-end"]`);
      await p320.click(`${sec(preset)} .wqs-settings > summary`);
      await p320.click(`${sec(preset)} .wqs-table > summary`);
    }
    await p320.waitForTimeout(200);
    expect(await hscroll(p320) <= 1, `320: the page scrolls sideways by ${await hscroll(p320)}px`);
    const wide320 = await p320.evaluate(() => Array.from(document.querySelectorAll('.w-queue-sim')).filter((el) => el.scrollWidth > el.clientWidth + 1).length);
    expect(wide320 === 0, `320: ${wide320} widget(s) are wider than their box`);
    const mf320 = await minSvgFont(p320);
    expect(mf320 >= 10.9, `320: lane text renders at ${mf320.toFixed(1)}px`);
    const overflowText = await p320.$$eval('.wqs-svg', (svgs) => {
      const bad = [];
      svgs.forEach((svg) => { const w = svg.viewBox.baseVal.width; svg.querySelectorAll('text').forEach((t) => { const b = t.getBBox(); if (b.x < -0.5 || b.x + b.width > w + 0.5) bad.push(t.textContent); }); });
      return bad;
    });
    expect(overflowText.length === 0, `320: lane text runs outside the drawing: ${overflowText.slice(0, 5).join(' | ')}`);
    for (const p of ['partial-batch', 'fifo-groups', 'idempotent-consumer']) await (await p320.$(sec(p))).screenshot({ path: path.join(OUT_DIR, `${p}-320.png`) });
    expect(!e320.length, `320: page errors: ${e320.join(' | ')}`);
    await c320.close();

    // ---- reduced motion: chips jump (no gliding), Play still steps, transitions are off
    const cr = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pr = await cr.newPage();
    await pr.goto(url('motion=reduce'));
    await ready(pr);
    const rm = await pr.evaluate(() => Widgets.reducedMotion());
    await predict(pr, 'standard-retry', 2, 'deleted');
    await pr.click(`${sec('standard-retry')} .sim-step`);
    const t0 = await pr.$eval(`${sec('standard-retry')} .wqs-chip.is-inflight`, (g) => g.getAttribute('transform')).catch(() => '');
    await pr.waitForTimeout(400);
    const t1 = await pr.$eval(`${sec('standard-retry')} .wqs-chip.is-inflight`, (g) => g.getAttribute('transform')).catch(() => '');
    expect(rm === true && t0 && t0 === t1, `reduced motion: reducedMotion() ${rm}; the chip should be in place at once (${t0} -> ${t1})`);
    await pr.click(`${sec('standard-retry')} .sim-play`);
    await pr.waitForTimeout(1900);
    expect(await stepNo(pr, 'standard-retry') >= 2, `reduced motion: Play keeps stepping (${await head(pr, 'standard-retry')})`);
    await pr.click(`${sec('standard-retry')} .sim-play`).catch(() => null);
    const tr = await pr.$eval(`${sec('standard-retry')} .wqs-evbtn`, (e) => getComputedStyle(e).transitionDuration).catch(() => 'missing');
    expect(/^0s/.test(tr), `reduced motion: transitions should be off (${tr})`);
    await cr.close();
    // full motion: chips glide between lanes
    const cf = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pf = await cf.newPage();
    await pf.goto(url('motion=full'));
    await ready(pf);
    await predict(pf, 'standard-retry', 2, 'deleted');
    await pf.click(`${sec('standard-retry')} .sim-step`);
    await pf.waitForTimeout(40);
    const g0 = await pf.$eval(`${sec('standard-retry')} .wqs-chip.is-inflight`, (g) => g.getAttribute('transform'));
    await pf.waitForTimeout(800);
    const g1 = await pf.$eval(`${sec('standard-retry')} .wqs-chip.is-inflight`, (g) => g.getAttribute('transform'));
    expect(g0 !== g1, `full motion: the chip should glide from the producer to in flight (${g0} -> ${g1})`);
    await cf.close();
  } finally {
    await browser.close();
  }
  for (const n of notes) console.log('note: ' + n);
  for (const p of problems) console.log('PROBLEM: ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'all harness checks passed');
  console.log(`screenshots in ${path.relative(ROOT, OUT_DIR)}/`);
  if (problems.length) process.exitCode = 1;
}

// Opens the lessons that embed queue-sim in a private build of the app and checks every embed mounts.
async function appCheck(file) {
  if (!fs.existsSync(file)) { console.log(`no such file: ${file} (build it with node tools/build.mjs --out ${path.relative(ROOT, file)})`); process.exitCode = 1; return; }
  const embeds = {};
  for (const f of fs.readdirSync(path.join(ROOT, 'src/content')).filter((x) => /^m\d\d-l\d+\.js$/.test(x))) {
    const src = read('src/content/' + f);
    const n = (src.match(/widget: 'queue-sim'/g) || []).length;
    if (n) embeds[f.replace(/\.js$/, '')] = n;
  }
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      let total = 0;
      for (const [lid, n] of Object.entries(embeds)) {
        const [mid, l] = lid.split('-');
        await page.goto(pathToFileURL(file).href + `#/learn/${mid}/${l}`);
        await page.waitForFunction(() => window.App && window.Widgets && document.querySelector('#view h1'), null, { timeout: 15000 });
        if (theme === 'dark') await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => {
          const els = Array.from(document.querySelectorAll('.blk-widget[data-widget="queue-sim"]'));
          return { n: els.length, mounted: els.filter((e) => e.querySelector('.w-queue-sim')).length, missing: els.filter((e) => e.querySelector('.widget-missing')).length,
            presets: els.map((e) => e.getAttribute('data-preset')), registered: !!Widgets.get('queue-sim'), h1: document.querySelector('#view h1').textContent,
            labels: els.filter((e) => /^Simulation of documented behaviour/.test((e.querySelector('.wqs-label') || {}).textContent || '')).length,
            hs: document.documentElement.scrollWidth - window.innerWidth };
        });
        total += r.mounted;
        console.log(`${theme}: ${lid} (${r.h1}): ${r.mounted} of ${r.n} queue-sim embeds mounted (${r.presets.join(', ')})`);
        if (!r.registered) problems.push(`${theme}: queue-sim is not registered in the build`);
        if (r.n !== n) problems.push(`${theme}: ${lid} has ${n} embeds in its source but ${r.n} on the page`);
        if (r.mounted !== r.n || r.missing || r.labels !== r.n) problems.push(`${theme}: ${lid}: ${JSON.stringify(r)}`);
        if (r.hs > 1) problems.push(`${theme}: ${lid} scrolls sideways by ${r.hs}px`);
        // run the first embed of the page to the end, as a learner would
        const first = await page.$('.blk-widget[data-widget="queue-sim"]');
        if (first) {
          await first.scrollIntoViewIfNeeded();
          const box = await first.$('.w-queue-sim');
          await (await box.$('[data-key="predict-first"]')).click();
          await (await box.$('[data-key="to-end"]')).click();
          await page.waitForTimeout(150);
          const resTxt = await box.$eval('.wqs-result', (e) => e.textContent).catch(() => '');
          if (!/Result/.test(resTxt)) problems.push(`${theme}: ${lid}: running the first embed to the end shows no result`);
        }
      }
      await page.waitForTimeout(300);
      if (errors.length) problems.push(`${theme}: console or page errors: ${errors.join(' | ')}`);
      console.log(`${theme}: mounted ${total} queue-sim embeds in ${Object.keys(embeds).length} lessons of ${path.relative(ROOT, file)}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  for (const p of problems) console.log('PROBLEM: ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'all app checks passed');
  if (problems.length) process.exitCode = 1;
}

if (args.includes('--shots')) await shots();
if (args.indexOf('--app') >= 0) await appCheck(path.resolve(args[args.indexOf('--app') + 1]));

// Visual and behaviour harness for the network widgets ('cidr-planner' and 'vpc-trace').
//   node tests/harness/build-net.mjs           writes tests/harness/net.html (open it in a browser; add ?theme=dark or ?motion=reduce)
//   node tests/harness/build-net.mjs --shots   also runs checks in Playwright Chromium at 390 and 1280 px, light and dark
//                                              (no page-level sideways scroll, own scroll container for the diagram, axe
//                                              serious/critical, keyboard, predictions, editor fixes, puzzle reveal, reduced
//                                              motion) and writes screenshots to tests/harness/out-net/ (review, then delete).
// In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'net.html');
const OUT_DIR = path.join(HERE, 'out-net');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);
const { CATALOG } = require(path.join(ROOT, 'src/lib/widget-catalog.js'));
const args = process.argv.slice(2);

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/25-components.css', 'src/styles/61-w-cidr-planner.css', 'src/styles/62-w-vpc-trace.css'];
const JS = ['src/lib/widget-catalog.js', 'src/app/00-util.js', 'src/app/05-widgets.js', 'src/widgets/cidr.js', 'src/widgets/vpc-trace.js', 'src/app/61-w-cidr-planner.js', 'src/app/62-w-vpc-trace.js'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const sections = [];
for (const id of ['cidr-planner', 'vpc-trace']) {
  for (const [preset, desc] of Object.entries(CATALOG[id].presets)) sections.push({ id, preset, desc, title: CATALOG[id].title });
}
const PAGE_CSS = `
.hn-main { max-width: 860px; margin: 0 auto; padding: 16px; }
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
  Array.prototype.forEach.call(document.querySelectorAll('[data-widget]'), function (el) {
    Widgets.mount(el.getAttribute('data-widget'), el, { preset: el.getAttribute('data-preset'), onEvent: function (ev) { (window.__events = window.__events || []).push(ev); } });
  });
})();`;

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Network widgets harness: cidr-planner and vpc-trace</title>
<style>
${CSS.map(read).join('\n')}
${PAGE_CSS}
</style>
</head>
<body>
<main id="main" class="hn-main">
<h1>Network widgets harness</h1>
<p class="muted small">Every preset of the CIDR planner and the VPC packet-path tracer, mounted with Widgets.mount. Add ?theme=dark or ?motion=reduce to the address.</p>
${sections.map((s) => `<section class="hn-sec" id="sec-${s.id}-${s.preset}">
<h2>${esc(s.title)} · ${esc(s.preset)}</h2>
<p class="muted small">${esc(s.desc)}</p>
<div class="blk-widget-fig"><div class="blk-widget" data-widget="${s.id}" data-preset="${s.preset}"></div></div>
</section>`).join('\n')}
</main>
<script>
${JS.map((f) => `/* ${f} */\n${read(f)}`).join('\n')}
${BOOT}
</script>
</body>
</html>
`;
fs.writeFileSync(OUT_HTML, html);
console.log(`wrote ${path.relative(ROOT, OUT_HTML)} (${Math.round(html.length / 1024)} KB, ${sections.length} widgets)`);
if (args.includes('--shots')) await shots();

async function shots() {
  const { chromium } = await import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const problems = [];
  const notes = [];
  const url = (q) => pathToFileURL(OUT_HTML).href + (q ? '?' + q : '');
  const browser = await chromium.launch();
  const expect = (cond, msg) => { if (!cond) problems.push(msg); };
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
        await page.waitForSelector('#sec-vpc-trace-kl-3tier .wvt-svg');
        const hs = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(hs <= 1, `${label}: the page scrolls sideways by ${hs}px`);
        if (width === 390) {
          const own = await page.$eval('#sec-vpc-trace-kl-3tier .wvt-canvas', (el) => el.scrollWidth > el.clientWidth);
          expect(own, `${label}: the VPC drawing should scroll inside its own container`);
        }
        const minFont = await page.$$eval('.wvt-svg text', (ts) => Math.min(...ts.map((t) => parseFloat(getComputedStyle(t).fontSize) * (t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width))));
        expect(minFont >= 10.9, `${label}: diagram text renders at ${minFont.toFixed(1)}px (< 11px)`);

        // CIDR planner: the kl-vpc plan, binary view, a bad VPC CIDR
        const cs = '#sec-cidr-planner-kl-vpc';
        const cidrs = await page.$$eval(`${cs} .wcp-plan tbody tr`, (trs) => trs.map((tr) => tr.children[1].querySelector('code').textContent));
        expect(cidrs.join(' ') === '10.20.0.0/24 10.20.1.0/24 10.20.10.0/24 10.20.11.0/24 10.20.20.0/24 10.20.21.0/24', `${label}: kl-vpc plan is ${cidrs.join(' ')}`);
        await page.click(`${cs} .wcp-toolbar .switch >> nth=0`);
        const bits = await page.$$eval(`${cs} .wcp-bits`, (els) => els.length);
        expect(bits === 7, `${label}: binary view shows ${bits} bit strings (expected 7)`);
        const small = await page.$$eval('#sec-cidr-planner-small-vpc .wcp-plan tbody tr', (trs) => trs.map((tr) => tr.children[2].textContent));
        expect(small.length === 9 && small.every((x) => x === '11'), `${label}: small-vpc should show nine subnets with 11 usable`);
        const vpcIn = `${cs} .wcp-settings input`;
        await page.fill(vpcIn, '10.20.0.0/15');
        const err = await page.textContent(`${cs} .wcp-settings .error`);
        expect(/at most a \/16/.test(err || ''), `${label}: a /15 VPC should show the size error`);
        await page.fill(vpcIn, '10.20.0.0/16');

        // VPC trace: predict, trace, show all, then fix the NACL in the editor
        const ns = '#sec-vpc-trace-nacl-ephemeral-block';
        await page.click(`${ns} .wvt-predict label:has(input[value="fail"])`);
        await page.selectOption(`${ns} .wvt-predbody select >> nth=0`, 'nacl');
        await page.selectOption(`${ns} .wvt-predbody select >> nth=1`, 'reply');
        await page.click(`${ns} .wvt-actions .btn-primary`);
        await page.click(`${ns} .wvt-actions .btn:not(.btn-primary)`);
        const failText = await page.textContent(`${ns} .wvt-step.is-fail`);
        expect(/outbound rule \* \(deny all\) blocks TCP to 1024–65535/.test(failText || ''), `${label}: nacl-ephemeral-block should name the blocking rule`);
        const pred = await page.textContent(`${ns} .wvt-pred`);
        expect(/^Your prediction\s*Correct/.test((pred || '').trim()), `${label}: prediction feedback was "${pred}"`);
        await page.click(`${ns} .wvt-edit > summary`);
        await page.selectOption(`${ns} [data-key="nacl:acl-data:dir"]`, 'outbound');
        await page.fill(`${ns} [data-key="nacl:acl-data:num"]`, '110');
        await page.fill(`${ns} [data-key="nacl:acl-data:ports"]`, '1024-65535');
        await page.fill(`${ns} [data-key="nacl:acl-data:cidr"]`, '10.20.10.0/23');
        await page.click(`${ns} [data-key="nacl:acl-data:add"]`);
        await page.click(`${ns} .wvt-actions .btn-primary`);
        await page.click(`${ns} .wvt-actions .btn:not(.btn-primary)`);
        const fixed = await page.textContent(`${ns} .wvt-sum .badge`);
        expect(fixed === 'Works', `${label}: after the NACL fix the trace should work (got ${fixed})`);

        // keyboard: Tab from the port field reaches Trace; Predict first blocks an unpredicted trace
        const ks = '#sec-vpc-trace-kl-3tier';
        await page.focus(`${ks} .wvt-port`);
        let reached = false;
        for (let i = 0; i < 12 && !reached; i += 1) {
          await page.keyboard.press('Tab');
          reached = await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Trace');
        }
        expect(reached, `${label}: Tab from the port field should reach the Trace button`);
        await page.keyboard.press('Enter');
        const warn = await page.textContent(`${ks} .wvt-result`);
        expect(/Predict first/.test(warn || ''), `${label}: Trace without a prediction should ask for one`);
        await page.click(`${ks} .wvt-predict .switch`);
        await page.click(`${ks} .wvt-actions .btn-primary`);
        await page.waitForTimeout(1600);
        const grew = await page.$$eval(`${ks} .wvt-log > li`, (lis) => lis.length);
        expect(grew >= 2, `${label}: the trace should animate hop by hop (log has ${grew} items)`);
        await page.click(`${ks} .wvt-actions .btn:not(.btn-primary)`);

        // puzzle mode hides the hops until reveal
        const ps = '#sec-vpc-trace-puzzle-1';
        await page.click(`${ps} .wvt-predict .switch`);
        await page.click(`${ps} .wvt-actions .btn-primary`);
        const hiddenSteps = await page.$$eval(`${ps} .wvt-step`, (x) => x.length);
        expect(hiddenSteps === 0, `${label}: puzzle-1 should hide the hops before reveal`);
        await page.click(`${ps} .wvt-puzzle button`);
        const shown = await page.$$eval(`${ps} .wvt-step`, (x) => x.length);
        expect(shown > 0 && await page.isVisible(`${ps} .wvt-answer`), `${label}: reveal should show the answer and the hops`);

        await page.addScriptTag({ path: path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js') });
        const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes.slice(0, 2).map((nd) => nd.target.join(' ')) })));
        for (const x of v) (x.impact === 'serious' || x.impact === 'critical' ? problems : notes).push(`${label}: axe ${x.impact} ${x.id} (${x.n}): ${x.sample.join(' | ')}`);

        if (theme === 'light') {
          const box = await (await page.$(`${ns} .wvt-edit`)).boundingBox();
          const top = await page.evaluate(() => window.scrollY);
          await page.screenshot({ path: path.join(OUT_DIR, `vpc-trace-editor-${label}.png`), fullPage: true, clip: { x: Math.max(0, box.x - 4), y: box.y + top - 4, width: Math.min(box.width + 8, width), height: Math.min(box.height, 1500) } });
        }
        for (const id of ['cidr-planner-kl-vpc', 'cidr-planner-ipv6-dual-stack', 'vpc-trace-kl-3tier', 'vpc-trace-nacl-ephemeral-block', 'vpc-trace-puzzle-1']) {
          await (await page.$(`#sec-${id}`)).screenshot({ path: path.join(OUT_DIR, `${id}-${label}.png`) });
        }
        expect(!errors.length, `${label}: console or page errors: ${errors.join(' | ')}`);
        await ctx.close();
      }
    }
    // 320 px: still no page-level sideways scroll, with the editor open
    const c320 = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const p320 = await c320.newPage();
    await p320.goto(url(''));
    await p320.waitForSelector('#sec-vpc-trace-kl-3tier .wvt-svg');
    await p320.click('#sec-vpc-trace-kl-3tier .wvt-edit > summary');
    const hs320 = await p320.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(hs320 <= 1, `320: the page scrolls sideways by ${hs320}px`);
    await c320.close();
    // reduced motion: Trace does not auto-play; Play and Step still move hop by hop without animation
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url('motion=reduce'));
    const ks = '#sec-vpc-trace-kl-3tier';
    await page.click(`${ks} .wvt-predict .switch`);
    await page.click(`${ks} .wvt-actions .btn-primary`);
    await page.waitForTimeout(1500);
    const n1 = await page.$$eval(`${ks} .wvt-log > li`, (lis) => lis.length);
    expect(n1 === 1, `reduced motion: Trace should show one frame and wait (log has ${n1})`);
    await page.click(`${ks} .sim-step`);
    const n2 = await page.$$eval(`${ks} .wvt-log > li`, (lis) => lis.length);
    expect(n2 === 2, `reduced motion: Step should add one frame (log has ${n2})`);
    await page.click(`${ks} .sim-play`);
    await page.waitForTimeout(2100);
    const n3 = await page.$$eval(`${ks} .wvt-log > li`, (lis) => lis.length);
    expect(n3 > n2, `reduced motion: Play should keep stepping (log has ${n3})`);
    await ctx.close();
  } finally {
    await browser.close();
  }
  for (const n of notes) console.log('note: ' + n);
  for (const p of problems) console.log('PROBLEM: ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'all harness checks passed');
  console.log(`screenshots in ${path.relative(ROOT, OUT_DIR)}/`);
  if (problems.length) process.exitCode = 1;
}

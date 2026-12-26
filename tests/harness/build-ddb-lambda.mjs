// Visual and behaviour harness for the 'ddb-modeller' and 'lambda-sim' widgets.
//   node tests/harness/build-ddb-lambda.mjs           writes tests/harness/ddb-lambda.html (open it in a browser; add ?theme=dark or ?motion=reduce)
//   node tests/harness/build-ddb-lambda.mjs --shots   also runs checks in Playwright Chromium at 390 and 1280 px, light and dark (no
//                                                     page-level sideways scroll, axe serious/critical, Query vs Scan for every preset,
//                                                     the model solution, building a model with the keyboard, reset and preset switching,
//                                                     the labelled partition histogram, the capacity calculator, the Lambda timeline,
//                                                     Little's law, play/pause/step/reset and their keys, inputs, events), then at 320 px
//                                                     and with reduced motion, and writes screenshots to tests/harness/out/ddb-lambda/
//                                                     (git-ignored; review them, then delete the folder).
//   node tests/harness/build-ddb-lambda.mjs --app .work/<task>/check.html
//                                                     mounts every preset of both widgets inside a private build of the app (from
//                                                     tools/build.mjs --out) with Widgets.mount and reports console errors.
// The page mounts every catalogue preset of both widgets with Widgets.mount, on a fixture price table (the DynamoDB and Lambda
// ids these widgets use, copied from src/content/02-facts.js on 23 Dec 2026). The build prints any id whose fixture price no
// longer matches the course facts. In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'ddb-lambda.html');
const OUT_DIR = path.join(HERE, 'out', 'ddb-lambda');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);
const { CATALOG } = require(path.join(ROOT, 'src/lib/widget-catalog.js'));
const args = process.argv.slice(2);

// ---------------------------------------------------------------- fixture price table (copied from the course facts, 23 Dec 2026)
const FIXTURE_PRICES = {
  'ddb.ondemand.rru.million': { label: 'DynamoDB on-demand read request units', usd: 0.1425, unit: 'per million RRUs', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/dynamodb/pricing/' },
  'ddb.ondemand.wru.million': { label: 'DynamoDB on-demand write request units', usd: 0.71, unit: 'per million WRUs', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/dynamodb/pricing/' },
  'ddb.storage.gbmonth': { label: 'DynamoDB Standard table storage (beyond 25 GB free)', usd: 0.285, unit: 'per GB-month', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/dynamodb/pricing/' },
  'lambda.provisioned.gbsecond.x86': { label: 'Lambda provisioned concurrency, x86 (concurrency charge)', usd: 0.0000044985, unit: 'per GB-second', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/lambda/pricing/' }
};
const FIXTURE_FACTS = { checkedOn: '2026-12-23', region: 'ap-south-1', currency: 'USD', prices: FIXTURE_PRICES };

// Report drift between the fixture and the course facts (information only).
try {
  const ctx = vm.createContext({});
  vm.runInContext(read('src/content/00-registry.js'), ctx);
  for (const f of fs.readdirSync(path.join(ROOT, 'src/content')).filter((x) => /^0[23]-facts.*\.js$/.test(x)).sort()) vm.runInContext(read('src/content/' + f), ctx);
  const live = vm.runInContext('COURSE.facts.prices', ctx);
  const drift = Object.keys(FIXTURE_PRICES).filter((id) => !live[id] || live[id].usd !== FIXTURE_PRICES[id].usd);
  console.log(drift.length ? `fixture differs from the course facts for: ${drift.join(', ')}` : `fixture matches the course facts for all ${Object.keys(FIXTURE_PRICES).length} ids`);
} catch (e) {
  console.log('could not compare the fixture with the course facts: ' + (e && e.message));
}

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/25-components.css', 'src/styles/63-w-ddb-modeller.css', 'src/styles/64-w-lambda-sim.css'];
const JS = ['src/lib/widget-catalog.js', 'src/lib/tokens.js', 'src/app/00-util.js', 'src/app/05-widgets.js', 'src/widgets/ddb-model.js', 'src/widgets/lambda-sim.js', 'src/app/63-w-ddb-modeller.js', 'src/app/64-w-lambda-sim.js'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const have = (rel) => fs.existsSync(path.join(ROOT, rel));

const sections = [];
for (const id of ['ddb-modeller', 'lambda-sim']) {
  for (const [preset, desc] of Object.entries(CATALOG[id].presets)) sections.push({ id, preset, desc, title: CATALOG[id].title, key: `${id}-${preset}` });
}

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
<title>Data and serverless widgets harness: ddb-modeller and lambda-sim</title>
<style>
${CSS.filter(have).map(read).join('\n')}
${PAGE_CSS}
</style>
</head>
<body>
<main id="main" class="hn-main">
<h1>Data and serverless widgets harness</h1>
<p class="muted small">Every preset of the DynamoDB access-pattern modeller and the Lambda concurrency simulator, mounted with Widgets.mount on a fixture price table (copied from the course facts on 23 Dec 2026). Add ?theme=dark or ?motion=reduce to the address.</p>
${sections.map((s) => `<section class="hn-sec" id="sec-${s.key}">
<h2>${esc(s.title)} · ${esc(s.preset)}</h2>
<p class="muted small">${esc(s.desc)}</p>
<div class="blk-widget-fig"><div class="blk-widget" data-widget="${s.id}" data-preset="${s.preset}" data-key="${s.key}"></div></div>
</section>`).join('\n')}
</main>
<script>
var COURSE = { facts: ${JSON.stringify(FIXTURE_FACTS)} };
${JS.filter(have).map((f) => `/* ${f} */\n${read(f)}`).join('\n')}
${BOOT}
</script>
</body>
</html>
`;
fs.writeFileSync(OUT_HTML, html);
console.log(`wrote ${path.relative(ROOT, OUT_HTML)} (${Math.round(html.length / 1024)} KB, ${sections.length} widgets)`);
if (args.includes('--shots')) await shots();
if (args.indexOf('--app') >= 0) await appCheck(path.resolve(args[args.indexOf('--app') + 1]));

async function loadPlaywright() {
  return import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
}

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
  const ready = async (page) => {
    await page.waitForSelector('#sec-lambda-sim-littles-law .wls-svg');
    await page.waitForSelector('#sec-ddb-modeller-blank .wdm-tablist');
  };
  const settle = (page, ms) => page.waitForTimeout(ms || 450);
  const K = '#sec-ddb-modeller-kl-orders', HP = '#sec-ddb-modeller-hot-partition', CP = '#sec-ddb-modeller-checkpoint-new-patterns', BL = '#sec-ddb-modeller-blank';
  const LD = '#sec-lambda-sim-default', LB = '#sec-lambda-sim-burst-cold-starts', LR = '#sec-lambda-sim-reserved-throttle', LP = '#sec-lambda-sim-provisioned', LS = '#sec-lambda-sim-snapstart', LL = '#sec-lambda-sim-littles-law';
  const hscroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const minSvgFont = (page) => page.$$eval('.wdm-svg text, .wls-svg text', (ts) => {
    const shown = ts.filter((t) => t.ownerSVGElement.getBoundingClientRect().width > 0);   // charts in hidden tabs have no size
    return shown.length ? Math.min(...shown.map((t) => parseFloat(getComputedStyle(t).fontSize) * (t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width))) : 99;
  });
  const svgText = (page, sel) => page.$eval(sel, (svg) => ({ role: svg.getAttribute('role'), title: (svg.querySelector('title') || {}).textContent || '', desc: (svg.querySelector('desc') || {}).textContent || '', texts: Array.from(svg.querySelectorAll('text')).map((x) => x.textContent).join(' | ') })).catch(() => ({ role: '', title: '', desc: '', texts: '' }));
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
        for (const sec of [K, HP, CP, BL, LD, LB, LR, LP, LS, LL]) {
          const lbl = await text(page, `${sec} .wdm-label, ${sec} .wls-label`);
          expect(/^Simulation of documented behaviour\. Confirm real cases with /.test(lbl), `${label}: ${sec} label is "${lbl}"`);
        }

        // ---- DynamoDB: kl-orders runs all six lab patterns without a Scan
        const ops = await page.$$eval(`${K} .wdm-op`, (els) => els.map((e) => e.textContent));
        expect(ops.join(',') === 'GetItem,Query,Query,Query,GetItem,Query', `${label}: kl-orders operations are ${ops.join(',')}`);
        expect(/No Scans/.test(await text(page, `${K} .wdm-good`)), `${label}: kl-orders should say there are no Scans`);
        const reqs = await page.$$eval(`${K} .wdm-req`, (els) => els.map((e) => e.textContent));
        expect(reqs.some((r) => r.includes('KeyConditionExpression: PK = STORE#ST-PUN-0042 AND SK BETWEEN ORDER#2026-12-01 AND ORDER#2026-12-23~')), `${label}: the orders-by-date key condition is missing`);
        expect(reqs.some((r) => r.includes('IndexName=GSI2')), `${label}: the low-stock Query should use GSI2`);
        const unitsTxt = await page.$$eval(`${K} .wdm-units strong`, (els) => els.map((e) => e.textContent));
        expect(unitsTxt[4] === '1 read unit per call' && unitsTxt[0] === '0.5 read units per call', `${label}: read units ${unitsTxt.join(' / ')}`);
        await page.click(`${K} [data-key="pat:orders-by-date:items"]`);
        expect(await count(page, `${K} [data-pres="orders-by-date"] .wdm-tbl tbody tr`) === 8, `${label}: the items-returned table should list the first 8 of 37 orders`);
        expect(await count(page, `${K} [data-pres="store-profile"] details.wdm-why[open]`) === 0 && await count(page, `${HP} .wdm-pat.is-scan details.wdm-why[open]`) === 2,
          `${label}: planning steps should be closed for clean patterns and open for Scans`);

        // ---- DynamoDB: hot-partition flags the Scans and the hot partition, with a labelled histogram
        expect(await count(page, `${HP} .wdm-pat.is-scan`) === 2, `${label}: hot-partition should flag two Scans`);
        expect(/2 patterns need a Scan/.test(await text(page, `${HP} .wdm-scans`)), `${label}: the summary should list the Scans`);
        expect(/STATUS#PLACED/.test(await text(page, `${HP} .wdm-hot`)), `${label}: the summary should name the hot partition`);
        await page.click(`${HP} .wdm-hot .linklike`);
        expect(await page.getAttribute(`${HP} .tab[data-tab="partitions"]`, 'aria-selected') === 'true', `${label}: "Show the partitions" should open the Partitions tab`);
        const hs = await svgText(page, `${HP} .wdm-skew svg.wdm-svg`);
        expect(hs.role === 'img' && /STATUS#PLACED/.test(hs.desc) && /over the limit/.test(hs.desc), `${label}: histogram desc: ${hs.desc.slice(0, 120)}`);
        expect(/STATUS#PLACED/.test(hs.texts) && /Over the limit\./.test(hs.texts) && /limit of one partition/.test(hs.texts) && /100%/.test(hs.texts), `${label}: histogram labels: ${hs.texts.slice(0, 160)}`);
        expect(await count(page, `${HP} .wdm-skew svg.wdm-svg`) === 2, `${label}: two histograms (load and items)`);
        expect(/STATUS#PLACED takes 2,400 write units a second/.test(await text(page, `${HP} .wdm-skew .wdm-issues`)), `${label}: the throttling warning`);

        // ---- DynamoDB: checkpoint, then the model solution
        expect(await count(page, `${CP} .wdm-pat.is-scan`) === 2, `${label}: the checkpoint starts with two Scans`);
        expect(await page.isHidden(`${CP} .wdm-solbody`), `${label}: the model solution starts hidden`);
        await page.click(`${CP} [data-key="sol:show"]`);
        expect(await page.isVisible(`${CP} .wdm-solbody`) && /GSI3/.test(await text(page, `${CP} .wdm-solbody`)), `${label}: Show the model solution`);
        await page.click(`${CP} [data-key="sol:apply"]`);
        await settle(page, 900);
        expect(await count(page, `${CP} .wdm-pat.is-scan`) === 0, `${label}: the model solution should leave no Scans`);
        expect(/^Done/.test(await text(page, `${CP} .wdm-goal`)), `${label}: the goal should be done: ${await text(page, `${CP} .wdm-goal`)}`);
        expect(await page.evaluate(() => (window.__events || []).some((e) => e.key === 'ddb-modeller-checkpoint-new-patterns' && e.type === 'solved')), `${label}: a 'solved' event`);

        // ---- DynamoDB: build a model in 'blank' with the keyboard
        expect(await page.getAttribute(`${BL} .tab[data-tab="keys"]`, 'aria-selected') === 'true', `${label}: blank opens on Keys and indexes`);
        await page.selectOption(`${BL} [data-key="ent:kind"]`, 'order');
        await page.focus(`${BL} [data-key="ent:add"]`);
        await page.keyboard.press('Enter');
        await settle(page, 100);
        const fk = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-key'));
        expect(fk === 'ent:order:tpl:PK', `${label}: after Add the focus should be on the new PK template (got ${fk})`);
        expect(/^Example: ORDER#ORD-2026-/.test(await text(page, `${BL} [data-ex="order|PK"]`)), `${label}: the template example: ${await text(page, `${BL} [data-ex="order|PK"]`)}`);
        await page.focus(`${BL} .tab[data-tab="keys"]`);
        await page.keyboard.press('ArrowLeft');
        const onTab = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-tab'));
        expect(onTab === 'patterns' && await page.getAttribute(`${BL} .tab[data-tab="patterns"]`, 'aria-selected') === 'true', `${label}: ArrowLeft should move to the Access patterns tab (${onTab})`);
        await page.focus(`${BL} [data-key="pat:add"]`);
        await page.keyboard.press('Enter');
        await settle(page, 100);
        expect(await text(page, `${BL} .wdm-op`) === 'GetItem', `${label}: the new pattern (order by ID) should be a GetItem, got ${await text(page, `${BL} .wdm-op`)}`);
        await page.click(`${BL} .tab[data-tab="keys"]`);
        await page.fill(`${BL} [data-key="ent:order:tpl:PK"]`, 'STORE#{storeId}');
        await settle(page);
        expect(await text(page, `${BL} .wdm-op`) === 'Scan', `${label}: keyed by store, the order-by-ID pattern needs a Scan`);
        await page.click(`${BL} [data-key="gsi:add"]`);
        await settle(page, 100);
        await page.fill(`${BL} [data-key="ent:order:tpl:GSI1PK"]`, 'ORDER#{orderId}');
        await page.fill(`${BL} [data-key="ent:order:tpl:GSI1SK"]`, 'ORDER');
        await settle(page);
        expect(await text(page, `${BL} .wdm-op`) === 'Query' && /IndexName=GSI1/.test(await text(page, `${BL} .wdm-req`)), `${label}: with GSI1 it should be a Query on GSI1`);

        // ---- DynamoDB: typing through a re-render keeps focus and every keystroke
        await page.click(`${K} .tab[data-tab="keys"]`);
        const g2 = `${K} [data-key="ent:stock:tpl:GSI2PK"]`;
        await page.fill(g2, '');
        await settle(page, 150);
        expect(await count(page, `${K} [data-key="ent:stock:sparse:GSI2:on"]`) === 0, `${label}: leaving GSI2 should hide its sparse condition`);
        await page.focus(g2);
        await page.keyboard.type('LOWSTOCK#{storeId}', { delay: 15 });
        await settle(page);
        const typed = await page.$eval(g2, (e) => ({ v: e.value, f: document.activeElement === e }));
        expect(typed.v === 'LOWSTOCK#{storeId}' && typed.f, `${label}: typed "${typed.v}" (focus kept: ${typed.f})`);
        expect(await count(page, `${K} [data-key="ent:stock:sparse:GSI2:on"]`) === 1, `${label}: joining GSI2 again should show its sparse condition`);
        expect(/IndexName=GSI2/.test(await text(page, `${K} [data-pres="low-stock"] .wdm-req`)), `${label}: low-stock should be a Query on GSI2 again`);

        // ---- DynamoDB: an edit that breaks the keys, Reset, preset switching
        await page.fill(`${K} [data-key="ent:order:tpl:SK"]`, 'ORDER');
        await settle(page);
        expect(/same primary key/.test(await text(page, `${K} .wdm-summary .wdm-issues`)), `${label}: a colliding SK template should show an error`);
        await page.click(`${K} [data-key="reset"]`);
        await settle(page, 100);
        expect(await count(page, `${K} .wdm-summary .wdm-issues`) === 0 && /No Scans/.test(await text(page, `${K} .wdm-good`)), `${label}: Reset should restore the preset`);
        await page.selectOption(`${K} .wdm-presetfield select`, 'hot-partition');
        await settle(page, 100);
        expect(/keyed on order status/.test(await text(page, `${K} .wdm-title`)) && await count(page, `${K} .wdm-pat.is-scan`) === 2, `${label}: switching the preset to hot-partition`);
        await page.selectOption(`${K} .wdm-presetfield select`, 'kl-orders');
        await settle(page, 100);

        // ---- DynamoDB: sample items, capacity calculator, monthly estimate, tab keys
        await page.click(`${K} .tab[data-tab="items"]`);
        expect(/279 sample items/.test(await text(page, `${K} .wdm-panel:not([hidden]) .wdm-lead`)), `${label}: sample item count`);
        await page.selectOption(`${K} [data-key="items:part"]`, 'STORE#ST-PUN-0042');
        expect(/of 50 items with PK = STORE#ST-PUN-0042/.test(await text(page, `${K} .wdm-itemsbox caption`)) && await count(page, `${K} .wdm-itemsbox tbody tr`) === 40, `${label}: partition filter: ${await text(page, `${K} .wdm-itemsbox caption`)}`);
        await page.click(`${K} .tab[data-tab="capacity"]`);
        await page.selectOption(`${K} [data-key="calc:kind"]`, 'read-strong');
        await page.fill(`${K} [data-key="calc:size"]`, '4.5');
        await page.selectOption(`${K} [data-key="calc:unit"]`, 'KB');
        expect(await text(page, `${K} .wdm-calcbig`) === '2 read units', `${label}: 4.5 KB strongly consistent = ${await text(page, `${K} .wdm-calcbig`)}`);
        await page.selectOption(`${K} [data-key="calc:kind"]`, 'write-tx');
        await page.fill(`${K} [data-key="calc:size"]`, '3.5');
        expect(await text(page, `${K} .wdm-calcbig`) === '8 write units', `${label}: 3.5 KB transactional write = ${await text(page, `${K} .wdm-calcbig`)}`);
        // lesson 7.8: a 2.5 KB order item in a transaction with one GSI1 entry of the same size = 6 + 3
        await page.fill(`${K} [data-key="calc:size"]`, '2.5');
        await page.fill(`${K} [data-key="calc:gsis"]`, '1');
        await page.fill(`${K} [data-key="calc:entry"]`, '2.5');
        await page.selectOption(`${K} [data-key="calc:entryunit"]`, 'KB');
        expect(await text(page, `${K} .wdm-calcbig`) === '9 write units' && /simplification/.test(await text(page, `${K} .wdm-calcout`)), `${label}: 2.5 KB transactional + one 2.5 KB GSI entry = ${await text(page, `${K} .wdm-calcbig`)}`);
        expect(/Total a month/.test(await text(page, `${K} .wdm-money`)) && /checked on 2026-12-23/.test(await text(page, `${K} .wdm-money`)), `${label}: the monthly estimate with its prices`);
        expect(/2 write units per request/.test(await text(page, `${K} [data-wres="new-order"]`)), `${label}: new order = table 1 + GSI1 1`);
        await page.focus(`${K} .tab[data-tab="capacity"]`);
        await page.keyboard.press('Home');
        expect(await page.getAttribute(`${K} .tab[data-tab="patterns"]`, 'aria-selected') === 'true', `${label}: Home should select the first tab`);

        // ---- Lambda: numbers, Little's law and the drawing
        const stats = (sel) => page.$$eval(`${sel} .wls-stat-value`, (els) => els.map((e) => e.textContent));
        expect((await stats(LD)).join('/') === '110/110/0/3,000', `${label}: default stats ${(await stats(LD)).join('/')}`);
        expect(/L = λ × W = 50 × 0\.2 s = 10$/.test(await text(page, `${LD} .wls-formula`)), `${label}: Little's law: ${await text(page, `${LD} .wls-formula`)}`);
        expect(/50 requests a second × 0\.2 s = 10 concurrent executions/.test(await text(page, `${LD} .wls-little`)), `${label}: Little's law from the inputs`);
        const rs = await stats(LR);
        expect(rs[0] === '20' && rs[2] === '3,200', `${label}: reserved-throttle stats ${rs.join('/')}`);
        const rsvg = await svgText(page, `${LR} .wls-svg`);
        expect(rsvg.role === 'img' && /reserved concurrency 20/.test(rsvg.texts) && /Throttled \(429\) a second \(most: 150\)/.test(rsvg.texts) && /Cold starts a second/.test(rsvg.texts), `${label}: reserved-throttle chart: ${rsvg.texts.slice(0, 200)}`);
        expect(/throttled/.test(rsvg.desc) && rsvg.title.length > 10, `${label}: the chart needs a title and a description`);
        expect(/Over the limit/.test(await text(page, `${LR} .wls-little`)), `${label}: Little's law should flag the need above the reservation`);
        const psvg = await svgText(page, `${LP} .wls-svg`);
        expect(/provisioned 50/.test(psvg.texts) && /account limit 1,000 is above the chart/.test(psvg.texts), `${label}: provisioned chart labels: ${psvg.texts.slice(0, 200)}`);
        expect(/USD 0\.81 an hour/.test(await text(page, `${LP} .wls-cost`)), `${label}: provisioned cost: ${await text(page, `${LP} .wls-cost`)}`);
        expect(/burst: 400 a second/.test((await svgText(page, `${LB} .wls-svg`)).texts), `${label}: the burst window is labelled`);
        const ls = await stats(LL);
        expect(/L = λ × W = 200 × 0\.3 s = 60$/.test(await text(page, `${LL} .wls-formula`)), `${label}: littles-law formula ${await text(page, `${LL} .wls-formula`)} (${ls.join('/')})`);
        expect((await stats(LS))[0] === '234', `${label}: snapstart peak ${(await stats(LS))[0]}`);

        // ---- Lambda: step, keys, play, pause, reset, the whole run
        const head = (sel) => text(page, `${sel} .wls-nowhead`);
        const liveTxt = (sel) => text(page, `${sel} .wls-nowtext[aria-live]`);
        await page.click(`${LD} .sim-step`);
        expect(await head(LD) === 'Second 1 of 60' && /^0–1 s: 50 requests arrived/.test(await liveTxt(LD)), `${label}: Step shows second 1 (${await head(LD)}: ${(await liveTxt(LD)).slice(0, 60)})`);
        await page.focus(`${LD} .sim-step`);
        await page.keyboard.press('ArrowRight');
        expect(await head(LD) === 'Second 2 of 60', `${label}: ArrowRight steps (${await head(LD)})`);
        await page.keyboard.press('Space');
        await page.waitForTimeout(1700);
        const n1 = parseInt(((await head(LD)).match(/Second (\d+)/) || [0, 0])[1], 10);
        expect(n1 >= 3 && await page.getAttribute(`${LD} .sim-play`, 'aria-pressed') === 'true', `${label}: Space plays (now ${n1})`);
        await page.keyboard.press('Space');
        const n2 = parseInt(((await head(LD)).match(/Second (\d+)/) || [0, 0])[1], 10);
        await page.waitForTimeout(900);
        const n3 = parseInt(((await head(LD)).match(/Second (\d+)/) || [0, 0])[1], 10);
        expect(n3 === n2 && await page.getAttribute(`${LD} .sim-play`, 'aria-pressed') === 'false', `${label}: Space pauses (${n2} -> ${n3})`);
        await page.keyboard.press('r');
        expect(await head(LD) === 'Second 0 of 60' && /Reset to the start/.test(await liveTxt(LD)), `${label}: R resets (${await head(LD)})`);
        await page.selectOption(`${LD} .sim-speed select`, '4');
        await page.click(`${LD} .sim-play`);
        await page.waitForTimeout(1300);
        const n4 = parseInt(((await head(LD)).match(/Second (\d+)/) || [0, 0])[1], 10);
        expect(n4 >= 5, `${label}: at 4x Play should pass several seconds quickly (${n4})`);
        await page.click(`${LD} .sim-play`);
        await page.click(`${LD} .wls-whole`);
        expect(/^The whole run: 60 seconds/.test(await head(LD)), `${label}: Show the whole run (${await head(LD)})`);
        await page.click(`${LP} .wls-evbtn >> nth=1`);
        expect(await head(LP) === 'Second 21 of 90' && /All 50 provisioned environments are busy/.test(await liveTxt(LP)), `${label}: an event jumps to its second (${await head(LP)})`);

        // ---- Lambda: inputs
        await page.fill(`${LD} [data-key="in:rate"]`, '100');
        await settle(page);
        expect(/L = λ × W = 100 × 0\.2 s = 20$/.test(await text(page, `${LD} .wls-formula`)), `${label}: a new rate updates Little's law (${await text(page, `${LD} .wls-formula`)})`);
        await page.click(`${LP} [data-key="in:snap"]`);
        await settle(page, 100);
        expect(/does not support provisioned concurrency/.test(await text(page, `${LP} .wls-issues`)), `${label}: SnapStart with provisioned concurrency should warn`);
        await page.focus(`${LB} [data-key="in:snap"]`);
        await page.keyboard.press('Space');
        await settle(page, 100);
        expect(await page.getAttribute(`${LB} [data-key="in:snap"]`, 'aria-checked') === 'true' && await page.getAttribute(`${LB} .sim-play`, 'aria-pressed') === 'false' && (await stats(LB))[0] === '234',
          `${label}: Space on the SnapStart switch should switch it on (and not start playback): ${(await stats(LB)).join('/')}`);
        await page.selectOption(`${LS} [data-key="in:runtime"]`, 'node');
        await settle(page, 100);
        expect(await page.isDisabled(`${LS} [data-key="in:snap"]`) && await page.getAttribute(`${LS} [data-key="in:snap"]`, 'aria-checked') === 'false', `${label}: SnapStart is unavailable for Node.js`);
        await page.click(`${LR} label:has([data-key="in:invocation:async"])`);
        await settle(page, 100);
        expect(/retries/.test((await stats(LR))[3] + ' ' + await text(page, `${LR} .wls-stat:nth-child(4) .wls-stat-sub`)), `${label}: async invocation shows retries`);
        await page.click(`${LR} label:has([data-key="in:reserve"])`);
        await settle(page, 100);
        expect((await stats(LR))[2] === '0', `${label}: without the reservation nothing is throttled (${(await stats(LR)).join('/')})`);
        await page.click(`${LL} .wls-table > summary`);
        await page.waitForSelector(`${LL} .wls-tbl tbody tr`).catch(() => null);
        expect(await count(page, `${LL} .wls-tbl tbody tr`) === 80, `${label}: the per-second table should have 80 rows (has ${await count(page, `${LL} .wls-tbl tbody tr`)})`);

        expect(await hscroll(page) <= 1, `${label}: after the interactions the page scrolls sideways by ${await hscroll(page)}px`);
        const mf = await minSvgFont(page);
        expect(mf >= 10.9, `${label}: chart text renders at ${mf.toFixed(1)}px (under 11px)`);

        await page.addScriptTag({ path: path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js') });
        const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes.slice(0, 2).map((nd) => nd.target.join(' ')) })));
        for (const x of v) (x.impact === 'serious' || x.impact === 'critical' ? problems : notes).push(`${label}: axe ${x.impact} ${x.id} (${x.n}): ${x.sample.join(' | ')}`);

        // screenshots of the untouched presets, plus the other tabs
        await page.reload();
        await ready(page);
        for (const s of sections) await (await page.$(`#sec-${s.key}`)).screenshot({ path: path.join(OUT_DIR, `${s.key}-${label}.png`) });
        for (const [sec, tab] of [[HP, 'partitions'], [BL, 'keys'], [K, 'keys'], [K, 'items'], [K, 'capacity']]) {
          await page.click(`${sec} .tab[data-tab="${tab}"]`);
          await (await page.$(sec)).screenshot({ path: path.join(OUT_DIR, `${sec.slice(5)}-${tab}-${label}.png`) });
        }
        expect(!errors.length, `${label}: console or page errors: ${errors.join(' | ')}`);
        await ctx.close();
      }
    }

    // ---- 320 px: no page-level sideways scroll, with every tab opened
    const c320 = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const p320 = await c320.newPage();
    const e320 = [];
    p320.on('pageerror', (e) => e320.push(String(e)));
    await p320.goto(url(''));
    await ready(p320);
    for (const tab of ['keys', 'items', 'partitions', 'capacity', 'patterns']) {
      for (const sec of [K, HP]) await p320.click(`${sec} .tab[data-tab="${tab}"]`);
      const h3 = await hscroll(p320);
      expect(h3 <= 1, `320 (${tab} tab): the page scrolls sideways by ${h3}px`);
      if (tab === 'partitions') await (await p320.$(HP)).screenshot({ path: path.join(OUT_DIR, 'ddb-modeller-hot-partition-partitions-320.png') });
    }
    await p320.click(`${LL} .wls-table > summary`);
    const wide = await p320.evaluate(() => Array.from(document.querySelectorAll('.w-ddb-modeller, .w-lambda-sim')).filter((el) => el.scrollWidth > el.clientWidth + 1).length);
    expect(wide === 0, `320: ${wide} widget(s) are wider than their box`);
    expect(await hscroll(p320) <= 1, `320: the page scrolls sideways by ${await hscroll(p320)}px with the table open`);
    const mf320 = await minSvgFont(p320);
    expect(mf320 >= 10.9, `320: chart text renders at ${mf320.toFixed(1)}px`);
    await (await p320.$(LR)).screenshot({ path: path.join(OUT_DIR, 'lambda-sim-reserved-throttle-320.png') });
    await (await p320.$(K)).screenshot({ path: path.join(OUT_DIR, 'ddb-modeller-kl-orders-320.png') });
    expect(!e320.length, `320: page errors: ${e320.join(' | ')}`);
    await c320.close();

    // ---- reduced motion: the playhead jumps (no gliding), Play still steps, transitions are off
    const cr = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pr = await cr.newPage();
    await pr.goto(url('motion=reduce'));
    await ready(pr);
    const rm = await pr.evaluate(() => Widgets.reducedMotion());
    await pr.click(`${LD} .sim-reset`);
    await pr.click(`${LD} .sim-step`);
    const jump = await pr.$eval(`${LD} .wls-svg`, (svg) => { const ph = svg.querySelector('.wls-playhead'); const clip = svg.querySelector('clipPath rect'); return { x: parseFloat(ph.getAttribute('x1')), w: parseFloat(clip.getAttribute('width')) }; });
    expect(rm === true && jump.x > 44 && Math.abs(jump.w - (jump.x - 44 + 2)) < 0.5, `reduced motion: reducedMotion() ${rm}; after Step the playhead should already be at second 1 (${JSON.stringify(jump)})`);
    await pr.click(`${LD} .sim-play`);
    await pr.waitForTimeout(1600);
    const nr = parseInt(((await text(pr, `${LD} .wls-nowhead`)).match(/Second (\d+)/) || [0, 0])[1], 10);
    expect(nr >= 2, `reduced motion: Play keeps stepping (second ${nr})`);
    await pr.click(`${LD} .sim-play`);
    const tr = await pr.$eval(`${LD} .wls-evbtn`, (e) => getComputedStyle(e).transitionDuration);
    expect(/^0s/.test(tr), `reduced motion: transitions should be off (${tr})`);
    await cr.close();
    // full motion: the playhead glides between seconds
    const cf = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pf = await cf.newPage();
    await pf.goto(url('motion=full'));
    await ready(pf);
    await pf.click(`${LD} .sim-reset`);
    await pf.click(`${LD} .sim-step`);
    const x0 = await pf.$eval(`${LD} .wls-playhead`, (e) => parseFloat(e.getAttribute('x1')));
    await pf.waitForTimeout(800);
    const x1 = await pf.$eval(`${LD} .wls-playhead`, (e) => parseFloat(e.getAttribute('x1')));
    expect(x1 > x0, `full motion: the playhead should glide to second 1 (${x0} -> ${x1})`);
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

// Mounts every preset of both widgets inside a private build of the whole app and reports console errors.
async function appCheck(file) {
  if (!fs.existsSync(file)) { console.log(`no such file: ${file} (build it with node tools/build.mjs --out ${path.relative(ROOT, file)})`); process.exitCode = 1; return; }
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
      await page.goto(pathToFileURL(file).href + '#/today');
      await page.waitForFunction(() => window.App && window.Widgets && document.querySelector('#view h1'), null, { timeout: 15000 });
      const out = await page.evaluate(async (dark) => {
        if (dark) document.documentElement.setAttribute('data-theme', 'dark');
        const view = document.querySelector('#view');
        const host = document.createElement('div');
        host.className = 'blk-widget-fig';
        view.appendChild(host);
        const res = [];
        for (const id of ['ddb-modeller', 'lambda-sim']) {
          for (const preset of Object.keys(WidgetCatalog.CATALOG[id].presets)) {
            const el = document.createElement('div');
            el.className = 'blk-widget';
            host.appendChild(el);
            const inst = Widgets.mount(id, el, { preset, onEvent: function () {} });
            await new Promise((r) => setTimeout(r, 60));
            res.push({ id, preset, mounted: !!el.querySelector('.w-ddb-modeller, .w-lambda-sim'), missing: !!el.querySelector('.widget-missing'),
              money: id === 'ddb-modeller' ? /Total a month/.test(el.textContent) || preset === 'blank' : true, destroy: typeof inst.destroy === 'function' });
            inst.destroy();
          }
        }
        return { res, registered: !!(Widgets.get('ddb-modeller') && Widgets.get('lambda-sim')), hs: document.documentElement.scrollWidth - window.innerWidth };
      }, theme === 'dark');
      await page.waitForTimeout(800);
      if (!out.registered) problems.push(`${theme}: the widgets are not registered in the build`);
      for (const r of out.res) if (!r.mounted || r.missing || !r.money || !r.destroy) problems.push(`${theme}: ${r.id}/${r.preset} ${JSON.stringify(r)}`);
      if (out.hs > 1) problems.push(`${theme}: the app page scrolls sideways by ${out.hs}px with the widgets mounted`);
      if (errors.length) problems.push(`${theme}: console or page errors: ${errors.join(' | ')}`);
      console.log(`${theme}: mounted ${out.res.filter((r) => r.mounted).length} of ${out.res.length} presets in ${path.relative(ROOT, file)}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  for (const p of problems) console.log('PROBLEM: ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'all app checks passed');
  if (problems.length) process.exitCode = 1;
}

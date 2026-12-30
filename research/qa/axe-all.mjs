#!/usr/bin/env node
// QA part 2: an axe-core scan of every route (qa-lib.mjs allRoutes: every screen, module, lesson, lab, quiz, cheat
// sheet, session, simulator, project, interview question, mock format and drill), in one theme at one size.
//
//   node research/qa/axe-all.mjs --app /root/.cache/preview/qa2.html --theme light --size 1440x900 --out /root/.cache/qa2/axe
//
// Saves <out>/<theme>-<size>.json after every route (a stopped run resumes where it stopped) with the serious and
// critical violations in full and the count of moderate and minor ones by rule. Exit 1 if any serious or critical
// violation, console error or network request was found.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { args, pw, appData, newPage, open, sleep, routed } from './qa-lib.mjs';

const require = createRequire(import.meta.url);
const opt = args();
const APP = path.resolve(opt('app', '/root/.cache/preview/qa2.html'));
const THEME = opt('theme', 'light');
const [W, H] = String(opt('size', '1440x900')).split('x').map(Number);
const OUT = path.resolve(opt('out', '/root/.cache/qa2/axe'));
const BUDGET = Number(opt('budget', 1400)) * 1000;
const STATE = opt('state', '/root/.cache/qa2/learner.json');
const DATA = appData(APP);
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { allRoutes } = await import('./qa-lib.mjs');
const routes = allRoutes(DATA);
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, `${THEME}-${W}x${H}.json`);
const res = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { theme: THEME, size: `${W}x${H}`, axe: null, done: {}, serious: [], minor: {}, problems: [] };
const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
state.settings = Object.assign({}, state.settings, { theme: THEME });

const t0 = Date.now();
const browser = await pw.chromium.launch();
let page = null;
async function fresh() {
  if (page) { res.problems.push(...page._problems); await page._context.close(); }
  page = await newPage(browser, APP, { viewport: { width: W, height: H } });
  await open(page, '/today', state);
  await page.evaluate(axeSource);
}
await fresh();
let n = 0;
for (const r of routes) {
  if (res.done[r]) continue;
  if (Date.now() - t0 > BUDGET) { console.log(`budget reached: ${Object.keys(res.done).length} of ${routes.length} routes`); break; }
  if (n && n % 60 === 0) await fresh();   // a new document now and then keeps memory flat
  n++;
  if (r === '/welcome') await page.evaluate(() => { window.GA.store.state.profile.onboarded = false; });
  await page.evaluate((x) => { location.hash = x; }, r);
  try { await page.waitForFunction(routed, r, { timeout: 15000 }); } catch (e) { res.problems.push(`${r}: not rendered (no h1)`); }
  await sleep(150);
  if (r === '/welcome') await page.evaluate(() => { window.GA.store.state.profile.onboarded = true; });
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(axeSource);
  const v = await page.evaluate(async () => {
    const out = await window.axe.run(document, { resultTypes: ['violations'] });
    return { version: window.axe.version, violations: out.violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, nodes: x.nodes.length, targets: x.nodes.slice(0, 3).map((nd) => nd.target.join(' ')) })) };
  });
  res.axe = v.version;
  for (const x of v.violations) {
    if (x.impact === 'serious' || x.impact === 'critical') res.serious.push({ route: r, ...x });
    else { const k = `${x.impact} ${x.id}`; res.minor[k] = res.minor[k] || { count: 0, routes: [] }; res.minor[k].count++; if (res.minor[k].routes.length < 5) res.minor[k].routes.push(r); }
  }
  res.done[r] = v.violations.length;
  if (n % 10 === 0) fs.writeFileSync(file, JSON.stringify(res, null, 1));
}
res.problems.push(...page._problems);
await page._context.close();
await browser.close();
fs.writeFileSync(file, JSON.stringify(res, null, 1));
const scanned = Object.keys(res.done).length;
console.log(`${THEME} ${W}x${H}: ${scanned} of ${routes.length} routes scanned (axe ${res.axe}); serious or critical: ${res.serious.length}; moderate or minor by rule: ${JSON.stringify(Object.fromEntries(Object.entries(res.minor).map(([k, v]) => [k, v.count])))}; console or network problems: ${res.problems.length}`);
for (const s of res.serious.slice(0, 15)) console.log(`  [${s.impact}] ${s.id} on ${s.route}: ${s.help} (${s.targets.join(' | ')})`);
for (const p of res.problems.slice(0, 10)) console.log(`  problem: ${p}`);
process.exit(res.serious.length || res.problems.length ? 1 : 0);

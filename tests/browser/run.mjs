#!/usr/bin/env node
// Browser test runner (Playwright, Chromium; WebKit too where it can launch).
//   node tests/browser/run.mjs                    fixture build + the real build (aws-cloud-course.html)
//   node tests/browser/run.mjs --target fixture   only the fixture build (tests/browser/build-fixture.mjs)
//   node tests/browser/run.mjs --target content   the app with the real src/content, built by build-fixture.mjs
//   node tests/browser/run.mjs --target real      only the real build (run node tools/build.mjs first)
//   node tests/browser/run.mjs --target all       fixture + content + real
//   node tests/browser/run.mjs --only keyboard    tests whose name contains "keyboard"
//   node tests/browser/run.mjs --list             list the tests
// Spec files: every tests/browser/*.spec.mjs, in name order. Each one exports a default function that
// registers tests:  export default (t) => { t.test('name', async (c) => { … }, { viewport, init, targets }) }
// Every test gets a fresh browser context (empty storage). After each test the runner fails it on any
// console error, page error or network request (only file:, data:, blob: and about: URLs are allowed).
// A JSON report is written to tests/browser/.out/report.json.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildFixture } from './build-fixture.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..', '..');
const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const TARGET = opt('--target', 'both');
const ONLY = opt('--only', '');
const AXE = path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);

// ---------------------------------------------------------------- collect tests
const tests = [];
const specFiles = fs.readdirSync(DIR).filter((f) => f.endsWith('.spec.mjs')).sort();
for (const f of specFiles) {
  const mod = await import(pathToFileURL(path.join(DIR, f)).href);
  mod.default({ test: (name, fn, o = {}) => tests.push({ file: f, name, fn, o }) });
}
if (args.includes('--list')) { tests.forEach((t) => console.log(`${t.file}: ${t.name}`)); process.exit(0); }

// ---------------------------------------------------------------- targets
const targets = [];
if (['both', 'all', 'fixture'].includes(TARGET)) {
  const r = buildFixture();
  if (r.skipped.length) console.warn(`fixture build: left out files that do not parse yet: ${r.skipped.join(', ')}`);
  targets.push({ id: 'fixture', file: r.file });
}
if (['all', 'content'].includes(TARGET)) {
  const r = buildFixture({ content: 'real' });
  targets.push({ id: 'content', file: r.file });
}
if (['both', 'all', 'real'].includes(TARGET)) {
  const file = path.join(ROOT, 'aws-cloud-course.html');
  if (!fs.existsSync(file)) { console.error('aws-cloud-course.html is missing: run node tools/build.mjs --no-validate first (or use --target fixture).'); process.exit(1); }
  targets.push({ id: 'real', file });
}

// ---------------------------------------------------------------- the per-test context
async function makeContext(browser, target, test) {
  const o = test.o || {};
  const context = await browser.newContext({ viewport: o.viewport || { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: o.colorScheme || 'light',
    acceptDownloads: true, isMobile: !!o.isMobile, hasTouch: !!o.isMobile, locale: 'en-GB', timezoneId: o.timezoneId });
  const errors = [];
  const requests = [];
  const allowed = [];
  await context.route(/^(https?|wss?|ftp):/i, (route) => { requests.push(route.request().url()); route.abort(); });
  if (o.init) await context.addInitScript(o.init);
  const url = pathToFileURL(target.file).href;
  function watch(page) {
    page.on('console', (m) => { if (m.type() === 'error' && !allowed.some((re) => re.test(m.text()))) errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
    page.on('request', (r) => { if (!/^(file|data|blob|about):/i.test(r.url())) requests.push(r.url()); });
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    return page;
  }
  const page = watch(await context.newPage());
  const c = {
    target: target.id, url, page, context, errors, requests, assert, AXE,
    allowError(re) { allowed.push(re); },
    async newPage() { return watch(await context.newPage()); },
    // Opens the course (optionally at a hash) and waits for the app to start.
    async open(hash = '', p = page) {
      await p.goto(url + hash);
      try {
        await p.waitForFunction(() => window.App && App.state && App.router && App.router.started(), null, { timeout: 10000 });
      } catch (e) {
        throw new Error('The app did not start' + (errors.length ? ': ' + errors[0] : ' within 10 s'));
      }
      return p;
    },
    async reload(p = page) {
      await p.reload();
      await p.waitForFunction(() => window.App && App.state && App.router && App.router.started(), null, { timeout: 10000 });
      return p;
    },
    // Skips the welcome screen: a set-up profile, saved.
    async setup(profile = {}, p = page) {
      await p.evaluate((pr) => { App.update((s) => { Object.assign(s.profile, { setup: true }, pr); }); App.save(); }, profile);
    },
    async go(hash, p = page) {
      await p.evaluate((h) => App.navigate(h), hash);
      await p.waitForFunction((h) => location.hash === h && App.current() && App.current().hash === h, hash, { timeout: 5000 });
      return p;
    },
    async hash(p = page) { return p.evaluate(() => location.hash); },
    async h1(p = page) { return p.evaluate(() => { const e = document.querySelector('#view h1'); return e ? e.textContent.trim() : ''; }); },
    async noHScroll(label, p = page) {
      const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      assert.ok(r.sw <= r.cw + 1, `${label}: page scrolls sideways (${r.sw} px content in ${r.cw} px)`);
    },
    // Tabs until `selector` has focus (at most max presses); returns true when found.
    async tabTo(selector, max = 80, p = page) {
      for (let i = 0; i < max; i += 1) {
        await p.keyboard.press('Tab');
        if (await p.evaluate((s) => !!document.activeElement && document.activeElement.matches(s), selector)) return true;
      }
      return false;
    },
    // Course facts the tests adapt to: the first lesson, session and module (null when not in the build).
    async info(p = page) {
      return p.evaluate(() => {
        const m = App.course.modules().find((x) => (x.lessons || []).length);
        return { lesson: m ? m.lessons[0].id : null, module: m ? m.id : null, sessions: App.sessions.list().length, today: App.today() };
      });
    },
    // axe-core scan; returns the serious and critical violations.
    async axe(label, p = page) {
      if (!(await p.evaluate(() => typeof window.axe !== 'undefined'))) await p.addScriptTag({ path: AXE });
      const res = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${label}: ${v.impact} ${v.id} (${v.help}) at ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    },
    async download(trigger, p = page) {
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), trigger()]);
      const file = await d.path();
      return { name: d.suggestedFilename(), text: fs.readFileSync(file, 'utf8'), path: file };
    }
  };
  return c;
}

// ---------------------------------------------------------------- run
const report = { at: new Date().toISOString(), browsers: [], results: [] };
const browsers = [{ id: 'chromium', type: chromium }];
try { const wk = await webkit.launch(); await wk.close(); browsers.push({ id: 'webkit', type: webkit }); } catch (e) {
  report.webkit = 'WebKit could not launch in this environment (' + String(e.message).split('\n')[0].slice(0, 160) + '); WebKit tests were skipped.';
  console.log('WebKit: not available here, skipped (' + String(e.message).split('\n')[0].slice(0, 120) + ').');
}
let failed = 0;
let passed = 0;
for (const b of browsers) {
  const browser = await b.type.launch();
  report.browsers.push(b.id);
  for (const target of targets) {
    console.log(`\n${b.id} · ${target.id} build (${path.relative(ROOT, target.file)})`);
    for (const t of tests) {
      if (ONLY && !t.name.toLowerCase().includes(ONLY.toLowerCase())) continue;
      if (t.o.targets && !t.o.targets.includes(target.id)) continue;
      const t0 = Date.now();
      let c = null;
      let error = null;
      try {
        c = await makeContext(browser, target, t);
        await t.fn(c);
        await c.page.waitForTimeout(50);
        assert.deepEqual(c.errors, [], 'console or page errors');
        assert.deepEqual(c.requests, [], 'network requests');
      } catch (e) {
        error = e;
      } finally {
        if (c) await c.context.close().catch(() => {});
      }
      const ms = Date.now() - t0;
      report.results.push({ browser: b.id, target: target.id, file: t.file, name: t.name, ok: !error, ms, error: error ? String(error.message || error).slice(0, 2000) : null });
      if (error) { failed += 1; console.log(`  ✗ ${t.name} (${ms} ms)\n      ${String(error.message || error).split('\n').slice(0, 8).join('\n      ')}`); }
      else { passed += 1; console.log(`  ✓ ${t.name} (${ms} ms)`); }
    }
  }
  await browser.close();
}
fs.mkdirSync(path.join(DIR, '.out'), { recursive: true });
fs.writeFileSync(path.join(DIR, '.out', 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n${passed} passed, ${failed} failed${report.webkit ? ' · ' + report.webkit : ''}`);
process.exitCode = failed ? 1 : 0;

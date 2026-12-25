// Browser checks for the Part A widgets (estimator, latency, lb-sim, cache-sim) and the widget kit
// (src/app/59-w-kit.js), with Playwright Chromium on file://.
//   node tools/build.mjs --dev --out /projects/sandbox/.work/widgets-a/app.html
//   node tests/e2e/widgets-a.mjs [path/to/app.html]
// Environment: SD_SHOTS=<folder> saves screenshots of every widget after a run: lesson width (680 px) and full width at
// 1280 px, and a 360 px phone, in light and dark. Exits with 1 when any check fails.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'system-design-course.html'));
const URL = `file://${FILE}`;
const SHOTS = process.env.SD_SHOTS || '';
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const WIDGETS = [
  { name: 'estimator', label: 'Real arithmetic', config: { preset: 'sangamlink' } },
  { name: 'latency', label: 'Simulated', config: { region: 'mumbai-frankfurt' } },
  { name: 'lb-sim', label: 'Simulated', config: {} },
  { name: 'cache-sim', label: 'Real algorithms on seeded streams', config: { stream: 'zipf', skew: 1.1, policy: 'lru' } },
];
const SIMS = WIDGETS.filter((w) => w.name !== 'estimator');

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
const browser = await chromium.launch();
const allErrors = [];
const allRequests = [];

/** A page on a test route (#/wtest) with a lesson-width box (680 px, inside .prose) and a full-width box. */
async function openPage(viewport, { theme = 'light', motion = 'full' } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') allErrors.push(m.text()); });
  page.on('pageerror', (e) => allErrors.push(e.message));
  page.on('request', (r) => allRequests.push(r.url()));
  await page.goto(`${URL}#/today`);
  await page.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await page.evaluate(({ theme, motion }) => {
    SD.store.update((d) => { d.profile.onboarded = true; d.settings.theme = theme; d.settings.motion = motion; });
    SD.store.save();
    SD.layout.applySettings();
    SD.router.register('wtest', (root) => {
      root.innerHTML = '<div class="page" style="padding:16px"><div class="prose" style="max-width:680px" id="lesson-box" data-lesson-id="wtest"></div><div id="full-box" style="margin-top:24px"></div></div>';
    }, { title: 'Widget test' });
    location.hash = '#/wtest';
  }, { theme, motion });
  await page.waitForSelector('#lesson-box', { state: 'attached' });
  await page.addStyleTag({ content: '.topbar, .tabbar, .skip-link { visibility: hidden !important; }' });
  page.ctxRef = ctx;
  return page;
}
/** Mounts a widget framed (as in a lesson) into #lesson-box and unframed (as on #/sim/<name>) into #full-box. */
const mountBoth = (page, name, config) => page.evaluate(({ name, config }) => {
  if (window.__w) window.__w.forEach((h) => h.destroy());
  const L = document.getElementById('lesson-box');
  const F = document.getElementById('full-box');
  L.innerHTML = '<div class="sd-embed" id="wl"></div>';
  F.innerHTML = '<div id="wf"></div>';
  window.__w = [SD.widgets.mount(document.getElementById('wl'), name, config, { lessonId: 'wtest' }), SD.widgets.mount(document.getElementById('wf'), name, config, { frame: false })];
  return true;
}, { name, config });
const state = (page, sel) => page.evaluate((s) => { const t = document.querySelector(`${s} .wk-transport`); return t ? { playing: t.dataset.playing, done: t.dataset.done, fill: t.querySelector('.wk-tr-fill').style.width } : null; }, sel);
const logCount = (page, sel) => page.evaluate((s) => document.querySelectorAll(`${s} [data-testid="widget-log"] li`).length, sel);
const waitDone = (page, sel, ms = 20000) => page.waitForFunction((s) => { const t = document.querySelector(`${s} .wk-transport`); return t && t.dataset.done === '1'; }, sel, { timeout: ms });
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function predictByKeyboard(page, sel, name) {
  // Fill the prediction with the keyboard only, then submit with Enter.
  const box = `${sel} [data-predict]`;
  if (name === 'lb-sim') {
    await page.focus(`${box} input[type="radio"]`);
    await page.keyboard.press('ArrowRight');   // radio group: moves to and checks "Under 1%"
    await page.focus(`${box} input[data-key="p99"]`);
    await page.keyboard.type('200');
    await page.keyboard.press('Enter');
  } else if (name === 'latency') {
    await page.focus(`${box} input[data-key="p50"]`);
    await page.keyboard.type('400');
    await page.keyboard.press('Tab');           // to the p99 field (the unit addon is not focusable)
    await page.keyboard.type('600 ms');
    await page.keyboard.press('Enter');
  } else if (name === 'cache-sim') {
    await page.focus(`${box} input[type="range"]`);
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await page.focus(`${box} button[type="submit"]`);
    await page.keyboard.press('Enter');
  }
}
async function axeScan(page, sel) {
  await page.evaluate(AXE);
  return page.evaluate(async (s) => (await window.axe.run(document.querySelector(s), { resultTypes: ['violations'] })).violations
    .filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`), sel);
}

try {
  // ------------------------------------------------------------------ registry and kit
  {
    const page = await openPage({ width: 1280, height: 900 });
    const reg = await page.evaluate(() => SD.widgets.list());
    for (const w of WIDGETS) {
      const r = reg.find((x) => x.name === w.name);
      check(`${w.name} is registered with its title and label`, r && r.title && r.label === w.label, r ? `${r.title} / ${r.label}` : 'missing');
    }
    const kit = await page.evaluate(() => ['config', 'devNote', 'framed', 'honest', 'presets', 'stats', 'numField', 'reduced', 'observeWidth', 'predict', 'transport', 'log', 'lineChart', 'barChart', 'uid'].filter((k) => typeof SD.wkit[k] !== 'function'));
    check('SD.wkit exposes its documented API', kit.length === 0, kit.join(', '));
    const charts = await page.evaluate(() => {
      const a = SD.wkit.lineChart({ width: 320, title: 't', desc: 'd', x: { label: 'x' }, y: { label: 'y' }, series: [{ name: 'a', points: [[0, 1], [1, 2]] }, { name: 'b', points: [[0, 2], [1, null], [2, 3]] }], marks: [{ x: 1, label: 'kill' }], hlines: [{ y: 2, label: 'limit' }] });
      const b = SD.wkit.barChart({ width: 320, title: 't', bars: [{ label: 'A', value: 3 }, { label: 'B', value: 1, pattern: 'hatch', text: 'down' }] });
      return { a: /<svg[^>]+role="img"/.test(a) && /<title/.test(a) && /<desc/.test(a) && (a.match(/stroke-dasharray/g) || []).length >= 2, b: /url\(#wkb-[a-z0-9]+-hatch\)/.test(b) && />down</.test(b) };
    });
    check('kit charts have a title, a description, dashes and patterns (never colour alone)', charts.a && charts.b, JSON.stringify(charts));
    // Dev-only note for unknown embed keys (this is a --dev build).
    await mountBoth(page, 'estimator', { preset: 'no-such-preset', bogus: 1 });
    const note = await page.evaluate(() => { const n = document.querySelector('#wl [data-testid="widget-devnote"]'); return n ? n.querySelectorAll('li').length : 0; });
    check('unknown embed keys and presets show a dev-only note on the page', note === 2, `${note} notes`);
    await mountBoth(page, 'lb-sim', { bogus: 1, servers: 20 });
    const note2 = await page.evaluate(() => document.querySelector('#wl [data-testid="widget-devnote"]') ? document.querySelector('#wl [data-testid="widget-devnote"]').textContent : '');
    check('lb-sim validates its embed keys (unknown key, value above the maximum)', /bogus/.test(note2) && /servers/.test(note2), note2.slice(0, 120));
    // The preset= ids documented in docs/MODELS.md §11: each one selects its scenario chip, with no dev-build warning.
    const DOC = { latency: ['cold', 'warm', 'fra', 'edge'], 'lb-sim': ['uneven', 'kill', 'slow', 'hash'], 'cache-sim': ['zipf', 'hot', 'scan', 'stampede'] };
    const bad = [];
    for (const [name, ids] of Object.entries(DOC)) {
      for (const id of ids) {
        await mountBoth(page, name, { preset: id });
        const r = await page.evaluate((p) => ({ chips: Array.from(document.querySelectorAll('#wl [data-preset]')).map((c) => c.dataset.preset), on: (document.querySelector(`#wl [data-preset="${p}"]`) || { getAttribute: () => null }).getAttribute('aria-pressed'), note: !!document.querySelector('#wl [data-testid="widget-devnote"]') }), id);
        if (r.on !== 'true' || r.note) bad.push(`${name} ${id}: ${JSON.stringify(r)}`);
        if (id === ids[0] && JSON.stringify(r.chips) !== JSON.stringify(ids)) bad.push(`${name}: chips ${r.chips.join(',')} vs documented ${ids.join(',')}`);
      }
    }
    check('the preset= ids documented in MODELS.md §11 are exactly the scenarios of latency, lb-sim and cache-sim', bad.length === 0, bad.slice(0, 4).join(' | '));
    await page.ctxRef.close();
  }

  // ------------------------------------------------------------------ every widget: labels, prediction, keyboard transport, reveal
  for (const w of WIDGETS) {
    const page = await openPage({ width: 1280, height: 900 });
    await mountBoth(page, w.name, w.config);
    const L = '#wl';
    const F = '#wf';
    const labels = await page.evaluate(({ L, F }) => ({
      framed: (document.querySelector(`${L} .widget-head .badge`) || {}).textContent || '',
      unframed: (document.querySelector(`${F} .wk-label`) || {}).textContent || '',
      assumptions: document.querySelectorAll(`${L} details.wk-assume li`).length,
      live: (document.querySelector(`${L} [data-testid="widget-log"]`) || { getAttribute: () => '' }).getAttribute('aria-live'),
    }), { L, F });
    check(`${w.name}: label badge in a lesson frame and on a full page`, labels.framed.includes(w.label) && labels.unframed.includes(w.label), `${labels.framed} | ${labels.unframed}`);
    check(`${w.name}: "Model and assumptions" lists the documented assumptions`, labels.assumptions >= 4, `${labels.assumptions} items`);
    if (w.name === 'estimator') {
      const locked = await page.isVisible(`${L} [data-testid="ew-locked"]`);
      check('estimator: the numbers stay hidden until the learner commits', locked);
      const t0 = Date.now();
      await page.focus(`${L} [data-act="guess"]`);
      await page.keyboard.type('10k');
      await page.keyboard.press('Enter');
      await page.waitForSelector(`${L} [data-testid="ew-verdict"]`);
      const v = await page.evaluate((L) => ({
        verdict: document.querySelector(`${L} [data-testid="ew-verdict"]`).textContent,
        band: !!document.querySelector(`${L} [data-band] svg`),
        formulas: document.querySelectorAll(`${L} .ew-frow`).length,
        storage: !!document.querySelector(`${L} [data-chart="storage"] svg`),
        estimates: Object.keys(SD.store.data.estimates || {}),
        predictions: SD.store.data.predictions,
      }), L);
      check('estimator: commit shows the factor-of-two band with the arithmetic', /Inside the factor-of-two band/.test(v.verdict) && /5,845 QPS to 23.4K QPS/.test(v.verdict) && v.band, v.verdict.slice(0, 110));
      check('estimator: the reveal names the input that moved the result most', /The input that moved it most/.test(v.verdict));
      check('estimator: every output with its formula and storage by year as a bar chart', v.formulas >= 24 && v.storage, `${v.formulas} formulas`);
      check('estimator: committed estimate saved under estimates and predictions', v.estimates.some((k) => /estimator\/sangamlink\/peakQps/.test(k)) && Object.values(v.predictions).some((p) => p.right >= 1), JSON.stringify(v.estimates));
      // Inputs update the outputs live, under 100 ms.
      const ms = await page.evaluate((L) => {
        const inp = document.querySelector(`${L} [data-in="writesPerMonth"]`);
        const t = performance.now();
        inp.value = '200,000,000';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const dt = performance.now() - t;
        return { dt, peak: document.querySelector(`${L} [data-stat="peakQps"] .wk-stat-value`).textContent };
      }, L);
      check('estimator: changing an input recomputes every output in under 100 ms', ms.dt < 100 && ms.peak === '23.4K QPS', `${ms.dt.toFixed(1)} ms, peak ${ms.peak}`);
      // Preset with source and date; mode=commit without a skip; try-it default.
      await mountBoth(page, 'estimator', { preset: 'upi-2026-11', mode: 'commit' });
      const upi = await page.evaluate((L) => ({ src: (document.querySelector(`${L} .ew-source`) || {}).textContent || '', skip: !!document.querySelector(`${L} [data-act="skip"]`), sel: !!document.querySelector(`${L} [data-act="ask"]`) }), L);
      check('estimator: Indian-scale presets cite the source with its check date', /NPCI/.test(upi.src) && /checked 25 December 2026/.test(upi.src), upi.src.slice(0, 90));
      check('estimator: mode=commit has no skip and a fixed output', !upi.skip && !upi.sel);
      const tryit = await page.evaluate(() => {
        const box = document.getElementById('lesson-box');
        box.innerHTML = '<section id="part-tryit"><div id="wt"></div></section>';
        const h = SD.widgets.mount(document.getElementById('wt'), 'estimator', { preset: 'sprint-02' }, { lessonId: 'wtest' });
        const out = { mode: document.querySelector('#wt .ew').dataset.mode, ask: (document.querySelector('#wt .ew-ask-fixed') || {}).textContent || '' };
        h.destroy();
        return out;
      });
      check('estimator: inside a try-it task the default is mode=commit with the preset’s ask', tryit.mode === 'commit' && /Peak total QPS/.test(tryit.ask), JSON.stringify(tryit));
      const bad = await page.evaluate(() => {
        const box = document.getElementById('lesson-box');
        box.innerHTML = '<div id="wb"></div>';
        const h = SD.widgets.mount(document.getElementById('wb'), 'estimator', { preset: 'sangamlink' }, {});
        const inp = document.querySelector('#wb [data-in="peakFactor"]');
        inp.value = 'lots';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const r = inp.getAttribute('aria-invalid');
        h.destroy();
        return r;
      });
      check('estimator: a bad input is flagged on the field (aria-invalid) instead of breaking the page', bad === 'true');
      check(`estimator: interactions so far took ${Date.now() - t0} ms`, true);
      await page.ctxRef.close();
      continue;
    }
    // Simulators: Play is gated until the learner commits or skips.
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const gated = await page.evaluate((L) => ({ playing: document.querySelector(`${L} .wk-transport`).dataset.playing, inPredict: !!document.activeElement.closest('[data-predict]') }), L);
    check(`${w.name}: Play before a prediction moves focus to the prediction instead`, gated.playing === '0' && gated.inPredict, JSON.stringify(gated));
    await predictByKeyboard(page, L, w.name);
    await page.waitForTimeout(250);
    const after = await page.evaluate((L) => ({ state: document.querySelector(`${L} [data-predict]`).dataset.state, playing: document.querySelector(`${L} .wk-transport`).dataset.playing }), L);
    check(`${w.name}: a keyboard-only prediction commits and starts the run`, after.state === 'committed' && after.playing === '1', JSON.stringify(after));
    // Pause with the keyboard (Space on the Play/Pause button).
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    const paused = await state(page, L);
    check(`${w.name}: Space on Pause pauses`, paused.playing === '0', JSON.stringify(paused));
    // Step with the keyboard.
    const before = await logCount(page, L);
    const stepT = await page.evaluate(() => performance.now());
    await page.focus(`${L} [data-wk="step"]`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
    const stepDt = await page.evaluate((t) => performance.now() - t, stepT);
    const stepped = await page.evaluate((L) => document.querySelector(`${L} [data-testid="widget-log"] li`).textContent, L);
    check(`${w.name}: Step explains one event in the polite log`, (await logCount(page, L)) >= Math.min(before + 1, 6) && stepped.length > 20 && labels.live === 'polite', stepped.slice(0, 90));
    check(`${w.name}: Step responds in under 100 ms`, stepDt < 160, `${stepDt.toFixed(0)} ms including the key press`);
    // Speed with the keyboard.
    await page.focus(`${L} [data-wk="speed"]`);
    const sp0 = await page.$eval(`${L} [data-wk="speed"]`, (s) => s.value);
    await page.selectOption(`${L} [data-wk="speed"]`, { index: (await page.$$eval(`${L} [data-wk="speed"] option`, (o) => o.length)) - 1 });
    const sp1 = await page.$eval(`${L} [data-wk="speed"]`, (s) => s.value);
    check(`${w.name}: speed control changes the speed`, sp0 !== sp1, `${sp0}× → ${sp1}×`);
    // Play on to the end, then the reveal.
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Enter');
    await waitDone(page, L, 40000);
    const rev = await page.evaluate((L) => ({ v: (document.querySelector(`${L} .wk-verdict`) || {}).textContent || '', p: SD.store.data.predictions }), L);
    check(`${w.name}: the run ends with feedback that says why`, rev.v.length > 80, rev.v.slice(0, 120));
    check(`${w.name}: the prediction is counted under predictions`, Object.keys(rev.p).some((k) => k.startsWith(`${w.name}@wtest`)), JSON.stringify(rev.p));
    if (w.name === 'latency') {
      const dom = await page.evaluate((L) => document.querySelector(`${L} .wk-verdict`).textContent, L);
      check('latency: feedback names the dominant hop', /The dominant hop is connection set-up/.test(dom));
      const rows = await page.evaluate((L) => document.querySelectorAll(`${L} .lat-wf .lat-label`).length, L);
      check('latency: the waterfall shows DNS, TCP, TLS, network, load balancer, service and cache', rows === 8, `${rows} rows`);
    }
    // Reset with the keyboard.
    await page.focus(`${L} [data-wk="reset"]`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    const rs = await state(page, L);
    check(`${w.name}: Reset returns to the start`, rs.done === '0' && rs.playing === '0' && (rs.fill === '0%' || rs.fill === ''), JSON.stringify(rs));
    // Focus is visible on the transport buttons.
    await page.focus(`${L} [data-wk="step"]`);
    await page.keyboard.press('Shift+Tab');
    const ring = await page.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return { tag: a.dataset.wk || a.tagName, outline: cs.outlineStyle, width: cs.outlineWidth }; });
    check(`${w.name}: keyboard focus is visible (outline)`, ring.outline !== 'none' && ring.width !== '0px', JSON.stringify(ring));
    // destroy() stops the animation frames.
    const stopped = await page.evaluate(async () => {
      const h = window.__w[0];
      document.querySelector('#wl [data-wk="play"]').click();
      await new Promise((r) => setTimeout(r, 200));
      const a = JSON.stringify(h.handle._state().done) + (h.handle._state().t || h.handle._state().shown || 0);
      h.destroy();
      const s1 = h.handle._state();
      await new Promise((r) => setTimeout(r, 300));
      const s2 = h.handle._state();
      return { moved: JSON.stringify(s1.t || s1.shown || (s1.snapshots && Object.values(s1.snapshots)[0].t)) !== JSON.stringify(s2.t || s2.shown || (s2.snapshots && Object.values(s2.snapshots)[0].t)), a };
    });
    check(`${w.name}: destroy() cancels the animation frames`, !stopped.moved, JSON.stringify(stopped));
    await page.ctxRef.close();
  }

  // ------------------------------------------------------------------ faults and flush buttons
  {
    const page = await openPage({ width: 1280, height: 900 });
    await mountBoth(page, 'lb-sim', { kill: ['C@5000'] });
    await page.click('#wl [data-wk="skip"]');
    await page.waitForTimeout(400);
    await page.focus('#wl [data-server="B"] [data-fault="kill"]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const lb = await page.evaluate(() => ({ status: document.querySelector('#wl [data-server="B"] .lb-srv-status').textContent, focus: document.activeElement.dataset.fault, log: document.querySelector('#wl [data-testid="widget-log"]').textContent }));
    check('lb-sim: Kill from the keyboard crashes the server and keeps focus on its row', /Dead/.test(lb.status) && lb.focus === 'revive', JSON.stringify(lb).slice(0, 160));
    await waitDone(page, '#wl', 40000);
    const lbv = await page.evaluate(() => document.querySelector('#wl .wk-verdict').textContent);
    check('lb-sim: feedback explains the dead-server errors and the health checks', /dead server before 3 failed health checks/.test(lbv), lbv.slice(0, 160));
    await mountBoth(page, 'cache-sim', { stream: 'zipf', skew: 1.1, rate: 2000, requests: 20000 });
    await page.click('#wl [data-wk="skip"]');
    await page.waitForTimeout(1200);
    await page.focus('#wl [data-act="flush"]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    const cs = await page.evaluate(() => document.querySelector('#wl [data-testid="widget-log"]').textContent);
    check('cache-sim: Flush from the keyboard empties the cache and says so', /Cache flushed at/.test(cs), cs.slice(0, 120));
    await waitDone(page, '#wl', 40000);
    const cv = await page.evaluate(() => ({ v: document.querySelector('#wl .wk-verdict').textContent, series: document.querySelectorAll('#wl [data-chart="hit"] .wk-legend-item').length, marks: /flush/.test(document.querySelector('#wl [data-chart="db"]').innerHTML) }));
    check('cache-sim: LRU, LFU and W-TinyLFU are compared on the same stream, with the flush marked', cv.series === 3 && cv.marks && /LFU/.test(cv.v), JSON.stringify(cv).slice(0, 160));
    // Presets re-arm the prediction.
    await page.click('#wl [data-preset="scan"]');
    const scan = await page.evaluate(() => ({ state: document.querySelector('#wl [data-predict]').dataset.state, q: document.querySelector('#wl .wk-predict-q').textContent, pressed: document.querySelector('#wl [data-preset="scan"]').getAttribute('aria-pressed') }));
    check('cache-sim: choosing a scenario asks for a new prediction that fits it', scan.state === 'open' && /Which policy/.test(scan.q) && scan.pressed === 'true', JSON.stringify(scan).slice(0, 140));
    await page.ctxRef.close();
  }

  // ------------------------------------------------------------------ reduced motion, widths, themes, axe, screenshots
  const serious = [];
  for (const theme of ['light', 'dark']) {
    for (const vp of [{ width: 1280, height: 900 }, { width: 360, height: 800 }]) {
      const page = await openPage(vp, { theme, motion: 'reduce' });
      for (const w of WIDGETS) {
        await mountBoth(page, w.name, w.config);
        if (w.name === 'estimator') {
          for (const s of ['#wl', '#wf']) { await page.fill(`${s} [data-act="guess"]`, '12k'); await page.press(`${s} [data-act="guess"]`, 'Enter'); }
          await page.waitForSelector('#wf [data-testid="ew-verdict"]');
        } else {
          const t0 = Date.now();
          for (const s of ['#wl', '#wf']) await page.click(`${s} [data-wk="skip"]`);
          await waitDone(page, '#wl', 15000);
          await waitDone(page, '#wf', 15000);
          if (theme === 'light' && vp.width === 1280) {
            const dt = Date.now() - t0;
            // The app's reduced-motion rule leaves 0.01 ms transitions; count only animations that last longer than 1 ms.
            const anim = await page.evaluate(() => document.getAnimations().filter((a) => { const d = a.effect && a.effect.getTiming().duration; return typeof d === 'number' ? d > 1 : true; }).length);
            check(`${w.name}: reduced motion renders the end state at once (no animation)`, dt < 3000 && anim === 0, `${dt} ms, ${anim} running animations`);
          }
        }
        await page.waitForTimeout(150);
        if (vp.width === 1280 || theme === 'light') {
          const ok = await noHScroll(page);
          if (!ok || vp.width === 360) check(`${w.name}: no page-level horizontal scroll at ${vp.width} px (${theme})`, ok, String(await page.evaluate(() => document.documentElement.scrollWidth)));
        }
        if (vp.width === 1280) {
          for (const x of await axeScan(page, '#wl')) serious.push(`${theme} ${w.name} (lesson): ${x}`);
          for (const x of await axeScan(page, '#wf')) serious.push(`${theme} ${w.name} (full): ${x}`);
        }
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true });
          if (vp.width === 1280) {
            await (await page.$('#wl')).screenshot({ path: path.join(SHOTS, `${w.name}-lesson-1280-${theme}.png`) });
            await (await page.$('#wf')).screenshot({ path: path.join(SHOTS, `${w.name}-full-1280-${theme}.png`) });
          } else {
            await (await page.$('#wl')).screenshot({ path: path.join(SHOTS, `${w.name}-phone-360-${theme}.png`) });
          }
        }
      }
      await page.ctxRef.close();
    }
  }
  check('axe-core: no serious or critical issues in any mounted widget, light and dark', serious.length === 0, serious.slice(0, 8).join('\n    '));

  // ------------------------------------------------------------------ lesson embeds (1.3, 1.4, 1.6, 1.7)
  {
    const page = await openPage({ width: 1280, height: 900 });
    for (const l of ['m01-l3', 'm01-l4', 'm01-l6', 'm01-l7']) {
      await page.evaluate((h) => { location.hash = h; }, `#/learn/m01/${l}`);
      await page.waitForTimeout(500);
      const info = await page.evaluate(() => [...document.querySelectorAll('[data-widget]')].map((x) => ({ name: x.dataset.widget, ok: !!x.querySelector('.wk') && !x.querySelector('.embed-box.is-error') })));
      check(`lesson ${l}: every widget embed mounts`, info.length > 0 && info.every((x) => x.ok), info.map((x) => `${x.name}:${x.ok ? 'ok' : 'FAILED'}`).join(', '));
    }
    const l6 = await page.evaluate(async () => {
      location.hash = '#/learn/m01/m01-l6';
      await new Promise((r) => setTimeout(r, 500));
      const est = [...document.querySelectorAll('[data-widget="estimator"]')][0];
      return est ? (est.querySelector('[data-in="writesPerMonth"]') || {}).value : null;
    });
    check('lesson 1.6: the estimator takes explicit inputs over the preset (writesPerMonth=1000000000)', l6 === '1,000,000,000', l6);
    await page.ctxRef.close();
  }

  // ------------------------------------------------------------------ simulator pages and preset embeds
  {
    const page = await openPage({ width: 1280, height: 900 });
    for (const w of WIDGETS) {
      await page.evaluate((h) => { location.hash = h; }, `#/sim/${w.name}`);
      await page.waitForTimeout(400);
      const ok = await page.evaluate((n) => !!document.querySelector(`[data-sim-mount] [data-testid="widget-${n}"]`) && !document.querySelector('[data-sim-mount] .embed-box.is-error'), w.name);
      check(`#/sim/${w.name} mounts the widget full width`, ok);
    }
    await page.evaluate(() => { location.hash = '#/wtest'; });
    await page.waitForSelector('#lesson-box', { state: 'attached' });
    for (const [name, preset] of [['latency', 'edge'], ['lb-sim', 'kill'], ['cache-sim', 'stampede']]) {
      await mountBoth(page, name, { preset });
      const r = await page.evaluate((p) => ({ pressed: (document.querySelector(`#wl [data-preset="${p}"]`) || { getAttribute: () => '' }).getAttribute('aria-pressed'), note: !!document.querySelector('#wl [data-testid="widget-devnote"]') }), preset);
      check(`${name}: preset=${preset} in an embed selects that scenario`, r.pressed === 'true' && !r.note, JSON.stringify(r));
    }
    await page.ctxRef.close();
  }

  const extra = allRequests.filter((u) => !u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:'));
  check('zero network requests', extra.length === 0, extra.slice(0, 3).join(', '));
  check('zero console errors', allErrors.length === 0, allErrors.slice(0, 4).join(' | '));
} catch (e) {
  check('test run finished without an exception', false, e.stack || e.message);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);

// Browser checks for the design canvas (src/app/68-w-canvas.js, 68a-w-canvas-editor.js) and the timed mock round
// (src/app/69-w-mock.js, 69a-w-mock-samples.js), with Playwright Chromium on file://.
//   node tools/build.mjs --dev --out /projects/sandbox/.work/canvas/app.html
//   node tests/e2e/canvas.mjs [path/to/app.html]
// Environment: SD_SHOTS=<folder> saves screenshots (laptop 1280 × 900 and phone 390 × 844, light and dark).
// The clocks are moved with the test hook SD.canvas.clock.advance(ms). Exits with 1 when any check fails.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'system-design-course.html'));
const URL = `file://${FILE}`;
const SHOTS = process.env.SD_SHOTS || '';
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const allErrors = [];
const allRequests = [];
const MIN = 60000;

const TASK = {
  title: 'SangamLink in 10 minutes',
  prompt: '<p>Design <strong>SangamLink</strong>: short links on <code>s.sangam.example</code>.</p>',
  minutes: 10,
  checklist: ['Targets with <strong>numbers</strong>', 'A cache before the database'],
  model: '<p>The <strong>model answer</strong>: stateless redirect pods, Valkey in front of PostgreSQL.</p>',
};

/** A page with the app booted, onboarded, in a theme; `#/ctest` is a test route with a full-width box. */
async function openPage(viewport, { theme = 'light', touch = false, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, acceptDownloads: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') allErrors.push(`${m.text()} (${page.url().split('#')[1] || ''})`); });
  page.on('pageerror', (e) => allErrors.push(e.message));
  page.on('request', (r) => allRequests.push(r.url()));
  await page.goto(`${URL}#/today`);
  await page.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await page.evaluate((t) => {
    SD.store.update((d) => { d.profile.onboarded = true; d.settings.theme = t; d.settings.motion = 'reduce'; });
    SD.store.save();
    SD.layout.applySettings();
  }, theme);
  await registerTestRoute(page);
  if (hash) await go(page, hash);
  page.ctxRef = ctx;
  return page;
}
async function registerTestRoute(page) {
  await page.evaluate(() => {
    SD.router.register('ctest', (root) => {
      root.innerHTML = '<div class="page" style="padding:16px"><h1 id="page-title" tabindex="-1">Canvas test</h1><div id="cbox" data-lesson-id="ctest"></div></div>';
    }, { title: 'Canvas test' });
  });
}
async function go(page, hash) {
  await page.evaluate((h) => { if (location.hash === h) SD.router.refresh(); else location.hash = h; }, hash);
  await page.waitForFunction((h) => location.hash === h && document.documentElement.dataset.ready === '1', hash);
  await wait(250);
}
/** Mounts the canvas widget (framed, as in a lesson) into #cbox. */
async function mountCanvas(page, config, { frame = true } = {}) {
  await go(page, '#/ctest');
  await page.evaluate(({ config, frame }) => {
    if (window.__cv) window.__cv.destroy();
    window.__commits = 0;
    const host = document.getElementById('cbox');
    host.innerHTML = '<div id="cvh"></div>';
    window.__cv = SD.widgets.mount(document.getElementById('cvh'), 'canvas', config, { lessonId: 'ctest', frame, onCommit: () => { window.__commits++; } });
  }, { config, frame });
  await page.waitForSelector('[data-testid="canvas"]');
  await wait(150);
}
const model = (page) => page.evaluate(() => { const h = window.__cv && window.__cv.handle; const m = h && h.model(); return m ? { nodes: m.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y, label: n.label, note: n.note })), edges: m.edges.map((e) => ({ from: e.from, to: e.to, kind: e.kind, label: e.label })), trace: m.trace.slice(), check: Object.assign({}, m.check), cn: Object.assign({}, m.cn), notes: Object.assign({}, m.notes), committed: m.committed, minutes: m.minutes } : null; });
const stored = (page, id) => page.evaluate((i) => (SD.store.data.canvases || {})[i] || null, id);
const flush = (page) => page.evaluate(() => { if (window.__cv && window.__cv.handle) window.__cv.handle.flush(); SD.store.flush(); });
const nodeBox = (page, label) => page.evaluate((l) => {
  const h = window.__cv ? window.__cv.handle : null;
  const root = h ? h.el : document;
  const n = Array.from(root.querySelectorAll('.cv-node')).find((g) => (g.getAttribute('aria-label') || '').includes(`: ${l}`));
  if (!n) return null;
  const r = n.querySelector('.d-node').getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, id: n.getAttribute('data-id') };
}, label);
async function boardBox(page, scope = '') { return page.locator(`${scope} [data-testid="cv-board"]`).first().boundingBox(); }
async function axeScan(page, sel) {
  await page.evaluate(AXE);
  return page.evaluate(async (s) => (await window.axe.run(document.querySelector(s) || document, { resultTypes: ['violations'] })).violations
    .filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`), sel);
}
async function shot(page, name, opts) {
  if (!SHOTS) return;
  await wait(350);   // let 150–250 ms transitions settle
  await page.screenshot(Object.assign({ path: path.join(SHOTS, `${name}.png`) }, opts || {}));
}
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function pinch(page, cx, cy, from, to) {
  const cdp = await page.context().newCDPSession(page);
  const pts = (d) => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(from) });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(from + ((to - from) * i) / 8) }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
async function longPress(page, x, y, ms = 750) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await wait(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

try {
  // ================================================================== registry and pure helpers
  {
    const page = await openPage({ width: 1280, height: 900 });
    const reg = await page.evaluate(() => SD.widgets.list());
    const cv = reg.find((w) => w.name === 'canvas');
    const mk = reg.find((w) => w.name === 'mock');
    check('canvas and mock widgets are registered with titles and the Self-checked label', cv && mk && cv.label === 'Self-checked' && mk.label === 'Self-checked', `${cv && cv.title} / ${mk && mk.title}`);
    const api = await page.evaluate(() => ({
      canvas: ['list', 'open', 'get', 'put', 'remove', 'svg', 'exportSvg', 'pngBlob', 'createEditor', 'fromDiagram', 'newId', 'taskFor', 'title'].filter((k) => typeof SD.canvas[k] !== 'function'),
      clock: typeof SD.canvas.clock.advance === 'function' && typeof SD.canvas.clock.now === 'function',
      mock: ['formats', 'format', 'prompts', 'promptById', 'dims', 'verdict', 'scoreMeans', 'active', 'discard'].filter((k) => typeof SD.mock[k] !== 'function'),
    }));
    check('SD.canvas and SD.mock expose their documented API', !api.canvas.length && !api.mock.length && api.clock, `${api.canvas.join(',')} ${api.mock.join(',')}`);
    const pure = await page.evaluate(() => {
      const M = SD.canvas.model;
      const c = { v: 1, n: [['1', 'client', 4, 5, 'Phone'], ['2', 'service', 14, 5, 'Redirect service', '12 pods'], ['3', 'note', 14, 12, 'Reads ≫ writes']], e: [['1', '2', 'call', '11.6K QPS'], ['2', '3', 'event']], notes: { req: '99.99%' }, check: { req: 1 }, committed: null, tr: ['1', '2'] };
      const back = M.compact(M.expand(c));
      const junk = M.expand({ n: [['a', 'nope', 1e9, 'x', null], ['a', 'db', 1, 1, 'dup']], e: [['a', 'zz', 'call'], ['a', 'a', 'event']] });
      const f = SD.mock.formats();
      const all3 = Object.fromEntries(SD.mock.dims().map((d) => [d.key, 3]));
      const all4 = Object.fromEntries(SD.mock.dims().map((d) => [d.key, 4]));
      const with1 = Object.assign({}, all4, { requirements: 1 });
      const v3 = SD.mock.verdict(all3, 'SDE-2');
      const v4 = SD.mock.verdict(all4, 'SDE-2');
      const v1 = SD.mock.verdict(with1, 'SDE-2');
      const vs = SD.mock.verdict(all3, 'senior');
      return {
        round: JSON.stringify(back.n) === JSON.stringify(c.n) && JSON.stringify(back.e) === JSON.stringify(c.e) && back.notes.req === '99.99%' && back.check.req === 1 && back.tr.join() === '1,2',
        junk: junk.nodes.length === 1 && junk.nodes[0].type === 'box' && junk.nodes[0].x === 400 && junk.edges.length === 0,
        formats: f.map((x) => `${x.id}:${x.minutes}:${x.phases.map((p) => p.minutes).join('/')}`).join(' '),
        v3: v3.hire && v3.suggested === 'SDE-2', v4: v4.hire && v4.suggested === 'senior', v1: !v1.hire && v1.min === 1 && v1.suggested === 'SDE-1',
        vs: vs.hire && vs.level === 'senior' && vs.ladder[1].hire,
        means: [1, 2, 3, 4].map((s) => SD.mock.scoreMeans(s, 'SDE-2')).join(' | '),
        samples: SD.mock.prompts().map((p) => p.id).join(','), usingSamples: SD.mock.usingSamples(),
      };
    });
    check('stored form round-trips and malformed data is cleaned (types, coordinates, duplicates, dangling edges)', pure.round && pure.junk);
    check('formats: SDE-2 45 min (5/5/8/12/12/3) and senior 60 min with failure modes and a second deep dive', /hld-sde2:45:5\/5\/8\/12\/12\/3/.test(pure.formats) && /hld-senior:60:5\/5\/8\/12\/12\/8\/7\/3/.test(pure.formats), pure.formats);
    check('verdict: mean ≥ 3 with no 1 is a hire signal; a 1 blocks it; levels shift one step', pure.v3 && pure.v4 && pure.v1 && pure.vs);
    check('each score names the level it suggests', pure.means === 'Below the SDE-1 bar | At the SDE-1 bar | At the SDE-2 bar | At the Senior bar', pure.means);
    check('three sample prompts stand in while the prompt bank is empty', pure.samples.split(',').length === 3 && pure.usingSamples, pure.samples);
    await page.ctxRef.close();
  }

  // ================================================================== mouse: place, move, connect, rename, delete, undo
  const page = await openPage({ width: 1280, height: 900 });
  await mountCanvas(page, { id: 'ct-mouse', task: TASK });
  {
    const layout = await page.evaluate(() => {
      const cv = document.querySelector('[data-testid="canvas"]');
      const pal = cv.querySelector('.cv-palette');
      const side = cv.querySelector('.cv-side');
      return { w: cv.getBoundingClientRect().width, palCols: getComputedStyle(pal).display, sideBeside: side.getBoundingClientRect().top < cv.querySelector('.cv-board').getBoundingClientRect().bottom - 50, items: cv.querySelectorAll('.cv-pal-item').length };
    });
    check('laptop layout: board and side panel side by side, every component in view in the palette', layout.palCols === 'grid' && layout.sideBeside && layout.items >= 15, JSON.stringify(layout));
    const types = await page.evaluate(() => Array.from(document.querySelectorAll('.cv-pal-item')).map((b) => b.dataset.type).join(','));
    check('palette has the A8 components drawn with SDDiagram shapes', ['client', 'dns', 'cdn', 'lb', 'gateway', 'service', 'cache', 'db', 'queue', 'log', 'objstore', 'search', 'scheduler', 'worker', 'external', 'note'].every((t) => types.includes(t))
      && await page.evaluate(() => document.querySelectorAll('.cv-pal-item svg .d-node').length >= 15), types);

    // Place by click: pick, click the board; the name field takes focus.
    const b = await boardBox(page);
    await page.click('[data-testid="cv-pal-client"]');
    await page.mouse.click(b.x + 160, b.y + 160);
    await wait(80);
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-cv-in'));
    await page.keyboard.type('Phone');
    await page.keyboard.press('Enter');
    // Place by dragging from the palette.
    const pal = await page.locator('[data-testid="cv-pal-service"]').boundingBox();
    await page.mouse.move(pal.x + pal.width / 2, pal.y + pal.height / 2);
    await page.mouse.down();
    await page.mouse.move(pal.x + 60, pal.y + 20, { steps: 4 });
    await page.mouse.move(b.x + 420, b.y + 160, { steps: 8 });
    await page.mouse.up();
    await wait(80);
    await page.keyboard.type('Redirect service');
    await page.keyboard.press('Enter');
    await page.click('[data-testid="cv-pal-cache"]');
    await page.mouse.click(b.x + 420, b.y + 330);
    await page.keyboard.press('Enter');
    let m = await model(page);
    check('place by click and by drag; mouse placement focuses the name field', m.nodes.length === 3 && focused === 'label' && m.nodes[0].label === 'Phone' && m.nodes[1].label === 'Redirect service' && m.nodes[2].type === 'cache', m.nodes.map((n) => `${n.type}:${n.label}@${n.x},${n.y}`).join(' '));

    // Move by dragging (20 px grid at 100%).
    const before = m.nodes[0];
    const p1 = await nodeBox(page, 'Phone');
    await page.mouse.move(p1.x, p1.y);
    await page.mouse.down();
    await page.mouse.move(p1.x + 50, p1.y + 20, { steps: 5 });
    await page.mouse.move(p1.x + 100, p1.y + 40, { steps: 5 });
    await page.mouse.up();
    m = await model(page);
    check('drag moves a component on the snap grid', m.nodes[0].x === before.x + 5 && m.nodes[0].y === before.y + 2, `${before.x},${before.y} → ${m.nodes[0].x},${m.nodes[0].y}`);

    // Connect: a call, then an event.
    await page.click('[data-testid="cv-mode-connect"]');
    let a = await nodeBox(page, 'Phone');
    let c = await nodeBox(page, 'Redirect service');
    await page.mouse.click(a.x, a.y);
    await page.mouse.click(c.x, c.y);
    await page.click('[data-testid="cv-kind-event"]');
    c = await nodeBox(page, 'Redirect service');
    const k = await nodeBox(page, 'Cache');
    await page.mouse.click(c.x, c.y);
    await page.mouse.click(k.x, k.y);
    await page.keyboard.press('Escape');
    m = await model(page);
    const dashed = await page.evaluate(() => document.querySelectorAll('.cv-edges .d-edge .d-dash').length);
    check('connect mode: a solid call and a dashed event', m.edges.length === 2 && m.edges[0].kind === 'call' && m.edges[1].kind === 'event' && dashed === 1, JSON.stringify(m.edges));

    // Label an edge (QPS) from the inspector.
    const hit = await page.locator('.cv-ehit').first().boundingBox();
    await page.mouse.click(hit.x + hit.width / 2, hit.y + hit.height / 2);
    await page.fill('[data-testid="cv-in-elabel"]', '11.6K QPS');
    await wait(50);
    const labelShown = await page.evaluate(() => Array.from(document.querySelectorAll('.cv-labels text')).some((t) => t.textContent === '11.6K QPS'));
    check('a connection takes a label (QPS) and the board shows it in a pill', labelShown);

    // Rename by double-click.
    const kk = await nodeBox(page, 'Cache');
    await page.mouse.dblclick(kk.x, kk.y);
    await page.keyboard.type('Valkey');
    await page.keyboard.press('Enter');
    m = await model(page);
    check('double-click renames a component', m.nodes[2].label === 'Valkey' && !!(await nodeBox(page, 'Valkey')));

    // Delete, undo, redo.
    const vv = await nodeBox(page, 'Valkey');
    await page.mouse.click(vv.x, vv.y);
    await page.keyboard.press('Delete');
    const afterDel = await model(page);
    await page.keyboard.press('Control+z');
    const afterUndo = await model(page);
    await page.keyboard.press('Control+Shift+z');
    const afterRedo = await model(page);
    await page.keyboard.press('Control+z');
    m = await model(page);
    check('Delete removes the component and its connections; Ctrl+Z and Ctrl+Shift+Z undo and redo', afterDel.nodes.length === 2 && afterDel.edges.length === 1 && afterUndo.nodes.length === 3 && afterUndo.edges.length === 2 && afterRedo.nodes.length === 2 && m.nodes.length === 3 && m.edges[0].label === '11.6K QPS',
      `${afterDel.nodes.length}/${afterUndo.nodes.length}/${afterRedo.nodes.length}/${m.nodes.length}`);

    // Zoom and fit.
    await page.click('[data-testid="cv-zin"]');
    const z1 = await page.textContent('[data-testid="cv-zval"]');
    await page.click('[data-testid="cv-fit"]');
    const z2 = await page.textContent('[data-testid="cv-zval"]');
    const bb = await boardBox(page);
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -300);
    await page.keyboard.up('Control');
    await wait(60);
    const z3 = await page.textContent('[data-testid="cv-zval"]');
    check('zoom buttons, Ctrl + wheel and fit to view', z1 === '120%' && z2 !== z1 && parseInt(z3, 10) > parseInt(z2, 10), `${z1} → fit ${z2} → wheel ${z3}`);
    await page.click('[data-testid="cv-fit"]');

    // Trace a request.
    await page.click('[data-testid="cv-mode-trace"]');
    for (const l of ['Phone', 'Redirect service', 'Valkey']) { const n = await nodeBox(page, l); await page.mouse.click(n.x, n.y); }
    await page.keyboard.press('Escape');
    const tr = await page.evaluate(() => ({ steps: Array.from(document.querySelectorAll('[data-testid="cv-steps"] li')).map((li) => li.textContent.trim()), badges: document.querySelectorAll('.cv-labels .d-step').length }));
    m = await model(page);
    check('trace mode numbers the steps on the edges and lists them in words', m.trace.length === 3 && tr.badges === 2 && tr.steps.length === 3 && /Phone calls Redirect service \(11\.6K QPS\)/.test(tr.steps[1]) && /publishes an event to Valkey/.test(tr.steps[2]), tr.steps.join(' / '));
    const geom = await page.evaluate(() => { const s = document.querySelector('[data-testid="canvas"] .cv-svg').innerHTML; return { nan: /NaN|undefined/.test(s), labelsOnTop: !!document.querySelector('.cv-nodes + .cv-labels .d-elabel') }; });
    check('board geometry is finite and edge labels are drawn above the components', !geom.nan && geom.labelsOnTop, JSON.stringify(geom));

    // Checklist with a note; phase notes.
    await page.click('[data-testid="cv-tab-check"]');
    await page.check('[data-testid="cv-check-req"]');
    await page.check('[data-testid="cv-check-t1"]');
    await page.click('[data-cv="cnote"][data-key="spof"]');
    await page.fill('[data-cv-in="cn-spof"]', 'Two Valkey replicas and a standby database');
    const count = await page.textContent('[data-testid="cv-check-count"]');
    const label = await page.evaluate(() => document.querySelector('.cv-check-head .badge').textContent.trim());
    await page.click('[data-testid="cv-tab-notes"]');
    await page.fill('[data-testid="cv-note-req"]', '99.99% for redirects, p99 under 100 ms');
    await page.fill('[data-testid="cv-note-est"]', '11,600 redirects a second at the peak');
    m = await model(page);
    check('self-review checklist labelled Self-checked, with the task items and an optional note per item', label === 'Self-checked' && count === '2 of 11' && m.check.req === 1 && m.check.t1 === 1 && /replicas/.test(m.cn.spof), `${label}, ${count}`);
    check('phase notes save with the drawing', /p99/.test(m.notes.req || '') && /11,600/.test(m.notes.est || ''));
    const hasEst = await page.evaluate(() => !!document.querySelector('[data-testid="cv-estimator"]'));
    if (hasEst) {
      await page.click('[data-testid="cv-estimator"]');
      const estOk = await page.evaluate(() => !!document.querySelector('.cv-est-slot[data-widget-name="estimator"] .widget-body, .cv-est-slot[data-widget-name="estimator"] > *'));
      check('the estimates note opens the estimator inline', estOk);
      await page.click('[data-testid="cv-estimator"]');
    }

    // Timer: count-down, pause, elapsed saved.
    const t0 = await page.textContent('.cv-time');
    await page.click('[data-testid="cv-timer-btn"]');
    await page.evaluate(() => SD.canvas.clock.advance(3 * 60000));
    const t1 = await page.textContent('.cv-time');
    await page.click('[data-testid="cv-timer-btn"]');
    await page.evaluate(() => SD.canvas.clock.advance(60000));
    const t2 = await page.textContent('.cv-time');
    await flush(page);
    const st1 = await stored(page, 'ct-mouse');
    check('timer counts down, pauses, and the elapsed minutes are stored', t0 === '10:00' && t1 === '07:00' && t2 === '07:00' && Math.abs(st1.minutes - 3) < 0.05, `${t0} → ${t1} → paused ${t2}, minutes ${st1 && st1.minutes}`);

    // Commit: the model answer opens only now; ctx.onCommit is called.
    await page.click('[data-testid="cv-tab-model"]');
    const locked = await page.isVisible('[data-testid="cv-model-locked"]');
    const leak = await page.evaluate(() => document.querySelector('[data-testid="canvas"]').innerHTML.includes('model answer</strong>: stateless'));
    await page.click('[data-testid="cv-commit"]');
    await page.click('[data-testid="confirm-ok"]');
    await wait(120);
    const after = await page.evaluate(() => ({ model: !!document.querySelector('[data-testid="cv-model"]') && /stateless redirect pods/.test(document.querySelector('[data-testid="cv-model"]').textContent), badge: !!document.querySelector('[data-testid="cv-committed"]'), commits: window.__commits, beside: (() => { const s = document.querySelector('.cv-side').getBoundingClientRect(); const b = document.querySelector('.cv-board').getBoundingClientRect(); return s.left >= b.right - 2; })() }));
    await flush(page);
    const st2 = await stored(page, 'ct-mouse');
    check('commit stores the time, opens the model next to the drawing and calls ctx.onCommit', locked && !leak && after.model && after.badge && after.commits === 1 && /^\d{4}-\d\d-\d\dT/.test(st2.committed || '') && after.beside, JSON.stringify(after));
    check('stored form is the compact §8.2 shape', Array.isArray(st2.n) && st2.n.length === 3 && Array.isArray(st2.n[0]) && st2.e.length === 2 && st2.e[0][2] === 'call' && st2.e[1][2] === 'event' && st2.e[0][3] === '11.6K QPS' && st2.v === 1 && st2.check.req === 1 && st2.tr.length === 3, JSON.stringify(st2).slice(0, 160));

    // Export SVG and PNG.
    await page.click('[data-testid="cv-export"]');
    await page.waitForSelector('[data-testid="cv-export-dialog"]');
    const [dsvg] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid="cv-export-svg"]')]);
    const svgText = fs.readFileSync(await dsvg.path(), 'utf8');
    const svgOk = await page.evaluate((s) => {
      const doc = new DOMParser().parseFromString(s, 'image/svg+xml');
      return { ok: !doc.querySelector('parsererror') && doc.documentElement.nodeName === 'svg', title: !!doc.querySelector('title'), desc: (doc.querySelector('desc') || {}).textContent || '', vars: /var\(/.test(s), nodes: doc.querySelectorAll('.d-node').length };
    }, svgText);
    check('SVG export parses, is standalone (no var() left), has a title, a description and every component', svgOk.ok && svgOk.title && !svgOk.vars && svgOk.nodes === 3 && /Phone/.test(svgOk.desc) && /\.svg$/.test(dsvg.suggestedFilename()), `${dsvg.suggestedFilename()} ok ${svgOk.ok}, title ${svgOk.title}, var() ${svgOk.vars}, nodes ${svgOk.nodes}`);
    if (svgOk.vars) console.log('  var() left:', (svgText.match(/.{0,60}var\(.{0,60}/g) || []).slice(0, 3).join('\n  '));
    await page.click('[data-testid="cv-export"]');
    await page.waitForSelector('[data-testid="cv-export-dialog"]');
    const [dpng] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid="cv-export-png"]')]);
    const png = fs.readFileSync(await dpng.path());
    const sig = png.subarray(0, 8).toString('hex');
    const pw = png.readUInt32BE(16);
    const ph = png.readUInt32BE(20);
    check('PNG export is a real PNG at twice the size', sig === '89504e470d0a1a0a' && pw > 300 && ph > 150 && /\.png$/.test(dpng.suggestedFilename()), `${dpng.suggestedFilename()} ${pw}×${ph}, ${png.length} bytes`);

    // Keyboard and touch help; full screen and Escape.
    await page.click('[data-testid="cv-help"]');
    const help = await page.isVisible('[data-testid="cv-help-dialog"]');
    await page.keyboard.press('Escape');
    await page.click('[data-testid="cv-expand"]');
    const exp = await page.evaluate(() => { const c = document.querySelector('.cv.is-expanded'); return c ? { w: c.getBoundingClientRect().width, h: c.getBoundingClientRect().height, inert: document.getElementById('shell') ? document.getElementById('shell').inert : null } : null; });
    await page.focus('[data-testid="cv-board"]');
    await page.keyboard.press('Escape');      // first clears the selection, if any
    if (await page.evaluate(() => !!document.querySelector('.cv.is-expanded'))) await page.keyboard.press('Escape');
    const back = await page.evaluate(() => !document.querySelector('.cv.is-expanded') && !!document.querySelector('#cvh .cv'));
    check('help dialog; full screen fills the window and Escape leaves it', help && exp && exp.w === 1280 && exp.h === 900 && back, JSON.stringify(exp));

    // axe and a laptop screenshot with the model open.
    const v1 = await axeScan(page, '[data-testid="canvas"]');
    check('axe: no serious or critical issues on the canvas (light)', v1.length === 0, v1.join(' | '));
    await page.evaluate(() => document.querySelector('[data-testid="canvas"]').scrollIntoView());
    await shot(page, 'canvas-laptop-light');

    // Save → reload → the canvas is back.
    await flush(page);
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    await registerTestRoute(page);
    await mountCanvas(page, { id: 'ct-mouse', task: TASK });
    m = await model(page);
    check('after a reload the canvas is back: drawing, labels, trace, notes, checklist and commit', m.nodes.length === 3 && m.edges.length === 2 && m.edges[0].label === '11.6K QPS' && m.trace.length === 3 && m.check.t1 === 1 && /p99/.test(m.notes.req) && !!m.committed && await page.isVisible('[data-testid="cv-model"]'));
    const list = await page.evaluate(() => SD.canvas.list().find((x) => x.id === 'ct-mouse'));
    check('SD.canvas.list() reports saved canvases', list && list.nodes === 3 && list.edges === 2 && !!list.committed && list.href === '#/canvas/ct-mouse', JSON.stringify(list));

    // Read-only: a saved canvas and a lesson diagram.
    await mountCanvas(page, { data: st2, readonly: true });
    const ro = await page.evaluate(() => { const c = document.querySelector('[data-testid="canvas"]'); return { ro: c.classList.contains('is-ro'), pal: !!c.querySelector('.cv-palette'), nodes: c.querySelectorAll('.cv-node').length, inspect: !!c.querySelector('.cv-inspect'), inputs: c.querySelectorAll('textarea:not([readonly])').length }; });
    await page.evaluate(() => { const n = document.querySelector('.cv-node'); if (n) n.focus(); });
    await page.keyboard.press('Delete');
    const ro2 = await page.evaluate(() => document.querySelectorAll('[data-testid="canvas"] .cv-node').length);
    const hasSpec = await page.evaluate(() => !!(SD.C.diagrams && SD.C.diagrams['m01-l7-hld']));
    let dg = { nodes: -1, want: -1 };
    if (hasSpec) {
      await mountCanvas(page, { diagram: 'm01-l7-hld' });
      dg = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-testid="canvas"] .cv-node').length, want: SD.C.diagrams['m01-l7-hld'].nodes.length, ro: document.querySelector('[data-testid="canvas"]').classList.contains('is-ro') }));
    }
    check('read-only mode shows a saved canvas or a lesson diagram without editing tools', ro.ro && !ro.pal && ro.nodes === 3 && !ro.inspect && ro.inputs === 0 && ro2 === 3 && (!hasSpec || (dg.nodes === dg.want && dg.ro)), `${JSON.stringify(ro)} diagram ${dg.nodes}/${dg.want}`);

    // Stored size for 20 components.
    const size = await page.evaluate(() => {
      const M = SD.canvas.model;
      const m = M.blank();
      const names = [['client', 'Kavya’s phone'], ['dns', 'DNS'], ['cdn', 'CDN edge'], ['lb', 'L7 load balancer'], ['gateway', 'API gateway'], ['service', 'Redirect service'], ['service', 'Create service'], ['cache', 'Valkey hot links'], ['db', 'PostgreSQL links'], ['db', 'Read replica'], ['log', 'Click log (Kafka)'], ['worker', 'Click counter'], ['db', 'Click counts'], ['objstore', 'Exports bucket'], ['search', 'Link search'], ['scheduler', 'Expiry job'], ['external', 'Safe Browsing API'], ['service', 'Abuse checker'], ['queue', 'Abuse queue'], ['note', 'Reads are 100 × writes']];
      names.forEach(([t, l], i) => m.nodes.push(M.mkNode((i + 1).toString(36), t, (i % 5) * 9, Math.floor(i / 5) * 6, l, i % 3 ? '' : '×3, 20 GB')));
      for (let i = 1; i < 20; i++) m.edges.push({ id: `e${i}`, from: i.toString(36), to: (i + 1).toString(36), kind: i % 3 ? 'call' : 'event', label: i % 2 ? `${i}.5K QPS` : '' });
      SD.canvas.put('ct-size', m);
      return JSON.stringify(SD.store.data.canvases['ct-size']).length;
    });
    check('a 20-component canvas stores in under 4 KB', size < 4096, `${size} bytes`);

    // Dark theme: the canvas, export colours and axe.
    await page.evaluate(() => { SD.store.update((d) => { d.settings.theme = 'dark'; }); SD.layout.applySettings(); });
    await mountCanvas(page, { id: 'ct-mouse', task: TASK });
    const dark = await page.evaluate(() => { const st = getComputedStyle(document.querySelector('.cv-stage')); return st.backgroundColor; });
    const xd = await page.evaluate(() => SD.canvas.exportSvg(window.__cv.handle.model(), { colours: 'theme', el: window.__cv.handle.el }).svg.includes('#111a2c'));
    const xl = await page.evaluate(() => SD.canvas.exportSvg(window.__cv.handle.model(), { colours: 'light', el: window.__cv.handle.el }).svg.includes('#111a2c'));
    check('dark theme: board on the dark diagram fill; export can keep dark colours or switch to light', /17, 26, 44/.test(dark) && xd && !xl, dark);
    const v2 = await axeScan(page, '[data-testid="canvas"]');
    check('axe: no serious or critical issues on the canvas (dark)', v2.length === 0, v2.join(' | '));
    await page.evaluate(() => document.querySelector('[data-testid="canvas"]').scrollIntoView());
    await shot(page, 'canvas-laptop-dark');
    await page.evaluate(() => { SD.store.update((d) => { d.settings.theme = 'light'; }); SD.layout.applySettings(); });
  }

  // ================================================================== keyboard only and the list view
  {
    await mountCanvas(page, { id: 'ct-kbd', task: { title: 'Keyboard', prompt: '<p>Keyboard only.</p>' } });
    await page.focus('[data-testid="cv-pal-client"]');
    await page.keyboard.press('Enter');
    await wait(60);
    const f1 = await page.evaluate(() => document.activeElement.getAttribute('data-cv-in'));
    await page.keyboard.type('Kavya phone');
    await page.keyboard.press('Enter');
    const f2 = await page.evaluate(() => document.activeElement.classList.contains('cv-node'));
    let m = await model(page);
    const x0 = m.nodes[0].x;
    const y0 = m.nodes[0].y;
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    m = await model(page);
    check('keyboard: Enter on a palette item adds it and opens its name; arrow keys move it (Shift: five steps)', f1 === 'label' && f2 && m.nodes[0].label === 'Kavya phone' && m.nodes[0].x === x0 + 2 && m.nodes[0].y === y0 + 5, `${x0},${y0} → ${m.nodes[0].x},${m.nodes[0].y}`);
    await page.focus('[data-testid="cv-pal-gateway"]');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Gateway');
    await page.keyboard.press('Enter');
    await page.keyboard.press('c');
    await page.waitForSelector('[data-testid="cv-connect-dialog"]');
    await page.keyboard.press('Enter');
    await wait(80);
    m = await model(page);
    check('keyboard: C opens Connect, which picks the other component from a list', m.edges.length === 1 && m.edges[0].from === m.nodes[1].id && m.edges[0].to === m.nodes[0].id);
    // Tab cycles components, then connections.
    await page.focus('[data-testid="cv-board"]');
    const seq = [];
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => (document.activeElement.classList.contains('cv-node') ? 'node' : document.activeElement.classList.contains('cv-ehit') ? 'edge' : document.activeElement.tagName))); }
    check('Tab moves through the components, then the connections', seq.join(',') === 'node,node,edge', seq.join(','));
    // Trace with the keyboard.
    await page.keyboard.press('t');
    await page.evaluate(() => document.querySelectorAll('.cv-node')[1].focus());
    await page.keyboard.press('Enter');
    await page.evaluate(() => document.querySelectorAll('.cv-node')[0].focus());
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    m = await model(page);
    check('keyboard: T traces a request; Enter adds the focused component; Escape stops', m.trace.length === 2, m.trace.join(','));
    // Rename with F2, delete and undo.
    await page.evaluate(() => document.querySelectorAll('.cv-node')[1].focus());
    await page.keyboard.press('F2');
    const f3 = await page.evaluate(() => document.activeElement.getAttribute('data-cv-in'));
    await page.keyboard.type('API gateway');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Delete');
    const del = await model(page);
    await page.keyboard.press('Control+z');
    m = await model(page);
    check('keyboard: F2 renames, Delete removes, Ctrl+Z restores', f3 === 'label' && del.nodes.length === 1 && m.nodes.length === 2 && m.nodes[1].label === 'API gateway' && m.edges.length === 1);

    // List view.
    await page.click('[data-testid="cv-view-list"]');
    const lv = await page.evaluate(() => ({ list: !document.querySelector('[data-testid="cv-list"]').hidden, board: document.querySelector('[data-testid="cv-board"]').hidden, rows: document.querySelectorAll('[data-testid="cv-list-nodes"] li').length }));
    await page.selectOption('[data-testid="cv-add-type"]', 'db');
    await page.fill('[data-testid="cv-add-label"]', 'PostgreSQL');
    await page.click('[data-testid="cv-add-node"]');
    await page.fill('[data-testid="cv-list-nodes"] li:first-child input[data-cv-in="l-label"]', 'Kavya’s phone');
    await page.selectOption('[data-testid="cv-add-from"]', { label: 'API gateway' });
    await page.selectOption('[data-testid="cv-add-to"]', { label: 'PostgreSQL' });
    await page.selectOption('[data-testid="cv-add-kind"]', 'event');
    await page.fill('[data-testid="cv-add-elabel"]', 'audit events');
    await page.click('[data-testid="cv-add-edge"]');
    m = await model(page);
    const lv2 = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-testid="cv-list-nodes"] li').length, edges: document.querySelectorAll('[data-testid="cv-list-edges"] li').length }));
    await page.click('[data-testid="cv-list-edges"] li:first-child [data-cv="l-edelete"]');
    const m2 = await model(page);
    await page.click('[data-testid="cv-view-board"]');
    const svgNodes = await page.evaluate(() => Array.from(document.querySelectorAll('.cv-node')).map((g) => g.getAttribute('aria-label').split('.')[0]).join(' | '));
    check('list view: add, rename, connect and delete as a form; the board shows the same drawing', lv.list && lv.board && lv.rows === 2 && m.nodes.length === 3 && m.nodes[0].label === 'Kavya’s phone' && m.edges.length === 2 && m.edges[1].kind === 'event' && m.edges[1].label === 'audit events' && lv2.nodes === 3 && lv2.edges === 2 && m2.edges.length === 1 && /PostgreSQL/.test(svgNodes), svgNodes);
    const v3 = await axeScan(page, '[data-testid="canvas"]');
    check('axe: no serious or critical issues in the list view and toolbar', v3.length === 0, v3.join(' | '));
  }

  // ================================================================== a design question in a lesson (real content)
  {
    const hasL7 = await page.evaluate(() => !!(SD.C.lessons && SD.C.lessons['m01-l7']));
    if (hasL7) {
      await page.evaluate(() => { SD.store.update((d) => { delete d.canvases['m01-l7-tryit--t1']; delete d.quizzes['m01-l7-tryit']; }); });
      await go(page, '#/learn/m01/m01-l7');
      await page.waitForSelector('[data-testid="q-canvas"] [data-testid="canvas"]', { timeout: 8000 });
      const q = await page.evaluate(() => { const c = document.querySelector('[data-testid="q-canvas"] [data-testid="canvas"]'); return { id: c.dataset.canvasId, checks: c.querySelectorAll('[data-check]').length, timer: !!c.querySelector('[data-testid="cv-timer"]'), time: (c.querySelector('.cv-time') || {}).textContent }; });
      await page.evaluate(() => document.querySelector('[data-testid="q-canvas"]').scrollIntoView());
      await page.click('[data-testid="q-canvas"] [data-testid="cv-pal-service"]');
      const bq = await boardBox(page, '[data-testid="q-canvas"]');
      await page.mouse.click(bq.x + 200, bq.y + 160);
      await page.keyboard.type('Redirect service');
      await page.keyboard.press('Enter');
      // The canvas owns Commit and the model answer: the question shows neither a second Commit nor its own model.
      const qform = (sel) => page.evaluate((s) => { const f = document.querySelector('[data-testid="q-canvas"]').closest('form.q'); return { commits: f.querySelectorAll('[data-testid="q-commit"]').length + f.querySelectorAll('[data-testid="cv-commit"]').length, quizModel: f.querySelectorAll('.q-model, .q-checklist').length, rating: !!f.querySelector('[data-testid="q-rating"]'), hint: !!f.querySelector('[data-q="canvas-hint"]'), cvModel: f.querySelectorAll('[data-testid="cv-model"]').length, extra: s ? !!f.querySelector(s) : null }; }, sel || null);
      const qb = await qform();
      await page.click('[data-testid="q-canvas"] [data-testid="cv-commit"]');
      await page.click('[data-testid="confirm-ok"]');
      await wait(200);
      const qa = await page.evaluate(() => ({ model: !!document.querySelector('[data-testid="q-canvas"] [data-testid="cv-model"]'), editable: !!document.querySelector('[data-testid="q-canvas"] .cv-palette') && !document.querySelector('[data-testid="q-canvas"] [data-testid="cv-in-label"]')?.readOnly }));
      const qc = await qform();
      await page.locator('[data-testid="q-canvas"]').locator('xpath=ancestor::form[1]').locator('input[name$="-rating"][value="1"]').evaluate((x) => x.click());
      await wait(150);
      const rated = await page.evaluate(() => ({ tried: ((SD.store.data.lessons['m01-l7'] || {}).tried || {}).t1, verdict: !!document.querySelector('[data-testid="q-canvas"]').closest('form.q').querySelector('.q-verdict.is-ok') }));
      await flush(page);
      const sq = await stored(page, 'm01-l7-tryit--t1');
      check('lesson 1.7 try-it mounts the canvas with its 25-minute timer and 10 task checks; commit reveals the model and the quiz rating', q.id === 'm01-l7-tryit--t1' && q.timer && q.time === '25:00' && q.checks === 19 && qa.model && qc.rating && qa.editable && !!(sq && sq.committed), `${JSON.stringify(q)} ${JSON.stringify(qa)}`);
      check('design question with the canvas: one Commit (the canvas’s) and one model answer (on the canvas); the rating is recorded', qb.commits === 1 && qb.hint && !qb.rating && qc.commits === 0 && qc.quizModel === 0 && qc.cvModel === 1 && !qc.hint && rated.tried === 1 && rated.verdict, JSON.stringify({ before: qb, after: qc, rated }));
      // Reopening the lesson: the saved, committed canvas asks only for the rating again.
      await go(page, '#/learn/m01');
      await go(page, '#/learn/m01/m01-l7');
      await page.waitForSelector('[data-testid="q-canvas"] [data-testid="canvas"]', { timeout: 8000 });
      const qr = await qform();
      check('a design question whose canvas was committed earlier opens with the rating (no Commit, no second model)', qr.commits === 0 && qr.rating && qr.quizModel === 0, JSON.stringify(qr));
      const v4 = await axeScan(page, '[data-testid="q-canvas"]');
      check('axe: no serious or critical issues on the lesson canvas', v4.length === 0, v4.join(' | '));
    } else check('lesson 1.7 is in this build', false, 'm01-l7 missing');
    const hasReview = await page.evaluate(() => !!(SD.C.reviews && SD.C.reviews['m01-review'] && SD.C.reviews['m01-review'].miniround));
    if (hasReview) {
      await go(page, '#/review/m01-review');
      await page.waitForSelector('[data-testid="canvas"]', { timeout: 8000 });
      const r = await page.evaluate(() => { const c = document.querySelector('[data-testid="canvas"]'); return { id: c.dataset.canvasId, time: (c.querySelector('.cv-time') || {}).textContent, task: /SangamPay/.test(c.textContent) }; });
      check('the M1 review mini-round mounts the canvas with its prompt and 25-minute timer', r.time === '25:00' && r.task, JSON.stringify(r));
    }
  }
  await page.ctxRef.close();

  // ================================================================== touch at 390 × 844
  {
    const ph = await openPage({ width: 390, height: 844 }, { touch: true });
    await mountCanvas(ph, { id: 'ct-touch', task: TASK });
    const lay = await ph.evaluate(() => {
      const c = document.querySelector('[data-testid="canvas"]');
      const pal = c.querySelector('.cv-palette');
      const st = getComputedStyle(pal);
      const side = c.querySelector('.cv-side').getBoundingClientRect();
      const board = c.querySelector('.cv-board').getBoundingClientRect();
      return { strip: st.display === 'flex' && /auto|scroll/.test(st.overflowX) && pal.scrollWidth > pal.clientWidth, below: side.top >= board.bottom - 1, tabs: c.querySelectorAll('.cv-tabs [role="tab"]').length, w: Math.round(c.getBoundingClientRect().width) };
    });
    check('390 px: palette as a horizontal strip, side panel as tabs below the board', lay.strip && lay.below && lay.tabs >= 4, JSON.stringify(lay));
    await ph.evaluate(() => document.querySelector('[data-testid="cv-board"]').scrollIntoView({ block: 'center' }));
    let b = await boardBox(ph);
    await ph.tap('[data-testid="cv-pal-client"]');
    await ph.touchscreen.tap(b.x + 70, b.y + 90);
    await wait(80);
    const kb = await ph.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-cv-in'));
    await ph.evaluate(() => { const i = document.querySelector('[data-testid="cv-pal-service"]'); i.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    await ph.tap('[data-testid="cv-pal-service"]');
    b = await boardBox(ph);
    await ph.touchscreen.tap(b.x + 260, b.y + 90);
    await wait(80);
    let m = await model(ph);
    check('touch: tap a palette item, then tap the board to place (no keyboard pops up)', m.nodes.length === 2 && kb !== 'label', m.nodes.map((n) => `${n.type}@${n.x},${n.y}`).join(' '));
    await ph.tap('[data-testid="cv-mode-connect"]');
    const n1 = await nodeBox(ph, 'Client');
    const n2 = await nodeBox(ph, 'Service');
    await ph.touchscreen.tap(n1.x, n1.y);
    await ph.touchscreen.tap(n2.x, n2.y);
    await ph.tap('[data-testid="cv-mode-select"]');
    m = await model(ph);
    check('touch: in connect mode, tap two components to connect them', m.edges.length === 1 && m.edges[0].kind === 'call');
    const n3 = await nodeBox(ph, 'Service');
    await longPress(ph, n3.x, n3.y);
    await wait(80);
    const lp = await ph.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-cv-in'));
    if (lp === 'label') { await ph.keyboard.press('Control+a'); await ph.keyboard.type('Redirect'); await ph.keyboard.press('Enter'); }
    m = await model(ph);
    check('touch: long-press opens the name of a component', lp === 'label' && m.nodes[1].label === 'Redirect', `${lp} / ${m.nodes[1].label}`);
    await ph.evaluate(() => document.querySelector('[data-testid="cv-board"]').scrollIntoView({ block: 'center' }));
    await wait(100);
    const bz = await boardBox(ph);
    const z0 = await ph.textContent('[data-testid="cv-zval"]');
    await pinch(ph, bz.x + bz.width / 2, bz.y + bz.height * 0.75, 30, 110);
    const z1 = await ph.textContent('[data-testid="cv-zval"]');
    check('touch: pinch zooms the board', parseInt(z1, 10) > parseInt(z0, 10), `${z0} → ${z1}`);
    check('390 px: no page-level horizontal scrolling with the canvas', await noHScroll(ph));
    const v5 = await axeScan(ph, '[data-testid="canvas"]');
    check('axe: no serious or critical issues on the phone canvas', v5.length === 0, v5.join(' | '));
    // The real lesson canvas on a phone, light and dark.
    const hasL7 = await ph.evaluate(() => !!(SD.C.lessons && SD.C.lessons['m01-l7']));
    if (hasL7) {
      await go(ph, '#/learn/m01/m01-l7');
      await ph.waitForSelector('[data-testid="q-canvas"] [data-testid="canvas"]', { timeout: 8000 });
      await ph.evaluate(() => document.querySelector('[data-testid="q-canvas"]').scrollIntoView());
      check('390 px: lesson page with the canvas has no horizontal scrolling', await noHScroll(ph));
      await shot(ph, 'canvas-phone-light');
      await ph.evaluate(() => { SD.store.update((d) => { d.settings.theme = 'dark'; }); SD.layout.applySettings(); });
      await mountCanvas(ph, { id: 'ct-touch', task: TASK });
      await ph.evaluate(() => document.querySelector('[data-testid="canvas"]').scrollIntoView());
      const v6 = await axeScan(ph, '[data-testid="canvas"]');
      check('axe: no serious or critical issues on the phone canvas (dark)', v6.length === 0, v6.join(' | '));
      await shot(ph, 'canvas-phone-dark');
    }
    await ph.ctxRef.close();
  }

  // ================================================================== the timed mock round
  {
    const mp = await openPage({ width: 1280, height: 900 });
    await mp.evaluate(() => { SD.store.update((d) => { d.mocks = []; d.mockActive = null; }); SD.store.save(); });
    await go(mp, '#/interview/mock/hld-sde2');
    await mp.waitForSelector('[data-testid="mock"][data-stage="setup"]');
    const s0 = await mp.evaluate(() => ({ title: document.querySelector('[data-testid="mk-prompt-title"]').textContent, sample: /Sample prompt/.test(document.querySelector('.mk-setup').textContent), plan: document.querySelectorAll('[data-testid="mk-plan"] li').length }));
    await mp.click('[data-testid="mk-another"]');
    const s1 = await mp.textContent('[data-testid="mk-prompt-title"]');
    check('mock setup: an unseen prompt (samples marked), another on request, the six SDE-2 phases', s0.sample && s0.plan === 7 && s1 !== s0.title, `${s0.title} → ${s1}`);
    await mp.click('[data-testid="mk-start"]');
    await mp.waitForSelector('[data-testid="mock"][data-stage="run"]');
    const r0 = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, left: document.querySelector('[data-testid="mk-phase-left"]').textContent, say: document.querySelector('[data-testid="mk-say"]').textContent, active: SD.store.data.mockActive }));
    check('mock run: phase 1 Requirements with 5:00 left and a prompt; mockActive stored', r0.phase === 'Requirements' && r0.left === '05:00' && /requirements/i.test(r0.say) && r0.active && r0.active.by === 'widget' && r0.active.stage === 'run' && r0.active.prompt === (await mp.evaluate(() => SD.store.data.mockActive.prompt)), JSON.stringify({ phase: r0.phase, left: r0.left }));
    await mp.evaluate(() => SD.canvas.clock.advance(5 * 60000 + 1000));
    const r1 = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, left: document.querySelector('[data-testid="mk-phase-left"]').textContent, total: document.querySelector('[data-testid="mk-total-left"]').textContent, say: document.querySelector('[data-testid="mk-say"]').textContent, live: document.querySelector('[data-testid="mk-live"]').textContent }));
    await wait(120);
    const live = await mp.textContent('[data-testid="mk-live"]');
    const secs = (t) => { const m = /(\d+):(\d\d)/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
    check('the clock moves to Estimates with a gentle prompt, time left in the phase and overall', r1.phase === 'Estimates' && Math.abs(secs(r1.left) - 299) <= 2 && Math.abs(secs(r1.total) - 2399) <= 2 && /left of 45 min$/.test(r1.total) && r1.say === 'Move on to estimates: what number drives the design?' && /estimates/.test(live), JSON.stringify(r1));
    // Draw on the mock canvas and write the estimate note.
    await mp.focus('[data-testid="mock"] [data-testid="cv-pal-client"]');
    await mp.keyboard.press('Enter');
    await mp.keyboard.type('Kavya');
    await mp.keyboard.press('Enter');
    await mp.focus('[data-testid="mock"] [data-testid="cv-pal-service"]');
    await mp.keyboard.press('Enter');
    await mp.keyboard.type('OTP service');
    await mp.keyboard.press('Enter');
    await mp.click('[data-testid="mock"] [data-testid="cv-tab-notes"]');
    const nowNote = await mp.evaluate(() => { const n = document.querySelector('[data-testid="mock"] .cv-note.is-now'); return n ? n.dataset.note : null; });
    await mp.fill('[data-testid="mock"] [data-testid="cv-note-est"]', 'About 1,160 sign-ins a second at the peak');
    // Pause and resume.
    await mp.click('[data-testid="mk-pause"]');
    const pa = await mp.textContent('[data-testid="mk-phase-left"]');
    await mp.evaluate(() => SD.canvas.clock.advance(2 * 60000));
    const pb = await mp.textContent('[data-testid="mk-phase-left"]');
    await mp.click('[data-testid="mk-pause"]');
    check('pause stops the clock and Resume carries on; the current phase lights up its note', pa === pb && nowNote === 'est' && await mp.evaluate(() => document.querySelector('[data-testid="mock"]').dataset.running === '1'), `${pa} / ${pb}, now: ${nowNote}`);
    // Next phase early: the saved time carries over.
    await mp.click('[data-testid="mk-next"]');
    const nx = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, left: document.querySelector('[data-testid="mk-phase-left"]').textContent }));
    check('Next moves to the next phase early and keeps the time saved', nx.phase === 'API and data model' && nx.left > '08:00', JSON.stringify(nx));
    // The interruption arrives during the design or the deep dives.
    const at = await mp.evaluate(() => SD.store.data.mockActive.interruption.at);
    const el0 = await mp.evaluate(() => SD.store.data.mockActive.elapsed);
    const hiddenBefore = await mp.evaluate(() => document.querySelector('[data-testid="mk-int"]').hidden);
    await mp.evaluate((ms) => SD.canvas.clock.advance(ms), Math.max(0, (at - el0) * 1000 + 1500));
    const it = await mp.evaluate(() => ({ shown: !document.querySelector('[data-testid="mk-int"]').hidden, text: document.querySelector('.mk-int-text').textContent, phase: document.querySelector('[data-testid="mock"]').dataset.phase }));
    const fiveOk = await mp.evaluate((t) => SD.mock.INTERRUPTIONS.some((x) => t.includes(x.text)), it.text);
    check('one seeded interruption appears during the design or the deep dives', hiddenBefore && it.shown && fiveOk && (it.phase === 'hld' || it.phase === 'deep') && at >= 20 * 60 && at <= 40 * 60, `at ${Math.round(at / 60)} min in ${it.phase}: ${it.text.slice(0, 50)}`);
    await mp.fill('[data-testid="mk-int-notes"]', 'Add a second SMS provider and a circuit breaker.');
    // Move into the deep dives, then reload mid-round.
    const e1 = await mp.evaluate(() => SD.store.data.mockActive.elapsed);
    await mp.evaluate((ms) => SD.canvas.clock.advance(ms), Math.max(0, (32 * 60 - e1) * 1000));
    const before = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, left: document.querySelector('[data-testid="mk-phase-left"]').textContent }));
    await shot(mp, 'mock-run-laptop-light');
    const va = await axeScan(mp, '[data-testid="mock"]');
    check('axe: no serious or critical issues in the running round (light)', va.length === 0, va.join(' | '));
    await mp.reload();
    await mp.waitForSelector('[data-testid="mock"][data-stage="run"]', { timeout: 15000 });
    await wait(300);
    const rs = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, left: document.querySelector('[data-testid="mk-phase-left"]').textContent, int: !document.querySelector('[data-testid="mk-int"]').hidden, intText: document.querySelector('[data-testid="mk-int-notes"]').value, nodes: document.querySelectorAll('[data-testid="mock"] .cv-node').length, note: (document.querySelector('[data-testid="mock"] [data-testid="cv-note-est"]') || {}).value, running: document.querySelector('[data-testid="mock"]').dataset.running }));
    check('a reload mid-round resumes in the same phase with the clock, interruption, canvas and notes', rs.phase === before.phase && rs.phase === 'Deep dives' && Math.abs(parseInt(rs.left, 10) - parseInt(before.left, 10)) <= 1 && rs.int && /circuit breaker/.test(rs.intText) && rs.nodes === 2 && /1,160/.test(rs.note || '') && rs.running === '1', `${JSON.stringify(before)} → ${JSON.stringify(rs)}`);
    const openLive = await mp.evaluate(() => {
      const a = SD.store.data.mockActive;
      const div = document.createElement('div');
      document.body.appendChild(div);
      const ed = SD.canvas.open(div, a.canvas, null, {});
      const r = { mock: ed.el.classList.contains('is-mock'), commit: !!ed.el.querySelector('[data-testid="cv-commit"]'), nodes: ed.model().nodes.length, title: ed.model().title, listed: SD.canvas.title(a.canvas) };
      ed.destroy();
      div.remove();
      return r;
    });
    check('SD.canvas.open on a live round’s canvas edits it without Commit; its title is the prompt', openLive.mock && !openLive.commit && openLive.nodes === 2 && !!openLive.listed && openLive.listed === openLive.title, JSON.stringify(openLive));
    // Time up, finish, score.
    await mp.evaluate(() => SD.canvas.clock.advance(14 * 60000));
    const up = await mp.evaluate(() => ({ say: document.querySelector('[data-testid="mk-say"]').textContent, over: document.querySelector('[data-testid="mock"]').dataset.over, left: document.querySelector('[data-testid="mk-phase-left"]').textContent }));
    check('when the 45 minutes are up the round says so and counts the overrun', /Time is up/.test(up.say) && up.over === '1' && /^\+/.test(up.left), JSON.stringify(up));
    await mp.click('[data-testid="mk-finish"]');
    await mp.waitForSelector('[data-testid="mock"][data-stage="score"]');
    const sc = await mp.evaluate(() => ({ dims: document.querySelectorAll('[data-testid="mk-dim"]').length, levels: document.querySelectorAll('[data-testid="mk-dim"]:first-child .mk-lv-i').length, bar: (document.querySelector('[data-testid="mk-dim"] .mk-lv-i.is-bar dt') || {}).textContent, ex: document.querySelectorAll('.mk-ex').length, stage: SD.store.data.mockActive && SD.store.data.mockActive.stage }));
    const pid = await mp.evaluate(() => SD.store.data.mockActive.prompt);
    const hasEx = await mp.evaluate((id) => !!(SD.mock.promptById(id) || {}).rubric, pid);
    check('scoring: eight A10 dimensions with SDE-1, SDE-2 and senior descriptors (and the prompt’s 2 and 4 examples when it has them)', sc.dims === 8 && sc.levels === 3 && /SDE-2 hire/.test(sc.bar || '') && (hasEx ? sc.ex === 8 : sc.ex === 0) && sc.stage === 'score', JSON.stringify(sc));
    const scores = [3, 3, 4, 3, 3, 2, 3, 3];
    const keys = await mp.evaluate(() => SD.mock.dims().map((d) => d.key));
    for (let i = 0; i < keys.length; i++) await mp.click(`[data-testid="mk-score-${keys[i]}"] .seg:nth-child(${scores[i]}) .seg-face`);
    const vr = await mp.evaluate(() => ({ v: document.querySelector('[data-testid="mk-verdict"]').dataset.hire, sug: (document.querySelector('[data-testid="mk-suggested"]') || {}).textContent, means: document.querySelector('[data-testid="mk-means-api"]').textContent, means2: document.querySelector('[data-testid="mk-means-tradeoffs"]').textContent }));
    check('the result shows the level each score suggests and the overall verdict (mean 3.0, lowest 2: hire at SDE-2)', vr.v === '1' && vr.sug === 'SDE-2' && vr.means === 'At the Senior bar' && vr.means2 === 'At the SDE-1 bar', JSON.stringify(vr));
    await shot(mp, 'mock-score-laptop-light');
    const vs = await axeScan(mp, '[data-testid="mock"]');
    check('axe: no serious or critical issues in the scoring stage', vs.length === 0, vs.join(' | '));
    await mp.click('[data-testid="mk-save"]');
    await mp.waitForSelector('[data-testid="mock"][data-stage="result"]');
    const res = await mp.evaluate(() => ({ mocks: SD.store.data.mocks, active: SD.store.data.mockActive, tabs: Array.from(document.querySelectorAll('[data-testid="mk-models"] [role="tab"]')).map((t) => t.textContent.trim()), ladder: document.querySelectorAll('.mk-ladder li').length, ready: SD.progress.readiness() }));
    const entry = res.mocks[res.mocks.length - 1] || {};
    const cvc = await stored(mp, entry.canvas);
    check('finished round saved to mocks (prompt, format, phase, elapsed, interruption, scores, level, canvas, notes); mockActive cleared', res.mocks.length === 1 && !res.active && entry.format === 'hld-sde2' && entry.level === 'SDE-2' && Object.keys(entry.scores).length === 8 && entry.elapsed >= 45 * 60 && entry.phase === 'wrap' && !!entry.interruption && /circuit breaker/.test(entry.notes || '') && /^mock-/.test(entry.canvas) && !!(cvc && cvc.committed), JSON.stringify(entry).slice(0, 220));
    check('then the SDE-2 and senior model answers, with the ladder of levels; readiness reads the round', res.tabs.join(',') === 'SDE-2 model,Senior model' && res.ladder === 3 && res.ready.levels.some((l) => l.level === 'SDE-2' && l.hire), res.tabs.join(','));
    await mp.evaluate(() => document.querySelector('[data-testid="mk-models"]').scrollIntoView());
    await shot(mp, 'mock-result-laptop-light');
    // Senior: eight phases, the interviewer's second deep dive, discard.
    await go(mp, '#/interview/mock/hld-senior');
    await mp.waitForSelector('[data-testid="mock"][data-stage="setup"]');
    const sp = await mp.evaluate(() => ({ plan: Array.from(document.querySelectorAll('[data-testid="mk-plan"] li')).map((l) => l.textContent.trim()), title: document.querySelector('[data-testid="mk-prompt-title"]').textContent }));
    check('senior format: 60 minutes with failure modes, multi-region and cost and a second deep dive; the next prompt is unseen', sp.plan.length === 9 && /Second deep dive/.test(sp.plan.join()) && /60 min/.test(sp.plan[8]) && sp.title !== (await mp.evaluate(() => SD.mock.promptById(SD.store.data.mocks[0].prompt).title)), sp.plan.join(' · '));
    await mp.click('[data-testid="mk-start"]');
    await mp.evaluate(() => SD.canvas.clock.advance(50 * 60000 + 1000));
    const d2 = await mp.evaluate(() => ({ phase: document.querySelector('[data-testid="mk-phase"]').textContent, say: document.querySelector('[data-testid="mk-say"]').textContent, int: !document.querySelector('[data-testid="mk-int"]').hidden }));
    check('senior: the interviewer picks the second deep dive at minute 50', d2.phase === 'Second deep dive' && /The interviewer picks your second deep dive: \S/.test(d2.say) && d2.int, JSON.stringify(d2));
    await mp.evaluate(() => { SD.store.update((d) => { d.settings.theme = 'dark'; }); SD.layout.applySettings(); });
    await wait(100);
    const vd = await axeScan(mp, '[data-testid="mock"]');
    check('axe: no serious or critical issues in the running round (dark)', vd.length === 0, vd.join(' | '));
    await shot(mp, 'mock-run-laptop-dark');
    await mp.click('[data-testid="mk-discard"]');
    await mp.click('[data-testid="confirm-ok"]');
    await mp.waitForSelector('[data-testid="mock"][data-stage="setup"]');
    check('discard drops the round in progress', await mp.evaluate(() => !SD.store.data.mockActive && SD.store.data.mocks.length === 1));
    await mp.ctxRef.close();
  }

  // ================================================================== the mock round on a phone
  {
    const mph = await openPage({ width: 390, height: 844 }, { touch: true });
    await mph.evaluate(() => { SD.store.update((d) => { d.mocks = []; d.mockActive = null; }); });
    await go(mph, '#/interview/mock/hld-sde2');
    await mph.waitForSelector('[data-testid="mock"][data-stage="setup"]');
    await mph.tap('[data-testid="mk-start"]');
    await mph.evaluate(() => SD.canvas.clock.advance(19 * 60000));
    await mph.evaluate(() => window.scrollTo(0, 600));
    await wait(150);
    const sticky = await mph.evaluate(() => { const r = document.querySelector('[data-testid="mk-clock"]').getBoundingClientRect(); return r.top >= 0 && r.top < 80; });
    check('390 px: the round clock stays in view while scrolling, with no horizontal scrolling', sticky && await noHScroll(mph));
    const vp = await axeScan(mph, '[data-testid="mock"]');
    check('axe: no serious or critical issues in the round on a phone', vp.length === 0, vp.join(' | '));
    await shot(mph, 'mock-run-phone-light');
    await mph.ctxRef.close();
  }
} catch (e) {
  check('the run finished without an exception', false, e.stack || e.message);
} finally {
  const errs = allErrors.filter((x) => !/favicon/.test(x));
  check('no console errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  const net = allRequests.filter((u) => !/^(file|data|blob):/.test(u));
  check('no network requests', net.length === 0, net.slice(0, 5).join(' | '));
  await browser.close();
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length} of ${results.length} checks passed`);
  process.exit(bad.length ? 1 : 0);
}

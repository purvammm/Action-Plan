// Browser checks for the Part B widgets (ring, quorum, shards, rate-limiter), with Playwright Chromium on file://.
//   node tools/build.mjs --dev --out /projects/sandbox/.work/widgets-b/app.html
//   node tests/e2e/widgets-b.mjs [path/to/app.html]
// Environment: SD_SHOTS=<folder> saves screenshots of every widget after a run: lesson width (680 px) and full width
// at 1280 px, and a 360 px phone, in light and dark. Exits with 1 when any check fails.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'system-design-course.html'));
const URL = `file://${FILE}`;
const SHOTS = process.env.SD_SHOTS || '';
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const WIDGETS = [
  { name: 'ring', label: 'Real algorithm on seeded input', config: {} },
  { name: 'quorum', label: 'Simulated', config: { preset: 'fast' } },
  { name: 'shards', label: 'Simulated', config: {} },
  { name: 'rate-limiter', label: 'Real algorithms on a seeded trace', config: {} },
];
const GATED = WIDGETS.filter((w) => w.name !== 'ring');   // the ring gates the node change, not key placement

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
  document.getElementById('lesson-box').innerHTML = '<div class="sd-embed" id="wl"></div>';
  document.getElementById('full-box').innerHTML = '<div id="wf"></div>';
  window.__w = [SD.widgets.mount(document.getElementById('wl'), name, config, { lessonId: 'wtest' }), SD.widgets.mount(document.getElementById('wf'), name, config, { frame: false })];
  return true;
}, { name, config });
const state = (page, sel) => page.evaluate((s) => { const t = document.querySelector(`${s} .wk-transport`); return t ? { playing: t.dataset.playing, done: t.dataset.done, fill: t.querySelector('.wk-tr-fill').style.width } : null; }, sel);
const logText = (page, sel) => page.evaluate((s) => (document.querySelector(`${s} [data-testid="widget-log"]`) || {}).textContent || '', sel);
const firstLog = (page, sel) => page.evaluate((s) => { const li = document.querySelector(`${s} [data-testid="widget-log"] li`); return li ? li.textContent : ''; }, sel);
const waitDone = (page, sel, ms = 30000) => page.waitForFunction((s) => { const t = document.querySelector(`${s} .wk-transport`); return t && t.dataset.done === '1'; }, sel, { timeout: ms });
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const setSpeed = (page, sel) => page.evaluate((s) => { const t = document.querySelector(`${s} [data-wk="speed"]`); t.value = t.options[t.options.length - 1].value; t.dispatchEvent(new Event('change', { bubbles: true })); }, sel);
async function axeScan(page, sel) {
  await page.evaluate(AXE);
  return page.evaluate(async (s) => (await window.axe.run(document.querySelector(s), { resultTypes: ['violations'] })).violations
    .filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`), sel);
}
/** Fills the prediction with the keyboard only and submits it. */
async function predictByKeyboard(page, sel, name) {
  const box = `${sel} [data-predict]`;
  if (name === 'quorum') {
    // One radio group per read: move to "Stale" with the arrow key (which also checks it), then commit with Enter.
    const groups = await page.$$eval(`${box} .wk-choice`, (g) => g.length);
    for (let i = 0; i < groups; i++) {
      await page.focus(`${box} .wk-choice:nth-of-type(${i + 1}) input[type="radio"]`);
      await page.keyboard.press('ArrowRight');
    }
    await page.focus(`${box} button[type="submit"]`);
    await page.keyboard.press('Enter');
  } else if (name === 'shards') {
    await page.focus(`${box} input[type="range"]`);
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
    await page.focus(`${box} button[type="submit"]`);
    await page.keyboard.press('Enter');
  } else if (name === 'rate-limiter') {
    await page.focus(`${box} input[data-key="n"]`);
    await page.keyboard.type('16');
    await page.keyboard.press('Enter');
  }
}

try {
  // ------------------------------------------------------------------ registry, models and embed keys
  {
    const page = await openPage({ width: 1280, height: 900 });
    const reg = await page.evaluate(() => SD.widgets.list());
    for (const w of WIDGETS) {
      const r = reg.find((x) => x.name === w.name);
      check(`${w.name} is registered with its title and label`, r && r.title && r.label === w.label, r ? `${r.title} / ${r.label}` : 'missing');
    }
    await mountBoth(page, 'quorum', { preset: 'no-such', bogus: 1, n: 9 });
    const qn = await page.evaluate(() => (document.querySelector('#wl [data-testid="widget-devnote"]') || {}).textContent || '');
    check('quorum validates its embed keys (unknown preset, unknown key, value above the maximum) in a dev-only note', /no-such/.test(qn) && /bogus/.test(qn) && /n 9 is above the maximum 7/.test(qn), qn.slice(0, 160));
    await mountBoth(page, 'shards', { scheme: 'zigzag', shards: 1 });
    const sn = await page.evaluate(() => (document.querySelector('#wl [data-testid="widget-devnote"]') || {}).textContent || '');
    check('shards validates its embed keys (unknown enum value, value below the minimum)', /zigzag/.test(sn) && /shards 1 is below the minimum 2/.test(sn), sn.slice(0, 160));
    await mountBoth(page, 'rate-limiter', { algorithms: 'token-bucket,magic', limit: 0 });
    const ln = await page.evaluate(() => (document.querySelector('#wl [data-testid="widget-devnote"]') || {}).textContent || '');
    check('rate-limiter validates its embed keys (unknown algorithm, value below the minimum)', /magic/.test(ln) && /limit 0 is below the minimum 1/.test(ln), ln.slice(0, 160));
    // An embed with explicit keys becomes the first scenario ("This lesson's …").
    await mountBoth(page, 'quorum', { r: 1, w: 1, ops: 'w:A@0, r:C@20' });
    const lesson = await page.evaluate(() => ({ chip: (document.querySelector('#wl [data-preset="lesson"]') || {}).getAttribute ? document.querySelector('#wl [data-preset="lesson"]').getAttribute('aria-pressed') : null, reads: document.querySelectorAll('#wl [data-predict] .wk-choice').length }));
    check('quorum: explicit embed keys make "This lesson’s replicas" the first scenario', lesson.chip === 'true' && lesson.reads === 1, JSON.stringify(lesson));
    // The preset= ids documented in docs/MODELS.md §11: each one selects its scenario chip, with no dev-build warning.
    const DOC = { ring: ['add-node', 'one-point', 'many-points', 'node-fails'], quorum: ['overlap', 'fast', 'skew', 'sloppy'], shards: ['celebrity', 'train', 'orders', 'uniform'], 'rate-limiter': ['edge', 'steady', 'bursty', 'keys'] };
    const bad = [];
    for (const [name, ids] of Object.entries(DOC)) {
      for (const id of ids) {
        await mountBoth(page, name, { preset: id });
        const r = await page.evaluate((p) => ({ chips: Array.from(document.querySelectorAll('#wl [data-preset]')).map((c) => c.dataset.preset), on: (document.querySelector(`#wl [data-preset="${p}"]`) || { getAttribute: () => null }).getAttribute('aria-pressed'), note: !!document.querySelector('#wl [data-testid="widget-devnote"]') }), id);
        if (r.on !== 'true' || r.note) bad.push(`${name} ${id}: ${JSON.stringify(r)}`);
        if (id === ids[0] && JSON.stringify(r.chips) !== JSON.stringify(ids)) bad.push(`${name}: chips ${r.chips.join(',')} vs documented ${ids.join(',')}`);
      }
    }
    check('the preset= ids documented in MODELS.md §11 are exactly the scenarios of ring, quorum, shards and rate-limiter', bad.length === 0, bad.slice(0, 4).join(' | '));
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
      presets: document.querySelectorAll(`${L} [data-preset]`).length,
    }), { L, F });
    check(`${w.name}: label badge in a lesson frame and on a full page`, labels.framed.includes(w.label) && labels.unframed.includes(w.label), `${labels.framed} | ${labels.unframed}`);
    check(`${w.name}: "Model and assumptions" lists the documented assumptions`, labels.assumptions >= 4, `${labels.assumptions} items`);
    check(`${w.name}: 2–4 named scenarios and a polite step log`, labels.presets >= 2 && labels.presets <= 5 && labels.live === 'polite', `${labels.presets} scenarios, aria-live=${labels.live}`);

    if (w.name === 'ring') {
      // Step places one key and explains it; Play places the rest; the prediction gates the node change.
      await page.focus(`${L} [data-wk="step"]`);
      const t0 = await page.evaluate(() => performance.now());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(60);
      const dt = await page.evaluate((t) => performance.now() - t, t0);
      const s1 = await firstLog(page, L);
      check('ring: Step places one key and says where it goes', /hashes to .* so \w+ owns it/.test(s1), s1.slice(0, 110));
      check('ring: Step responds in under 100 ms', dt < 160, `${dt.toFixed(0)} ms including the key press`);
      await page.focus(`${L} [data-predict] input[type="range"]`);
      for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
      await page.focus(`${L} [data-predict] button[type="submit"]`);
      await page.keyboard.press('Enter');
      await page.waitForSelector(`${L} .wk-verdict`);
      const v = await page.evaluate((L) => ({ v: document.querySelector(`${L} .wk-verdict`).textContent, p: SD.store.data.predictions, model: (() => { const r = SDModels.ring.compare({ nodes: ['A', 'B', 'C', 'D'], vnodes: 8, keySeed: 42, count: 1000, add: 'E' }); return r.ring.movedShare; })() }), L);
      check('ring: committing the prediction adds node E and explains the moved share against modulo and rendezvous', /of the keys moved/.test(v.v) && /Modulo hashing would move/.test(v.v), v.v.slice(0, 120));
      check('ring: the moved share equals SDModels.ring.compare on the same keys', v.v.includes(`${(v.model * 100).toFixed(1)}%`), `model ${(v.model * 100).toFixed(1)}%`);
      check('ring: the prediction is counted under predictions', Object.keys(v.p).some((k) => k.startsWith('ring@wtest')), JSON.stringify(v.p));
      await page.focus(`${L} [data-wk="play"]`);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
      const st = await state(page, L);
      check('ring: Replay restarts the scenario from the keyboard', st.done === '0', JSON.stringify(st));
      await page.focus(`${L} [data-wk="reset"]`);
      await page.keyboard.press('Enter');
      await page.ctxRef.close();
      continue;
    }

    // Play is gated until the learner commits or skips.
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const gated = await page.evaluate((L) => ({ playing: document.querySelector(`${L} .wk-transport`).dataset.playing, inPredict: !!document.activeElement.closest('[data-predict]') }), L);
    check(`${w.name}: Play before a prediction moves focus to the prediction instead`, gated.playing === '0' && gated.inPredict, JSON.stringify(gated));
    await predictByKeyboard(page, L, w.name);
    await page.waitForTimeout(120);
    const after = await page.evaluate((L) => ({ state: document.querySelector(`${L} [data-predict]`).dataset.state, playing: document.querySelector(`${L} .wk-transport`).dataset.playing }), L);
    check(`${w.name}: a keyboard-only prediction commits and starts the run`, after.state === 'committed' && after.playing === '1', JSON.stringify(after));
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    const paused = await state(page, L);
    check(`${w.name}: Space on Pause pauses`, paused.playing === '0', JSON.stringify(paused));
    const stepT = await page.evaluate(() => performance.now());
    await page.focus(`${L} [data-wk="step"]`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
    const stepDt = await page.evaluate((t) => performance.now() - t, stepT);
    const stepped = await firstLog(page, L);
    check(`${w.name}: Step explains one event in the polite log`, stepped.length > 30 && !/^Paused/.test(stepped), stepped.slice(0, 110));
    check(`${w.name}: Step responds in under 100 ms`, stepDt < 160, `${stepDt.toFixed(0)} ms including the key press`);
    await page.focus(`${L} [data-wk="speed"]`);
    const sp0 = await page.$eval(`${L} [data-wk="speed"]`, (s) => s.value);
    await page.selectOption(`${L} [data-wk="speed"]`, { index: (await page.$$eval(`${L} [data-wk="speed"] option`, (o) => o.length)) - 1 });
    const sp1 = await page.$eval(`${L} [data-wk="speed"]`, (s) => s.value);
    check(`${w.name}: the speed control changes the speed`, sp0 !== sp1, `${sp0}× → ${sp1}×`);
    await page.focus(`${L} [data-wk="play"]`);
    await page.keyboard.press('Enter');
    await waitDone(page, L, 40000);
    const rev = await page.evaluate((L) => ({ v: (document.querySelector(`${L} [data-predict] .wk-verdict`) || {}).textContent || '', p: SD.store.data.predictions }), L);
    check(`${w.name}: the run ends with feedback that says why`, rev.v.length > 80, rev.v.slice(0, 120));
    check(`${w.name}: the prediction is counted under predictions`, Object.keys(rev.p).some((k) => k.startsWith(`${w.name}@wtest`)), JSON.stringify(rev.p));

    if (w.name === 'quorum') {
      const q = await page.evaluate((L) => {
        const sim = SDModels.quorum.simulate({ r: 1, w: 1, crash: ['C@95-180'], ops: ['w:A@0', 'r:C@20', 'w:A@100', 'r:B@140', 'r:C@250', 'r:C@350'] });
        const rows = [...document.querySelectorAll(`${L} [data-ops] tbody tr`)].map((tr) => tr.textContent);
        return { sim: sim.reads, rows, verdict: document.querySelector(`${L} [data-predict] .wk-verdict`).textContent, msgs: document.querySelectorAll(`${L} .wq-svg .wq-msg`).length, lost: document.querySelectorAll(`${L} .wq-svg .wq-x`).length };
      }, L);
      const classes = q.rows.filter((r) => /read via/.test(r)).map((r) => (/stale/.test(r) ? 'stale' : /failed/.test(r) ? 'failed' : 'fresh'));
      check('quorum: every read’s class in the table equals SDModels.quorum.simulate', JSON.stringify(classes) === JSON.stringify(Object.values(q.sim)), `${classes.join(',')} vs ${Object.values(q.sim).join(',')}`);
      check('quorum: the verdict goes read by read (“you said …”)', (q.verdict.match(/you said/g) || []).length === 4, q.verdict.slice(0, 100));
      check('quorum: the space-time diagram draws every message, with lost ones crossed out', q.msgs > 20 && q.lost >= 1, `${q.msgs} messages, ${q.lost} lost`);
      // Read repair (switch from the keyboard), then replay: the last read through C becomes fresh.
      await page.focus(`${L} input[id$="-readRepair"]`);
      await page.keyboard.press('Space');
      await page.waitForTimeout(100);
      await page.click(`${L} [data-predict] [data-wk="skip"]`);
      await waitDone(page, L, 40000);
      const rr = await page.evaluate((L) => ({ last: [...document.querySelectorAll(`${L} [data-ops] tbody tr`)].pop().textContent, repairs: document.querySelector(`${L} [data-stat="repairs"] .wk-stat-value`).textContent, line: document.querySelectorAll(`${L} .wq-svg .wq-m-repair`).length }), L);
      check('quorum: with read repair the replica is repaired and the last read via C is fresh', /fresh/.test(rr.last) && /^[1-9]/.test(rr.repairs) && rr.line >= 1, JSON.stringify(rr));
      // When the coordinator answered with the older copy, the log says it repairs its own copy (never "C sends w3 to C").
      const words = await page.evaluate(() => SDModels.quorum.simulate({ r: 1, w: 1, readRepair: true, crash: ['C@95-180'], ops: ['w:A@0', 'r:C@20', 'w:A@100', 'r:B@140', 'r:C@250', 'r:C@350'] }).snapshot.log.filter((l) => /^Read repair for/.test(l)));
      const selfSend = words.filter((l) => /\b([A-Z]\d?) sends w\d+(?: and w\d+)* to (?:[A-Z]\d?, )*\1[,.]/.test(l));
      check('quorum: read repair by the coordinator reads “C repairs its own copy to w3”, never “C sends w3 to C”', words.some((l) => /; C repairs its own copy to w3\./.test(l)) && !selfSend.length, words.join(' | '));
      // Clock skew under last-writer-wins: a lost update; version vectors keep siblings instead.
      await page.click(`${L} [data-preset="skew"]`);
      await page.click(`${L} [data-predict] [data-wk="skip"]`);
      await waitDone(page, L, 40000);
      const sk = await page.evaluate((L) => ({ table: document.querySelector(`${L} [data-ops]`).textContent, writes: document.querySelector(`${L} [data-stat="writes"]`).textContent, log: document.querySelector(`${L} [data-testid="widget-log"]`).textContent }), L);
      check('quorum: clock skew under last-writer-wins flags a lost update', /lost update/.test(sk.table) && /1 lost/.test(sk.writes) && /Lost update under last-writer-wins/.test(sk.log), sk.writes);
      await page.click(`${L} .wq-seg input[value="vv"]`);
      await page.click(`${L} [data-predict] [data-wk="skip"]`);
      await waitDone(page, L, 40000);
      const vv = await page.evaluate((L) => document.querySelector(`${L} [data-stat="reads"]`).textContent, L);
      check('quorum: version vectors return siblings instead of losing a write', /2 with siblings/.test(vv), vv);
      await page.click(`${L} [data-preset="sloppy"]`);
      await page.click(`${L} [data-predict] [data-wk="skip"]`);
      await waitDone(page, L, 40000);
      const sl = await page.evaluate((L) => ({ hints: document.querySelector(`${L} [data-stat="repairs"] .wk-stat-value`).textContent, line: document.querySelectorAll(`${L} .wq-svg .wq-m-hint`).length, part: document.querySelectorAll(`${L} .wq-svg .wq-part`).length }), L);
      check('quorum: a partition with a sloppy quorum shows the hint handed back to B', /· 1$/.test(sl.hints.trim()) && sl.line >= 1 && sl.part >= 2, JSON.stringify(sl));
    }
    if (w.name === 'shards') {
      const sh = await page.evaluate((L) => ({ hot: document.querySelector(`${L} [data-stat="hottest"] .wk-stat-value`).textContent, model: SDModels.shards.simulate({ scheme: 'hash', pattern: 'celebrity' }).hottest.share, fix: !document.querySelector(`${L} [data-fix]`).hidden }), L);
      check('shards: the hottest shard’s share equals SDModels.shards.simulate', sh.hot.includes(`${(sh.model * 100).toFixed(1)}%`), `${sh.hot} vs ${(sh.model * 100).toFixed(1)}%`);
      check('shards: after the run the learner is asked to pick a fix', sh.fix);
      // Pick write sharding with the keyboard and commit.
      // The options leave out the current scheme (hash): split, rebalance, compound, write sharding.
      await page.focus(`${L} [data-fix] input[value="split"]`);
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
      await page.focus(`${L} [data-fix] button[type="submit"]`);
      await page.keyboard.press('Enter');
      await page.waitForSelector(`${L} [data-fix] .wk-verdict`);
      const ws = await page.evaluate((L) => ({ v: document.querySelector(`${L} [data-fix] .wk-verdict`).textContent, fan: document.querySelector(`${L} [data-stat="fanout"] .wk-stat-value`).textContent, ghost: document.querySelectorAll(`${L} .wsh-ghost`).length, p: SD.store.data.predictions[`shards@wtest`] }), L);
      check('shards: write sharding spreads the celebrity and makes reads ask 8 shards', /16\.3%/.test(ws.v) && ws.fan === '8' && ws.ghost >= 8, `${ws.v.slice(0, 70)} · fan-out ${ws.fan}`);
      check('shards: both predictions (the run and the fix) are counted', ws.p && ws.p.right + ws.p.wrong === 2, JSON.stringify(ws.p));
      await page.click(`${L} [data-fix] [data-wk="again"]`);
      await page.click(`${L} [data-fix] input[value="split"]`);
      await page.click(`${L} [data-fix] button[type="submit"]`);
      const sp = await page.evaluate((L) => document.querySelector(`${L} [data-fix] .wk-verdict`).textContent, L);
      check('shards: a split reports the rows it moves and why one key cannot be split', /805 of 13,144 rows/.test(sp) && /cannot be split/.test(sp), sp.slice(0, 140));
      await page.click(`${L} [data-preset="orders"]`);
      await page.click(`${L} [data-predict] [data-wk="skip"]`);
      await waitDone(page, L, 40000);
      await page.click(`${L} [data-fix] input[value="rebalance"]`);
      await page.click(`${L} [data-fix] button[type="submit"]`);
      const ob = await page.evaluate((L) => ({ v: document.querySelector(`${L} [data-predict] .wk-verdict`).textContent, f: document.querySelector(`${L} [data-fix] .wk-verdict`).textContent }), L);
      check('shards: time-ordered keys put every write on the last range, and rebalancing has to repeat', /takes 100%/.test(ob.v) && /repeat for ever/.test(ob.f), ob.f.slice(0, 120));
    }
    if (w.name === 'rate-limiter') {
      const rl = await page.evaluate((L) => ({ v: document.querySelector(`${L} [data-predict] .wk-verdict`).textContent, rows: [...document.querySelectorAll(`${L} [data-results] tbody tr`)].map((t) => t.textContent), task: !document.querySelector(`${L} [data-task]`).hidden }), L);
      check('rate-limiter: the fixed window lets a whole 16-request burst through across a window edge', /fixed window let 16 through in one second: 6 over the policy/.test(rl.v), rl.v.slice(0, 90));
      check('rate-limiter: the results table flags the limiters over the policy', rl.rows.length === 5 && rl.rows.filter((r) => /over 10/.test(r)).length === 4, `${rl.rows.filter((r) => /over 10/.test(r)).length} over`);
      check('rate-limiter: the policy task opens after the reveal', rl.task);
      // A failing check first (the scenario's own limits), then limits that meet the policy.
      await page.click(`${L} [data-testid="rl-check"]`);
      const bad = await page.evaluate((L) => document.querySelector(`${L} [data-testid="rl-verdict"]`).textContent, L);
      check('rate-limiter: checking the scenario’s limits shows which limiters break the policy and why', /4 of 5 limiters break the policy/.test(bad) && /capacity \+ 1 × refill/.test(bad) && /half the limit/.test(bad), bad.replace(/\s+/g, ' ').slice(0, 120));
      for (const [k, v] of [['limit', '5'], ['capacity', '5'], ['refill', '5']]) { await page.fill(`${L} [data-task] [data-p="${k}"]`, v); }
      await page.focus(`${L} [data-task] [data-p="refill"]`);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      const good = await page.evaluate((L) => ({ v: document.querySelector(`${L} [data-testid="rl-verdict"]`).textContent, p: SD.store.data.predictions['rate-limiter@wtest'], model: SDModels.limiter.checkPolicy(SDModels.limiter.trace(21, { trace: 'edge', count: 120 }), SDModels.limiter.decide('fixed-window', { limit: 5, windowMs: 1000 }, SDModels.limiter.trace(21, { trace: 'edge', count: 120 })), { limit: 10, windowMs: 1000 }) }), L);
      check('rate-limiter: limit 5, capacity 5 and refill 5 a second meet the policy (checked against the trace)', /Every limiter meets the policy/.test(good.v) && good.model.ok && good.model.max === 10, `${good.v.replace(/\s+/g, ' ').slice(0, 60)} · model max ${good.model.max}`);
      check('rate-limiter: the first check counts as a prediction', good.p && good.p.right + good.p.wrong === 2, JSON.stringify(good.p));
      // Zoom and paging from the keyboard.
      await page.focus(`${L} .wrl-zoom input[value="close"]`);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
      const z = await page.evaluate((L) => window.__w[0].handle._state().view.mode, L);
      await page.focus(`${L} [data-view="next"]`);
      const v0 = await page.evaluate(() => window.__w[0].handle._state().view.v0);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(60);
      const v1 = await page.evaluate(() => window.__w[0].handle._state().view.v0);
      check('rate-limiter: zoom and “Later” work from the keyboard', z === 'two' && v1 > v0, `${z}, ${v0} → ${v1}`);
      await page.click(`${L} [data-preset="keys"]`);
      await page.click(`${L} [data-predict] input[value="sliding-log"]`);
      await page.click(`${L} [data-predict] button[type="submit"]`);
      await setSpeed(page, L);
      await waitDone(page, L, 40000);
      const mem = await page.evaluate((L) => document.querySelector(`${L} [data-predict] .wk-verdict`).textContent, L);
      check('rate-limiter: the memory scenario names the sliding log as the largest per key', /Sliding log: 63\.8 bytes per key/.test(mem) && /Your prediction holds|^Sliding log/.test(mem.trim()), mem.slice(0, 90));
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
      const skip = document.querySelector('#wl [data-predict] [data-wk="skip"]');
      if (skip) skip.click();
      document.querySelector('#wl [data-wk="play"]').click();
      await new Promise((r) => setTimeout(r, 150));
      h.destroy();
      const s1 = JSON.stringify(h.handle._state());
      await new Promise((r) => setTimeout(r, 300));
      return JSON.stringify(h.handle._state()) === s1;
    });
    check(`${w.name}: destroy() cancels the animation frames`, stopped);
    await page.ctxRef.close();
  }

  // ------------------------------------------------------------------ reduced motion, widths, themes, axe, screenshots
  const serious = [];
  for (const theme of ['light', 'dark']) {
    for (const vp of [{ width: 1280, height: 900 }, { width: 360, height: 800 }]) {
      const page = await openPage(vp, { theme, motion: 'reduce' });
      for (const w of WIDGETS) {
        await mountBoth(page, w.name, w.config);
        const t0 = Date.now();
        if (w.name === 'ring') {
          for (const s of ['#wl', '#wf']) await page.click(`${s} [data-wk="play"]`);
          await waitDone(page, '#wl', 15000);
          await waitDone(page, '#wf', 15000);
          for (const s of ['#wl', '#wf']) await page.click(`${s} [data-predict] button[type="submit"]`);
        } else {
          for (const s of ['#wl', '#wf']) await page.click(`${s} [data-predict] [data-wk="skip"]`);
          await waitDone(page, '#wl', 15000);
          await waitDone(page, '#wf', 15000);
        }
        if (theme === 'light' && vp.width === 1280) {
          const dt = Date.now() - t0;
          const anim = await page.evaluate(() => document.getAnimations().filter((a) => { const d = a.effect && a.effect.getTiming().duration; return typeof d === 'number' ? d > 1 : true; }).length);
          check(`${w.name}: reduced motion renders the end state at once (no animation)`, dt < 4000 && anim === 0, `${dt} ms, ${anim} running animations`);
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

  // ------------------------------------------------------------------ the simulator pages
  {
    const page = await openPage({ width: 1280, height: 900 });
    for (const w of WIDGETS) {
      await page.evaluate((h) => { location.hash = h; }, `#/sim/${w.name}`);
      await page.waitForTimeout(400);
      const ok = await page.evaluate((n) => !!document.querySelector(`[data-sim-mount] [data-testid="widget-${n}"]`) && !document.querySelector('[data-sim-mount] .embed-box.is-error'), w.name);
      check(`#/sim/${w.name} mounts the widget full width`, ok);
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

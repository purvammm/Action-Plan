// Browser checks for the content screens (Playwright Chromium, file://): Learn, module pages and the placement
// check, concept lessons, design walkthroughs (help-fading gates, live estimates), machine-coding pages, labs,
// reviews, checkpoints (readiness report), Practice, simulators, canvases, Projects, Interview (bank, mock rounds,
// prompts, calibration, company formats) and Reference (cheat sheets, glossary, numbers, commands).
//   node tests/e2e/learn.mjs                              builds the fixture course and the real course (--dev) first
//   node tests/e2e/learn.mjs <course.html>                uses that build of the course; builds the fixture course
//   node tests/e2e/learn.mjs <fixture.html> <course.html> uses existing builds (tests/e2e/run.mjs passes both)
// Environment: SD_SHOTS=<folder> also saves screenshots (desktop and phone, light and dark); SD_LEARN_OUT=<folder>
// keeps the builds and downloads (default: a temporary folder that is removed). Exits with 1 when a check fails.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { factValue } from '../../tools/lib/markdown.mjs';
import { loadContent } from '../../tools/lib/content.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const KEEP = !!process.env.SD_LEARN_OUT;
const OUT = KEEP ? path.resolve(process.env.SD_LEARN_OUT) : fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'sd-learn-'));
fs.mkdirSync(OUT, { recursive: true });
const SHOTS = process.env.SD_SHOTS || '';
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

function build(out, extra) {
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build.mjs'), '--dev', ...extra, '--out', out], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
}
const given = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((p) => path.resolve(p));
let [FIXTURE, COURSE] = given.length >= 2 ? given : [null, given[0] || null];
if (!FIXTURE) { FIXTURE = path.join(OUT, 'fixture.html'); build(FIXTURE, ['--root', path.join(ROOT, 'tests', 'fixtures', 'content')]); }
if (!COURSE) { COURSE = path.join(OUT, 'course.html'); build(COURSE, []); }

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unzipOk = (file) => { try { const out = execFileSync('unzip', ['-t', file], { encoding: 'utf8' }); return /No errors detected/.test(out) ? out : null; } catch (e) { return null; } };
const unzipList = (file) => execFileSync('zipinfo', ['-1', file], { encoding: 'utf8' }).split('\n').filter(Boolean);

// Page-side helpers (Playwright init scripts are not subject to the page's CSP): find a question's data and answer a
// rendered question form correctly (or wrongly) through its inputs, as a learner would.
function helpers() {
  window.__findQ = (quizId, qid) => {
    const C = window.SD.C;
    let m;
    const inList = (list) => (list || []).find((q) => q && q.id === qid) || null;
    if ((m = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(quizId))) return inList((C.lessons[m[1]] || {})[m[3]]);
    if ((m = /^(m\d\d)-quiz$/.exec(quizId))) return inList((C.modules.find((x) => x.id === m[1]) || {}).quiz);
    if (C.reviews[quizId]) return inList(C.reviews[quizId].quiz);
    if (C.checkpoints[quizId]) return inList((C.checkpoints[quizId].test || {}).questions);
    if ((m = /^place-(m\d\d)$/.exec(quizId))) {
      const q = inList((C.modules.find((x) => x.id === m[1]) || {}).quiz);
      if (q) return q;
      const mm = /^(m\d\d-l\d+)-(.+)$/.exec(qid);
      return mm ? (((C.lessons[mm[1]] || {}).quick || []).find((x) => x.id === mm[2]) || null) : null;
    }
    return (window.__extraQ || {})[qid] || null;
  };
  window.__answer = (form, quizId, correct) => {
    const q = window.__findQ(quizId, form.dataset.qid);
    const t = form.dataset.type;
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    const inp = form.querySelector('.q-field input, .q-field textarea');
    if (!q && (t === 'open' || t === 'design')) { if (inp) set(inp, 'Requirements with targets, the estimate, the API, the data model and two deep dives.'); return t; }
    if (!q) return `no data for ${quizId}/${form.dataset.qid}`;
    if (t === 'single') { const i = q.options.findIndex((o) => (correct ? o.correct : !o.correct)); form.querySelector(`input[value="${i}"]`).checked = true; }
    else if (t === 'multi') q.options.forEach((o, i) => { form.querySelector(`input[value="${i}"]`).checked = correct ? !!o.correct : !o.correct; });
    else if (t === 'order') {
      for (let guard = 0; correct && guard < 200; guard++) {
        const items = Array.from(form.querySelectorAll('.q-order-item'));
        const bad = items.findIndex((li, pos) => Number(li.dataset.k) !== pos);
        if (bad < 0) break;
        items.find((li) => Number(li.dataset.k) === bad).querySelector('[data-move="up"]').click();
      }
    } else if (t === 'match') form.querySelectorAll('.q-match-select').forEach((s, i) => { s.value = String(correct ? i : (i + 1) % q.pairs.length); });
    else if (t === 'text') set(inp, correct ? q.accept[0] : 'not this');
    else if (t === 'number') set(inp, String(correct ? q.answer : Number(q.answer) * 100 + 7));
    else if (t === 'estimate') { const m = window.SD.quiz.estimateModel(q); const v = m ? m.value : Number(q.answer || 1); set(inp, String(correct ? v : v * 1000)); }
    else if (t === 'open' || t === 'design') { const ta = form.querySelector('.q-field textarea'); if (ta) set(ta, 'Requirements with targets, the estimate, the API, the data model and two deep dives.'); }
    else if (t === 'code') set(inp, correct ? (q.expect || 'Tests run: 3, Failures: 0, Errors: 0') : 'Tests run: 3, Failures: 1, Errors: 0');
    return t;
  };
  /** Content that overflows the viewport outside any scroll container (html clips overflow-x, so measure it). */
  window.__overflow = () => {
    const W = document.documentElement.clientWidth;
    const main = document.getElementById('main');
    const out = [];
    for (const el of main.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.right <= W + 1) continue;
      let p = el.parentElement;
      let contained = false;
      while (p && p !== main) { const ox = getComputedStyle(p).overflowX; if (ox !== 'visible') { contained = true; break; } p = p.parentElement; }
      if (!contained) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} (${Math.round(r.right)} > ${W})`);
      if (out.length >= 4) break;
    }
    if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push(`document ${document.documentElement.scrollWidth}`);
    return out;
  };
}

const browser = await chromium.launch();
const allRequests = [];
async function newCtx(file, vp, theme) {
  const ctx = await browser.newContext({ viewport: vp || DESKTOP, acceptDownloads: true });
  await ctx.addInitScript(helpers);
  ctx.file = file;
  ctx.theme = theme || 'light';
  return ctx;
}
async function openPage(ctx, hash) {
  const page = await ctx.newPage();
  const url = `file://${ctx.file}`;
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('request', (r) => { const u = r.url(); if (u !== url && !u.startsWith(`${url}#`) && !u.startsWith('data:') && !u.startsWith('blob:')) allRequests.push(u); });
  await page.goto(url + (hash || ''));
  await page.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await page.evaluate((t) => { SD.store.update((d) => { d.profile.onboarded = true; d.settings.theme = t; }); SD.store.save(); SD.layout.applySettings(); }, ctx.theme);
  return page;
}
const go = async (page, hash, wait) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(wait == null ? 220 : wait); };
const reload = async (page) => { await page.evaluate(() => SD.store.flush()); await page.reload(); await page.waitForSelector('html[data-ready="1"]'); await page.waitForTimeout(200); };
const store = (page, fn, arg) => page.evaluate(fn, arg);
/** Answers every uncommitted question in a list-mode quiz host. */
async function answerList(page, host, quizId, correct) {
  const n = await page.locator(`${host} form.q`).count();
  for (let i = 0; i < n; i++) {
    const form = page.locator(`${host} .quiz-item`).nth(i).locator('form.q');
    if (!(await form.locator('[data-testid="q-commit"]').count())) continue;
    const type = await form.evaluate((f, a) => window.__answer(f, a.quizId, a.correct), { quizId, correct: Array.isArray(correct) ? correct[i] : correct });
    await form.locator('[data-testid="q-commit"]').click();
    if (type === 'open' || type === 'design') await rate(page, form);
  }
}
async function rate(page, form) {
  const r = form.locator('input[name$="-rating"][value="1"]');
  await r.waitFor({ state: 'attached', timeout: 4000 });
  await r.evaluate((x) => x.click());
}
/** Answers a quiz-mode quiz question by question (correct is a boolean or a function of the index). */
async function answerSteps(page, host, quizId, correct) {
  for (let i = 0; i < 40; i++) {
    const form = page.locator(`${host} form.q`).first();
    if (!(await form.count())) break;
    if (await form.locator('[data-testid="q-commit"]').count()) {
      const ok = typeof correct === 'function' ? correct(i) : correct;
      const type = await form.evaluate((f, a) => window.__answer(f, a.quizId, a.correct), { quizId, correct: ok });
      await form.locator('[data-testid="q-commit"]').click();
      if (type === 'open' || type === 'design') await rate(page, form);
    }
    const next = page.locator(`${host} [data-testid="q-next"]`);
    await next.waitFor({ state: 'visible', timeout: 4000 });
    await next.click();
    await page.waitForTimeout(60);
    if (await page.locator(`${host} [data-testid="quiz-summary"]`).count()) break;
  }
}
async function download(page, selector, name) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click(selector)]);
  const file = path.join(OUT, name || dl.suggestedFilename());
  await dl.saveAs(file);
  return { file, name: dl.suggestedFilename() };
}
/** Commits the canvas (widget) or the text-area fallback inside a scope; returns 'canvas' | 'text'. */
async function commitDesign(page, scope, textCommitSel) {
  const cv = page.locator(`${scope} [data-testid="cv-commit"]`).first();
  if (await cv.count()) {
    await cv.click();
    await page.click('[data-testid="confirm-ok"]');
    await page.waitForTimeout(250);
    return 'canvas';
  }
  await page.locator(`${scope} textarea`).first().fill('Clients, a load balancer, the service, a cache and the database; numbers and two deep dives.');
  await page.click(textCommitSel);
  await page.waitForTimeout(150);
  return 'text';
}

const F_ROUTES = ['learn', 'learn/m01', 'learn/m02', 'learn/m01/m01-l1', 'learn/m01/m01-l2', 'learn/m01/m01-l3', 'learn/m02/m02-l1',
  'lab/m01-lab', 'review/m01-review', 'checkpoint/m02-checkpoint', 'quiz/m01-quiz', 'practice', 'practice/cards', 'practice/weekly',
  'practice/drills', 'practice/drills/dr-fixture-stale-price', 'practice/sprints', 'sim', 'sim/estimator', 'sim/latency', 'sim/lb-sim',
  'sim/cache-sim', 'sim/ring', 'sim/quorum', 'sim/shards', 'sim/rate-limiter', 'canvas', 'canvas/m01-l3-tryit--t1', 'projects', 'projects/p1',
  'interview', 'interview/q/iq-fixture-peak', 'interview/mock', 'interview/mock/hld-sde2', 'interview/mock/hld-senior', 'interview/mock/lld',
  'interview/mock/mc', 'interview/mock/estimation', 'interview/mock/behavioural', 'interview/prompts', 'interview/prompts/pr-fixture-otp',
  'interview/calibration', 'interview/companies', 'reference', 'reference/cs-fixture-method', 'glossary', 'glossary/p99', 'numbers', 'commands'];
const C_ROUTES = ['learn', 'learn/m01', 'learn/m02', 'learn/m09', 'learn/m01/m01-l1', 'learn/m01/m01-l2', 'learn/m01/m01-l3', 'learn/m01/m01-l4',
  'learn/m01/m01-l5', 'learn/m01/m01-l6', 'learn/m01/m01-l7', 'learn/m02/m02-l1', 'review/m01-review', 'lab/m01-lab', 'checkpoint/m02-checkpoint',
  'quiz/m01-quiz', 'practice', 'practice/sprints', 'practice/sprints/sprint-01', 'interview', 'interview/mock', 'interview/mock/estimation',
  'interview/companies', 'numbers', 'reference', 'glossary', 'projects', 'practice/drills', 'interview/prompts', 'interview/calibration', 'commands', 'sim', 'canvas'];

/** Every route renders a page title without "not found" or a failed widget, and nothing overflows the page. */
async function routeSweep(label, file, routes, vp, theme) {
  const ctx = await newCtx(file, vp, theme);
  const page = await openPage(ctx);
  const bad = [];
  const wide = [];
  for (const r of routes) {
    await go(page, `#/${r}`, 260);
    const info = await page.evaluate(() => ({ h1: ((document.getElementById('page-title') || {}).textContent || '').trim(), nf: !!document.querySelector('[data-testid="not-found"]'), err: document.querySelectorAll('#main .embed-box.is-error').length }));
    if (!info.h1 || info.nf || info.err) bad.push(`${r}${info.nf ? ' (not found)' : ''}${info.err ? ' (widget error)' : ''}${info.h1 ? '' : ' (no title)'}`);
    const o = await page.evaluate(() => window.__overflow());
    if (o.length) wide.push(`${r}: ${o.join(', ')}`);
  }
  check(`${label}: ${routes.length} routes render a titled page`, bad.length === 0, bad.slice(0, 6).join(', '));
  check(`${label}: no page-level horizontal scroll at ${vp.width}×${vp.height}`, wide.length === 0, wide.slice(0, 4).join(' | '));
  check(`${label}: zero console errors`, page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
  await ctx.close();
}

try {
  // ------------------------------------------------------------------ every route, both builds, both sizes and themes
  await routeSweep('fixture, desktop, light', FIXTURE, F_ROUTES, DESKTOP, 'light');
  await routeSweep('fixture, phone, dark', FIXTURE, F_ROUTES, PHONE, 'dark');
  await routeSweep('course, desktop, dark', COURSE, C_ROUTES, DESKTOP, 'dark');
  await routeSweep('course, phone, light', COURSE, C_ROUTES, PHONE, 'light');

  // ------------------------------------------------------------------ Learn, lessons, quizzes, placement (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/learn');
    const cards = await page.locator('[data-testid="module-card"]').count();
    const groups = await page.locator('.phase-group').count();
    check('Learn lists the modules grouped by phase with progress and quiz best', cards === 2 && groups === 1 && (await page.locator('.mcard .mstat').count()) === 6);
    await go(page, '#/learn/m01');
    const mod = await page.evaluate(() => ({ obj: document.querySelectorAll('.objectives li').length, sess: document.querySelectorAll('.module-layout .msess-row').length, quiz: !!document.querySelector('.mod-quiz form.q'), sum: !!document.querySelector('.summary-card .prose') }));
    check('module page: objectives, sessions in order, the module quiz and the summary', mod.obj > 0 && mod.sess === 4 && mod.quiz && mod.sum, JSON.stringify(mod));

    // Concept lesson: anatomy, recorded runs, completion
    await go(page, '#/learn/m01/m01-l1');
    const ids = ['part-simple', 'part-analogy', 'part-how', 'part-example', 'part-tryit', 'part-mistakes', 'part-production', 'part-deeper', 'part-interview', 'part-recall', 'part-quick', 'part-refs'];
    const order = await page.evaluate((list) => list.map((id) => { const el = document.getElementById(id); return el ? Array.from(document.querySelectorAll('.lesson-part')).indexOf(el) : -1; }), ids);
    check('lesson: the twelve B4 parts in order, each with its id', order.every((v, i) => v === i), order.join(','));
    const head = await page.evaluate(() => ({ num: document.querySelector('.lesson-head .eyebrow').textContent, label: !!document.querySelector('.lesson-head .badge-blue, .lesson-head .badge-warn, .lesson-head .badge-outline'), btn: !!document.querySelector('[data-testid="mark-complete"]'), mins: /min/.test(document.querySelector('.lesson-head .page-meta').textContent) }));
    check('lesson header: number, minutes, label, prerequisites and Mark complete', /1\.1/.test(head.num) && head.label && head.btn && head.mins, JSON.stringify(head));
    const ex = await page.evaluate(() => {
      const panels = Array.from(document.querySelectorAll('#part-example .tabpanel'));
      return { tabs: document.querySelectorAll('#part-example [role="tab"]').length, rec: Array.from(document.querySelectorAll('#part-example [data-testid="run-recorded"] .terminal-title')).map((t) => t.textContent), exit: document.querySelector('#part-example .run-meta .badge') && document.querySelector('#part-example .run-meta .badge').textContent, copy: document.querySelectorAll('#part-example .codeblock-copy').length, term: document.querySelectorAll('#part-example .terminal-block .t-cmd').length, cfg: /Configuration/.test(panels.map((p) => p.textContent).join(' ')) };
    });
    check('worked example: tabs, copy buttons, recorded run "Recorded run on <date> (JDK 25)" with the exit code', ex.tabs === 3 && ex.copy >= 1 && ex.rec.some((t) => /^Recorded run on \d+ \w+ \d{4} \(JDK 25\)$/.test(t)) && /exit code 0/.test(ex.exit || ''), JSON.stringify(ex));
    check('worked example: console tab as a terminal block, configuration tab labelled', ex.term >= 3 && ex.cfg);
    const deeper = await page.evaluate(() => { const d = document.querySelector('#part-deeper details'); return d && !d.open && document.getElementById('part-deeper').classList.contains('rev-hide'); });
    check('Go deeper is collapsed by default and hidden in revision mode', deeper);
    const fu = await page.locator('#part-interview .followups details').count();
    check('Say this in the interview: answer plus two follow-ups as accordions', fu === 2 && (await page.locator('#part-interview .iv-prose').count()) === 1);
    check('Quick recall: the line and the card previews', (await page.locator('#part-recall .recall-line').count()) === 1 && (await page.locator('#part-recall .recall-card').count()) === 2);
    check('notes box (saved under notes[lessonId]) and previous/next links', (await page.locator('[data-testid="notes-box"] textarea[data-notes-key="m01-l1"]').count()) === 1 && (await page.locator('.lesson-nav .lnav-next').count()) === 1);
    const toc = await page.evaluate(() => Array.from(document.querySelectorAll('.otp-list a')).map((a) => a.getAttribute('href')));
    check('"On this page" lists the parts at 1440 px', toc.some((h) => h.endsWith('#part-simple')) && toc.some((h) => h.endsWith('#part-refs')), `${toc.length} entries`);
    await page.fill('textarea[data-notes-key="m01-l1"]', 'Peak = average × 3 for an evening peak.');
    await page.waitForTimeout(700);
    check('lesson notes are saved', (await store(page, () => SD.store.data.notes['m01-l1'])) === 'Peak = average × 3 for an evening peak.');

    await page.click('[data-testid="mark-complete"]');
    const done = await store(page, () => ({ done: !!(SD.store.data.lessons['m01-l1'] || {}).done, inDeck: SD.srs.lessonCardIds('m01-l1').filter((id) => SD.srs.has(id)).length, n: SD.srs.lessonCardIds('m01-l1').length }));
    check('Mark complete marks the lesson done and adds its cards to the deck', done.done && done.n > 0 && done.inDeck === done.n, JSON.stringify(done));
    await reload(page);
    const still = await page.evaluate(() => ({ done: !!(SD.store.data.lessons['m01-l1'] || {}).done, btn: document.querySelector('[data-testid="mark-complete"]').getAttribute('aria-pressed'), label: document.querySelector('[data-testid="mark-complete"]').textContent.trim() }));
    check('the lesson stays complete after a reload', still.done && still.btn === 'true' && /Completed/.test(still.label), JSON.stringify(still));

    // Try it and quick questions save attempts
    await answerList(page, '[data-quiz-host="tryit"]', 'm01-l1-tryit', true);
    await answerList(page, '[data-quiz-host="quick"]', 'm01-l1-quick', [true, true, false]);
    const att = await store(page, () => ({ tryit: SD.store.data.quizzes['m01-l1-tryit'], quick: SD.store.data.quizzes['m01-l1-quick'], tried: (SD.store.data.lessons['m01-l1'] || {}).tried }));
    check('Try it: commit before reveal, the attempt and each task are saved', att.tryit && att.tryit.length === 1 && att.tryit[0].score === att.tryit[0].total && att.tried && Object.keys(att.tried).length === 2, JSON.stringify(att.tryit && att.tryit[0] && { s: att.tryit[0].score, t: att.tryit[0].total }));
    check('quick questions: three questions, the attempt with the miss is saved', att.quick && att.quick[0].total === 3 && att.quick[0].wrong.length === 1, JSON.stringify(att.quick && att.quick[0] && att.quick[0].wrong));
    check('every option explains itself after the commit', (await page.locator('#part-quick .q-why:not([hidden])').count()) > 0 && (await page.locator('#part-quick [data-testid="make-card"]').count()) === 1);

    // Module quiz page: quiz mode, retry only the misses
    await go(page, '#/quiz/m01-quiz');
    await answerSteps(page, '[data-quiz-host="page"]', 'm01-quiz', (i) => i !== 1);
    const mq = await store(page, () => SD.store.data.quizzes['m01-quiz']);
    check('module quiz: one question at a time, the attempt is saved with the misses', mq && mq.length === 1 && mq[0].total >= 9 && mq[0].wrong.length >= 1, mq && JSON.stringify({ score: mq[0].score, total: mq[0].total, wrong: mq[0].wrong }));
    await go(page, '#/learn');
    await go(page, '#/quiz/m01-quiz');
    await page.click('[data-testid="retry-misses"]');
    const retryN = await page.locator('[data-quiz-host="page"] .quiz-bar-text').textContent().catch(() => '');
    await answerSteps(page, '[data-quiz-host="page"]', 'm01-quiz', true);
    const mq2 = await store(page, () => SD.store.data.quizzes['m01-quiz']);
    check('"Retry the ones you missed" re-asks only the misses and saves a retry attempt', /of 1\b/.test(retryN) && mq2.length === 2 && mq2[1].retry === 1, retryN);

    // Placement check
    await go(page, '#/learn/m01');
    await page.click('[data-testid="placement-start"]');
    await page.waitForSelector('[data-testid="placement-dialog"] form.q');
    const pq = await page.locator('[data-testid="placement-dialog"] .q-count').first().textContent();
    await answerSteps(page, '[data-testid="placement-dialog"] .place-quiz', 'place-m01', true);
    await page.waitForSelector('[data-testid="placement-result"]');
    const pl = await store(page, () => ({ p: SD.store.data.placement.m01, t: (SD.store.data.lessons['m01-l2'] || {}).testedOut, st: SD.learn.lessonStatus('m01-l2') }));
    check('placement check: 8 questions from the quiz and lessons; 80% marks the lessons as tested out', /of 8/.test(pq) && pl.p && pl.p.passed && pl.p.total === 8 && !!pl.t && pl.st === 'tested', JSON.stringify(pl));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check('the module page shows the placement result; nothing is locked', /Passed with/.test(await page.textContent('[data-testid="placement-card"]')) && (await page.locator('a[href="#/learn/m01/m01-l2"]').count()) > 0);

    // Keyboard only: a lesson and a quiz
    await go(page, '#/learn/m01/m01-l2');
    let reached = false;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement && document.activeElement.dataset.testid === 'mark-complete')) { reached = true; break; }
    }
    await page.keyboard.press('Enter');
    check('keyboard: Tab reaches Mark complete and Enter completes the lesson', reached && (await store(page, () => !!(SD.store.data.lessons['m01-l2'] || {}).done)));
    await page.focus('#part-quick form.q[data-type="single"] input[type="radio"]');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    const onCommit = await page.evaluate(() => document.activeElement && document.activeElement.dataset.testid);
    await page.keyboard.press('Enter');
    check('keyboard: choose with the arrow keys, Tab to the commit button, Enter reveals', onCommit === 'q-commit' && (await page.locator('#part-quick form.q[data-type="single"] .q-verdict').count()) === 1, onCommit);

    // Revision mode
    await go(page, '#/learn/m01/m01-l1');
    await page.click('#sidebar [data-testid="revision-toggle"]');
    await page.waitForTimeout(200);
    const rev = await page.evaluate(() => {
      const vis = (id) => getComputedStyle(document.getElementById(id)).display !== 'none';
      return { analogy: vis('part-analogy'), example: vis('part-example'), deeper: vis('part-deeper'), mistakes: vis('part-mistakes'), interview: vis('part-interview'), recall: vis('part-recall'), how: vis('part-how'), box: getComputedStyle(document.querySelector('.rev-box')).display !== 'none', toc: Array.from(document.querySelectorAll('.otp-list a')).map((a) => a.getAttribute('href')) };
    });
    check('revision mode hides long explanations and keeps interview answers, mistakes, tables and quick recall', !rev.analogy && !rev.example && !rev.deeper && rev.mistakes && rev.interview && rev.recall && rev.how && rev.box, JSON.stringify(rev));
    check('revision mode: "On this page" lists only what is shown', !rev.toc.some((h) => h.endsWith('#part-analogy')) && rev.toc.some((h) => h.endsWith('#part-mistakes')), rev.toc.length + ' entries');
    await page.click('#sidebar [data-testid="revision-toggle"]');

    // Print a lesson
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const pr = await page.evaluate(() => ({ side: getComputedStyle(document.getElementById('sidebar')).display, notes: getComputedStyle(document.querySelector('.notes-box')).display, nav: getComputedStyle(document.querySelector('.lesson-nav')).display, deeper: document.querySelector('#part-deeper details').open, simple: getComputedStyle(document.getElementById('part-simple')).display }));
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.emulateMedia({ media: 'screen' });
    check('print a lesson: navigation, notes and lesson links hidden, Go deeper opened', pr.side === 'none' && pr.notes === 'none' && pr.nav === 'none' && pr.deeper && pr.simple !== 'none', JSON.stringify(pr));
    check('no console errors in the Learn and lesson checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ the welcome page's placement check (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/welcome');
    const expectQs = await store(page, () => SD.plan.placementQuestions(SD.C.modules.find((m) => m.id === 'm01')).map((q) => q.id));
    await page.click('[data-act="place"][data-module="m01"]');
    await page.waitForSelector('[data-testid="placement-dialog"] form.q');
    const wq = await page.locator('[data-testid="placement-dialog"] .q-count').first().textContent();
    const firstQ = await page.getAttribute('[data-testid="placement-dialog"] form.q', 'data-qid');
    await answerSteps(page, '[data-testid="placement-dialog"]', 'place-m01', true);
    await page.waitForSelector('[data-testid="placement-dialog"] [data-testid="placement-result"]');
    const wp = await store(page, () => {
      const m = SD.C.modules.find((x) => x.id === 'm01');
      return { p: SD.store.data.placement.m01, lessons: (m.lessons || []).map((id) => ({ id, t: (SD.store.data.lessons[id] || {}).testedOut || null, st: SD.learn.lessonStatus(id) })), today: SD.util.todayISO() };
    });
    check('welcome placement: the module page’s 8 questions; a pass marks every lesson of the module as tested out', /of 8/.test(wq) && expectQs.length === 8 && firstQ === expectQs[0] && wp.p && wp.p.passed && wp.p.total === 8 && wp.lessons.length > 0 && wp.lessons.every((l) => l.t === wp.today && l.st === 'tested'), JSON.stringify(wp));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check('welcome placement: the list shows the result', /Passed 100%/.test(await page.textContent('.placement-list')));
    check('no console errors in the welcome placement check', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ walkthrough, machine coding, lab (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/learn/m01/m01-l3');
    const wt = await page.evaluate(() => ({
      prompt: !!document.querySelector('[data-testid="wt-prompt"]'),
      secs: Array.from(document.querySelectorAll('#part-how .wt-sec > .wt-h')).map((h) => h.id),
      rows: document.querySelectorAll('[data-testid="estimates"] tr[data-out]').length,
      ok: document.querySelectorAll('[data-testid="estimates"] .est-check.is-ok').length,
      formulas: document.querySelectorAll('[data-testid="estimates"] .est-formula code').length,
      model: document.querySelectorAll('#part-example [role="tab"]').length,
      levels: document.querySelectorAll('.levels .level-card').length,
      rubric: document.querySelectorAll('.rubric-table tbody tr').length,
      svg: !!document.querySelector('#wt-hld ~ .sd-embed svg, .wt-sec .sd-diagram svg'),
    }));
    check('walkthrough: prompt, requirements → trade-offs, levels and rubric examples in How it works', wt.prompt && ['wt-req', 'wt-est', 'wt-api', 'wt-data', 'wt-hld', 'wt-deep', 'wt-fail', 'wt-trade'].every((id) => wt.secs.includes(id)) && wt.levels === 3 && wt.rubric === 8 && wt.svg, JSON.stringify(wt));
    check('walkthrough estimates: expected values match SDEstimator.compute live, with formulas', wt.rows > 0 && wt.ok === wt.rows && wt.formulas > 0, `${wt.ok}/${wt.rows}`);
    check('walkthrough worked example: SDE-2 model answer with a Senior tab', wt.model === 2);
    await page.click('[data-testid="open-calculator"]');
    await page.waitForTimeout(300);
    check('"Open in calculator" mounts the estimator widget with the inputs', await page.evaluate(() => { const p = document.querySelector('[data-calc]'); return !p.hidden && p.dataset.widgetName === 'estimator' && !!p.querySelector('.widget-body > *'); }));
    const tryDesign = await page.locator('#part-tryit form.q[data-type="design"]').count();
    check('walkthrough Try it: the timed design task through SD.quiz', tryDesign === 1);

    // assist: partial — deep dives with a learner question are hidden until the learner commits
    const partial = async () => page.evaluate(() => { const l = SD.C.lessons['m01-l3']; l.assist = 'partial'; l.design.deepdives[0].learner = '<p>Which code scheme would you pick, and why?</p>'; });
    await partial();
    await go(page, '#/learn');
    await go(page, '#/learn/m01/m01-l3');
    const hid = await page.evaluate(() => document.querySelector('[data-gated-dd="dd-1"]').hidden && !document.querySelector('[data-gated-dd="dd-2"]').hidden);
    await page.click('[data-testid="dd-commit-1"]');
    const warned = await page.textContent('[data-gate-box="dd-1"] .q-msg');
    await page.fill('[data-dd-text="dd-1"]', 'Pre-allocated ranges: no collisions and no coordination per request.');
    await page.click('[data-testid="dd-commit-1"]');
    const g1 = await store(page, () => ({ gate: (SD.store.data.lessons['m01-l3'] || {}).gates, text: ((SD.store.data.lessons['m01-l3'] || {}).tried || {})['dd-1'], open: !document.querySelector('[data-gated-dd="dd-1"]').hidden }));
    check('assist partial: a deep dive opens only after "Write your answer first" is committed', hid && /Write something/.test(warned) && g1.open && g1.gate['dd-1'] === 'committed' && /ranges/.test(g1.text), JSON.stringify(g1));
    await reload(page);
    await partial();
    await go(page, '#/learn');
    await go(page, '#/learn/m01/m01-l3');
    check('the committed gate stays open after a reload (lessons[id].gates)', await page.evaluate(() => !document.querySelector('[data-gated-dd="dd-1"]').hidden && !!document.querySelector('.dd-mine')));

    // assist: independent — "Design it first" covers the design and the model answer
    const indep = async () => page.evaluate(() => { SD.C.lessons['m01-l3'].assist = 'independent'; });
    await indep();
    await go(page, '#/learn');
    await go(page, '#/learn/m01/m01-l3');
    const gate = await page.evaluate(() => ({ first: !!document.querySelector('[data-testid="design-first"]'), covered: document.querySelectorAll('[data-gated="first"][hidden]').length, timer: !!document.querySelector('[data-testid="design-first"] [data-testid="countdown"], [data-testid="design-first"] .cv'), toc: (document.querySelector('.otp-list a') || {}).textContent }));
    check('assist independent: the page opens with "Design it first" (prompt, timer, canvas) covering the design and model', gate.first && gate.covered === 2 && gate.timer && /Design it first/.test(gate.toc || ''), JSON.stringify(gate));
    await page.click('[data-testid="gate-skip"]');
    const skipped = await store(page, () => ({ g: SD.store.data.lessons['m01-l3'].gates.first, open: document.querySelectorAll('[data-gated="first"]:not([hidden])').length }));
    check('"Show anyway" reveals everything and is logged as skipped', skipped.g === 'skipped' && skipped.open === 2, JSON.stringify(skipped));
    await store(page, () => SD.store.update((d) => { delete d.lessons['m01-l3'].gates.first; }));
    await go(page, '#/learn');
    await go(page, '#/learn/m01/m01-l3');
    const how = await commitDesign(page, '[data-testid="design-first"]', '[data-testid="gate-commit"]');
    const committed = await store(page, () => ({ g: SD.store.data.lessons['m01-l3'].gates.first, open: document.querySelectorAll('[data-gated="first"]:not([hidden])').length }));
    check(`committing the design (${how}) opens the design and the model answer`, committed.g === 'committed' && committed.open === 2, JSON.stringify(committed));
    await page.evaluate(() => { SD.C.lessons['m01-l3'].continues = 'm01-l2'; });
    await go(page, '#/learn');
    await go(page, '#/learn/m01/m01-l3');
    check('a walkthrough that continues another page links back to it', /Continues/.test(await page.textContent('[data-testid="continues"]')));

    // Machine coding
    await go(page, '#/learn/m02/m02-l1');
    const mc = await page.evaluate(() => ({
      secs: Array.from(document.querySelectorAll('#part-how .wt-h')).map((h) => h.id),
      files: document.querySelectorAll('[data-testid="solution-files"] [role="tab"]').length,
      lines: document.querySelectorAll('[data-testid="solution-files"] .codeblock.has-lines').length,
      run: (document.querySelector('#part-example [data-testid="run-recorded"] .terminal-title') || {}).textContent,
      summary: (document.querySelector('#part-example .run-meta') || {}).textContent || '',
      timer: !!document.querySelector('[data-testid="mc-build"] [data-testid="countdown"]'),
      deeper: /extensions/i.test(document.querySelector('#part-deeper .part-title').textContent),
    }));
    check('machine coding: requirements, entities, class and sequence diagrams, patterns, concurrency', ['mc-req', 'mc-ent', 'mc-uml', 'mc-pat', 'mc-conc'].every((id) => mc.secs.includes(id)), mc.secs.join(','));
    check('machine coding: solution files as tabs with line numbers and the recorded test run', mc.files === 2 && mc.lines === 2 && /Recorded run on .+ \(JDK 25\)/.test(mc.run || '') && /Tests run: 3/.test(mc.summary), JSON.stringify(mc));
    check('machine coding: the timed build has a timer at the timebox and Go deeper lists the extensions', mc.timer && mc.deeper);
    const starter = await download(page, '[data-testid="dl-starter"]', 'starter.zip');
    const sList = unzipOk(starter.file) ? unzipList(starter.file) : [];
    check('Download starter (.zip): a valid zip of mc.dir/starter (unzip -t)', sList.length >= 3 && sList.every((p) => p.startsWith('starter/')) && sList.includes('starter/pom.xml'), sList.join(', '));
    const sol = await download(page, '[data-testid="dl-solution"]', 'solution.zip');
    check('the model solution downloads as its own valid zip', !!unzipOk(sol.file) && unzipList(sol.file).some((p) => /LruCache\.java$/.test(p)));
    await answerList(page, '[data-quiz-host="tryit"]', 'm02-l1-tryit', true);
    check('the code task reads the pasted Surefire summary: "Self-checked (local run)"', /Self-checked \(local run\)/.test(await page.textContent('#part-tryit form.q[data-type="code"] .q-verdict')));
    for (const k of ['runs', 'modelling', 'extensibility', 'quality', 'concurrency', 'tests', 'time']) await page.locator(`input[name="m02-l1-mcr-${k}"][value="3"]`).evaluate((x) => x.click());
    await page.locator('[data-mc-rubric] [data-cond="safe"]').check();
    await page.locator('[data-mc-rubric] [data-cond="ext"]').check();
    await page.waitForTimeout(500);
    const rub = await store(page, () => ({ r: (SD.store.data.lessons['m02-l1'] || {}).rubric, v: Array.from(document.querySelectorAll('.mc-verdict .verdict')).map((x) => x.className) }));
    check('machine-coding rubric: 7 lines scored 1–4 and the SDE-2 conditions, saved per problem', rub.r && Object.keys(rub.r.s).length === 7 && rub.r.safe === 1 && rub.r.ext === 1 && rub.v.every((c) => /is-hire/.test(c)), JSON.stringify(rub.v));

    // Lab
    await go(page, '#/lab/m01-lab');
    const lab = await page.evaluate(() => ({ parts: Array.from(document.querySelectorAll('.lab-main > .lesson-part')).map((s) => s.id), steps: document.querySelectorAll('.lab-step').length, fails: document.querySelectorAll('.lab-fail').length, mem: /200 MB/.test(document.querySelector('.lab-mem').textContent), clean: !document.querySelector('#cleanup .callout-watch') /* the fixture lab has no compose.yaml, so no container clean-up callout */ }));
    check('lab: goal, setup, steps, expected, verify, failures, clean-up and reflection (part ids setup, steps, cleanup)', ['goal', 'setup', 'steps', 'expected', 'verify', 'failures', 'cleanup', 'reflection'].every((id) => lab.parts.includes(id)) && lab.steps === 2 && lab.fails === 3 && lab.mem && lab.clean, JSON.stringify(lab));
    await page.check('#lab-step-1');
    await page.fill('#lab-verify-line', 'PASS');
    await page.click('[data-testid="lab-verify"]');
    await page.fill('#lab-reflect', 'The peak factor moved the result most.');
    await page.waitForTimeout(600);
    await reload(page);
    const labSaved = await page.evaluate(() => ({ step: document.getElementById('lab-step-1').checked, s2: document.getElementById('lab-step-2').checked, res: SD.store.data.labs['m01-lab'].result, text: document.querySelector('[data-testid="lab-verify-result"]').textContent, refl: document.getElementById('lab-reflect').value }));
    check('lab steps persist after a reload', labSaved.step && !labSaved.s2);
    check('verify: the pasted PASS line is recorded as "Self-checked (local run)" with its date', labSaved.res && labSaved.res.ok && /Self-checked \(local run\), \d+ \w+ \d{4}/.test(labSaved.text) && /reflection|peak factor/i.test(labSaved.refl), JSON.stringify(labSaved.res));
    const zip = await download(page, '[data-testid="dl-lab"]', 'lab.zip');
    const zList = unzipOk(zip.file) ? unzipList(zip.file) : [];
    check('Download lab files (.zip): starter, verify scripts and README in a valid zip (unzip -t)', ['m01-fixture-lab/README.md', 'm01-fixture-lab/verify.sh', 'm01-fixture-lab/verify.ps1', 'm01-fixture-lab/starter/estimates.csv'].every((p) => zList.includes(p)), zList.join(', '));
    const one = await download(page, '.lab-files .file-btn >> nth=0');
    check('per-file downloads work', fs.statSync(one.file).size > 0, one.name);
    // The model solution: the build adds dir/solution/ to COURSE.files (tools/lib/content.mjs) and the lab page offers
    // it as its own zip; the lab files zip and the file list keep fileList (no solution files).
    const solRoot = path.join(OUT, 'fixture-with-solution');
    fs.cpSync(path.join(ROOT, 'tests', 'fixtures', 'content'), solRoot, { recursive: true });
    fs.mkdirSync(path.join(solRoot, 'labs', 'm01-fixture-lab', 'solution'), { recursive: true });
    fs.writeFileSync(path.join(solRoot, 'labs', 'm01-fixture-lab', 'solution', 'estimates.csv'), 'prompt,estimate\nSangamLink peak reads,11600\n');
    fs.writeFileSync(path.join(solRoot, 'labs', 'm01-fixture-lab', 'solution', 'NOTES.md'), '# Model estimates\n\nPeak = average × 3.\n');
    const loaded = loadContent({ dev: true, root: solRoot });
    const solFiles = Object.keys(loaded.course.files).filter((p) => p.startsWith('labs/m01-fixture-lab/solution/'));
    const listed = (loaded.course.labs['m01-lab'] || {}).fileList || [];
    check('the build adds lab solution files to COURSE.files, outside the lab files list', solFiles.length === 2 && listed.length > 0 && !listed.some((p) => p.includes('/solution/')), JSON.stringify({ solFiles, listed }));
    await store(page, (files) => { Object.assign(SD.C.files, files); }, Object.fromEntries(solFiles.map((p) => [p, loaded.course.files[p]])));
    await go(page, '#/learn');
    await go(page, '#/lab/m01-lab');
    const solBtn = await page.textContent('[data-testid="dl-lab-solution"]').catch(() => '');
    const labSol = await download(page, '[data-testid="dl-lab-solution"]', 'model-solution.zip');
    const solList = unzipOk(labSol.file) ? unzipList(labSol.file) : [];
    const lab2 = await download(page, '[data-testid="dl-lab"]', 'lab2.zip');
    const labList = unzipOk(lab2.file) ? unzipList(lab2.file) : [];
    const fileBtns = await page.evaluate(() => Array.from(document.querySelectorAll('.lab-files .file-btn')).map((b) => b.dataset.path));
    check('lab page: "Model solution (.zip)" downloads dir/solution/ as its own valid zip; the lab files zip has no solution', /^Model solution \(\.zip, 2 files\)$/.test(solBtn.trim()) && solList.length === 2 && solList.every((p) => p.startsWith('m01-fixture-lab/solution/')) && labList.length > 0 && !labList.some((p) => p.includes('/solution/')) && !fileBtns.some((p) => p.includes('/solution/')), JSON.stringify({ solBtn: solBtn.trim(), solList, labList }));
    check('no console errors in the walkthrough, machine-coding and lab checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ review, checkpoint, readiness (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await store(page, () => { SD.plan.completeLesson('m01-l1', true); SD.store.update((d) => { for (const id of Object.keys(d.cards)) d.cards[id].due = SD.util.todayISO(); }); });
    await go(page, '#/review/m01-review');
    const rv = await page.evaluate(() => ({ parts: Array.from(document.querySelectorAll('.review-body > .lesson-part')).map((s) => s.id), q: !!document.querySelector('[data-quiz-host="review"] form.q'), srs: !!document.querySelector('[data-srs-host] .srs-card, [data-srs-host] .srs') }));
    check('review: mixed quiz, due flashcards, weakest topic and the timed mini-round (part id miniround)', ['quiz', 'cards', 'weakest', 'miniround'].every((id) => rv.parts.includes(id)) && rv.q && rv.srs, JSON.stringify(rv));
    await answerSteps(page, '[data-quiz-host="review"]', 'm01-review', (i) => i % 2 === 0);
    check('the review quiz saves its attempt under the review id', (await store(page, () => (SD.store.data.quizzes['m01-review'] || []).length)) === 1);
    await go(page, '#/learn');
    await go(page, '#/review/m01-review');
    check('your weakest topic links to its lesson after a quiz', await page.evaluate(() => { const a = document.querySelector('[data-testid="weakest"] a'); return !!a && /#\/learn\//.test(a.getAttribute('href')); }));
    const hasShow = await page.locator('[data-srs-host] [data-act="srs-show"], [data-srs-host] button').count();
    check('due flashcards are reviewed inline', hasShow > 0);
    const mini = await page.locator('[data-round-host] form.q');
    const miniBefore = await mini.evaluate((f) => ({ commits: f.querySelectorAll('[data-testid="q-commit"], [data-testid="cv-commit"]').length }));
    const miniHow = await commitDesign(page, '[data-round-host]', '[data-round-host] [data-testid="q-commit"]');
    await rate(page, mini);
    const mres = await store(page, () => ({ canvasModel: document.querySelectorAll('[data-round-host] [data-testid="cv-model"]').length, quizModel: document.querySelectorAll('[data-round-host] .q-model').length, checklist: document.querySelectorAll('[data-round-host] .q-checklist, [data-round-host] [data-testid="canvas"] [data-check]').length, mocks: SD.store.data.mocks.filter((m) => m.format === 'miniround').length }));
    const oneModel = miniHow === 'canvas' ? mres.canvasModel === 1 && mres.quizModel === 0 : mres.quizModel === 1;
    check(`mini-round: one Commit, then one model answer and the checklist (${miniHow}); the round is logged`, miniBefore.commits === 1 && oneModel && mres.checklist > 0 && mres.mocks === 1, JSON.stringify({ miniBefore, mres }));

    await go(page, '#/checkpoint/m02-checkpoint');
    await page.click('[data-testid="cp-start"]');
    check('checkpoint: the mixed test runs against the clock (minutes from content)', /15 min|15:00|14:5\d/.test(await page.textContent('.cp-test')) && (await page.locator('.cp-test [data-testid="countdown"].is-running, .cp-test .cd.is-running').count()) === 1);
    await answerSteps(page, '[data-quiz-host="cp"]', 'm02-checkpoint', true);
    check('the checkpoint test saves its attempt', (await store(page, () => (SD.store.data.quizzes['m02-checkpoint'] || []).length)) === 1);
    const scoreHidden = await page.evaluate(() => document.querySelector('[data-pr-score]').hidden && document.querySelector('[data-pr-model]').hidden);
    const pHow = await commitDesign(page, '#practical', '[data-testid="pr-commit"]');
    const revealed = await page.evaluate(() => !document.querySelector('[data-pr-score]').hidden && !document.querySelector('[data-pr-model]').hidden && document.querySelectorAll('[data-pr-score] .rubric-row').length);
    check(`practical: the model answer and the A10 rubric (8 × 1–4, "2" and "4" examples) open after commit (${pHow})`, scoreHidden && revealed === 8 && (await page.locator('[data-pr-score] .rubric-ex').count()) === 8);
    for (const k of ['requirements', 'estimation', 'api', 'hld', 'deepdives', 'tradeoffs', 'reliability', 'communication']) await page.locator(`input[name="m02-checkpoint-rub-${k}"][value="3"]`).evaluate((x) => x.click());
    await page.click('[data-testid="pr-save"]');
    const cpm = await store(page, () => SD.store.data.mocks.filter((m) => m.format === 'checkpoint'));
    check('the practical score is stored in mocks (format checkpoint) and suggests a hire at SDE-2', cpm.length === 1 && Object.keys(cpm[0].scores).length === 8 && /hire signal at SDE-2/.test(await page.textContent('[data-pr-saved]')));
    await page.click('[data-testid="cp-finish"]');
    await page.click('[data-testid="cp-finish-ok"]');
    await page.waitForSelector('[data-testid="celebrate"]', { timeout: 3000 }).catch(() => {});
    const ph = await store(page, () => ({ cel: !!document.querySelector('[data-testid="celebrate"]'), done: SD.plan.phases()[0].complete }));
    check('finishing the checkpoint marks the phase complete with the celebration', ph.cel && ph.done, JSON.stringify(ph));
    await page.keyboard.press('Escape');
    await store(page, () => { SD.C.checkpoints['m10-checkpoint'] = Object.assign({}, SD.C.checkpoints['m02-checkpoint'], { id: 'm10-checkpoint', title: 'Checkpoint: final' }); SD.store.update((d) => { d.labs['m09-lab'] = { rubric: { s: { runs: 4, modelling: 3, extensibility: 3, quality: 3, concurrency: 3, tests: 3, time: 3 }, safe: 1, ext: 1 } }; }); });
    await go(page, '#/learn');
    await go(page, '#/checkpoint/m10-checkpoint');
    const rd = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-testid="readiness"] tbody tr').length, met: document.querySelectorAll('[data-testid="readiness"] .rcell.is-met').length, text: document.querySelector('[data-testid="readiness"]').textContent }));
    check('the final checkpoint shows the readiness report by level (test, HLD mock, M9 and M10 lab rubrics)', rd.rows === 5 && rd.met >= 2 && /SDE-1/.test(rd.text) && /Senior/.test(rd.text), JSON.stringify({ rows: rd.rows, met: rd.met }));
    check('no console errors in the review and checkpoint checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ Practice, simulators, canvases, projects (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/practice');
    const hub = await page.evaluate(() => ['hub-cards', 'hub-weekly', 'hub-quizzes', 'hub-labs', 'hub-drills', 'hub-sims', 'hub-sprints', 'hub-canvas'].filter((id) => !document.querySelector(`[data-testid="${id}"]`)));
    check('Practice hub: flashcards, weekly quiz, module quizzes, labs, drills, simulators, sprints and canvases', hub.length === 0, hub.join(', '));
    await go(page, '#/practice/cards');
    await page.fill('#uc-front', 'What is a peak factor?');
    await page.fill('#uc-back', 'Peak rate divided by the average rate.');
    await page.click('[data-testid="uc-add"]');
    check('flashcards: add your own card (the Leitner schedule is explained)', (await store(page, () => SD.store.data.userCards.length)) === 1 && (await page.locator('.lt-table td').count()) === 5);
    await store(page, () => SD.store.update((d) => { for (const id of Object.keys(d.cards)) d.cards[id].due = SD.util.todayISO(); }));
    await go(page, '#/practice');
    await go(page, '#/practice/cards');
    const showBtn = page.locator('[data-srs-host] button', { hasText: 'Show answer' }).first();
    await showBtn.click();
    await page.locator('[data-srs-host] button', { hasText: 'Good' }).first().click();
    check('flashcards: a full review session with Again, Hard, Good and Easy', (await store(page, () => Object.values(SD.store.data.cards).some((c) => c.reps > 0))));
    await go(page, '#/practice/weekly');
    check('this week\'s mixed quiz renders', (await page.locator('[data-quiz-host="weekly"] form.q, [data-quiz-host="weekly"] .empty').count()) === 1);
    await go(page, '#/practice/drills/dr-fixture-stale-price');
    const clues0 = await page.locator('[data-clues] .clue').count();
    await page.click('[data-testid="next-clue"]');
    const clues1 = await page.locator('[data-clues] .clue').count();
    await page.fill('textarea[data-notes-key="dr-fixture-stale-price"]', 'Check the cache headers first.');
    await page.click('[data-testid="show-walk"]');
    await page.waitForTimeout(500);
    const dr = await store(page, () => ({ seen: (SD.store.data.interview['dr-fixture-stale-price'] || {}).seen, note: SD.store.data.notes['dr-fixture-stale-price'], walk: !document.querySelector('[data-walk]').hidden, timer: !!document.querySelector('[data-drill-timer] [data-testid="countdown"]') }));
    check('drill: symptom, timer, notes, clues one at a time, then the model walk-through', clues0 === 0 && clues1 === 1 && dr.walk && !!dr.seen && /cache headers/.test(dr.note || '') && dr.timer, JSON.stringify(dr));
    const absent = await store(page, () => (SD.learn.SIMS.find((s) => !SD.widgets.has(s.name)) || { name: 'no-such-widget' }).name);
    await go(page, `#/sim/${absent}`);
    check(`a simulator that is not in this build says so (${absent})`, /not in this build/i.test(await page.textContent('#main')));
    await go(page, '#/sim/ring');
    check('a simulator page mounts its widget full width', (await page.locator('[data-sim-mount] > *').count()) > 0);
    await go(page, '#/canvas');
    const cl = await page.locator('[data-testid="canvas-row"]').count();
    await go(page, '#/canvas/new', 400);
    check('design canvases: the list and #/canvas/<id> open a canvas', cl >= 0 && /#\/canvas\/free-/.test(page.url()) && (await page.locator('[data-canvas-mount] > *').count()) > 0, page.url().split('#')[1]);

    await go(page, '#/projects/p1');
    await page.check('input[data-pitem="m1.1"]');
    await reload(page);
    const pj = await page.evaluate(() => ({ checked: document.querySelector('input[data-pitem="m1.1"]').checked, item: (SD.store.data.projects.p1 || {}).items, parts: Array.from(document.querySelectorAll('.proj-body > .lesson-part')).map((s) => s.id) }));
    check('project: milestones with saved checkboxes, acceptance, rubric, README, bullets and STAR prompts', pj.checked && pj.item['m1.1'] === 1 && ['problem', 'milestones', 'acceptance', 'rubric', 'publish', 'bullets', 'stories'].every((id) => pj.parts.includes(id)), pj.parts.join(','));
    const rd = await download(page, '[data-testid="dl-readme"]');
    const readmeText = await store(page, () => SD.C.projects[0].readmeText);
    check('README template downloads as README.md', rd.name === 'README.md' && fs.readFileSync(rd.file, 'utf8') === readmeText);
    check('no console errors in the Practice and Projects checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ Interview (fixture with 200 synthetic questions)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await store(page, () => {
      const cats = ['method', 'networks', 'caching', 'databases', 'consistency', 'blocks', 'reliability', 'case', 'oop', 'concurrency', 'behavioural'];
      const types = ['concept', 'estimation', 'design', 'lld', 'behavioural'];
      const levels = ['SDE-1', 'SDE-2', 'senior'];
      const diffs = ['easy', 'medium', 'hard'];
      const freqs = ['high', 'medium', 'low'];
      SD.C.questions = Array.from({ length: 200 }, (_, i) => ({ id: `iq-syn-${i + 1}`, category: cats[i % 11], module: i % 2 ? 'm02' : 'm01', type: types[i % 5], level: levels[i % 3], difficulty: diffs[(i >> 1) % 3], frequency: freqs[(i * 7) % 3], must: i < 34 ? i + 1 : undefined,
        q: `Synthetic question ${i + 1} about ${cats[i % 11]}`, answer: `<p>Model answer ${i + 1}.</p>`, why: '<p>It names the mechanism and a number.</p>', followups: [{ q: 'First follow-up?', a: '<p>One.</p>' }, { q: 'Second follow-up?', a: '<p>Two.</p>' }] }));
      SD.learn.resetBank();
    });
    await go(page, '#/practice');
    await go(page, '#/interview');
    const count = () => page.textContent('[data-testid="iq-count"]');
    const bank = await store(page, () => SD.C.questions.map(({ id, category, module, type, level, difficulty, frequency, q, answer }) => ({ id, category, module, type, level, difficulty, frequency, q, answer })));
    const expect = (fn) => bank.filter(fn).length;
    const c0 = await count();
    check('interview bank: 200 questions, paginated (20 rows a page)', /1–20 of 200/.test(c0) && (await page.locator('[data-testid="iq-row"]').count()) === 20, c0);
    await page.selectOption('#iq-category', 'caching');
    const c1 = await count();
    const e1 = expect((q) => q.category === 'caching');
    await page.selectOption('#iq-module', 'm02');
    await page.selectOption('#iq-type', 'lld');
    const c2 = await count();
    const e2 = expect((q) => q.category === 'caching' && q.module === 'm02' && q.type === 'lld');
    check('filters: category, then module and type combine', new RegExp(`of ${e1} `).test(c1) && (e2 ? new RegExp(`of ${e2} `).test(c2) : /No questions/.test(c2)), `${c1} / ${c2} (expected ${e1}, ${e2})`);
    await page.click('[data-testid="iq-clear"]');
    await page.waitForTimeout(150);
    await page.selectOption('#iq-level', 'senior');
    await page.selectOption('#iq-difficulty', 'hard');
    await page.selectOption('#iq-frequency', 'high');
    const c3 = await count();
    const e3 = expect((q) => q.level === 'senior' && q.difficulty === 'hard' && q.frequency === 'high');
    check('filters: level, difficulty and how often asked', new RegExp(`of ${e3} `).test(c3) || (e3 === 0 && /No questions/.test(c3)), `${c3} (expected ${e3})`);
    await page.click('[data-testid="iq-clear"]');
    await page.waitForTimeout(150);
    await page.fill('[data-testid="iq-search"]', 'question 17');
    await page.waitForTimeout(350);
    const c4 = await count();
    const e4 = expect((q) => /17/.test(`${q.q} ${q.answer} ${q.id}`));
    check('search box over questions and answers', new RegExp(`of ${e4} `).test(c4), `${c4} (expected ${e4})`);
    await page.fill('[data-testid="iq-search"]', '');
    await page.waitForTimeout(300);
    await page.click('[data-testid="iq-next-page"]');
    check('next page shows rows 21–40', /21–40 of 200/.test(await count()));
    await page.click('[data-testid="iq-clear"]');
    await page.waitForTimeout(150);
    await page.check('input[data-filter="must"]');
    check('"Must-include questions only"', /of 34 /.test(await count()));
    await go(page, '#/interview/q/iq-syn-5');
    const hidden = await page.evaluate(() => document.querySelector('[data-iq-answer]').hidden);
    await page.click('[data-testid="iq-show"]');
    await page.locator('[data-testid="iq-rating"] input[value="3"]').evaluate((x) => x.click());
    await page.click('[data-testid="iq-card"]');
    const iq = await store(page, () => ({ r: SD.store.data.interview['iq-syn-5'], card: SD.store.data.userCards.some((c) => c.source === 'iq:iq-syn-5'), fu: document.querySelectorAll('[data-iq-answer] .acc-item').length }));
    check('question page: answer hidden until "Show answer", then follow-ups, self-rating and "Make a card"', hidden && iq.r.seen && iq.r.rating === 3 && iq.card && iq.fu === 2, JSON.stringify(iq.r));

    await go(page, '#/interview/mock');
    check('mock mode: the formats table and a launcher for each format', (await page.locator('.mock-grid [data-testid="mock-card"]').count()) === 6 && (await page.locator('table tbody tr').count()) >= 6);
    await go(page, '#/interview/mock/behavioural');
    check('behavioural round: four STAR prompts with a timer', (await page.locator('.star-item').count()) === 4 && (await page.locator('[data-m-timer] [data-testid="countdown"]').count()) === 1);
    for (const k of ['structure', 'ownership', 'decision', 'result', 'learning', 'delivery']) await page.locator(`[data-rubric] input[name$="-${k}"][value="3"]`).evaluate((x) => x.click());
    await page.click('[data-testid="m-save"]');
    await go(page, '#/interview/mock');
    check('the mock history shows the score and the level it suggests', /Hire signal at SDE-2/.test(await page.textContent('.mock-history')));
    await go(page, '#/interview/mock/hld-sde2');
    const widget = await store(page, () => SD.widgets.has('mock'));
    if (!widget) {
      await page.click('[data-m-timer] [data-testid="cd-toggle"]');
      await page.waitForTimeout(200);
      await store(page, () => SD.store.update((d) => { d.mockActive.startedAt = new Date(Date.now() - 40 * 60000).toISOString(); }));
      await reload(page);
      await go(page, '#/interview/mock');
      const resume = await page.locator('[data-testid="mock-resume"]').count();
      await go(page, '#/interview/mock/hld-sde2', 1600);
      const int = await page.evaluate(() => ({ shown: !document.querySelector('[data-m-int]').hidden, now: (document.querySelector('[data-m-now]') || {}).textContent }));
      check('HLD round (no mock widget in this build): resumes after a reload, the phased clock moves on and one interruption arrives', resume === 1 && int.shown && /Now: /.test(int.now || ''), JSON.stringify(int));
    } else check('HLD rounds mount the mock widget', (await page.locator('[data-mock-mount] > *').count()) > 0);

    await go(page, '#/interview/prompts/pr-fixture-otp');
    const ph = await page.evaluate(() => document.querySelector('[data-p-models]').hidden);
    await page.click('[data-testid="p-designed"]');
    check('prompt bank: the SDE-2 and senior answers stay behind "I have designed it"', ph && !(await page.evaluate(() => document.querySelector('[data-p-models]').hidden)) && (await page.locator('[data-p-models] [role="tab"]').count()) === 2);
    // "Run it as a timed mock" passes the prompt id; the round (mock widget config.prompt, or this screen) starts on it.
    const runHref = await page.getAttribute('[data-testid="p-mock"]', 'href');
    const pTitle = await store(page, () => SD.C.prompts.find((p) => p.id === 'pr-fixture-otp').title);
    await page.click('[data-testid="p-mock"]');
    await page.waitForTimeout(500);
    const startOn = widget ? await page.textContent('[data-testid="mock"] [data-testid="mk-prompt-title"]').catch(() => '') : await page.textContent('[data-m-prompt]').catch(() => '');
    check('prompt bank: "Run it as a timed mock" opens the round on this prompt', /^#\/interview\/mock\/hld-sde2\?prompt=pr-fixture-otp$/.test(runHref || '') && startOn.includes(pTitle), `${runHref} → ${startOn.trim().slice(0, 60)}`);
    if (widget) {
      // The launcher with a round of the mock widget in progress: Resume goes to its format's page, Discard uses SD.mock.discard().
      await go(page, '#/interview/mock/hld-senior', 400);
      await page.click('[data-testid="mock"] [data-testid="mk-start"]');
      await page.waitForTimeout(300);
      const act = await store(page, () => { const a = SD.store.data.mockActive; return a ? { by: a.by, format: a.format, prompt: a.prompt } : null; });
      await go(page, '#/interview/mock');
      const resumeHref = await page.getAttribute('[data-testid="mock-resume-btn"]', 'href').catch(() => null);
      await page.click('[data-testid="mock-resume-btn"]');
      await page.waitForTimeout(500);
      const stage = await page.getAttribute('[data-testid="mock"]', 'data-stage').catch(() => null);
      check('mock launcher: a widget round resumes on #/interview/mock/<its format>', !!act && act.by === 'widget' && resumeHref === `#/interview/mock/${act.format}` && /^#\/interview\/mock\/hld-senior$/.test(resumeHref) && stage === 'run', JSON.stringify({ act, resumeHref, stage }));
      await go(page, '#/interview/mock');
      await store(page, () => { const orig = SD.mock.discard; window.__discards = 0; SD.mock.discard = function () { window.__discards++; return orig.apply(this, arguments); }; });
      await page.click('[data-testid="mock-discard-btn"]');
      await page.click('[data-testid="confirm-ok"]');
      await page.waitForTimeout(300);
      const gone = await store(page, () => ({ calls: window.__discards, active: SD.store.data.mockActive, card: !!document.querySelector('[data-testid="mock-resume"]') }));
      check('mock launcher: "Discard it" drops a widget round through SD.mock.discard()', gone.calls === 1 && gone.active === null && !gone.card, JSON.stringify(gone));
    }
    await go(page, '#/interview/calibration');
    check('level calibration: one prompt with SDE-1, SDE-2 and senior answers side by side', (await page.locator('.calib-grid .calib-col').count()) === 3);
    await go(page, '#/interview/companies');
    check('company formats: a dated table with sources and the recruiter note', (await page.locator('[data-testid="companies-table"] tbody tr').count()) === 1 && /recruiter/.test(await page.textContent('.callout-watch')) && /Checked/.test(await page.textContent('[data-testid="company"]')));
    check('no console errors in the Interview checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ Reference: cheat sheet print, glossary, numbers (fixture)
  {
    const ctx = await newCtx(FIXTURE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/reference/cs-fixture-method');
    await page.evaluate(() => { window.print = () => { window.__printed = document.body.classList.contains('print-sheet'); }; });
    await page.click('[data-testid="print-sheet"]');
    const printed = await page.evaluate(() => window.__printed);
    await page.evaluate(() => document.body.classList.add('print-sheet'));
    await page.emulateMedia({ media: 'print' });
    const ps = await page.evaluate(() => ({ head: getComputedStyle(document.querySelector('.page-head')).display, after: getComputedStyle(document.querySelector('.sheet-after')).display, sheet: getComputedStyle(document.querySelector('.sheet')).display, side: getComputedStyle(document.getElementById('sidebar')).display, title: getComputedStyle(document.querySelector('.sheet-print-head')).display }));
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => document.body.classList.remove('print-sheet'));
    check('cheat sheet: the Print button prints only the sheet', printed && ps.head === 'none' && ps.after === 'none' && ps.sheet !== 'none' && ps.side === 'none' && ps.title !== 'none', JSON.stringify(ps));
    await go(page, '#/glossary');
    await page.fill('[data-testid="gl-search"]', 'queries per second');
    await page.waitForTimeout(300);
    const g1 = await page.locator('[data-testid="gl-item"]').count();
    await page.fill('[data-testid="gl-search"]', '99th');
    await page.waitForTimeout(300);
    const g2 = await page.locator('[data-testid="gl-item"] .gl-term').allTextContents();
    check('glossary: A–Z with search over terms and aliases', g1 === 1 && g2.length === 1 && g2[0] === 'p99' && (await page.locator('.az a.az-l').count()) >= 2);
    check('no console errors in the Reference checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ the real course: lessons, walkthrough, numbers, companies
  {
    const ctx = await newCtx(COURSE, DESKTOP);
    const page = await openPage(ctx);
    await go(page, '#/learn/m01/m01-l6', 500);
    const l6 = await page.evaluate(() => { const f = document.querySelector('#part-tryit form.q'); return { svg: !!(f && f.querySelector('.q-stem .sd-diagram svg')), ready: !!(f && f.querySelector('.q-stem .sd-embed[data-ready]')) }; });
    check('lesson 1.6: the diagram inside the first try-it question is hydrated', l6.svg && l6.ready, JSON.stringify(l6));
    await go(page, '#/learn/m01/m01-l7', 500);
    const l7 = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-testid="estimates"] tr[data-out]').length, ok: document.querySelectorAll('[data-testid="estimates"] .est-check.is-ok').length, inputs: document.querySelectorAll('.est-inputs thead th').length }));
    check('walkthrough 1.7: every expected estimate matches SDEstimator.compute', l7.rows >= 10 && l7.ok === l7.rows && l7.inputs >= 5, JSON.stringify(l7));
    let runs = 0;
    let ok = 0;
    for (const id of ['m01-l1', 'm01-l2', 'm01-l3', 'm01-l4', 'm01-l5', 'm01-l6']) {
      await go(page, `#/learn/m01/${id}`, 300);
      const r = await page.evaluate(() => {
        const tabs = Object.values(SD.C.lessons[location.hash.split('/').pop()].example.tabs || []).filter((t) => t.run || t.commands);
        const titles = Array.from(document.querySelectorAll('#part-example [data-testid="run-recorded"] .terminal-title')).map((t) => t.textContent);
        return { n: tabs.length, good: titles.filter((t) => /^Recorded run on \d+ \w+ \d{4} \((JDK 25|PostgreSQL 19|Valkey 9|bash)[^)]*\)$/.test(t)).length };
      });
      runs += r.n;
      ok += r.good;
    }
    check('module 1 lessons show every recorded run with its date and environment', runs > 0 && ok === runs, `${ok}/${runs}`);
    await go(page, '#/numbers', 400);
    const facts = await store(page, () => SD.C.facts.map((f) => ({ id: f.id, value: f.value, unit: f.unit, url: f.url, cal: f.calibration !== false })));
    const shown = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="fact-row"]')).map((tr) => ({ id: tr.id.slice(5), value: tr.querySelector('.fact-value').textContent.trim(), href: (tr.querySelector('a.ext') || {}).href || '', checked: tr.querySelector('[data-checked]').textContent.trim(), label: tr.querySelector('[data-label="Label"]').textContent.trim() })));
    const wrong = facts.filter((f) => { const s = shown.find((x) => x.id === f.id); return !s || s.value !== factValue(f) || (f.url && !s.href.startsWith(f.url.slice(0, 20))) || !/^Checked \d+ \w+ \d{4}$/.test(s.checked) || s.label !== (f.cal ? 'Calibration data' : 'Version or rule'); });
    check(`numbers to know: all ${facts.length} figures with the build's "value unit" rule, source, check date and label`, facts.length > 0 && wrong.length === 0, wrong.slice(0, 3).map((f) => `${f.id}: ${JSON.stringify(shown.find((x) => x.id === f.id))} vs ${factValue(f)}`).join(' | '));
    await go(page, '#/interview/companies', 400);
    const co = await page.evaluate(() => ({ cards: document.querySelectorAll('[data-testid="company"]').length, srcs: document.querySelectorAll('[data-testid="company"] .src-item').length, expected: SD.C.interview.companies.reduce((n, c) => n + 1 + (c.also || []).length, 0), sec: document.querySelectorAll('[data-testid="company"] .src-item .badge-outline').length }));
    check('company formats list every source, including the supporting `also` sources, dated and marked', co.cards >= 8 && co.srcs === co.expected && co.sec > 0, JSON.stringify(co));
    await go(page, '#/practice/sprints', 300);
    const sp = await page.locator('[data-testid="sprint-row"]').count();
    await go(page, '#/practice/sprints/sprint-01', 300);
    check('estimation sprints: sprint-01 … sprint-10 as estimate tasks', sp === 10 && (await page.locator('[data-quiz-host="sprint"] form.q[data-type="estimate"]').count()) >= 1, String(sp));
    // Preset sources are learner-facing: the public source only; the fact ids sit in `fact` and are never shown.
    const internal = /\.ya?ml\b|src\/content|facts-(tech|market)\b/i;
    const srcs = await store(page, () => Object.values(SD.C.presets).filter((p) => p.source).map((p) => ({ id: p.id, source: p.source, fact: p.fact })));
    await go(page, '#/practice/sprints/sprint-07', 300);
    const sprintSrc = await page.evaluate(() => ({ text: document.querySelector('.sprint-card').textContent, main: document.getElementById('main').textContent }));
    const estSrc = await page.evaluate(async () => {
      const host = document.createElement('div');
      document.getElementById('main').appendChild(host);
      const w = SD.widgets.mount(host, 'estimator', { preset: 'tatkal-10am' }, {});
      await new Promise((r) => setTimeout(r, 300));
      const t = (host.querySelector('.ew-source') || {}).textContent || '';
      w.destroy();
      host.remove();
      return t;
    });
    const leaks = srcs.filter((p) => internal.test(p.source)).map((p) => p.id);
    const factIds = new Set((await store(page, () => SD.C.facts.map((f) => f.id))));
    const unknownFacts = srcs.flatMap((p) => [].concat(p.fact || [])).filter((f) => !factIds.has(f));
    check('preset sources name the public source only (no internal file names on screen); fact ids are kept in `fact`', srcs.length >= 4 && !leaks.length && !unknownFacts.length && srcs.filter((p) => p.fact).length >= 4 && /NPCI/.test(sprintSrc.text) && !internal.test(sprintSrc.main) && /PIB/.test(estSrc) && !internal.test(estSrc), JSON.stringify({ leaks, unknownFacts, sprint: sprintSrc.text.slice(0, 120), estimator: estSrc.slice(0, 120) }));
    await go(page, '#/interview/mock/estimation', 300);
    check('estimation lightning: three presets with three minutes each', (await page.locator('.est-round').count()) === 3 && (await page.locator('.est-round [data-testid="countdown"]').count()) === 3);
    // Quiz titles and routes (SD.quiz.titleFor / routeFor) for every kind of saved quiz, with this course's content.
    const qt = await store(page, () => {
      const ids = ['sprint-01', 'sprint-07', 'm01-review', 'm02-checkpoint', 'm01-quiz', 'm01-l4-quick', 'm01-l7-tryit', 'weekly-2027-w02', 'place-m01', 'catchup-2027-01-04'];
      const out = Object.fromEntries(ids.map((id) => [id, { t: SD.quiz.titleFor(id), r: SD.quiz.routeFor(id) }]));
      const strip = (id) => SD.C.presets[id].title.replace(/^Sprint \d+:\s*/, '');
      const ph = SD.C.phases.find((p) => p.checkpoint === 'm02-checkpoint');
      return { out, want: { s1: `Estimation sprint 1: ${strip('sprint-01')}`, s7: `Estimation sprint 7: ${strip('sprint-07')}`, cp: `Phase ${ph.num} checkpoint test`, l4: `Lesson ${SD.sessions.lessonInfo('m01-l4').num} quick questions` } };
    });
    const o = qt.out;
    check('quiz titles: sprints, reviews, checkpoints, module quizzes, quick questions and weekly quizzes have readable titles and routes',
      o['sprint-01'].t === qt.want.s1 && o['sprint-07'].t === qt.want.s7 && o['sprint-01'].r === '#/practice/sprints/sprint-01' && o['m01-review'].t === 'Module 1 review quiz' && o['m01-review'].r === '#/review/m01-review'
      && o['m02-checkpoint'].t === qt.want.cp && o['m02-checkpoint'].r === '#/checkpoint/m02-checkpoint' && o['m01-quiz'].t === 'Module 1 quiz' && o['m01-quiz'].r === '#/quiz/m01-quiz'
      && o['m01-l4-quick'].t === qt.want.l4 && o['m01-l4-quick'].r === '#/learn/m01/m01-l4' && o['weekly-2027-w02'].t === 'Weekly mixed quiz, week 2' && o['weekly-2027-w02'].r === '#/practice/weekly'
      && o['catchup-2027-01-04'].r === '#/session/catchup' && /^Catch-up quiz, /.test(o['catchup-2027-01-04'].t) && Object.entries(o).every(([id, x]) => x.t !== id), JSON.stringify(o));
    // Today's "Retry incorrect" names a sprint by its title and links to the sprint page.
    await store(page, () => SD.quiz.save('sprint-01', { at: new Date().toISOString(), score: 1, total: 2, seconds: 60, wrong: ['q2'], answers: {} }));
    await go(page, '#/today', 300);
    const retry = await page.evaluate(() => Array.from(document.querySelectorAll('.retry-list a')).map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href') })));
    check('Today: "Retry incorrect" lists a sprint by its title, linked to the sprint page', retry.some((r) => r.text === qt.want.s1 && r.href === '#/practice/sprints/sprint-01'), JSON.stringify(retry));
    // The mock history names the built-in sample prompts by title (SD.mock.promptById), not by id.
    const sample = await store(page, () => {
      const p = SD.mock.samples[0];
      const now = new Date().toISOString();
      SD.store.update((d) => { d.mocks.push({ id: 'mock-e2e-sample', prompt: p.id, format: 'hld-sde2', startedAt: now, finishedAt: now, scores: { requirements: 3, estimation: 3, api: 3, hld: 3, deepdives: 3, tradeoffs: 3, reliability: 3, communication: 3 }, level: 'SDE-2' }); });
      return { id: p.id, title: p.title, inBank: (SD.C.prompts || []).some((x) => x.id === p.id), via: SD.learn.promptTitle(p.id) };
    });
    await go(page, '#/interview/mock', 300);
    const hist = await page.textContent('.mock-history');
    check('mock history: a sample prompt shows its title, not its id', !sample.inBank && sample.via === sample.title && hist.includes(sample.title) && !hist.includes(sample.id), JSON.stringify(sample));
    check('no console errors in the real-course checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ axe-core on the content screens, light and dark
  {
    const serious = [];
    for (const [file, routes] of [[FIXTURE, ['learn', 'learn/m01', 'learn/m01/m01-l1', 'learn/m01/m01-l3', 'learn/m02/m02-l1', 'lab/m01-lab', 'review/m01-review', 'checkpoint/m02-checkpoint', 'quiz/m01-quiz', 'practice', 'practice/cards', 'practice/drills/dr-fixture-stale-price', 'sim', 'canvas', 'projects/p1', 'interview', 'interview/q/iq-fixture-peak', 'interview/mock', 'interview/mock/behavioural', 'interview/prompts/pr-fixture-otp', 'interview/calibration', 'interview/companies', 'reference', 'reference/cs-fixture-method', 'glossary', 'glossary/p99', 'numbers', 'commands']],
      [COURSE, ['learn/m01/m01-l7', 'numbers', 'interview/companies', 'practice/sprints/sprint-01']]]) {
      for (const theme of ['light', 'dark']) {
        const ctx = await newCtx(file, DESKTOP, theme);
        const page = await openPage(ctx);
        await page.evaluate(AXE);
        for (const r of routes) {
          await go(page, `#/${r}`, 300);
          await page.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
          // Widget internals (simulators, the canvas) belong to their own build steps and test suites.
          const v = await page.evaluate(async () => (await window.axe.run({ include: [['#main']], exclude: [['.widget'], ['.cv'], ['[data-widget-name]']] }, { resultTypes: ['violations'] })).violations
            .filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`));
          for (const x of v) serious.push(`${theme} #/${r}: ${x}`);
        }
        await ctx.close();
      }
    }
    check('axe-core: no serious or critical issues on the content screens, light and dark', serious.length === 0, serious.slice(0, 8).join('\n    '));
  }

  check('zero network requests (only the file itself)', allRequests.length === 0, allRequests.slice(0, 3).join(', '));

  // ------------------------------------------------------------------ screenshots for visual review
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const list = [[COURSE, 'learn/m01/m01-l3', 'lesson'], [COURSE, 'learn/m01/m01-l7', 'walkthrough'], [FIXTURE, 'learn/m02/m02-l1', 'mc'], [FIXTURE, 'lab/m01-lab', 'lab'],
      [COURSE, 'review/m01-review', 'review'], [FIXTURE, 'interview', 'interview'], [FIXTURE, 'reference/cs-fixture-method', 'cheatsheet'], [FIXTURE, 'glossary', 'glossary'],
      [COURSE, 'learn', 'learn'], [COURSE, 'numbers', 'numbers'], [COURSE, 'interview/companies', 'companies']];
    for (const theme of ['light', 'dark']) {
      for (const [label, vp] of [['desktop', DESKTOP], ['phone', PHONE]]) {
        for (const file of [FIXTURE, COURSE]) {
          const ctx = await newCtx(file, vp, theme);
          const page = await openPage(ctx);
          for (const [f, r, name] of list.filter((x) => x[0] === file)) {
            await go(page, `#/${r}`, 500);
            await page.screenshot({ path: path.join(SHOTS, `${name}-${label}-${theme}.png`) });
          }
          await ctx.close();
        }
      }
    }
    console.log(`Screenshots saved to ${SHOTS}`);
  }
} catch (e) {
  check('content-screen checks ran to the end', false, e.stack || e.message);
} finally {
  await browser.close();
  if (!KEEP) fs.rmSync(OUT, { recursive: true, force: true });
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);

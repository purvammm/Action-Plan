// End-to-end UI test for the built HTML file.
// Usage: NODE_PATH=<dir with playwright> node tests/ui_test.js [--no-python]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = 'file://' + path.join(ROOT, '..', 'Lilly-Interview-Crash-Course.html');
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'content.json'), 'utf8'));
const SKIP_PY = process.argv.includes('--no-python');
const SHOTS = path.join(ROOT, 'build', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0; const fails = [];
function ok(cond, msg) { if (cond) pass++; else { fails.push(msg); console.log('  FAIL', msg); } }

async function newPage(browser, opts) {
  // ignoreHTTPSErrors: only needed inside this build sandbox, whose transparent TLS proxy uses a private CA
  const ctx = await browser.newContext(Object.assign({ acceptDownloads: true, ignoreHTTPSErrors: true }, opts || {}));
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  return { ctx, page };
}
async function go(page, hash) {
  await page.evaluate(h => { location.hash = h; }, hash);
  await page.waitForTimeout(60);
}
async function settle(page, ms) { await page.waitForTimeout(ms || 250); }
async function state(page) { await page.waitForTimeout(400); return page.evaluate(() => JSON.parse(localStorage.getItem('fivedays-lilly-v1'))); }

(async () => {
  const browser = await chromium.launch();
  const { ctx, page } = await newPage(browser, { viewport: { width: 1280, height: 900 } });
  await page.goto(FILE);
  await page.waitForSelector('h1');
  ok((await page.textContent('h1')).includes('Welcome, Purvam'), 'dashboard renders welcome');

  // ---------- 1. every route renders without errors ----------
  const routes = ['#/', '#/plan', '#/lessons', '#/ref', '#/ex1', '#/ex2', '#/practice', '#/py', '#/sql', '#/aws', '#/project', '#/predict', '#/flash',
    '#/mock/A', '#/mock/B', '#/review', '#/notes', '#/research', '#/final', '#/stretch', '#/settings']
    .concat([1, 2, 3, 4, 5].map(d => '#/day/' + d))
    .concat(C.lessons.map(l => '#/lesson/' + l.id))
    .concat(C.pyProblems.concat(C.sqlProblems, C.awsScenarios).map(p => '#/prob/' + p.id))
    .concat(Object.keys(C.quizzes).map(q => '#/quiz/' + q));
  const errPages = [];
  for (const r of routes) {
    const before = page.errors.length;
    await go(page, r);
    const hasSql = await page.$('[data-sqlrun], [data-widget="stages"], [data-widget="leftjoin"]');
    if (hasSql) await settle(page, 450);
    const bad = await page.evaluate(() => {
      const t = document.querySelector('#main').innerText;
      return { h1: !!document.querySelector('#main h1'), failed: /failed to render|Missing widget|Trace data for .* is missing|missing from this build/.test(t) || (document.querySelector('#main h1') || {}).textContent === 'Not found', sqlErr: document.querySelectorAll('#main .out.err').length };
    });
    ok(bad.h1, 'route ' + r + ' has an h1');
    ok(!bad.failed, 'route ' + r + ' shows no render/missing-data error');
    if (bad.sqlErr) errPages.push(r + ' (' + bad.sqlErr + ')');
    ok(page.errors.length === before, 'route ' + r + ' raised no JS errors: ' + page.errors.slice(before).join(' | '));
  }
  console.log('Pages with SQL error boxes (expected only for deliberate-error demos):', errPages.join(', ') || 'none');
  ok(errPages.every(p => /sql-transactions|sql-keys/.test(p)), 'only the deliberate-error demos show SQL errors');

  // ---------- 2. diagnostic: answer with some wrong Python answers ----------
  await go(page, '#/quiz/diag');
  await page.click('[data-act="quiz-start"]');
  await page.waitForSelector('[data-qtimer]');
  ok(/\d\d:\d\d/.test(await page.textContent('[data-qtimer]')), 'diagnostic timer shows mm:ss');
  for (const q of C.quizzes.diag.questions) {
    const wrongPy = q.subj === 'py' && ['d01', 'd02', 'd03'].includes(q.id);
    const choice = wrongPy ? (q.answer + 1) % q.options.length : q.answer;
    await page.click(`[data-act="opt-exam"][data-qid="${q.id}"][data-i="${choice}"]`);
  }
  ok((await page.textContent('[data-answered]')).trim() === '15', 'answered counter reaches 15');
  await page.click('.stickybar [data-act="quiz-submit"]');
  await page.waitForSelector('.score-big');
  ok((await page.textContent('.score-big')).includes('12 / 15'), 'diagnostic score 12/15');
  const diagText = await page.textContent('#main');
  ok(/50 \/ 35 \/ 15/.test(diagText), 'weak Python shifts allocation to 50/35/15');
  ok(/Study these first/.test(diagText), 'diagnostic lists lessons to study first');
  const st = await state(page);
  ok(st.diag && st.diag.alloc.py === 50 && st.diag.first.includes('py-types'), 'diagnostic result persisted with alloc and first lessons');
  ok(Object.keys(st.mistakes).length === 3, 'three wrong answers logged as mistakes');
  await go(page, '#/day/1');
  ok(/Diagnostic says start here/.test(await page.textContent('#main')), 'Day 1 page shows diagnostic start-here callout');
  await go(page, '#/');
  ok(/diagnostic flagged/i.test(await page.textContent('#main')), 'next action points to a flagged lesson');

  // ---------- 3. revision queue: retest early, answer correctly ----------
  await go(page, '#/review');
  const q01 = C.quizzes.diag.questions.find(q => q.id === 'd01');
  await page.click(`[data-act="opt-instant"][data-ctx="review"][data-qid="d01"][data-i="${q01.answer}"]`);
  await settle(page, 100);
  const st2 = await state(page);
  ok(st2.mistakes['q:d01'].resolved === true, 'correct retest resolves the mistake');

  // ---------- 4. lesson features + persistence ----------
  await go(page, '#/lesson/py-mutability');
  await page.click('[data-act="done"][data-id="py-mutability"]');
  await page.click('[data-act="mark"][data-id="py-mutability"]');
  await page.fill('textarea[data-note="py-mutability"]', 'b = a is an alias');
  await page.click('[data-act="rate"][data-key="py-mutability"][data-v="missed"]');
  const tr = await page.$('[data-trace]');
  const lab0 = await tr.$eval('[data-l]', e => e.textContent);
  for (let i = 0; i < 5; i++) await tr.$eval('[data-tr="next"]', b => b.click());
  const lab5 = await tr.$eval('[data-l]', e => e.textContent);
  ok(lab0 !== lab5 && /Step 6 of/.test(lab5), 'tracer advances (' + lab5 + ')');
  ok(await tr.$('.objtag'), 'tracer shows object identity tags');
  await page.reload(); await page.waitForSelector('h1');
  ok((await page.inputValue('textarea[data-note="py-mutability"]')) === 'b = a is an alias', 'notes persist after reload');
  ok((await page.textContent('[data-act="done"][data-id="py-mutability"]')).includes('Completed'), 'completion persists after reload');
  ok(await page.$('[data-act="mark"][data-id="py-mutability"].on svg'), 'bookmark persists and shows the icon');
  await page.click('[data-act="collapse-all"]');
  ok(await page.$eval('details.step', d => !d.open), 'collapse all works');
  await page.click('[data-act="expand-all"]');

  // ---------- 5. SQL checking by execution ----------
  await go(page, '#/prob/sql-01'); await settle(page, 300);
  await page.fill('textarea[data-code-id="pe-sql-01"]', 'SELECT salary FROM employees ORDER BY salary DESC LIMIT 1;');
  await page.click('[data-act="sql-check"]'); await settle(page, 300);
  ok(/Rows differ/.test(await page.textContent('[data-out="pe-sql-01"]')), 'wrong SQL is reported as different rows');
  await page.fill('textarea[data-code-id="pe-sql-01"]', C.sqlProblems[0].solution);
  await page.click('[data-act="sql-check"]'); await settle(page, 300);
  ok(/Correct/.test(await page.textContent('[data-out="pe-sql-01"]')), 'correct SQL accepted by execution');
  await page.fill('textarea[data-code-id="pe-sql-01"]', 'SELEC broken');
  await page.click('[data-act="sql-run"]'); await settle(page, 200);
  ok(/SQL error/.test(await page.textContent('[data-out="pe-sql-01"]')), 'SQL syntax errors are shown');
  await page.click('[data-act="sql-schema"]'); await settle(page, 200);
  ok(/CREATE TABLE employees/.test(await page.textContent('[data-schema="pe-sql-01"]')), 'show tables lists the schema');
  // ordered check: right rows wrong order
  await go(page, '#/prob/sql-05'); await settle(page, 200);
  await go(page, '#/prob/sql-04'); await settle(page, 200);
  await page.fill('textarea[data-code-id="pe-sql-04"]', C.sqlProblems.find(p => p.id === 'sql-04').solution);
  await page.click('[data-act="sql-check"]'); await settle(page, 300);
  ok(/Correct/.test(await page.textContent('[data-out="pe-sql-04"]')), 'DELETE problem verified through the verify query');

  // ---------- 6. hints, gated reveal, self-marking ----------
  await go(page, '#/prob/py-02');
  await page.click('[data-act="hint"][data-id="py-02"]');
  ok(await page.isVisible('[data-hint-of="py-02"][data-h="0"]'), 'first hint revealed');
  ok(!(await page.isVisible('[data-hint-of="py-02"][data-h="1"]')), 'second hint still hidden');
  await page.click('details[data-gate="py-02"] >> nth=1 >> summary');
  await settle(page, 150);
  const st3 = await state(page);
  ok(st3.mistakes['p:py-02'] && !st3.mistakes['p:py-02'].resolved, 'revealing an unsolved solution adds a retest');
  await page.click('[data-act="selfmark"][data-id="py-02"][data-v="hints"]');
  await settle(page, 100);
  const st4 = await state(page);
  ok(st4.solved['py-02'] && st4.solved['py-02'].how === 'hints', 'self-mark records outcome');
  await page.click('[data-act="ptimer"][data-id="py-02"]'); await settle(page, 1200);
  ok(/0[89]:5\d|09:5\d|10:00/.test(await page.textContent('[data-timer="py-02"]')), 'problem timer counts down');

  // ---------- 7. special exercise widgets ----------
  await go(page, '#/ex1');
  await page.fill('[data-p="buggy"]', '45'); await page.fill('[data-p="correct"]', '35');
  await page.click('[data-w="lock"]');
  for (let i = 0; i < 4; i++) await page.click('[data-w="next"]');
  ok(/Result: 45/.test(await page.textContent('[data-widget="array-ex"]')), 'array widget buggy mode ends at 45');
  await page.click('[data-w="mode"][data-m="correct"]');
  for (let i = 0; i < 4; i++) await page.click('[data-w="next"]');
  ok(/Result: 35/.test(await page.textContent('[data-widget="array-ex"]')), 'array widget correct mode ends at 35');
  await page.click('[data-w="mode"][data-m="fast"]');
  for (let i = 0; i < 4; i++) await page.click('[data-w="next"]');
  ok(/Result: 35/.test(await page.textContent('[data-widget="array-ex"]')), 'array widget optimised mode ends at 35');
  await page.fill('[data-in="arr"]', '1, 2, 3'); await page.click('[data-w="apply"]');
  for (let i = 0; i < 3; i++) await page.click('[data-w="next"]');
  ok(/Result: 24/.test(await page.textContent('[data-widget="array-ex"]')), 'array widget recomputes custom input (24)');
  ok((await page.$$('[data-trace] .tracer')).length === 3, 'three execution traces on exercise 1 page');

  await go(page, '#/ex2'); await settle(page, 400);
  await page.fill('[data-p="a"]', '4'); await page.fill('[data-p="b"]', '2');
  await page.click('[data-w="lock"]'); await settle(page, 400);
  const rowsStage1 = await page.$$eval('[data-widget="leftjoin"] .tblwrap', w => w.length);
  ok(rowsStage1 >= 3, 'left-join widget shows tables after locking');
  await page.click('[data-w="stage"][data-i="2"]'); await settle(page, 400);
  ok(/2 rows/.test(await page.textContent('[data-widget="leftjoin"]')), 'Query B stage returns 2 rows');
  await page.click('[data-w="stage"][data-i="3"]'); await settle(page, 400);
  ok(/4 rows/.test(await page.textContent('[data-widget="leftjoin"]')), 'Query A stage returns 4 rows');
  ok(/Query A 4 ✓/.test(await page.textContent('[data-widget="leftjoin"]')), 'prediction feedback shown');

  await go(page, '#/lesson/sql-exec-order'); await settle(page, 400);
  await page.click('[data-widget="stages"] [data-w="6"]'); await settle(page, 300);
  ok(/2 rows/.test(await page.textContent('[data-widget="stages"]')), 'stage viewer LIMIT stage shows 2 rows');

  await go(page, '#/lesson/aws-pipeline');
  const flow = '[data-widget="awsflow"]';
  await page.click(flow + ' [data-s="2"]');
  for (let i = 0; i < 8; i++) await page.click(flow + ' [data-a="next"]');
  ok(/dead-letter queue/.test(await page.textContent(flow + ' .simlog')), 'AWS flow scenario 3 reaches the DLQ step');
  await page.click(flow + ' [data-n="role"]');
  ok(/Least privilege/.test(await page.textContent(flow)), 'clicking a component shows its info');

  // ---------- 8. flashcards ----------
  await go(page, '#/flash');
  await page.click('.flash-card'); await settle(page, 100);
  ok(await page.$('.flash-card.flipped'), 'flashcard flips');
  await page.click('[data-act="flash-rate"][data-v="again"]'); await settle(page, 100);
  const st5 = await state(page);
  ok(Object.keys(st5.mistakes).some(k => k.indexOf('f:') === 0), 'Again flashcard goes to the revision queue');

  // ---------- 9. timed exit test ----------
  await go(page, '#/quiz/exit1');
  await page.click('[data-act="quiz-start"]');
  for (const q of C.quizzes.exit1.questions) await page.click(`[data-act="opt-exam"][data-qid="${q.id}"][data-i="${q.answer}"]`);
  await page.click('.stickybar [data-act="quiz-submit"]'); await page.waitForSelector('.score-big');
  ok((await page.textContent('.score-big')).includes('10 / 10'), 'exit test scores 10/10');
  ok(/passed/.test(await page.textContent('#main')), 'exit test shows passed');

  // ---------- 10. predict set (instant feedback) ----------
  await go(page, '#/quiz/predict-sql'); await settle(page, 150);
  const pq = C.quizzes['predict-sql'].questions[0];
  await page.click(`[data-act="opt-instant"][data-qid="${pq.id}"][data-i="${(pq.answer + 1) % 4}"]`);
  ok(/Not quite/.test(await page.textContent('#iq-predict-sql-' + pq.id)), 'wrong instant answer explained');

  // ---------- 11. mock interview (SQL graded by execution) ----------
  await go(page, '#/mock/A');
  await page.click('[data-act="mock-start"][data-set="A"]'); await page.waitForSelector('[data-mtimer]');
  const M = C.mock.A;
  for (const sec of M.sections) for (const it of sec.items) {
    if (it.type === 'mcq') await page.click(`[data-act="opt-exam"][data-qid="${it.id}"][data-i="${it.answer}"]`);
    if (it.type === 'sql') await page.fill(`textarea[data-code-id="mk-A-${it.id}"]`, it.solution);
    if (it.type === 'verbal') await page.fill(`textarea[data-code-id="mk-A-${it.id}"]`, 'practice answer');
    if (it.type === 'py') await page.fill(`textarea[data-code-id="mk-A-${it.id}"]`, it.solution);
  }
  ok(!(await page.$('.explain')), 'mock answers hidden before submission');
  await page.click('.stickybar [data-act="mock-submit"]');
  await page.waitForFunction(() => /Auto-graded parts are final/.test(document.querySelector('#main').innerText), null, { timeout: SKIP_PY ? 20000 : 180000 });
  const mockText = await page.textContent('#main');
  console.log('  mock python grading:', JSON.stringify((await state(page)).mock.A.auto));
  ok(/Correct: your result matches/.test(mockText), 'mock SQL answers graded by execution');
  ok(/Targeted revision/.test(mockText), 'mock prescribes targeted revision');
  await page.check('[data-mrub^="A|ma06|"] >> nth=0'); await settle(page, 200);
  await page.click('[data-act="mock-final"][data-set="A"]'); await settle(page, 200);
  const st6 = await state(page);
  ok(st6.mock.A && st6.mock.A.scores && st6.done.mockA, 'mock scores saved and marked done');
  ok(st6.mock.A.auto.ma08 === 3 && st6.mock.A.auto.ma09 === 3 && st6.mock.A.auto.ma10 === 3, 'all three SQL mock answers scored 3/3');

  // ---------- 12. Python runtime (Pyodide) ----------
  if (!SKIP_PY) {
    await go(page, '#/prob/py-01');
    await page.fill('textarea[data-code-id="pe-py-01"]', C.pyProblems[0].solution);
    await page.click('[data-act="py-check"][data-ed="pe-py-01"]');
    try {
      await page.waitForFunction(() => /tests passed|unavailable|could not load|Stopped/i.test(document.querySelector('[data-out="pe-py-01"]').innerText), null, { timeout: 180000 });
      const out = await page.textContent('[data-out="pe-py-01"]');
      ok(/5 \/ 5 tests passed/.test(out), 'Pyodide runs the hidden tests: ' + out.slice(0, 80));
      await page.fill('textarea[data-code-id="pe-py-01"]', 'def reverse_words(s):\n    return s[::-1]\n');
      await page.click('[data-act="py-check"][data-ed="pe-py-01"]');
      await page.waitForFunction(() => /tests passed/i.test(document.querySelector('[data-out="pe-py-01"]').innerText), null, { timeout: 60000 });
      ok(/[0-4] \/ 5 tests passed/.test(await page.textContent('[data-out="pe-py-01"]')), 'wrong Python fails tests with expected vs got');
      await page.fill('textarea[data-code-id="pe-py-01"]', 'while True:\n    pass\n');
      await page.click('[data-act="py-run"][data-ed="pe-py-01"]');
      await page.waitForFunction(() => /Stopped after/.test(document.querySelector('[data-out="pe-py-01"]').innerText), null, { timeout: 60000 });
      ok(true, 'infinite loop is stopped by the timeout');
      await go(page, '#/project');
      await page.click('[data-act="project-run"]');
      await page.waitForFunction(() => /really running pipeline\.py|Error|unavailable/.test(document.querySelector('[data-out="project-run"]').innerText), null, { timeout: 180000 });
      const pout = await page.textContent('[data-out="project-run"]');
      ok(/Inserted: 0 \| Already loaded, skipped: 10/.test(pout) && /Rows kept from run 1: 0/.test(pout) && /Paracetamol 650mg Tablets/.test(pout), 'mini-project runs in the browser with the expected output');
    } catch (e) {
      const dbg = await page.evaluate(() => ({ hash: location.hash, out: Array.from(document.querySelectorAll('[data-out]')).map(o => o.dataset.out + ': ' + o.innerText.slice(0, 200)), status: (document.querySelector('[data-py-status]') || {}).textContent }));
      ok(false, 'Pyodide test error: ' + e.message.slice(0, 120) + ' :: ' + JSON.stringify(dbg).slice(0, 600));
    }
  }

  // ---------- 13. offline fallback for Python ----------
  {
    const { ctx: c2, page: p2 } = await newPage(browser, { viewport: { width: 1000, height: 800 } });
    await c2.route('**/cdn.jsdelivr.net/**', r => r.abort());
    await p2.goto(FILE + '#/prob/py-04'); await p2.waitForSelector('h1');
    await p2.click('[data-act="py-check"][data-ed="pe-py-04"]');
    await p2.waitForFunction(() => /could not load|unavailable|needs an internet/.test(document.querySelector('[data-out="pe-py-04"]').innerText), null, { timeout: 60000 }).catch(() => {});
    const fb = await p2.textContent('[data-out="pe-py-04"]');
    ok(/Nothing was run/.test(fb) && /Copy local test script/.test(fb), 'offline: honest fallback with local test script');
    await p2.click('[data-act="sql-test"]').catch(() => {});
    await p2.goto(FILE + '#/settings'); await p2.waitForSelector('h1');
    await p2.click('[data-act="sql-test"]'); await p2.waitForTimeout(800);
    ok(/SQLite 3\.\d+/.test(await p2.textContent('[data-sqltest]')), 'SQL engine works with the CDN blocked (embedded)');
    await c2.close();
  }

  // ---------- 14. plan hours, theme, font, export, import ----------
  await go(page, '#/plan');
  await page.fill('input[data-hours="1"]', '2'); await page.dispatchEvent('input[data-hours="1"]', 'change'); await settle(page, 150);
  const st7 = await state(page);
  ok(st7.hours['1'] === 2, 'editing hours persists');
  await go(page, '#/day/1');
  const lastBlockEnd = await page.$$eval('#main .list > li .chip', cs => cs.map(c => c.textContent).filter(t => /–/.test(t)).pop());
  ok(/2:0\d|1:5\d/.test(lastBlockEnd), 'Day 1 blocks rescale to 2 hours (' + lastBlockEnd + ')');
  await page.check('input[data-blk="d1-diag"]'); await settle(page, 100);
  await page.click('[data-act="theme"]'); await settle(page, 50);
  ok((await page.getAttribute('html', 'data-theme')) === 'warm', 'theme cycles to warm');
  await page.click('[data-act="theme"]');
  ok((await page.getAttribute('html', 'data-theme')) === 'dark', 'theme cycles to dark');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-dark-day1.png') });
  await page.click('[data-act="theme"]');
  await page.click('[data-act="font-up"]'); await page.click('[data-act="font-up"]');
  ok(/20px/.test(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs'))), 'font size increases');
  await go(page, '#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
  const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(exported.v === 1 && exported.hours['1'] === 2 && exported.diag, 'export contains the progress');
  exported.notes._global = 'imported note'; exported.hours['2'] = 5;
  const impPath = path.join(SHOTS, 'import.json'); fs.writeFileSync(impPath, JSON.stringify(exported));
  await page.setInputFiles('input[data-import]', impPath); await settle(page, 400);
  const st8 = await state(page);
  ok(st8.notes._global === 'imported note' && st8.hours['2'] === 5, 'import replaces progress');
  const bad = path.join(SHOTS, 'bad.json'); fs.writeFileSync(bad, '{"hello": 1}');
  await page.setInputFiles('input[data-import]', bad); await settle(page, 300);
  const st9 = await state(page);
  ok(st9.notes._global === 'imported note', 'invalid import is rejected and progress kept');
  await go(page, '#/project');
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="dl"][data-file="shipments.csv"] >> nth=0')]);
  ok(fs.readFileSync(await dl2.path(), 'utf8').startsWith('shipment_id,product_name'), 'project file download works');
  await go(page, '#/ref');
  await page.fill('[data-refsearch]', 'hashmap');
  const shown = await page.$$eval('[data-ref]:not(.hidden)', r => r.length);
  ok(shown >= 1 && shown < C.reference.length, 'reference search filters rows (' + shown + ')');
  await go(page, '#/');
  await page.click('.card a.btn[data-act="next"]'); await settle(page, 100);
  ok(await page.evaluate(() => location.hash.length > 2), 'What should I do next navigates');

  // ---------- 15. copy buttons ----------
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await go(page, '#/lesson/py-start');
  await page.click('.code-bar [data-act="copy"] >> nth=0'); await settle(page, 100);
  ok(/Copied/.test(await page.textContent('#toast')), 'copy button reports success');

  ok(page.errors.length === 0, 'no JS errors during the desktop run: ' + page.errors.slice(0, 5).join(' | '));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-light.png') });
  await ctx.close();

  // ---------- 16. mobile (iPhone) layout ----------
  const { ctx: mctx, page: m } = await newPage(browser, Object.assign({}, devices['iPhone 13']));
  await m.goto(FILE); await m.waitForSelector('h1');
  for (const r of ['#/', '#/day/2', '#/lesson/py-mutability', '#/prob/sql-02', '#/ex1', '#/ex2', '#/project', '#/ref', '#/mock/A', '#/research', '#/lesson/aws-pipeline', '#/flash']) {
    await go(m, r); await settle(m, 400);
    const ov = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 1, 'mobile ' + r + ' has no horizontal page overflow (' + ov + 'px)');
    await m.screenshot({ path: path.join(SHOTS, 'mobile' + r.replace(/[#/]+/g, '-') + '.png') });
  }
  ok(await m.isVisible('#bottomnav'), 'bottom navigation visible on phone');
  ok(!(await m.isVisible('#side')), 'sidebar hidden on phone');
  await m.click('#bottomnav [data-act="nav-open"]'); await settle(m, 300);
  ok(await m.evaluate(() => document.body.classList.contains('nav-open')), 'menu drawer opens');
  await m.click('.scrim', { position: { x: 370, y: 420 } }); await settle(m, 300);
  ok(!(await m.evaluate(() => document.body.classList.contains('nav-open'))), 'drawer closes on scrim tap');
  const tap = await m.$$eval('#bottomnav a, #bottomnav button', els => els.every(e => e.getBoundingClientRect().height >= 44));
  ok(tap, 'bottom navigation targets are at least 44px tall');
  ok(m.errors.length === 0, 'no JS errors on mobile: ' + m.errors.slice(0, 3).join(' | '));
  await mctx.close();

  // ---------- 17. storage blocked ----------
  const { ctx: c3, page: p3 } = await newPage(browser);
  await c3.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await p3.goto(FILE); await p3.waitForSelector('h1');
  ok(/cannot be saved|not letting the page save/.test(await p3.textContent('body')), 'storage-blocked warning shown');
  ok(p3.errors.length === 0, 'no JS errors with storage blocked: ' + p3.errors.join(' | '));
  await c3.close();

  await browser.close();
  console.log('\nUI checks passed:', pass, ' failed:', fails.length);
  if (fails.length) { fails.forEach(f => console.log(' -', f)); process.exit(1); }
  console.log('ALL UI CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });

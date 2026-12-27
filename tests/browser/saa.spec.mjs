// SAA practice screens (src/app/36-saa.js): the scenario trainer (#/practice/saa), practice exam mode
// (#/practice/exam/:id) and the exam map (#/reference/saa-map). The tests adapt to the build: the fixture
// (tests/fixtures/content/saa-fixture.js, a four-question practice exam 1) or the real content (65 questions).
// A build made before these views existed (an old aws-cloud-course.html as the "real" target) has nothing to
// test, so the tests return early there; the fixture and content targets always run them.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const secs = (t) => String(t).trim().split(':').reduce((n, x) => n * 60 + Number(x), 0);

async function start(c) {
  await c.open();
  if (!(await c.page.evaluate(() => !!(window.App && App.saaUi && App.routes().some((r) => r.pattern === '/practice/exam/:id'))))) {
    if (c.target === 'real') return false;
    throw new Error('the SAA views are missing from this build');
  }
  await c.setup();
  return true;
}
// A question id: the first one of `set` (and `type`) with requirement keywords.
function pick(page, set, type) {
  return page.evaluate(([s, t]) => {
    const q = (App.course.data().saa || []).find((x) => (!s || x.set === s) && (!t || x.type === t) && (x.keywords || []).length);
    return q ? q.id : null;
  }, [set, type]);
}
function keyRanges(page, qid) {
  return page.evaluate((id) => {
    const q = App.course.question(id).q;
    return App.saaUi.kwRanges(q, App.saaUi.stemWords(q.stem)).map((r) => [r.start, r.end]);
  }, qid);
}
function rightIdx(page, qid) { return page.evaluate((id) => App.course.question(id).q.options.map((x, i) => (x.correct ? i : -1)).filter((i) => i >= 0), qid); }
function wrongIdx(page, qid) {
  return page.evaluate((id) => {
    const q = App.course.question(id).q;
    const n = q.type === 'multi' ? (q.pick || q.options.filter((x) => x.correct).length) : 1;
    return q.options.map((x, i) => (x.correct ? -1 : i)).filter((i) => i >= 0).slice(0, n);
  }, qid);
}
async function choose(page, scope, idxs) { for (const i of idxs) await page.check(`${scope} .qe-choices input[value="${i}"]`); }
async function selectedWords(page) { return page.$$eval('.saa-hl .saa-w[aria-selected="true"]', (els) => els.map((e) => Number(e.dataset.i))); }
async function examSize(page, id) { return page.evaluate((x) => (App.course.data().saa || []).filter((q) => q.set === x).length, id); }
// Answers the question on screen in exam mode: right or wrong.
async function answerExam(page, right) {
  const qid = await page.getAttribute('.saa-xq', 'data-qid');
  await choose(page, '.saa-xq', right ? await rightIdx(page, qid) : await wrongIdx(page, qid));
  return qid;
}

export default (t) => {
  t.test('SAA trainer: highlight with the mouse, answer, feedback, and the saved attempt survives a reload', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const qid = await pick(page, 'drill', 'single');
    assert.ok(qid, 'the build has a single-response drill question');
    await c.go('#/practice/saa?q=' + qid);
    await page.waitForSelector(`.saa-q[data-qid="${qid}"][data-phase="hl"] .saa-hl[role="listbox"][aria-multiselectable="true"]`);
    assert.equal(await page.isVisible('.saa-q .qe-choices'), false, 'the options stay hidden until the highlighting is done');
    const ranges = await keyRanges(page, qid);
    assert.ok(ranges.length > 0, 'the keywords are found in the stem');
    const [s, e] = ranges[0];
    // Drag across the first requirement phrase.
    const a = await page.locator(`.saa-hl .saa-w[data-i="${s}"]`).boundingBox();
    const b = await page.locator(`.saa-hl .saa-w[data-i="${e}"]`).boundingBox();
    await page.mouse.move(a.x + 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    assert.deepEqual(await selectedWords(page), range(s, e), 'dragging highlights the whole phrase');
    // A click on another word toggles it on, and a second click clears it again.
    const other = e + 1 < (await page.locator('.saa-hl .saa-w').count()) ? e + 1 : s - 1;
    await page.click(`.saa-hl .saa-w[data-i="${other}"]`);
    assert.ok((await selectedWords(page)).includes(other), 'a click highlights a word');
    await page.click(`.saa-hl .saa-w[data-i="${other}"]`);
    assert.deepEqual(await selectedWords(page), range(s, e), 'a second click clears it');
    assert.ok(await page.isVisible('.saa-chips .saa-chip'), 'the highlighted phrase is listed as text');
    await page.click('#saa-done');
    await page.waitForSelector('.saa-q[data-phase="answer"] .qe-choices');
    assert.ok(await page.isVisible('.saa-stem mark.saa-mine'), 'the highlights stay visible while answering');
    await choose(page, '.saa-q', await rightIdx(page, qid));
    await page.click('#saa-check');
    await page.waitForSelector('#saa-verdict');
    assert.match(await page.textContent('#saa-verdict'), /Correct/);
    const q = await page.evaluate((id) => { const x = App.course.question(id).q; return { n: x.options.length, explain: !!x.explain, lessons: (x.lessons || []).filter((l) => App.course.lesson(l)).length }; }, qid);
    assert.equal(await page.locator('.saa-q .qe-why:not([hidden])').count(), q.n, 'every option is explained');
    if (q.explain) assert.ok(await page.isVisible('.saa-q .saa-rule'), 'the decision rule is shown');
    assert.equal(await page.locator('.saa-q .saa-revise a[href^="#/learn/"]').count(), q.lessons, 'the lessons to revise are links');
    assert.ok(await page.locator('.saa-kwlist .is-found').count() >= 1, 'the highlighted requirement phrase counts as found');
    assert.ok(await page.isVisible('.saa-stem .saa-t.is-kw'), 'the official requirement phrases are marked in the scenario');
    const att = await page.evaluate((id) => App.attempts.list('saa', id), qid);
    assert.equal(att.length, 1);
    assert.equal(att[0].ok, true);
    assert.deepEqual(att[0].kw, [1, ranges.length], 'kw records [phrases found, phrases]');
    assert.ok(att[0].ms >= 0);
    await page.waitForTimeout(400);
    await c.reload();
    await page.waitForSelector('#saa-verdict');
    assert.equal(await page.getAttribute('.saa-q', 'data-qid'), qid, 'the reload returns to the same question and its feedback');
    assert.equal((await page.evaluate((id) => App.attempts.list('saa', id), qid)).length, 1, 'the attempt is still saved, once');
    const dom = await page.evaluate((id) => App.course.question(id).q.domain, qid);
    assert.match(await page.textContent('.saa-doms'), /100% right \(1 of 1\)/, `the domain ${dom} accuracy shows the answer`);
    await page.click('#saa-next');
    await page.waitForSelector('.saa-q[data-phase="hl"]');
    assert.notEqual(await page.getAttribute('.saa-q', 'data-qid'), qid, 'Next question moves on');
    assert.ok(!/[?&]q=/.test(await c.hash()), 'the address no longer pins the answered question');
  });

  t.test('SAA trainer: ?q= deep links, choose N, a miss offers Make a card, skipped highlighting records no keywords', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    await c.go('#/practice/saa?q=no-such-question');
    await page.waitForSelector('.saa-q');
    assert.match(await page.textContent('.saa-note'), /no-such-question is not in this build/);
    // A deep link outside the current focus stays on screen through its steps.
    await c.go('#/practice/saa?focus=domain-4');
    await page.waitForSelector('.saa-q');
    const d1 = await page.evaluate(() => (App.course.data().saa || []).find((x) => x.domain === 1 && x.set === 'drill').id);
    await c.go('#/practice/saa?q=' + d1);
    await page.waitForSelector(`.saa-q[data-qid="${d1}"]`);
    await page.click('#saa-skip');
    await page.waitForSelector(`.saa-q[data-qid="${d1}"][data-phase="answer"]`);
    assert.equal(await c.hash(), '#/practice/saa?focus=domain-4', 'the address keeps the focus and drops ?q=');
    await c.reload();
    await page.waitForSelector(`.saa-q[data-qid="${d1}"][data-phase="answer"]`);
    const qid = await pick(page, null, 'multi');
    assert.ok(qid, 'the build has a multiple-response question');
    await c.go('#/practice/saa?q=' + qid);
    await page.waitForSelector(`.saa-q[data-qid="${qid}"]`);
    const pickN = await page.evaluate((id) => App.course.question(id).q.pick, qid);
    assert.match(await page.textContent('.saa-q .saa-badges'), new RegExp('choose ' + pickN));
    await page.click('#saa-skip');
    await page.waitForSelector('.saa-q[data-phase="answer"]');
    // Choosing more than N is refused with a message.
    const all = await page.evaluate((id) => App.course.question(id).q.options.map((x, i) => i), qid);
    for (const i of all.slice(0, pickN + 1)) await page.click(`.saa-q .qe-choices input[value="${i}"]`);
    assert.equal(await page.locator('.saa-q .qe-choices input:checked').count(), pickN, 'no more than N answers can be chosen');
    assert.match(await page.textContent('.saa-q .saa-msg'), new RegExp('asks for ' + pickN + ' answers'));
    for (const i of all) await page.uncheck(`.saa-q .qe-choices input[value="${i}"]`);
    await choose(page, '.saa-q', await wrongIdx(page, qid));
    await page.click('#saa-check');
    await page.waitForSelector('#saa-verdict');
    assert.match(await page.textContent('#saa-verdict'), /Not quite/);
    assert.match(await page.textContent('.saa-kw'), /did not highlight/);
    const att = await page.evaluate((id) => App.attempts.list('saa', id), qid);
    assert.equal(att.length, 1);
    assert.equal(att[0].ok, false);
    assert.equal(att[0].kw, undefined, 'no keyword score without highlighting');
    await page.click('.saa-card-btn');
    await page.waitForFunction((id) => Object.values(App.state.custom).some((x) => x.src === id), qid);
    assert.equal(await page.isDisabled('.saa-card-btn'), true, 'the card is made once');
    // Questions from a practice exam that was not taken are kept out of the trainer unless included.
    const pools = await page.evaluate(() => ({ kept: App.saaUi.pool('all', false).some((q) => q.set === 'exam1'), incl: App.saaUi.pool('all', true).some((q) => q.set === 'exam1') }));
    assert.deepEqual(pools, { kept: false, incl: true });
    assert.ok(await page.isVisible('#saa-all'), 'the learner can include them');
  });

  t.test('SAA trainer: keyboard only through one question', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const qid = await pick(page, 'exam1', 'single');
    await c.go('#/practice/saa?q=' + qid);
    await page.waitForSelector(`.saa-q[data-qid="${qid}"] .saa-hl`);
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    assert.ok(await c.tabTo('.saa-hl'), 'the scenario is reachable with Tab');
    const [s, e] = (await keyRanges(page, qid))[0];
    for (let i = 0; i < s; i += 1) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    for (let i = s; i < e; i += 1) await page.keyboard.press('Shift+ArrowRight');
    assert.deepEqual(await selectedWords(page), range(s, e), 'Space and Shift+arrow highlight the phrase');
    assert.equal(await page.getAttribute('.saa-hl', 'aria-activedescendant'), await page.getAttribute(`.saa-hl .saa-w[data-i="${e}"]`, 'id'), 'the active word follows the keys');
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    assert.deepEqual(await selectedWords(page), range(s, e), 'Space clears and restores a word');
    assert.ok(await c.tabTo('#saa-done'), 'Done highlighting is reachable');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.saa-q[data-phase="answer"]');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'saa-step-h');
    assert.ok(await c.tabTo('.saa-q .qe-choices input[type="radio"]'), 'the answers are reachable');
    const right = (await rightIdx(page, qid))[0];
    await page.keyboard.press('Space');
    for (let i = 0; i < 6 && Number(await page.evaluate(() => document.activeElement.value)) !== right; i += 1) await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => { const x = document.querySelector('.saa-q .qe-choices input:checked'); return x ? Number(x.value) : -1; }), right);
    assert.ok(await c.tabTo('#saa-check'), 'Check answer is reachable');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#saa-verdict');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'saa-verdict');
    assert.match(await page.textContent('#saa-verdict'), /Correct/);
    assert.ok(await c.tabTo('#saa-next'), 'Next question is reachable');
    assert.equal((await page.evaluate((id) => App.attempts.list('saa', id), qid)).length, 1);
  });

  t.test('practice exam: start, answer, flag, reload resumes with the countdown running, submit, results by domain, Progress', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const n = await examSize(page, 'exam1');
    assert.ok(n >= 3, 'practice exam 1 has questions');
    await c.go('#/practice/exam/exam1');
    if (n < 65) assert.match(await page.textContent('.saa-partial'), /of the 65 questions/, 'a partial exam says so');
    else assert.equal(await page.locator('.saa-partial').count(), 0);
    await page.click('#saa-start');
    await page.waitForSelector('.saa-xq #saa-xq-h');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'saa-xq-h');
    const st0 = await page.evaluate(() => App.ext('saa-exam'));
    assert.equal(st0.order.length, n);
    assert.equal(st0.deadline - st0.started, (n >= 65 ? 130 : Math.round(130 * n / 65)) * 60000, '130 minutes for 65 questions, 2 a question otherwise');
    const q1 = await answerExam(page, true);
    await page.click('#saa-xnext');
    await page.waitForFunction((id) => document.querySelector('.saa-xq').dataset.qid !== id, q1);
    await page.click('#saa-flag');
    assert.equal(await page.getAttribute('#saa-flag', 'aria-pressed'), 'true');
    const q2 = await answerExam(page, false);
    // Highlighting is optional in the exam and saved with the answers.
    await page.click('.saa-xq .saa-hl .saa-w[data-i="0"]');
    await page.waitForFunction(() => document.querySelector('.saa-count').textContent.startsWith('2 of'));
    assert.match(await page.getAttribute('.saa-gbtn[data-i="0"]', 'aria-label'), /answered/);
    assert.match(await page.getAttribute('.saa-gbtn[data-i="1"]', 'aria-label'), /answered, flagged/);
    const shown1 = secs(await page.textContent('.saa-time'));
    await page.waitForTimeout(1300);
    await c.reload();
    await page.waitForSelector('.saa-xq');
    const st1 = await page.evaluate(() => App.ext('saa-exam'));
    assert.equal(st1.deadline, st0.deadline, 'the deadline is unchanged by the reload');
    assert.deepEqual(Object.keys(st1.answers).sort(), [q1, q2].sort());
    assert.deepEqual(st1.flags, [q2]);
    assert.deepEqual(st1.hl[q2], [0]);
    assert.equal(await page.getAttribute('.saa-xq', 'data-qid'), q2, 'the exam resumes at the same question');
    assert.equal(await page.getAttribute('#saa-flag', 'aria-pressed'), 'true');
    const shown2 = secs(await page.textContent('.saa-time'));
    assert.ok(shown2 < shown1 && shown2 > 0, `the countdown kept running (${shown1} s, then ${shown2} s)`);
    // Submit lists the unanswered and flagged questions first.
    await page.click('#saa-submit');
    await page.waitForSelector('dialog[open] .saa-submit');
    const dlg = await page.textContent('dialog[open]');
    if (n > 2) assert.match(dlg, new RegExp('Unanswered \\(' + (n - 2) + '\\)'));
    assert.match(dlg, /Flagged for review \(1\)/);
    await page.click('#saa-submit-go');
    await page.waitForSelector('#saa-res-h');
    assert.match(await page.textContent('#saa-res-h'), new RegExp('^1 of ' + n + ' questions correct'));
    assert.match(await page.textContent('.saa-res'), /scaled score from 100 to 1,000/);
    assert.equal(await page.locator('section[aria-labelledby="saa-res-dom"] table tbody tr').count(), 4, 'a score row for every domain');
    assert.equal(await page.locator('.saa-review .acc-item').count(), n, 'every question is in the review');
    await page.check('input[name="saa-rf"][value="flag"]', { force: true });
    assert.equal(await page.locator('.saa-review .acc-item:not([hidden])').count(), 1, 'the review filters to the flagged question');
    const rec = await page.evaluate(() => App.attempts.list('exam', 'exam1'));
    assert.equal(rec.length, 1);
    assert.equal(rec[0].score, 1);
    assert.equal(rec[0].max, n);
    assert.equal(Object.values(rec[0].byDomain).reduce((s, d) => s + d.n, 0), n);
    assert.ok(rec[0].ms > 1000);
    assert.equal(await page.evaluate(() => App.ext('saa-exam')), null, 'the exam is no longer in progress');
    assert.deepEqual(await page.evaluate((ids) => ids.map((id) => App.attempts.list('saa', id).length), [q1, q2]), [1, 1], 'each answered question is recorded');
    await c.go('#/progress');
    const pct = Math.round(100 / n);
    assert.match(await page.textContent('#view'), new RegExp('Practice exam 1: best ' + pct + '%'), 'the readiness card shows the attempt');
  });

  t.test('practice exam: polite announcements as time runs low, then the answers are submitted when time is up', async (c) => {
    const { page, assert } = c;
    await page.clock.install();
    if (!(await start(c))) return;
    await c.go('#/practice/exam/exam1');
    await page.click('#saa-start');
    await page.waitForSelector('.saa-xq');
    await answerExam(page, true);
    const st = await page.evaluate(() => App.ext('saa-exam'));
    const minutes = (st.deadline - st.started) / 60000;
    assert.equal(await page.getAttribute('.saa-timer', 'role'), 'timer');
    assert.equal(await page.isVisible('.saa-low'), false);
    await page.clock.runFor((minutes - 5) * 60000 + 1500);
    assert.match(await page.evaluate(() => document.getElementById('announcer').textContent), /5 minutes left/, 'the time left is announced politely');
    assert.equal(await page.evaluate(() => document.querySelector('.saa-time').textContent), '4:59', 'the countdown shows minutes and seconds');
    await page.clock.runFor(4 * 60000);
    assert.match(await page.evaluate(() => document.getElementById('announcer').textContent), /1 minute left/);
    assert.ok(await page.isVisible('.saa-low'), 'a text badge says the time is low (not colour alone)');
    assert.match(await page.textContent('.saa-low'), /Under 1 minute/);
    assert.ok(await page.evaluate(() => document.querySelector('.saa-timer').classList.contains('is-low')));
    await page.clock.runFor(60000 + 3000);
    assert.ok(await page.evaluate(() => !!document.getElementById('saa-res-h')), 'the result is shown when the time is up');
    const rec = await page.evaluate(() => App.attempts.list('exam', 'exam1'));
    assert.equal(rec.length, 1);
    assert.equal(rec[0].timeUp, true);
    assert.equal(rec[0].score, 1);
    assert.match(await page.textContent('.saa-res'), /the time ran out/);
  });

  t.test('practice exam: abandon asks first and records nothing; a time-up attempt found later can be submitted or discarded', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    await c.go('#/practice/exam/exam1');
    await page.click('#saa-start');
    await page.waitForSelector('.saa-xq');
    await page.click('#saa-abandon');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog[open] .dlg-foot .btn-danger');
    await page.waitForSelector('#saa-start');
    assert.equal(await page.evaluate(() => App.ext('saa-exam')), null);
    assert.equal(await page.evaluate(() => App.attempts.list('exam', 'exam1').length), 0);
    // An exam whose time ended while the page was closed.
    await page.click('#saa-start');
    await page.waitForSelector('.saa-xq');
    await answerExam(page, true);
    await page.evaluate(() => { const s = App.ext('saa-exam'); s.started -= 200 * 60000; s.deadline = Date.now() - 1000; App.setExt('saa-exam', s); App.save(); });
    await c.reload();
    await page.waitForSelector('#saa-tu-submit');
    assert.match(await page.textContent('.saa-timeup'), /You answered 1 of/);
    await page.click('#saa-tu-submit');
    await page.waitForSelector('#saa-res-h');
    const rec = await page.evaluate(() => App.attempts.list('exam', 'exam1'));
    assert.equal(rec.length, 1);
    assert.equal(rec[0].timeUp, true);
    // Another exam in progress blocks starting a second one.
    if (await examSize(page, 'exam2')) {
      await c.go('#/practice/exam/exam2');
      await page.click('#saa-start');
      await page.waitForSelector('.saa-xq');
      await c.go('#/practice/exam/exam1');
      assert.equal(await page.locator('#saa-start').count(), 0, 'one exam at a time');
      assert.match(await page.textContent('.saa-running'), /Practice exam 2 is in progress/);
    }
  });

  t.test('practice exam: keyboard only: start, flag, and move through the question grid', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    await c.go('#/practice/exam/exam1');
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    assert.ok(await c.tabTo('#saa-start'), 'Start is reachable');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.saa-xq');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'saa-xq-h');
    assert.ok(await c.tabTo('#saa-flag'), 'Flag for review is reachable');
    await page.keyboard.press('Space');
    assert.equal(await page.getAttribute('#saa-flag', 'aria-pressed'), 'true');
    assert.ok(await c.tabTo('.saa-xq .qe-choices input'), 'the answers are reachable');
    await page.keyboard.press('Space');
    assert.ok(await c.tabTo('.saa-gbtn[tabindex="0"]'), 'the grid has one tab stop, on the current question');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.i), '0');
    assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /flagged/);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.i), '2', 'arrow keys move between questions');
    await page.keyboard.press('Enter');
    const order = await page.evaluate(() => App.ext('saa-exam').order);
    await page.waitForFunction((id) => document.querySelector('.saa-xq').dataset.qid === id, order[2]);
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'saa-xq-h');
    assert.equal(await page.getAttribute('.saa-gbtn[data-i="2"]', 'aria-current'), 'true', 'the grid marks the current question');
    await page.keyboard.press('End');
    assert.ok(await c.tabTo('.saa-gbtn[tabindex="0"]'));
    await page.keyboard.press('End');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.i), String(order.length - 1), 'End goes to the last question');
    await page.keyboard.press('Home');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.i), '0');
  });

  t.test('SAA trainer: weakest domain first, from the saved accuracy by domain', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const r = await page.evaluate(() => {
      const all = App.course.data().saa || [];
      const byD = (n) => all.filter((q) => q.domain === n);
      const next = () => App.saaUi.queue('weak', false, [])[0].domain;
      const out = { first: next(), enough: [1, 2, 3, 4].every((n) => byD(n).length >= 3) };
      // Domain 1 known (three answers) and right: the heaviest domain without enough answers comes next.
      byD(1).slice(0, 3).forEach((q) => App.saa.record(q.id, { ok: true }));
      out.afterKnown = next();
      if (out.enough) {
        // Every domain known: the lowest accuracy comes first.
        [2, 3, 4].forEach((n) => byD(n).slice(0, 3).forEach((q) => App.saa.record(q.id, { ok: n !== 3 })));
        out.weakest = next();
      }
      return out;
    });
    assert.equal(r.first, 1, 'with no answers yet, the heaviest domain comes first');
    assert.equal(r.afterKnown, 2, 'then the heaviest domain without enough answers');
    if (r.enough) assert.equal(r.weakest, 3, 'then the domain with the lowest accuracy');
    await c.go('#/practice/saa');
    await page.waitForSelector('.saa-q');
    assert.match(await page.textContent('.saa-panel'), /Weakest domain first · next question from domain \d/);
  });

  t.test('SAA exam map: all 14 task statements with lessons, labs and questions; Practise links and ?task= work', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    await c.go('#/reference/saa-map');
    assert.equal(await c.h1(), 'SAA exam map');
    const ids = await page.$$eval('.saa-task .saa-task-id', (els) => els.map((e) => e.textContent.trim()));
    assert.deepEqual(ids, ['1.1', '1.2', '1.3', '2.1', '2.2', '3.1', '3.2', '3.3', '3.4', '3.5', '4.1', '4.2', '4.3', '4.4']);
    const expect = await page.evaluate(() => App.course.lessons().filter((l) => (l.exam || []).indexOf('1.1') >= 0).length);
    assert.equal(await page.locator('#task-1-1 .saa-bymod a[href^="#/learn/"]').count(), expect, 'task 1.1 lists every lesson whose exam field names it');
    assert.ok(await page.locator('#task-1-1 a[href*="/lab"]').count() >= 1, 'and the labs of those modules');
    assert.match(await page.textContent('#task-1-1 .saa-task-foot'), /Practice exam 1 \d+/);
    assert.equal(await page.locator('.saa-domain').count(), 4);
    await page.click('#task-2-1 .saa-task-foot a.btn');
    await page.waitForFunction(() => App.current().hash === '#/practice/saa?focus=task-2.1');
    await page.waitForSelector('.saa-q');
    assert.equal(await page.evaluate(() => App.course.question(document.querySelector('.saa-q').dataset.qid).q.task), '2.1', 'the trainer practises that task statement');
    await c.go('#/reference/saa-map?task=2.2');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'task-2-2-h');
    assert.ok(await page.isVisible('#task-2-2.is-target'));
  });

  t.test('axe-core: no serious or critical issues on the trainer, a practice exam and the exam map, light and dark', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const qid = await pick(page, 'drill', 'single');
    const problems = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      await c.go('#/practice/saa?q=' + qid);
      await page.waitForSelector('.saa-hl');
      await page.click('.saa-hl .saa-w[data-i="1"]');
      problems.push(...await c.axe(`trainer, highlighting (${theme})`));
      await page.click('#saa-done');
      await page.waitForSelector('.saa-q[data-phase="answer"]');
      problems.push(...await c.axe(`trainer, answering (${theme})`));
      await choose(page, '.saa-q', await wrongIdx(page, qid));
      await page.click('#saa-check');
      await page.waitForSelector('#saa-verdict');
      problems.push(...await c.axe(`trainer, feedback (${theme})`));
      await page.click('#saa-again');
      await c.go('#/practice/exam/exam1');
      await page.waitForSelector('#saa-start');
      problems.push(...await c.axe(`exam start (${theme})`));
      await page.click('#saa-start');
      await page.waitForSelector('.saa-xq');
      await answerExam(page, true);
      await page.click('#saa-flag');
      problems.push(...await c.axe(`exam running (${theme})`));
      await page.click('#saa-submit');
      await page.waitForSelector('dialog[open] .saa-submit');
      problems.push(...await c.axe(`exam submit dialog (${theme})`));
      await page.click('#saa-submit-go');
      await page.waitForSelector('#saa-res-h');
      await page.click('.saa-review .acc-btn >> nth=0');
      problems.push(...await c.axe(`exam results (${theme})`));
      await c.go('#/reference/saa-map');
      problems.push(...await c.axe(`exam map (${theme})`));
    }
    assert.deepEqual(problems, []);
  });

  t.test('390 px and 320 px: the SAA screens never scroll sideways; touch taps highlight words', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const qid = await pick(page, 'exam1', 'multi') || await pick(page, 'exam1');
    await c.go('#/practice/saa?q=' + qid);
    await page.waitForSelector('.saa-hl');
    await c.noHScroll('trainer at 390 px');
    await page.tap('.saa-hl .saa-w[data-i="2"]');
    assert.deepEqual(await selectedWords(page), [2], 'a tap highlights a word');
    await page.tap('#saa-done');
    await page.waitForSelector('.saa-q[data-phase="answer"]');
    await choose(page, '.saa-q', await rightIdx(page, qid));
    await page.tap('#saa-check');
    await page.waitForSelector('#saa-verdict');
    await c.noHScroll('trainer feedback at 390 px');
    await c.go('#/reference/saa-map');
    await c.noHScroll('exam map at 390 px');
    await c.go('#/practice/exam/exam1');
    await c.noHScroll('exam start at 390 px');
    await page.tap('#saa-start');
    await page.waitForSelector('.saa-xq');
    assert.ok(await page.isVisible('.saa-grid .saa-gbtn'), 'the question grid is shown');
    await c.noHScroll('exam running at 390 px');
    await page.tap('#saa-submit');
    await page.waitForSelector('dialog[open] #saa-submit-go');
    await page.tap('#saa-submit-go');
    await page.waitForSelector('#saa-res-h');
    await page.tap('.saa-review .acc-btn >> nth=0');
    await c.noHScroll('exam results at 390 px');
    await page.setViewportSize({ width: 320, height: 640 });
    for (const r of ['#/practice/saa', '#/reference/saa-map', '#/practice/exam/exam1?review=last', '#/practice/exam/exam1']) { await c.go(r); await c.noHScroll(r + ' at 320 px'); }
  }, { viewport: { width: 390, height: 844 }, isMobile: true });

  t.test('1920 px: the SAA screens use the wide layout without sideways scrolling', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    await c.go('#/practice/saa');
    await page.waitForSelector('.saa-q');
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.saa-layout')).gridTemplateColumns.split(' ').length);
    assert.equal(cols, 2, 'the question and the side panel sit side by side');
    await c.noHScroll('trainer at 1920 px');
    await c.go('#/practice/exam/exam1');
    await page.click('#saa-start');
    await page.waitForSelector('.saa-grid');
    await c.noHScroll('exam at 1920 px');
    await page.click('#saa-submit');
    await page.click('#saa-submit-go');
    await page.waitForSelector('#saa-res-h');
    await c.noHScroll('exam results at 1920 px');
    await c.go('#/reference/saa-map');
    await c.noHScroll('exam map at 1920 px');
  }, { viewport: { width: 1920, height: 1080 } });

  t.test('the saa-trainer widget shows a link to the trainer', async (c) => {
    const { page, assert } = c;
    if (!(await start(c))) return;
    const r = await page.evaluate(() => {
      const el = document.createElement('div');
      document.getElementById('view').appendChild(el);
      Widgets.mount('saa-trainer', el, {});
      return { link: !!el.querySelector('a[href^="#/practice/saa"]'), missing: !!el.querySelector('.widget-missing') };
    });
    assert.deepEqual(r, { link: true, missing: false });
  });
};

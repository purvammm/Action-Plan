// Interview views (src/app/35-interview.js): the question bank (#/interview), mock interviews, drills, design
// exercises and STAR stories. The content tests use the real interview content (src/content/x-*.js) through the
// 'content' build, and the real build when it contains these views (an aws-cloud-course.html built before them
// has nothing to check, so those tests return early). The fixture build has no interview content: one test checks
// the empty states there. Run with node tests/browser/run.mjs [--only interview].
const REAL = ['content', 'real'];

// True when this build has the interview views (App.iv is defined by 35-interview.js) and the interview content.
const noted = {};
async function ready(c) {
  await c.open();
  await c.setup();
  const ok = await c.page.evaluate(() => !!(window.App && App.iv && App.iv.version) && (App.course.data().interview || []).length > 0);
  if (!ok && !noted[c.target]) {
    noted[c.target] = true;
    console.log(`      note: the ${c.target} build has no interview views or content (an older build?); its interview tests have nothing to check`);
  }
  return ok;
}
const visibleCount = (page, sel) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((e) => e.getClientRects().length > 0).length, sel);
// Opens a question and reveals its answer (the bank remembers open questions during a visit, so only when closed).
async function openQ(page, id) { if ((await page.getAttribute('#iv-qt-' + id, 'aria-expanded')) !== 'true') await page.click('#iv-qt-' + id); }
async function revealQ(page, id) { await openQ(page, id); if ((await page.getAttribute('#iv-qrb-' + id, 'aria-expanded')) !== 'true') await page.click('#iv-qrb-' + id); }

export default (t) => {
  t.test('interview bank: filters and the search narrow the list, with counts', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    await c.go('#/interview');
    const facts = await page.evaluate(() => {
      const b = App.course.data().interview;
      return { total: b.length, net: b.filter((q) => q.cat === 'network').length, netMust: b.filter((q) => q.cat === 'network' && q.must).length,
        netTypes: b.filter((q) => q.cat === 'network').reduce((m, q) => { m[q.type] = (m[q.type] || 0) + 1; return m; }, {}),
        m03: b.filter((q) => q.module === 'm03').length, hard: b.filter((q) => String(q.difficulty) === '3' && q.freq === 'very common').length };
    });
    assert.match(await page.textContent('#iv-count'), new RegExp('All ' + facts.total + ' questions'));
    assert.equal(await page.locator('.iv-list > li').count(), Math.min(40, facts.total), 'the first page shows 40 questions');
    assert.equal(await page.isVisible('#iv-more-btn'), facts.total > 40, 'Show more appears when more questions match');
    // Category: the list and the other lists' counts follow.
    await page.selectOption('#iv-f-cat', 'network');
    assert.match(await page.textContent('#iv-count'), new RegExp('^' + facts.net + ' questions match \\(of ' + facts.total + '\\)'));
    assert.ok(await page.evaluate(() => Array.from(document.querySelectorAll('.iv-list > li')).every((li) => li.dataset.cat === 'network')), 'only networking questions');
    const typeOptions = await page.evaluate(() => Array.from(document.querySelectorAll('#iv-f-type option')).map((o) => [o.value, o.textContent]));
    assert.equal(typeOptions[0][1], 'All types (' + facts.net + ')', 'the type list counts within the chosen category');
    typeOptions.slice(1).forEach(([v, text]) => assert.ok(text.endsWith('(' + (facts.netTypes[v] || 0) + ')'), 'count for ' + v + ': ' + text));
    // Must-include only.
    await page.check('#iv-f-must');
    assert.match(await page.textContent('#iv-count'), new RegExp('^' + facts.netMust + ' question'));
    assert.ok(await page.evaluate(() => Array.from(document.querySelectorAll('.iv-list > li')).every((li) => li.dataset.must === 'true')));
    await page.uncheck('#iv-f-must');
    // Text search (every word must appear in the question, the answer, the follow-ups or the why).
    await page.fill('#iv-f-text', 'NAT gateway');
    await page.waitForFunction((n) => !new RegExp('^' + n + ' questions match').test(document.getElementById('iv-count').textContent), facts.net);
    const found = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('.iv-list > li')).map((li) => li.dataset.id);
      const bank = App.course.data().interview;
      const ok = ids.every((id) => { const q = bank.find((x) => x.id === id); const t = JSON.stringify([q.q, q.answer, q.why, q.followups]).toLowerCase(); return q.cat === 'network' && t.includes('nat') && t.includes('gateway'); });
      return { n: ids.length, ok, status: document.getElementById('iv-count').textContent };
    });
    assert.ok(found.n > 0 && found.n < facts.net, `the search narrows the list (${found.status})`);
    assert.ok(found.ok, 'every result contains the words and keeps the category');
    // A search with no result shows the empty state; Clear the filters brings everything back.
    await page.fill('#iv-f-text', 'zzzz-no-such-word');
    await page.waitForSelector('#view .empty');
    assert.match(await page.textContent('#iv-count'), /^0 questions match/);
    await page.click('#iv-f-clear');
    assert.match(await page.textContent('#iv-count'), new RegExp('All ' + facts.total + ' questions'));
    assert.equal(await page.inputValue('#iv-f-cat'), '');
    // Module, then difficulty and frequency together.
    await page.selectOption('#iv-f-mod', 'm03');
    assert.match(await page.textContent('#iv-count'), new RegExp('^' + facts.m03 + ' question'));
    assert.ok(await page.evaluate(() => Array.from(document.querySelectorAll('.iv-list > li')).every((li) => li.dataset.module === 'm03')));
    await page.selectOption('#iv-f-mod', '');
    await page.selectOption('#iv-f-diff', '3');
    await page.selectOption('#iv-f-freq', 'very common');
    assert.match(await page.textContent('#iv-count'), new RegExp('^' + facts.hard + ' question'));
    // The filters are kept for the next visit.
    await page.waitForTimeout(450);
    await page.evaluate(() => App.save());
    await c.reload();
    assert.equal(await page.inputValue('#iv-f-diff'), '3', 'the filters are restored after a reload');
    assert.match(await page.textContent('#iv-count'), new RegExp('^' + facts.hard + ' question'));
  }, { targets: REAL });

  t.test('interview bank: reveal the answer and follow-ups, self-score it, and the score is shown after a reload', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    await c.go('#/interview');
    const id = await page.getAttribute('.iv-list > li >> nth=0', 'data-id');
    assert.equal(await page.isVisible('#iv-qb-' + id), false, 'questions start closed');
    await page.click('#iv-qt-' + id);
    assert.equal(await page.getAttribute('#iv-qt-' + id, 'aria-expanded'), 'true');
    assert.ok(await page.isVisible('#iv-qb-' + id + ' .iv-aloud'), 'the "answer aloud first" prompt comes first');
    assert.ok(await page.isVisible('#iv-qb-' + id + ' .iv-tstart'), 'with an optional speaking timer');
    assert.equal(await page.isVisible('#iv-qr-' + id), false, 'the model answer is hidden until revealed');
    await page.click('#iv-qrb-' + id);
    assert.equal(await page.getAttribute('#iv-qrb-' + id, 'aria-expanded'), 'true');
    const parts = await page.textContent('#iv-qr-' + id);
    ['Model answer', 'Likely follow-up questions', 'Why this answer works', 'Score your spoken answer'].forEach((p) => assert.ok(parts.includes(p), p));
    const fu = page.locator('#iv-qr-' + id + ' details.iv-followup >> nth=0');
    assert.equal(await fu.evaluate((d) => d.open), false, 'follow-up answers are hidden');
    await fu.locator('summary').click();
    assert.equal(await fu.evaluate((d) => d.open), true, 'each follow-up is revealable');
    await page.click('#iv-qr-' + id + ' .iv-score-btn[data-score="3"]');
    assert.equal(await page.evaluate((i) => App.attempts.last('interview', i).score, id), 3, 'App.attempts holds the score');
    assert.match(await page.textContent('#iv-qr-' + id + ' .iv-score-status'), /Saved: 3 of 4/);
    assert.match(await page.textContent('#iv-q-' + id + ' .iv-q-meta'), /Last score 3 of 4/);
    await page.evaluate(() => App.save());
    await c.reload();
    assert.equal(await c.hash(), '#/interview');
    assert.match(await page.textContent('#iv-q-' + id + ' .iv-q-meta'), /Last score 3 of 4/, 'the last score is shown after a reload');
    await page.click('#iv-qt-' + id);
    await page.click('#iv-qrb-' + id);
    assert.equal(await page.getAttribute('#iv-qr-' + id + ' .iv-score-btn[data-score="3"]', 'aria-pressed'), 'true');
    assert.match(await page.textContent('#iv-qr-' + id + ' .iv-score-status'), /Last score: 3 of 4/);
  }, { targets: REAL });

  t.test('interview bank: ?q= opens and scrolls to the question, past the first page and through saved filters', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    // An architecture question comes after the first 40 (the bank starts with IAM); a saved IAM filter hides it.
    const id = await page.evaluate(() => { const l = App.course.data().interview.filter((q) => q.cat === 'architecture'); return l[l.length - 1].id; });
    await page.evaluate(() => { App.setExt('interview', { bank: { cat: 'iam' } }); App.save(); });
    const hash = await page.evaluate((i) => App.href.interview(i), id);
    assert.equal(hash, '#/interview?q=' + encodeURIComponent(id));
    await c.go(hash);
    await page.waitForFunction((i) => document.activeElement && document.activeElement.id === 'iv-qt-' + i, id, { timeout: 3000 });
    assert.equal(await page.getAttribute('#iv-qt-' + id, 'aria-expanded'), 'true', 'the linked question is open');
    assert.ok(await page.isVisible('#iv-qb-' + id + ' .iv-aloud'));
    const box = await page.evaluate((i) => { const r = document.getElementById('iv-q-' + i).getBoundingClientRect(); return { top: r.top, h: innerHeight }; }, id);
    assert.ok(box.top >= 0 && box.top < box.h * 0.5, `the question is scrolled into view (top ${Math.round(box.top)})`);
    assert.match(await page.textContent('.iv-notice'), /filters were cleared/);
    assert.equal(await page.inputValue('#iv-f-cat'), '');
    // A link from the global search lands on the same question.
    await c.go('#/today');
    await page.keyboard.press('/');
    await page.waitForSelector('dialog[open] #search-input');
    const words = await page.evaluate((i) => App.course.data().interview.find((q) => q.id === i).q.replace(/[`*]/g, '').split(/\s+/).slice(0, 7).join(' '), id);
    await page.keyboard.type(words);
    await page.waitForSelector('#search-list .sr-item');
    const pick = await page.evaluate((i) => Array.from(document.querySelectorAll('#search-list .sr-item')).findIndex((li) => /Interview/.test(li.textContent)), id);
    assert.ok(pick >= 0, 'search lists the interview question');
    await page.click('#search-list .sr-item >> nth=' + pick);
    await page.waitForFunction(() => /^#\/interview\?q=/.test(location.hash));
    await page.waitForFunction(() => document.activeElement && /^iv-qt-/.test(document.activeElement.id));
  }, { targets: REAL });

  t.test('mock interview: two timed sections with notes, a rubric score saved, and the link back to the Module 13 checkpoint', async (c) => {
    const { page, assert } = c;
    await page.clock.install();
    if (!(await ready(c))) return;
    const m = await page.evaluate(() => { const ms = App.course.data().mocks; const x = ms.find((y) => y.id === 'mock-kl-design-review') || ms[0]; return { id: x.id, n: x.rubric.length, s1: x.sections[0].name, s2: x.sections[1].name, min1: x.sections[0].minutes, crit: x.rubric.map((r) => r.criterion) }; });
    await c.go('#/interview/mock/' + m.id);
    if (m.id === 'mock-kl-design-review') {
      const want = await page.evaluate(() => { const mod = App.course.modules().find((x) => x.checkpoint && x.checkpoint.mock === 'mock-kl-design-review'); return App.href.checkpoint(mod.id, 'mock'); });
      assert.equal(await page.getAttribute('#iv-cp-link', 'href'), want, 'the mock links back to the checkpoint that uses it');
      assert.equal(want, '#/learn/m13/checkpoint?part=mock');
    }
    assert.ok(await page.isVisible('#iv-sec-1 .iv-strip .iv-tstart'), 'the timer sits in the first section');
    await page.click('.iv-tstart');
    await page.fill('#iv-mn-1', 'Walked the request path in order; forgot the outbox.');
    await page.clock.runFor(61000);
    assert.equal(await page.textContent('#iv-sec-1 .iv-time'), (m.min1 - 2) + ':59', 'the section counts down');
    assert.match(await page.textContent('#iv-sec-1 .iv-strip-all'), /Whole mock: 1:01 used/);
    await page.click('.iv-next');
    assert.ok(await page.isVisible('#iv-sec-2 .iv-strip'), 'Next section moves the timer to section 2');
    assert.match(await page.textContent('#iv-sec-1 .iv-sec-status'), /Done in 1:01/);
    assert.match(await page.textContent('#iv-sec-2 .iv-sec-status'), /Now/);
    await page.fill('#iv-mn-2', 'No NAT gateway: endpoints carry the AWS traffic.');
    await page.clock.runFor(30000);
    await page.click('.iv-tpause');
    assert.match(await page.textContent('#iv-sec-2 .iv-tstate'), /paused/);
    assert.match(await page.textContent('#iv-sec-2 .iv-strip-all'), /Whole mock: 1:31 used/);
    // Saving needs every criterion.
    await page.click('#iv-mock-save');
    assert.ok(await page.isVisible('#iv-mock-err'), 'an unscored rubric is refused with a message');
    assert.equal(await page.evaluate((i) => App.attempts.list('mock', i).length, m.id), 0);
    const scores = [3, 2, 4, 3, 3, 2, 4].slice(0, m.n);
    for (let i = 0; i < m.n; i += 1) await page.check(`input[name="iv-rub-${i + 1}"][value="${scores[i]}"]`);
    assert.match(await page.textContent('#iv-mock-total'), new RegExp('Total: ' + scores.reduce((a, b) => a + b, 0) + ' of ' + m.n * 4));
    assert.equal(await page.inputValue('#iv-mock-min'), '2', 'minutes come from the timer');
    await page.click('#iv-mock-save');
    const a = await page.evaluate((i) => App.attempts.last('mock', i), m.id);
    const want = {};
    m.crit.forEach((k, i) => { want[k] = scores[i]; });
    assert.deepEqual(a.scores, want);
    assert.equal(a.total, scores.reduce((x, y) => x + y, 0));
    assert.equal(a.max, m.n * 4);
    assert.equal(a.minutes, 2);
    assert.deepEqual(Object.keys(a.notes), [m.s1, m.s2]);
    assert.match(a.notes[m.s1], /outbox/);
    assert.equal(await page.locator('.iv-attempts > li').count(), 1, 'the attempt is listed');
    // The notes are kept until "Start again".
    await page.waitForTimeout(600);
    await page.evaluate(() => App.save());
    await c.reload();
    assert.match(await page.inputValue('#iv-mn-1'), /outbox/);
  }, { targets: REAL });

  t.test('drill: hints one at a time, a ticked checklist item that survives a reload, and the model walk-through', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const d = await page.evaluate(() => { const x = App.course.data().drills[0]; return { id: x.id, hints: x.hints.length, items: x.checklist.length, minutes: x.minutes }; });
    await c.go('#/interview/drill/' + d.id);
    assert.match(await page.textContent('.iv-timer .iv-time'), new RegExp('^' + d.minutes + ':00$'), 'the countdown starts at the drill minutes');
    assert.equal(await visibleCount(page, '.iv-hint'), 0, 'no hint before you ask');
    await page.click('#iv-hint-btn');
    assert.equal(await visibleCount(page, '.iv-hint'), 1);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'iv-hint-1', 'focus moves to the new hint');
    await page.click('#iv-hint-btn');
    assert.equal(await visibleCount(page, '.iv-hint'), 2, 'hints are revealed one at a time');
    await page.check('#iv-dc-1');
    assert.equal(await page.evaluate((k) => App.checks.get(k, 0), 'drill:' + d.id), true, 'the tick is saved with App.checks');
    assert.match(await page.textContent('#iv-check-tally'), new RegExp('1 of ' + d.items));
    await page.fill('#iv-drill-notes', 'Route table first, then the NAT gateway subnet.');
    await page.locator('#iv-drill-notes').blur();
    assert.equal(await page.isVisible('#iv-walk'), false);
    await page.click('#iv-walk-btn');
    assert.ok(await page.isVisible('#iv-walk'), 'the walk-through is shown on request');
    assert.equal(await page.getAttribute('#iv-walk-btn', 'aria-expanded'), 'true');
    await page.evaluate(() => App.save());
    await c.reload();
    assert.equal(await page.isChecked('#iv-dc-1'), true, 'the tick survives a reload');
    assert.equal(await visibleCount(page, '.iv-hint'), 2, 'so do the hints shown');
    assert.match(await page.inputValue('#iv-drill-notes'), /NAT gateway subnet/, 'and the working notes');
    await page.fill('#iv-drill-min', '11');
    await page.click('#iv-drill-save');
    const a = await page.evaluate((i) => App.attempts.last('drill', i), d.id);
    assert.equal(a.minutes, 11);
    assert.equal(a.checked, 1);
    assert.equal(a.of, d.items);
    assert.equal(a.hints, 2);
    assert.match(await page.textContent('#view .iv-attempts-host'), /1 of/);
    // Start again clears the ticks, hints and notes (after a confirmation); saved attempts stay.
    await page.click('#iv-drill-again');
    await page.click('dialog[open] .dlg-foot .btn-primary');
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    await page.waitForFunction(() => document.querySelector('#iv-dc-1') && !document.querySelector('#iv-dc-1').checked);
    assert.equal(await visibleCount(page, '.iv-hint'), 0);
    assert.equal(await page.evaluate((i) => App.attempts.list('drill', i).length, d.id), 1);
  }, { targets: REAL });

  t.test('design exercise: the model diagram renders, the cost estimate shows priced tokens, and the attempt is saved', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const id = await page.evaluate(() => { const ds = App.course.data().designs; const x = ds.find((y) => JSON.stringify(y.model).includes('"diagram"')) || ds[0]; return x.id; });
    await c.go('#/interview/design/' + id);
    assert.match(await page.textContent('.iv-timer .iv-time'), /^45:00$/, 'a 45-minute timer');
    assert.equal(await page.isVisible('#iv-model'), false, 'the model is hidden until you ask');
    await page.fill('#iv-design-notes', 'CloudFront, HTTP API, Lambda, kl-orders on demand, SQS buffer.');
    await page.click('#iv-model-btn');
    const dg = await page.evaluate(() => {
      const svg = document.querySelector('#iv-model .blk-diagram svg.dg-svg');
      if (!svg) return null;
      const r = svg.getBoundingClientRect();
      const lab = (svg.getAttribute('aria-labelledby') || '').split(' ').map((x) => document.getElementById(x)).filter(Boolean).map((e) => e.textContent).join(' ');
      return { role: svg.getAttribute('role'), w: r.width, h: r.height, labels: svg.querySelectorAll('.dg-label').length, name: lab };
    });
    assert.ok(dg, 'the model contains a diagram');
    assert.equal(dg.role, 'img');
    assert.ok(dg.w > 200 && dg.h > 100, 'the diagram is drawn');
    assert.ok(dg.labels >= 3, 'with labelled nodes');
    assert.ok(dg.name.length > 20, 'and a title and description for screen readers');
    await page.click('#iv-cost-btn');
    assert.ok(await page.isVisible('#iv-cost'));
    assert.ok(await page.evaluate(() => document.querySelectorAll('#iv-cost .md-cost, #iv-cost .md-price').length > 0), 'the cost estimate renders its price tokens');
    assert.equal(await page.evaluate(() => /\{\{(cost|price):/.test(document.getElementById('iv-cost').textContent)), false, 'no raw tokens');
    await page.check('input[name="iv-design-score"][value="2"]');
    await page.fill('#iv-design-min', '47');
    await page.click('#iv-design-save');
    const a = await page.evaluate((i) => App.attempts.last('design', i), id);
    assert.equal(a.minutes, 47);
    assert.equal(a.score, 2);
    assert.equal(a.model, true);
    assert.equal(a.cost, true);
    assert.match(a.notes, /SQS buffer/);
    assert.equal(await page.locator('.iv-attempts > li').count(), 1);
  }, { targets: REAL });

  t.test('STAR story: four parts saved as a note, listed in Notes and in its Markdown export', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const b = await page.evaluate(() => { const x = App.course.data().behavioural[0]; return { id: x.id, prompt: x.prompt }; });
    await c.go('#/interview/star');
    const story = { situation: 'In my portfolio project P1, every release replaced the instances behind kl-alb.', task: 'Prove a new image rolls out with no failed requests.',
      action: 'Ran the load test during the instance refresh and switched the health check type to ELB.', result: 'Zero 5xx responses in five minutes at 50 requests a second.' };
    for (const [k, v] of Object.entries(story)) await page.fill(`#iv-star-${b.id}-${k}`, v);
    await page.locator(`#iv-star-${b.id}-result`).blur();
    const note = await page.evaluate((i) => App.notes.get(i), b.id);
    assert.ok(note.includes('**Situation:** ' + story.situation), 'the note holds the situation');
    assert.ok(note.includes('**Task:** ' + story.task) && note.includes('**Action:** ' + story.action) && note.includes('**Result:** ' + story.result), 'and every other part');
    assert.ok(note.includes(b.prompt.slice(0, 30)), 'and says which prompt it answers');
    assert.match(await page.textContent(`#iv-star-${b.id}-status`), /Saved/);
    await c.go('#/notes');
    assert.ok((await page.textContent('#view .notes-list')).includes(story.action), 'the story appears in Notes');
    const dl = await c.download(() => page.click('#view .page-actions .btn'));
    assert.ok(dl.text.includes('**Result:** ' + story.result), 'and in the Markdown export');
    await page.evaluate(() => App.save());
    await c.reload();
    await c.go(await page.evaluate((i) => App.href.star(i), b.id));
    assert.equal(await page.inputValue(`#iv-star-${b.id}-task`), story.task, 'the editor reads the parts back');
    assert.equal(await page.inputValue(`#iv-star-${b.id}-action`), story.action);
    // The bank lists the story as written.
    await c.go('#/interview');
    const row = await page.evaluate((i) => { const a = document.querySelector('#view a[href="' + App.href.star(i) + '"]'); return a ? a.closest('li').textContent : ''; }, b.id);
    assert.match(row, /Written/);
  }, { targets: REAL });

  t.test('keyboard only: open a question, start the speaking timer, reveal the answer and score it', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    await c.go('#/interview');
    const id = await page.getAttribute('.iv-list > li >> nth=0', 'data-id');
    assert.ok(await c.tabTo('#iv-qt-' + id), 'the first question is reachable with Tab');
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.notEqual(ring, 'none', 'focus is visible');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('#iv-qt-' + id, 'aria-expanded'), 'true', 'Enter opens it');
    assert.ok(await c.tabTo('#iv-qb-' + id + ' .iv-tstart', 10), 'the speaking timer is next');
    await page.keyboard.press('Enter');
    assert.ok(await page.evaluate((i) => document.activeElement.matches('#iv-qb-' + i + ' .iv-tpause'), id), 'focus stays on the timer controls');
    assert.match(await page.textContent('#iv-qb-' + id + ' .iv-tstate'), /left/);
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#iv-qb-' + id + ' .iv-tstate'), /paused/, 'Enter pauses it');
    assert.ok(await c.tabTo('#iv-qrb-' + id, 10), 'then the reveal button');
    await page.keyboard.press('Enter');
    assert.ok(await page.isVisible('#iv-qr-' + id), 'Enter reveals the model answer');
    assert.ok(await c.tabTo('#iv-qr-' + id + ' .iv-followup > summary', 20), 'a follow-up is reachable');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.parentElement.open), true, 'Enter shows its answer');
    assert.ok(await c.tabTo('#iv-qr-' + id + ' .iv-score-btn[data-score="4"]', 20), 'the self-score buttons are reachable');
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate((i) => App.attempts.last('interview', i).score, id), 4, 'Space records the score');
    assert.equal(await page.getAttribute('#iv-qr-' + id + ' .iv-score-btn[data-score="4"]', 'aria-pressed'), 'true');
    assert.ok(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), 'focus stays visible on the score buttons');
  }, { targets: REAL });

  t.test('timers: polite announcements at the start, at a few points and when time is up, with the state in words', async (c) => {
    const { page, assert } = c;
    await page.clock.install();
    if (!(await ready(c))) return;
    const said = () => page.evaluate(() => document.getElementById('announcer').textContent);
    assert.equal(await page.getAttribute('#announcer', 'aria-live'), 'polite');
    // The 45-second speaking timer: start, 15 seconds left, time is up (it stops at zero).
    await c.go('#/interview');
    const id = await page.getAttribute('.iv-list > li >> nth=0', 'data-id');
    await openQ(page, id);
    await page.click('#iv-qb-' + id + ' .iv-tstart');
    await page.clock.runFor(100);
    assert.match(await said(), /speaking timer started: 45 seconds/);
    assert.match(await page.textContent('#iv-qb-' + id + ' .iv-tstate'), /^left$/);
    await page.clock.runFor(30000);
    assert.match(await said(), /15 seconds left/);
    await page.clock.runFor(15500);
    assert.match(await said(), /Time is up/);
    assert.equal(await page.textContent('#iv-qb-' + id + ' .iv-time'), '0:00');
    assert.match(await page.textContent('#iv-qb-' + id + ' .iv-tstate'), /time is up/, 'the end is said in words, not only by colour');
    // A drill countdown: half time, 1 minute left, then it counts the time over.
    const dr = await page.evaluate(() => { const x = App.course.data().drills.find((d) => d.minutes >= 10) || App.course.data().drills[0]; return { id: x.id, min: x.minutes }; });
    await c.go('#/interview/drill/' + dr.id);
    await page.click('.iv-tstart');
    const half = Math.floor(dr.min / 2);
    await page.clock.runFor((dr.min - half) * 60000 + 500);
    assert.match(await said(), new RegExp(half + ' minutes left'));
    await page.clock.runFor(2 * 60000);
    assert.match(await said(), new RegExp(half + ' minutes left'), 'nothing is said between the points');
    await page.clock.runFor((half - 3) * 60000);
    assert.match(await said(), /1 minute left/);
    await page.clock.runFor(62000);
    assert.match(await said(), /Time is up/);
    assert.match(await page.textContent('.iv-timer .iv-time'), /^\+0:0\d$/, 'the time over is shown');
    assert.match(await page.textContent('.iv-timer .iv-tstate'), /over the time/);
    // A mock section: its start, 1 minute left, and time up for the section.
    const mk = await page.evaluate(() => { const x = App.course.data().mocks.find((m) => m.sections[0].minutes >= 2) || App.course.data().mocks[0]; return { id: x.id, name: x.sections[0].name, min: x.sections[0].minutes }; });
    await c.go('#/interview/mock/' + mk.id);
    await page.click('.iv-tstart');
    await page.clock.runFor(100);
    assert.match(await said(), new RegExp('Section 1 of \\d+: ' + mk.name));
    await page.clock.runFor((mk.min - 1) * 60000 + 500);
    assert.match(await said(), new RegExp('1 minute left for ' + mk.name));
    await page.clock.runFor(60000);
    assert.match(await said(), new RegExp('Time is up for ' + mk.name));
    assert.match(await page.textContent('#iv-sec-1 .iv-tstate'), /over the time/);
  }, { targets: REAL });

  t.test('revision mode: the bank shows only each question, its must-include badge and the model answer', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    await page.evaluate(() => App.setRevisionMode(true));
    await c.go('#/interview');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-revision')), 'on');
    const r = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.iv-list > li'));
      const bank = App.course.data().interview;
      return { n: items.length, answers: document.querySelectorAll('.iv-list .iv-answer').length, buttons: document.querySelectorAll('.iv-list .iv-q-btn').length,
        timers: document.querySelectorAll('.iv-list .iv-timer').length, extra: document.querySelectorAll('.iv-list .iv-followup, .iv-list .iv-why, .iv-list .iv-score, .iv-list .iv-aloud').length,
        badges: document.querySelectorAll('.iv-list .badge').length, must: items.filter((li) => bank.find((q) => q.id === li.dataset.id).must).length,
        mustBadges: items.filter((li) => li.querySelector('.badge')).every((li) => bank.find((q) => q.id === li.dataset.id).must) };
    });
    assert.ok(r.n > 0);
    assert.equal(r.answers, r.n, 'every question shows its model answer');
    assert.equal(r.buttons + r.timers + r.extra, 0, 'no speaking timer, follow-ups, why notes or self-scores');
    assert.equal(r.badges, r.must, 'the only badge is must-include, on must-include questions');
    assert.ok(r.mustBadges);
    await page.click('#iv-rev-off');
    await page.waitForSelector('.iv-list .iv-q-btn');
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-revision')), false, 'Show everything turns revision mode off');
  }, { targets: REAL });

  t.test('print: timers, filters and navigation are hidden; answers and models print expanded', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    await c.go('#/interview');
    const ids = await page.evaluate(() => Array.from(document.querySelectorAll('.iv-list > li')).slice(0, 2).map((li) => li.dataset.id));
    await page.click('#iv-qt-' + ids[0]);
    assert.ok(await page.isVisible('#iv-qb-' + ids[0] + ' .iv-timer'), 'the timer is on screen');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.isVisible('#iv-qb-' + ids[0] + ' .iv-timer'), false, 'no timer in print');
    assert.equal(await page.isVisible('.iv-filter-card'), false, 'no filters in print');
    assert.equal(await page.isVisible('#sidebar'), false, 'no navigation in print');
    assert.ok(await page.isVisible('#iv-qr-' + ids[0]), 'the hidden model answer prints');
    assert.ok(await page.isVisible('#iv-qr-' + ids[1]), 'so does the answer of a question that was never opened');
    await page.emulateMedia({ media: 'screen' });
    const d = await page.evaluate(() => App.course.data().designs[0].id);
    await c.go('#/interview/design/' + d);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.isVisible('.iv-timer'), false);
    assert.ok(await page.isVisible('#iv-model'), 'the design model prints expanded');
    assert.ok(await page.isVisible('#iv-cost'));
    await page.emulateMedia({ media: 'screen' });
    const dr = await page.evaluate(() => App.course.data().drills[0].id);
    await c.go('#/interview/drill/' + dr);
    await page.emulateMedia({ media: 'print' });
    assert.ok(await page.isVisible('#iv-hint-1') && await page.isVisible('#iv-walk'), 'hints and the walk-through print expanded');
    await page.emulateMedia({ media: 'screen' });
  }, { targets: REAL });

  t.test('axe-core: no serious or critical issues on the bank, a mock, a drill, a design and the STAR page, light and dark', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const ids = await page.evaluate(() => ({ mock: App.course.data().mocks.find((m) => m.id === 'mock-kl-design-review') ? 'mock-kl-design-review' : App.course.data().mocks[0].id,
      drill: App.course.data().drills[0].id, design: App.course.data().designs[0].id }));
    const problems = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      await c.go('#/interview');
      const q = await page.getAttribute('.iv-list > li >> nth=0', 'data-id');
      await revealQ(page, q);
      await page.evaluate((i) => { document.querySelector('#iv-qr-' + i + ' details.iv-followup').open = true; }, q);
      await page.click('#iv-qr-' + q + ' .iv-score-btn[data-score="2"]');
      await page.check('#iv-f-must');
      problems.push(...await c.axe(`#/interview (${theme})`));
      await page.uncheck('#iv-f-must');
      await c.go('#/interview/mock/' + ids.mock);
      await page.click('.iv-tstart');
      await page.click('#iv-sec-1 details.iv-listen > summary');
      await page.check('input[name="iv-rub-1"][value="3"]');
      problems.push(...await c.axe(`mock (${theme})`));
      await c.go('#/interview/drill/' + ids.drill);
      await page.click('#iv-hint-btn');
      await page.check('#iv-dc-1');
      await page.click('#iv-walk-btn');
      problems.push(...await c.axe(`drill (${theme})`));
      await c.go('#/interview/design/' + ids.design);
      await page.click('#iv-model-btn');
      await page.click('#iv-cost-btn');
      problems.push(...await c.axe(`design (${theme})`));
      await c.go('#/interview/star');
      await page.click('#view details.iv-guide >> nth=0 >> summary');
      problems.push(...await c.axe(`STAR stories (${theme})`));
    }
    await page.evaluate(() => App.setRevisionMode(true));
    await c.go('#/interview');
    problems.push(...await c.axe('#/interview (revision mode)'));
    assert.deepEqual(problems, []);
  }, { targets: REAL });

  t.test('390 px and 320 px: the interview screens never scroll sideways', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const ids = await page.evaluate(() => ({ mock: App.course.data().mocks[0].id, drill: App.course.data().drills[0].id, design: App.course.data().designs[0].id }));
    async function all(width) {
      await c.go('#/interview');
      assert.equal(await page.isVisible('#iv-f-cat'), false, 'the filter lists fold on phones');
      await page.click('#iv-f-toggle');
      assert.ok(await page.isVisible('#iv-f-cat'), 'and open with the Filters button');
      await c.noHScroll(`bank with the filters open at ${width} px`);
      await page.click('#iv-f-toggle');
      const q = await page.getAttribute('.iv-list > li >> nth=0', 'data-id');
      await revealQ(page, q);
      await c.noHScroll(`bank at ${width} px`);
      await page.evaluate(() => App.setRevisionMode(true));
      await c.go('#/interview');
      await c.noHScroll(`bank in revision mode at ${width} px`);
      await page.evaluate(() => App.setRevisionMode(false));
      for (const m of await page.evaluate(() => App.course.data().mocks.map((x) => x.id))) {
        await c.go('#/interview/mock/' + m);
        await page.click('.iv-tstart');
        await c.noHScroll(`mock ${m} at ${width} px`);
      }
      await c.go('#/interview/drill/' + ids.drill);
      await page.click('#iv-hint-btn');
      await page.click('#iv-walk-btn');
      await c.noHScroll(`drill at ${width} px`);
      for (const d of await page.evaluate(() => App.course.data().designs.map((x) => x.id))) {
        await c.go('#/interview/design/' + d);
        await page.click('#iv-model-btn');
        await page.click('#iv-cost-btn');
        await c.noHScroll(`design ${d} at ${width} px`);
      }
      await c.go('#/interview/star');
      await c.noHScroll(`STAR stories at ${width} px`);
    }
    await all(390);
    await page.setViewportSize({ width: 320, height: 640 });
    await all(320);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, targets: REAL });

  t.test('interview screens without interview content: empty states and no errors', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    if (!(await page.evaluate(() => !!(window.App && App.iv)))) return;
    if (await page.evaluate(() => (App.course.data().interview || []).length)) return;
    await c.go('#/interview');
    assert.equal(await c.h1(), 'Interview preparation');
    assert.match(await page.textContent('#view'), /not in this build yet/);
    await c.go('#/interview/mock/mock-none');
    assert.equal(await c.h1(), 'Mock interview not found');
    await c.go('#/interview/drill/drill-none');
    assert.equal(await c.h1(), 'Drill not found');
    await c.go('#/interview/design/design-none');
    assert.equal(await c.h1(), 'Design exercise not found');
    await c.go('#/interview/star');
    assert.match(await page.textContent('#view'), /not in this build yet/);
    assert.deepEqual(await c.axe('#/interview/star (no content)'), []);
  }, { targets: ['fixture'] });
};

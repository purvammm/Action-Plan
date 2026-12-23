// Browser tests for the Learn part (shell-learn): lessons, labs, quizzes, try-it, YAML checks, flashcards,
// reviews, checkpoints and downloads.
//   node tools/build.mjs && node tests/e2e-learn.mjs
// Uses tests/lib.mjs (Playwright core, file:// page, console-error and network listeners).
import { launch, open, test, assert, report } from './lib.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const browser = await launch();
const seen = [];
const track = (p) => { seen.push(p); return p; };
const ready = (page) => page.waitForFunction(() => window.App && window.App.ready === true, null, { timeout: 15000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(App.store.state)));

/** Press Tab until fn(arg) is true in the page (keyboard only). Returns the number of presses. */
async function tabUntil(page, fn, arg, max = 300) {
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(fn, arg)) return i;
  }
  throw new Error('Tab never reached the target: ' + fn.toString().slice(0, 120));
}
/** From the focused radio, select option `want` (its value) with arrow keys or Space, as a keyboard user would. */
async function pickRadio(page, want) {
  const { order, at } = await page.evaluate(() => {
    const a = document.activeElement;
    const all = Array.from(document.querySelectorAll(`input[type=radio][name="${a.name}"]`)).map((x) => x.value);
    return { order: all, at: all.indexOf(a.value) };
  });
  const k = (order.indexOf(String(want)) - at + order.length) % order.length;
  if (k === 0) await page.keyboard.press('Space');
  for (let i = 0; i < k; i++) await page.keyboard.press('ArrowDown');
}

/** Answer the open question inside scope (a CSS selector) through the DOM, right or wrong. */
function answerOpen(page, scope, right) {
  return page.evaluate(({ scope, right }) => {
    const root = document.querySelector(scope);
    const qz = root.querySelector('.qz:not(.is-right):not(.is-wrong)');
    const id = qz.dataset.qid;
    const q = App.C.questions[id] || Object.values(App.C.lessons).flatMap((l) => l.tryIt).find((t) => t.id === id);
    const type = qz.dataset.type;
    if (type === 'single' || type === 'multi') {
      const ok = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
      const bad = q.options.map((o, i) => (o.correct ? -1 : i)).filter((i) => i >= 0);
      const pick = right ? (type === 'single' ? [ok[0]] : ok) : [bad[0]];
      for (const i of pick) qz.querySelector(`input[value="${i}"]`).click();
    } else if (type === 'order') {
      const list = qz.querySelector('.qz-order');
      if (right) Array.from(list.children).sort((a, b) => a.dataset.i - b.dataset.i).forEach((li) => list.appendChild(li));
    } else if (type === 'match') {
      const sels = Array.from(qz.querySelectorAll('select'));
      sels.forEach((s, i) => { s.value = String(right ? i : (i + 1) % sels.length); s.dispatchEvent(new Event('change', { bubbles: true })); });
    } else if (type === 'text') {
      qz.querySelector('input').value = right ? q.answers.find((a) => !/^\/.*\/[a-z]*$/.test(a)) : 'not the answer';
    }
    qz.querySelector('.qz-check').click();
    const whys = Array.from(qz.querySelectorAll('.opt-why')).filter((w) => !w.hidden).length;
    return { id, type, whys, options: q.options ? q.options.length : 0, right: qz.classList.contains('is-right') };
  }, { scope, right });
}

console.log('e2e-learn');

await test('Learn index and a module page render with per-module progress', async () => {
  const p = track(await open(browser, '#/learn'));
  const r = await p.page.evaluate(() => ({ phases: document.querySelectorAll('.phase-group').length, mods: document.querySelectorAll('.module-card').length, bars: document.querySelectorAll('.module-card .progress-bar').length }));
  assert(r.phases === 5 && r.mods === 15 && r.bars === 15, 'phases/modules/bars ' + JSON.stringify(r));
  await p.page.evaluate(() => { location.hash = '#/learn/m01'; });
  await p.page.waitForSelector('.module-page #mod-objectives');
  const m = await p.page.evaluate(() => ({
    parts: ['mod-intro', 'mod-objectives', 'mod-items', 'mod-quiz', 'mod-summary', 'mod-cheatsheet', 'mod-refs'].filter((id) => document.getElementById(id)).length,
    items: document.querySelectorAll('.item-row').length, quiz: !!document.querySelector('a[href="#/quiz/module/m01"]'),
  }));
  assert(m.parts === 7 && m.items === 4 && m.quiz, 'module page ' + JSON.stringify(m));
  await p.ctx.close();
});

await test('lesson l6.2 shows the twelve parts in order, the example badges and a full "On this page" list', async () => {
  const p = track(await open(browser, '#/learn/m06/l6.2'));
  const r = await p.page.evaluate(() => ({
    parts: Array.from(document.querySelectorAll('.lesson [id^="part-"]')).map((x) => x.id),
    h2: Array.from(document.querySelectorAll('.lesson section.part > h2')).map((x) => x.textContent.trim()),
    tabs: document.querySelectorAll('.part-example [role="tab"]').length,
    badge: document.querySelector('.run-badge .badge') && document.querySelector('.run-badge').textContent,
    toc: document.querySelectorAll('.toc-link').length,
    deeperClosed: !document.querySelector('.part-deeper details').open,
    refsNewTab: Array.from(document.querySelectorAll('.part-refs a')).every((a) => a.target === '_blank' && /noopener/.test(a.rel)),
    prevNext: document.querySelectorAll('.prev-next a').length,
    h1: document.querySelector('main h1').textContent,
  }));
  const want = ['part-1', 'part-2', 'part-3', 'part-4', 'part-5', 'part-6', 'part-7', 'part-8', 'part-9', 'part-10', 'part-11', 'part-12'];
  assert(JSON.stringify(r.parts) === JSON.stringify(want), 'parts ' + r.parts.join(','));
  assert(r.h2[0] === '2. In simple words' && r.h2[10] === '12. Official references', 'numbered headings ' + r.h2.join(' | '));
  assert(r.tabs === 2, 'two example tabs, got ' + r.tabs);
  assert(/Recorded from a real run/.test(r.badge) && /recorded 23 Dec 2026/.test(r.badge), 'badge ' + r.badge);
  assert(r.toc >= 14, 'toc entries ' + r.toc);
  assert(r.deeperClosed && r.refsNewTab && r.prevNext >= 1 && /6\.2/.test(r.h1), JSON.stringify(r));
  await p.page.click('.part-example [role="tab"]:nth-child(2)');
  const second = await p.page.evaluate(() => document.querySelector('.part-example [role="tabpanel"]:not([hidden]) .run-badge').textContent);
  assert(/Not yet recorded \(output pending\)/.test(second), 'pending badge ' + second);
  await p.ctx.close();
});

await test('complete a lesson, reload: still complete, and its flashcards are in the deck and reviewable with keys', async () => {
  const p = track(await open(browser, '#/learn/m06/l6.2'));
  await p.page.click('.lesson-head .mark-done');
  await p.page.waitForSelector('.lesson-head .undo-done');
  await sleep(400);
  await p.page.reload();
  await ready(p.page);
  const s = await state(p.page);
  const ui = await p.page.evaluate(() => ({ undo: !!document.querySelector('.lesson-head .undo-done'), note: document.querySelector('.cards-note').textContent }));
  assert(s.lessons['l6.2'] && s.lessons['l6.2'].done && s.lessons['l6.2'].doneAt, 'lesson done after reload');
  for (const c of ['fc-l6.2-1', 'fc-l6.2-2', 'fc-l6.2-3', 'fc-l6.2-4']) assert(s.cards[c], 'card in deck: ' + c);
  assert(ui.undo && /4 cards from this lesson are in your review deck/.test(ui.note), 'header and cards note ' + JSON.stringify(ui));
  // Undo puts it back and removes the unreviewed cards; complete again for the review below.
  await p.page.click('.lesson-head .undo-done');
  let s2 = await state(p.page);
  assert(!s2.lessons['l6.2'].done && !s2.cards['fc-l6.2-1'], 'undo un-completes and removes unreviewed cards');
  await p.page.click('.lesson-head .mark-done');
  // Flashcards: Space flips, 3 rates Good, the due date moves to tomorrow.
  await p.page.evaluate(() => { location.hash = '#/practice/cards'; });
  await p.page.waitForSelector('.fc-card');
  const first = await p.page.evaluate(() => App.srs.due()[0]);
  await p.page.keyboard.press('Space');
  await p.page.waitForSelector('.fc-rate:not([hidden])');
  await p.page.keyboard.press('3');
  s2 = await state(p.page);
  const tomorrow = await p.page.evaluate(() => App.util.addDays(App.util.dayKey(), 1));
  const pos = await p.page.evaluate(() => document.querySelector('#fc-review-h').textContent);
  assert(s2.cards[first].due === tomorrow && s2.cards[first].interval === 1 && s2.cards[first].reps === 1, 'Good moves the card to tomorrow ' + JSON.stringify(s2.cards[first]));
  assert(/Card 2 of 4/.test(pos), 'next card shown: ' + pos);
  await p.ctx.close();
});

await test('a module quiz attempt is saved with score and time; every option is explained; Retry incorrect re-asks only the misses; Make a card', async () => {
  const p = track(await open(browser, '#/quiz/module/m01'));
  const n = await p.page.evaluate(() => App.C.modules.find((m) => m.id === 'm01').quiz.length);
  const answers = [];
  for (let i = 0; i < n; i++) {
    const a = await answerOpen(p.page, '.quiz', i >= 2);
    answers.push(a);
    if (a.type === 'single' || a.type === 'multi') assert(a.whys === a.options, `every option explained for ${a.id}: ${a.whys}/${a.options}`);
    if (i === 0) {
      await p.page.click('.quiz-after .make-card');
      const made = await p.page.evaluate(() => ({ cards: App.store.state.customCards.length, label: document.querySelector('.quiz-after .make-card').textContent }));
      assert(made.cards === 1 && /Card in your deck/.test(made.label), 'make a card ' + JSON.stringify(made));
    }
    await p.page.click('.quiz-next');
  }
  const s = await state(p.page);
  const att = s.attempts.filter((a) => a.kind === 'module' && a.ref === 'm01');
  assert(att.length === 1 && att[0].total === n && att[0].score === n - 2 && att[0].ms > 0 && Object.keys(att[0].answers).length === n, 'attempt ' + JSON.stringify(att));
  assert(answers.slice(0, 2).every((a) => !a.right) && answers.slice(2).every((a) => a.right), 'grading ' + JSON.stringify(answers.map((a) => [a.id, a.right])));
  const wrongIds = answers.slice(0, 2).map((a) => a.id);
  for (const id of wrongIds) assert(s.qstats[id] && s.qstats[id].retry, 'retry scheduled for ' + id);
  assert(s.customCards[0].source.includes(wrongIds[0]) && s.cards[s.customCards[0].id], 'card source and deck ' + JSON.stringify(s.customCards[0]));
  const head = await p.page.evaluate(() => document.querySelector('.quiz-result-title').textContent);
  assert(new RegExp(`${n - 2} of ${n}`).test(head), 'result title ' + head);
  await p.page.click('.retry-btn');
  const pos = await p.page.evaluate(() => document.querySelector('.quiz-pos').textContent);
  assert(/question 1 of 2/.test(pos), 'retry has only the misses: ' + pos);
  for (let i = 0; i < 2; i++) {
    const a = await answerOpen(p.page, '.quiz', true);
    assert(wrongIds.includes(a.id), 'retry asks a missed question ' + a.id);
    await p.page.click('.quiz-next');
  }
  const s2 = await state(p.page);
  const retry = s2.attempts.filter((a) => a.kind === 'retry');
  assert(retry.length === 1 && retry[0].score === 2 && retry[0].total === 2 && retry[0].of === 'module', 'retry attempt ' + JSON.stringify(retry));
  for (const id of wrongIds) assert(s2.qstats[id].retry === null, 'retry cleared after a right answer: ' + id);
  await p.ctx.close();
});

await test('a YAML try-it fails with the starter and passes with the model answer; YAML checks understand selectors and quantities', async () => {
  const p = track(await open(browser, '#/learn/m06/l6.2'));
  const sel = '[data-tid="t6.2b"]';
  await p.page.click(`${sel} .qz-actions .btn-primary`);
  let r = await p.page.evaluate((sel) => ({ fails: document.querySelectorAll(`${sel} .yr-item.is-fail`).length, total: document.querySelectorAll(`${sel} .yr-item`).length, verdict: document.querySelector(`${sel} .yaml-results .qz-verdict`).textContent, actual: document.querySelector(`${sel} .yr-item.is-fail .yr-actual`).textContent, saved: App.store.state.tries['t6.2b'] }), sel);
  assert(r.total === 7 && r.fails > 0 && /of 7 checks pass/.test(r.verdict) && /not set/.test(r.actual) && r.saved.correct === false, 'starter fails ' + JSON.stringify(r));
  const model = await p.page.evaluate(() => App.C.lessons['l6.2'].tryIt.find((t) => t.id === 't6.2b').model);
  await p.page.fill(`${sel} textarea`, model);
  await p.page.click(`${sel} .qz-actions .btn-primary`);
  r = await p.page.evaluate((sel) => ({ fails: document.querySelectorAll(`${sel} .yr-item.is-fail`).length, verdict: document.querySelector(`${sel} .yaml-results .qz-verdict`).textContent, model: !document.querySelector(`${sel} .yaml-model`).hidden, saved: App.store.state.tries['t6.2b'] }), sel);
  assert(r.fails === 0 && /All 7 checks pass/.test(r.verdict) && r.model && r.saved.correct === true, 'model passes ' + JSON.stringify(r));
  const unit = await p.page.evaluate(() => {
    const doc = 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: x\n  labels:\n    app.kubernetes.io/name: booking-api\nspec:\n  containers:\n    - name: a\n      image: localhost:5001/seatsaathi/seat-search:1.4.2\n      resources:\n        limits: {memory: 1Gi, cpu: 500m}\n    - name: booking-api\n      ports: [{containerPort: 8080}]\n';
    const res = App.yamlcheck.run(doc, [
      { path: 'spec.containers[name=booking-api].ports[0].containerPort', op: 'equals', value: 8080 },
      { path: 'spec.containers[0].resources.limits.memory', op: 'gte', value: '512Mi' },
      { path: 'spec.containers[0].resources.limits.cpu', op: 'lte', value: 1 },
      { path: 'spec.containers[0].resources.limits.cpu', op: 'equals', value: '0.5' },
      { path: 'spec.hostNetwork', op: 'absent' },
      { path: 'metadata.labels.app.kubernetes.io/name', op: 'equals', value: 'booking-api' },
      { path: 'metadata.labels["app.kubernetes.io/name"]', op: 'matches', value: '^booking' },
      { path: 'spec.containers', op: 'contains', value: { name: 'a' } },
      { path: 'spec.containers[0].image', op: 'matches', value: ':latest$' },
      { path: 'spec.containers[name=missing].image', op: 'exists' },
    ]);
    const bad = App.yamlcheck.run('a: b\n c: d\n', [{ path: 'a', op: 'exists' }]);
    return { pass: res.results.map((x) => x.pass), ok: res.ok, err: bad.error, badOk: bad.ok };
  });
  assert(JSON.stringify(unit.pass) === JSON.stringify([true, true, true, true, true, true, true, true, false, false]) && !unit.ok, 'yamlcheck ' + JSON.stringify(unit.pass));
  assert(/^Line 2, column \d+/.test(unit.err) && !unit.badOk, 'parse error with line: ' + unit.err);
  await p.ctx.close();
});

await test('lab step checkboxes and "verified" persist across reload', async () => {
  const p = track(await open(browser, '#/learn/m01/lab01'));
  await p.page.click('#lab01-step-0');
  await p.page.click('#lab01-step-2');
  await p.page.click('#lab01-verified');
  await sleep(400);
  await p.page.reload();
  await ready(p.page);
  const r = await p.page.evaluate(() => ({ s0: document.getElementById('lab01-step-0').checked, s1: document.getElementById('lab01-step-1').checked, s2: document.getElementById('lab01-step-2').checked, v: document.getElementById('lab01-verified').checked, st: App.store.state.labs.lab01, stats: App.progress.moduleStats('m01').labsDone, progress: document.querySelector('.lab-progress-text').textContent }));
  assert(r.s0 && !r.s1 && r.s2 && r.v, 'checkboxes after reload ' + JSON.stringify(r));
  assert(r.st.steps[0] === true && r.st.steps[2] === true && !r.st.steps[1] && r.st.verified === true && r.stats === 1, 'lab state ' + JSON.stringify(r.st));
  assert(/2 of 10 steps done/.test(r.progress), 'progress text ' + r.progress);
  await p.ctx.close();
});

await test('lab files download one by one and as a valid .zip (signature, CRC-32, execute bit)', async () => {
  const p = track(await open(browser, '#/learn/m01/lab01'));
  const expected = await p.page.evaluate(() => Object.keys(App.C.files).filter((k) => k.startsWith('labs/m01-container-by-hand/')).length);
  const [dl] = await Promise.all([p.page.waitForEvent('download'), p.page.click('.zip-btn')]);
  assert(dl.suggestedFilename() === 'm01-container-by-hand.zip', 'zip name ' + dl.suggestedFilename());
  const buf = readFileSync(await dl.path());
  assert(buf.readUInt32LE(0) === 0x04034b50, 'local file header signature PK\\3\\4');
  const eocd = buf.length - 22;
  assert(buf.readUInt32LE(eocd) === 0x06054b50, 'end of central directory signature PK\\5\\6');
  assert(buf.readUInt16LE(eocd + 10) === expected, `entries ${buf.readUInt16LE(eocd + 10)} of ${expected}`);
  const dir = mkdtempSync(join(tmpdir(), 'zip-'));
  const zp = join(dir, 'lab.zip');
  writeFileSync(zp, buf);
  const py = 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nbad=z.testzip()\nv=[i for i in z.infolist() if i.filename.endswith("/verify.sh")][0]\nprint(json.dumps({"bad":bad,"n":len(z.infolist()),"names":all(i.filename.startswith("m01-container-by-hand/") for i in z.infolist()),"exec":bool((v.external_attr>>16)&0o111),"readme":z.read("m01-container-by-hand/README.md").decode()[:40]}))';
  const out = JSON.parse(execFileSync('python3', ['-c', py, zp], { encoding: 'utf8' }));
  assert(out.bad === null && out.n === expected && out.names && out.exec, 'python zipfile check ' + JSON.stringify(out));
  const readme = await p.page.evaluate(() => App.C.files['labs/m01-container-by-hand/README.md'].slice(0, 40));
  assert(out.readme === readme, 'zip content matches the course file');
  const btn = await p.page.evaluateHandle(() => Array.from(document.querySelectorAll('.file-row')).find((r) => r.querySelector('.file-path').textContent === 'verify.sh').querySelector('.file-dl'));
  const [one] = await Promise.all([p.page.waitForEvent('download'), btn.click()]);
  const text = readFileSync(await one.path(), 'utf8');
  const want = await p.page.evaluate(() => App.C.files['labs/m01-container-by-hand/verify.sh']);
  assert(one.suggestedFilename() === 'verify.sh' && text === want, 'single file download');
  await p.ctx.close();
});

await test('keyboard only through l6.2: skip link, Mark complete, predict, YAML editor, order buttons', async () => {
  const p = track(await open(browser, '#/learn/m06/l6.2'));
  const pg = p.page;
  await pg.keyboard.press('Tab');
  assert(await pg.evaluate(() => document.activeElement.classList.contains('skip-link')), 'first Tab is the skip link');
  await pg.keyboard.press('Enter');
  await tabUntil(pg, () => document.activeElement.matches('.lesson-head .mark-done'));
  await pg.keyboard.press('Enter');
  assert(await pg.evaluate(() => document.activeElement.matches('.lesson-head .undo-done') && App.progress.lessonDone('l6.2')), 'completed; focus on Undo');
  // Predict: radios with arrows, then commit with Enter.
  await tabUntil(pg, () => document.activeElement.matches('[data-tid="t6.2a"] input[type=radio]'));
  const right = await pg.evaluate(() => App.C.lessons['l6.2'].tryIt[0].options.findIndex((o) => o.correct));
  await pickRadio(pg, right);
  await pg.keyboard.press('Tab');
  assert(await pg.evaluate(() => document.activeElement.matches('[data-tid="t6.2a"] .qz-check')), 'Tab reaches Commit');
  await pg.keyboard.press('Enter');
  const t1 = await pg.evaluate(() => ({ focus: document.activeElement.className, saved: App.store.state.tries['t6.2a'] }));
  assert(/qz-feedback/.test(t1.focus) && t1.saved && t1.saved.correct === true, 'predict committed by keyboard ' + JSON.stringify(t1));
  // YAML editor: select all, type the model answer, Tab to Check, Enter.
  await tabUntil(pg, () => document.activeElement.matches('[data-tid="t6.2b"] textarea'));
  const model = await pg.evaluate(() => App.C.lessons['l6.2'].tryIt.find((t) => t.id === 't6.2b').model);
  await pg.keyboard.press('Control+A');
  await pg.keyboard.insertText(model);
  await pg.keyboard.press('Tab');
  assert(await pg.evaluate(() => /Check the YAML/.test(document.activeElement.textContent)), 'Tab reaches Check the YAML');
  await pg.keyboard.press('Enter');
  assert(await pg.evaluate(() => App.store.state.tries['t6.2b'].correct === true && document.activeElement.classList.contains('yaml-results')), 'YAML passes by keyboard');
  // Order: Move down keeps focus on the moved item's button.
  await tabUntil(pg, () => document.activeElement.matches('[data-tid="t6.2c"] .ord-down'));
  const before = await pg.evaluate(() => { const li = document.activeElement.closest('li'); return { i: li.dataset.i, at: Array.from(li.parentNode.children).indexOf(li) }; });
  await pg.keyboard.press('Enter');
  const after = await pg.evaluate(() => { const li = document.activeElement.closest('li'); return { i: li && li.dataset.i, at: li ? Array.from(li.parentNode.children).indexOf(li) : -1, down: document.activeElement.matches('.ord-down') }; });
  assert(after.down && after.i === before.i && after.at === before.at + 1, 'moved down with focus kept ' + JSON.stringify({ before, after }));
  await p.ctx.close();
});

await test('keyboard only through a quiz (single, multi, text) and the attempt is saved', async () => {
  const p = track(await open(browser, '#/quiz/lesson/l6.2'));
  const pg = p.page;
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('Enter');
  for (let k = 0; k < 3; k++) {
    const qid = await pg.evaluate(() => document.querySelector('.qz:not(.is-right):not(.is-wrong)').dataset.qid);
    const q = await pg.evaluate((id) => App.C.questions[id], qid);
    if (q.type === 'single') {
      await tabUntil(pg, () => document.activeElement.matches('.qz input[type=radio]'));
      await pickRadio(pg, q.options.findIndex((o) => o.correct));
      await pg.keyboard.press('Tab');
    } else if (q.type === 'multi') {
      await tabUntil(pg, () => document.activeElement.matches('.qz input[type=checkbox]'));
      while (await pg.evaluate(() => document.activeElement.matches('.qz input[type=checkbox]'))) {
        const v = await pg.evaluate(() => Number(document.activeElement.value));
        if (q.options[v].correct) await pg.keyboard.press('Space');
        await pg.keyboard.press('Tab');
      }
    } else if (q.type === 'text') {
      await tabUntil(pg, () => document.activeElement.matches('.qz input[type=text]'));
      await pg.keyboard.type(q.answers[0]);
    }
    if (q.type === 'text') await pg.keyboard.press('Enter');
    else {
      assert(await pg.evaluate(() => document.activeElement.matches('.qz-check')), 'focus on Check for ' + qid);
      await pg.keyboard.press('Enter');
    }
    assert(await pg.evaluate((id) => document.querySelector(`.qz[data-qid="${id}"]`).classList.contains('is-right'), qid), 'answered right by keyboard: ' + qid);
    await tabUntil(pg, () => document.activeElement.matches('.quiz-next'));
    await pg.keyboard.press('Enter');
  }
  const r = await pg.evaluate(() => ({ title: document.activeElement.textContent, att: App.store.state.attempts.filter((a) => a.kind === 'quick' && a.ref === 'l6.2') }));
  assert(/3 of 3/.test(r.title) && r.att.length === 1 && r.att[0].score === 3, 'result focused and saved ' + JSON.stringify(r));
  await p.ctx.close();
});

await test('revision mode keeps the interview answer, mistakes, tables, recall, flashcards and the module cheat sheet', async () => {
  const p = track(await open(browser, '#/learn/m01/l1.4'));
  await p.page.evaluate(() => App.prefs.setRevision(true));
  await p.page.waitForSelector('.lesson.rev-on');
  const r = await p.page.evaluate(() => ({
    gone: ['part-2', 'part-3', 'part-5', 'part-6', 'part-8', 'part-9', 'part-12'].filter((id) => document.getElementById(id)),
    kept: ['part-1', 'part-4', 'part-7', 'part-10', 'part-11', 'part-cheatsheet'].filter((id) => document.getElementById(id)),
    howOnlyTables: Array.from(document.querySelectorAll('.how-body > *')).every((el) => el.matches('.table-wrap, h3, h4, h5, p') && (!el.matches('p') || /:\s*$/.test(el.textContent))),
    tables: document.querySelectorAll('.how-body .table-wrap').length,
    answerShown: !document.querySelector('#part-10 .disclosure-body').hidden,
    cardsShown: Array.from(document.querySelectorAll('.lesson-cards .disclosure-body')).every((d) => !d.hidden),
    quick: !!document.querySelector('#part-11 .quiz'),
  }));
  assert(!r.gone.length && r.kept.length === 6 && r.howOnlyTables && r.tables > 0 && r.answerShown && r.cardsShown && !r.quick, 'revision view ' + JSON.stringify(r));
  await p.page.evaluate(() => App.prefs.setRevision(false));
  await p.page.waitForSelector('#part-2');
  await p.ctx.close();
});

await test('weekly review mixes modules; checkpoint finish marks the phase complete', async () => {
  const p = track(await open(browser, '#/review/rev2'));
  const mixed = await p.page.evaluate(() => {
    const a = App.quiz.mixed(['m01', 'm02'], 12, 42);
    const b = App.quiz.mixed(['m01', 'm02'], 12, 42);
    return { same: JSON.stringify(a) === JSON.stringify(b), n: a.length, mods: Array.from(new Set(a.map((id) => App.C.questions[id].module))).sort().join(',') };
  });
  assert(mixed.same && mixed.n === 12 && mixed.mods === 'm01,m02', 'mixed() ' + JSON.stringify(mixed));
  await p.page.click('#rev-quiz .quiz-launch .btn-primary');
  const pos = await p.page.evaluate(() => document.querySelector('#rev-quiz .quiz-pos').textContent);
  assert(/Question 1 of 15/.test(pos), 'review quiz ' + pos);
  await p.page.evaluate(() => { location.hash = '#/checkpoint/cp1'; });
  await p.page.waitForSelector('.cp-page .cp-finish');
  await p.page.click('.cp-page .page-header .cp-finish');
  await p.page.waitForSelector('dialog[open] .dialog-actions');
  await p.page.click('dialog[open] .dialog-actions .btn-primary');
  await p.page.waitForSelector('.cp-page .page-header .done-state');
  const r = await p.page.evaluate(() => ({ done: App.store.state.checkpoints.cp1 && App.store.state.checkpoints.cp1.done, phase: App.progress.phaseComplete('p1') }));
  assert(r.done && r.phase, 'checkpoint done and phase complete ' + JSON.stringify(r));
  await p.ctx.close();
});

await test('phone width 390: no page-level horizontal scroll on a lesson, a lab and a quiz', async () => {
  for (const route of ['#/learn/m06/l6.2', '#/learn/m01/l1.4', '#/learn/m01/lab01', '#/quiz/module/m01', '#/practice/cards', '#/learn']) {
    const p = track(await open(browser, route, { device: 'phone' }));
    await sleep(200);
    const w = await p.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    assert(w.sw <= w.iw, `${route}: scrollWidth ${w.sw} > ${w.iw}`);
    await p.ctx.close();
  }
});

await test('zero console errors and zero network requests on every page', async () => {
  const errs = seen.flatMap((p) => p.errors);
  const reqs = seen.flatMap((p) => p.requests);
  assert(!errs.length, 'console errors: ' + errs.slice(0, 5).join(' | '));
  assert(!reqs.length, 'network requests: ' + reqs.slice(0, 5).join(' | '));
});

await browser.close();
report('e2e-learn');

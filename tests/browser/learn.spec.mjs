// Learning views (src/app/30–34 and the simulators they embed), on the real content:
//   - keyboard only (B9): through a lesson (skip link, the tabs of a worked example, a try-it task answered and
//     revealed, the three quick questions, Mark complete) and a module quiz (answer, check, Retry incorrect), with a
//     visible focus ring on every control the Tab key reaches (an outline or shadow not clipped by a scroll box);
//   - labs: ticked steps survive a reload; the billing timer starts, shows in the top bar and stops;
//   - simulators: every widget embed in the content mounts with its preset; play, pause, step and reset work with
//     the keyboard on an animated one; Tab reaches the controls of each simulator, each with a visible focus ring;
//   - revision mode (B5): the ⚡ toggle hides the long explanations and keeps interview answers, traps, key
//     tables, the quick recall and the cheat sheets.
// Targets: content and real. A build without the queue simulator's UI (src/app/65-w-queue-sim.js) may show its
// "not available in this build" notice; once Widgets.get('queue-sim') exists, its embeds must mount like the others.
// When the committed aws-cloud-course.html is not a build of the current source, a focus-ring problem the content
// target (the current source) did not have, and the live lab progress of src/app/33-lab.js, are reported as notes.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REAL = ['content', 'real'];
const KEY = 'aws-cloud-course:v1';

// The source files whose current text is not inside this build (see course-wide.spec.mjs).
const builtText = new Map();
function sourceFiles() {
  const list = (dir, ext) => (fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => dir + '/' + f) : []);
  return [].concat(list('src/lib', '.js'), list('src/widgets', '.js'), list('src/app', '.js'), list('src/content', '.js'), list('src/styles', '.css'));
}
function lagging(c, files) {
  if (c.target !== 'real') return [];
  const file = fileURLToPath(c.url);
  if (!builtText.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    const m = /<script type="application\/octet-stream" id="kl-bundle"[^>]*>([^<]+)<\/script>/.exec(html);
    let js = '';
    if (m) { try { js = JSON.parse(zlib.inflateRawSync(Buffer.from(m[1], 'base64')).toString('utf8')).map((e) => e[1]).join('\n'); } catch (e) { js = ''; } }
    builtText.set(file, html + '\n' + js);
  }
  return files.filter((f) => !builtText.get(file).includes(fs.readFileSync(path.join(ROOT, f), 'utf8')));
}

// Fails on the problems; on a real build older than the source, only on those the content target also had.
const onContent = new Map();
function settle(c, key, problems) {
  if (c.target === 'content') onContent.set(key, new Set(problems));
  let list = problems;
  if (c.target === 'real' && onContent.has(key) && problems.length) {
    const lag = lagging(c, sourceFiles());
    if (lag.length) {
      const known = onContent.get(key);
      const stale = problems.filter((x) => !known.has(x));
      list = problems.filter((x) => known.has(x));
      if (stale.length) console.log(`      note: aws-cloud-course.html is older than ${lag.length} source file(s) (${lag.slice(0, 4).join(', ')}${lag.length > 4 ? ', …' : ''}); ${stale.length} problem(s) the current source does not have are reported, not failed (rebuild it with node tools/build.mjs):\n        ${stale.join('\n        ')}`);
    }
  }
  c.assert.deepEqual(list, [], 'every control reached with Tab shows its focus');
}
// A focus ring that cannot be seen goes into the log (with what it is and where).
function noteRing(log, f) { if (f && !f.none && f.shown && !f.ring) log.add(`${f.desc}: ${f.kind ? f.kind + ' with ' + f.sides + ' of 4 sides visible' : 'no focus indicator'}`); }

// ---------------------------------------------------------------- keyboard helpers
// The focused element and whether its focus indicator can be seen: an outline or a box-shadow (or the ring a
// component draws on the next sibling), with at least three of its four sides inside every scroll box around it.
function focusProbe(sel) {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { none: true, match: false };
  const cs = getComputedStyle(el);
  const clear = (col) => !col || col === 'transparent' || /rgba\([^)]*,\s*0(\.0+)?\)$/.test(col);
  const r = el.getBoundingClientRect();
  // a visually hidden input (a segmented control's radio) shows its focus on the element after it
  const hiddenInput = cs.opacity === '0' || r.width <= 2 || r.height <= 2;
  let kind = '';
  let width = 0;
  let offset = 0;
  if (!hiddenInput && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !clear(cs.outlineColor)) { kind = 'outline'; width = parseFloat(cs.outlineWidth); offset = parseFloat(cs.outlineOffset) || 0; }
  else if (!hiddenInput && cs.boxShadow && cs.boxShadow !== 'none') { kind = 'shadow'; width = 2; }
  else {
    const s = el.nextElementSibling && getComputedStyle(el.nextElementSibling);
    if (s && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !clear(s.outlineColor)) kind = 'sibling';
  }
  let sides = 0;
  if (kind === 'outline' || kind === 'shadow') {
    let L = 0; let T = 0; let R = innerWidth; let B = innerHeight;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const ar = a.getBoundingClientRect();
      const l = ar.left + a.clientLeft;
      const t = ar.top + a.clientTop;
      L = Math.max(L, l); T = Math.max(T, t); R = Math.min(R, l + a.clientWidth); B = Math.min(B, t + a.clientHeight);
    }
    const o = offset + width;
    const i = offset;
    const span = (a0, a1, lo, hi) => Math.min(a1, hi) - Math.max(a0, lo);
    const alongY = span(r.top, r.bottom, T, B) > 3;
    const alongX = span(r.left, r.right, L, R) > 3;
    sides = [span(r.left - o, r.left - i, L, R) > 1 && alongY, span(r.right + i, r.right + o, L, R) > 1 && alongY,
      span(r.top - o, r.top - i, T, B) > 1 && alongX, span(r.bottom + i, r.bottom + o, T, B) > 1 && alongX].filter(Boolean).length;
  }
  const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
  const name = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const box = el.closest('[data-widget], article.qe, section[id], header, nav, aside');
  const where = box ? (box.getAttribute('data-widget') || box.id || box.tagName.toLowerCase()) : '';
  return { desc: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls + (name ? ' "' + name + '"' : '') + (where ? ' in ' + where : ''),
    kind, sides, ring: kind === 'sibling' || sides >= 3, match: !!sel && el.matches(sel), shown: r.width > 0 && r.height > 0 };
}
// Presses Tab until `sel` has focus, noting every control on the way whose focus cannot be seen.
async function tabTo(c, sel, log, max = 400) {
  for (let i = 0; i < max; i += 1) {
    await c.page.keyboard.press('Tab');
    const f = await c.page.evaluate(focusProbe, sel);
    log.stops = (log.stops || 0) + 1;
    noteRing(log, f);
    if (f.match) return f;
  }
  throw new Error(`${sel} is not reachable with the Tab key (${max} presses)`);
}
// Answers a choice question with the keyboard: Space and the arrow keys in a radio group, Space on checkboxes.
async function choose(c, card, want, log) {
  const { page } = c;
  const info = await page.evaluate((s) => { const ins = [...document.querySelectorAll(s + ' .qe-choices input')]; return { type: ins[0].type, values: ins.map((x) => +x.value) }; }, card);
  if (info.type === 'radio') {
    await tabTo(c, card + ' .qe-choices input', log);
    await page.keyboard.press('Space');
    for (let i = 0; i < info.values.indexOf(want[0]); i += 1) await page.keyboard.press('ArrowDown');
  } else {
    for (const v of info.values.filter((x) => want.includes(x))) {
      await tabTo(c, `${card} .qe-choices input[value="${v}"]`, log);
      await page.keyboard.press('Space');
    }
  }
  return page.evaluate((s) => [...document.querySelectorAll(s + ' .qe-choices input:checked')].map((x) => +x.value).sort((a, b) => a - b), card);
}
// Puts an order question right with the Move up buttons, from the keyboard.
async function sortOrder(c, card, log) {
  const { page } = c;
  const n = await page.locator(card + ' .qe-order-item').count();
  for (let p = 0; p < n; p += 1) {
    const k = await page.evaluate(([s, want]) => {
      const q = App.course.question(document.querySelector(s).dataset.qid).q;
      const text = App.qe.plain(q.items[want]);
      return [...document.querySelectorAll(s + ' .qe-order-item')].findIndex((li) => li.querySelector('button').getAttribute('aria-label').replace(/^Move (up|down): /, '') === text);
    }, [card, p]);
    if (k <= p) continue;
    await tabTo(c, `${card} .qe-order-item:nth-child(${k + 1}) button[aria-label^="Move up"]`, log);
    for (let i = k; i > p; i -= 1) {
      await page.keyboard.press('Enter');
      await page.waitForFunction(([s, pos]) => { const li = document.activeElement && document.activeElement.closest(s + ' .qe-order-item'); return !!li && [...li.parentNode.children].indexOf(li) === pos; }, [card, i - 1]);
    }
  }
}
// Answers any engine question with the keyboard (right or wrong), then Check answer with Enter.
async function answer(c, card, q, right, log) {
  const { page } = c;
  if (q.type === 'single' || q.type === 'multi') {
    const want = right ? q.correct : [q.wrong[0]];
    const got = await choose(c, card, want, log);
    c.assert.deepEqual(got, want.slice().sort((a, b) => a - b), `${card}: the keyboard chose the intended answers`);
  } else if (q.type === 'order') {
    if (right) await sortOrder(c, card, log);
  } else if (q.type === 'match') {
    for (let i = 0; i < q.pairs; i += 1) {
      await tabTo(c, `${card} .qe-match-row:nth-child(${i + 1}) select`, log);
      const steps = await page.evaluate(([s, row, ok]) => { const sel = document.querySelectorAll(s + ' .qe-match-row select')[row]; const opts = [...sel.options].map((o) => o.value); return ok ? opts.indexOf(String(row)) : (opts.findIndex((v, j) => j > 0 && v !== String(row))); }, [card, i, right]);
      for (let j = 0; j < steps; j += 1) await page.keyboard.press('ArrowDown');
    }
  } else if (q.type === 'short') {
    await tabTo(c, card + ' input.input', log);
    await page.keyboard.type(right && q.short ? q.short : 'not sure');
  }
  await tabTo(c, card + ' .qe-check', log);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${card}.is-right, ${card}.is-wrong, ${card}.is-self`);
  return page.evaluate((s) => document.querySelector(s).classList.contains('is-right'), card);
}
// What the tests need to know about engine questions (type, right and wrong option indexes, an accepted short
// answer), for a lesson (its first try-it task and its quick questions) or for the first module quiz.
function lessonFacts(id) {
  const f = (q) => ({ id: q.id || null, type: App.qe.typeOf(q), correct: (q.options || []).map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0),
    wrong: (q.options || []).map((o, i) => (o.correct ? -1 : i)).filter((i) => i >= 0), pairs: (q.pairs || []).length, short: q.type === 'short' ? Match.display(q.accept || []) : null });
  const l = App.course.lesson(id);
  return { task: f(l.tryIt[0]), quick: l.quick.map(f), cards: App.course.cardsOf(id).length };
}
function quizFacts() {
  const f = (q) => ({ id: q.id || null, type: App.qe.typeOf(q), correct: (q.options || []).map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0),
    wrong: (q.options || []).map((o, i) => (o.correct ? -1 : i)).filter((i) => i >= 0), pairs: (q.pairs || []).length, short: q.type === 'short' ? Match.display(q.accept || []) : null });
  const m = App.course.modules().find((x) => (x.quiz || []).length >= 10);
  return { mid: m.id, id: m.id + '-quiz', href: App.href.quiz(m.id), retry: App.href.quiz(m.id, 'retry'), qs: m.quiz.map(f) };
}
async function freshStart(c, hash) {
  await c.open();
  await c.setup();
  await c.go(hash);
  await c.reload();
  await c.page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
}

// ---------------------------------------------------------------- simulators
// Every widget embed in the content: where it is, and the buttons that reveal it (design exercises).
function widgetEmbeds() {
  const C = App.course.data();
  const out = [];
  const seen = new Set();
  function walk(x, where) {
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    if (Array.isArray(x)) { x.forEach((y) => walk(y, where)); return; }
    if (x.type === 'widget' && x.widget) out.push(Object.assign({ widget: String(x.widget), preset: x.preset != null ? String(x.preset) : '' }, where));
    Object.keys(x).forEach((k) => walk(x[k], where));
  }
  App.course.modules().forEach((m) => {
    (m.lessons || []).forEach((l) => walk(l, { route: App.href.lesson(l.id), in: l.id }));
    if (m.lab) walk(m.lab, { route: App.href.lab(m.id), in: m.lab.id });
    if (m.review) walk(m.review, { route: App.href.review(m.id), in: m.id + ' review' });
    if (m.checkpoint) walk(m.checkpoint, { route: App.href.checkpoint(m.id), in: m.id + ' checkpoint' });
    if (m.cheatsheet && m.cheatsheet.blocks) walk(m.cheatsheet.blocks, { route: App.href.cheatsheet(m.id), in: m.id + ' cheat sheet' });
  });
  (C.cheatsheets || []).forEach((s) => walk(s, { route: App.href.cheatsheet(s.id), in: 'cheat sheet ' + s.id }));
  (C.pages || []).forEach((p) => walk(p, { route: App.href.page(p.id), in: 'page ' + p.id }));
  (C.designs || []).forEach((d) => {
    walk(d.model, { route: App.href.design(d.id), in: d.id + ' model', reveal: '#iv-model-btn' });
    walk(d.cost, { route: App.href.design(d.id), in: d.id + ' cost', reveal: '#iv-cost-btn' });
  });
  (C.drills || []).forEach((d) => {
    walk(Object.assign({}, d, { walkthrough: null }), { route: App.href.drill(d.id), in: d.id });
    walk(d.walkthrough, { route: App.href.drill(d.id), in: d.id + ' walk-through', reveal: '#iv-walk-btn' });
  });
  (C.mocks || []).forEach((x) => walk(x, { route: App.href.mock(x.id), in: x.id }));
  (C.projects || []).forEach((x) => walk(x, { route: App.href.project(x.id), in: x.id }));
  walk(C.behavioural, { route: '#/interview/star', in: 'STAR prompts' });
  ['interview', 'saa', 'glossary', 'serviceMap', 'commands', 'adrs'].forEach((k) => walk(C[k], { route: null, in: k }));
  return out;
}
// The mount state of every widget host on the view.
function widgetHosts() {
  const LIB = { 'iam-eval': () => window.IamEval && Object.keys(IamEval.presets), 'cidr-planner': () => window.Cidr && Object.keys(Cidr.presets),
    'vpc-trace': () => window.VpcTrace && VpcTrace.presets, 'cost-estimator': () => window.CostCalc && CostCalc.presets,
    'ddb-modeller': () => window.DdbModel && DdbModel.presets, 'lambda-sim': () => window.LambdaSim && LambdaSim.presets, 'dr-planner': () => window.DrPlan && DrPlan.presets };
  const ANIMATED = ['iam-eval', 'vpc-trace', 'lambda-sim', 'dr-planner'];
  return [...document.querySelectorAll('#view .blk-widget[data-widget]')].map((h) => {
    const w = h.getAttribute('data-widget');
    const p = h.getAttribute('data-preset') || '';
    const lib = LIB[w] ? LIB[w]() : null;
    const cat = window.WidgetCatalog && WidgetCatalog.CATALOG[w];
    const missing = h.querySelector('.widget-missing');
    const sc = h.querySelector('.sim-controls');
    return { widget: w, preset: p, mounted: h.getAttribute('data-mounted') === '1', defined: !!(window.Widgets && Widgets.get(w)),
      missing: missing ? missing.textContent.trim().slice(0, 120) : '', root: LIB[w] ? !!h.querySelector('.w-' + w) : h.children.length > 0,
      presetKnown: !p || (lib ? lib.indexOf(p) >= 0 : true), inCatalog: !!(cat && (!p || (cat.presets && Object.prototype.hasOwnProperty.call(cat.presets, p)))),
      controls: ANIMATED.indexOf(w) < 0 || !!(sc && sc.querySelector('.sim-play') && sc.querySelector('.sim-step') && sc.querySelector('.sim-reset') && sc.querySelector('select')) };
  });
}

export default (t) => {
  t.test('keyboard only through a lesson: skip link, example tabs, a try-it task, the quick questions and Mark complete, with visible focus', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const pick = await page.evaluate(() => {
      const okQuick = (q) => q.type === 'single' || q.type === 'multi' || (q.type === 'short' && !!Match.display(q.accept || []));
      const l = App.course.lessons().find((x) => !/"type":"widget"/.test(JSON.stringify(x)) && (x.examples || []).some((e) => (e.tabs || []).length >= 2)
        && (x.tryIt || []).length && ['predict', 'mcq'].includes(x.tryIt[0].type) && (x.quick || []).length === 3 && x.quick.every(okQuick));
      return l ? { id: l.id, href: App.href.lesson(l.id) } : null;
    });
    assert.ok(pick, 'the content has a lesson with a tabbed example, a choice task first and three quick questions');
    const facts = await page.evaluate(lessonFacts, pick.id);
    await freshStart(c, pick.href);
    const log = new Set();
    // skip link
    await page.keyboard.press('Tab');
    const skip = await page.evaluate(focusProbe, '#skip-link');
    assert.ok(skip.match, 'the first Tab reaches the skip link');
    noteRing(log, skip);
    await page.keyboard.press('Enter');
    assert.ok(await page.evaluate(() => document.getElementById('main').contains(document.activeElement)), 'the skip link moves focus into the main content');
    // the tabs of a worked example: arrow keys, Home and End move the selection and show the panel
    await tabTo(c, '#examples .blk-tabs [role="tab"][aria-selected="true"]', log);
    const tabs = () => page.evaluate(() => {
      const list = document.activeElement.closest('[role="tablist"]');
      const box = list.closest('.blk-tabs');
      return { focused: [...list.querySelectorAll('[role="tab"]')].indexOf(document.activeElement), selected: [...list.querySelectorAll('[role="tab"]')].map((x) => x.getAttribute('aria-selected') === 'true'),
        shown: [...box.querySelectorAll('[role="tabpanel"]')].map((p) => !p.hidden), n: list.querySelectorAll('[role="tab"]').length };
    });
    await page.keyboard.press('ArrowRight');
    let st = await tabs();
    assert.equal(st.focused, 1, 'ArrowRight moves to the second tab');
    assert.deepEqual(st.selected.map((x, i) => x === (i === 1)), st.selected.map(() => true), 'the second tab is selected');
    assert.deepEqual(st.shown.map((x, i) => x === (i === 1)), st.shown.map(() => true), 'only the second panel is shown');
    await page.keyboard.press('End');
    st = await tabs();
    assert.equal(st.focused, st.n - 1, 'End moves to the last tab');
    await page.keyboard.press('Home');
    st = await tabs();
    assert.equal(st.focused, 0, 'Home moves back to the first tab');
    assert.ok(st.shown[0] && st.shown.filter(Boolean).length === 1, 'the first panel is shown again');
    noteRing(log, await page.evaluate(focusProbe, null));
    // the first try-it task: commit to the right answer, check it, and the explanations appear
    const task = `#${pick.id}-t1`;
    assert.equal(await page.isVisible(task + ' .qe-why'), false, 'nothing is explained before the check');
    assert.equal(await answer(c, task, facts.task, true, log), true, 'the try-it task is marked correct');
    assert.match(await page.textContent(task + ' .qe-verdict'), /Correct/);
    assert.ok(await page.evaluate((s) => document.activeElement === document.querySelector(s + ' .qe-verdict'), task), 'focus moves to the verdict');
    const whys = await page.evaluate((s) => [...document.querySelectorAll(s + ' .qe-why')].filter((w) => !w.hidden && w.textContent.trim()).length, task);
    assert.ok(whys >= 1, 'the explanations are revealed after the check');
    // the three quick questions, then the saved attempt
    const quick = await page.$$eval('#quick article.qe', (els) => els.map((e) => '#' + e.id));
    assert.equal(quick.length, 3);
    for (let i = 0; i < 3; i += 1) assert.equal(await answer(c, quick[i], facts.quick[i], true, log), true, `quick question ${i + 1} is answered right with the keyboard`);
    await page.waitForSelector('#quick .qe-summary:not([hidden])');
    const att = await page.evaluate((id) => App.quiz.attempts(id + '-quick'), pick.id);
    assert.equal(att.length, 1, 'the quick questions are saved as one attempt');
    assert.equal(att[0].score, 3);
    // Mark complete (the control at the end of the lesson)
    await tabTo(c, '.lesson-finish .complete-btn', log);
    await page.keyboard.press('Enter');
    await page.waitForFunction((id) => App.lessons.isDone(id), pick.id);
    assert.ok(await page.evaluate(() => document.activeElement.matches('.lesson-finish .uncomplete-btn')), 'focus stays on the control, now "Mark as not done"');
    noteRing(log, await page.evaluate(focusProbe, null));
    assert.match(await page.textContent('.lesson-head .complete-ctl'), /Completed/, 'the header control follows');
    assert.equal(await page.evaluate((id) => App.course.cardsOf(id).filter((x) => App.cards.get(x.id)).length, pick.id), facts.cards, 'the lesson’s flashcards joined the deck');
    console.log(`      ${pick.id}: ${log.stops} Tab presses, the focus ring checked at each`);
    settle(c, 'keyboard lesson', [...log]);
  }, { targets: REAL });

  t.test('keyboard only through a module quiz: answer, check, then Retry incorrect, with visible focus', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const quiz = await page.evaluate(quizFacts);
    // wrong on purpose: the first single-answer and the first multiple-answer question; every other one right
    const wrong = new Set([quiz.qs.find((q) => q.type === 'single'), quiz.qs.find((q) => q.type === 'multi')].filter(Boolean).map((q) => q.id));
    quiz.qs.filter((q) => q.type === 'short' && !q.short).forEach((q) => wrong.add(q.id));
    await freshStart(c, quiz.href);
    const log = new Set();
    for (const q of quiz.qs) {
      const ok = await answer(c, '#q-' + q.id, q, !wrong.has(q.id), log);
      assert.equal(ok, !wrong.has(q.id), `${q.id} (${q.type}) is marked ${wrong.has(q.id) ? 'wrong' : 'right'}`);
      if (!ok) assert.ok(await page.isVisible(`#q-${q.id} .qe-tools .btn`), `${q.id}: a wrong answer offers "Make a card"`);
    }
    await page.waitForSelector('.qe-summary:not([hidden])');
    const att = await page.evaluate((id) => App.quiz.last(id), quiz.id);
    assert.equal(att.score, quiz.qs.length - wrong.size, 'the attempt is saved with its score');
    assert.deepEqual((await page.evaluate((id) => App.quiz.misses(id), quiz.id)).slice().sort(), [...wrong].sort(), 'the misses are queued');
    await tabTo(c, `.qe-summary a.btn[href="${quiz.retry}"]`, log, 20);
    assert.match(await page.evaluate(() => document.activeElement.textContent), new RegExp('Retry incorrect \\(' + wrong.size + '\\)'));
    await page.keyboard.press('Enter');
    await page.waitForFunction((h) => App.current().hash === h, quiz.retry);
    const ids = await page.$$eval('#view article.qe', (els) => els.map((e) => e.dataset.qid));
    assert.deepEqual(ids.slice().sort(), [...wrong].sort(), 'the retry asks only the missed questions');
    await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
    for (const id of ids) assert.equal(await answer(c, '#q-' + id, quiz.qs.find((q) => q.id === id), true, log), true, `${id} is right on the retry`);
    await page.waitForSelector('.qe-summary:not([hidden])');
    assert.match(await page.textContent('.qe-summary'), /Retry finished/);
    assert.deepEqual(await page.evaluate((id) => App.quiz.misses(id), quiz.id), [], 'right answers clear the misses');
    assert.equal((await page.evaluate((id) => App.quiz.last(id), quiz.id)).retry, true, 'the retry is saved as a retry attempt');
    console.log(`      ${quiz.id}: ${quiz.qs.length} questions, ${wrong.size} missed on purpose and retried; ${log.stops} Tab presses, the focus ring checked at each`);
    settle(c, 'keyboard quiz', [...log]);
  }, { targets: REAL });

  t.test('labs: ticked steps survive a reload; the billing timer starts, shows in the top bar and stops', async (c) => {
    const { page, assert } = c;
    await page.clock.install();
    await c.open();
    await c.setup();
    const lab = await page.evaluate(() => {
      const m = App.course.modules().find((x) => x.lab && x.lab.billing && x.lab.billing.hourly && (x.lab.steps || []).length >= 3);
      const s = App.sessions.byItem(m.lab.id);
      return { mid: m.id, id: m.lab.id, href: App.href.lab(m.id), steps: m.lab.steps.length, minutes: m.lab.billing.timerMinutes || 50, title: m.lab.title, session: s ? s.id : null };
    });
    const key = 'lab:' + lab.id;
    await c.go(lab.href);
    assert.match(await page.textContent('.lab-page .pbar'), new RegExp('0 of ' + lab.steps));
    await page.click('#lab-step-1-done');
    await page.focus('#lab-step-3-done');
    await page.keyboard.press('Space');
    assert.deepEqual(await page.evaluate((k) => App.checks.list(k), key), [0, 2], 'a click and the Space key tick steps 1 and 3');
    const live = await page.textContent('.lab-page .pbar');
    if (!new RegExp('2 of ' + lab.steps).test(live) && lagging(c, ['src/app/33-lab.js']).length) console.log(`      note: this ${c.target} build predates the live "Steps ticked" count (src/app/33-lab.js); it shows "${live.trim()}"`);
    else assert.match(live, new RegExp('2 of ' + lab.steps), 'the progress follows the ticks at once');
    await page.clock.runFor(1000);
    assert.deepEqual(await page.evaluate(([k, id]) => (JSON.parse(localStorage.getItem(k) || '{}').checks || {})[id], [KEY, key]), [0, 2], 'the ticks are saved');
    await c.reload();
    assert.equal(await c.hash(), lab.href, 'the reload returns to the lab');
    assert.equal(await page.isChecked('#lab-step-1-done'), true, 'step 1 is still ticked');
    assert.equal(await page.isChecked('#lab-step-2-done'), false);
    assert.equal(await page.isChecked('#lab-step-3-done'), true, 'step 3 is still ticked');
    assert.match(await page.textContent('.lab-page .pbar'), new RegExp('2 of ' + lab.steps));
    await page.click('#lab-step-1-done');
    await page.clock.runFor(1000);
    await c.reload();
    assert.deepEqual(await page.evaluate((k) => App.checks.list(k), key), [2], 'unticking is saved too');
    // the billing timer
    assert.match(await page.textContent('.lab-billing'), /Billed by the hour/);
    const start = page.locator('.lab-billing button', { hasText: new RegExp('Start the ' + lab.minutes + '-minute lab timer') });
    assert.equal(await start.count(), 1, 'the billing warning has a timer button');
    assert.equal(await page.locator('#timer-slot .timer-chip').count(), 0);
    await start.click();
    const s0 = await page.evaluate(() => App.timer.state());
    assert.equal(s0.phase, 'focus');
    assert.equal(s0.minutes, lab.minutes);
    assert.equal(s0.label, 'Lab: ' + lab.title);
    assert.equal(s0.session, lab.session, 'the timer logs to the lab’s session');
    const chip = '#timer-slot .timer-chip';
    assert.ok(await page.isVisible(chip), 'the top bar shows the timer');
    assert.match(await page.textContent(chip), new RegExp('Focus ' + lab.minutes + ':00'));
    assert.match(await page.textContent('#toasts'), /run cleanup\.sh/, 'a toast says to clean up when the timer ends');
    await page.clock.runFor(12 * 60000 + 600);
    assert.match(await page.textContent(chip), new RegExp('Focus ' + String(lab.minutes - 12).padStart(2, '0') + ':00'), 'the chip counts down');
    assert.match(await page.getAttribute(chip, 'aria-label'), /left/);
    await c.go('#/today');
    assert.ok(await page.isVisible(chip), 'the timer keeps running on other pages');
    await page.click(chip);
    await page.waitForFunction((h) => App.current().hash === h, lab.session ? '#/session/' + lab.session : '#/today');
    await page.click('.timer-panel button:has-text("Stop and log")');
    assert.equal(await page.evaluate(() => App.timer.state().phase), 'idle', 'Stop ends the timer');
    assert.equal(await page.locator(chip).count(), 0, 'the chip is gone');
    const logged = await page.evaluate((sid) => ({ day: App.log.minutes(), sess: sid ? App.sessions.minutes(sid) : null }), lab.session);
    assert.equal(logged.day, 12, 'the 12 minutes are logged to today');
    if (lab.session) assert.equal(logged.sess, 12, 'and to the lab session');
  }, { targets: REAL });

  t.test('simulators: every widget embed in the content mounts with its preset, without errors', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const embeds = await page.evaluate(widgetEmbeds);
    assert.ok(embeds.length >= 20, `the content embeds simulators (${embeds.length})`);
    const problems = embeds.filter((e) => !e.route).map((e) => `${e.widget}:${e.preset} in ${e.in}: no route to check it from (extend widgetEmbeds)`);
    const byRoute = new Map();
    embeds.filter((e) => e.route).forEach((e) => { if (!byRoute.has(e.route)) byRoute.set(e.route, []); byRoute.get(e.route).push(e); });
    const seen = new Set();
    for (const [route, list] of byRoute) {
      const before = c.errors.length;
      await c.go(route);
      for (const sel of [...new Set(list.map((e) => e.reveal).filter(Boolean))]) {
        if ((await page.getAttribute(sel, 'aria-expanded')) !== 'true') await page.click(sel);
      }
      await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 50))));
      const hosts = await page.evaluate(widgetHosts);
      const need = {};
      list.forEach((e) => { const k = e.widget + ':' + e.preset; need[k] = (need[k] || 0) + 1; seen.add(k); });
      Object.keys(need).forEach((k) => {
        const got = hosts.filter((h) => h.widget + ':' + h.preset === k).length;
        if (got < need[k]) problems.push(`${route}: ${need[k]} × ${k} in the content, ${got} on the page`);
      });
      hosts.forEach((h) => {
        const what = `${route}: ${h.widget}:${h.preset}`;
        if (!h.inCatalog) problems.push(`${what}: not in the widget catalogue`);
        if (h.widget === 'queue-sim' && !h.defined) { if (!/not available in this build/.test(h.missing)) problems.push(`${what}: neither mounted nor the "not available" notice`); return; }
        if (!h.mounted) problems.push(`${what}: not mounted`);
        if (h.missing) problems.push(`${what}: ${h.missing}`);
        if (!h.root) problems.push(`${what}: the simulator did not draw`);
        if (!h.presetKnown) problems.push(`${what}: the simulator does not know this preset (it falls back to its default)`);
        if (!h.controls) problems.push(`${what}: no play, step, reset and speed controls`);
      });
      c.errors.slice(before).forEach((e) => problems.push(`${route}: ${e}`));
    }
    console.log(`      ${embeds.length} embeds of ${seen.size} widget presets on ${byRoute.size} pages; queue-sim UI ${await page.evaluate(() => (Widgets.get('queue-sim') ? 'present' : 'not built yet (notice allowed)'))}`);
    assert.deepEqual(problems, []);
  }, { targets: REAL });

  t.test('simulators: play, pause, step and reset with the keyboard (Lambda concurrency simulator)', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const lid = await page.evaluate(() => { const l = App.course.lessons().find((x) => (x.how || []).some((b) => b && b.type === 'widget' && b.widget === 'lambda-sim')); return l ? l.id : null; });
    assert.ok(lid, 'a lesson embeds the Lambda simulator in How it works');
    const href = await page.evaluate((id) => App.href.lesson(id, 'how'), lid);
    await c.go(href);
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'how-h');
    const log = new Set();
    const w = '#how .w-lambda-sim';
    await tabTo(c, w + ' .sim-play', log);
    const now = () => page.evaluate((s) => { const t = document.querySelector(s + ' .wls-nowhead').textContent; const m = /Second (\d+) of (\d+)/.exec(t); return m ? { at: +m[1], of: +m[2] } : { at: -1, of: 0, text: t }; }, w);
    const playing = () => page.getAttribute(w + ' .sim-play', 'aria-pressed');
    await page.keyboard.press('Space');
    assert.equal(await playing(), 'true', 'Space starts playback');
    assert.match(await page.textContent(w + ' .sim-play'), /Pause/);
    await page.waitForFunction((s) => { const m = /Second (\d+) of/.exec(document.querySelector(s + ' .wls-nowhead').textContent); return m && +m[1] >= 2; }, w, { timeout: 8000 });
    await page.keyboard.press('Space');
    assert.equal(await playing(), 'false', 'Space pauses');
    const paused = await now();
    await page.waitForTimeout(1200);
    assert.equal((await now()).at, paused.at, 'nothing moves while paused');
    await page.keyboard.press('ArrowRight');
    assert.equal((await now()).at, paused.at + 1, 'the Right arrow steps one second');
    assert.ok((await page.textContent(w + ' .wls-nowtext[aria-live="polite"]')).trim().length > 20, 'the step is explained in words');
    await page.keyboard.press('r');
    assert.equal((await now()).at, 0, 'R resets to the start');
    assert.equal(await playing(), 'false');
    await page.keyboard.press('ArrowRight');
    assert.equal((await now()).at, 1);
    // the buttons themselves work with Enter, and each shows its focus
    await tabTo(c, w + ' .sim-step', log, 5);
    await page.keyboard.press('Enter');
    assert.equal((await now()).at, 2, 'Enter on Step steps');
    await tabTo(c, w + ' .sim-reset', log, 5);
    await page.keyboard.press('Enter');
    assert.equal((await now()).at, 0, 'Enter on Reset resets');
    settle(c, 'keyboard simulator', [...log]);
  }, { targets: REAL });

  t.test('simulators: Tab reaches every control of each simulator, and each shows its focus ring', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    // the first embed of each simulator that is on a page without a reveal button
    const first = await page.evaluate(widgetEmbeds).then((list) => {
      const out = {};
      list.filter((e) => e.route && !e.reveal).forEach((e) => { if (!out[e.widget]) out[e.widget] = e; });
      return Object.values(out);
    });
    const log = new Set();
    const counts = [];
    for (const e of first) {
      if (e.widget === 'queue-sim' && !(await page.evaluate(() => !!Widgets.get('queue-sim')))) { counts.push('queue-sim (no UI in this build)'); continue; }
      await c.go(e.route);
      const host = `#view .blk-widget[data-widget="${e.widget}"][data-preset="${e.preset}"]`;
      const ok = await page.evaluate((s) => {
        const el = document.querySelector(s);
        const f = el && el.querySelector('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex="0"]');
        if (f) { el.scrollIntoView({ block: 'start' }); f.focus(); }
        return !!f;
      }, host);
      if (!ok) { log.add(`${e.widget}:${e.preset}: no control to focus`); continue; }
      // re-enter the first control with the keyboard, then Tab through the simulator
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      let n = 0;
      for (let i = 0; i < 200; i += 1) {
        const f = await page.evaluate(focusProbe, null);
        if (!(await page.evaluate((s) => !!(document.activeElement && document.activeElement.closest(s)), host))) break;
        n += 1;
        noteRing(log, f);
        await page.keyboard.press('Tab');
      }
      if (n < 3) log.add(`${e.widget}:${e.preset}: only ${n} control(s) reached with Tab`);
      counts.push(`${e.widget} ${n}`);
    }
    assert.ok(first.length >= 7, `one page per simulator (${first.length})`);
    console.log(`      Tab stops per simulator: ${counts.join(', ')}`);
    settle(c, 'simulator focus', [...log]);
  }, { targets: REAL });

  t.test('revision mode: the ⚡ toggle hides long explanations and keeps interview answers, traps, key tables, quick recall and cheat sheets', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const pick = await page.evaluate(() => {
      const blocks = (l) => [].concat(l.how || [], l.production || [], l.deeper || []).filter((b) => b && typeof b === 'object');
      const l = App.course.lessons().find((x) => blocks(x).some((b) => b.type === 'table') && blocks(x).some((b) => b.type === 'callout' && b.kind === 'warn'));
      const m = App.course.lessonModule(l.id);
      const sheet = App.course.modules().find((x) => x.cheatsheet);
      return { id: l.id, href: App.href.lesson(l.id), tables: blocks(l).filter((b) => b.type === 'table').length, warns: blocks(l).filter((b) => b.type === 'callout' && b.kind === 'warn').length,
        mistakes: (l.mistakes || []).length, followups: ((l.interview || {}).followups || []).length, cards: App.course.cardsOf(l.id).length, module: m.id, sheet: App.href.cheatsheet(sheet.id) };
    });
    const LONG = ['simple', 'analogy', 'how', 'examples', 'try', 'production', 'deeper', 'notes'];
    const KEPT = ['mistakes', 'tables', 'interview', 'recall', 'refs'];
    const parts = () => page.evaluate(() => [...document.querySelectorAll('#view article.lesson section.lesson-part[id]')].map((s) => s.id));
    // the cheat sheet first, without revision mode, to compare
    await c.go(pick.sheet);
    const sheetText = await page.textContent('.cheatsheet-body');
    await c.go(pick.href);
    const full = await parts();
    LONG.forEach((id) => { if (id !== 'analogy' && id !== 'deeper') assert.ok(full.includes(id), `the full lesson has ${id}`); });
    assert.equal(await page.getAttribute('#revision-btn', 'aria-pressed'), 'false');
    await page.click('#revision-btn');
    await page.waitForSelector('#view article.lesson.is-revision');
    assert.equal(await page.getAttribute('html', 'data-revision'), 'on');
    assert.equal(await page.getAttribute('#revision-btn', 'aria-pressed'), 'true', 'the ⚡ button shows that it is on');
    const rev = await parts();
    LONG.forEach((id) => assert.ok(!rev.includes(id), `revision mode hides ${id}`));
    KEPT.forEach((id) => assert.ok(rev.includes(id), `revision mode keeps ${id}`));
    assert.ok(await page.isVisible('.revision-note'), 'a note says what is hidden');
    assert.equal(await page.locator('#mistakes .mistake').count(), pick.mistakes, 'every common mistake is kept');
    assert.equal(await page.locator('#mistakes .blk-callout-warn').count(), pick.warns, 'every "Watch out" trap is collected');
    assert.equal(await page.locator('#tables table').count(), pick.tables, 'every key table is collected');
    assert.ok((await page.textContent('#interview .interview-answer')).trim().length > 100, 'the interview answer is shown');
    assert.equal(await page.locator('#interview details.followup').count(), pick.followups);
    assert.ok(await page.isVisible('#recall .recall-line'), 'the recall line is shown');
    assert.equal(await page.locator('#recall #quick article.qe').count(), 3, 'the quick questions are kept');
    assert.equal(await page.locator('#recall .fc-mini').count(), pick.cards, 'the flashcards are kept');
    // the cheat sheet is unchanged, and the interview bank keeps its model answers
    await c.go(pick.sheet);
    assert.equal(await page.textContent('.cheatsheet-body'), sheetText, 'the cheat sheet is shown in full');
    await c.go('#/interview');
    const answers = await page.evaluate(() => [...document.querySelectorAll('.iv-q-rev .iv-answer')].filter((e) => e.getClientRects().length && e.textContent.trim().length > 80).length);
    assert.ok(answers > 0, 'the interview bank shows the model answers without opening them');
    // it is a saved setting
    await c.go(pick.href);
    await c.reload();
    assert.ok(await page.isVisible('#view article.lesson.is-revision'), 'revision mode is still on after a reload');
    await page.click('.revision-note button');
    await page.waitForSelector('#view article.lesson:not(.is-revision) section#how');
    assert.equal(await page.getAttribute('html', 'data-revision'), null, '"Show everything" turns it off');
    assert.equal(await page.getAttribute('#revision-btn', 'aria-pressed'), 'false');
    assert.deepEqual(await parts(), full, 'the full lesson is back');
  }, { targets: REAL });
};

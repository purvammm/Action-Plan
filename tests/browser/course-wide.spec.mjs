// Course-wide checks on the real content (BUILD-PROMPT B4, B7 and B9):
//   - every learning page renders cleanly: all lessons in the twelve-part lesson anatomy, labs, module quizzes,
//     weekly reviews, checkpoints, cheat sheets (module and reference), reference pages and screens, projects,
//     mock interviews, drills and design exercises, with no console error, no "[unknown …]" token, no block
//     that could not be shown and no "not available in this build" message;
//   - no page-level sideways scrolling at 320, 375, 390, 768, 1024, 1280 and 1920 px;
//   - the performance budget on the real build: first contentful paint under 1 s, route changes under 100 ms.
// Targets: content (src/content built by build-fixture.mjs) and real (aws-cloud-course.html).
// Allowed: the queue simulator's "not available in this build" notice in a build without its UI
// (src/app/65-w-queue-sim.js; once Widgets.get('queue-sim') is defined it must mount like the others), and "This
// lab's files are not in this build" on the content target only (build-fixture.mjs embeds no lab files there).
// The real target is the committed aws-cloud-course.html. When it is not a build of the current source, a problem
// it shows that the content target (the current source, run first by --target all) did not show is reported as a
// note instead of failing (settle() below): it is fixed in the source and goes away with the next build.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REAL = ['content', 'real'];

// ---------------------------------------------------------------- helpers (Node side)
// The source files whose current text is not inside this build (a committed aws-cloud-course.html built before
// they changed). Always [] for the fixture and content targets, which are built from the current source.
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
  const text = builtText.get(file);
  return files.filter((f) => !text.includes(fs.readFileSync(path.join(ROOT, f), 'utf8')));
}

// Every learning route of the build, grouped by kind (read from COURSE through the App API).
function learningRoutes(page) {
  return page.evaluate(() => {
    const C = App.course.data();
    const r = [];
    const add = (kind, hash, id) => r.push({ kind, hash, id: id || null });
    App.course.modules().forEach((m) => {
      add('module', App.href.module(m.id), m.id);
      (m.lessons || []).forEach((l) => add('lesson', App.href.lesson(l.id), l.id));
      if (m.lab) add('lab', App.href.lab(m.id), m.id);
      if ((m.quiz || []).length) add('quiz', App.href.quiz(m.id), m.id);
      if (m.review) add('review', App.href.review(m.id), m.id);
      if (m.checkpoint) add('checkpoint', App.href.checkpoint(m.id), m.id);
      if (m.cheatsheet) add('cheatsheet', App.href.cheatsheet(m.id), m.id);
    });
    (C.cheatsheets || []).forEach((s) => add('cheatsheet', App.href.cheatsheet(s.id), s.id));
    (C.pages || []).forEach((p) => add('page', App.href.page(p.id), p.id));
    ['#/learn', '#/practice', '#/practice/flashcards', '#/practice/cards', '#/practice/weekly', '#/practice/retry', '#/practice/saa',
      '#/reference', '#/reference/glossary', '#/reference/commands', '#/reference/service-map', '#/reference/adrs', '#/reference/saa-map',
      '#/interview', '#/interview/star', '#/projects'].forEach((h) => add('screen', h));
    ((C.saa || []).map((q) => q.set).filter((s, i, a) => /^exam\d+$/.test(s) && a.indexOf(s) === i)).forEach((x) => add('exam', App.href.exam(x), x));
    (C.projects || []).forEach((p) => add('project', App.href.project(p.id), p.id));
    (C.mocks || []).forEach((p) => add('mock', App.href.mock(p.id), p.id));
    (C.drills || []).forEach((p) => add('drill', App.href.drill(p.id), p.id));
    (C.designs || []).forEach((p) => add('design', App.href.design(p.id), p.id));
    return r;
  });
}

// ---------------------------------------------------------------- page-side checks (self-contained functions)
// Problems on the current view: heading, unknown tokens, missing content or simulators, blocks not shown.
// The messages: a simulator or price "not available in this build" (src/app/05-widgets.js, src/widgets/cost.js and
// dr-plan.js), an empty state "not in this build yet", a price or lab files "not in this build" (the DynamoDB and
// Lambda simulators, the lab page), a block that "could not be shown", "The simulator failed to start", and a run
// without its output ("Output not captured yet").
function inspectView(o) {
  const BAD = /not available in this build|not in this build yet|prices? (?:is|are) not in this build|files are not in this build|could not be shown|The simulator failed to start|Output not captured yet/i;
  const v = document.getElementById('view');
  const out = [];
  const h1s = v.querySelectorAll('h1');
  const h1 = h1s[0] ? h1s[0].textContent.replace(/\s+/g, ' ').trim() : '';
  if (h1s.length !== 1) out.push(h1s.length + ' <h1> elements');
  if (!h1) out.push('no heading');
  if (/not in this build|not in the course|not found$|^No (lab|weekly review|checkpoint) here$/i.test(h1)) out.push('a not-found page: "' + h1 + '"');
  const tokens = new Set();
  v.querySelectorAll('.md-unknown').forEach((e) => tokens.add(e.textContent.trim()));
  (v.textContent.match(/\[unknown [^\]]{0,80}\]/g) || []).forEach((t) => tokens.add(t));
  tokens.forEach((t) => out.push('unknown token ' + t));
  const queueSimLive = !!(window.Widgets && Widgets.get && Widgets.get('queue-sim'));
  const msgs = new Set();
  const walker = document.createTreeWalker(v, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode.nodeValue;
    if (!BAD.test(t)) continue;
    const host = walker.currentNode.parentElement && walker.currentNode.parentElement.closest('[data-widget]');
    const wid = host ? host.getAttribute('data-widget') : '';
    if (wid === 'queue-sim' && !queueSimLive && /not available in this build/.test(t)) continue;
    if (o && o.labFilesOk && /This lab's files are not in this build/.test(t)) continue;
    msgs.add('"' + t.replace(/\s+/g, ' ').trim().slice(0, 150) + '"' + (host ? ' in ' + wid + (host.getAttribute('data-preset') ? ':' + host.getAttribute('data-preset') : '') : ''));
  }
  msgs.forEach((m) => out.push(m));
  v.querySelectorAll('.blk-unknown').forEach((e) => out.push('block not shown: ' + e.textContent.trim().slice(0, 120)));
  return { h1, problems: out, termsMissing: [...new Set([...v.querySelectorAll('.md-term-missing')].map((e) => e.textContent.trim()))] };
}

// The twelve parts of B4 in order, each with its minimum content.
function lessonAnatomy(lid) {
  const l = App.course.lesson(lid);
  const art = document.querySelector('#view article.lesson[data-lesson="' + lid + '"]');
  if (!l || !art) return ['the lesson article is missing'];
  const p = [];
  const sec = (id) => art.querySelector('section#' + id);
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const head = art.querySelector('header.lesson-head');
  const parts = [['1 header', head], ['2 in simple words', sec('simple')], ['3 analogy', sec('analogy')], ['4 how it works', sec('how')],
    ['5 worked example', sec('examples')], ['6 try it', sec('try')], ['7 common mistakes', sec('mistakes')], ['8 in production', sec('production')],
    ['9 go deeper', sec('deeper')], ['10 interview', sec('interview')], ['11 quick recall', sec('recall')], ['12 references', sec('refs')]];
  parts.forEach(([name, el]) => { if (!el) p.push('missing part ' + name); });
  const there = parts.filter((x) => x[1]);
  for (let i = 1; i < there.length; i += 1) {
    if (!(there[i - 1][1].compareDocumentPosition(there[i][1]) & Node.DOCUMENT_POSITION_FOLLOWING)) p.push('part ' + there[i][0] + ' comes before part ' + there[i - 1][0]);
  }
  if (head) {
    if (txt(head.querySelector('h1')) !== String(l.title).replace(/\s+/g, ' ').trim()) p.push('header: the title');
    if (!/Lesson \d+\.\d+/.test(txt(head.querySelector('.eyebrow')))) p.push('header: the lesson number');
    if (!/\d+ min/.test(txt(head.querySelector('.lesson-meta')))) p.push('header: the minutes');
    if (![...head.querySelectorAll('.lesson-meta .badge')].some((b) => /^(Core|High priority|Good to know)$/.test(txt(b)))) p.push('header: the label (Core, High priority or Good to know)');
    if (!head.querySelector('.lesson-prereqs')) p.push('header: the prerequisites');
    if (!head.querySelector('.complete-btn, .uncomplete-btn')) p.push('header: Mark complete');
  }
  ['simple', 'analogy', 'how', 'production'].forEach((id) => { if (sec(id) && txt(sec(id)).length < 60) p.push(id + ': almost empty'); });
  if (sec('analogy') && !txt(sec('analogy').querySelector('.analogy-limit'))) p.push('analogy: no "where the analogy breaks"');
  if (sec('examples')) {
    const codes = sec('examples').querySelectorAll('.blk-code');
    if (!codes.length) p.push('worked example: no code');
    codes.forEach((cb, i) => { if (!cb.querySelector('.blk-copy')) p.push('worked example: code block ' + (i + 1) + ' has no Copy button'); });
  }
  // contract section 6: every code block is run (real output), labelled illustrative, or a file a later run uses
  art.querySelectorAll('.blk-code').forEach((cb, i) => {
    const st = txt(cb.querySelector('.blk-status'));
    if (!/^(Real output|Illustrative \(not run\)|File)$/.test(st)) p.push('code block ' + (i + 1) + ' is neither run, illustrative nor a file (' + (st || 'no status') + ')');
  });
  if (sec('try')) {
    const tasks = sec('try').querySelectorAll('article.qe');
    if (!tasks.length) p.push('try it: no task');
    tasks.forEach((q, i) => { if (!q.querySelector('.qe-check')) p.push('try it: task ' + (i + 1) + ' cannot be checked'); });
  }
  const ms = sec('mistakes') ? sec('mistakes').querySelectorAll('.mistake') : [];
  if (sec('mistakes') && !ms.length) p.push('common mistakes: none');
  ms.forEach((m, i) => { if (!txt(m.querySelector('.mistake-what')) || !txt(m.querySelector('.mistake-fix'))) p.push('mistake ' + (i + 1) + ' lacks the mistake or its fix'); });
  if (sec('deeper')) {
    const d = sec('deeper').querySelector('details.deeper');
    if (!d) p.push('go deeper: not collapsible');
    else if (d.open) p.push('go deeper: open by default');
  }
  if (sec('interview')) {
    if (txt(sec('interview').querySelector('.interview-answer')).length < 120) p.push('interview: no spoken answer');
    const fu = sec('interview').querySelectorAll('details.followup').length;
    if (fu < 2) p.push('interview: ' + fu + ' follow-up questions');
  }
  if (sec('recall')) {
    if (!txt(sec('recall').querySelector('.recall-line'))) p.push('quick recall: no recall line');
    const quick = sec('recall').querySelectorAll('#quick article.qe').length;
    if (quick !== 3) p.push('quick recall: ' + quick + ' quick questions instead of three');
    const cards = sec('recall').querySelectorAll('.fc-mini').length;
    if (cards < 2 || cards > 4) p.push('quick recall: ' + cards + ' flashcards');
  }
  if (sec('refs')) {
    const links = [...sec('refs').querySelectorAll('a[href]')];
    if (links.length < 1 || links.length > 3) p.push('references: ' + links.length + ' links');
    links.forEach((a) => { if (!/^https:\/\//.test(a.getAttribute('href')) || a.target !== '_blank' || !/noopener/.test(a.rel)) p.push('references: ' + a.getAttribute('href') + ' does not open safely in a new tab'); });
  }
  return p;
}

// Light checks of the other page kinds (B5: the parts of a lab; B4: 10–15 quiz questions).
function kindChecks(k) {
  const v = document.getElementById('view');
  const p = [];
  const n = (sel) => v.querySelectorAll(sel).length;
  // App.lv.part() puts the id on the <section>, UI.section() on its heading
  const part = (id) => { const e = document.getElementById(id); return e ? (e.tagName === 'SECTION' ? e : e.closest('section')) : null; };
  const inPart = (id, sel) => { const e = part(id); return e ? e.querySelectorAll(sel).length : 0; };
  if (k.kind === 'lab') {
    ['goal', 'setup', 'steps', 'verify', 'failures', 'cleanup', 'reflection', 'files'].forEach((id) => { if (!part(id)) p.push('lab: no ' + id + ' part'); });
    if (!n('.lab-step')) p.push('lab: no steps');
    if (part('failures') && inPart('failures', '.card') < 3) p.push('lab: ' + inPart('failures', '.card') + ' likely failures instead of three');
  } else if (k.kind === 'quiz') {
    const q = n('.qe-list article.qe');
    if (q < 10 || q > 15) p.push('quiz: ' + q + ' questions');
    if (n('.qe-list article.qe .qe-check') !== q) p.push('quiz: a question without Check answer');
  } else if (k.kind === 'review') {
    if (!inPart('mixed', 'article.qe')) p.push('review: no mixed quiz');
  } else if (k.kind === 'checkpoint') {
    if (!part('test')) p.push('checkpoint: no test');
    if (!part('practical') && !v.querySelector('a[href^="#/practice/exam/"]')) p.push('checkpoint: no practical task or practice exam');
  } else if (k.kind === 'cheatsheet') {
    const b = v.querySelector('.cheatsheet-body');
    if (!b || b.textContent.trim().length < 200) p.push('cheat sheet: almost empty');
  } else if (k.kind === 'page') {
    if ((v.querySelector('.ref-page') || v).textContent.trim().length < 200) p.push('reference page: almost empty');
  }
  return p;
}

// ---------------------------------------------------------------- shared steps
async function start(c) {
  await c.open();
  await c.setup();
}
// Opens every route in the list on one page and collects the problems (with the console errors of each route).
async function sweep(c, routes, check) {
  const { page } = c;
  const problems = [];
  const terms = new Set();
  for (const r of routes) {
    const before = c.errors.length;
    await c.go(r.hash);
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0))));
    const got = await page.evaluate(inspectView, { labFilesOk: c.target === 'content' });
    got.problems.forEach((x) => problems.push(`${r.hash}: ${x}`));
    got.termsMissing.forEach((x) => terms.add(x));
    if (check) (await check(r)).forEach((x) => problems.push(`${r.hash}: ${x}`));
    c.errors.slice(before).forEach((e) => problems.push(`${r.hash}: ${e}`));
  }
  if (terms.size) console.log(`      note: ${terms.size} glossary term(s) linked but not defined yet: ${[...terms].slice(0, 12).join(', ')}`);
  return problems;
}

// One heavy example of each page the responsive check names, chosen from the content.
function namedPages(page) {
  return page.evaluate(() => {
    const ls = App.course.lessons();
    const widgets = (l) => (JSON.stringify(l).match(/"type":"widget"/g) || []).length;
    const lesson = ls.slice().sort((a, b) => widgets(b) - widgets(a))[0];
    const codeLesson = ls.slice().sort((a, b) => JSON.stringify(b.tryIt || []).length - JSON.stringify(a.tryIt || []).length)[0];
    const mods = App.course.modules();
    const lab = mods.find((m) => m.lab && m.lab.billing && m.lab.billing.hourly) || mods.find((m) => m.lab);
    const longest = (m) => Math.max(0, ...(m.quiz || []).map((q) => Math.max(0, ...(q.options || []).map((o) => String(o.text || '').length))));
    const quiz = mods.filter((m) => (m.quiz || []).length).sort((a, b) => longest(b) - longest(a))[0];
    return ['#/today', App.href.lesson(lesson.id), App.href.lesson(codeLesson.id), App.href.lab(lab.id), App.href.quiz(quiz.id), '#/reference/glossary', '#/reference/service-map'];
  });
}
async function overflowAt(c, routes, label) {
  const out = [];
  for (const r of routes) {
    await c.go(r);
    await c.page.evaluate(() => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0))));
    const o = await c.page.evaluate(() => {
      // lay out every element, also those that skip layout until they are near the screen (the glossary cards)
      const all = document.createElement('style');
      all.textContent = '#view * { content-visibility: visible !important; }';
      document.head.appendChild(all);
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      if (sw <= cw + 1) { all.remove(); return null; }
      // the widest elements that are not inside a scroll box of their own
      const wide = [...document.querySelectorAll('#view *')].filter((e) => {
        const b = e.getBoundingClientRect();
        if (b.right <= cw + 1 || !b.width) return false;
        for (let p = e.parentElement; p; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return false;
        return true;
      }).slice(-2).map((e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' "' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) + '"');
      all.remove();
      return `${sw} px of content in ${cw} px${wide.length ? ' (' + wide.join('; ') + ')' : ''}`;
    });
    if (o) out.push(`${r} at ${label}: ${o}`);
  }
  return out;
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
      if (stale.length) console.log(`      note: aws-cloud-course.html is older than ${lag.length} source file(s) (${lag.slice(0, 4).join(', ')}${lag.length > 4 ? ', …' : ''}); ${stale.length} problem(s) the current source does not have are reported, not failed (rebuild it with node tools/build.mjs):\n        ${stale.slice(0, 10).join('\n        ')}${stale.length > 10 ? '\n        …' : ''}`);
    }
  }
  c.assert.deepEqual(list, []);
}
const frame = (page) => page.evaluate(() => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0))));

export default (t) => {
  t.test('every lesson renders cleanly, with the twelve parts of the lesson anatomy in order', async (c) => {
    const { page, assert } = c;
    await start(c);
    const routes = (await learningRoutes(page)).filter((r) => r.kind === 'lesson' || r.kind === 'module');
    const lessons = routes.filter((r) => r.kind === 'lesson');
    assert.ok(lessons.length >= 76, `all 76 lessons are in the build (found ${lessons.length})`);
    const problems = await sweep(c, routes, (r) => (r.kind === 'lesson' ? page.evaluate(lessonAnatomy, r.id) : Promise.resolve([])));
    settle(c, 'lessons', problems);
  }, { targets: REAL });

  t.test('every lab, quiz, review, checkpoint, cheat sheet, reference page, project, mock, drill and design renders cleanly', async (c) => {
    const { page, assert } = c;
    await start(c);
    const routes = (await learningRoutes(page)).filter((r) => r.kind !== 'lesson' && r.kind !== 'module');
    const count = (k) => routes.filter((r) => r.kind === k).length;
    const mods = await page.evaluate(() => App.course.modules().length);
    assert.equal(count('lab'), mods, 'every module has a lab');
    assert.equal(count('quiz'), mods, 'every module has a quiz');
    assert.ok(count('review') >= 1 && count('checkpoint') >= 1 && count('cheatsheet') >= mods && count('page') >= 1, 'reviews, checkpoints, cheat sheets and pages are in the build');
    assert.ok(count('project') >= 1 && count('mock') >= 1 && count('drill') >= 1 && count('design') >= 1, 'projects and interview practice are in the build');
    const problems = await sweep(c, routes, (r) => page.evaluate(kindChecks, r));
    console.log(`      ${routes.length} routes: ${['lab', 'quiz', 'review', 'checkpoint', 'cheatsheet', 'page', 'screen', 'exam', 'project', 'mock', 'drill', 'design'].map((k) => count(k) + ' ' + k).join(', ')}`);
    settle(c, 'pages', problems);
  }, { targets: REAL });

  t.test('phones at 320, 375 and 390 px: no sideways scrolling on Today, lessons, labs, quizzes, the glossary and the service map', async (c) => {
    const { page } = c;
    await start(c);
    const named = await namedPages(page);
    const all = (await learningRoutes(page)).filter((r) => ['lesson', 'lab', 'quiz', 'review', 'checkpoint', 'cheatsheet', 'page'].includes(r.kind)).map((r) => r.hash);
    const problems = [];
    for (const w of [390, 375, 320]) {
      await page.setViewportSize({ width: w, height: 760 });
      problems.push(...await overflowAt(c, w === 320 ? [...new Set(named.concat(all))] : named, w + ' px'));
    }
    // a quiz with every answer checked: feedback, explanations and the "Revise …" buttons stay inside the screen
    const quiz = named[4];
    await c.go(quiz);
    await page.evaluate(() => {
      document.querySelectorAll('#view article.qe').forEach((q) => {
        const first = q.querySelector('.qe-choices input');
        if (first) first.click();
        q.querySelectorAll('select').forEach((s) => { s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles: true })); });
        q.querySelectorAll('input[type="text"]').forEach((i) => { i.value = 'not sure'; });
        const b = q.querySelector('.qe-check');
        if (b) b.click();
      });
    });
    await page.waitForSelector('#view .qe-summary:not([hidden])');
    await frame(page);
    await c.noHScroll(`${quiz} with every answer checked at 320 px`).catch((e) => problems.push(e.message));
    settle(c, 'phones', problems);
  }, { targets: REAL, viewport: { width: 390, height: 760 }, isMobile: true });

  t.test('768, 1024, 1280 and 1920 px: no sideways scrolling on Today, lessons, labs, quizzes, the glossary and the service map', async (c) => {
    const { page } = c;
    await start(c);
    const named = await namedPages(page);
    const all = (await learningRoutes(page)).filter((r) => ['lesson', 'lab', 'quiz', 'review', 'checkpoint'].includes(r.kind)).map((r) => r.hash);
    const problems = [];
    for (const w of [768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      problems.push(...await overflowAt(c, w === 768 ? [...new Set(named.concat(all))] : named, w + ' px'));
    }
    settle(c, 'wide', problems);
  }, { targets: REAL, viewport: { width: 1280, height: 900 } });

  t.test('performance on the real build: first contentful paint under 1 s, route changes under 100 ms, no layout shift', async (c) => {
    const { page, assert } = c;
    await start(c);
    await c.go('#/today');
    await page.evaluate(() => App.save());
    // first paint: five cold loads of the file (Today), the median of each measure
    const loads = [];
    for (let i = 0; i < 5; i += 1) {
      const p = await c.newPage();
      await p.addInitScript(() => {
        window.__perf = { cls: 0 };
        new MutationObserver(() => { if (!window.__perf.view && document.querySelector('#view h1')) window.__perf.view = performance.now(); }).observe(document, { childList: true, subtree: true });
        try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__perf.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) { /* not supported */ }
      });
      await c.open('#/today', p);
      await p.waitForFunction(() => window.__perf.view && performance.getEntriesByName('first-contentful-paint').length);
      await p.waitForTimeout(250);
      loads.push(await p.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime, view: window.__perf.view, cls: window.__perf.cls })));
      await p.close();
    }
    const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    const fcp = med(loads.map((x) => x.fcp));
    const view = med(loads.map((x) => x.view));
    const cls = Math.max(...loads.map((x) => x.cls));
    // route changes: from App.navigate to the next painted frame; one warm-up visit, then the median of five
    const routes = await page.evaluate(() => {
      const ls = App.course.lessons();
      const widgets = (l) => (JSON.stringify(l).match(/"type":"widget"/g) || []).length;
      const heavy = ls.slice().sort((a, b) => widgets(b) - widgets(a))[0];
      const m = App.course.modules()[0];
      return ['#/today', '#/learn', App.href.module(m.id), App.href.lesson(ls[0].id), App.href.lesson(heavy.id), App.href.lesson(ls[ls.length - 1].id),
        App.href.lab(m.id), App.href.quiz(m.id), '#/plan', '#/progress', '#/practice/saa', '#/interview', '#/reference/glossary', '#/reference/service-map'];
    });
    const coldMs = await page.evaluate(async (h) => { const t0 = performance.now(); App.navigate(h); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - t0; }, routes[4]);
    const times = {};
    for (let k = 0; k < 6; k += 1) {
      for (const r of routes) {
        await c.go('#/settings');
        const ms = await page.evaluate(async (h) => { const t0 = performance.now(); App.navigate(h); await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0))); return performance.now() - t0; }, r);
        if (k) (times[r] = times[r] || []).push(ms);
      }
    }
    const per = routes.map((r) => [r, med(times[r])]);
    const slowest = per.slice().sort((a, b) => b[1] - a[1])[0];
    const shift = await page.evaluate(() => new Promise((res) => {
      let total = 0;
      const po = new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) total += e.value; }));
      try { po.observe({ type: 'layout-shift' }); } catch (e) { res(0); return; }
      const hs = ['#/learn', '#/today', '#/plan', '#/progress'];
      let i = 0;
      (function next() { if (i >= hs.length) { setTimeout(() => { po.disconnect(); res(total); }, 200); return; } App.navigate(hs[i]); i += 1; setTimeout(next, 150); })();
    }));
    console.log(`      first contentful paint ${Math.round(fcp)} ms (median of 5; ${loads.map((x) => Math.round(x.fcp)).join(', ')}), first view rendered ${Math.round(view)} ms, layout shift ${cls.toFixed(3)} at load and ${shift.toFixed(3)} over four route changes`);
    console.log(`      route change to the next frame (median of 5 warm visits): median ${Math.round(med(per.map((x) => x[1])))} ms, slowest ${Math.round(slowest[1])} ms (${slowest[0]}); first visit of ${routes[4]} after the load ${Math.round(coldMs)} ms`);
    console.log(`        ${per.map(([r, ms]) => r + ' ' + Math.round(ms)).join(' · ')}`);
    assert.ok(fcp < 1000, `first contentful paint ${Math.round(fcp)} ms (budget 1,000 ms)`);
    assert.ok(view < 1000, `the first screen is rendered after ${Math.round(view)} ms (budget 1,000 ms)`);
    per.forEach(([r, ms]) => assert.ok(ms < 100, `${r}: route change ${Math.round(ms)} ms (budget 100 ms)`));
    assert.ok(cls < 0.1 && shift < 0.1, `layout shift ${cls.toFixed(3)} at load, ${shift.toFixed(3)} on route changes (budget 0.1)`);
  }, { targets: ['real'] });
};

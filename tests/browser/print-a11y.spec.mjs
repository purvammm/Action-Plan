// Print (B7) and accessibility (B9) of the learning views, on the real content.
//   - print, with page.emulateMedia({ media: 'print' }): a lesson, a cheat sheet and the plan hide the navigation
//     and the controls and print every collapsed section (Go deeper, the follow-up answers, the flashcard answers,
//     diagram descriptions, the tabs of worked examples, long outputs, the phases of the plan); the Print buttons
//     set html[data-print] for the print stylesheet and call window.print (stubbed here);
//   - axe-core: no serious or critical issue on a lesson, a lab, a quiz, a checkpoint, a cheat sheet, the glossary
//     and a reference page, in the light and the dark theme, also with answers checked and in revision mode.
// Targets: content and real. When the committed aws-cloud-course.html is not a build of the current source, a print
// problem the content target (the current source) did not have is reported as a note, not failed (settle()).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REAL = ['content', 'real'];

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

// What the printed page shows: navigation and controls that are still visible, and collapsed parts that are not.
function printState() {
  const shown = (el) => !!el && el.getClientRects().length > 0 && (!el.checkVisibility || el.checkVisibility());
  const all = (sel) => [...document.querySelectorAll(sel)];
  const NAV = ['.topbar', '#sidebar', '.toc', '#tabbar', '.skip-link', '#toasts', '#view .btn', '#view .pager', '#view .blk-copy', '#view .blk-tablist'];
  const nav = [];
  NAV.forEach((sel) => all(sel).filter(shown).slice(0, 2).forEach((e) => nav.push(sel + (e.textContent.trim() ? ' "' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) + '"' : ''))));
  const PARTS = [['Go deeper', 'details.deeper > :not(summary)'], ['follow-up answers', 'details.followup > :not(summary)'],
    ['flashcard answers', '.fc-mini details > :not(summary)'], ['diagram descriptions', 'details.dg-details > :not(summary)'],
    ['how the lab was tested', 'details.lab-ran > :not(summary)'], ['example tabs', '.blk-tabpanel'], ['long outputs', '.blk-more-lines'],
    ['plan phases', '.plan-phases .acc-panel']];
  const hidden = [];
  const counts = {};
  PARTS.forEach(([name, sel]) => {
    const els = all('#view ' + sel);
    counts[name] = els.length;
    const n = els.filter((e) => !shown(e)).length;
    if (n) hidden.push({ name, text: `${name}: ${n} of ${els.length} not printed` });
  });
  return { nav, hidden, counts, title: shown(document.querySelector('#view h1')), print: document.documentElement.getAttribute('data-print') };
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
  c.assert.deepEqual(list, []);
}
function stubPrint() { window.__printed = 0; window.print = function () { window.__printed += 1; }; }

export default (t) => {
  t.test('print: a lesson, a cheat sheet and the plan hide navigation and expand collapsed sections', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const pick = await page.evaluate(() => {
      const s = (l) => JSON.stringify(l);
      const l = App.course.lessons().find((x) => x.deeper && (x.examples || []).some((e) => (e.tabs || []).length >= 2) && /"type":"diagram"/.test(s(x)) && /"run":/.test(s(x.examples))) || App.course.lessons()[0];
      const sheet = (App.course.data().cheatsheets || []).find((x) => /"type":"table"/.test(s(x))) || (App.course.data().cheatsheets || [])[0];
      return { lesson: App.href.lesson(l.id), sheet: App.href.cheatsheet(sheet.id) };
    });
    const problems = [];
    function judge(where, st, need) {
      st.nav.forEach((x) => problems.push(`${where}: ${x} is printed`));
      st.hidden.forEach((h) => problems.push(`${where}: ${h.text}`));
      need.forEach((n) => { if (!st.counts[n]) problems.push(`${where}: no ${n} to check (pick another page)`); });
      if (!st.title) problems.push(`${where}: the title is not printed`);
    }
    // a lesson printed with Ctrl+P (no App.print): navigation gone, every collapsed part printed
    await c.go(pick.lesson);
    await page.emulateMedia({ media: 'print' });
    judge(pick.lesson, await page.evaluate(printState), ['Go deeper', 'follow-up answers', 'flashcard answers', 'example tabs']);
    await page.emulateMedia({ media: 'screen' });
    assert.equal(await page.evaluate(() => document.querySelector('details.deeper').open), false, 'printing does not open Go deeper on screen');
    assert.equal(await page.isVisible('details.deeper > :not(summary)'), false);
    // the cheat sheet's Print button
    await c.go(pick.sheet);
    await page.click('#view .page-head button:has-text("Print")');
    assert.equal(await page.evaluate(() => window.__printed), 1, 'Print calls window.print');
    assert.equal(await page.getAttribute('html', 'data-print'), 'cheatsheet', 'and marks the page as a cheat sheet for the print stylesheet');
    await page.emulateMedia({ media: 'print' });
    const sheet = await page.evaluate(printState);
    judge(pick.sheet, sheet, []);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.cheatsheet-body table')].every((x) => x.getClientRects().length > 0)), 'every table of the cheat sheet prints');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.equal(await page.getAttribute('html', 'data-print'), null, 'the mark is removed after printing');
    // the plan: the phases print expanded, the calendar and the agenda do not
    await page.emulateMedia({ media: 'screen' });
    await c.go('#/plan');
    const closed = await page.evaluate(() => document.querySelectorAll('.plan-phases .acc-panel[hidden]').length);
    assert.ok(closed > 0, 'some phases are collapsed on screen');
    await page.click('#view button:has-text("Print the plan")');
    assert.equal(await page.getAttribute('html', 'data-print'), 'plan');
    await page.emulateMedia({ media: 'print' });
    const plan = await page.evaluate(printState);
    judge('#/plan', plan, ['plan phases']);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.cal-wrap, .agenda')].every((e) => !e.getClientRects().length)), 'the calendar and the agenda are left out');
    await page.emulateMedia({ media: 'screen' });
    settle(c, 'print', problems);
  }, { targets: REAL, init: stubPrint });

  t.test('axe-core: no serious or critical issues on a lesson, a lab, a quiz, a checkpoint, a cheat sheet, the glossary and a reference page, light and dark', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const r = await page.evaluate(() => {
      const ls = App.course.lessons();
      const widgets = (l) => (JSON.stringify(l).match(/"type":"widget"/g) || []).length;
      const heavy = ls.slice().sort((a, b) => widgets(b) - widgets(a))[0];
      const mods = App.course.modules();
      const lab = mods.find((m) => m.lab && m.lab.billing && m.lab.billing.hourly) || mods.find((m) => m.lab);
      const cp = mods.find((m) => m.checkpoint && !m.checkpoint.exam && m.checkpoint.practical) || mods.find((m) => m.checkpoint);
      const sheetMod = mods.find((m) => m.cheatsheet && m.cheatsheet.blocks);
      const C = App.course.data();
      return { lessons: [App.href.lesson(ls[0].id), App.href.lesson(heavy.id)], lab: App.href.lab(lab.id), quiz: App.href.quiz(mods[0].id), checkpoint: App.href.checkpoint(cp.id),
        sheets: [App.href.cheatsheet((C.cheatsheets || [])[0].id)].concat(sheetMod ? [App.href.cheatsheet(sheetMod.id)] : []), page: App.href.page((C.pages || [])[0].id) };
    });
    // Checks every question on the view (the first option, or a typed guess), so feedback and explanations are scanned too.
    const checkAll = () => page.evaluate(() => {
      document.querySelectorAll('#view article.qe').forEach((q) => {
        const first = q.querySelector('.qe-choices input');
        if (first && !first.disabled) first.click();
        q.querySelectorAll('select').forEach((s) => { s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles: true })); });
        q.querySelectorAll('input[type="text"], textarea').forEach((i) => { if (!i.readOnly) i.value = 'A guess to compare with the model answer.'; });
        const b = q.querySelector('.qe-check');
        if (b) b.click();
      });
    });
    const problems = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      for (const h of r.lessons) {
        await c.go(h);
        await page.evaluate(() => { const d = document.querySelector('details.deeper'); if (d) d.open = true; document.querySelectorAll('details.followup').forEach((x) => { x.open = true; }); });
        problems.push(...await c.axe(`${h} (${theme})`));
        await checkAll();
        problems.push(...await c.axe(`${h}, answers checked (${theme})`));
      }
      await c.go(r.lab);
      problems.push(...await c.axe(`${r.lab} (${theme})`));
      await c.go(r.quiz);
      problems.push(...await c.axe(`${r.quiz} (${theme})`));
      await checkAll();
      await page.waitForSelector('#view .qe-summary:not([hidden])');
      problems.push(...await c.axe(`${r.quiz}, every answer checked (${theme})`));
      await c.go(r.checkpoint);
      problems.push(...await c.axe(`${r.checkpoint} (${theme})`));
      for (const h of r.sheets) { await c.go(h); problems.push(...await c.axe(`${h} (${theme})`)); }
      await c.go('#/reference/glossary');
      problems.push(...await c.axe(`#/reference/glossary (${theme})`));
      await c.go(r.page);
      problems.push(...await c.axe(`${r.page} (${theme})`));
      await page.evaluate(() => App.setRevisionMode(true));
      await c.go(r.lessons[1]);
      await page.waitForSelector('#view article.lesson.is-revision');
      problems.push(...await c.axe(`${r.lessons[1]} in revision mode (${theme})`));
      await page.evaluate(() => App.setRevisionMode(false));
    }
    assert.deepEqual(problems, []);
  }, { targets: REAL });
};

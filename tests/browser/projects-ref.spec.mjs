// Projects and reference screens: #/projects and #/projects/:id (src/app/37-projects.js), the service map, the CLI
// command reference and the architecture decision records (src/app/39-reference-more.js).
// Fixture build: two projects (tests/fixtures/content/p-fixture.js has every field; p1 in m02-fixture.js is sparse),
// two commands, no service map and no ADRs, so those two pages show their empty states. Content and real builds:
// the real collections; the project page runs on the first real project as soon as src/content/p-projects.js exists.
// A real build made before these views existed (aws-cloud-course.html not rebuilt yet) is reported and skipped.

const KEY = 'aws-cloud-course:v1';
const BLANK = /\[[A-Z][A-Za-z0-9]{0,2}\]/g;

// Copy goes through U.copyText (navigator.clipboard in a secure context, file: included); the stub records it.
function clipboardStub() {
  window.__copied = [];
  try {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: (t) => { window.__copied.push(String(t)); return Promise.resolve(); },
      readText: () => Promise.resolve(window.__copied[window.__copied.length - 1] || '') } });
  } catch (e) { /* the real clipboard stays */ }
}
const lastCopied = (page) => page.evaluate(() => (window.__copied || []).slice(-1)[0]);

async function ready(c) {
  await c.open();
  await c.setup();
  const has = await c.page.evaluate(() => ['/projects/:id', '/reference/service-map', '/reference/commands', '/reference/adrs']
    .every((p) => App.routes().some((r) => r.pattern === p)));
  if (!has) console.log(`      note: this ${c.target} build predates the projects and reference views; rebuild aws-cloud-course.html to test them there`);
  return has;
}
const visibleCount = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((el) => !el.hidden && !el.closest('[hidden]') && el.getClientRects().length > 0).length, sel);

export default (t) => {
  t.test('projects: the list, then milestone and acceptance ticks survive a reload, the README downloads offline, the rubric self-score is saved', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const data = await page.evaluate(() => (COURSE.projects || []).map((p) => ({ id: p.id, title: p.title, slug: U.slug(p.id),
      ms: (p.milestones || []).map((m) => (m.items || []).length), acc: (p.acceptance || []).length, readme: p.readme || '',
      bullets: (p.bullets || []).join('\n'), rubric: (p.rubric || []).filter((r) => r && (r.criterion || r.title)).map((r) => (r.levels || []).length).filter((n) => n > 0) })));
    await c.go('#/projects');
    assert.equal(await c.h1(), 'Portfolio projects');
    await c.noHScroll('#/projects');
    if (!data.length) {
      assert.ok(await page.isVisible('#view .empty'), 'with no projects the list shows an empty state');
      await c.go('#/projects/p1');
      assert.equal(await c.h1(), 'This project is not in this build');
      console.log(`      note: no projects in the ${c.target} build yet; checked the empty state and the not-found page`);
      return;
    }
    assert.equal(await page.locator('.pj-card').count(), data.length, 'one card per project');
    for (const p of data) assert.equal(await page.getAttribute(`.pj-card[data-project="${p.id}"] h2 a`, 'href'), `#/projects/${p.id}`);
    const p = (c.target === 'fixture' && data.find((x) => x.id === 'p2')) || data.find((x) => x.ms.some((n) => n > 0) && x.acc && x.readme && x.rubric.length);
    if (!p) { console.log(`      note: no project in the ${c.target} build has milestone items, acceptance criteria, a README and a rubric yet`); return; }

    await page.click(`.pj-card[data-project="${p.id}"] a.btn`);
    await page.waitForFunction((h) => App.current().hash === h, `#/projects/${p.id}`);
    assert.equal(await c.h1(), p.title);
    await c.noHScroll(`#/projects/${p.id}`);
    const mi = p.ms.findIndex((n) => n > 0);
    const msBox = `#pj-${p.slug}-m${mi + 1}-0`;
    const accBox = `#pj-${p.slug}-acc-0`;
    assert.equal(await page.isChecked(msBox), false);
    await page.click(msBox);
    await page.focus(accBox);
    await page.keyboard.press('Space');
    assert.equal(await page.isChecked(accBox), true, 'Space ticks an acceptance criterion');
    const keys = [`project:${p.id}:m${mi + 1}`, `project:${p.id}:acceptance`];
    await page.waitForFunction(([k, a, b]) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); return !!(s.checks && s.checks[a] && s.checks[b]); }, [KEY, ...keys]);
    assert.match(await page.textContent('.pj-summary'), new RegExp(`1 of ${p.ms.reduce((s, n) => s + n, 0)}`), 'the summary counts the tick at once');
    await c.reload();
    assert.equal(await c.hash(), `#/projects/${p.id}`);
    assert.equal(await page.isChecked(msBox), true, 'the milestone item is still ticked after a reload');
    assert.equal(await page.isChecked(accBox), true, 'the acceptance criterion is still ticked after a reload');
    assert.deepEqual(await page.evaluate((k) => k.map((x) => App.checks.list(x)), keys), [[0], [0]]);

    // README: rendered, downloaded as .md from a blob (the runner fails the test on any network request), copied
    assert.ok((await page.textContent('.pj-readme-doc')).trim().length > 0, 'the README template is rendered');
    const dl = await c.download(() => page.click('#pj-readme-download'));
    assert.match(dl.name, /\.md$/);
    const firstLine = p.readme.split('\n').map((l) => l.replace(/^#+\s*/, '').trim()).find((l) => l && !/\{\{|\]\(#\//.test(l));
    assert.ok(dl.text.includes(firstLine), 'the download is the template');
    assert.ok(!/\{\{[a-z]+:/.test(dl.text), 'course tokens are resolved to text in the download');
    await page.click('#pj-readme-copy');
    await page.waitForFunction(() => (window.__copied || []).length > 0);
    assert.equal(await lastCopied(page), dl.text, 'Copy gives the same Markdown as the download');

    // resume bullets: every [N]-style blank stays visible and marked; Copy keeps them
    const blanks = (p.bullets.match(BLANK) || []).length;
    assert.equal(await page.locator('.pj-bullets .pj-blank').count(), blanks, 'every blank is marked');
    if (p.bullets) {
      await page.click('.pj-bullets .pj-copy >> nth=0');
      await page.waitForFunction((n) => (window.__copied || []).length > n, 1);
      const first = p.bullets.split('\n')[0];
      const copied = await lastCopied(page);
      assert.deepEqual(copied.match(BLANK) || [], first.match(BLANK) || [], 'the copied bullet keeps its blanks');
    }

    // rubric: Save asks for every criterion first, then records the self-score
    await page.click('#pj-rubric-save');
    assert.match(await page.textContent('.pj-rubric-msg'), /every criterion/);
    assert.equal(await page.evaluate((id) => App.attempts.list('project', id).length, p.id), 0);
    const chosen = p.rubric.map((n, i) => Math.min(n, (i % n) + 2));
    for (let i = 0; i < chosen.length; i += 1) await page.locator('.pj-crit').nth(i).locator('input[type="radio"]').nth(chosen[i] - 1).check();
    await page.focus('#pj-rubric-save');
    await page.keyboard.press('Enter');
    const rec = await page.evaluate((id) => App.attempts.last('project', id), p.id);
    assert.deepEqual(rec.scores, chosen);
    assert.equal(rec.total, chosen.reduce((s, n) => s + n, 0));
    assert.equal(rec.max, p.rubric.reduce((s, n) => s + n, 0));
    await page.waitForFunction(([k, id]) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); return !!(s.attempts && s.attempts.project && s.attempts.project[id]); }, [KEY, p.id]);
    await c.reload();
    assert.equal(await page.locator('.pj-crit').nth(0).locator('input:checked').getAttribute('value'), String(chosen[0]), 'the saved levels are shown again');
    assert.match(await page.textContent('.pj-summary'), new RegExp(`${rec.total} of ${rec.max}`));
    assert.ok(await page.isVisible('.pj-history-list'), 'the saved self-scores are listed');

    // back on the list: progress, acceptance and the self-score
    await c.go('#/projects');
    const cardText = await page.textContent(`.pj-card[data-project="${p.id}"]`);
    assert.match(cardText, /In progress|Done/);
    assert.match(cardText, new RegExp(`Acceptance: 1 of ${p.acc} met`));
    assert.match(cardText, new RegExp(`Self-score ${rec.total} of ${rec.max}`));
    if (c.target === 'fixture') {
      await c.go('#/projects/p1');
      assert.equal(await c.h1(), 'KiranaLoop storefront platform', 'a sparse project still renders');
      await c.go('#/projects/nope');
      assert.equal(await c.h1(), 'This project is not in this build');
    }
  }, { init: clipboardStub });

  t.test('service map: category filter, text search, sticky header in its own scroll box, sources in a new tab', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const rows = await page.evaluate(() => (COURSE.serviceMap || []).map((r) => ({ cat: r.cat, src: (r.src || []).length, checked: !!r.checked,
      text: [r.cat, r.aws, r.azure, r.gcp, MD.text(r.notes || '')].join(' ').toLowerCase().replace(/\s+/g, ' ') })));
    await c.go('#/reference/service-map');
    assert.equal(await c.h1(), 'AWS, Azure and Google Cloud service map');
    if (!rows.length) { assert.ok(await page.isVisible('#view .empty'), 'no rows: an empty state'); return; }
    const shown = () => visibleCount(page, '.sm-table tr.sm-row');
    assert.equal(await shown(), rows.length, 'every row is shown at first');
    assert.equal(await visibleCount(page, '.sm-card'), 0, 'the card list is not used on a wide screen');
    const counts = {};
    rows.forEach((r) => { counts[r.cat] = (counts[r.cat] || 0) + 1; });
    const cat = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    await page.selectOption('#sm-cat', cat);
    assert.equal(await shown(), counts[cat], `the ${cat} filter`);
    assert.equal(await visibleCount(page, '.sm-table tbody.sm-group'), 1, 'only that category group is left');
    const term = ['dynamodb', 'kubernetes', 'zone', 'compute'].find((w) => rows.some((r) => r.cat === cat && r.text.includes(w))) || rows.find((r) => r.cat === cat).text.split(' ').find((w) => w.length > 4);
    await page.fill('#sm-q', term);
    assert.equal(await shown(), rows.filter((r) => r.cat === cat && r.text.includes(term)).length, `search "${term}" inside ${cat}`);
    await page.selectOption('#sm-cat', '');
    const all = rows.filter((r) => r.text.includes(term)).length;
    assert.equal(await shown(), all, `search "${term}" in every category`);
    assert.equal(await page.getAttribute('#sm-count', 'data-shown'), String(all));
    await page.waitForFunction((n) => { const t = document.getElementById('sm-count').textContent; return t.includes('Showing ' + n + ' of ') || /Showing all/.test(t); }, all);
    await page.fill('#sm-q', 'zzqx nothing');
    assert.equal(await shown(), 0);
    assert.ok(await page.isVisible('.sm-empty'), 'no match: a clear message');
    await page.click('#sm-clear');
    assert.equal(await shown(), rows.length, 'Clear filters shows every row again');
    assert.equal(await page.inputValue('#sm-q'), '');

    const box = await page.evaluate(() => {
      const wrap = document.querySelector('.sm-table-wrap');
      const th = wrap.querySelector('thead th');
      const before = { pos: getComputedStyle(th).position, overflow: getComputedStyle(wrap).overflowY, scrolls: wrap.scrollHeight > wrap.clientHeight + 10 };
      wrap.scrollTop = 800;
      return Object.assign(before, { offset: Math.round(th.getBoundingClientRect().top - wrap.getBoundingClientRect().top) });
    });
    assert.equal(box.pos, 'sticky');
    assert.match(box.overflow, /auto|scroll/);
    assert.ok(box.scrolls, 'the table scrolls inside its own box');
    assert.ok(box.offset >= 0 && box.offset <= 2, `the header row stays at the top of the box (${box.offset} px)`);
    const links = await page.evaluate(() => [...document.querySelectorAll('.sm-table .sm-src a')].map((a) => ({ target: a.target, rel: a.rel, https: /^https:\/\//.test(a.href) })));
    assert.equal(links.length, rows.reduce((s, r) => s + r.src, 0), 'every source is a link');
    assert.ok(links.every((l) => l.target === '_blank' && /noopener/.test(l.rel) && l.https), 'sources open in a new tab');
    assert.equal(await page.locator('.sm-table .sm-checked').count(), rows.filter((r) => r.checked).length, 'every row shows its checked date');
    await c.go('#/reference/service-map?cat=' + encodeURIComponent(cat));
    assert.equal(await shown(), counts[cat], '?cat= pre-selects a category');
    await c.noHScroll('service map at 1440 px');
  });

  t.test('commands: ?q= pre-fills the search, Copy copies the command, links lead to the module and the lab', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const cmds = await page.evaluate(() => (COURSE.commands || []).map((x) => ({ cmd: x.cmd, module: x.module || null, lab: x.lab || null,
      labMid: (/^(m\d+)-lab$/.exec(x.lab || '') || [])[1] || null, hasModule: !!(x.module && App.course.module(x.module)) })));
    await c.go('#/reference/commands');
    assert.equal(await c.h1(), 'CLI command reference');
    if (!cmds.length) { assert.ok(await page.isVisible('#view .empty')); return; }
    assert.equal(await visibleCount(page, '.cmd-item'), cmds.length);
    const pick = cmds.find((x) => x.labMid && x.hasModule) || cmds.find((x) => x.hasModule) || cmds[0];
    const href = await page.evaluate((cmd) => App.href.command(cmd), pick.cmd);
    await c.go(href);
    assert.equal(await page.inputValue('#cmd-q'), pick.cmd, '?q= pre-fills the search box');
    const target = page.locator('.cmd-item.is-target');
    assert.equal(await target.count(), 1, 'the linked command is marked');
    assert.ok(await target.isVisible());
    assert.equal((await target.locator('.cmd-pre code').textContent()).trim(), pick.cmd);
    assert.ok(await visibleCount(page, '.cmd-item') < cmds.length || cmds.length === 1, 'the list is filtered');
    await target.locator('.cmd-copy').click();
    await page.waitForFunction(() => (window.__copied || []).length > 0);
    assert.equal(await lastCopied(page), pick.cmd, 'Copy copies exactly the command');
    assert.match(await target.locator('.cmd-copy').textContent(), /Copied/);
    if (pick.hasModule) assert.equal(await target.locator(`.cmd-links a[href="#/learn/${pick.module}"]`).count(), 1, 'a link to the module');
    if (pick.labMid) assert.equal(await target.locator(`.cmd-links a[href="#/learn/${pick.labMid}/lab"]`).count(), 1, 'a link to the lab');
    const word = ['dynamodb', 'iam', 's3api', 'sts'].find((w) => cmds.some((x) => x.cmd.toLowerCase().includes(w)));
    await page.fill('#cmd-q', word);
    const texts = await page.evaluate(() => [...document.querySelectorAll('.cmd-item')].filter((li) => !li.hidden && !li.closest('[hidden]')).map((li) => li.textContent.toLowerCase()));
    assert.ok(texts.length >= 1 && texts.every((x) => x.includes(word)), `typing "${word}" filters the list`);
    await page.press('#cmd-q', 'Escape');
    assert.equal(await visibleCount(page, '.cmd-item'), cmds.length, 'Escape clears the search');
    await c.noHScroll('commands at 1440 px');
  }, { init: clipboardStub });

  t.test('ADRs: every record with its status and parts, superseded ones link to the successor, ?id= scrolls to one', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const adrs = await page.evaluate(() => (COURSE.adrs || []).map((a) => ({ id: String(a.id).toLowerCase(), title: a.title, status: String(a.status || ''), alts: (a.alternatives || []).length })));
    const tpl = await page.evaluate(() => (COURSE.pages || []).some((p) => p.id === 'adr-template'));
    await c.go('#/reference/adrs');
    assert.equal(await c.h1(), 'Architecture decision records');
    if (tpl) assert.equal(await page.getAttribute('#adr-template-link', 'href'), '#/reference/page/adr-template', 'a link to the ADR template page');
    if (!adrs.length) { assert.ok(await page.isVisible('#view .empty'), 'no ADRs: an empty state'); return; }
    assert.equal(await page.locator('article.adr').count(), adrs.length);
    for (const a of adrs) {
      const art = page.locator(`article.adr[id="${a.id}"]`);
      assert.equal((await art.locator('h2').textContent()).trim(), a.title);
      assert.ok((await art.locator('.adr-status .badge').textContent()).trim().length > 2, `${a.id} has a status badge with text`);
      const heads = await art.locator('.adr-part > h3').allTextContents();
      ['Context', 'Decision', 'Consequences'].forEach((x) => assert.ok(heads.includes(x), `${a.id} shows its ${x.toLowerCase()}`));
      if (a.alts) assert.equal(await art.locator('.adr-alts li').count(), a.alts, `${a.id} lists its alternatives`);
    }
    const sup = adrs.find((a) => /superseded\s+by\s+adr-\d+/i.test(a.status));
    if (sup) {
      const succ = /superseded\s+by\s+(adr-\d+)/i.exec(sup.status)[1].toLowerCase();
      const art = page.locator(`article.adr[id="${sup.id}"]`);
      assert.match(await art.locator('.adr-status .badge').textContent(), /Superseded/);
      assert.match(await art.getAttribute('class'), /is-superseded/);
      assert.equal(await art.locator('.adr-succ a').getAttribute('href'), `#/reference/adrs?id=${succ}`);
      assert.equal(await page.locator(`article.adr[id="${succ}"] .adr-preds a[href="#/reference/adrs?id=${sup.id}"]`).count(), 1, 'the successor says what it supersedes');
    }
    const target = sup || adrs[Math.min(2, adrs.length - 1)];
    await c.go(await page.evaluate((id) => App.href.adr(id), target.id));
    await page.waitForFunction((id) => {
      const el = document.getElementById(id);
      if (!el || !el.classList.contains('is-target')) return false;
      const r = el.getBoundingClientRect();
      return r.top >= -2 && r.top < innerHeight / 2 && document.activeElement === el.querySelector('h2');
    }, target.id, { timeout: 3000 });
    if (sup) {
      const succ = /superseded\s+by\s+(adr-\d+)/i.exec(sup.status)[1].toLowerCase();
      await page.click(`article.adr[id="${sup.id}"] .adr-succ a`);
      await page.waitForFunction((id) => App.current().query.id === id && document.getElementById(id).classList.contains('is-target'), succ);
    }
    await c.go('#/reference/adrs?id=adr-999');
    assert.ok(await page.isVisible('.adr-missing'), 'an unknown id says so');
    await c.noHScroll('ADRs at 1440 px');
  });

  t.test('axe-core: no serious or critical issues on the projects and reference screens, light and dark', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const ids = await page.evaluate(() => (COURSE.projects || []).map((p) => p.id));
    const first = await page.evaluate(() => ((COURSE.adrs || [])[0] || {}).id || '');
    const routes = ['#/projects'].concat(ids.map((id) => '#/projects/' + id), ['#/reference/service-map', '#/reference/commands', '#/reference/adrs' + (first ? '?id=' + first : '')]);
    const problems = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      for (const r of routes) {
        await c.go(r);
        problems.push(...await c.axe(`${r} (${theme})`));
      }
    }
    assert.deepEqual(problems, []);
  });

  t.test('wide screens at 1920 px: no sideways scrolling; the service map keeps its table', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const ids = await page.evaluate(() => (COURSE.projects || []).map((p) => p.id));
    const routes = ['#/projects'].concat(ids.map((id) => '#/projects/' + id), ['#/reference/service-map', '#/reference/commands', '#/reference/adrs']);
    for (const r of routes) { await c.go(r); await c.noHScroll(`${r} at 1920 px`); }
    if (await page.evaluate(() => (COURSE.serviceMap || []).length)) {
      await c.go('#/reference/service-map');
      assert.ok(await page.isVisible('.sm-table-wrap'), 'the table is used on a wide screen');
    }
  }, { viewport: { width: 1920, height: 1080 } });

  t.test('phones at 390 and 320 px: no sideways scrolling; the service map becomes a card list', async (c) => {
    const { page, assert } = c;
    if (!(await ready(c))) return;
    const ids = await page.evaluate(() => (COURSE.projects || []).map((p) => p.id));
    const rows = await page.evaluate(() => (COURSE.serviceMap || []).map((r) => r.cat));
    const routes = ['#/projects'].concat(ids.map((id) => '#/projects/' + id), ['#/reference/service-map', '#/reference/commands', '#/reference/adrs']);
    for (const r of routes) { await c.go(r); await c.noHScroll(`${r} at 390 px`); }
    if (rows.length) {
      await c.go('#/reference/service-map');
      assert.equal(await page.isVisible('.sm-table-wrap'), false, 'no wide table on a phone');
      assert.equal(await visibleCount(page, '.sm-card'), rows.length, 'one card per service');
      await page.selectOption('#sm-cat', rows[0]);
      assert.equal(await visibleCount(page, '.sm-card'), rows.filter((x) => x === rows[0]).length, 'the filter works on the cards');
      await c.noHScroll('filtered service map at 390 px');
    }
    await page.setViewportSize({ width: 320, height: 640 });
    for (const r of routes) { await c.go(r); await c.noHScroll(`${r} at 320 px`); }
  }, { viewport: { width: 390, height: 844 }, isMobile: true });
};

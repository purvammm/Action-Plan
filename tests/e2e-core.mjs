// Browser tests for the app core (shell-core): store, layout, router, search, themes, UI kit, code blocks.
//   node tools/build.mjs && node tests/e2e-core.mjs
// Uses tests/lib.mjs. Screens built by other parts are used when present; otherwise the tests register
// small test routes, so the core can be tested on its own.
import { launch, open, test, assert, report, devices, URL_, ROOT, OUT } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const AXE = readFileSync(join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
// The CSP blocks injected scripts, so axe runs in contexts that bypass it (only for the accessibility scan).
devices.axeDesktop = { ...devices.desktop, bypassCSP: true };
devices.axePhone = { ...devices.phone, bypassCSP: true };

const LESSON = '#/learn/m05/l5.1';
const browser = await launch();
const pages = [];
const track = (p) => { pages.push(p); return p; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Attach the same error and network listeners as lib.mjs open() to an extra page in a context. */
function watch(page) {
  const rec = { page, errors: [], requests: [] };
  page.on('pageerror', (e) => rec.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') rec.errors.push('console: ' + m.text()); });
  page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) rec.requests.push(r.url()); });
  pages.push(rec);
  return rec;
}
async function extraPage(ctx, route = '#/today', before) {
  const page = await ctx.newPage();
  watch(page);
  if (before) await before(page);
  await page.goto(URL_ + route);
  await page.waitForFunction(() => window.App && window.App.ready === true, null, { timeout: 15000 });
  return page;
}
// A long test route, registered before boot so it survives reloads.
const LONG_ROUTE = () => {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.App || !App.route) return;
    App.route('/qa/long', () => App.h('div.page', App.ui.pageHeader({ title: 'Long test page' }),
      Array.from({ length: 80 }, (_, i) => App.h('p', { id: 'p' + i }, 'Paragraph ' + i + '. '.repeat(30)))), { title: 'Long test page', tab: 'learn' });
    App.route('/qa/short', () => App.h('div.page', App.ui.pageHeader({ title: 'Short test page' }), App.h('p', 'Short.')), { title: 'Short test page' });
  });
};
const onboarded = { profile: { name: 'Purvam', startDate: '2026-12-01', pace: 'standard', custom: null, restDays: [], targetDate: null, onboarded: true } };

console.log('e2e-core');

await test('boots with the shell: landmarks, title, skip link', async () => {
  const p = track(await open(browser, '#/today'));
  const r = await p.page.evaluate(() => ({
    banner: !!document.querySelector('header.topbar'), nav: !!document.querySelector('nav.sidebar[aria-label]'), main: !!document.querySelector('main#main'),
    tabbar: !!document.querySelector('nav.tabbar'), title: document.title, main1: App.layout.main === document.getElementById('main'),
  }));
  assert(r.banner && r.nav && r.main && r.tabbar && r.main1, 'layout parts missing ' + JSON.stringify(r));
  assert(/Docker & Kubernetes/.test(r.title), 'document.title: ' + r.title);
  await p.page.keyboard.press('Tab');
  const skip = await p.page.evaluate(() => document.activeElement && document.activeElement.className);
  assert(/skip-link/.test(skip), 'first Tab reaches the skip link, got ' + skip);
  await p.page.keyboard.press('Enter');
  const after = await p.page.evaluate(() => ({ hash: location.hash, inMain: App.layout.main.contains(document.activeElement) || document.activeElement === App.layout.main }));
  assert(after.hash === '#/today' && after.inMain, 'skip link moves focus into main without changing the route ' + JSON.stringify(after));
  await p.ctx.close();
});

await test('progress persists across reload (immediate flush and 300 ms debounce)', async () => {
  const p = track(await open(browser, '#/today'));
  await p.page.evaluate(() => { App.progress.completeLesson('l1.1'); App.store.flush(); });
  await p.page.evaluate(() => App.store.update((s) => { s.notes['l1.2'] = { text: 'overlay copy-up note', updated: new Date().toISOString() }; }));
  await sleep(450);
  await p.page.reload();
  await p.page.waitForFunction(() => window.App && App.ready);
  const r = await p.page.evaluate(() => ({ done: App.progress.lessonDone('l1.1'), cards: App.C.lessons['l1.1'].flashcards.every((id) => !!App.store.state.cards[id]), note: App.store.state.notes['l1.2'] && App.store.state.notes['l1.2'].text }));
  assert(r.done, 'lesson l1.1 still complete');
  assert(r.cards, 'its flashcards joined the deck');
  assert(r.note === 'overlay copy-up note', 'debounced note was saved');
  await p.ctx.close();
});

await test('export → reset → import restores everything; reset and import can be undone', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const r = await p.page.evaluate(() => {
    const S = App.store;
    App.progress.completeLesson('l1.1'); App.progress.completeLesson('l2.1');
    App.progress.recordAnswer(Object.keys(App.C.questions)[0], false);
    App.srs.review(App.C.lessons['l1.1'].flashcards[0], 'good');
    App.srs.addCustom({ q: 'What is <b>PID 1</b>?', a: 'The first process', source: 'test' });
    App.plan.logMinutes(25, 's01');
    App.store.update((s) => { s.notes['l1.1'] = { text: 'signals note', updated: new Date().toISOString() }; s.labs.lab01 = { steps: { 0: true }, verified: false, notes: '' }; });
    const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
    const strip = (st) => { const c = JSON.parse(JSON.stringify(st)); delete c.ui; delete c.updatedAt; delete c.safety; delete c.createdAt; return JSON.stringify(sortKeys(c)); };
    const before = strip(S.state);
    const json = S.exportJson();
    S.reset();
    const afterReset = { lessons: Object.keys(S.state.lessons).length, cards: Object.keys(S.state.cards).length, canUndo: S.canUndo() };
    S.undo();
    const undoneReset = strip(S.state) === before;
    S.reset();
    const res = S.importJson(json, 'replace');
    const restored = strip(S.state) === before;
    const canUndoImport = S.canUndo();
    S.undo();
    const afterUndo = Object.keys(S.state.lessons).length;
    const bad = S.importJson('{"nope": 1}', 'replace');
    return { afterReset, undoneReset, ok: res.ok, restored, canUndoImport, afterUndo, bad: bad.ok, badErr: bad.error, envelope: JSON.parse(json).kind };
  });
  assert(r.afterReset.lessons === 0 && r.afterReset.cards === 0, 'reset cleared progress ' + JSON.stringify(r.afterReset));
  assert(r.afterReset.canUndo && r.afterReset.canUndo.reason === 'reset', 'reset offers one undo');
  assert(r.undoneReset, 'undo after reset restores the state exactly');
  assert(r.ok && r.restored, 'import (replace) restores the exported state exactly');
  assert(r.canUndoImport && r.canUndoImport.reason === 'import', 'import offers one undo');
  assert(r.afterUndo === 0, 'undo after import goes back to the reset state');
  assert(r.bad === false && /not a progress export/.test(r.badErr), 'invalid files are rejected: ' + r.badErr);
  assert(r.envelope === 'progress-export', 'export has the envelope');
  await p.ctx.close();
});

await test('backup download, import dialog (summary, Replace) and Undo from the toast', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const { page } = p;
  await page.evaluate(() => { App.progress.completeLesson('l1.1'); App.store.flush(); });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => App.store.downloadBackup())]);
  const file = await dl.path();
  const text = readFileSync(file, 'utf8');
  assert(/docker-kubernetes-progress-\d{4}-\d{2}-\d{2}\.json/.test(dl.suggestedFilename()), 'file name ' + dl.suggestedFilename());
  const other = JSON.parse(text);
  other.state.lessons = { 'l3.1': { done: true, doneAt: new Date().toISOString() }, 'l3.2': { done: true, doneAt: new Date().toISOString() } };
  await page.evaluate((t) => { window.__imp = App.store.importFlow(t); }, JSON.stringify(other));
  await page.waitForSelector('dialog[open] .dialog-title');
  const dlg = await page.evaluate(() => ({ title: document.querySelector('dialog[open] .dialog-title').textContent, rows: document.querySelectorAll('dialog[open] tbody tr').length, focusIn: document.querySelector('dialog[open]').contains(document.activeElement) }));
  assert(dlg.title === 'Import progress' && dlg.rows >= 5 && dlg.focusIn, 'import dialog with a summary table and focus inside ' + JSON.stringify(dlg));
  // Focus stays inside the dialog
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  assert(await page.evaluate(() => document.querySelector('dialog[open]').contains(document.activeElement)), 'Tab keeps focus in the dialog');
  await page.click('dialog[open] .dialog-actions button:has-text("Replace")');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  const st = await page.evaluate(() => ({ l31: App.progress.lessonDone('l3.1'), l11: App.progress.lessonDone('l1.1') }));
  assert(st.l31 && !st.l11, 'replace imported the file ' + JSON.stringify(st));
  await page.click('.toast .toast-action:has-text("Undo")');
  const back = await page.evaluate(() => ({ l31: App.progress.lessonDone('l3.1'), l11: App.progress.lessonDone('l1.1') }));
  assert(!back.l31 && back.l11, 'Undo restored the previous progress ' + JSON.stringify(back));
  await p.ctx.close();
});

await test('blocked storage: banner, keeps working in memory, offers export', async () => {
  const p = track(await open(browser, '#/today', { block: true }));
  const r = await p.page.evaluate(() => {
    App.progress.completeLesson('l1.1');
    const n = document.querySelector('.notices:not([hidden]) .notice');
    return { available: App.store.available, text: n ? n.textContent : '', btn: !!(n && n.querySelector('button')), done: App.progress.lessonDone('l1.1') };
  });
  assert(r.available === false, 'store knows storage is blocked');
  assert(/blocking storage/.test(r.text) && /Export/.test(r.text) && r.btn, 'banner with export button: ' + r.text);
  assert(r.done, 'progress kept in memory');
  await p.ctx.close();
});

await test('unreadable saved data: fresh start, banner, raw copy kept', async () => {
  const p = track(await open(browser, '#/today', { init: () => { try { localStorage.setItem('k8s-course:v1', '{not json'); } catch (e) { /* */ } } }));
  const r = await p.page.evaluate(() => ({ raw: App.store.corruptRaw, banner: (document.querySelector('.notices .notice') || {}).textContent || '' }));
  assert(r.raw === '{not json', 'raw copy kept');
  assert(/could not be read/.test(r.banner), 'banner shown: ' + r.banner);
  await p.ctx.close();
});

await test('a storage event from a second page updates the first page', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const p2 = await extraPage(p.ctx, '#/today');
  await p2.evaluate(() => { App.progress.completeLesson('l4.1'); App.store.flush(); });
  await p.page.waitForFunction(() => App.progress.lessonDone('l4.1'), null, { timeout: 5000 });
  await p.page.waitForSelector('.toast', { timeout: 3000 });
  const toast = await p.page.textContent('.toast');
  assert(/another tab/.test(toast), 'toast says another tab: ' + toast);
  // A change that touches only ui (route, scroll) does not re-render or notify.
  await p.page.evaluate(() => { document.querySelectorAll('.toast').forEach((t) => t.remove()); window.__renders = 0; App.on('route', () => { window.__renders++; }); });
  await p2.evaluate(() => { App.store.update((s) => { s.ui.scroll['/x'] = 5; }, { silent: true }); App.store.flush(); });
  await sleep(300);
  const quiet = await p.page.evaluate(() => ({ renders: window.__renders, toasts: document.querySelectorAll('.toast').length }));
  assert(quiet.renders === 0 && quiet.toasts === 0, 'ui-only change is quiet ' + JSON.stringify(quiet));
  await p.ctx.close();
});

await test('first run opens Welcome (when that screen exists); later visits reopen the last screen and scroll', async () => {
  const p = track(await open(browser, '', { init: LONG_ROUTE }));
  const first = await p.page.evaluate(() => ({ hash: location.hash, welcome: !!App.match('/welcome') }));
  assert(first.welcome ? first.hash === '#/welcome' : first.hash === '#/today', 'first screen ' + JSON.stringify(first));
  await p.page.evaluate(() => { App.store.update((s) => { s.profile.onboarded = true; }); });
  await p.page.evaluate(() => { location.hash = '#/qa/long'; });
  await p.page.waitForFunction(() => document.title.startsWith('Long test page'));
  const focus = await p.page.evaluate(() => document.activeElement && document.activeElement.tagName);
  assert(focus === 'H1', 'focus moved to the heading, got ' + focus);
  await p.page.evaluate(() => window.scrollTo(0, 1500));
  await sleep(50);
  // Follow a link: the new page starts at the top.
  await p.page.evaluate(() => { const a = App.h('a', { href: '#/qa/short' }, 'go'); App.layout.main.appendChild(a); a.click(); });
  await p.page.waitForFunction(() => location.hash === '#/qa/short' && document.title.startsWith('Short'));
  assert(await p.page.evaluate(() => window.scrollY) === 0, 'link starts at the top');
  // Back restores the position.
  await p.page.goBack();
  await p.page.waitForFunction(() => location.hash === '#/qa/long');
  await sleep(80);
  const y = await p.page.evaluate(() => window.scrollY);
  assert(Math.abs(y - 1500) < 4, 'back restores scroll, got ' + y);
  await p.page.evaluate(() => { window.scrollTo(0, 1200); document.dispatchEvent(new Event('visibilitychange')); });
  await p.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  // Reopen the file (no hash) in a new tab of the same browser profile.
  const p2 = await extraPage(p.ctx, '', (pg) => pg.addInitScript(LONG_ROUTE));
  await sleep(80);
  const re = await p2.evaluate(() => ({ hash: location.hash, y: window.scrollY }));
  assert(re.hash === '#/qa/long' && Math.abs(re.y - 1200) < 4, 'reopen returns to the last screen and scroll ' + JSON.stringify(re));
  await p.ctx.close();
});

await test('desktop 1440×900: sidebar with modules, lessons and progress; no bottom tabs', async () => {
  const p = track(await open(browser, LESSON, { storage: { ...onboarded } }));
  const r = await p.page.evaluate(() => {
    const vis = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
    const side = document.querySelector('.sidebar');
    return {
      side: vis(side), sideW: Math.round(side.getBoundingClientRect().width), tabbar: vis(document.querySelector('.tabbar')), menu: vis(document.querySelector('.menu-btn')),
      modules: document.querySelectorAll('.side-mod').length, progress: !!document.querySelector('.side-progress [role=progressbar]'),
      learnCurrent: (document.querySelector('.side-nav [aria-current=page]') || {}).textContent,
      m05open: !document.getElementById('side-l-m05').hidden, lessonCurrent: (document.querySelector('.side-lessons a[aria-current=page]') || {}).getAttribute ? document.querySelector('.side-lessons a[aria-current=page]').getAttribute('href') : null,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  assert(r.side && r.sideW >= 260 && !r.tabbar && !r.menu, 'sidebar only ' + JSON.stringify(r));
  assert(r.modules === 15 && r.progress, 'modules and progress in the sidebar');
  assert(r.learnCurrent === 'Learn', 'Learn is the current section: ' + r.learnCurrent);
  assert(r.m05open && r.lessonCurrent === LESSON, 'module 5 open with the lesson marked current: ' + r.lessonCurrent);
  assert(r.overflow <= 0, 'no horizontal page scroll');
  // Completing a lesson updates the sidebar.
  await p.page.evaluate(() => App.progress.completeLesson('l5.1'));
  await sleep(60);
  const done = await p.page.evaluate(() => document.querySelector('.side-lessons a[href="#/learn/m05/l5.1"]').classList.contains('is-done'));
  assert(done, 'sidebar shows the lesson as complete');
  await p.ctx.close();
});

await test('phone 390×844: top bar, bottom tabs and the More sheet', async () => {
  const p = track(await open(browser, '#/today', { device: 'phone', storage: { ...onboarded } }));
  const { page } = p;
  const r = await page.evaluate(() => {
    const vis = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    return { side: vis(document.querySelector('.sidebar')), tabbar: vis(document.querySelector('.tabbar')), tabs: Array.from(document.querySelectorAll('.tab-item')).map((t) => t.textContent.trim()), active: (document.querySelector('.tab-item.is-active') || {}).textContent, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  assert(!r.side && r.tabbar, 'tabs instead of sidebar ' + JSON.stringify(r));
  assert(r.tabs.join() === 'Today,Learn,Practice,Progress,More', 'tab labels ' + r.tabs.join());
  assert(r.active === 'Today', 'Today tab is active');
  assert(r.overflow <= 0, 'no horizontal page scroll');
  await page.click('.tab-item[data-tab=more]');
  await page.waitForSelector('dialog.dialog-sheet[open]');
  const links = await page.$$eval('dialog.dialog-sheet[open] .more-label', (els) => els.map((e) => e.textContent));
  assert(links.join() === 'Plan,Projects,Interview,Reference,Notes,Settings', 'More lists ' + links.join());
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await sleep(200);
  assert(await page.evaluate(() => document.activeElement && document.activeElement.dataset.tab === 'more'), 'focus returns to More');
  await page.click('.tab-item[data-tab=more]');
  await page.click('dialog.dialog-sheet[open] a[href="#/plan"]');
  await page.waitForFunction(() => location.hash === '#/plan' && !document.querySelector('dialog[open]'));
  const tab = await page.evaluate(() => (document.querySelector('.tab-item.is-active') || {}).textContent);
  assert(tab === 'More', 'More tab active on Plan: ' + tab);
  await page.click('.tab-item[data-tab=learn]');
  await page.waitForFunction(() => location.hash === '#/learn');
  await p.ctx.close();
});

await test('tablet 768: collapsible sidebar drawer with Escape and focus return', async () => {
  const p = track(await open(browser, '#/today', { device: 'tablet', storage: { ...onboarded } }));
  const { page } = p;
  assert(await page.isVisible('.menu-btn'), 'menu button visible');
  assert(!(await page.isVisible('.sidebar .side-link')), 'drawer closed at first');
  await page.click('.menu-btn');
  await sleep(260);
  const open1 = await page.evaluate(() => ({ exp: document.querySelector('.menu-btn').getAttribute('aria-expanded'), focusIn: document.querySelector('.sidebar').contains(document.activeElement), inert: document.querySelector('.content').inert }));
  assert(open1.exp === 'true' && open1.focusIn && open1.inert, 'drawer open with focus inside ' + JSON.stringify(open1));
  await page.keyboard.press('Escape');
  await sleep(260);
  const closed = await page.evaluate(() => ({ exp: document.querySelector('.menu-btn').getAttribute('aria-expanded'), focus: document.activeElement.classList.contains('menu-btn') }));
  assert(closed.exp === 'false' && closed.focus, 'Escape closes and returns focus ' + JSON.stringify(closed));
  await p.ctx.close();
});

await test('no page-level horizontal scroll at 320, 375, 390, 768, 1024, 1280 and 1920 px', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const bad = [];
  for (const route of ['#/today', LESSON]) {
    await p.page.evaluate((r) => { location.hash = r; }, route);
    await sleep(150);
    for (const w of [320, 375, 390, 768, 1024, 1280, 1920]) {
      await p.page.setViewportSize({ width: w, height: 900 });
      await sleep(80);
      const o = await p.page.evaluate(() => {
        const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        let culprit = null;
        if (over > 0) {
          const W = document.documentElement.clientWidth;
          for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect();
            if (r.right > W + 1 && r.width > 0) {
              let s = el.parentElement, clipped = false;
              while (s && s !== document.body) { const cs = getComputedStyle(s); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { clipped = true; break; } s = s.parentElement; }
              if (!clipped) { culprit = el.tagName.toLowerCase() + '.' + String(el.className).split(' ').join('.') + ' right=' + Math.round(r.right); break; }
            }
          }
        }
        return { over, culprit };
      });
      if (o.over > 0) bad.push(`${route} @${w}: +${o.over}px (${o.culprit})`);
    }
  }
  assert(!bad.length, 'horizontal overflow: ' + bad.join('; '));
  await p.ctx.close();
});

await test('search palette: "/" and Ctrl+K, grouped results, arrows, Enter, Escape, notes included', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded, notes: { 'l1.3': { text: 'remember the zebrafish namespace trick', updated: '2026-12-20T10:00:00.000Z' } } } }));
  const { page } = p;
  await page.focus('.search-btn');
  await page.keyboard.press('/');
  await page.waitForSelector('dialog.dialog-palette[open]');
  const a = await page.evaluate(() => { const i = document.activeElement; return { role: i.getAttribute('role'), exp: i.getAttribute('aria-expanded'), controls: !!document.getElementById(i.getAttribute('aria-controls')) }; });
  assert(a.role === 'combobox' && a.controls, 'focus in the combobox ' + JSON.stringify(a));
  await page.keyboard.type('overlay');
  await page.waitForFunction(() => document.querySelectorAll('.palette-opt').length > 0);
  const r = await page.evaluate(() => ({ groups: Array.from(document.querySelectorAll('.palette-group-label')).map((g) => g.textContent), active: document.activeElement.getAttribute('aria-activedescendant'), first: document.querySelector('.palette-opt').dataset.route, status: document.querySelector('.palette-status').textContent }));
  assert(r.groups.includes('Lessons'), 'grouped results ' + r.groups.join());
  assert(r.active && /results?/.test(r.status), 'first option active and count announced');
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => { const id = document.activeElement.getAttribute('aria-activedescendant'); const o = document.getElementById(id); return { id, sel: o.getAttribute('aria-selected'), route: o.dataset.route }; });
  assert(second.id !== r.active && second.sel === 'true', 'ArrowDown moves the active option');
  await page.keyboard.press('Enter');
  await page.waitForFunction((route) => location.hash === route && !document.querySelector('dialog[open]'), second.route);
  // Ctrl+K opens, Escape closes and returns focus.
  await page.focus('.theme-btn');
  await page.keyboard.press('Control+k');
  await page.waitForSelector('dialog.dialog-palette[open]');
  await page.keyboard.type('zebrafish');
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.palette-group-label')).some((g) => g.textContent === 'Your notes'));
  const mark = await page.evaluate(() => document.querySelector('.palette-opt mark') && document.querySelector('.palette-opt mark').textContent.toLowerCase());
  assert(mark === 'zebrafish', 'matches are highlighted');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await sleep(200);
  assert(await page.evaluate(() => document.activeElement.classList.contains('theme-btn')), 'focus returns to where it was');
  // "/" typed inside a text field does not open search.
  await page.evaluate(() => { const i = App.h('input', { id: 'qa-input', type: 'text', 'aria-label': 'test' }); App.layout.main.appendChild(i); i.focus(); });
  await page.keyboard.press('/');
  assert(!(await page.$('dialog[open]')), '"/" in an input types a slash');
  await p.ctx.close();
});

await test('theme switch: Light/Dark/System applied, persisted, button state', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const { page } = p;
  const light = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
  assert(light.t === 'light' && light.bg === 'rgb(255, 255, 255)', 'light by default ' + JSON.stringify(light));
  await page.click('.theme-btn');
  const dark = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, pressed: document.querySelector('.theme-btn').getAttribute('aria-pressed'), setting: App.store.state.settings.theme }));
  assert(dark.t === 'dark' && dark.bg === 'rgb(11, 18, 32)' && dark.pressed === 'true' && dark.setting === 'dark', 'dark applied ' + JSON.stringify(dark));
  await page.evaluate(() => App.store.flush());
  // open() re-seeds storage on reload, so check persistence from a second tab of the same profile
  const again = await extraPage(p.ctx, '#/today');
  assert(await again.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'dark persists for the next visit');
  await p.ctx.close();
  const s = track(await open(browser, '#/today', { theme: 'dark', storage: { ...onboarded, settings: { theme: 'system', textSize: 'm', reducedMotion: 'system', revision: false, timerMinutes: 25 } } }));
  assert(await s.page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'System follows a dark OS setting');
  await s.ctx.close();
});

await test('revision mode toggle, text size and reduced motion settings', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const { page } = p;
  await page.click('.rev-btn');
  const r = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('revision'), pressed: document.querySelector('.rev-btn').getAttribute('aria-pressed'), api: App.isRevision() }));
  assert(r.cls && r.pressed === 'true' && r.api, 'revision on ' + JSON.stringify(r));
  const t = await page.evaluate(() => { App.prefs.setTextSize('l'); App.prefs.setReducedMotion('on'); return { text: document.documentElement.dataset.text, fs: getComputedStyle(document.documentElement).fontSize, rm: document.documentElement.classList.contains('reduce-motion'), api: App.prefersReducedMotion() }; });
  assert(t.text === 'l' && t.fs === '18.5px' && t.rm && t.api, 'text size L and reduced motion ' + JSON.stringify(t));
  await page.click('.rev-btn');
  assert(!(await page.evaluate(() => document.documentElement.classList.contains('revision'))), 'revision off again');
  await p.ctx.close();
});

await test('UI kit: dialog focus trap, Escape and focus return; confirm; tabs with arrow keys', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const { page } = p;
  await page.evaluate(() => {
    const b = App.h('button#opener', { type: 'button', onclick: () => { window.__dlg = App.ui.dialog({ title: 'Test dialog', body: App.h('div', App.h('label', { for: 'f1' }, 'Name'), App.h('input#f1', { type: 'text' })), actions: [{ label: 'Cancel', value: false }, { label: 'Save', primary: true, value: 'saved' }] }); } }, 'Open');
    App.layout.main.appendChild(b);
  });
  await page.click('#opener');
  await page.waitForSelector('dialog[open]');
  assert(await page.evaluate(() => document.activeElement.id) === 'f1', 'first field focused');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  assert(await page.evaluate(() => document.querySelector('dialog[open]').contains(document.activeElement)), 'focus trapped');
  await page.keyboard.press('Shift+Tab');
  assert(await page.evaluate(() => document.querySelector('dialog[open]').contains(document.activeElement)), 'focus trapped backwards');
  await page.keyboard.press('Escape');
  const v = await page.evaluate(() => window.__dlg);
  assert(v === null, 'Escape resolves null');
  await sleep(200);
  assert(await page.evaluate(() => document.activeElement.id) === 'opener', 'focus returned to the opener');
  // confirm with type-to-confirm
  await page.evaluate(() => { window.__c = App.ui.confirm('Reset everything?', { title: 'Reset', ok: 'Reset', danger: true, typeToConfirm: 'RESET' }); });
  await page.waitForSelector('dialog[open] input');
  assert(await page.evaluate(() => document.querySelector('dialog[open] .btn-danger').disabled), 'Reset disabled until RESET is typed');
  await page.keyboard.type('RESET');
  await page.click('dialog[open] .btn-danger');
  assert(await page.evaluate(() => window.__c) === true, 'confirm resolves true');
  // tabs
  await page.evaluate(() => { App.layout.main.appendChild(App.ui.tabs([{ id: 'a', label: 'Alpha', render: () => App.h('p', 'A') }, { id: 'b', label: 'Beta', render: () => App.h('p', 'B') }, { id: 'c', label: 'Gamma', render: () => App.h('p', 'C') }], { label: 'Test tabs' })); });
  await page.focus('[role=tab][aria-selected=true]');
  await page.keyboard.press('ArrowRight');
  let st = await page.evaluate(() => ({ sel: document.querySelector('[aria-label="Test tabs"] [aria-selected=true]').textContent, focus: document.activeElement.textContent, panel: Array.from(document.querySelectorAll('.tabs [role=tabpanel]')).filter((x) => !x.hidden).map((x) => x.textContent).join() }));
  assert(st.sel === 'Beta' && st.focus === 'Beta' && st.panel === 'B', 'ArrowRight selects the next tab ' + JSON.stringify(st));
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  st = await page.evaluate(() => document.querySelector('[aria-label="Test tabs"] [aria-selected=true]').textContent);
  assert(st === 'Alpha', 'wraps around: ' + st);
  await p.ctx.close();
});

await test('code: highlighter languages, copy buttons, terminal copies the command only', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  const { page } = p;
  const r = await page.evaluate(async () => {
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied.push(t); } }, configurable: true });
    const H = App.code.highlight;
    const has = (html, cls) => html.includes('tk-' + cls);
    const out = {
      yaml: has(H('apiVersion: v1\nkind: Pod # c\nspec:\n  replicas: 3\n  script: |\n    echo: hi', 'yaml'), 'key') && has(H('a: 3', 'yaml'), 'num') && has(H('a: "x"', 'yaml'), 'str') && !H('x: |\n  inner: 1', 'yaml').includes('tk-key">inner'),
      bash: has(H('kubectl get pods -n dev # list', 'bash'), 'fn') && has(H('kubectl get pods -n dev', 'bash'), 'key') && has(H('echo "$HOME"', 'bash'), 'str'),
      docker: has(H('FROM eclipse-temurin:25 AS build\nRUN --mount=type=cache,target=/root/.m2 mvn -q package', 'dockerfile'), 'kw'),
      json: has(H('{"a": 1, "b": true}', 'json'), 'key'), java: has(H('public class A { @Override void x() {} }', 'java'), 'kw'),
      python: has(H('def f(x):\n    return "y"  # c', 'python'), 'kw'), go: has(H('func main() { fmt.Println("x") }', 'go'), 'kw'),
      escaped: !H('<script>alert(1)</script>', 'text').includes('<script>') && !H('a: <b>', 'yaml').includes('<b>'),
      consoleCopy: App.code.consoleCommands('$ kubectl get ns\nNAME STATUS\ndefault Active'),
    };
    const t = App.code.terminal({ cmd: 'kubectl get pods -n seatsaathi-dev', out: 'NAME READY\nweb-1 1/1', note: 'trimmed' });
    App.layout.main.appendChild(t);
    const blk = App.code.block({ code: 'kind: Pod\nmetadata:\n  name: x', lang: 'yaml', file: 'pod.yaml', hl: '2' });
    App.layout.main.appendChild(blk);
    const raw = App.h('div.code', { dataset: { lang: 'bash' } }, App.h('pre', App.h('code.lang-bash', 'helm version')));
    App.layout.main.appendChild(raw);
    await new Promise((res) => setTimeout(res, 50));
    out.auto = !!raw.querySelector('.copy-btn') && !!raw.querySelector('.tk-fn');
    out.hl = !!blk.querySelector('.line.hl');
    out.promptHidden = t.querySelector('.term-prompt').getAttribute('aria-hidden') === 'true';
    t.querySelector('.copy-btn').click();
    await new Promise((res) => setTimeout(res, 30));
    out.copied = window.__copied[0];
    out.feedback = t.querySelector('.copy-btn').textContent;
    return out;
  });
  for (const k of ['yaml', 'bash', 'docker', 'json', 'java', 'python', 'go', 'escaped', 'auto', 'hl', 'promptHidden']) assert(r[k], 'code check ' + k);
  assert(r.consoleCopy === 'kubectl get ns', 'console copy keeps commands only: ' + r.consoleCopy);
  assert(r.copied === 'kubectl get pods -n seatsaathi-dev', 'terminal copy is the command only: ' + r.copied);
  assert(/Copied/.test(r.feedback), 'Copied feedback shown');
  await p.ctx.close();
});

await test('focus timer: 25-minute block, stop early logs elapsed minutes, break follows', async () => {
  const ctx = await browser.newContext({ ...devices.desktop, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  const page = await extraPage(ctx, '#/today', async (pg) => { await pg.clock.install(); await pg.addInitScript((s) => { localStorage.setItem('k8s-course:v1', JSON.stringify(s)); }, onboarded); });
  await page.evaluate(() => { window.__done = []; App.layout.main.appendChild(App.ui.timer({ minutes: 25, key: 's01', onDone: (m, info) => window.__done.push([m, info.completed]) })); });
  await page.click('.timer .btn-primary');
  await page.clock.fastForward('12:10');
  const pill = await page.evaluate(() => !document.querySelector('.timer-pill').hidden && document.querySelector('.timer-pill').textContent);
  assert(/Focus 12:5\d/.test(pill), 'timer pill in the top bar: ' + pill);
  await page.click('.timer button:has-text("Stop and log")');
  let done = await page.evaluate(() => window.__done);
  assert(JSON.stringify(done) === '[[12,false]]', 'stop early reports 12 minutes: ' + JSON.stringify(done));
  await page.click('.timer .btn-primary');
  await page.clock.fastForward('25:02');
  done = await page.evaluate(() => window.__done);
  assert(JSON.stringify(done[1]) === '[25,true]', 'finished block reports 25 minutes: ' + JSON.stringify(done));
  const phase = await page.evaluate(() => document.querySelector('.timer').dataset.phase);
  assert(phase === 'break', 'break follows: ' + phase);
  await page.clock.fastForward('05:02');
  assert(await page.evaluate(() => document.querySelector('.timer').dataset.phase) === 'idle', 'idle after the 5-minute break');
  // Without a callback the minutes go to today's log.
  await page.evaluate(() => { App.layout.main.replaceChildren(App.ui.timer({})); });
  await page.click('.timer .btn-primary');
  await page.clock.fastForward('03:00');
  await page.click('.timer button:has-text("Stop and log")');
  const logged = await page.evaluate(() => (App.store.state.log[App.util.dayKey()] || {}).minutes);
  assert(logged === 3, 'logged 3 minutes to today: ' + logged);
  await ctx.close();
});

await test('celebration is small and absent under reduced motion', async () => {
  const p = track(await open(browser, '#/today', { storage: { ...onboarded } }));
  await p.page.evaluate(() => App.ui.celebrate('Module 1 complete'));
  const r = await p.page.evaluate(() => ({ confetti: document.querySelectorAll('.confetti i').length, toast: (document.querySelector('.toast-celebrate') || {}).textContent }));
  assert(r.confetti > 0 && r.confetti <= 40 && /Module 1 complete/.test(r.toast), 'celebration ' + JSON.stringify(r));
  await p.ctx.close();
  const q = track(await open(browser, '#/today', { reducedMotion: 'reduce', storage: { ...onboarded } }));
  const s = await q.page.evaluate(() => { App.ui.celebrate('Phase 1 complete'); return { confetti: document.querySelectorAll('.confetti').length, toast: !!document.querySelector('.toast-celebrate') }; });
  assert(s.confetti === 0 && s.toast, 'no confetti under reduced motion ' + JSON.stringify(s));
  await q.ctx.close();
});

await test('unknown routes show "Page not found"; in-page anchors do not break routing', async () => {
  const p = track(await open(browser, '#/no/such/page', { storage: { ...onboarded } }));
  const r = await p.page.evaluate(() => ({ h1: document.querySelector('main h1').textContent, title: document.title }));
  assert(r.h1 === 'Page not found' && /^Page not found/.test(r.title), 'not found ' + JSON.stringify(r));
  await p.page.evaluate(() => { const a = App.h('a', { href: '#p-target' }, 'jump'); const t = App.h('h2#p-target', 'Target'); App.layout.main.append(a, t); a.click(); });
  await sleep(100);
  const after = await p.page.evaluate(() => ({ hash: location.hash, h1: document.querySelector('main h1').textContent, focus: document.activeElement.id }));
  assert(after.hash === '#/no/such/page' && after.h1 === 'Page not found' && after.focus === 'p-target', 'anchor jump keeps the route ' + JSON.stringify(after));
  await p.ctx.close();
});

for (const [route, device, theme] of [['#/today', 'axeDesktop', 'light'], [LESSON, 'axeDesktop', 'light'], [LESSON, 'axeDesktop', 'dark'], ['#/today', 'axePhone', 'dark'], [LESSON, 'axePhone', 'light']]) {
  await test(`axe-core: no serious or critical issues on ${route} (${device === 'axePhone' ? 'phone' : 'desktop'}, ${theme})`, async () => {
    const settings = { theme, textSize: 'm', reducedMotion: 'system', revision: false, timerMinutes: 25 };
    const p = await open(browser, route, { device, storage: { ...onboarded, settings } });
    await sleep(300);
    await p.page.addScriptTag({ content: AXE });
    const res = await p.page.evaluate(async () => {
      const r = await window.axe.run(document, { resultTypes: ['violations'] });
      return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n').slice(1, 2).join('')) }));
    });
    if (res.length) console.log(JSON.stringify(res, null, 1));
    assert(!res.length, `${res.length} serious/critical rule(s): ` + res.map((v) => `${v.id} (${v.nodes.length})`).join(', '));
    await p.ctx.close();
  });
}

await test('zero console errors and zero network requests on every page', async () => {
  const errs = pages.flatMap((p) => p.errors || []);
  const reqs = pages.flatMap((p) => p.requests || []);
  assert(!errs.length, 'console errors: ' + errs.slice(0, 5).join(' | '));
  assert(!reqs.length, 'network requests: ' + reqs.slice(0, 5).join(' | '));
});

await browser.close();
report('e2e-core');
void OUT;

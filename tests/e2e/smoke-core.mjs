// Browser smoke test for the app core (Playwright Chromium, file://).
//   node tools/build.mjs --dev && node tests/e2e/smoke-core.mjs [path/to/system-design-course.html]
// Environment: SD_SHOTS=<folder> also saves screenshots of Today, Plan, Progress, Settings and the gallery
// (desktop and phone, light and dark). Exits with 1 when any check fails.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'system-design-course.html'));
const URL = `file://${FILE}`;
const SHOTS = process.env.SD_SHOTS || '';
const TMP = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'sd-smoke-'));
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const CORE = ['today', 'plan', 'progress', 'notes', 'settings', 'settings/sources', 'session/s01', 'dev/ui'];

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };

const browser = await chromium.launch();

/** A page that records console errors, page errors and every network request. */
async function openPage(ctx, hash) {
  const page = await ctx.newPage();
  page.errors = [];
  page.requests = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('request', (r) => page.requests.push(r.url()));
  await page.goto(URL + (hash || ''));
  await page.waitForSelector('html[data-ready="1"]', { timeout: 10000 });
  return page;
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(150); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const onboard = (page, theme) => page.evaluate((t) => { SD.store.update((d) => { d.profile.onboarded = true; d.settings.theme = t || 'light'; }); SD.store.save(); SD.layout.applySettings(); }, theme);

try {
  // ------------------------------------------------------------------ first run, network, paint
  {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await openPage(ctx);
    check('first run opens #/welcome', page.url().endsWith('#/welcome'), page.url());
    const fcp = await page.evaluate(() => (performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint') || {}).startTime);
    check('first contentful paint under 1 s', fcp != null && fcp < 1000, `${Math.round(fcp)} ms`);
    await page.fill('[data-testid="w-name"]', 'Purvam');
    await page.click('[data-testid="w-pace"] input[value="intensive"]', { force: true });
    const proj = await page.textContent('.w-projection');
    check('welcome shows the projected finish for the chosen pace', /finish on/.test(proj), proj.trim().slice(0, 80));
    await page.click('[data-testid="w-submit"]');
    await page.waitForTimeout(200);
    check('welcome → today', page.url().endsWith('#/today'));
    check('today shows session 1', (await page.textContent('[data-testid="today-session"]')).includes('Session 1 of 90'));
    check('pace saved from the welcome form', (await page.evaluate(() => SD.store.data.settings.pace)) === 'intensive');
    // Settings persist across a reload.
    await go(page, '#/settings');
    await page.click('[data-testid="s-theme"] input[value="dark"]', { force: true });
    await page.click('[data-testid="s-text"] input[value="l"]', { force: true });
    await page.evaluate(() => SD.store.flush());
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    const after = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, large: document.documentElement.classList.contains('text-l'), route: location.hash }));
    check('settings persist across reload (dark theme, text size L)', after.theme === 'dark' && after.large, JSON.stringify(after));
    check('reopening returns to the last route', after.route === '#/settings', after.route);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check('dark theme is tuned (not inverted): body background', bg === 'rgb(11, 17, 32)', bg);
    await page.click('[data-testid="s-theme"] input[value="light"]', { force: true });
    await page.click('[data-testid="s-text"] input[value="m"]', { force: true });
    await go(page, '#/plan');
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(100);
    const before = await page.evaluate(() => Math.round(window.scrollY));
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForTimeout(400);
    const y = await page.evaluate(() => [location.hash, Math.round(window.scrollY)]);
    check('reopening restores the last route and scroll position', before > 300 && y[0] === '#/plan' && Math.abs(y[1] - before) < 4, JSON.stringify({ before, after: y }));
    // Every core route renders without console errors.
    for (const r of CORE) await go(page, `#/${r}`);
    await go(page, '#/no-such-page');
    check('unknown routes show "not found" with links', await page.isVisible('[data-testid="not-found"]'));
    const zipOk = await page.evaluate(() => {
      const b = SD.zip({ 'starter/hello.txt': 'hello' });
      const dv = new DataView(b.buffer);
      const end = b.length - 22;
      return dv.getUint32(0, true) === 0x04034b50 && dv.getUint32(14, true) === 0x3610a686 && dv.getUint32(end, true) === 0x06054b50 && dv.getUint16(end + 10, true) === 1;
    });
    check('SD.zip writes a store-only zip (signatures, CRC-32, entry count)', zipOk);
    const extra = page.requests.filter((u) => u !== URL && !u.startsWith(`${URL}#`) && !u.startsWith('data:') && !u.startsWith('blob:'));
    check('zero network requests (only the file itself)', extra.length === 0, extra.slice(0, 3).join(', '));
    check('zero console errors on first run and core routes', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ session, progress, export → reset → import → undo
  {
    const ctx = await browser.newContext({ viewport: DESKTOP, acceptDownloads: true });
    const page = await openPage(ctx);
    await onboard(page);
    await go(page, '#/session/s01');
    await page.check('#step-review');
    await page.click('[data-testid="finish-session"]');
    await page.fill('[data-testid="finish-minutes"]', '55');
    await page.click('[data-testid="finish-confirm"]');
    await page.waitForTimeout(150);
    check('finish session marks it done and logs minutes', await page.isVisible('[data-testid="session-done"]') && (await page.evaluate(() => SD.store.data.sessions.s01.minutes)) === 55);
    check('finishing a lesson session marks the lesson complete and adds its cards', await page.evaluate(() => !!(SD.store.data.lessons['m01-l1'] && SD.store.data.lessons['m01-l1'].done)));
    await go(page, '#/today');
    check('today moves to the next session', (await page.textContent('.today-card')).includes('Session 1') && (await page.evaluate(() => SD.plan.nextSession().id)) === 's02');
    check('minutes today are shown', (await page.textContent('[data-testid="minutes-today"]')).includes('55'));
    await page.fill('[data-testid="day-note"]', 'Estimation clicked today.');
    await page.waitForTimeout(600);
    await go(page, '#/progress');
    check('progress shows hours logged', (await page.textContent('[data-testid="hours"]')).includes('55 min'));
    await go(page, '#/notes');
    check('notes collect the end-of-day note', (await page.textContent('.notes-list')).includes('Estimation clicked today.'));
    // Export
    await go(page, '#/settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid="export"]')]);
    const exportPath = path.join(TMP, 'export.json');
    await dl.saveAs(exportPath);
    const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    check('export downloads a JSON file with the progress', exported.app === 'system-design-course' && exported.data.sessions.s01.status === 'done', dl.suggestedFilename());
    // Reset (type RESET)
    await page.click('[data-testid="reset"]');
    const disabled = await page.isDisabled('[data-testid="reset-confirm-btn"]');
    await page.fill('[data-testid="reset-input"]', 'RESET');
    await page.click('[data-testid="reset-confirm-btn"]');
    await page.waitForTimeout(200);
    const fresh = await page.evaluate(() => ({ onboarded: SD.store.data.profile.onboarded, s01: SD.store.data.sessions.s01, hash: location.hash }));
    check('reset needs RESET typed, then starts fresh at #/welcome', disabled && !fresh.onboarded && !fresh.s01 && fresh.hash === '#/welcome', JSON.stringify(fresh));
    // Import (Replace)
    await go(page, '#/settings');
    await page.setInputFiles('[data-testid="import-file"]', exportPath);
    await page.waitForSelector('[data-testid="import-dialog"]');
    const summary = await page.textContent('[data-testid="import-dialog"]');
    check('import shows a summary of what will change', /Sessions done/.test(summary) && /Replace/.test(summary) && /Merge/.test(summary));
    await page.click('[data-testid="import-replace"]');
    await page.waitForTimeout(200);
    const restored = await page.evaluate(() => ({ s01: SD.store.data.sessions.s01 && SD.store.data.sessions.s01.status, note: Object.values(SD.store.data.daily).map((d) => d.note).join('') }));
    check('import (Replace) restores everything', restored.s01 === 'done' && restored.note.includes('Estimation'), JSON.stringify(restored));
    // Undo the import (back to the fresh state), then import again with Merge.
    await page.click('[data-testid="undo"]');
    await page.waitForTimeout(150);
    check('undo reverts the import once', (await page.evaluate(() => !SD.store.data.sessions.s01 && !SD.store.undoInfo())));
    await page.setInputFiles('[data-testid="import-file"]', exportPath);
    await page.waitForSelector('[data-testid="import-dialog"]');
    await page.click('[data-testid="import-merge"]');
    await page.waitForTimeout(150);
    check('import (Merge) brings the sessions back', (await page.evaluate(() => SD.store.data.sessions.s01 && SD.store.data.sessions.s01.status)) === 'done');
    // A file that is not progress is refused with reasons and nothing changes.
    const bad = path.join(TMP, 'bad.json');
    fs.writeFileSync(bad, JSON.stringify({ hello: 'world' }));
    await page.setInputFiles('[data-testid="import-file"]', bad);
    await page.waitForSelector('[data-testid="import-error"]');
    check('invalid import files are refused with a reason', (await page.textContent('[data-testid="import-error"]')).includes('expected sections'));
    await page.keyboard.press('Escape');
    check('no console errors in the session and backup flows', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ unreadable saved data
  {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('system-design-course:v1', '{not json'); } });
    const page = await openPage(ctx);
    const rec = await page.evaluate(() => ({ text: SD.store.data.recovered && SD.store.data.recovered.text, onboarded: SD.store.data.profile.onboarded }));
    check('unreadable saved data: fresh start, raw copy kept, download offered', await page.isVisible('[data-testid="banner-recovered"]') && rec.text === '{not json' && !rec.onboarded, JSON.stringify(rec));
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    check('the raw copy survives a reload until the learner deletes it', await page.isVisible('[data-testid="banner-recovered"]'));
    await page.click('[data-testid="banner-recovered"] [data-banner-action="1"]');
    check('"Delete the copy" removes it', !(await page.evaluate(() => !!SD.store.data.recovered)));
    await ctx.close();
  }

  // ------------------------------------------------------------------ another tab changes the key
  {
    // The race from BRIEF B6: tab A changes route (its debounced save is due 300 ms later) and tab B writes within
    // those 300 ms. Both tabs start in sync (A has nothing pending when B opens). Whichever write lands first is kept
    // (B's, unless the machine is so slow that A's save lands first); the other tab must show the banner and must not
    // write over it, however late the storage event arrives.
    const races = [];
    const stored = (p) => p.evaluate(() => { const o = JSON.parse(localStorage.getItem(SD.store.key)); return { note: (o.notes || {})['m01-l1'] || null, x: (o.notes || {}).x || null, route: (o.last || {}).route }; });
    for (const delay of [0, 100, 200]) {
      const ctx = await browser.newContext({ viewport: DESKTOP });
      const a = await openPage(ctx);
      await onboard(a);
      await go(a, '#/today');
      await a.evaluate(() => SD.store.flush());
      const b = await openPage(ctx, '#/today');
      await b.waitForTimeout(450); // B's own route save (the same bytes) has landed
      const synced = (await a.evaluate(() => !SD.store.conflict)) && (await b.evaluate(() => !SD.store.conflict));
      await a.evaluate(() => { location.hash = '#/plan'; });
      if (delay) await b.waitForTimeout(delay);
      const bSaved = await b.evaluate(() => { SD.store.update((d) => { d.notes['m01-l1'] = 'Written in tab B'; }); return SD.store.save(); });
      const [first, second] = bSaved ? [b, a] : [a, b];
      await second.waitForSelector('[data-testid="banner-other-tab"]', { timeout: 3000 }).catch(() => {});
      await second.waitForTimeout(450); // A's debounced save was due by now
      const banner = await second.isVisible('[data-testid="banner-other-tab"]');
      const firstBanner = await first.isVisible('[data-testid="banner-other-tab"]');
      const s1 = await stored(second);
      const kept = bSaved ? s1.note === 'Written in tab B' : s1.route === '#/plan' && !s1.note;
      const paused = await second.evaluate(() => { SD.store.update((d) => { d.notes.x = 'second tab'; }); return SD.store.save(); });
      const s2 = await stored(second);
      const still = JSON.stringify(s2) === JSON.stringify(s1) && !s2.x;
      races.push({ delay, synced, first: bSaved ? 'B' : 'A', banner, firstBanner, kept, paused, still });
      if (delay === 200 && !banner) check('"Reload" in the banner writes nothing and shows the other tab’s change', false, 'no banner');
      else if (delay === 200) {
        // Reload in the banner: nothing is written on the way out, and the page shows the change that was kept.
        await Promise.all([second.waitForEvent('load'), second.click('[data-testid="banner-other-tab"] [data-banner-action="0"]')]);
        await second.waitForSelector('html[data-ready="1"]');
        await second.waitForTimeout(300);
        const after = await second.evaluate(() => ({ note: SD.store.data.notes['m01-l1'] || null, x: SD.store.data.notes.x || null, banner: !!document.querySelector('[data-testid="banner-other-tab"]') }));
        check('"Reload" in the banner writes nothing and shows the other tab’s change', after.note === s1.note && !after.x && !after.banner, JSON.stringify(after));
      }
      await ctx.close();
    }
    const show = (k) => races.map((r) => `${r.delay} ms: ${r[k]}`).join(', ');
    check('a storage event from another tab shows the reload banner', races.every((r) => r.synced && r.banner && !r.firstBanner), JSON.stringify(races));
    check('this tab does not overwrite silently while the banner is open', races.every((r) => r.kept && r.paused === false && r.still), `kept ${show('kept')}; paused ${show('paused')}; first ${show('first')}`);

    // Without any storage event (another document's write is simulated in this one, which gets no event): the store
    // reads the key before every write and refuses to write over a change it did not make.
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const p0 = await openPage(ctx);
    await onboard(p0);
    await p0.close();
    const outside = (page, k) => page.evaluate((key) => { const o = JSON.parse(localStorage.getItem(SD.store.key)); o.notes[key] = 'Written elsewhere'; localStorage.setItem(SD.store.key, JSON.stringify(o)); }, k);
    const storedNotes = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(SD.store.key)).notes || {});
    const modes = {};
    for (const mode of ['debounced save', 'visibilitychange', 'pagehide']) {
      const k = `elsewhere-${mode}`;
      const p = await openPage(ctx, '#/today');
      await outside(p, k);
      await p.evaluate(() => { SD.store.update((d) => { d.notes.mine = 'Written here'; }); });
      if (mode === 'debounced save') await p.waitForTimeout(500);
      else if (mode === 'visibilitychange') await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
      else await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      const n = await storedNotes(p);
      modes[mode] = { kept: n[k] === 'Written elsewhere' && !n.mine, conflict: await p.evaluate(() => SD.store.conflict), banner: await p.isVisible('[data-testid="banner-other-tab"]') };
      if (mode !== 'pagehide') { await p.close(); continue; }
      if (!modes[mode].banner) { check('"Keep this tab’s version" asks for a confirmation, then writes this tab’s data and saving resumes', false, 'no banner to choose from'); await p.close(); continue; }
      // "Keep this tab's version" asks first; Cancel writes nothing, OK writes this tab's data.
      await p.click('[data-testid="banner-other-tab"] [data-banner-action="1"]');
      await p.waitForSelector('[data-testid="confirm-ok"]');
      const asked = (await p.textContent('dialog[open]')).includes('replaced');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(150);
      const cancelled = await storedNotes(p);
      await p.click('[data-testid="banner-other-tab"] [data-banner-action="1"]');
      await p.click('[data-testid="confirm-ok"]');
      await p.waitForTimeout(200);
      const mine = await storedNotes(p);
      const after = await p.evaluate(() => ({ conflict: SD.store.conflict, banner: !!document.querySelector('[data-testid="banner-other-tab"]'), saved: (() => { SD.store.update((d) => { d.notes.later = 'and later'; }); return SD.store.save(); })() }));
      check('"Keep this tab’s version" asks for a confirmation, then writes this tab’s data and saving resumes', asked && cancelled[k] === 'Written elsewhere' && !cancelled.mine && mine.mine === 'Written here' && !mine[k] && !after.conflict && !after.banner && after.saved, JSON.stringify({ asked, cancelled: Object.keys(cancelled), mine: Object.keys(mine), after }));
      await p.close();
    }
    check('without a storage event, the store still refuses to write over another tab’s change (debounced save, visibilitychange, pagehide) and opens the banner', Object.values(modes).every((m) => m.kept && m.conflict && m.banner), JSON.stringify(modes));
    await ctx.close();
  }

  // ------------------------------------------------------------------ blocked storage
  {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    await ctx.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
    });
    const page = await openPage(ctx);
    check('blocked storage shows the banner', await page.isVisible('[data-testid="banner-storage-blocked"]'));
    await page.click('[data-testid="w-submit"]');
    await page.waitForTimeout(150);
    await go(page, '#/plan');
    check('the app still works in memory (welcome → today → plan)', await page.isVisible('[data-testid="plan-head"]') && (await page.evaluate(() => SD.store.blocked && SD.store.data.profile.onboarded)));
    check('no console errors with blocked storage', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ layout, keyboard, revision, print, axe
  {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await openPage(ctx);
    await onboard(page);
    const wide = [];
    for (const vp of [DESKTOP, PHONE, { width: 320, height: 640 }, { width: 768, height: 1024 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(vp);
      for (const r of CORE) { await go(page, `#/${r}`); if (!(await noHScroll(page))) wide.push(`${r}@${vp.width}`); }
    }
    check('no page-level horizontal scroll at 320, 390, 768, 1440 and 1920 px', wide.length === 0, wide.join(', '));
    await page.setViewportSize(PHONE);
    await go(page, '#/today');
    check('phone: bottom tab bar visible, sidebar hidden', await page.isVisible('#tabbar') && !(await page.isVisible('#sidebar')));
    await page.click('[data-act="open-more"]');
    await page.waitForSelector('[data-testid="more-sheet"]');
    await page.click('[data-testid="more-sheet"] a[href="#/settings"]');
    await page.waitForTimeout(150);
    check('phone: the More sheet opens other screens', page.url().endsWith('#/settings'));
    await page.setViewportSize({ width: 900, height: 900 });
    await page.click('#topbar [data-act="open-sidebar"]');
    check('tablet: the sidebar opens as a drawer', await page.isVisible('#sidebar .sb-nav'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check('tablet: Escape closes the drawer', !(await page.evaluate(() => document.body.classList.contains('sb-open'))));
    // Keyboard only
    await page.setViewportSize(DESKTOP);
    await go(page, '#/today');
    await page.evaluate(() => SD.store.flush());
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(300); // the skip link slides in
    const skip = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { cls: a.className, top: r.top }; });
    check('the first Tab reaches a visible skip link', skip.cls === 'skip-link' && skip.top >= 0, JSON.stringify(skip));
    await page.keyboard.press('Enter');
    check('the skip link moves focus to <main> and keeps the route', (await page.evaluate(() => document.activeElement.id)) === 'main' && page.url().endsWith('#/today'));
    // Tab from the start into the sidebar navigation and open Plan.
    await page.evaluate(() => document.querySelector('.sb-search').focus());
    let reached = false;
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement.getAttribute('href') === '#/plan')) { reached = true; break; }
    }
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}`; });
    check('keyboard focus is visible on navigation links', reached && /solid 2px/.test(ring), ring);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    check('Enter on a link navigates and focuses the page heading', page.url().endsWith('#/plan') && (await page.evaluate(() => document.activeElement.id)) === 'page-title');
    await page.keyboard.press('/');
    await page.waitForSelector('[data-testid="search-dialog"]');
    await page.keyboard.type('load balancers');
    await page.waitForTimeout(150);
    const first = await page.textContent('#sr-0');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    check('"/" opens search; typing and Enter open the first result', /Load balancers/i.test(first) && !page.url().endsWith('#/plan'), `${first.trim().slice(0, 60)} → ${page.url().split('#')[1]}`);
    await page.keyboard.press('Control+k');
    await page.waitForSelector('[data-testid="search-dialog"]');
    await page.keyboard.press('Escape');
    check('Ctrl + K opens search and Escape closes it', !(await page.isVisible('[data-testid="search-dialog"]')));
    // A quiz with the keyboard only (gallery question 1).
    await go(page, '#/dev/ui');
    await page.focus('.g-quiz .quiz-item:first-child input[type="radio"]');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await page.focus('.g-quiz .quiz-item:first-child [data-testid="q-commit"]');
    await page.keyboard.press('Enter');
    check('a question can be answered and committed with the keyboard', await page.isVisible('.g-quiz .quiz-item:first-child .q-verdict'));
    check('a list of questions shows its summary only after every question is committed', !(await page.isVisible('.g-quiz [data-testid="quiz-summary"]')));
    // Revision mode
    await go(page, '#/dev/ui');
    await page.click('#sidebar [data-testid="revision-toggle"]');
    const rev = await page.evaluate(() => ({ on: document.body.classList.contains('revision'), hide: getComputedStyle(document.querySelector('#g-prose .rev-hide')).display, only: getComputedStyle(document.querySelector('#g-prose .rev-only')).display }));
    check('revision mode hides .rev-hide and shows .rev-only', rev.on && rev.hide === 'none' && rev.only !== 'none', JSON.stringify(rev));
    await page.click('#sidebar [data-testid="revision-toggle"]');
    // Print
    await go(page, '#/plan');
    await page.emulateMedia({ media: 'print' });
    const print = await page.evaluate(() => ({ side: getComputedStyle(document.getElementById('sidebar')).display, btn: getComputedStyle(document.querySelector('.page-actions')).display }));
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const opened = await page.evaluate(() => document.querySelectorAll('details:not([open])').length);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.emulateMedia({ media: 'screen' });
    check('print: navigation hidden, collapsed sections opened', print.side === 'none' && print.btn === 'none' && opened === 0, JSON.stringify(print));
    // axe-core in both themes
    const serious = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => { SD.store.update((d) => { d.settings.theme = t; }); SD.layout.applySettings(); }, theme);
      for (const r of ['welcome', ...CORE]) {
        await go(page, `#/${r}`);
        await page.waitForTimeout(100);
        // Toasts fade in and out; a half-transparent one would be measured mid-animation.
        await page.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
        await page.evaluate(AXE);
        const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`));
        for (const x of v) serious.push(`${theme} #/${r}: ${x}`);
      }
    }
    check('axe-core: no serious or critical issues on core screens, light and dark', serious.length === 0, serious.slice(0, 6).join('\n    '));
    check('no console errors in layout, keyboard and print checks', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ screenshots for visual review
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const theme of ['light', 'dark']) {
      for (const [label, vp] of [['desktop', DESKTOP], ['phone', PHONE]]) {
        const ctx = await browser.newContext({ viewport: vp });
        const page = await openPage(ctx);
        await onboard(page, theme);
        for (const r of ['today', 'plan', 'progress', 'settings', 'dev/ui', 'session/s01']) {
          await go(page, `#/${r}`);
          await page.waitForTimeout(250);
          await page.screenshot({ path: path.join(SHOTS, `${r.replace('/', '-')}-${label}-${theme}.png`) });
        }
        await ctx.close();
      }
    }
    console.log(`Screenshots saved to ${SHOTS}`);
  }
} catch (e) {
  check('smoke test ran to the end', false, e.stack || e.message);
} finally {
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);

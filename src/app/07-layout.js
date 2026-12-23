/* Layout (B2): top bar, left sidebar (modules, lessons, progress), "On this page" rail,
 * bottom tab bar with a More sheet, storage notices and the running-timer pill.
 *   >= 1024 px  sidebar always visible; the "On this page" rail shows from 1200 px when a screen sets one
 *   641-1023 px sidebar collapses into a drawer opened from the menu button
 *   <= 640 px   top bar and bottom tab bar (Today, Learn, Practice, Progress, More)
 * App.ui.mountLayout(root) builds it once and sets App.layout.main. Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const ui = App.ui;
  const icon = ui.icon;
  const L = (App.layout = App.layout || { main: null });

  // Primary destinations. tab = the bottom-tab group a section belongs to on phones.
  const NAV = [
    { id: 'today', label: 'Today', href: '#/today', icon: 'today' },
    { id: 'plan', label: 'Plan', href: '#/plan', icon: 'plan', more: 'Sessions, calendar and finish date' },
    { id: 'learn', label: 'Learn', href: '#/learn', icon: 'learn' },
    { id: 'practice', label: 'Practice', href: '#/practice', icon: 'practice' },
    { id: 'projects', label: 'Projects', href: '#/projects', icon: 'projects', more: 'Portfolio projects and rubrics' },
    { id: 'interview', label: 'Interview', href: '#/interview', icon: 'interview', more: 'Question bank, mocks and STAR stories' },
    { id: 'reference', label: 'Reference', href: '#/reference', icon: 'reference', more: 'Cheat sheets, glossary and commands' },
    { id: 'progress', label: 'Progress', href: '#/progress', icon: 'progress' },
    { id: 'notes', label: 'Notes', href: '#/notes', icon: 'notes', more: 'All your lesson notes' },
    { id: 'settings', label: 'Settings', href: '#/settings', icon: 'settings', more: 'Profile, pace, theme, backup' },
  ];
  const TABS = ['today', 'learn', 'practice', 'progress'];
  const MORE = ['plan', 'projects', 'interview', 'reference', 'notes', 'settings'];
  ui.NAV = NAV;

  const mqWide = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : { matches: true };
  const mqPhone = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };
  const onMq = (mq, fn) => { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); };
  ui.isPhone = () => !!mqPhone.matches;
  ui.isWide = () => !!mqWide.matches;

  // ------------------------------------------------------------------ live announcer
  let announcer = null;
  /** Say something to screen-reader users without showing it (polite). */
  ui.announce = function announce(text) {
    if (!announcer || !announcer.isConnected) { announcer = h('div.visually-hidden', { role: 'status', 'aria-live': 'polite' }); document.body.appendChild(announcer); }
    announcer.textContent = '';
    setTimeout(() => { announcer.textContent = String(text || ''); }, 30);
  };

  // ------------------------------------------------------------------ top bar
  const logo = () => {
    const t = document.createElement('template');
    t.innerHTML = '<svg class="brand-logo" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="var(--accent)"/><rect x="6" y="17" width="9" height="8" rx="1.6" fill="var(--on-accent)"/><rect x="17" y="17" width="9" height="8" rx="1.6" fill="var(--on-accent)" opacity=".65"/><rect x="11.5" y="7.5" width="9" height="8" rx="1.6" fill="var(--on-accent)"/></svg>';
    return t.content.firstChild;
  };
  function buildTopbar() {
    const menuBtn = h('button.icon-btn.menu-btn', { type: 'button', 'aria-label': 'Course menu', 'aria-expanded': 'false', 'aria-controls': 'sidebar', onclick: () => (document.documentElement.classList.contains('drawer-open') ? closeDrawer(true) : openDrawer()) }, icon('menu'));
    const short = (App.C && App.C.meta && App.C.meta.short) || 'Docker & Kubernetes';
    const brand = h('a.brand', { href: '#/today' }, logo(), h('span.brand-text', h('span.brand-name', short), h('span.brand-sub', 'From containers to production')), h('span.brand-sr', short));
    const searchBtn = h('button.search-btn', { type: 'button', 'aria-label': 'Search the course', 'aria-keyshortcuts': '/ Control+K Meta+K', onclick: () => App.search && App.search.open() },
      icon('search', 18), h('span.search-label', 'Search'), h('kbd.search-kbd', { 'aria-hidden': 'true' }, '/'));
    const timerPill = h('button.timer-pill', { type: 'button', hidden: true, onclick: () => {
      const s = App.timer.state();
      if (s.route && s.route !== location.hash) { App.go(s.route); return; }
      const t = App.$('.timer', L.main);
      if (t) { t.scrollIntoView({ block: 'center', behavior: App.prefersReducedMotion() ? 'auto' : 'smooth' }); ui.focus(App.$('button:not([hidden])', t) || t); }
    } });
    const revBtn = h('button.icon-btn.rev-btn', { type: 'button', 'aria-pressed': 'false', title: 'Revision mode: only interview answers, traps, key tables, quick recalls and cheat sheets', onclick: () => {
      const on = App.prefs.toggleRevision();
      ui.toast(on ? 'Revision mode on: long explanations are hidden.' : 'Revision mode off: full lessons are back.', { kind: 'info', timeout: 3500 });
    } }, icon('bolt'), h('span.rev-label', 'Revision'));
    const themeBtn = h('button.icon-btn.theme-btn', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Dark theme', onclick: () => App.prefs.toggleTheme() }, icon('moon'));
    L.menuBtn = menuBtn; L.revBtn = revBtn; L.themeBtn = themeBtn; L.timerPill = timerPill; L.searchBtn = searchBtn;
    return h('header.topbar', h('div.topbar-inner', menuBtn, brand, h('div.topbar-gap'), searchBtn, timerPill, revBtn, themeBtn));
  }
  function syncTopbar() {
    if (!L.revBtn) return;
    const rev = App.isRevision();
    L.revBtn.setAttribute('aria-pressed', String(rev));
    const dark = App.prefs.resolvedTheme() === 'dark';
    L.themeBtn.setAttribute('aria-pressed', String(dark));
    L.themeBtn.replaceChildren(icon(dark ? 'sun' : 'moon'));
    L.themeBtn.title = dark ? 'Switch to the light theme' : 'Switch to the dark theme';
  }

  // ------------------------------------------------------------------ sidebar
  const expanded = new Set();
  let currentModule = null;
  let currentHref = null;
  const lessonLabel = (lid) => {
    const l = App.C.lessons[lid];
    return l ? `${l.n} ${l.title}` : lid.replace(/^l/, '');
  };
  function buildSidebar() {
    const nav = h('nav.sidebar#sidebar', { 'aria-label': 'Course' });
    L.sideNav = h('ul.side-nav', NAV.map((n) => h('li', h('a.side-link', { href: n.href, dataset: { nav: n.id } }, icon(n.icon), h('span', n.label)))));
    L.sideProgress = h('section.side-progress', { 'aria-labelledby': 'side-progress-h' });
    L.sideModules = h('section.side-modules', { 'aria-labelledby': 'side-modules-h' });
    nav.appendChild(h('div.side-scroll', L.sideNav, L.sideProgress, L.sideModules, h('p.side-foot.muted', 'Offline. Your progress stays on this device.')));
    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#/"]');
      if (a && document.documentElement.classList.contains('drawer-open')) closeDrawer(false);
    });
    return nav;
  }
  function renderSideProgress() {
    if (!L.sideProgress || !App.progress) return;
    const o = App.progress.overall();
    const next = App.plan && App.plan.next();
    L.sideProgress.replaceChildren(
      h('h2.side-h#side-progress-h', 'Your progress'),
      ui.bar(o.pct, 'Lessons complete', { valueText: `${o.lessonsDone} of ${o.lessonsTotal} lessons` }),
      h('p.side-stat.tnum', `${o.lessonsDone} of ${o.lessonsTotal} lessons · ${o.pct}%`),
      next ? h('p.side-next', h('span.muted', 'Up next: '), h('a', { href: `#/session/${next.id}` }, next.title || `Session ${next.n}`)) : h('p.side-next', 'Every session is finished.'));
  }
  function renderSideModules() {
    if (!L.sideModules || !App.C) return;
    const focusHref = document.activeElement && L.sideModules.contains(document.activeElement) ? (document.activeElement.getAttribute('href') || document.activeElement.id) : null;
    const st = App.store.state;
    const blocks = [h('h2.side-h#side-modules-h', 'Modules')];
    for (const p of App.C.phases) {
      const mods = App.C.modules.filter((m) => m.phase === p.id);
      blocks.push(h('p.side-phase', `Phase ${p.n} · ${p.title}`));
      blocks.push(h('ul.side-mods', mods.map((m) => {
        const s = App.progress.moduleStats(m.id);
        const open = expanded.has(m.id);
        const listId = 'side-l-' + m.id;
        const items = m.lessons.map((lid) => {
          const done = !!(st.lessons[lid] && st.lessons[lid].done);
          return h('li', h('a.side-lesson', { href: `#/learn/${m.id}/${lid}`, class: done ? 'is-done' : null },
            h('span.side-check', { 'aria-hidden': 'true' }, done ? icon('check', 14) : null),
            h('span.side-lesson-t', lessonLabel(lid)), done ? h('span.visually-hidden', ' (completed)') : null));
        });
        for (const lab of m.labs) {
          const L2 = App.C.labs[lab];
          const ok = !!(st.labs[lab] && st.labs[lab].verified);
          items.push(h('li', h('a.side-lesson.side-lab', { href: `#/learn/${m.id}/${lab}`, class: ok ? 'is-done' : null },
            h('span.side-check', { 'aria-hidden': 'true' }, ok ? icon('check', 14) : icon('lab', 14)),
            h('span.side-lesson-t', L2 ? `Lab: ${L2.title}` : 'Lab'), ok ? h('span.visually-hidden', ' (verified)') : null)));
        }
        return h('li.side-mod', { dataset: { mod: m.id }, class: s.complete ? 'is-complete' : null },
          h('div.side-mod-row',
            h('a.side-mod-link', { href: `#/learn/${m.id}` },
              h('span.side-mod-n.tnum', { 'aria-hidden': 'true' }, String(m.n)),
              h('span.side-mod-t', h('span.visually-hidden', `Module ${m.n}: `), m.title),
              h('span.side-mod-count.tnum', { 'aria-hidden': 'true' }, `${s.lessonsDone}/${s.lessonsTotal}`),
              h('span.visually-hidden', `, ${s.lessonsDone} of ${s.lessonsTotal} lessons complete`)),
            h('button.side-toggle', { type: 'button', 'aria-expanded': String(open), 'aria-controls': listId, 'aria-label': `Lessons in module ${m.n}`, onclick: (e) => toggleModule(m.id, e.currentTarget) }, icon('chevronDown', 16))),
          h('ul.side-lessons', { id: listId, hidden: !open }, items));
      })));
    }
    L.sideModules.replaceChildren(...blocks);
    markSidebar();
    if (focusHref) {
      const el = App.$(`[href="${CSS.escape(focusHref)}"]`, L.sideModules) || document.getElementById(focusHref);
      if (el) ui.focus(el);
    }
  }
  function toggleModule(mid, btn) {
    const open = !expanded.has(mid);
    if (open) expanded.add(mid); else expanded.delete(mid);
    btn.setAttribute('aria-expanded', String(open));
    const list = document.getElementById('side-l-' + mid);
    if (list) list.hidden = !open;
  }
  function markSidebar() {
    if (!L.sideModules) return;
    for (const a of App.$$('a[aria-current]', L.sideModules)) a.removeAttribute('aria-current');
    for (const li of App.$$('.side-mod.is-current', L.sideModules)) li.classList.remove('is-current');
    if (!currentHref) return;
    const exact = App.$$('a[href]', L.sideModules).find((a) => a.getAttribute('href') === currentHref);
    if (exact) exact.setAttribute('aria-current', 'page');
    if (currentModule) {
      const li = App.$(`.side-mod[data-mod="${currentModule}"]`, L.sidebar);
      if (li) li.classList.add('is-current');
    }
  }
  ui.refreshSidebar = () => { renderSideProgress(); renderSideModules(); };

  // ------------------------------------------------------------------ drawer (641-1023 px)
  function openDrawer() {
    if (mqWide.matches || mqPhone.matches) return;
    document.documentElement.classList.add('drawer-open');
    L.menuBtn.setAttribute('aria-expanded', 'true');
    L.scrim.hidden = false;
    for (const el of [L.content, L.toc, L.tabbar]) if (el) el.inert = true;
    const cur = App.$('a[aria-current="page"]', L.sidebar) || App.$('a', L.sidebar);
    setTimeout(() => ui.focus(cur), 30);
  }
  function closeDrawer(returnFocus) {
    if (!document.documentElement.classList.contains('drawer-open')) return;
    document.documentElement.classList.remove('drawer-open');
    L.menuBtn.setAttribute('aria-expanded', 'false');
    L.scrim.hidden = true;
    for (const el of [L.content, L.toc, L.tabbar]) if (el) el.inert = false;
    if (returnFocus) ui.focus(L.menuBtn);
  }
  ui.openDrawer = openDrawer;
  ui.closeDrawer = closeDrawer;

  // ------------------------------------------------------------------ bottom tab bar and More sheet (<= 640 px)
  function buildTabbar() {
    const items = TABS.map((id) => {
      const n = NAV.find((x) => x.id === id);
      return h('a.tab-item', { href: n.href, dataset: { tab: id } }, icon(n.icon, 22), h('span', n.label));
    });
    const moreBtn = h('button.tab-item', { type: 'button', dataset: { tab: 'more' }, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: openMore }, icon('more', 22), h('span', 'More'));
    L.moreBtn = moreBtn;
    return h('nav.tabbar', { 'aria-label': 'Main' }, h('div.tabbar-inner', items, moreBtn));
  }
  let moreSheet = null;
  function openMore() {
    if (moreSheet) return;
    const list = h('ul.more-list', MORE.map((id) => {
      const n = NAV.find((x) => x.id === id);
      const a = h('a.more-link', { href: n.href, dataset: { nav: id } }, h('span.more-icon', icon(n.icon, 22)), h('span.more-text', h('span.more-label', n.label), h('span.more-desc', n.more || '')), icon('chevron', 18));
      if (currentSection() === id) a.setAttribute('aria-current', 'page');
      a.addEventListener('click', () => { if (moreSheet) moreSheet.close('nav', { restoreFocus: a.getAttribute('href') === location.hash }); });
      return h('li', a);
    }));
    L.moreBtn.setAttribute('aria-expanded', 'true');
    moreSheet = ui.modal({
      className: 'dialog-sheet', labelledby: 'more-title',
      content: h('div.dialog-inner', h('div.dialog-head', h('h2.dialog-title#more-title', 'More'), h('button.icon-btn.dialog-close', { type: 'button', 'aria-label': 'Close', onclick: () => moreSheet && moreSheet.close(null) }, icon('close'))), h('nav', { 'aria-label': 'More sections' }, list)),
      initialFocus: (dlg) => App.$('a[aria-current]', dlg) || App.$('a', dlg),
      onClose: (v) => { moreSheet = null; L.moreBtn.setAttribute('aria-expanded', 'false'); if (v === 'nav') { /* the router moves focus */ } },
    });
  }
  ui.openMore = openMore;

  // ------------------------------------------------------------------ "On this page" rail
  let tocObserver = null;
  /** setToc([{id, text, level?}] | null): shows the "On this page" list (wide screens only). */
  ui.setToc = function setToc(headings) {
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    const rail = L.toc;
    if (!rail) return;
    const list = (headings || []).filter((x) => x && x.id && x.text);
    document.documentElement.classList.toggle('has-toc', list.length > 0);
    if (!list.length) { rail.hidden = true; rail.replaceChildren(); return; }
    const links = list.map((x) => h('a.toc-link', { href: location.hash || '#/today', dataset: { target: x.id }, class: x.level === 3 ? 'toc-sub' : null, onclick: (e) => {
      e.preventDefault();
      const t = document.getElementById(x.id);
      if (!t) return;
      t.scrollIntoView({ behavior: App.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      ui.focus(t);
      setActiveToc(x.id);
    } }, x.text));
    rail.replaceChildren(h('div.toc-inner', h('h2.toc-title#toc-title', 'On this page'), h('ul.toc-list', links.map((a) => h('li', a)))));
    rail.hidden = false;
    if ('IntersectionObserver' in window) {
      const seen = new Map();
      tocObserver = new IntersectionObserver((entries) => {
        for (const en of entries) seen.set(en.target.id, en.isIntersecting);
        const firstVisible = list.find((x) => seen.get(x.id));
        if (firstVisible) setActiveToc(firstVisible.id);
      }, { rootMargin: '-72px 0px -55% 0px' });
      requestAnimationFrame(() => { for (const x of list) { const t = document.getElementById(x.id); if (t && tocObserver) tocObserver.observe(t); } });
    }
  };
  function setActiveToc(id) {
    for (const a of App.$$('.toc-link', L.toc)) { if (a.dataset.target === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  }

  // ------------------------------------------------------------------ storage notices (B6)
  function notice(kind, text, actions) {
    return h('div.notice.notice-' + kind, h('span.notice-icon', icon(kind === 'bad' ? 'alert' : kind === 'warn' ? 'warn' : 'info', 20)), h('div.notice-body', h('p', text), actions && actions.length ? h('div.row', actions) : null));
  }
  function exportBtn(label) { return h('button.btn.btn-sm', { type: 'button', onclick: () => { const n = App.store.downloadBackup(); ui.toast(`Saved ${n} to your downloads.`, { kind: 'ok' }); } }, icon('download', 16), label || 'Export progress'); }
  let corruptDismissed = false;
  function renderNotices() {
    const box = L.notices;
    if (!box) return;
    const S = App.store;
    const items = [];
    if (S.newerSchema) items.push(notice('warn', 'Your progress was saved by a newer version of this course. This older file shows it but will not overwrite it. Open the newer course file to keep learning.', []));
    if (!S.available) items.push(notice('warn', 'This browser is blocking storage for this file, so your progress is kept only while this tab stays open. Export your progress before you close the tab, and import it next time.', [exportBtn()]));
    else if (S.saveError === 'quota') items.push(notice('bad', 'Browser storage is full, so your latest progress is not being saved. Export your progress now so nothing is lost.', [exportBtn()]));
    if (S.corruptRaw != null && !corruptDismissed) {
      items.push(notice('warn', 'The saved progress could not be read, so the course started fresh. A copy of the unreadable data was kept; download it if you want to inspect or repair it.', [
        h('button.btn.btn-sm', { type: 'button', onclick: () => S.downloadCorrupt() }, icon('download', 16), 'Download the copy'),
        h('button.btn.btn-sm.btn-ghost', { type: 'button', onclick: () => { corruptDismissed = true; S.discardCorrupt(); renderNotices(); } }, 'Dismiss')]));
    }
    box.replaceChildren(...items);
    box.hidden = !items.length;
  }
  ui.renderNotices = renderNotices;

  // ------------------------------------------------------------------ timer pill
  function syncTimerPill() {
    const pill = L.timerPill;
    if (!pill) return true;
    const s = App.timer.state();
    if (s.phase === 'idle') { pill.hidden = true; return true; }
    pill.hidden = false;
    const label = s.phase === 'break' ? 'Break' : s.running ? 'Focus' : 'Paused';
    const t = App.timer.fmt(s.remainingMs);
    pill.replaceChildren(icon('timer', 16), h('span.tnum', `${label} ${t}`));
    pill.dataset.phase = s.phase;
    pill.setAttribute('aria-label', `${label}: ${Math.ceil(s.remainingMs / 60000)} minutes left. Open the timer.`);
    return true;
  }

  // ------------------------------------------------------------------ active state (called by the router)
  let section = 'today';
  const currentSection = () => section;
  /** setActive({path, tab}) highlights the tab, sidebar link and module for the current route. */
  ui.setActive = function setActive({ path, tab }) {
    const parts = String(path || '').split('/');
    section = parts[1] || 'today';
    if (section === 'session' || section === 'welcome') section = 'today';
    for (const a of App.$$('[data-nav]', L.sideNav)) { if (a.dataset.nav === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    for (const t of App.$$('.tab-item', L.tabbar)) {
      const on = t.dataset.tab === tab;
      t.classList.toggle('is-active', on);
      if (t.tagName === 'A') { if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); }
    }
    const mid = parts[1] === 'learn' && /^m\d+$/.test(parts[2] || '') ? parts[2] : null;
    currentModule = mid;
    currentHref = mid ? '#' + parts.slice(0, parts[3] ? 4 : 3).join('/') : null;
    if (mid && !expanded.has(mid)) { expanded.add(mid); renderSideModules(); } else markSidebar();
    closeDrawer(false);
  };

  // ------------------------------------------------------------------ mount
  ui.mountLayout = function mountLayout(root) {
    root.replaceChildren();
    root.classList.add('app-shell');
    const topbar = buildTopbar();
    const sidebar = buildSidebar();
    const notices = h('div.notices#notices', { role: 'region', 'aria-label': 'Storage notices', hidden: true });
    const main = h('main#main.main', { tabindex: '-1' });
    const content = h('div.content', notices, main);
    const toc = h('aside.toc-rail', { 'aria-labelledby': 'toc-title', hidden: true });
    const scrim = h('div.scrim', { hidden: true, onclick: () => closeDrawer(true) });
    const tabbar = buildTabbar();
    root.append(topbar, h('div.shell', sidebar, content, toc), scrim, tabbar);
    Object.assign(L, { root, topbar, sidebar, content, notices, main, toc, scrim, tabbar });
    // Start with the plan's current module open in the sidebar.
    const cm = App.plan && App.plan.currentModule && App.plan.currentModule();
    if (cm) expanded.add(cm.id);
    renderSideProgress();
    renderSideModules();
    renderNotices();
    syncTopbar();
    App.timer.subscribe(syncTimerPill);
    syncTimerPill();

    // The skip link targets #main; handle it here so the hash router is not involved.
    const skip = App.$('.skip-link');
    if (skip) skip.addEventListener('click', (e) => { e.preventDefault(); ui.focus(App.$('h1', main) || main); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.documentElement.classList.contains('drawer-open')) { e.preventDefault(); closeDrawer(true); }
    });
    onMq(mqWide, () => closeDrawer(false));
    onMq(mqPhone, () => closeDrawer(false));
    return L;
  };

  // ------------------------------------------------------------------ keep the chrome in sync with state
  let sideQueued = false;
  function queueSidebar() {
    if (sideQueued) return;
    sideQueued = true;
    requestAnimationFrame(() => { sideQueued = false; ui.refreshSidebar(); });
  }
  App.on('change', (what) => {
    if (!L.main) return;
    if (['visit', 'route', 'scroll', 'settings', 'log'].includes(what)) { if (what === 'settings') syncTopbar(); return; }
    queueSidebar();
    if (['import', 'undo', 'reset', 'sync'].includes(what)) { syncTopbar(); renderNotices(); }
  });
  App.on('theme', syncTopbar);
  App.on('revision', syncTopbar);
  App.on('storage-error', (e) => {
    renderNotices();
    if (e && e.recovered) ui.toast('Progress is being saved again.', { kind: 'ok' });
  });

  // Print (B7): expand collapsed sections while printing, then put them back.
  window.addEventListener('beforeprint', () => { for (const d of App.$$('details:not([open])')) { d.setAttribute('open', ''); d.dataset.printOpened = '1'; } });
  window.addEventListener('afterprint', () => { for (const d of App.$$('details[data-print-opened]')) { d.removeAttribute('open'); delete d.dataset.printOpened; } });
})();

/* App shell: navigation, routing, preferences, printing and start-up. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store, V = AOB.views;
  const app = (AOB.app = {});

  const NAV = [
    { id: 'today', label: 'Today', icon: 'today' },
    { id: 'journey', label: 'My Journey', icon: 'journey' },
    { id: 'desires', label: 'My Desires', icon: 'desires' },
    { id: 'practices', label: 'Daily Practices', icon: 'practices' },
    { id: 'self', label: 'Self-Concept', icon: 'self' },
    { id: 'meditation', label: 'Meditation', icon: 'meditation' },
    { id: 'journal', label: 'Journal', icon: 'journal' },
    { id: 'progress', label: 'Progress', icon: 'progress' },
    { id: 'library', label: 'Knowledge Library', icon: 'library' },
    { id: 'help', label: 'Help Me Now', icon: 'help' },
    { id: 'sources', label: 'Research & Sources', icon: 'sources' },
    { id: 'settings', label: 'Settings', icon: 'settings' }
  ];
  const TABS = ['today', 'journey', 'meditation', 'journal'];
  const VIEWS = {
    today: () => V.today(), day: (p) => V.day(p), journey: () => V.journey(), desires: (p) => V.desires(p), practices: (p) => V.practices(p), self: (p) => V.self(p),
    meditation: (p) => V.meditation(p), journal: (p) => V.journal(p), progress: (p) => V.progress(p), library: (p) => V.library(p), help: (p) => V.help(p),
    sources: (p) => V.sources(p), settings: (p) => V.settings(p),
    print: (p) => (p[0] === 'journal' ? V.printJournal() : V.printProgramme())
  };
  const TITLES = { day: 'Day', print: 'Print' };

  app.route = function () {
    let raw = (location.hash || '#/today').replace(/^#\/?/, '');
    let anchor = '';
    const ai = raw.indexOf('#'); if (ai >= 0) { anchor = raw.slice(ai + 1); raw = raw.slice(0, ai); }
    let query = {};
    const qi = raw.indexOf('?'); if (qi >= 0) { raw.slice(qi + 1).split('&').forEach((kv) => { const [k, v] = kv.split('='); if (k) query[decodeURIComponent(k)] = decodeURIComponent(v || ''); }); raw = raw.slice(0, qi); }
    const parts = raw.split('/').filter(Boolean).map((x) => decodeURIComponent(x));
    const view = VIEWS[parts[0]] ? parts[0] : 'today';
    return { view, params: parts.slice(1), anchor, query };
  };

  /* ----- Shell ----- */
  function buildShell() {
    const root = U.$('#app');
    U.clear(root);
    const header = h('header', { class: 'header' },
      h('a', { class: 'brand', href: '#/today', 'aria-label': D.meta.appName + ', go to Today' }, UI.brandMark(), h('span', { style: { minWidth: 0 } }, h('span', { class: 'brand-name', style: { display: 'block' } }, D.meta.appName), h('span', { class: 'brand-day', id: 'brand-day' }, ''))),
      h('span', { class: 'spacer' }),
      h('a', { class: 'help-btn', href: '#/help' }, UI.icon('help'), h('span', null, 'Help now')),
      h('a', { class: 'icon-btn settings-link', href: '#/settings', 'aria-label': 'Settings' }, UI.icon('settings')));
    const sidebar = h('nav', { class: 'sidebar', 'aria-label': 'Main' }, NAV.map((n, i) => [i === 9 ? h('div', { class: 'nav-sep', role: 'separator' }) : null, h('a', { class: 'nav-link', href: '#/' + n.id, 'data-nav': n.id }, UI.icon(n.icon), n.label)]), h('div', { class: 'nav-foot' }, 'Private · offline · no account'));
    const main = h('main', { class: 'main', id: 'main', tabindex: '-1' });
    const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' }, TABS.map((id) => { const n = NAV.find((x) => x.id === id); return h('a', { class: 'tab', href: '#/' + id, 'data-nav': id }, UI.icon(n.icon), n.id === 'meditation' ? 'Meditate' : n.label.replace('My ', '')); }),
      h('button', { class: 'tab', type: 'button', 'aria-label': 'More sections', onclick: openMore }, UI.icon('more'), 'More'));
    root.append(h('a', { class: 'skip-link', href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, 'Skip to content'), header, sidebar, main, tabbar, h('div', { class: 'toast-wrap', id: 'toasts', 'aria-live': 'polite' }));
  }
  function openMore() {
    const m = UI.modal('All sections', h('nav', { class: 'sheet-nav', 'aria-label': 'All sections' }, NAV.map((n) => h('a', { href: '#/' + n.id, onclick: () => setTimeout(() => m.close(), 0) }, UI.icon(n.icon), n.label))));
  }
  app.updateHeader = function () {
    const el = U.$('#brand-day'); if (!el) return;
    const t = P.today();
    el.textContent = !S.state.onboarded ? 'Welcome' : t.day === 0 ? 'Starts ' + U.fmtShort(P.dateOf(1)) : t.day > D.meta.programDays ? 'Maintenance' : 'Day ' + t.day + ' of ' + D.meta.programDays + ' · ' + P.phaseOf(t.day).short;
  };
  function markNav(view) {
    const navId = view === 'day' ? 'journey' : view === 'print' ? 'journey' : view;
    U.$$('[data-nav]').forEach((a) => { if (a.dataset.nav === navId) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  /* ----- Rendering ----- */
  let lastRouteKey = '';
  app.render = function (opts) {
    const r = app.route();
    const key = location.hash || '#';
    const sameRoute = key === lastRouteKey && !(opts && opts.top);
    const y = window.scrollY;
    const main = U.$('#main');
    let content;
    try { content = VIEWS[r.view](r.params); }
    catch (e) {
      console.error(e);
      content = h('section', { class: 'card danger' }, h('h2', null, 'Something went wrong on this page'), h('p', null, 'Your data is safe. Try another section, or export a backup and reload.'), h('pre', { class: 'small', style: { whiteSpace: 'pre-wrap' } }, String(e && e.message || e)), h('div', { class: 'btn-row' }, UI.linkBtn('Go to Today', '#/today', 'primary'), h('button', { class: 'btn', onclick: () => app.exportBackup() }, 'Export backup')));
    }
    U.replace(main, content);
    markNav(r.view);
    app.updateHeader();
    const nav = NAV.find((n) => n.id === r.view);
    document.title = (nav ? nav.label : TITLES[r.view] || 'Today') + ' · ' + D.meta.appName;
    if (sameRoute) window.scrollTo(0, y);
    else {
      window.scrollTo(0, 0);
      if (lastRouteKey) { const h1 = U.$('h1', main); if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); } }
    }
    lastRouteKey = key;
    if (r.anchor) setTimeout(() => { const el = document.getElementById(r.anchor); if (el) { const d = U.$('details', el); if (d) d.open = true; el.scrollIntoView({ block: 'start' }); } }, 30);
  };

  /* ----- Preferences ----- */
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  app.applyPrefs = function () {
    const s = S.state.settings, root = document.documentElement;
    const dark = s.theme === 'dark' || (s.theme === 'auto' && mq && mq.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.setProperty('--scale', String(U.clamp(Number(s.scale) || 1, 0.85, 1.5)));
    if (s.motion === 'auto') delete root.dataset.motion; else root.dataset.motion = s.motion;
    if (s.contrast) root.dataset.contrast = 'high'; else delete root.dataset.contrast;
    const meta = U.$('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', dark ? '#0E1526' : '#FBF8F1');
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', () => app.applyPrefs());

  /* ----- Backup & print ----- */
  app.exportBackup = function () {
    U.download('art-of-becoming-backup-' + U.todayKey() + '.json', S.exportJSON(), 'application/json');
    S.markBackup();
    UI.toast('Backup downloaded. Keep it somewhere safe.');
  };
  let opened = [];
  window.addEventListener('beforeprint', () => { opened = U.$$('details:not([open])'); opened.forEach((d) => { d.open = true; }); });
  window.addEventListener('afterprint', () => { opened.forEach((d) => { d.open = false; }); opened = []; });
  app.print = function () { window.print(); };

  /* ----- Start ----- */
  function start() {
    S.load();
    app.applyPrefs();
    buildShell();
    S.on((evt) => { if (evt === 'storage-error') UI.toast('Saving failed. Please export a backup.'); });
    window.addEventListener('hashchange', () => app.render());
    app.render();
    let lastDay = U.todayKey();
    const checkDate = () => { const k = U.todayKey(); if (k !== lastDay) { lastDay = k; if (app.route().view === 'today') app.render(); else app.updateHeader(); } };
    setInterval(checkDate, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDate(); });
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* optional: only present in the hosted /docs copy */ });
    }
    AOB.ready = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

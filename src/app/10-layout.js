// App frame: sidebar (modules, lessons, progress), top bar, bottom tab bar on
// phones with a "More" sheet, an optional "On this page" list, theme, text
// size, motion and revision-mode switches.

const Layout = (() => {
  let els = {};
  const NAV = [
    ['today', 'Today', '#/today'],
    ['plan', 'Plan', '#/plan'],
    ['learn', 'Learn', '#/learn'],
    ['practice', 'Practice', '#/practice'],
    ['projects', 'Projects', '#/projects'],
    ['interview', 'Interview', '#/interview'],
    ['reference', 'Reference', '#/reference'],
    ['progress', 'Progress', '#/progress'],
    ['notes', 'Notes', '#/notes'],
    ['settings', 'Settings', '#/settings'],
  ];
  const TABS = [
    ['today', 'Today', '#/today'],
    ['learn', 'Learn', '#/learn'],
    ['practice', 'Practice', '#/practice'],
    ['progress', 'Progress', '#/progress'],
  ];

  function applySettings() {
    const s = Store.state.settings;
    const root = document.documentElement;
    const dark = s.theme === 'dark' || (s.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.size = s.textSize || 'M';
    root.dataset.motion = s.motion === 'reduce' ? 'reduce' : s.motion === 'full' ? 'full' : 'system';
    root.classList.toggle('revision', !!s.revision);
    if (els.revBtn) els.revBtn.setAttribute('aria-pressed', s.revision ? 'true' : 'false');
    if (els.themeBtn) {
      els.themeBtn.replaceChildren(UI.icon(dark ? 'sun' : 'moon'));
      els.themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    }
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => Store.state && Store.state.settings.theme === 'system' && applySettings());

  function navLink([key, label, href], cls = 'nav-link') {
    return h('a', { class: cls, href, 'data-nav': key }, UI.icon(key), h('span', { text: label }));
  }

  function sidebar() {
    const D = Data.get();
    const mods = h('div', { class: 'nav-modules' });
    for (const m of D.modules) {
      const prog = Plan.moduleProgress(m.id);
      const det = h('details', { class: 'nav-mod', 'data-mod': m.id }, h('summary', null, h('span', { class: 'mod-num', text: m.num }), h('span', { class: 'mod-title', html: U.inline(m.title) }), UI.ring(prog.pct, { size: 22, stroke: 3, label: `Module ${m.num} progress`, text: '' })));
      const ul = h('ul', { class: 'nav-lessons' });
      ul.append(h('li', null, h('a', { href: `#/learn/${m.id}` }, h('span', { class: 'tick' }), h('span', { text: 'Overview' }))));
      for (const s of Data.sessionsOf(m.id)) {
        const href = Data.routeFor(s);
        const done = Plan.isClosed(s.id);
        ul.append(h('li', null, h('a', { href, 'data-ref': s.ref }, h('span', { class: 'tick', 'aria-hidden': 'true', text: done ? '✓' : '' }), h('span', { html: (s.type === 'lesson' ? `${s.num} ` : s.type === 'lab' ? 'Lab: ' : '') + U.inline(s.title) }), done ? h('span', { class: 'sr-only', text: ' (done)' }) : null)));
      }
      det.append(ul);
      mods.append(det);
    }
    return h(
      'nav',
      { class: 'sidebar', id: 'sidebar', 'aria-label': 'Course navigation' },
      h('a', { class: 'brand', href: '#/today' }, UI.brandMark(), h('span', null, h('span', { class: 'brand-title', text: 'Spring Boot and Microservices' }), h('span', { class: 'brand-sub', text: 'Java Backend Engineering' }))),
      h('div', { class: 'nav-group' }, NAV.map((n) => navLink(n))),
      h('div', { class: 'nav-label', text: 'Modules' }),
      mods,
    );
  }

  function render() {
    const app = document.getElementById('app');
    app.removeAttribute('aria-busy');
    els.sidebar = sidebar();
    els.backdrop = h('div', { class: 'sheet-backdrop', on: { click: closeDrawers } });
    els.crumbs = h('div', { class: 'crumbs' });
    els.menuBtn = h('button', { type: 'button', class: 'icon-btn menu-btn', 'aria-label': 'Open navigation', 'aria-controls': 'sidebar', 'aria-expanded': 'false', on: { click: () => toggleDrawer() } }, UI.icon('menu'));
    els.revBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Revision mode', title: 'Revision mode: only interview answers, traps, tables and quick recall', 'aria-pressed': 'false', on: { click: () => { Store.set('settings.revision', !Store.state.settings.revision); applySettings(); Router.refresh(); UI.toast(Store.state.settings.revision ? 'Revision mode on: lessons show interview answers, traps, key tables and quick recall.' : 'Revision mode off.'); } } }, UI.icon('bolt'));
    els.themeBtn = h('button', { type: 'button', class: 'icon-btn', on: { click: () => { const dark = document.documentElement.dataset.theme === 'dark'; Store.set('settings.theme', dark ? 'light' : 'dark'); applySettings(); } } });
    const searchBtn = h('button', { type: 'button', class: 'search-btn', 'aria-label': 'Search (press / or Ctrl+K)', on: { click: () => Search.open() } }, UI.icon('search'), h('span', { class: 'search-label', text: 'Search' }), h('kbd', { text: '/' }));
    els.banner = h('div', { class: 'banner-slot' });
    els.topbar = h('header', { class: 'topbar' }, els.menuBtn, els.crumbs, h('div', { class: 'topbar-actions' }, searchBtn, els.revBtn, els.themeBtn));
    els.main = h('main', { id: 'main', tabindex: '-1' });
    els.toc = h('nav', { class: 'toc', 'aria-label': 'On this page' });
    els.wrap = h('div', { class: 'content-wrap' }, els.main, els.toc);
    els.moreSheet = h('div', { class: 'sheet', id: 'more-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'More', hidden: true }, h('div', { class: 'sheet-handle' }), NAV.filter((n) => !TABS.some((t) => t[0] === n[0])).map((n) => navLink(n)), h('button', { type: 'button', class: 'nav-link', style: 'width:100%;border:0;background:none;cursor:pointer', on: { click: () => { closeDrawers(); Search.open(); } } }, UI.icon('search'), h('span', { text: 'Search' })));
    els.tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' }, TABS.map(([k, l, href]) => h('a', { href, 'data-nav': k }, UI.icon(k), h('span', { text: l }))), h('button', { type: 'button', 'aria-controls': 'more-sheet', 'aria-expanded': 'false', 'data-nav': 'more', on: { click: openMore } }, UI.icon('more'), h('span', { text: 'More' })));
    els.frame = h('div', { class: 'frame' }, els.sidebar, h('div', { class: 'main-col' }, els.topbar, els.banner, els.wrap));
    app.replaceChildren(els.frame, els.tabbar, els.backdrop, els.moreSheet);
    applySettings();
    banners();
    els.sidebar.addEventListener('click', (e) => e.target.closest('a') && window.innerWidth < 1024 && closeDrawers());
    els.moreSheet.addEventListener('click', (e) => e.target.closest('a') && closeDrawers());
    document.addEventListener('keydown', (e) => e.key === 'Escape' && (els.sidebar.classList.contains('open') || els.moreSheet.classList.contains('open')) && closeDrawers());
    Store.on('change', ({ path }) => {
      if (['lessons', 'sessions', '*'].includes(path)) refreshNav();
    });
  }
  function toggleDrawer(open) {
    const o = open ?? !els.sidebar.classList.contains('open');
    els.sidebar.classList.toggle('open', o);
    els.backdrop.classList.toggle('open', o);
    els.menuBtn.setAttribute('aria-expanded', o ? 'true' : 'false');
    if (o) els.sidebar.querySelector('a')?.focus();
  }
  function openMore() {
    els.moreSheet.hidden = false;
    requestAnimationFrame(() => {
      els.moreSheet.classList.add('open');
      els.backdrop.classList.add('open');
    });
    els.tabbar.querySelector('[data-nav="more"]').setAttribute('aria-expanded', 'true');
    els.moreSheet.querySelector('a')?.focus();
  }
  function closeDrawers() {
    els.sidebar.classList.remove('open');
    els.moreSheet.classList.remove('open');
    els.backdrop.classList.remove('open');
    els.menuBtn.setAttribute('aria-expanded', 'false');
    els.tabbar.querySelector('[data-nav="more"]')?.setAttribute('aria-expanded', 'false');
    setTimeout(() => !els.moreSheet.classList.contains('open') && (els.moreSheet.hidden = true), 250);
  }
  const refreshNav = U.debounce(() => {
    const open = new Set(U.$$('details.nav-mod[open]', els.sidebar).map((d) => d.dataset.mod));
    const fresh = sidebar();
    for (const d of U.$$('details.nav-mod', fresh)) if (open.has(d.dataset.mod)) d.open = true;
    els.sidebar.replaceWith(fresh);
    els.sidebar = fresh;
    fresh.addEventListener('click', (e) => e.target.closest('a') && window.innerWidth < 1024 && closeDrawers());
    markCurrent(location.hash);
  }, 150);

  function markCurrent(hash) {
    const section = (hash.match(/^#\/(\w+)/) || [])[1] || 'today';
    for (const a of U.$$('[data-nav]', document)) {
      const k = a.dataset.nav;
      const on = k === section || (k === 'more' && !TABS.some((t) => t[0] === section));
      if (a.tagName === 'A') on && k === section ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      if (k === 'more') a.classList.toggle('is-more', on);
    }
    for (const a of U.$$('.nav-lessons a', els.sidebar)) (a.getAttribute('href') === hash ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    const m = (hash.match(/^#\/learn\/(m\d\d)/) || [])[1];
    for (const d of U.$$('details.nav-mod', els.sidebar)) {
      const cur = d.dataset.mod === m;
      d.classList.toggle('is-current', cur);
      if (cur) d.open = true;
    }
  }
  function setCrumbs(parts) {
    els.crumbs.replaceChildren(...parts.flatMap((p, i) => [i ? h('span', { 'aria-hidden': 'true', text: ' / ' }) : null, p.href ? h('a', { href: p.href, html: U.inline(p.label) }) : h('span', { html: U.inline(p.label) })]).filter(Boolean));
  }
  // "On this page": headings with ids inside main
  let tocObs = null;
  function setToc(items) {
    tocObs && tocObs.disconnect();
    if (!items || items.length < 3) {
      els.wrap.classList.remove('has-toc');
      els.toc.replaceChildren();
      return;
    }
    els.wrap.classList.add('has-toc');
    const links = items.map((it) => h('a', { href: `#${it.id}`, 'data-target': it.id, text: it.label, on: { click: (e) => { e.preventDefault(); document.getElementById(it.id)?.scrollIntoView({ behavior: U.reducedMotion() ? 'auto' : 'smooth', block: 'start' }); } } }));
    els.toc.replaceChildren(h('h2', { text: 'On this page' }), ...links);
    tocObs = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) links.forEach((a) => a.classList.toggle('active', a.dataset.target === en.target.id));
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    for (const it of items) {
      const el = document.getElementById(it.id);
      el && tocObs.observe(el);
    }
  }
  function banners() {
    const slot = els.banner;
    slot.replaceChildren();
    if (Store.blocked)
      slot.append(h('div', { class: 'banner', role: 'alert' }, h('div', null, h('strong', { text: 'Progress cannot be saved in this browser window. ' }), h('span', { text: 'Storage is blocked (a private window or a strict file:// setting). The course still works, but your progress lives only in memory: export it before you close this tab.' })), h('button', { type: 'button', class: 'btn btn-sm', text: 'Export progress', on: { click: () => U.download(`spring-boot-course-progress-${U.todayISO()}.json`, 'application/json', Store.exportText()) } })));
    if (Store.corruptRaw)
      slot.append(h('div', { class: 'banner', role: 'alert' }, h('div', null, h('strong', { text: 'Saved progress could not be read. ' }), h('span', { text: 'A fresh start was made. The unreadable data is kept so you can download it and recover it by hand.' })), h('button', { type: 'button', class: 'btn btn-sm', text: 'Download the raw copy', on: { click: () => U.download(`spring-boot-course-raw-${U.todayISO()}.txt`, 'text/plain', Store.corruptRaw) } }), h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Dismiss', on: { click: () => { Store.clearCorrupt(); banners(); } } })));
  }
  Store.on('blocked', () => banners());
  Store.on('quota', () => {
    UI.dialog({ title: 'Storage is full', body: h('p', { text: 'The browser refused to save your progress because its storage quota is full. Export your progress now, then clear old data for this file in the browser settings.' }), actions: [{ label: 'Later', value: false }, { label: 'Export progress', primary: true, value: true }] }).then((v) => v && U.download(`spring-boot-course-progress-${U.todayISO()}.json`, 'application/json', Store.exportText()));
  });
  Store.on('external', () => UI.toast('Progress was updated in another tab; this tab now shows the latest data.'));

  return { render, applySettings, markCurrent, setCrumbs, setToc, refreshNav, closeDrawers, banners, get main() { return els.main; } };
})();

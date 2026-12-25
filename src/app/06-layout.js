/* SD.layout: the responsive shell (sidebar ≥ 1024 px, drawer 641–1023 px, top bar + bottom tab bar ≤ 640 px),
   the "More" sheet, the optional "On this page" list (≥ 1280 px), theme / text size / motion / revision mode,
   storage banners and global keyboard shortcuts. The containers (#sidebar, #topbar, #tabbar, #otp, #banners,
   #main, #toasts, #sd-live) come from src/template.html. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw, $, $$ } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  const NAV = [
    { id: 'today', label: 'Today', icon: 'today', href: '#/today' },
    { id: 'plan', label: 'Plan', icon: 'plan', href: '#/plan' },
    { id: 'learn', label: 'Learn', icon: 'learn', href: '#/learn' },
    { id: 'practice', label: 'Practice', icon: 'practice', href: '#/practice' },
    { id: 'projects', label: 'Projects', icon: 'projects', href: '#/projects' },
    { id: 'interview', label: 'Interview', icon: 'interview', href: '#/interview' },
    { id: 'reference', label: 'Reference', icon: 'reference', href: '#/reference' },
    { id: 'progress', label: 'Progress', icon: 'progress', href: '#/progress' },
    { id: 'notes', label: 'Notes', icon: 'notes', href: '#/notes' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' },
  ];
  const TABS = ['today', 'learn', 'practice', 'progress'];
  // Route names that highlight another navigation item.
  const NAV_ALIAS = {
    session: 'today', lab: 'practice', quiz: 'practice', sim: 'practice', canvas: 'practice', review: 'learn',
    checkpoint: 'learn', glossary: 'reference', numbers: 'reference', commands: 'reference',
  };
  const mqDark = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : { matches: false, addEventListener() {} };
  const mqMotion = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {} };
  const mqDrawer = root.matchMedia ? root.matchMedia('(min-width: 641px) and (max-width: 1023.98px)') : { matches: false, addEventListener() {} };

  const BRAND = '<svg class="brand-mark" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">' +
    '<rect width="32" height="32" rx="8" fill="var(--accent)"/>' +
    '<path d="M8 0v32M16 0v32M24 0v32M0 8h32M0 16h32M0 24h32" stroke="var(--accent-fg)" stroke-opacity=".16" stroke-width="1"/>' +
    '<rect x="6.5" y="6.5" width="9" height="6.5" rx="1.8" fill="none" stroke="var(--accent-fg)" stroke-width="1.7"/>' +
    '<rect x="16.5" y="19" width="9" height="6.5" rx="1.8" fill="none" stroke="var(--accent-fg)" stroke-width="1.7"/>' +
    '<path d="M11 13v5a1.6 1.6 0 0 0 1.6 1.6h3.9" fill="none" stroke="var(--brand-line)" stroke-width="1.7" stroke-linecap="round"/></svg>';

  const layout = { NAV, TABS };
  let activeNav = null;
  let tocObserver = null;

  // ------------------------------------------------------------------ settings
  function applySettings() {
    const s = SD.store.data.settings;
    const el = document.documentElement;
    const dark = s.theme === 'dark' || (s.theme === 'system' && mqDark.matches);
    el.dataset.theme = dark ? 'dark' : 'light';
    el.dataset.themeChoice = s.theme;
    el.classList.remove('text-s', 'text-m', 'text-l');
    el.classList.add(`text-${s.textSize || 'm'}`);
    const reduce = s.motion === 'reduce' || (s.motion === 'system' && mqMotion.matches);
    el.dataset.motion = reduce ? 'reduce' : 'full';
    document.body.classList.toggle('revision', !!s.revision);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b1120' : '#ffffff');
    $$('[data-act="toggle-revision"]').forEach((b) => b.setAttribute('aria-pressed', s.revision ? 'true' : 'false'));
    $$('[data-theme-label]').forEach((b) => { b.textContent = THEME_LABEL[s.theme]; });
    $$('[data-act="cycle-theme"]').forEach((b) => {
      b.setAttribute('aria-label', `Theme: ${THEME_LABEL[s.theme]}. Change theme`);
      const ic = b.querySelector('.theme-icon');
      if (ic) ic.innerHTML = String(icon(s.theme === 'dark' ? 'moon' : s.theme === 'system' ? 'system' : 'sun', { size: 18 }));
    });
  }
  const THEME_LABEL = { light: 'Light', dark: 'Dark', system: 'System' };
  /** Settings applied before the store is open (avoids a flash of the wrong theme). */
  layout.applyEarly = function (s) {
    if (!s) return;
    const el = document.documentElement;
    const dark = s.theme === 'dark' || (s.theme === 'system' && mqDark.matches);
    el.dataset.theme = dark ? 'dark' : 'light';
    if (['s', 'm', 'l'].includes(s.textSize)) el.classList.add(`text-${s.textSize}`);
    el.dataset.motion = s.motion === 'reduce' || (s.motion !== 'full' && mqMotion.matches) ? 'reduce' : 'full';
  };
  layout.applySettings = applySettings;
  SD.ui.reducedMotion = () => document.documentElement.dataset.motion === 'reduce';
  SD.ui.theme = () => document.documentElement.dataset.theme || 'light';

  /** Changes one setting and applies it: layout.setSetting("theme", "dark"). */
  layout.setSetting = function (k, v) {
    SD.store.update((d) => { d.settings[k] = v; }, { settings: k });
    applySettings();
  };
  layout.toggleRevision = function () {
    const on = !SD.store.data.settings.revision;
    layout.setSetting('revision', on);
    SD.ui.toast(on ? 'Revision mode on: long explanations are hidden.' : 'Revision mode off.', 'neutral');
  };
  layout.cycleTheme = function () {
    const order = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(SD.store.data.settings.theme) + 1) % order.length];
    layout.setSetting('theme', next);
    SD.ui.announce(`Theme: ${THEME_LABEL[next]}`);
  };

  // ------------------------------------------------------------------ shell
  function navLinks(cls) {
    return NAV.map((n) => html`<li><a class="${cls}" href="${n.href}" data-nav="${n.id}">${icon(n.icon, { size: 20 })}<span>${n.label}</span></a></li>`);
  }
  function outline() {
    const C = SD.C || {};
    const mods = C.modules || [];
    if (!mods.length) return '';
    const openId = layout.openModule || (SD.plan && SD.plan.ready() && SD.plan.currentModule()) || (mods[0] && mods[0].id);
    const prog = SD.progress ? SD.progress.modules() : {};
    return html`<div class="sb-section"><h2 class="sb-heading" id="sb-course">Course</h2>
      <ul class="sb-outline" role="list" aria-labelledby="sb-course">${mods.map((m) => {
        const p = prog[m.id] || { done: 0, total: (m.sessions || []).length, pct: 0 };
        const lessons = (m.outline || []).map((l) => {
          const done = SD.store.data.lessons[l.id] && SD.store.data.lessons[l.id].done;
          return html`<li><a class="sb-lesson${done ? ' is-done' : ''}" href="#/learn/${m.id}/${l.id}" data-lesson="${l.id}"><span class="sb-lesson-num">${l.num}</span><span class="sb-lesson-title">${l.title}</span>${done ? html`<span class="visually-hidden"> (complete)</span>` : ''}</a></li>`;
        });
        const extra = [];
        if (m.lab) extra.push(html`<li><a class="sb-lesson sb-extra" href="#/lab/${m.lab}">${icon('terminal', { size: 14 })}<span class="sb-lesson-title">Lab</span></a></li>`);
        if (m.review) extra.push(html`<li><a class="sb-lesson sb-extra" href="#/review/${m.review}">${icon('reset', { size: 14 })}<span class="sb-lesson-title">Review</span></a></li>`);
        if (m.checkpoint) extra.push(html`<li><a class="sb-lesson sb-extra" href="#/checkpoint/${m.checkpoint}">${icon('flag', { size: 14 })}<span class="sb-lesson-title">Checkpoint</span></a></li>`);
        return html`<li class="sb-mod" data-module="${m.id}"><details${raw(m.id === openId ? ' open' : '')}>
          <summary class="sb-mod-row"><span class="sb-mod-num" aria-hidden="true">${m.num}</span><span class="sb-mod-text"><span class="sb-mod-title">${m.short || m.title}</span>
          <span class="sb-mod-bar" aria-hidden="true"><span style="width:${p.pct}%"></span></span></span><span class="sb-mod-count">${p.done}/${p.total}<span class="visually-hidden"> sessions done</span></span></summary>
          <ul class="sb-lessons" role="list"><li><a class="sb-lesson sb-extra" href="#/learn/${m.id}">${icon('learn', { size: 14 })}<span class="sb-lesson-title">Module overview</span></a></li>${lessons}${extra}</ul></details></li>`;
      })}</ul></div>`;
  }
  function sidebar() {
    const dev = SD.C && SD.C.meta && SD.C.meta.dev;
    return html`<div class="sb-inner">
      <div class="sb-brand"><a class="brand" href="#/today">${raw(BRAND)}<span class="brand-text"><span class="brand-name">System Design</span><span class="brand-sub">Blueprint</span></span></a>
        ${SD.ui.button({ label: 'Close menu', iconOnly: true, icon: 'x', kind: 'ghost', cls: 'sb-close', act: 'close-sidebar' })}</div>
      <button type="button" class="sb-search" data-act="open-search" data-testid="open-search">${icon('search', { size: 18 })}<span>Search</span><span class="sb-kbd"><kbd class="kbd">/</kbd></span></button>
      <ul class="sb-nav" role="list">${navLinks('sb-link')}</ul>
      <div class="sb-outline-slot">${outline()}</div>
      <div class="sb-foot">
        <span class="timer-pill-slot"></span>
        <div class="sb-foot-row">
          <button type="button" class="btn btn-ghost btn-sm rev-toggle" data-act="toggle-revision" aria-pressed="false" data-testid="revision-toggle">${icon('bolt', { size: 16 })}<span class="btn-label">Revision</span></button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="cycle-theme" data-testid="theme-toggle"><span class="theme-icon" aria-hidden="true">${icon('sun', { size: 18 })}</span><span class="btn-label" data-theme-label>Light</span></button>
        </div>
        ${dev ? html`<p class="sb-dev">${SD.ui.badge('Dev build', 'warn', { title: 'Built with --dev: content validation errors were skipped' })}</p>` : ''}
      </div></div>`;
  }
  function topbar() {
    return html`${SD.ui.button({ label: 'Open menu', iconOnly: true, icon: 'menu', kind: 'ghost', cls: 'tb-menu', act: 'open-sidebar', attrs: { 'aria-expanded': 'false', 'aria-controls': 'sidebar' } })}
      <a class="brand brand-compact" href="#/today">${raw(BRAND)}<span class="brand-name">Blueprint</span></a>
      <span class="tb-spacer"></span><span class="timer-pill-slot"></span>
      ${SD.ui.button({ label: 'Search', iconOnly: true, icon: 'search', kind: 'ghost', act: 'open-search' })}
      <button type="button" class="btn btn-ghost btn-icon rev-toggle" data-act="toggle-revision" aria-pressed="false" aria-label="Revision mode" title="Revision mode">${icon('bolt', { size: 18 })}</button>`;
  }
  function tabbar() {
    const items = TABS.map((id) => NAV.find((n) => n.id === id));
    return html`<ul role="list">${items.map((n) => html`<li><a class="tab-link" href="${n.href}" data-nav="${n.id}">${icon(n.icon, { size: 22 })}<span>${n.label}</span></a></li>`)}
      <li><button type="button" class="tab-link" data-act="open-more" data-nav="more" aria-haspopup="dialog">${icon('more', { size: 22 })}<span>More</span></button></li></ul>`;
  }

  layout.render = function () {
    const sb = $('#sidebar');
    const tb = $('#topbar');
    const tab = $('#tabbar');
    if (sb) sb.innerHTML = String(sidebar());
    if (tb) tb.innerHTML = String(topbar());
    if (tab) tab.innerHTML = String(tabbar());
    document.body.classList.add('is-ready');
    applySettings();
    if (activeNav) layout.setActive(activeNav);
    if (SD.timer) SD.timer.paintPill();
  };
  /** Refreshes the course outline (progress and lesson ticks) without touching the rest of the sidebar. */
  layout.refreshOutline = function () {
    const slot = $('.sb-outline-slot');
    if (!slot) return;
    const open = new Set($$('.sb-mod details[open]', slot).map((d) => d.parentElement.dataset.module));
    const scroll = $('#sidebar .sb-inner');
    const top = scroll ? scroll.scrollTop : 0;
    slot.innerHTML = String(outline());
    $$('.sb-mod', slot).forEach((li) => { const d = li.querySelector('details'); if (open.size) d.open = open.has(li.dataset.module); });
    if (scroll) scroll.scrollTop = top;
    markActiveLesson();
  };
  const refreshSoon = (() => { let f = 0; return () => { if (f) return; f = requestAnimationFrame(() => { f = 0; layout.refreshOutline(); }); }; })();

  /** Marks the navigation item for a route (aliases map sub-routes to their section). */
  layout.setActive = function (name) {
    activeNav = name;
    const id = Object.prototype.hasOwnProperty.call(NAV_ALIAS, name) ? NAV_ALIAS[name] : name;
    $$('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === id || (a.dataset.nav === 'more' && id && !TABS.includes(id) && NAV.some((n) => n.id === id));
      if (a.tagName === 'A') {
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      a.classList.toggle('is-active', on);
    });
    markActiveLesson();
  };
  function markActiveLesson() {
    const cur = SD.router && SD.router.current();
    const hash = cur ? cur.hash.split('?')[0] : '';
    $$('.sb-lesson').forEach((a) => {
      const on = a.getAttribute('href') === hash;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // ------------------------------------------------------------------ drawer (641–1023 px)
  function setInert(on) {
    ['.main-col', '#topbar', '#tabbar', '#otp'].forEach((s) => { const el = $(s); if (el) { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); } });
  }
  layout.openSidebar = function () {
    document.body.classList.add('sb-open');
    $$('[data-act="open-sidebar"]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    setInert(true);
    const first = $('#sidebar .sb-close') || $('#sidebar a');
    if (first) first.focus();
  };
  layout.closeSidebar = function (restoreFocus) {
    if (!document.body.classList.contains('sb-open')) return;
    document.body.classList.remove('sb-open');
    $$('[data-act="open-sidebar"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    setInert(false);
    if (restoreFocus !== false) { const b = $('#topbar [data-act="open-sidebar"]'); if (b) b.focus(); }
  };

  // ------------------------------------------------------------------ "More" sheet (≤ 640 px)
  layout.openMore = function () {
    const extra = NAV.filter((n) => !TABS.includes(n.id));
    const s = SD.store.data.settings;
    const body = html`<ul class="more-list" role="list">${extra.map((n) => html`<li><a class="more-link" href="${n.href}">${icon(n.icon, { size: 20 })}<span>${n.label}</span>${icon('chevron', { size: 16, cls: 'more-chev' })}</a></li>`)}</ul>
      <div class="more-tools">
        <button type="button" class="btn btn-secondary btn-block" data-more="search">${icon('search', { size: 18 })}<span class="btn-label">Search</span></button>
        <button type="button" class="btn btn-secondary btn-block" data-more="revision" aria-pressed="${s.revision ? 'true' : 'false'}">${icon('bolt', { size: 18 })}<span class="btn-label">Revision mode</span></button>
        <button type="button" class="btn btn-secondary btn-block" data-more="theme">${icon(s.theme === 'dark' ? 'moon' : s.theme === 'system' ? 'system' : 'sun', { size: 18 })}<span class="btn-label">Theme: ${THEME_LABEL[s.theme]}</span></button>
      </div>`;
    SD.ui.dialog({
      title: 'More', sheet: true, body, testid: 'more-sheet',
      onOpen(d, close) {
        d.addEventListener('click', (e) => {
          if (e.target.closest('a[href^="#"]')) { close(null); return; }
          const b = e.target.closest('[data-more]');
          if (!b) return;
          if (b.dataset.more === 'search') { close(null); setTimeout(() => SD.search && SD.search.open(), 0); }
          if (b.dataset.more === 'revision') { layout.toggleRevision(); b.setAttribute('aria-pressed', SD.store.data.settings.revision ? 'true' : 'false'); }
          if (b.dataset.more === 'theme') { layout.cycleTheme(); const t = SD.store.data.settings.theme; b.querySelector('.btn-label').textContent = `Theme: ${THEME_LABEL[t]}`; }
        });
      },
    });
  };

  // ------------------------------------------------------------------ "On this page"
  /** Shows the right-hand list (≥ 1280 px): setToc([{ id, text, level }]) or setToc(null) to hide it. */
  layout.setToc = function (items) {
    const el = $('#otp');
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    if (!el) return;
    if (!items || items.length < 2) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('has-otp'); return; }
    const base = ((SD.router.current() || { hash: '' }).hash || '').split('#').slice(0, 2).join('#');
    el.innerHTML = String(html`<p class="otp-title" id="otp-title">On this page</p><ul class="otp-list" role="list" aria-labelledby="otp-title">${items.map((it) => html`<li class="otp-l${it.level || 2}"><a href="${base}#${it.id}" data-toc="${it.id}">${it.text}</a></li>`)}</ul>`);
    el.hidden = false;
    document.body.classList.add('has-otp');
    el.onclick = (e) => {
      const a = e.target.closest('[data-toc]');
      if (!a) return;
      e.preventDefault();
      const t = document.getElementById(a.dataset.toc);
      if (t) { t.scrollIntoView({ behavior: SD.ui.reducedMotion() ? 'auto' : 'smooth', block: 'start' }); if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    };
    if ('IntersectionObserver' in root) {
      const links = new Map($$('[data-toc]', el).map((a) => [a.dataset.toc, a]));
      tocObserver = new IntersectionObserver((entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!vis) return;
        links.forEach((a) => a.classList.remove('is-current'));
        const a = links.get(vis.target.id);
        if (a) a.classList.add('is-current');
      }, { rootMargin: '0px 0px -70% 0px' });
      items.forEach((it) => { const t = document.getElementById(it.id); if (t) tocObserver.observe(t); });
    }
  };
  /** Builds the list from headings inside rootEl (ids are added when missing). */
  layout.tocFrom = function (rootEl, selector) {
    const hs = $$(selector || 'h2, h3', rootEl).filter((h) => !h.closest('.dialog, .card-compact, [data-no-toc]'));
    const items = hs.map((h, i) => {
      if (!h.id) h.id = `sec-${i + 1}-${U.normAnswer(h.textContent).slice(0, 24)}`;
      return { id: h.id, text: h.textContent.trim(), level: Number(h.tagName[1]) || 2 };
    });
    layout.setToc(items);
    return items;
  };
  layout.beforeRoute = function () {
    layout.setToc(null);
    layout.closeSidebar(false);
  };

  // ------------------------------------------------------------------ banners for storage problems
  layout.storageBanners = function (openInfo) {
    const st = SD.store;
    const exportAction = { label: 'Export progress', onClick: () => st.exportFile() };
    const blocked = () => SD.ui.banner({
      id: 'storage-blocked', tone: 'warn', title: 'Progress is kept only while this tab is open.',
      html: 'This browser is blocking storage for the file, so nothing is saved after you close it. Export your progress before you close the tab, and import it next time.',
      actions: [exportAction],
    });
    if (st.blocked) blocked();
    st.on('blocked', blocked);
    st.on('quota', () => SD.ui.banner({
      id: 'storage-full', tone: 'danger', title: 'Browser storage is full.',
      html: 'Your latest changes are not saved. Export your progress now, then free some space (for example, other sites or files that store a lot of data in this browser).',
      actions: [exportAction, { label: 'Try again', kind: 'secondary', onClick: () => { if (st.save()) SD.ui.toast('Saved.', 'ok'); } }],
      dismissible: false,
    }));
    st.on('quota-ok', () => SD.ui.closeBanner('storage-full'));
    // Another tab wrote the key (seen through the storage event or the store's own check before a write).
    const keepMine = async () => {
      const ok = await SD.ui.confirm('The progress saved by the other tab or window is replaced by what this tab shows, and the changes made there are lost. Choose Reload instead to see them.', { title: "Keep this tab's version?", ok: "Keep this tab's version", danger: true });
      if (!ok) return;
      // The banner may have been drawn again while the dialog was open: close it by id.
      if (st.keepMine()) { SD.ui.closeBanner('other-tab'); SD.ui.toast("Saved this tab's version.", 'ok'); }
    };
    const otherTab = () => SD.ui.banner({
      id: 'other-tab', tone: 'warn', title: 'Your progress changed in another tab or window.',
      html: 'Reload to see the latest progress. Changes you make here are not saved until you choose.',
      actions: [
        { label: 'Reload', onClick: () => root.location.reload() },
        { label: "Keep this tab's version", kind: 'secondary', onClick: keepMine },
      ],
      dismissible: false,
    });
    if (st.conflict) otherTab();
    st.on('external', otherTab);
    if (st.data.recovered) {
      SD.ui.banner({
        id: 'recovered', tone: 'warn', title: 'Saved progress could not be read, so the course started fresh.',
        html: 'A copy of the unreadable data was kept. Download it before you delete it.',
        actions: [
          { label: 'Download the copy', onClick: () => U.download(`system-design-course-unreadable-${U.todayISO()}.txt`, st.data.recovered.text, 'text/plain') },
          { label: 'Delete the copy', kind: 'secondary', onClick: (close) => { st.dropRecovered(); close(); } },
        ],
        dismissible: false,
      });
    }
    if (st.newer) {
      SD.ui.banner({ id: 'newer', tone: 'info', title: 'This progress was saved by a newer version of the course.', html: 'Everything this version understands is shown; nothing is deleted.' });
    }
    return openInfo;
  };

  // ------------------------------------------------------------------ global events
  layout.install = function () {
    U.on(document, 'click', '[data-act]', (e, b) => {
      const act = b.dataset.act;
      if (act === 'open-search') { e.preventDefault(); if (SD.search) SD.search.open(); }
      else if (act === 'toggle-revision') layout.toggleRevision();
      else if (act === 'cycle-theme') layout.cycleTheme();
      else if (act === 'open-sidebar') layout.openSidebar();
      else if (act === 'close-sidebar') layout.closeSidebar();
      else if (act === 'open-more') layout.openMore();
    });
    U.on(document, 'click', '.sb-backdrop', () => layout.closeSidebar());
    U.on(document, 'click', '#sidebar a[href^="#"]', () => layout.closeSidebar(false));
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); if (SD.search) SD.search.open(); return; }
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]')) { e.preventDefault(); if (SD.search) SD.search.open(); return; }
      if (e.key === 'Escape' && document.body.classList.contains('sb-open')) { layout.closeSidebar(); }
    });
    const onScheme = () => { if (SD.store.data.settings.theme === 'system' || SD.store.data.settings.motion === 'system') applySettings(); };
    if (mqDark.addEventListener) mqDark.addEventListener('change', onScheme);
    if (mqMotion.addEventListener) mqMotion.addEventListener('change', onScheme);
    if (mqDrawer.addEventListener) mqDrawer.addEventListener('change', () => { if (!mqDrawer.matches) layout.closeSidebar(false); });
    SD.store.on('change', (d, info) => {
      if (info && info.replaced) { applySettings(); layout.render(); }
      else refreshSoon();
    });
    // Print: open collapsed sections so they print, then restore them.
    let reopened = [];
    root.addEventListener('beforeprint', () => {
      reopened = $$('details:not([open])');
      reopened.forEach((d) => { d.open = true; });
    });
    root.addEventListener('afterprint', () => { reopened.forEach((d) => { d.open = false; }); reopened = []; });
  };

  SD.layout = layout;
})(typeof window !== 'undefined' ? window : globalThis);

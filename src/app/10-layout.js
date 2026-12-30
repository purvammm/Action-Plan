/* 10-layout.js — app shell: top bar, sidebar, "On this page", phone tab bar and More sheet,
 * global search, banners (blocked storage, corrupt data), theme/text size/motion, celebrations. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  const NAV = [
    { id: 'today', label: 'Today', href: '#/today', icon: 'today' },
    { id: 'plan', label: 'Plan', href: '#/plan', icon: 'plan' },
    { id: 'learn', label: 'Learn', href: '#/learn', icon: 'learn' },
    { id: 'practice', label: 'Practice', href: '#/practice', icon: 'practice' },
    { id: 'projects', label: 'Projects', href: '#/projects', icon: 'projects' },
    { id: 'interview', label: 'Interview', href: '#/interview', icon: 'interview' },
    { id: 'reference', label: 'Reference', href: '#/reference', icon: 'reference' },
    { id: 'progress', label: 'Progress', href: '#/progress', icon: 'progress' },
    { id: 'notes', label: 'Notes', href: '#/notes', icon: 'notes' },
    { id: 'settings', label: 'Settings', href: '#/settings', icon: 'settings' },
  ];
  const TABS = ['today', 'learn', 'practice', 'progress'];

  function applySettings() {
    const st = store.state.settings;
    let theme = st.theme || 'light';
    if (theme === 'system') theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.text = st.textSize || 'M';
    document.documentElement.classList.toggle('reduce-motion', !!st.reducedMotion);
    document.documentElement.classList.toggle('revision', !!st.revision);
    const rb = document.getElementById('revision-btn');
    if (rb) rb.setAttribute('aria-pressed', String(!!st.revision));
    const tb = document.getElementById('theme-btn');
    if (tb) { tb.innerHTML = GA.icon(theme === 'dark' ? 'sun' : 'moon'); tb.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); }
  }
  GA.applySettings = applySettings;
  GA.reducedMotion = () => !!store.state.settings.reducedMotion || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function brand() {
    const mark = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><rect x="6" y="9" width="9" height="6" rx="2" fill="var(--accent-fg)"/><rect x="17" y="9" width="9" height="6" rx="2" fill="var(--accent-fg)" opacity=".6"/><rect x="6" y="17" width="13" height="6" rx="2" fill="var(--accent-fg)" opacity=".6"/><rect x="21" y="17" width="5" height="6" rx="2" fill="var(--accent-fg)"/></svg>`;
    const a = h('a', { class: 'brand', href: '#/today', title: 'Today' }); // named by its visible text
    a.innerHTML = mark;
    a.appendChild(h('span', { class: 'brand-text' }, 'GenAI Engineering', h('small', null, 'LLM apps, RAG and agents')));
    return a;
  }

  function moduleProgress(m) {
    const ls = m.lessons || [];
    if (!ls.length) return 0;
    return ls.filter((L) => store.state.lessons[L.id] && store.state.lessons[L.id].done).length / ls.length;
  }
  GA.moduleProgress = moduleProgress;

  function buildSidebar() {
    const side = document.getElementById('sidebar');
    side.innerHTML = '';
    const nav = h('nav', { 'aria-label': 'Course' });
    const top = h('div', { class: 'side-section' });
    for (const n of NAV) {
      const a = h('a', { class: 'side-link', href: n.href, 'data-nav': n.id });
      a.innerHTML = GA.icon(n.icon, { size: 18 });
      a.appendChild(document.createTextNode(n.label));
      top.appendChild(a);
    }
    nav.appendChild(top);
    for (const ph of D.course.phases || []) {
      const mods = (ph.modules || []).map((id) => GA.idx.module[id]).filter(Boolean);
      if (!mods.length) continue;
      nav.appendChild(h('div', { class: 'side-title' }, `Phase ${ph.num} · ${ph.title}`));
      for (const m of mods) {
        const det = h('details', { class: 'side-mod', 'data-module': m.id });
        const pct = moduleProgress(m);
        const sum = h('summary', null, h('span', { class: 'mnum' }, `M${m.num}`), h('span', null, m.title),
          h('span', { class: 'mini-bar', title: `${Math.round(pct * 100)}% of lessons done` }, h('i', { style: { width: `${pct * 100}%` } })));
        det.appendChild(sum);
        const ul = h('ul');
        ul.appendChild(h('li', null, h('a', { href: `#/learn/${m.id}` }, h('span', { class: 'dot', 'aria-hidden': 'true', style: 'border-style:dashed' }), 'Module overview')));
        for (const L of m.lessons || []) {
          const done = store.state.lessons[L.id] && store.state.lessons[L.id].done;
          ul.appendChild(h('li', null, h('a', { href: `#/learn/${m.id}/${L.id.split('-')[1]}`, class: done ? 'done' : '' },
            h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', null, `${L.num} ${L.title}`), done ? h('span', { class: 'visually-hidden' }, ' (done)') : null)));
        }
        for (const lab of m.labs || []) {
          const done = GA.plan.statusOf({ id: lab.id, kind: 'lab' });
          ul.appendChild(h('li', null, h('a', { href: `#/practice/lab/${lab.id}`, class: done && done.status === 'done' ? 'done' : '' },
            h('span', { class: 'dot', 'aria-hidden': 'true', style: 'border-radius:3px' }), h('span', null, `${lab.num || 'Lab'} · ${lab.title}`))));
        }
        det.appendChild(ul);
        nav.appendChild(det);
      }
    }
    if (!D.modules.length) nav.appendChild(h('p', { class: 'muted small', style: 'padding:0 10px' }, 'Modules appear here once they are built.'));
    side.appendChild(nav);
    markActive();
  }

  function markActive() {
    const cur = GA.router.current();
    const path = cur.path || '/today';
    const section = path.split('/')[1] || 'today';
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === section || (section === 'session' && a.dataset.nav === 'today')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.side-mod li a').forEach((a) => {
      if (location.hash.split('?')[0] === a.getAttribute('href')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const mid = path.split('/')[2];
    if (section === 'learn' && mid) { const det = document.querySelector(`.side-mod[data-module="${mid}"]`); if (det) det.open = true; }
    const app = document.getElementById('app');
    app.classList.remove('sidebar-open');
    const ms = document.getElementById('more-sheet');
    if (ms) ms.classList.remove('open');
  }

  // ------------------------------------------------------------ "On this page"
  let tocObserver = null;
  function setToc(items) {
    const shell = document.getElementById('shell');
    const toc = document.getElementById('toc');
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    if (!items || !items.length) { shell.classList.remove('has-toc'); toc.hidden = true; toc.innerHTML = ''; return; }
    toc.hidden = false;
    shell.classList.add('has-toc');
    toc.innerHTML = '';
    toc.appendChild(h('h2', null, 'On this page'));
    const links = {};
    for (const it of items) {
      const a = h('a', { href: '#', class: it.level >= 3 ? 'l3' : '', on: { click: (e) => { e.preventDefault(); const t = document.getElementById(it.id); if (t) { t.scrollIntoView({ behavior: GA.reducedMotion() ? 'auto' : 'smooth' }); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } } } }, it.text);
      links[it.id] = a;
      toc.appendChild(a);
    }
    if ('IntersectionObserver' in window) {
      tocObserver = new IntersectionObserver((entries) => {
        for (const en of entries) if (en.isIntersecting && links[en.target.id]) {
          Object.values(links).forEach((l) => l.classList.remove('active'));
          links[en.target.id].classList.add('active');
        }
      }, { rootMargin: '-60px 0px -70% 0px' });
      for (const it of items) { const t = document.getElementById(it.id); if (t) tocObserver.observe(t); }
    }
  }

  // ------------------------------------------------------------ search
  const KIND_LABEL = { module: 'Module', lesson: 'Lesson', section: 'Section', lab: 'Lab', cheatsheet: 'Cheat sheet', question: 'Question', term: 'Glossary', command: 'Command' };
  function norm(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); }
  function searchIndex(q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const res = [];
    for (const it of D.search || []) {
      const t = norm(it.t), s = norm(it.s);
      let score = 0, ok = true;
      for (const term of terms) {
        if (t.includes(term)) score += t.startsWith(term) ? 6 : 4;
        else if (s.includes(term)) score += 1;
        else { ok = false; break; }
      }
      if (ok) { if (it.k === 'lesson' || it.k === 'term') score += 1.5; if (it.k === 'section') score -= 0.5; res.push([score, it]); }
    }
    res.sort((a, b) => b[0] - a[0]);
    return res.slice(0, 40).map((x) => x[1]);
  }
  GA.search = searchIndex;
  function mark(text, q) {
    let out = GA.esc(text);
    for (const term of q.split(/\s+/).filter((x) => x.length > 1)) {
      const re = new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    }
    return out;
  }
  function openSearch(initial) {
    if (document.querySelector('dialog.search-dlg')) return;
    const dlg = h('dialog', { class: 'dlg search-dlg', 'aria-label': 'Search the course' });
    const input = h('input', { type: 'search', class: 'search-input', placeholder: 'Search lessons, questions, glossary, commands…', 'aria-label': 'Search', 'aria-controls': 'search-results', 'aria-autocomplete': 'list', role: 'combobox', 'aria-expanded': 'true' });
    const list = h('ul', { class: 'search-results', id: 'search-results', role: 'listbox' });
    const hint = h('p', { class: 'muted small', style: 'padding:0 18px 12px;margin:0' }, 'Use ↑ ↓ to move, Enter to open, Esc to close.');
    dlg.append(input, list, hint);
    document.body.appendChild(dlg);
    let sel = 0, items = [];
    const render = () => {
      items = searchIndex(input.value);
      list.innerHTML = '';
      if (input.value && !items.length) list.appendChild(h('li', { class: 'muted', style: 'padding:12px' }, 'No matches. Try a shorter word, or a US spelling (it is indexed as an alias).'));
      items.forEach((it, i) => {
        const li = h('li', { role: 'option', id: `sr-${i}`, 'aria-selected': String(i === sel) });
        const a = h('a', { href: it.r, on: { click: () => close() } });
        a.appendChild(h('span', { class: 'k' }, GA.ui.badge(KIND_LABEL[it.k] || it.k, it.k === 'lesson' ? 'accent' : 'muted')));
        a.appendChild(h('span', { class: 't', html: mark(it.t, input.value) }));
        a.appendChild(h('span', { class: 's', html: mark(it.s || '', input.value) }));
        li.appendChild(a);
        list.appendChild(li);
      });
      input.setAttribute('aria-activedescendant', items.length ? `sr-${sel}` : '');
    };
    const move = (d) => { if (!items.length) return; sel = (sel + d + items.length) % items.length; list.querySelectorAll('li[role=option]').forEach((li, i) => li.setAttribute('aria-selected', String(i === sel))); const cur = list.querySelector(`#sr-${sel}`); if (cur) cur.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', `sr-${sel}`); };
    input.addEventListener('input', () => { sel = 0; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[sel]) { location.hash = items[sel].r; close(); } }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }   // a search input would only clear its text
    });
    const prev = document.activeElement;
    function close() { dlg.close(); dlg.remove(); if (prev && prev.focus) prev.focus(); }
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.showModal();
    if (initial) input.value = initial;
    render();
    input.focus();
  }
  GA.openSearch = openSearch;

  // ------------------------------------------------------------ banners
  function renderBanners() {
    const box = document.getElementById('banners');
    box.innerHTML = '';
    if (store.mode !== 'local') {
      box.appendChild(h('div', { class: 'banner danger', role: 'alert' },
        h('span', { class: 'grow' }, h('strong', null, 'Progress cannot be saved in this browser window. '),
          'Storage is blocked (private window or a strict file:// setting). Everything works for now, but export a backup before you close this tab.'),
        h('button', { class: 'btn small', type: 'button', on: { click: () => store.downloadBackup() } }, 'Export backup')));
    }
    if (store.corrupt) {
      box.appendChild(h('div', { class: 'banner', role: 'alert' },
        h('span', { class: 'grow' }, h('strong', null, 'Saved progress could not be read, so the course started fresh. '), 'A raw copy was kept: download it before dismissing this message.'),
        h('button', { class: 'btn small', type: 'button', on: { click: () => GA.ui.downloadText(`genai-course-unreadable-${GA.today()}.txt`, store.corrupt) } }, 'Download raw copy'),
        h('button', { class: 'btn small ghost', type: 'button', on: { click: () => { store.dismissCorrupt(); renderBanners(); } } }, 'Dismiss')));
    }
  }

  // ------------------------------------------------------------ celebrations
  function confetti() {
    if (GA.reducedMotion()) return;
    const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colours = ['var(--accent)', 'var(--heat-2)', 'var(--ok)', 'var(--warn)', 'var(--heat-1)'];
    for (let i = 0; i < 46; i++) box.appendChild(h('i', { style: { left: `${Math.random() * 100}%`, background: colours[i % colours.length], animationDelay: `${Math.random() * 0.5}s` } }));
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2400);
  }
  GA.celebrate = function (msg) { confetti(); GA.ui.toast(msg, { tone: 'ok', ms: 5000 }); };
  GA.checkCelebrations = function () {
    const s = store.state;
    s.ui.celebrated = s.ui.celebrated || {};
    for (const m of D.modules) {
      const entries = D.plan.filter((e) => e.module === m.id);
      if (!entries.length) continue;
      const done = entries.every((e) => { const st = GA.plan.statusOf(e); return st && st.status === 'done'; });
      if (done && !s.ui.celebrated[m.id]) {
        store.update((st) => { st.ui.celebrated = st.ui.celebrated || {}; st.ui.celebrated[m.id] = GA.today(); }, { silent: true });
        const ph = (D.course.phases || []).find((p) => (p.modules || []).slice(-1)[0] === m.id);
        GA.celebrate(ph ? `Phase ${ph.num} complete: ${ph.title}. Well done.` : `Module ${m.num} complete: ${m.title}.`);
      }
    }
  };

  // ------------------------------------------------------------ keyboard access to scroll boxes
  /** Wide tables, long code and output boxes scroll inside their own container. While their content overflows they
   *  are a Tab stop (arrow keys then scroll them, WCAG 2.1.1); when everything fits they are not. Boxes that already
   *  contain a focusable control are left alone. */
  const SCROLLERS = '.table-wrap, pre, .run-out, .heatmap, .scroll-box';
  function watchScrollers(root) {
    if (!window.ResizeObserver || !window.MutationObserver) return;
    const focusable = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
    // Boxes whose contents the browser skips (content-visibility: auto, far from the screen): their size says nothing,
    // so a box without a control of its own stays a Tab stop until it is shown and measured (tools that read the page,
    // such as axe-core, may lay it out at any moment, before an observer runs).
    const skipped = new WeakSet();
    const check = (el) => {
      if (!el || !el.isConnected) return;
      const over = skipped.has(el) || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      if (over && !el.hasAttribute('tabindex') && !el.querySelector(focusable)) { el.tabIndex = 0; el.dataset.scrollFocus = '1'; }
      else if (!over && el.dataset.scrollFocus) {
        // the box that has focus keeps its Tab stop until focus leaves it, or focus would fall back to the page
        if (document.activeElement === el) { el.addEventListener('blur', () => check(el), { once: true }); return; }
        el.removeAttribute('tabindex'); delete el.dataset.scrollFocus;
      }
    };
    // A table box is watched together with its table: a box whose table is laid out late (the parts of Versions &
    // sources have content-visibility: auto) or whose rows change keeps its own size, so only the table's size shows
    // that the box now overflows.
    const ro = new ResizeObserver((entries) => { for (const en of entries) check(en.target.matches(SCROLLERS) ? en.target : en.target.parentElement); });
    const each = (n, fn) => {
      if (n.nodeType !== 1) return;
      if (n.matches(SCROLLERS)) fn(n);
      n.querySelectorAll(SCROLLERS).forEach(fn);
    };
    const inner = (x) => (x.matches('.table-wrap') && x.firstElementChild) || null;
    const watch = (x) => { ro.observe(x); const t = inner(x); if (t) ro.observe(t); };
    const unwatch = (x) => { ro.unobserve(x); const t = inner(x); if (t) ro.unobserve(t); };
    document.addEventListener('contentvisibilityautostatechange', (e) => {
      const el = e.target;
      if (!el.matches || !el.matches(SCROLLERS)) return;
      if (e.skipped) skipped.add(el); else skipped.delete(el);
      check(el);
    }, true);
    new MutationObserver((muts) => {
      for (const m of muts) { m.removedNodes.forEach((n) => each(n, unwatch)); m.addedNodes.forEach((n) => each(n, watch)); }
    }).observe(document.body, { childList: true, subtree: true });
    each(root, watch);
  }

  // ------------------------------------------------------------ shell
  function init() {
    applySettings();
    const app = document.getElementById('app');
    app.innerHTML = '';
    app.removeAttribute('aria-busy');
    const menuBtn = h('button', { type: 'button', class: 'icon-btn', id: 'menu-btn', 'aria-label': 'Open the course menu', 'aria-controls': 'sidebar', 'aria-expanded': 'false',
      on: { click: () => { const open = !app.classList.contains('sidebar-open'); app.classList.toggle('sidebar-open', open); menuBtn.setAttribute('aria-expanded', String(open)); if (open) { const f = document.querySelector('#sidebar a'); if (f) f.focus(); } } } });
    menuBtn.innerHTML = GA.icon('menu');
    const topnav = h('nav', { class: 'topnav', 'aria-label': 'Main' });
    for (const id of ['today', 'plan', 'learn', 'practice', 'interview', 'progress']) { const n = NAV.find((x) => x.id === id); topnav.appendChild(h('a', { href: n.href, 'data-nav': n.id }, n.label)); }
    const searchBtn = h('button', { type: 'button', class: 'search-btn', 'aria-label': 'Search (press / or Ctrl+K)', on: { click: () => openSearch() } });
    searchBtn.innerHTML = GA.icon('search', { size: 18 }) + '<span class="label">Search</span><kbd>/</kbd>';
    const rev = h('button', { type: 'button', class: 'icon-btn', id: 'revision-btn', 'aria-pressed': 'false', 'aria-label': 'Revision mode: show only interview answers, traps, key tables and quick recall', title: 'Revision mode ⚡',
      on: { click: () => { store.update((s) => { s.settings.revision = !s.settings.revision; }); applySettings(); GA.ui.toast(store.state.settings.revision ? 'Revision mode on: long explanations are hidden.' : 'Revision mode off.'); GA.router.resolve(); } } });
    rev.innerHTML = GA.icon('bolt');
    const themeBtn = h('button', { type: 'button', class: 'icon-btn', id: 'theme-btn', on: { click: () => {
      const cur = document.documentElement.dataset.theme;
      store.update((s) => { s.settings.theme = cur === 'dark' ? 'light' : 'dark'; });
      applySettings();
    } } });
    const settingsLink = h('a', { class: 'icon-btn', href: '#/settings', 'aria-label': 'Settings', 'data-nav': 'settings' });
    settingsLink.innerHTML = GA.icon('settings');
    const header = h('header', { class: 'topbar' }, menuBtn, brand(), h('span', { class: 'spacer' }), topnav, searchBtn, rev, themeBtn, settingsLink);
    const banners = h('div', { id: 'banners' });
    const sidebar = h('aside', { class: 'sidebar', id: 'sidebar', 'aria-label': 'Course navigation' });
    const main = h('main', { class: 'main', id: 'main', tabindex: '-1' });
    const toc = h('aside', { class: 'toc', id: 'toc', 'aria-label': 'On this page', hidden: true });
    const shell = h('div', { class: 'shell', id: 'shell' }, sidebar, main, toc);
    const scrim = h('div', { class: 'scrim', on: { click: () => { app.classList.remove('sidebar-open'); menuBtn.setAttribute('aria-expanded', 'false'); } } });
    // phone tab bar
    const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Primary' });
    for (const id of TABS) { const n = NAV.find((x) => x.id === id); const a = h('a', { href: n.href, 'data-nav': n.id }); a.innerHTML = GA.icon(n.icon, { size: 22 }); a.appendChild(h('span', null, n.label)); tabbar.appendChild(a); }
    const moreBtn = h('button', { type: 'button', 'aria-controls': 'more-sheet', 'aria-expanded': 'false', on: { click: () => { const ms = document.getElementById('more-sheet'); const open = !ms.classList.contains('open'); ms.classList.toggle('open', open); moreBtn.setAttribute('aria-expanded', String(open)); if (open) ms.querySelector('a').focus(); } } });
    moreBtn.innerHTML = GA.icon('more', { size: 22 }) + '<span>More</span>';
    tabbar.appendChild(moreBtn);
    const sheet = h('div', { class: 'more-sheet', id: 'more-sheet', role: 'dialog', 'aria-label': 'More screens' }, h('div', { class: 'grab', 'aria-hidden': 'true' }));
    const sn = h('nav', { 'aria-label': 'More' });
    for (const id of ['plan', 'projects', 'interview', 'reference', 'notes', 'settings']) { const n = NAV.find((x) => x.id === id); const a = h('a', { href: n.href, 'data-nav': n.id }); a.innerHTML = GA.icon(n.icon, { size: 22 }); a.appendChild(h('span', null, n.label)); sn.appendChild(a); }
    const searchA = h('a', { href: '#', on: { click: (e) => { e.preventDefault(); sheet.classList.remove('open'); openSearch(); } } }); searchA.innerHTML = GA.icon('search', { size: 22 }) + '<span>Search</span>';
    sn.appendChild(searchA);
    sheet.appendChild(sn);
    sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') { sheet.classList.remove('open'); moreBtn.focus(); } });
    app.append(header, banners, shell, scrim, tabbar, sheet);
    // Skip link: focus the main content without touching the route in the hash.
    const skip = document.querySelector('.skip-link');
    if (skip) skip.addEventListener('click', (e) => { e.preventDefault(); main.focus(); main.scrollIntoView({ block: 'start' }); });
    buildSidebar();
    renderBanners();
    applySettings();
    watchScrollers(app);

    // keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSearch(); return; }
      if (e.key === '/' && !typing && !document.querySelector('dialog[open]')) { e.preventDefault(); openSearch(); }
      if (e.key === 'Escape' && app.classList.contains('sidebar-open')) { app.classList.remove('sidebar-open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
    });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (store.state.settings.theme === 'system') applySettings(); });
    GA.on('route', markActive);
    let sideTimer = null;
    const refreshSide = () => { clearTimeout(sideTimer); sideTimer = setTimeout(buildSidebar, 120); };
    GA.on('change', refreshSide);
    GA.on('external', (info) => {
      applySettings(); buildSidebar();
      // unsaved work here (a note being typed) was merged, not replaced: keep the screen as it is
      if (info && info.merged) { GA.ui.toast('Progress saved in another tab was merged with this tab\'s changes.'); return; }
      store.quiet = true; // the re-render's own updates (route, widget state) must not echo back to the other tab
      try { GA.router.resolve({ keepScroll: true }); } finally { store.quiet = false; }
      GA.ui.toast('Progress updated from another tab.');
    });
    store.on('blocked', renderBanners);
  }

  GA.layout = { init, setToc, buildSidebar, renderBanners, NAV };
})();

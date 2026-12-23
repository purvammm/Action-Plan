/* Router rendering (B2): renders only the current view into App.layout.main.
 * - document.title from the route's title (string or fn(params)) or the page's h1
 * - focus moves to the h1 on navigation (not on the first load or a same-route refresh)
 * - scroll: links start at the top; back/forward, reloads and reopening restore the saved position
 * - last route and scroll positions are saved in state.ui (route, scroll)
 * - highlights the bottom tab, sidebar section, module and lesson
 * - App.onLeave(fn) and App.ui.listen(event, fn) are cleaned up when the route changes
 * - query strings (#/practice/drills?layer=network) are ignored for matching; read them with App.query()
 * - after import, undo, reset or a change from another tab the current screen is rendered again
 * Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const ui = App.ui;

  let lastPath = null;   // path (no query) of the screen on display
  let lastFull = null;   // full hash of the screen on display
  let leave = [];
  let rendering = false;
  let again = null;
  let fresh = null;      // hash of a navigation started by a link click or App.go (scroll to top)
  let synced = false;

  /** Run fn when the current route is left (destroy widgets, clear timers, disconnect observers). */
  App.onLeave = (fn) => { if (typeof fn === 'function') leave.push(fn); };
  /** App.on(event, fn) that is removed automatically when the route changes. */
  ui.listen = (ev, fn) => { const off = App.on(ev, fn); leave.push(off); return off; };
  /** URLSearchParams for "#/path?x=1". */
  App.query = () => new URLSearchParams((location.hash.split('?')[1]) || '');

  const TAB_OF = { today: 'today', session: 'today', welcome: 'today', learn: 'learn', quiz: 'learn', review: 'learn', checkpoint: 'learn', practice: 'practice', exams: 'practice', progress: 'progress' };
  function tabFor(path, route) {
    if (route && route.opts && route.opts.tab) return route.opts.tab;
    return TAB_OF[path.split('/')[1] || 'today'] || 'more';
  }

  // Navigation started from a link (or App.go) shows the new page from the top.
  const coreGo = App.go;
  App.go = (hash) => { fresh = hash; coreGo(hash); };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (href.startsWith('#/')) {
      if (href === location.hash) { e.preventDefault(); window.scrollTo({ top: 0, behavior: App.prefersReducedMotion() ? 'auto' : 'smooth' }); return; }
      fresh = href;
      return;
    }
    // In-page anchors (#h-…, #main) must not reach the hash router.
    e.preventDefault();
    jumpTo(decodeURIComponent(href.slice(1)));
  });
  function jumpTo(id) {
    const t = id && document.getElementById(id);
    if (!t) return false;
    t.scrollIntoView({ block: 'start', behavior: App.prefersReducedMotion() ? 'auto' : 'smooth' });
    ui.focus(t);
    return true;
  }

  function saveScroll(path) {
    const st = App.store.state;
    if (!path || !st) return;
    const y = Math.round(window.scrollY || window.pageYOffset || 0);
    const cur = (st.ui.scroll || {})[path] || 0;
    if (cur === y) return;
    App.store.update((s) => { s.ui.scroll = s.ui.scroll || {}; if (y > 0) s.ui.scroll[path] = y; else delete s.ui.scroll[path]; }, { what: 'scroll', silent: true });
  }
  App.on('before-save', () => { if (lastPath) saveScroll(lastPath); });

  // Stored text without ui, so a scroll or route change in another tab does not re-render this one.
  function withoutUi(text) {
    if (text == null) return null;
    const o = JSON.parse(text);
    if (o && typeof o === 'object') { delete o.ui; delete o.updatedAt; delete o.safety; }
    return JSON.stringify(o);
  }

  function notFound(path) {
    const links = (ui.NAV || []).filter((n) => App.match(n.href.slice(1))).slice(0, 6);
    return h('div.page.not-found',
      ui.pageHeader({ title: 'Page not found', lead: `There is no page at #${path} in this version of the course.` }),
      links.length ? h('nav', { 'aria-label': 'Places to go' }, h('ul.link-list', links.map((n) => h('li', h('a', { href: n.href }, n.label))))) : null,
      h('p', h('button.btn', { type: 'button', onclick: () => App.search && App.search.open() }, ui.icon('search', 18), 'Search the course')));
  }
  function errorPage(e) {
    return h('div.page',
      ui.pageHeader({ title: 'This page could not be shown', lead: 'Something went wrong while building this screen. Your progress is safe.' }),
      h('div.callout.callout-watch', { role: 'note' }, h('p.callout-title', 'Details'), h('p', h('code', String((e && e.message) || e)))),
      h('p.row', h('a.btn.btn-primary', { href: '#/today' }, 'Go to Today'), h('button.btn', { type: 'button', onclick: () => App.render() }, 'Try again')));
  }

  function setTitle(m, params) {
    const short = (App.C && App.C.meta && App.C.meta.short) || 'Docker & Kubernetes';
    let t = null;
    if (m) {
      const o = m.route.opts.title;
      try { t = typeof o === 'function' ? o(params) : o; } catch (e) { t = null; }
    } else t = 'Page not found';
    if (!t) { const h1 = App.$('h1', App.layout.main); t = h1 ? h1.textContent.trim() : null; }
    document.title = t ? `${t} · ${short}` : short;
  }

  /** Render the current hash. opts: {scroll: 'top'|'restore'|'keep', focus: false, initial} */
  App.render = function render(opts = {}) {
    const main = App.layout && App.layout.main;
    if (!main) return;
    if (rendering) { again = opts; return; }
    const hash = location.hash || '#/today';
    if (!hash.startsWith('#/')) return;
    const full = hash.slice(1);
    const path = full.split('?')[0].replace(/\/+$/, '') || '/today';
    const same = path === lastPath;
    const mode = opts.scroll || (same ? 'keep' : 'restore');
    const keepY = window.scrollY;
    const active = document.activeElement;
    const hadFocusInMain = !!(active && main.contains(active));
    const focusKey = same && hadFocusInMain ? (active.id || active.getAttribute('data-focus-key')) : null;

    rendering = true;
    try {
      if (lastPath && !same) saveScroll(lastPath);
      const fns = leave; leave = [];
      for (const fn of fns) { try { fn(); } catch (e) { console.error(e); } }
      ui.setToc(null);
      if (!same && ui.closeAll) ui.closeAll({ restoreFocus: false });
      if (App.code && App.code._forgetDetached) setTimeout(App.code._forgetDetached, 0);
      const m = App.match(path);
      main.replaceChildren();
      main.removeAttribute('aria-busy');
      main.dataset.route = m ? m.route.pattern : 'not-found';
      lastPath = path; lastFull = full;
      const tab = tabFor(path, m && m.route);
      const after = () => {
        if (App.code && App.code.enhance) App.code.enhance(main);
        setTitle(m, m && m.params);
        // focus
        if (focusKey) { const el = document.getElementById(focusKey) || App.$(`[data-focus-key="${CSS.escape(focusKey)}"]`, main); if (el) ui.focus(el); }
        else if (opts.focus !== false && !opts.initial && (!same || hadFocusInMain)) ui.focus(App.$('h1', main) || main);
      };
      if (!m) { main.appendChild(notFound(path)); after(); }
      else {
        let out;
        try { out = m.route.handler(m.params, main); } catch (e) { console.error(e); main.replaceChildren(errorPage(e)); out = null; }
        if (out && typeof out.then === 'function') {
          main.setAttribute('aria-busy', 'true');
          out.then((node) => {
            if (lastPath !== path) return;
            if (node instanceof Node) main.appendChild(node);
            main.removeAttribute('aria-busy');
            after(); scroll(mode, path, keepY);
          }, (e) => { console.error(e); if (lastPath === path) { main.replaceChildren(errorPage(e)); main.removeAttribute('aria-busy'); after(); } });
        } else {
          if (out instanceof Node && out.parentNode !== main) main.appendChild(out);
          after();
        }
      }
      ui.setActive({ path, tab });
      scroll(mode, path, keepY);
      // Remember the last screen (reopening the file returns here).
      const st = App.store.state;
      if (st && st.ui.route !== '#' + full && path !== '/welcome') App.store.update((s) => { s.ui.route = '#' + full; }, { what: 'route', silent: true });
      App.emit('route', { path, full, params: m ? m.params : {}, pattern: m ? m.route.pattern : null, tab, query: App.query() });
    } finally {
      rendering = false;
    }
    if (again) { const o = again; again = null; App.render(o); }
  };

  function scroll(mode, path, keepY) {
    if (mode === 'keep') { window.scrollTo(0, keepY); return; }
    const y = mode === 'top' ? 0 : ((App.store.state && App.store.state.ui.scroll) || {})[path] || 0;
    window.scrollTo(0, y);
    if (y) requestAnimationFrame(() => { if (lastPath === path && Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
  }

  App.router = {
    tabFor,
    lastPath: () => lastPath,
    /** Start routing: choose the first screen (welcome for new learners, else the last screen) and render it. */
    start() {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      const st = App.store.state;
      const hs = location.hash;
      if (!hs || hs === '#' || hs === '#/') {
        let target = '#/today';
        if (!st.profile.onboarded && App.match('/welcome')) target = '#/welcome';
        else if (st.ui.route && /^#\//.test(st.ui.route) && App.match(st.ui.route.slice(1).split('?')[0])) target = st.ui.route;
        try { history.replaceState(null, '', target); } catch (e) { location.replace(target); return; }
      } else if (!hs.startsWith('#/')) {
        try { history.replaceState(null, '', st.ui.route && st.ui.route.startsWith('#/') ? st.ui.route : '#/today'); } catch (e) { /* keep */ }
      }
      window.addEventListener('hashchange', () => {
        const cur = location.hash;
        if (cur && !cur.startsWith('#/')) {
          // An in-page anchor reached the URL: jump to it and put the route back.
          jumpTo(decodeURIComponent(cur.slice(1)));
          try { history.replaceState(null, '', '#' + (lastFull || '/today')); } catch (e) { /* ignore */ }
          return;
        }
        const mode = fresh && fresh === cur ? 'top' : 'restore';
        fresh = null;
        App.render({ scroll: mode });
      });
      App.render({ initial: true, scroll: 'restore' });
    },
  };

  // Re-render the screen when the whole state changed under it.
  App.on('change', (what) => {
    if (!lastPath) return;
    if (what === 'import' || what === 'undo' || what === 'reset') setTimeout(() => App.render({ scroll: 'keep', focus: false }), 0);
  });
  // 01-store adopts another tab's save and emits 'storage-sync'; this listener runs after it.
  App.on('storage-sync', () => { synced = true; });
  window.addEventListener('storage', (e) => {
    if (!synced) return;
    synced = false;
    if (!lastPath || e.key !== App.KEY) return;
    let same = false;
    try { same = withoutUi(e.oldValue) === withoutUi(e.newValue); } catch (err) { same = false; }
    if (same) return;
    const a = document.activeElement;
    const typing = a && App.layout.main && App.layout.main.contains(a) && (a.matches('input, textarea, select, [contenteditable="true"]'));
    if (typing || ui.isModalOpen()) {
      ui.toast('Your progress changed in another tab.', { kind: 'info', action: { label: 'Show it', fn: () => App.render({ scroll: 'keep' }) } });
    } else {
      App.render({ scroll: 'keep', focus: false });
      ui.toast('Updated with progress from another tab.', { kind: 'info', timeout: 4000 });
    }
  });
  App.on('revision', () => { if (lastPath) App.render({ scroll: 'keep', focus: false }); });
})();

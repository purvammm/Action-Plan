/* SD.router: hash routes (#/name/arg1/arg2?key=value#anchor) with render functions and cleanup.
   register("plan", render, { title, nav }) — the longest registered prefix wins, so "settings/sources" and
   "settings" can both exist. render(root, args, ctx) gets the <main> element, the remaining path segments
   (decoded) and ctx = { name, query, anchor, hash, initial }; it may return a cleanup function. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html } = U;

  const routes = new Map();
  const scrollMem = new Map();
  let current = null;       // { name, args, query, anchor, hash, route }
  let cleanup = null;
  let navKind = 'push';     // "push" (link or go) or "pop" (back/forward)
  let rendering = false;
  let renderCount = 0;

  /** Splits a hash into { path: [segments], query: {}, anchor }. */
  function parse(hash) {
    let h = String(hash || '').replace(/^#/, '');
    let anchor = null;
    const ai = h.indexOf('#');
    if (ai >= 0) { anchor = decodeURIComponent(h.slice(ai + 1)); h = h.slice(0, ai); }
    let query = {};
    const qi = h.indexOf('?');
    if (qi >= 0) {
      for (const part of h.slice(qi + 1).split('&')) {
        if (!part) continue;
        const [k, v] = part.split('=');
        query[decodeURIComponent(k)] = v == null ? '' : decodeURIComponent(v.replace(/\+/g, ' '));
      }
      h = h.slice(0, qi);
    }
    const path = h.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).map((s) => {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    });
    return { path, query, anchor };
  }
  function match(path) {
    for (let n = path.length; n >= 1; n--) {
      const name = path.slice(0, n).join('/');
      if (routes.has(name)) return { route: routes.get(name), args: path.slice(n) };
    }
    return null;
  }
  /** "#/learn/m03/m03-l4" from ("learn", "m03", "m03-l4"). */
  const href = (name, ...args) => '#/' + [name].concat(args.filter((a) => a != null && a !== '').map((a) => encodeURIComponent(a))).join('/');

  // Routes another build step adds (shown in dev builds when they are missing).
  const LATER = {
    learn: 'Learn', lab: 'Labs', review: 'Reviews', checkpoint: 'Checkpoints', quiz: 'Quizzes', practice: 'Practice',
    sim: 'Simulators', canvas: 'The design canvas', projects: 'Projects', interview: 'Interview', reference: 'Reference',
    glossary: 'The glossary', numbers: 'Numbers to know', commands: 'The command reference',
  };

  function renderNotFound(rootEl, args, ctx) {
    const seg = ctx.path[0] || '';
    const dev = !!(SD.C && SD.C.meta && SD.C.meta.dev);
    const later = LATER[seg];
    const links = html`<ul class="link-list">
      <li><a href="#/today">${SD.ui.icon('today')}Today</a></li>
      <li><a href="#/plan">${SD.ui.icon('plan')}Plan</a></li>
      <li><a href="#/learn">${SD.ui.icon('learn')}Learn</a></li>
      <li><a href="#/settings">${SD.ui.icon('settings')}Settings</a></li></ul>`;
    let body;
    if (dev && later) {
      const step = seg === 'sim' || seg === 'canvas'
        ? html`The course-screens step (<code>src/app/30-…</code> to <code>59-…</code>) registers <code>${ctx.hash}</code>, with the widgets from <code>src/app/60-…</code> to <code>79-…</code>.`
        : html`The course-screens step (<code>src/app/30-…</code> to <code>59-…</code>) registers <code>${ctx.hash}</code>.`;
      body = html`<p class="lead">${later} is not part of this build. ${step}</p>
        <p class="muted">This note appears only in development builds.</p>`;
    } else {
      body = html`<p class="lead">No page matches <code>${ctx.hash || '#/'}</code>. The link may be out of date.</p>`;
    }
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: dev && later ? 'Development build' : 'Error 404', title: dev && later ? `${later}: not in this build` : 'Page not found' })}
      <div class="card not-found" data-testid="not-found">${body}<h2 class="h-sub">Go to</h2>${links}
      <p>${SD.ui.button({ label: 'Search the course', icon: 'search', kind: 'secondary', act: 'open-search' })}</p></div>`);
  }

  function setTitle(t) {
    const base = (SD.C && SD.C.meta && SD.C.meta.title ? SD.C.meta.title.split(':')[0] : 'System Design Blueprint');
    document.title = t ? `${t} · ${base}` : base;
  }

  function errorView(rootEl, e) {
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: 'Error', title: 'This page could not be shown' })}
      <div class="card"><p>Something went wrong while drawing this page. Your progress is safe.</p>
      <pre class="error-text">${String(e && (e.stack || e.message) || e).slice(0, 1200)}</pre>
      <p>${SD.ui.button({ label: 'Go to Today', href: '#/today', kind: 'primary' })}</p></div>`);
  }

  function handle(opts) {
    opts = opts || {};
    if (rendering) return;
    const main = document.getElementById('main');
    if (!main) return;
    const hash = location.hash || '';
    if (hash.length > 1 && !hash.startsWith('#/')) {
      // An in-page anchor such as #main: keep the current route and scroll to the element.
      const t = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (current) {
        history.replaceState(null, '', current.hash.split('#').slice(0, 2).join('#') + (t && t.id !== 'main' ? `#${t.id}` : ''));
        if (t) { t.scrollIntoView({ block: 'start' }); if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
        return;
      }
      history.replaceState(null, '', api.defaultRoute());
      handle(opts);
      return;
    }
    const p = parse(hash);
    if (!p.path.length) { api.go(api.defaultRoute(), { replace: true }); return; }
    rendering = true;
    if (current && !opts.keepScroll) scrollMem.set(current.hash, root.scrollY);
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    if (SD.embeds && SD.embeds.cleanup) SD.embeds.cleanup(main);
    if (SD.layout && SD.layout.beforeRoute) SD.layout.beforeRoute();
    const m = match(p.path);
    const route = m ? m.route : { name: '404', render: renderNotFound, title: 'Page not found', nav: p.path[0] };
    const args = m ? m.args : p.path.slice(1);
    const ctx = { name: route.name, path: p.path, query: p.query, anchor: p.anchor, hash, initial: renderCount === 0 };
    current = { name: route.name, args, query: p.query, anchor: p.anchor, hash, route };
    main.innerHTML = '';
    main.className = 'main' + (route.cls ? ' ' + route.cls : '');
    main.dataset.route = route.name;
    try {
      let r;
      try { r = route.render(main, args, ctx); } catch (e) { console.error(e); errorView(main, e); }
      cleanup = typeof r === 'function' ? r : null;
      let title = route.title;
      try { if (typeof title === 'function') title = title(args, ctx); } catch (e) { title = ''; }
      setTitle(title);
      if (SD.layout && SD.layout.setActive) SD.layout.setActive(route.nav || route.name.split('/')[0]);
      if (SD.embeds && SD.embeds.hydrate && route.hydrate !== false) SD.embeds.hydrate(main);
    } catch (e) {
      console.error(e);
    } finally {
      rendering = false;
    }
    renderCount++;
    // Scroll: restore on reopen, back/forward or refresh; top for new navigation; anchors scroll into view.
    const restore = opts.scroll != null ? opts.scroll : opts.keepScroll != null ? opts.keepScroll : navKind === 'pop' ? scrollMem.get(hash) : null;
    if (p.anchor) {
      const t = document.getElementById(p.anchor);
      if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start' }));
    } else if (restore != null) {
      restoreScroll(restore);
    } else {
      root.scrollTo(0, 0);
    }
    if (!ctx.initial && !opts.keepScroll && opts.focus !== false) focusHeading(main);
    navKind = 'pop';
    if (SD.store && SD.store.data && route.name !== '404') {
      SD.store.data.last = { route: hash, scroll: restore || 0 };
      SD.store.touch();
    }
    if (SD.bus) SD.bus.emit('route', current);
  }
  function restoreScroll(y) {
    root.scrollTo(0, y);
    // Content such as diagrams may grow after the first frame: try again shortly, but only while the page
    // was too short to reach y and the learner has not scrolled since.
    let reached = root.scrollY;
    requestAnimationFrame(() => {
      if (root.scrollY !== reached || reached >= y - 4) return;
      root.scrollTo(0, y);
      reached = root.scrollY;
      setTimeout(() => { if (root.scrollY === reached && reached < y - 4) root.scrollTo(0, y); }, 250);
    });
  }
  function focusHeading(main) {
    const h = main.querySelector('#page-title') || main.querySelector('h1');
    const el = h || main;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  const api = {
    parse, match, href, setTitle,
    /** register(name, render, { title: string | (args, ctx) => string, nav: navId, cls, hydrate: false }) */
    register(name, render, opts) {
      routes.set(name, Object.assign({ name, render }, opts || {}));
      if (SD.isReady && current && current.route && current.route.name === '404') handle({ keepScroll: root.scrollY });
    },
    has: (name) => routes.has(name),
    names: () => Array.from(routes.keys()),
    /** Navigates to a hash ("#/plan" or "/plan"). { replace: true } replaces the history entry. */
    go(hash, opts) {
      opts = opts || {};
      hash = String(hash || '');
      if (!hash.startsWith('#')) hash = '#' + (hash.startsWith('/') ? '' : '/') + hash;
      navKind = 'push';
      if (opts.replace) {
        history.replaceState(null, '', hash);
        handle(opts);
      } else if (location.hash === hash) {
        handle(opts);
      } else {
        location.hash = hash;
      }
    },
    current: () => current,
    /** Re-renders the current route and keeps the scroll position. */
    refresh() { handle({ keepScroll: root.scrollY }); },
    defaultRoute() {
      const d = SD.store && SD.store.data;
      if (!d || !d.profile.onboarded) return '#/welcome';
      const last = d.last && d.last.route;
      return last && last !== '#/welcome' ? last : '#/today';
    },
    /** Starts listening (called by boot). */
    start(opts) {
      root.addEventListener('hashchange', () => handle());
      document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const href = a.getAttribute('href');
        if (href.startsWith('#/')) { navKind = 'push'; return; }
        // In-page links (the skip link, "On this page", heading anchors in content) never change the route.
        if (href.length < 2) return;
        e.preventDefault();
        const t = document.getElementById(decodeURIComponent(href.slice(1)));
        if (!t) return;
        if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
        t.scrollIntoView({ block: 'start', behavior: SD.ui.reducedMotion && !SD.ui.reducedMotion() ? 'smooth' : 'auto' });
        t.focus({ preventScroll: true });
        if (t.id !== 'main' && current) history.replaceState(null, '', `${current.hash.split('#').slice(0, 2).join('#')}#${t.id}`);
      }, true);
      if (SD.store) SD.store.on('flush', () => { if (current && SD.store.data.last) SD.store.data.last.scroll = Math.round(root.scrollY); });
      handle(opts || {});
    },
  };
  SD.router = api;
  SD.screens = SD.screens || {};
  SD.screens.notFound = renderNotFound;
})(typeof window !== 'undefined' ? window : globalThis);

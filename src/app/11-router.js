// Hash router: patterns like '#/learn/:m/:lesson'. Each view renders into
// <main> and may return a cleanup function. Scroll position is restored per
// route, and the last route is saved for the next visit.

const Router = (() => {
  const routes = [];
  let cleanup = null;
  let current = '';
  function route(pattern, render, { title } = {}) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
    routes.push({ pattern, re, keys, render, title });
  }
  // Static segments win over parameters: '#/learn/:m/closing' beats '#/learn/:m/:lesson'.
  const specificity = (r) => r.pattern.split('/').map((seg) => (seg.startsWith(':') ? '1' : '0')).join('');
  function match(hash) {
    const ordered = [...routes].sort((a, b) => a.keys.length - b.keys.length || (specificity(a) < specificity(b) ? -1 : 1));
    for (const r of ordered) {
      const m = r.re.exec(hash);
      if (m) return { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
    }
    return null;
  }
  const saveScroll = U.debounce(() => {
    if (!current) return;
    const sc = Store.state.ui.scroll || {};
    sc[current] = Math.round(window.scrollY);
    const keys = Object.keys(sc);
    if (keys.length > 60) delete sc[keys[0]];
    Store.state.ui.scroll = sc;
    Store.save();
  }, 250);
  window.addEventListener('scroll', saveScroll, { passive: true });

  function render(restoreScroll = true) {
    let hash = location.hash || '#/today';
    if (!Store.state.profile.onboarded && !hash.startsWith('#/welcome') && !hash.startsWith('#/dev')) {
      location.replace('#/welcome');
      return;
    }
    // in-page anchors (#id) inside a view are not routes
    if (!hash.startsWith('#/')) return;
    const [path, qs] = hash.split('?');
    const found = match(path) || match('#/notfound');
    found.params.q = new URLSearchParams(qs || '');
    if (cleanup) {
      try {
        cleanup();
      } catch (e) {
        console.error(e);
      }
      cleanup = null;
    }
    const main = Layout.main;
    main.replaceChildren();
    Layout.setToc(null);
    Layout.closeDrawers();
    current = hash;
    try {
      const ret = found.r.render(found.params, main, hash);
      cleanup = typeof ret === 'function' ? ret : ret && ret.cleanup ? ret.cleanup : null;
    } catch (e) {
      console.error(e);
      main.replaceChildren(errorCard(e));
    }
    UI.enhance(main);
    Layout.markCurrent(path);
    // ?s=<section id> scrolls to a section of the page (used by session steps)
    const target = found.params.q.get('s');
    if (target) {
      requestAnimationFrame(() => {
        const el = document.getElementById(target) || main.querySelector(`[data-section="${target}"]`);
        if (el) {
          el.scrollIntoView({ block: 'start' });
          const f = el.querySelector('h2, h3, button, a, input, textarea');
          f && f.focus({ preventScroll: true });
        }
      });
      restoreScroll = false;
    }
    const h1 = main.querySelector('h1');
    document.title = `${h1 ? h1.textContent.trim() + ' · ' : ''}Spring Boot and Microservices`;
    Store.state.ui.route = hash;
    Store.save();
    if (!target) {
      const y = restoreScroll ? Store.state.ui.scroll?.[hash] || 0 : 0;
      requestAnimationFrame(() => window.scrollTo(0, y));
      if (!restoreScroll) main.focus({ preventScroll: true });
    }
  }
  function errorCard(e) {
    return h('div', { class: 'card error-card', role: 'alert' }, h('h1', { text: 'Something went wrong on this page' }), h('p', { text: 'The rest of the course still works. Try another page, or reload. If it keeps happening, export your progress from Settings first.' }), h('pre', { class: 'small', style: 'white-space:pre-wrap', text: String(e && e.message ? e.message : e) }), h('div', { class: 'btn-row' }, h('a', { class: 'btn btn-primary', href: '#/today', text: 'Go to Today' })));
  }
  // New pages open at the top; the saved scroll position is restored when the
  // file is reopened (boot) or the current view is refreshed in place.
  window.addEventListener('hashchange', () => render(false));
  function go(hash) {
    if (location.hash === hash) render(false);
    else location.hash = hash;
  }
  return { route, go, render, refresh: () => render(true), get current() { return current; }, errorCard };
})();

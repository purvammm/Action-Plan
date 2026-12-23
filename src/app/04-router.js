/* Hash router (#/today, #/learn/m03/l2?part=quick). Views register with App.route(pattern, handler, opts)
   at load time; the router starts in App.boot().

   Patterns: '/today', '/session/:sid', '/learn/:module/:lesson', '/reference/*' (rest in params.rest).
   The most specific matching pattern wins (static segments beat parameters, wildcards come last); a later
   registration of the same pattern replaces the earlier one, so round 2 can replace the core's index views.

   handler(ctx) renders synchronously into ctx.el (an empty <div id="view">) and may return a cleanup
   function (or an object with destroy()), called before the next view renders.
     ctx = { el, params, query, path, hash, pattern, why: 'initial'|'link'|'back'|'refresh'|'replace' }
   opts = { tab: 'today'|'learn'|'practice'|'progress'|'more', nav: 'plan'|'notes'|…, title, wide: bool }

   Scroll: leaving a view saves its scroll position (state.ui.scroll[hash]); the initial load and
   back/forward restore it, in-app links start at the top. The last route is saved (state.ui.route), so
   reopening the file returns to it. Focus moves to the new view's <h1> after in-app navigation. */
(function () {
  'use strict';
  var routes = [];
  var order = 0;
  var current = null;
  var started = false;
  var fromLink = false;
  var tocObserver = null;
  var SCROLL_KEEP = 20;

  function compile(pattern) {
    var p = String(pattern || '/').replace(/^#/, '');
    if (p.charAt(0) !== '/') p = '/' + p;
    p = p.replace(/\/+$/, '') || '/';
    var parts = p === '/' ? [] : p.slice(1).split('/');
    var keys = [];
    var score = 0;
    var rest = false;
    var src = parts.map(function (seg) {
      if (seg === '*') { rest = true; keys.push('rest'); return '(?:/(.*))?'; }
      if (seg.charAt(0) === ':') { keys.push(seg.slice(1)); score += 2; return '/([^/]+)'; }
      score += 3;
      return '/' + seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    return { pattern: p, re: new RegExp('^' + (src || '/') + (rest || !src ? '' : '/?') + '$'), keys: keys, score: score * 10 + parts.length - (rest ? 25 : 0) };
  }

  function dec(s) { try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch (e) { return String(s); } }

  // '#/learn/m03/l2?part=quick' -> { path: '/learn/m03/l2', query: { part: 'quick' } }
  function parse(hash) {
    var h = String(hash || '').replace(/^#/, '');
    var qi = h.indexOf('?');
    var path = (qi >= 0 ? h.slice(0, qi) : h).replace(/\/+$/, '') || '/';
    if (path.charAt(0) !== '/') path = '/' + path;
    var query = {};
    (qi >= 0 ? h.slice(qi + 1) : '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      query[dec(i >= 0 ? kv.slice(0, i) : kv)] = i >= 0 ? dec(kv.slice(i + 1)) : '';
    });
    return { path: path, query: query };
  }

  function match(path) {
    for (var i = 0; i < routes.length; i += 1) {
      var r = routes[i];
      var m = r.re.exec(path);
      if (!m) continue;
      var params = {};
      r.keys.forEach(function (k, j) { params[k] = m[j + 1] === undefined ? '' : dec(m[j + 1]); });
      return { route: r, params: params };
    }
    return null;
  }

  // Registers (or replaces) a route. Returns the compiled route.
  App.route = function (pattern, handler, opts) {
    if (typeof handler !== 'function') throw new Error('App.route(' + pattern + ') needs a handler function');
    var c = compile(pattern);
    c.handler = handler;
    c.opts = opts || {};
    c.order = order++;
    routes = routes.filter(function (r) { return r.pattern !== c.pattern; });
    routes.push(c);
    routes.sort(function (a, b) { return b.score - a.score || b.order - a.order; });
    return c;
  };
  App.routes = function () { return routes.map(function (r) { return { pattern: r.pattern, tab: r.opts.tab || null, title: r.opts.title || null }; }); };
  App.parseHash = parse;
  App.matchRoute = function (hash) { var p = parse(hash); var m = match(p.path); return m ? { pattern: m.route.pattern, params: m.params, query: p.query } : null; };
  App.current = function () { return current ? { hash: current.hash, path: current.path, params: current.params, query: current.query, pattern: current.pattern, tab: current.tab } : null; };

  // Which bottom tab / sidebar item a path belongs to.
  var TAB_OF = { today: 'today', session: 'today', welcome: 'today', learn: 'learn', practice: 'practice', progress: 'progress' };
  function tabFor(path, opts) {
    if (opts && opts.tab) return opts.tab;
    var first = path.split('/')[1] || 'today';
    return TAB_OF[first] || 'more';
  }
  function navFor(path, opts) { return (opts && opts.nav) || path.split('/')[1] || 'today'; }

  // ---------------------------------------------------------------- titles and "On this page"
  App.setTitle = function (text) {
    var base = (App.course && App.course.data().meta && App.course.data().meta.shortTitle) || 'AWS Solutions Architecture';
    document.title = text ? text + ' · ' + base : ((App.course && App.course.data().meta.title) || base);
  };

  function reducedMotion() { return typeof Widgets !== 'undefined' && Widgets.reducedMotion ? Widgets.reducedMotion() : false; }

  // headings: [{ id, text, level }] (ids of elements in the current view), or null to hide the list.
  App.onThisPage = function (list) {
    var toc = document.getElementById('toc');
    var shell = document.getElementById('shell');
    if (!toc || !shell) return;
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    toc.innerHTML = '';
    if (!list || !list.length) { toc.hidden = true; shell.classList.remove('has-toc'); return; }
    var links = {};
    var ol = U.h('ol');
    list.forEach(function (x) {
      if (!x || !x.id) return;
      var a = U.h('a', { href: current ? current.hash : '#/today', 'data-target': x.id }, x.text);
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var t = document.getElementById(x.id);
        if (!t) return;
        t.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
        if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
        t.focus({ preventScroll: true });
      });
      links[x.id] = a;
      ol.appendChild(U.h('li', { class: 'lvl-' + (x.level || 2) }, a));
    });
    toc.appendChild(U.h('p', { class: 'toc-title', 'aria-hidden': 'true' }, 'On this page'));
    toc.appendChild(ol);
    toc.hidden = false;
    shell.classList.add('has-toc');
    if (typeof IntersectionObserver === 'function') {
      tocObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          Object.keys(links).forEach(function (id) { links[id].classList.toggle('is-active', id === en.target.id); });
        });
      }, { rootMargin: '-10% 0px -75% 0px' });
      Object.keys(links).forEach(function (id) { var t = document.getElementById(id); if (t) tocObserver.observe(t); });
    }
  };

  // ---------------------------------------------------------------- scroll memory
  // Route and scroll writes are skipped while an unreadable earlier save is only kept in memory (too large
  // to copy into the new state), so merely opening a page never overwrites it in storage.
  function uiWritable() {
    var st = App.store && App.store();
    if (!st || !App.state) return false;
    return !(st.unreadable() && !App.state.recovered);
  }
  function saveScroll(hash) {
    if (!App.state || !hash || !uiWritable()) return;
    var y = Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0));
    var sc = App.state.ui.scroll || {};
    if ((sc[hash] || 0) === y) return;
    App.update(function (s) {
      var m = s.ui.scroll || (s.ui.scroll = {});
      delete m[hash];
      if (y > 0) m[hash] = y;
      var keys = Object.keys(m);
      while (keys.length > SCROLL_KEEP) { delete m[keys.shift()]; }
    }, 'ui');
  }
  App.saveScroll = function () { if (current) saveScroll(current.hash); };

  // ---------------------------------------------------------------- built-in views
  function notFound(ctx) {
    var h = U.h;
    App.setTitle('Page not found');
    ctx.el.appendChild(h('div', { class: 'stack-lg stack' },
      UI.pageHead({ eyebrow: 'Not found', title: 'This page is not in the course', lede: 'The address ' + ctx.hash + ' does not match a page in this build. It may come from an older bookmark, or from a part of the course that is not included yet.' }),
      UI.emptyState({ title: 'Where would you like to go?', body: 'Everything else works as usual, and your progress is safe.',
        actions: [{ label: 'Today', href: '#/today', primary: true }, { label: 'Learn', href: '#/learn' }, { label: 'Plan', href: '#/plan' },
          { label: 'Search the course', onClick: function () { if (App.search) App.search.open(); } }] })));
  }
  function errorView(ctx, err) {
    var h = U.h;
    ctx.el.innerHTML = '';
    App.setTitle('Something went wrong');
    ctx.el.appendChild(h('div', { class: 'stack' },
      UI.pageHead({ eyebrow: 'Error', title: 'This page could not be shown', lede: 'The page hit an error while drawing. Your progress is saved; other pages still work.' }),
      h('div', { class: 'card stack-sm stack' }, h('p', { class: 'small' }, h('strong', null, 'Details: '), String(err && err.message || err)),
        h('div', { class: 'row' }, UI.button('Go to Today', { href: '#/today', kind: 'primary' }), UI.button('Reload the page', { onClick: function () { location.reload(); } })))));
  }

  // ---------------------------------------------------------------- rendering
  function runCleanup(c) {
    if (c && typeof c.cleanup === 'function') { try { c.cleanup(); } catch (e) { if (window.console) console.error(e); } }
    if (c) c.cleanup = null;
  }

  function render(hash, why) {
    var view = document.getElementById('view');
    if (!view) return;
    var parsed = parse(hash);
    var m = match(parsed.path);
    if (current && why !== 'refresh') saveScroll(current.hash);
    runCleanup(current);
    App.onThisPage(null);
    if (typeof Blocks !== 'undefined' && Blocks && typeof Blocks.unmount === 'function') { try { Blocks.unmount(view); } catch (e) { /* renderer cleanup is best effort */ } }
    view.innerHTML = '';
    view.className = 'view' + (m && m.route.opts.wide ? ' view-wide' : '');
    var opts = m ? m.route.opts : {};
    var ctx = { el: view, params: m ? m.params : {}, query: parsed.query, path: parsed.path, hash: hash, pattern: m ? m.route.pattern : null, why: why };
    current = { hash: hash, path: parsed.path, query: parsed.query, params: ctx.params, pattern: ctx.pattern, tab: tabFor(parsed.path, opts), nav: navFor(parsed.path, opts), cleanup: null };
    var titleBefore = document.title;
    try {
      var r = m ? m.route.handler(ctx) : notFound(ctx);
      if (r && r.nodeType) view.appendChild(r);
      else if (typeof r === 'function') current.cleanup = r;
      else if (r && typeof r.destroy === 'function') current.cleanup = function () { r.destroy(); };
    } catch (e) {
      if (window.console) console.error('View failed: ' + hash, e);
      errorView(ctx, e);
    }
    if (document.title === titleBefore || why === 'initial') {
      var h1 = view.querySelector('h1');
      if (opts.title || h1) App.setTitle(opts.title || (h1 && h1.textContent.trim()));
    }
    App.emit('route', App.current());
    if (App.state && m && !opts.noSave && App.state.ui.route !== hash && uiWritable()) App.update(function (s) { s.ui.route = hash; }, 'ui');

    if (why === 'refresh') return;
    var y = 0;
    if (!fromLink && App.state && App.state.ui.scroll) y = App.state.ui.scroll[hash] || 0;
    fromLink = false;
    window.scrollTo(0, y);
    if (why !== 'initial') {
      var target = view.querySelector('h1') || document.getElementById('main');
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    }
  }

  function onHashChange() {
    var hash = location.hash;
    if (!/^#\//.test(hash)) {
      // An in-page anchor (for example the skip link without script): scroll to it and keep the route.
      var id = hash.slice(1);
      var el = id && document.getElementById(id);
      if (el && current) { history.replaceState(null, '', current.hash); el.focus && el.focus(); return; }
      App.navigate('#/today', { replace: true });
      return;
    }
    if (current && hash === current.hash) return;
    render(hash, fromLink ? 'link' : 'back');
  }

  // Goes to a route. opts: { replace: true } (no new history entry), { keepScroll: true }.
  App.navigate = function (hash, opts) {
    opts = opts || {};
    if (!hash) return;
    hash = String(hash);
    if (hash.charAt(0) !== '#') hash = '#' + (hash.charAt(0) === '/' ? '' : '/') + hash;
    fromLink = !opts.keepScroll;
    if (!started) { try { history.replaceState(null, '', hash); } catch (e) { location.hash = hash; } return; }
    if (opts.replace) {
      try { history.replaceState(null, '', hash); } catch (e) { /* file:// quirks: fall through to render */ }
      render(hash, 'replace');
      return;
    }
    if (location.hash === hash) { render(hash, 'link'); return; }
    location.hash = hash;
  };

  // Re-renders the current view in place (keeps the scroll position and does not move focus).
  App.refresh = function () {
    if (!current) return;
    var y = window.scrollY;
    var active = document.activeElement;
    var activeId = active && active.id;
    render(current.hash, 'refresh');
    window.scrollTo(0, y);
    if (activeId) { var again = document.getElementById(activeId); if (again && again !== document.activeElement) { try { again.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
  };

  App.router = {
    // initial: the hash to open when the address has no route ('#/today' by default)
    start: function (opts) {
      if (started) return;
      started = true;
      opts = opts || {};
      document.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null;
        if (!a || a.target === '_blank') return;
        fromLink = true;
        if (a.getAttribute('href') === location.hash) { e.preventDefault(); render(location.hash, 'link'); }
      }, true);
      window.addEventListener('hashchange', onHashChange);
      var h = location.hash;
      if (!/^#\//.test(h)) {
        h = opts.initial || '#/today';
        try { history.replaceState(null, '', h); } catch (e) { /* keep the address as it is */ }
      }
      render(h, 'initial');
    },
    parse: parse,
    started: function () { return started; }
  };
})();

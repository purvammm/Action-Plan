/* Boot. Owned by shell-core, who replaces the minimal layout below with the full shell
 * (sidebar, top bar, bottom tabs, focus and scroll management). */
'use strict';
(function () {
  const App = window.App;
  App.layout = App.layout || { main: null };
  App.render = App.render || function () {
    const path = App.currentPath();
    const m = App.match(path);
    const main = App.layout.main;
    if (!main) return;
    main.innerHTML = '';
    if (!m) { main.appendChild(App.h('div.page', App.h('h1', 'Page not found'), App.h('p', App.h('a', { href: '#/today' }, 'Go to Today')))); return; }
    const node = m.route.handler(m.params, main);
    if (node) main.appendChild(node);
    document.title = (m.route.opts.title ? m.route.opts.title + ' · ' : '') + 'Docker & Kubernetes course';
    if (App.code && App.code.enhance) App.code.enhance(main);
    App.emit('route', { path, params: m.params });
  };
  function boot() {
    const root = document.getElementById('app');
    if (!App.C) { root.innerHTML = '<p class="boot error">The course data could not be read. Rebuild the file with node tools/build.mjs.</p>'; return; }
    App.store.load();
    if (App.ui && App.ui.mountLayout) App.ui.mountLayout(root);
    else { root.innerHTML = ''; App.layout.main = App.h('main#main', { tabindex: '-1' }); root.appendChild(App.layout.main); }
    window.addEventListener('hashchange', () => App.render());
    if (!location.hash) location.replace('#/today');
    App.render();
    App.ready = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

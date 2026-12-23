/* Boot. Runs after every other file has registered its routes and widgets.
 * 1. While the script runs (before the first paint): load progress and apply theme, text size and motion settings.
 * 2. On DOMContentLoaded: build the layout, choose the first screen (Welcome for new learners when no screen
 *    is named in the URL, else the last screen), render it, then set App.ready = true and emit 'ready'.
 * Any failure shows a readable message instead of a blank page. Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  let loaded = false;
  function fail(root, msg, e) {
    if (e) console.error(e);
    root.replaceChildren(App.h('div.boot.boot-error', { role: 'alert' },
      App.h('h1', 'The course could not start'),
      App.h('p', msg),
      e ? App.h('p.muted', App.h('code', String((e && e.message) || e))) : null));
  }
  try {
    if (App.C) { App.store.load(); loaded = true; App.prefs.apply(); }
  } catch (e) { console.error(e); }

  function boot() {
    const root = document.getElementById('app');
    if (!App.C) { fail(root, 'The course data inside this file could not be read. Rebuild it with node tools/build.mjs, or download a fresh copy.', App.bootError); App.ready = true; return; }
    try {
      if (!loaded) { App.store.load(); App.prefs.apply(); }
      const st = App.store.state;
      App.plan.previousVisit = st.ui.lastSeen || null;
      if (st.ui.lastSeen !== App.util.dayKey()) App.store.update((s) => { s.ui.lastSeen = App.util.dayKey(); }, { what: 'visit', silent: true });
      App.ui.mountLayout(root);
      root.removeAttribute('aria-live');
      App.router.start();
    } catch (e) {
      fail(root, 'Something went wrong while starting. Your saved progress has not been changed.', e);
    }
    App.ready = true;
    App.emit('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

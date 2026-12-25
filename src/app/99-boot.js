/* 99-boot.js — runs last: build the shell, then start the router. */
(function () {
  'use strict';
  const GA = window.GA;
  function boot() {
    try {
      GA.layout.init();
      if (!GA.store.state.profile.onboarded && !/^#\/(welcome|settings|learn|reference|interview|practice|projects)/.test(location.hash)) {
        history.replaceState(null, '', '#/welcome');
      }
      GA.router.start();
      GA.emit('ready');
    } catch (e) {
      console.error(e);
      const app = document.getElementById('app');
      if (app) app.innerHTML = '<div style="padding:2rem;max-width:40rem;margin:auto"><h1>The course could not start</h1><p>' + GA.esc(e && e.message || e) + '</p></div>';
    }
  }
  // The app code may run after DOMContentLoaded (the start-up script unpacks the data first). Widgets are
  // concatenated after this file in the same script, so start on a microtask: by then every widget has registered.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else Promise.resolve().then(boot);
})();

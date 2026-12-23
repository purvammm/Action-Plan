/* Boot. tools/build.mjs calls App.boot() once, after every app and content script has run, so COURSE is
   complete and every route (core and round 2) is registered. Order: store → frame → lifecycle → router.
   First run (profile not set up) opens #/welcome unless the address already names another screen. */
(function () {
  'use strict';

  // Celebrate a module, phase or the whole plan when a lesson completion (or a placement test-out)
  // finishes it. App.sessions.finish() celebrates its own changes; App.celebrate ignores repeats.
  var snap = null;
  function snapshot() {
    var p = App.plan();
    var mods = {};
    var phs = {};
    Object.keys(p.modules).forEach(function (k) { mods[k] = p.modules[k].complete; });
    Object.keys(p.phases).forEach(function (k) { phs[k] = p.phases[k].complete; });
    return { mods: mods, phs: phs, remaining: p.remaining, total: p.sessions.length };
  }
  function compare() {
    var before = snap;
    snap = snapshot();
    if (!before) return;
    if (snap.total && snap.remaining === 0 && before.remaining > 0) { App.celebrate('course', 'You finished the whole course plan.'); return; }
    var ph = Object.keys(snap.phs).filter(function (k) { return snap.phs[k] && !before.phs[k]; })[0];
    if (ph) { var P = App.course.phase(+ph); App.celebrate('phase', 'Phase ' + ph + ' complete' + (P ? ': ' + P.title : '') + '.'); return; }
    var md = Object.keys(snap.mods).filter(function (k) { return snap.mods[k] && !before.mods[k]; })[0];
    if (md) App.celebrate('module', 'Module ' + App.course.moduleNum(App.course.module(md)) + ' complete: ' + App.course.moduleTitle(md) + '.');
  }

  App.boot = function () {
    if (App._booted) return;
    App._booted = true;
    var t0 = window.performance && performance.now ? performance.now() : Date.now();
    App.initStore();
    App.layout.init();

    snap = snapshot();
    App.on('lesson', function (d) { if (d && d.done) compare(); else snap = snapshot(); });
    App.on('placement', compare);
    ['session', 'store:replaced'].forEach(function (ev) { App.on(ev, function () { snap = snapshot(); }); });

    function persist() { if (App.saveScroll) App.saveScroll(); App.save(); }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') persist(); });
    window.addEventListener('pagehide', persist);
    window.addEventListener('storage', function (e) { var st = App.store(); if (st) st.onStorage(e); });

    var s = App.state;
    var hash = location.hash;
    if (!s.profile.setup && (!/^#\//.test(hash) || hash === '#/today' || hash === '#/')) {
      try { history.replaceState(null, '', '#/welcome'); } catch (e) { /* the router falls back to its initial route */ }
    }
    App.router.start({ initial: s.profile.setup ? (s.ui.route || '#/today') : '#/welcome' });
    var t1 = window.performance && performance.now ? performance.now() : Date.now();
    App.bootMs = Math.round(t1 - t0);
    App.emit('boot', { ms: App.bootMs });
  };
})();

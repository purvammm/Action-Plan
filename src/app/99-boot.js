/* Boot: decode #course-data (gzip-base64 through DecompressionStream, or plain JSON in dev builds), set SD.C,
   open the store, apply settings, draw the shell and route (first run → #/welcome). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;

  async function decode() {
    const el = document.getElementById('course-data');
    if (!el) return {};
    const text = el.textContent || '';
    if (el.getAttribute('data-encoding') === 'gzip-base64') {
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack the course data (DecompressionStream is missing). Open the file in a current version of Chrome, Edge, Firefox or Safari.');
      const bin = atob(text.trim());
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(stream).text());
    }
    return JSON.parse(text || '{}');
  }

  /** Missing banks become empty, so every screen renders while content is still being written. */
  function normalise(c) {
    const C = c && typeof c === 'object' ? c : {};
    // The build stores each distinct downloadable file once (C.fileBlobs) and maps paths to blob indexes.
    if (Array.isArray(C.fileBlobs) && C.files && typeof C.files === 'object') {
      const blobs = C.fileBlobs;
      for (const k of Object.keys(C.files)) if (typeof C.files[k] === 'number') C.files[k] = blobs[C.files[k]] || '';
      delete C.fileBlobs;
    }
    C.meta = Object.assign({ title: 'System Design Blueprint', subtitle: '', storageKey: 'system-design-course:v1', schemaVersion: 1, counts: {} }, C.meta || {});
    for (const k of ['phases', 'modules', 'sessions', 'questions', 'drills', 'prompts', 'projects', 'cheatsheets', 'glossary', 'commands', 'facts', 'sources', 'search']) if (!Array.isArray(C[k])) C[k] = [];
    for (const k of ['lessons', 'labs', 'reviews', 'checkpoints', 'diagrams', 'presets', 'files', 'calibration', 'interview', 'paces']) if (!C[k] || typeof C[k] !== 'object' || Array.isArray(C[k])) C[k] = {};
    if (!C.orders || typeof C.orders !== 'object') C.orders = {};
    if (!Array.isArray(C.orders.standard)) C.orders.standard = C.sessions.map((s) => s.id);
    if (!Array.isArray(C.orders.lldFirst)) C.orders.lldFirst = C.orders.standard.slice();
    for (const m of C.modules) { if (!Array.isArray(m.outline)) m.outline = []; if (!Array.isArray(m.quiz)) m.quiz = []; }
    return C;
  }

  function fatal(e) {
    console.error(e);
    const main = document.getElementById('main');
    if (!main) return;
    main.innerHTML = String(U.html`<div class="noscript-box" role="alert"><h1>The course could not start</h1>
      <p>The course data inside this file could not be read. Your saved progress is not affected.</p>
      <pre class="error-text">${String(e && e.message || e)}</pre>
      <p>Download a fresh copy of the file, or rebuild it with <code>node tools/build.mjs</code>.</p></div>`);
  }

  async function boot() {
    const early = SD.store.peekSettings('system-design-course:v1');
    if (early) SD.layout.applyEarly(early);
    try {
      SD.C = normalise(await decode());
    } catch (e) {
      fatal(e);
      return;
    }
    const opened = SD.store.open(SD.C.meta.storageKey || 'system-design-course:v1');
    SD.store.install();
    SD.ui.install();
    SD.layout.install();
    // The streak depends on today's date: refresh it quietly once per visit.
    try { const st = SD.plan.streak(); delete st.missedDay; SD.store.data.streak = st; } catch (e) { console.error(e); }
    SD.layout.render();
    SD.layout.storageBanners(opened);
    SD._runReady();
    const d = SD.store.data;
    let scroll = null;
    const hash = location.hash;
    if (!d.profile.onboarded && !/^#\/(welcome|dev\/|settings)/.test(hash)) {
      history.replaceState(null, '', '#/welcome');
    } else if (!hash || hash === '#' || hash === '#/') {
      history.replaceState(null, '', SD.router.defaultRoute());
      if (d.last && d.last.route === location.hash) scroll = d.last.scroll || 0;
    } else if (d.last && d.last.route === hash) {
      scroll = d.last.scroll || 0;
    }
    SD.router.start({ scroll });
    // A new day while the tab stayed open: redraw the current screen when the learner returns.
    let day = U.todayISO();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      const now = U.todayISO();
      if (now !== day) { day = now; SD.plan.refreshStreak(); SD.router.refresh(); }
    });
    document.documentElement.dataset.ready = '1';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);

/* boot.js · the last script in the manifest.
 * 1. Synchronously (the script sits at the start of <body>, before anything is painted):
 *    load the saved state and apply theme, text size, motion and revision mode.
 * 2. When the document is parsed: read #course-data (JSON, or gzip + base64 unpacked with
 *    DecompressionStream), set DSA.C, open the drafts database, render the shell, route. */
(function () {
  "use strict";
  const DSA = window.DSA;
  DSA.store.init();
  DSA.shell.applyPrefs();

  function base64ToBytes(b64) {
    if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(b64);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  /* Wrong versions made by one exact text edit of the reference are stored as that edit
   * (find, replace) to keep the file small; the full buggy code is rebuilt here, once. */
  function expandWrongVersions(C) {
    for (const p of Object.values((C && C.problems) || {})) {
      for (const w of p.wrong || []) {
        if (w.code || w.find == null || !p.code) continue;
        const at = p.code.indexOf(w.find);
        if (at >= 0) w.code = p.code.slice(0, at) + w.replace + p.code.slice(at + w.find.length);
      }
    }
  }

  async function readCourse() {
    const el = document.getElementById("course-data");
    if (!el) throw new Error("The course data is missing from this file.");
    if (el.dataset.encoding === "gzip-base64") {
      if (typeof DecompressionStream !== "function") throw new Error("This browser cannot unpack the course data. Update it (Chrome 80, Safari 16.4 or Firefox 113 and later).");
      const stream = new Blob([base64ToBytes(el.textContent.trim())]).stream().pipeThrough(new DecompressionStream("gzip"));
      return JSON.parse(await new Response(stream).text());
    }
    return JSON.parse(el.textContent);
  }
  function fail(e) {
    console.error("DSA: the course could not start", e);
    const main = document.getElementById("main");
    if (!main) return;
    const U = DSA.util;
    main.innerHTML = String(U.html`<div class="boot-error card">
      <h1 class="page-title" tabindex="-1">The course could not start</h1>
      <p class="lead">${(e && e.message) || String(e)}</p>
      <p>Your saved progress is not affected. Try reloading the page; if this keeps happening, open the file in an up-to-date Chrome, Edge or Safari.</p>
      <p class="btn-row"><button type="button" class="btn btn-primary" data-boot-reload>Reload</button></p></div>`);
    const b = main.querySelector("[data-boot-reload]");
    if (b) b.addEventListener("click", () => location.reload());
  }
  async function start() {
    try {
      if (performance.mark) performance.mark("dsa:boot");
      DSA.C = await readCourse();
      expandWrongVersions(DSA.C);
      const el = document.getElementById("course-data");
      if (el) el.textContent = "";                 // the parsed copy is enough; free the text
      DSA.drafts.ready().catch(() => false);
      DSA.shell.init();
      DSA.router.start();
      document.documentElement.setAttribute("data-ready", "true");
      if (performance.mark) performance.mark("dsa:ready");
    } catch (e) {
      fail(e);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();

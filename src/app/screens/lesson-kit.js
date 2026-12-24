/* lesson-kit.js · DSA.learn: helpers shared by the learning screens (learn.js, lesson*.js,
 * quiz.js, review.js, practice.js, drill.js, reference.js): lesson state and status, module
 * progress, what the learner has covered, the week number, files and recorded runs, cards
 * made once, problem rows with their status, the reference-against-bug diff, the spoken-answer
 * timer and the notes box. Nothing here runs at load time except defining functions. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  // ------------------------------------------------------------ text
  L.rich = s => raw(DSA.quiz ? DSA.quiz.rich(s) : esc(s));
  L.plain = s => (DSA.quiz ? DSA.quiz.plain(s) : U.stripTags(s));
  /** Authored HTML in a .prose block, or nothing when the field is empty. */
  L.prose = (h, cls) => (h ? html`<div class="prose${cls ? " " + cls : ""}">${raw(h)}</div>` : "");

  // ------------------------------------------------------------ the placement check (M1–M9)
  L.PLACEMENT_MAX = 9;
  /** The Session route of a module's placement check ("I already know this: test me"). */
  L.placementHref = mid => "#/session/pl-" + mid;
  L.placementOffered = m => !!m && m.num <= L.PLACEMENT_MAX;

  // ------------------------------------------------------------ lesson state
  L.lessonState = lid => (DSA.store.data.lessons || {})[lid] || {};
  /** Mutates state.lessons[lid] in one store update. */
  L.updateLesson = (lid, fn, reason) => DSA.store.update(d => { const r = (d.lessons[lid] = d.lessons[lid] || {}); return fn(r, d); }, { reason: reason || "lesson" });
  const placementPassed = mid => { const p = (DSA.store.data.placement || {})[mid]; return !!(p && p.passed); };
  L.placementPassed = placementPassed;
  /**
   * lessonStatus(lid) → { key: "done" | "tested" | "started" | "new", label, tone, icon, at }.
   * "tested" is a passed placement check; "started" means some task, trace or note exists.
   */
  L.lessonStatus = function (lid) {
    const r = L.lessonState(lid);
    const l = DSA.course.lesson(lid);
    if (r.done) return { key: "done", label: r.doneAt ? `Complete · ${U.fmtShort(r.doneAt)}` : "Complete", tone: "ok", icon: "check", at: r.doneAt || null };
    if (r.testedOut || (l && placementPassed(l.module))) return { key: "tested", label: "Tested out", tone: "info", icon: "star", at: null };
    const notes = (DSA.store.data.notes || {})[lid];
    const started = (r.tryIt && Object.keys(r.tryIt).length) || (r.quick && Object.keys(r.quick).length) || r.trace || r.completion || notes;
    if (started) return { key: "started", label: "In progress", tone: "warn", icon: "clock", at: null };
    return { key: "new", label: "Not started", tone: "neutral", icon: null, at: null };
  };
  L.lessonFinished = lid => ["done", "tested"].includes(L.lessonStatus(lid).key);
  L.statusBadge = st => ui.badge(st.label, st.tone, { icon: st.icon || undefined });

  /** { lessons, lessonsDone, sessions, sessionsDone, pct } for a module (pct: lessons, or sessions when it has none). */
  L.moduleProgress = function (mid) {
    const m = DSA.course.module(mid);
    if (!m) return { lessons: 0, lessonsDone: 0, sessions: 0, sessionsDone: 0, pct: 0 };
    const d = DSA.store.data;
    const lessons = (m.lessons || []).length;
    const lessonsDone = (m.lessons || []).filter(l => L.lessonFinished(l.id)).length;
    const sessions = (m.sessions || []).length;
    const sessionsDone = (m.sessions || []).filter(id => d.sessions[id] && d.sessions[id].status === "done").length;
    return { lessons, lessonsDone, sessions, sessionsDone, pct: lessons ? U.pct(lessonsDone, lessons) : U.pct(sessionsDone, sessions) };
  };

  /**
   * covered() → { modules, patterns, lessons } (Sets): lessons complete, tested out or whose
   * session is done, practice sessions done, and modules whose placement check passed.
   * Weekly quizzes and weekly drill sets draw only on these.
   */
  L.covered = function () {
    const d = DSA.store.data;
    const modules = new Set(), patterns = new Set(), lessons = new Set();
    for (const m of DSA.course.modules()) {
      const passed = placementPassed(m.id);
      for (const l of m.lessons || []) {
        const r = d.lessons[l.id] || {}, s = d.sessions[l.id];
        if (passed || r.done || r.testedOut || (s && s.status === "done")) { lessons.add(l.id); modules.add(m.id); if (l.pattern) patterns.add(l.pattern); }
      }
      for (const p of m.practice || []) { const s = d.sessions[p.id]; if (s && s.status === "done") modules.add(m.id); }
    }
    return { modules, patterns, lessons };
  };
  /** The id of the module of the next unfinished session (the last module when everything is done). */
  L.currentModule = function () {
    const d = DSA.store.data;
    const next = DSA.course.sessions().find(s => !(d.sessions[s.id] && d.sessions[s.id].status === "done"));
    if (next) return next.module;
    const mods = DSA.course.modules();
    return mods.length ? mods[mods.length - 1].id : null;
  };
  /** The next lesson in plan order that is neither complete nor tested out (or null). */
  L.nextLesson = function () {
    for (const s of DSA.course.sessions()) {
      if (s.kind !== "lesson") continue;
      if (!L.lessonFinished(s.id)) return DSA.course.lesson(s.id);
    }
    return null;
  };
  /** Week number n (1-based, Monday to Sunday, from the week of the start date) of a date. */
  L.weekNo = function (date) {
    const start = (DSA.store.data.profile && DSA.store.data.profile.startDate) || U.todayISO();
    const n = Math.floor(U.diffDays(U.weekStart(start), U.weekStart(date || U.todayISO())) / 7) + 1;
    return isFinite(n) && n >= 1 ? n : 1;
  };

  // ------------------------------------------------------------ files and recorded runs
  L.fileText = path => (path && DSA.C.files && typeof DSA.C.files[path] === "string" ? DSA.C.files[path] : null);
  L.baseName = path => String(path || "").split("/").pop();
  /** The recorded run of a file (generated/examples): { ok, output, ms, skipped } or null. */
  L.run = path => (path && DSA.C.exampleRuns && DSA.C.exampleRuns[path]) || null;
  /** True when a file's output really came from a Java run in this build. */
  L.ranOk = (path, tab) => { const r = L.run(path); return !!(r && r.ok && !r.skipped && typeof r.output === "string" && !(tab && tab.illustrative)); };
  L.download = (name, text) => { U.download(name, text, /\.java$/.test(name) ? "text/x-java;charset=utf-8" : "text/plain;charset=utf-8"); ui.toast(`Downloaded ${name}.`, "ok", { timeout: 3000 }); };

  // ------------------------------------------------------------ cards
  const cleanCardText = v => String(v == null ? "" : v).replace(/\r\n?/g, "\n").trim().slice(0, 600);
  /** makeCardOnce({ front, back, source }) → { id, existed }: a user card, unless one with the same front and source exists. */
  L.makeCardOnce = function (card) {
    const front = cleanCardText(card.front), source = card.source ? String(card.source).slice(0, 80) : null;
    const hit = (DSA.store.data.userCards || []).find(c => c && c.front === front && (c.source || null) === source);
    if (hit) return { id: hit.id, existed: true };
    return { id: DSA.sched.makeCard({ front, back: cleanCardText(card.back) || "(no answer recorded)", source }), existed: false };
  };

  // ------------------------------------------------------------ problems
  const STATUS = { new: ["New", "neutral", null], attempted: ["Attempted", "warn", "clock"], solved: ["Solved", "ok", "check"], mastered: ["Mastered", "solid", "star"] };
  /** A problem's status badge, plus a due-retry badge when one is due. */
  L.problemBadges = function (pid) {
    let st = null;
    try { st = DSA.sched && DSA.sched.problemStatus ? DSA.sched.problemStatus(pid) : null; } catch (e) { st = null; }
    const s = STATUS[(st && st.status) || "new"] || STATUS.new;
    return html`${ui.badge(s[0], s[1], { icon: s[2] || undefined })}${st && st.due ? ui.badge("Retry due", "info", { icon: "calendar" }) : ""}`;
  };
  /** One problem row: title link (mode and session optional), source, difficulty, status. */
  L.problemRow = function (pid, o = {}) {
    const p = DSA.course.problem(pid);
    const href = "#/problem/" + encodeURIComponent(pid) + (o.mode ? "/" + o.mode + (o.session ? "/" + encodeURIComponent(o.session) : "") : "");
    const title = p ? p.title || pid : pid;
    const src = p ? (p.kind === "original" ? "Rail Saathi original" : p.source || "") : "";
    const diff = p && p.difficulty ? ui.badge(p.difficulty, p.difficulty === "Hard" ? "bad" : p.difficulty === "Medium" ? "warn" : "ok") : "";
    return html`<li class="ln-prob" data-pid="${pid}"><div class="grow"><a href="${href}" class="ln-prob-title">${title}</a><span class="ln-prob-src">${src}${p && p.kind === "extra" ? " · extra bank" : ""}</span></div><span class="cluster ln-prob-tags">${diff}${L.problemBadges(pid)}</span></li>`;
  };
  /** Mode for a lesson's first problem: guided in Phases 0–2, an unguided warm-up from Phase 3. */
  L.firstMode = mid => { const m = DSA.course.module(mid); return m && m.phase >= 3 ? "warmup" : "guided"; };

  // ------------------------------------------------------------ labels, defects, patterns
  const LABEL_TONE = { "Core": "accent", "High priority": "warn", "Good to know": "neutral" };
  /** A label badge (Core, High priority, Good to know); longer labels keep their full text beside it. */
  L.labelBadge = function (label) {
    if (!label) return "";
    const short = Object.keys(LABEL_TONE).find(k => String(label).startsWith(k));
    if (!short) return ui.badge(label, "neutral");
    const rest = String(label).slice(short.length).replace(/^[\s;,:]+/, "");
    return html`${ui.badge(short, LABEL_TONE[short], { title: label })}${rest ? html`<span class="ln-label-rest">${rest}</span>` : ""}`;
  };
  L.defects = () => (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
  L.defectLabel = id => { const x = L.defects().find(d => d.id === id); return x ? x.label : id || "Other"; };
  const FAMILY = { foundations: "Foundations", arrays: "Arrays and strings", recursion: "Recursion", search: "Sorting and searching", linear: "Linear structures", trees: "Trees", backtracking: "Backtracking", graphs: "Graphs", greedy: "Greedy", dp: "Dynamic programming", maths: "Bits, maths and strings" };
  L.familyName = f => FAMILY[f] || (f ? f[0].toUpperCase() + f.slice(1) : "Other");

  // ------------------------------------------------------------ the reference-against-bug diff
  function lineDiff(a, b) {
    const K = DSA.problemPage;
    if (K && K.lineDiff) return K.lineDiff(a, b);
    const A = String(a || "").split("\n"), B = String(b || "").split("\n");
    return B.map((t, i) => ({ t: A[i] === t ? " " : "+", b: i + 1, text: t }));
  }
  L.lineDiff = lineDiff;
  /** Line numbers (in the buggy version) where the bug is: added lines, and the lines around a deletion. */
  L.bugLines = function (ref, bug) {
    const rows = lineDiff(ref, bug);
    const set = new Set();
    rows.forEach((r, k) => {
      if (r.t === "+") set.add(r.b);
      else if (r.t === "-") {
        for (let j = k - 1; j >= 0; j--) if (rows[j].b) { set.add(rows[j].b); break; }
        for (let j = k + 1; j < rows.length; j++) if (rows[j].b) { set.add(rows[j].b); break; }
      }
    });
    return set;
  };
  /** The changed lines of a wrong version against the reference, with two lines of context ("<label>: the changed lines"). */
  L.diffHTML = function (ref, bug, label) {
    const rows = lineDiff(ref, bug);
    const changed = rows.filter(r => r.t !== " ").length;
    if (!changed) return html`<p class="muted">The code is identical to the reference.</p>`;
    if (rows.length - changed < changed) return html`<p class="small muted">A different approach, so here is the whole version:</p>${ui.codeBlock(bug, "java", { title: `${label}: the whole version` })}`;
    const title = `${label}: the changed lines`;
    const keep = new Set();
    rows.forEach((r, k) => { if (r.t !== " ") for (let dd = -2; dd <= 2; dd++) keep.add(k + dd); });
    const hl = ui.highlightLines(rows.map(r => r.text).join("\n"), "java");
    let body = "", last = -1;
    rows.forEach((r, k) => {
      if (!keep.has(k)) return;
      if (last >= 0 && k > last + 1) body += `<span class="line ln-gap" aria-hidden="true">…</span>`;
      last = k;
      const cls = r.t === "-" ? " ln-del" : r.t === "+" ? " ln-add" : "";
      const mark = r.t === "-" ? "−" : r.t === "+" ? "+" : " ";
      const sr = r.t === "-" ? "Reference line, removed: " : r.t === "+" ? "Buggy line, added: " : "";
      body += `<span class="line${cls}"><span class="ln-dmark" aria-hidden="true">${mark}</span>${sr ? `<span class="sr-only">${sr}</span>` : ""}${hl[k] || ""}</span>`;
    });
    return raw(`<figure class="code ln-diff" aria-label="${esc(title)}: the changed lines against the reference"><div class="code-head"><span class="code-title">${esc(title)}</span><span class="code-lang">− reference · + buggy version</span></div><pre><code>${body}</code></pre></figure>`);
  };

  // ------------------------------------------------------------ sections
  /** A page section with an h2 that the On this page list and anchors can focus. */
  L.sec = (id, title, body, o = {}) => html`<section class="ln-sec${o.cls ? " " + o.cls : ""}" id="${id}" aria-labelledby="${id}-h"${o.attrs ? raw(o.attrs) : ""}><h2 id="${id}-h" class="ln-h2" tabindex="-1">${o.icon ? ui.icon(o.icon) : ""}<span>${title}</span></h2>${body}</section>`;

  // ------------------------------------------------------------ the spoken-answer timer
  /** Markup for a timer that measures a spoken answer against a min–max band in seconds. */
  L.sayHTML = (min, max, testid) => html`<div class="ln-say no-print" data-say data-min="${min}" data-max="${max}">
      <p class="ln-say-title">${ui.icon("interview")}<span>Say it aloud in your own words, aiming for ${min}–${max} seconds, then compare with the model answer.</span></p>
      <div class="ln-say-row"><span class="ln-say-clock" data-say-clock role="timer" aria-label="Seconds spoken" data-testid="${testid || "say-clock"}">0:00</span>
        <span class="ln-say-band" aria-hidden="true"><span class="ln-say-fill" data-say-fill></span><span class="ln-say-zone" style="left:${Math.round((min / (max + 30)) * 100)}%;width:${Math.round(((max - min) / (max + 30)) * 100)}%"></span></span>
        <button type="button" class="btn btn-secondary btn-sm" data-act="say" data-testid="${testid ? testid + "-start" : "say-start"}">${ui.icon("play")}<span>Start speaking</span></button></div>
      <p class="ln-say-msg" data-say-msg aria-live="polite"></p></div>`;
  /** Wires every [data-say] box under root; returns a cleanup function. */
  L.bindSay = function (root, signal) {
    const timers = new Map();
    const stop = (box, msg) => {
      const t = timers.get(box);
      if (!t) return;
      clearInterval(t.iv); timers.delete(box);
      const secs = Math.round((Date.now() - t.start) / 1000);
      const min = +box.dataset.min, max = +box.dataset.max;
      const verdict = secs < min ? `That was ${secs} seconds, under the ${min}–${max} second target: add the invariant or the complexity.` : secs > max ? `That was ${secs} seconds, over the ${min}–${max} second target: cut it to the approach, the invariant and the cost.` : `That was ${secs} seconds, inside the ${min}–${max} second target.`;
      box.querySelector("[data-say-msg]").textContent = msg || verdict;
      const b = box.querySelector("[data-act=say]");
      b.innerHTML = String(html`${ui.icon("reset")}<span>Again</span>`);
      ui.announce(msg || verdict);
    };
    U.on(root, "click", "[data-act=say]", (e, b) => {
      const box = b.closest("[data-say]");
      if (timers.has(box)) { stop(box); return; }
      const min = +box.dataset.min, max = +box.dataset.max, start = Date.now();
      const clock = box.querySelector("[data-say-clock]"), fill = box.querySelector("[data-say-fill]");
      b.innerHTML = String(html`${ui.icon("x")}<span>Stop</span>`);
      box.querySelector("[data-say-msg]").textContent = "Speak now. Press Stop when you finish.";
      ui.announce("Timer started. Speak now.");
      let said = { min: false, max: false };
      const iv = setInterval(() => {
        const s = Math.floor((Date.now() - start) / 1000);
        clock.textContent = U.formatClock(s);
        if (fill) fill.style.width = Math.min(100, (s / (max + 30)) * 100) + "%";
        if (s >= min && !said.min) { said.min = true; ui.announce(`${min} seconds.`); }
        if (s >= max && !said.max) { said.max = true; ui.announce(`${max} seconds: time to finish.`); }
        if (s >= max + 30) stop(box, `Stopped at ${max + 30} seconds. Aim for ${min}–${max}.`);
      }, 250);
      timers.set(box, { iv, start });
    }, { signal });
    return () => { for (const t of timers.values()) clearInterval(t.iv); timers.clear(); };
  };

  // ------------------------------------------------------------ the notes box
  /** Notes saved to state.notes[key] as the learner types (shown in #/notes). */
  L.notesHTML = (key, o = {}) => html`${ui.field({ id: o.id || "ln-notes", type: "textarea", rows: o.rows || 4, label: o.label || "Your notes", hint: o.hint || "Saved as you type. Every note is also listed in Notes.", value: (DSA.store.data.notes || {})[key] || "", attrs: { "data-testid": o.testid || "lesson-notes" } })}<p class="small muted mb-0" data-notes-status="${o.id || "ln-notes"}" aria-live="polite"></p>`;
  L.bindNotes = function (root, key, signal, id) {
    const fid = id || "ln-notes";
    const ta = root.querySelector("#" + fid), status = root.querySelector(`[data-notes-status="${fid}"]`);
    if (!ta) return () => {};
    const save = U.debounce(() => {
      const text = ta.value.replace(/\s+$/, "");
      DSA.store.update(d => { if (text.trim()) d.notes[key] = text.slice(0, 4000); else delete d.notes[key]; }, { reason: "notes" });
      if (status) status.textContent = text.trim() ? "Saved." : "Notes cleared.";
    }, 500);
    U.on(ta, "input", () => { if (status) status.textContent = "Saving…"; save(); }, { signal });
    signal.addEventListener("abort", () => save.flush());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save.flush(); }, { signal });
    return save;
  };

  // ------------------------------------------------------------ inputs of a visualiser, as text
  const fmtLoose = v => (Array.isArray(v) ? "[" + v.map(fmtLoose).join(", ") + "]" : typeof v === "string" ? JSON.stringify(v) : v && typeof v === "object" ? "{ " + Object.entries(v).map(([k, x]) => k + ": " + fmtLoose(x)).join(", ") + " }" : String(v));
  /** { nums: [1, 2], k: 3 } → "nums = [1, 2], k = 3". */
  L.inputText = input => Object.entries(input || {}).map(([k, v]) => `${k} = ${fmtLoose(v)}`).join(", ");

  // ------------------------------------------------------------ parts of a page
  /**
   * focusPart(id, signal): after the router has finished (two frames), scrolls to the element with
   * that id and focuses it, as the router does for "#/route#id". Used for "?at=<id>" links.
   */
  L.focusPart = function (id, signal) {
    if (!id) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (signal && signal.aborted) return;
      const t = document.getElementById(id);
      if (!t || !document.getElementById("main").contains(t)) return;
      if (!t.matches("a[href], button, input, select, textarea, [tabindex]")) t.setAttribute("tabindex", "-1");
      t.scrollIntoView({ block: "start" });
      t.focus({ preventScroll: true });
    }));
  };

  // ------------------------------------------------------------ printing
  L.printButton = (label, testid) => html`<button type="button" class="btn btn-secondary no-print" data-act="print-page"${testid ? raw(` data-testid="${esc(testid)}"`) : ""}>${ui.icon("print")}<span>${label || "Print"}</span></button>`;
  L.bindPrint = (root, signal) => U.on(root, "click", "[data-act=print-page]", () => { try { window.print(); } catch (e) { ui.toast("Printing is not available here.", "warn"); } }, { signal });
})();

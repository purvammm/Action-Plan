/* SD.learn: helpers shared by the content screens (src/app/30-… to 59-…): content lookups, lesson status, page
   parts, worked-example tabs with recorded runs, quizzes that hydrate embeds in question HTML, a countdown timer,
   the A10 rubrics with their verdict, the canvas or a text-area fallback, a notes box and small formatters.
   Everything is defined at load time; nothing touches the page until a screen renders. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C || {};
  const D = () => SD.store.data;
  const L = (SD.learn = SD.learn || {});

  // ------------------------------------------------------------------ content lookups
  L.lesson = (id) => (C().lessons && C().lessons[id]) || null;
  L.module = (id) => (C().modules || []).find((m) => m.id === id) || null;
  L.moduleOf = (lessonId) => (C().modules || []).find((m) => (m.lessons || []).includes(lessonId) || (m.outline || []).some((l) => l.id === lessonId)) || null;
  L.outline = (lessonId) => SD.sessions.lessonInfo(lessonId);
  /** Every lesson in course order: [{ id, num, kind, title, minutes, module }]. */
  L.lessonOrder = function () {
    const out = [];
    for (const m of C().modules || []) for (const l of m.outline || []) out.push(Object.assign({ module: m.id }, l));
    return out;
  };
  L.prevNext = function (lessonId) {
    const all = L.lessonOrder();
    const i = all.findIndex((l) => l.id === lessonId);
    return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
  };
  /** The session that holds a content id (lesson, lab, review or checkpoint). */
  L.sessionOf = (contentId) => (C().sessions || []).find((s) => (s.items || []).includes(contentId)) || null;
  L.lessonHref = (id, anchor) => { const l = L.outline(id); return l ? `#/learn/${l.module}/${id}${anchor ? `#${anchor}` : ''}` : '#/learn'; };
  L.lessonLink = (id, o) => {
    const l = L.outline(id);
    if (!l) return html`<span class="muted">${id}</span>`;
    return html`<a class="xlink${o && o.cls ? ' ' + o.cls : ''}" href="${L.lessonHref(id)}"><span class="xlink-num">${l.num}</span>${l.title}</a>`;
  };
  L.isDev = () => !!(C().meta && C().meta.dev);
  /** Empty-state text for a missing bank: the source file in dev builds, a plain sentence otherwise. */
  L.srcNote = (file) => (L.isDev() ? `Dev build: this comes from ${file}.` : 'This build of the course does not include it.');

  /** "done" | "tested" | "started" | "todo" for a lesson. */
  L.lessonStatus = function (id) {
    const r = D().lessons[id] || {};
    if (r.done) return 'done';
    if (r.testedOut) return 'tested';
    const q = D().quizzes;
    if ((q[`${id}-quick`] && q[`${id}-quick`].length) || (q[`${id}-tryit`] && q[`${id}-tryit`].length) || (r.tried && Object.keys(r.tried).length) || (r.gates && Object.keys(r.gates).length)) return 'started';
    return 'todo';
  };
  L.STATUS = {
    done: { label: 'Complete', icon: 'check-circle', tone: 'ok' },
    tested: { label: 'Tested out', icon: 'star', tone: 'blue' },
    started: { label: 'Started', icon: 'half-circle', tone: 'warn' },
    todo: { label: 'Not started', icon: 'circle', tone: 'outline' },
    partial: { label: 'In progress', icon: 'half-circle', tone: 'warn' },
    skipped: { label: 'Skipped', icon: 'arrow-right', tone: 'neutral' },
  };
  L.statusBadge = (st) => { const s = L.STATUS[st] || L.STATUS.todo; return SD.ui.badge(s.label, s.tone, { icon: s.icon }); };
  /** Status of any content id: lessons from lessons[], the rest from the session that holds them. */
  L.itemStatus = function (id) {
    if (/-(lab|review|checkpoint)$/.test(id)) {
      const s = L.sessionOf(id);
      const st = s ? SD.plan.status(s.id) : 'todo';
      if (st === 'done') return 'done';
      if (st === 'skipped') return 'skipped';
      if (/-lab$/.test(id)) { const lab = D().labs[id]; if (lab && ((lab.steps && Object.keys(lab.steps).length) || lab.result)) return 'started'; }
      if (D().quizzes[id] && D().quizzes[id].length) return 'started';
      return st === 'partial' ? 'started' : 'todo';
    }
    return L.lessonStatus(id);
  };
  /** Best non-retry score of a quiz as a share (0–1), or null. */
  L.bestScore = function (quizId) {
    const a = (D().quizzes[quizId] || []).filter((x) => !x.retry && x.total);
    if (!a.length) return null;
    return Math.max(...a.map((x) => x.score / x.total));
  };
  L.pct = (x) => (x == null || !Number.isFinite(x) ? '–' : `${Math.round(x * 100)}%`);
  L.kindLabel = (k) => ({ concept: 'Lesson', walkthrough: 'Design walkthrough', mc: 'Machine coding' }[k] || SD.ui.kindLabel(k) || 'Lesson');
  L.labelTone = (label) => ({ Core: 'blue', 'High priority': 'warn', 'Good to know': 'outline' }[label] || 'neutral');

  // ------------------------------------------------------------------ dates and numbers
  L.day = (iso) => (iso ? U.fmtShort(iso, { year: true }).replace(/^\w+ /, '') : '');   // "25 Dec 2026"
  /** "value unit" without repeating a unit the value already carries (same rule as factValue in tools/lib/markdown.mjs). */
  L.factValue = function (f) {
    const v = String(f.value == null ? '' : f.value).trim();
    let unit = String(f.unit == null ? '' : f.unit).trim();
    if (unit && (v.endsWith(unit) || v.endsWith(unit.replace(/s$/, '')))) unit = '';
    else if (unit.startsWith('₹') && v.includes('₹')) unit = unit.replace(/^₹\s*/, '');
    else if (unit) {
      const first = unit.split(/\s+/)[0];
      if (first && new RegExp(`(^|\\s)${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(v)) unit = unit.slice(first.length).trim();
    }
    return unit ? `${v} ${unit}` : v;
  };
  L.host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url || ''; } };
  L.extLink = (url, text, o) => (url && /^https:\/\//.test(url)
    ? html`<a href="${url}" target="_blank" rel="noopener noreferrer" class="ext${o && o.cls ? ' ' + o.cls : ''}">${text || L.host(url)}<span class="visually-hidden"> (opens in a new tab)</span></a>`
    : html`${text || url || ''}`);

  // ------------------------------------------------------------------ page parts
  /** A numbered lesson part: <section id> with an <h2>. o: { id, num, title, icon, body, cls, revHide, actions, sub, testid } */
  L.part = function (o) {
    return html`<section class="lesson-part${o.cls ? ' ' + o.cls : ''}${o.revHide ? ' rev-hide' : ''}" id="${o.id}" aria-labelledby="${o.id}-h"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}>
      <div class="part-head"><h2 class="part-title" id="${o.id}-h">${o.num != null ? html`<span class="part-num" aria-hidden="true">${o.num}</span>` : ''}<span>${o.title}</span></h2>${o.actions ? html`<div class="part-actions">${o.actions}</div>` : ''}</div>
      ${o.sub ? html`<p class="part-sub">${o.sub}</p>` : ''}
      ${o.body}</section>`;
  };
  L.prose = (h, cls) => html`<div class="prose${cls ? ' ' + cls : ''}">${raw(h || '')}</div>`;
  L.refsList = function (refs) {
    const list = (refs || []).filter((r) => r && r.url);
    if (!list.length) return html`<p class="muted">No references listed.</p>`;
    return html`<ul class="ref-list" role="list">${list.map((r) => html`<li class="ref-item">${icon('external', { size: 16 })}<div><p class="ref-title">${L.extLink(r.url, r.title || L.host(r.url))}</p><p class="ref-meta">${r.publisher ? html`${r.publisher} · ` : ''}${L.host(r.url)}</p></div></li>`)}</ul>`;
  };
  /** A grid of key facts: [{ label, value (html ok), icon }]. */
  L.facts = (items) => html`<dl class="kfacts">${items.filter(Boolean).map((it) => html`<div class="kfact"><dt>${it.icon ? html`<span class="kfact-icon">${icon(it.icon, { size: 16 })}</span>` : ''}<span>${it.label}</span></dt><dd>${it.value}</dd></div>`)}</dl>`;
  /** Plain list of HTML items (objectives, checklists). */
  L.checkList = (items, cls) => html`<ul class="tick-list${cls ? ' ' + cls : ''}" role="list">${(items || []).map((x) => html`<li>${icon('check', { size: 16 })}<span>${raw(x)}</span></li>`)}</ul>`;

  // ------------------------------------------------------------------ worked-example tabs and recorded runs
  const ENV = { postgres: 'PostgreSQL 19', valkey: 'Valkey 9', kafka: 'Kafka 4.4', haproxy: 'HAProxy 3.4', network: 'public network' };
  /** What ran the example: "JDK 25" for Java, otherwise the services it needed. */
  function runEnv(tab) {
    const needs = (tab.run && Array.isArray(tab.run.needs) ? tab.run.needs : []).filter((n) => n !== 'network').map((n) => ENV[n] || n);
    const lang = SD.highlight.norm(tab.lang);
    if (lang === 'java' || (tab.run && /\bjava\b|mvnw/.test(String(tab.run.cmd || '')))) return ['JDK 25'].concat(needs).join(', ');
    return needs.length ? needs.join(', ') : lang === 'console' || lang === 'bash' ? 'bash' : 'JDK 25 toolchain';
  }
  L.runEnv = runEnv;
  function exitText(code, expected) {
    if (code == null) return '';
    const exp = expected != null && Number(expected) === Number(code);
    return `exit code ${code}${exp && code !== 0 ? ' (expected)' : ''}`;
  }
  /** The recorded output of a runnable tab (or a machine-coding run) as a terminal block, labelled honestly. */
  L.recorded = function (tab, o) {
    o = o || {};
    const rec = tab.recorded;
    const cmds = Array.isArray(tab.commands) ? tab.commands.filter((c) => c && c.cmd) : [];
    const cmd = (tab.run && tab.run.cmd) || o.cmd || '';
    if (!rec) {
      const blocks = cmds.length ? cmds.map((c) => ({ cmd: c.cmd })) : cmd ? [{ cmd }] : [];
      return html`<div class="run-box is-missing" data-testid="run-missing">
        ${blocks.length ? SD.ui.terminal(blocks, { title: 'Commands' }) : ''}
        <p class="run-meta">${SD.ui.badge('No recording in this build', 'warn', { icon: 'alert' })}<span>${L.isDev() ? html`Run <code>node tools/run-examples.mjs</code> to record the real output.` : 'Run the commands on your machine to see the output.'}</span></p></div>`;
    }
    const when = rec.ranAt ? L.day(rec.ranAt) : '';
    const title = `Recorded run on ${when || 'an unknown date'} (${runEnv(tab)})`;
    let term;
    if (Array.isArray(rec.commands) && rec.commands.length) term = SD.ui.terminal(rec.commands.map((c) => ({ cmd: c.cmd, out: c.output })), { title });
    else term = SD.ui.terminal([{ cmd: cmd || undefined, out: rec.output || '' }].map((b) => (b.cmd ? b : { out: b.out })), { title });
    const expected = (tab.run && tab.run.expectExit != null) ? tab.run.expectExit : null;
    const okExit = rec.exitCode === 0 || (expected != null && Number(expected) === Number(rec.exitCode));
    return html`<div class="run-box" data-testid="run-recorded">${term}
      <p class="run-meta">${SD.ui.badge(exitText(rec.exitCode, expected), okExit ? 'ok' : 'danger', { icon: okExit ? 'check' : 'alert' })}${rec.ms != null ? html`<span>${rec.ms < 1000 ? `${rec.ms} ms` : `${U.fmtNum(rec.ms / 1000, 1)} s`}</span>` : ''}
      ${rec.summary ? html`<span class="mono">${rec.summary}</span>` : ''}${rec.java ? html`<span title="${rec.java}">Java ${String(rec.java).split(/[+-]/)[0]}</span>` : ''}
      ${rec.stale ? SD.ui.badge('Recording is older than the code', 'warn', { icon: 'alert', title: 'The source changed after this run; re-run node tools/run-examples.mjs' }) : ''}</p></div>`;
  };
  function fileName(tab) {
    if (tab.source) return String(tab.source).split('/').pop();
    if (tab.run && tab.run.file) return tab.run.file;
    return '';
  }
  /** One tab panel: code (or commands), status, recorded output and note. */
  function tabPanel(tab, tabs) {
    const parts = [];
    const lang = SD.highlight.norm(tab.lang);
    const isConsole = lang === 'console' && Array.isArray(tab.commands) && !tab.code;
    if (!isConsole && tab.code != null) {
      const n = String(tab.code).split('\n').length;
      parts.push(SD.ui.codeBlock(tab.code, tab.lang || 'text', { lines: n > 12, highlight: tab.highlight, title: fileName(tab) || tab.label, maxHeight: '560px' }));
    }
    if (tab.status === 'illustrative') {
      parts.push(html`<p class="run-meta is-illustrative">${SD.ui.badge('Illustrative (not run)', 'outline', { icon: 'eye' })}<span>Shown for reading; nothing was executed.</span></p>`);
    } else if (tab.status === 'config') {
      const by = tab.usedBy && (tabs || []).find((t) => t.id === tab.usedBy);
      parts.push(html`<p class="run-meta">${SD.ui.badge('Configuration', 'neutral', { icon: 'settings' })}<span>${by ? html`Used by the run in “${by.label || by.id}”.` : 'Used by the runnable tab.'}</span></p>`);
    } else if (tab.run || tab.commands) {
      parts.push(L.recorded(tab));
    }
    if (tab.note) parts.push(html`<div class="run-note prose">${raw(tab.note)}</div>`);
    return html`${parts}`;
  }
  /** Worked-example tabs (AUTHORING §8). o: { id } */
  L.exampleTabs = function (tabs, o) {
    const list = (tabs || []).filter((t) => t && typeof t === 'object');
    if (!list.length) return '';
    const id = (o && o.id) || U.uid('ex');
    if (list.length === 1) return html`<div class="ex-single" data-testid="example-tabs">${list[0].label ? html`<p class="ex-label">${list[0].label}</p>` : ''}${tabPanel(list[0], list)}</div>`;
    return html`<div data-testid="example-tabs">${SD.ui.tabs({ id, label: 'Worked example variants', tabs: list.map((t, i) => ({ id: String(t.id || `t${i + 1}`).replace(/[^\w-]/g, '-'), label: t.label || t.id || `Tab ${i + 1}`, html: String(tabPanel(t, list)) })) })}</div>`;
  };

  // ------------------------------------------------------------------ quizzes with hydrated question HTML
  /** SD.quiz.render plus SD.embeds.hydrate on everything the quiz draws later (next question, reveals, retries):
      question stems may contain {{diagram:…}} embeds. Returns { destroy, restart, quiz }. */
  const NEEDS_HYDRATION = '.sd-embed:not([data-ready]), pre.code, pre.terminal, .table-wrap:not([data-ready]), a[href^="http"]:not([data-ext]), a.sd-term:not([data-ready]), .callout';
  const needsHydration = (n) => n.nodeType === 1 && (n.matches(NEEDS_HYDRATION) || !!n.querySelector(NEEDS_HYDRATION));
  L.mountQuiz = function (el, questions, opts) {
    const q = SD.quiz.render(el, questions, opts);
    let frame = 0;
    // Only additions that carry content HTML (a new question, a reveal) are hydrated; canvas edits are ignored.
    const mo = 'MutationObserver' in root ? new MutationObserver((list) => {
      if (frame || !list.some((m) => Array.from(m.addedNodes).some(needsHydration))) return;
      frame = requestAnimationFrame(() => { frame = 0; SD.embeds.hydrate(el); });
    }) : null;
    if (mo) mo.observe(el, { childList: true, subtree: true });
    SD.embeds.hydrate(el);
    return {
      quiz: q,
      restart: () => q.restart(),
      destroy() { if (mo) mo.disconnect(); if (frame) cancelAnimationFrame(frame); q.destroy(); },
    };
  };
  /** "Last attempt: 3 of 4 · 2 days ago" for a quiz id, or ''. */
  L.lastAttemptLine = function (quizId) {
    const a = SD.quiz.latest(quizId);
    if (!a) return '';
    const best = L.bestScore(quizId);
    return html`<p class="last-attempt" data-testid="last-attempt">${icon('clock', { size: 16 })}<span>Last attempt: <strong>${U.fmtNum(a.score, 1)} of ${a.total}</strong>, ${U.fmtRelDay(a.at)}${best != null && a.total ? ` · best ${L.pct(best)}` : ''}. Every attempt is saved.</span></p>`;
  };

  // ------------------------------------------------------------------ countdown timer (tasks, drills, rounds)
  // Kept in memory per id, so leaving the page and coming back keeps the clock; a reload starts again.
  const TIMERS = new Map();
  const mmss = (ms) => { const s = Math.max(0, Math.round(Math.abs(ms) / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  /** countdown(el, { id, minutes, label, onEnd, compact }) → { destroy, elapsedMs, state } */
  L.countdown = function (el, o) {
    const total = Math.max(1, Math.round((Number(o.minutes) || 25) * 60000));
    let T = TIMERS.get(o.id);
    if (!T || T.total !== total) { T = { total, left: total, running: false, endsAt: 0, ended: false, started: false }; TIMERS.set(o.id, T); }
    const left = () => (T.running ? T.endsAt - Date.now() : T.left);
    el.innerHTML = String(html`<div class="cd${o.compact ? ' cd-compact' : ''}" data-testid="countdown">
      <div class="cd-face"><span class="cd-time nums" role="timer" aria-label="Time left"></span><span class="cd-label">${o.label || `${o.minutes} minutes`}</span></div>
      <div class="cd-bar" aria-hidden="true"><span class="cd-fill"></span></div>
      <div class="cd-btns">${SD.ui.button({ label: 'Start', icon: 'play', kind: 'primary', size: 'sm', act: 'cd-toggle', testid: 'cd-toggle' })}${SD.ui.button({ label: 'Reset', icon: 'reset', kind: 'ghost', size: 'sm', act: 'cd-reset' })}</div>
      <span class="visually-hidden cd-live" aria-live="polite"></span></div>`);
    const box = el.querySelector('.cd');
    const timeEl = box.querySelector('.cd-time');
    const fill = box.querySelector('.cd-fill');
    const live = box.querySelector('.cd-live');
    const toggle = box.querySelector('[data-act="cd-toggle"]');
    let tick = null;
    function paint() {
      const l = left();
      const over = l <= 0;
      timeEl.textContent = over && T.started ? `+${mmss(l)}` : mmss(l);
      timeEl.setAttribute('aria-label', over && T.started ? `Time is up, ${mmss(l)} over` : `${mmss(l)} left`);
      fill.style.width = `${U.clamp((1 - Math.max(0, l) / T.total) * 100, 0, 100)}%`;
      box.classList.toggle('is-running', T.running);
      box.classList.toggle('is-over', over && T.started);
      const want = T.running ? 'Pause' : T.started ? 'Resume' : 'Start';
      const lab = toggle.querySelector('.btn-label');
      if (lab.textContent !== want) {
        lab.textContent = want;
        toggle.querySelector('.icon').outerHTML = String(icon(T.running ? 'pause' : 'play', { size: 16 }));
      }
      if (over && T.started && !T.ended) {
        T.ended = true;
        live.textContent = `Time is up${o.label ? ` for ${o.label}` : ''}.`;
        SD.ui.toast(`Time is up${o.label ? `: ${o.label}` : ''}. Finish your thought, then commit.`, 'warn');
        if (o.onEnd) o.onEnd();
      }
    }
    function ensure() {
      if (T.running && !tick) tick = setInterval(paint, 500);
      if (!T.running && tick) { clearInterval(tick); tick = null; }
    }
    const onClick = (e) => {
      const b = e.target.closest('[data-act="cd-toggle"], [data-act="cd-reset"]');
      if (!b) return;
      if (b.dataset.act === 'cd-toggle') {
        if (T.running) { T.left = left(); T.running = false; live.textContent = `Paused with ${mmss(T.left)} left.`; }
        else { T.endsAt = Date.now() + T.left; T.running = true; T.started = true; if (!T.startedAt) T.startedAt = Date.now(); live.textContent = `Timer running: ${mmss(T.left)} left.`; }
      } else {
        T.running = false; T.left = T.total; T.ended = false; T.started = false; T.startedAt = 0;
        live.textContent = 'Timer reset.';
      }
      ensure();
      paint();
    };
    box.addEventListener('click', onClick);
    paint();
    ensure();
    return {
      state: T,
      start() { if (!T.running) toggle.click(); },
      elapsedMs: () => T.total - left(),
      destroy() { if (tick) clearInterval(tick); tick = null; box.removeEventListener('click', onClick); },
    };
  };

  // ------------------------------------------------------------------ the design canvas (or a text area)
  /** Mounts the canvas widget (or SD.canvas.open) for a task; without it, a text area with a commit button.
      o: { id, task: { prompt, minutes, checklist, model, first }, onCommit(info), lessonId, label }
      → { destroy, widget: true|false, committed() } */
  L.canvas = function (el, o) {
    const id = o.id;
    if (SD.canvas && typeof SD.canvas.open === 'function') {
      try {
        const h = SD.canvas.open(el, id, Object.assign({}, o.task || {}), { onCommit: () => o.onCommit && o.onCommit({ widget: true }), lessonId: o.lessonId });
        if (h) return { widget: true, destroy() { if (h.destroy) h.destroy(); } };
      } catch (e) { console.error(e); }
    }
    if (SD.widgets.has('canvas')) {
      const w = SD.widgets.mount(el, 'canvas', { id, task: o.task || null }, { lessonId: o.lessonId, onCommit: () => o.onCommit && o.onCommit({ widget: true }) });
      return { widget: true, destroy: () => w.destroy() };
    }
    const key = `canvas:${id}`;
    const saved = D().notes[key] || '';
    el.innerHTML = String(html`<div class="canvas-fallback" data-testid="design-text">
      <label class="field-label" for="${id}-txt">${o.label || 'Your design'}</label>
      <textarea class="textarea" id="${id}-txt" rows="9" data-notes-key="${key}" placeholder="Requirements with targets, the numbers, the API, the data model, the components and the data flow, two deep dives, the biggest risk.">${saved}</textarea>
      <p class="field-hint">The drawing canvas is not in this build, so write the outline here (sketch on paper if that helps). It is saved with your notes.</p></div>`);
    return { widget: false, destroy() {}, text: () => { const t = el.querySelector('textarea'); return t ? t.value : ''; } };
  };

  // ------------------------------------------------------------------ notes (delegated saving)
  /** A notes box saved to notes[key]. Wire once per screen with L.wireNotes(rootEl). */
  L.notesBox = function (key, prompt, o) {
    o = o || {};
    const text = D().notes[key] || '';
    return html`<section class="card notes-box${o.cls ? ' ' + o.cls : ''}" aria-labelledby="notes-${key}-h" data-testid="notes-box">
      <div class="card-head"><h2 class="card-title" id="notes-${key}-h">${icon('notes', { size: 20 })}${o.title || 'Your notes'}</h2><span class="muted small notes-status" aria-live="polite"></span></div>
      ${prompt ? html`<p class="notes-prompt">${raw(prompt)}</p>` : ''}
      <label class="visually-hidden" for="notes-${key}">${o.title || 'Your notes'}</label>
      <textarea class="textarea" id="notes-${key}" rows="${o.rows || 5}" data-notes-key="${key}" placeholder="${o.placeholder || 'Write in your own words: it is the fastest way to find what you have not understood yet.'}">${text}</textarea>
      <p class="field-hint">Saved automatically in this browser. All notes are on the <a href="#/notes">Notes</a> page and export as Markdown.</p></section>`;
  };
  /** Saves every [data-notes-key] textarea under rootEl (debounced); returns a cleanup that flushes. */
  L.wireNotes = function (rootEl) {
    const pending = new Map();
    const save = U.debounce(() => {
      const items = Array.from(pending.entries());
      pending.clear();
      if (!items.length) return;
      SD.store.update((d) => { for (const [k, v] of items) { if (String(v).trim()) d.notes[k] = String(v).slice(0, 20000); else delete d.notes[k]; } }, { note: items.map((x) => x[0]).join(',') });
      U.$$('.notes-status', rootEl).forEach((s) => { s.textContent = 'Saved'; });
    }, 400);
    const onInput = (e) => {
      const t = e.target.closest && e.target.closest('[data-notes-key]');
      if (!t) return;
      pending.set(t.dataset.notesKey, t.value);
      const box = t.closest('.notes-box');
      const st = box && box.querySelector('.notes-status');
      if (st) st.textContent = 'Saving…';
      save();
    };
    rootEl.addEventListener('input', onInput);
    return () => { save.flush(); rootEl.removeEventListener('input', onInput); };
  };

  // ------------------------------------------------------------------ rubrics (BRIEF A10)
  L.HLD_DIMS = [
    { key: 'requirements', label: 'Requirements and scope', sde1: 'Core features, with prompting', sde2: 'Drives scope; numeric non-functional targets', senior: 'Scope from business impact; hidden constraints' },
    { key: 'estimation', label: 'Estimation', sde1: 'Rough numbers, with help', sde2: 'Quick numbers that change decisions', senior: 'Numbers, including cost, rule options in or out' },
    { key: 'api', label: 'API and data model', sde1: 'A workable API and schema', sde2: 'Keys and indexes from access patterns', senior: 'Evolution, tenancy and data lifecycle' },
    { key: 'hld', label: 'High-level design', sde1: 'A working main flow', sde2: 'Clear components; sync and async on purpose', senior: 'Right-sized; no needless complexity' },
    { key: 'deepdives', label: 'Deep dives', sde1: 'One area, with guidance', sde2: 'Two areas unprompted, with mechanisms', senior: 'The hardest area, alternatives quantified' },
    { key: 'tradeoffs', label: 'Trade-offs', sde1: 'Names one alternative', sde2: 'Compares options on stated criteria', senior: 'Ties trade-offs to SLOs, cost and risk' },
    { key: 'reliability', label: 'Reliability and operations', sde1: 'Mentions replication', sde2: 'Failures, retries, idempotency, monitoring', senior: 'Degradation, DR with RPO and RTO, safe rollout' },
    { key: 'communication', label: 'Communication', sde1: 'Follows the interviewer', sde2: 'Drives and checks in', senior: 'Leads, absorbs interruptions, summarises' },
  ];
  L.MC_DIMS = [
    { key: 'runs', label: 'Runs and demos', two: 'Compiles, but the demo needs hand-holding or a requirement is missing', four: 'Runs from main and a demo shows every requirement working' },
    { key: 'modelling', label: 'Modelling', two: 'A few large classes; entities and responsibilities blur together', four: 'Entities, value objects and services each own one job; names match the prompt' },
    { key: 'extensibility', label: 'Extensibility', two: 'A new rule means editing switch statements in several places', four: 'Rules that will change sit behind interfaces; an extension adds a class, not edits' },
    { key: 'quality', label: 'Code quality', two: 'Works, with duplicated logic, unclear names or silent failures', four: 'Readable, small methods, validation with clear exceptions, no dead code' },
    { key: 'concurrency', label: 'Concurrency and edge cases', two: 'Shared state is unguarded, or one global lock serialises everything', four: 'Shared state is safe with the narrowest lock or a concurrent structure, and edge cases are handled' },
    { key: 'tests', label: 'Tests', two: 'One or two happy-path tests', four: 'Eight or more meaningful tests, including edge cases and a concurrency test' },
    { key: 'time', label: 'Time management and narration', two: 'Runs out of time or codes in silence', four: 'Thin working slices on schedule, narrating trade-offs while coding' },
  ];
  /** Rubric dimensions from content (SD.C.interview.hldRubric/mcRubric) when they carry labels, else the built-in A10 ones. */
  L.dims = function (kind) {
    const base = kind === 'mc' ? L.MC_DIMS : L.HLD_DIMS;
    const src = C().interview && C().interview[kind === 'mc' ? 'mcRubric' : 'hldRubric'];
    const list = src && Array.isArray(src.dimensions) ? src.dimensions : null;
    if (!list || !list.length) return base.map((d) => Object.assign({}, d));
    return list.map((x) => {
      const k = typeof x === 'string' ? x : x && (x.id || x.key);
      const b = base.find((d) => d.key === k) || { key: k, label: k };
      return Object.assign({}, b, typeof x === 'object' ? { label: x.label || x.title || b.label } : {});
    }).filter((d) => d.key);
  };
  /** { n, mean, min, complete, hire } for scores { dim: 1–4 } over dims. */
  L.verdict = function (scores, dims) {
    const vals = dims.map((d) => Number(scores && scores[d.key])).filter((v) => v >= 1 && v <= 4);
    const mean = vals.length ? U.sum(vals) / vals.length : null;
    const min = vals.length ? Math.min(...vals) : null;
    const complete = vals.length === dims.length;
    return { n: vals.length, total: dims.length, mean, min, complete, hire: complete && mean >= 3 && min > 1 };
  };
  /** Rubric form: one row per dimension with optional "sounds like a 2 / 4" examples, a 1–4 choice and an optional reason.
      o: { id, dims, scores, reasons: bool, reasonValues, examples: { dim: { two, four } }, levels: bool } */
  L.rubricForm = function (o) {
    const scores = o.scores || {};
    const ex = o.examples || {};
    return html`<div class="rubric" data-rubric="${o.id}" data-testid="rubric">${o.dims.map((d) => {
      const e = ex[d.key] || (d.two || d.four ? { two: d.two, four: d.four } : null);
      const info = (o.levels && d.sde2) || e;
      return html`<fieldset class="rubric-row" data-dim="${d.key}"><legend class="rubric-dim">${d.label}</legend>
        <div class="rubric-grid${info ? '' : ' is-bare'}">${info ? html`<div class="rubric-info">
        ${o.levels && d.sde2 ? html`<p class="rubric-levels"><span><strong>SDE-1 hire:</strong> ${d.sde1}</span><span><strong>SDE-2 hire:</strong> ${d.sde2}</span><span><strong>Senior hire:</strong> ${d.senior}</span></p>` : ''}
        ${e ? html`<div class="rubric-ex"><p><span class="rubric-tag tag-2">Sounds like a 2</span>${raw(e.two || '')}</p><p><span class="rubric-tag tag-4">Sounds like a 4</span>${raw(e.four || '')}</p></div>` : ''}</div>` : ''}
        <div class="rubric-score">${SD.ui.segmented({ name: `${o.id}-${d.key}`, label: `${d.label}: score from 1 to 4`, options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) })), value: scores[d.key] != null ? String(scores[d.key]) : '', size: 'sm' })}
        ${o.reasons ? html`<label class="visually-hidden" for="${o.id}-${d.key}-why">Reason for the ${d.label} score</label><input class="input rubric-why" id="${o.id}-${d.key}-why" data-why="${d.key}" type="text" maxlength="200" placeholder="Reason, in one line" value="${(o.reasonValues && o.reasonValues[d.key]) || ''}">` : ''}</div></div></fieldset>`;
    })}</div>`;
  };
  L.readRubric = function (rootEl, id, dims) {
    const scores = {};
    const reasons = {};
    for (const d of dims) {
      const c = rootEl.querySelector(`input[name="${CSS.escape(`${id}-${d.key}`)}"]:checked`);
      if (c) scores[d.key] = Number(c.value);
      const w = rootEl.querySelector(`[data-rubric="${CSS.escape(id)}"] [data-why="${CSS.escape(d.key)}"]`);
      if (w && w.value.trim()) reasons[d.key] = w.value.trim().slice(0, 200);
    }
    return { scores, reasons };
  };
  /** The verdict line under a rubric. o: { level: "SDE-2", extra: [{ ok, text }] } */
  L.verdictBox = function (v, o) {
    o = o || {};
    const extra = (o.extra || []).filter(Boolean);
    const extraOk = extra.every((x) => x.ok);
    if (!v.n) return html`<p class="verdict is-empty" data-testid="verdict">${icon('info', { size: 18 })}<span>Score each line from 1 to 4. A mean of 3 or more with no 1 suggests a hire at ${o.level || 'that level'}.</span></p>`;
    const hire = v.hire && extraOk;
    const text = !v.complete ? `${v.n} of ${v.total} lines scored so far.`
      : hire ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: this suggests a hire at ${o.level || 'this level'}.`
        : v.min <= 1 ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: a 1 anywhere means not yet. Fix that line first.`
          : v.mean < 3 ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: below the bar of 3. Pick the two lowest lines to practise.`
            : `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}, but a required condition is not met yet.`;
    return html`<div class="verdict ${!v.complete ? 'is-partial' : hire ? 'is-hire' : 'is-not'}" data-testid="verdict">
      ${icon(!v.complete ? 'half-circle' : hire ? 'check-circle' : 'alert', { size: 20 })}<div><p class="verdict-text"><strong>${!v.complete ? 'In progress' : hire ? 'Hire signal' : 'Not yet'}</strong> ${text}</p>
      ${extra.length ? html`<ul class="verdict-extra" role="list">${extra.map((x) => html`<li class="${x.ok ? 'is-ok' : 'is-no'}">${icon(x.ok ? 'check' : 'x', { size: 14 })}${x.text}</li>`)}</ul>` : ''}
      <p class="verdict-note">Self-checked: you scored yourself against the rubric.</p></div></div>`;
  };

  // ------------------------------------------------------------------ weakest topic (reviews)
  /** Lowest quiz accuracy by topic tag (question topic, else the lesson's topics), with the lesson to revise;
      falls back to SD.progress.weakestTopic(). → { title, href, acc, kind } | null */
  L.weakTopic = function () {
    const per = new Map();
    const lessons = C().lessons || {};
    const addQ = (topics, ok, lessonId) => {
      for (const t of topics) {
        const r = per.get(t) || { n: 0, ok: 0, lessons: new Set() };
        r.n++; if (ok) r.ok++;
        if (lessonId) r.lessons.add(lessonId);
        per.set(t, r);
      }
    };
    const findQs = (quizId) => {
      let m;
      if ((m = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(quizId))) { const l = lessons[m[1]]; return l ? { qs: l[m[3]] || [], lesson: l } : null; }
      if ((m = /^(m\d\d)-quiz$/.exec(quizId))) { const mod = L.module(m[1]); return mod ? { qs: mod.quiz || [], lesson: null } : null; }
      if (C().reviews && C().reviews[quizId]) return { qs: C().reviews[quizId].quiz || [], lesson: null };
      if (C().checkpoints && C().checkpoints[quizId]) return { qs: (C().checkpoints[quizId].test || {}).questions || [], lesson: null };
      return null;
    };
    for (const id of Object.keys(D().quizzes)) {
      const a = SD.quiz.latest(id);
      if (!a || !a.answers) continue;
      const f = findQs(id);
      if (!f) continue;
      const wrong = new Set(a.wrong || []);
      for (const qid of Object.keys(a.answers)) {
        const q = f.qs.find((x) => x.id === qid);
        if (!q) continue;
        const topics = q.topic ? [q.topic] : f.lesson && Array.isArray(f.lesson.topics) ? f.lesson.topics.slice(0, 2) : [];
        if (topics.length) addQ(topics, !wrong.has(qid), f.lesson ? f.lesson.id : null);
      }
    }
    let best = null;
    for (const [topic, r] of per) {
      if (r.n < 2) continue;
      const acc = r.ok / r.n;
      if (acc < 1 && (!best || acc < best.acc)) best = { topic, acc, n: r.n, lessons: r.lessons };
    }
    if (best) {
      let lessonId = Array.from(best.lessons)[0];
      if (!lessonId) { const l = L.lessonOrder().find((x) => lessons[x.id] && (lessons[x.id].topics || []).includes(best.topic)); lessonId = l && l.id; }
      const info = lessonId ? L.outline(lessonId) : null;
      return { kind: 'topic', topic: best.topic, title: best.topic.replace(/-/g, ' '), acc: best.acc, n: best.n, href: info ? L.lessonHref(lessonId) : '#/learn', lesson: info };
    }
    const w = SD.progress.weakestTopic();
    return w ? Object.assign({ n: null }, w) : null;
  };

  // ------------------------------------------------------------------ downloads
  /** Zip of a file prefix (paths start at the prefix's last folder): { count, button }. */
  L.zipButton = function (prefix, label, o) {
    o = o || {};
    const n = Object.keys(SD.files.under(prefix)).length;
    if (!n) return '';
    return SD.ui.button({ label: `${label} (.zip, ${U.plural(n, 'file')})`, icon: 'download', kind: o.kind || 'secondary', size: o.size, act: 'dl-zip', testid: o.testid, attrs: { 'data-prefix': prefix, 'data-name': o.name || `${String(prefix).split('/').filter(Boolean).slice(-2).join('-')}.zip` } });
  };
  /** Delegated download buttons ([data-act="dl-zip"], [data-act="dl-file"], [data-act="dl-text"]) under rootEl. */
  L.wireDownloads = function (rootEl, texts) {
    const onClick = (e) => {
      const b = e.target.closest('[data-act="dl-zip"], [data-act="dl-file"], [data-act="dl-text"]');
      if (!b) return;
      if (b.dataset.act === 'dl-zip') SD.files.downloadZip(b.dataset.prefix, b.dataset.name);
      else if (b.dataset.act === 'dl-file') SD.files.download(b.dataset.path);
      else if (b.dataset.act === 'dl-text' && texts && texts[b.dataset.key] != null) U.download(b.dataset.name || 'file.txt', texts[b.dataset.key], b.dataset.mime || 'text/plain;charset=utf-8');
    };
    rootEl.addEventListener('click', onClick);
    return () => rootEl.removeEventListener('click', onClick);
  };

  // ------------------------------------------------------------------ misc
  /** Builds the "On this page" list from parts that are visible (revision mode hides some). */
  L.toc = function (rootEl, items) {
    const rev = document.body.classList.contains('revision');
    const list = items.filter((it) => {
      const el = document.getElementById(it.id);
      if (!el) return false;
      if (rev && el.closest('.rev-hide')) return false;
      return !el.closest('[hidden]');
    });
    SD.layout.setToc(list);
    return list;
  };
  /** Re-runs fn when revision mode changes (returns off()). */
  L.onRevision = function (fn) {
    // The store emits before SD.layout applies body.revision, so run on the next tick.
    return SD.store.on('change', (d, info) => { if (info && info.settings === 'revision') setTimeout(fn, 0); });
  };
  L.nowISO = () => new Date(U.now()).toISOString();
  /** Content headings get ids from their text; one that equals a part id ("setup", "verify") would break the
      anchors the Session screen links to, so it is renamed inside the content HTML. */
  L.dedupeIds = function (rootEl, ids) {
    for (const id of ids) {
      const all = U.$$(`[id="${CSS.escape(id)}"]`, rootEl);
      for (const el of all) if (!el.matches('.lesson-part, .wt-sec, .wt-h')) el.id = `c-${id}`;
    }
  };
  L.crumbsLearn = (m, extra) => [{ label: 'Learn', href: '#/learn' }].concat(m ? [{ label: `Module ${m.num}`, href: `#/learn/${m.id}` }] : []).concat(extra || []);
  /** A not-in-this-build page. */
  L.missing = function (rootEl, o) {
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ crumbs: o.crumbs, eyebrow: o.eyebrow, title: o.title })}
      <div class="card">${SD.ui.empty({ title: o.emptyTitle || 'Not in this build', body: o.body || 'This page is not part of this build of the course.', action: o.action || SD.ui.button({ label: 'Back to Learn', href: '#/learn', kind: 'primary' }) })}</div>`);
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);

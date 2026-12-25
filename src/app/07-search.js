/* SD.search: global search over COURSE.search plus pages, sessions and the course outline.
   Opens with "/" or Ctrl/⌘ + K; a combobox with a listbox of results (↑ ↓ Enter Esc). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, esc } = U;

  let INDEX = null;
  const norm = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const PAGES = [
    ['Today', '#/today', 'sessions due streak minutes'], ['Plan', '#/plan', 'calendar schedule pace order projected finish'],
    ['Learn', '#/learn', 'modules lessons'], ['Practice', '#/practice', 'flashcards quizzes drills simulators'],
    ['Flashcards', '#/practice/cards', 'review spaced repetition leitner'], ['Weekly mixed quiz', '#/practice/weekly', 'interleaving'],
    ['Projects', '#/projects', 'portfolio'], ['Interview', '#/interview', 'question bank mock'],
    ['Mock interview round', '#/interview/mock', 'timed rubric'], ['Reference', '#/reference', 'cheat sheets'],
    ['Glossary', '#/glossary', 'terms definitions'], ['Numbers to know', '#/numbers', 'facts latency figures'],
    ['Command reference', '#/commands', 'cli api'], ['Progress', '#/progress', 'mastery heatmap hours readiness'],
    ['Notes', '#/notes', 'markdown export'], ['Settings', '#/settings', 'theme pace backup export import reset'],
    ['Versions and sources', '#/settings/sources', 'facts checked dates'],
  ];

  /** The search index: [{ t, k, r, s, w, n: normalised title, h: normalised haystack }]. */
  function index() {
    if (INDEX) return INDEX;
    const C = SD.C || {};
    const out = [];
    const seen = new Set();
    const add = (e) => {
      if (!e || !e.t || !e.r || seen.has(e.r)) return;
      seen.add(e.r);
      out.push(Object.assign({}, e, { n: norm(e.t), h: norm(`${e.t} ${e.s || ''} ${e.w || ''} ${e.k || ''}`) }));
    };
    (C.search || []).forEach(add);
    for (const m of C.modules || []) {
      add({ t: `${m.num}. ${m.title}`, k: 'Module', r: `#/learn/${m.id}`, s: m.short || '' });
      for (const l of m.outline || []) add({ t: `${l.num} ${l.title}`, k: l.kind === 'walkthrough' ? 'Walkthrough' : l.kind === 'mc' ? 'Machine coding' : 'Lesson', r: `#/learn/${m.id}/${l.id}`, s: `Module ${m.num}: ${m.title}` });
    }
    for (const s of C.sessions || []) add({ t: `Session ${s.num}: ${s.title}`, k: 'Session', r: `#/session/${s.id}`, s: SD.ui.kindLabel(s.kind), w: s.id });
    for (const [t, r, w] of PAGES) add({ t, k: 'Page', r, w });
    INDEX = out;
    return out;
  }

  /** Ranked results: every query word must appear in the title, snippet or extra words. */
  function query(q, limit) {
    const qw = words(q);
    if (!qw.length) return [];
    const full = norm(q).trim();
    const res = [];
    for (const e of index()) {
      let score = 0;
      let ok = true;
      const tw = words(e.t);
      for (const w of qw) {
        if (tw.includes(w)) score += 12;
        else if (tw.some((x) => x.startsWith(w))) score += 8;
        else if (e.h.includes(w)) score += 2;
        else { ok = false; break; }
      }
      if (!ok) continue;
      if (e.n.startsWith(full)) score += 20;
      else if (e.n.includes(full)) score += 8;
      if (e.k === 'Page') score += 3;
      res.push({ e, score });
    }
    res.sort((a, b) => b.score - a.score || a.e.t.length - b.e.t.length);
    return res.slice(0, limit || 40).map((x) => x.e);
  }

  /** Title with the query words marked (escaped HTML). */
  function mark(text, q) {
    const qw = words(q).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const s = esc(text);
    if (!qw.length) return s;
    const re = new RegExp(`\\b(${qw.join('|')})`, 'gi');
    return s.replace(re, '<mark>$1</mark>');
  }

  function quickLinks() {
    const next = SD.plan && SD.plan.ready() ? SD.plan.nextSession() : null;
    const items = [];
    if (next) items.push({ t: `Next session: ${next.title}`, k: 'Session', r: `#/session/${next.id}` });
    items.push({ t: 'Today', k: 'Page', r: '#/today' }, { t: 'Plan', k: 'Page', r: '#/plan' }, { t: 'Progress', k: 'Page', r: '#/progress' }, { t: 'Settings', k: 'Page', r: '#/settings' });
    return items;
  }

  let openDialog = null;
  function open(initial) {
    if (openDialog) { const i = document.getElementById('search-input'); if (i) i.focus(); return openDialog; }
    const total = index().length;
    const body = html`<div class="search-box">${SD.ui.icon('search', { size: 20 })}
      <input type="text" id="search-input" class="search-input" role="combobox" aria-expanded="true" aria-controls="search-list" aria-autocomplete="list"
        aria-label="Search the course" placeholder="Search lessons, questions, terms, commands…" autocomplete="off" spellcheck="false" data-testid="search-input">
      <kbd class="kbd search-esc">Esc</kbd></div>
      <p class="visually-hidden" id="search-status" aria-live="polite"></p>
      <ul id="search-list" class="search-list" role="listbox" aria-label="Search results" data-testid="search-results"></ul>
      <p class="search-help"><span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> move</span><span><kbd class="kbd">Enter</kbd> open</span><span>${U.fmtNum(total)} entries</span></p>`;
    openDialog = SD.ui.dialog({
      title: 'Search', body, size: 'lg', cls: 'search-dialog', testid: 'search-dialog', initialFocus: '#search-input',
      onOpen(d, close) {
        const input = d.querySelector('#search-input');
        const list = d.querySelector('#search-list');
        const status = d.querySelector('#search-status');
        let results = [];
        let active = 0;
        const paint = () => {
          const q = input.value;
          results = q.trim() ? query(q) : quickLinks();
          active = 0;
          if (!results.length) {
            list.innerHTML = String(html`<li class="search-empty" role="presentation">No results for “${q}”. Try fewer or different words.</li>`);
            input.removeAttribute('aria-activedescendant');
            status.textContent = 'No results';
            return;
          }
          list.innerHTML = results.map((e, i) => `<li role="option" id="sr-${i}" class="search-item" aria-selected="${i === 0}" data-i="${i}">` +
            `<span class="search-kind">${esc(e.k || '')}</span><span class="search-main"><span class="search-title">${mark(e.t, q)}</span>` +
            `${e.s ? `<span class="search-snip">${esc(String(e.s).slice(0, 140))}</span>` : ''}</span></li>`).join('');
          input.setAttribute('aria-activedescendant', 'sr-0');
          status.textContent = q.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Suggestions';
        };
        const setActive = (i) => {
          if (!results.length) return;
          active = (i + results.length) % results.length;
          U.$$('.search-item', list).forEach((li, k) => li.setAttribute('aria-selected', k === active ? 'true' : 'false'));
          const li = document.getElementById(`sr-${active}`);
          input.setAttribute('aria-activedescendant', `sr-${active}`);
          if (li) li.scrollIntoView({ block: 'nearest' });
        };
        const go = (i) => {
          const e = results[i];
          if (!e) return;
          close(null);
          SD.router.go(e.r);
        };
        const paintSoon = U.debounce(paint, 60);
        input.addEventListener('input', paintSoon);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (paintSoon.pending()) paintSoon.flush(); setActive(active + 1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
          else if (e.key === 'Enter') { e.preventDefault(); if (paintSoon.pending()) paintSoon.flush(); go(active); }
          else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0); }
          else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); setActive(results.length - 1); }
        });
        list.addEventListener('click', (e) => { const li = e.target.closest('.search-item'); if (li) go(Number(li.dataset.i)); });
        list.addEventListener('mousemove', (e) => { const li = e.target.closest('.search-item'); if (li && Number(li.dataset.i) !== active) setActive(Number(li.dataset.i)); });
        if (initial) input.value = initial;
        paint();
      },
      onClose() { openDialog = null; },
    });
    return openDialog;
  }

  SD.search = { index, query, open, mark, reset() { INDEX = null; } };
})(typeof window !== 'undefined' ? window : globalThis);

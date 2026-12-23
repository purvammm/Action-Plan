/* Global search (B2): "/" or Ctrl/Cmd + K opens a palette over App.C.search (lessons, labs, interview
 * questions, glossary terms, cheat sheets, commands, reference pages), the modules, the app's screens
 * and the learner's own notes. Results are grouped by type and keyboard navigable
 * (Up/Down, Enter, Escape). ARIA combobox (input) + listbox with groups.
 * Learner notes are untrusted: snippets are built from text nodes only.
 * App.search = {open(query?), close(), query(q) -> [{type, label, items}]}. Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const ui = App.ui;

  const GROUPS = [
    ['screen', 'Go to'], ['module', 'Modules'], ['lesson', 'Lessons'], ['lab', 'Labs'], ['note', 'Your notes'],
    ['command', 'Commands'], ['term', 'Glossary'], ['cheatsheet', 'Cheat sheets'], ['question', 'Interview questions'], ['page', 'Reference pages'],
  ];
  const LIMIT = { screen: 4, module: 4, lesson: 6, lab: 4, note: 5, command: 6, term: 5, cheatsheet: 4, question: 6, page: 4 };
  const BOOST = { screen: 6, module: 5, lesson: 4, lab: 2, note: 3, command: 2, term: 3, cheatsheet: 1, question: 0, page: 1 };
  const SCREENS = [
    ['Today', '#/today', 'home dashboard due'], ['Plan', '#/plan', 'calendar schedule pace finish'], ['Learn', '#/learn', 'modules lessons'],
    ['Practice', '#/practice', 'labs quizzes drills'], ['Flashcard review', '#/practice/cards', 'cards spaced review deck'], ['Simulators', '#/practice/sim', 'widgets visualisers'],
    ['Troubleshooting drills', '#/practice/drills', 'break fix'], ['Practice exams', '#/exams', 'cka ckad mock exam'], ['Projects', '#/projects', 'portfolio'],
    ['Interview', '#/interview', 'questions mock star'], ['Reference', '#/reference', 'cheat sheets glossary'], ['Glossary', '#/reference/glossary', 'terms definitions'],
    ['Cheat sheets', '#/reference/cheatsheets', 'commands printable'], ['Command reference', '#/reference/commands', 'kubectl docker helm'],
    ['Progress', '#/progress', 'mastery heatmap readiness'], ['Notes', '#/notes', 'my notes export markdown'], ['Settings', '#/settings', 'theme backup export import reset pace'],
    ['Versions & sources', '#/settings/versions', 'versions sources facts checked'],
  ];

  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  let index = null;
  function buildIndex() {
    const items = [];
    for (const [title, route, kw] of SCREENS) if (App.match(route.slice(1))) items.push({ t: 'screen', id: 'screen:' + route, title, text: kw, route });
    if (App.C) {
      for (const m of App.C.modules) items.push({ t: 'module', id: m.id, title: `Module ${m.n}: ${m.title}`, text: (App.text(m.intro) || '').slice(0, 300), route: `#/learn/${m.id}` });
      for (const it of App.C.search || []) items.push({ t: it.t, id: it.id, title: it.title, text: it.text || '', route: it.route });
    }
    for (const it of items) { it._t = norm(it.title); it._x = norm(it.text); }
    return items;
  }
  function noteItems() {
    const st = App.store.state;
    const out = [];
    for (const [lid, n] of Object.entries((st && st.notes) || {})) {
      if (!n || typeof n.text !== 'string' || !n.text.trim()) continue;
      const l = App.C && App.C.lessons[lid];
      const it = { t: 'note', id: 'note:' + lid, title: l ? `Note on ${l.n} ${l.title}` : `Note on ${lid}`, text: n.text.slice(0, 4000), route: l ? `#/learn/${l.module}/${lid}` : '#/notes' };
      it._t = norm(it.title); it._x = norm(it.text);
      out.push(it);
    }
    return out;
  }

  /** Search. Returns groups [{type, label, items: [{t, id, title, text, route, score}]}] in display order. */
  function query(q) {
    if (!index) index = buildIndex();
    const qn = norm(q).trim();
    const terms = qn.split(/\s+/).filter(Boolean);
    const pool = index.concat(noteItems());
    let hits = [];
    if (!terms.length) {
      hits = pool.filter((it) => it.t === 'screen').map((it) => ({ ...it, score: 0 }));
      const next = App.plan && App.plan.next && App.plan.next();
      if (next && App.match('/session/' + next.id)) hits.unshift({ t: 'screen', id: 'next', title: `Continue: ${next.title || 'next session'}`, text: '', route: `#/session/${next.id}`, score: 1 });
    } else {
      for (const it of pool) {
        let score = 0;
        let ok = true;
        for (const term of terms) {
          const ti = it._t.indexOf(term);
          if (ti >= 0) score += ti === 0 ? 30 : /[^a-z0-9]/.test(it._t[ti - 1]) ? 20 : 8;
          else if (it._x.indexOf(term) >= 0) score += 3;
          else { ok = false; break; }
        }
        if (!ok) continue;
        if (it._t === qn) score += 60; else if (it._t.startsWith(qn)) score += 20;
        score += BOOST[it.t] || 0;
        hits.push({ ...it, score });
      }
      hits.sort((a, b) => b.score - a.score || a.title.length - b.title.length);
    }
    const groups = [];
    for (const [type, label] of GROUPS) {
      const items = hits.filter((x) => x.t === type).slice(0, LIMIT[type] || 5);
      if (items.length) groups.push({ type, label, items });
    }
    return groups;
  }

  // ------------------------------------------------------------------ rendering helpers (text nodes only)
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function marked(text, terms) {
    const frag = document.createDocumentFragment();
    if (!terms.length) { frag.appendChild(document.createTextNode(text)); return frag; }
    const re = new RegExp('(' + terms.map(reEsc).join('|') + ')', 'ig');
    let last = 0;
    String(text).replace(re, (m, g, i) => {
      if (i > last) frag.appendChild(document.createTextNode(text.slice(last, i)));
      frag.appendChild(h('mark', m));
      last = i + m.length;
      return m;
    });
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }
  function snippet(text, terms) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    const low = t.toLowerCase();
    let i = -1;
    for (const term of terms) { const j = low.indexOf(term); if (j >= 0 && (i < 0 || j < i)) i = j; }
    if (i < 0) return t.slice(0, 110) + (t.length > 110 ? '…' : '');
    const start = Math.max(0, i - 40);
    return (start ? '…' : '') + t.slice(start, start + 120) + (start + 120 < t.length ? '…' : '');
  }

  // ------------------------------------------------------------------ palette
  let cur = null; // {modal, input, list, status, options, active}
  function open(initial) {
    if (cur) { cur.input.focus(); return; }
    const listId = App.util.uid('sr-list');
    const input = h('input.palette-input', {
      id: listId + '-q', type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': listId, 'aria-autocomplete': 'list',
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'Search lessons, commands, terms, questions…',
    });
    const list = h('div.palette-list', { id: listId, role: 'listbox', 'aria-label': 'Search results' });
    const status = h('p.palette-status', { role: 'status', 'aria-live': 'polite' });
    const content = h('div.palette',
      h('div.palette-head',
        h('label.visually-hidden', { for: input.id }, 'Search the course'),
        h('span.palette-icon', ui.icon('search', 20)), input,
        h('button.palette-esc', { type: 'button', 'aria-label': 'Close search', onclick: () => close() }, h('kbd', 'Esc'))),
      list,
      h('div.palette-foot', status, h('p.palette-keys', { 'aria-hidden': 'true' }, h('kbd', '↑'), h('kbd', '↓'), ' move ', h('kbd', 'Enter'), ' open ', h('kbd', 'Esc'), ' close')));
    cur = { input, list, status, options: [], active: -1, terms: [] };
    cur.modal = ui.modal({ content, className: 'dialog-palette', label: 'Search the course', initialFocus: () => input, onClose: () => { cur = null; } });
    input.addEventListener('input', () => update(input.value));
    input.addEventListener('keydown', onKey);
    list.addEventListener('mousemove', (e) => { const o = e.target.closest('[role=option]'); if (o && cur) setActive(cur.options.indexOf(o), false); });
    list.addEventListener('click', (e) => { const o = e.target.closest('[role=option]'); if (o) choose(o); });
    if (initial) input.value = initial;
    update(input.value);
  }
  function close(co) { if (cur) cur.modal.close(null, co); }

  function update(q) {
    if (!cur) return;
    const groups = query(q);
    const terms = norm(q).trim().split(/\s+/).filter(Boolean);
    cur.terms = terms;
    const opts = [];
    const nodes = groups.map((g, gi) => {
      const gid = `${cur.list.id}-g${gi}`;
      return h('div.palette-group', { role: 'group', 'aria-labelledby': gid },
        h('div.palette-group-label', { id: gid, role: 'presentation' }, g.label),
        g.items.map((it) => {
          const o = h('div.palette-opt', { role: 'option', id: `${cur.list.id}-o${opts.length}`, 'aria-selected': 'false', dataset: { route: it.route, type: it.t } },
            h('span.palette-opt-title', { class: it.t === 'command' ? 'is-code' : null }, marked(it.title, terms)),
            it.t !== 'screen' && it.text && terms.length ? h('span.palette-opt-text', marked(snippet(it.text, terms), terms)) : null);
          opts.push(o);
          return o;
        }));
    });
    cur.list.replaceChildren(...nodes);
    cur.options = opts;
    const n = opts.length;
    if (!n) cur.list.appendChild(h('p.palette-empty', terms.length ? `Nothing matches “${q.trim()}”. Try fewer or different words.` : 'Type to search.'));
    cur.input.setAttribute('aria-expanded', String(n > 0));
    cur.status.textContent = !terms.length ? 'Type to search lessons, commands, terms and questions.' : n ? `${n} result${n === 1 ? '' : 's'}` : 'No results';
    setActive(n ? 0 : -1, false);
  }
  function setActive(i, scroll) {
    if (!cur) return;
    if (cur.active >= 0 && cur.options[cur.active]) cur.options[cur.active].setAttribute('aria-selected', 'false');
    cur.active = i;
    const o = cur.options[i];
    if (o) {
      o.setAttribute('aria-selected', 'true');
      cur.input.setAttribute('aria-activedescendant', o.id);
      if (scroll !== false) o.scrollIntoView({ block: 'nearest' });
    } else cur.input.removeAttribute('aria-activedescendant');
  }
  function onKey(e) {
    if (!cur) return;
    const n = cur.options.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (n) setActive((cur.active + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) setActive((cur.active - 1 + n) % n); }
    else if (e.key === 'PageDown') { e.preventDefault(); if (n) setActive(Math.min(n - 1, cur.active + 5)); }
    else if (e.key === 'PageUp') { e.preventDefault(); if (n) setActive(Math.max(0, cur.active - 5)); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = cur.options[cur.active]; if (o) choose(o); }
  }
  function choose(o) {
    const route = o.dataset.route;
    close({ restoreFocus: false });
    if (!route) return;
    if (route === location.hash) { App.render({ scroll: 'top' }); ui.focus(App.$('h1', App.layout.main) || App.layout.main); }
    else App.go(route);
  }

  const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) && !(el.tagName === 'INPUT' && /^(button|checkbox|radio|submit|reset|range|color|file)$/i.test(el.type));
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      if (cur) close(); else if (!ui.isModalOpen()) open();
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !cur && !editable(e.target) && !ui.isModalOpen()) { e.preventDefault(); open(); }
  });
  // The index includes routes that exist, so rebuild it once every screen has registered.
  App.on('ready', () => { index = null; });

  App.search = { open, close, query, isOpen: () => !!cur };
})();

/* Global search (press / or Ctrl/⌘+K): modules, lessons (titles and "In simple words"), quiz, checkpoint and
   SAA questions, interview questions and practice (drills, design exercises, mocks, STAR prompts), projects,
   decision records, the service map, glossary terms, CLI commands, cheat sheets, pages and the app's own
   screens. The index is built from COURSE the first time search opens. Keyboard: type to filter, ↑/↓ to
   move, Enter to open, Esc to close (APG combobox with a listbox popup). Results link to routes through
   App.href, so round 2's routes are followed automatically. */
(function () {
  'use strict';
  var h = U.h;
  var index = null;
  var indexSig = '';
  var MAX = 60;
  var TYPE = {
    page: ['Page', 'muted'], module: ['Module', 'accent'], lesson: ['Lesson', 'accent'], question: ['Question', 'info'], saa: ['SAA', 'info'],
    interview: ['Interview', 'ok'], term: ['Glossary', 'warn'], command: ['Command', 'muted'], cheatsheet: ['Cheat sheet', 'muted'], lab: ['Lab', 'accent'],
    practice: ['Interview practice', 'ok'], project: ['Project', 'accent'], adr: ['Decision record', 'muted'], map: ['Service map', 'muted']
  };
  var RANK = { page: 1, module: 6, lesson: 7, lab: 5, project: 5, term: 5, cheatsheet: 4, practice: 3, adr: 3, command: 3, map: 2, question: 2, interview: 2, saa: 1 };

  function norm(s) {
    var t = String(s == null ? '' : s).toLowerCase();
    if (t.normalize) t = t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    return t.replace(/\s+/g, ' ').trim();
  }
  function plain(md) { return U.stripMd(md); }
  function cut(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }

  function signature() {
    var C = App.course.data();
    return [(C.modules || []).length, App.course.lessons().length, (C.glossary || []).length, (C.interview || []).length, (C.commands || []).length, (C.saa || []).length,
      (C.drills || []).length, (C.designs || []).length, (C.mocks || []).length, (C.behavioural || []).length, (C.projects || []).length, (C.adrs || []).length, (C.serviceMap || []).length].join(':');
  }

  function build() {
    var C = App.course.data();
    var out = [];
    function add(type, title, sub, text, href) {
      if (!title || !href) return;
      out.push({ type: type, title: title, sub: sub || '', href: href, t: norm(title), x: norm(title + ' ' + (sub || '') + ' ' + (text || '')) });
    }
    [['Today', '#/today', 'today due sessions streak'], ['Plan', '#/plan', 'calendar schedule pace finish date'], ['Progress', '#/progress', 'mastery heatmap hours readiness'],
      ['Notes', '#/notes', 'lesson notes export markdown'], ['Settings', '#/settings', 'theme text size backup import export reset pace'],
      ['Versions & sources', '#/settings/sources', 'prices versions checked dates sources'], ['Flashcard review', App.href.flashcards(), 'flashcards spaced review due cards'],
      ['Practice', '#/practice', 'labs quizzes drills'], ['Projects', '#/projects', 'portfolio milestones'], ['Interview', '#/interview', 'questions mock'], ['Reference', '#/reference', 'cheat sheets glossary commands']
    ].forEach(function (p) { add('page', p[0], 'Screen', p[2], p[1]); });
    App.course.modules().forEach(function (m) {
      var num = App.course.moduleNum(m);
      var mname = 'Module ' + num + ': ' + App.course.moduleTitle(m);
      add('module', mname, 'Phase ' + (m.phase || '?'), plain(m.intro), App.href.module(m.id));
      (m.lessons || []).forEach(function (l) {
        if (!l || !l.id) return;
        add('lesson', (l.num ? l.num + ' ' : '') + (l.title || l.id), mname, plain(l.simple) + ' ' + (l.recall && l.recall.line ? plain(l.recall.line) : ''), App.href.lesson(l.id));
        (l.quick || []).forEach(function (q) { if (q && q.stem) add('question', cut(plain(q.stem), 140), 'Quick question · ' + (l.num || l.id), '', App.href.item(q.id)); });
      });
      if (m.lab) add('lab', 'Lab: ' + (m.lab.title || m.lab.id), mname, plain(m.lab.goal), App.href.lab(m.id));
      (m.quiz || []).forEach(function (q) { if (q && q.stem) add('question', cut(plain(q.stem), 140), 'Module ' + num + ' quiz', '', App.href.quiz(m.id)); });
      ((m.checkpoint && m.checkpoint.test) || []).forEach(function (q) { if (q && q.stem) add('question', cut(plain(q.stem), 140), 'Module ' + num + ' checkpoint', '', App.href.checkpoint(m.id)); });
    });
    (C.saa || []).forEach(function (q) { if (q && q.stem) add('saa', cut(plain(q.stem), 140), 'SAA practice · domain ' + (q.domain || '?') + (q.task ? ' · task ' + q.task : ''), (q.keywords || []).join(' '), App.href.saa(q.id)); });
    (C.interview || []).forEach(function (q) { if (q && q.q) add('interview', cut(plain(q.q), 140), 'Interview · ' + (q.cat || '') + (q.type ? ' · ' + q.type : ''), '', App.href.interview(q.id)); });
    (C.glossary || []).forEach(function (g) { if (g && g.term) add('term', g.term, cut(plain(g.def), 120), (g.aka || []).join(' '), App.href.term(g.term)); });
    (C.commands || []).forEach(function (c) { if (c && c.cmd) add('command', c.cmd, (c.group ? c.group + ' · ' : '') + cut(plain(c.what), 100), '', App.href.command(c.cmd)); });
    (C.cheatsheets || []).forEach(function (c) { if (c && c.id) add('cheatsheet', c.title || c.id, 'Cheat sheet', '', App.href.cheatsheet(c.id)); });
    (C.pages || []).forEach(function (p) { if (p && p.id) add('page', p.title || p.id, 'Reference page', plain(p.intro), App.href.page(p.id)); });
    (C.drills || []).forEach(function (d) { if (d && d.id) add('practice', d.title, 'Troubleshooting drill · ' + (d.minutes || '') + ' min', plain(d.scenario), App.href.drill(d.id)); });
    (C.designs || []).forEach(function (d) { if (d && d.id) add('practice', d.title, 'Design exercise · 45 min', plain(d.brief), App.href.design(d.id)); });
    (C.mocks || []).forEach(function (d) { if (d && d.id) add('practice', d.title, 'Mock interview · ' + (d.minutes || '') + ' min', '', App.href.mock(d.id)); });
    (C.behavioural || []).forEach(function (d) { if (d && d.id && App.href.star) add('practice', cut(plain(d.prompt), 140), 'STAR story · project ' + (d.project || ''), plain(d.variant), App.href.star(d.id)); });
    (C.projects || []).forEach(function (p) { if (p && p.id) add('project', p.title, 'Portfolio project', plain(p.problem), App.href.project(p.id)); });
    (C.adrs || []).forEach(function (a) { if (a && a.id) add('adr', (a.id.toUpperCase().replace('ADR-', 'ADR ')) + ' ' + a.title, 'Decision record · ' + (a.status || ''), plain(a.decision), App.href.adr ? App.href.adr(a.id) : '#/reference/adrs'); });
    (C.serviceMap || []).forEach(function (r) { if (r && r.aws) add('map', r.aws, (r.cat ? r.cat + ' · ' : '') + 'Azure: ' + plain(r.azure) + ' · Google Cloud: ' + plain(r.gcp), plain(r.notes), '#/reference/service-map?q=' + encodeURIComponent(r.aws)); });
    return out;
  }

  // Every query word must appear; titles and word starts score higher.
  function query(q) {
    var sig = signature();
    if (!index || sig !== indexSig) { index = build(); indexSig = sig; }
    var words = norm(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    var res = [];
    for (var i = 0; i < index.length; i += 1) {
      var e = index[i];
      var score = RANK[e.type] || 0;
      var ok = true;
      for (var w = 0; w < words.length; w += 1) {
        var word = words[w];
        var at = e.x.indexOf(word);
        if (at < 0) { ok = false; break; }
        var ti = e.t.indexOf(word);
        if (ti === 0) score += 12; else if (ti > 0) score += (e.t.charAt(ti - 1) === ' ' ? 9 : 5);
        else if (at === 0 || e.x.charAt(at - 1) === ' ') score += 2;
      }
      if (!ok) continue;
      if (e.t === norm(q)) score += 30;
      res.push({ e: e, s: score });
    }
    res.sort(function (a, b) { return b.s - a.s || a.e.title.length - b.e.title.length; });
    return res.slice(0, MAX).map(function (r) { return r.e; });
  }

  function highlight(text, q) {
    var words = norm(q).split(' ').filter(function (w) { return w.length > 1; });
    var safe = U.esc(text);
    if (!words.length) return safe;
    var re = new RegExp('(' + words.map(function (w) { return U.esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  var openDlg = null;
  function open(initial) {
    if (openDlg && openDlg.isOpen()) { openDlg.el.querySelector('input').focus(); return; }
    var listId = 'search-list';
    var input = h('input', { type: 'search', id: 'search-input', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': listId, 'aria-autocomplete': 'list',
      'aria-label': 'Search the course', placeholder: 'Search lessons, questions, terms, commands…', autocomplete: 'off', spellcheck: 'false' });
    var list = h('ul', { class: 'search-results', id: listId, role: 'listbox', 'aria-label': 'Results' });
    var status = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });
    var empty = h('p', { class: 'search-empty' }, 'Type to search lessons, quiz and interview questions, glossary terms and CLI commands.');
    var results = [];
    var active = -1;
    function setActive(i) {
      var items = list.children;
      if (!items.length) { active = -1; input.removeAttribute('aria-activedescendant'); return; }
      active = (i + items.length) % items.length;
      Array.prototype.forEach.call(items, function (li, j) { li.setAttribute('aria-selected', j === active ? 'true' : 'false'); });
      input.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    }
    function go(i) {
      var r = results[i];
      if (!r) return;
      d.close();
      App.navigate(r.href);
    }
    function run() {
      var q = input.value;
      results = q.trim() ? query(q) : [];
      list.innerHTML = '';
      results.forEach(function (r, i) {
        var t = TYPE[r.type] || ['Result', 'muted'];
        var li = h('li', { class: 'sr-item', role: 'option', id: 'sr-' + i, 'aria-selected': 'false' },
          UI.badge(t[0], t[1]), h('span', { class: 'sr-title', html: highlight(r.title, q) }), r.sub ? h('span', { class: 'sr-sub' }, r.sub) : null);
        li.addEventListener('mousedown', function (e) { e.preventDefault(); });
        li.addEventListener('click', function () { go(i); });
        list.appendChild(li);
      });
      var has = results.length > 0;
      input.setAttribute('aria-expanded', has ? 'true' : 'false');
      list.hidden = !has;
      empty.hidden = has;
      empty.textContent = q.trim() ? 'Nothing matches “' + q.trim() + '”. Try fewer or shorter words.' : 'Type to search lessons, quiz and interview questions, glossary terms and CLI commands.';
      status.textContent = q.trim() ? (has ? U.plural(results.length, 'result') + (results.length === MAX ? ' (showing the first ' + MAX + ')' : '') : 'No results') : '';
      setActive(has ? 0 : -1);
    }
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0); }
      else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); setActive(results.length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) go(active); }
    });
    var body = h('div', null,
      h('div', { class: 'search-box' }, UI.icon('search'), input),
      list, empty, status,
      h('div', { class: 'search-foot', 'aria-hidden': 'true' },
        h('span', null, h('kbd', { class: 'kbd' }, '↑'), ' ', h('kbd', { class: 'kbd' }, '↓'), ' move'),
        h('span', null, h('kbd', { class: 'kbd' }, 'Enter'), ' open'), h('span', null, h('kbd', { class: 'kbd' }, 'Esc'), ' close')));
    list.hidden = true;
    var d = UI.dialog({ title: 'Search', body: body, className: 'dlg-search', initialFocus: input, onClose: function () { openDlg = null; } });
    d.el.querySelector('.dlg-head').classList.add('visually-hidden');
    d.body.style.padding = '0';
    openDlg = d;
    if (initial) { input.value = initial; run(); }
    return d;
  }

  document.addEventListener('keydown', function (e) {
    if (!App.state) return;
    var k = e.key;
    if ((k === 'k' || k === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); open(); return; }
    if (k === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !U.isTyping(document.activeElement) && !document.querySelector('dialog[open]')) { e.preventDefault(); open(); }
  });

  App.search = { open: open, query: query, rebuild: function () { index = null; } };
})();

// Global search: "/" or Ctrl/Cmd+K. The index is built lazily on first open.

const Search = (() => {
  let index = null;
  let dlg = null;
  const KIND = { lesson: 'Lessons', lab: 'Labs', question: 'Interview questions', term: 'Glossary', sheet: 'Cheat sheets', command: 'Commands', page: 'Pages', project: 'Projects', drill: 'Drills and exercises' };
  const ORDER = ['lesson', 'lab', 'term', 'question', 'command', 'sheet', 'drill', 'project', 'page'];

  function build() {
    const D = Data.get();
    const items = [];
    const add = (kind, title, sub, route, text = '', aliases = []) => items.push({ kind, title: U.plainInline(title), sub: U.plainInline(sub || ''), route, t: (U.plainInline(title) + ' ' + aliases.join(' ')).toLowerCase(), x: (sub + ' ' + text).toLowerCase() });
    for (const m of D.modules) {
      for (const l of m.lessons) add('lesson', `${l.num} ${l.title}`, `Module ${m.num} · ${m.title}`, `#/learn/${m.id}/${l.id}`, U.plain(l.simple) + ' ' + U.plain(l.how).slice(0, 4000));
      for (const lab of m.labs || []) add('lab', lab.title, `Lab · Module ${m.num}`, `#/learn/${m.id}/lab/${lab.id}`, U.plain(lab.goal));
      if (m.closing) add('page', m.closing.title, `${Data.typeLabel(m.closing.type)} · Module ${m.num}`, `#/learn/${m.id}/closing`);
    }
    for (const q of D.interview) add('question', q.q, `${q.difficulty} · ${q.type}`, `#/interview/q/${q.id}`, U.plain(q.answer).slice(0, 600));
    for (const g of D.glossary) add('term', g.term, U.plain(g.def).slice(0, 120), `#/reference/glossary/${U.slug(g.term)}`, U.plain(g.def), g.aliases || []);
    for (const c of D.cheatsheets) {
      add('sheet', c.title, 'Cheat sheet', `#/reference/cheatsheets/${c.id}`, c.sections.map((s) => s.title + ' ' + U.plain(s.md)).join(' ').slice(0, 3000));
      for (const s of c.sections) {
        const tmp = document.createElement('template');
        tmp.innerHTML = s.md;
        for (const code of tmp.content.querySelectorAll('.t-cmd .t-c, td code')) {
          const txt = code.textContent.trim();
          if (txt.length > 3 && txt.length < 160 && /^[\w.\/$-]/.test(txt)) add('command', txt, `${c.title} · ${s.title}`, `#/reference/cheatsheets/${c.id}`);
        }
      }
    }
    for (const g of D.pages?.commands?.groups || []) for (const it of g.items || []) add('command', it.cmd, `${g.title} · ${U.plain(it.what).slice(0, 90)}`, '#/reference/commands', U.plain(it.what));
    for (const p of D.projects || []) add('project', `${p.id} · ${p.title}`, 'Portfolio project', `#/projects/${p.id}`, U.plain(p.problem));
    for (const d of D.drills?.drills || []) add('drill', d.title, `Scenario drill · ${d.minutes} min`, `#/practice/drills/${d.id}`, U.plain(d.situation).slice(0, 400));
    for (const e of D.drills?.exercises || []) add('drill', e.title, `Design exercise · ${e.minutes} min`, `#/practice/exercises/${e.id}`, U.plain(e.brief).slice(0, 400));
    const pages = [
      ['Today', '#/today'], ['Plan and calendar', '#/plan'], ['Progress', '#/progress'], ['Notes', '#/notes'], ['Settings', '#/settings'], ['Versions and sources', '#/settings/sources'],
      ['Flashcard review', '#/practice/cards'], ['Mock interview', '#/interview/mock'], ['Glossary', '#/reference/glossary'], ['Spring Boot 3 to 4 migration', '#/reference/migration'],
      ['Annotation index', '#/reference/annotations'], ['Production-readiness checklist', '#/reference/readiness'], ['Version matrix', '#/reference/versions'], ['Simulators', '#/practice/sims'],
    ];
    for (const [t, r] of pages) add('page', t, 'Page', r);
    return items;
  }
  const dedupe = (arr) => {
    const seen = new Set();
    return arr.filter((x) => {
      const k = x.kind + x.title + x.route;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  function query(q) {
    if (!index) index = dedupe(build());
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const scored = [];
    for (const it of index) {
      let s = 0;
      let all = true;
      for (const t of terms) {
        const inT = it.t.indexOf(t);
        const inX = it.x.indexOf(t);
        if (inT < 0 && inX < 0) {
          all = false;
          break;
        }
        if (inT === 0) s += 12;
        else if (inT > 0) s += /\W/.test(it.t[inT - 1] || ' ') ? 8 : 5;
        if (inX >= 0) s += 1;
      }
      if (!all) continue;
      if (it.t === q.toLowerCase().trim()) s += 20;
      if (it.kind === 'term' || it.kind === 'lesson') s += 1;
      scored.push([s, it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, 40).map((x) => x[1]);
  }
  function mark(text, q) {
    let html = U.esc(text);
    for (const t of q.toLowerCase().split(/\s+/).filter((x) => x.length > 1)) {
      const re = new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
      html = html.replace(re, '<mark>$1</mark>');
    }
    return html;
  }
  function open(initial = '') {
    if (dlg) return;
    const input = h('input', { type: 'search', placeholder: 'Search lessons, questions, terms and commands', 'aria-label': 'Search the course', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'search-results', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
    const list = h('ul', { class: 'search-results', id: 'search-results', role: 'listbox', 'aria-label': 'Results' });
    let results = [];
    let sel = 0;
    dlg = h('dialog', { class: 'search-dialog', 'aria-label': 'Search' }, h('div', { class: 'search-input-wrap' }, UI.icon('search'), input, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close search', on: { click: close } }, UI.icon('close'))), list, h('div', { class: 'search-foot' }, h('span', { html: '<kbd>↑</kbd> <kbd>↓</kbd> to move' }), h('span', { html: '<kbd>Enter</kbd> to open' }), h('span', { html: '<kbd>Esc</kbd> to close' })));
    function draw() {
      list.replaceChildren();
      if (!input.value.trim()) {
        list.append(h('li', { class: 'muted', style: 'padding:14px', text: 'Try "N+1", "isolation", "@Transactional", "PKCE", "dependency:tree" or "outbox".' }));
        return;
      }
      if (!results.length) {
        list.append(h('li', { class: 'muted', style: 'padding:14px', text: 'No matches. Try a shorter or different word.' }));
        return;
      }
      let k = 0;
      for (const kind of ORDER) {
        const group = results.filter((r) => r.kind === kind);
        if (!group.length) continue;
        list.append(h('li', { class: 'search-group', role: 'presentation', text: KIND[kind] }));
        for (const r of group) {
          const idx = k++;
          const li = h('li', { role: 'option', id: `sr-${idx}`, class: 'search-item', 'aria-selected': idx === sel ? 'true' : 'false', 'data-i': idx, on: { click: () => go(r), mousemove: () => { if (sel !== idx) { sel = idx; paintSel(); } } } }, h('span', { class: 'si-title', html: mark(r.title, input.value) }), h('span', { class: 'si-sub', text: r.sub }));
          li._r = r;
          list.append(li);
        }
      }
      input.setAttribute('aria-activedescendant', `sr-${sel}`);
    }
    const flat = () => U.$$('.search-item', list);
    function paintSel() {
      flat().forEach((li) => li.setAttribute('aria-selected', +li.dataset.i === sel ? 'true' : 'false'));
      const cur = flat()[sel];
      cur && cur.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', `sr-${sel}`);
    }
    function go(r) {
      close();
      Router.go(r.route);
    }
    input.addEventListener('input', () => {
      results = query(input.value);
      sel = 0;
      draw();
    });
    input.addEventListener('keydown', (e) => {
      const n = flat().length;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        sel = n ? (sel + 1) % n : 0;
        paintSel();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        sel = n ? (sel - 1 + n) % n : 0;
        paintSel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const cur = flat()[sel];
        cur && go(cur._r);
      }
    });
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    dlg.addEventListener('click', (e) => e.target === dlg && close());
    document.body.append(dlg);
    dlg.showModal();
    input.value = initial;
    results = query(initial);
    draw();
    input.focus();
  }
  function close() {
    if (!dlg) return;
    dlg.close();
    dlg.remove();
    dlg = null;
  }
  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      open();
    } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      open();
    }
  });
  return { open, close, query, reset: () => (index = null) };
})();

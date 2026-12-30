/* 25-settings.js — Settings (profile, pace, appearance, backup/restore, export, print, reset, undo)
 * and the Versions & sources page. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  function field(label, input, hint) {
    if (!input.id) input.id = GA.ui.id('f');
    return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
  }
  function toggle(label, checked, onChange, hint) {
    const id = GA.ui.id('t');
    const input = h('input', { type: 'checkbox', id, checked, on: { change: () => onChange(input.checked) } });
    return h('label', { class: 'check-row', for: id }, input, h('span', null, h('strong', null, label), hint ? h('span', { class: 'muted small', style: 'display:block' }, hint) : null));
  }

  function summaryTable(cur, inc) {
    const a = store.summarise(cur), b = store.summarise(inc);
    const row = (k, label) => h('tr', null, h('td', null, label), h('td', { class: 'num' }, String(a[k])), h('td', { class: 'num' }, String(b[k])));
    return h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, h('span', { class: 'visually-hidden' }, 'Item')), h('th', null, 'This browser'), h('th', null, 'Backup file'))),
      h('tbody', null, row('lessons', 'Lessons complete'), row('sessions', 'Sessions done'), row('quizzes', 'Quiz attempts'), row('cards', 'Flashcards'), row('notes', 'Notes'), row('minutes', 'Minutes logged'))));
  }

  async function importFlow(file) {
    let incoming;
    try { incoming = store.parseBackup(await file.text()); }
    catch (e) { GA.ui.dialog({ title: 'Cannot import this file', body: h('p', null, `${String((e && e.message) || e).replace(/\.$/, '')}. Nothing was changed. Choose a .json backup exported from this course.`) }); return; }
    const mode = await GA.ui.dialog({
      title: 'Import progress',
      body: (el) => {
        el.appendChild(h('p', null, 'Here is what will change. A safety copy of your current progress is kept so you can undo once.'));
        el.appendChild(summaryTable(store.snapshot(), incoming));
        el.appendChild(h('p', { class: 'muted small' }, 'Replace: use the backup exactly. Merge: keep everything from both (completed items win; notes that differ are combined).'));
      },
      actions: [{ label: 'Cancel', value: null }, { label: 'Merge', value: 'merge' }, { label: 'Replace', tone: 'primary', value: 'replace' }],
    });
    if (!mode) return;
    store.applyImport(incoming, mode);
    GA.applySettings();
    GA.layout.buildSidebar();
    GA.ui.toast(mode === 'merge' ? 'Backup merged.' : 'Backup restored.', { tone: 'ok', action: { label: 'Undo', fn: () => { store.undo(); GA.applySettings(); GA.layout.buildSidebar(); GA.router.resolve(); } } });
    GA.router.resolve();
  }

  async function resetFlow() {
    const ok = await GA.ui.dialog({
      title: 'Reset all progress',
      body: (el) => {
        el.appendChild(h('p', null, 'This clears lessons, sessions, quizzes, flashcards, notes and the daily log. You can undo once, but export a backup first to be safe.'));
        el.appendChild(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', on: { click: () => store.downloadBackup() } }, GA.iconEl('download', { size: 18 }), 'Export a backup first')));
        el.appendChild(field('Type RESET to confirm', h('input', { type: 'text', id: 'reset-confirm', autocomplete: 'off', spellcheck: 'false' })));
      },
      actions: [{ label: 'Cancel', value: null }, { label: 'Reset', tone: 'danger', value: (el) => (el.querySelector('#reset-confirm').value.trim() === 'RESET' ? true : (GA.ui.toast('Type RESET in capitals to confirm.', { tone: 'warn' }), false)) }],
    });
    if (!ok) return;
    store.reset();
    GA.applySettings();
    GA.layout.buildSidebar();
    GA.ui.toast('Progress reset.', { action: { label: 'Undo', fn: () => { store.undo(); GA.applySettings(); GA.layout.buildSidebar(); GA.router.resolve(); } } });
    GA.router.go('/welcome');
  }

  function ics() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GenAI Engineering course//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const counts = {};
    const esc = (t) => String(t).replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    for (const e of GA.plan.sessions().filter((x) => x.status !== 'done')) {
      const k = counts[e.date] = (counts[e.date] || 0) + 1;
      const weekend = GA.dates.dow(e.date) >= 5;
      const hour = weekend ? (k === 1 ? 10 : 12) : (k === 1 ? 19 : 20);
      const d = e.date.replace(/-/g, '');
      const pad = (n) => String(n).padStart(2, '0');
      const endMin = hour * 60 + (e.minutes || 60);
      lines.push('BEGIN:VEVENT', `UID:${e.id}-${d}@genai-course.local`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${pad(hour)}0000`,
        `DTEND:${d}T${pad(Math.floor(endMin / 60))}${pad(endMin % 60)}00`, `SUMMARY:${esc(`GenAI course ${e.n}: ${e.title}`)}`,
        `DESCRIPTION:${esc(`${GA.sessionLabel(e)} · about ${e.minutes} minutes. Times are suggestions; the plan is a queue.`)}`, 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  function renderSettings(params, main) {
    const s = store.state;
    const page = h('div', { class: 'page narrow' });
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Settings'), h('h1', null, 'Settings'))));

    const name = h('input', { type: 'text', value: s.profile.name || '' });
    name.addEventListener('change', () => store.update((st) => { st.profile.name = name.value.trim() || 'Purvam'; }));
    const start = h('input', { type: 'date', value: s.profile.startDate || GA.today() });
    start.addEventListener('change', () => store.update((st) => { st.profile.startDate = start.value || GA.today(); }));
    const target = h('input', { type: 'date', value: s.profile.targetDate || '' });
    target.addEventListener('change', () => store.update((st) => { st.profile.targetDate = target.value; }));
    page.appendChild(GA.ui.card({ title: 'Profile', body: h('div', null, field('Name', name), h('div', { class: 'grid two' }, field('Start date', start), field('Target date (optional)', target))) }));
    page.appendChild(GA.ui.card({ title: 'Pace', sub: 'Light, Standard, Intensive or Custom. The plan recalculates immediately.', body: GA.paceEditor(() => {}) }));

    const appearance = h('div');
    appearance.appendChild(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Theme'), GA.ui.seg([{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }], s.settings.theme, (v) => { store.update((st) => { st.settings.theme = v; }); GA.applySettings(); }, 'Theme')));
    appearance.appendChild(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Text size'), GA.ui.seg([{ value: 'S', label: 'S' }, { value: 'M', label: 'M' }, { value: 'L', label: 'L' }], s.settings.textSize, (v) => { store.update((st) => { st.settings.textSize = v; }); GA.applySettings(); }, 'Text size')));
    appearance.appendChild(toggle('Reduce motion', s.settings.reducedMotion, (v) => { store.update((st) => { st.settings.reducedMotion = v; }); GA.applySettings(); }, 'Turns off animations and auto-play in simulators. Your system setting is also respected.'));
    appearance.appendChild(toggle('Revision mode ⚡', s.settings.revision, (v) => { store.update((st) => { st.settings.revision = v; }); GA.applySettings(); }, 'Hides long explanations; shows interview answers, traps, key tables, quick recalls and cheat sheets.'));
    page.appendChild(GA.ui.card({ title: 'Appearance and reading', body: appearance }));

    // the file picker is opened by the Import button; the input itself is not a second, invisible Tab stop
    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', id: 'import-file', tabindex: '-1', 'aria-hidden': 'true', on: { change: () => { if (fileInput.files[0]) importFlow(fileInput.files[0]); fileInput.value = ''; } } });
    const backup = h('div', null,
      h('p', { class: 'muted small', style: 'margin-top:0' }, `Progress lives only in this browser under the key "${D.course.storage_key}" (${(store.sizeBytes() / 1024).toFixed(1)} KB, ${store.mode === 'local' ? 'saved automatically' : 'NOT saved: storage is blocked'}). Export a backup every week.`),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn primary', on: { click: () => store.downloadBackup() } }, GA.iconEl('download', { size: 18 }), 'Export progress (.json)'),
        h('button', { type: 'button', class: 'btn', on: { click: () => fileInput.click() } }, GA.iconEl('upload', { size: 18 }), 'Import progress'), fileInput,
        store.canUndo() ? h('button', { type: 'button', class: 'btn ghost', on: { click: () => { store.undo(); GA.applySettings(); GA.layout.buildSidebar(); GA.ui.toast('Undone.'); GA.router.resolve(); } } }, `Undo last ${s._undo.kind}`) : null));
    page.appendChild(GA.ui.card({ title: 'Backup and restore', body: backup }));

    page.appendChild(GA.ui.card({ title: 'Export and print', body: h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn', on: { click: () => GA.ui.downloadText(`genai-course-notes-${GA.today()}.md`, GA.notesMarkdown(), 'text/markdown') } }, GA.iconEl('notes', { size: 18 }), 'Export notes (Markdown)'),
      h('button', { type: 'button', class: 'btn', on: { click: () => GA.ui.downloadText('genai-course-plan.ics', ics(), 'text/calendar') } }, GA.iconEl('calendar', { size: 18 }), 'Export calendar (.ics)'),
      h('button', { type: 'button', class: 'btn', on: { click: () => window.print() } }, GA.iconEl('print', { size: 18 }), 'Print this page')) }));

    page.appendChild(GA.ui.card({ title: 'Versions & sources', sub: `Every fact, version, price and source, with the date it was checked (facts dated ${GA.fmt.date(D.course.facts_dated)}).`,
      body: h('a', { class: 'btn', href: '#/settings/sources' }, 'Open Versions & sources') }));

    page.appendChild(GA.ui.card({ tone: 'warn', title: 'Reset', sub: 'Clears all progress after you type RESET. One undo is available.', body: h('button', { type: 'button', class: 'btn danger', on: { click: resetFlow } }, GA.iconEl('trash', { size: 18 }), 'Reset progress…') }));

    page.appendChild(h('p', { class: 'muted small' }, `Build ${D.build && D.build.date} · ${D.build && D.build.commit} · version ${D.build && D.build.version}. Works offline; nothing leaves your device. Python-in-the-browser exercises load Pyodide from cdn.jsdelivr.net only when you press their Run button.`));
    main.appendChild(page);
  }

  function renderSources(params, main, query) {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/settings' }, 'Settings'), h('span', null, '›'), h('span', null, 'Versions & sources')));
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Versions & sources'), h('h1', null, 'Versions & sources'),
      h('p', { class: 'muted', style: 'margin:.3em 0 0' }, 'Each row shows what was checked, where, when and how reliable the source is: verified (official page), secondary (secondary source, marked), sandbox (measured in the build environment).'))));
    const q = h('input', { type: 'search', placeholder: 'Filter (for example: pgvector, Gemini, OWASP)', 'aria-label': 'Filter sources', value: (query && query.fact) || '' });
    page.appendChild(q);
    const box = h('div');
    page.appendChild(box);
    // About 1,100 rows: each group's rows are built as one HTML string (the same markup GA.h would make) and parsed
    // once, which keeps opening the page and each filter step under 100 ms (one element at a time took 115 ms).
    const esc = GA.esc;
    const badges = {};
    const badge = (st) => (badges[st] = badges[st] || GA.ui.badge(st || '', st === 'verified' ? 'ok' : st === 'secondary' ? 'warn' : st === 'sandbox' ? 'info' : 'muted').outerHTML);
    const rowHtml = (r) => {
      const item = r.key && r.group === 'Facts' ? `<code class="key">${esc(r.key).replace(/\./g, '.<wbr>')}</code>` : esc(r.title || '');
      const value = r.group === 'Facts' && D.facts[r.key] && D.facts[r.key].value_html ? D.facts[r.key].value_html : r.value != null ? esc(r.value) : (r.group === 'Facts' ? '' : esc(r.key || ''));
      const src = r.url && /^https?:/.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" title="${esc(r.url)}">${esc(shortUrl(r.url))}</a>` : esc(r.url || '');
      return `<tr${r.key ? ` id="src-${esc(r.key)}"` : ''}><td>${item}</td><td>${value}</td><td class="num" data-label="Checked">${esc(r.checked || '')}</td><td data-label="Status">${badge(r.status || '')}</td><td data-label="Source">${src}</td></tr>`;
    };
    const draw = () => {
      box.innerHTML = '';
      const term = q.value.trim().toLowerCase();
      const groups = {};
      for (const r of D.sources || []) {
        const text = `${r.group} ${r.key || ''} ${r.title || ''} ${r.value || ''} ${r.url || ''}`.toLowerCase();
        if (term && !text.includes(term)) continue;
        (groups[r.group] = groups[r.group] || []).push(r);
      }
      const names = Object.keys(groups);
      if (!names.length) { box.appendChild(GA.ui.empty('No sources match.')); return; }
      for (const g of names) {
        box.appendChild(h('h2', null, `${g} `, h('span', { class: 'muted small' }, `(${groups[g].length})`)));
        // tables of at most 60 rows: the browser lays out only the parts near the screen (.sources-part has
        // content-visibility: auto), which keeps the 598 facts from costing 70 ms of layout before the first paint
        for (let i = 0; i < groups[g].length; i += 60) {
          const tbody = h('tbody');
          tbody.innerHTML = groups[g].slice(i, i + 60).map(rowHtml).join('');
          box.appendChild(h('div', { class: 'table-wrap sources-part' }, h('table', { class: 'sources stack-sm' }, h('thead', null, h('tr', null, h('th', null, 'Item'), h('th', null, 'Value'), h('th', null, 'Checked'), h('th', null, 'Status'), h('th', null, 'Source'))), tbody)));
        }
      }
    };
    // host and the last part of the path: enough to recognise the page, short enough for the column
    const shortUrl = (u) => {
      const s = u.replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/$/, '');
      if (s.length <= 48) return s;
      const parts = s.split('/');
      const tail = parts.length > 1 ? parts[parts.length - 1].slice(-30) : '';
      return `${parts[0]}/…/${tail}`;
    };
    q.addEventListener('input', draw);
    draw();
    main.appendChild(page);
  }

  GA.router.register('/settings', renderSettings, { title: 'Settings' });
  GA.router.register('/settings/sources', renderSources, { title: 'Versions & sources' });
})();

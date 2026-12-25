/* #/notes — every note in one searchable place (lesson and page notes, end-of-day notes, lab reflections,
   project notes), editable in place and exportable as Markdown. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, esc } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const KIND = { page: 'Lesson and page notes', day: 'End-of-day notes', lab: 'Lab reflections', project: 'Project notes' };

  function titleFor(id) {
    const l = SD.sessions.lessonInfo(id);
    if (l) return { title: `${l.num} ${l.title}`, href: `#/learn/${l.module}/${id}` };
    const s = SD.plan.session(id);
    if (s) return { title: `Session ${s.num}: ${s.title}`, href: `#/session/${id}` };
    const C = SD.C;
    if (C.labs[id]) return { title: C.labs[id].title, href: `#/lab/${id}` };
    const cs = C.cheatsheets.find((c) => c.id === id);
    if (cs) return { title: cs.title, href: `#/reference/${id}` };
    const q = C.questions.find((x) => x.id === id);
    if (q) return { title: U.textOf(q.q), href: `#/interview/q/${id}` };
    const m = C.modules.find((x) => x.id === id);
    if (m) return { title: `Module ${m.num}: ${m.title}`, href: `#/learn/${id}` };
    return { title: id, href: null };
  }

  /** All notes: [{ key, kind, title, href, text, sort }]. */
  function entries() {
    const d = SD.store.data;
    const out = [];
    for (const [id, text] of Object.entries(d.notes)) {
      if (!String(text || '').trim()) continue;
      const t = titleFor(id);
      out.push({ key: `page:${id}`, kind: 'page', id, title: t.title, href: t.href, text: String(text), sort: t.title });
    }
    for (const [date, v] of Object.entries(d.daily)) if (v && String(v.note || '').trim()) out.push({ key: `day:${date}`, kind: 'day', id: date, title: U.fmtDate(date), href: null, text: v.note, sort: date });
    for (const [labId, l] of Object.entries(d.labs)) if (l && String(l.reflection || '').trim()) out.push({ key: `lab:${labId}`, kind: 'lab', id: labId, title: `${titleFor(labId).title}: reflection`, href: `#/lab/${labId}`, text: l.reflection, sort: labId });
    for (const [pid, p] of Object.entries(d.projects)) if (p && String(p.notes || '').trim()) {
      const pr = SD.C.projects.find((x) => x.id === pid);
      out.push({ key: `project:${pid}`, kind: 'project', id: pid, title: pr ? `${pid.toUpperCase()} ${pr.title}` : pid.toUpperCase(), href: `#/projects/${pid}`, text: p.notes, sort: pid });
    }
    return out;
  }

  /** Markdown export of every note. */
  function markdown() {
    const list = entries();
    const lines = [`# Notes: ${(SD.C.meta.title || 'System Design Blueprint').split(':')[0]}`, '', `Exported ${U.fmtDate(U.todayISO())} from the course file.`, ''];
    for (const k of Object.keys(KIND)) {
      const group = list.filter((e) => e.kind === k);
      if (!group.length) continue;
      group.sort((a, b) => (k === 'day' ? b.sort.localeCompare(a.sort) : a.sort.localeCompare(b.sort, 'en')));
      lines.push(`## ${KIND[k]}`, '');
      for (const e of group) lines.push(`### ${e.title}`, '', e.text.trim(), '');
    }
    if (!list.length) lines.push('No notes yet.', '');
    return lines.join('\n');
  }
  function exportMarkdown() {
    U.download(`system-design-course-notes-${U.todayISO()}.md`, markdown(), 'text/markdown;charset=utf-8');
  }

  function highlight(text, q) {
    const s = esc(text);
    const words = String(q || '').trim().split(/\s+/).filter(Boolean).map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!words.length) return s;
    return s.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark>$1</mark>');
  }

  function render(rootEl, args, ctx) {
    let q = ctx.query.q || '';
    let kind = 'all';
    let editing = null;
    const paint = () => {
      const all = entries();
      const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const list = all.filter((e) => (kind === 'all' || e.kind === kind) && words.every((w) => `${e.title} ${e.text}`.toLowerCase().includes(w)));
      list.sort((a, b) => (a.kind === 'day' && b.kind === 'day' ? b.sort.localeCompare(a.sort) : a.kind.localeCompare(b.kind) || a.sort.localeCompare(b.sort, 'en')));
      const counts = { all: all.length };
      for (const k of Object.keys(KIND)) counts[k] = all.filter((e) => e.kind === k).length;
      const listEl = rootEl.querySelector('.notes-list');
      const status = rootEl.querySelector('.notes-status');
      status.textContent = all.length ? `${U.plural(list.length, 'note')}${q ? ` match “${q}”` : ''}` : '';
      U.$$('[data-act="kind"]', rootEl).forEach((b) => { b.setAttribute('aria-pressed', b.dataset.value === kind ? 'true' : 'false'); const c = b.querySelector('.chip-count'); if (c) c.textContent = counts[b.dataset.value]; });
      if (!all.length) {
        listEl.innerHTML = String(SD.ui.empty({ title: 'No notes yet', body: 'Notes you write on lessons, the end-of-day note on Today and lab reflections all collect here.', action: SD.ui.button({ label: 'Write today’s note', href: '#/today', kind: 'secondary' }) }));
        return;
      }
      if (!list.length) { listEl.innerHTML = String(SD.ui.empty({ title: 'No matching notes', body: 'Try another word, or clear the search.', compact: true })); return; }
      listEl.innerHTML = list.map((e) => String(html`<article class="note card" data-key="${e.key}">
        <div class="note-head"><div><p class="note-kind">${KIND[e.kind]}</p><h2 class="note-title">${e.href ? html`<a href="${e.href}">${U.raw(highlight(e.title, q))}</a>` : U.raw(highlight(e.title, q))}</h2></div>
        ${editing === e.key ? '' : SD.ui.button({ label: 'Edit', icon: 'edit', kind: 'ghost', size: 'sm', act: 'edit', attrs: { 'data-key': e.key } })}</div>
        ${editing === e.key
          ? html`<label class="visually-hidden" for="note-edit">Edit note: ${e.title}</label><textarea class="textarea note-edit" id="note-edit" rows="5">${e.text}</textarea>
            <div class="btn-row">${SD.ui.button({ label: 'Save', kind: 'primary', size: 'sm', act: 'save', attrs: { 'data-key': e.key } })}${SD.ui.button({ label: 'Cancel', kind: 'ghost', size: 'sm', act: 'cancel' })}</div>`
          : html`<p class="note-text">${U.raw(highlight(e.text, q))}</p>`}</article>`)).join('');
      if (editing) { const ta = listEl.querySelector('#note-edit'); if (ta) ta.focus(); }
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Notes', title: 'Notes', lead: 'Everything you wrote, in one place. Search it, edit it, or export it as Markdown.',
      actions: SD.ui.button({ label: 'Export as Markdown', icon: 'download', kind: 'secondary', act: 'export', testid: 'export-notes' }),
    })}
      <div class="notes-tools card card-flat">
        <div class="field notes-search"><label class="visually-hidden" for="notes-q">Search notes</label>
          <div class="search-field">${icon('search', { size: 18 })}<input class="input" id="notes-q" type="search" placeholder="Search your notes" value="${q}" autocomplete="off" data-testid="notes-search"></div></div>
        <div class="row-sm notes-filters" role="group" aria-label="Show">${[['all', 'All'], ['page', 'Lessons and pages'], ['day', 'End of day'], ['lab', 'Labs'], ['project', 'Projects']].map(([k, label]) => SD.ui.chip(label, { pressed: k === kind, value: k, count: 0, act: 'kind' }))}</div>
        <p class="notes-status muted small" aria-live="polite"></p></div>
      <div class="notes-list"></div>`);
    paint();
    const onInput = U.debounce((v) => { q = v; paint(); }, 120);
    const onEvt = (e) => { if (e.target.id === 'notes-q') onInput(e.target.value); };
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'export') { exportMarkdown(); SD.ui.toast('Notes exported as Markdown.', 'ok'); }
      else if (a === 'kind') { kind = b.dataset.value; paint(); }
      else if (a === 'edit') { editing = b.dataset.key; paint(); }
      else if (a === 'cancel') { const k = editing; editing = null; paint(); const again = rootEl.querySelector(`[data-act="edit"][data-key="${CSS.escape(k)}"]`); if (again) again.focus(); }
      else if (a === 'save') {
        const key = b.dataset.key;
        const text = rootEl.querySelector('#note-edit').value;
        const [k, ...rest] = key.split(':');
        const id = rest.join(':');
        SD.store.update((d) => {
          if (k === 'page') { if (text.trim()) d.notes[id] = text; else delete d.notes[id]; }
          if (k === 'day') { const day = d.daily[id] || (d.daily[id] = { minutes: 0 }); if (text.trim()) day.note = text; else delete day.note; }
          if (k === 'lab') { (d.labs[id] || (d.labs[id] = {})).reflection = text; }
          if (k === 'project') { (d.projects[id] || (d.projects[id] = {})).notes = text; }
        }, { note: key });
        editing = null;
        paint();
        SD.ui.toast('Note saved.', 'ok');
      }
    };
    rootEl.addEventListener('input', onEvt);
    rootEl.addEventListener('click', onClick);
    return () => { rootEl.removeEventListener('input', onEvt); rootEl.removeEventListener('click', onClick); };
  }

  SD.router.register('notes', render, { title: 'Notes', nav: 'notes' });
  SD.screens.notes = render;
  SD.notes = { entries, markdown, exportMarkdown };
})(typeof window !== 'undefined' ? window : globalThis);

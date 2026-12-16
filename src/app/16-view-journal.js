/* Journal: ten private sections, prompts, editing, search, export and print. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;
  const secName = (id) => (D.journalSections.find((s) => s.id === id) || { name: 'Journal' }).name;

  V.openComposer = function (opts) {
    opts = opts || {};
    const existing = opts.entryId ? st().journal.find((e) => e.id === opts.entryId) : null;
    let section = existing ? existing.section : (opts.section || 'free');
    let prompt = existing ? existing.prompt : (opts.prompt ? P.t(opts.prompt) : '');
    const day = existing ? existing.day : (opts.day || (P.today().exact ? P.today().day : null));
    const ta = h('textarea', { rows: 7, 'aria-label': 'Journal entry', placeholder: 'Write as much or as little as you like. A sentence is enough.' });
    ta.value = existing ? existing.text : '';
    const promptEl = h('p', { class: 'serif', style: { fontSize: '1.05rem', margin: '0 0 8px' } }, prompt || 'No prompt — free writing.');
    const sel = h('select', { 'aria-label': 'Journal section' }, D.journalSections.map((s) => h('option', { value: s.id, selected: s.id === section }, s.name)));
    const chipsWrap = h('div');
    const drawChips = () => {
      const sec = D.journalSections.find((s) => s.id === section);
      const dayPrompt = day && P.day(day) && P.day(day).journal ? P.t(P.day(day).journal.prompt) : null;
      const list = Array.from(new Set([dayPrompt].concat(sec.prompts.map((p) => P.t(p))).filter(Boolean)));
      U.replace(chipsWrap, h('div', { class: 'field-label' }, 'Prompts'), UI.chips(list.map((p) => ({ value: p, label: p.length > 60 ? p.slice(0, 57) + '…' : p })), prompt, (v) => { prompt = v; promptEl.textContent = v; }, 'Prompts'));
    };
    sel.addEventListener('change', () => { section = sel.value; drawChips(); });
    drawChips();
    const save = () => {
      const text = ta.value.trim();
      if (!text) { UI.toast('Write something first, even one sentence.'); return; }
      S.update((s) => {
        if (existing) { const e = s.journal.find((x) => x.id === existing.id); Object.assign(e, { section, prompt, text, updatedAt: new Date().toISOString() }); }
        else s.journal.push({ id: U.uid(), section, prompt, text, date: U.todayKey(), day: day || null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      });
      m.close(); UI.toast(existing ? 'Entry updated.' : 'Saved to your ' + secName(section) + '.');
      if (AOB.app.route().view === 'journal') AOB.app.render();
    };
    const body = h('div', null,
      UI.field('Section', sel), chipsWrap,
      h('div', { class: 'card soft flat', style: { margin: '12px 0' } }, h('div', { class: 'eyebrow' }, 'Prompt'), promptEl),
      ta,
      h('p', { class: 'small muted' }, (existing ? 'Written ' + U.fmtDate(existing.date) : 'Today, ' + U.fmtDate(U.todayKey())) + (day ? ' · Day ' + day : '') + '. Stored only on this device.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: save }, 'Save'),
        existing ? h('button', { class: 'btn danger', onclick: async () => { if (await UI.confirm('Delete this entry?', 'This cannot be undone.', 'Delete', { danger: true })) { S.update((s) => { s.journal = s.journal.filter((x) => x.id !== existing.id); }); m.close(); AOB.app.render(); UI.toast('Entry deleted.'); } } }, UI.icon('trash'), 'Delete') : null));
    const m = UI.modal(existing ? 'Edit entry' : 'New journal entry', body);
    setTimeout(() => ta.focus(), 60);
  };

  V.journal = function (params) {
    const section = params[0] && D.journalSections.some((s) => s.id === params[0]) ? params[0] : 'all';
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Journal', 'Private, short and kind. Prompts change through the programme; you can always free-write.'));
    out.append(h('div', { class: 'btn-row', style: { marginTop: 0 } },
      h('button', { class: 'btn primary', onclick: () => { const d = P.today().exact ? P.day(P.today().day) : null; V.openComposer({ section: section === 'all' ? (d ? d.journal.section : 'free') : section, prompt: section === 'all' && d ? d.journal.prompt : '', day: P.today().exact ? P.today().day : null }); } }, UI.icon('plus'), 'New entry'),
      h('button', { class: 'btn', onclick: () => exportMarkdown() }, UI.icon('download'), 'Export (.md)'),
      UI.linkBtn('Print / PDF', '#/print/journal', '', 'print')));
    out.append(UI.chips([{ value: 'all', label: 'All' }].concat(D.journalSections.map((s) => ({ value: s.id, label: s.name }))), section, (v) => { location.hash = v === 'all' ? '#/journal' : '#/journal/' + v; }, 'Journal sections'));
    const search = h('input', { type: 'search', placeholder: 'Search your journal', 'aria-label': 'Search your journal' });
    const listWrap = h('div', { class: 'list' });
    const draw = () => {
      const words = U.norm(search.value).split(/\s+/).filter(Boolean);
      const entries = st().journal.filter((e) => (section === 'all' || e.section === section) && (!words.length || U.score(e.text + ' ' + (e.prompt || ''), words))).slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      if (!entries.length) { U.replace(listWrap, UI.empty(st().journal.length ? 'No entries match.' : 'No entries yet. Your daily prompt is on the Today page.')); return; }
      U.replace(listWrap, ...entries.map((e) => h('button', { class: 'list-item', onclick: () => V.openComposer({ entryId: e.id }) }, UI.icon('journal'),
        h('span', { class: 'grow' }, h('span', { class: 'small muted', style: { display: 'block' } }, secName(e.section) + ' · ' + U.fmtDate(e.date) + (e.day ? ' · Day ' + e.day : '')), e.prompt ? h('b', { style: { display: 'block' } }, U.highlight(e.prompt, words)) : null, h('span', { style: { display: 'block', whiteSpace: 'pre-wrap' } }, U.highlight(e.text.length > 280 ? e.text.slice(0, 277) + '…' : e.text, words))))));
    };
    search.addEventListener('input', U.debounce(draw, 150));
    out.append(h('div', { class: 'search-box' }, UI.icon('search'), search));
    draw(); out.append(listWrap);
    const sec = D.journalSections.find((s) => s.id === section);
    if (sec) out.append(h('section', { class: 'card soft' }, h('h3', null, 'Prompts for ' + sec.name), h('div', { class: 'list' }, sec.prompts.map((p) => h('button', { class: 'list-item', onclick: () => V.openComposer({ section: sec.id, prompt: p }) }, UI.icon('edit'), h('span', null, P.t(p)))))));
    return out;
  };

  function journalMarkdown() {
    const lines = ['# ' + D.meta.appName + ' — Journal', '', 'Exported ' + U.fmtLong(U.todayKey()) + '. Private to ' + P.t('{{name}}') + '.', ''];
    const entries = st().journal.slice().sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    for (const e of entries) { lines.push('## ' + U.fmtLong(e.date) + (e.day ? ' · Day ' + e.day : '') + ' · ' + secName(e.section)); if (e.prompt) lines.push('', '*' + e.prompt + '*'); lines.push('', e.text, ''); }
    const days = Object.entries(st().days).filter(([, r]) => r.review && (r.review.did || r.review.noticed || r.review.next)).sort((a, b) => a[0] - b[0]);
    if (days.length) { lines.push('# Evening reviews', ''); for (const [n, r] of days) { lines.push('## Day ' + n + ' · ' + U.fmtLong(P.dateOf(Number(n)))); if (r.review.did) lines.push('- Did: ' + r.review.did); if (r.review.noticed) lines.push('- Noticed: ' + r.review.noticed); if (r.review.next) lines.push('- Next: ' + r.review.next); lines.push(''); } }
    return lines.join('\n');
  }
  function exportMarkdown() { U.download('art-of-becoming-journal-' + U.todayKey() + '.md', journalMarkdown(), 'text/markdown;charset=utf-8'); UI.toast('Journal exported.'); }
  V.exportJournal = exportMarkdown;

  V.printJournal = function () {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'no-print card soft' }, h('p', null, 'Your journal, formatted for printing. Choose “Save as PDF” in the print dialog for a file.'), h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => AOB.app.print() }, UI.icon('print'), 'Print / Save as PDF'), UI.linkBtn('Back', '#/journal', ''))));
    out.append(h('h1', null, 'Journal — ' + P.t('{{name}}')));
    const entries = st().journal.slice().sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    if (!entries.length) out.append(UI.empty('No journal entries yet.'));
    for (const e of entries) out.append(h('article', { class: 'card flat' }, h('div', { class: 'eyebrow' }, U.fmtLong(e.date) + (e.day ? ' · Day ' + e.day : '') + ' · ' + secName(e.section)), e.prompt ? h('p', { class: 'serif' }, h('i', null, e.prompt)) : null, h('p', { style: { whiteSpace: 'pre-wrap', margin: 0 } }, e.text)));
    return out;
  };
})();

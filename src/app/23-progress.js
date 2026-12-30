/* 23-progress.js — Progress (completion, mastery, hours, heatmap, weakest areas, certification readiness) and Notes. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function heatmap(weeks) {
    const today = GA.today();
    const end = GA.dates.add(today, 6 - GA.dates.dow(today)); // end on Sunday
    const start = GA.dates.add(end, -(weeks * 7) + 1);
    const box = h('div', { class: 'heatmap', role: 'img', 'aria-label': `Minutes studied per day for the last ${weeks} weeks` });
    let total = 0, activeDays = 0;
    for (let d = start; d <= end; d = GA.dates.add(d, 1)) {
      const m = (store.state.log[d] && store.state.log[d].m) || 0;
      total += m; if (m > 0) activeDays++;
      const lvl = d > today ? '' : m === 0 ? '' : m <= 20 ? 'l1' : m <= 45 ? 'l2' : m <= 90 ? 'l3' : 'l4';
      box.appendChild(h('i', { class: lvl, title: `${GA.fmt.day(d)}: ${GA.fmt.mins(m)}`, style: d > today ? 'opacity:.35' : '' }));
    }
    return { el: box, total, activeDays };
  }

  function renderProgress(params, main) {
    const s = store.state;
    const page = h('div', { class: 'page' });
    const sessions = GA.plan.sessions();
    const done = sessions.filter((x) => x.status === 'done');
    const lessonsAll = D.modules.flatMap((m) => m.lessons || []);
    const lessonsDone = lessonsAll.filter((L) => s.lessons[L.id] && s.lessons[L.id].done);
    const labs = D.plan.filter((e) => e.kind === 'lab');
    const labsDone = labs.filter((e) => { const st = GA.plan.statusOf(e); return st && st.status === 'done'; });
    const mins = GA.log.totalMinutes();
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Progress'), h('h1', null, 'Your progress'))));
    page.appendChild(h('div', { class: 'grid four' },
      h('div', { class: 'stat', style: 'display:flex;flex-wrap:wrap;gap:14px;align-items:center' }, GA.ui.ring(sessions.length ? done.length / sessions.length : 0, { label: 'Sessions done' }),
        h('div', null, h('div', { class: 'v' }, `${done.length}/${sessions.length}`), h('div', { class: 'k' }, 'sessions'))),
      h('div', { class: 'stat' }, h('div', { class: 'v' }, `${lessonsDone.length}/${lessonsAll.length}`), h('div', { class: 'k' }, 'lessons complete')),
      h('div', { class: 'stat' }, h('div', { class: 'v' }, `${labsDone.length}/${labs.length}`), h('div', { class: 'k' }, 'labs complete')),
      h('div', { class: 'stat' }, h('div', { class: 'v' }, GA.fmt.mins(mins)), h('div', { class: 'k' }, `logged · streak ${count(GA.plan.streak().days, 'day')}`))));

    const hm = heatmap(12);
    page.appendChild(GA.ui.card({ title: 'Last 12 weeks', sub: `${GA.fmt.mins(hm.total)} over ${count(hm.activeDays, 'active day')}`, body: h('div', null, hm.el,
      h('div', { class: 'legend' }, h('span', null, 'Less'), ...['var(--heat-0)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)', 'var(--heat-4)'].map((c) => h('i', { style: `background:${c}` })), h('span', null, 'More (90+ min)'))) }));

    const mastery = GA.mastery && GA.mastery.byModule ? GA.mastery.byModule() : {};
    const rows = D.modules.map((m) => {
      const ls = m.lessons || [];
      const ld = ls.filter((L) => s.lessons[L.id] && s.lessons[L.id].done).length;
      const ms = mastery[m.id] || {};
      const cell = (v) => (v == null ? '—' : GA.fmt.pct(v));
      return h('tr', null, h('td', null, h('a', { href: `#/learn/${m.id}` }, `M${m.num} ${m.title}`)), h('td', { class: 'num' }, `${ld}/${ls.length}`),
        h('td', { class: 'num' }, cell(ms.quiz)), h('td', { class: 'num' }, cell(ms.retention)), h('td', null, GA.ui.progressBar(ms.mastery != null ? ms.mastery : (ls.length ? ld / ls.length : 0))));
    });
    page.appendChild(GA.ui.card({ title: 'By module', sub: 'Mastery combines lesson completion, quiz accuracy and flashcard retention.',
      body: h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Module'), h('th', null, 'Lessons'), h('th', null, 'Best quiz'), h('th', null, 'Card retention'), h('th', { style: 'min-width:140px' }, 'Mastery'))), h('tbody', null, rows))) }));

    const weak = GA.mastery && GA.mastery.weakest ? GA.mastery.weakest(5) : [];
    page.appendChild(GA.ui.card({ title: 'Weakest areas', sub: 'From quiz misses, flashcard lapses and mock-interview scores.',
      body: weak.length ? h('ul', null, weak.map((w) => h('li', null, h('a', { href: w.route }, w.label), w.reason ? h('span', { class: 'muted' }, ` — ${w.reason}`) : null))) : h('p', { class: 'muted' }, 'Take a few quizzes and the weakest topics will appear here with links to fix them.') }));

    // mock interviews
    const mocks = (s.mocks || []).slice(-6).reverse();
    page.appendChild(GA.ui.card({ title: 'Mock interviews', sub: 'Pass: an average of 3 or more with no 1s.',
      body: mocks.length ? h('ul', null, mocks.map((mk) => h('li', null, `${GA.fmt.date(String(mk.at).slice(0, 10))} · ${mk.title || mk.format}: average ${Number(mk.avg || 0).toFixed(1)} `, GA.ui.badge(mk.pass ? 'Pass' : 'Not yet', mk.pass ? 'ok' : 'warn')))) : h('p', { class: 'muted' }, h('a', { href: '#/interview/mock' }, 'Run a timed mock interview'), ' to see scores here.') }));

    // certification readiness
    const cert = D.interview && D.interview.cert;
    if (cert && cert.practice) {
      const att = (s.quiz['aip-practice'] || []).map((a) => (a.total ? a.score / a.total : 0));
      const good = att.filter((x) => x >= 0.8).length;
      const domains = (cert.domains || []).map((d) => {
        const ls = (d.lessons || []).filter((id) => GA.idx.lesson[id]);
        const dn = ls.filter((id) => s.lessons[id] && s.lessons[id].done).length;
        return h('li', null, `${d.name_html ? d.name_html.replace(/<[^>]+>/g, '') : d.name} (${d.weight || ''}): ${dn}/${ls.length} lessons done`);
      });
      page.appendChild(GA.ui.card({ title: 'AWS AIP-C01 readiness (optional)', sub: 'Book only after two practice scores of 80% or more, and check the current exam guide first.',
        body: h('div', null, h('p', null, `Practice attempts: ${att.length}; scores of 80% or more: ${good}. `, GA.ui.badge(good >= 2 ? 'Ready to book' : 'Not yet', good >= 2 ? 'ok' : 'muted')),
          domains.length ? h('ul', null, domains) : null, h('a', { class: 'btn', href: '#/interview/certification' }, 'Open the certification page')) }));
    }
    main.appendChild(page);
  }

  // ------------------------------------------------------------------ Notes
  function notesMarkdown() {
    const s = store.state;
    const out = [`# Notes — ${D.course.title}`, '', `Exported ${GA.fmt.date(GA.today())}`, ''];
    for (const m of D.modules) for (const L of m.lessons || []) {
      const n = s.notes[L.id];
      if (n && n.trim()) out.push(`## ${L.num} ${L.title}`, '', n.trim(), '');
    }
    for (const [k, v] of Object.entries(s.notes)) if (!GA.idx.lesson[k] && v && v.trim()) out.push(`## ${k}`, '', v.trim(), '');
    return out.join('\n');
  }
  GA.notesMarkdown = notesMarkdown;

  function renderNotes(params, main) {
    const s = store.state;
    const page = h('div', { class: 'page narrow' });
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Notes'), h('h1', null, 'All your notes')),
      h('button', { type: 'button', class: 'btn', on: { click: () => GA.ui.downloadText(`genai-course-notes-${GA.today()}.md`, notesMarkdown(), 'text/markdown') } }, GA.iconEl('download', { size: 18 }), 'Export as Markdown')));
    const q = h('input', { type: 'search', placeholder: 'Search your notes', 'aria-label': 'Search your notes' });
    page.appendChild(q);
    const list = h('div', { style: 'margin-top:14px' });
    page.appendChild(list);
    const draw = () => {
      list.innerHTML = '';
      const term = q.value.trim().toLowerCase();
      const entries = [];
      for (const m of D.modules) for (const L of m.lessons || []) { const n = s.notes[L.id]; if (n && n.trim()) entries.push([L, n]); }
      for (const [k, v] of Object.entries(s.notes)) if (!GA.idx.lesson[k] && v && v.trim()) entries.push([{ id: k, num: '', title: k, module: '' }, v]);
      const shown = entries.filter(([L, n]) => !term || n.toLowerCase().includes(term) || L.title.toLowerCase().includes(term));
      if (!shown.length) { list.appendChild(GA.ui.empty(entries.length ? 'No notes match that search.' : 'No notes yet. Every lesson ends with a notes box; what you write appears here.')); return; }
      for (const [L, n] of shown) {
        const href = L.module ? `#/learn/${L.module}/${L.id.split('-')[1]}` : '#/notes';
        list.appendChild(GA.ui.card({ title: `${L.num} ${L.title}`, actions: h('a', { class: 'btn small ghost', href }, 'Open lesson'),
          body: h('div', { style: 'white-space:pre-wrap', html: GA.mdInline ? GA.mdInline(n) : GA.esc(n) }) }));
      }
    };
    q.addEventListener('input', draw);
    draw();
    main.appendChild(page);
  }

  GA.router.register('/progress', renderProgress, { title: 'Progress' });
  GA.router.register('/notes', renderNotes, { title: 'Notes' });
})();

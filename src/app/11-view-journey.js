/* My Journey: the 60-day calendar, phases and schedule tools. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;
  const N = D.meta.programDays;

  V.statusColors = ['upcoming', 'progress', 'complete', 'minimum', 'partial', 'missed', 'rest'];
  V.legend = () => h('div', { class: 'legend', 'aria-label': 'Status legend' }, [
    ['complete', 'Completed'], ['minimum', 'Minimum completed'], ['partial', 'Partially completed'], ['progress', 'In progress'], ['missed', 'Missed'], ['rest', 'Rest day'], ['upcoming', 'Upcoming']
  ].map(([k, l]) => h('span', null, h('span', { class: 'status-dot st-' + k }), l)), h('span', null, h('span', { class: 'status-dot', style: { background: 'var(--gold-mid)' } }), 'Review day'));

  V.heatmap = function () {
    const today = P.today();
    const grid = h('div', { class: 'heat', role: 'list', 'aria-label': '60-day calendar' });
    for (let n = 1; n <= N; n++) {
      let s = P.status(n); if (s === 'today') s = 'progress';
      const isToday = today.exact && today.day === n;
      grid.append(h('a', { href: '#/day/' + n, role: 'listitem', class: 'st-' + s + (isToday ? ' is-today' : '') + (P.isReviewDay(n) ? ' review' : ''), 'aria-label': 'Day ' + n + ', ' + U.fmtDate(P.dateOf(n)) + ': ' + P.statusLabel[P.status(n)] + (P.isReviewDay(n) ? ', review day' : '') },
        String(n), h('small', null, U.fmtShort(P.dateOf(n)))));
    }
    return grid;
  };

  V.journey = function () {
    const out = h('div', { class: 'stack' });
    const t = P.today();
    const practised = []; for (let n = 1; n <= Math.min(P.elapsedDays(), N); n++) if (P.practised(n)) practised.push(n);
    out.append(UI.pageHead('My Journey', 'Sixty days, seven phases. Tap any day to open it, including past days, which you can still edit.'));
    out.append(h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', { style: { margin: 0 } }, 'Calendar'), h('span', { class: 'small muted' }, t.day >= 1 && t.day <= N ? 'Today is Day ' + t.day : t.day === 0 ? 'Starts ' + U.fmtDate(P.dateOf(1)) : 'Programme complete')),
      h('p', { class: 'small muted' }, U.plural(practised.length, 'day') + ' practised so far. Missed days are information, not failure.'),
      V.heatmap(), h('div', { style: { marginTop: '12px' } }, V.legend())));

    for (const ph of D.phases) {
      const days = []; for (let n = ph.start; n <= ph.end; n++) days.push(n);
      const done = days.filter((n) => ['complete', 'minimum'].includes(P.status(n))).length;
      out.append(UI.disc(h('span', { class: 'grow' }, h('span', { class: 'eyebrow', style: { display: 'block' } }, 'Phase ' + ph.id + ' · Days ' + ph.start + '–' + ph.end), ph.name),
        h('div', null, h('p', null, ph.intro), h('p', { class: 'small' }, h('b', null, 'Focus: '), ph.focus),
          h('div', { class: 'bar-track', 'aria-label': done + ' of ' + days.length + ' days completed' }, h('div', { class: 'bar-fill', style: { width: (done / days.length * 100) + '%' } })),
          h('div', { class: 'list', style: { marginTop: '12px' } }, days.map((n) => {
            const d = P.day(n); let s = P.status(n); if (s === 'today') s = 'progress';
            return h('a', { class: 'list-item', href: '#/day/' + n }, h('span', { class: 'status-dot st-' + s, style: { marginTop: '8px' } }), h('span', { class: 'grow' }, h('b', null, 'Day ' + n + ' · ' + d.theme), h('span', { class: 'small muted', style: { display: 'block' } }, U.fmtDate(P.dateOf(n)) + ' · ' + P.statusLabel[P.status(n)] + (P.isReviewDay(n) ? ' · Review' : ''))));
          }))),
        { id: 'phase-' + ph.id, open: t.day >= ph.start && t.day <= ph.end }));
    }

    // Schedule tools
    const fromSel = h('select', { 'aria-label': 'Day to move to today' });
    for (let n = 1; n <= N; n++) fromSel.append(h('option', { value: n }, 'Day ' + n + ' (' + U.fmtShort(P.dateOf(n)) + ')'));
    const next = (() => { for (let n = 1; n <= N; n++) if (!['complete', 'minimum', 'rest'].includes(P.status(n))) return n; return N; })();
    fromSel.value = String(next);
    const shifts = st().profile.shifts;
    out.append(h('section', { class: 'card soft', 'aria-labelledby': 'sched-h' },
      h('h2', { id: 'sched-h' }, 'Schedule'),
      h('p', { class: 'small' }, 'If you paused, you can continue on schedule (today keeps its programme day) or shift the remaining days so you resume where you stopped. Entries always stay attached to their programme day.'),
      UI.field('Move this day (and everything after it) to today', fromSel),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn primary small', onclick: () => { const n = Number(fromSel.value); const delta = P.shiftFrom(n); if (delta) { UI.toast('Shifted by ' + U.plural(delta, 'day') + '. Today is Day ' + n + '.'); AOB.app.render(); } else UI.toast('That day is already today or in the future.'); } }, 'Shift remaining days'),
        shifts.length ? h('button', { class: 'btn small', onclick: () => { P.undoShift(); UI.toast('Last shift undone.'); AOB.app.render(); } }, 'Undo last shift') : null,
        UI.linkBtn('Change start date', '#/settings', 'small ghost')),
      shifts.length ? h('p', { class: 'small muted' }, 'Shifts so far: ' + shifts.map((s) => 'from Day ' + s.from + ' by ' + U.plural(s.days, 'day')).join('; ') + '.') : null));

    out.append(h('div', { class: 'btn-row no-print' }, UI.linkBtn('Print the full programme', '#/print/programme', 'small', 'print')));
    return out;
  };

  /* Printable full programme */
  V.printProgramme = function () {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'no-print card soft' }, h('p', null, 'This page contains all 60 days. Use your browser\u2019s print dialog and choose “Save as PDF” if you want a file.'), h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => AOB.app.print() }, UI.icon('print'), 'Print / Save as PDF'), UI.linkBtn('Back', '#/journey', ''))));
    out.append(h('h1', null, D.meta.appName + ' — the 60-day programme'));
    out.append(h('p', null, D.method.summary));
    for (let n = 1; n <= N; n++) {
      const d = P.day(n), ph = P.phaseOf(n);
      const items = P.items(n, 'std');
      out.append(h('article', { class: 'card print-day' },
        h('div', { class: 'eyebrow' }, 'Day ' + n + ' · ' + U.fmtDate(P.dateOf(n)) + ' · Phase ' + ph.id + ': ' + ph.name),
        h('h2', null, d.theme), h('p', null, h('b', null, 'Objective: '), P.t(d.objective)),
        h('p', null, P.t(d.lesson)), h('p', null, P.t(d.explanation)),
        h('h3', null, 'Featured exercise: ' + d.feature.title), UI.instructions(d.feature),
        h('h3', null, 'Standard routine (≈ ' + P.totalMinutes(n, 'std') + ' min; Minimum ' + P.totalMinutes(n, 'min') + ', Deep ' + P.totalMinutes(n, 'deep') + ')'),
        h('ul', null, D.slots.map((s) => h('li', null, h('b', null, s.short + ': '), items.filter((i) => i.slot === s.id).map((i) => '☐ ' + i.title + (i.realWorld ? '' : ' (' + i.minutes + ' min)')).join(' · ')))),
        h('p', null, h('b', null, 'Meaningful action: '), P.t(d.action)),
        h('p', null, h('b', null, 'Affirmations: '), d.affirmations.map((a) => P.t(a)).join(' / ')),
        h('p', null, h('b', null, 'Reflection: '), d.reflection.map((q) => P.t(q)).join(' ')),
        h('p', null, h('b', null, 'Journal prompt: '), P.t(d.journal.prompt)),
        h('p', null, h('b', null, 'Common mistake: '), P.t(d.mistake)),
        h('p', null, h('b', null, 'If it gets difficult: '), P.t(d.difficulty)),
        h('p', null, h('b', null, 'End-of-day review: '), d.review.map((q) => P.t(q)).join(' ')),
        h('p', null, h('b', null, 'Takeaway: '), P.t(d.takeaway))));
    }
    return out;
  };
})();

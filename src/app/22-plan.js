/* 22-plan.js — Plan: pace, projected finish, calendar (wide), agenda (phones) and the module view. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;

  function paceEditor(onChange) {
    const s = store.state;
    const wrap = h('div');
    const paces = (D.course.paces || []).map((p) => ({ value: p.id, label: p.label })).concat([{ value: 'custom', label: 'Custom' }]);
    const custom = h('div', { class: 'grid four', hidden: s.profile.pace !== 'custom', style: 'margin-top:10px' });
    wrap.appendChild(GA.ui.seg(paces, s.profile.pace, (v) => { store.update((st) => { st.profile.pace = v; }); custom.hidden = v !== 'custom'; onChange(); }, 'Pace'));
    const desc = (D.course.paces || []).find((p) => p.id === s.profile.pace);
    wrap.appendChild(h('p', { class: 'muted small' }, desc ? desc.description : 'Custom pace: set sessions per weekday and per weekend day, and rest days.'));
    const c = s.profile.custom;
    const num = (label, val, set) => { const id = GA.ui.id('pc'); const inp = h('input', { type: 'number', id, min: '0', max: '4', value: String(val) }); inp.addEventListener('change', () => { store.update((st) => set(st, Math.max(0, Math.min(4, Number(inp.value) || 0)))); onChange(); }); return h('div', { class: 'field' }, h('label', { for: id }, label), inp); };
    GA.fmt.DAYS.slice(0, 5).forEach((d, i) => custom.appendChild(num(`${d} sessions`, c.weekday[i] || 0, (st, v) => { st.profile.custom.weekday[i] = v; })));
    custom.appendChild(num('Sat sessions', c.weekend[0] || 0, (st, v) => { st.profile.custom.weekend[0] = v; }));
    custom.appendChild(num('Sun sessions', c.weekend[1] || 0, (st, v) => { st.profile.custom.weekend[1] = v; }));
    wrap.appendChild(custom);
    return wrap;
  }
  GA.paceEditor = paceEditor;

  function dayStatus(date, byDate, today) {
    const list = byDate[date] || [];
    const cap = GA.plan.capacity(date);
    if (store.state.plan.rest[date]) return 'rest';
    if (date < today) {
      if (list.length && list.every((x) => x.status === 'done')) return 'done';
      if (GA.log.active(date)) return list.length && list.some((x) => x.status !== 'done') ? 'partial' : 'done';
      if (cap > 0 && date >= (store.state.profile.startDate || today)) return 'missed';
      return cap === 0 ? 'rest' : '';
    }
    if (cap === 0) return 'rest';
    if (date === today && list.length && list.every((x) => x.status === 'done')) return 'done';
    return '';
  }

  function calendar(container, sessions, state) {
    container.innerHTML = '';
    const today = GA.today();
    const byDate = {};
    for (const e of sessions) (byDate[e.date] = byDate[e.date] || []).push(e);
    const y = state.y, mo = state.m;
    const first = new Date(y, mo, 1);
    const startDow = (first.getDay() + 6) % 7;
    const head = h('div', { class: 'btn-row', style: 'justify-content:space-between' },
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Previous month', on: { click: () => { state.m--; if (state.m < 0) { state.m = 11; state.y--; } calendar(container, sessions, state); } } }, '‹ Previous'),
      h('h3', { style: 'margin:0', 'aria-live': 'polite' }, GA.fmt.month(y, mo)),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Next month', on: { click: () => { state.m++; if (state.m > 11) { state.m = 0; state.y++; } calendar(container, sessions, state); } } }, 'Next ›'));
    container.appendChild(head);
    // A static table (rows of weeks), not an interactive grid: the session links inside are ordinary Tab stops.
    const WORD = { done: 'done', partial: 'partly done', missed: 'missed', rest: 'rest day' };
    const table = h('div', { class: 'cal', role: 'table', 'aria-label': GA.fmt.month(y, mo) });
    table.appendChild(h('div', { class: 'cal-row', role: 'row' }, GA.fmt.DAYS.map((d) => h('div', { class: 'dow', role: 'columnheader' }, d))));
    let row = h('div', { class: 'cal-row', role: 'row' });
    const push = (cell) => { row.appendChild(cell); if (row.children.length === 7) { table.appendChild(row); row = h('div', { class: 'cal-row', role: 'row' }); } };
    for (let i = 0; i < startDow; i++) push(h('div', { class: 'day out', role: 'cell' }));
    const days = new Date(y, mo + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const iso = GA.dates.iso(new Date(y, mo, d));
      const st = dayStatus(iso, byDate, today);
      const list = byDate[iso] || [];
      const said = [GA.fmt.day(iso), iso === today ? 'today' : '', WORD[st] || '', list.length ? `${list.length} session${list.length > 1 ? 's' : ''}${list.length > 3 ? ' (first three shown)' : ''}` : 'nothing planned'].filter(Boolean).join(', ');
      const cell = h('div', { class: ['day', st, iso === today && 'today'], role: 'cell' },
        h('span', { class: 'visually-hidden' }, said + (list.length ? ':' : '')),
        h('div', { class: 'd', 'aria-hidden': 'true' }, h('span', null, String(d)), list.length ? h('span', { class: 'muted' }, String(list.length)) : null));
      for (const e of list.slice(0, 3)) cell.appendChild(h('a', { class: 's', href: GA.sessionRoute(e), title: e.title }, `${e.n}. ${e.title}`));
      push(cell);
    }
    if (row.children.length) { while (row.children.length < 7) row.appendChild(h('div', { class: 'day out', role: 'cell' })); table.appendChild(row); }
    container.appendChild(table);
    container.appendChild(h('div', { class: 'legend' },
      h('span', null, h('i', { style: 'background:var(--ok-soft)' }), 'Done'), h('span', null, h('i', { style: 'background:var(--warn-soft)' }), 'Partly done'),
      h('span', null, h('i', { style: 'background:var(--danger-soft)' }), 'Missed'), h('span', null, h('i', { style: 'background:var(--surface-2)' }), 'Rest'),
      h('span', null, h('i', { style: 'box-shadow:inset 0 0 0 2px var(--accent)' }), 'Today')));
  }

  function agenda(container, sessions) {
    container.innerHTML = '';
    const today = GA.today();
    const upcoming = sessions.filter((x) => x.status !== 'done');
    if (!upcoming.length) { container.appendChild(GA.ui.empty('Every session is complete.')); return; }
    const byDate = {};
    for (const e of upcoming.slice(0, 40)) (byDate[e.date] = byDate[e.date] || []).push(e);
    for (const [date, list] of Object.entries(byDate)) {
      container.appendChild(h('div', { class: 'btn-row', style: 'justify-content:space-between;margin-top:16px' },
        h('h3', { style: 'margin:0' }, `${GA.fmt.day(date)} `, h('span', { class: 'muted small' }, `(${GA.fmt.rel(date)})`)),
        date > today ? h('button', { type: 'button', class: 'btn small ghost', on: { click: () => { store.update((s) => { s.plan.rest[date] = true; }); GA.ui.toast(`${GA.fmt.day(date)} marked as a rest day; the plan moved.`); GA.router.resolve(); } } }, 'Make this a rest day') : null));
      list.forEach((e) => container.appendChild(GA.sessionRow(e)));
    }
    if (upcoming.length > 40) container.appendChild(h('p', { class: 'muted' }, `…and ${upcoming.length - 40} more sessions. The calendar and module view show all of them.`));
    const rests = Object.keys(store.state.plan.rest).filter((d) => d >= today).sort();
    if (rests.length) container.appendChild(h('p', { class: 'muted small' }, `Rest days ahead: ${rests.map(GA.fmt.day).join(', ')}. `,
      h('button', { type: 'button', class: 'btn small ghost', on: { click: () => { store.update((s) => { for (const d of rests) delete s.plan.rest[d]; }); GA.router.resolve(); } } }, 'Clear future rest days')));
  }

  function moduleView(container, sessions) {
    container.innerHTML = '';
    for (const ph of D.course.phases || []) {
      const ps = sessions.filter((x) => x.phase === ph.num);
      if (!ps.length) continue;
      const done = ps.filter((x) => x.status === 'done').length;
      container.appendChild(h('h3', null, `Phase ${ph.num} · ${ph.title} `, h('span', { class: 'muted small' }, `${done}/${ps.length} sessions · ${GA.fmt.day(ps[0].date)} → ${GA.fmt.day(ps[ps.length - 1].date)}`)));
      container.appendChild(h('p', { class: 'muted small' }, `Milestone: ${ph.checkpoint}`));
      for (const mid of ph.modules) {
        const m = GA.idx.module[mid];
        if (!m) continue;
        const ms = ps.filter((x) => x.module === mid);
        container.appendChild(GA.ui.accordion({ title: `M${m.num} · ${m.title} (${ms.filter((x) => x.status === 'done').length}/${ms.length})`, open: ms.some((x) => x.status !== 'done') && ms.some((x) => x.status === 'done'),
          render: (el) => ms.forEach((e) => el.appendChild(GA.sessionRow(e, { showDate: true }))) }));
      }
    }
  }

  /** The printed plan (B7): every session by module, one page per module, whichever tab is open. Built when the
   *  browser prepares to print, so the screen never carries the extra 110 rows. */
  const STATUS = { done: 'Done', partial: 'Partly done', skipped: 'Skipped' };
  function printView(el, sessions) {
    el.innerHTML = '';
    for (const ph of D.course.phases || []) {
      for (const mid of ph.modules) {
        const m = GA.idx.module[mid];
        const ms = sessions.filter((x) => x.module === mid);
        if (!m || !ms.length) continue;
        el.appendChild(h('section', { class: 'print-break plan-print-module' },
          h('p', { class: 'eyebrow' }, `Phase ${ph.num} · ${ph.title}`),
          h('h2', null, `M${m.num} · ${m.title}`),
          h('p', { class: 'muted small' }, `${ms.filter((x) => x.status === 'done').length} of ${ms.length} sessions done · ${GA.fmt.day(ms[0].date)} → ${GA.fmt.day(ms[ms.length - 1].date)}`),
          h('table', { class: 'plan-print-table' },
            h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Session'), h('th', null, 'Kind'), h('th', null, 'Date'), h('th', null, 'Status'))),
            h('tbody', null, ms.map((e) => h('tr', null, h('td', { class: 'num' }, String(e.n)), h('td', null, e.title), h('td', null, GA.sessionLabel(e)),
              h('td', null, `${e.status === 'done' ? '' : 'planned '}${GA.fmt.day(e.date)}`), h('td', null, STATUS[e.status] || 'To do')))))));
      }
    }
  }

  function renderPlan(params, main) {
    const s = store.state;
    const page = h('div', { class: 'page' });
    main.appendChild(page);
    let printBox = null;
    const beforePrint = () => { if (printBox && !printBox.firstChild) printView(printBox, GA.plan.sessions()); };
    window.addEventListener('beforeprint', beforePrint);
    const draw = () => {
      page.innerHTML = '';
      const sessions = GA.plan.sessions();
      const done = sessions.filter((x) => x.status === 'done').length;
      const finish = GA.plan.finishDate();
      page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Plan'), h('h1', null, 'Your plan'),
        h('p', { class: 'muted', style: 'margin:.3em 0 0' }, `${D.plan.length} sessions of about ${D.course.session_minutes || 60} minutes. Dates are projections from your pace; Today always shows the next unfinished session.`))));
      const stats = h('div', { class: 'grid four' },
        h('div', { class: 'stat' }, h('div', { class: 'v' }, `${done}/${sessions.length}`), h('div', { class: 'k' }, 'sessions done')),
        h('div', { class: 'stat' }, h('div', { class: 'v' }, String(GA.plan.perWeek())), h('div', { class: 'k' }, 'sessions a week at this pace')),
        h('div', { class: 'stat' }, h('div', { class: 'v', style: 'font-size:1.15rem' }, GA.fmt.date(finish)), h('div', { class: 'k' }, 'projected finish')),
        h('div', { class: 'stat' }, h('div', { class: 'v', style: 'font-size:1.15rem' }, s.profile.targetDate ? GA.fmt.date(s.profile.targetDate) : '—'),
          h('div', { class: 'k' }, s.profile.targetDate ? (finish <= s.profile.targetDate ? 'target date: on track' : `target date: about ${Math.ceil(GA.dates.diff(s.profile.targetDate, finish) / 7)} week(s) behind`) : 'no target date set')));
      page.appendChild(stats);
      const paceCard = GA.ui.card({ title: 'Pace', sub: 'Changing the pace recalculates every projected date immediately.', body: paceEditor(draw) });
      paceCard.classList.add('no-print');
      page.appendChild(paceCard);
      page.appendChild(h('div', { class: 'no-print', style: 'margin-top:16px' }, GA.tilesStrip(sessions)));
      const tabsBox = h('div', { class: 'card no-print', style: 'margin-top:16px' });
      page.appendChild(tabsBox);
      printBox = h('div', { class: 'print-only plan-print' });
      page.appendChild(printBox);
      const now = new Date();
      const calState = { y: now.getFullYear(), m: now.getMonth() };
      const wide = window.innerWidth > 640;
      GA.ui.tabs(tabsBox, [
        ...(wide ? [{ id: 'calendar', label: 'Calendar', render: (el) => calendar(el, sessions, calState) }] : []),
        { id: 'agenda', label: 'Agenda', render: (el) => agenda(el, sessions) },
        { id: 'modules', label: 'By phase and module', render: (el) => moduleView(el, sessions) },
      ], { key: wide ? 'plan-wide' : 'plan-narrow' });
    };
    draw();
    return () => window.removeEventListener('beforeprint', beforePrint);
  }

  GA.router.register('/plan', renderPlan, { title: 'Plan' });
})();

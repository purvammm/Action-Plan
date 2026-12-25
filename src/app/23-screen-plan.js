/* #/plan — phases → modules → sessions with status and projected dates, milestones and the projected finish;
   a month calendar on wide screens (done, partial, missed, rest, today) and an agenda on phones; pace and
   order switches that recalculate everything at once. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const ORDER_TEXT = 'Standard runs the modules from 1 to 10. LLD first takes modules 1 and 2, then 9 and 10 (object-oriented design and machine coding), then 3 to 8; the final checkpoint stays last. Choose LLD first when your next round is machine coding.';
  const DAY_STATE = {
    done: ['Done', 'check'], partial: ['Partly done', 'half-circle'], missed: ['Missed', 'x'], rest: ['Rest day', 'moon'],
    planned: ['Planned', 'circle'], today: ['Today', 'today'],
  };

  function dayState(date, L, today, finishedOn, minutesOn) {
    const d = SD.store.data;
    const cap = SD.plan.capacity(date);
    if (date < today) {
      if (finishedOn.has(date)) return 'done';
      if ((minutesOn[date] || 0) > 0) return 'partial';
      if (cap > 0 && date >= d.profile.startDate) return 'missed';
      return cap === 0 && date >= d.profile.startDate ? 'rest' : '';
    }
    if (date === today) return 'today';
    if ((L.byDate[date] || []).length) return 'planned';
    return cap === 0 ? 'rest' : '';
  }
  function calendar(month) {
    const L = SD.plan.projected();
    const today = U.todayISO();
    const first = U.monthStart(month);
    const lead = U.weekday(first);
    const days = U.daysInMonth(first);
    const finishedOn = new Set();
    for (const r of Object.values(SD.store.data.sessions)) if (r && r.status === 'done' && r.finishedAt) finishedOn.add(U.iso(r.finishedAt));
    const minutesOn = {};
    for (const [k, v] of Object.entries(SD.store.data.daily)) minutesOn[k] = (v && v.minutes) || 0;
    const byId = new Map(SD.C.sessions.map((s) => [s.id, s]));
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let n = 1; n <= days; n++) cells.push(`${first.slice(0, 8)}${String(n).padStart(2, '0')}`);
    while (cells.length % 7) cells.push(null);
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    const cell = (date) => {
      if (!date) return html`<td class="cal-empty"></td>`;
      const st = dayState(date, L, today, finishedOn, minutesOn);
      const sids = L.byDate[date] || [];
      const lab = st ? DAY_STATE[st][0] : '';
      return html`<td class="cal-day${st ? ' is-' + st : ''}${date === today ? ' is-today' : ''}"><div class="cal-cell">
        <span class="cal-top"><span class="cal-num">${Number(date.slice(8))}</span>${st && st !== 'planned' && st !== 'today' ? html`<span class="cal-state" title="${lab}">${icon(DAY_STATE[st][1], { size: 13 })}</span>` : ''}</span>
        <span class="visually-hidden">${U.fmtDate(date, { year: false })}${lab ? `: ${lab}` : ''}${sids.length ? `, ${U.plural(sids.length, 'session')}` : ''}</span>
        ${sids.length ? html`<ul class="cal-chips" role="list">${sids.slice(0, 3).map((sid) => { const s = byId.get(sid); const ss = SD.plan.status(sid); return html`<li><a class="cal-chip is-${ss}" href="#/session/${sid}" title="${s ? s.title : sid}">S${s ? s.num : sid}</a></li>`; })}${sids.length > 3 ? html`<li class="cal-more">+${sids.length - 3}</li>` : ''}</ul>` : ''}
      </div></td>`;
    };
    return html`<div class="cal-head"><h3 class="cal-title" id="cal-title" aria-live="polite">${U.fmtMonth(first)}</h3>
      <div class="btn-row">${SD.ui.button({ label: 'Previous month', iconOnly: true, icon: 'chevron-left', kind: 'secondary', size: 'sm', act: 'cal-prev' })}
      ${SD.ui.button({ label: 'This month', kind: 'secondary', size: 'sm', act: 'cal-now' })}
      ${SD.ui.button({ label: 'Next month', iconOnly: true, icon: 'chevron', kind: 'secondary', size: 'sm', act: 'cal-next' })}</div></div>
      <table class="cal-grid" aria-labelledby="cal-title"><thead><tr>${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => html`<th scope="col" abbr="${d}"><span aria-hidden="true">${d.slice(0, 3)}</span><span class="visually-hidden">${d}</span></th>`)}</tr></thead>
      <tbody>${rows.map((r) => html`<tr>${r.map(cell)}</tr>`)}</tbody></table>
      <ul class="cal-legend" role="list">${['done', 'partial', 'missed', 'rest', 'planned', 'today'].map((k) => html`<li class="is-${k}"><span class="cal-swatch">${icon(DAY_STATE[k][1], { size: 12 })}</span>${DAY_STATE[k][0]}</li>`)}</ul>`;
  }

  function agenda(showAll) {
    const L = SD.plan.projected();
    const byId = new Map(SD.C.sessions.map((s) => [s.id, s]));
    const items = L.items.filter((i) => i.projected && i.date);
    if (!items.length) return SD.ui.empty({ title: L.complete ? 'Every session is done' : 'Nothing planned', body: L.complete ? 'The plan is complete.' : 'Choose a pace with at least one session a week.', compact: true });
    const limitDate = U.addDays(U.todayISO(), 27);
    const shown = showAll ? items : items.filter((i) => i.date <= limitDate);
    const groups = U.groupBy(shown, (i) => U.weekStart(i.date));
    const start = SD.store.data.profile.startDate;
    const out = [];
    for (const [ws, list] of groups) {
      const wk = SD.plan.pure.weekOf(ws, start);
      out.push(html`<section class="agenda-week"><h3 class="agenda-title">${wk >= 1 ? `Week ${wk} · ` : ''}${U.fmtShort(ws).replace(/^\w+ /, '')} to ${U.fmtShort(U.addDays(ws, 6)).replace(/^\w+ /, '')}</h3>
        <ul class="srows" role="list">${list.map((i) => SD.sessions.row(byId.get(i.sid), { relative: true }))}</ul></section>`);
    }
    return html`${out}${!showAll && shown.length < items.length ? html`<p>${SD.ui.button({ label: `Show all ${items.length} remaining sessions`, kind: 'secondary', act: 'agenda-all' })}</p>` : ''}`;
  }

  function phases() {
    const C = SD.C;
    const L = SD.plan.projected();
    const pos = new Map(L.queue.map((sid, i) => [sid, i]));
    const ph = SD.plan.phases();
    const cur = SD.plan.currentPhase();
    const byId = new Map(C.sessions.map((s) => [s.id, s]));
    const list = ph.slice().sort((a, b) => {
      const pa = C.phases.find((p) => p.id === a.id);
      const pb = C.phases.find((p) => p.id === b.id);
      return Math.min(...(pa.sessions || []).map((s) => pos.get(s) ?? 1e9)) - Math.min(...(pb.sessions || []).map((s) => pos.get(s) ?? 1e9));
    });
    return list.map((p, idx) => {
      const def = C.phases.find((x) => x.id === p.id);
      const mods = C.modules.filter((m) => m.phase === p.num).sort((a, b) => Math.min(...a.sessions.map((s) => pos.get(s) ?? 1e9)) - Math.min(...b.sessions.map((s) => pos.get(s) ?? 1e9)));
      const cpDate = p.checkpointSession ? SD.plan.dateOf(p.checkpointSession) : null;
      const open = (cur && cur.id === p.id) || (p.done > 0 && !p.complete);
      return html`<section class="plan-phase"${raw(idx ? ' data-print-break' : '')} data-phase="${p.id}">
        <details class="phase-box"${raw(open ? ' open' : '')}>
        <summary class="phase-head"><span class="phase-num">${p.num}</span><span class="phase-text"><span class="phase-title">Phase ${p.num}: ${p.title}</span>
          <span class="phase-sub">${p.done} of ${p.total} sessions${cpDate ? ` · checkpoint ${p.complete ? 'done' : 'planned'} ${U.fmtShort(cpDate)}` : ''}</span></span>
          ${p.complete ? SD.ui.badge('Complete', 'ok', { icon: 'check' }) : ''}
          <span class="phase-bar">${SD.ui.progressBar(p.total ? (p.done / p.total) * 100 : 0, { label: `Phase ${p.num} progress`, size: 'sm' })}</span>${icon('chevron-down', { size: 18, cls: 'acc-chevron' })}</summary>
        <div class="phase-body">${def && def.focus ? html`<p class="phase-focus">${def.focus}</p>` : ''}
          ${mods.map((m) => {
            const done = m.sessions.filter((sid) => SD.plan.pure.isHandled(SD.plan.status(sid))).length;
            return html`<section class="plan-module" data-module="${m.id}"><h3 class="plan-module-title"><a href="#/learn/${m.id}">Module ${m.num}: ${m.title}</a><span class="muted small">${done} of ${m.sessions.length}</span></h3>
              <ul class="srows" role="list">${m.sessions.slice().sort((a, b) => (pos.get(a) ?? 0) - (pos.get(b) ?? 0)).map((sid) => byId.get(sid)).filter(Boolean).map((s) => SD.sessions.row(s, { module: false }))}</ul></section>`;
          })}
          ${cpDate ? html`<p class="milestone">${icon('flag', { size: 16 })}<span>Milestone: Phase ${p.num} ${p.complete ? 'completed' : 'completes'} with its checkpoint, ${U.fmtDate(cpDate)}.</span></p>` : ''}
        </div></details></section>`;
    });
  }

  function summary() {
    const L = SD.plan.projected();
    const s = SD.store.data.settings;
    const o = SD.progress.overall();
    const weekly = SD.plan.weekTotal();
    const weeksLeft = L.finish ? Math.max(0, Math.ceil(U.diffDays(L.finish, U.todayISO()) / 7)) : null;
    const target = SD.store.data.profile.targetDate;
    const tgt = target && L.finish ? U.diffDays(target, L.finish) : null;
    return html`<div class="stats plan-stats">
      ${SD.ui.statTile({ label: 'Projected finish', value: L.finish ? U.fmtShort(L.finish, { year: true }) : '–', sub: L.complete ? 'All sessions done' : weeksLeft != null ? `About ${U.plural(weeksLeft, 'week')} from now${tgt != null ? (tgt >= 0 ? `, ${tgt} days before your target` : `, ${-tgt} days after your target`) : ''}` : 'No sessions planned', icon: 'flag', tone: 'blue', testid: 'plan-finish' })}
      ${SD.ui.statTile({ label: 'Sessions done', value: `${o.sessionsDone} / ${o.sessionsTotal}`, sub: `${Math.round(o.pct)}% of the course`, icon: 'check-circle', tone: 'ok' })}
      ${SD.ui.statTile({ label: 'Pace', value: SD.plan.paceLabel(s.pace), sub: `${weekly} sessions a week`, icon: 'clock' })}
      ${SD.ui.statTile({ label: 'Order', value: s.order === 'lldFirst' ? 'LLD first' : 'Standard', sub: s.order === 'lldFirst' ? 'Modules 1, 2, 9, 10, then 3–8' : 'Modules 1 to 10', icon: 'list' })}</div>`;
  }

  function milestones() {
    const ph = SD.plan.phases();
    const total = SD.C.sessions.length || 1;
    const o = SD.progress.overall();
    let acc = 0;
    const marks = ph.map((p) => { acc += p.total; return { at: acc / total, label: `Phase ${p.num}`, done: p.complete }; });
    return SD.ui.blueprint({ done: o.sessionsDone, total, label: 'Course progress', marks });
  }

  function render(rootEl, args, ctx) {
    let month = U.monthStart(ctx.query.month && U.isDateStr(`${ctx.query.month}-01`) ? `${ctx.query.month}-01` : U.todayISO());
    let showAll = false;
    const paint = () => {
      const s = SD.store.data.settings;
      rootEl.innerHTML = String(html`${SD.ui.pageHead({
        eyebrow: 'Plan', title: 'Your plan', testid: 'plan-head',
        lead: `${SD.C.sessions.length} sessions in ${SD.C.phases.length} phases. Dates are projections from your pace: a missed day moves them, it never breaks the plan.`,
        actions: html`${SD.ui.button({ label: 'Calendar file (.ics)', icon: 'download', kind: 'secondary', act: 'ics', testid: 'export-ics' })}${SD.ui.button({ label: 'Print', icon: 'printer', kind: 'ghost', act: 'print' })}`,
      })}
      ${summary()}
      <section class="card plan-controls no-print" aria-labelledby="ctl-title"><h2 class="card-title" id="ctl-title">${icon('settings', { size: 20 })}Pace and order</h2>
        <div class="plan-controls-grid">
          <div class="field"><span class="field-label" aria-hidden="true">Pace</span>${SD.ui.segmented({ name: 'p-pace', label: 'Pace', options: SD.screens.helpers.paceOptions(s), value: s.pace, testid: 'plan-pace' })}
            <p class="field-hint">${(SD.screens.helpers.paceOptions(s).find((x) => x.value === s.pace) || {}).hint || ''}. Changing it moves every projected date at once.</p></div>
          <div class="field"><span class="field-label" aria-hidden="true">Order</span>${SD.ui.segmented({ name: 'p-order', label: 'Order', options: [{ value: 'standard', label: 'Standard' }, { value: 'lldFirst', label: 'LLD first' }], value: s.order, testid: 'plan-order' })}
            <p class="field-hint">${ORDER_TEXT}</p></div>
        </div>
        ${s.pace === 'custom' ? html`<div class="plan-custom">${SD.screens.helpers.customGrid('p-c', s.custom)}</div>` : ''}
        <div class="plan-milestones">${milestones()}</div></section>
      <section class="card plan-cal no-print" aria-label="Calendar" data-testid="plan-calendar">${calendar(month)}</section>
      <section class="card plan-agenda no-print" aria-labelledby="ag-title" data-testid="plan-agenda"><h2 class="card-title" id="ag-title">${icon('calendar', { size: 20 })}Agenda</h2>${agenda(showAll)}</section>
      <div class="section-title"><h2>Phases, modules and sessions</h2><span class="muted">Every lesson stays open, whatever the plan says.</span></div>
      <div class="plan-phases">${phases()}</div>`);
    };
    const onChange = (e) => {
      const t = e.target;
      if (t.name === 'p-pace') { SD.store.update((d) => { d.settings.pace = t.value; }, { settings: 'pace' }); SD.ui.announce('Pace changed. Dates recalculated.'); keepFocus(paint, `input[name="p-pace"][value="${t.value}"]`); }
      else if (t.name === 'p-order') { SD.store.update((d) => { d.settings.order = t.value; }, { settings: 'order' }); SD.ui.announce('Order changed. Dates recalculated.'); keepFocus(paint, `input[name="p-order"][value="${t.value}"]`); }
      else if (t.dataset.day) { SD.store.update((d) => { d.settings.custom[t.dataset.day] = Number(t.value); }, { settings: 'custom' }); keepFocus(paint, `#p-c-${t.dataset.day}`); }
    };
    const keepFocus = (fn, sel) => { fn(); const el = rootEl.querySelector(sel); if (el) el.focus(); };
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'cal-prev' || a === 'cal-next' || a === 'cal-now') {
        month = a === 'cal-now' ? U.monthStart(U.todayISO()) : U.addMonths(month, a === 'cal-prev' ? -1 : 1);
        const box = rootEl.querySelector('.plan-cal');
        box.innerHTML = String(calendar(month));
        const again = box.querySelector(`[data-act="${a}"]`);
        if (again) again.focus();
      } else if (a === 'agenda-all') {
        showAll = true;
        const box = rootEl.querySelector('.plan-agenda');
        box.innerHTML = String(html`<h2 class="card-title" id="ag-title">${icon('calendar', { size: 20 })}Agenda</h2>${agenda(true)}`);
      } else if (a === 'ics') {
        U.download('system-design-course-plan.ics', SD.plan.ics(), 'text/calendar;charset=utf-8');
        SD.ui.toast('Calendar file saved. Import it into your calendar app; re-export after you change the pace.', 'ok');
      } else if (a === 'print') {
        root.print();
      }
    };
    paint();
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('click', onClick);
    return () => { rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('click', onClick); };
  }

  SD.router.register('plan', render, { title: 'Plan', nav: 'plan' });
  SD.screens.plan = render;
})(typeof window !== 'undefined' ? window : globalThis);

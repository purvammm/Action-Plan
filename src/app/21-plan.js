/* Screens: Plan (calendar and agenda), Progress, Notes, Settings, Versions & sources (B2, B3, B6).
 * Owned by shell-screens. */
'use strict';
(function () {
  const App = window.App;
  const { h, util: U } = App;
  const ui = () => App.ui;
  const st = () => App.store.state;
  const C = () => App.C;
  const today = () => U.dayKey();
  const KIND = { lesson: 'Lesson', lab: 'Lab', review: 'Review', checkpoint: 'Checkpoint' };
  const STATUS = {
    done: { sym: '✓', label: 'done', badge: 'ok' }, partial: { sym: '◐', label: 'partly done', badge: 'warn' },
    missed: { sym: '✕', label: 'missed', badge: 'bad' }, rest: { sym: '–', label: 'rest day', badge: 'neutral' },
    today: { sym: '●', label: 'today', badge: 'accent' }, future: { sym: '', label: 'planned', badge: 'neutral' }, before: { sym: '', label: 'before the start', badge: 'neutral' },
  };
  const badge = (t, k) => ui().badge(t, k);
  const fmtShort = (k) => U.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' });

  // ------------------------------------------------------------------ shared: .ics and Markdown exports
  function icsText() {
    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SeatSaathi course//Docker and Kubernetes//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Docker and Kubernetes course'];
    for (const e of App.plan.schedule()) {
      if (e.status === 'done' || !e.date) continue;
      const d = e.date.replace(/-/g, '');
      const end = U.addDays(e.date, 1).replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:${e.id}-${d}@k8s-course.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
        `SUMMARY:${esc(`${KIND[e.kind] || e.kind} ${e.n}: ${e.title}`)}`, `DESCRIPTION:${esc(`About ${e.minutes} minutes. Open the course file and choose Today.`)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map((l) => (l.length > 74 ? l.match(/.{1,74}/g).join('\r\n ') : l)).join('\r\n') + '\r\n';
  }
  function exportIcs() { App.download('docker-kubernetes-plan.ics', icsText(), 'text/calendar'); ui().toast('Calendar exported: import the .ics file into your calendar app.', { kind: 'ok' }); }
  function notesMarkdown() {
    const notes = st().notes || {};
    const ids = Object.keys(notes).filter((id) => notes[id] && String(notes[id].text || '').trim()).sort((a, b) => {
      const pa = a.slice(1).split('.').map(Number), pb = b.slice(1).split('.').map(Number); return pa[0] - pb[0] || pa[1] - pb[1];
    });
    let md = `# My notes: ${C().meta.title}\n\nExported ${U.fmtDate(today())}.\n`;
    for (const id of ids) {
      const l = C().lessons[id];
      md += `\n## ${l ? `${l.n} ${l.title}` : id}\n\n${String(notes[id].text).trim()}\n`;
    }
    return { md, count: ids.length };
  }
  function exportNotes() {
    const { md, count } = notesMarkdown();
    if (!count) { ui().toast('You have no notes yet. Add them at the end of any lesson.', { kind: 'info' }); return; }
    App.download('docker-kubernetes-notes.md', md, 'text/markdown');
    ui().toast(`Exported ${count} note${count === 1 ? '' : 's'} as Markdown.`, { kind: 'ok' });
  }

  // ------------------------------------------------------------------ Plan
  function paceSeg(onChange) {
    return ui().seg({ label: 'Pace', name: 'plan-pace', value: st().profile.pace, options: App.plan.paces().map((p) => ({ value: p.id, label: `${p.label} (${p.perWeek}/wk)` })),
      onChange: (v) => { App.plan.setPace(v); if (onChange) onChange(); } });
  }

  function calendar(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const sched = App.plan.schedule();
    const byDate = {};
    for (const e of sched) if (e.date) (byDate[e.date] = byDate[e.date] || []).push(e);
    const table = h('table.calendar', h('caption.visually-hidden', `${first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}: sessions and status by day`));
    table.appendChild(h('thead', h('tr', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('th', { scope: 'col' }, d)))));
    const body = h('tbody');
    let row = h('tr');
    for (let i = 0; i < lead; i++) row.appendChild(h('td.cal-empty', { 'aria-hidden': 'true' }));
    for (let d = 1; d <= days; d++) {
      const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const status = App.plan.dayStatus(key);
      const list = byDate[key] || [];
      const info = STATUS[status] || STATUS.future;
      const label = `${fmtShort(key)}: ${info.label}${list.length ? `, ${list.length} session${list.length === 1 ? '' : 's'}` : ''}`;
      row.appendChild(h('td.cal-day.cal-' + status, { 'aria-label': label, title: label },
        h('span.cal-num', String(d)), info.sym ? h('span.cal-sym', { 'aria-hidden': 'true' }, info.sym) : null,
        list.length ? h('span.cal-count', { 'aria-hidden': 'true' }, list.map((e) => (e.kind === 'checkpoint' ? '★' : e.kind === 'lab' ? '▲' : '•')).join('')) : null));
      if ((lead + d) % 7 === 0) { body.appendChild(row); row = h('tr'); }
    }
    if (row.children.length) body.appendChild(row);
    table.appendChild(body);
    return h('div.table-wrap.calendar-wrap', { tabindex: '0', role: 'region', 'aria-label': 'Month calendar' }, table);
  }

  function planPage() {
    const sum = App.plan.summary();
    const prog = App.plan.progress();
    const sched = App.plan.schedule();
    let month = (st().ui.planMonth) || today().slice(0, 7);
    const calHost = h('div');
    const monthLabel = h('h2.cal-title', { 'aria-live': 'polite' });
    const drawCal = () => {
      const [y, m] = month.split('-').map(Number);
      monthLabel.textContent = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      calHost.replaceChildren(calendar(month));
    };
    const shift = (n) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; drawCal(); };
    drawCal();
    const legend = h('p.small.muted.cal-legend', '✓ done · ◐ partly done · ✕ missed · – rest day · ● today · • lesson · ▲ lab · ★ checkpoint');
    const agenda = h('div.stack.plan-agenda');
    for (const ph of C().phases) {
      const sec = h('section.card.stack-s', h('h3', `Phase ${ph.n}: ${ph.title}`), h('p.small.muted', ph.focus));
      for (const mid of ph.modules) {
        const m = C().modules.find((x) => x.id === mid);
        const items = sched.filter((e) => e.module === mid);
        const ul = h('ol.agenda-list', { start: String(items[0] ? items[0].n : 1) });
        for (const e of items) {
          const stt = STATUS[e.status] || STATUS.future;
          ul.appendChild(h('li.agenda-item' + (e.kind === 'checkpoint' ? '.agenda-milestone' : ''),
            h('a', { href: `#/session/${e.id}` }, `${KIND[e.kind] || e.kind}: ${e.title}`),
            h('span.agenda-meta', e.date ? fmtShort(e.date) : 'not scheduled', ' · ', U.fmtMin(e.minutes), ' ', badge(`${stt.sym ? stt.sym + ' ' : ''}${stt.label}`, stt.badge))));
        }
        sec.appendChild(h('details.accordion', { open: items.some((e) => e.status !== 'done') && items.some((e) => e.status === 'today' || e.status === 'partial') ? true : null },
          h('summary', `Module ${m.n}: ${m.title} `, h('span.muted.small', `(${items.filter((e) => e.status === 'done').length}/${items.length} done)`)), ul));
      }
      sec.appendChild(h('p.small', '★ Checkpoint: ', ph.evidence));
      agenda.appendChild(sec);
    }
    return h('div.page.page-wide.plan',
      ui().pageHeader({ title: 'Your plan', kicker: `${prog.done} of ${prog.total} sessions done`,
        lead: `Projected finish: ${sum.finish ? U.fmtDate(sum.finish) : 'not scheduled'}${sum.target ? (sum.onTrack ? ` · on track for your target of ${U.fmtDate(sum.target)}` : ` · ${-sum.slackDays} days after your target of ${U.fmtDate(sum.target)}`) : ''}. Dates are projections: a missed day moves the plan, it never breaks it.`,
        actions: [h('button.btn', { type: 'button', onclick: exportIcs }, 'Export calendar (.ics)'), h('button.btn.btn-ghost', { type: 'button', onclick: () => window.print() }, 'Print')] }),
      h('section.card.stack-s', h('h2.card-title', 'Pace'), paceSeg(() => App.go('#/plan')), h('p.small.muted', 'Changing the pace recalculates every projected date and the finish date at once.')),
      h('section.card.plan-calendar',
        h('div.row.row-between', h('button.btn.btn-sm', { type: 'button', 'aria-label': 'Previous month', onclick: () => shift(-1) }, '‹ Prev'), monthLabel, h('button.btn.btn-sm', { type: 'button', 'aria-label': 'Next month', onclick: () => shift(1) }, 'Next ›')),
        calHost, legend),
      h('h2', 'Agenda'), agenda);
  }

  // ------------------------------------------------------------------ Progress
  const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
  function heatmap() {
    const days = App.progress.activity(12);
    const byWeek = [];
    for (let i = 0; i < days.length; i += 7) byWeek.push(days.slice(i, i + 7));
    const table = h('table.heatmap', h('caption.visually-hidden', 'Minutes studied per day for the last 12 weeks'));
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const body = h('tbody');
    // Rows are weekdays; columns are weeks. days[] may start on any weekday, so index by weekday.
    const grid = names.map(() => []);
    for (const d of days) { const wd = (U.parseDay(d.day).getDay() + 6) % 7; grid[wd].push(d); }
    names.forEach((n, i) => {
      const tr = h('tr', h('th', { scope: 'row' }, n));
      for (const d of grid[i]) {
        const label = `${fmtShort(d.day)}: ${d.minutes ? U.fmtMin(d.minutes) : 'no study'}${d.sessions ? `, ${d.sessions} session${d.sessions === 1 ? '' : 's'}` : ''}${d.reviews ? `, ${d.reviews} reviews` : ''}`;
        tr.appendChild(h('td.hm.hm-' + (d.level || 0), { title: label, 'aria-label': label }, h('span.visually-hidden', label)));
      }
      body.appendChild(tr);
    });
    table.appendChild(body);
    return h('div.stack-s', h('div.table-wrap.heatmap-wrap', { tabindex: '0', role: 'region', 'aria-label': '12-week activity' }, table),
      h('p.small.muted', 'Darker squares mean more minutes (none, under 20, under 45, under 90, 90 or more). Every square has its exact numbers on hover and for screen readers.'));
  }

  function readinessTable(r) {
    return h('section.card.stack-s', h('h3', `${r.exam} readiness: ${r.overall}%`),
      ui().bar(r.overall, `${r.exam} readiness`),
      h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': `${r.exam} domains` },
        h('table', h('thead', h('tr', ['Domain', 'Weight', 'Lessons', 'Accuracy', 'Readiness'].map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody', r.domains.map((d) => h('tr', h('th', { scope: 'row' }, d.name), h('td', `${d.weight}%`), h('td', `${d.lessonsDone}/${d.lessonsTotal}`), h('td', d.accuracy == null ? '–' : `${d.accuracy}%`), h('td', `${Math.round(d.readiness)}%`)))))),
      h('p.small.muted', 'Readiness is 60% lessons completed and 40% answer accuracy on questions from those lessons. Book the exam after two practice runs at 80% or more within 2 hours.'));
  }

  function progressPage() {
    const o = App.progress.overall();
    const ms = App.progress.mastery();
    const weak = App.progress.weakest(6);
    const rd = App.progress.domainReadiness();
    const modRows = C().modules.map((m) => {
      const s = App.progress.moduleStats(m.id);
      return h('tr', h('th', { scope: 'row' }, h('a', { href: `#/learn/${m.id}` }, `${m.n}. ${m.title}`)), h('td', `${s.lessonsDone}/${s.lessonsTotal}`), h('td', `${s.labsDone}/${s.labsTotal}`), h('td', s.accuracy == null ? '–' : `${s.accuracy}%`), h('td.bar-cell', ui().bar(s.pct, `Module ${m.n} lessons complete`)));
    });
    return h('div.page.page-wide.progress-page',
      ui().pageHeader({ title: 'Progress', lead: 'Completion, mastery, time and exam readiness. Everything is calculated on this device from your own answers.' }),
      h('div.card-grid',
        h('section.card.center', ui().ring(o.pct, 'Lessons complete'), h('p.small', `${o.lessonsDone} of ${o.lessonsTotal} lessons`)),
        h('section.card.center', ui().ring(o.sessionsPct, 'Sessions done'), h('p.small', `${o.sessionsDone} of ${o.sessionsTotal} sessions`)),
        h('section.card.center', h('p.stat', `${o.hours} h`), h('p.stat-label', 'logged')),
        h('section.card.center', h('p.stat', pct(ms.accuracy)), h('p.stat-label', `quiz accuracy (${ms.answered} answers)`), h('p.stat', pct(ms.retention)), h('p.stat-label', 'flashcard retention'))),
      h('section.stack-s', h('h2', 'Activity'), heatmap()),
      h('section.stack-s', h('h2', 'Weakest areas'),
        weak.length ? h('ul.link-list', weak.map((w) => h('li', h('a', { href: w.route }, w.title), ' ', h('span.small.muted', w.reason || (w.accuracy != null ? `${w.accuracy}% correct` : ''))))) : h('p.muted', 'Answer some quiz questions and review flashcards; your weakest topics will appear here with links to fix them.')),
      h('section.stack-s', h('h2', 'Modules'),
        h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': 'Progress by module' },
          h('table.module-table', h('thead', h('tr', ['Module', 'Lessons', 'Labs', 'Quiz accuracy', 'Complete'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', modRows)))),
      h('section.stack-s', h('h2', 'Certification readiness'), h('div.card-grid.card-grid-2', readinessTable(rd.CKA), readinessTable(rd.CKAD))));
  }

  // ------------------------------------------------------------------ Notes
  function notesPage() {
    const notes = st().notes || {};
    const entries = Object.entries(notes).filter(([, n]) => n && String(n.text || '').trim()).map(([id, n]) => ({ id, n, l: C().lessons[id] }))
      .sort((a, b) => String(b.n.updated || '').localeCompare(String(a.n.updated || '')));
    const q = h('input', { type: 'search', placeholder: 'Search your notes', 'aria-label': 'Search your notes' });
    const list = h('div.stack');
    const count = h('p.small.muted', { 'aria-live': 'polite' });
    const draw = () => {
      const term = q.value.trim().toLowerCase();
      const shown = entries.filter((e) => !term || String(e.n.text).toLowerCase().includes(term) || (e.l && `${e.l.n} ${e.l.title}`.toLowerCase().includes(term)));
      list.replaceChildren(...shown.map((e) => h('article.card.stack-s',
        h('div.row.row-between', h('h3.card-title', e.l ? h('a', { href: `#/learn/${e.l.module}/${e.id}` }, `${e.l.n} ${e.l.title}`) : e.id), e.n.updated ? h('span.small.muted', `Updated ${fmtShort(U.dayKey(new Date(e.n.updated)))}`) : null),
        h('p.pre-line', { text: String(e.n.text) }))));
      count.textContent = entries.length ? `${shown.length} of ${entries.length} notes` : '';
    };
    q.addEventListener('input', draw);
    draw();
    return h('div.page.notes-page',
      ui().pageHeader({ title: 'Notes', lead: 'Everything you wrote in the lesson notes boxes, in one place.', actions: [h('button.btn', { type: 'button', onclick: exportNotes }, 'Export as Markdown')] }),
      entries.length ? h('div.stack', q, count, list) : ui().empty('Write notes at the end of any lesson. They are saved on this device and appear here.', { title: 'No notes yet', icon: 'pencil', action: { label: 'Open Learn', href: '#/learn' } }));
  }

  // ------------------------------------------------------------------ Settings
  async function importFlow(file) {
    const text = await file.text();
    const pre = App.store.previewImport(text);
    if (!pre.ok) { ui().toast(`That file cannot be imported: ${pre.error || 'it is not a course backup'}.`, { kind: 'bad' }); return; }
    const choice = await ui().dialog({
      title: 'Import progress',
      body: h('div.stack-s', h('p', 'This backup contains:'), h('ul', (pre.lines || []).map((l) => h('li', l))),
        (pre.warnings || []).length ? h('p.small.muted', `Notes: ${pre.warnings.join('; ')}.`) : null,
        h('p', 'Replace swaps your current progress for the backup. Merge keeps the newer of each item from both. Either way you can undo once.')),
      actions: [{ label: 'Cancel', value: null }, { label: 'Merge', value: 'merge' }, { label: 'Replace', primary: true, value: 'replace' }],
    });
    if (!choice) return;
    const res = App.store.importJson(text, choice);
    if (!res.ok) { ui().toast('Import failed: ' + (res.error || 'unknown error'), { kind: 'bad' }); return; }
    ui().toast(`Imported (${choice}).`, { kind: 'ok', action: { label: 'Undo', fn: () => { App.store.undo(); ui().toast('Import undone.', { kind: 'info' }); App.go('#/settings'); } } });
    App.go('#/settings');
  }

  async function resetFlow() {
    const input = h('input', { type: 'text', autocomplete: 'off', 'aria-describedby': 'reset-help' });
    const ok = await ui().dialog({
      title: 'Reset all progress',
      body: h('div.stack-s', h('p', 'This clears lessons, quiz answers, flashcards, notes, labs, projects and your log on this device. Settings are kept.'),
        h('p', h('button.btn.btn-sm', { type: 'button', onclick: () => App.store.downloadBackup() }, 'Export a backup first')),
        ui().field({ label: 'Type RESET to confirm', input }), h('p#reset-help.hint', 'You can undo the reset once, straight afterwards.')),
      actions: [{ label: 'Cancel', value: false }, { label: 'Reset', primary: true, danger: true, fn: () => { if (input.value.trim() !== 'RESET') { input.setAttribute('aria-invalid', 'true'); input.focus(); return false; } return true; } }],
    });
    if (ok !== true) return;
    App.store.reset();
    ui().toast('Progress reset.', { kind: 'info', action: { label: 'Undo', fn: () => { App.store.undo(); ui().toast('Reset undone.', { kind: 'ok' }); App.go('#/settings'); } } });
    App.go('#/settings');
  }

  function settingsPage() {
    const s = st();
    const p = s.profile;
    const nameIn = h('input', { type: 'text', value: p.name || '', maxlength: '60', autocomplete: 'given-name' });
    const startIn = h('input', { type: 'date', value: p.startDate || '' });
    const targetIn = h('input', { type: 'date', value: p.targetDate || '' });
    const saveProfile = () => App.store.update((x) => {
      x.profile.name = nameIn.value.trim().slice(0, 60) || C().meta.defaultName;
      if (startIn.value) x.profile.startDate = startIn.value;
      x.profile.targetDate = targetIn.value || null;
    }, { what: 'profile' });
    nameIn.addEventListener('change', saveProfile); startIn.addEventListener('change', saveProfile); targetIn.addEventListener('change', saveProfile);
    const c = p.custom || App.plan.makeCustom({});
    const customBox = h('div.stack-s.custom-pace', { hidden: p.pace !== 'custom' });
    const dayInputs = App.plan.DAYS.map((d) => {
      const input = h('input', { type: 'number', min: '0', max: '6', value: String(c[d] || 0), inputmode: 'numeric' });
      input.addEventListener('change', () => { const cc = Object.fromEntries(App.plan.DAYS.map((k, i) => [k, Number(dayInputs[i].querySelector('input').value) || 0])); App.plan.setPace('custom', cc); });
      return ui().field({ label: d[0].toUpperCase() + d.slice(1), input });
    });
    customBox.appendChild(h('div.custom-days', dayInputs));
    customBox.appendChild(h('p.hint', 'Sessions on each day of the week. 0 makes it a rest day.'));
    const paceS = ui().seg({ label: 'Pace', name: 'set-pace', value: p.pace, options: App.plan.paces().map((x) => ({ value: x.id, label: x.label })),
      onChange: (v) => { App.plan.setPace(v, v === 'custom' ? c : undefined); customBox.hidden = v !== 'custom'; ui().toast(`Pace: ${v}. Projected finish ${U.fmtDate(App.plan.finishDate() || today())}.`, { kind: 'ok' }); } });
    const revCb = h('input', { type: 'checkbox', id: 'set-rev', checked: !!s.settings.revision });
    revCb.addEventListener('change', () => App.prefs.setRevision(revCb.checked));
    const fileIn = h('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Choose a backup file to import' });
    fileIn.addEventListener('change', () => { if (fileIn.files && fileIn.files[0]) importFlow(fileIn.files[0]); fileIn.value = ''; });
    const safety = s.safety;
    return h('div.page.settings',
      ui().pageHeader({ title: 'Settings', lead: 'Everything is stored only in this browser, under one key. Nothing leaves your device.' }),
      h('section.card.stack', h('h2', 'Profile'), ui().field({ label: 'Name', input: nameIn }), ui().field({ label: 'Start date', input: startIn }), ui().field({ label: 'Target date (optional)', input: targetIn })),
      h('section.card.stack', h('h2', 'Pace'), paceS, customBox, h('p.small.muted', App.plan.paces().find((x) => x.id === p.pace)?.note || '')),
      h('section.card.stack', h('h2', 'Appearance'),
        h('div.field', h('span.label', 'Theme'), ui().seg({ label: 'Theme', name: 'theme', value: s.settings.theme, options: App.prefs.THEMES, onChange: (v) => App.prefs.setTheme(v) })),
        h('div.field', h('span.label', 'Text size'), ui().seg({ label: 'Text size', name: 'tsize', value: s.settings.textSize, options: App.prefs.TEXT_SIZES, onChange: (v) => App.prefs.setTextSize(v) })),
        h('div.field', h('span.label', 'Motion'), ui().seg({ label: 'Motion', name: 'motion', value: s.settings.reducedMotion, options: App.prefs.MOTION, onChange: (v) => App.prefs.setReducedMotion(v) })),
        h('label.check', { for: 'set-rev' }, revCb, ' Revision mode ⚡: show only interview answers, traps, key tables, recalls and cheat sheets')),
      h('section.card.stack', h('h2', 'Backup and restore'),
        App.store.available ? null : h('p.callout.callout-watch', 'Storage is blocked in this window, so progress lives only in memory. Export before you close the tab.'),
        h('div.row', h('button.btn.btn-primary', { type: 'button', onclick: () => App.store.downloadBackup() }, 'Export progress (.json)'), h('label.btn', 'Import progress', fileIn)),
        safety ? h('p.small', `An undo copy from your last ${safety.reason} (${fmtShort(U.dayKey(new Date(safety.at)))}) is kept. `, h('button.btn.btn-sm', { type: 'button', onclick: () => { App.store.undo(); ui().toast('Undone.', { kind: 'ok' }); App.go('#/settings'); } }, `Undo ${safety.reason}`)) : null,
        h('p.small.muted', 'Export a backup once a week. Progress lives only in this browser; clearing site data deletes it.')),
      h('section.card.stack', h('h2', 'Exports and printing'),
        h('div.row', h('button.btn', { type: 'button', onclick: exportNotes }, 'Export notes (Markdown)'), h('button.btn', { type: 'button', onclick: exportIcs }, 'Export calendar (.ics)'), h('button.btn', { type: 'button', onclick: () => window.print() }, 'Print this page'))),
      h('section.card.stack', h('h2', 'Reset'), h('p', 'Start again from day 1. You will be asked to type RESET, offered a backup first, and can undo once.'), h('button.btn.btn-danger', { type: 'button', onclick: resetFlow }, 'Reset progress…')),
      h('section.card.stack-s', h('h2', 'About'), h('p', `${C().meta.title}, version ${C().meta.version}, built ${fmtShort(C().meta.builtAt.slice(0, 10))}. Facts checked on ${U.fmtDate(C().meta.factsDate)}. Storage key ${C().meta.storageKey}.`), h('p', h('a', { href: '#/settings/versions' }, 'Versions & sources'))));
  }

  // ------------------------------------------------------------------ Versions & sources
  const RECORDING = [
    ['KWOK (this course\'s default for control-plane behaviour)', 'A real Kubernetes 1.38.0 control plane: kube-apiserver, etcd 3.6, kube-controller-manager and kube-scheduler. Nodes are simulated by KWOK 0.8.0, so Pods become Running without containers. Everything the API server, scheduler and controllers decide is real.'],
    ['Linux tools', 'kubectl 1.38, Helm 4.3.3, Kustomize 5.8.3, kubeconform, hadolint, crane, Syft, cosign and other pinned tools, run on Linux.'],
    ['kind (CI)', 'kind 0.33 with Kubernetes 1.37.0 (three nodes, kube-proxy in nftables mode, kindnet) on a GitHub Actions Ubuntu 24.04 runner: real containers, probes, logs, DNS and NetworkPolicy.'],
    ['Docker (CI)', 'Docker Engine 29.10 with the containerd image store, buildx and Compose 5.8 on Ubuntu 24.04.'],
    ['Ubuntu host (CI)', 'A root shell on Ubuntu 24.04 with cgroup v2, for namespaces, cgroups and overlayfs.'],
    ['kubeadm (CI)', 'A fresh single-node kubeadm cluster on Kubernetes 1.37.4 with containerd 2.x and Calico, created before each example.'],
    ['Illustrative (not run)', 'Used only where nothing can run the commands (for example Windows-only steps or cloud consoles). Always labelled.'],
  ];
  function versionsPage() {
    const v = C().versions || { items: [] };
    return h('div.page.page-wide.versions',
      ui().pageHeader({ back: { href: '#/settings', label: 'Settings' }, title: 'Versions & sources', lead: `Every version, date and price in the course was checked against these sources on ${U.fmtDate(v.checkedOn || C().meta.factsDate)}.` }),
      h('section.stack-s', h('h2', 'How the outputs were recorded'), h('dl.rec-list', RECORDING.flatMap(([t, d]) => [h('dt', t), h('dd', d)]))),
      h('section.stack-s', h('h2', 'Versions and facts'),
        h('div.table-wrap', { tabindex: '0', role: 'region', 'aria-label': 'Versions and facts' },
          h('table.versions-table', h('thead', h('tr', ['Item', 'Value', 'Notes', 'Sources (date checked)'].map((x) => h('th', { scope: 'col' }, x)))),
            h('tbody', (v.items || []).map((it) => h('tr', h('th', { scope: 'row' }, it.name), h('td', it.value), h('td.small', it.note || ''),
              h('td.small', h('ul.src-list', (it.sources || []).map((s) => h('li', h('a.ext', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title), ` (${s.checked})`)))))))))));
  }

  App.route('/plan', planPage, { title: 'Plan', tab: 'more' });
  App.route('/progress', progressPage, { title: 'Progress', tab: 'progress' });
  App.route('/notes', notesPage, { title: 'Notes', tab: 'more' });
  App.route('/settings', settingsPage, { title: 'Settings', tab: 'more' });
  App.route('/settings/versions', versionsPage, { title: 'Versions & sources', tab: 'more' });
  App.screens = Object.assign(App.screens || {}, { icsText, notesMarkdown, exportIcs, exportNotes });
})();

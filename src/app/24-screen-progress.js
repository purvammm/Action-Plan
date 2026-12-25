/* #/progress — overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours
   logged, a 12-week activity heatmap, the weakest areas with links, and readiness by level from mock rubric
   scores when there are any. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);

  function heatmap() {
    const days = SD.progress.heatmap(84);
    const first = U.weekStart(days[0].date);
    const cols = [];
    for (let w = 0; w < 13; w++) cols.push(U.addDays(first, w * 7));
    const byDate = new Map(days.map((d) => [d.date, d]));
    const today = U.todayISO();
    const active = days.filter((d) => d.level > 0).length;
    const minutes = U.sum(days, (d) => d.minutes);
    const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const LV = ['no activity', 'under 15 minutes', '15 to 29 minutes', '30 to 59 minutes', '60 minutes or more'];
    // A month label goes on the first week column of each month, at least two columns after the previous label.
    const monthOf = (d) => U.fmtShort(U.addDays(d, 6)).split(' ')[2];
    let lastAt = -9;
    const monthLabels = cols.map((c, i) => {
      const m = monthOf(c);
      if ((i && m === monthOf(cols[i - 1])) || i - lastAt < 3) return '';
      lastAt = i;
      return m;
    });
    const best = days.reduce((m, d) => (d.minutes > m.minutes ? d : m), { minutes: 0, date: null });
    const st = SD.plan.streak();
    const side = html`<dl class="heat-side">
      <div><dt>Active days</dt><dd><span class="nums">${active}</span> of 84</dd></div>
      <div><dt>Logged</dt><dd>${U.fmtMinutes(minutes)}</dd></div>
      <div><dt>Average on an active day</dt><dd>${active ? U.fmtMinutes(minutes / active) : '–'}</dd></div>
      <div><dt>Most in one day</dt><dd>${best.date ? `${U.fmtMinutes(best.minutes)}, ${U.fmtShort(best.date)}` : '–'}</dd></div>
      <div><dt>Best streak</dt><dd>${U.plural(st.best, 'day')}</dd></div></dl>`;
    return html`<div class="heat-layout"><div class="heat-main">
      <div class="heat-wrap" tabindex="0" role="region" aria-label="Activity heatmap, last 12 weeks">
      <table class="heat-grid"><caption class="visually-hidden">Minutes logged per day over the last 12 weeks</caption>
        <thead><tr><td></td>${monthLabels.map((m) => html`<th scope="col" class="heat-month"><span class="heat-month-label" aria-hidden="true">${m}</span></th>`)}</tr></thead>
        <tbody>${WD.map((wd, r) => html`<tr><th scope="row" class="heat-wd"><span aria-hidden="true">${r % 2 === 0 ? wd : ''}</span><span class="visually-hidden">${wd}</span></th>${cols.map((c) => {
          const date = U.addDays(c, r);
          const d = byDate.get(date);
          if (!d || date > today) return html`<td class="heat-td"><span class="heat-cell heat-none" aria-hidden="true"></span></td>`;
          const label = `${U.fmtShort(date)}: ${d.minutes ? U.fmtMinutes(d.minutes) : 'no activity'}${d.sessions ? `, ${U.plural(d.sessions, 'session')} finished` : ''}`;
          return html`<td class="heat-td"><span class="heat-cell heat-${d.level}${date === today ? ' is-today' : ''}" title="${label}"><span class="visually-hidden">${label} (${LV[d.level]})</span></span></td>`;
        })}</tr>`)}</tbody></table></div>
      <div class="heat-foot">${SD.ui.heatmapScale()}</div></div>${side}</div>`;
  }

  function modulesTable() {
    const rows = SD.C.modules.map((m) => SD.progress.module(m.id)).filter(Boolean);
    if (!rows.length) return SD.ui.empty({ title: 'No modules in this build', compact: true });
    return html`<div class="table-wrap" tabindex="0" role="region" aria-label="Progress by module"><table class="mod-table">
      <thead><tr><th scope="col">Module</th><th scope="col">Sessions</th><th scope="col" class="num">Lessons</th><th scope="col" class="num">Quiz accuracy</th><th scope="col" class="num">Retention</th><th scope="col" class="num">Mastery</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td><a href="#/learn/${r.id}" class="mod-link"><span class="mod-num">${r.num}</span>${r.short || r.title}</a></td>
        <td><div class="progress-row">${SD.ui.progressBar(r.total ? (r.done / r.total) * 100 : 0, { label: `Module ${r.num} sessions`, size: 'sm' })}<span class="progress-value">${r.done}/${r.total}</span></div></td>
        <td class="num">${r.lessonsDone}/${r.lessonsTotal}</td><td class="num">${pct(r.quiz.acc)}</td><td class="num">${r.retention.rate == null ? '–' : pct(r.retention.rate)}</td>
        <td class="num">${r.mastery == null ? html`<span class="muted">–</span>` : SD.ui.badge(pct(r.mastery), r.mastery >= 0.8 ? 'ok' : r.mastery >= 0.6 ? 'neutral' : 'warn')}</td></tr>`)}</tbody></table></div>
      <p class="field-hint">Mastery is the mean of quiz accuracy (latest attempt of each quiz) and flashcard retention (Good or Easy on cards in box 2 or higher, last 30 days).</p>`;
  }

  function weakest() {
    const list = SD.progress.weakest(3);
    if (!list.length) return SD.ui.empty({ title: 'No weak spots yet', body: 'Quizzes and flashcard reviews show where to spend extra time. Take a module quiz to start.', compact: true });
    return html`<ul class="weak-list" role="list">${list.map((w) => html`<li class="weak-row"><div class="weak-main"><p class="weak-title">Module ${w.num}: ${w.title}</p>
      <p class="muted small">Mastery ${pct(w.mastery)} · quiz ${pct(w.quiz.acc)} · retention ${w.retention.rate == null ? '–' : pct(w.retention.rate)}</p></div>
      <div class="btn-row">${w.links.map((l, i) => SD.ui.button({ label: l.label, href: l.href, kind: i ? 'ghost' : 'secondary', size: 'sm' }))}</div></li>`)}</ul>`;
  }

  function readiness() {
    const r = SD.progress.readiness();
    if (!r.mocks) return SD.ui.empty({ title: 'No mock rounds yet', body: 'Readiness comes from the rubric scores of timed mock rounds: a mean of 3 or more with no 1 suggests a hire at that level.', action: SD.ui.button({ label: 'Run a mock round', href: '#/interview/mock', kind: 'secondary' }), compact: true });
    return html`<ul class="ready-list" role="list">${r.levels.map((l) => html`<li class="ready-row"><div><p class="ready-level">${l.level}</p><p class="muted small">${U.plural(l.count, 'round')} · latest mean ${U.fmtNum(l.mean, 1)}, lowest ${l.min} · last three ${U.fmtNum(l.recent, 1)}</p></div>
      ${SD.ui.badge(l.hire ? 'Hire signal' : 'Not yet', l.hire ? 'ok' : 'warn', { icon: l.hire ? 'check' : 'alert' })}</li>`)}</ul>
      <p class="field-hint">Self-scored with the interview rubric (1 to 4 per dimension). A mean of 3 or more with no 1 suggests a hire at that level.</p>`;
  }

  function render(rootEl) {
    const o = SD.progress.overall();
    const st = SD.plan.streak();
    const ph = SD.plan.phases();
    const total = SD.C.sessions.length || 1;
    let acc = 0;
    const marks = ph.map((p) => { acc += p.total; return { at: acc / total, label: `Phase ${p.num}`, done: p.complete }; });
    const nothing = !o.sessionsDone && !o.minutes && !Object.keys(SD.store.data.quizzes).length;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: 'Progress', title: 'Your progress', lead: 'Completion, mastery and time, drawn like a plan: solid lines are done, dashed lines are still to come.', testid: 'progress-head' })}
      ${nothing ? html`<div class="card progress-empty">${SD.ui.empty({ cls: 'empty-row', title: 'Your plan is drawn; the first line appears after your first session', body: 'Finish a session, take a quiz or review flashcards, and this page fills in.', action: SD.ui.button({ label: 'Go to Today', href: '#/today', kind: 'primary' }) })}</div>` : ''}
      <section class="card overview-card" aria-labelledby="ov-title"><h2 class="visually-hidden" id="ov-title">Overview</h2>
        <div class="overview">${SD.ui.ring(o.pct, { size: 132, label: 'Course complete', sub: 'complete' })}
          <div class="overview-main"><p class="overview-line"><strong>${o.sessionsDone}</strong> of ${o.sessionsTotal} sessions done${o.sessionsDone !== o.sessionsFinished ? ` (${o.sessionsDone - o.sessionsFinished} skipped)` : ''}</p>${SD.ui.blueprint({ done: o.sessionsDone, total, label: 'Sessions done', marks })}</div></div>
        <div class="stats">
          ${SD.ui.statTile({ label: 'Lessons done', value: `${o.lessonsDone} / ${o.lessonsTotal}`, icon: 'learn' })}
          ${SD.ui.statTile({ label: 'Hours logged', value: U.fmtNum(o.minutes / 60, 1), sub: o.minutes < 600 ? U.fmtMinutes(o.minutes) : `${U.plural(SD.plan.activeDays().size, 'active day')}`, icon: 'clock', testid: 'hours' })}
          ${SD.ui.statTile({ label: 'Streak', value: `${st.current} ${st.current === 1 ? 'day' : 'days'}`, sub: `Best ${U.plural(st.best, 'day')}`, icon: 'flame', tone: 'warn' })}
          ${SD.ui.statTile({ label: 'Quiz accuracy', value: pct(o.quiz.acc), sub: o.quiz.quizzes ? `${U.plural(o.quiz.quizzes, 'quiz', 'quizzes')}, latest attempts` : 'No quizzes yet', icon: 'practice', tone: 'blue' })}
          ${SD.ui.statTile({ label: 'Card retention', value: o.retention.rate == null ? '–' : pct(o.retention.rate), sub: o.cards.total ? `${U.plural(o.cards.total, 'card')}, ${o.cards.due} due` : 'No cards yet', icon: 'cards', tone: 'ok', href: '#/practice/cards' })}
        </div></section>
      <section class="card" aria-labelledby="heat-title"><div class="card-head"><h2 class="card-title" id="heat-title">${icon('calendar', { size: 20 })}Activity, last 12 weeks</h2></div>${heatmap()}</section>
      <section class="card" aria-labelledby="mods-title"><div class="card-head"><h2 class="card-title" id="mods-title">${icon('layers', { size: 20 })}By module</h2></div>${modulesTable()}</section>
      <div class="grid grid-2 progress-pair">
        <section class="card" aria-labelledby="weak-title"><h2 class="card-title" id="weak-title">${icon('alert', { size: 20 })}Weakest areas</h2><div class="card-body-gap">${weakest()}</div></section>
        <section class="card" aria-labelledby="ready-title"><h2 class="card-title" id="ready-title">${icon('interview', { size: 20 })}Readiness by level</h2><div class="card-body-gap">${readiness()}</div></section>
      </div>`);
    return null;
  }

  SD.router.register('progress', render, { title: 'Progress', nav: 'progress' });
  SD.screens.progress = render;
})(typeof window !== 'undefined' ? window : globalThis);

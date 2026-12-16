/* Progress: dashboard, charts from saved data, reviews with rule-based insights, and the outcomes log. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;
  const N = D.meta.programDays;

  function stat(v, l) { return h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'l' }, l)); }

  function dashboard() {
    const t = P.today();
    const cur = P.currentDay();
    const d = P.day(cur);
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Progress', 'Practice consistency and real-world outcomes are tracked separately. Every number below comes from what you have recorded.'));
    const week = P.weekRanges().find(([a, b]) => cur >= a && cur <= b) || [1, 7];
    const ws = P.rangeStats(week[0], week[1]);
    const all = P.rangeStats(1, N);
    const c = P.completion(cur);
    const practisedDays = []; for (let n = 1; n <= P.elapsedDays(); n++) if (P.practised(n)) practisedDays.push(n);
    out.append(h('section', { class: 'card' },
      h('div', { class: 'eyebrow' }, U.fmtLong(U.todayKey())),
      h('h2', { style: { margin: '0 0 4px' } }, t.day >= 1 && t.day <= N ? 'Day ' + t.day + ' of ' + N + ' · ' + d.theme : t.day === 0 ? 'Starts ' + U.fmtDate(P.dateOf(1)) : 'Programme complete'),
      h('p', { class: 'small muted' }, 'Phase ' + P.phaseOf(cur).id + ': ' + P.phaseOf(cur).name + ' · Mode: ' + D.modes[P.modeOf(cur)].name),
      h('div', { class: 'stats' },
        stat(Math.round(c.pct * 100) + '%', 'Today\u2019s practice'),
        stat(Math.round(ws.completion * 100) + '%', 'This week (days ' + week[0] + '–' + week[1] + ')'),
        stat(practisedDays.length + '/' + N, 'Days practised'),
        stat(Math.round(Math.min(P.elapsedDays(), N) / N * 100) + '%', 'Programme elapsed'),
        stat(Math.round(all.med), 'Meditation minutes'),
        stat(P.elapsedDays() ? Math.round(all.journal / P.elapsedDays() * 100) + '%' : '–', 'Journaling consistency'),
        stat(String(all.actions), 'Meaningful actions done'),
        st().settings.streak ? stat(String(P.streak()), 'Consistency chain (never miss twice)') : stat(String(all.rest), 'Rest days'))));
    if (t.day >= 1 && t.day <= N) out.append(h('section', { class: 'card soft' }, h('h3', null, 'Today\u2019s recommended practices'), h('ul', { class: 'small' }, P.items(cur).filter((i) => i.counted).map((i) => h('li', null, i.title + (i.realWorld ? ' (real-world)' : ' · ' + i.minutes + ' min')))), UI.linkBtn('Go to Today', '#/today', 'small')));
    out.append(h('section', { class: 'card' }, h('h3', null, '60-day calendar'), V.heatmap(), h('div', { style: { marginTop: '10px' } }, V.legend())));

    out.append(h('section', { class: 'card' }, h('h3', null, 'Emotional trend'), h('p', { class: 'small muted' }, 'Your morning and evening mood ratings (1–10).'),
      UI.lineChart([{ name: 'Morning mood', points: P.series('am', 'mood') }, { name: 'Evening mood', points: P.series('pm', 'mood') }], { label: 'Mood by programme day', empty: 'No mood ratings yet. Use the check-ins on the Today page.' })));
    out.append(h('section', { class: 'card' }, h('h3', null, 'Confidence and energy'), h('p', { class: 'small muted' }, 'Evening confidence and morning energy (1–10).'),
      UI.lineChart([{ name: 'Confidence', points: P.series('pm', 'confidence') }, { name: 'Energy', points: P.series('am', 'energy') }], { label: 'Confidence and energy by day', empty: 'No confidence ratings yet. Rate it in the evening check-in.' })));
    const weeks = P.weekRanges().map(([a, b], i) => ({ label: 'W' + (i + 1), v: Math.round(P.rangeStats(a, b).completion * 100) }));
    out.append(h('section', { class: 'card' }, h('h3', null, 'Weekly practice completion'), UI.barChart(weeks.filter((w, i) => P.weekRanges()[i][0] <= Math.max(1, P.elapsedDays())), { max: 100, fmt: (v) => Math.round(v) + '%', label: 'Weekly completion percentage', empty: 'No completed practices yet.' })));
    const medWeeks = P.weekRanges().map(([a, b], i) => ({ label: 'W' + (i + 1), v: Math.round(P.rangeStats(a, b).med), alt: true }));
    out.append(h('section', { class: 'card' }, h('h3', null, 'Meditation minutes per week'), UI.barChart(medWeeks.filter((w, i) => P.weekRanges()[i][0] <= Math.max(1, P.elapsedDays())), { label: 'Meditation minutes per week', empty: 'No meditation logged yet.' })));
    const sr = P.slotRates(1, N);
    out.append(h('section', { class: 'card' }, h('h3', null, 'Completion by time of day'), h('div', { class: 'stack-sm' }, D.slots.map((s) => h('div', null, h('div', { class: 'row between small' }, h('span', null, s.name), h('span', null, sr[s.id].rate === null ? '–' : U.pct(sr[s.id].rate))), h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill', style: { width: ((sr[s.id].rate || 0) * 100) + '%' } })))))));

    const ins = P.insights(Math.max(1, P.elapsedDays() - 6), Math.max(1, P.elapsedDays()));
    out.append(h('section', { class: 'card tint' }, h('h3', null, 'Insights from the last 7 days'), h('p', { class: 'small muted' }, 'Simple, transparent rules applied to your data. No AI is involved.'),
      ins.length ? h('div', { class: 'stack-sm' }, ins.map(insightEl)) : h('p', { class: 'small', style: { margin: 0 } }, 'Not enough data yet, or nothing notable. Keep practising and check back after a few days.')));

    const done = D.reviewDays.filter((n) => st().reviews[n] && st().reviews[n].completedAt);
    out.append(h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, 'Weekly reflection summaries'), UI.linkBtn('All reviews', '#/progress/reviews', 'small')),
      done.length ? h('div', { class: 'list', style: { marginTop: '10px' } }, done.map((n) => { const r = st().reviews[n]; return h('a', { class: 'list-item', href: '#/progress/review/' + n }, UI.icon('star'), h('span', { class: 'grow' }, h('b', null, 'Day ' + n + ' review'), h('span', { class: 'small muted', style: { display: 'block' } }, D.reviewRatings.filter((x) => r.ratings && r.ratings[x.id]).map((x) => x.label + ' ' + r.ratings[x.id]).join(' · ') || 'Ratings not set'), r.texts && r.texts.adjust ? h('span', { class: 'small', style: { display: 'block' } }, 'Adjustment: ' + r.texts.adjust) : null)); })) : h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, 'Reviews happen on days ' + D.reviewDays.join(', ') + '.')));
    out.append(h('section', { class: 'card soft' }, h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, 'Real-world outcomes'), UI.linkBtn('Open outcomes', '#/progress/outcomes', 'small')), h('p', { class: 'small', style: { margin: '8px 0 0' } }, st().outcomes.length ? U.plural(st().outcomes.length, 'outcome') + ' logged. Latest: ' + st().outcomes[st().outcomes.length - 1].text : 'Nothing logged yet. Outcomes are separate from practice; log them once a week in your Reality Review.')));
    out.append(assessmentHistory());
    out.append(h('p', { class: 'small muted' }, 'This app never estimates “manifestation probability” or a vibration score. Those numbers would be fiction.'));
    return out;
  }
  function insightEl(x) { return h('div', { class: 'card flat' + (x.level === 'care' ? ' danger' : '') }, h('h4', { style: { margin: '0 0 4px' } }, x.title), h('p', { class: 'small muted', style: { margin: '0 0 4px' } }, 'Because: ' + x.because), h('p', { class: 'small', style: { margin: 0 } }, h('b', null, 'Try: '), x.suggest)); }

  function assessmentHistory() {
    const as = st().assessments;
    const card = h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, 'Self-assessment history'), UI.linkBtn('Take it', '#/library/assessment', 'small')));
    if (!as.length) { card.append(h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, 'Take it on Day 1, Day 30 and Day 60 to compare.')); return card; }
    const first = as[0], last = as[as.length - 1];
    const rows = D.assessment.map((q) => ({ q, a: first.answers[q.id], b: last.answers[q.id] })).filter((r) => typeof r.a === 'number' || typeof r.b === 'number');
    card.append(h('p', { class: 'small muted' }, U.plural(as.length, 'assessment') + '. First ' + U.fmtDate(first.date) + (as.length > 1 ? ', latest ' + U.fmtDate(last.date) : '') + '. Scores 0–4; lower means the challenge feels smaller.'));
    const thead = h('thead', null, h('tr', null, h('th', null, 'Challenge'), h('th', null, 'First'), h('th', null, 'Latest')));
    const tbody = h('tbody', null, rows.map((r) => h('tr', null,
      h('td', null, (D.struggles.find((s) => s.id === r.q.id) || {}).title),
      h('td', null, r.a ?? '–'),
      h('td', null, r.b ?? '–'))));
    card.append(h('div', { class: 'table-wrap' }, h('table', null, thead, tbody)));
    return card;
  }

  function reviewsList() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Progress', '#/progress', 'small ghost', 'back')));
    out.append(UI.pageHead('Reviews', 'Ten review days: ' + D.reviewDays.join(', ') + '. Each shows your data for the period and transparent suggestions.'));
    out.append(h('div', { class: 'list' }, D.reviewDays.map((n) => { const r = st().reviews[n]; return h('a', { class: 'list-item', href: '#/progress/review/' + n }, UI.icon('star'), h('span', { class: 'grow' }, h('b', null, 'Day ' + n + (n === 30 ? ' · 30-day review' : n === 60 ? ' · Day 60 assessment' : ' · Weekly review')), h('span', { class: 'small muted', style: { display: 'block' } }, U.fmtDate(P.dateOf(n)) + ' · ' + (r && r.completedAt ? 'Completed' : P.isFuture(n) ? 'Upcoming' : 'Not completed yet')))); })));
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'Practice audit (Day 51)'), h('p', { class: 'small', style: { margin: 0 } }, 'Use any review form\u2019s practice ratings as your audit. Your latest ratings feed the suggestions on Days 51–60.')));
    return out;
  }

  function reviewForm(n) {
    n = U.clamp(n, 1, N);
    const prev = P.prevReview(n);
    const from = prev + 1;
    const r = st().reviews[n] || {};
    const save = (fn) => S.update((s) => { const x = s.reviews[n] || (s.reviews[n] = { ratings: {}, practices: {}, texts: {}, ext: {} }); x.ratings = x.ratings || {}; x.practices = x.practices || {}; x.texts = x.texts || {}; x.ext = x.ext || {}; fn(x); });
    const rs = P.rangeStats(from, n);
    const prevStats = prev ? P.rangeStats(P.prevReview(prev) + 1, prev) : null;
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Reviews', '#/progress/reviews', 'small ghost', 'back')));
    out.append(UI.pageHead(n === 30 ? '30-day review' : n === 60 ? 'Day 60 assessment' : 'Day ' + n + ' review', 'Days ' + from + '–' + n + '. About 10 minutes. Honest answers help the suggestions.'));
    const delta = (a, b) => (a === null || b === null || a === undefined || b === undefined ? '' : ' (' + (a - b >= 0 ? '+' : '') + U.round1(a - b) + ' vs previous)');
    out.append(h('section', { class: 'card' }, h('h3', null, 'Your data for this period'), h('div', { class: 'stats' },
      stat(rs.practised + '/' + rs.days, 'Days practised'), stat(Math.round(rs.completion * 100) + '%', 'Average completion'), stat(String(rs.actions), 'Meaningful actions'), stat(Math.round(rs.med) + ' min', 'Meditation'),
      stat(String(rs.journal), 'Days journaled'), stat(String(rs.rest), 'Rest days'), stat(rs.moodAM === null ? '–' : String(U.round1(rs.moodAM)), 'Avg morning mood' + delta(rs.moodAM, prevStats && prevStats.moodAM)), stat(rs.confidence === null ? '–' : String(U.round1(rs.confidence)), 'Avg confidence' + delta(rs.confidence, prevStats && prevStats.confidence)))));
    if (n === 30 || n === 60) {
      const as = st().assessments;
      out.append(h('section', { class: 'card soft' }, h('h3', null, 'Self-assessment comparison'), as.length >= 2 ? h('p', { class: 'small', style: { margin: 0 } }, 'You have ' + as.length + ' assessments. The comparison table is on the Progress page.') : h('p', { class: 'small', style: { margin: 0 } }, 'Retake the self-assessment so the app can compare it with your first one.'), h('div', { class: 'btn-row' }, UI.linkBtn('Take the self-assessment', '#/library/assessment', 'small primary'), UI.linkBtn('Re-rate life areas', '#/desires/prioritise', 'small'))));
    }
    out.append(h('section', { class: 'card' }, h('h3', null, 'Ratings (1–10)'), D.reviewRatings.map((x) => h('div', { style: { marginBottom: '10px' } }, h('div', { class: 'field-label' }, x.label), UI.scale(1, 10, (r.ratings || {})[x.id] ?? null, (v) => save((y) => { y.ratings[x.id] = v; }), x.label, ['Low', 'High'])))));
    out.append(h('section', { class: 'card' }, h('h3', null, 'How did each practice feel?'), h('p', { class: 'small muted' }, 'Rating a practice “stressful” makes the app suggest a gentler alternative.'),
      D.ratedPractices.map((p) => h('div', { style: { marginBottom: '10px' } }, h('div', { class: 'field-label' }, p.label), UI.chips([{ value: 'helpful', label: 'Helpful' }, { value: 'neutral', label: 'Neutral' }, { value: 'stressful', label: 'Stressful' }, { value: 'unused', label: 'Didn\u2019t use' }], (r.practices || {})[p.id], (v) => save((y) => { y.practices[p.id] = v; }), p.label)))));
    out.append(h('section', { class: 'card' }, h('h3', null, 'Reflection'), D.reviewTexts.map((x) => UI.field(x.label, UI.textarea((r.texts || {})[x.id] || '', (v) => save((y) => { y.texts[x.id] = v; }), { rows: 2 })))));
    if (n === 30 || n === 60) out.append(h('section', { class: 'card tint' }, h('h3', null, n === 30 ? 'Thirty days in' : 'Sixty days complete'), D.reviewExtended.map((x) => UI.field(x.label, UI.textarea((r.ext || {})[x.id] || '', (v) => save((y) => { y.ext[x.id] = v; }), { rows: 2 })))));
    if (n === 60) out.append(h('section', { class: 'card soft' }, h('h3', null, 'Your maintenance programme'), h('p', { class: 'small' }, 'Write the daily core, weekly review and monthly reset you designed on Day 58. It will appear on the Today page after Day 60.'), UI.field('My long-term routine', UI.textarea(st().profile.maintenance || '', (v) => S.update((s) => { s.profile.maintenance = v; }), { rows: 5, placeholder: 'Daily: … Weekly: … Monthly: …' }))));
    const insWrap = h('div');
    const drawIns = () => { const ins = P.insights(from, n); U.replace(insWrap, ins.length ? h('div', { class: 'stack-sm' }, ins.map(insightEl)) : h('p', { class: 'small', style: { margin: 0 } }, 'No rule was triggered for this period. That usually means things are steady.')); };
    drawIns();
    out.append(h('section', { class: 'card tint' }, h('h3', null, 'Suggestions'), h('p', { class: 'small muted' }, 'Rule-based, from the data above and your ratings. No AI.'), insWrap, h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: drawIns }, 'Refresh suggestions'))));
    out.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => { save((y) => { y.completedAt = new Date().toISOString(); }); UI.toast('Review saved.'); location.hash = '#/progress'; } }, UI.icon('check'), r.completedAt ? 'Update review' : 'Complete review'), h('button', { class: 'btn', onclick: () => AOB.app.print() }, UI.icon('print'), 'Print')));
    return out;
  }

  const KINDS = [{ value: 'result', label: 'Result' }, { value: 'milestone', label: 'Milestone' }, { value: 'opportunity', label: 'Opportunity' }, { value: 'setback', label: 'Setback' }];
  function outcomes() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Progress', '#/progress', 'small ghost', 'back')));
    out.append(UI.pageHead('Real-world outcomes', 'Your weekly Reality Review. Log what actually happened in the world: applications, replies, interviews, savings, workouts, conversations. Setbacks count too.'));
    const draft = { kind: 'result', text: '', desireId: (P.primary() || {}).id || '', date: U.todayKey() };
    const ta = h('textarea', { rows: 2, placeholder: 'e.g. Recruiter replied and scheduled a first-round call for Thursday.' }); ta.addEventListener('input', () => { draft.text = ta.value; });
    const sel = h('select', { 'aria-label': 'Related desire' }, h('option', { value: '' }, 'General'), st().desires.filter((d) => d.status !== 'archived').map((d) => h('option', { value: d.id, selected: d.id === draft.desireId }, d.title || 'Untitled desire')));
    sel.addEventListener('change', () => { draft.desireId = sel.value; });
    const dateInp = h('input', { type: 'date', value: draft.date, 'aria-label': 'Date' }); dateInp.addEventListener('change', () => { draft.date = dateInp.value || U.todayKey(); });
    out.append(h('section', { class: 'card' }, h('h3', null, 'Log an outcome'),
      h('div', { class: 'field-label' }, 'Type'), UI.chips(KINDS, draft.kind, (v) => { draft.kind = v; }, 'Outcome type'),
      h('div', { style: { height: '10px' } }), UI.field('What happened?', ta), h('div', { class: 'grid two' }, UI.field('Related to', sel), UI.field('Date', dateInp)),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => { if (!draft.text.trim()) { UI.toast('Describe what happened first.'); return; } S.update((s) => { s.outcomes.push({ id: U.uid(), kind: draft.kind, text: draft.text.trim(), desireId: draft.desireId || null, date: U.isKey(draft.date) ? draft.date : U.todayKey(), createdAt: new Date().toISOString() }); }); UI.toast('Outcome logged.'); AOB.app.render(); } }, UI.icon('plus'), 'Log outcome'))));
    const list = st().outcomes.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    out.append(list.length ? h('div', { class: 'list' }, list.map((o) => { const d = st().desires.find((x) => x.id === o.desireId); return h('div', { class: 'list-item' }, UI.icon(o.kind === 'setback' ? 'leaf' : o.kind === 'opportunity' ? 'sparkle' : 'target'), h('span', { class: 'grow' }, h('span', { class: 'small muted', style: { display: 'block' } }, (KINDS.find((k) => k.value === o.kind) || {}).label + ' · ' + U.fmtDate(o.date) + (d ? ' · ' + (d.title || 'desire') : '')), h('span', null, o.text)), h('button', { class: 'btn small ghost', 'aria-label': 'Delete outcome', onclick: async () => { if (await UI.confirm('Delete this outcome?', o.text, 'Delete', { danger: true })) { S.update((s) => { s.outcomes = s.outcomes.filter((x) => x.id !== o.id); }); AOB.app.render(); } } }, UI.icon('trash'))); })) : UI.empty('No outcomes yet. Outcomes often lag behind practice. That is normal.'));
    return out;
  }

  V.progress = function (params) {
    if (params[0] === 'reviews') return reviewsList();
    if (params[0] === 'review' && params[1]) return reviewForm(parseInt(params[1], 10));
    if (params[0] === 'outcomes') return outcomes();
    return dashboard();
  };
})();

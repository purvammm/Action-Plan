/* Knowledge Library: questions, conflicting teachings, "Why am I struggling?", self-assessment, teachers and search. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;

  const TABS = [['', 'Questions'], ['conflicts', 'Conflicting teachings'], ['struggling', 'Why am I struggling?'], ['assessment', 'Self-assessment'], ['teachers', 'Teachers & traditions'], ['courses', 'Courses & platforms']];
  function tabs(active) { return h('nav', { class: 'chips no-print', 'aria-label': 'Library sections' }, TABS.map(([id, l]) => h('a', { class: 'chip', href: '#/library' + (id ? '/' + id : ''), 'aria-current': active === id ? 'page' : null, 'aria-pressed': String(active === id), style: { textDecoration: 'none' } }, l))); }

  /* ----- Global search index ----- */
  function index() {
    const items = [];
    D.faq.forEach((x) => items.push({ type: 'Question', title: x.q, text: x.a, href: '#/library/faq/' + x.id }));
    D.conflicts.forEach((x) => items.push({ type: 'Conflicting teaching', title: x.title, text: [x.a, x.b, x.evaluation, x.recommend].join(' '), href: '#/library/conflicts' }));
    D.struggles.forEach((x) => items.push({ type: 'Struggle', title: x.title, text: [x.means, x.respond, x.exercise].join(' '), href: '#/library/struggling#s-' + x.id }));
    D.help.forEach((x) => items.push({ type: 'Help Me Now', title: x.title, text: [x.happening, x.reassurance].join(' '), href: '#/help/' + x.id }));
    D.techniques.forEach((x) => items.push({ type: 'Technique', title: x.name, text: [x.what, x.origin, x.support].join(' '), href: '#/practices/t/' + x.id }));
    Object.entries(D.practices).forEach(([id, x]) => items.push({ type: 'Practice', title: x.name, text: [x.what, x.why].join(' '), href: '#/practices' }));
    D.meditations.forEach((x) => items.push({ type: 'Meditation', title: x.title, text: x.bestFor, href: '#/meditation/' + x.id }));
    D.teachers.forEach((x) => items.push({ type: 'Teacher', title: x.name, text: [x.ideas, x.exercises].join(' '), href: '#/library/teachers' }));
    D.sources.forEach((x) => items.push({ type: 'Source', title: x.title, text: [x.author, x.contribution].join(' '), href: '#/sources/' + x.id }));
    D.days.forEach((x) => items.push({ type: 'Day ' + x.day, title: x.theme, text: [x.objective, x.lesson, x.feature.title].join(' '), href: '#/day/' + x.day }));
    return items;
  }
  let IDX = null;
  function searchView(q) {
    IDX = IDX || index();
    const words = U.norm(q).split(/\s+/).filter((w) => w.length > 1);
    const res = IDX.map((it) => ({ it, s: U.score(it.title, words) * 3 + U.score(it.text, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40);
    return h('div', { class: 'list', 'aria-live': 'polite' }, res.length ? res.map(({ it }) => h('a', { class: 'list-item', href: it.href }, UI.icon('search'), h('span', { class: 'grow' }, h('span', { class: 'small muted', style: { display: 'block' } }, it.type), h('b', null, U.highlight(it.title, words))))) : UI.empty('No results for “' + q + '”.'));
  }

  function questions(params) {
    const out = h('div', { class: 'stack' });
    const search = h('input', { type: 'search', placeholder: 'Search the whole library (questions, techniques, days, sources…)', 'aria-label': 'Search the library' });
    const results = h('div');
    const q0 = (AOB.app.route().query || {}).q || '';
    search.value = q0;
    const run = () => { const q = search.value.trim(); U.replace(results, q.length > 1 ? searchView(q) : faqList(params[1])); };
    search.addEventListener('input', U.debounce(run, 200));
    out.append(h('div', { class: 'search-box' }, UI.icon('search'), search));
    run();
    out.append(results);
    return out;
  }
  function faqList(openId) {
    return h('div', null, D.faq.map((x) => UI.disc(x.q, h('p', { style: { margin: 0 } }, P.t(x.a)), { id: 'faq-' + x.id, open: openId === x.id })));
  }

  function conflicts() {
    return h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Manifestation teachers often seem to contradict each other. Here are the main tensions, the evidence, and a practical position you can actually follow.'),
      D.conflicts.map((c) => UI.disc(c.title, h('div', { class: 'stack-sm' }, h('div', { class: 'grid two' }, h('div', { class: 'card soft flat' }, h('div', { class: 'eyebrow' }, 'One view'), h('p', { style: { margin: 0 } }, c.a)), h('div', { class: 'card soft flat' }, h('div', { class: 'eyebrow' }, 'Another view'), h('p', { style: { margin: 0 } }, c.b))),
        h('div', null, h('h4', null, 'Evaluation'), h('p', null, c.evaluation)), h('div', { class: 'card sage' }, h('div', { class: 'eyebrow' }, 'Recommended approach'), h('p', { style: { margin: 0 } }, c.recommend))), { id: 'cf-' + c.id })));
  }

  function struggling() {
    const out = h('div', { class: 'stack' });
    out.append(h('section', { class: 'card tint' }, h('h2', null, 'Why am I struggling with manifestation?'), h('p', { style: { margin: 0 } }, D.strugglesIntro), h('div', { class: 'btn-row' }, UI.linkBtn('Take the self-assessment', '#/library/assessment', 'small primary'))));
    for (const s of D.struggles) {
      const row = (t, v, cls) => h('div', { class: 'blk' + (cls ? ' ' + cls : '') }, h('h5', null, t), h('p', null, v));
      out.append(h('div', { id: 's-' + s.id }, UI.disc(s.title, h('div', null, h('div', { class: 'instr' },
        row('What it means', s.means), row('How it appears in everyday life', s.appears), row('How to recognise it', s.recognise), row('Example', s.example, 'example'),
        row('How to respond', s.respond), row('Corrective exercise', s.exercise, 'struggle'), row('For difficult days', s.short, 'mini'), row('When professional support might help', s.professional)),
        h('div', { class: 'item-tools' }, s.help ? UI.linkBtn('Help Me Now: ' + (D.help.find((x) => x.id === s.help) || {}).title, '#/help/' + s.help, 'small') : null, (s.practices || []).map((pid) => { const t = D.techniques.find((x) => x.id === pid); return t ? UI.linkBtn(t.name, '#/practices/t/' + t.id, 'small ghost') : null; }))), { id: 'st-' + s.id })));
    }
    out.append(h('p', { class: 'small muted' }, 'This section supports self-reflection and does not diagnose anything. If you are struggling a lot, speaking to a professional is a strong, sensible step.'));
    return out;
  }

  function assessment() {
    const out = h('div', { class: 'stack' });
    out.append(h('section', { class: 'card tint' }, h('h2', null, 'Self-assessment'), h('p', null, 'Rate how much each statement sounds like you right now. It takes about 4 minutes. Your results suggest which sections and practices to focus on.'), h('p', { class: 'small', style: { margin: 0 } }, 'This is a reflection tool, not a clinical test or diagnosis.')));
    const answers = {};
    const last = st().assessments[st().assessments.length - 1];
    const form = h('section', { class: 'card' });
    D.assessment.forEach((q, i) => {
      form.append(h('fieldset', { style: { border: 0, padding: 0, margin: '0 0 16px' } }, h('legend', { style: { fontWeight: 600, marginBottom: '6px' } }, (i + 1) + '. ' + q.q),
        UI.chips(D.assessmentScale.map((l, v) => ({ value: v, label: l })), undefined, (v) => { answers[q.id] = v; }, q.q)));
    });
    const resultWrap = h('div');
    form.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => {
      const count = Object.keys(answers).length;
      if (count < D.assessment.length) { UI.toast('Please answer all ' + D.assessment.length + ' statements (' + count + ' done).'); return; }
      const a = { id: U.uid(), date: U.todayKey(), day: P.today().day, answers: Object.assign({}, answers) };
      S.update((s) => s.assessments.push(a));
      UI.toast('Assessment saved.');
      U.replace(resultWrap, results(a));
      resultWrap.scrollIntoView({ block: 'start' });
    } }, 'See my results')));
    out.append(form, resultWrap);
    if (last) out.append(h('section', { class: 'card soft' }, h('h3', null, 'Your last result (' + U.fmtDate(last.date) + ')'), results(last, true)));
    if (st().assessments.length > 1) out.append(UI.linkBtn('Compare all results in Progress', '#/progress', 'small'));
    return out;
  }
  function results(a, compact) {
    const top = P.assessmentTop(a);
    const ext = a.answers.external >= 3;
    return h('div', { class: 'stack-sm' },
      top.length ? h('p', null, 'These sound most like you right now (highest first). Start with the first two or three.') : h('p', null, 'None of the statements scored high. Keep going with the routine and retake this on Day 30.'),
      h('div', { class: 'list' }, top.slice(0, compact ? 3 : 6).map((x) => h('a', { class: 'list-item', href: '#/library/struggling#s-' + x.id }, UI.icon('leaf'), h('span', { class: 'grow' }, h('b', null, x.s.title), h('span', { class: 'small muted', style: { display: 'block' } }, 'Score ' + x.v + '/4 · Try: ' + x.s.short))))),
      ext ? h('div', { class: 'card sage flat' }, h('p', { class: 'small', style: { margin: 0 } }, 'You noted real external constraints. They are not caused by your thoughts and not a test of faith. Focus on what you can influence, adapt routes and give things time.')) : null,
      h('p', { class: 'small muted', style: { margin: 0 } }, 'If several scores are high and you feel overwhelmed, please consider speaking with a counsellor. See Help Me Now for contacts.'));
  }

  function teachers() {
    return h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'What each tradition teaches, its practical exercises, how it compares with the others and its limitations. Access notes say how each source was consulted.'),
      D.teachers.map((t) => UI.disc(t.name, h('div', { class: 'instr' },
        h('div', { class: 'blk' }, h('h5', null, 'Key works'), h('p', null, t.works)), h('div', { class: 'blk' }, h('h5', null, 'Main ideas'), h('p', null, t.ideas)),
        h('div', { class: 'blk' }, h('h5', null, 'Practical exercises'), h('p', null, t.exercises)), h('div', { class: 'blk' }, h('h5', null, 'Similarities'), h('p', null, t.similar)),
        h('div', { class: 'blk' }, h('h5', null, 'Differences'), h('p', null, t.differ)), h('div', { class: 'blk struggle' }, h('h5', null, 'Limitations'), h('p', null, t.limits)),
        h('div', { class: 'blk' }, h('h5', null, 'How it was consulted'), h('p', { class: 'small' }, t.access))), { id: 'tc-' + t.id })));
  }
  function courses() {
    return h('div', { class: 'stack' }, D.coursesNote.map((c) => h('section', { class: 'card' }, h('h3', null, c.title), h('p', { style: { margin: 0 } }, c.text))), UI.linkBtn('All sources', '#/sources', 'small'));
  }

  V.library = function (params) {
    const sub = params[0] || '';
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Knowledge Library', 'A complete reference, so you don\u2019t need to keep searching for new material. Open what you need, when you need it.'));
    out.append(tabs(sub === 'faq' ? '' : sub));
    let body;
    if (sub === 'conflicts') body = conflicts();
    else if (sub === 'struggling') body = struggling();
    else if (sub === 'assessment') body = assessment();
    else if (sub === 'teachers') body = teachers();
    else if (sub === 'courses') body = courses();
    else body = questions(params);
    out.append(body);
    return out;
  };
})();

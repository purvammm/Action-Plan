/* #/interview — the question bank (BRIEF A10): filters (module, category, type, level, difficulty, how often asked,
   must-include), a search box and a paginated list. #/interview/q/<id> — the question with the answer hidden until
   "Show answer", then the model answer, why it works, two follow-ups, "Make a card" and a self-rating saved in
   interview[id] = { seen, rating }. SD.learn.interviewNav() is the sub-navigation of every interview page. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;
  const PAGE = 20;

  L.CATEGORY = {
    method: 'Method, requirements and estimation', networks: 'Networks and operating systems', caching: 'Load balancing, CDNs and caching',
    databases: 'Databases, indexes, replication and partitioning', consistency: 'Consistency, coordination and asynchronous systems',
    blocks: 'Search, storage, IDs, geospatial and probabilistic structures', reliability: 'Reliability, security, multi-region and cost',
    case: 'Case-study follow-ups', oop: 'OOP, SOLID, patterns and UML', concurrency: 'Concurrency in LLD', behavioural: 'Behavioural and design-ownership stories',
  };
  const TYPE = { concept: 'Concept', estimation: 'Estimation', design: 'Design', lld: 'LLD', behavioural: 'Behavioural' };
  const FREQ = { high: 'Often', medium: 'Sometimes', low: 'Rarely' };
  const RATING = [{ value: '3', label: 'Nailed it' }, { value: '2', label: 'Partly' }, { value: '1', label: 'Need work' }];
  const RATING_LABEL = { 3: 'Nailed it', 2: 'Partly', 1: 'Need work' };

  L.interviewNav = function (active) {
    const items = [['bank', 'Question bank', '#/interview', 'list'], ['mock', 'Mock rounds', '#/interview/mock', 'timer'], ['prompts', 'Prompt bank', '#/interview/prompts', 'pen'],
      ['calibration', 'Level calibration', '#/interview/calibration', 'layers'], ['companies', 'Company formats', '#/interview/companies', 'globe']];
    return html`<nav class="subnav" aria-label="Interview sections"><ul role="list">${items.map(([k, label, href, ic]) => html`<li><a href="${href}" class="subnav-link${k === active ? ' is-active' : ''}"${raw(k === active ? ' aria-current="page"' : '')}>${icon(ic, { size: 16 })}<span>${label}</span></a></li>`)}</ul></nav>`;
  };

  // Filters survive navigation within the visit (question page → back to the bank).
  const state = { q: '', module: '', category: '', type: '', level: '', difficulty: '', frequency: '', must: false, status: '', page: 1 };
  let lastList = [];
  const norm = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let hayCache = new WeakMap();
  const hay = (q) => { let h = hayCache.get(q); if (!h) { h = norm(`${U.textOf(q.q)} ${U.textOf(q.answer)} ${q.category} ${q.id} ${L.CATEGORY[q.category] || ''}`); hayCache.set(q, h); } return h; };
  function filtered() {
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    return (C().questions || []).filter((q) => {
      if (state.module && q.module !== state.module) return false;
      if (state.category && q.category !== state.category) return false;
      if (state.type && q.type !== state.type) return false;
      if (state.level && q.level !== state.level) return false;
      if (state.difficulty && q.difficulty !== state.difficulty) return false;
      if (state.frequency && q.frequency !== state.frequency) return false;
      if (state.must && !q.must) return false;
      if (state.status) {
        const r = D().interview[q.id] || {};
        if (state.status === 'unseen' && r.seen) return false;
        if (state.status === 'work' && !(r.rating && r.rating < 3)) return false;
        if (state.status === 'nailed' && r.rating !== 3) return false;
      }
      if (words.length) { const h = hay(q); if (!words.every((w) => h.includes(w))) return false; }
      return true;
    });
  }
  const opts = (vals, labels) => [{ value: '', label: 'All' }].concat(vals.map((v) => ({ value: v, label: (labels && labels[v]) || v })));
  const present = (k) => U.uniq((C().questions || []).map((q) => q[k]).filter(Boolean));

  function rowHTML(q) {
    const r = D().interview[q.id] || {};
    return html`<li class="iq-row" data-testid="iq-row"><a class="iq-main" href="#/interview/q/${q.id}"><span class="iq-q">${raw(q.q || '')}</span>
      <span class="iq-meta">${SD.ui.badge(L.CATEGORY[q.category] ? L.CATEGORY[q.category].split(',')[0] : q.category || 'General', 'neutral')}${q.type ? html`<span>${TYPE[q.type] || q.type}</span>` : ''}${q.level ? html`<span>${q.level}</span>` : ''}${q.difficulty ? html`<span>${q.difficulty}</span>` : ''}${q.frequency ? html`<span>Asked ${String(FREQ[q.frequency] || q.frequency).toLowerCase()}</span>` : ''}${q.must ? SD.ui.badge(`Must-include ${q.must}`, 'blue', { icon: 'star' }) : ''}</span></a>
      <span class="iq-status">${r.rating ? SD.ui.badge(RATING_LABEL[r.rating], r.rating === 3 ? 'ok' : r.rating === 2 ? 'warn' : 'danger') : r.seen ? SD.ui.badge('Seen', 'outline', { icon: 'eye' }) : ''}</span></li>`;
  }
  function listHTML() {
    const all = filtered();
    lastList = all.map((q) => q.id);
    const pages = Math.max(1, Math.ceil(all.length / PAGE));
    state.page = U.clamp(state.page, 1, pages);
    const from = (state.page - 1) * PAGE;
    const slice = all.slice(from, from + PAGE);
    const pager = pages > 1 ? html`<nav class="pager" aria-label="Question pages">${SD.ui.button({ label: 'Previous page', icon: 'chevron-left', kind: 'secondary', size: 'sm', act: 'iq-page', disabled: state.page <= 1, attrs: { 'data-page': state.page - 1 } })}
      <span class="pager-text">Page <strong>${state.page}</strong> of ${pages}</span>${SD.ui.button({ label: 'Next page', iconRight: 'chevron', kind: 'secondary', size: 'sm', act: 'iq-page', disabled: state.page >= pages, attrs: { 'data-page': state.page + 1 }, testid: 'iq-next-page' })}</nav>` : '';
    return html`<p class="iq-count" data-testid="iq-count" aria-live="polite">${all.length ? `Showing ${from + 1}–${from + slice.length} of ${all.length} ${all.length === 1 ? 'question' : 'questions'}` : 'No questions match these filters.'}</p>
      ${all.length ? html`<ol class="iq-list" role="list" start="${from + 1}">${slice.map(rowHTML)}</ol>${pager}` : html`<div class="card card-flat">${SD.ui.empty({ title: 'Nothing matches', body: 'Clear a filter or try a shorter search.', action: SD.ui.button({ label: 'Clear the filters', kind: 'secondary', act: 'iq-clear' }), compact: true })}</div>`}`;
  }

  function renderBank(rootEl) {
    const qs = C().questions || [];
    const seen = qs.filter((q) => (D().interview[q.id] || {}).seen).length;
    const nailed = qs.filter((q) => (D().interview[q.id] || {}).rating === 3).length;
    const must = qs.filter((q) => q.must).length;
    const mods = (C().modules || []).filter((m) => qs.some((q) => q.module === m.id));
    const sel = (id, label, key, options) => SD.ui.field({ id, label, type: 'select', value: state[key], options, attrs: { 'data-filter': key } });
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Interview', title: 'Interview question bank', testid: 'interview-head',
      lead: 'Original questions with model answers, why each answer works and two follow-ups. Say your answer out loud before you open the model.',
      meta: html`<span class="page-meta-item">${icon('list', { size: 16 })}${U.plural(qs.length, 'question')}</span><span class="page-meta-item">${icon('eye', { size: 16 })}${seen} seen</span><span class="page-meta-item">${icon('check-circle', { size: 16 })}${nailed} nailed</span>${must ? html`<span class="page-meta-item">${icon('star', { size: 16 })}${must} must-include</span>` : ''}`,
    })}${L.interviewNav('bank')}
      ${qs.length ? html`<section class="card iq-filters" aria-label="Filters">
        <div class="search-field iq-search">${icon('search', { size: 18 })}<label class="visually-hidden" for="iq-q">Search the questions</label><input class="input" id="iq-q" type="search" placeholder="Search questions and answers" value="${state.q}" autocomplete="off" data-testid="iq-search"></div>
        <div class="iq-selects">
          ${sel('iq-module', 'Module', 'module', opts(mods.map((m) => m.id), Object.fromEntries(mods.map((m) => [m.id, `${m.num}. ${m.short || m.title}`]))))}
          ${sel('iq-category', 'Category', 'category', opts(Object.keys(L.CATEGORY).filter((k) => present('category').includes(k)).concat(present('category').filter((k) => !L.CATEGORY[k])), L.CATEGORY))}
          ${sel('iq-type', 'Type', 'type', opts(present('type'), TYPE))}
          ${sel('iq-level', 'Level', 'level', opts(['SDE-1', 'SDE-2', 'senior'].filter((x) => present('level').includes(x))))}
          ${sel('iq-difficulty', 'Difficulty', 'difficulty', opts(['easy', 'medium', 'hard'].filter((x) => present('difficulty').includes(x))))}
          ${sel('iq-frequency', 'How often asked', 'frequency', opts(['high', 'medium', 'low'].filter((x) => present('frequency').includes(x)), FREQ))}
          ${sel('iq-status', 'Your status', 'status', [{ value: '', label: 'All' }, { value: 'unseen', label: 'Not seen yet' }, { value: 'work', label: 'Need work or partly' }, { value: 'nailed', label: 'Nailed it' }])}
        </div>
        <div class="iq-filter-foot"><label class="check-row"><input type="checkbox" data-filter="must"${raw(state.must ? ' checked' : '')}><span>Must-include questions only</span></label>${SD.ui.button({ label: 'Clear the filters', kind: 'ghost', size: 'sm', act: 'iq-clear', testid: 'iq-clear' })}</div></section>
        <section class="iq-results" data-iq-results aria-label="Questions">${listHTML()}</section>`
        : html`<div class="card">${SD.ui.empty({ title: 'No interview questions in this build', body: L.srcNote('src/content/interview/questions-*.yaml') })}</div>`}`);
    const res = rootEl.querySelector('[data-iq-results]');
    const repaint = (keepPage) => { if (!keepPage) state.page = 1; if (res) res.innerHTML = String(listHTML()); };
    const onSearch = U.debounce(() => repaint(), 150);
    const onInput = (e) => { if (e.target.id === 'iq-q') { state.q = e.target.value; onSearch(); } };
    const onChange = (e) => {
      const k = e.target.dataset.filter;
      if (!k) return;
      state[k] = k === 'must' ? e.target.checked : e.target.value;
      repaint();
    };
    const onClick = (e) => {
      const b = e.target.closest('[data-act="iq-page"], [data-act="iq-clear"]');
      if (!b) return;
      if (b.dataset.act === 'iq-page') { state.page = Number(b.dataset.page); repaint(true); const c = rootEl.querySelector('[data-testid="iq-count"]'); if (c) { c.setAttribute('tabindex', '-1'); c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'start' }); } }
      else { Object.assign(state, { q: '', module: '', category: '', type: '', level: '', difficulty: '', frequency: '', must: false, status: '', page: 1 }); SD.router.refresh(); }
    };
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('click', onClick);
    return () => { onSearch.cancel(); rootEl.removeEventListener('input', onInput); rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('click', onClick); };
  }
  /** Invalidate the search haystack (tests replace SD.C.questions). */
  L.resetBank = () => { hayCache = new WeakMap(); state.page = 1; };

  // ------------------------------------------------------------------ #/interview/q/<id>
  function renderQuestion(rootEl, q) {
    const r = D().interview[q.id] || {};
    const list = lastList.length && lastList.includes(q.id) ? lastList : (C().questions || []).map((x) => x.id);
    const i = list.indexOf(q.id);
    const prev = i > 0 ? list[i - 1] : null;
    const next = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
    const mod = q.module ? L.module(q.module) : null;
    const open = !!r.seen;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Question bank', href: '#/interview' }, { label: q.id }],
      eyebrow: html`<span>${L.CATEGORY[q.category] || q.category || 'Question'}</span>`, title: U.textOf(q.q), testid: 'iq-head', cls: 'iq-head',
      meta: html`${q.type ? html`<span class="page-meta-item">${TYPE[q.type] || q.type}</span>` : ''}${q.level ? html`<span class="page-meta-item">${SD.ui.badge(q.level, 'blue')}</span>` : ''}${q.difficulty ? html`<span class="page-meta-item">Difficulty: ${q.difficulty}</span>` : ''}
        ${q.frequency ? html`<span class="page-meta-item">${icon('flame', { size: 16 })}Asked ${String(FREQ[q.frequency] || q.frequency).toLowerCase()}</span>` : ''}${q.must ? html`<span class="page-meta-item">${SD.ui.badge(`Must-include question ${q.must}`, 'outline', { icon: 'star' })}</span>` : ''}
        ${mod ? html`<span class="page-meta-item">${icon('learn', { size: 16 })}<a href="#/learn/${mod.id}">Module ${mod.num}</a></span>` : ''}`,
    })}
      <div class="layout-2 iq-layout"><div class="col-stack">
        ${q.frequencyNote ? html`<p class="iq-freq">${icon('info', { size: 16 })}<span>${raw(q.frequencyNote)}</span></p>` : ''}
        <section class="card iq-think" aria-labelledby="iq-think-h"><h2 class="card-title" id="iq-think-h">${icon('interview', { size: 20 })}Your answer first</h2>
          <p class="card-sub">Say it out loud in 30 to 60 seconds, or write the outline. The model answer stays hidden until you ask for it.</p>
          <label class="visually-hidden" for="iq-mine">Your outline (optional, not saved)</label><textarea class="textarea" id="iq-mine" rows="3" placeholder="Optional: the outline of your answer (not saved)."></textarea>
          <div class="btn-row"${raw(open ? ' hidden' : '')} data-iq-showbar>${SD.ui.button({ label: 'Show answer', kind: 'primary', icon: 'eye', act: 'iq-show', testid: 'iq-show' })}</div></section>
        <div data-iq-answer${raw(open ? '' : ' hidden')}>
          <section class="card" aria-labelledby="iq-ans-h"><h2 class="card-title" id="iq-ans-h" tabindex="-1">${icon('check-circle', { size: 20 })}Model answer</h2>${L.prose(q.answer)}</section>
          <section class="card" aria-labelledby="iq-why-h"><h2 class="card-title" id="iq-why-h">${icon('tip', { size: 20 })}Why it works</h2>${L.prose(q.why)}</section>
          ${(q.followups || []).length ? html`<section class="card" aria-labelledby="iq-fu-h"><h2 class="card-title" id="iq-fu-h">${icon('list', { size: 20 })}Follow-ups</h2>${SD.ui.accordion((q.followups || []).map((f, k) => ({ title: raw(f.q || ''), html: String(L.prose(f.a)), meta: `Follow-up ${k + 1}` })))}</section>` : ''}
          <section class="card iq-rate" aria-labelledby="iq-rate-h"><h2 class="card-title" id="iq-rate-h">${icon('star', { size: 20 })}How did your answer compare?</h2>
            <div class="iq-rate-row">${SD.ui.segmented({ name: 'iq-rating', label: 'Rate your answer', options: RATING, value: r.rating ? String(r.rating) : '', testid: 'iq-rating' })}
              ${SD.ui.button({ label: 'Make a card', icon: 'cards', kind: 'secondary', act: 'iq-card', testid: 'iq-card' })}</div>
            <p class="field-hint" data-iq-rated>${r.rating ? `Saved: ${RATING_LABEL[r.rating]}, ${L.day(r.at || r.seen)}.` : 'Self-checked. Your rating decides what the bank shows under “Need work”.'}</p></section>
        </div>
        <nav class="lesson-nav" aria-label="Previous and next question">${prev ? html`<a class="lnav" href="#/interview/q/${prev}"><span class="lnav-dir">${icon('chevron-left', { size: 16 })}Previous question</span><span class="lnav-title">${U.textOf(((C().questions || []).find((x) => x.id === prev) || {}).q).slice(0, 90)}</span></a>` : html`<span></span>`}
          ${next ? html`<a class="lnav lnav-next" href="#/interview/q/${next}"><span class="lnav-dir">Next question${icon('chevron', { size: 16 })}</span><span class="lnav-title">${U.textOf(((C().questions || []).find((x) => x.id === next) || {}).q).slice(0, 90)}</span></a>` : ''}</nav>
      </div>
      <aside class="col-stack" aria-label="About this question"><section class="card side-card"><h2 class="side-title">${icon('info', { size: 16 })}Answering well</h2>
        <p class="side-text">Lead with the decision, give the mechanism and one number, name the alternative you rejected and what it would cost, then stop and invite the next question.</p>
        ${i >= 0 ? html`<p class="side-text muted">Question ${i + 1} of ${list.length} in your current list.</p>` : ''}${SD.ui.button({ label: 'Back to the bank', href: '#/interview', kind: 'ghost', size: 'sm', icon: 'arrow-left' })}</section></aside></div>`);
    const onClick = (e) => {
      const b = e.target.closest('[data-act="iq-show"], [data-act="iq-card"]');
      if (!b) return;
      if (b.dataset.act === 'iq-show') {
        rootEl.querySelector('[data-iq-answer]').hidden = false;
        rootEl.querySelector('[data-iq-showbar]').hidden = true;
        SD.embeds.hydrate(rootEl.querySelector('[data-iq-answer]'));
        SD.store.update((d) => { d.interview[q.id] = Object.assign({}, d.interview[q.id], { seen: U.todayISO() }); }, { interview: q.id });
        rootEl.querySelector('#iq-ans-h').focus();
      } else {
        const res = SD.srs.addUser({ front: U.textOf(q.q).slice(0, 300), back: U.textOf(q.answer).slice(0, 700), source: `iq:${q.id}` });
        b.disabled = true;
        b.querySelector('.btn-label').textContent = res.existed ? 'Already in your deck' : 'Card added';
        SD.ui.toast(res.existed ? 'This question is already in your deck.' : 'Card added to your deck. It is due tomorrow.', 'ok');
      }
    };
    const onChange = (e) => {
      if (e.target.name !== 'iq-rating') return;
      const v = Number(e.target.value);
      SD.store.update((d) => { d.interview[q.id] = Object.assign({}, d.interview[q.id], { seen: (d.interview[q.id] || {}).seen || U.todayISO(), rating: v, at: U.todayISO() }); }, { interview: q.id });
      rootEl.querySelector('[data-iq-rated]').textContent = `Saved: ${RATING_LABEL[v]}, ${L.day(U.todayISO())}.`;
    };
    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    return () => { rootEl.removeEventListener('click', onClick); rootEl.removeEventListener('change', onChange); };
  }

  SD.router.register('interview', renderBank, { title: 'Interview question bank', nav: 'interview' });
  SD.router.register('interview/q', (rootEl, args) => {
    const q = (C().questions || []).find((x) => x.id === args[0]);
    if (!q) return L.missing(rootEl, { crumbs: [{ label: 'Interview', href: '#/interview' }, { label: args[0] || 'Question' }], title: 'Question not found', emptyTitle: `“${args[0] || ''}” is not in the question bank`, action: SD.ui.button({ label: 'Back to the bank', href: '#/interview', kind: 'primary' }) });
    return renderQuestion(rootEl, q);
  }, { title: (args) => { const q = (SD.C.questions || []).find((x) => x.id === args[0]); return q ? U.textOf(q.q).slice(0, 70) : 'Interview question'; }, nav: 'interview' });
  SD.screens.interview = renderBank;
})(typeof window !== 'undefined' ? window : globalThis);

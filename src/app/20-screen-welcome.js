/* #/welcome — first run: name, start date, pace (with Custom), order, optional target date and an optional
   placement check per module ("I already know this: test me"). Everything can be changed later in Settings. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw } = U;

  const ART = '<svg class="welcome-art" viewBox="0 0 360 210" aria-hidden="true" focusable="false">' +
    '<g stroke="currentColor" stroke-width=".6" opacity=".16">' + Array.from({ length: 16 }, (_, i) => `<path d="M${i * 24 + 6} 0v210"/>`).join('') + Array.from({ length: 9 }, (_, i) => `<path d="M0 ${i * 24 + 9}h360"/>`).join('') + '</g>' +
    '<g fill="var(--surface)" stroke="currentColor" stroke-width="1.6">' +
    '<rect x="10" y="80" width="56" height="40" rx="9"/>' +
    '<path d="M112 78h40l-9 22v22h-22v-22z" stroke-linejoin="round"/>' +
    '<rect x="186" y="44" width="72" height="40" rx="9"/><rect x="186" y="118" width="72" height="40" rx="9"/>' +
    '<path d="M292 58c0-6 14-9 26-9s26 3 26 9v52c0 6-14 9-26 9s-26-3-26-9z"/><path d="M292 58c0 6 14 9 26 9s26-3 26-9" fill="none"/>' +
    '<g stroke-dasharray="4 3"><rect x="292" y="140" width="52" height="30" rx="7"/></g></g>' +
    '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M66 100h44"/><path d="M104 95l6 5-6 5"/><path d="M152 92l32-26"/><path d="M152 108l32 26"/>' +
    '<path d="M258 64h32"/><path d="M284 59l6 5-6 5"/><path d="M258 138h20a6 6 0 0 0 6-6v-20" /><path d="M258 146h32" stroke-dasharray="4 3"/></g>' +
    '<g fill="currentColor" font-family="ui-monospace, monospace" font-size="10" opacity=".85">' +
    '<text x="20" y="104">client</text><text x="120" y="136">LB</text><text x="202" y="68">service</text><text x="202" y="142">service</text><text x="301" y="98">DB</text><text x="300" y="159">cache</text>' +
    '<text x="86" y="92" text-anchor="middle" font-size="9">12k QPS</text></g>' +
    '<g stroke="currentColor" stroke-width="1" opacity=".7"><path d="M18 190h326M18 184v12M344 184v12"/></g>' +
    '<rect x="146" y="182" width="68" height="16" fill="var(--bg)"/><text x="180" y="194" text-anchor="middle" fill="currentColor" font-size="10" font-family="ui-monospace, monospace" opacity=".9">90 sessions</text></svg>';

  const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];

  /** Pace choices with a live description ("9 a week, about 10 weeks"). Shared with Settings and Plan. */
  function paceOptions(settings) {
    const total = (SD.C.sessions || []).length || 90;
    return ['light', 'standard', 'intensive', 'custom'].map((p) => {
      const t = p === 'custom' ? settings.custom : SD.plan.paceTable(Object.assign({}, settings, { pace: p }));
      const week = U.sum(Object.values(t || {}), (x) => Number(x) || 0);
      const weeks = week ? Math.ceil(total / week) : null;
      return { value: p, label: SD.plan.paceLabel(p), hint: week ? `${week} a week, about ${weeks} weeks` : 'No sessions planned' };
    });
  }
  function customGrid(prefix, custom) {
    return html`<div class="custom-grid" role="group" aria-label="Sessions per weekday">${DAYS.map(([k, label]) => html`<div class="field custom-day">
      <label class="field-label" for="${prefix}-${k}">${label}</label>
      <select class="select" id="${prefix}-${k}" data-day="${k}">${[0, 1, 2, 3].map((n) => html`<option value="${n}"${raw(Number(custom[k]) === n ? ' selected' : '')}>${n}</option>`)}</select></div>`)}</div>`;
  }
  /** Projected finish for a draft of settings and profile (used before saving). */
  function projection(draft) {
    const d = SD.store.data;
    const data = Object.assign({}, d, { settings: Object.assign({}, d.settings, draft.settings), profile: Object.assign({}, d.profile, draft.profile) });
    const L = SD.plan.pure.layout({ course: SD.C, data, today: U.todayISO() });
    return L;
  }
  function projectionText(draft) {
    const L = projection(draft);
    if (!L.items.length) return html`<p class="projection">The session list is not in this build.</p>`;
    if (!L.finish) return html`<p class="projection is-warn">${SD.ui.icon('alert', { size: 18 })}<span>No sessions are planned on any day. Choose at least one session a week.</span></p>`;
    const weeks = Math.max(1, Math.ceil((U.diffDays(L.finish, L.start) + 1) / 7));
    const target = draft.profile.targetDate;
    let cmp = '';
    if (U.isDateStr(target)) {
      const diff = U.diffDays(target, L.finish);
      cmp = diff >= 0 ? ` That is ${U.plural(diff, 'day')} before your target date.` : ` That is ${U.plural(-diff, 'day')} after your target date: choose a faster pace or move the target.`;
    }
    return html`<p class="projection${U.isDateStr(target) && U.diffDays(target, L.finish) < 0 ? ' is-warn' : ''}">${SD.ui.icon('calendar', { size: 18 })}<span>At this pace you finish on <strong>${U.fmtDate(L.finish)}</strong>, in about ${U.plural(weeks, 'week')}.${cmp}</span></p>`;
  }

  function placementList() {
    const mods = (SD.C.modules || []).filter((m) => SD.plan.placementQuestions(m).length >= 3);
    if (!mods.length) return '';
    const pl = SD.store.data.placement;
    return html`<fieldset class="welcome-section"><legend class="field-label">Placement checks <span class="field-optional">(optional)</span></legend>
      <p class="field-hint">Already know a module? Take a short test. Score 80% or more and its lessons are marked as tested out; you can also skip them in the plan. Every lesson stays open.</p>
      <ul class="placement-list" role="list">${mods.map((m) => {
        const r = pl[m.id];
        return html`<li class="placement-row"><span class="placement-num">${m.num}</span><span class="placement-title">${m.title}</span>
          ${r ? SD.ui.badge(r.passed ? `Passed ${Math.round((r.score / r.total) * 100)}%` : `Scored ${Math.round((r.score / r.total) * 100)}%`, r.passed ? 'ok' : 'neutral') : ''}
          ${SD.ui.button({ label: 'I already know this: test me', size: 'sm', kind: 'secondary', act: 'place', attrs: { 'data-module': m.id } })}</li>`;
      })}</ul></fieldset>`;
  }

  /** The placement check of a module: the same questions and the same stored result as the module page's check
      (SD.plan.placementQuestions and SD.plan.recordPlacement). */
  function runPlacement(mid, refresh) {
    const m = SD.C.modules.find((x) => x.id === mid);
    const qs = SD.plan.placementQuestions(m);
    const box = document.createElement('div');
    let quiz = null;
    SD.ui.dialog({
      title: `Placement: module ${m.num}`, size: 'lg', body: box, testid: 'placement-dialog',
      onOpen() {
        const opts = {
          id: `place-${mid}`, mode: 'quiz',
          onDone(r) {
            const passed = SD.plan.recordPlacement(mid, r).passed;
            const note = document.createElement('div');
            note.className = `callout ${passed ? 'callout-tip' : 'callout-note'}`;
            note.dataset.testid = 'placement-result';
            note.innerHTML = String(passed
              ? html`<p class="callout-title">You passed</p><p>The lessons of this module are marked as tested out, and you can skip their sessions. Labs, reviews and checkpoints stay in the plan.</p><p>${SD.ui.button({ label: 'Skip its lessons in my plan', kind: 'primary', act: 'place-skip' })}</p>`
              : html`<p class="callout-title">Keep the module in your plan</p><p>Below 80%: the lessons will fill the gaps quickly.</p>`);
            box.prepend(note);
            note.addEventListener('click', (e) => {
              if (!e.target.closest('[data-act="place-skip"]')) return;
              for (const s of SD.C.sessions) if (s.module === mid && ['lesson', 'walkthrough', 'mc'].includes(s.kind) && SD.plan.status(s.id) === 'todo') SD.plan.skip(s.id);
              e.target.closest('button').disabled = true;
              SD.ui.toast(`Module ${m.num} lessons are skipped in your plan. You can reopen any of them from the Plan.`, 'ok');
            });
          },
        };
        // With the Learn screens in the build, question stems may hold diagrams: mountQuiz hydrates them.
        quiz = SD.learn && typeof SD.learn.mountQuiz === 'function' ? SD.learn.mountQuiz(box, qs, opts) : SD.quiz.render(box, qs, opts);
      },
      onClose() { if (quiz) quiz.destroy(); },
    }).then(() => refresh());
  }

  function render(rootEl) {
    const d = SD.store.data;
    const returning = d.profile.onboarded;
    const draft = {
      profile: { name: d.profile.name || 'Purvam', startDate: d.profile.startDate || U.todayISO(), targetDate: d.profile.targetDate },
      settings: { pace: d.settings.pace, custom: Object.assign({}, d.settings.custom), order: d.settings.order },
    };
    const meta = SD.C.meta || {};
    const nSessions = (SD.C.sessions || []).length || 90;
    rootEl.innerHTML = String(html`<div class="welcome" data-testid="welcome">
      <section class="welcome-hero">
        <div class="welcome-hero-text">
          <p class="eyebrow">${returning ? 'Your plan' : 'Welcome'}</p>
          <h1 class="page-title" id="page-title" tabindex="-1">${(meta.title || 'System Design Blueprint').split(':')[0]}</h1>
          <p class="lead">${meta.subtitle || 'High-level and low-level design for SDE-2 interviews and real work.'}</p>
          <ul class="welcome-facts" role="list"><li><strong>${nSessions}</strong> sessions of about an hour</li><li><strong>${(SD.C.modules || []).length || 10}</strong> modules in <strong>${(SD.C.phases || []).length || 4}</strong> phases</li><li>Works offline; progress stays in this browser</li></ul>
        </div>${raw(ART)}
      </section>
      <form class="card card-lg welcome-form" id="welcome-form" novalidate>
        <h2 class="card-title">${returning ? 'Change your plan' : 'Set up your plan'}</h2>
        <p class="card-sub">Everything here can be changed later in Settings.</p>
        <div class="form-grid welcome-grid">
          ${SD.ui.field({ id: 'w-name', label: 'Your name', value: draft.profile.name, attrs: { autocomplete: 'given-name', maxlength: 60, 'data-testid': 'w-name' } })}
          ${SD.ui.field({ id: 'w-start', label: 'Start date', type: 'date', value: draft.profile.startDate, hint: 'Sessions are planned from this day.', attrs: { 'data-testid': 'w-start' } })}
        </div>
        <div class="field"><span class="field-label" aria-hidden="true">Pace</span>
          ${SD.ui.segmented({ name: 'w-pace', label: 'Pace', options: paceOptions(draft.settings), value: draft.settings.pace, testid: 'w-pace' })}
          <p class="field-hint" id="w-pace-hint"></p></div>
        <div class="w-custom"${raw(draft.settings.pace === 'custom' ? '' : ' hidden')}>${customGrid('w-c', draft.settings.custom)}</div>
        <div class="field"><span class="field-label" aria-hidden="true">Order</span>
          ${SD.ui.segmented({ name: 'w-order', label: 'Order', options: [{ value: 'standard', label: 'Standard' }, { value: 'lldFirst', label: 'LLD first' }], value: draft.settings.order })}
          <p class="field-hint">LLD first moves object-oriented design and machine coding (modules 9 and 10) straight after modules 1 and 2: pick it if your next round is machine coding.</p></div>
        ${SD.ui.field({ id: 'w-target', label: 'Target date', optional: true, type: 'date', value: draft.profile.targetDate || '', hint: 'An interview date, for example. The plan tells you whether the pace gets you there.' })}
        <div class="w-projection" aria-live="polite">${projectionText(draft)}</div>
        <div class="w-placement">${placementList()}</div>
        <div class="form-actions"><button type="submit" class="btn btn-primary btn-lg" data-testid="w-submit">${returning ? 'Save and go to Today' : 'Start the course'}${SD.ui.icon('arrow-right', { size: 18 })}</button></div>
      </form></div>`);

    const form = rootEl.querySelector('#welcome-form');
    const hint = rootEl.querySelector('#w-pace-hint');
    const proj = rootEl.querySelector('.w-projection');
    const paint = () => {
      const opt = paceOptions(draft.settings).find((o) => o.value === draft.settings.pace);
      hint.textContent = opt ? opt.hint : '';
      proj.innerHTML = String(projectionText(draft));
    };
    paint();
    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'w-pace') { draft.settings.pace = t.value; rootEl.querySelector('.w-custom').hidden = t.value !== 'custom'; }
      else if (t.name === 'w-order') draft.settings.order = t.value;
      else if (t.dataset.day) draft.settings.custom[t.dataset.day] = Number(t.value);
      else if (t.id === 'w-start' && U.isDateStr(t.value)) draft.profile.startDate = t.value;
      else if (t.id === 'w-target') draft.profile.targetDate = U.isDateStr(t.value) ? t.value : null;
      paint();
    });
    form.addEventListener('input', (e) => { if (e.target.id === 'w-name') draft.profile.name = e.target.value; });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act="place"]');
      if (b) runPlacement(b.dataset.module, () => { rootEl.querySelector('.w-placement').innerHTML = String(placementList()); });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = String(draft.profile.name || '').trim() || 'Purvam';
      const start = U.isDateStr(form.querySelector('#w-start').value) ? form.querySelector('#w-start').value : U.todayISO();
      SD.store.update((dd) => {
        dd.profile.name = name.slice(0, 60);
        dd.profile.startDate = start;
        dd.profile.targetDate = draft.profile.targetDate;
        dd.profile.onboarded = true;
        dd.settings.pace = draft.settings.pace;
        dd.settings.custom = Object.assign({}, draft.settings.custom);
        dd.settings.order = draft.settings.order;
      }, { settings: 'plan' });
      SD.store.save();
      SD.ui.toast(returning ? 'Plan saved.' : `Welcome, ${name}. Your plan is ready.`, 'ok');
      SD.router.go('#/today');
    });
  }

  SD.router.register('welcome', render, { title: 'Welcome', nav: 'none', cls: 'main-narrow' });
  SD.screens.welcome = render;
  SD.screens.helpers = Object.assign(SD.screens.helpers || {}, { paceOptions, customGrid, projectionText });
})(typeof window !== 'undefined' ? window : globalThis);

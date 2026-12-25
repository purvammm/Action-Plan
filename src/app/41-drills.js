/* #/practice/drills — scenario and troubleshooting drills (BRIEF A10). #/practice/drills/<id> — the symptom and
   context, a 10–15 minute timer, the learner's notes (saved under notes[drillId]), clues revealed one at a time,
   then the model walk-through and the lessons to revise. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;
  const revealed = new Map();   // drill id → clues shown in this visit

  function renderList(rootEl) {
    const list = SD.C.drills || [];
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Scenario drills' }], eyebrow: 'Practice', title: 'Scenario drills', testid: 'drills-head',
      lead: 'Something is broken in production. Read the symptom, set the timer, write what you would check and why, take clues one at a time, then compare with the walk-through.',
    })}
      ${list.length ? html`<ul class="drill-list" role="list">${list.map((d) => {
        const notes = D().notes[d.id];
        const seen = (D().interview[d.id] || {}).seen;
        return html`<li class="card drill-row" data-testid="drill-row"><div class="drill-main"><h2 class="drill-title"><a href="#/practice/drills/${d.id}">${d.title}</a></h2><div class="drill-sym">${raw(d.symptom || '')}</div>
          <p class="drill-meta">${SD.ui.badge(`${d.minutes || 12} min`, 'outline', { icon: 'timer' })}${(d.clues || []).length ? SD.ui.badge(U.plural(d.clues.length, 'clue'), 'neutral') : ''}${seen ? SD.ui.badge('Walk-through read', 'ok', { icon: 'check' }) : notes ? SD.ui.badge('Notes started', 'warn', { icon: 'pen' }) : ''}</p></div>
          ${SD.ui.button({ label: seen ? 'Again' : 'Start', href: `#/practice/drills/${d.id}`, kind: seen ? 'ghost' : 'secondary', size: 'sm', iconRight: 'arrow-right' })}</li>`;
      })}</ul>` : html`<div class="card">${SD.ui.empty({ title: 'No drills in this build', body: L.srcNote('src/content/interview/drills.yaml') })}</div>`}`);
    return null;
  }

  function renderDrill(rootEl, d) {
    const list = SD.C.drills || [];
    const i = list.indexOf(d);
    const shown = revealed.get(d.id) || 0;
    const done = (D().interview[d.id] || {}).seen;
    const clues = d.clues || [];
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Scenario drills', href: '#/practice/drills' }, { label: `Drill ${i + 1}` }],
      eyebrow: html`<span>Scenario drill ${i + 1} of ${list.length}</span><span>· ${d.minutes || 12} minutes</span>`, title: d.title, testid: 'drill-head',
      actions: list[i + 1] ? SD.ui.button({ label: 'Next drill', href: `#/practice/drills/${list[i + 1].id}`, kind: 'ghost', iconRight: 'arrow-right' }) : '',
    })}
      <div class="layout-2 drill-layout"><div class="col-stack">
        <section class="card drill-symptom" aria-labelledby="dr-sym-h"><h2 class="card-title" id="dr-sym-h">${icon('alert', { size: 20 })}The symptom</h2>${L.prose(d.symptom)}
          ${d.context ? html`<h3 class="h-sub">Context</h3>${L.prose(d.context)}` : ''}
          ${(d.questions || []).length ? html`<h3 class="h-sub">Work out</h3><ol class="drill-qs">${d.questions.map((q) => html`<li>${raw(q)}</li>`)}</ol>` : ''}</section>
        ${L.notesBox(d.id, 'What would you check first, in which order, and what result would change your mind? Write it before you open a clue.', { title: 'Your notes', rows: 6, placeholder: 'Hypotheses, the checks that test each one, and the fix you expect.' })}
        <section class="card" aria-labelledby="dr-clue-h" data-testid="drill-clues"><div class="card-head"><h2 class="card-title" id="dr-clue-h">${icon('search', { size: 20 })}Clues</h2><span class="muted small" data-clue-count>${shown} of ${clues.length} shown</span></div>
          <ol class="clues" role="list" data-clues>${clues.slice(0, shown).map((c, k) => html`<li class="clue"><span class="clue-n">Clue ${k + 1}</span><span>${raw(c)}</span></li>`)}</ol>
          ${clues.length ? html`<div class="btn-row" data-clue-btn>${shown < clues.length ? SD.ui.button({ label: shown ? 'Show the next clue' : 'Show the first clue', kind: 'secondary', size: 'sm', icon: 'eye', act: 'clue', testid: 'next-clue' }) : html`<span class="muted small">Every clue is shown.</span>`}</div>` : html`<p class="muted">This drill has no clues: go straight to the walk-through when you are ready.</p>`}</section>
        <section class="card drill-walk" aria-labelledby="dr-walk-h"><h2 class="card-title" id="dr-walk-h">${icon('check-circle', { size: 20 })}The walk-through</h2>
          <div data-walk${raw(done ? '' : ' hidden')}>${L.prose(d.walkthrough)}
            ${(d.lessons || []).length ? html`<h3 class="h-sub">Revise</h3><ul class="xlink-list" role="list">${d.lessons.map((id) => html`<li>${L.lessonLink(id)}</li>`)}</ul>` : ''}</div>
          ${done ? '' : html`<div class="btn-row" data-walk-btn><p class="muted small">Open it when your notes say what you would do. It is marked as read.</p>${SD.ui.button({ label: 'Show the walk-through', kind: 'primary', act: 'walk', testid: 'show-walk' })}</div>`}</section>
      </div>
      <aside class="col-stack" aria-label="Timer"><section class="card side-card"><h2 class="side-title">${icon('timer', { size: 16 })}${d.minutes || 12} minutes</h2><div data-drill-timer></div>
        <p class="side-text">Real incidents reward a calm order: what changed, what the numbers say, the cheapest check first.</p></section></aside></div>`);
    const timer = L.countdown(rootEl.querySelector('[data-drill-timer]'), { id: `${d.id}-timer`, minutes: d.minutes || 12, label: 'Drill' });
    const offNotes = L.wireNotes(rootEl);
    const onClick = (e) => {
      const b = e.target.closest('[data-act="clue"], [data-act="walk"]');
      if (!b) return;
      if (b.dataset.act === 'clue') {
        const n = Math.min(clues.length, (revealed.get(d.id) || 0) + 1);
        revealed.set(d.id, n);
        rootEl.querySelector('[data-clues]').insertAdjacentHTML('beforeend', String(html`<li class="clue is-new" tabindex="-1"><span class="clue-n">Clue ${n}</span><span>${raw(clues[n - 1])}</span></li>`));
        rootEl.querySelector('[data-clue-count]').textContent = `${n} of ${clues.length} shown`;
        if (n >= clues.length) rootEl.querySelector('[data-clue-btn]').innerHTML = '<span class="muted small">Every clue is shown.</span>';
        else b.querySelector('.btn-label').textContent = 'Show the next clue';
        const li = rootEl.querySelector('[data-clues] li:last-child');
        if (n >= clues.length && li) li.focus();
        SD.ui.announce(`Clue ${n}: ${U.textOf(clues[n - 1])}`);
      } else {
        const w = rootEl.querySelector('[data-walk]');
        w.hidden = false;
        SD.embeds.hydrate(w);
        rootEl.querySelector('[data-walk-btn]').remove();
        SD.store.update((dd) => { dd.interview[d.id] = Object.assign({}, dd.interview[d.id], { seen: U.todayISO() }); }, { drill: d.id });
        w.setAttribute('tabindex', '-1');
        w.focus();
      }
    };
    rootEl.addEventListener('click', onClick);
    return () => { timer.destroy(); offNotes(); rootEl.removeEventListener('click', onClick); };
  }

  function render(rootEl, args) {
    if (!args[0]) return renderList(rootEl);
    const d = (SD.C.drills || []).find((x) => x.id === args[0]);
    if (!d) return L.missing(rootEl, { crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Scenario drills', href: '#/practice/drills' }, { label: args[0] }], title: 'Drill not found', emptyTitle: `“${args[0]}” is not a drill of this course`, action: SD.ui.button({ label: 'All drills', href: '#/practice/drills', kind: 'primary' }) });
    return renderDrill(rootEl, d);
  }
  SD.router.register('practice/drills', render, { title: (args) => { const d = (SD.C.drills || []).find((x) => x.id === args[0]); return d ? d.title : 'Scenario drills'; }, nav: 'practice' });
  SD.screens.drills = render;
})(typeof window !== 'undefined' ? window : globalThis);

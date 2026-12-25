/* #/checkpoint/<id> — the timed mixed test (quiz id <checkpointId>, minutes from content), then the practical
   (part id "practical": prompt, timer, canvas or text area, checklist, the model after commit) scored with the A10
   rubric (8 dimensions × 1–4 with this prompt's "2" and "4" examples) and stored in mocks (format "checkpoint").
   Finishing marks the phase complete through SD.plan (with the celebration). The final checkpoint (m10-checkpoint)
   adds the readiness report by level: the final test, the HLD mock score and the M9 and M10 lab rubric scores. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;
  const committed = new Set();   // practicals committed in this visit (the canvas keeps its own state)

  const latestMock = (pred) => { const list = (D().mocks || []).filter((x) => x && pred(x)); return list.length ? list[list.length - 1] : null; };
  const HLD_KEYS = new Set(L.HLD_DIMS.map((d) => d.key));
  const isHld = (x) => x.scores && Object.keys(x.scores).length >= 6 && Object.keys(x.scores).every((k) => HLD_KEYS.has(k));
  const levelOf = (x) => { const l = String(x.level || '').toLowerCase(); return /senior/.test(l) ? 'senior' : /sde-?1/.test(l) ? 'SDE-1' : 'SDE-2'; };

  // ------------------------------------------------------------------ readiness report (m10-checkpoint)
  /** → { rows: [{ label, detail, cells: { 'SDE-1', 'SDE-2', senior: 'met'|'not'|'missing'|'na' } }], overall } */
  L.readinessReport = function (cpId) {
    const test = SD.quiz.latest(cpId);
    const testAcc = test && test.total ? test.score / test.total : null;
    const hldBy = {};
    for (const x of (D().mocks || []).filter(isHld)) hldBy[levelOf(x)] = x;
    const hldAny = latestMock(isHld);
    const dimsH = L.HLD_DIMS;
    const dimsM = L.dims('mc');
    const labs = ['m09-lab', 'm10-lab'].map((id) => ({ id, rub: (D().labs[id] || {}).rubric || null, lab: SD.C.labs[id] }));
    const st = (ok) => (ok == null ? 'missing' : ok ? 'met' : 'not');
    const testRow = { label: 'Final mixed test (80% or more)', detail: testAcc == null ? 'Not taken yet' : `${L.pct(testAcc)} on ${L.day(test.at)}` };
    const t = testAcc == null ? null : testAcc >= 0.8;
    testRow.cells = { 'SDE-1': st(t), 'SDE-2': st(t), senior: st(t) };
    const hv = (x) => (x ? L.verdict(x.scores, dimsH) : null);
    const h2 = hldBy['SDE-2'] || hldBy.senior || null;
    const hs = hldBy.senior || null;
    const hldRow = { label: 'HLD mock (mean 3 or more, no 1)', detail: hldAny ? `Latest: mean ${U.fmtNum(hv(hldAny).mean, 2)}, lowest ${hv(hldAny).min}, scored at ${levelOf(hldAny)} on ${L.day(hldAny.finishedAt || hldAny.startedAt)}` : 'No scored HLD mock yet' };
    hldRow.cells = { 'SDE-1': 'na', 'SDE-2': st(h2 ? hv(h2).hire : null), senior: st(hs ? hv(hs).hire : null) };
    const labRows = labs.map((x) => {
      const v = x.rub ? L.verdict(x.rub.s || {}, dimsM) : null;
      const sde2 = v ? v.hire && !!x.rub.safe && Number((x.rub.s || {}).concurrency) >= 3 && !!x.rub.ext : null;
      return {
        label: `${x.lab ? x.lab.title : x.id} (machine-coding rubric)`,
        detail: v ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}${x.rub.safe ? ', shared state safe' : ''}${x.rub.ext ? ', extension in 15 minutes' : ''}` : 'Not scored yet',
        cells: { 'SDE-1': st(v ? v.hire : null), 'SDE-2': st(sde2), senior: st(sde2) },
        href: `#/lab/${x.id}#rubric`,
      };
    });
    const rows = [testRow, hldRow].concat(labRows);
    const overall = {};
    for (const lv of ['SDE-1', 'SDE-2', 'senior']) {
      const cells = rows.map((r) => r.cells[lv]).filter((c) => c !== 'na');
      overall[lv] = cells.some((c) => c === 'not') ? 'not' : cells.some((c) => c === 'missing') ? 'missing' : 'met';
    }
    return { rows, overall, testAcc, hld: hldAny };
  };
  const CELL = { met: ['check-circle', 'Met', 'ok'], not: ['x', 'Not yet', 'danger'], missing: ['circle', 'No evidence yet', 'neutral'], na: ['minus', 'Not usually asked', 'neutral'] };
  function reportView(cpId) {
    const r = L.readinessReport(cpId);
    const cell = (c) => html`<span class="rcell is-${c}">${icon(CELL[c][0], { size: 16 })}<span>${CELL[c][1]}</span></span>`;
    const OV = { met: ['Ready', 'ok'], not: ['Not yet', 'warn'], missing: ['Needs evidence', 'neutral'] };
    return html`<div class="readiness" data-testid="readiness">
      <div class="table-wrap" tabindex="0" role="region" aria-label="Readiness by level"><table class="ready-table"><thead><tr><th scope="col">Evidence</th><th scope="col">SDE-1</th><th scope="col">SDE-2</th><th scope="col">Senior</th></tr></thead>
        <tbody>${r.rows.map((row) => html`<tr><th scope="row"><span class="ready-ev">${row.href ? html`<a href="${row.href}">${row.label}</a>` : row.label}</span><span class="muted small">${row.detail}</span></th><td>${cell(row.cells['SDE-1'])}</td><td>${cell(row.cells['SDE-2'])}</td><td>${cell(row.cells.senior)}</td></tr>`)}
        <tr class="ready-overall"><th scope="row">Overall</th>${['SDE-1', 'SDE-2', 'senior'].map((lv) => html`<td>${SD.ui.badge(OV[r.overall[lv]][0], OV[r.overall[lv]][1])}</td>`)}</tr></tbody></table></div>
      <p class="field-hint">Self-checked evidence, combined by the A10 rule: a mean of 3 or more with no 1 suggests a hire at a level. HLD rounds usually start at SDE-2, so SDE-1 rests on the test and the machine-coding labs. At SDE-2 and above shared state must be safe and an extension must land within 15 minutes. Senior needs an HLD mock scored against the senior bar.</p></div>`;
  }

  // ------------------------------------------------------------------ the page
  function render(rootEl, args) {
    const id = args[0];
    const cp = id && SD.C.checkpoints[id];
    const m = cp ? L.module(cp.module) : id ? L.module(String(id).slice(0, 3)) : null;
    if (!cp) return L.missing(rootEl, { crumbs: L.crumbsLearn(m, [{ label: 'Checkpoint' }]), title: m && m.checkpoint === id ? `Checkpoint: module ${m.num}` : 'Checkpoint not found', emptyTitle: m && m.checkpoint === id ? 'This checkpoint is not in this build' : `“${id || ''}” is not a checkpoint of this course`, body: 'Each phase ends with a checkpoint.' });
    const s = L.sessionOf(cp.id);
    const ph = SD.sessions.phaseByNum(cp.phase || (s && s.phase));
    const test = cp.test || {};
    const pr = cp.practical || {};
    const dims = L.HLD_DIMS;
    const prev = latestMock((x) => x.format === 'checkpoint' && x.prompt === cp.id);
    const handles = [];
    const pinfo = () => SD.plan.phases().find((p) => p.num === (ph && ph.num));
    const finishBox = () => {
      const st = s ? SD.plan.status(s.id) : 'todo';
      const pi = pinfo();
      if (st === 'done') return html`<div class="finish-done" data-testid="checkpoint-done">${icon('check-circle', { size: 28 })}<div><p class="finish-title">${pi && pi.complete ? `Phase ${pi.num} complete` : 'Checkpoint finished'}</p><p class="muted">Finished ${L.day(D().sessions[s.id].finishedAt)}.</p></div></div>`;
      return html`<p class="finish-text">Done with the test and the practical? Finishing the checkpoint ${ph ? `completes Phase ${ph.num}: ${ph.title}` : 'completes the phase'} and moves the plan on.</p>
        <div class="btn-row">${SD.ui.button({ label: 'Finish the checkpoint', kind: 'primary', size: 'lg', icon: 'flag', act: 'cp-finish', testid: 'cp-finish', disabled: !s })}</div>`;
    };
    let n = 0;
    const part = (pid, title, body, o) => L.part(Object.assign({ id: pid, num: ++n, title, body }, o || {}));
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: L.crumbsLearn(m, [{ label: 'Checkpoint' }]),
      eyebrow: html`${SD.ui.kindBadge('checkpoint')}<span>${ph ? `Phase ${ph.num} checkpoint` : 'Checkpoint'}</span>${s ? html`<span>· Session ${s.num}</span>` : ''}`,
      title: cp.title, testid: 'checkpoint-head',
      meta: html`<span class="page-meta-item">${icon('clock', { size: 16 })}${cp.minutes || 60} min</span>${test.minutes ? html`<span class="page-meta-item">${icon('timer', { size: 16 })}Test: ${test.minutes} min, ${U.plural((test.questions || []).length, 'question')}</span>` : ''}
        ${pr.minutes ? html`<span class="page-meta-item">${icon('pen', { size: 16 })}Practical: ${pr.minutes} min</span>` : ''}`,
    })}
      ${cp.intro ? html`<div class="card card-tint">${L.prose(cp.intro)}</div>` : ''}
      <div class="cp-body">
        ${part('test', 'Timed mixed test', html`<p class="part-sub">${U.plural((test.questions || []).length, 'question')} across the phase in ${test.minutes || 15} minutes. The clock is a guide: nothing stops when it runs out.</p>
          ${L.lastAttemptLine(cp.id)}<div class="card cp-test"><div class="cp-test-top"><div data-cp-timer></div><div class="cp-test-start">${SD.ui.button({ label: SD.quiz.latest(cp.id) ? 'Take the test again' : 'Start the timed test', kind: 'primary', icon: 'play', act: 'cp-start', testid: 'cp-start' })}</div></div><div data-quiz-host="cp"></div></div>`)}
        ${part('practical', `Practical: ${pr.title || 'timed design'}`, html`<p class="part-sub">${pr.minutes || 35} minutes, then score yourself with the interview rubric. The model answer opens after you commit.</p>
          <div class="card cp-practical">
            <div class="cp-prompt">${L.prose(pr.prompt)}</div>
            ${!SD.widgets.has('canvas') ? html`<div data-pr-timer></div>` : ''}
            <div class="cp-canvas" data-pr-canvas></div>
            ${(pr.checklist || []).length ? html`<fieldset class="q-checklist cp-check"><legend class="q-reveal-title">Self-review: does your design cover these?</legend>${pr.checklist.map((c, i) => html`<label class="check-row"><input type="checkbox" data-pr-check="${i}"><span>${raw(c)}</span></label>`)}</fieldset>` : ''}
            <div class="btn-row cp-commit">${SD.ui.button({ label: 'Commit my design', kind: 'primary', act: 'pr-commit', testid: 'pr-commit' })}<span class="q-msg" role="status"></span></div>
            <div class="cp-model" data-pr-model hidden><p class="q-reveal-title">Model answer (SDE-2)</p>${L.prose(pr.model)}</div></div>
          <div class="card cp-score" data-pr-score hidden>
            <div class="card-head"><h3 class="card-title">${icon('star', { size: 20 })}Score the practical</h3>
              ${SD.ui.segmented({ name: `${cp.id}-level`, label: 'Score against the bar for', options: [{ value: 'SDE-2', label: 'SDE-2' }, { value: 'senior', label: 'Senior' }], value: prev ? levelOf(prev) : 'SDE-2', size: 'sm', hideLabel: false })}</div>
            ${L.rubricForm({ id: `${cp.id}-rub`, dims, scores: prev ? prev.scores : {}, examples: pr.rubric || {}, levels: true })}
            <div data-pr-verdict aria-live="polite">${L.verdictBox(L.verdict(prev ? prev.scores : {}, dims), { level: prev ? levelOf(prev) : 'SDE-2' })}</div>
            <div class="btn-row">${SD.ui.button({ label: prev ? 'Save a new score' : 'Save the score', kind: 'primary', act: 'pr-save', testid: 'pr-save' })}<span class="muted small" data-pr-saved>${prev ? `Last saved ${L.day(prev.finishedAt)}.` : ''}</span></div></div>`)}
        ${part('finish', 'Finish', html`<div class="card cp-finish" data-cp-finish>${finishBox()}</div>`)}
        ${cp.id === 'm10-checkpoint' ? part('readiness', 'Readiness report by level', html`<div class="card" data-readiness>${reportView(cp.id)}</div>`) : ''}
      </div>`);

    // Test
    const testHost = rootEl.querySelector('[data-quiz-host="cp"]');
    const timerHost = rootEl.querySelector('[data-cp-timer]');
    let testTimer = null;
    let testQuiz = null;
    const startTest = () => {
      if (testQuiz) testQuiz.destroy();
      if (testTimer) testTimer.destroy();
      testTimer = L.countdown(timerHost, { id: `${cp.id}-test-${Date.now()}`, minutes: test.minutes || 15, label: 'Mixed test', compact: true });
      testTimer.start();
      testQuiz = L.mountQuiz(testHost, test.questions || [], {
        id: cp.id, mode: 'quiz',
        onDone(res) {
          if (testTimer) { const el = testTimer.elapsedMs(); testTimer.destroy(); testTimer = null; timerHost.innerHTML = String(html`<p class="cp-took">${icon('clock', { size: 16 })}Finished in ${U.fmtMinutes(el / 60000) === '0 min' ? `${Math.round(el / 1000)} s` : U.fmtMinutes(el / 60000)} (${res.score} of ${res.total}).</p>`); }
          const rd = rootEl.querySelector('[data-readiness]');
          if (rd) rd.innerHTML = String(reportView(cp.id));
        },
      });
      rootEl.querySelector('.cp-test-start').hidden = true;
      const stem = testHost.querySelector('.q-stem');
      if (stem) stem.focus();
    };
    handles.push({ destroy() { if (testQuiz) testQuiz.destroy(); if (testTimer) testTimer.destroy(); } });

    // Practical
    const cid = `${cp.id}--practical`;
    const cv = L.canvas(rootEl.querySelector('[data-pr-canvas]'), { id: cid, task: { prompt: pr.prompt, minutes: pr.minutes, checklist: pr.checklist, model: pr.model }, label: 'Your design', onCommit: () => commitPractical() });
    handles.push(cv);
    let prTimer = null;
    if (!SD.widgets.has('canvas')) prTimer = L.countdown(rootEl.querySelector('[data-pr-timer]'), { id: `${cp.id}-practical`, minutes: pr.minutes || 35, label: 'Practical' });
    if (prTimer) handles.push(prTimer);
    const startedAt = L.nowISO();
    if (cv.widget) { const c = rootEl.querySelector('.cp-commit'); if (c) c.hidden = true; }
    function commitPractical() {
      committed.add(cp.id);
      rootEl.querySelector('[data-pr-model]').hidden = false;
      rootEl.querySelector('[data-pr-score]').hidden = false;
      SD.embeds.hydrate(rootEl.querySelector('[data-pr-model]'));
      const c = rootEl.querySelector('.cp-commit');
      if (c) c.innerHTML = String(html`<p class="muted small">${icon('check', { size: 14 })} Committed. Compare with the model answer, then score yourself below.</p>`);
      const ta = rootEl.querySelector('[data-pr-canvas] textarea');
      if (ta) ta.readOnly = true;
    }
    const savedCanvas = SD.canvas && typeof SD.canvas.get === 'function' ? SD.canvas.get(cid) : null;
    const canvasSeconds = () => { const c = SD.canvas && typeof SD.canvas.get === 'function' ? SD.canvas.get(cid) : null; return c && c.minutes ? Math.round(c.minutes * 60) : null; };
    if (committed.has(cp.id) || prev || (savedCanvas && savedCanvas.committed)) commitPractical();
    const verdictNow = () => {
      const r = L.readRubric(rootEl, `${cp.id}-rub`, dims);
      const lvl = (rootEl.querySelector(`input[name="${CSS.escape(`${cp.id}-level`)}"]:checked`) || {}).value || 'SDE-2';
      rootEl.querySelector('[data-pr-verdict]').innerHTML = String(L.verdictBox(L.verdict(r.scores, dims), { level: lvl === 'senior' ? 'senior' : 'SDE-2' }));
      return { scores: r.scores, level: lvl };
    };

    const onChange = (e) => { if (e.target.closest('[data-rubric]') || e.target.name === `${cp.id}-level`) verdictNow(); };
    const onClick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'cp-start') startTest();
      else if (a === 'pr-commit') {
        const ta = rootEl.querySelector('[data-pr-canvas] textarea');
        if (ta && !ta.value.trim()) { const msg = rootEl.querySelector('.cp-commit .q-msg'); msg.textContent = 'Write your design first: committing is what makes the model answer useful.'; msg.classList.add('is-warn'); ta.focus(); return; }
        commitPractical();
        const model = rootEl.querySelector('[data-pr-model]');
        model.setAttribute('tabindex', '-1');
        model.focus();
      } else if (a === 'pr-save') {
        const v = verdictNow();
        const vd = L.verdict(v.scores, dims);
        if (!vd.complete) { SD.ui.toast(`Score all ${dims.length} lines first (${vd.n} done).`, 'warn'); return; }
        const checks = U.$$('[data-pr-check]', rootEl).filter((x) => x.checked).length;
        SD.store.update((d) => {
          d.mocks.push({ id: U.uid('cp'), prompt: cp.id, format: 'checkpoint', phase: cp.phase || (s && s.phase) || null, startedAt, finishedAt: L.nowISO(),
            elapsed: prTimer ? Math.round(prTimer.elapsedMs() / 1000) : canvasSeconds(), scores: v.scores, level: v.level, canvas: cid, notes: `${checks} of ${(pr.checklist || []).length} checklist items` });
          if (d.mocks.length > 60) d.mocks.splice(0, d.mocks.length - 60);
        }, { mock: 'checkpoint' });
        rootEl.querySelector('[data-pr-saved]').textContent = `Saved ${L.day(L.nowISO())}: mean ${U.fmtNum(vd.mean, 2)}, ${vd.hire ? `a hire signal at ${v.level}` : 'not yet a hire signal'}.`;
        SD.ui.toast('Practical score saved to your mock history.', 'ok');
        const rd = rootEl.querySelector('[data-readiness]');
        if (rd) rd.innerHTML = String(reportView(cp.id));
      } else if (a === 'cp-finish') {
        if (!s) return;
        const rec = D().sessions[s.id] || {};
        let minutes = null;
        const v = await SD.ui.dialog({
          title: 'Finish the checkpoint', size: 'sm', testid: 'cp-finish-dialog',
          body: html`${SD.ui.field({ id: 'cp-min', label: 'Minutes for this session', type: 'number', value: rec.minutes || s.minutes || 60, hint: rec.minutes ? `The focus timer logged ${U.plural(rec.minutes, 'minute')}.` : `Planned length: ${s.minutes || 60} minutes.`, attrs: { min: 0, max: 600, step: 5, inputmode: 'numeric' } })}`,
          actions: [{ label: 'Cancel', value: null }, {
            label: 'Finish', value: 'ok', kind: 'primary', testid: 'cp-finish-ok',
            onClick(dlg) {
              const inp = dlg.querySelector('#cp-min');
              const x = Number(inp.value);
              if (!Number.isFinite(x) || x < 0 || x > 600) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); return false; }
              minutes = Math.round(x);
              return true;
            },
          }],
        });
        if (v !== 'ok' || minutes == null) return;
        const res = SD.plan.finish(s.id, minutes);
        rootEl.querySelector('[data-cp-finish]').innerHTML = String(finishBox());
        if (res && res.courseCompleted) SD.ui.celebrate({ title: 'Course complete', body: 'You finished all 90 sessions. Keep the knowledge fresh with mock rounds and flashcards.', action: { label: 'See your progress', href: '#/progress' } });
        else if (res && res.phaseCompleted) SD.ui.celebrate({ title: `Phase ${res.phaseCompleted.num} complete`, body: `${res.phaseCompleted.title}: done. The next part of the plan is ready.`, action: { label: 'Go to Today', href: '#/today' } });
        else SD.ui.toast('Checkpoint finished.', 'ok');
      }
    };
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('click', onClick);
    const offNotes = L.wireNotes(rootEl);
    L.dedupeIds(rootEl, ['test', 'practical', 'finish', 'readiness']);
    L.toc(rootEl, U.$$('.cp-body > .lesson-part', rootEl).map((x) => ({ id: x.id, text: x.querySelector('.part-title span:last-child').textContent, level: 2 })));
    return () => { offNotes(); rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('click', onClick); for (const h of handles) { try { h.destroy(); } catch (e) { console.error(e); } } };
  }

  SD.router.register('checkpoint', render, { title: (args) => { const c = SD.C.checkpoints[args[0]]; return c ? c.title : 'Checkpoint'; }, nav: 'learn' });
  SD.screens.checkpoint = render;
})(typeof window !== 'undefined' ? window : globalThis);

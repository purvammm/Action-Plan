/* #/lab/<labId> (AUTHORING §10, BRIEF B5): goal, memory use, setup, numbered steps with saved checkboxes and exact
   commands, expected output, verify (paste the PASS line: "Self-checked (local run)" with its date), done-when,
   the three likely failures, clean-up with the memory warning, a reflection box, the lab files as a zip and one by
   one, and the model solution as a separate download. Part ids: setup, steps, cleanup (the Session screen links
   them). Machine-coding labs (modules 9 and 10) add the machine-coding rubric. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;

  /** Zip of exact paths, named relative to `base` (the lab folder's parent, so the zip has one top folder). */
  function zipPaths(paths, base, name) {
    const all = SD.files.all();
    const files = {};
    for (const p of paths) if (all[p] != null) files[base ? p.slice(base.length + 1) : p] = all[p];
    if (!Object.keys(files).length) { SD.ui.toast('No files to download in this build.', 'warn'); return; }
    U.download(name, new Blob([SD.zip(files)], { type: 'application/zip' }), 'application/zip');
  }
  L.zipPaths = zipPaths;
  const sizeOf = (t) => U.fmtBytes(new TextEncoder().encode(String(t || '')).length);

  function verifyBox(lab) {
    const r = (D().labs[lab.id] || {}).result;
    return html`<div class="verify-box lab-verify" data-lab="${lab.id}">
      <label class="field-label" for="lab-verify-line">Paste the last line of the verify script</label>
      <div class="input-group"><input class="input mono" id="lab-verify-line" type="text" placeholder="PASS" value="${r ? r.line : ''}" autocomplete="off" spellcheck="false" data-testid="lab-verify-input">
      <button type="button" class="btn btn-secondary verify-btn" data-act="lab-verify" data-testid="lab-verify">Record</button></div>
      <p class="verify-result" aria-live="polite" data-testid="lab-verify-result">${r ? html`${r.ok ? SD.ui.badge('PASS', 'ok', { icon: 'check' }) : SD.ui.badge('Not passing yet', 'warn', { icon: 'alert' })} <span>Self-checked (local run), ${L.day(r.at)}</span> <code class="verify-line">${r.line}</code>` : html`<span class="muted">Nothing recorded yet. Run the script on your machine; this page cannot run it for you.</span>`}</p></div>`;
  }

  function render(rootEl, args) {
    const id = args[0];
    const lab = id && SD.C.labs[id];
    const m = lab ? L.module(lab.module) : (id ? L.module(String(id).slice(0, 3)) : null);
    if (!lab) {
      return L.missing(rootEl, { crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Lab' }], title: m && m.lab === id ? `Lab for module ${m.num}` : 'Lab not found',
        emptyTitle: m && m.lab === id ? 'This lab is not in this build' : `“${id || ''}” is not a lab of this course`, body: 'Labs are listed on the Practice page.', action: SD.ui.button({ label: 'Open Practice', href: '#/practice', kind: 'primary' }) });
    }
    const dir = String(lab.dir || '').replace(/\/+$/, '');
    const base = dir.split('/').slice(0, -1).join('/');
    const files = (lab.fileList || []).filter((p) => SD.files.all()[p] != null);
    const solution = Object.keys(SD.files.under(`${dir}/solution`));
    const isMc = /^m(09|10)$/.test(lab.module || '') || lab.rubric === 'mc';
    const s = L.sessionOf(lab.id);
    const steps = lab.steps || [];
    const handles = [];

    const paint = () => {
      const rec = D().labs[lab.id] || {};
      const done = steps.filter((x, i) => rec.steps && rec.steps[i + 1]).length;
      return done;
    };
    const rec0 = D().labs[lab.id] || {};
    const rub = isMc ? L.mcRubric({ id: `${lab.id}-mcr`, value: rec0.rubric || null, onChange: (val) => SD.store.update((d) => { const x = d.labs[lab.id] || (d.labs[lab.id] = {}); x.rubric = val; }, { lab: lab.id }) }) : null;
    let n = 0;
    const part = (pid, title, body, o) => L.part(Object.assign({ id: pid, num: ++n, title, body }, o || {}));
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: L.crumbsLearn(m, [{ label: 'Lab' }]),
      eyebrow: html`${SD.ui.kindBadge('lab')}<span>Module ${m ? m.num : ''} lab</span>${s ? html`<span>· Session ${s.num}</span>` : ''}`,
      title: lab.title, testid: 'lab-head',
      meta: html`<span class="page-meta-item">${icon('clock', { size: 16 })}${lab.minutes || 60} min</span>${lab.memory ? html`<span class="page-meta-item">${icon('server', { size: 16 })}Memory: ${lab.memory}</span>` : ''}
        <span class="page-meta-item">${icon('terminal', { size: 16 })}Runs on your machine; results are self-checked</span>`,
      actions: files.length ? SD.ui.button({ label: `Download lab files (.zip, ${U.plural(files.length, 'file')})`, icon: 'download', kind: 'primary', act: 'lab-zip', testid: 'dl-lab' }) : '',
    })}
      <div class="layout-2 lab-layout">
        <div class="lab-main">
          ${part('goal', 'Goal', html`${L.prose(lab.goal)}${lab.done ? html`<div class="lab-done-when"><p class="lab-done-title">${icon('flag', { size: 16 })}Done when</p>${L.prose(lab.done)}</div>` : ''}`)}
          ${part('setup', 'Setup', html`${lab.memory ? html`<p class="lab-mem">${icon('server', { size: 16 })}<span>This lab needs <strong>${lab.memory}</strong> of memory. Start only the services it names.</span></p>` : ''}${L.prose(lab.setup)}`)}
          ${part('steps', 'Steps', html`<p class="part-sub">Tick each step as you finish it; the ticks are saved. Copy the commands exactly.</p>
            <ol class="lab-steps" role="list">${steps.map((st, i) => html`<li class="lab-step${rec0.steps && rec0.steps[i + 1] ? ' is-done' : ''}" data-n="${i + 1}">
              <div class="lab-step-head"><input type="checkbox" id="lab-step-${i + 1}" data-lab-step="${i + 1}"${raw(rec0.steps && rec0.steps[i + 1] ? ' checked' : '')}><label for="lab-step-${i + 1}" class="lab-step-title"><span class="lab-step-num">Step ${i + 1}</span>${st.title || ''}</label></div>
              <div class="lab-step-body">${L.prose(st.body)}</div></li>`)}</ol>`)}
          ${part('expected', 'Expected output', L.prose(lab.expected))}
          ${part('verify', 'Verify', html`${L.prose(lab.verify)}${verifyBox(lab)}`)}
          ${part('failures', 'If something goes wrong', html`<p class="part-sub">The three failures learners hit most, with the cause and the fix.</p>
            <ol class="lab-fails" role="list">${(lab.failures || []).map((f, i) => html`<li class="lab-fail" aria-label="Failure ${i + 1}"><dl class="lab-fail-dl">
              <div class="lab-fail-row is-sym"><dt>${icon('alert', { size: 14 })}Symptom</dt><dd>${raw(f.symptom || '')}</dd></div>
              <div class="lab-fail-row is-cause"><dt>${icon('search', { size: 14 })}Cause</dt><dd>${raw(f.cause || '')}</dd></div>
              <div class="lab-fail-row is-fix"><dt>${icon('check', { size: 14 })}Fix</dt><dd>${L.prose(f.fix)}</dd></div></dl></li>`)}</ol>`)}
          ${part('cleanup', 'Clean-up', html`${(lab.fileList || []).some((f) => /(^|\/)compose\.ya?ml$/.test(f)) ? SD.ui.callout('watch', `<p>${lab.memory ? `This lab uses ${U.esc(String(lab.memory).replace(/^About/, 'about'))} of memory. ` : ''}Stop and remove the containers and their volumes when you finish, even after a failed run. Everything runs locally, so there is no cloud bill, but memory and disk stay in use until you clean up.</p>`, { title: 'Free the memory' }) : ''}${L.prose(lab.cleanup)}`)}
          ${isMc ? part('rubric', 'Score it with the machine-coding rubric', rub.body) : ''}
          ${(lab.tryit || []).length ? part('check', 'Check yourself', html`<div class="lab-quiz" data-quiz-host="lab"></div>`) : ''}
          ${part('reflection', 'Reflection', html`${lab.reflection ? html`<p class="lab-reflect-q">${icon('pen', { size: 18 })}<span>${raw(lab.reflection)}</span></p>` : ''}
            <label class="visually-hidden" for="lab-reflect">Your reflection</label><textarea class="textarea" id="lab-reflect" rows="4" data-lab-reflect placeholder="Two or three sentences.">${rec0.reflection || ''}</textarea>
            <p class="field-hint"><span class="reflect-status" aria-live="polite"></span> Saved automatically.</p>`)}
        </div>
        <aside class="col-stack lab-side" aria-label="Lab progress and files">
          <section class="card side-card" aria-labelledby="lab-prog-h"><h2 class="side-title" id="lab-prog-h">${icon('progress', { size: 16 })}Progress</h2>
            <p class="side-value"><span class="nums" data-steps-done>${paint()}</span> / ${steps.length}</p><p class="side-text">steps ticked</p>
            <div data-steps-bar>${SD.ui.progressBar(steps.length ? (paint() / steps.length) * 100 : 0, { label: 'Lab steps done', size: 'sm' })}</div>
            <p class="side-text side-verify" data-side-verify>${rec0.result ? html`${rec0.result.ok ? SD.ui.badge('PASS', 'ok', { icon: 'check' }) : SD.ui.badge('Not passing yet', 'warn')} Self-checked, ${L.day(rec0.result.at)}` : 'Verify not recorded yet.'}</p>
            ${s ? SD.ui.button({ label: `Open session ${s.num}`, href: `#/session/${s.id}`, kind: 'ghost', size: 'sm', iconRight: 'chevron' }) : ''}</section>
          <section class="card side-card lab-files" aria-labelledby="lab-files-h" data-testid="lab-files"><h2 class="side-title" id="lab-files-h">${icon('download', { size: 16 })}Lab files</h2>
            ${files.length ? html`<p class="side-text">Starter files, compose file, verify scripts and README from <code>${dir}</code>.</p>
              <div class="btn-row">${SD.ui.button({ label: 'All lab files (.zip)', icon: 'download', kind: 'secondary', size: 'sm', act: 'lab-zip' })}</div>
              <ul class="file-list" role="list">${files.map((p) => html`<li><button type="button" class="file-btn" data-act="dl-file" data-path="${p}" title="Download ${p}">${icon('download', { size: 14 })}<span class="file-name">${p.slice(dir.length + 1)}</span><span class="file-size">${sizeOf(SD.files.all()[p])}</span></button></li>`)}</ul>`
              : html`<p class="side-text">No lab files in this build. They live in <code>${dir || 'labs/'}</code> in the course repository.</p>`}
            <div class="lab-solution"><p class="side-label">Model solution</p>${solution.length
              ? html`<p class="side-text">Open it after your own attempt.</p>${SD.ui.button({ label: `Model solution (.zip, ${U.plural(solution.length, 'file')})`, icon: 'download', kind: 'ghost', size: 'sm', act: 'lab-solution', testid: 'dl-lab-solution' })}`
              : html`<p class="side-text">In the course repository under <code>${dir}/solution/</code>.</p>`}</div></section>
        </aside>
      </div>`);

    if (rub) rub.mount(rootEl, handles);
    if ((lab.tryit || []).length) handles.push(L.mountQuiz(rootEl.querySelector('[data-quiz-host="lab"]'), lab.tryit, { id: `${lab.id}-check`, mode: 'list', save: false }));
    const refreshSide = () => {
      const k = paint();
      rootEl.querySelector('[data-steps-done]').textContent = String(k);
      rootEl.querySelector('[data-steps-bar]').innerHTML = String(SD.ui.progressBar(steps.length ? (k / steps.length) * 100 : 0, { label: 'Lab steps done', size: 'sm' }));
      const r = (D().labs[lab.id] || {}).result;
      rootEl.querySelector('[data-side-verify]').innerHTML = String(r ? html`${r.ok ? SD.ui.badge('PASS', 'ok', { icon: 'check' }) : SD.ui.badge('Not passing yet', 'warn')} Self-checked, ${L.day(r.at)}` : 'Verify not recorded yet.');
    };
    const saveReflect = U.debounce((text) => {
      SD.store.update((d) => { const x = d.labs[lab.id] || (d.labs[lab.id] = {}); x.reflection = String(text).slice(0, 2000); }, { lab: lab.id });
      const st = rootEl.querySelector('.reflect-status'); if (st) st.textContent = 'Saved.';
    }, 400);
    const onChange = (e) => {
      const t = e.target;
      if (t.dataset.labStep) {
        const k = Number(t.dataset.labStep);
        SD.store.update((d) => { const x = d.labs[lab.id] || (d.labs[lab.id] = {}); x.steps = x.steps || {}; if (t.checked) x.steps[k] = 1; else delete x.steps[k]; }, { lab: lab.id });
        t.closest('.lab-step').classList.toggle('is-done', t.checked);
        if (s && steps.length && paint() === steps.length) SD.plan.setStep(s.id, 'steps', true);
        refreshSide();
      }
    };
    const onInput = (e) => { if (e.target.matches('[data-lab-reflect]')) { const st = rootEl.querySelector('.reflect-status'); if (st) st.textContent = 'Saving…'; saveReflect(e.target.value); } };
    const onClick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'lab-zip') zipPaths(files, base, `${dir.split('/').pop() || lab.id}.zip`);
      else if (a === 'lab-solution') zipPaths(solution, base, `${dir.split('/').pop() || lab.id}-model-solution.zip`);
      else if (a === 'dl-file') SD.files.download(b.dataset.path);
      else if (a === 'lab-verify') {
        const box = b.closest('.verify-box');
        const line = box.querySelector('input').value.trim();
        const p = SD.quiz.parseSummary(line);
        const out = box.querySelector('.verify-result');
        if (!p) { out.textContent = 'Paste the last line of verify.sh or verify.ps1: it starts with PASS or FAIL (a Surefire “Tests run:” line works too).'; return; }
        const ok = p.kind === 'verify' ? p.pass : p.failures === 0 && p.errors === 0 && p.run > 0;
        const at = L.nowISO();
        SD.store.update((d) => { const x = d.labs[lab.id] || (d.labs[lab.id] = {}); x.result = { line: p.line.slice(0, 160), ok, at }; }, { lab: lab.id });
        if (ok && s) SD.plan.setStep(s.id, 'verify', true);
        out.innerHTML = String(html`${ok ? SD.ui.badge('PASS', 'ok', { icon: 'check' }) : SD.ui.badge('Not passing yet', 'warn', { icon: 'alert' })} <span>Self-checked (local run), ${L.day(at)}</span> <code class="verify-line">${p.line}</code>`);
        refreshSide();
        SD.ui.announce(ok ? 'Recorded: PASS, self-checked' : 'Recorded: not passing yet');
      }
    };
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('click', onClick);
    L.dedupeIds(rootEl, ['goal', 'setup', 'steps', 'expected', 'verify', 'failures', 'cleanup', 'rubric', 'check', 'reflection']);
    L.toc(rootEl, U.$$('.lab-main > .lesson-part', rootEl).map((sec) => ({ id: sec.id, text: sec.querySelector('.part-title span:last-child').textContent, level: 2 })));
    return () => {
      saveReflect.flush();
      rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('input', onInput); rootEl.removeEventListener('click', onClick);
      for (const h of handles) { try { h.destroy(); } catch (e) { console.error(e); } }
    };
  }

  SD.router.register('lab', render, { title: (args) => { const l = SD.C.labs[args[0]]; return l ? l.title : 'Lab'; }, nav: 'practice' });
  SD.screens.lab = render;
})(typeof window !== 'undefined' ? window : globalThis);

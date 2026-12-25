/* Machine-coding pages (kind: mc, AUTHORING §5, BRIEF A11). How it works: requirements, entities, the class and
   sequence diagrams, patterns used and the concurrency analysis. Worked example: the solution files (a tab per
   file, copy buttons, line numbers) and the recorded test run. Try it: the timed build (timebox timer, starter
   zip from COURSE.files, paste the Surefire summary: "Self-checked (local run)") and the A10 machine-coding
   rubric for self-scoring, saved per problem in lessons[id].rubric. Go deeper lists the extensions. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  const sec = (id, title, body, ic) => html`<section class="wt-sec" aria-labelledby="${id}"><h3 class="wt-h" id="${id}">${ic ? icon(ic, { size: 18 }) : ''}${title}</h3>${body}</section>`;
  const dirOf = (lesson) => String((lesson.mc && lesson.mc.dir) || '').replace(/\/+$/, '');

  // ------------------------------------------------------------------ the machine-coding rubric (shared with labs and mocks)
  /** L.mcRubric({ id, title, value: { s, r, safe, ext }, onChange(value), level }) → { body, mount(rootEl, handles) } */
  L.mcRubric = function (o) {
    const dims = L.dims('mc');
    const v = o.value || {};
    const verdicts = (val) => {
      const vd = L.verdict(val.s || {}, dims);
      const conc = Number((val.s || {}).concurrency) || 0;
      return html`<div class="mc-verdicts">
        <div class="mc-verdict"><p class="mc-verdict-level">${SD.ui.badge('SDE-1', 'neutral')}</p>${L.verdictBox(vd, { level: 'SDE-1' })}</div>
        <div class="mc-verdict"><p class="mc-verdict-level">${SD.ui.badge('SDE-2', 'blue')}</p>${L.verdictBox(vd, { level: 'SDE-2', extra: [
          { ok: !!val.safe && conc >= 3, text: 'Shared state is safe (ticked, and concurrency scored 3 or more)' },
          { ok: !!val.ext, text: 'A surprise extension landed within 15 minutes' },
        ] })}</div></div>`;
    };
    const body = html`<div class="mc-rubric" data-mc-rubric="${o.id}" data-testid="mc-rubric">
      <p class="field-hint">Score each line from 1 to 4 and give a one-line reason. A mean of 3 or more with no 1 suggests a hire; at SDE-2 shared state must be safe and an extension must land within 15 minutes (BRIEF A10).</p>
      ${L.rubricForm({ id: o.id, dims, scores: v.s || {}, reasons: true, reasonValues: v.r || {} })}
      <fieldset class="mc-conds"><legend class="field-label">SDE-2 conditions</legend>
        <label class="check-row"><input type="checkbox" data-cond="safe"${raw(v.safe ? ' checked' : '')}><span>Shared state is safe under concurrent callers (a test proves it)</span></label>
        <label class="check-row"><input type="checkbox" data-cond="ext"${raw(v.ext ? ' checked' : '')}><span>I added a surprise extension within 15 minutes, and the old tests still pass</span></label></fieldset>
      <div class="mc-verdict-slot" aria-live="polite">${verdicts(v)}</div>
      <p class="field-hint mc-saved">${v.at ? `Saved ${L.day(v.at)}.` : 'Saved automatically as you score.'}</p></div>`;
    return {
      body,
      mount(rootEl, handles) {
        const box = rootEl.querySelector(`[data-mc-rubric="${CSS.escape(o.id)}"]`);
        if (!box) return;
        const read = () => {
          const r = L.readRubric(box, o.id, dims);
          return { s: r.scores, r: r.reasons, safe: box.querySelector('[data-cond="safe"]').checked ? 1 : 0, ext: box.querySelector('[data-cond="ext"]').checked ? 1 : 0, at: L.nowISO() };
        };
        const save = U.debounce((val) => { o.onChange(val); const s = box.querySelector('.mc-saved'); if (s) s.textContent = `Saved ${L.day(val.at)}.`; }, 350);
        const onAny = () => { const val = read(); box.querySelector('.mc-verdict-slot').innerHTML = String(verdicts(val)); save(val); };
        box.addEventListener('change', onAny);
        box.addEventListener('input', (e) => { if (e.target.matches('[data-why]')) onAny(); });
        handles.push({ destroy() { save.flush(); box.removeEventListener('change', onAny); } });
      },
    };
  };

  // ------------------------------------------------------------------ the kind
  const M = {
    how(lesson) {
      const h = lesson.how || {};
      const dir = dirOf(lesson);
      const docs = ['PROMPT.md', 'DESIGN.md', 'RUBRIC.md'].map((f) => `${dir}/${f}`).filter((p) => SD.files.all()[p] != null);
      const diagrams = (h.diagrams || []).filter(Boolean);
      return {
        body: html`${lesson.mc ? html`<div class="mc-facts">${L.facts([
          { label: 'Problem', value: html`<code>${lesson.mc.problem || ''}</code>`, icon: 'code' },
          { label: 'Timebox', value: `${lesson.mc.timebox || 60} minutes${(lesson.mc.timebox || 60) === 60 ? ' (90 optional)' : ''}`, icon: 'timer' },
          { label: 'Folder', value: html`<code>${dir}</code>`, icon: 'terminal' },
        ])}${docs.length ? html`<div class="btn-row mc-docs">${docs.map((p) => SD.ui.button({ label: p.split('/').pop(), icon: 'download', kind: 'ghost', size: 'sm', act: 'dl-file', attrs: { 'data-path': p } }))}</div>` : ''}</div>` : ''}
          ${sec('mc-req', 'Requirements', L.prose(h.requirements), 'list')}
          ${sec('mc-ent', 'Entities and responsibilities', L.prose(h.entities), 'layers')}
          ${diagrams.length ? sec('mc-uml', 'Class and sequence diagrams', html`<div class="mc-diagrams">${diagrams.map((id) => html`<div class="sd-embed sd-diagram" data-diagram="${id}"></div>`)}</div>`, 'layers') : ''}
          ${sec('mc-pat', 'Patterns used', L.prose(h.patterns), 'star')}
          ${h.concurrency ? sec('mc-conc', 'Concurrency', L.prose(h.concurrency), 'lock') : ''}`,
      };
    },

    example(lesson) {
      const ex = lesson.example || {};
      const dir = dirOf(lesson);
      const files = (ex.files || []).filter((f) => f && f.code != null);
      const rel = (p) => String(p).replace(`${dir}/solution/`, '');
      const tabs = files.length > 1
        ? SD.ui.tabs({ id: `${lesson.id}-files`, label: 'Solution files', tabs: files.map((f, i) => ({ id: `f${i + 1}`, label: f.label || rel(f.path).split('/').pop(), html: String(SD.ui.codeBlock(f.code, f.lang || 'java', { lines: true, title: rel(f.path), maxHeight: '620px' })) })) })
        : files.length ? SD.ui.codeBlock(files[0].code, files[0].lang || 'java', { lines: true, title: rel(files[0].path) }) : html`<p class="muted">No solution files in this build.</p>`;
      const run = ex.run ? L.recorded({ run: ex.run, recorded: ex.recorded, lang: 'java' }, { cmd: ex.run.cmd }) : '';
      const sol = L.zipButton(`${dir}/solution`, 'Model solution', { kind: 'secondary', size: 'sm', testid: 'dl-solution', name: `${dir.split('/').pop()}-solution.zip` });
      return {
        body: html`${ex.intro ? L.prose(ex.intro, 'ex-intro') : ''}
          <div class="mc-files" data-testid="solution-files">${tabs}</div>
          ${run ? html`<h3 class="wt-h" id="mc-run">${icon('terminal', { size: 18 })}The real test run${ex.run && ex.run.cwd ? html` <span class="muted small">in <code>${ex.run.cwd}</code></span>` : ''}</h3>${run}` : ''}
          ${sol ? html`<div class="btn-row mc-sol">${sol}<span class="muted small">A Maven project with <code>./mvnw</code>, the tests and a runnable <code>Main</code>.</span></div>` : ''}
          ${ex.after ? L.prose(ex.after, 'ex-after') : ''}`,
      };
    },

    tryit(lesson) {
      const dir = dirOf(lesson);
      const box = (lesson.mc && lesson.mc.timebox) || 60;
      const prompt = SD.files.all()[`${dir}/PROMPT.md`];
      const rec = (SD.store.data.lessons[lesson.id] || {}).rubric || null;
      const rub = L.mcRubric({
        id: `${lesson.id}-mcr`, value: rec,
        onChange: (val) => SD.store.update((d) => { const x = d.lessons[lesson.id] || (d.lessons[lesson.id] = {}); x.rubric = val; }, { lesson: lesson.id, rubric: true }),
      });
      const starter = L.zipButton(`${dir}/starter`, 'Download starter', { kind: 'primary', testid: 'dl-starter', name: `${dir.split('/').pop()}-starter.zip` });
      return {
        sub: 'Build it on your own machine against the clock, run the tests, paste the summary, then score yourself.',
        body: html`<div class="mc-build card card-flat" data-testid="mc-build">
            <div class="mc-build-main"><h3 class="mc-build-title">${icon('timer', { size: 18 })}Timed build</h3>
              <ol class="mc-build-steps"><li>Download the starter and open it in your IDE.</li><li>Read the prompt, list the requirements and likely extensions, sketch the classes for ten minutes.</li><li>Build thin, working slices with tests; run <code>./mvnw -q -B verify</code>.</li><li>Paste the “Tests run:” line below. It is recorded as Self-checked (local run).</li></ol>
              <div class="btn-row">${starter || html`<span class="muted small">Starter files are not in this build: use <code>${dir}/starter</code> from the course repository.</span>`}</div>
              ${prompt ? html`<details class="mc-prompt"><summary>${icon('notes', { size: 16 })}Read PROMPT.md</summary><pre class="mc-prompt-text">${prompt}</pre></details>` : ''}</div>
            <div class="mc-build-timer"><div class="mc-len">${SD.ui.segmented({ name: `${lesson.id}-len`, label: 'Timebox', options: [{ value: String(box), label: `${box} min` }].concat(box === 60 ? [{ value: '90', label: '90 min' }] : []), value: String(box), size: 'sm' })}</div><div data-mc-timer></div></div></div>
          ${L.lastAttemptLine(`${lesson.id}-tryit`)}<div class="tryit-quiz mc-tryit" data-quiz-host="tryit"></div>
          <section class="mc-score" aria-labelledby="${lesson.id}-mcr-h"><h3 class="wt-h" id="${lesson.id}-mcr-h">${icon('star', { size: 18 })}Score your build with the machine-coding rubric</h3>${rub.body}</section>`,
        mount(rootEl, handles) {
          const tEl = rootEl.querySelector('[data-mc-timer]');
          let timer = L.countdown(tEl, { id: `${lesson.id}-build-${box}`, minutes: box, label: 'Timed build' });
          const onLen = (e) => {
            if (e.target.name !== `${lesson.id}-len`) return;
            timer.destroy();
            const n = Number(e.target.value);
            timer = L.countdown(tEl, { id: `${lesson.id}-build-${n}`, minutes: n, label: 'Timed build' });
          };
          rootEl.addEventListener('change', onLen);
          handles.push({ destroy() { timer.destroy(); rootEl.removeEventListener('change', onLen); } });
          const qs = lesson.tryit || [];
          const el = rootEl.querySelector('[data-quiz-host="tryit"]');
          if (qs.length) handles.push(L.mountQuiz(el, qs, { id: `${lesson.id}-tryit`, mode: 'list', lessonId: lesson.id, onResult: (q, r) => L.recordTried(lesson.id, q, r) }));
          rub.mount(rootEl, handles);
        },
      };
    },
  };
  L.kinds.mc = M;
})(typeof window !== 'undefined' ? window : globalThis);

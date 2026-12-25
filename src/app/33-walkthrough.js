/* Design walkthrough pages (kind: walkthrough, AUTHORING §4, BRIEF A11). How it works holds the prompt and the
   design (requirements, estimates computed live with SDEstimator, API, data model, the HLD diagram, the request
   trace, deep dives, failures, trade-offs, level expectations and the rubric examples); Worked example holds the
   SDE-2 model answer with a Senior tab, then any runnable tabs; Try it is the timed design on the canvas.
   Help fading (BRIEF A5): assist "partial" gates each deep dive that has a learner question; "independent" opens
   with "Design it first" and covers the design and the model answer until the learner commits or skips. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;

  const gatesOf = (lid) => ((D().lessons[lid] || {}).gates) || {};
  function setGate(lid, key, value, text) {
    SD.store.update((d) => {
      const x = d.lessons[lid] || (d.lessons[lid] = {});
      x.gates = x.gates || {};
      x.gates[key] = value;
      if (text != null) { x.tried = x.tried || {}; x.tried[key] = String(text).slice(0, 800); }
    }, { lesson: lid, gate: key });
  }
  const sec = (id, title, body, o) => html`<section class="wt-sec${o && o.cls ? ' ' + o.cls : ''}" aria-labelledby="${id}"><h3 class="wt-h" id="${id}">${o && o.icon ? icon(o.icon, { size: 18 }) : ''}${title}</h3>${body}</section>`;

  // ------------------------------------------------------------------ estimates (live SDEstimator)
  const OUT_LABEL = { 'driver.factor': 'Cost multiplier when the main input doubles' };
  function fmtInput(desc, v) {
    const E = root.SDEstimator;
    const f = E && E.fmt ? E.fmt : {};
    const kind = desc ? desc.kind : '';
    if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k} ₹${U.fmtNum(Number(x))}`).join(', ');
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v);
    if (kind === 'bytes') return f.bytes ? f.bytes(n) : `${U.fmtNum(n)} B`;
    if (kind === 'fraction') return `${U.fmtNum(n * 100, 1)}%`;
    if (kind === 'factor') return `× ${U.fmtNum(n, 2)}`;
    if (kind === 'years') return n < 1 ? `about ${Math.round(n * 365)} days` : (Number.isInteger(n) ? U.plural(n, 'year') : `${U.fmtNum(n, 2)} years`);
    if (kind === 'qps') return `${U.fmtNum(n)} QPS`;
    if (Math.abs(n) >= 1e6) return f.compact ? f.compact(n) : U.fmtNum(n);
    return U.fmtNum(n, 2);
  }
  function estimatesBlock(lesson) {
    const est = (lesson.design && lesson.design.estimates) || {};
    const preset = est.preset && SD.C.presets ? SD.C.presets[est.preset] : null;
    const inputs = est.inputs || (preset && preset.inputs) || null;
    const E = root.SDEstimator;
    let r = null;
    let err = '';
    if (E && inputs) { try { r = E.compute(inputs); } catch (e) { err = e.message; } }
    const descs = new Map(((E && E.inputs) || []).map((x) => [x.name, x]));
    const outs = new Map(((E && E.outputs) || []).map((x) => [x.name, x]));
    const inRows = inputs ? Object.keys(inputs).map((k) => ({ k, label: (descs.get(k) || {}).label || k, value: fmtInput(descs.get(k), inputs[k]) })) : [];
    const expect = est.expect || {};
    const outRows = Object.keys(expect).map((k) => {
      const want = Number(expect[k]);
      const label = OUT_LABEL[k] || (outs.get(k) || {}).label || k;
      let live = null;
      let formula = '';
      if (r) {
        live = E.value ? E.value(r, k) : r[k];
        if (k === 'driver.factor' && r.driver) formula = r.driver.text || '';
        else { const f = (r.formulas || []).find((x) => x.name === k); formula = f ? f.formula : ''; }
      }
      const ok = live != null && Number.isFinite(Number(live)) && Math.abs(Number(live) - want) <= Math.max(0.006 * Math.abs(want), 0.01);
      const shown = E && E.format && k !== 'driver.factor' ? E.format(k, want) : U.fmtNum(want, 2);
      return { k, label, shown, formula, ok, live };
    });
    const calcReady = SD.widgets.has('estimator');
    return html`<div class="est" data-testid="estimates">
      <div class="est-grid">
        ${inRows.length ? html`<div class="est-inputs"><p class="est-cap">Inputs${preset ? html` <span class="muted">(preset: ${preset.title || est.preset})</span>` : ''}</p>
          <div class="table-wrap est-table est-in-table" tabindex="0" role="region" aria-label="Estimate inputs"><table><thead><tr>${inRows.map((x) => html`<th scope="col">${x.label}</th>`)}</tr></thead><tbody><tr>${inRows.map((x) => html`<td class="num">${x.value}</td>`)}</tr></tbody></table></div></div>` : ''}
        ${outRows.length ? html`<div class="est-outputs"><p class="est-cap">Results ${r ? SD.ui.badge('Real arithmetic', 'blue', { icon: 'bolt', title: 'Computed now by SDEstimator, the same code as the calculator' }) : ''}</p>
          <div class="table-wrap est-table" tabindex="0" role="region" aria-label="Estimate results"><table><thead><tr><th scope="col">Output</th><th scope="col" class="num">Value</th><th scope="col">How it is computed</th></tr></thead>
          <tbody>${outRows.map((x) => html`<tr data-out="${x.k}"><th scope="row">${x.label}</th><td class="num"><strong>${x.shown}</strong>${r ? html` <span class="est-check ${x.ok ? 'is-ok' : 'is-off'}" title="${x.ok ? 'Matches the live computation' : `Live value ${U.fmtNum(Number(x.live), 2)}`}">${icon(x.ok ? 'check' : 'alert', { size: 14 })}<span class="visually-hidden">${x.ok ? 'matches the live computation' : 'differs from the live computation'}</span></span>` : ''}</td>
            <td class="est-formula">${x.formula ? html`<code>${x.formula}</code>` : html`<span class="muted">${r ? '–' : 'Formula shown when the estimator runs'}</span>`}</td></tr>`)}</tbody></table></div></div>` : ''}
      </div>
      ${err ? html`<p class="field-hint is-warn">The estimator could not compute these inputs: ${err}</p>` : ''}
      ${!E ? html`<p class="field-hint">The estimator script is not in this build, so the formulas are not shown.</p>` : ''}
      ${inputs ? html`<div class="est-actions">${calcReady ? SD.ui.button({ label: 'Open in calculator', icon: 'bolt', kind: 'secondary', size: 'sm', act: 'wt-calc', testid: 'open-calculator', attrs: { 'aria-expanded': 'false', 'aria-controls': `${lesson.id}-calc` } }) : html`<span class="muted small">The interactive calculator is not in this build; the numbers above come from the same code.</span>`}</div>
        <div class="est-calc" id="${lesson.id}-calc" data-calc hidden></div>` : ''}
      ${est.discussion ? L.prose(est.discussion, 'est-discussion') : ''}</div>`;
  }


  /** "Open in calculator": mounts the estimator widget with these inputs in the [data-calc] panel. → { destroy } */
  L.wireCalc = function (rootEl, cfg, lessonId) {
    let calc = null;
    const onClick = (e) => {
      const b = e.target.closest('[data-act="wt-calc"]');
      if (!b) return;
      const panel = rootEl.querySelector('[data-calc]');
      if (!panel) return;
      const open = panel.hidden;
      panel.hidden = !open;
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.querySelector('.btn-label').textContent = open ? 'Close the calculator' : 'Open in calculator';
      if (open && !calc) calc = SD.widgets.mount(panel, 'estimator', Object.assign({}, cfg), { lessonId });
      if (open) panel.scrollIntoView({ block: 'nearest', behavior: SD.ui.reducedMotion() ? 'auto' : 'smooth' });
    };
    rootEl.addEventListener('click', onClick);
    return { destroy() { rootEl.removeEventListener('click', onClick); if (calc) calc.destroy(); } };
  };

  // ------------------------------------------------------------------ deep dives, levels and rubric examples
  function deepdives(lesson) {
    const list = (lesson.design && lesson.design.deepdives) || [];
    const partial = lesson.assist === 'partial';
    const gates = gatesOf(lesson.id);
    const tried = (D().lessons[lesson.id] || {}).tried || {};
    return html`<ol class="deepdives" role="list">${list.map((dd, i) => {
      const key = `dd-${i + 1}`;
      const gated = partial && dd.learner;
      const open = !gated || gates[key];
      return html`<li class="deepdive" data-dd="${key}"><h4 class="deepdive-title"><span class="deepdive-num" aria-hidden="true">${i + 1}</span><span>Deep dive ${i + 1}: ${dd.title || ''}</span></h4>
        ${gated ? html`<div class="dd-gate${open ? ' is-open' : ''}" data-gate-box="${key}">
          <div class="dd-ask">${icon('pen', { size: 18 })}<div><p class="dd-ask-title">Write your answer first</p>${L.prose(dd.learner)}</div></div>
          ${open ? (tried[key] ? html`<div class="dd-mine"><p class="dd-mine-title">Your answer</p><p class="dd-mine-text">${tried[key]}</p></div>` : html`<p class="dd-skipped muted small">${icon('eye', { size: 14 })} You chose to read the answer first.</p>`)
            : html`<label class="visually-hidden" for="${lesson.id}-${key}-txt">Your answer to deep dive ${i + 1}</label>
            <textarea class="textarea" id="${lesson.id}-${key}-txt" rows="4" data-dd-text="${key}" placeholder="The mechanism, a number and the alternative you rejected."></textarea>
            <div class="btn-row">${SD.ui.button({ label: 'Commit my answer', kind: 'primary', size: 'sm', act: 'dd-commit', attrs: { 'data-key': key }, testid: `dd-commit-${i + 1}` })}${SD.ui.button({ label: 'Show without answering', kind: 'ghost', size: 'sm', act: 'dd-skip', attrs: { 'data-key': key } })}<span class="q-msg" role="status"></span></div>`}</div>` : ''}
        <div class="deepdive-body rev-hide" data-gated-dd="${key}"${raw(open ? '' : ' hidden')}>${L.prose(dd.body)}</div></li>`;
    })}</ol>`;
  }
  function levels(lv) {
    if (!lv) return '';
    const col = (k, title, tone) => html`<div class="level-card level-${k}"><p class="level-title">${SD.ui.badge(title, tone)}</p>${L.prose(lv[k])}</div>`;
    return html`<div class="levels">${col('sde1', 'SDE-1', 'neutral')}${col('sde2', 'SDE-2', 'blue')}${col('senior', 'Senior', 'accent')}</div>`;
  }
  function rubricTable(rub) {
    if (!rub) return '';
    const dims = L.dims('hld');
    const rows = dims.filter((d) => rub[d.key]).map((d) => ({ d, r: rub[d.key] }));
    return html`<div class="table-wrap rubric-table" tabindex="0" role="region" aria-label="Rubric examples"><table><thead><tr><th scope="col">Dimension</th><th scope="col">Sounds like a 2</th><th scope="col">Sounds like a 4</th></tr></thead>
      <tbody>${rows.map(({ d, r }) => html`<tr><th scope="row">${d.label}</th><td>${raw(r.two || '')}</td><td>${raw(r.four || '')}</td></tr>`)}</tbody></table></div>
      <p class="field-hint">Each dimension scores 1 to 4. A mean of 3 or more with no 1 suggests a hire at that level (BRIEF A10).</p>`;
  }
  function cover(inner, label) {
    return html`<div class="gate-wrap" data-gate-wrap="first"><div class="gate-veil" data-veil="first">${icon('lock', { size: 22 })}<div><p class="gate-veil-title">Hidden until you design it first</p>
      <p class="gate-veil-text">${label} opens when you commit your design at the top of the page, or choose Show anyway. Nothing is locked.</p>
      <div class="btn-row">${SD.ui.button({ label: 'Go to Design it first', href: '#design-first', kind: 'secondary', size: 'sm', icon: 'arrow-up' })}${SD.ui.button({ label: 'Show anyway', kind: 'ghost', size: 'sm', act: 'gate-skip' })}</div></div></div>
      <div class="gate-content" data-gated="first" hidden>${inner}</div></div>`;
  }

  // ------------------------------------------------------------------ the kind
  const designTask = (lesson) => (lesson.tryit || []).find((q) => q && q.type === 'design') || null;
  const independent = (lesson) => lesson.assist === 'independent';
  const firstOpen = (lesson) => !independent(lesson) || !!gatesOf(lesson.id).first;

  const W = {
    gate(lesson) {
      if (!independent(lesson)) return null;
      const q = designTask(lesson);
      const g = gatesOf(lesson.id).first;
      const cid = q ? `${lesson.id}-tryit--${q.id}` : `${lesson.id}-first`;
      const mine = ((D().lessons[lesson.id] || {}).tried || {}).first;
      const task = { prompt: (q && (q.prompt || q.q)) || lesson.prompt, minutes: (q && q.minutes) || 25, checklist: (q && q.checklist) || [], model: (q && q.model) || (lesson.example && lesson.example.sde2) || '', first: true };
      const body = html`<section class="design-first card${g ? ' is-done' : ''}" id="design-first" aria-labelledby="design-first-h" data-testid="design-first">
        <div class="card-head"><div><p class="eyebrow">${icon('timer', { size: 14 })}Design it first · ${task.minutes} minutes</p><h2 class="card-title" id="design-first-h">${icon('pen', { size: 20 })}Design it before you read</h2></div>
          ${g ? SD.ui.badge(g === 'committed' ? 'Committed' : 'Skipped', g === 'committed' ? 'ok' : 'neutral', { icon: g === 'committed' ? 'check' : 'arrow-right' }) : ''}</div>
        ${g ? html`<p class="card-sub">${g === 'committed' ? 'You committed your design. Compare it with the design and the model answer below.' : 'You chose to read first. Try the timed design again any time from Try it.'}</p>
            ${mine ? html`<details class="dd-mine"><summary class="dd-mine-title">Your design notes</summary><p class="dd-mine-text">${mine}</p></details>` : ''}
            <div class="btn-row">${SD.ui.button({ label: 'Open your canvas', href: `#/canvas/${encodeURIComponent(cid)}`, kind: 'secondary', size: 'sm', icon: 'pen' })}</div>`
          : html`<p class="card-sub">The design, the deep dives and the model answer below stay covered until you commit or choose Show anyway.</p>
            <div class="df-prompt">${L.prose(lesson.prompt)}</div>
            ${task.prompt && task.prompt !== lesson.prompt ? html`<div class="df-task">${L.prose(task.prompt)}</div>` : ''}
            <div class="df-timer" data-df-timer></div>
            <div class="df-canvas" data-df-canvas></div>
            <div class="btn-row df-actions">${SD.ui.button({ label: 'Commit my design', kind: 'primary', act: 'gate-commit', testid: 'gate-commit' })}${SD.ui.button({ label: 'Show anyway', kind: 'ghost', act: 'gate-skip', testid: 'gate-skip' })}<span class="q-msg" role="status"></span></div>`}</section>`;
      return {
        body, toc: { id: 'design-first', text: 'Design it first', level: 2 },
        mount(rootEl, handles) {
          if (g) return;
          const cv = L.canvas(rootEl.querySelector('[data-df-canvas]'), { id: cid, task, lessonId: lesson.id, label: 'Your design', onCommit: () => unlockFirst(rootEl, lesson, 'committed') });
          handles.push(cv);
          rootEl.querySelector('[data-df-canvas]').dataset.widget = cv.widget ? '1' : '0';
          if (!cv.widget) handles.push(L.countdown(rootEl.querySelector('[data-df-timer]'), { id: `${lesson.id}-first`, minutes: task.minutes, label: 'Design it first' }));
          else {
            // The canvas has its own timer and Commit button (it calls onCommit); keep only "Show anyway" here.
            rootEl.querySelector('[data-df-timer]').remove();
            const c = rootEl.querySelector('[data-act="gate-commit"]');
            if (c) c.remove();
          }
        },
      };
    },

    how(lesson) {
      const d = lesson.design || {};
      const sections = html`
        ${sec('wt-req', 'Requirements', L.prose(d.requirements), { icon: 'list' })}
        ${sec('wt-est', 'Estimates', estimatesBlock(lesson), { icon: 'bolt' })}
        ${sec('wt-api', 'API', L.prose(d.api), { icon: 'code' })}
        ${sec('wt-data', 'Data model', L.prose(d.data), { icon: 'database' })}
        ${sec('wt-hld', 'High-level design', d.diagram ? html`<div class="sd-embed sd-diagram" data-diagram="${d.diagram}"></div>` : html`<p class="muted">No diagram listed.</p>`, { icon: 'layers' })}
        ${d.flow ? sec('wt-flow', 'Trace one request', L.prose(d.flow), { icon: 'arrow-right', cls: 'rev-hide' }) : ''}
        ${sec('wt-deep', 'Deep dives', deepdives(lesson), { icon: 'search' })}
        ${sec('wt-fail', 'Failures', L.prose(d.failures), { icon: 'alert' })}
        ${sec('wt-trade', 'Trade-offs', L.prose(d.tradeoffs), { icon: 'half-circle' })}
        ${d.levels ? sec('wt-levels', 'What each level must show', levels(d.levels), { icon: 'trophy' }) : ''}
        ${d.rubric ? sec('wt-rubric', 'Rubric examples for this prompt', rubricTable(d.rubric), { icon: 'star' }) : ''}`;
      const body = html`<figure class="wt-prompt" data-testid="wt-prompt"><figcaption>${icon('interview', { size: 16 })}The prompt, as an interviewer would say it</figcaption><blockquote class="prose">${raw(lesson.prompt || '')}</blockquote></figure>
        ${lesson.assist === 'partial' ? html`<p class="assist-note">${icon('pen', { size: 16 })}<span>Partly worked: deep dives marked “Write your answer first” open after you commit an answer.</span></p>` : ''}
        ${independent(lesson) && !firstOpen(lesson) ? cover(sections, 'The design') : sections}`;
      return {
        body,
        mount(rootEl, handles) {
          const est = (lesson.design && lesson.design.estimates) || {};
          if (est.inputs || est.preset) handles.push(L.wireCalc(rootEl, est.inputs ? Object.assign({}, est.inputs) : { preset: est.preset }, lesson.id));
        },
      };
    },

    example(lesson) {
      const ex = lesson.example || {};
      const tabs = SD.ui.tabs({ id: `${lesson.id}-model`, label: 'Model answers by level', tabs: [
        { id: 'sde2', label: 'SDE-2 model answer', html: String(L.prose(ex.sde2, 'model-answer')) },
        { id: 'senior', label: 'What a senior adds', html: String(L.prose(ex.senior, 'model-answer')) },
      ] });
      const demo = (ex.tabs || []).length ? html`<div class="wt-demo"><h3 class="wt-h" id="wt-demo">${icon('terminal', { size: 18 })}Runnable demonstration</h3>
        ${ex.intro ? L.prose(ex.intro, 'ex-intro') : ''}${L.exampleTabs(ex.tabs, { id: `${lesson.id}-ex` })}${ex.after ? L.prose(ex.after, 'ex-after') : ''}</div>` : '';
      const inner = html`<p class="part-sub">What a strong candidate says and draws in 45 minutes, then what a senior candidate adds.</p>${tabs}${demo}`;
      return { body: independent(lesson) && !firstOpen(lesson) ? cover(inner, 'The model answer') : inner };
    },

    tryit(lesson) {
      const all = lesson.tryit || [];
      const ind = independent(lesson);
      const dq = designTask(lesson);
      const qs = ind && dq ? all.filter((q) => q !== dq) : all;
      const needTimer = dq && !SD.widgets.has('canvas') && !(SD.canvas && SD.canvas.open) && !ind;
      const g = gatesOf(lesson.id).first;
      return {
        sub: dq ? `A timed design${dq.minutes ? ` (${dq.minutes} minutes)` : ''} on the canvas, then shorter tasks. Commit before the reveal: the model answer opens only after you commit.` : 'Commit an answer before the reveal.',
        body: html`${ind && dq ? html`<div class="tryit-first">${icon('pen', { size: 18 })}<p>${g ? html`The timed design is the <a href="#design-first">Design it first</a> step at the top of the page (${g === 'committed' ? 'committed' : 'skipped'}).` : html`Start with <a href="#design-first">Design it first</a> at the top of the page: the timed design comes before reading.`}</p></div>` : ''}
          ${needTimer ? html`<div class="tryit-timer" data-tryit-timer></div>` : ''}
          ${L.lastAttemptLine(`${lesson.id}-tryit`)}<div class="tryit-quiz" data-quiz-host="tryit"></div>`,
        mount(rootEl, handles) {
          const el = rootEl.querySelector('[data-quiz-host="tryit"]');
          if (needTimer) handles.push(L.countdown(rootEl.querySelector('[data-tryit-timer]'), { id: `${lesson.id}-design`, minutes: dq.minutes || 25, label: 'Timed design' }));
          if (!qs.length) { el.innerHTML = ''; return; }
          handles.push(L.mountQuiz(el, qs, { id: `${lesson.id}-tryit`, mode: 'list', lessonId: lesson.id, onResult: (q, r) => L.recordTried(lesson.id, q, r) }));
        },
      };
    },

    afterRender(rootEl, lesson, ctx, handles) {
      const onClick = (e) => {
        const b = e.target.closest('[data-act="dd-commit"], [data-act="dd-skip"], [data-act="gate-commit"], [data-act="gate-skip"]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'dd-commit' || act === 'dd-skip') {
          const key = b.dataset.key;
          const box = rootEl.querySelector(`[data-gate-box="${key}"]`);
          const ta = box.querySelector('textarea');
          if (act === 'dd-commit' && !ta.value.trim()) { const m = box.querySelector('.q-msg'); m.textContent = 'Write something first: a committed answer is what makes the reveal useful.'; m.classList.add('is-warn'); ta.focus(); return; }
          setGate(lesson.id, key, act === 'dd-commit' ? 'committed' : 'skipped', act === 'dd-commit' ? ta.value.trim() : null);
          const body = rootEl.querySelector(`[data-gated-dd="${key}"]`);
          body.hidden = false;
          SD.embeds.hydrate(body);
          box.classList.add('is-open');
          const mine = act === 'dd-commit' ? html`<div class="dd-mine"><p class="dd-mine-title">Your answer</p><p class="dd-mine-text">${ta.value.trim()}</p></div>` : html`<p class="dd-skipped muted small">${icon('eye', { size: 14 })} You chose to read the answer first.</p>`;
          U.$$('textarea, .btn-row', box).forEach((x) => x.remove());
          box.insertAdjacentHTML('beforeend', String(mine));
          body.setAttribute('tabindex', '-1');
          body.focus({ preventScroll: true });
          SD.ui.announce('The deep dive is open.');
        } else if (act === 'gate-commit') {
          const area = rootEl.querySelector('[data-df-canvas]');
          if (area && area.dataset.widget === '0') {
            const ta = area.querySelector('textarea');
            const msg = rootEl.querySelector('.df-actions .q-msg');
            if (!ta.value.trim()) { msg.textContent = 'Write your design first, or choose Show anyway.'; msg.classList.add('is-warn'); ta.focus(); return; }
            unlockFirst(rootEl, lesson, 'committed', ta.value.trim());
          } else unlockFirst(rootEl, lesson, 'committed');
        } else if (act === 'gate-skip') {
          unlockFirst(rootEl, lesson, 'skipped');
        }
      };
      rootEl.addEventListener('click', onClick);
      handles.push({ destroy() { rootEl.removeEventListener('click', onClick); } });
      // The Session screen links "Design it first" to #part-tryit: while the gate is open, land on the gate instead.
      if (independent(lesson) && !gatesOf(lesson.id).first && ctx && ctx.anchor === 'part-tryit') {
        setTimeout(() => { const g = document.getElementById('design-first'); if (g) g.scrollIntoView({ block: 'start' }); }, 60);
      }
    },
  };

  function unlockFirst(rootEl, lesson, value, text) {
    if (gatesOf(lesson.id).first) return;
    setGate(lesson.id, 'first', value, text != null ? text : null);
    U.$$('[data-gated="first"]', rootEl).forEach((x) => { x.hidden = false; SD.embeds.hydrate(x); });
    U.$$('[data-veil="first"]', rootEl).forEach((x) => x.remove());
    SD.ui.toast(value === 'committed' ? 'Design committed. The design and the model answer are open below.' : 'Shown anyway: logged as skipped. Try the timed design again any time.', value === 'committed' ? 'ok' : 'neutral');
    const box = rootEl.querySelector('#design-first');
    if (box) {
      box.classList.add('is-done');
      const head = box.querySelector('.card-head');
      if (head && !head.querySelector('.badge')) head.insertAdjacentHTML('beforeend', String(SD.ui.badge(value === 'committed' ? 'Committed' : 'Skipped', value === 'committed' ? 'ok' : 'neutral', { icon: value === 'committed' ? 'check' : 'arrow-right' })));
      const acts = box.querySelector('.df-actions');
      if (acts) acts.innerHTML = String(html`<p class="card-sub">${value === 'committed' ? 'Committed. Compare your design with the sections below.' : 'You chose to read first.'}</p>${SD.ui.button({ label: 'Read the design', href: '#part-how', kind: 'secondary', size: 'sm', icon: 'arrow-right' })}`);
      const ta = box.querySelector('[data-df-canvas] textarea');
      if (ta) ta.readOnly = true;
    }
    rootEl.dispatchEvent(new CustomEvent('sd:retoc'));
  }

  L.kinds.walkthrough = W;
  L.estimatesBlock = estimatesBlock;
})(typeof window !== 'undefined' ? window : globalThis);

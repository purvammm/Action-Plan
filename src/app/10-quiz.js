/* SD.quiz: one engine for every question (ARCHITECTURE §7, AUTHORING §6).
   check(question, answer) is pure (Node unit tests use it). render(el, questions, opts) runs a quiz:
   the learner commits before any reveal, every option explains itself, wrong answers offer "Make a card",
   "Retry incorrect" re-asks only the misses, and attempts are saved to quizzes[quizId] (last 10 kept).
   Quiz id conventions: "<moduleId>-quiz", "<lessonId>-quick", "<lessonId>-tryit", "<reviewId>", "<checkpointId>",
   "place-<moduleId>", "weekly-<year>-w<NN>", "catchup-<date>", "sprint-<NN>" (estimation sprints). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw, textOf } = U;
  const KEEP = 10;
  const TYPE_LABEL = {
    single: 'Single answer', multi: 'Multiple answers', order: 'Put in order', match: 'Match the pairs', text: 'Short answer',
    number: 'Number', estimate: 'Estimate', open: 'Open answer', design: 'Design task', code: 'Code task',
  };
  const TASK_LABEL = { predict: 'Predict the output', fill: 'Fill the blank', fixbug: 'Fix the bug', order: 'Put the steps in order', command: 'Write the command', choose: 'Choose the design' };
  const SELF = { open: 'Self-checked', design: 'Self-checked', code: 'Self-checked (local run)' };

  // ------------------------------------------------------------------ pure checking
  const round2 = (x) => Math.round(x * 100) / 100;
  /** Reads a Surefire summary ("Tests run: 12, Failures: 0, Errors: 0, Skipped: 0", last one wins) or a verify PASS/FAIL line. */
  function parseSummary(text) {
    const s = String(text == null ? '' : text);
    const re = /Tests run:\s*(\d+),\s*Failures:\s*(\d+),\s*Errors:\s*(\d+)(?:,\s*Skipped:\s*(\d+))?/gi;
    let m;
    let last = null;
    while ((m = re.exec(s))) last = m;
    if (last) return { kind: 'surefire', run: Number(last[1]), failures: Number(last[2]), errors: Number(last[3]), skipped: last[4] != null ? Number(last[4]) : 0, line: last[0] };
    const lines = s.split(/\r?\n/).map((l) => l.replace(/^\[\w+\]\s*/, '').trim()).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (/^PASS\b/.test(lines[i])) return { kind: 'verify', pass: true, line: lines[i] };
      if (/^FAIL\b/.test(lines[i])) return { kind: 'verify', pass: false, line: lines[i] };
    }
    return null;
  }
  /** The model value of an estimate question: SDEstimator.compute(inputs or preset)[ask], else the question's own value. */
  function estimateModel(q, course) {
    const E = root.SDEstimator;
    const C = course || SD.C || {};
    let inputs = q.inputs;
    if (!inputs && q.preset && C.presets && C.presets[q.preset]) inputs = C.presets[q.preset].inputs;
    if (E && typeof E.compute === 'function' && inputs && q.ask) {
      try {
        const out = E.compute(inputs);
        let v = out && out[q.ask];
        if (v && typeof v === 'object' && 'value' in v) v = v.value;
        if (Number.isFinite(v)) {
          const formulas = Array.isArray(out.formulas) ? out.formulas.filter((f) => f && (f.name === q.ask)) : [];
          return { value: v, source: 'estimator', formulas };
        }
      } catch (e) { /* fall back to the question's value */ }
    }
    const fb = [q.answer, q.value, q.expect && q.ask ? q.expect[q.ask] : undefined].find((x) => x != null && Number.isFinite(Number(x)));
    return fb != null ? { value: Number(fb), source: 'question', formulas: [] } : null;
  }
  function within(v, target, tol) {
    if (!Number.isFinite(v) || !Number.isFinite(target)) return false;
    const t = typeof tol === 'number' ? { rel: tol } : tol || { rel: 0.01 };
    const eps = 1e-9 * Math.max(1, Math.abs(target));
    if (t.abs != null) return Math.abs(v - target) <= Number(t.abs) + eps;
    if (t.factor != null) {
      const f = Number(t.factor);
      if (target === 0) return Math.abs(v) <= eps;
      const r = v / target;
      return r > 0 && r >= 1 / f - 1e-9 && r <= f + 1e-9;
    }
    return Math.abs(v - target) <= Math.abs(target) * Number(t.rel != null ? t.rel : 0.01) + eps;
  }
  const correctIdx = (q) => (q.options || []).map((o, i) => (o && o.correct ? i : -1)).filter((i) => i >= 0);
  function textMatches(q, a) {
    const s = String(a == null ? '' : a).trim();
    if (!s) return false;
    const n = U.normAnswer(s);
    if (n && (q.accept || []).some((x) => U.normAnswer(x) === n)) return true;
    if (q.pattern) {
      try { if (new RegExp(q.pattern, 'i').test(s)) return true; } catch (e) { /* invalid pattern: ignore */ }
    }
    return false;
  }
  /** → { ok, points (0–1), partial, …details }. `ok: null` means it could not be checked (excluded from the score). */
  function check(q, a, course) {
    const R = (ok, points, extra) => Object.assign({ ok, points: round2(points), partial: !ok && points > 0 }, extra || {});
    switch (q && q.type) {
      case 'single': {
        const i = a == null || a === '' ? -1 : Number(a);
        const opt = (q.options || [])[i];
        const ok = !!(opt && opt.correct);
        return R(ok, ok ? 1 : 0, { correct: correctIdx(q) });
      }
      case 'multi': {
        const sel = new Set((Array.isArray(a) ? a : []).map(Number));
        const cor = correctIdx(q);
        const tp = cor.filter((i) => sel.has(i)).length;
        const fp = [...sel].filter((i) => !cor.includes(i)).length;
        const ok = cor.length > 0 && tp === cor.length && fp === 0;
        return R(ok, cor.length ? Math.max(0, (tp - fp) / cor.length) : 0, { correct: cor, right: tp, wrongPicks: fp, need: cor.length });
      }
      case 'order': {
        const n = (q.items || []).length;
        const arr = Array.isArray(a) ? a.map(Number) : [];
        const right = arr.filter((v, i) => v === i).length;
        return R(n > 0 && right === n, n ? right / n : 0, { right, n });
      }
      case 'match': {
        const n = (q.pairs || []).length;
        const arr = Array.isArray(a) ? a.map(Number) : [];
        const right = arr.filter((v, i) => v === i).length;
        return R(n > 0 && right === n, n ? right / n : 0, { right, n });
      }
      case 'text': {
        const ok = textMatches(q, a);
        return R(ok, ok ? 1 : 0);
      }
      case 'number': {
        const v = U.parseNumber(a, q.unit);
        const ok = within(v, Number(q.answer), q.tolerance);
        return R(ok, ok ? 1 : 0, { value: v, target: Number(q.answer) });
      }
      case 'estimate': {
        const v = U.parseNumber(a, q.unit);
        const model = estimateModel(q, course);
        if (!model) return { ok: null, points: 0, partial: false, excluded: true, value: v, model: null };
        const ok = Number.isFinite(v) && v >= model.value / 2 && v <= model.value * 2;
        return R(ok, ok ? 1 : 0, { value: v, model, ratio: Number.isFinite(v) && model.value ? v / model.value : null });
      }
      case 'open':
      case 'design': {
        const r = a && typeof a === 'object' ? a.rating : a;
        const pts = r === 1 || r === 0.5 || r === 0 ? r : 0;
        return R(pts === 1, pts, { selfChecked: true });
      }
      case 'code': {
        const p = parseSummary(a && typeof a === 'object' ? a.text : a);
        if (!p) return { ok: false, points: 0, partial: false, invalid: true, selfChecked: 'local' };
        const em = /Tests run:\s*(\d+)/i.exec(String(q.expect || ''));
        const need = em ? Number(em[1]) : 0;
        const ok = p.kind === 'verify' ? p.pass : p.run > 0 && p.failures === 0 && p.errors === 0 && p.run >= need;
        return R(ok, ok ? 1 : 0, { summary: p, need, selfChecked: 'local' });
      }
      default:
        return { ok: null, points: 0, partial: false, excluded: true, unknown: true };
    }
  }
  const fmtQty = (n) => {
    if (!Number.isFinite(n)) return '–';
    const a = Math.abs(n);
    if (a >= 1e12) return `${U.fmtNum(n / 1e12, 2)} trillion`;
    if (a >= 1e9) return `${U.fmtNum(n / 1e9, 2)} billion`;
    if (a >= 1e6) return `${U.fmtNum(n / 1e6, 2)} million`;
    return U.fmtNum(n, a < 10 ? 3 : a < 1000 ? 2 : 0);
  };
  /** Plain text of the right answer (for reveals and flashcards). */
  function correctText(q, course) {
    switch (q.type) {
      case 'single': return textOf(((q.options || []).find((o) => o.correct) || {}).text);
      case 'multi': return (q.options || []).filter((o) => o.correct).map((o) => textOf(o.text)).join('; ');
      case 'order': return (q.items || []).map(textOf).join(' → ');
      case 'match': return (q.pairs || []).map((p) => `${textOf(p.left)} → ${textOf(p.right)}`).join('; ');
      case 'text': return (q.accept || [])[0] || '';
      case 'number': return `${fmtQty(Number(q.answer))}${q.unit ? ' ' + q.unit : ''}`;
      case 'estimate': { const m = estimateModel(q, course); return m ? `About ${fmtQty(m.value)}${q.unit ? ' ' + q.unit : ''}` : ''; }
      case 'open': case 'design': return textOf(q.model).slice(0, 400);
      case 'code': return q.expect || 'All tests pass';
      default: return '';
    }
  }
  const explanationOf = (q) => q.why || q.explain || (((q.options || []).find((o) => o.correct) || {}).why) || '';

  // ------------------------------------------------------------------ attempts
  const D = () => SD.store.data;
  const quiz = {
    TYPE_LABEL, TASK_LABEL, check, parseSummary, estimateModel, correctText, within, fmtQty,
    attempts: (id) => (D().quizzes[id] || []).slice(),
    latest(id) { const a = D().quizzes[id] || []; for (let i = a.length - 1; i >= 0; i--) if (!a[i].retry) return a[i]; return a[a.length - 1] || null; },
    save(id, attempt) {
      SD.store.update((d) => {
        const arr = d.quizzes[id] || (d.quizzes[id] = []);
        arr.push(attempt);
        if (arr.length > KEEP) arr.splice(0, arr.length - KEEP);
      }, { quiz: id });
    },
    /** Where a quiz lives (for "Retry" links). */
    routeFor(id) {
      const s = String(id);
      let m;
      if ((m = /^(m\d\d)-quiz$/.exec(s))) return `#/quiz/${s}`;
      if ((m = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(s))) return `#/learn/${m[2]}/${m[1]}`;
      if (/^m\d\d-review$/.test(s)) return `#/review/${s}`;
      if (/^m\d\d-checkpoint$/.test(s)) return `#/checkpoint/${s}`;
      if (/^weekly-/.test(s)) return '#/practice/weekly';
      if (/^place-m\d\d$/.test(s)) return '#/welcome';
      if (/^sprint-\d+$/.test(s)) return `#/practice/sprints/${s}`;
      if (/^catchup-/.test(s)) return '#/session/catchup';
      return `#/quiz/${s}`;
    },
    /** A readable name for a quiz id: "Module 3 quiz", "Lesson 3.4 quick questions", "Module 3 review quiz",
        "Phase 1 checkpoint test", "Weekly mixed quiz, week 2", "Estimation sprint 1: SangamLink at launch", … */
    titleFor(id) {
      const s = String(id);
      const C = SD.C || {};
      let m;
      const mod = (mid) => (C.modules || []).find((x) => x.id === mid) || null;
      const modNum = (mid) => { const x = mod(mid); return x ? x.num : Number(mid.slice(1)); };
      if ((m = /^(m\d\d)-quiz$/.exec(s))) return `Module ${modNum(m[1])} quiz`;
      if ((m = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(s))) {
        const l = (SD.sessions && SD.sessions.lessonInfo ? SD.sessions.lessonInfo(m[1]) : null) || (C.lessons && C.lessons[m[1]]) || null;
        return `Lesson ${l && l.num ? l.num : m[1]} ${m[3] === 'quick' ? 'quick questions' : 'Try it'}`;
      }
      // The review's mixed quiz and the checkpoint's test are saved under the page id; name the quiz, not the page.
      if (/^m\d\d-review$/.test(s)) return `Module ${modNum(s.slice(0, 3))} review quiz`;
      if (/^m\d\d-checkpoint$/.test(s)) {
        const ph = (C.phases || []).find((p) => p && p.checkpoint === s);
        return ph && ph.num != null ? `Phase ${ph.num} checkpoint test` : `Checkpoint test (module ${modNum(s.slice(0, 3))})`;
      }
      if ((m = /^weekly-(\d+)-w(\d+)$/.exec(s))) return `Weekly mixed quiz, week ${Number(m[2])}`;
      if ((m = /^place-(m\d\d)$/.exec(s))) return `Placement: module ${modNum(m[1])}`;
      if ((m = /^catchup-(\d{4}-\d{2}-\d{2})$/.exec(s))) return `Catch-up quiz, ${U.fmtShort(m[1])}`;
      if (/^catchup-/.test(s)) return 'Catch-up quiz';
      if ((m = /^sprint-(\d+)$/.exec(s))) {
        // Sprint presets are titled "Sprint 1: SangamLink at launch" in presets.yaml.
        const p = C.presets && C.presets[s];
        const what = p && p.title ? String(p.title).replace(/^sprint\s*\d+\s*[:.\-–]\s*/i, '').trim() : '';
        return `Estimation sprint ${Number(m[1])}${what ? `: ${what}` : ''}`;
      }
      return s;
    },
    /** Creates a flashcard from a missed question. → { id, existed } */
    makeCard(q, quizId) {
      const exp = textOf(explanationOf(q));
      const back = [correctText(q), exp].filter(Boolean).join(' — ');
      return SD.srs.addUser({ front: textOf(q.q || q.prompt).slice(0, 300), back: back.slice(0, 700), source: `quiz:${quizId}/${q.id}` });
    },
  };

  function compactAnswer(q, a) {
    if (a == null) return null;
    if (q.type === 'open' || q.type === 'design') {
      const c = { r: a.rating, t: String(a.text || '').slice(0, 200) };
      if (a.minutes != null) c.min = Math.round(a.minutes * 10) / 10;   // canvas timer minutes at the commit
      return c;
    }
    if (q.type === 'code') { const p = parseSummary(a.text); return p ? p.line.slice(0, 120) : String(a.text || '').slice(0, 80); }
    if (Array.isArray(a)) return a;
    if (typeof a === 'number') return a;
    return String(a).slice(0, 80);
  }

  // ------------------------------------------------------------------ one question
  /** Renders one question into host. o: { quizId, n, total, rand, onCommit(result, answer), onNext(), nextLabel, lessonId } */
  function mountQuestion(host, q, o) {
    o = o || {};
    const id = U.uid('q');
    const type = q.type;
    const rand = o.rand || U.rng(`${o.quizId}/${q.id}`);
    const st = { committed: false, answer: undefined, result: null, rating: null, carded: false };
    const n = (q.items || []).length;
    let order = U.shuffle(Array.from({ length: n }, (_, i) => i), rand);
    if (n > 1 && order.every((v, i) => v === i)) order = order.slice(1).concat(order[0]);
    const perm = U.shuffle(Array.from({ length: (q.pairs || []).length }, (_, i) => i), rand);
    // Design questions with the canvas: the canvas owns Commit and the model answer (with the checklist in its
    // Check tab); the question records the commit through ctx.onCommit and asks only for the self-rating.
    let useCanvas = type === 'design' && SD.widgets && SD.widgets.has('canvas');
    const canvasId = `${o.quizId}--${q.id}`;
    let widget = null;

    const badges = [];
    if (q.task && TASK_LABEL[q.task]) badges.push(SD.ui.badge(TASK_LABEL[q.task], 'blue'));
    badges.push(SD.ui.badge(TYPE_LABEL[type] || type, 'neutral'));
    if (SELF[type]) badges.push(SD.ui.badge(SELF[type], 'outline', { icon: 'eye' }));
    if (q.minutes) badges.push(SD.ui.badge(`${q.minutes} min`, 'outline', { icon: 'clock' }));

    function bodyHTML() {
      switch (type) {
        case 'single':
        case 'multi': {
          const input = type === 'single' ? 'radio' : 'checkbox';
          return html`${type === 'multi' ? html`<p class="q-hint" id="${id}-hint">Choose all that apply.</p>` : ''}
            <div class="q-options" role="${type === 'single' ? 'radiogroup' : 'group'}" aria-labelledby="${id}-stem"${raw(type === 'multi' ? ` aria-describedby="${id}-hint"` : '')}>
            ${(q.options || []).map((op, i) => html`<label class="q-opt" data-i="${i}"><input type="${input}" name="${id}" value="${i}"><span class="q-tick" aria-hidden="true"></span>
              <span class="q-opt-body"><span class="q-opt-text">${raw(op.text)}</span><span class="q-flag"></span><span class="q-why" hidden>${raw(op.why || '')}</span></span></label>`)}</div>`;
        }
        case 'order':
          return html`<p class="q-hint" id="${id}-hint">Move the items into the right order with the arrow buttons, or focus an item and press Alt with the up or down arrow key.</p>
            <ol class="q-order" aria-labelledby="${id}-stem" aria-describedby="${id}-hint">${orderItems()}</ol>`;
        case 'match':
          return html`<p class="q-hint">Choose the matching item for each row.</p><div class="q-match">${(q.pairs || []).map((p, i) => html`<div class="q-match-row" data-i="${i}">
            <span class="q-match-left" id="${id}-l${i}">${raw(p.left)}</span>
            <span class="q-match-arrow" aria-hidden="true">${SD.ui.icon('arrow-right', { size: 16 })}</span>
            <select class="select q-match-select" aria-labelledby="${id}-l${i}" data-i="${i}"><option value="">Choose…</option>${perm.map((k) => html`<option value="${k}">${textOf(q.pairs[k].right)}</option>`)}</select>
            <span class="q-match-fix" hidden></span></div>`)}</div>`;
        case 'text':
          return html`<div class="field q-field"><label class="visually-hidden" for="${id}-in">Your answer</label>
            <input class="input" id="${id}-in" type="text" autocomplete="off" spellcheck="false" aria-describedby="${id}-stem" placeholder="Type your answer"></div>`;
        case 'number':
        case 'estimate':
          return html`<div class="field q-field"><label class="visually-hidden" for="${id}-in">${type === 'estimate' ? 'Your estimate' : 'Your answer'}</label>
            <div class="input-group"><input class="input" id="${id}-in" type="text" inputmode="decimal" autocomplete="off" aria-describedby="${id}-stem ${id}-nh" placeholder="${type === 'estimate' ? 'Your estimate' : 'A number'}">${q.unit ? html`<span class="input-addon">${q.unit}</span>` : ''}</div>
            <p class="field-hint" id="${id}-nh">${type === 'estimate' ? 'Commit a number first. It counts when it is within a factor of two of the model value.' : 'Numbers such as 2,500, 2.5k, 1.5 lakh or 3e6 are fine.'}</p></div>`;
        case 'open':
          return html`<div class="field q-field"><label class="field-label" for="${id}-in">Your answer</label>
            <textarea class="textarea" id="${id}-in" rows="5" placeholder="Write your answer, then commit to see the model answer."></textarea></div>`;
        case 'design':
          return useCanvas
            ? html`<div class="q-canvas" data-testid="q-canvas"></div>`
            : html`<div class="field q-field"><label class="field-label" for="${id}-in">Your design</label>
              <textarea class="textarea" id="${id}-in" rows="8" placeholder="Components, data flow, the key numbers, the data model and the biggest risk."></textarea>
              <p class="field-hint">Sketch on paper if that helps, then write the outline here. The model answer opens after you commit.</p></div>`;
        case 'code': {
          const files = q.starter && SD.files ? SD.files.under(q.starter) : {};
          const count = Object.keys(files).length;
          return html`<div class="q-code-setup">${count
            ? SD.ui.button({ label: `Download the starter (.zip, ${U.plural(count, 'file')})`, icon: 'download', kind: 'secondary', act: 'q-starter' })
            : q.starter ? html`<p class="q-hint">Starter: <code>${q.starter}</code> in the course repository.</p>` : ''}
            ${q.expect ? html`<p class="q-hint">Expected: <code>${q.expect}</code></p>` : ''}</div>
            <div class="field q-field"><label class="field-label" for="${id}-in">Paste the test summary</label>
            <textarea class="textarea mono" id="${id}-in" rows="4" spellcheck="false" placeholder="Tests run: 12, Failures: 0, Errors: 0, Skipped: 0"></textarea>
            <p class="field-hint">Run the build on your machine and paste the line that starts with “Tests run:” or the final PASS line of the verify script.</p></div>`;
        }
        default:
          return html`<p class="q-hint">This question type (${String(type)}) is not supported.</p>`;
      }
    }
    function orderItems() {
      return order.map((k, pos) => html`<li class="q-order-item" data-k="${k}" tabindex="0" aria-label="${pos + 1}. ${textOf(q.items[k])}">
        <span class="q-order-pos" aria-hidden="true">${pos + 1}</span><span class="q-order-text">${raw(q.items[k])}</span><span class="q-order-fix" hidden></span>
        <span class="q-order-btns"><button type="button" class="btn btn-ghost btn-icon btn-sm" data-move="up" aria-label="Move up: ${textOf(q.items[k])}"${raw(pos === 0 ? ' disabled' : '')}>${SD.ui.icon('arrow-up', { size: 16 })}</button>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-move="down" aria-label="Move down: ${textOf(q.items[k])}"${raw(pos === n - 1 ? ' disabled' : '')}>${SD.ui.icon('arrow-down', { size: 16 })}</button></span></li>`);
    }

    const commitButton = () => html`<button type="submit" class="btn btn-primary" data-q="commit" data-testid="q-commit">${type === 'design' || type === 'open' ? 'Commit and show the model' : type === 'code' ? 'Check the summary' : 'Check answer'}</button>`;
    const canvasHint = () => html`<p class="q-hint q-canvas-hint" data-q="canvas-hint">When your design is ready, press <strong>Commit</strong> on the canvas. The model answer opens there; then rate your attempt here.</p>`;
    host.innerHTML = String(html`<form class="q" data-type="${type}" data-qid="${q.id}" novalidate data-testid="question">
      <div class="q-head">${o.total > 1 ? html`<span class="q-count">Question ${o.n} of ${o.total}</span>` : ''}<span class="q-badges">${badges}</span></div>
      <div class="q-stem prose" id="${id}-stem" tabindex="-1">${raw(q.q || '')}</div>
      ${q.prompt ? html`<div class="q-prompt prose">${raw(q.prompt)}</div>` : ''}
      <div class="q-body">${bodyHTML()}</div>
      <div class="q-feedback" id="${id}-fb" aria-live="polite"></div>
      <div class="q-actions">${useCanvas ? canvasHint() : commitButton()}
        <span class="q-msg" role="status"></span></div></form>`);
    const form = host.querySelector('form');
    const fb = form.querySelector('.q-feedback');
    const msg = form.querySelector('.q-msg');

    if (useCanvas) {
      widget = SD.widgets.mount(form.querySelector('.q-canvas'), 'canvas', {
        id: canvasId, task: { prompt: q.prompt || q.q, minutes: q.minutes, checklist: q.checklist, model: q.model, first: !!q.first },
      }, { lessonId: o.lessonId, onCommit: (info) => canvasCommitted(info) });
      const editor = widget && widget.handle;
      if (!editor) {
        // The canvas could not start: answer in the text box with the question's own commit button instead.
        if (widget) widget.destroy();
        widget = null;
        useCanvas = false;
        form.querySelector('.q-body').innerHTML = String(bodyHTML());
        form.querySelector('[data-q="canvas-hint"]').outerHTML = String(commitButton());
      }
    }
    const input = form.querySelector(`#${id}-in`);
    if (useCanvas && widget.handle.isCommitted && widget.handle.isCommitted()) {
      // Committed on an earlier visit (the drawing is saved and its model is open): only the rating is left.
      const m = widget.handle.model ? widget.handle.model() : {};
      canvasCommitted({ id: canvasId, committed: m.committed, minutes: m.minutes, earlier: true });
    }

    function readAnswer() {
      switch (type) {
        case 'single': { const c = form.querySelector('input:checked'); return c ? Number(c.value) : null; }
        case 'multi': return U.$$('input:checked', form).map((c) => Number(c.value));
        case 'order': return order.slice();
        case 'match': return U.$$('.q-match-select', form).map((s) => (s.value === '' ? -1 : Number(s.value)));
        case 'text': case 'number': case 'estimate': return input.value;
        case 'open': case 'design': return { text: input ? input.value : '', rating: null };
        case 'code': return { text: input.value };
        default: return null;
      }
    }
    function missing(a) {
      if (type === 'single') return a == null ? 'Choose an answer first.' : '';
      if (type === 'multi') return a.length ? '' : 'Choose at least one answer.';
      if (type === 'match') return a.some((v) => v < 0) ? 'Match every row first.' : '';
      if (type === 'text') return String(a).trim() ? '' : 'Type an answer first.';
      if (type === 'number' || type === 'estimate') return Number.isFinite(U.parseNumber(a, q.unit)) ? '' : 'Enter a number (for example 2,500 or 2.5k).';
      if (type === 'open' || (type === 'design' && !useCanvas)) return String(a.text).trim() ? '' : 'Write something first: committing to an answer is what makes the model answer useful.';
      if (type === 'code') return parseSummary(a.text) ? '' : 'Paste the line that starts with “Tests run:” or the final PASS line.';
      return '';
    }
    function lock() {
      U.$$('input, select, textarea', form).forEach((x) => { if (type === 'open' || type === 'design' || type === 'code') x.readOnly = true; else x.disabled = true; });
      U.$$('[data-move]', form).forEach((b) => { b.disabled = true; });
      U.$$('.q-order-item', form).forEach((li) => li.removeAttribute('tabindex'));
      const c = form.querySelector('[data-q="commit"]');
      if (c) c.remove();
    }
    function commit() {
      const a = readAnswer();
      const m = missing(a);
      if (m) { msg.textContent = m; msg.classList.add('is-warn'); return; }
      msg.textContent = '';
      st.committed = true;
      st.answer = a;
      lock();
      if (type === 'open' || type === 'design') { revealSelf(); return; }
      st.result = check(q, a);
      reveal();
      finish();
    }
    /** The canvas reported its commit (ctx.onCommit): record it and ask for the rating. Nothing is locked, so the
        drawing stays editable. info: { id, committed, minutes, earlier } */
    function canvasCommitted(info) {
      if (st.committed) return;
      const i = info || {};
      st.committed = true;
      st.answer = { text: '', rating: null, canvas: canvasId, minutes: Number.isFinite(Number(i.minutes)) && i.minutes != null ? Number(i.minutes) : null };
      const hint = form.querySelector('[data-q="canvas-hint"]');
      if (hint) hint.remove();
      const lost = !document.activeElement || document.activeElement === document.body;
      revealSelf({ focus: !i.earlier && lost });
    }
    function verdict(r) {
      if (r.excluded) return html`<p class="q-verdict is-info">${SD.ui.icon('info', { size: 20 })}<span>This estimate cannot be checked in this build: the estimator script is missing. It is not counted.</span></p>`;
      const self = SELF[type] ? html` <span class="q-self">${SELF[type]}</span>` : '';
      if (r.ok) return html`<p class="q-verdict is-ok">${SD.ui.icon('check-circle', { size: 20 })}<span><strong>Correct.</strong>${self}</span></p>`;
      if (r.partial) {
        const detail = type === 'multi' ? `${r.right} of ${r.need} correct choices${r.wrongPicks ? `, ${r.wrongPicks} wrong` : ''}` : r.n ? `${r.right} of ${r.n} in the right place` : `${Math.round(r.points * 100)}%`;
        return html`<p class="q-verdict is-partial">${SD.ui.icon('half-circle', { size: 20 })}<span><strong>Partly right:</strong> ${type === 'match' ? `${r.right} of ${r.n} pairs` : detail}.${self}</span></p>`;
      }
      return html`<p class="q-verdict is-wrong">${SD.ui.icon('x', { size: 20 })}<span><strong>Not quite.</strong>${self}</span></p>`;
    }
    function reveal() {
      const r = st.result;
      const a = st.answer;
      const parts = [verdict(r)];
      if (type === 'single' || type === 'multi') {
        const chosen = new Set(type === 'single' ? [a] : a);
        U.$$('.q-opt', form).forEach((lab) => {
          const i = Number(lab.dataset.i);
          const op = q.options[i] || {};
          const picked = chosen.has(i);
          lab.classList.add(op.correct ? 'is-correct' : picked ? 'is-wrong' : 'is-other');
          if (picked) lab.classList.add('is-chosen');
          const flag = lab.querySelector('.q-flag');
          flag.textContent = op.correct ? (picked ? 'Your answer: correct' : 'Correct answer') : picked ? 'Your answer: not correct' : '';
          const why = lab.querySelector('.q-why');
          if (why.innerHTML.trim()) why.hidden = false;
        });
      } else if (type === 'order') {
        U.$$('.q-order-item', form).forEach((li, pos) => {
          const k = Number(li.dataset.k);
          li.classList.add(k === pos ? 'is-correct' : 'is-wrong');
          const fix = li.querySelector('.q-order-fix');
          fix.hidden = false;
          fix.textContent = k === pos ? 'Right place' : `Belongs at ${k + 1}`;
        });
        if (!r.ok) parts.push(html`<div class="q-reveal"><p class="q-reveal-title">The right order</p><ol class="q-correct-list">${q.items.map((it) => html`<li>${raw(it)}</li>`)}</ol></div>`);
      } else if (type === 'match') {
        U.$$('.q-match-row', form).forEach((row) => {
          const i = Number(row.dataset.i);
          const ok = a[i] === i;
          row.classList.add(ok ? 'is-correct' : 'is-wrong');
          const fix = row.querySelector('.q-match-fix');
          fix.hidden = false;
          fix.innerHTML = String(ok ? html`${SD.ui.icon('check', { size: 14 })} Right` : html`${SD.ui.icon('x', { size: 14 })} Answer: ${raw(q.pairs[i].right)}`);
          if (q.pairs[i].why) fix.insertAdjacentHTML('beforeend', `<span class="q-pair-why">${q.pairs[i].why}</span>`);
        });
      } else if (type === 'text') {
        if (!r.ok && (q.accept || []).length) parts.push(html`<p class="q-reveal">Accepted answer${q.accept.length > 1 ? 's' : ''}: ${q.accept.map((x, i) => html`${i ? ', ' : ''}<strong>${x}</strong>`)}</p>`);
      } else if (type === 'number') {
        const tol = q.tolerance || { rel: 0.01 };
        const tolText = tol.abs != null ? `± ${fmtQty(Number(tol.abs))}` : tol.factor != null ? `within a factor of ${tol.factor}` : `± ${Math.round(Number(tol.rel != null ? tol.rel : 0.01) * 100)}%`;
        parts.push(html`<p class="q-reveal">Model answer: <strong>${fmtQty(Number(q.answer))}${q.unit ? ' ' + q.unit : ''}</strong> (accepted ${tolText}). You entered ${fmtQty(r.value)}.</p>`);
      } else if (type === 'estimate' && r.model) {
        parts.push(estimateReveal(r));
      } else if (type === 'code') {
        const p = r.summary;
        parts.push(html`<p class="q-reveal">${p.kind === 'surefire' ? `Tests run: ${p.run}, failures: ${p.failures}, errors: ${p.errors}, skipped: ${p.skipped}.` : p.line}${r.need && p.kind === 'surefire' && p.run < r.need ? ` The reference build runs ${r.need} tests: check that every test class ran.` : ''}</p>`);
      }
      if (q.why && type !== 'single' && type !== 'multi') parts.push(html`<div class="q-explain prose">${raw(q.why)}</div>`);
      if (q.explain) parts.push(html`<div class="q-explain prose">${raw(q.explain)}</div>`);
      fb.innerHTML = String(html`${parts}`);
    }
    function estimateReveal(r) {
      const v = r.value;
      const m = r.model.value;
      const lo = m / 8;
      const hi = m * 8;
      const pos = (x) => (x > 0 ? U.clamp((Math.log(x) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)), 0, 1) * 100 : 0);
      const unit = q.unit ? ' ' + q.unit : '';
      return html`<div class="q-reveal est">
        <p>Model value: <strong>${fmtQty(m)}${unit}</strong>${r.model.source === 'estimator' ? ' (from the estimator, real arithmetic)' : ''}. Accepted band: ${fmtQty(m / 2)} to ${fmtQty(m * 2)}${unit}. Yours: <strong>${fmtQty(v)}${unit}</strong>${r.ratio ? html` (${r.ratio >= 1 ? `${U.fmtNum(r.ratio, 1)} × the model` : `1/${U.fmtNum(1 / r.ratio, 1)} of the model`})` : ''}.</p>
        <div class="est-band" role="img" aria-label="${`Your estimate ${fmtQty(v)} against the model value ${fmtQty(m)}; the accepted band is ${fmtQty(m / 2)} to ${fmtQty(m * 2)}`}">
          <span class="est-zone" style="left:${pos(m / 2).toFixed(1)}%;width:${(pos(m * 2) - pos(m / 2)).toFixed(1)}%"></span>
          <span class="est-mark est-model" style="left:${pos(m).toFixed(1)}%"><span>model</span></span>
          <span class="est-mark est-you" style="left:${pos(v).toFixed(1)}%"><span>you</span></span></div>
        <div class="est-scale" aria-hidden="true"><span>÷ 8</span><span>÷ 2</span><span>× 2</span><span>× 8</span></div>
        ${r.model.formulas && r.model.formulas.length ? html`<ul class="est-formulas">${r.model.formulas.map((f) => html`<li><code>${f.formula}</code></li>`)}</ul>` : ''}</div>`;
    }
    /** Open and design answers: the model answer and the self-check list (both on the canvas instead when it is
        mounted), then the Got it / Partly / Missed it rating. */
    function revealSelf(ro) {
      const items = useCanvas ? [] : q.checklist || [];
      fb.innerHTML = String(html`${q.model && !useCanvas ? html`<div class="q-model"><p class="q-reveal-title">Model answer</p><div class="prose">${raw(q.model)}</div></div>` : ''}
        ${items.length ? html`<fieldset class="q-checklist"><legend class="q-reveal-title">Self-check: did your answer cover these?</legend>${items.map((c, i) => html`<label class="check-row"><input type="checkbox" data-check="${i}"><span>${raw(c)}</span></label>`)}</fieldset>` : ''}
        <div class="q-rate"><p class="q-reveal-title" id="${id}-rate">How did you do? <span class="q-self">${SELF[type]}</span></p>
        ${useCanvas ? html`<p class="q-hint">Compare your drawing with the model answer and the checklist on the canvas, then rate your attempt.</p>` : ''}
        ${SD.ui.segmented({ name: `${id}-rating`, label: 'How did you do?', options: [{ value: '1', label: 'Got it' }, { value: '0.5', label: 'Partly' }, { value: '0', label: 'Missed it' }], testid: 'q-rating' })}</div>`);
      fb.addEventListener('change', (e) => {
        if (e.target.name !== `${id}-rating` || st.result) return;
        st.answer.rating = Number(e.target.value);
        st.result = check(q, st.answer);
        U.$$(`input[name="${id}-rating"]`, fb).forEach((x) => { x.disabled = x !== e.target; });
        const rate = fb.querySelector('.q-rate');
        rate.insertAdjacentHTML('afterend', String(verdict(st.result)));
        finish();
      });
      const first = fb.querySelector('input');
      if (first && (!ro || ro.focus !== false)) first.focus({ preventScroll: true });
    }
    function finish() {
      const r = st.result;
      const acts = [];
      if (!r.ok && !r.excluded && o.quizId && SD.srs) acts.push(SD.ui.button({ label: 'Make a card', icon: 'cards', kind: 'secondary', act: 'q-card', testid: 'make-card' }));
      if (o.onNext) acts.push(SD.ui.button({ label: o.nextLabel || 'Next question', icon: 'arrow-right', kind: 'primary', act: 'q-next', testid: 'q-next' }));
      if (acts.length) fb.insertAdjacentHTML('beforeend', String(html`<div class="q-after">${acts}</div>`));
      if (o.onCommit) o.onCommit(r, st.answer);
      const nb = fb.querySelector('[data-act="q-next"]') || fb.querySelector('.q-verdict');
      if (nb && nb.focus) { if (!nb.matches('button')) nb.setAttribute('tabindex', '-1'); nb.focus({ preventScroll: false }); }
    }

    function move(li, dir) {
      const k = Number(li.dataset.k);
      const pos = order.indexOf(k);
      const to = pos + dir;
      if (to < 0 || to >= order.length) return;
      order.splice(pos, 1);
      order.splice(to, 0, k);
      const list = form.querySelector('.q-order');
      list.innerHTML = String(orderItems());
      const moved = list.querySelector(`[data-k="${k}"]`);
      const btn = moved.querySelector(`[data-move="${dir < 0 ? 'up' : 'down'}"]`);
      (btn && !btn.disabled ? btn : moved).focus();
      SD.ui.announce(`Moved to position ${to + 1} of ${order.length}`);
    }
    const onSubmit = (e) => { e.preventDefault(); if (!st.committed && !useCanvas) commit(); };
    const onClick = async (e) => {
      const mv = e.target.closest('[data-move]');
      if (mv && !st.committed) { move(mv.closest('.q-order-item'), mv.dataset.move === 'up' ? -1 : 1); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'q-card') {
        const r = quiz.makeCard(q, o.quizId);
        b.disabled = true;
        b.querySelector('.btn-label').textContent = r.existed ? 'Already in your deck' : 'Card added';
        SD.ui.toast(r.existed ? 'This card is already in your deck.' : 'Card added to your deck. It is due tomorrow.', 'ok');
      } else if (b.dataset.act === 'q-next') {
        o.onNext();
      } else if (b.dataset.act === 'q-starter') {
        SD.files.downloadZip(q.starter, `${String(q.starter).split('/').filter(Boolean).slice(-2).join('-') || 'starter'}.zip`);
      }
    };
    const onKey = (e) => {
      const li = e.target.closest && e.target.closest('.q-order-item');
      if (li && e.target === li && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !st.committed) {
        e.preventDefault();
        const k = li.dataset.k;
        move(li, e.key === 'ArrowUp' ? -1 : 1);
        const again = form.querySelector(`.q-order-item[data-k="${k}"]`);
        if (again) again.focus();
      }
    };
    form.addEventListener('submit', onSubmit);
    form.addEventListener('click', onClick);
    form.addEventListener('keydown', onKey);
    return {
      el: form, state: st,
      focus() { const s = form.querySelector('.q-stem'); if (s) s.focus({ preventScroll: true }); },
      destroy() { if (widget && widget.destroy) widget.destroy(); },
    };
  }

  // ------------------------------------------------------------------ quiz runner
  /** render(el, questions, { id, mode: "quiz" | "list", title, onDone(summary), onResult(q, result, answer),
      save: true, seed, lessonId, doneLabel, doneHref }) → { destroy, restart }.
      "quiz" shows one question at a time with a summary; "list" shows all (lesson quick questions, try-it tasks). */
  quiz.render = function (el, questions, opts) {
    const o = Object.assign({ mode: 'quiz', save: true }, opts || {});
    const quizId = o.id || 'quiz';
    const all = (questions || []).filter((q) => q && q.type).map((q, i) => (q.id ? q : Object.assign({}, q, { id: `q${i + 1}` })));
    let views = [];
    let roundState = null;
    el.classList.add('quiz');
    el.dataset.quiz = quizId;
    el.dataset.testid = 'quiz';
    if (!all.length) {
      el.innerHTML = String(SD.ui.empty({ title: 'No questions here', body: 'This quiz has no questions in this build.', compact: true }));
      return { destroy() {}, restart() {} };
    }
    const destroyViews = () => { views.forEach((v) => v && v.destroy && v.destroy()); views = []; };

    function start(list, retry) {
      destroyViews();
      roundState = { list, results: list.map(() => null), answers: {}, startedAt: Date.now(), retry: !!retry, idx: 0 };
      if (o.mode === 'list') renderList(); else renderStep();
    }
    function record(i, r, a) {
      const q = roundState.list[i];
      roundState.results[i] = r;
      roundState.answers[q.id] = compactAnswer(q, a);
      if (o.onResult) o.onResult(q, r, a);
    }
    function renderStep() {
      const R = roundState;
      const i = R.idx;
      const q = R.list[i];
      el.innerHTML = String(html`<div class="quiz-bar"><span class="quiz-bar-text">${R.retry ? 'Retry: ' : ''}Question ${i + 1} of ${R.list.length}</span>${SD.ui.progressBar((i / R.list.length) * 100, { label: 'Quiz progress', size: 'sm' })}</div><div class="quiz-stage"></div>`);
      const v = mountQuestion(el.querySelector('.quiz-stage'), q, {
        quizId, n: i + 1, total: R.list.length, lessonId: o.lessonId, rand: U.rng(`${o.seed || quizId}/${q.id}`),
        nextLabel: i + 1 < R.list.length ? 'Next question' : 'See results',
        onCommit: (r, a) => record(i, r, a),
        onNext: () => { R.idx++; if (R.idx < R.list.length) { renderStep(); views[views.length - 1].focus(); } else summary(); },
      });
      views.push(v);
    }
    function renderList() {
      const R = roundState;
      el.innerHTML = String(html`<ol class="quiz-list">${R.list.map((q, i) => html`<li class="quiz-item" data-i="${i}"></li>`)}</ol><div class="quiz-summary-slot"></div>`);
      U.$$('.quiz-item', el).forEach((li, i) => {
        views.push(mountQuestion(li, R.list[i], {
          quizId, n: i + 1, total: R.list.length, lessonId: o.lessonId, rand: U.rng(`${o.seed || quizId}/${R.list[i].id}`),
          onCommit: (r, a) => { record(i, r, a); if (R.results.filter(Boolean).length === R.list.length) summary(true); },
        }));
      });
    }
    function summary(inline) {
      const R = roundState;
      const counted = R.results.filter((r) => r && !r.excluded);
      const score = Math.round(U.sum(counted, (r) => r.points) * 10) / 10;
      const total = counted.length;
      const seconds = Math.round((Date.now() - R.startedAt) / 1000);
      const wrongIdx = R.list.map((q, i) => i).filter((i) => R.results[i] && !R.results[i].ok && !R.results[i].excluded);
      const attempt = { at: new Date(U.now()).toISOString(), score, total, seconds, wrong: wrongIdx.map((i) => R.list[i].id), answers: R.answers };
      if (R.retry) attempt.retry = 1;
      if (o.save) quiz.save(quizId, attempt);
      const pct = total ? (score / total) * 100 : 0;
      const time = seconds < 90 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
      const rows = R.list.map((q, i) => {
        const r = R.results[i] || {};
        const st = r.excluded ? ['info', 'Not counted'] : r.ok ? ['check-circle', 'Correct'] : r.partial ? ['half-circle', 'Partly right'] : ['x', 'Not correct'];
        return html`<li class="qs-row ${r.ok ? 'is-ok' : r.partial ? 'is-partial' : r.excluded ? '' : 'is-wrong'}">${SD.ui.icon(st[0], { size: 18 })}<span class="qs-text">${textOf(q.q || q.prompt).slice(0, 140) || q.id}</span><span class="qs-status">${st[1]}</span></li>`;
      });
      const box = html`<section class="quiz-summary card" data-testid="quiz-summary" aria-labelledby="${quizId}-sum">
        <div class="qs-head">${SD.ui.ring(pct, { size: 88, label: 'Score', text: `${Math.round(pct)}%` })}
          <div><h3 class="qs-title" id="${quizId}-sum" tabindex="-1">${R.retry ? 'Retry finished' : 'Quiz finished'}</h3>
          <p class="qs-sub"><strong>${U.fmtNum(score, 1)}</strong> of ${total} points · ${time}${R.retry ? '' : ' · saved to your progress'}</p></div></div>
        <ol class="qs-list">${rows}</ol>
        <div class="qs-actions">${wrongIdx.length ? SD.ui.button({ label: `Retry incorrect (${wrongIdx.length})`, icon: 'reset', kind: 'primary', act: 'quiz-retry', testid: 'retry-incorrect' }) : ''}
          ${SD.ui.button({ label: 'Start again', kind: 'secondary', act: 'quiz-again' })}
          ${o.doneHref ? SD.ui.button({ label: o.doneLabel || 'Done', href: o.doneHref, kind: 'ghost' }) : ''}</div></section>`;
      if (inline) {
        el.querySelector('.quiz-summary-slot').innerHTML = String(box);
      } else {
        destroyViews();
        el.innerHTML = String(box);
      }
      const h = el.querySelector('.qs-title');
      if (h && !inline) h.focus({ preventScroll: false });
      R.wrongIdx = wrongIdx;
      if (o.onDone) o.onDone({ score, total, seconds, wrong: attempt.wrong, pct, retry: R.retry });
    }
    const onClick = (e) => {
      const b = e.target.closest('[data-act="quiz-retry"], [data-act="quiz-again"]');
      if (!b) return;
      if (b.dataset.act === 'quiz-retry') start(roundState.wrongIdx.map((i) => roundState.list[i]), true);
      else start(all, false);
      const first = el.querySelector('.q-stem');
      if (first) first.focus({ preventScroll: false });
    };
    el.addEventListener('click', onClick);
    start(all, false);
    return {
      restart: () => start(all, false),
      destroy() { destroyViews(); el.removeEventListener('click', onClick); },
    };
  };
  quiz.mountQuestion = mountQuestion;

  SD.quiz = quiz;
})(typeof window !== 'undefined' ? window : globalThis);

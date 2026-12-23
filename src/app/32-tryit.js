/* Try it (B4 part 6) and YAML checks.
 *   App.yamlcheck.run(yamlText, checks) -> {ok, results: [{check, pass, actual}], error, doc}
 *     Parses with window.jsyaml (the first non-empty document). Paths are dot paths with [n] (array index),
 *     [name=value] (first array element whose field equals value) and ["a.b/c"] (a key with dots or slashes).
 *     ops: equals, exists, absent, matches (regex), contains (array element, substring or key), gte, lte.
 *     Kubernetes quantities are understood by equals, gte and lte through App.util.quantity ("512Mi", "500m").
 *   App.tryit.render(task, lessonId) -> Node. Types: predict, choose, fill, command, order, yaml, fixbug.
 *     The learner commits an answer before anything is revealed; results are saved in state.tries[tid]
 *     as {answer, correct: true|false|null (self-checked), at}. Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = App.learn;
  const st = () => App.store.state;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ------------------------------------------------------------------ YAML checks
  /** "spec.containers[name=booking-api].ports[0]" -> [{key}, {key}, {sel: {k, v}}, {key}, {index}] */
  function parsePath(path) {
    const s = String(path || '');
    const out = [];
    let buf = '';
    const flush = () => { if (buf !== '') out.push({ key: buf }); buf = ''; };
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '.') { flush(); continue; }
      if (ch !== '[') { buf += ch; continue; }
      flush();
      let j = i + 1;
      let q = null;
      let inner = '';
      for (; j < s.length; j++) {
        const c = s[j];
        if (q) { if (c === q) q = null; inner += c; continue; }
        if (c === '"' || c === "'") { q = c; inner += c; continue; }
        if (c === ']') break;
        inner += c;
      }
      i = j;
      const t = inner.trim();
      const unq = (x) => { const m = /^(['"])([\s\S]*)\1$/.exec(x.trim()); return m ? m[2] : x.trim(); };
      if (/^\d+$/.test(t)) out.push({ index: Number(t) });
      else if (/^(['"])[\s\S]*\1$/.test(t)) out.push({ key: unq(t) });
      else if (t.includes('=')) { const k = t.indexOf('='); out.push({ sel: { k: unq(t.slice(0, k)), v: unq(t.slice(k + 1)) } }); }
      else out.push({ key: t });
    }
    flush();
    return out;
  }
  /** Value at a path, or undefined. A key that is not found is retried joined with the next segments by
   *  dots, so metadata.labels.app.kubernetes.io/name works without quotes. */
  function get(doc, path) {
    const toks = parsePath(path);
    let cur = doc;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (cur == null) return undefined;
      if ('index' in t) { if (!Array.isArray(cur)) return undefined; cur = cur[t.index]; continue; }
      if (t.sel) { if (!Array.isArray(cur)) return undefined; cur = cur.find((el) => el && typeof el === 'object' && own(el, t.sel.k) && String(el[t.sel.k]) === t.sel.v); continue; }
      if (typeof cur !== 'object' || Array.isArray(cur)) return undefined;
      if (own(cur, t.key)) { cur = cur[t.key]; continue; }
      let key = t.key;
      let found = false;
      for (let j = i + 1; j < toks.length && toks[j].key != null; j++) {
        key += '.' + toks[j].key;
        if (own(cur, key)) { cur = cur[key]; i = j; found = true; break; }
      }
      if (!found) return undefined;
    }
    return cur;
  }
  const isQty = (v) => (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && /^\s*[0-9.]+\s*[a-zA-Z]*\s*$/.test(v) && isFinite(U.quantity(v.trim())));
  const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' ? U.quantity(v.trim()) : NaN);
  const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
  function equals(a, b) {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
    if (typeof a === 'boolean' || typeof b === 'boolean') return false;
    if (isQty(a) && isQty(b)) { const x = num(a); const y = num(b); return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)); }
    return false;
  }
  function partial(obj, sub) {
    return Object.entries(sub).every(([k, x]) => (x && typeof x === 'object' && !Array.isArray(x) ? obj[k] && typeof obj[k] === 'object' && partial(obj[k], x) : equals(obj[k], x)));
  }
  function contains(a, v) {
    if (Array.isArray(a)) return a.some((el) => equals(el, v) || (el && typeof el === 'object' && v && typeof v === 'object' && !Array.isArray(v) && partial(el, v)));
    if (typeof a === 'string') return a.includes(String(v));
    if (a && typeof a === 'object') return typeof v === 'string' ? own(a, v) : v && typeof v === 'object' ? partial(a, v) : false;
    return false;
  }
  function toRegex(v) {
    const m = /^\/(.*)\/([a-z]*)$/.exec(String(v));
    try { return m ? new RegExp(m[1], m[2]) : new RegExp(String(v)); } catch (e) { return null; }
  }
  function evaluate(c, a) {
    switch (c.op) {
      case 'exists': return a !== undefined && a !== null;
      case 'absent': return a === undefined || a === null;
      case 'equals': return equals(a, c.value);
      case 'matches': { const re = toRegex(c.value); return !!re && a != null && typeof a !== 'object' && re.test(String(a)); }
      case 'contains': return contains(a, c.value);
      case 'gte': case 'lte': {
        if (a == null || typeof a === 'boolean' || typeof a === 'object') return false;
        const x = num(a); const y = num(c.value);
        if (!isFinite(x) || !isFinite(y)) return false;
        return c.op === 'gte' ? x >= y : x <= y;
      }
      default: return false;
    }
  }
  function run(text, checks) {
    const out = { ok: false, results: [], error: null, doc: undefined };
    const list = checks || [];
    let doc;
    try {
      if (!window.jsyaml) throw new Error('The YAML parser is not available in this build.');
      const docs = window.jsyaml.loadAll(String(text == null ? '' : text));
      doc = docs.find((d) => d != null);
      if (doc === undefined) throw new Error('The editor is empty: there is no YAML to check.');
      if (typeof doc !== 'object' || Array.isArray(doc)) throw new Error('The YAML must be a mapping of keys to values (for example apiVersion, kind and metadata), not a single value or a list.');
    } catch (e) {
      out.error = e && e.mark ? `Line ${e.mark.line + 1}, column ${e.mark.column + 1}: ${e.reason || e.message}` : String((e && e.message) || e);
      out.results = list.map((c) => ({ check: c, pass: false, actual: undefined }));
      return out;
    }
    out.doc = doc;
    out.results = list.map((c) => { const actual = get(doc, c.path); return { check: c, pass: evaluate(c, actual), actual }; });
    out.ok = out.results.every((r) => r.pass);
    return out;
  }
  const show = (v) => {
    if (v === undefined) return 'not set';
    if (v === null) return 'null';
    const s = typeof v === 'string' ? JSON.stringify(v) : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return s.length > 140 ? s.slice(0, 137) + '…' : s;
  };
  const OPS = { equals: '=', exists: 'is set', absent: 'is not set', matches: 'matches', contains: 'contains', gte: '≥', lte: '≤' };
  /** "spec.terminationGracePeriodSeconds ≥ 31" */
  function describe(c) {
    if (c.label) return c.label;
    if (c.op === 'exists' || c.op === 'absent') return `${c.path} ${OPS[c.op]}`;
    return `${c.path} ${OPS[c.op] || c.op} ${c.op === 'matches' ? '/' + String(c.value).replace(/^\/|\/[a-z]*$/g, '') + '/' : show(c.value)}`;
  }
  App.yamlcheck = { run, get, parsePath, evaluate, describe, show };

  // ------------------------------------------------------------------ try-it tasks
  const LABEL = { predict: 'Predict', choose: 'Choose the design', fill: 'Fill the blanks', command: 'Write the command', order: 'Put in order', yaml: 'Edit the manifest', fixbug: 'Fix the bug' };
  function save(tid, answer, correct, extra) {
    const a = typeof answer === 'string' ? answer.slice(0, 20000) : answer;
    App.store.update((s) => { s.tries[tid] = { answer: a, correct, at: new Date().toISOString(), ...(extra || {}) }; }, { what: 'try' });
  }
  function lastLine(tid) {
    const el = h('p.tryit-last');
    const paint = () => {
      const x = st().tries[tid];
      el.hidden = !x;
      if (!x) return;
      el.textContent = `Your last answer (${L.fmtDay(x.at)}): ${x.correct === true ? 'correct' : x.correct === false ? 'not correct yet' : 'self-checked'}.`;
    };
    paint();
    el.paint = paint;
    return el;
  }
  const verdict = (ok, words) => h('p.qz-verdict', L.verdictBadge(ok, words));

  function choiceTask(t, last) {
    return App.quiz.renderQuestion({ id: t.id, type: 'single', q: t.prompt, options: t.options, explain: t.explain }, {
      checkLabel: 'Commit my answer',
      hint: t.type === 'predict' ? 'Decide what happens first, then commit. The explanation for every option appears after you commit.' : 'Pick the design you would ship, then commit to see why each option is right or wrong.',
      onAnswer: (res) => { save(t.id, res.answer, res.correct); last.paint(); },
    });
  }
  function orderTask(t, last) {
    return App.quiz.renderQuestion({ id: t.id, type: 'order', q: t.prompt, items: t.items, explain: t.explain }, {
      checkLabel: 'Commit this order',
      onAnswer: (res) => { save(t.id, res.answer, res.correct); last.paint(); },
    });
  }

  function fillTask(t, last) {
    const wrap = h('div.tryit-body');
    const prompt = L.prose(t.prompt, 'tryit-prompt', { top: 4 });
    const nodes = [];
    const walker = document.createTreeWalker(prompt, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('___')) nodes.push(walker.currentNode);
    const total = nodes.reduce((a, n) => a + n.nodeValue.split('___').length - 1, 0);
    const inputs = [];
    for (const tn of nodes) {
      const parts = tn.nodeValue.split('___');
      const frag = document.createDocumentFragment();
      parts.forEach((p, j) => {
        if (p) frag.appendChild(document.createTextNode(p));
        if (j < parts.length - 1) {
          const k = inputs.length;
          const longest = Math.max(4, ...((t.blanks && t.blanks[k]) || []).filter((x) => !/^\/.*\/[a-z]*$/.test(x)).map((x) => x.length));
          const inp = h('input.blank', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': `Blank ${k + 1} of ${total}`, size: String(Math.min(48, longest + 2)) });
          inputs.push(inp);
          frag.appendChild(inp);
        }
      });
      tn.replaceWith(frag);
    }
    const msg = h('p.qz-msg', { 'aria-live': 'polite' });
    const result = h('div.qz-feedback.tryit-result', { tabindex: '-1', hidden: true });
    const btn = h('button.btn.btn-primary', { type: 'button' }, 'Commit my answers');
    const check = () => {
      if (inputs.some((i) => !i.value.trim())) { msg.textContent = 'Fill every blank first.'; (inputs.find((i) => !i.value.trim()) || inputs[0]).focus(); return; }
      msg.textContent = '';
      const marks = inputs.map((inp, k) => U.matches(inp.value, (t.blanks || [])[k] || []));
      const ok = marks.every(Boolean);
      inputs.forEach((inp, k) => {
        inp.readOnly = true;
        inp.classList.add(marks[k] ? 'is-correct' : 'is-wrong');
        const accepted = ((t.blanks || [])[k] || []).find((x) => !/^\/.*\/[a-z]*$/.test(x)) || '';
        inp.after(h('span.blank-mark', { class: marks[k] ? 'is-correct' : 'is-wrong' }, marks[k] ? ' ✓' : ` ✗ ${accepted}`));
      });
      btn.closest('.qz-actions').remove();
      result.hidden = false;
      result.append(verdict(ok, ok ? 'All blanks correct' : `${marks.filter(Boolean).length} of ${marks.length} blanks correct`));
      if (t.explain) result.appendChild(L.prose(t.explain, 'qz-explain', { top: 4 }));
      L.code.enhance(result);
      save(t.id, inputs.map((i) => i.value), ok);
      last.paint();
      L.focus(result);
    };
    btn.addEventListener('click', check);
    inputs.forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } }));
    wrap.append(prompt, h('p.qz-hint', 'Type into each blank. Case and spaces do not matter.'), h('div.qz-actions.row', btn), msg, result);
    return wrap;
  }

  function commandTask(t, last) {
    const id = U.uid('cmd');
    const inp = h('input.cmd-input', { type: 'text', id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const msg = h('p.qz-msg', { 'aria-live': 'polite' });
    const result = h('div.qz-feedback.tryit-result', { tabindex: '-1', hidden: true });
    const btn = h('button.btn.btn-primary', { type: 'button' }, 'Commit my command');
    const check = () => {
      if (!inp.value.trim()) { msg.textContent = 'Type a command first.'; inp.focus(); return; }
      msg.textContent = '';
      const ok = U.matches(inp.value, t.answers);
      inp.readOnly = true;
      inp.classList.add(ok ? 'is-correct' : 'is-wrong');
      btn.closest('.qz-actions').remove();
      result.hidden = false;
      result.append(verdict(ok, ok ? 'That command works' : 'Not quite'), h('p.qz-sub', 'A command that works'), L.code.block(t.model || '', 'bash'));
      if (t.explain) result.appendChild(L.prose(t.explain, 'qz-explain', { top: 4 }));
      L.code.enhance(result);
      save(t.id, inp.value, ok);
      last.paint();
      L.focus(result);
    };
    btn.addEventListener('click', check);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    return h('div.tryit-body', L.prose(t.prompt, 'tryit-prompt', { top: 4 }),
      h('div.cmd-field', h('label.qz-label', { for: id }, 'Your command'), h('div.cmd-row', h('span.cmd-prompt', { 'aria-hidden': 'true' }, '$'), inp)),
      h('p.qz-hint', 'Press Enter to commit. Equivalent forms (deploy or deployment, -n or --namespace) are accepted where the lesson allows them.'),
      h('div.qz-actions.row', btn), msg, result);
  }

  function yamlTask(t, last) {
    const id = U.uid('yaml');
    const prev = st().tries[t.id];
    const starter = String(t.starter || '');
    const ta = h('textarea.yaml-editor', { id, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-describedby': id + '-help' });
    ta.value = prev && typeof prev.answer === 'string' ? prev.answer : starter;
    const fit = () => { ta.rows = U.clamp(ta.value.split('\n').length + 1, 6, 40); };
    fit();
    ta.addEventListener('input', fit);
    const out = h('div.yaml-results', { tabindex: '-1', hidden: true });
    const modelBox = h('div.yaml-model', { hidden: true });
    const checkBtn = h('button.btn.btn-primary', { type: 'button' }, 'Check the YAML');
    const resetBtn = h('button.btn', { type: 'button' }, 'Reset to the starter');
    const modelBtn = h('button.btn.btn-ghost', { type: 'button', hidden: true, 'aria-expanded': 'false' }, 'Show the model answer');
    const showModel = (open) => {
      modelBox.hidden = !open;
      modelBtn.setAttribute('aria-expanded', String(open));
      modelBtn.textContent = open ? 'Hide the model answer' : 'Show the model answer';
      if (open && !modelBox.dataset.ready) {
        modelBox.dataset.ready = '1';
        modelBox.append(h('p.qz-sub', 'Model answer'), L.code.block(t.model || '', 'yaml'));
        if (t.explain) modelBox.appendChild(L.prose(t.explain, 'qz-explain', { top: 4 }));
        L.code.enhance(modelBox);
      }
    };
    modelBtn.addEventListener('click', () => showModel(modelBox.hidden));
    resetBtn.addEventListener('click', () => { ta.value = starter; fit(); ta.focus(); });
    checkBtn.addEventListener('click', () => {
      const res = run(ta.value, t.checks);
      const passN = res.results.filter((x) => x.pass).length;
      const items = res.results.map((x) => h('li.yr-item', { class: x.pass ? 'is-pass' : 'is-fail' },
        h('span.yr-mark', { 'aria-hidden': 'true' }, x.pass ? '✓' : '✗'),
        h('span.visually-hidden', x.pass ? 'Pass: ' : 'Fail: '),
        h('code.yr-check', describe(x.check)),
        h('span.yr-actual', res.error ? '' : `found ${show(x.actual)}`)));
      out.replaceChildren(
        res.error ? h('div.yr-error', verdict(false, 'The YAML does not parse'), h('p', h('code', res.error)), h('p.muted', 'Fix the syntax first; the checks run once the file parses.'))
          : verdict(res.ok, res.ok ? `All ${res.results.length} checks pass` : `${passN} of ${res.results.length} checks pass`),
        h('ul.yr-list', items));
      out.hidden = false;
      save(t.id, ta.value, res.ok);
      last.paint();
      modelBtn.hidden = false;
      if (res.ok) showModel(true);
      L.focus(out);
    });
    return h('div.tryit-body', L.prose(t.prompt, 'tryit-prompt', { top: 4 }),
      h('div.field.yaml-field', h('label.qz-label', { for: id }, 'Manifest (YAML)'), ta,
        h('p.qz-hint', { id: id + '-help' }, 'Indent with spaces. Tab moves to the next control. Your text is kept on this device.')),
      h('div.qz-actions.row', checkBtn, resetBtn, modelBtn), out, modelBox);
  }

  function fixbugTask(t, last) {
    const id = U.uid('fix');
    const prev = st().tries[t.id];
    const ta = h('textarea.fix-editor', { id, rows: '8', spellcheck: t.starter ? 'false' : 'true', 'aria-describedby': id + '-help' });
    ta.value = prev && typeof prev.answer === 'string' ? prev.answer : t.starter || '';
    const msg = h('p.qz-msg', { 'aria-live': 'polite' });
    const result = h('div.qz-feedback.tryit-result', { tabindex: '-1', hidden: true });
    const btn = h('button.btn.btn-primary', { type: 'button' }, 'Commit and compare');
    btn.addEventListener('click', () => {
      const text = ta.value.trim();
      if (!text || (t.starter && text === String(t.starter).trim())) { msg.textContent = t.starter ? 'Change the code to fix it first.' : 'Write your answer first.'; ta.focus(); return; }
      msg.textContent = '';
      const ticks = (prev && Array.isArray(prev.self) && prev.answer === ta.value) ? prev.self.slice() : [];
      const items = (t.selfCheck || []).map((s, k) => {
        const cid = `${id}-c${k}`;
        const box = h('input', { type: 'checkbox', id: cid, checked: ticks.includes(k) });
        box.addEventListener('change', () => {
          const cur = (st().tries[t.id] && st().tries[t.id].self) || [];
          const next = box.checked ? Array.from(new Set(cur.concat(k))).sort() : cur.filter((x) => x !== k);
          save(t.id, ta.value, null, { self: next });
          count.textContent = `${next.length} of ${(t.selfCheck || []).length} points covered.`;
        });
        return h('li', h('label', { for: cid }, box, L.inlineHtml(s)));
      });
      const count = h('p.selfcheck-count.muted', `${ticks.length} of ${(t.selfCheck || []).length} points covered.`);
      result.replaceChildren(
        h('p.qz-verdict', L.ui.badge('Self-checked', 'info')),
        h('p', 'This task cannot be checked automatically. Compare your answer with the model and tick what you covered.'),
        h('p.qz-sub', 'Model answer'), L.prose(t.model || '', 'qz-model', { top: 4 }),
        t.explain ? L.prose(t.explain, 'qz-explain', { top: 4 }) : null,
        h('p.qz-sub', 'Self-check'), h('ul.check-list.selfcheck', items), count);
      result.hidden = false;
      L.code.enhance(result);
      save(t.id, ta.value, null, { self: ticks });
      last.paint();
      L.focus(result);
    });
    return h('div.tryit-body', L.prose(t.prompt, 'tryit-prompt', { top: 4 }),
      h('div.field', h('label.qz-label', { for: id }, t.starter ? 'Your fixed version' : 'Your answer'), ta,
        h('p.qz-hint', { id: id + '-help' }, 'Write your fix first. The model answer and a self-check list appear when you commit.')),
      h('div.qz-actions.row', btn), msg, result);
  }

  /** One try-it task as a card. lessonId is used for the data attributes and storage context. */
  function render(task, lessonId) {
    const last = lastLine(task.id);
    const root = h('div.tryit', { dataset: { tid: task.id, type: task.type, lesson: lessonId || '' } },
      h('div.tryit-head', L.ui.badge(`Try it · ${LABEL[task.type] || task.type}`, 'accent'), last));
    let body;
    if (task.type === 'predict' || task.type === 'choose') body = choiceTask(task, last);
    else if (task.type === 'order') body = orderTask(task, last);
    else if (task.type === 'fill') body = fillTask(task, last);
    else if (task.type === 'command') body = commandTask(task, last);
    else if (task.type === 'yaml') body = yamlTask(task, last);
    else if (task.type === 'fixbug') body = fixbugTask(task, last);
    else body = h('p.error', `Unknown task type “${task.type}”.`);
    root.appendChild(body);
    if (task.hint) root.appendChild(h('details.tryit-hint', h('summary', 'Hint'), L.inlineHtml(task.hint, 'p')));
    return root;
  }
  App.tryit = { render };
})();

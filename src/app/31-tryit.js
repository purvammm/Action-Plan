/* 31-tryit.js — "Try it" tasks: commit an answer, then reveal. Auto-checked wherever a real check exists.
 * Python tasks run for real in Pyodide (loaded on demand from jsDelivr inside a Blob worker) or offline via pytest. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, store = GA.store;

  // ------------------------------------------------------------------ tolerant matching (shared with the quiz engine)
  const norm = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFKC').replace(/[`'"“”‘’]/g, '').replace(/[^\p{L}\p{N}@#%+.\-_/:= ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const loose = (s) => norm(s).replace(/[.\-_/:=]+/g, ' ').replace(/\s+/g, ' ').trim();
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
  }
  function matches(input, accept) {
    const x = norm(input), lx = loose(input);
    if (!x) return false;
    for (const a of accept || []) {
      const s = String(a);
      if (s.startsWith('re:')) { try { if (new RegExp(s.slice(3), 'i').test(String(input).trim())) return true; } catch (e) { /* ignore bad regex */ } continue; }
      const n = norm(s);
      if (x === n || lx === loose(s)) return true;
      if (n.length >= 6 && lev(x, n) <= 1) return true;
    }
    return false;
  }
  function commandMatches(input, accept) {
    const ws = (s) => String(s).replace(/\s+/g, ' ').trim();
    for (const a of accept || []) {
      const s = String(a);
      if (s.startsWith('re:')) { try { if (new RegExp(s.slice(3)).test(ws(input))) return true; } catch (e) { /* ignore */ } continue; }
      if (ws(input) === ws(s) || ws(input).toLowerCase() === ws(s).toLowerCase()) return true;
    }
    return false;
  }
  GA.match = { norm, matches, commandMatches, lev };

  // ------------------------------------------------------------------ Pyodide runner (only after a button press)
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
  let worker = null, ready = null, seq = 0;
  const pending = {};
  function workerSource() {
    return `
      let py = null;
      async function init() {
        importScripts('${PYODIDE}pyodide.js');
        py = await loadPyodide({ indexURL: '${PYODIDE}' });
      }
      const ready = init();
      self.onmessage = async (e) => {
        const { id, code } = e.data;
        try {
          await ready;
          let out = '';
          py.setStdout({ batched: (s) => { out += s + '\\n'; } });
          py.setStderr({ batched: (s) => { out += s + '\\n'; } });
          await py.loadPackagesFromImports(code);
          await py.runPythonAsync(code);
          self.postMessage({ id, ok: true, out });
        } catch (err) {
          self.postMessage({ id, ok: false, out: String(err && err.message || err) });
        }
      };`;
  }
  function runPython(code) {
    if (!worker) {
      const blob = new Blob([workerSource()], { type: 'text/javascript' });
      worker = new Worker(URL.createObjectURL(blob));
      worker.onmessage = (e) => { const p = pending[e.data.id]; if (p) { delete pending[e.data.id]; p(e.data); } };
      worker.onerror = (e) => { for (const k of Object.keys(pending)) { pending[k]({ ok: false, out: 'Could not load Python in the browser (offline, or the CDN is blocked). Use the offline path below.' }); delete pending[k]; } worker = null; };
    }
    return new Promise((resolve) => { const id = ++seq; pending[id] = resolve; worker.postMessage({ id, code }); setTimeout(() => { if (pending[id]) { delete pending[id]; resolve({ ok: false, out: 'Timed out after 120 seconds.' }); } }, 120000); });
  }
  GA.runPython = runPython;

  function pytestFile(task) {
    const mod = (task.file || 'task.py').replace(/\.py$/, '');
    const lines = String(task.tests || '').split('\n');
    const body = lines.map((l) => (l.trim() ? '    ' + l : '')).join('\n');
    return `# Run with:  python -m pytest test_${mod}.py -q\nfrom ${mod} import *  # noqa: F401,F403\n\n\ndef test_${mod.replace(/\W/g, '_')}():\n${body || '    pass'}\n`;
  }

  // ------------------------------------------------------------------ renderer
  const key = (L, t) => `${L.id}/${t.id}`;
  function save(L, t, answer, correct) { store.update((s) => { const k = key(L, t); const prev = s.tryit[k]; s.tryit[k] = { answer, correct, at: new Date().toISOString(), first: prev ? prev.first : correct }; }); }

  // Options are authored with the correct answer first; show them in a stable shuffled order (seeded by the task's
  // id, so the order survives reloads). Values and stored answers stay the authored indices.
  function seededOrder(n, seedText) {
    let h32 = 2166136261;
    for (const c of String(seedText)) { h32 ^= c.charCodeAt(0); h32 = Math.imul(h32, 16777619); }
    const rand = () => { h32 = (h32 + 0x6d2b79f5) | 0; let x = Math.imul(h32 ^ (h32 >>> 15), 1 | h32); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  GA.seededOrder = seededOrder;
  function optionList(t, name, seed) {
    const box = h('div', { class: 'opts', role: 'radiogroup' });
    for (const i of seededOrder(t.options.length, seed || t.id)) {
      const o = t.options[i];
      const id = GA.ui.id('o');
      box.appendChild(h('label', { class: 'check-row opt', for: id, 'data-i': String(i) }, h('input', { type: 'radio', name, id, value: String(i) }), h('span', { html: o.text_html })));
    }
    return box;
  }
  function showWhy(box, t, chosen) {
    box.querySelectorAll('.opt').forEach((row) => {
      const i = Number(row.getAttribute('data-i'));
      row.classList.add(i === t.answer ? 'right' : (i === chosen ? 'wrong' : 'other'));
      row.querySelector('input').disabled = true;
      const why = t.options[i].why_html || '';
      row.appendChild(h('span', { class: 'why', html: (i === t.answer && !/^\s*(<strong>)?\s*correct\b/i.test(why) ? '<strong>Correct.</strong> ' : '') + why }));
    });
  }

  function render(L, t) {
    const card = h('div', { class: 'card tryit', 'data-type': t.type });
    const st = store.state.tryit[key(L, t)];
    const typeLabel = { predict: 'Predict', choose: 'Choose the design', fill: 'Fill the blanks', fixbug: 'Fix the bug', order: 'Put in order', command: 'Write the command', numeric: 'Work it out', selfcheck: 'Self-check', python: 'Code it' }[t.type] || 'Try it';
    card.appendChild(h('div', { class: 'card-head' }, h('div', null, h('p', { class: 'eyebrow', style: 'margin:0' }, typeLabel)), st ? GA.ui.badge(st.correct === true ? 'Correct' : st.correct === false ? 'Try again' : st.correct === 'self' ? 'Self-checked' : 'Done', st.correct === true ? 'ok' : st.correct === false ? 'warn' : 'muted') : null));
    const prompt = h('div', { class: 'prose', html: t.prompt_html });
    card.appendChild(prompt);
    if (t.code && t.type !== 'fill') card.appendChild(GA.codeBlock(t.code, t.lang || 'python', t.type === 'fixbug' ? 'buggy code' : null));
    const area = h('div', { class: 'tryit-area' });
    const fb = h('div', { class: 'feedback', 'aria-live': 'polite' });
    const reveal = h('div', { class: 'reveal', hidden: true });
    if (t.reveal_html) reveal.innerHTML = t.reveal_html;
    const actions = h('div', { class: 'btn-row' });
    card.append(area, actions, fb, reveal);
    const commitBtn = h('button', { type: 'button', class: 'btn primary' }, 'Check my answer');
    const again = h('button', { type: 'button', class: 'btn ghost', hidden: true, on: { click: () => { const n = render(L, t); card.replaceWith(n); } } }, 'Try again');
    actions.append(commitBtn, again);
    const done = (ok, answer, msg) => {
      commitBtn.disabled = true; again.hidden = false;
      fb.innerHTML = '';
      fb.appendChild(h('p', { class: ok === true ? 'ok-text' : ok === false ? 'bad-text' : '' }, msg || (ok === true ? 'Correct.' : ok === false ? 'Not quite. Read the explanation, then try again.' : 'Compare with the model answer.')));
      reveal.hidden = false;
      GA.ui.enhance(reveal);
      save(L, t, answer, ok);
    };
    const name = GA.ui.id('t');

    if (t.type === 'choose' || ((t.type === 'predict' || t.type === 'fixbug') && t.options)) {
      const opts = optionList(t, name, `${L.id}/${t.id}`);
      area.appendChild(opts);
      commitBtn.addEventListener('click', () => {
        const sel = opts.querySelector('input:checked');
        if (!sel) { fb.textContent = 'Choose an answer first.'; return; }
        const i = Number(sel.value);
        showWhy(opts, t, i);
        if (t.solution) reveal.appendChild(GA.codeBlock(t.solution, t.lang || 'python', 'fixed code'));
        done(i === t.answer, i);
      });
    } else if (t.type === 'predict' || t.type === 'fixbug' || t.type === 'command') {
      const id = GA.ui.id('in');
      const multi = t.type === 'fixbug';
      const input = multi ? h('textarea', { id, rows: '3', spellcheck: 'false', class: 'mono' }) : h('input', { type: 'text', id, spellcheck: 'false', autocomplete: 'off', class: t.type === 'command' ? 'mono' : '' });
      area.appendChild(h('div', { class: 'field' }, h('label', { for: id }, t.type === 'command' ? 'Your command' : 'Your answer'), input));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !multi) { e.preventDefault(); commitBtn.click(); } });
      commitBtn.addEventListener('click', () => {
        if (!input.value.trim()) { fb.textContent = 'Write an answer first.'; return; }
        const ok = t.type === 'command' ? commandMatches(input.value, t.accept) : matches(input.value, t.accept);
        input.disabled = true;
        if (t.solution) reveal.appendChild(GA.codeBlock(t.solution, t.lang || 'python', 'fixed code'));
        reveal.prepend(h('p', { class: 'small muted' }, 'Accepted answers include: ', h('code', null, String((t.accept || [])[0] || '').replace(/^re:/, ''))));
        done(ok, input.value);
      });
    } else if (t.type === 'numeric') {
      const id = GA.ui.id('num');
      const input = h('input', { type: 'number', id, step: 'any', inputmode: 'decimal', style: 'max-width:220px' });
      area.appendChild(h('div', { class: 'field' }, h('label', { for: id }, `Your answer${t.unit ? ' (' + t.unit + ')' : ''}`), input));
      commitBtn.addEventListener('click', () => {
        const v = parseFloat(String(input.value).replace(/,/g, ''));
        if (Number.isNaN(v)) { fb.textContent = 'Enter a number first.'; return; }
        const tol = t.abs_tol != null ? Number(t.abs_tol) : Math.abs(Number(t.answer)) * Number(t.tolerance || 0.02);
        const ok = Math.abs(v - Number(t.answer)) <= tol + 1e-12;
        input.disabled = true;
        done(ok, v, ok ? `Correct: ${GA.fmt.num(t.answer, 3)}${t.unit ? ' ' + t.unit : ''}.` : `The answer is ${GA.fmt.num(t.answer, 3)}${t.unit ? ' ' + t.unit : ''}.`);
      });
    } else if (t.type === 'fill') {
      const parts = String(t.code || '').split('____');
      const pre = h('pre', { class: 'fill-code mono' });
      const inputs = [];
      parts.forEach((p, i) => {
        pre.appendChild(document.createTextNode(p));
        if (i < parts.length - 1) { const inp = h('input', { type: 'text', class: 'blank mono', 'aria-label': `Blank ${i + 1}`, spellcheck: 'false', autocomplete: 'off', size: '10' }); inputs.push(inp); pre.appendChild(inp); }
      });
      area.appendChild(pre);
      commitBtn.addEventListener('click', () => {
        if (inputs.some((x) => !x.value.trim())) { fb.textContent = 'Fill every blank first.'; return; }
        const res = inputs.map((x, i) => commandMatches(x.value, t.blanks[i]) || matches(x.value, t.blanks[i]));
        inputs.forEach((x, i) => { x.disabled = true; x.classList.add(res[i] ? 'right' : 'wrong'); if (!res[i]) x.title = `Expected: ${t.blanks[i][0]}`; });
        reveal.prepend(h('p', { class: 'small' }, 'Expected: ', t.blanks.map((b, i) => [i ? ', ' : '', h('code', null, String(b[0]))])));
        done(res.every(Boolean), inputs.map((x) => x.value));
      });
    } else if (t.type === 'order') {
      const order = shuffleKeep(t.items.map((x, i) => i));
      const ol = h('ol', { class: 'order-list' });
      const draw = () => {
        ol.innerHTML = '';
        order.forEach((idx, pos) => {
          const li = h('li', { class: 'order-item' }, h('span', { class: 'order-text', html: t.items[idx] }),
            h('span', { class: 'order-btns' },
              h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Move up', disabled: pos === 0, on: { click: () => { [order[pos - 1], order[pos]] = [order[pos], order[pos - 1]]; draw(); ol.querySelectorAll('.order-item')[pos - 1].querySelector('button').focus(); } } }, '↑'),
              h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Move down', disabled: pos === order.length - 1, on: { click: () => { [order[pos + 1], order[pos]] = [order[pos], order[pos + 1]]; draw(); ol.querySelectorAll('.order-item')[pos + 1].querySelectorAll('button')[1].focus(); } } }, '↓')));
          ol.appendChild(li);
        });
      };
      draw();
      area.appendChild(ol);
      commitBtn.addEventListener('click', () => {
        const ok = order.every((v, i) => v === i);
        ol.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        ol.querySelectorAll('.order-item').forEach((li, pos) => li.classList.add(order[pos] === pos ? 'right' : 'wrong'));
        reveal.prepend(h('div', null, h('p', { class: 'small' }, h('strong', null, 'Correct order:')), h('ol', null, t.items.map((x) => h('li', { html: x })))));
        done(ok, order.slice());
      });
    } else if (t.type === 'selfcheck') {
      const id = GA.ui.id('sc');
      const ta = h('textarea', { id, rows: '4', placeholder: 'Write or say your answer first, then reveal the model answer and tick the checklist.' });
      area.appendChild(h('div', { class: 'field' }, h('label', { for: id }, 'Your answer (optional notes)'), ta));
      commitBtn.textContent = 'Reveal model answer';
      commitBtn.addEventListener('click', () => {
        reveal.innerHTML = '';
        reveal.appendChild(h('h4', null, 'Check your answer against these points'));
        reveal.appendChild(GA.ui.checklist(`tryit:${key(L, t)}`, t.checklist || []));
        if (t.model_answer_html) { reveal.appendChild(h('h4', null, 'Model answer')); reveal.appendChild(h('div', { class: 'prose', html: t.model_answer_html })); }
        if (t.reveal_html) reveal.appendChild(h('div', { class: 'prose', html: t.reveal_html }));
        done('self', ta.value.slice(0, 2000), 'Self-checked: compare honestly with the points below.');
      });
    } else if (t.type === 'python') {
      const id = GA.ui.id('py');
      const ta = h('textarea', { id, rows: String(Math.min(24, Math.max(8, String(t.starter || '').split('\n').length + 2))), class: 'mono code-edit', spellcheck: 'false', value: (st && st.answer) || t.starter || '' });
      area.appendChild(h('div', { class: 'field' }, h('label', { for: id }, `Your code (${t.file || 'task.py'})`), ta));
      area.appendChild(GA.ui.accordion({ title: 'Tests that must pass', render: (b) => b.appendChild(GA.codeBlock(t.tests || '', 'python', `test_${t.file || 'task.py'}`)) }));
      const out = h('pre', { class: 'run-out', hidden: true, tabindex: '0' });
      commitBtn.textContent = 'Run Python in the browser (needs internet)';
      commitBtn.title = 'Loads Pyodide (Python compiled to WebAssembly) from cdn.jsdelivr.net the first time';
      const dl = h('button', { type: 'button', class: 'btn' , on: { click: () => { GA.ui.downloadText(t.file || 'task.py', ta.value); GA.ui.downloadText(`test_${t.file || 'task.py'}`, pytestFile(t)); } } }, GA.iconEl('download', { size: 18 }), 'Download task + pytest file');
      const sol = h('button', { type: 'button', class: 'btn ghost', on: { click: () => { reveal.hidden = false; reveal.innerHTML = ''; reveal.appendChild(h('h4', null, 'Reference solution')); reveal.appendChild(GA.codeBlock(t.solution || '', 'python', t.file)); if (t.reveal_html) reveal.appendChild(h('div', { class: 'prose', html: t.reveal_html })); } } }, 'Show solution');
      actions.append(dl, sol);
      card.insertBefore(out, fb);
      card.insertBefore(h('p', { class: 'muted small' }, 'Offline: download both files, then run ', h('code', null, `python -m pytest test_${t.file || 'task.py'} -q`), '. A task is marked passed only when the tests really run and pass.'), fb);
      commitBtn.addEventListener('click', async () => {
        commitBtn.disabled = true; out.hidden = false; out.textContent = 'Loading Python (first run downloads about 10 MB)…';
        const code = `${ta.value}\n\n${t.tests || ''}\nprint("all tests passed")\n`;
        const r = await runPython(code);
        commitBtn.disabled = false;
        out.textContent = r.out || (r.ok ? 'all tests passed' : 'Error');
        const passed = r.ok && /all tests passed/.test(r.out || '');
        fb.innerHTML = '';
        fb.appendChild(h('p', { class: passed ? 'ok-text' : 'bad-text' }, passed ? 'All tests passed (ran for real in Pyodide).' : 'The tests did not pass. Read the error above, fix the code and run again.'));
        save(L, t, ta.value, passed ? true : false);
      });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey) { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('    ', s, ta.selectionEnd, 'end'); } });
    }
    return card;
  }

  function shuffleKeep(arr) { // shuffled, but never already in the correct order
    const a = arr.slice();
    for (let n = 0; n < 10; n++) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (a.some((v, i) => v !== i)) break; }
    return a;
  }
  GA.shuffleKeep = shuffleKeep;
  GA.tryit = { render, pytestFile };
})();

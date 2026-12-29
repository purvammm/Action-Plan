// One renderer for every question and task type, plus the quiz runner and the
// mixed-quiz generator. The learner commits an answer before any reveal.

const Quiz = (() => {
  const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.。]+$/, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  function accepts(list, value) {
    const v = String(value ?? '').trim();
    return (list || []).some((a) => {
      if (typeof a === 'string' && a.startsWith('/')) {
        const m = /^\/(.*)\/([a-z]*)$/.exec(a);
        try {
          return m && new RegExp(m[1], m[2]).test(v);
        } catch {
          return false;
        }
      }
      return norm(a) === norm(v);
    });
  }
  const TYPE_LABEL = { single: 'Single answer', predict: 'Predict the output', multi: 'Select all that apply', order: 'Put in order', match: 'Match the pairs', short: 'Short answer', command: 'Write the command', fill: 'Fill the blanks', fixbug: 'Find the bug', design: 'Choose the design', self: 'Self-checked' };
  const isAuto = (q) => q.type !== 'self' && !(q.type === 'design' && q.checklist);

  function codeBlock(code, lang = 'java') {
    const wrap = h('div', { class: 'code', 'data-lang': lang }, h('div', { class: 'code-head' }, h('span', { class: 'code-lang', text: lang }), h('button', { type: 'button', class: 'copy-btn', 'data-copy': '', 'aria-label': 'Copy code', text: 'Copy' })), h('pre', { tabindex: '0' }, h('code', { class: `lang-${lang}`, text: code })));
    return wrap;
  }
  const guessLang = (code) => (/^\s*</.test(code) ? 'xml' : /^\s*(\$|\.\/|mvn|curl|docker|psql|java |kubectl)/m.test(code) ? 'bash' : /^\s*(select|insert|update|create|with)\b/i.test(code) ? 'sql' : /^[\w.-]+\s*[:=]/m.test(code) && !/[;{}]/.test(code) ? 'properties' : 'java');

  // Render one question. opts: { seed, onResult(result), showType, makeCard(source) }
  function render(q, opts = {}) {
    const seed = opts.seed ?? q.id;
    const box = h('div', { class: 'q', 'data-qid': q.id, role: 'group', 'aria-labelledby': `${q.id}-p` });
    const head = h('div', { class: 'q-head' }, opts.number ? h('span', { class: 'badge', text: opts.number }) : null, opts.showType === false ? null : h('span', { class: `badge ${q.type === 'self' ? 'badge-self' : 'badge-muted'}`, text: TYPE_LABEL[q.type] || q.type }));
    const prompt = h('div', { class: 'q-prompt', id: `${q.id}-p`, html: q.prompt || '' });
    box.append(head, prompt);
    if (q.code && !['fixbug', 'fill'].includes(q.type)) box.append(codeBlock(q.code, q.lang || guessLang(q.code)));
    const body = h('div', { class: 'q-body' });
    box.append(body);
    const fb = h('div', { class: 'q-feedback-wrap', 'aria-live': 'polite' });
    const checkBtn = h('button', { type: 'button', class: 'btn btn-primary', text: isAuto(q) ? 'Check' : 'Reveal model answer', disabled: true });
    const actions = h('div', { class: 'btn-row', style: 'margin-top:12px' }, checkBtn);
    box.append(actions, fb);
    let answered = false;
    let getAnswer = () => null;
    let ready = () => false;
    let grade = () => false;
    let showCorrect = () => {};
    const onInput = () => (checkBtn.disabled = answered || !ready());

    if (['single', 'predict', 'design', 'multi'].includes(q.type) && q.options) {
      const multi = q.type === 'multi';
      const name = `${q.id}-${Math.random().toString(36).slice(2, 7)}`;
      const order = opts.shuffle === false ? q.options.map((_, i) => i) : U.shuffle(q.options.map((_, i) => i), seed + ':opts');
      const list = h('ul', { class: 'q-options', role: multi ? 'group' : 'radiogroup', 'aria-labelledby': `${q.id}-p` });
      const inputs = [];
      for (const i of order) {
        const o = q.options[i];
        const inp = h('input', { type: multi ? 'checkbox' : 'radio', name, value: String(i), on: { change: onInput } });
        inputs.push(inp);
        const li = h('li', { role: 'none' }, h('label', { class: 'q-opt', 'data-i': i }, inp, h('span', { class: 'q-opt-text' }, U.il(o.text, 'span'), h('span', { class: 'q-why', hidden: true, html: o.why || '' })), h('span', { class: 'q-mark', 'aria-hidden': 'true' })));
        list.append(li);
      }
      body.append(list);
      const chosen = () => inputs.filter((x) => x.checked).map((x) => +x.value).sort((a, b) => a - b);
      getAnswer = chosen;
      ready = () => chosen().length > 0;
      grade = () => {
        const want = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
        const got = chosen();
        return want.length === got.length && want.every((v, k) => v === got[k]);
      };
      showCorrect = () => {
        for (const lab of U.$$('.q-opt', list)) {
          const i = +lab.dataset.i;
          const o = q.options[i];
          const picked = inputs.find((x) => +x.value === i)?.checked;
          lab.classList.toggle('is-correct', !!o.correct);
          lab.classList.toggle('is-wrong', !o.correct && !!picked);
          lab.querySelector('.q-mark').textContent = o.correct ? '✓ correct' : picked ? '✗ your choice' : '';
          lab.querySelector('.q-why').hidden = false;
          inputs.forEach((x) => (x.disabled = true));
        }
      };
    } else if (q.type === 'order') {
      let items = U.shuffle(q.items.map((t, i) => ({ t, i })), seed + ':order');
      if (items.every((x, k) => x.i === k) && items.length > 1) items = [...items.slice(1), items[0]];
      const ol = h('ol', { class: 'order-list', 'aria-label': 'Items to order' });
      const draw = () => {
        ol.replaceChildren(
          ...items.map((it, k) => {
            const li = h('li', { class: 'order-item', draggable: 'true', 'data-k': k }, h('span', { class: 'oi-n', text: `${k + 1}.` }), U.il(it.t, 'span', { class: 'oi-text' }), h('span', { class: 'btn-row' }, h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move "${U.plainInline(it.t)}" up`, disabled: k === 0 || answered, text: '↑', on: { click: () => move(k, -1) } }), h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move "${U.plainInline(it.t)}" down`, disabled: k === items.length - 1 || answered, text: '↓', on: { click: () => move(k, 1) } })));
            li.addEventListener('dragstart', (e) => {
              if (answered) return e.preventDefault();
              e.dataTransfer.setData('text/plain', String(k));
              li.classList.add('dragging');
            });
            li.addEventListener('dragend', () => li.classList.remove('dragging'));
            li.addEventListener('dragover', (e) => e.preventDefault());
            li.addEventListener('drop', (e) => {
              e.preventDefault();
              const from = +e.dataTransfer.getData('text/plain');
              if (Number.isNaN(from) || from === k) return;
              const [x] = items.splice(from, 1);
              items.splice(k, 0, x);
              touched = true;
              draw();
              onInput();
            });
            return li;
          }),
        );
      };
      let touched = false;
      const move = (k, d) => {
        const j = k + d;
        [items[k], items[j]] = [items[j], items[k]];
        touched = true;
        draw();
        onInput();
        ol.querySelectorAll('.order-item')[j]?.querySelectorAll('button')[d < 0 ? 0 : 1]?.focus();
      };
      draw();
      body.append(h('p', { class: 'kbd-hint', text: 'Drag the items, or use the arrow buttons, then press Check.' }), ol);
      getAnswer = () => items.map((x) => x.i);
      ready = () => touched;
      grade = () => items.every((x, k) => x.i === k);
      showCorrect = () => {
        U.$$('.order-item', ol).forEach((li, k) => li.classList.add(items[k].i === k ? 'is-correct' : 'is-wrong'));
        fbExtra = h('div', null, h('p', { html: '<strong>Correct order:</strong>' }), h('ol', null, q.items.map((t) => U.il(t, 'li'))));
      };
    } else if (q.type === 'match') {
      const rights = U.shuffle(q.pairs.map((p, i) => ({ t: p.right, i })), seed + ':match');
      const sels = [];
      const wrap = h('div', { class: 'match' });
      q.pairs.forEach((p, i) => {
        const id = `${q.id}-m${i}`;
        const sel = h('select', { id, on: { change: onInput } }, h('option', { value: '', text: 'Choose…' }), rights.map((r) => h('option', { value: String(r.i), text: U.plainInline(r.t) })));
        sels.push(sel);
        wrap.append(h('div', { class: 'match-row' }, h('label', { for: id, html: U.inline(p.left) }), sel));
      });
      body.append(wrap);
      getAnswer = () => sels.map((s) => (s.value === '' ? null : +s.value));
      ready = () => sels.every((s) => s.value !== '');
      grade = () => sels.every((s, i) => +s.value === i);
      showCorrect = () => {
        sels.forEach((s, i) => {
          s.disabled = true;
          s.classList.add(+s.value === i ? 'is-correct' : 'is-wrong');
          if (+s.value !== i) s.after(h('div', { class: 'small', html: `Correct: ${U.inline(q.pairs[i].right)}` }));
        });
      };
    } else if (q.type === 'short' || q.type === 'command') {
      const id = `${q.id}-in`;
      const inp = h('input', { type: 'text', id, autocomplete: 'off', spellcheck: 'false', class: q.type === 'command' ? 'mono' : '', style: q.type === 'command' ? 'font-family:var(--mono)' : '', on: { input: onInput, keydown: (e) => e.key === 'Enter' && !checkBtn.disabled && checkBtn.click() } });
      body.append(h('div', { class: 'field' }, h('label', { for: id, class: 'sr-only', text: 'Your answer' }), inp));
      getAnswer = () => inp.value;
      ready = () => inp.value.trim().length > 0;
      grade = () => accepts(q.accept, inp.value);
      showCorrect = () => {
        inp.disabled = true;
        fbExtra = h('div', null, h('p', null, h('strong', { text: 'Model answer: ' })), q.answerHtml ? h('div', { html: q.answerHtml }) : U.il(q.answer, 'p'));
      };
    } else if (q.type === 'fill') {
      const parts = q.code.split('___');
      const inputs = [];
      const pre = h('div', { class: 'fill-code', role: 'group', 'aria-label': 'Code with blanks' });
      parts.forEach((p, i) => {
        pre.append(document.createTextNode(p));
        if (i < parts.length - 1) {
          const inp = h('input', { type: 'text', class: 'fill-input', 'aria-label': `Blank ${i + 1}`, autocomplete: 'off', spellcheck: 'false', on: { input: onInput } });
          inp.style.width = `${Math.max(8, Math.max(...q.blanks[i].map((b) => String(b).length)) + 2)}ch`;
          inputs.push(inp);
          pre.append(inp);
        }
      });
      body.append(pre);
      getAnswer = () => inputs.map((x) => x.value);
      ready = () => inputs.every((x) => x.value.trim());
      grade = () => inputs.every((x, i) => accepts(q.blanks[i], x.value));
      showCorrect = () =>
        inputs.forEach((x, i) => {
          x.disabled = true;
          const ok = accepts(q.blanks[i], x.value);
          x.classList.add(ok ? 'is-correct' : 'is-wrong');
          if (!ok) x.title = `Expected: ${q.blanks[i][0]}`;
          if (!ok) x.after(h('span', { class: 'badge badge-ok', text: q.blanks[i][0] }));
        });
    } else if (q.type === 'fixbug') {
      const lines = q.code.split('\n');
      const btns = [];
      const box2 = h('div', { class: 'code-lines', role: 'group', 'aria-label': 'Code lines: select the faulty line or lines' });
      lines.forEach((ln, i) => {
        const b = h('button', { type: 'button', class: 'code-line', 'aria-pressed': 'false', 'aria-label': `Line ${i + 1}: ${ln.trim() || 'blank'}`, on: { click: () => { if (answered) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); onInput(); } } }, h('span', { class: 'cl-n', text: String(i + 1) }), h('pre', { text: ln || ' ' }));
        btns.push(b);
        box2.append(b);
      });
      body.append(h('p', { class: 'kbd-hint', text: 'Select the line or lines that cause the bug, then press Check.' }), box2);
      const picked = () => btns.map((b, i) => (b.getAttribute('aria-pressed') === 'true' ? i + 1 : 0)).filter(Boolean);
      getAnswer = picked;
      ready = () => picked().length > 0;
      grade = () => {
        const want = [...q.bugLines].sort((a, b) => a - b);
        const got = picked();
        return want.length === got.length && want.every((v, k) => v === got[k]);
      };
      showCorrect = () => {
        btns.forEach((b, i) => q.bugLines.includes(i + 1) && b.classList.add('is-bug'));
        fbExtra = h('div', null, h('p', null, h('strong', { text: `Faulty line${q.bugLines.length > 1 ? 's' : ''}: ${q.bugLines.join(', ')}. ` })), h('div', { html: q.fix || '' }));
      };
    } else {
      // self-checked (type self, or design with a checklist)
      const id = `${q.id}-self`;
      const ta = h('textarea', { id, rows: 5, placeholder: 'Write or say your answer first, then reveal the model answer.', on: { input: onInput } });
      body.append(h('div', { class: 'field' }, h('label', { for: id, text: 'Your answer' }), ta));
      const checks = (q.checklist || []).map((c) => h('label', { class: 'check' }, h('input', { type: 'checkbox' }), U.il(c, 'span')));
      getAnswer = () => ta.value;
      ready = () => ta.value.trim().length > 0;
      grade = () => null;
      showCorrect = () => {
        fbExtra = h('div', null, checks.length ? h('div', null, h('p', null, h('strong', { text: 'Check your answer against this list:' })), checks) : null, h('p', null, h('strong', { text: 'Model answer' })), h('div', { html: q.model || '' }));
      };
      // allow revealing without typing for spoken practice
      setTimeout(() => (checkBtn.disabled = false), 0);
      ready = () => true;
    }

    let fbExtra = null;
    let result = null;
    checkBtn.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      checkBtn.disabled = true;
      const ans = getAnswer();
      const ok = grade();
      fbExtra = null;
      showCorrect();
      const kind = ok === null ? 'self' : ok ? 'ok' : 'bad';
      const title = ok === null ? 'Self-checked' : ok ? 'Correct' : 'Not quite';
      const panel = h('div', { class: `q-feedback ${kind}` }, h('p', null, h('strong', { text: title }), ok === null ? ' · compare your answer with the model answer.' : ''), fbExtra, q.why ? h('div', { html: q.why }) : null);
      fb.replaceChildren(panel);
      if (ok === false && opts.makeCard) {
        const mk = h('button', { type: 'button', class: 'btn btn-sm', text: 'Make a card', on: { click: () => { opts.makeCard(q); mk.disabled = true; mk.textContent = 'Card added'; } } });
        actions.append(mk);
      }
      result = { id: q.id, ok, ans };
      opts.onResult && opts.onResult(result);
    });
    onInput();
    return { el: box, get result() { return result; }, check: () => checkBtn.click() };
  }

  // Front/back text for "Make a card"
  function cardFor(q) {
    const front = U.plain(q.prompt).slice(0, 300) + (q.code ? ' (see the code in the question)' : '');
    let answer = '';
    if (q.options) answer = q.options.filter((o) => o.correct).map((o) => U.plainInline(o.text)).join('; ');
    else if (q.type === 'order') answer = q.items.map((t, i) => `${i + 1}. ${U.plainInline(t)}`).join(' ');
    else if (q.type === 'match') answer = q.pairs.map((p) => `${U.plainInline(p.left)} → ${U.plainInline(p.right)}`).join('; ');
    else if (q.type === 'fill') answer = q.blanks.map((b) => b[0]).join(' · ');
    else if (q.type === 'fixbug') answer = `Line ${q.bugLines.join(', ')}. ${U.plain(q.fix)}`;
    else answer = U.plainInline(q.answer || '') || U.plain(q.model || '');
    const why = U.plain(q.why || '');
    return { front, back: `${answer}${why ? ' — ' + why.slice(0, 400) : ''}` };
  }
  function makeCardFrom(source) {
    return (q) => {
      const c = cardFor(q);
      Store.addMyCard({ ...c, from: source });
      UI.toast('Flashcard added to your review deck.');
    };
  }

  // Full quiz runner: one question at a time, score at the end, retry incorrect.
  function run(container, { id, title, questions, onDone, intro }) {
    const started = Date.now();
    const results = {};
    const answers = {};
    let i = 0;
    const wrap = h('div', { class: 'quiz' });
    container.replaceChildren(wrap);
    const total = questions.length;
    const autoTotal = questions.filter(isAuto).length;
    function step() {
      const q = questions[i];
      const bar = h('div', { class: 'quiz-progress' }, h('span', { class: 'small num', text: `Question ${i + 1} of ${total}` }), h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': i, 'aria-label': 'Quiz progress' }, h('span', { style: `width:${U.pct(i, total)}%` })));
      const next = h('button', { type: 'button', class: 'btn', text: i === total - 1 ? 'See results' : 'Next question', disabled: true, on: { click: () => { i++; i < total ? step() : finish(); } } });
      const r = render(q, {
        seed: `${id}:${q.id}:${started}`,
        number: `Q${i + 1}`,
        makeCard: makeCardFrom(title),
        onResult: (res) => {
          results[q.id] = res.ok;
          answers[q.id] = res.ans;
          next.disabled = false;
          next.focus();
        },
      });
      wrap.replaceChildren(intro && i === 0 ? h('div', { class: 'callout callout-note', html: intro }) : '', bar, r.el, h('div', { class: 'btn-row', style: 'margin-top:12px' }, next));
      const first = r.el.querySelector('input, select, textarea, button.code-line, .order-item button');
      first && first.focus({ preventScroll: true });
      r.el.scrollIntoView({ block: 'nearest' });
      UI.enhance(wrap);
    }
    function finish() {
      const secs = Math.round((Date.now() - started) / 1000);
      const score = Object.entries(results).filter(([qid, ok]) => ok === true).length;
      const auto = Object.fromEntries(Object.entries(results).filter(([, ok]) => ok !== null));
      Store.recordAttempt({ q: id, ans: answers, results: auto, score, total: autoTotal, secs });
      const missed = questions.filter((q) => results[q.id] === false);
      const pctv = U.pct(score, autoTotal);
      wrap.replaceChildren(
        h('div', { class: 'card accent' }, h('p', { class: 'eyebrow', text: 'Result' }), h('div', { class: 'row' }, h('span', { class: 'score-big', text: `${pctv}%` }), h('div', null, h('div', { text: `${score} of ${autoTotal} correct` }), h('div', { class: 'small muted', text: `Time taken: ${Math.floor(secs / 60)} min ${secs % 60} s${total > autoTotal ? ` · ${total - autoTotal} self-checked` : ''}` }))), h('div', { class: 'btn-row', style: 'margin-top:14px' }, missed.length ? h('button', { type: 'button', class: 'btn btn-primary', text: `Retry incorrect (${missed.length})`, on: { click: () => run(container, { id: `${id}:retry`, title, questions: missed, onDone }) } }) : null, h('button', { type: 'button', class: 'btn', text: 'Take it again', on: { click: () => run(container, { id, title, questions: U.shuffle(questions, Date.now()), onDone, intro }) } }))),
        missed.length ? h('div', { class: 'section' }, h('h3', { text: 'Questions you missed' }), h('ul', { class: 'list-plain list-rows' }, missed.map((q) => h('li', null, h('span', { class: 'status-dot partial', text: '!' }), h('span', { style: 'flex:1', text: U.plain(q.prompt).slice(0, 160) }), h('button', { type: 'button', class: 'btn btn-sm', text: 'Make a card', on: { click: (e) => { makeCardFrom(title)(q); e.target.disabled = true; e.target.textContent = 'Card added'; } } }))))) : h('p', { class: 'muted', text: 'No misses this time.' }),
      );
      onDone && onDone({ score, total: autoTotal, pct: pctv, secs, missed });
    }
    if (!total) {
      wrap.append(UI.empty('No questions are available for this quiz yet.'));
      return;
    }
    step();
  }

  // Interleaved quiz across modules, weighted towards questions missed before.
  function mixed(fromModules, count, seed) {
    const wrong = Store.state.quiz.wrong;
    const pools = fromModules
      .map((mid) => Data.module(mid))
      .filter(Boolean)
      .map((m) => [...(m.quiz || []), ...m.lessons.flatMap((l) => l.quick || [])]);
    const r = U.rng(seed ?? Date.now());
    const pick = [];
    const used = new Set();
    let guard = 0;
    while (pick.length < count && guard++ < count * 50) {
      const pool = pools[pick.length % Math.max(1, pools.length)];
      if (!pool || !pool.length) {
        if (pools.every((p) => !p.length)) break;
        continue;
      }
      // weighted choice: missed questions count three times
      const weights = pool.map((q) => (used.has(q.id) ? 0 : wrong[q.id] ? 3 : 1));
      const sum = weights.reduce((a, b) => a + b, 0);
      if (!sum) {
        if (pools.every((p) => p.every((q) => used.has(q.id)))) break;
        pick.push(null);
        pick.pop();
        pools.splice(pools.indexOf(pool), 1);
        continue;
      }
      let x = r() * sum;
      let k = 0;
      while ((x -= weights[k]) > 0) k++;
      used.add(pool[k].id);
      pick.push(pool[k]);
    }
    return pick;
  }

  return { render, run, mixed, accepts, norm, cardFor, makeCardFrom, isAuto, TYPE_LABEL };
})();

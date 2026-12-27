/* Round 2 learning engine: the controls behind every question and try-it task (contract section 7).
   App.qe.control(q, o) -> { el, type, getAnswer(), setAnswer(a), complete(a), grade(a) -> { ok, each? }, show(a, res), focus(), lock() }
     q is a question (single | multi | order | match | short) or a try-it task (predict | mcq | fill | order |
     command | open | widget; tasks use `prompt` where questions use `stem`). Options, items and match targets
     are shuffled with a seed (never left in content order) and answers are kept in content order:
       single -> option index · multi -> sorted option indexes · order -> item indexes in the learner's order ·
       match -> chosen right-hand index per left item (-1 = none) · short, command -> text · fill -> [text per blank] ·
       open, widget -> { text, ticks: [checklist indexes] } (self-checked: grade() returns ok: null).
   App.qe.card(q, o) -> { el, control, checked(), answered(), result(), answer(), submit(), reset() }
     A question card: number, type hint, Check answer (the learner commits before anything is revealed), then the
     verdict, the explanation of every option and "Make a card" for a wrong answer.
     o: { index, total, mode: 'each' | 'end', seed, onChecked(q, res, answer), numLabel, makeCard, compact, level }
   App.qe.runner(o) -> { el, destroy() }
     A list of cards with progress, Finish (or Submit in test mode), the attempt saved with App.quiz.record
     (answers, results, time taken), and a summary with Retry incorrect.
     o: { id, questions, mode, kind, retry, retryHref, againLabel, title, onFinish(rec, results, ms), record,
          groupOf(q) -> quiz id (mixed sets record one attempt per source quiz), numLabel, compact, links }
   App.qe.cardFrom(q) -> { front, back } (plain text) for "Make a card".
   App.qe.typeOf(q), App.qe.seedOf(text), App.qe.perm(n, seed), App.qe.plain(md). */
(function () {
  'use strict';
  var h = U.h;
  var seq = 0;
  function nid(p) { seq += 1; return 'qe' + seq + (p ? '-' + p : ''); }
  function seedOf(s) {
    var x = 2166136261 >>> 0;
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i += 1) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
    return (x % 2147483000) + 1;
  }
  // A shuffled index list 0..n-1 that is never the identity (so content order never gives the answer away).
  function perm(n, seed) {
    var idx = [];
    for (var i = 0; i < n; i += 1) idx.push(i);
    if (n < 2) return idx;
    var p = U.shuffle(idx, seed);
    if (p.every(function (v, j) { return v === j; })) p = p.slice(1).concat(p[0]);
    return p;
  }
  function plain(md) { return U.stripMd(md == null ? '' : String(md)); }
  function mdHtml(src) { return src == null || src === '' ? '' : App.md(String(src)); }
  function inl(src) { return src == null || src === '' ? '' : App.mdInline(String(src)); }
  function hl(code, lang) { return typeof HL !== 'undefined' && HL && HL.highlight ? HL.highlight(String(code), lang || 'text') : U.esc(String(code)); }
  // The shared code-block look (.md-pre): its own horizontal scroll box, so a long line never widens the page.
  function codeBlock(code, lang, label) {
    var name = label || ((typeof HL !== 'undefined' && HL && HL.label ? HL.label(lang || 'text') : (lang || 'Text')) + ' code');
    return h('div', { class: 'qe-code' }, label ? h('p', { class: 'qe-code-label tiny muted' }, label) : null,
      h('pre', { class: 'md-pre qe-pre', tabindex: '0', 'aria-label': name }, h('code', { class: 'lang-' + (lang || 'text'), html: hl(code, lang) })));
  }
  function mark(kind, text) {
    return h('span', { class: 'qe-mark qe-mark-' + kind }, UI.icon(kind === 'ok' ? 'check' : kind === 'bad' ? 'close' : 'info'), text);
  }

  function typeOf(q) {
    var t = q && q.type;
    if (t === 'predict' || t === 'mcq') {
      var nc = (q.options || []).filter(function (o) { return o && o.correct; }).length;
      return q.multi || nc > 1 ? 'multi' : 'single';
    }
    if (t) return t;
    return q && q.options ? 'single' : 'short';
  }
  var HINT = {
    single: 'Choose one answer.', multi: 'Choose all that apply.', order: 'Put the items in order with the Move up and Move down buttons.',
    match: 'Match each item on the left with one on the right.', short: 'Type a short answer.', fill: 'Fill in the blanks.',
    command: 'Type the command, then check it.', open: 'Write your answer first, then compare it with the model answer.',
    widget: 'Use the simulator, write down what you find, then compare.'
  };
  var NEED = {
    single: 'Choose an answer first.', multi: 'Choose at least one answer first.', match: 'Choose a match for every item first.',
    short: 'Type an answer first.', command: 'Type a command first.', fill: 'Fill in every blank first.',
    open: 'Write a few words first: committing to an answer before you look is what makes it stick.', widget: 'Write down what you found first.'
  };

  // ---------------------------------------------------------------- choices (single, multi, predict, mcq)
  function choiceControl(q, o, multi) {
    var opts = q.options || [];
    var order = perm(opts.length, o.seed);
    var name = nid('opt');
    var list = h('div', { class: 'qe-choices', role: multi ? 'group' : 'radiogroup', 'aria-labelledby': o.labelId });
    var rows = order.map(function (oi) {
      var input = h('input', { type: multi ? 'checkbox' : 'radio', name: name, value: String(oi) });
      var status = h('span', { class: 'qe-status' });
      var why = h('div', { class: 'qe-why small', hidden: true });
      var lab = h('label', { class: 'choice qe-choice' }, input, h('span', { class: 'choice-title', html: inl(opts[oi] && opts[oi].text) }));
      var row = h('div', { class: 'qe-opt' }, lab, status, why);
      list.appendChild(row);
      return { oi: oi, input: input, row: row, why: why, status: status };
    });
    var correct = [];
    opts.forEach(function (x, i) { if (x && x.correct) correct.push(i); });
    return {
      el: list,
      getAnswer: function () {
        var sel = rows.filter(function (r) { return r.input.checked; }).map(function (r) { return r.oi; }).sort(function (a, b) { return a - b; });
        if (!sel.length) return null;
        return multi ? sel : sel[0];
      },
      setAnswer: function (a) {
        var set = a == null ? [] : multi ? a : [a];
        rows.forEach(function (r) { r.input.checked = set.indexOf(r.oi) >= 0; });
      },
      complete: function (a) { return a != null && (!multi || a.length > 0); },
      grade: function (a) {
        if (a == null) return { ok: false };
        if (multi) return { ok: Match.sameSet(a, correct) };
        return { ok: correct.indexOf(a) >= 0 };
      },
      show: function (a) {
        var chosen = a == null ? [] : multi ? a : [a];
        rows.forEach(function (r) {
          var isC = correct.indexOf(r.oi) >= 0;
          var picked = chosen.indexOf(r.oi) >= 0;
          r.input.disabled = true;
          r.row.classList.add(isC ? 'is-correct' : 'is-incorrect');
          if (picked) r.row.classList.add('is-picked');
          r.status.innerHTML = '';
          if (picked && isC) r.status.appendChild(mark('ok', 'Your answer: correct'));
          else if (picked) r.status.appendChild(mark('bad', 'Your answer: incorrect'));
          else if (isC) r.status.appendChild(mark('ok', multi ? 'Also correct (you did not choose it)' : 'The correct answer'));
          var why = opts[r.oi] && opts[r.oi].why;
          if (why) { r.why.innerHTML = mdHtml(why); r.why.hidden = false; }
        });
      },
      lock: function () { rows.forEach(function (r) { r.input.disabled = true; }); },
      focus: function () { if (rows[0]) rows[0].input.focus(); }
    };
  }

  // ---------------------------------------------------------------- order (keyboard: Move up / Move down buttons)
  function orderControl(q, o) {
    var items = q.items || [];
    var cur = perm(items.length, o.seed);
    var list = h('ol', { class: 'qe-order', 'aria-labelledby': o.labelId });
    var locked = false;
    var shown = null;
    function move(pos, d) {
      var np = pos + d;
      if (locked || np < 0 || np >= cur.length) return;
      var t = cur[pos];
      cur[pos] = cur[np];
      cur[np] = t;
      draw(np, d);
      UI.announce(plain(items[t]) + ': now position ' + (np + 1) + ' of ' + cur.length);
    }
    function draw(focusPos, dir) {
      list.innerHTML = '';
      cur.forEach(function (oi, pos) {
        var text = plain(items[oi]);
        var up = h('button', { type: 'button', class: 'btn btn-sm btn-ghost qe-move', 'aria-label': 'Move up: ' + text, title: 'Move up', disabled: locked || pos === 0, onclick: function () { move(pos, -1); } }, '↑');
        var down = h('button', { type: 'button', class: 'btn btn-sm btn-ghost qe-move', 'aria-label': 'Move down: ' + text, title: 'Move down', disabled: locked || pos === cur.length - 1, onclick: function () { move(pos, 1); } }, '↓');
        var status = null;
        if (shown) status = shown[pos] ? mark('ok', 'Right position') : mark('bad', 'Belongs at position ' + (oi + 1));
        var li = h('li', { class: 'qe-order-item' + (shown ? (shown[pos] ? ' is-correct' : ' is-incorrect') : '') },
          h('span', { class: 'qe-order-pos', 'aria-hidden': 'true' }, String(pos + 1)),
          h('span', { class: 'qe-order-text grow', html: inl(items[oi]) }),
          status, locked ? null : h('span', { class: 'qe-order-btns' }, up, down));
        list.appendChild(li);
        if (focusPos === pos && !locked) {
          var target = dir < 0 ? (pos === 0 ? down : up) : (pos === cur.length - 1 ? up : down);
          setTimeout(function () { target.focus(); }, 0);
        }
      });
    }
    draw(-1, 0);
    var solution = h('div', { class: 'qe-solution', hidden: true });
    var wrap = h('div', { class: 'qe-order-wrap' }, list, solution);
    return {
      el: wrap,
      getAnswer: function () { return cur.slice(); },
      setAnswer: function (a) { if (Array.isArray(a) && a.length === items.length) { cur = a.slice(); draw(-1, 0); } },
      complete: function () { return true; },
      grade: function (a) { var r = Match.order(a || [], items.length); return { ok: r.ok, each: r.positions }; },
      show: function (a, res) {
        locked = true;
        if (a) cur = a.slice();
        shown = res && res.each ? res.each : cur.map(function (oi, pos) { return oi === pos; });
        draw(-1, 0);
        if (!res || !res.ok) {
          solution.innerHTML = '';
          solution.appendChild(h('p', { class: 'small' }, h('strong', null, 'The correct order:')));
          solution.appendChild(h('ol', { class: 'small' }, items.map(function (it) { return h('li', { html: inl(it) }); })));
          solution.hidden = false;
        }
      },
      lock: function () { locked = true; draw(-1, 0); },
      focus: function () { var b = list.querySelector('button:not([disabled])'); if (b) b.focus(); }
    };
  }

  // ---------------------------------------------------------------- match (one select per left item)
  function matchControl(q, o) {
    var pairs = q.pairs || [];
    var rightOrder = perm(pairs.length, o.seed);
    var wrap = h('div', { class: 'qe-match', role: 'group', 'aria-labelledby': o.labelId });
    var rows = pairs.map(function (p, i) {
      var sel = h('select', { class: 'select qe-select', id: nid('m') },
        h('option', { value: '' }, 'Choose…'),
        rightOrder.map(function (ri) { return h('option', { value: String(ri) }, plain(pairs[ri].right)); }));
      var status = h('span', { class: 'qe-status' });
      var row = h('div', { class: 'qe-match-row' }, h('label', { for: sel.id, class: 'qe-match-left', html: inl(p.left) }), sel, status);
      wrap.appendChild(row);
      return { sel: sel, row: row, status: status };
    });
    return {
      el: wrap,
      getAnswer: function () {
        var a = rows.map(function (r) { return r.sel.value === '' ? -1 : parseInt(r.sel.value, 10); });
        return a.some(function (x) { return x >= 0; }) ? a : null;
      },
      setAnswer: function (a) { rows.forEach(function (r, i) { r.sel.value = a && a[i] >= 0 ? String(a[i]) : ''; }); },
      complete: function (a) { return !!a && a.every(function (x) { return x >= 0; }); },
      grade: function (a) { var r = Match.pairs(a || [], pairs.length); return { ok: r.ok, each: r.each }; },
      show: function (a, res) {
        rows.forEach(function (r, i) {
          r.sel.disabled = true;
          var ok = res && res.each ? res.each[i] : false;
          r.row.classList.add(ok ? 'is-correct' : 'is-incorrect');
          r.status.innerHTML = '';
          r.status.appendChild(ok ? mark('ok', 'Correct') : mark('bad', 'Correct match: ' + plain(pairs[i].right)));
        });
      },
      lock: function () { rows.forEach(function (r) { r.sel.disabled = true; }); },
      focus: function () { if (rows[0]) rows[0].sel.focus(); }
    };
  }

  // ---------------------------------------------------------------- short answers and commands
  function textControl(q, o, isCommand) {
    var input = h('input', { class: 'input' + (isCommand ? ' qe-cmd-input' : ''), id: nid('t'), type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      placeholder: isCommand ? 'aws …' : '' });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && o.onEnter) { e.preventDefault(); o.onEnter(); } });
    var status = h('div', { class: 'qe-status' });
    var field = h('div', { class: 'field qe-text' + (isCommand ? ' qe-command' : '') },
      h('label', { for: input.id }, isCommand ? 'Your command' : 'Your answer'),
      isCommand ? h('div', { class: 'qe-prompt-row' }, h('span', { class: 'qe-prompt', 'aria-hidden': 'true' }, '$'), input) : input, status);
    return {
      el: field,
      getAnswer: function () { var v = input.value.trim(); return v ? v : null; },
      setAnswer: function (a) { input.value = a || ''; },
      complete: function (a) { return !!a; },
      grade: function (a) { return { ok: !!a && Match.test(a, q.accept || []).ok }; },
      show: function (a, res) {
        input.readOnly = true;
        field.classList.add(res && res.ok ? 'is-correct' : 'is-incorrect');
        status.innerHTML = '';
        status.appendChild(res && res.ok ? mark('ok', 'Accepted') : mark('bad', a ? 'Not accepted' : 'Not answered'));
        var shownAnswer = isCommand ? (q.model || Match.display(q.accept)) : Match.display(q.accept);
        if (shownAnswer && !isCommand) status.appendChild(h('p', { class: 'small' }, 'An accepted answer: ', h('code', null, shownAnswer)));
        if (isCommand && shownAnswer) status.appendChild(codeBlock(shownAnswer, 'bash', 'Model command'));
      },
      lock: function () { input.readOnly = true; },
      focus: function () { input.focus(); }
    };
  }

  // ---------------------------------------------------------------- fill in the blanks (prompt with ___)
  function fillControl(q, o) {
    var answers = q.answers || [];
    var n = 0;
    var src = String(q.prompt || '').replace(/_{3,}/g, function () { var m = 'QEBLANK' + n + 'X'; n += 1; return m; });
    var box = h('div', { class: 'qe-fill', id: o.labelId, html: mdHtml(src) });
    var inputs = [];
    var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) if (/QEBLANK\d+X/.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(/(QEBLANK\d+X)/);
      var frag = document.createDocumentFragment();
      parts.forEach(function (p) {
        var m = /^QEBLANK(\d+)X$/.exec(p);
        if (!m) { if (p) frag.appendChild(document.createTextNode(p)); return; }
        var i = +m[1];
        var len = Math.max(6, Math.min(24, String(Match.display(answers[i] || []) || '').length + 2));
        var inp = h('input', { class: 'input qe-blank', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', size: String(len), 'aria-label': 'Blank ' + (i + 1) + ' of ' + n });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && o.onEnter) { e.preventDefault(); o.onEnter(); } });
        inputs[i] = inp;
        frag.appendChild(inp);
      });
      node.parentNode.replaceChild(frag, node);
    });
    var status = h('div', { class: 'qe-status' });
    return {
      el: h('div', { class: 'qe-fill-wrap' }, box, status),
      ownsStem: true,
      getAnswer: function () { var v = inputs.map(function (i) { return i ? i.value.trim() : ''; }); return v.some(Boolean) ? v : null; },
      setAnswer: function (a) { inputs.forEach(function (i, k) { if (i) i.value = (a && a[k]) || ''; }); },
      complete: function (a) { return !!a && a.length >= inputs.length && a.every(function (x) { return !!x; }); },
      grade: function (a) { var each = Match.fill(a || [], answers); return { ok: each.length > 0 && each.every(Boolean), each: each }; },
      show: function (a, res) {
        var each = (res && res.each) || [];
        inputs.forEach(function (inp, i) {
          if (!inp) return;
          inp.readOnly = true;
          inp.classList.add(each[i] ? 'is-correct' : 'is-incorrect');
          inp.setAttribute('aria-label', 'Blank ' + (i + 1) + ': ' + (each[i] ? 'correct' : 'incorrect, an accepted answer is ' + (Match.display(answers[i] || []) || '')));
        });
        status.innerHTML = '';
        var wrong = [];
        each.forEach(function (ok, i) { if (!ok) wrong.push(i); });
        if (!wrong.length) status.appendChild(mark('ok', 'Every blank is right'));
        else status.appendChild(h('div', null, mark('bad', U.plural(wrong.length, 'blank') + ' to fix'),
          h('ul', { class: 'small' }, wrong.map(function (i) { return h('li', null, 'Blank ' + (i + 1) + ': ', h('code', null, Match.display(answers[i] || []) || '')); }))));
      },
      lock: function () { inputs.forEach(function (i) { if (i) i.readOnly = true; }); },
      focus: function () { if (inputs[0]) inputs[0].focus(); }
    };
  }

  // ---------------------------------------------------------------- open and widget tasks (self-checked)
  function selfControl(q, o, isWidget) {
    var ta = h('textarea', { class: 'textarea', id: nid('o'), rows: isWidget ? '3' : '5' });
    var host = null;
    if (isWidget && q.widget) {
      var markup = typeof Blocks !== 'undefined' && Blocks.render ? Blocks.render([{ type: 'widget', widget: q.widget, preset: q.preset }], App.mdContext())
        : '<p class="widget-missing">The simulator is not available in this build.</p>';
      host = h('div', { class: 'qe-widget', html: markup });
    }
    var reveal = h('div', { class: 'qe-self', hidden: true });
    var ticks = [];
    var tally = h('p', { class: 'qe-tally small', 'aria-live': 'polite' });
    function count() {
      var n = ticks.filter(function (c) { return c.checked; }).length;
      tally.textContent = 'Self-checked: ' + n + ' of ' + ticks.length + ' points covered.';
    }
    return {
      el: h('div', { class: 'qe-open' }, host, h('div', { class: 'field' }, h('label', { for: ta.id }, isWidget ? 'What did you find?' : 'Your answer'), ta), reveal),
      getAnswer: function () {
        var t = ta.value.trim();
        if (t.length < 2) return null;
        var out = { text: t.slice(0, 4000) };
        if (ticks.length) out.ticks = ticks.map(function (c, i) { return c.checked ? i : -1; }).filter(function (i) { return i >= 0; });
        return out;
      },
      setAnswer: function (a) { ta.value = (a && a.text) || ''; },
      complete: function (a) { return !!a; },
      grade: function () { return { ok: null, self: true }; },
      show: function () {
        ta.readOnly = true;
        reveal.innerHTML = '';
        var list = q.checklist || [];
        if (list.length) {
          var ul = h('ul', { class: 'qe-checklist' });
          ticks = list.map(function (item) {
            var cb = h('input', { type: 'checkbox', onchange: count });
            ul.appendChild(h('li', null, h('label', { class: 'check' }, cb, h('span', { html: inl(item) }))));
            return cb;
          });
          reveal.appendChild(h('p', { class: 'small' }, h('strong', null, 'Tick what your answer covered:')));
          reveal.appendChild(ul);
          reveal.appendChild(tally);
          count();
        }
        if (q.model) reveal.appendChild(h('div', { class: 'qe-model' }, h('p', { class: 'qe-model-title small' }, h('strong', null, isWidget ? 'What to look for' : 'Model answer')), h('div', { html: mdHtml(q.model) })));
        reveal.hidden = false;
      },
      lock: function () { ta.readOnly = true; },
      focus: function () { ta.focus(); }
    };
  }

  function control(q, o) {
    o = o || {};
    var t = typeOf(q);
    var c;
    if (t === 'single' || t === 'multi') c = choiceControl(q, o, t === 'multi');
    else if (t === 'order') c = orderControl(q, o);
    else if (t === 'match') c = matchControl(q, o);
    else if (t === 'short') c = textControl(q, o, false);
    else if (t === 'command') c = textControl(q, o, true);
    else if (t === 'fill') c = fillControl(q, o);
    else if (t === 'open') c = selfControl(q, o, false);
    else if (t === 'widget') c = selfControl(q, o, true);
    else c = selfControl(q, o, false);
    c.type = t;
    return c;
  }

  // ---------------------------------------------------------------- "Make a card"
  function cardFrom(q) {
    var t = typeOf(q);
    var front = plain(q.stem || q.prompt || '');
    var back = '';
    if (q.options) back = q.options.filter(function (x) { return x && x.correct; }).map(function (x) { return plain(x.text); }).join('; ');
    else if (t === 'order') back = (q.items || []).map(plain).join(' → ');
    else if (t === 'match') back = (q.pairs || []).map(function (p) { return plain(p.left) + ': ' + plain(p.right); }).join('; ');
    else if (t === 'short') back = Match.display(q.accept || []) || '';
    else if (t === 'command') back = q.model || Match.display(q.accept || []) || '';
    else if (t === 'fill') back = (q.answers || []).map(function (v) { return Match.display(v || []) || ''; }).join(', ');
    else back = plain(q.model || '');
    var ex = q.explain;
    if (!ex && q.options) { var c = q.options.filter(function (x) { return x && x.correct; })[0]; ex = c && c.why; }
    if (ex) back += (back ? '\n\n' : '') + plain(ex);
    return { front: front.slice(0, 1900), back: (back || 'See the explanation in the course.').slice(0, 3900) };
  }

  // ---------------------------------------------------------------- one question card
  function card(q, o) {
    o = o || {};
    var t = typeOf(q);
    var labelId = nid('stem');
    var state = { checked: false, answer: null, res: null };
    var msg = h('p', { class: 'qe-msg small', role: 'status' });
    var fb = h('div', { class: 'qe-feedback' });
    var actions = h('div', { class: 'qe-actions row' });
    var ctrl = control(q, { seed: o.seed || seedOf(q.id || q.prompt || q.stem), labelId: labelId, onEnter: function () { if (o.mode !== 'end') check(); } });
    var stem = ctrl.ownsStem ? null : h('div', { class: 'qe-stem', id: labelId, html: mdHtml(q.stem || q.prompt || '') });
    var hintText = t === 'multi' && q.pick ? 'Choose ' + q.pick + '.' : HINT[t] || '';
    var badges = [];
    if (o.badges) badges = o.badges;
    var head = (o.index != null || badges.length) ? h('div', { class: 'qe-head row row-between' },
      o.index != null ? h('p', { class: 'qe-num eyebrow' }, (o.numLabel || 'Question') + ' ' + (o.index + 1) + (o.total ? ' of ' + o.total : '')) : h('span'),
      badges.length ? h('span', { class: 'row qe-badges' }, badges) : null) : null;
    var root = h('article', { class: 'qe' + (o.compact ? ' qe-compact' : '') + ' qe-' + t, id: o.domId || (q.id ? 'q-' + q.id : null), 'data-qid': q.id || null, 'aria-labelledby': labelId },
      head, stem, q.code ? codeBlock(q.code, q.lang) : null, hintText ? h('p', { class: 'qe-hint small muted' }, hintText) : null,
      ctrl.el, msg, actions, fb);
    if (o.mode !== 'end') actions.appendChild(UI.button(o.checkLabel || (t === 'open' || t === 'widget' ? 'Compare with the model' : 'Check answer'), { kind: 'primary', size: 'sm', onClick: check, className: 'qe-check' }));

    function check() {
      if (state.checked) return;
      var a = ctrl.getAnswer();
      if (!ctrl.complete(a)) { msg.textContent = NEED[t] || 'Answer first.'; ctrl.focus(); return; }
      msg.textContent = '';
      finish(a, true);
    }
    function finish(a, focusAfter) {
      state.checked = true;
      state.answer = a;
      state.res = a == null && t !== 'open' && t !== 'widget' ? { ok: false, unanswered: true } : ctrl.grade(a);
      if (state.res.unanswered && (t === 'match' || t === 'fill')) state.res = Object.assign(ctrl.grade(a), { ok: false, unanswered: true });
      ctrl.show(a, state.res);
      actions.innerHTML = '';
      fb.innerHTML = '';
      var ok = state.res.ok;
      root.classList.add(ok === true ? 'is-right' : ok === false ? 'is-wrong' : 'is-self');
      var verdict = h('p', { class: 'qe-verdict ' + (ok === true ? 'is-ok' : ok === false ? 'is-bad' : 'is-self'), tabindex: '-1' },
        UI.icon(ok === true ? 'check' : ok === false ? 'close' : 'info'),
        ok === true ? 'Correct' : ok === false ? (state.res.unanswered ? 'Not answered' : 'Not quite') : 'Self-checked');
      fb.appendChild(verdict);
      if (ok === null) fb.appendChild(h('p', { class: 'small muted' }, 'This task cannot be checked automatically, so the result is self-checked: compare your answer with the points above.'));
      if (q.explain) fb.appendChild(h('div', { class: 'qe-explain', html: mdHtml(q.explain) }));
      var tools = h('div', { class: 'row qe-tools' });
      if (ok === false && o.makeCard !== false && App.cards && App.cards.addCustom) {
        var mk = UI.button('Make a card', { size: 'sm', icon: 'cards', onClick: function () {
          var c = cardFrom(q);
          App.cards.addCustom({ front: c.front, back: c.back, src: q.id || '' });
          mk.disabled = true;
          mk.textContent = 'Card added to your deck';
          App.toast('Card added: it is due for review today.', { kind: 'ok' });
        } });
        tools.appendChild(mk);
      }
      if (o.extraTools) o.extraTools(tools, q, state);
      if (tools.childNodes.length) fb.appendChild(tools);
      if (focusAfter) { try { verdict.focus({ preventScroll: false }); } catch (e) { verdict.focus(); } }
      UI.announce((ok === true ? 'Correct.' : ok === false ? 'Not quite.' : 'Self-checked.') + ' Explanations are shown.');
      if (o.onChecked) o.onChecked(q, state.res, a);
    }
    return {
      el: root,
      control: ctrl,
      checked: function () { return state.checked; },
      answered: function () { return ctrl.complete(ctrl.getAnswer()); },
      answer: function () { return state.checked ? state.answer : ctrl.getAnswer(); },
      result: function () { return state.res; },
      check: check,
      submit: function () { if (!state.checked) { var a = ctrl.getAnswer(); finish(ctrl.complete(a) || t === 'order' ? a : (a && (t === 'match' || t === 'fill') ? a : null), false); } }
    };
  }

  // ---------------------------------------------------------------- a list of questions with a saved attempt
  function fmtMs(ms) { var s = Math.round((ms || 0) / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; }

  function runner(o) {
    o = o || {};
    var qs = (o.questions || []).filter(function (q) { return q && (q.id || q.prompt); });
    var started = Date.now();
    var answers = {};
    var results = {};
    var done = false;
    var salt = o.id ? App.quiz.attempts(o.id).length : 0;
    var testMode = o.mode === 'end';
    var progress = h('p', { class: 'qe-progress small muted', 'aria-live': 'polite' });
    var summary = h('section', { class: 'qe-summary card', tabindex: '-1', hidden: true, 'aria-label': 'Result' });
    var list = h('ol', { class: 'qe-list' });
    var cards = qs.map(function (q, i) {
      var c = card(q, { index: i, total: qs.length, mode: o.mode, numLabel: o.numLabel, compact: o.compact, badges: o.badgesFor ? o.badgesFor(q) : null, extraTools: o.extraTools, makeCard: o.makeCard,
        seed: seedOf((q.id || i) + ':' + salt),
        onChecked: function (qq, res, a) {
          if (qq.id) { answers[qq.id] = a; if (res.ok !== null) results[qq.id] = res.ok === true; }
          update();
          if (!testMode && !done && cards.every(function (x) { return x.checked(); })) finish();
        } });
      list.appendChild(h('li', { class: 'qe-item' }, c.el));
      return c;
    });
    var finishBtn = UI.button(testMode ? 'Submit answers' : 'Finish now', { kind: testMode ? 'primary' : null, onClick: function () { early(); } });
    var foot = h('div', { class: 'qe-foot row row-between' }, progress, o.compact && !testMode ? null : finishBtn);
    function update() {
      var n = cards.filter(function (c) { return c.checked(); }).length;
      var right = Object.keys(results).filter(function (k) { return results[k]; }).length;
      if (testMode) progress.textContent = cards.filter(function (c) { return c.answered(); }).length + ' of ' + cards.length + ' answered';
      else progress.textContent = n + ' of ' + cards.length + ' checked' + (n ? ' · ' + right + ' correct' : '');
    }
    list.addEventListener('change', update);
    list.addEventListener('click', function () { if (testMode) setTimeout(update, 0); });
    update();
    function early() {
      if (done) return;
      var open = cards.filter(function (c) { return testMode ? !c.answered() : !c.checked(); }).length;
      if (!open) { if (testMode) finish(); else finish(); return; }
      UI.confirm({ title: testMode ? 'Submit with unanswered questions?' : 'Finish now?', body: testMode ? U.plural(open, 'question is', 'questions are') + ' unanswered; they count as incorrect.' : U.plural(open, 'question has', 'questions have') + ' not been checked. Only the checked questions are saved.',
        confirmLabel: testMode ? 'Submit' : 'Finish' }).then(function (yes) { if (yes) finish(); });
    }
    function finish() {
      if (done) return;
      done = true;
      if (testMode) cards.forEach(function (c) { c.submit(); });
      var ms = Date.now() - started;
      var ids = Object.keys(results);
      var right = ids.filter(function (k) { return results[k]; }).length;
      var rec = null;
      if (o.record !== false && ids.length) {
        if (o.groupOf) {
          var groups = {};
          qs.forEach(function (q) { if (q.id in results) { var g = o.groupOf(q) || o.id; (groups[g] = groups[g] || []).push(q.id); } });
          Object.keys(groups).forEach(function (g) {
            var a = {}, r = {};
            groups[g].forEach(function (id) { a[id] = answers[id]; r[id] = results[id]; });
            rec = App.quiz.record(g, { answers: a, results: r, ms: Math.round(ms * groups[g].length / ids.length), kind: o.kind, retry: o.retry || undefined });
          });
        } else {
          rec = App.quiz.record(o.id, { answers: answers, results: results, ms: ms, kind: o.kind, retry: o.retry || undefined, mode: testMode ? 'test' : undefined });
        }
      }
      finishBtn.disabled = true;
      var missed = qs.filter(function (q) { return results[q.id] === false; });
      summary.innerHTML = '';
      var pctv = ids.length ? right / ids.length : 0;
      summary.appendChild(h('div', { class: 'row qe-sum-top' }, UI.progressRing(pctv, { label: 'Score', text: right + '/' + ids.length, size: 76 }),
        h('div', { class: 'grow stack-sm stack' }, h('h2', { class: 'card-title' }, o.summaryTitle || (o.retry ? 'Retry finished' : 'Quiz finished')),
          h('p', null, right + ' of ' + U.plural(ids.length, 'question') + ' correct (' + U.pct(pctv) + ') in ' + fmtMs(ms) + '.' + (o.record !== false && ids.length ? ' The attempt is saved.' : '')),
          missed.length ? h('p', { class: 'small muted' }, 'Missed: ', missed.map(function (q, i) { return [i ? ', ' : '', h('a', { href: '#q-' + q.id, onclick: function (e) { e.preventDefault(); var t = document.getElementById('q-' + q.id); if (t) { t.scrollIntoView({ block: 'start' }); var v = t.querySelector('.qe-verdict'); if (v) v.focus({ preventScroll: true }); } } }, 'question ' + (qs.indexOf(q) + 1))]; })) : h('p', { class: 'small muted' }, ids.length ? 'No misses. Spaced review keeps it that way: come back to this quiz in a week.' : 'Nothing was checked, so nothing was saved.'))));
      var btns = h('div', { class: 'row' });
      if (missed.length && o.retryHref) btns.appendChild(UI.button('Retry incorrect (' + missed.length + ')', { kind: 'primary', icon: 'undo', href: o.retryHref }));
      if (o.againHref !== false) btns.appendChild(UI.button(o.againLabel || 'Take it again', { onClick: function () { App.refresh(); } }));
      (o.links || []).forEach(function (l) { btns.appendChild(UI.button(l.label, { href: l.href, onClick: l.onClick, icon: l.icon })); });
      summary.appendChild(btns);
      summary.hidden = false;
      if (o.onFinish) o.onFinish(rec, results, ms, summary);
      setTimeout(function () { try { summary.focus({ preventScroll: true }); summary.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }, 0);
      update();
    }
    var el = h('div', { class: 'qe-runner' + (testMode ? ' is-test' : '') }, testMode ? summary : null, list, foot, testMode ? null : summary);
    if (!qs.length) el = h('div', { class: 'qe-runner' }, UI.emptyState({ compact: true, title: o.emptyTitle || 'No questions here yet', body: o.emptyBody || 'Questions appear here when the content is in the course.', level: 3 }));
    return { el: el, cards: cards, finish: finish, destroy: function () { done = true; } };
  }

  App.qe = { control: control, card: card, runner: runner, cardFrom: cardFrom, typeOf: typeOf, seedOf: seedOf, perm: perm, plain: plain, codeBlock: codeBlock, mark: mark, fmtMs: fmtMs, HINT: HINT };
})();

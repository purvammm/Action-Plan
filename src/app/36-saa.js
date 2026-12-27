/* SAA-C03 practice screens (task ui-saa). Loads after the index views and the quiz engine (App.qe).
   #/practice/saa         The scenario trainer. The learner picks what to practise (?focus=weak | all | drills |
                          domain-N | task-N.N; default: weakest domain first, from App.saa.stats()), then for one
                          question at a time: 1. highlights the requirement words in the stem (mouse, touch or
                          keyboard, or "Skip highlighting"), 2. commits an answer (single, or multiple with
                          "choose N"), 3. reads the feedback: right or not, why each option is right or wrong, the
                          decision rule (explain), the official keywords against the highlights, the lessons to
                          revise and "Make a card" for a miss. Every answer: App.saa.record(qid, { ok, ms, kw })
                          (kw = [phrases found, phrases] only when the learner highlighted). ?q=<id> opens one
                          question. Questions of a practice exam the learner has not taken yet are kept out of the
                          trainer unless the learner includes them, so the exams stay a fair test.
   #/practice/exam/:id    Practice exam mode (exam1, exam2): the countdown (130 minutes for 65 questions; 2 minutes
                          a question when a build has fewer) keeps running across reloads, flag for review, a
                          question grid, optional highlighting, submit with a list of unanswered and flagged
                          questions. Results: percentage, the course target (80%), score by domain against the
                          weights, time used and a review of every question. Saved with App.saa.exam(id, { score,
                          max, ms, answers, byDomain, order, flags, hl, salt, minutes, of, partial?, timeUp? }) and
                          each answered question with App.saa.record. ?review=last | <attempt at> shows a result.
   #/reference/saa-map    The exam map: the task statements with their skills, the lessons whose `exam` field lists
                          them, the labs of those modules and the practice questions by set. ?task=N.N scrolls to one.
   Widgets.define('saa-trainer'): a card that links to the trainer, for content that embeds the widget.
   State: App.saa, App.attempts, App.cards.addCustom, App.ext/App.setExt('saa-trainer') (focus, current question,
   phase, highlights) and App.ext/App.setExt('saa-exam') (the exam in progress).
   App.saaUi exposes the pure helpers (stem words, keyword ranges and scores, the practice queue) for tests. */
(function () {
  'use strict';
  var h = U.h;
  var seq = 0;
  function nid(p) { seq += 1; return 'saa-' + p + '-' + seq; }

  var TRAINER = 'saa-trainer';
  var EXAM = 'saa-exam';
  var TARGET = 0.8;          // course readiness target for each practice exam (brief A10)
  var MIN_KNOWN = 3;         // answers before a domain's accuracy is trusted when ordering "weakest first"
  var DOMAINS = [1, 2, 3, 4];
  var THRESHOLDS = [60, 30, 15, 10, 5, 1];   // minutes left that are announced (politely) during an exam
  var SET_NAMES = { exam1: 'Practice exam 1', exam2: 'Practice exam 2', drill: 'Domain drills' };
  var mem = { started: {}, n: 0, ok: 0, recent: [], focusNext: null, fresh: null };   // this page session only

  // ---------------------------------------------------------------- content helpers
  function data() { return App.course.data(); }
  function factValue(key, d) { var f = App.mdContext().fact(key); return f && typeof f === 'object' && f.value != null ? f.value : d; }
  function fullSize() { return +factValue('values.saa.questions', 65) || 65; }
  function fullMinutes() { return +factValue('values.saa.minutes', 130) || 130; }
  function correctIdx(q) { var out = []; q.options.forEach(function (o, i) { if (o && o.correct) out.push(i); }); return out; }
  function valid(q) { return !!(q && q.id && q.stem && Array.isArray(q.options) && q.options.length >= 2 && correctIdx(q).length); }
  function questions() { return (data().saa || []).filter(valid); }
  function question(id) { var r = id ? App.course.question(id) : null; return r && r.source === 'saa' && valid(r.q) ? r.q : null; }
  function isMulti(q) { return q.type === 'multi' || correctIdx(q).length > 1; }
  function pickOf(q) { return isMulti(q) ? (+q.pick || correctIdx(q).length) : 1; }
  function complete(q, a) {
    if (a == null) return false;
    if (isMulti(q)) return Array.isArray(a) && a.length === pickOf(q);
    return typeof a === 'number' && a >= 0;
  }
  function gradeA(q, a) {
    if (!complete(q, a)) return false;
    var c = correctIdx(q);
    return isMulti(q) ? Match.sameSet(a, c) : c.indexOf(a) >= 0;
  }
  function isExamSet(s) { return /^exam\d+$/.test(String(s || '')); }
  function setName(s) { return SET_NAMES[s] || (isExamSet(s) ? 'Practice exam ' + String(s).slice(4) : 'Practice set ' + s); }
  function examTaken(id) { return App.attempts.list('exam', id).length > 0; }
  function examIds() {
    var ids = [];
    questions().forEach(function (q) { if (isExamSet(q.set) && ids.indexOf(q.set) < 0) ids.push(q.set); });
    return ids.sort(function (a, b) { return +a.slice(4) - +b.slice(4); });
  }
  function examQs(id) { return questions().filter(function (q) { return q.set === id; }); }
  function cmpTask(a, b) { var x = String(a).split('.'); var y = String(b).split('.'); return (+x[0] - +y[0]) || (+x[1] - +y[1]); }
  function taskList() {
    var list = (data().saaTasks || []).filter(function (t) { return t && t.id; });
    if (!list.length) { var f = App.mdContext().fact('values.saaTasks'); if (Array.isArray(f)) list = f; }
    var seen = {};
    return list.filter(function (t) { if (seen[t.id]) return false; seen[t.id] = true; return true; }).sort(function (a, b) { return cmpTask(a.id, b.id); });
  }
  function task(id) { var l = taskList(); for (var i = 0; i < l.length; i += 1) if (l[i].id === id) return l[i]; return null; }
  function domainTitle(d) { return (App.saa.DOMAINS || {})[d] || 'Domain ' + d; }
  function domainWeight(d) { return (App.saa.WEIGHTS || {})[d] || 0; }
  function typeLabel(q) { return isMulti(q) ? 'Multiple response: choose ' + pickOf(q) : 'Single response'; }
  function hintText(q) { return isMulti(q) ? 'Choose ' + pickOf(q) + ' answers.' : 'Choose one answer.'; }
  function taskAnchor(id) { return 'task-' + String(id).replace(/\./g, '-'); }
  function lessonLink(id) {
    var x = App.mdContext().lesson(id);
    return x ? h('a', { href: x.href || x.hash }, (x.num ? x.num + ' ' : '') + x.title) : null;
  }
  function focusEl(el) { if (!el) return; if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1'); try { el.focus({ preventScroll: false }); } catch (e) { el.focus(); } }
  // Moves focus after a re-render (the router focuses the <h1> first; this runs after it).
  function consumeFocus(root) {
    var sel = mem.focusNext;
    mem.focusNext = null;
    if (sel) setTimeout(function () { focusEl(root.querySelector(sel)); }, 0);
  }

  // ---------------------------------------------------------------- time
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function clock(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var hh = Math.floor(s / 3600);
    var mm = Math.floor((s % 3600) / 60);
    return (hh ? hh + ':' + pad(mm) : String(mm)) + ':' + pad(s % 60);
  }
  function spoken(ms) {
    if (ms <= 0) return 'no time';
    if (ms < 60000) return 'less than 1 minute';
    var m = Math.ceil(ms / 60000);
    var hh = Math.floor(m / 60);
    var mm = m % 60;
    return [hh ? U.plural(hh, 'hour') : null, mm ? U.plural(mm, 'minute') : null].filter(Boolean).join(' ');
  }
  function duration(ms) { if (!(ms > 0)) return '0 min'; return ms < 60000 ? Math.max(1, Math.round(ms / 1000)) + ' s' : U.fmtMinutes(Math.round(ms / 60000)); }
  function when(iso) { var d = new Date(iso); if (isNaN(d.getTime())) return ''; return U.fmtDate(U.ymd(d)) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function examLength(n) { var full = fullSize(); return n >= full ? fullMinutes() : Math.max(1, Math.round(fullMinutes() * n / full)); }

  // ---------------------------------------------------------------- the stem as words
  // Renders the Markdown first (so every format the renderer knows works), then splits the text into words:
  // [{ parts: [{ text, code, strong, em }], text, norm }]. Punctuation and code that touch a word stay in it.
  function norm(s) { return String(s).toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''); }
  function stemWords(md) {
    var box = document.createElement('div');
    box.innerHTML = App.mdInline(String(md || ''));
    var out = [];
    var gap = false;
    function walk(node, fmt) {
      for (var n = node.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) {
          var bits = n.nodeValue.split(/(\s+)/);
          for (var i = 0; i < bits.length; i += 1) {
            var b = bits[i];
            if (!b) continue;
            if (/^\s+$/.test(b)) { gap = true; continue; }
            var part = { text: b, code: fmt.code, strong: fmt.strong, em: fmt.em };
            if (out.length && !gap) out[out.length - 1].parts.push(part); else out.push({ parts: [part] });
            gap = false;
          }
        } else if (n.nodeType === 1) {
          var t = n.tagName.toUpperCase();
          var cls = n.getAttribute('class') || '';
          if (t === 'SVG' || t === 'BR' || /\b(visually-hidden|md-src)\b/.test(cls)) { if (t === 'BR') gap = true; continue; }
          walk(n, { code: fmt.code || t === 'CODE', strong: fmt.strong || t === 'STRONG' || t === 'B', em: fmt.em || t === 'EM' || t === 'I' });
        }
      }
    }
    walk(box, { code: false, strong: false, em: false });
    out.forEach(function (w) { w.text = w.parts.map(function (p) { return p.text; }).join(''); w.norm = norm(w.text); });
    return out;
  }
  function partEl(p) {
    var cls = [p.code ? 'is-code' : '', p.strong ? 'is-strong' : '', p.em ? 'is-em' : ''].filter(Boolean).join(' ');
    return cls ? h('span', { class: cls }, p.text) : p.text;
  }
  // The official keyword phrases as word ranges: [{ start, end, text }] (first match of each, in stem order).
  function kwRanges(q, ws) {
    var out = [];
    var used = ws.map(function () { return false; });
    (q.keywords || []).forEach(function (k) {
      var kt = String(k || '').trim().split(/\s+/).map(norm);
      if (!kt.join('')) return;
      for (var i = 0; i + kt.length <= ws.length; i += 1) {
        var ok = true;
        for (var j = 0; j < kt.length && ok; j += 1) if (used[i + j] || ws[i + j].norm !== kt[j]) ok = false;
        if (ok) {
          for (j = 0; j < kt.length; j += 1) used[i + j] = true;
          out.push({ start: i, end: i + kt.length - 1, text: String(k).trim() });
          return;
        }
      }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }
  function mask(ws, list) { var on = ws.map(function () { return false; }); (list || []).forEach(function (i) { if (i >= 0 && i < on.length) on[i] = true; }); return on; }
  // A phrase counts as found when at least half of its words are highlighted.
  function kwScore(ranges, on) {
    var hits = 0;
    var each = ranges.map(function (r) {
      var n = 0;
      var len = r.end - r.start + 1;
      for (var i = r.start; i <= r.end; i += 1) if (on[i]) n += 1;
      var found = n > 0 && n * 2 >= len;
      if (found) hits += 1;
      return { r: r, n: n, len: len, found: found };
    });
    return { hits: hits, total: ranges.length, each: each };
  }
  // Runs of highlighted words as phrases; with `ranges`, only the words outside every keyword phrase.
  function phrases(ws, on, ranges) {
    var inKw = ws.map(function () { return false; });
    (ranges || []).forEach(function (r) { for (var i = r.start; i <= r.end; i += 1) inKw[i] = true; });
    var out = [];
    var cur = null;
    ws.forEach(function (w, i) {
      if (on[i] && !(ranges && inKw[i])) { if (!cur) { cur = []; out.push(cur); } cur.push(w.text); } else cur = null;
    });
    return out.map(function (p) { return p.join(' ').replace(/^[^\w`'"(₹$]+|[^\w`'")%]+$/g, '') || p.join(' '); });
  }
  function phraseList(ws, list, title) {
    var ps = phrases(ws, mask(ws, list));
    return h('div', { class: 'saa-chips-wrap' }, h('p', { class: 'saa-chips-title small' }, title + (ps.length ? ' (' + ps.length + ')' : '') + ':'),
      ps.length ? h('ul', { class: 'saa-chips' }, ps.map(function (p) { return h('li', { class: 'saa-chip' }, p); })) : h('p', { class: 'small muted' }, 'None yet.'));
  }
  // The stem as read-only text: the learner's highlights as <mark>, keyword phrases (feedback) as underlined words.
  function staticStem(ws, on, ranges) {
    var inKw = ws.map(function () { return -1; });
    (ranges || []).forEach(function (r, ri) { for (var i = r.start; i <= r.end; i += 1) inKw[i] = ri; });
    var p = h('p', { class: 'saa-stem' });
    var mark = null;
    ws.forEach(function (w, i) {
      var mine = !!on[i];
      if (i > 0) {
        var gap = h('span', { class: 'saa-gap' + (inKw[i] >= 0 && inKw[i] === inKw[i - 1] ? ' is-kw' : '') }, ' ');
        if (mark && mine) mark.appendChild(gap); else { mark = null; p.appendChild(gap); }
      }
      var el = h('span', { class: 'saa-t' + (inKw[i] >= 0 ? ' is-kw' : '') }, w.parts.map(partEl));
      if (mine) { if (!mark) { mark = h('mark', { class: 'saa-mine' }); p.appendChild(mark); } mark.appendChild(el); } else { mark = null; p.appendChild(el); }
    });
    return p;
  }

  // ---------------------------------------------------------------- the highlighter (a multi-select listbox of words)
  /* Mouse: click a word, or press and drag across a phrase (dragging from a highlighted word clears).
     Touch: tap words. Keyboard: arrow keys move, Space or Enter highlights or clears the word, Shift with an arrow,
     Home or End highlights while moving. Screen readers hear each word and whether it is selected (highlighted).
     o: { selected: [index], label, helpId, onChange(indexes) } -> { el, selected(), set(indexes), focus() } */
  function highlighter(ws, o) {
    o = o || {};
    var id = nid('hl');
    var on = mask(ws, o.selected);
    var active = o.selected && o.selected.length ? o.selected[0] : 0;
    var box = h('div', { class: 'saa-hl', id: id, role: 'listbox', tabindex: '0', 'aria-multiselectable': 'true', 'aria-label': o.label || 'Scenario words', 'aria-describedby': o.helpId || null });
    var words = [];
    var gaps = [];
    ws.forEach(function (w, i) {
      if (i > 0) { gaps[i] = h('span', { class: 'saa-gap', 'aria-hidden': 'true' }, ' '); box.appendChild(gaps[i]); }
      var el = h('span', { class: 'saa-w', role: 'option', id: id + '-w' + i, 'aria-selected': 'false', 'data-i': String(i) }, w.parts.map(partEl));
      words.push(el);
      box.appendChild(el);
    });
    function paint() {
      words.forEach(function (el, i) {
        el.setAttribute('aria-selected', on[i] ? 'true' : 'false');
        el.classList.toggle('is-on', on[i]);
        if (gaps[i]) gaps[i].classList.toggle('is-on', on[i] && on[i - 1]);
      });
    }
    function setActive(i, scroll) {
      if (!words.length) return;
      active = U.clamp(i, 0, words.length - 1);
      words.forEach(function (el, j) { el.classList.toggle('is-active', j === active); });
      box.setAttribute('aria-activedescendant', words[active].id);
      if (scroll && words[active].scrollIntoView) { try { words[active].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* old browsers */ } }
    }
    function selected() { var s = []; on.forEach(function (v, i) { if (v) s.push(i); }); return s; }
    function changed() { paint(); if (o.onChange) o.onChange(selected()); }
    function wordAt(el) { var w = el && el.closest ? el.closest('.saa-w') : null; return w && box.contains(w) ? +w.getAttribute('data-i') : -1; }

    box.addEventListener('keydown', function (e) {
      if (!words.length) return;
      var k = e.key;
      var next = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') next = active + 1;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') next = active - 1;
      else if (k === 'Home') next = 0;
      else if (k === 'End') next = words.length - 1;
      else if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
        e.preventDefault();
        box.classList.add('is-kbd');
        on[active] = !on[active];
        changed();
        return;
      }
      if (next === null) return;
      e.preventDefault();
      box.classList.add('is-kbd');
      next = U.clamp(next, 0, words.length - 1);
      if (e.shiftKey) {
        var lo = Math.min(active, next);
        var hi = Math.max(active, next);
        for (var j = lo; j <= hi; j += 1) on[j] = true;
        setActive(next, true);
        changed();
        return;
      }
      setActive(next, true);
    });
    box.addEventListener('focus', function () { setActive(active, false); });
    var drag = null;
    box.addEventListener('pointerdown', function (e) {
      box.classList.remove('is-kbd');
      var w = wordAt(e.target);
      if (w < 0) return;
      if (e.pointerType === 'touch') { drag = { touch: true, i: w, x: e.clientX, y: e.clientY }; return; }
      if (e.button !== 0) return;
      e.preventDefault();
      try { box.focus({ preventScroll: true }); } catch (x) { box.focus(); }
      drag = { i: w, to: w, mode: !on[w], base: on.slice(), id: e.pointerId };
      try { box.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ }
      on[w] = drag.mode;
      setActive(w, false);
      paint();
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag || drag.touch) return;
      var el = document.elementFromPoint(e.clientX, e.clientY);
      var w = el ? wordAt(el) : -1;
      if (w < 0 || w === drag.to) return;
      drag.to = w;
      var lo = Math.min(drag.i, w);
      var hi = Math.max(drag.i, w);
      on = drag.base.map(function (v, k) { return k >= lo && k <= hi ? drag.mode : v; });
      setActive(w, false);
      paint();
    });
    function endDrag(e, cancel) {
      if (!drag) return;
      var d = drag;
      drag = null;
      if (d.touch) {
        if (cancel) return;
        var w = wordAt(e.target);
        if (w !== d.i || Math.abs(e.clientX - d.x) > 12 || Math.abs(e.clientY - d.y) > 12) return;
        on[w] = !on[w];
        setActive(w, false);
        changed();
        return;
      }
      try { box.releasePointerCapture(d.id); } catch (x) { /* already released */ }
      if (cancel) { on = d.base; paint(); return; }
      changed();
    }
    box.addEventListener('pointerup', function (e) { endDrag(e, false); });
    box.addEventListener('pointercancel', function (e) { endDrag(e, true); });
    // Assistive technology activates an option with a click that has no pointer events (detail 0).
    box.addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      var w = wordAt(e.target);
      if (w < 0) return;
      on[w] = !on[w];
      setActive(w, false);
      changed();
    });
    paint();
    setActive(active, false);
    return {
      el: box,
      selected: selected,
      set: function (list) { on = mask(ws, list); changed(); },
      focus: function () { focusEl(box); }
    };
  }

  // ---------------------------------------------------------------- shared pieces
  // The explanation under a "Decision rule" heading (without the "Decision rule:" lead-in most questions start with).
  function rule(md, lv) {
    var body = String(md || '').replace(/^\s*(\*\*|__)?decision rule\s*:?\s*(\*\*|__)?\s*:?\s*/i, '');
    if (body !== String(md || '')) body = body.charAt(0).toUpperCase() + body.slice(1);
    return h('div', { class: 'saa-rule' }, h('h' + (lv || 3), { class: 'saa-sub-h' }, 'Decision rule'), h('div', { class: 'prose', html: App.md(body || md) }));
  }
  function lessonsBlock(q, lv) {
    var ls = (q.lessons || []).map(lessonLink).filter(Boolean);
    return h('div', { class: 'saa-revise' }, h('h' + (lv || 3), { class: 'saa-sub-h' }, 'Lessons to revise'),
      ls.length ? h('ul', { class: 'saa-links' }, ls.map(function (a) { return h('li', null, a); })) : h('p', { class: 'small muted' }, 'No lesson is linked to this question.'),
      q.task ? h('p', { class: 'small' }, h('a', { href: '#/reference/saa-map?task=' + encodeURIComponent(q.task) }, 'Task statement ' + q.task + ' on the exam map')) : null);
  }
  function hasCard(qid) {
    var c = (App.state && App.state.custom) || {};
    return Object.keys(c).some(function (k) { return c[k] && c[k].src === qid; });
  }
  function makeCardBtn(q) {
    var made = hasCard(q.id);
    var b = UI.button(made ? 'Card in your deck' : 'Make a card', { size: 'sm', icon: 'cards', disabled: made, className: 'saa-card-btn', onClick: function () {
      var c = App.qe.cardFrom(q);
      App.cards.addCustom({ front: c.front, back: c.back, src: q.id });
      b.disabled = true;
      b.lastChild.textContent = 'Card in your deck';
      App.toast('Card added: it is due for review today.', { kind: 'ok' });
    } });
    return b;
  }
  // The options with every explanation, as the learner answered them.
  function shownOptions(q, ans, labelId, seed) {
    var c = App.qe.control(q, { seed: seed, labelId: labelId });
    c.show(ans == null ? null : ans);
    return c.el;
  }
  // Keeps a multiple-response question to its "choose N".
  function limitPicks(q, ctrl, e, say) {
    if (!isMulti(q)) return;
    var a = ctrl.getAnswer() || [];
    if (a.length > pickOf(q) && e && e.target && e.target.type === 'checkbox') {
      e.target.checked = false;
      say('This question asks for ' + pickOf(q) + ' answers. Clear one before you choose another.');
    } else say('');
  }
  function legend(mine, kw) {
    var items = [];
    if (mine) items.push(h('li', null, h('mark', { class: 'saa-mine saa-sample' }, 'Your highlight')));
    if (kw) items.push(h('li', null, h('span', { class: 'saa-t is-kw saa-sample' }, 'Requirement phrase'), ' (dotted underline)'));
    return items.length ? h('ul', { class: 'saa-legend small', 'aria-label': 'Key to the scenario' }, items) : null;
  }
  function kwSection(ws, on, ranges, skipped, lv) {
    var sc = kwScore(ranges, on);
    var wrap = h('div', { class: 'saa-kw' }, h('h' + (lv || 3), { class: 'saa-sub-h' }, 'Requirement words'));
    if (!ranges.length) { wrap.appendChild(h('p', { class: 'small muted' }, 'This question lists no requirement words.')); return wrap; }
    if (skipped) wrap.appendChild(h('p', { class: 'small' }, 'You did not highlight this question. The words that state its requirement:'));
    else wrap.appendChild(h('p', { class: 'small' }, h('strong', null, 'You found ' + sc.hits + ' of ' + U.plural(sc.total, 'requirement phrase') + '.'), ' A phrase counts as found when you highlighted at least half of its words.'));
    wrap.appendChild(h('ul', { class: 'saa-kwlist' }, sc.each.map(function (x) {
      var cls = skipped ? 'is-plain' : x.found ? 'is-found' : 'is-missed';
      return h('li', { class: cls }, skipped ? null : UI.icon(x.found ? 'check' : 'close'),
        h('span', null, h('q', null, x.r.text), skipped ? null : h('span', { class: 'small saa-kw-state' }, ' ' + (x.found ? 'found' + (x.n < x.len ? ' (' + x.n + ' of ' + x.len + ' words)' : '') : 'missed'))));
    })));
    var extra = skipped ? [] : phrases(ws, on, ranges);
    if (extra.length) wrap.appendChild(h('p', { class: 'small muted' }, 'Also highlighted, but not part of a requirement phrase: ', extra.map(function (p, i) { return [i ? ', ' : '', h('q', null, p)]; }), '. Background details such as city names rarely decide the answer.'));
    return wrap;
  }

  // ---------------------------------------------------------------- exam state (App.ext('saa-exam'))
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function exState() {
    var s = App.ext(EXAM);
    if (!isObj(s) || !isExamSet(s.id) || typeof s.started !== 'number' || typeof s.deadline !== 'number' || s.deadline <= s.started) return null;
    var order = (Array.isArray(s.order) ? s.order : []).filter(function (x) { return typeof x === 'string' && question(x); });
    if (!order.length) return null;
    var answers = {};
    var hl = {};
    order.forEach(function (qid) {
      if (isObj(s.answers) && s.answers[qid] != null) answers[qid] = s.answers[qid];
      if (isObj(s.hl) && Array.isArray(s.hl[qid]) && s.hl[qid].length) hl[qid] = s.hl[qid].filter(function (i) { return typeof i === 'number'; });
    });
    return { v: 1, id: s.id, started: s.started, deadline: s.deadline, minutes: +s.minutes || Math.round((s.deadline - s.started) / 60000), order: order, answers: answers, hl: hl,
      flags: (Array.isArray(s.flags) ? s.flags : []).filter(function (x) { return order.indexOf(x) >= 0; }), cur: U.clamp(+s.cur || 0, 0, order.length - 1),
      salt: typeof s.salt === 'string' ? s.salt : String(s.started), of: +s.of || fullSize(), partial: !!s.partial };
  }
  function startExam(id) {
    var qs = examQs(id);
    var now = Date.now();
    var minutes = examLength(qs.length);
    var salt = now.toString(36);
    var order = U.shuffle(qs.map(function (q) { return q.id; }), App.qe.seedOf(id + ':' + salt));
    App.setExt(EXAM, { v: 1, id: id, started: now, deadline: now + minutes * 60000, minutes: minutes, order: order, answers: {}, hl: {}, flags: [], cur: 0, salt: salt, of: fullSize(), partial: qs.length < fullSize() });
    App.save();
    mem.fresh = id;
  }
  // Scores the exam in progress, saves the attempt and each answered question, and clears the exam state.
  function finishExam(st, timeUp) {
    var byDomain = {};
    var score = 0;
    var answers = {};
    var each = [];
    st.order.forEach(function (qid) {
      var q = question(qid);
      if (!q) return;
      var a = st.answers[qid];
      var ok = gradeA(q, a);
      var d = byDomain[q.domain] || (byDomain[q.domain] = { ok: 0, n: 0 });
      d.n += 1;
      if (ok) { d.ok += 1; score += 1; }
      if (a != null) answers[qid] = a;
      if (complete(q, a)) {
        var ws = stemWords(q.stem);
        var ranges = kwRanges(q, ws);
        var hl = st.hl[qid];
        var rec = { ok: ok };
        if (hl && hl.length && ranges.length) { var sc = kwScore(ranges, mask(ws, hl)); rec.kw = [sc.hits, sc.total]; }
        each.push({ id: qid, rec: rec });
      }
    });
    var end = Math.min(Date.now(), st.deadline);
    var attempt = { score: score, max: st.order.length, ms: Math.max(0, end - st.started), answers: answers, byDomain: byDomain, order: st.order, flags: st.flags,
      hl: st.hl, salt: st.salt, minutes: st.minutes, of: st.of };
    if (st.partial) attempt.partial = true;
    if (timeUp) attempt.timeUp = true;
    var saved = App.saa.exam(st.id, attempt);
    each.forEach(function (x) { App.saa.record(x.id, x.rec); });
    App.setExt(EXAM, null);
    App.save();
    return saved;
  }
  function abandonExam(st, after) {
    UI.confirm({ title: 'Abandon ' + setName(st.id) + '?', body: 'Your answers in this attempt are deleted and nothing is recorded. Next time the exam starts again with the full time.', confirmLabel: 'Abandon the exam', danger: true }).then(function (yes) {
      if (!yes) return;
      App.setExt(EXAM, null);
      App.save();
      App.toast(setName(st.id) + ' abandoned. Nothing was recorded.', { kind: 'info' });
      if (after) after();
    });
  }
  function runningCard(st, here) {
    var left = st.deadline - Date.now();
    return h('div', { class: 'card card-tint saa-running row row-between' },
      left > 0 ? h('p', { class: 'grow' }, UI.icon('timer'), ' ', h('strong', null, setName(st.id) + ' is in progress'), ': ' + spoken(left) + ' left.')
        : h('p', { class: 'grow' }, UI.icon('timer'), ' ', h('strong', null, 'The time for ' + setName(st.id) + ' is up.'), ' Open it to submit the answers or discard the attempt.'),
      h('div', { class: 'row' }, UI.button(left > 0 ? 'Continue ' + setName(st.id) : 'Open ' + setName(st.id), { href: App.href.exam(st.id), kind: 'primary', size: 'sm' }),
        here ? UI.button('Abandon it', { kind: 'danger', size: 'sm', onClick: function () { abandonExam(st, function () { App.refresh(); }); } }) : null));
  }

  // ---------------------------------------------------------------- trainer state (App.ext('saa-trainer'))
  function tState() {
    var s = App.ext(TRAINER) || {};
    return {
      focus: typeof s.focus === 'string' ? s.focus : 'weak',
      all: s.all === true,
      qid: typeof s.qid === 'string' ? s.qid : null,
      phase: s.phase === 'answer' || s.phase === 'done' ? s.phase : 'hl',
      hl: Array.isArray(s.hl) ? s.hl.filter(function (i) { return typeof i === 'number' && i >= 0 && i < 1000; }) : [],
      skip: s.skip === true,
      ans: s.ans === undefined ? null : s.ans,
      ok: typeof s.ok === 'boolean' ? s.ok : null,
      seed: typeof s.seed === 'number' ? s.seed : 1
    };
  }
  function saveT(st) {
    var cur = App.ext(TRAINER);
    if (cur && JSON.stringify(cur) === JSON.stringify(st)) return;
    App.setExt(TRAINER, st);
  }
  function freshT(st, q) {
    return { focus: st.focus, all: st.all, qid: q.id, phase: 'hl', hl: [], skip: false, ans: null, ok: null, seed: App.qe.seedOf(q.id + ':' + Date.now()) };
  }
  function focusFrom(v) {
    v = String(v || '');
    return /^(weak|all|drills|domain-[1-4]|task-\d+\.\d+)$/.test(v) ? v : null;
  }
  function inFocus(q, f) {
    if (f === 'drills') return q.set === 'drill';
    var m = /^domain-(\d)$/.exec(f);
    if (m) return String(q.domain) === m[1];
    m = /^task-(.+)$/.exec(f);
    if (m) return q.task === m[1];
    return true;
  }
  function held(q, all) { return !all && isExamSet(q.set) && !examTaken(q.set); }
  function pool(f, all) { return questions().filter(function (q) { return inFocus(q, f) && !held(q, all); }); }
  // Domains, weakest first: domains with fewer than MIN_KNOWN answers first (heaviest weight first), then by accuracy.
  function domainOrder(stats) {
    return DOMAINS.map(function (d) { return stats.byDomain[d] || { domain: d, n: 0, ok: 0, pct: null, weight: domainWeight(d) }; }).sort(function (a, b) {
      var ua = a.n < MIN_KNOWN;
      var ub = b.n < MIN_KNOWN;
      if (ua !== ub) return ua ? -1 : 1;
      if (!ua && a.pct !== b.pct) return a.pct - b.pct;
      return (b.weight - a.weight) || (a.domain - b.domain);
    });
  }
  // The focus's questions in practice order: never answered, then missed last time, then right (oldest first).
  // "Weakest first" orders by domain first. Questions answered in this session go last.
  function queue(f, all, recent) {
    var att = App.attempts.all('saa');
    var rank = {};
    domainOrder(App.saa.stats()).forEach(function (d, i) { rank[d.domain] = i; });
    var items = U.shuffle(pool(f, all), App.qe.seedOf('saa:' + f + ':' + App.today())).map(function (q, i) {
      var l = att[q.id] || [];
      var last = l.length ? l[l.length - 1] : null;
      return { q: q, g: !last ? 0 : last.ok ? 2 : 1, at: last ? String(last.at || '') : '', i: i, r: (recent || []).indexOf(q.id) };
    });
    items.sort(function (a, b) {
      var ra = a.r >= 0 ? 1 : 0;
      var rb = b.r >= 0 ? 1 : 0;
      if (ra !== rb) return ra - rb;
      if (ra) return a.r - b.r;
      if (f === 'weak') { var d = (rank[a.q.domain] || 0) - (rank[b.q.domain] || 0); if (d) return d; }
      if (a.g !== b.g) return a.g - b.g;
      if (a.g && a.at !== b.at) return a.at < b.at ? -1 : 1;
      return a.i - b.i;
    });
    return items.map(function (x) { return x.q; });
  }
  function nextQuestion(f, all, exclude) {
    var qs = queue(f, all, exclude);
    return qs.filter(function (q) { return (exclude || []).indexOf(q.id) < 0; })[0] || qs[0] || null;
  }
  function focusName(f) {
    if (f === 'weak') return 'Weakest domain first';
    if (f === 'all') return 'All questions, mixed';
    if (f === 'drills') return 'Domain drills only';
    var m = /^domain-(\d)$/.exec(f);
    if (m) return 'Domain ' + m[1] + ': ' + domainTitle(+m[1]);
    m = /^task-(.+)$/.exec(f);
    if (m) { var t = task(m[1]); return 'Task ' + m[1] + (t ? ': ' + t.title : ''); }
    return f;
  }
  function focusHref(f) { return '#/practice/saa?focus=' + encodeURIComponent(f || 'weak'); }
  // Re-renders the trainer after a step; drops ?q= from the address so a reload keeps the current question.
  function rerender(ctx, f, focusSel) {
    mem.focusNext = focusSel || null;
    var want = focusHref(f);
    if (ctx.query.q) App.navigate(want, { replace: true });
    else App.refresh();
  }

  // ---------------------------------------------------------------- trainer
  App.route('/practice/saa', function (ctx) {
    var all = questions();
    var root = h('div', { class: 'saa saa-trainer' });
    ctx.el.appendChild(root);
    var acts = [UI.button('Exam map', { href: '#/reference/saa-map', icon: 'reference' })];
    examIds().forEach(function (id) { acts.push(UI.button(setName(id), { href: App.href.exam(id), icon: 'timer' })); });
    root.appendChild(UI.pageHead({ eyebrow: 'Practice · SAA-C03', title: 'SAA scenario trainer', actions: acts,
      lede: 'Original scenario questions in the style of the exam. Find the words that state the requirement first, then answer: every option is explained.' }));
    if (!all.length) {
      root.appendChild(UI.emptyState({ title: 'The SAA practice questions are not in this build yet', body: 'The trainer works as soon as they are added to the course. Everything else keeps working.', actions: [{ label: 'Practice', href: '#/practice', primary: true }] }));
      return null;
    }
    var ex = exState();
    if (ex) root.appendChild(runningCard(ex, false));
    var st = tState();
    var notes = [];
    var urlFocus = focusFrom(ctx.query.focus);
    var changed = !!urlFocus && urlFocus !== st.focus;     // the learner has chosen another focus
    var f = urlFocus || focusFrom(st.focus) || 'weak';
    if (!pool(f, st.all).length && f !== 'weak') {
      notes.push(focusName(f) + ' has no questions you can practise yet, so the trainer shows the weakest domain first.');
      f = 'weak';
    }
    st.focus = f;
    var q = null;
    var deep = false;
    if (ctx.query.q) {
      q = question(ctx.query.q);
      deep = !!q;
      if (!q) notes.push('Question ' + ctx.query.q + ' is not in this build, so here is the next question instead.');
    }
    // The current question stays (after a reload, or a deep link that is half done) unless the focus changed.
    if (!q && st.qid) { var sq = question(st.qid); if (sq && (!changed || inFocus(sq, f))) q = sq; }
    if (!q) q = nextQuestion(f, st.all, mem.recent);
    if (!q) {
      root.appendChild(UI.emptyState({ title: 'No questions to practise yet', body: 'This build has only practice exam questions, and they are kept back until you take the exam. Take a practice exam first, or include its questions here.',
        actions: [{ label: 'Include the practice exam questions', primary: true, onClick: function () { var s = tState(); s.all = true; saveT(s); App.refresh(); } }].concat(examIds().slice(0, 1).map(function (id) { return { label: setName(id), href: App.href.exam(id) }; })) }));
      return null;
    }
    if (st.qid !== q.id) st = freshT(st, q);
    saveT(st);
    if (st.phase !== 'done' && !mem.started[q.id]) mem.started[q.id] = Date.now();

    var main = h('div', { class: 'saa-main stack' });
    var side = h('div', { class: 'saa-side stack' });
    notes.forEach(function (n) { main.appendChild(h('p', { class: 'card card-tint small saa-note', role: 'status' }, UI.icon('info'), ' ', n)); });
    main.appendChild(questionCard(ctx, q, st, f, deep));
    side.appendChild(focusPanel(f, st));
    side.appendChild(domainPanel());
    root.appendChild(h('div', { class: 'saa-layout' }, main, side));
    consumeFocus(root);
    return null;
  }, { tab: 'practice', title: 'SAA scenario trainer', wide: true });

  function questionCard(ctx, q, st, f, deep) {
    var t = task(q.task);
    var card = h('article', { class: 'card saa-q', 'data-qid': q.id, 'data-phase': st.phase, 'aria-labelledby': 'saa-q-title' });
    card.appendChild(h('header', { class: 'saa-q-head' },
      h('p', { class: 'eyebrow' }, setName(q.set) + (q.task ? ' · task ' + q.task : '') + (mem.n ? ' · question ' + (mem.n + (st.phase === 'done' ? 0 : 1)) + ' this session' : '')),
      h('h2', { id: 'saa-q-title', class: 'saa-q-title', tabindex: '-1' }, t ? t.title : 'Domain ' + q.domain + ': ' + domainTitle(q.domain)),
      h('div', { class: 'row saa-badges' }, UI.badge('Domain ' + q.domain + ': ' + domainTitle(q.domain), 'muted'), UI.badge(typeLabel(q), isMulti(q) ? 'info' : 'muted'),
        deep && held(q, false) ? UI.badge('From ' + setName(q.set) + ', which you have not taken yet', 'warn', 'info') : null)));
    var ws = stemWords(q.stem);
    if (st.phase === 'hl') hlPhase(ctx, card, q, st, f, ws);
    else if (st.phase === 'answer') answerPhase(ctx, card, q, st, f, ws);
    else donePhase(ctx, card, q, st, f, ws);
    return card;
  }

  function hlPhase(ctx, card, q, st, f, ws) {
    var help = h('p', { class: 'saa-help small', id: 'saa-hl-help' }, 'Highlight the words that say what the answer must achieve, such as ', h('q', null, 'LEAST operational overhead'), ' or ', h('q', null, 'no long-term credentials'),
      '. Click or tap words, or drag across a phrase. Keyboard: Tab to the scenario, move with the arrow keys, press Space to highlight or clear a word, and hold Shift with an arrow key to highlight as you move.');
    var chips = h('div', { class: 'saa-chips-slot' });
    var msg = h('p', { class: 'saa-msg small', role: 'status' });
    var clear = UI.button('Clear highlights', { kind: 'ghost', size: 'sm', id: 'saa-clear', onClick: function () { hl.set([]); hl.focus(); } });
    var hl = highlighter(ws, { selected: st.hl, helpId: help.id, label: 'Scenario words to highlight', onChange: function (sel) { st.hl = sel; saveT(st); draw(); } });
    function draw() { chips.innerHTML = ''; chips.appendChild(phraseList(ws, hl.selected(), 'Your highlights')); clear.hidden = !hl.selected().length; if (hl.selected().length) msg.textContent = ''; }
    var done = UI.button('Done highlighting', { kind: 'primary', id: 'saa-done', onClick: function () {
      var sel = hl.selected();
      if (!sel.length) { msg.textContent = 'Highlight at least one word first, or choose Skip highlighting.'; hl.focus(); return; }
      st.hl = sel; st.skip = false; st.phase = 'answer';
      saveT(st);
      rerender(ctx, f, '#saa-step-h');
    } });
    var skip = UI.button('Skip highlighting', { kind: 'ghost', id: 'saa-skip', onClick: function () {
      st.hl = []; st.skip = true; st.phase = 'answer';
      saveT(st);
      rerender(ctx, f, '#saa-step-h');
    } });
    card.appendChild(h('h3', { class: 'saa-step-h', id: 'saa-step-h', tabindex: '-1' }, h('span', { class: 'saa-step-n' }, 'Step 1 of 2'), ' Highlight the requirement'));
    card.appendChild(help);
    card.appendChild(h('p', { class: 'visually-hidden' }, 'Scenario: ' + U.stripMd(q.stem)));
    card.appendChild(hl.el);
    card.appendChild(chips);
    card.appendChild(h('div', { class: 'row saa-actions' }, done, skip, clear));
    card.appendChild(msg);
    draw();
  }

  function answerPhase(ctx, card, q, st, f, ws) {
    card.appendChild(h('h3', { class: 'saa-step-h', id: 'saa-step-h', tabindex: '-1' }, h('span', { class: 'saa-step-n' }, 'Step 2 of 2'), ' Choose your answer'));
    card.appendChild(staticStem(ws, mask(ws, st.hl), null));
    card.appendChild(st.skip ? h('p', { class: 'small muted' }, 'You skipped highlighting for this question.') : phraseList(ws, st.hl, 'Your highlights'));
    var hint = h('p', { class: 'saa-hint', id: 'saa-hint' }, hintText(q));
    var ctrl = App.qe.control(q, { seed: st.seed, labelId: 'saa-hint' });
    var msg = h('p', { class: 'saa-msg small', role: 'status' });
    function say(t) { msg.textContent = t; }
    ctrl.el.addEventListener('change', function (e) { limitPicks(q, ctrl, e, say); });
    var check = UI.button('Check answer', { kind: 'primary', id: 'saa-check', onClick: function () {
      var a = ctrl.getAnswer();
      if (!complete(q, a)) { say(isMulti(q) ? 'Choose ' + pickOf(q) + ' answers first (you have chosen ' + (a ? a.length : 0) + ').' : 'Choose an answer first.'); ctrl.focus(); return; }
      commit(ctx, q, st, f, ws, a);
    } });
    card.appendChild(hint);
    card.appendChild(ctrl.el);
    card.appendChild(msg);
    card.appendChild(h('div', { class: 'row saa-actions' }, check));
  }

  function commit(ctx, q, st, f, ws, a) {
    var ok = gradeA(q, a);
    var ranges = kwRanges(q, ws);
    var rec = { ok: ok, ms: Math.max(0, Date.now() - (mem.started[q.id] || Date.now())) };
    if (!st.skip && st.hl.length && ranges.length) { var sc = kwScore(ranges, mask(ws, st.hl)); rec.kw = [sc.hits, sc.total]; }
    App.saa.record(q.id, rec);
    delete mem.started[q.id];
    mem.n += 1;
    if (ok) mem.ok += 1;
    mem.recent.push(q.id);
    while (mem.recent.length > 8) mem.recent.shift();
    st.phase = 'done'; st.ans = a; st.ok = ok;
    saveT(st);
    App.save();
    rerender(ctx, f, '#saa-verdict');
  }

  function donePhase(ctx, card, q, st, f, ws) {
    var on = mask(ws, st.hl);
    var ranges = kwRanges(q, ws);
    var ok = st.ok === true;
    card.appendChild(h('p', { class: 'saa-verdict ' + (ok ? 'is-ok' : 'is-bad'), id: 'saa-verdict', tabindex: '-1' }, UI.icon(ok ? 'check' : 'close'), h('span', null, ok ? 'Correct' : 'Not quite'),
      h('span', { class: 'saa-verdict-sub' }, 'Saved to your practice record')));
    card.appendChild(h('h3', { class: 'saa-sub-h' }, 'The scenario'));
    card.appendChild(staticStem(ws, on, ranges));
    var lg = legend(!st.skip && st.hl.length, ranges.length);
    if (lg) card.appendChild(lg);
    card.appendChild(kwSection(ws, on, ranges, st.skip || !st.hl.length));
    card.appendChild(h('h3', { class: 'saa-sub-h', id: 'saa-opts-h' }, 'Why each option is right or wrong'));
    card.appendChild(shownOptions(q, st.ans, 'saa-opts-h', st.seed));
    if (q.explain) card.appendChild(rule(q.explain));
    card.appendChild(lessonsBlock(q));
    var tools = h('div', { class: 'row saa-actions' });
    if (!ok) tools.appendChild(makeCardBtn(q));
    tools.appendChild(UI.button('Answer it again', { kind: 'ghost', id: 'saa-again', onClick: function () { saveT(freshT(st, q)); rerender(ctx, f, '#saa-step-h'); } }));
    tools.appendChild(UI.button('Next question', { kind: 'primary', id: 'saa-next', onClick: function () {
      var nq = nextQuestion(f, st.all, [q.id].concat(mem.recent)) || q;
      saveT(freshT(st, nq));
      rerender(ctx, f, '#saa-q-title');
    } }));
    card.appendChild(tools);
  }

  function focusPanel(f, st) {
    var first = f === 'weak' ? nextQuestion('weak', st.all, [st.qid].concat(mem.recent)) : null;
    var list = pool(f, st.all);
    var att = App.attempts.all('saa');
    var fresh = list.filter(function (q) { return !(att[q.id] || []).length; }).length;
    var miss = list.filter(function (q) { var l = att[q.id] || []; return l.length && !l[l.length - 1].ok; }).length;
    function link(v, label, extra) {
      var n = pool(v, st.all).length;
      var li = h('li', null);
      if (!n) li.appendChild(h('span', { class: 'muted' }, label, ' (none yet)'));
      else li.appendChild(h('a', { href: focusHref(v), 'aria-current': v === f ? 'true' : null, class: v === f ? 'is-current' : null }, label));
      if (n) li.appendChild(h('span', { class: 'saa-pick-n small muted' }, ' ' + U.plural(n, 'question') + (extra || '')));
      if (n && v === f) li.appendChild(UI.badge('Now', 'accent'));
      return li;
    }
    var heldQs = questions().filter(function (q) { return held(q, false); });
    var heldSets = [];
    heldQs.forEach(function (q) { if (heldSets.indexOf(q.set) < 0) heldSets.push(q.set); });
    heldSets.sort(function (a, b) { return +a.slice(4) - +b.slice(4); });
    var include = h('input', { type: 'checkbox', id: 'saa-all', checked: st.all });
    include.addEventListener('change', function () { var s = tState(); s.all = include.checked; saveT(s); App.refresh(); });
    var picker = h('details', { class: 'saa-pick', open: f !== 'weak' ? true : null },
      h('summary', null, 'Change what you practise'),
      h('ul', { class: 'saa-pick-list' }, link('weak', 'Weakest domain first'), link('all', 'All questions, mixed'), link('drills', 'Domain drills only')),
      h('p', { class: 'saa-pick-group' }, 'By exam domain'),
      h('ul', { class: 'saa-pick-list' }, DOMAINS.map(function (d) { return link('domain-' + d, 'Domain ' + d + ': ' + domainTitle(d), ' · ' + domainWeight(d) + '% of the exam'); })),
      h('p', { class: 'saa-pick-group' }, 'By task statement'),
      h('ul', { class: 'saa-pick-list' }, taskList().map(function (t) { return link('task-' + t.id, t.id + ' ' + t.title); })));
    return h('section', { class: 'card saa-panel', 'aria-labelledby': 'saa-pick-h' },
      h('h2', { class: 'card-title', id: 'saa-pick-h' }, UI.icon('practice'), 'What to practise'),
      h('p', null, h('strong', null, focusName(f)), first ? h('span', { class: 'small muted' }, ' · next question from domain ' + first.domain) : null),
      h('p', { class: 'small muted' }, U.plural(list.length, 'question') + ' · ' + fresh + ' not answered yet · ' + miss + ' to retry'),
      picker,
      heldQs.length || st.all ? h('div', { class: 'saa-held small' },
        h('label', { class: 'check', for: 'saa-all' }, include, h('span', null, 'Include questions from practice exams I have not taken yet')),
        heldSets.length && !st.all ? h('p', { class: 'muted' }, U.plural(heldQs.length, 'question') + ' from ' + heldSets.map(setName).join(' and ') + ' are kept back until you take ' + (heldSets.length > 1 ? 'those exams' : 'that exam') + ', so the exam stays a fair test.') : null) : null);
  }

  function domainPanel() {
    var s = App.saa.stats();
    var total = 0;
    DOMAINS.forEach(function (d) { total += (s.byDomain[d] && s.byDomain[d].n) || 0; });
    var weighted = 0;
    var wsum = 0;
    var rows = DOMAINS.map(function (d) {
      var x = s.byDomain[d] || { n: 0, ok: 0, pct: null, weight: domainWeight(d) };
      if (x.pct != null) { weighted += x.pct * x.weight; wsum += x.weight; }
      return h('li', { class: 'saa-dom' },
        h('p', { class: 'saa-dom-name' }, 'Domain ' + d + ': ' + domainTitle(d)),
        h('p', { class: 'saa-dom-acc small' }, x.n ? h('strong', null, U.pct(x.pct) + ' right') : h('span', { class: 'muted' }, 'No answers yet'), x.n ? ' (' + x.ok + ' of ' + x.n + ')' : null),
        UI.progressBar(x.pct || 0, { label: 'Domain ' + d + ' accuracy', showLabel: false, small: true, ok: x.pct != null && x.pct >= TARGET, valueText: x.n ? U.pct(x.pct) + ', ' + x.ok + ' of ' + x.n + ' right' : 'no answers yet' }),
        h('p', { class: 'saa-dom-w tiny muted' }, 'Exam weight ' + domainWeight(d) + '%' + (total ? ' · ' + U.pct(x.n / total) + ' of your answers' : '')));
    });
    var kh = 0;
    var kt = 0;
    var kn = 0;
    var att = App.attempts.all('saa');
    Object.keys(att).forEach(function (id) { var l = att[id]; var last = l[l.length - 1]; if (last && Array.isArray(last.kw) && last.kw[1] > 0) { kh += last.kw[0]; kt += last.kw[1]; kn += 1; } });
    return h('section', { class: 'card saa-panel', 'aria-labelledby': 'saa-acc-h' },
      h('h2', { class: 'card-title', id: 'saa-acc-h' }, UI.icon('progress'), 'Accuracy by domain'),
      h('p', { class: 'small muted' }, 'Your latest answer to each question, against the exam weights (30, 26, 24 and 20%).'),
      h('ul', { class: 'saa-doms' }, rows),
      wsum ? h('p', { class: 'small' }, 'Weighted accuracy: ', h('strong', null, U.pct(weighted / wsum)), h('span', { class: 'muted' }, ' (an estimate, not an exam score)')) : null,
      h('p', { class: 'small' }, kt ? ['Requirement phrases found: ', h('strong', null, U.pct(kh / kt)), ' over ' + U.plural(kn, 'highlighted question')] : h('span', { class: 'muted' }, 'Requirement phrases found: shown after you highlight and answer a question.')),
      mem.n ? h('p', { class: 'small' }, 'This session: ' + mem.ok + ' of ' + U.plural(mem.n, 'answer') + ' right.') : null,
      h('p', { class: 'small' }, h('a', { href: '#/progress' }, 'SAA readiness on Progress')));
  }

  // ---------------------------------------------------------------- practice exam
  App.route('/practice/exam/:id', function (ctx) {
    var id = ctx.params.id;
    var root = h('div', { class: 'saa saa-exam' });
    ctx.el.appendChild(root);
    if (!isExamSet(id)) {
      root.appendChild(UI.pageHead({ eyebrow: 'Practice · SAA-C03 style', title: 'This practice exam is not in the course', lede: 'There is no practice exam "' + id + '". The course has two: practice exam 1 and practice exam 2.' }));
      root.appendChild(h('div', { class: 'row' }, UI.button(setName('exam1'), { href: App.href.exam('exam1'), kind: 'primary' }), UI.button('SAA trainer', { href: App.href.saa() })));
      return null;
    }
    var st = exState();
    var r;
    if (ctx.query.review) r = examResults(ctx, root, id, ctx.query.review);
    else if (st && st.id === id) r = st.deadline <= Date.now() ? examTimeUp(ctx, root, st) : examRunning(ctx, root, st);
    else r = examStart(ctx, root, id, st);
    consumeFocus(root);
    return r || null;
  }, { tab: 'practice', wide: true });

  function missingDomains(qs) { return DOMAINS.filter(function (d) { return !qs.some(function (q) { return q.domain === d; }); }); }
  function partialNote(name, n, full, minutes, missing) {
    return h('div', { class: 'card saa-partial', role: 'note' }, h('p', null, UI.icon('warn'), ' ', h('strong', null, 'This build has ' + n + ' of the ' + full + ' questions of ' + name + '.'),
      ' ' + (missing.length ? 'Domain' + (missing.length > 1 ? 's ' : ' ') + missing.join(' and ') + (missing.length > 1 ? ' are' : ' is') + ' still being written. ' : 'The rest are still being written. ') +
      'The exam runs with the questions there are, in ' + U.plural(minutes, 'minute') + ' (the real exam’s pace of 2 minutes a question). Its score is not a full practice exam result.'));
  }
  function attemptsTable(id) {
    var list = App.attempts.list('exam', id).slice().reverse();
    if (!list.length) return null;
    return UI.section({ title: 'Your attempts', meta: 'The course keeps the last five' }, UI.table({ caption: 'Attempts, newest first', head: ['Date', 'Score', 'Time used', 'Review'], numeric: [1, 2],
      rows: list.map(function (a) {
        return [when(a.at), a.max ? a.score + '/' + a.max + ' (' + U.pct(a.score / a.max) + ')' + (a.partial ? ' · partial' : '') : '–', duration(a.ms) + (a.timeUp ? ' (time ran out)' : ''),
          h('a', { href: App.href.exam(id) + '?review=' + encodeURIComponent(a.at) }, 'Review', h('span', { class: 'visually-hidden' }, ' the attempt of ' + when(a.at)))];
      }) }));
  }

  function examStart(ctx, root, id, other) {
    var name = setName(id);
    var qs = examQs(id);
    var n = qs.length;
    var full = fullSize();
    var minutes = examLength(n);
    root.appendChild(UI.pageHead({ eyebrow: 'Practice · SAA-C03 style', title: name, lede: 'A timed practice exam of original questions written in the style of SAA-C03. It is practice for the real exam, not a copy of it.' }));
    if (!n) {
      root.appendChild(UI.emptyState({ title: name + ' is not in this build yet', body: 'Its questions appear here when they are added to the course. The trainer and the other practice exam work already.', actions: [{ label: 'SAA trainer', href: App.href.saa(), primary: true }] }));
      return null;
    }
    if (n < full) root.appendChild(partialNote(name, n, full, minutes, missingDomains(qs)));
    var scale = 'The real exam reports a scaled score from ' + U.fmtNum(+factValue('values.saa.scaleMin', 100)) + ' to ' + U.fmtNum(+factValue('values.saa.scaleMax', 1000)) + ' and you pass with ' + U.fmtNum(+factValue('values.saa.passScore', 720)) + '. AWS does not publish how a share of correct answers converts to that scale, so this practice exam reports a percentage only.';
    root.appendChild(h('section', { class: 'card stack saa-info', 'aria-labelledby': 'saa-info-h' },
      h('h2', { class: 'card-title', id: 'saa-info-h' }, UI.icon('info'), 'How it works'),
      h('ul', { class: 'saa-facts' },
        h('li', null, h('strong', null, U.plural(n, 'question') + ' in ' + U.plural(minutes, 'minute')), n >= full ? ', as on the real exam: about 2 minutes a question.' : '.'),
        h('li', null, 'Single response: one right answer out of four options. Multiple response: two or more right answers out of five or more options; the question says how many to choose.'),
        h('li', null, 'The countdown starts when you press Start and keeps running if you reload or close the page. Your answers are saved as you go.'),
        h('li', null, 'Flag a question to come back to it, and use the question grid to move around. You can highlight words in a scenario; the review compares them with the requirement words.'),
        h('li', null, 'An unanswered question counts as incorrect, as on the real exam, where a guess costs nothing. On the real exam ' + U.plural(+factValue('values.saa.unscored', 15), 'question') + ' are unscored and not marked; here every question counts.'),
        h('li', null, scale),
        h('li', null, h('strong', null, 'Readiness target of this course: 80% or more on both practice exams'), ' before you book the exam.'))));
    if (other) root.appendChild(runningCard(other, true));
    else {
      root.appendChild(h('div', { class: 'row saa-start' }, UI.button('Start ' + name, { kind: 'primary', size: 'lg', icon: 'timer', id: 'saa-start', onClick: function () {
        startExam(id);
        mem.focusNext = '#saa-xq-h';
        App.refresh();
      } }), h('p', { class: 'small muted' }, 'Set aside ' + U.fmtMinutes(minutes) + ' without interruptions.')));
    }
    var at = attemptsTable(id);
    if (at) root.appendChild(at);
    return null;
  }

  function examTimeUp(ctx, root, st) {
    var name = setName(st.id);
    var answered = st.order.filter(function (qid) { var q = question(qid); return q && complete(q, st.answers[qid]); }).length;
    root.appendChild(UI.pageHead({ eyebrow: 'Practice · SAA-C03 style', title: name }));
    root.appendChild(h('section', { class: 'card stack saa-timeup', 'aria-labelledby': 'saa-tu-h' },
      h('h2', { class: 'card-title', id: 'saa-tu-h', tabindex: '-1' }, UI.icon('clock'), 'The time is up'),
      h('p', null, 'The ' + U.plural(st.minutes, 'minute') + ' of this attempt ended at ' + when(new Date(st.deadline).toISOString()) + ', while the exam was not open. You answered ' + answered + ' of ' + U.plural(st.order.length, 'question') + '; unanswered questions count as incorrect.'),
      h('div', { class: 'row' },
        UI.button('Submit and see the result', { kind: 'primary', id: 'saa-tu-submit', onClick: function () {
          var rec = finishExam(st, true);
          mem.focusNext = '#saa-res-h';
          App.navigate(App.href.exam(st.id) + '?review=' + encodeURIComponent(rec.at), { replace: true });
        } }),
        UI.button('Discard this attempt', { kind: 'danger', onClick: function () { abandonExam(st, function () { App.refresh(); }); } }))));
    mem.focusNext = mem.focusNext || '#saa-tu-h';
    return null;
  }

  function examRunning(ctx, root, st) {
    var name = setName(st.id);
    var qs = st.order.map(question);
    var n = qs.length;
    var cur = st.cur;
    var gridFocus = cur;
    var finished = false;
    var openDlg = null;
    var ui = {};

    function save() { App.setExt(EXAM, st); }
    function isFlagged(q) { return st.flags.indexOf(q.id) >= 0; }
    function counts() {
      var a = 0;
      qs.forEach(function (q) { if (complete(q, st.answers[q.id])) a += 1; });
      ui.count.textContent = a + ' of ' + n + ' answered · ' + st.flags.length + ' flagged';
    }

    // ---- top bar: timer, counts, submit (sticky; hidden in print)
    ui.vis = h('span', { class: 'saa-time', 'aria-hidden': 'true' });
    ui.sr = h('span', { class: 'visually-hidden' });
    var lowMs = Math.min(10, Math.max(1, Math.round(st.minutes / 4))) * 60000;   // 10 minutes on a full exam
    ui.low = h('span', { class: 'badge badge-warn saa-low', hidden: true }, UI.icon('warn'), h('span', null, 'Under ' + spoken(lowMs)));
    ui.timer = h('div', { class: 'saa-timer', role: 'timer', 'aria-label': 'Time left' }, UI.icon('timer'), ui.vis, ui.sr);
    ui.count = h('span', { class: 'saa-count small' });
    var submitBtn = UI.button('Submit', { kind: 'primary', size: 'sm', icon: 'flag', id: 'saa-submit', onClick: submitFlow });
    root.appendChild(UI.pageHead({ eyebrow: 'Practice exam in progress' + (st.partial ? ' · ' + n + ' of ' + st.of + ' questions in this build' : ''), title: name }));
    root.appendChild(h('div', { class: 'saa-exambar no-print', role: 'region', 'aria-label': 'Exam status' }, ui.timer, ui.low, ui.count, h('span', { class: 'saa-bar-gap' }), submitBtn,
      h('span', { class: 'saa-bar-break', 'aria-hidden': 'true' })));

    // ---- the question
    var qBox = h('section', { class: 'card saa-xq', 'aria-labelledby': 'saa-xq-h' });
    function renderQ(focusHead) {
      var q = qs[cur];
      qBox.innerHTML = '';
      qBox.setAttribute('data-qid', q.id);
      var flagBadge = h('span', { class: 'badge badge-warn saa-flagged', hidden: !isFlagged(q) }, UI.icon('flag'), 'Flagged');
      var flagBtn = UI.button('Flag for review', { size: 'sm', icon: 'flag', pressed: isFlagged(q), id: 'saa-flag', className: 'saa-flag', onClick: function () {
        var k = st.flags.indexOf(q.id);
        if (k >= 0) st.flags.splice(k, 1); else st.flags.push(q.id);
        flagBtn.setAttribute('aria-pressed', k >= 0 ? 'false' : 'true');
        flagBadge.hidden = k >= 0;
        save(); paintGrid(); counts();
      } });
      var ws = stemWords(q.stem);
      var help = h('p', { class: 'saa-help tiny muted', id: 'saa-xhl-help' }, 'Optional: highlight words in the scenario (click, tap, or Space on a word after you Tab to it). The review compares them with the requirement words.');
      var hl = highlighter(ws, { selected: st.hl[q.id] || [], helpId: help.id, label: 'Scenario words to highlight (optional)', onChange: function (sel) { if (sel.length) st.hl[q.id] = sel; else delete st.hl[q.id]; save(); } });
      var hint = h('p', { class: 'saa-hint', id: 'saa-xq-hint' }, hintText(q));
      var ctrl = App.qe.control(q, { seed: App.qe.seedOf(q.id + ':' + st.salt), labelId: 'saa-xq-hint' });
      if (st.answers[q.id] != null) ctrl.setAnswer(st.answers[q.id]);
      var msg = h('p', { class: 'saa-msg small', role: 'status' });
      ctrl.el.addEventListener('change', function (e) {
        limitPicks(q, ctrl, e, function (t) { msg.textContent = t; });
        var a = ctrl.getAnswer();
        if (a == null) delete st.answers[q.id]; else st.answers[q.id] = a;
        if (isMulti(q) && a && a.length < pickOf(q)) msg.textContent = 'Chosen ' + a.length + ' of ' + pickOf(q) + '.';
        save(); paintGrid(); counts();
      });
      var prev = UI.button('Previous', { icon: 'chevLeft', id: 'saa-prev', disabled: cur === 0, onClick: function () { go(cur - 1); } });
      var next = cur < n - 1 ? UI.button('Next', { kind: 'primary', id: 'saa-xnext', onClick: function () { go(cur + 1); } })
        : UI.button('Review and submit', { kind: 'primary', id: 'saa-xnext', icon: 'flag', onClick: submitFlow });
      qBox.appendChild(h('div', { class: 'saa-xq-head row row-between' }, h('h2', { id: 'saa-xq-h', class: 'saa-xq-title', tabindex: '-1' }, 'Question ' + (cur + 1) + ' of ' + n), h('div', { class: 'row' }, flagBadge, flagBtn)));
      qBox.appendChild(h('p', { class: 'visually-hidden' }, 'Scenario: ' + U.stripMd(q.stem)));
      qBox.appendChild(hl.el);
      qBox.appendChild(help);
      qBox.appendChild(hint);
      qBox.appendChild(ctrl.el);
      qBox.appendChild(msg);
      qBox.appendChild(h('div', { class: 'row row-between saa-xnav no-print' }, prev, next));
      if (focusHead) focusEl(qBox.querySelector('#saa-xq-h'));
    }
    function go(i) {
      cur = U.clamp(i, 0, n - 1);
      gridFocus = cur;
      st.cur = cur;
      save();
      renderQ(true);
      paintGrid();
    }

    // ---- the question grid (roving focus: arrow keys, Home, End; Enter opens a question)
    var gbtns = [];
    var gridList = h('ol', { class: 'saa-grid-list' });
    qs.forEach(function (q, i) {
      var b = h('button', { type: 'button', class: 'saa-gbtn', 'data-i': String(i), tabindex: '-1' },
        h('span', { class: 'saa-gnum', 'aria-hidden': 'true' }, String(i + 1)),
        h('span', { class: 'saa-gico saa-gans', 'aria-hidden': 'true' }, UI.icon('check')),
        h('span', { class: 'saa-gico saa-gflag', 'aria-hidden': 'true' }, UI.icon('flag')));
      b.addEventListener('click', function () { go(i); });
      gbtns.push(b);
      gridList.appendChild(h('li', null, b));
    });
    function columns() {
      if (!gbtns.length) return 1;
      var top = gbtns[0].getBoundingClientRect().top;
      var c = 0;
      while (c < gbtns.length && Math.abs(gbtns[c].getBoundingClientRect().top - top) < 2) c += 1;
      return Math.max(1, c);
    }
    gridList.addEventListener('keydown', function (e) {
      var i = gbtns.indexOf(document.activeElement);
      if (i < 0) return;
      var j = null;
      if (e.key === 'ArrowRight') j = i + 1;
      else if (e.key === 'ArrowLeft') j = i - 1;
      else if (e.key === 'ArrowDown') j = i + columns();
      else if (e.key === 'ArrowUp') j = i - columns();
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j === null) return;
      e.preventDefault();
      gridFocus = U.clamp(j, 0, n - 1);
      paintGrid();
      gbtns[gridFocus].focus();
    });
    function paintGrid() {
      gbtns.forEach(function (b, i) {
        var q = qs[i];
        var a = st.answers[q.id];
        var done = complete(q, a);
        var part = !done && a != null && (!Array.isArray(a) || a.length);
        var fl = isFlagged(q);
        b.classList.toggle('is-answered', done);
        b.classList.toggle('is-partial', !!part);
        b.classList.toggle('is-flagged', fl);
        b.classList.toggle('is-current', i === cur);
        b.setAttribute('aria-label', 'Question ' + (i + 1) + ': ' + (done ? 'answered' : part ? 'partly answered' : 'not answered') + (fl ? ', flagged' : ''));
        if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        b.tabIndex = i === gridFocus ? 0 : -1;
      });
    }
    var grid = h('nav', { class: 'card saa-grid no-print', 'aria-labelledby': 'saa-grid-h' },
      h('h2', { class: 'saa-grid-title', id: 'saa-grid-h' }, 'Question grid'),
      h('p', { class: 'tiny muted', id: 'saa-grid-help' }, 'Arrow keys move between questions; Enter opens one.'),
      h('ul', { class: 'saa-glegend tiny', 'aria-label': 'Key to the grid' },
        h('li', null, h('span', { class: 'saa-gkey is-answered', 'aria-hidden': 'true' }, UI.icon('check')), 'Answered'),
        h('li', null, h('span', { class: 'saa-gkey is-flagged', 'aria-hidden': 'true' }, UI.icon('flag')), 'Flagged'),
        h('li', null, h('span', { class: 'saa-gkey is-current', 'aria-hidden': 'true' }), 'Current question')),
      gridList);
    gridList.setAttribute('aria-describedby', 'saa-grid-help');

    root.appendChild(h('div', { class: 'saa-xlayout' }, h('div', { class: 'saa-xmain' }, qBox), grid));
    root.appendChild(h('div', { class: 'row saa-xfoot no-print' }, UI.button('Abandon the exam', { kind: 'danger', size: 'sm', icon: 'trash', id: 'saa-abandon', onClick: function () { abandonExam(st, function () { App.refresh(); }); } })));

    // ---- submit
    function submitFlow() {
      var un = [];
      var fl = [];
      qs.forEach(function (q, i) { if (!complete(q, st.answers[q.id])) un.push(i); if (isFlagged(q)) fl.push(i); });
      function group(title, idxs, note) {
        return h('div', { class: 'saa-jump-group' }, h('h3', { class: 'saa-sub-h' }, title), note ? h('p', { class: 'small muted' }, note) : null,
          h('ul', { class: 'saa-jumps' }, idxs.map(function (i) { return h('li', null, UI.button(String(i + 1), { size: 'sm', className: 'saa-jump', ariaLabel: 'Go to question ' + (i + 1), onClick: function () { if (openDlg) openDlg.close(false); go(i); } })); })));
      }
      var body = h('div', { class: 'stack saa-submit' });
      if (!un.length && !fl.length) body.appendChild(h('p', null, 'All ' + n + ' questions are answered and none is flagged.'));
      if (un.length) body.appendChild(group('Unanswered (' + un.length + ')', un, 'They count as incorrect. Choose a question number to go to it.'));
      if (fl.length) body.appendChild(group('Flagged for review (' + fl.length + ')', fl, un.length ? null : 'Choose a question number to go to it.'));
      body.appendChild(h('p', { class: 'small muted' }, spoken(st.deadline - Date.now()) + ' left. After you submit, the answers cannot be changed.'));
      openDlg = UI.dialog({ title: 'Submit ' + name + '?', body: body, wide: true, className: 'saa-dlg',
        actions: [{ label: 'Keep working', value: false }, { label: 'Submit the exam', primary: true, value: true, id: 'saa-submit-go' }] });
      openDlg.promise.then(function (v) { openDlg = null; if (v === true) finish(false); });
    }
    function finish(timeUp) {
      if (finished) return;
      finished = true;
      clearInterval(iv);
      if (openDlg) { var d = openDlg; openDlg = null; d.close(null); }
      var now = exState();
      if (!now || now.id !== st.id || now.started !== st.started) {
        // Another tab submitted or abandoned this attempt already: show the latest result instead of saving it twice.
        App.navigate(App.href.exam(st.id) + (App.attempts.list('exam', st.id).length ? '?review=last' : ''), { replace: true });
        return;
      }
      var rec = finishExam(st, timeUp);
      mem.focusNext = '#saa-res-h';
      App.navigate(App.href.exam(st.id) + '?review=' + encodeURIComponent(rec.at), { replace: true });
      if (timeUp) { App.toast('Time is up: your answers were submitted.', { kind: 'info' }); UI.announce('Time is up. Your answers were submitted.'); }
      else App.toast(name + ' submitted and saved.', { kind: 'ok' });
    }

    // ---- countdown: shown every second, announced politely at 60, 30, 15, 10, 5 and 1 minutes left
    var prevLeft = null;
    var lastMin = null;
    function tick() {
      if (finished) return;
      var left = st.deadline - Date.now();
      if (left <= 0) { ui.vis.textContent = clock(0); setTimeout(function () { finish(true); }, 0); return; }
      ui.vis.textContent = clock(left);
      var m = Math.ceil(left / 60000);
      if (m !== lastMin) { lastMin = m; ui.sr.textContent = spoken(left) + ' left'; }
      if (prevLeft != null) THRESHOLDS.forEach(function (t) { if (prevLeft > t * 60000 && left <= t * 60000) UI.announce(spoken(t * 60000) + ' left in ' + name + '.'); });
      prevLeft = left;
      var low = left <= lowMs;
      ui.timer.classList.toggle('is-low', low);
      ui.low.hidden = !low;
      ui.low.lastChild.textContent = 'Under ' + (left <= 60000 ? '1 minute' : spoken(lowMs));
    }
    var iv = setInterval(tick, 1000);
    function onVis() { if (!document.hidden) tick(); }
    document.addEventListener('visibilitychange', onVis);
    renderQ(false);
    paintGrid();
    counts();
    tick();
    if (mem.fresh === st.id) { mem.fresh = null; UI.announce(name + ' started: ' + spoken(st.deadline - Date.now()) + '.'); }
    else if (ctx.why === 'initial' || ctx.why === 'link' || ctx.why === 'back') UI.announce(name + ' resumed at question ' + (cur + 1) + ': ' + spoken(st.deadline - Date.now()) + ' left.');
    return function () { finished = true; clearInterval(iv); document.removeEventListener('visibilitychange', onVis); if (openDlg) { openDlg.close(null); openDlg = null; } };
  }

  // ---------------------------------------------------------------- results and review
  function examResults(ctx, root, id, which) {
    var name = setName(id);
    var list = App.attempts.list('exam', id);
    var a = which === 'last' ? list[list.length - 1] : list.filter(function (x) { return x.at === which; })[0];
    root.appendChild(UI.pageHead({ eyebrow: 'Practice exam · result', title: name, lede: a ? 'Your attempt of ' + when(a.at) + '.' : '',
      actions: a ? [UI.button('Print the review', { icon: 'print', onClick: function () { App.print('page'); } })] : [] }));
    if (!a) {
      root.appendChild(UI.emptyState({ title: 'This attempt is not saved', body: 'The course keeps your last five attempts at each practice exam.', actions: [{ label: name, href: App.href.exam(id), primary: true }] }));
      return null;
    }
    var running = exState();
    if (running) root.appendChild(runningCard(running, false));
    var order = Array.isArray(a.order) && a.order.length ? a.order : Object.keys(a.answers || {});
    var answers = isObj(a.answers) ? a.answers : {};
    var flags = Array.isArray(a.flags) ? a.flags : [];
    var hls = isObj(a.hl) ? a.hl : {};
    var rows = [];
    var gone = 0;
    order.forEach(function (qid, i) {
      var q = question(qid);
      if (!q) { gone += 1; return; }
      var ans = answers[qid];
      var done = complete(q, ans);
      rows.push({ q: q, i: i, ans: ans, answered: done, ok: done && gradeA(q, ans), flagged: flags.indexOf(qid) >= 0 });
    });
    var max = a.max || order.length;
    var pct = max ? a.score / max : 0;
    var met = pct >= TARGET;
    var need = Math.max(0, Math.ceil(TARGET * max - 1e-9) - a.score);
    var unanswered = rows.filter(function (x) { return !x.answered; }).length;
    var stats = App.saa.stats();
    var other = examIds().filter(function (x) { return x !== id; });

    root.appendChild(h('section', { class: 'card saa-res', 'aria-labelledby': 'saa-res-h' },
      h('div', { class: 'saa-res-top' },
        UI.progressRing(pct, { label: 'Score', text: U.pct(pct), size: 112, large: true }),
        h('div', { class: 'stack-sm stack grow' },
          h('h2', { class: 'card-title', id: 'saa-res-h', tabindex: '-1' }, a.score + ' of ' + U.plural(max, 'question') + ' correct'),
          h('p', { class: 'saa-target ' + (met ? 'is-met' : 'is-below') }, UI.icon(met ? 'check' : 'flag'), h('span', null, met ? 'At or above the course’s readiness target of 80%.' : 'Below the course’s readiness target of 80%: ' + U.plural(need, 'more correct answer') + ' would reach it.')),
          h('p', { class: 'small' }, 'Time used: ' + duration(a.ms) + ' of ' + U.fmtMinutes(a.minutes || examLength(max)) + (a.timeUp ? ' (the time ran out)' : '') + ' · ' + unanswered + ' unanswered · ' + U.plural(flags.length, 'question') + ' flagged'))),
      a.partial ? h('p', { class: 'small saa-partial-line' }, UI.icon('warn'), ' A partial exam: this build had ' + max + ' of the ' + (a.of || fullSize()) + ' questions, so this score does not show readiness for the full exam.') : null,
      h('p', { class: 'small muted' }, 'The real SAA-C03 reports a scaled score from 100 to 1,000, and 720 passes. AWS does not publish how a share of correct answers converts to that scale, so no scaled score is shown here. The exam’s scoring is compensatory: only the total decides, not each domain.'),
      h('ul', { class: 'saa-ready small' }, examIds().concat(examIds().indexOf(id) < 0 ? [id] : []).map(function (x) {
        var e = stats.exams[x] || { attempts: App.attempts.list('exam', x).length, best: null };
        return h('li', null, h('strong', null, setName(x) + ': '), e.attempts ? 'best ' + U.pct(e.best) + ' (' + U.plural(e.attempts, 'attempt') + ') ' : 'not taken yet ', e.best != null && e.best >= TARGET ? UI.badge('80% or more', 'ok', 'check') : UI.badge('below 80%', 'muted'));
      }), h('li', null, stats.ready ? h('strong', null, 'Both practice exams are at 80% or more: you are ready to book the exam.') : 'Book the exam when both practice exams are at 80% or more.'))));

    // Score by domain against the weights
    var bd = isObj(a.byDomain) ? a.byDomain : {};
    var weakest = null;
    var drows = DOMAINS.map(function (d) {
      var x = bd[d] || { ok: 0, n: 0 };
      var p = x.n ? x.ok / x.n : null;
      if (p != null && (!weakest || p < weakest.p)) weakest = { d: d, p: p };
      return ['Domain ' + d + ': ' + domainTitle(d), domainWeight(d) + '%', String(x.n || 0), x.n ? String(x.ok) : '–',
        x.n ? h('div', { class: 'saa-cellbar' }, h('span', { class: 'saa-cellpct' }, U.pct(p)), UI.progressBar(p, { label: 'Domain ' + d + ' score', showLabel: false, small: true, ok: p >= TARGET, valueText: U.pct(p) })) : 'not in this build'];
    });
    root.appendChild(UI.section({ title: 'Score by domain', id: 'saa-res-dom', meta: 'Against the exam weights' },
      UI.table({ caption: 'Correct answers by exam domain', head: ['Domain', 'Exam weight', 'Questions', 'Correct', 'Score'], rows: drows, numeric: [1, 2, 3] }),
      weakest && weakest.p < 1 ? h('div', { class: 'row' }, h('p', { class: 'small grow' }, 'Weakest in this attempt: domain ' + weakest.d + ' (' + U.pct(weakest.p) + '). Drill it, then revise the lessons each missed question names.'),
        UI.button('Practise domain ' + weakest.d, { href: focusHref('domain-' + weakest.d), size: 'sm', kind: 'primary' })) : null));

    // Review every question
    var counts = { all: rows.length, wrong: 0, skip: 0, flag: 0 };
    rows.forEach(function (x) { if (x.answered && !x.ok) counts.wrong += 1; if (!x.answered) counts.skip += 1; if (x.flagged) counts.flag += 1; });
    var items = rows.map(function (x) {
      var state = x.ok ? 'correct' : x.answered ? 'incorrect' : 'not answered';
      return { id: x.q.id, title: [UI.icon(x.ok ? 'check' : x.answered ? 'close' : 'missed', 'saa-rv-ico is-' + (x.ok ? 'ok' : 'bad')), ' Question ' + (x.i + 1) + ': ' + state],
        meta: (x.flagged ? 'flagged · ' : '') + 'domain ' + x.q.domain + (x.q.task ? ' · task ' + x.q.task : ''), render: function (panel) { reviewBody(panel, x, a, hls[x.q.id]); } };
    });
    var acc = UI.accordion({ items: items, level: 3, className: 'saa-review' });
    function filter(v) {
      U.$$('.acc-item', acc).forEach(function (el) {
        var x = rows.filter(function (r) { return r.q.id === el.getAttribute('data-id'); })[0];
        var show = !x || v === 'all' || (v === 'wrong' && x.answered && !x.ok) || (v === 'skip' && !x.answered) || (v === 'flag' && x.flagged);
        el.hidden = !show;
      });
    }
    var seg = UI.segmented({ legend: 'Show', name: 'saa-rf', value: 'all', onChange: filter, options: [
      { value: 'all', label: 'All (' + counts.all + ')' }, { value: 'wrong', label: 'Incorrect (' + counts.wrong + ')' },
      { value: 'skip', label: 'Unanswered (' + counts.skip + ')' }, { value: 'flag', label: 'Flagged (' + counts.flag + ')' }] });
    root.appendChild(UI.section({ title: 'Review every question', id: 'saa-res-rev', meta: 'Open a question to see why each option is right or wrong' },
      h('div', { class: 'saa-rv-filter no-print' }, seg), gone ? h('p', { class: 'small muted' }, U.plural(gone, 'question') + ' of this attempt are no longer in the course and are left out.') : null, acc));

    var cp = App.course.modules().filter(function (m) { return m.checkpoint && m.checkpoint.exam === id; })[0];
    root.appendChild(h('div', { class: 'row saa-res-actions no-print' },
      UI.button('Take ' + name + ' again', { href: App.href.exam(id), icon: 'timer' }),
      other.length ? UI.button(setName(other[0]), { href: App.href.exam(other[0]) }) : null,
      UI.button('SAA trainer', { href: App.href.saa(), icon: 'practice' }),
      cp ? UI.button('Back to the checkpoint', { href: App.href.checkpoint(cp.id), icon: 'chevLeft' }) : null));
    App.onThisPage([{ id: 'saa-res-h', text: 'Result', level: 2 }, { id: 'saa-res-dom', text: 'Score by domain', level: 2 }, { id: 'saa-res-rev', text: 'Review every question', level: 2 }]);
    return null;
  }

  function reviewBody(panel, x, a, hl) {
    var q = x.q;
    var ws = stemWords(q.stem);
    var ranges = kwRanges(q, ws);
    var on = mask(ws, hl || []);
    var labelId = nid('rv');
    var t = task(q.task);
    panel.appendChild(h('div', { class: 'stack-sm stack saa-rv' },
      h('div', { class: 'row saa-badges' }, UI.badge('Domain ' + q.domain + ': ' + domainTitle(q.domain), 'muted'), t ? UI.badge('Task ' + q.task + ': ' + t.title, 'muted') : null, UI.badge(typeLabel(q), 'muted'),
        x.flagged ? UI.badge('Flagged', 'warn', 'flag') : null),
      staticStem(ws, on, ranges),
      legend(!!(hl && hl.length), ranges.length),
      kwSection(ws, on, ranges, !(hl && hl.length), 4),
      h('h4', { class: 'saa-sub-h', id: labelId }, x.answered ? 'Your answer and why each option is right or wrong' : 'Not answered: the right answer and why'),
      shownOptions(q, x.ans, labelId, App.qe.seedOf(q.id + ':' + (a.salt || ''))),
      q.explain ? rule(q.explain, 4) : null,
      lessonsBlock(q, 4),
      h('div', { class: 'row no-print' }, x.ok ? null : makeCardBtn(q), q.task ? UI.button('Practise task ' + q.task, { size: 'sm', href: focusHref('task-' + q.task) }) : null)));
  }

  // ---------------------------------------------------------------- exam map
  App.route('/reference/saa-map', function (ctx) {
    var ts = taskList();
    var root = h('div', { class: 'saa saa-map' });
    ctx.el.appendChild(root);
    root.appendChild(UI.pageHead({ eyebrow: 'Reference · SAA-C03', title: 'SAA exam map',
      lede: 'Each task statement of the SAA-C03 exam guide with the skills it covers, the lessons and labs that teach it and the practice questions that test it.',
      actions: [UI.button('Print', { icon: 'print', onClick: function () { App.print('page'); } }), UI.button('SAA trainer', { href: App.href.saa(), icon: 'practice' })] }));
    if (!ts.length) {
      root.appendChild(UI.emptyState({ title: 'The exam map is not in this build yet', body: 'It appears when the SAA task statements are added to the course.', actions: [{ label: 'Reference', href: '#/reference', primary: true }] }));
      return null;
    }
    var lessons = App.course.lessons();
    var byTask = {};
    lessons.forEach(function (l) { (l.exam || []).forEach(function (t) { var k = String(t); (byTask[k] = byTask[k] || []).push(l); }); });
    var qcount = {};
    var sets = [];
    questions().forEach(function (q) {
      var c = qcount[q.task] || (qcount[q.task] = {});
      c[q.set] = (c[q.set] || 0) + 1;
      if (sets.indexOf(q.set) < 0) sets.push(q.set);
    });
    sets.sort(function (a, b) { return (a === 'drill') - (b === 'drill') || (a < b ? -1 : a > b ? 1 : 0); });
    function labsOf(ls) {
      var out = [];
      ls.forEach(function (l) { var m = App.course.lessonModule(l.id); if (m && m.lab && m.lab.id && out.indexOf(m) < 0) out.push(m); });
      return out;
    }
    function sumBy(d, fn) { return ts.filter(function (t) { return +t.domain === d; }).reduce(function (n, t) { return n + fn(t); }, 0); }
    var summary = DOMAINS.map(function (d) {
      var dl = [];
      ts.filter(function (t) { return +t.domain === d; }).forEach(function (t) { (byTask[t.id] || []).forEach(function (l) { if (dl.indexOf(l) < 0) dl.push(l); }); });
      return [h('a', { href: '#saa-d' + d, onclick: function (e) { e.preventDefault(); focusEl(document.getElementById('saa-d' + d)); } }, 'Domain ' + d + ': ' + domainTitle(d)), domainWeight(d) + '%',
        String(sumBy(d, function () { return 1; })), String(dl.length), String(labsOf(dl).length),
        String(sumBy(d, function (t) { var c = qcount[t.id] || {}; return Object.keys(c).reduce(function (n, k) { return n + c[k]; }, 0); }))];
    });
    root.appendChild(UI.table({ caption: 'Domains of SAA-C03 with their weight of scored content', head: ['Domain', 'Weight', 'Task statements', 'Lessons', 'Labs', 'Practice questions'], rows: summary, numeric: [1, 2, 3, 4, 5] }));
    var wanted = ctx.query.task ? String(ctx.query.task) : '';
    var toc = [];
    DOMAINS.forEach(function (d) {
      var dt = ts.filter(function (t) { return +t.domain === d; });
      if (!dt.length) return;
      toc.push({ id: 'saa-d' + d, text: 'Domain ' + d, level: 2 });
      root.appendChild(UI.section({ title: 'Domain ' + d + ': ' + domainTitle(d), id: 'saa-d' + d, meta: domainWeight(d) + '% of scored content', className: 'saa-domain' }, dt.map(function (t) {
        var ls = byTask[t.id] || [];
        var labs = labsOf(ls);
        var c = qcount[t.id] || {};
        var nq = Object.keys(c).reduce(function (n, k) { return n + c[k]; }, 0);
        var byMod = [];
        ls.forEach(function (l) { var m = App.course.lessonModule(l.id); var g = byMod.filter(function (x) { return x.m === m; })[0]; if (!g) { g = { m: m, ls: [] }; byMod.push(g); } g.ls.push(l); });
        var aid = taskAnchor(t.id);
        return h('article', { class: 'card saa-task' + (wanted === t.id ? ' is-target' : ''), id: aid, 'aria-labelledby': aid + '-h' },
          h('h3', { id: aid + '-h', class: 'saa-task-title', tabindex: '-1' }, h('span', { class: 'saa-task-id' }, t.id), ' ', t.title),
          h('div', { class: 'saa-task-grid' },
            h('div', null, h('h4', { class: 'saa-sub-h' }, 'Skills'), (t.skills || []).length ? h('ul', { class: 'saa-links' }, t.skills.map(function (s) { return h('li', { html: App.mdInline(s) }); })) : h('p', { class: 'small muted' }, 'See the exam guide for this task statement’s skills.')),
            h('div', null, h('h4', { class: 'saa-sub-h' }, 'Lessons (' + ls.length + ')'), ls.length ? h('ul', { class: 'saa-links saa-bymod' }, byMod.map(function (g) {
              return h('li', null, h('span', { class: 'saa-mod small muted' }, g.m ? 'Module ' + App.course.moduleNum(g.m) : 'Lessons'), h('span', { class: 'saa-modlinks' }, g.ls.map(function (l, i) { return [i ? ' · ' : '', lessonLink(l.id)]; })));
            })) : h('p', { class: 'small muted' }, 'No lesson in this build lists this task statement yet.')),
            h('div', null, h('h4', { class: 'saa-sub-h' }, 'Labs (' + labs.length + ')'), labs.length ? h('ul', { class: 'saa-links' }, labs.map(function (m) {
              return h('li', null, h('a', { href: App.href.lab(m.id) }, m.lab.title || 'Lab'), h('span', { class: 'small muted' }, ' · module ' + App.course.moduleNum(m)));
            })) : h('p', { class: 'small muted' }, 'No lab in the modules that teach it.'))),
          h('div', { class: 'saa-task-foot row row-between' },
            h('p', { class: 'small' }, h('strong', null, 'Practice questions: '), nq ? sets.filter(function (s) { return c[s]; }).map(function (s) { return setName(s) + ' ' + c[s]; }).join(' · ') : 'none yet'),
            nq ? UI.button('Practise task ' + t.id, { href: focusHref('task-' + t.id), size: 'sm' }) : null));
      })));
    });
    App.onThisPage(toc);
    if (wanted && task(wanted)) {
      var id = taskAnchor(wanted) + '-h';
      if (App.lv && App.lv.scrollToPart) App.lv.scrollToPart(ctx, id);
      else setTimeout(function () { focusEl(document.getElementById(id)); }, 30);
    }
    return null;
  }, { tab: 'more', title: 'SAA exam map', wide: true });

  // ---------------------------------------------------------------- widget: a link to the trainer
  if (typeof Widgets !== 'undefined' && Widgets.define) {
    Widgets.define('saa-trainer', {
      title: 'SAA scenario trainer',
      mount: function (el, o) {
        var n = questions().length;
        var f = focusFrom(o && o.preset);
        el.appendChild(h('div', { class: 'saa-widget card card-tint stack-sm stack' },
          h('p', { class: 'item-title' }, UI.icon('practice'), ' SAA scenario trainer'),
          h('p', { class: 'small' }, n ? U.plural(n, 'original scenario question') + ' in the style of SAA-C03. Highlight the requirement words, answer, then read why each option is right or wrong; accuracy is tracked by exam domain.' : 'The SAA practice questions are not in this build yet.'),
          h('div', { class: 'row' }, UI.button(f ? 'Practise: ' + focusName(f) : 'Open the trainer', { href: f ? focusHref(f) : App.href.saa(), kind: 'primary', size: 'sm' }), UI.button('Exam map', { href: '#/reference/saa-map', size: 'sm' }))));
        return { destroy: function () {} };
      }
    });
  }

  App.saaUi = { stemWords: stemWords, kwRanges: kwRanges, kwScore: kwScore, queue: queue, pool: pool, focusFrom: focusFrom, exState: exState, examLength: examLength };
})();

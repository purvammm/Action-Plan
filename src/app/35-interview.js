/* Interview preparation views (task ui-interview). Registered after the core index views, so '/interview'
   replaces the simple index of 20-index-views.js.
     #/interview               the question bank: filters (module, category, type, difficulty, how often it is asked,
                               must-include only) and a text search, with counts; each question asks for a spoken answer
                               first (optional 45-second timer), then reveals the model answer, the follow-ups (each
                               revealable) and "why this answer works", and takes a self-score from 1 to 4.
                               ?q=<question id> opens and scrolls to that question. Below the bank: mocks, drills,
                               design exercises and the STAR stories.
     #/interview/mock/:id      a mock format: sections with minutes and prompts, a timer per section (start, pause, next
                               section; the whole mock's time shown), notes per section, the rubric (four levels per
                               criterion) for self-scoring, past attempts; a link back to the checkpoint that uses it.
     #/interview/drill/:id     a countdown, the scenario, hints one at a time, working notes, the checklist, the model
                               walk-through, past attempts.
     #/interview/design/:id    a 45-minute timer, brief and requirements, notes, the model (blocks with the diagram), the
                               cost estimate (blocks with tokens), follow-ups, past attempts.
     #/interview/star          the behavioural (STAR) prompts with a four-part story editor (?id=star-NN scrolls to one).
   App.href.star(id) is added here; App.href.interview, mock, drill and design keep the core's routes.
   Saved only through the documented APIs:
     App.attempts 'interview' { score } · 'mock' { scores: { criterion: 1-4 }, total, max, minutes, notes: { section: text } }
       · 'drill' { minutes, checked, of, hints } · 'design' { minutes, score, model, cost, notes }
     App.checks 'drill:<id>' (checklist ticks) · App.notes '<star id>' (one Markdown note per story with the parts
       **Situation:** **Task:** **Action:** **Result:**, so stories appear in Notes and its Markdown export)
     App.ext('interview') { bank: the filters, drafts: { 'mock:<id>' | 'drill:<id>' | 'design:<id>': notes, rubric
       scores, hints shown } }. A draft stays until "Start again", so nothing typed is lost by leaving the page.
   Timers belong to the page (leaving it stops them), use wall-clock time (a throttled tab stays right), show their
   state in words as well as colour, and announce politely (UI.announce) at the start, at a few points and at the end.
   Revision mode (html[data-revision="on"]): the bank shows only each question, its must-include badge and the model
   answer. Print: timers, filters and buttons are hidden; answers, follow-ups, hints and models print expanded (the
   bank renders the answers of the questions shown before it prints). */
(function () {
  'use strict';
  var h = U.h;
  var NS = 'interview';
  var PAGE = 40;

  // ---------------------------------------------------------------- labels
  var CATS = {
    iam: ['IAM, KMS and secrets', 'IAM and KMS'],
    network: ['Networking (VPC, DNS, load balancing, CDN)', 'Networking'],
    compute: ['Compute (EC2, Auto Scaling, purchase options)', 'Compute'],
    storage: ['Storage (S3, EBS, EFS, FSx)', 'Storage'],
    database: ['Databases (RDS, Aurora, DynamoDB, caching)', 'Databases'],
    serverless: ['Serverless and integration', 'Serverless and integration'],
    'containers-iac': ['Containers and infrastructure as code', 'Containers and IaC'],
    operations: ['Observability, operations and security services', 'Operations'],
    architecture: ['Architecture, DR, cost and migration', 'Architecture']
  };
  var CAT_ORDER = ['iam', 'network', 'compute', 'storage', 'database', 'serverless', 'containers-iac', 'operations', 'architecture'];
  var TYPES = { concept: 'Concept', scenario: 'Scenario', troubleshooting: 'Troubleshooting', design: 'Design', behavioural: 'Behavioural' };
  var TYPE_ORDER = ['concept', 'scenario', 'troubleshooting', 'design', 'behavioural'];
  var DIFFS = { 1: 'Foundation', 2: 'Intermediate', 3: 'Advanced' };
  var FREQS = { 'very common': 'Very common', common: 'Common', occasional: 'Occasional' };
  var FREQ_ORDER = ['very common', 'common', 'occasional'];
  var SCORES = [
    { n: 1, label: 'Missed it', text: 'Wrong, or the main point was missing.' },
    { n: 2, label: 'Partly', text: 'The right idea, but the mechanism, the example or the trade-off was missing.' },
    { n: 3, label: 'Solid', text: 'Right, with the mechanism, an example and a trade-off.' },
    { n: 4, label: 'Strong', text: 'As complete as the model: answer first, mechanism, KiranaLoop example, trade-offs and checks.' }
  ];
  var STAR = ['Situation', 'Task', 'Action', 'Result'];
  var STAR_HINT = {
    Situation: 'Two or three sentences: the project, what was at stake, for whom.',
    Task: 'One sentence: your own goal or responsibility.',
    Action: 'Most of the story: what you did, in order, and why.',
    Result: 'Numbers from your own runs, then the lesson or the check you now keep.'
  };

  // ---------------------------------------------------------------- small helpers
  function data() { return App.course.data(); }
  function list(name) { return (data()[name] || []).filter(function (x) { return x && x.id; }); }
  function find(name, id) { var l = list(name); for (var i = 0; i < l.length; i += 1) if (l[i].id === id) return l[i]; return null; }
  function md(src, prefix) { return App.md(src || '', { idPrefix: prefix }); }
  function inl(src) { return App.mdInline(src || ''); }
  // For text inside buttons and <summary>: inline Markdown, or plain text when it would contain links.
  function inlPlain(src) { return /\{\{|\]\(/.test(src || '') ? U.esc(U.stripMd(src)) : inl(src); }
  function blocksHtml(b, prefix) {
    if (App.lv && App.lv.blocks) return App.lv.blocks(b, { idPrefix: prefix });
    if (typeof Blocks !== 'undefined' && Blocks.render) { try { return Blocks.render(b, App.mdContext(), { idPrefix: prefix }); } catch (e) { if (window.console) console.error(e); } }
    return typeof b === 'string' ? App.md(b) : '';
  }
  function hydrate(el) {
    if (App.lv && App.lv.hydrate) App.lv.hydrate(el);
    else if (typeof Blocks !== 'undefined' && Blocks.hydrate) { try { Blocks.hydrate(el); } catch (e) { if (window.console) console.error(e); } }
  }
  function moduleNum(mid) { var m = App.course.module(mid); return m ? App.course.moduleNum(m) : null; }
  function moduleLabel(mid) { var n = moduleNum(mid); return n ? 'Module ' + n : (mid || ''); }
  function moduleName(mid) { return App.v && App.v.moduleName ? App.v.moduleName(mid) : moduleLabel(mid); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    return U.fmtDate(U.ymd(d), { year: false }) + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function clampInt(v, lo, hi) { var n = Math.round(+v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; }
  function now() { return Date.now(); }
  // Countdown text: '4:05' (seconds rounded up); spent text: seconds rounded down.
  function clock(ms, up) {
    var s = up ? Math.ceil(Math.max(0, ms) / 1000) : Math.floor(Math.max(0, ms) / 1000);
    var hh = Math.floor(s / 3600);
    var mm = Math.floor((s % 3600) / 60);
    var ss = s % 60;
    return (hh ? hh + ':' + pad2(mm) : String(mm)) + ':' + pad2(ss);
  }
  function spoken(ms) {
    var s = Math.round(Math.max(0, ms) / 1000);
    var m = Math.floor(s / 60);
    var r = s % 60;
    if (!m) return U.plural(r, 'second');
    return U.plural(m, 'minute') + (r ? ' ' + U.plural(r, 'second') : '');
  }
  function minutesOf(ms) { return ms > 0 ? Math.max(1, Math.round(ms / 60000)) : 0; }
  function sayLeft(sec) { return sec <= 0 ? 'Time is up.' : sec >= 60 ? U.plural(Math.round(sec / 60), 'minute') + ' left.' : U.plural(sec, 'second') + ' left.'; }
  function noteBox(kind, children) { return h('div', { class: 'blk-callout blk-callout-' + kind + ' iv-callout', role: 'note' }, children); }
  function backButton() { return UI.button('Interview preparation', { href: '#/interview', icon: 'chevLeft', size: 'sm' }); }
  function notFound(ctx, what, id) {
    ctx.el.appendChild(h('div', { class: 'stack' },
      UI.pageHead({ eyebrow: 'Interview', title: what + ' not found', lede: 'There is no ' + what.toLowerCase() + ' "' + id + '" in this build.' }),
      h('div', { class: 'row' }, UI.button('Interview preparation', { href: '#/interview', kind: 'primary' }), UI.button('Today', { href: '#/today' }))));
    return null;
  }
  // Scrolls to a part of the page after the router has set the scroll position (deep links with ?q= and ?id=).
  function scrollLater(ctx, fn) {
    if (ctx.why === 'back' || ctx.why === 'refresh') return;
    if (ctx.why === 'initial' && App.state && App.state.ui.scroll && App.state.ui.scroll[ctx.hash]) return;
    setTimeout(function () {
      var r = fn();
      if (!r || !r.el || !document.contains(r.el)) return;
      r.el.scrollIntoView({ block: 'start' });
      var f = r.focus || r.el;
      if (!f.hasAttribute('tabindex') && !/^(BUTTON|A|INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) f.setAttribute('tabindex', '-1');
      try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
    }, 30);
  }
  // A disclosure: the button toggles the panel (aria-expanded) and its label says what a press does
  // (labels: [when hidden, when shown]); onOpen runs every time the panel opens.
  function disclosure(btn, panel, onOpen, labels) {
    var text = btn.querySelector('.iv-disclose-label');
    btn.setAttribute('aria-controls', panel.id);
    btn.classList.add('iv-disclose');
    function set(open) {
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (labels && text) text.textContent = labels[open ? 1 : 0];
      if (open && onOpen) onOpen();
    }
    btn.addEventListener('click', function () { set(panel.hidden); });
    set(!panel.hidden);
    return set;
  }
  function chevButton(label, o) {
    o = o || {};
    return h('button', { type: 'button', class: 'btn' + (o.kind ? ' btn-' + o.kind : '') + (o.size ? ' btn-' + o.size : ''), id: o.id || null },
      UI.icon('chev', 'chev'), h('span', { class: 'iv-disclose-label' }, label));
  }

  // ---------------------------------------------------------------- saved filters and drafts (App.ext('interview'))
  function ext() { return App.ext(NS) || {}; }
  function setExt(x) { App.setExt(NS, x && Object.keys(x).length ? x : null); }
  function getDraft(key) { var d = ext().drafts; return (d && d[key]) || null; }
  function setDraft(key, value) {
    var x = ext();
    var d = x.drafts || {};
    if (value == null) delete d[key]; else d[key] = value;
    if (Object.keys(d).length) x.drafts = d; else delete x.drafts;
    setExt(x);
  }
  // Debounced draft writes: read() returns the draft, or null when there is nothing to keep.
  function drafter(key, read) {
    var t = null;
    function write() { t = null; setDraft(key, read()); }
    return {
      soon: function () { clearTimeout(t); t = setTimeout(write, 500); },
      flush: function () { if (t) { clearTimeout(t); write(); } },
      clear: function () { clearTimeout(t); t = null; setDraft(key, null); }
    };
  }

  // ---------------------------------------------------------------- timers
  // countdown({ seconds, marks: [seconds left], onMark(sec), onTick(), stopAtZero }) -> start, pause, reset, …
  function countdown(o) {
    var total = Math.max(1, o.seconds) * 1000;
    var acc = 0;
    var since = 0;
    var iv = null;
    var last = null;
    function elapsed() { return acc + (since ? now() - since : 0); }
    function left() { return total - elapsed(); }
    function loop(on) {
      if (on && !iv) iv = setInterval(tick, 250);
      if (!on && iv) { clearInterval(iv); iv = null; }
    }
    function tick() {
      var l = Math.ceil(left() / 1000);
      if (since && last !== null) (o.marks || []).forEach(function (m) { if (last > m && l <= m && o.onMark) o.onMark(m); });
      if (since) last = l;
      if (since && o.stopAtZero && left() <= 0) { acc = total; since = 0; loop(false); }
      if (o.onTick) o.onTick();
    }
    return {
      start: function () {
        if (since) return;
        if (o.stopAtZero && left() <= 0) acc = 0;
        since = now();
        last = Math.ceil(left() / 1000);
        loop(true);
        tick();
      },
      pause: function () { if (!since) return; acc += now() - since; since = 0; loop(false); tick(); },
      reset: function () { acc = 0; since = 0; last = null; loop(false); tick(); },
      running: function () { return !!since; },
      elapsed: elapsed,
      left: left,
      total: total,
      destroy: function () { loop(false); }
    };
  }

  // A countdown with its display and controls. o: { seconds, title, marks, stopAtZero, big, startLabel, onStart() }
  // Returns { el, timer, destroy }.
  function timerBox(o) {
    var time = h('span', { class: 'iv-time' + (o.big ? ' iv-time-lg' : ''), role: 'timer' });
    var state = h('span', { class: 'iv-tstate' });
    var fill = h('span', { class: 'iv-bar-fill' });
    var controls = h('div', { class: 'row iv-tcontrols' });
    var mode = '';
    var cd = countdown({ seconds: o.seconds, marks: o.marks, stopAtZero: o.stopAtZero, onTick: draw,
      onMark: function (m) { UI.announce((o.title ? o.title + ': ' : '') + sayLeft(m)); } });
    var el = h('div', { class: 'iv-timer' + (o.big ? ' iv-timer-lg card' : ''), role: 'group', 'aria-label': o.title || 'Timer' },
      o.big ? h('p', { class: 'iv-tlabel' }, UI.icon('timer', 'iv-ticon'), h('span', null, o.title)) : null,
      h('div', { class: 'iv-tline' }, o.big ? null : UI.icon('timer', 'iv-ticon'), time, state),
      h('span', { class: 'iv-bar', 'aria-hidden': 'true' }, fill), controls);
    function draw() {
      var l = cd.left();
      var over = l < 0;
      var run = cd.running();
      var started = cd.elapsed() > 0;
      var done = !!o.stopAtZero && started && l <= 0;
      time.textContent = over ? '+' + clock(-l) : clock(l, true);
      state.textContent = over ? (run ? 'over the time' : 'over the time · paused') : done ? 'time is up' : run ? 'left' : started ? 'left · paused' : 'ready';
      el.classList.toggle('is-over', !!(over || done));
      el.classList.toggle('is-running', !!run);
      fill.style.width = Math.min(100, Math.round(cd.elapsed() / cd.total * 100)) + '%';
      var key = run ? 'run' : started && !done ? 'paused' : done ? 'done' : 'idle';
      if (key === mode) return;
      var had = controls.contains(document.activeElement);
      mode = key;
      controls.innerHTML = '';
      if (key === 'idle' || key === 'done') {
        controls.appendChild(UI.button(key === 'done' ? 'Start again' : (o.startLabel || 'Start the timer'), { kind: o.big ? 'primary' : null, size: o.big ? null : 'sm', icon: 'play', className: 'iv-tstart', onClick: function () {
          if (o.onStart) o.onStart();
          cd.start();
          UI.announce((o.title || 'Timer') + ' started: ' + spoken(cd.left()) + '.');
        } }));
      } else if (key === 'run') {
        controls.appendChild(UI.button('Pause', { size: o.big ? null : 'sm', icon: 'pause', className: 'iv-tpause', onClick: function () { cd.pause(); UI.announce('Timer paused: ' + (cd.left() > 0 ? spoken(cd.left()) + ' left.' : spoken(-cd.left()) + ' over the time.')); } }));
        controls.appendChild(UI.button('Reset', { size: o.big ? null : 'sm', kind: 'ghost', icon: 'undo', className: 'iv-treset', onClick: function () { cd.reset(); UI.announce('Timer reset.'); } }));
      } else {
        controls.appendChild(UI.button('Resume', { kind: o.big ? 'primary' : null, size: o.big ? null : 'sm', icon: 'play', className: 'iv-tresume', onClick: function () { if (o.onStart) o.onStart(); cd.start(); UI.announce('Timer resumed.'); } }));
        controls.appendChild(UI.button('Reset', { size: o.big ? null : 'sm', kind: 'ghost', icon: 'undo', className: 'iv-treset', onClick: function () { cd.reset(); UI.announce('Timer reset.'); } }));
      }
      if (had && controls.firstChild) controls.firstChild.focus();
    }
    draw();
    return { el: el, timer: cd, destroy: cd.destroy };
  }

  // ---------------------------------------------------------------- question bank
  var DEF = { mod: '', cat: '', type: '', diff: '', freq: '', must: false, text: '' };
  // Kept in memory for this visit, so a refresh (revision mode) or Back keeps open questions and revealed answers.
  var mem = { open: {}, revealed: {}, limit: PAGE };
  var speaking = null;   // the speaking timer that runs now (one at a time)
  var hayCache = {};
  function norm(s) {
    var t = String(s == null ? '' : s).toLowerCase();
    if (t.normalize) t = t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    return t.replace(/\s+/g, ' ').trim();
  }
  function words(text) { return norm(text).split(' ').filter(Boolean); }
  function hay(q) {
    if (hayCache[q.id] == null) {
      hayCache[q.id] = norm([q.id, q.q, q.answer, q.why].concat((q.followups || []).map(function (f) { return (f.q || '') + ' ' + (f.a || ''); }))
        .map(function (x) { return U.stripMd(x || ''); }).join(' '));
    }
    return hayCache[q.id];
  }
  function matches(q, f, w, skip) {
    if (skip !== 'mod' && f.mod && q.module !== f.mod) return false;
    if (skip !== 'cat' && f.cat && q.cat !== f.cat) return false;
    if (skip !== 'type' && f.type && q.type !== f.type) return false;
    if (skip !== 'diff' && f.diff && String(q.difficulty) !== f.diff) return false;
    if (skip !== 'freq' && f.freq && q.freq !== f.freq) return false;
    if (skip !== 'must' && f.must && !q.must) return false;
    if (w.length) { var x = hay(q); for (var i = 0; i < w.length; i += 1) if (x.indexOf(w[i]) < 0) return false; }
    return true;
  }
  function active(f) { return !!(f.mod || f.cat || f.type || f.diff || f.freq || f.must || words(f.text).length); }
  function loadFilters() {
    var b = ext().bank || {};
    var f = Object.assign({}, DEF);
    Object.keys(DEF).forEach(function (k) { if (b[k] != null) f[k] = k === 'must' ? !!b[k] : String(b[k]); });
    return f;
  }
  function saveFilters(f) {
    var x = ext();
    var b = {};
    Object.keys(DEF).forEach(function (k) { if (f[k]) b[k] = k === 'must' ? true : String(f[k]).slice(0, 200); });
    if (JSON.stringify(b) === JSON.stringify(x.bank || {})) return;
    if (Object.keys(b).length) x.bank = b; else delete x.bank;
    setExt(x);
  }
  function ordered(order, values) {
    var seen = {};
    values.forEach(function (v) { if (v != null && v !== '') seen[v] = true; });
    var out = order.filter(function (v) { return seen[v]; });
    Object.keys(seen).sort().forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); });
    return out;
  }
  function facets(bank) {
    var mods = App.course.modules().map(function (m) { return m.id; });
    var present = ordered(mods, bank.map(function (q) { return q.module; }));
    return [
      { key: 'mod', label: 'Module', all: 'All modules', val: function (q) { return q.module || ''; }, opts: present.map(function (id) { return [id, moduleName(id)]; }) },
      { key: 'cat', label: 'Category', all: 'All categories', val: function (q) { return q.cat || ''; }, opts: ordered(CAT_ORDER, bank.map(function (q) { return q.cat; })).map(function (c) { return [c, CATS[c] ? CATS[c][0] : c]; }) },
      { key: 'type', label: 'Type', all: 'All types', val: function (q) { return q.type || ''; }, opts: ordered(TYPE_ORDER, bank.map(function (q) { return q.type; })).map(function (t) { return [t, TYPES[t] || t]; }) },
      { key: 'diff', label: 'Difficulty', all: 'Any difficulty', val: function (q) { return String(q.difficulty || ''); }, opts: ordered(['1', '2', '3'], bank.map(function (q) { return String(q.difficulty || ''); })).map(function (d) { return [d, DIFFS[d] || 'Level ' + d]; }) },
      { key: 'freq', label: 'How often it is asked', all: 'Any frequency', val: function (q) { return q.freq || ''; }, opts: ordered(FREQ_ORDER, bank.map(function (q) { return q.freq; })).map(function (v) { return [v, FREQS[v] || v]; }) }
    ];
  }
  function metaText(q) {
    return [q.module ? moduleLabel(q.module) : null, q.cat ? (CATS[q.cat] ? CATS[q.cat][1] : q.cat) : null, TYPES[q.type] || q.type || null,
      DIFFS[q.difficulty] || null, q.freq ? (FREQS[q.freq] || q.freq) : null].filter(Boolean).join(' · ');
  }
  function mustBadge() { return UI.badge('Must-include', 'accent', 'flag'); }
  function scoreName(n) { for (var i = 0; i < SCORES.length; i += 1) if (SCORES[i].n === n) return SCORES[i].label; return ''; }
  function lastScoreBadge(id) {
    var a = App.attempts.last('interview', id);
    if (!a || !a.score) return null;
    return UI.badge('Last score ' + a.score + ' of 4', a.score >= 3 ? 'ok' : 'warn', a.score >= 3 ? 'check' : 'undo');
  }

  // One question in the bank (normal mode). Returns { li, open(bool), fill(), destroy() }.
  function questionItem(q) {
    var x = { q: q, filled: false, timer: null };
    var tid = 'iv-qt-' + q.id;
    var bid = 'iv-qb-' + q.id;
    var btn = h('button', { type: 'button', class: 'iv-q-btn', id: tid, 'aria-expanded': 'false', 'aria-controls': bid },
      UI.icon('chev', 'chev'), h('span', { class: 'iv-q-text', html: inlPlain(q.q) }));
    var badges = h('span', { class: 'iv-q-badges' });
    var meta = h('p', { class: 'iv-q-meta' }, h('span', { class: 'iv-q-facts' }, metaText(q)), badges);
    var body = h('div', { class: 'iv-q-body print-expand stack', id: bid, hidden: true });
    function drawBadges() {
      badges.innerHTML = '';
      U.append(badges, [q.must ? mustBadge() : null, lastScoreBadge(q.id)]);
    }
    drawBadges();
    x.li = h('li', { class: 'iv-q card', id: 'iv-q-' + q.id, 'data-id': q.id, 'data-cat': q.cat || '', 'data-module': q.module || '', 'data-type': q.type || '',
      'data-difficulty': String(q.difficulty || ''), 'data-freq': q.freq || '', 'data-must': q.must ? 'true' : 'false' }, h('h3', { class: 'iv-q-head' }, btn), meta, body);
    x.btn = btn;
    x.open = function (on) {
      if (on) x.fill();
      body.hidden = !on;
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) mem.open[q.id] = true; else delete mem.open[q.id];
      if (!on && x.timer && x.timer.timer.running()) x.timer.timer.pause();
    };
    btn.addEventListener('click', function () { x.open(btn.getAttribute('aria-expanded') !== 'true'); });
    x.fill = function () {
      if (x.filled) return;
      x.filled = true;
      x.timer = timerBox({ seconds: 45, title: '45-second speaking timer', marks: [15, 0], stopAtZero: true, startLabel: 'Start a 45-second timer',
        onStart: function () { if (speaking && speaking !== x.timer && speaking.timer.running()) speaking.timer.pause(); speaking = x.timer; } });
      var aloud = h('div', { class: 'iv-aloud stack-sm stack' },
        h('p', null, h('strong', null, 'Answer aloud first. '), 'Say your answer before you look: lead with the answer, then how it works, a KiranaLoop example and the trade-offs. Optional: time yourself and try to give the core of the answer within 45 seconds.'),
        x.timer.el);
      var rid = 'iv-qr-' + q.id;
      var reveal = h('div', { class: 'iv-reveal print-expand stack', id: rid, hidden: !mem.revealed[q.id] });
      var rbtn = chevButton('Reveal the model answer', { kind: 'primary', id: 'iv-qrb-' + q.id });
      disclosure(rbtn, reveal, function () { mem.revealed[q.id] = true; }, ['Reveal the model answer', 'Hide the model answer']);
      rbtn.addEventListener('click', function () { if (reveal.hidden) delete mem.revealed[q.id]; });
      var status = h('p', { class: 'small iv-score-status', 'aria-live': 'polite' });
      var hid = 'iv-qs-' + q.id;
      var scoreBtns = SCORES.map(function (s) {
        var b = h('button', { type: 'button', class: 'btn iv-score-btn', 'data-score': String(s.n), 'aria-pressed': 'false' },
          h('span', { class: 'iv-score-n' }, s.n + ' · ' + s.label), h('span', { class: 'iv-score-d' }, s.text));
        b.addEventListener('click', function () {
          App.attempts.record('interview', q.id, { score: s.n });
          drawScore(true);
          drawBadges();
        });
        return b;
      });
      function drawScore(justSaved) {
        var a = App.attempts.last('interview', q.id);
        scoreBtns.forEach(function (b) { b.setAttribute('aria-pressed', a && String(a.score) === b.getAttribute('data-score') ? 'true' : 'false'); });
        status.textContent = a && a.score ? (justSaved ? 'Saved: ' : 'Last score: ') + a.score + ' of 4 (' + scoreName(a.score) + '), ' + when(a.at) + '.' + (justSaved ? '' : ' Score again after your next try.')
          : 'Not scored yet. Your score is saved on this device.';
      }
      drawScore(false);
      U.append(reveal, [
        h('div', { class: 'iv-part' }, h('h4', { id: 'iv-qa-' + q.id }, 'Model answer'), h('div', { class: 'prose', html: md(q.answer, 'iv-a-' + q.id) })),
        (q.followups || []).length ? h('div', { class: 'iv-part' }, h('h4', { id: 'iv-qf-' + q.id }, 'Likely follow-up questions'),
          h('div', { class: 'stack-sm stack' }, q.followups.map(function (fu) {
            return h('details', { class: 'iv-followup' }, h('summary', null, h('span', { html: inlPlain(fu.q) })), h('div', { class: 'prose iv-followup-a', html: md(fu.a, 'iv-fa-' + q.id) }));
          }))) : null,
        q.why ? h('div', { class: 'iv-part iv-why' }, h('h4', { id: 'iv-qw-' + q.id }, 'Why this answer works'), h('div', { class: 'prose', html: md(q.why, 'iv-w-' + q.id) })) : null,
        h('div', { class: 'iv-part iv-score' }, h('h4', { id: hid }, 'Score your spoken answer'),
          h('p', { class: 'small muted' }, 'Compare it with the model, then pick the level that fits. Scores of 1 or 2 are the questions to practise again.'),
          h('div', { class: 'iv-score-opts', role: 'group', 'aria-labelledby': hid }, scoreBtns), status)
      ]);
      U.append(body, [aloud, h('div', { class: 'row' }, rbtn), reveal]);
    };
    x.destroy = function () { if (x.timer) x.timer.destroy(); };
    return x;
  }

  function revisionItem(q) {
    return {
      li: h('li', { class: 'iv-q iv-q-rev card stack-sm stack', id: 'iv-q-' + q.id, 'data-id': q.id, 'data-must': q.must ? 'true' : 'false' },
        h('h3', { class: 'iv-q-title', html: inl(q.q) }),
        q.must ? h('p', { class: 'iv-q-meta' }, mustBadge()) : null,
        h('div', { class: 'prose iv-answer', html: md(q.answer, 'iv-a-' + q.id) })),
      open: function () {}, fill: function () {}, destroy: function () {}
    };
  }

  // The practice lists under the bank.
  function mockLast(id) {
    var a = App.attempts.last('mock', id);
    return a && a.max ? 'Last: ' + a.total + ' of ' + a.max + ' · ' + when(a.at) : 'Not tried yet';
  }
  function drillLast(id) {
    var a = App.attempts.last('drill', id);
    return a ? 'Last: ' + (a.of ? a.checked + ' of ' + a.of + ' checked' : 'saved') + ' · ' + when(a.at) : 'Not tried yet';
  }
  function designLast(id) {
    var a = App.attempts.last('design', id);
    return a ? 'Last: ' + (a.score ? 'self-score ' + a.score + ' of 4' : 'saved') + ' · ' + when(a.at) : 'Not tried yet';
  }
  function starParts(id) { var p = parseStar(App.notes.get(id)); return STAR.filter(function (k) { return p[k].trim(); }).length; }
  function range(xs) {
    var ms = xs.map(function (x) { return +x.minutes || 0; }).filter(Boolean);
    if (!ms.length) return '';
    var lo = Math.min.apply(null, ms);
    var hi = Math.max.apply(null, ms);
    return lo === hi ? lo + ' minutes each' : lo + '–' + hi + ' minutes each';
  }
  function practiceSections() {
    var mocks = list('mocks');
    var drills = list('drills');
    var designs = list('designs');
    var stars = list('behavioural');
    var out = [];
    if (mocks.length) {
      out.push(UI.section({ title: 'Mock interviews', id: 'iv-mocks', meta: U.plural(mocks.length, 'format') + ', timed and self-scored with a rubric' },
        h('ul', { class: 'iv-tiles' }, mocks.map(function (m) {
          return h('li', { class: 'card iv-tile stack-sm stack' },
            h('h3', { class: 'iv-tile-title' }, h('a', { href: App.href.mock(m.id) }, m.title || m.id)),
            h('p', { class: 'small muted' }, [m.minutes ? m.minutes + ' minutes' : null, (m.sections || []).length ? U.plural(m.sections.length, 'section') : null, (m.rubric || []).length ? U.plural(m.rubric.length, 'rubric criterion', 'rubric criteria') : null].filter(Boolean).join(' · ')),
            h('p', { class: 'small' }, mockLast(m.id)));
        }))));
    }
    function rows(items, href, last) {
      return h('ul', { class: 'list card iv-rows' }, items.map(function (x) {
        return h('li', { class: 'row row-between' }, h('span', { class: 'grow' }, h('a', { class: 'item-title', href: href(x.id) }, x.title || x.id),
          h('span', { class: 'item-meta', style: 'display:block' }, [x.minutes ? x.minutes + ' min' : null, last(x.id)].filter(Boolean).join(' · '))));
      }));
    }
    if (drills.length) out.push(UI.section({ title: 'Scenario and troubleshooting drills', id: 'iv-drills', meta: U.plural(drills.length, 'drill') + (range(drills) ? ', ' + range(drills) : '') }, rows(drills, App.href.drill, drillLast)));
    if (designs.length) out.push(UI.section({ title: 'Design exercises', id: 'iv-designs', meta: U.plural(designs.length, 'exercise') + (range(designs) ? ', ' + range(designs) : '') }, rows(designs, App.href.design, designLast)));
    if (stars.length) {
      var drafted = stars.filter(function (b) { return starParts(b.id) > 0; }).length;
      out.push(UI.section({ title: 'Behavioural (STAR) stories', id: 'iv-star', meta: drafted + ' of ' + U.plural(stars.length, 'story', 'stories') + ' drafted' },
        h('div', { class: 'card stack' },
          h('p', null, 'Prompts tied to your portfolio projects, each with a guide and a Leadership Principles style variant. Write each story once in four parts (Situation, Task, Action, Result); it is saved with your notes.'),
          h('ul', { class: 'list iv-rows' }, stars.map(function (b) {
            var n = starParts(b.id);
            return h('li', { class: 'row row-between' }, h('a', { href: App.href.star(b.id), class: 'grow' }, b.prompt || b.id),
              n === STAR.length ? UI.statusLabel('done', 'Written') : n ? UI.statusLabel('partial', n + ' of 4 parts') : h('span', { class: 'small muted' }, 'Not started'));
          })),
          h('div', { class: 'row' }, UI.button('Write your STAR stories', { href: App.href.star(), kind: 'primary', icon: 'edit' })))));
    }
    return out;
  }

  // Bank order: the categories in the order of the brief (IAM first), then by id (iv-iam-01, iv-iam-02 …).
  function bankOrder(a, b) {
    var ca = CAT_ORDER.indexOf(a.cat);
    var cb = CAT_ORDER.indexOf(b.cat);
    ca = ca < 0 ? CAT_ORDER.length : ca;
    cb = cb < 0 ? CAT_ORDER.length : cb;
    return ca - cb || String(a.id).localeCompare(String(b.id), 'en', { numeric: true });
  }

  App.route('/interview', function (ctx) {
    var bank = list('interview').filter(function (q) { return q.q; }).sort(bankOrder);
    var rev = App.revisionMode();
    var f = loadFilters();
    var notice = null;
    var wantedId = ctx.query && ctx.query.q ? String(ctx.query.q) : '';
    var wanted = wantedId ? bank.filter(function (q) { return q.id === wantedId; })[0] : null;
    if (wantedId && !wanted) notice = 'The linked question "' + wantedId + '" is not in this build.';
    if (wanted && !matches(wanted, f, words(f.text))) { f = Object.assign({}, DEF); saveFilters(f); notice = 'The filters were cleared to show the linked question.'; }
    if (wanted && !rev) mem.open[wanted.id] = true;
    var items = {};
    var offs = [];
    var mustTotal = bank.filter(function (q) { return q.must; }).length;
    var scored = bank.filter(function (q) { return App.attempts.last('interview', q.id); }).length;
    var toc = [];

    // filters
    var fcs = facets(bank);
    var ctl = {};
    var grid = h('div', { class: 'iv-filters' });
    fcs.forEach(function (fc) {
      var sel = h('select', { class: 'select', id: 'iv-f-' + fc.key, 'data-filter': fc.key });
      sel.appendChild(h('option', { value: '', 'data-label': fc.all }, fc.all));
      fc.opts.forEach(function (o) { sel.appendChild(h('option', { value: o[0], 'data-label': o[1] }, o[1])); });
      sel.value = f[fc.key] || '';
      if (sel.value !== (f[fc.key] || '')) { f[fc.key] = ''; sel.value = ''; }
      sel.addEventListener('change', function () { f[fc.key] = sel.value; changed(); });
      ctl[fc.key] = sel;
      grid.appendChild(UI.field(fc.label, sel));
    });
    var mustBox = h('input', { type: 'checkbox', id: 'iv-f-must', checked: !!f.must });
    var mustCount = h('span', { class: 'iv-count-n' });
    mustBox.addEventListener('change', function () { f.must = mustBox.checked; changed(); });
    var text = h('input', { type: 'search', class: 'input', id: 'iv-f-text', placeholder: 'For example: NAT gateway', autocomplete: 'off', spellcheck: 'false' });
    text.value = f.text || '';
    text.addEventListener('input', U.debounce(function () { f.text = text.value; changed(); }, 200));
    var clearBtn = UI.button('Clear the filters', { size: 'sm', icon: 'close', id: 'iv-f-clear', onClick: function () { clearAll(); text.focus(); } });
    var status = h('p', { class: 'iv-count', id: 'iv-count', role: 'status' });
    // On phones the five lists fold behind a "Filters" button (shown only there), so the questions come sooner.
    var moreFilters = h('div', { class: 'iv-f-more stack', id: 'iv-f-more' }, grid,
      h('div', { class: 'row row-between iv-filter-foot' }, h('label', { class: 'check iv-f-must', for: 'iv-f-must' }, mustBox, h('span', null, 'Must-include questions only', mustCount)), clearBtn));
    var toggleLabel = h('span', null, 'Filters');
    var filterToggle = h('button', { type: 'button', class: 'btn btn-sm iv-f-toggle', id: 'iv-f-toggle', 'aria-controls': 'iv-f-more', 'aria-expanded': mem.filtersOpen ? 'true' : 'false' }, UI.icon('settings'), toggleLabel);
    var filterCard = h('div', { class: 'card iv-filter-card stack' + (mem.filtersOpen ? '' : ' is-folded'), role: 'search', 'aria-label': 'Filter the questions' },
      h('div', { class: 'iv-search-row' }, UI.field('Search the questions and answers', text)),
      h('div', { class: 'iv-f-toggle-row' }, filterToggle),
      moreFilters,
      status);
    filterToggle.addEventListener('click', function () {
      mem.filtersOpen = filterToggle.getAttribute('aria-expanded') !== 'true';
      filterToggle.setAttribute('aria-expanded', mem.filtersOpen ? 'true' : 'false');
      filterCard.classList.toggle('is-folded', !mem.filtersOpen);
    });
    function clearAll() {
      f = Object.assign({}, DEF);
      Object.keys(ctl).forEach(function (k) { ctl[k].value = ''; });
      mustBox.checked = false;
      text.value = '';
      changed();
    }

    // list
    var listEl = h('ol', { class: 'iv-list', 'aria-labelledby': 'iv-bank' });
    var empty = h('div', { hidden: true }, UI.emptyState({ title: 'No question matches these filters', body: 'Try fewer filters or other words.', compact: true, level: 3,
      actions: [{ label: 'Clear the filters', onClick: function () { clearAll(); text.focus(); } }] }));
    var moreRow = h('div', { class: 'row iv-more' });
    var current = [];
    function itemFor(q) {
      if (!items[q.id]) {
        items[q.id] = rev ? revisionItem(q) : questionItem(q);
        if (mem.open[q.id]) items[q.id].open(true);
      }
      return items[q.id];
    }
    function result() { var w = words(f.text); return bank.filter(function (q) { return matches(q, f, w); }); }
    function counts() {
      var w = words(f.text);
      fcs.forEach(function (fc) {
        var n = {};
        var all = 0;
        bank.forEach(function (q) { if (!matches(q, f, w, fc.key)) return; all += 1; var v = fc.val(q); n[v] = (n[v] || 0) + 1; });
        Array.prototype.forEach.call(ctl[fc.key].options, function (op) { op.textContent = op.getAttribute('data-label') + ' (' + (op.value ? (n[op.value] || 0) : all) + ')'; });
      });
      var m = 0;
      bank.forEach(function (q) { if (q.must && matches(q, f, w, 'must')) m += 1; });
      mustCount.textContent = ' (' + m + ')';
    }
    function draw(focusFrom) {
      var res = result();
      current = res;
      var limit = Math.max(PAGE, mem.limit || PAGE);
      if (wanted) { var at = res.indexOf(wanted); if (at >= limit) limit = Math.ceil((at + 1) / PAGE) * PAGE; }
      mem.limit = limit;
      var show = res.slice(0, limit);
      var keep = {};
      show.forEach(function (q) { keep[q.id] = true; });
      Object.keys(items).forEach(function (id) { if (!keep[id] && items[id].li.parentNode) { items[id].li.remove(); if (items[id].timer && items[id].timer.timer.running()) items[id].timer.timer.pause(); } });
      show.forEach(function (q) { listEl.appendChild(itemFor(q).li); });
      listEl.hidden = !show.length;
      empty.hidden = !!show.length;
      var on = active(f);
      status.textContent = (on ? U.plural(res.length, 'question matches', 'questions match') + ' (of ' + bank.length + ')' : 'All ' + U.plural(bank.length, 'question')) +
        (res.length > show.length ? '. Showing the first ' + show.length + '.' : '.');
      clearBtn.disabled = !on;
      var nOn = ['mod', 'cat', 'type', 'diff', 'freq'].filter(function (k) { return f[k]; }).length + (f.must ? 1 : 0);
      toggleLabel.textContent = nOn ? 'Filters (' + nOn + ' on)' : 'Filters';
      moreRow.innerHTML = '';
      if (res.length > show.length) {
        var left = res.length - show.length;
        moreRow.appendChild(UI.button('Show ' + Math.min(PAGE, left) + ' more (' + left + ' not shown)', { icon: 'list', id: 'iv-more-btn', onClick: function () {
          var from = show.length;
          mem.limit = limit + PAGE;
          draw(from);
        } }));
      }
      if (typeof focusFrom === 'number' && show[focusFrom]) {
        var it = items[show[focusFrom].id];
        var target = it.btn || it.li.querySelector('h3');
        if (target && !it.btn) target.setAttribute('tabindex', '-1');
        if (target) target.focus();
      }
    }
    var saveSoon = U.debounce(function () { saveFilters(f); }, 400);
    function changed() {
      wanted = null;
      mem.limit = PAGE;
      counts();
      draw();
      saveSoon();
    }

    var jump = h('nav', { class: 'iv-jump', 'aria-label': 'Interview practice on this page' }, h('span', { class: 'small muted' }, 'Also here: '),
      [['iv-mocks', 'Mock interviews', list('mocks').length], ['iv-drills', 'Drills', list('drills').length], ['iv-designs', 'Design exercises', list('designs').length]].filter(function (x) { return x[2]; }).map(function (x) {
        var b = h('button', { type: 'button', class: 'linklike small' }, x[1] + ' (' + x[2] + ')');
        b.addEventListener('click', function () {
          var t = document.getElementById(x[0]);
          if (!t) return;
          t.scrollIntoView({ block: 'start' });
          t.setAttribute('tabindex', '-1');
          t.focus({ preventScroll: true });
        });
        return b;
      }),
      list('behavioural').length ? h('a', { class: 'small', href: App.href.star() }, 'STAR stories (' + list('behavioural').length + ')') : null);

    var head = UI.pageHead({ eyebrow: 'Interview', title: 'Interview preparation',
      lede: bank.length ? U.plural(bank.length, 'question') + ' with model answers, follow-ups and why each answer works' + (mustTotal ? ', ' + mustTotal + ' of them must-include' : '') + '.' +
        (rev ? ' Read each model answer aloud.' : ' Answer aloud first, then compare and score yourself.' + (scored ? ' You have scored ' + U.plural(scored, 'question') + '.' : ''))
        : 'Model answers, timed drills, design exercises, mock interviews and STAR stories.' });
    var view = h('div', { class: 'interview iv-bank stack-lg stack' + (rev ? ' is-revision' : '') }, head);
    if (rev) {
      view.appendChild(h('div', { class: 'card card-tint row row-between iv-revnote', role: 'note' },
        h('p', { class: 'small grow' }, UI.icon('bolt'), ' Revision mode: each question shows only its model answer and the must-include badge. The speaking timer, follow-ups, notes and self-scores are hidden.'),
        UI.button('Show everything', { size: 'sm', id: 'iv-rev-off', onClick: function () { App.setRevisionMode(false); } })));
    }
    if (bank.length) {
      view.appendChild(jump);
      view.appendChild(UI.section({ title: 'Question bank', id: 'iv-bank', meta: rev ? 'Revision mode: questions and model answers' : 'Open a question to practise it' },
        notice ? h('p', { class: 'small iv-notice', role: 'note' }, UI.icon('info'), ' ', notice) : null,
        filterCard, listEl, empty, moreRow));
      toc.push({ id: 'iv-bank', text: 'Question bank', level: 2 });
    } else {
      view.appendChild(UI.emptyState({ title: 'The question bank is not in this build yet', body: 'The questions appear here as soon as their content is added. The drills, designs and mocks below still work.', actions: [{ label: 'Today', href: '#/today' }] }));
    }
    var practice = practiceSections();
    practice.forEach(function (s) { view.appendChild(s); var hd = s.querySelector('h2'); if (hd) toc.push({ id: hd.id, text: hd.textContent, level: 2 }); });
    if (!bank.length && !practice.length) view.appendChild(h('p', { class: 'muted' }, 'Nothing for interview practice is in this build yet.'));
    if (bank.length) { counts(); draw(); }
    ctx.el.appendChild(view);
    App.onThisPage(toc.length > 1 ? toc : null);

    if (wanted) {
      var wid = wanted.id;
      scrollLater(ctx, function () { var it = items[wid]; return it && it.li.parentNode ? { el: it.li, focus: it.btn || it.li.querySelector('h3') } : null; });
    }
    // Print shows the answers of the questions on the page, so their bodies are rendered first.
    function beforePrint() { current.slice(0, mem.limit).forEach(function (q) { var it = items[q.id]; if (it) it.fill(); }); }
    window.addEventListener('beforeprint', beforePrint);
    offs.push(App.on('revision', function () { App.refresh(); }));
    return function () {
      window.removeEventListener('beforeprint', beforePrint);
      offs.forEach(function (fn) { fn(); });
      Object.keys(items).forEach(function (id) { items[id].destroy(); });
      speaking = null;
      saveFilters(f);
    };
  }, { tab: 'more', title: 'Interview' });

  // ---------------------------------------------------------------- mock interviews
  function splitPrompts(prompts) {
    var main = [];
    var listen = [];
    prompts.forEach(function (p) {
      p = String(p || '');
      if (/^Listen for:/i.test(p)) listen.push(p.replace(/^Listen for:\s*/i, ''));
      else if (p) main.push(p);
    });
    return { main: main, listen: listen };
  }
  // Bolds a leading role label ("Interviewer:", "Probes:", "Candidate:", "… variant (…):") so prompts read clearly.
  function labelled(p) {
    var m = /^(Interviewer|Candidate|Probes|(?:Leadership Principles style|Alternative) variant(?: \([^)]{1,80}\))?):\s*/.exec(p);
    return m ? '**' + m[1] + ':** ' + p.slice(m[0].length) : p;
  }
  function levelText(s) { return String(s || '').replace(/^\s*[1-4]\s*[:.)\u2013-]\s*/, ''); }
  function checkpointFor(mockId) {
    var mods = App.course.modules();
    for (var i = 0; i < mods.length; i += 1) { var c = mods[i].checkpoint; if (c && c.mock === mockId) return mods[i]; }
    return null;
  }

  App.route('/interview/mock/:id', function (ctx) {
    var m = find('mocks', ctx.params.id);
    if (!m) return notFound(ctx, 'Mock interview', ctx.params.id);
    var secs = (m.sections || []).filter(Boolean);
    var rubric = (m.rubric || []).filter(Boolean);
    var key = 'mock:' + m.id;
    var saved = getDraft(key) || {};
    var draft = { notes: Object.assign({}, saved.notes || {}), scores: Object.assign({}, saved.scores || {}), min: saved.min };
    var dw = drafter(key, function () {
      var any = Object.keys(draft.notes).some(function (k) { return draft.notes[k]; }) || Object.keys(draft.scores).length || draft.min != null;
      return any ? draft : null;
    });
    var cp = checkpointFor(m.id);
    var totalMin = m.minutes || secs.reduce(function (n, s) { return n + (+s.minutes || 0); }, 0);
    var totalMs = totalMin * 60000;
    var toc = [];

    // sections
    var cards = secs.map(function (s, i) {
      var hid = 'iv-sec-' + (i + 1);
      var st = h('span', { class: 'iv-sec-status' });
      var slot = h('div', { class: 'iv-strip-slot' });
      var sp = splitPrompts(s.prompts || []);
      var ta = h('textarea', { class: 'textarea', id: 'iv-mn-' + (i + 1), rows: '3', maxlength: '1500' });
      ta.value = draft.notes[i] || '';
      ta.addEventListener('input', function () { if (ta.value) draft.notes[i] = ta.value; else delete draft.notes[i]; dw.soon(); });
      ta.addEventListener('blur', function () { dw.flush(); });
      var el = h('section', { class: 'iv-sec card stack', id: hid, 'aria-labelledby': hid + '-h' },
        h('div', { class: 'iv-sec-head' }, h('h2', { class: 'iv-sec-title', id: hid + '-h', tabindex: '-1' }, (i + 1) + '. ' + (s.name || 'Section ' + (i + 1))), st),
        slot,
        sp.main.length ? h('ol', { class: 'iv-prompts' }, sp.main.map(function (p) { return h('li', { html: inl(labelled(p)) }); })) : null,
        sp.listen.length ? h('details', { class: 'iv-listen' }, h('summary', null, 'What a strong answer covers'),
          h('ul', { class: 'iv-listen-list' }, sp.listen.map(function (p) { return h('li', { html: inl(p) }); }))) : null,
        UI.field('Your notes for ' + (s.name || 'this section'), ta, 'Key points, what you missed, what to practise.'));
      toc.push({ id: hid, text: (i + 1) + '. ' + (s.name || ''), level: 2 });
      return { el: el, st: st, slot: slot, ta: ta, s: s };
    });

    // the runner: one clock per section; the whole mock's time is their sum
    var R = { cur: 0, phase: 'idle', acc: secs.map(function () { return 0; }), since: 0, iv: null, lastSec: null, lastAll: null };
    function secMs(i) { return R.acc[i] + (i === R.cur && R.since ? now() - R.since : 0); }
    function spentMs() { var t = 0; for (var i = 0; i < secs.length; i += 1) t += secMs(i); return t; }
    function secTotal(i) { return (+secs[i].minutes || 0) * 60000; }
    function secLeft() { return secTotal(R.cur) - secMs(R.cur); }
    function loop(on) {
      if (on && !R.iv) R.iv = setInterval(tick, 250);
      if (!on && R.iv) { clearInterval(R.iv); R.iv = null; }
    }
    var sLabel = h('p', { class: 'iv-strip-sec' });
    var sTime = h('span', { class: 'iv-time iv-time-lg', role: 'timer' });
    var sState = h('span', { class: 'iv-tstate' });
    var sFill = h('span', { class: 'iv-bar-fill' });
    var sAll = h('p', { class: 'small iv-strip-all' });
    var sCtl = h('div', { class: 'row iv-tcontrols' });
    var strip = h('div', { class: 'iv-strip iv-timer', role: 'group', 'aria-label': 'Mock interview timer' },
      sLabel, h('div', { class: 'iv-tline' }, UI.icon('timer', 'iv-ticon'), sTime, sState), h('span', { class: 'iv-bar', 'aria-hidden': 'true' }, sFill), sAll, sCtl);
    var mode = '';
    function tick() {
      if (R.phase === 'running') {
        var sl = Math.ceil(secLeft() / 1000);
        var al = Math.ceil((totalMs - spentMs()) / 1000);
        var name = secs[R.cur].name;
        var say = [];
        if (R.lastSec !== null) {
          if (secTotal(R.cur) >= 120000 && R.lastSec > 60 && sl <= 60 && sl > 0) say.push('1 minute left for ' + name + '.');
          if (R.lastSec > 0 && sl <= 0) say.push('Time is up for ' + name + '. Finish your point, then go to the next section.');
        }
        if (R.lastAll !== null) {
          if (totalMs >= 600000 && R.lastAll > 300 && al <= 300 && al > 0) say.push('5 minutes left for the whole mock.');
          if (R.lastAll > 0 && al <= 0) say.push('The ' + totalMin + ' minutes of the mock are up.');
        }
        R.lastSec = sl;
        R.lastAll = al;
        if (say.length) UI.announce(say.join(' '));
      }
      paint();
    }
    function announceSection() {
      var s = secs[R.cur];
      UI.announce('Section ' + (R.cur + 1) + ' of ' + secs.length + ': ' + s.name + ', ' + U.plural(+s.minutes || 0, 'minute') + '.');
    }
    function stopClock() { if (R.since) { R.acc[R.cur] += now() - R.since; R.since = 0; } }
    function start() { R.phase = 'running'; R.since = now(); R.lastSec = null; R.lastAll = null; loop(true); announceSection(); paint(); }
    function pause() { if (R.phase !== 'running') return; stopClock(); R.phase = 'paused'; loop(false); UI.announce('Paused. ' + (secLeft() > 0 ? spoken(secLeft()) + ' left' : spoken(-secLeft()) + ' over the time') + ' for ' + secs[R.cur].name + '.'); paint(); }
    function resume() { if (R.phase !== 'paused') return; R.phase = 'running'; R.since = now(); loop(true); UI.announce('Resumed: ' + secs[R.cur].name + '.'); paint(); }
    function next() {
      if (R.phase !== 'running' && R.phase !== 'paused') return;
      var run = R.phase === 'running';
      stopClock();
      if (R.cur >= secs.length - 1) { finish(); return; }
      R.cur += 1;
      R.lastSec = null;
      if (run) R.since = now();
      announceSection();
      paint();
      var b = strip.querySelector('.iv-next');
      if (b) b.focus({ preventScroll: true });
      cards[R.cur].el.scrollIntoView({ block: 'start' });
    }
    function finish() {
      stopClock();
      R.phase = 'done';
      loop(false);
      if (!minEdited) minIn.value = String(minutesOf(spentMs()));
      UI.announce('Mock finished in ' + spoken(spentMs()) + '. Score yourself with the rubric.');
      paint();
      var t = document.getElementById('iv-rubric');
      if (t) { t.scrollIntoView({ block: 'start' }); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    }
    function reset() {
      loop(false);
      R = { cur: 0, phase: 'idle', acc: secs.map(function () { return 0; }), since: 0, iv: null, lastSec: null, lastAll: null };
      UI.announce('Timer reset: the mock starts again from section 1.');
      paint();
      var b = strip.querySelector('.iv-tstart');
      if (b) b.focus();
    }
    function paint() {
      var host = cards[Math.min(R.cur, cards.length - 1)];
      if (host && strip.parentNode !== host.slot) {
        var had = strip.contains(document.activeElement) ? document.activeElement.className : null;
        host.slot.appendChild(strip);
        if (had) { var again = strip.querySelector('button'); if (again) again.focus({ preventScroll: true }); }
      }
      var s = secs[R.cur];
      var l = secLeft();
      var over = l < 0;
      var spent = spentMs();
      var lk = R.phase === 'done' ? 'done' : 'sec' + R.cur;
      if (sLabel.getAttribute('data-k') !== lk) {
        sLabel.setAttribute('data-k', lk);
        sLabel.innerHTML = '';
        U.append(sLabel, R.phase === 'done' ? [h('strong', null, 'Mock finished')] : [h('strong', null, 'Section ' + (R.cur + 1) + ' of ' + secs.length), ' · ' + U.plural(+s.minutes || 0, 'minute')]);
      }
      sTime.textContent = R.phase === 'done' ? clock(spent) : over ? '+' + clock(-l) : clock(l, true);
      sState.textContent = R.phase === 'done' ? 'used in total' : over ? 'over the time for this section' + (R.phase === 'paused' ? ' · paused' : '') :
        R.phase === 'running' ? 'left in this section' : R.phase === 'paused' ? 'left in this section · paused' : 'for this section · ready';
      strip.classList.toggle('is-over', R.phase !== 'done' && over);
      strip.classList.toggle('is-running', R.phase === 'running');
      sFill.style.width = (R.phase === 'done' ? 100 : Math.min(100, Math.round(secMs(R.cur) / Math.max(1, secTotal(R.cur)) * 100))) + '%';
      sAll.textContent = 'Whole mock: ' + clock(spent) + ' used of ' + clock(totalMs) + (spent > totalMs ? ' (' + clock(spent - totalMs) + ' over)' : '') + '.';
      cards.forEach(function (c, i) {
        var done = R.phase === 'done' || i < R.cur;
        var cur = i === R.cur && R.phase !== 'done';
        c.el.classList.toggle('is-current', cur && R.phase !== 'idle');
        c.el.classList.toggle('is-done', done);
        var txt = done ? 'Done in ' + clock(secMs(i)) : cur && R.phase === 'running' ? 'Now' : cur && R.phase === 'paused' ? 'Paused' : U.plural(+c.s.minutes || 0, 'minute');
        var stKind = done ? 'done' : cur && R.phase !== 'idle' ? 'partial' : '';
        if (c.st.getAttribute('data-t') !== stKind + txt) {
          c.st.setAttribute('data-t', stKind + txt);
          c.st.innerHTML = '';
          c.st.appendChild(stKind ? UI.statusLabel(stKind, txt) : h('span', { class: 'status iv-upcoming' }, UI.icon('clock'), txt));
        }
      });
      if (!minEdited && spent > 0 && minIn.value !== String(minutesOf(spent))) minIn.value = String(minutesOf(spent));
      var last = R.cur >= secs.length - 1;
      var k = R.phase + (last ? ':last' : '');
      if (k === mode) return;
      var had2 = sCtl.contains(document.activeElement);
      mode = k;
      sCtl.innerHTML = '';
      if (R.phase === 'idle') sCtl.appendChild(UI.button('Start the mock', { kind: 'primary', icon: 'play', className: 'iv-tstart', onClick: start }));
      if (R.phase === 'running') sCtl.appendChild(UI.button('Pause', { icon: 'pause', className: 'iv-tpause', onClick: pause }));
      if (R.phase === 'paused') sCtl.appendChild(UI.button('Resume', { kind: 'primary', icon: 'play', className: 'iv-tresume', onClick: resume }));
      if (R.phase === 'running' || R.phase === 'paused') {
        sCtl.appendChild(last ? UI.button('Finish the mock', { icon: 'flag', className: 'iv-next', onClick: next }) : UI.button('Next section', { icon: 'chev', className: 'iv-next', onClick: next }));
      }
      if (R.phase === 'paused' || R.phase === 'done') sCtl.appendChild(UI.button('Reset the timer', { kind: 'ghost', icon: 'undo', className: 'iv-treset', onClick: reset }));
      if (had2 && !sCtl.contains(document.activeElement) && sCtl.firstChild) sCtl.firstChild.focus({ preventScroll: true });
    }

    // rubric and saving
    var minIn = h('input', { type: 'number', class: 'input input-sm iv-min', id: 'iv-mock-min', min: '0', max: '600', step: '1', inputmode: 'numeric' });
    var minEdited = draft.min != null;
    if (draft.min != null) minIn.value = String(draft.min);
    minIn.addEventListener('input', function () { minEdited = minIn.value !== ''; if (minEdited) draft.min = clampInt(minIn.value, 0, 600); else delete draft.min; dw.soon(); });
    var totalEl = h('p', { class: 'iv-total', id: 'iv-mock-total' });
    var err = h('p', { class: 'error iv-error', id: 'iv-mock-err', hidden: true });
    var saveMsg = h('p', { class: 'small', 'aria-live': 'polite' });
    var crits = rubric.map(function (r, i) {
      var name = 'iv-rub-' + (i + 1);
      return h('div', { class: 'card iv-crit', id: 'iv-crit-' + (i + 1) }, h('fieldset', { class: 'stack-sm stack' },
        h('legend', { class: 'iv-crit-name' }, r.criterion),
        h('div', { class: 'choice-list' }, (r.levels || []).slice(0, 4).map(function (lv, j) {
          var val = j + 1;
          var inp = h('input', { type: 'radio', name: name, value: String(val), checked: draft.scores[i] === val });
          inp.addEventListener('change', function () { if (!inp.checked) return; draft.scores[i] = val; dw.soon(); totals(); err.hidden = true; });
          return h('label', { class: 'choice iv-level' }, inp, h('span', null, h('span', { class: 'choice-title' }, val + ' of 4'), h('span', { class: 'choice-sub', html: inl(levelText(lv)) })));
        }))));
    });
    function sumScores() {
      var sum = 0;
      var n = 0;
      var low = 5;
      rubric.forEach(function (r, i) { var v = draft.scores[i]; if (v) { sum += v; n += 1; low = Math.min(low, v); } });
      return { sum: sum, n: n, low: low };
    }
    function totals() {
      var t = sumScores();
      var max = rubric.length * 4;
      if (t.n < rubric.length) { totalEl.textContent = t.n + ' of ' + rubric.length + ' criteria scored' + (t.n ? ' · ' + t.sum + ' points so far' : '') + '.'; return; }
      var lows = rubric.filter(function (r, i) { return draft.scores[i] === t.low; }).map(function (r) { return r.criterion; });
      totalEl.textContent = 'Total: ' + t.sum + ' of ' + max + '. ' + (t.low >= 3 ? 'Every criterion is at 3 or more.' : 'Practise next: ' + lows.join(', ') + ' (' + t.low + ' of 4).');
    }
    function save() {
      var missing = [];
      rubric.forEach(function (r, i) { if (!draft.scores[i]) missing.push(i); });
      if (missing.length) {
        err.textContent = 'Score every criterion before you save: ' + U.plural(missing.length, 'criterion is', 'criteria are') + ' not scored yet.';
        err.hidden = false;
        UI.announce(err.textContent);
        var first = crits[missing[0]].querySelector('input');
        if (first) first.focus();
        return;
      }
      var scores = {};
      rubric.forEach(function (r, i) { scores[r.criterion] = draft.scores[i]; });
      var notes = {};
      cards.forEach(function (c) { var t = (c.ta.value || '').trim(); if (t) notes[c.s.name] = t.slice(0, 1500); });
      var t = sumScores();
      var minutes = minIn.value !== '' ? clampInt(minIn.value, 0, 600) : minutesOf(spentMs());
      var rec = App.attempts.record('mock', m.id, { scores: scores, total: t.sum, max: rubric.length * 4, minutes: minutes, notes: notes });
      dw.flush();
      saveMsg.textContent = 'Attempt saved: ' + t.sum + ' of ' + (rubric.length * 4) + ', ' + when(rec.at) + '. It is listed under Your attempts.';
      App.toast('Mock attempt saved: ' + t.sum + ' of ' + (rubric.length * 4) + '.', { kind: 'ok' });
      drawAttempts();
    }
    function startAgain() {
      UI.confirm({ title: 'Start this mock again?', body: 'Your notes, rubric scores and the timer on this page are cleared. Saved attempts stay.', confirmLabel: 'Start again' }).then(function (ok) {
        if (!ok) return;
        dw.clear();
        loop(false);
        App.refresh();
      });
    }
    var attemptsHost = h('div', { class: 'iv-attempts-host' });
    function drawAttempts() {
      attemptsHost.innerHTML = '';
      var att = App.attempts.list('mock', m.id).slice().reverse();
      if (!att.length) { attemptsHost.appendChild(h('p', { class: 'muted small' }, 'No saved attempts yet. The last five are kept.')); return; }
      attemptsHost.appendChild(h('ul', { class: 'iv-attempts stack-sm stack' }, att.map(function (a) {
        var sc = a.scores || {};
        var nk = Object.keys(a.notes || {});
        return h('li', null, h('details', { class: 'card iv-attempt' },
          h('summary', null, when(a.at) + ' · ' + (a.total != null ? a.total : '–') + ' of ' + (a.max || rubric.length * 4) + (a.minutes ? ' · ' + a.minutes + ' min' : '') + (nk.length ? ' · ' + U.plural(nk.length, 'note') : '')),
          h('div', { class: 'stack-sm stack' },
            UI.table({ caption: 'Rubric scores, ' + when(a.at), head: ['Criterion', 'Score'], numeric: [1], rows: Object.keys(sc).map(function (k) { return [k, sc[k] + ' of 4']; }) }),
            nk.length ? h('dl', { class: 'iv-attempt-notes' }, nk.map(function (k) { return [h('dt', null, k), h('dd', { class: 'note-text' }, a.notes[k])]; })) : null)));
      })));
    }
    drawAttempts();
    totals();

    var num = cp ? App.course.moduleNum(cp) : null;
    var cpHref = cp ? App.href.checkpoint(cp.id, 'mock') : null;
    var view = h('div', { class: 'interview iv-mock stack-lg stack' },
      UI.pageHead({ eyebrow: 'Interview · Mock interview' + (totalMin ? ' · ' + totalMin + ' minutes' : ''), title: m.title || m.id,
        lede: U.plural(secs.length, 'section') + (rubric.length ? ', then a self-score on ' + U.plural(rubric.length, 'criterion', 'criteria') + ' from 1 to 4' : '') + '.',
        actions: [backButton()] }),
      cp ? h('div', { class: 'card card-tint stack-sm stack iv-cp', role: 'note' },
        h('p', { class: 'iv-cp-text' }, UI.icon('flag'), h('span', null, 'This mock is part of the Module ' + num + ' checkpoint, ', h('strong', null, (cp.checkpoint.title || 'the checkpoint')), '. Score it here, then go back to the checkpoint to finish it.')),
        h('div', { class: 'row' }, UI.button('Back to the Module ' + num + ' checkpoint', { href: cpHref, kind: 'primary', size: 'sm', icon: 'chevLeft', id: 'iv-cp-link' }))) : null,
      m.intro ? h('div', { class: 'prose iv-intro', html: md(m.intro, 'iv-mi') }) : null,
      m.variant ? noteBox('interview', [h('p', { class: 'blk-callout-head' }, h('span', { class: 'blk-callout-label' }, 'Leadership Principles variant')), h('div', { class: 'blk-callout-body', html: md(m.variant, 'iv-mv') })]) : null,
      h('p', { class: 'small muted' }, 'The timer runs while this page is open: start it, use Next section when a time box ends, and Pause if you are interrupted. Notes and rubric scores are kept on this device until you start again.'),
      cards.map(function (c) { return c.el; }),
      UI.section({ title: 'Score yourself', id: 'iv-rubric' },
        h('p', { class: 'small muted' }, 'Pick the level that describes your answers in each criterion. Score straight after the mock, or the next day from a recording.'),
        h('div', { class: 'stack' }, crits),
        h('div', { class: 'card stack-sm stack iv-save' }, totalEl,
          UI.field('Minutes taken', minIn, 'Filled in from the timer; change it if you timed yourself another way.'),
          err, h('div', { class: 'row' }, UI.button('Save this attempt', { kind: 'primary', icon: 'check', id: 'iv-mock-save', onClick: save }),
            UI.button('Start again', { kind: 'ghost', icon: 'undo', id: 'iv-mock-again', onClick: startAgain })), saveMsg)),
      UI.section({ title: 'Your attempts', id: 'iv-attempts' }, attemptsHost));
    toc.push({ id: 'iv-rubric', text: 'Score yourself', level: 2 }, { id: 'iv-attempts', text: 'Your attempts', level: 2 });
    ctx.el.appendChild(view);
    paint();
    App.onThisPage(toc);
    hydrate(view);
    window.addEventListener('pagehide', dw.flush);
    return function () { loop(false); dw.flush(); window.removeEventListener('pagehide', dw.flush); };
  }, { tab: 'more' });

  // ---------------------------------------------------------------- drills
  App.route('/interview/drill/:id', function (ctx) {
    var d = find('drills', ctx.params.id);
    if (!d) return notFound(ctx, 'Drill', ctx.params.id);
    var key = 'drill:' + d.id;
    var hints = (d.hints || []).filter(Boolean);
    var checklist = (d.checklist || []).filter(Boolean);
    var saved = getDraft(key) || {};
    var draft = { hints: Math.min(+saved.hints || 0, hints.length), notes: String(saved.notes || ''), min: saved.min };
    var dw = drafter(key, function () { return draft.hints || draft.notes || draft.min != null ? draft : null; });
    var minutes = +d.minutes || 12;
    var half = Math.floor(minutes / 2) * 60;
    var scenarioEl = h('div', { class: 'prose', html: md(d.scenario, 'iv-ds') });
    var tb = timerBox({ seconds: minutes * 60, title: minutes + '-minute drill timer', big: true, marks: [half, 60, 0].filter(function (x, i, a) { return x < minutes * 60 && a.indexOf(x) === i; }), startLabel: 'Start the ' + minutes + '-minute timer' });

    // hints, one at a time (all are in the page so print shows them)
    var hintItems = hints.map(function (t, i) {
      return h('li', { class: 'iv-hint card print-expand', id: 'iv-hint-' + (i + 1), tabindex: '-1', hidden: i >= draft.hints },
        h('p', { class: 'eyebrow' }, 'Hint ' + (i + 1) + ' of ' + hints.length), h('div', { class: 'prose', html: md(t, 'iv-dh' + (i + 1)) }));
    });
    var hintBtn = UI.button('Show hint 1', { icon: 'info', id: 'iv-hint-btn', onClick: function () {
      if (draft.hints >= hints.length) return;
      draft.hints += 1;
      dw.soon();
      drawHints();
      var li = hintItems[draft.hints - 1];
      li.focus();
      if (draft.hints >= hints.length) UI.announce('That was the last hint.');
    } });
    var hintNote = h('p', { class: 'small muted' });
    function drawHints() {
      hintItems.forEach(function (li, i) { li.hidden = i >= draft.hints; });
      hintBtn.hidden = draft.hints >= hints.length;
      hintBtn.lastChild.textContent = 'Show hint ' + (draft.hints + 1) + ' of ' + hints.length;
      hintNote.textContent = draft.hints >= hints.length ? 'All ' + U.plural(hints.length, 'hint') + ' are shown.' : draft.hints ? U.plural(draft.hints, 'hint') + ' of ' + hints.length + ' shown.' : 'No hints shown yet.';
    }
    drawHints();

    // working notes
    var notes = h('textarea', { class: 'textarea iv-notes', id: 'iv-drill-notes', rows: '6', maxlength: '3000' });
    notes.value = draft.notes;
    notes.addEventListener('input', function () { draft.notes = notes.value; dw.soon(); });
    notes.addEventListener('blur', function () { dw.flush(); });

    // checklist (App.checks)
    var ckey = 'drill:' + d.id;
    var tally = h('p', { class: 'small', id: 'iv-check-tally', 'aria-live': 'polite' });
    function count() { tally.textContent = 'Self-checked: ' + App.checks.count(ckey) + ' of ' + checklist.length + ' items covered.'; }
    var checks = h('ul', { class: 'steps-list iv-checklist' }, checklist.map(function (c, i) {
      var cb = h('input', { type: 'checkbox', id: 'iv-dc-' + (i + 1), checked: App.checks.get(ckey, i) });
      cb.addEventListener('change', function () { App.checks.set(ckey, i, cb.checked); count(); });
      return h('li', { class: 'step' }, cb, h('label', { for: cb.id, class: 'step-label', html: inl(c) }));
    }));
    count();

    // walk-through
    var walk = h('div', { class: 'card iv-model print-expand', id: 'iv-walk', hidden: true },
      h('p', { class: 'eyebrow' }, 'Model walk-through · self-checked'), h('div', { class: 'prose', html: md(d.walkthrough, 'iv-dw') }));
    var walkBtn = chevButton('Show the model walk-through', { id: 'iv-walk-btn' });
    disclosure(walkBtn, walk, function () { hydrate(walk); }, ['Show the model walk-through', 'Hide the model walk-through']);

    // saving
    var minIn = h('input', { type: 'number', class: 'input input-sm iv-min', id: 'iv-drill-min', min: '0', max: '300', step: '1', inputmode: 'numeric' });
    if (draft.min != null) minIn.value = String(draft.min);
    var minEdited = draft.min != null;
    minIn.addEventListener('input', function () { minEdited = minIn.value !== ''; if (minEdited) draft.min = clampInt(minIn.value, 0, 300); else delete draft.min; dw.soon(); });
    var fromTimer = setInterval(function () { var v = String(minutesOf(tb.timer.elapsed())); if (!minEdited && tb.timer.elapsed() > 0 && minIn.value !== v) minIn.value = v; }, 1000);
    var saveMsg = h('p', { class: 'small', 'aria-live': 'polite' });
    var attemptsHost = h('div', { class: 'iv-attempts-host' });
    function drawAttempts() {
      attemptsHost.innerHTML = '';
      var att = App.attempts.list('drill', d.id).slice().reverse();
      attemptsHost.appendChild(att.length ? UI.table({ caption: 'Your attempts, newest first', head: ['When', 'Minutes', 'Self-check', 'Hints used'], numeric: [1, 3],
        rows: att.map(function (a) { return [when(a.at), a.minutes != null ? String(a.minutes) : '–', a.of ? a.checked + ' of ' + a.of : '–', a.hints != null ? String(a.hints) : '–']; }) })
        : h('p', { class: 'muted small' }, 'No saved attempts yet. The last five are kept.'));
    }
    drawAttempts();
    function save() {
      var mins = minIn.value !== '' ? clampInt(minIn.value, 0, 300) : minutesOf(tb.timer.elapsed());
      if (!minEdited) minIn.value = String(mins);
      var rec = App.attempts.record('drill', d.id, { minutes: mins, checked: App.checks.count(ckey), of: checklist.length, hints: draft.hints });
      dw.flush();
      saveMsg.textContent = 'Attempt saved: ' + rec.checked + ' of ' + rec.of + ' checked in ' + U.plural(mins, 'minute') + ', ' + when(rec.at) + '.';
      App.toast('Drill attempt saved.', { kind: 'ok' });
      drawAttempts();
    }
    function startAgain() {
      UI.confirm({ title: 'Start this drill again?', body: 'The hints shown, your working notes, the checklist ticks and the timer are cleared. Saved attempts stay.', confirmLabel: 'Start again' }).then(function (ok) {
        if (!ok) return;
        dw.clear();
        App.checks.clear(ckey);
        App.refresh();
      });
    }

    var view = h('div', { class: 'interview iv-drill stack-lg stack' },
      UI.pageHead({ eyebrow: 'Interview · Scenario drill · ' + minutes + ' minutes', title: d.title || d.id,
        lede: 'Talk through it aloud as you would in an interview: classify the symptom, follow the path, find the cause, fix it and say how to prevent it.', actions: [backButton()] }),
      tb.el,
      UI.section({ title: 'The scenario', id: 'iv-scenario' }, scenarioEl),
      hints.length ? UI.section({ title: 'Evidence and hints', id: 'iv-hints' }, h('p', { class: 'small muted' }, 'Ask for evidence the way you would in an interview: show one hint at a time, only when you are stuck or want to check a step.'),
        h('ol', { class: 'iv-hints stack-sm stack' }, hintItems), hintNote, h('div', { class: 'row' }, hintBtn)) : null,
      UI.section({ title: 'Your working notes', id: 'iv-notes' }, UI.field('Working notes for this drill', notes, 'Checks in order, evidence, the cause, the fix, the prevention. Kept on this device until you start again.')),
      checklist.length ? UI.section({ title: 'Self-check', id: 'iv-check' }, h('p', { class: 'small muted' }, 'Tick what your walk-through covered. Be strict: it is for you.'), checks, tally) : null,
      d.walkthrough ? UI.section({ title: 'Model walk-through', id: 'iv-walkthrough' }, h('p', { class: 'small muted' }, 'Finish your own walk-through and the self-check first: the comparison is the practice.'), h('div', { class: 'row' }, walkBtn), walk) : null,
      UI.section({ title: 'Save this attempt', id: 'iv-save' }, h('div', { class: 'card stack-sm stack iv-save' },
        UI.field('Minutes used', minIn, 'Filled in from the timer; change it if you timed yourself another way.'),
        h('div', { class: 'row' }, UI.button('Save this attempt', { kind: 'primary', icon: 'check', id: 'iv-drill-save', onClick: save }), UI.button('Start again', { kind: 'ghost', icon: 'undo', id: 'iv-drill-again', onClick: startAgain })), saveMsg)),
      UI.section({ title: 'Your attempts', id: 'iv-attempts' }, attemptsHost));
    ctx.el.appendChild(view);
    App.onThisPage([['iv-scenario', 'The scenario'], ['iv-hints', 'Evidence and hints'], ['iv-notes', 'Your working notes'], ['iv-check', 'Self-check'], ['iv-walkthrough', 'Model walk-through'], ['iv-save', 'Save this attempt'], ['iv-attempts', 'Your attempts']]
      .filter(function (x) { return document.getElementById(x[0]); }).map(function (x) { return { id: x[0], text: x[1], level: 2 }; }));
    hydrate(scenarioEl);
    window.addEventListener('pagehide', dw.flush);
    return function () { tb.destroy(); clearInterval(fromTimer); dw.flush(); window.removeEventListener('pagehide', dw.flush); };
  }, { tab: 'more' });

  // ---------------------------------------------------------------- design exercises
  App.route('/interview/design/:id', function (ctx) {
    var d = find('designs', ctx.params.id);
    if (!d) return notFound(ctx, 'Design exercise', ctx.params.id);
    var key = 'design:' + d.id;
    var saved = getDraft(key) || {};
    var draft = { notes: String(saved.notes || ''), score: +saved.score || 0, min: saved.min, model: !!saved.model, cost: !!saved.cost };
    var dw = drafter(key, function () { return draft.notes || draft.score || draft.min != null || draft.model || draft.cost ? draft : null; });
    var minutes = +d.minutes || 45;
    var tb = timerBox({ seconds: minutes * 60, title: minutes + '-minute design timer', big: true, marks: [1800, 900, 300, 60, 0].filter(function (x) { return x < minutes * 60; }), startLabel: 'Start the ' + minutes + '-minute timer' });
    var notes = h('textarea', { class: 'textarea iv-notes', id: 'iv-design-notes', rows: '10', maxlength: '4000' });
    notes.value = draft.notes;
    notes.addEventListener('input', function () { draft.notes = notes.value; dw.soon(); });
    notes.addEventListener('blur', function () { dw.flush(); });

    // The model and the cost are rendered now (hidden) so print shows them; widgets and diagram scrolling are
    // wired when they are shown.
    var model = h('div', { class: 'iv-model-blocks print-expand', id: 'iv-model', hidden: true }, h('div', { html: blocksHtml(d.model || '', 'iv-dm-') }));
    var cost = h('div', { class: 'iv-model-blocks print-expand', id: 'iv-cost', hidden: true }, h('div', { html: blocksHtml(d.cost || '', 'iv-dc-') }));
    var modelBtn = chevButton('Show the model architecture', { kind: 'primary', id: 'iv-model-btn' });
    var costBtn = chevButton('Show the cost estimate', { id: 'iv-cost-btn' });
    disclosure(modelBtn, model, function () { hydrate(model); if (!draft.model) { draft.model = true; dw.soon(); } }, ['Show the model architecture', 'Hide the model architecture']);
    disclosure(costBtn, cost, function () { hydrate(cost); if (!draft.cost) { draft.cost = true; dw.soon(); } }, ['Show the cost estimate', 'Hide the cost estimate']);

    // self-score and saving
    var scoreName2 = 'iv-design-score';
    var scoreSet = h('fieldset', { class: 'stack-sm stack iv-design-score' }, h('legend', null, 'How close was your design to the model? (optional)'),
      h('div', { class: 'choice-list' }, SCORES.map(function (s) {
        var inp = h('input', { type: 'radio', name: scoreName2, value: String(s.n), checked: draft.score === s.n });
        inp.addEventListener('change', function () { if (inp.checked) { draft.score = s.n; dw.soon(); } });
        return h('label', { class: 'choice' }, inp, h('span', null, h('span', { class: 'choice-title' }, s.n + ' · ' + s.label), h('span', { class: 'choice-sub' }, s.text)));
      })));
    var minIn = h('input', { type: 'number', class: 'input input-sm iv-min', id: 'iv-design-min', min: '0', max: '600', step: '1', inputmode: 'numeric' });
    if (draft.min != null) minIn.value = String(draft.min);
    var minEdited = draft.min != null;
    minIn.addEventListener('input', function () { minEdited = minIn.value !== ''; if (minEdited) draft.min = clampInt(minIn.value, 0, 600); else delete draft.min; dw.soon(); });
    var fromTimer = setInterval(function () { var v = String(minutesOf(tb.timer.elapsed())); if (!minEdited && tb.timer.elapsed() > 0 && minIn.value !== v) minIn.value = v; }, 1000);
    var saveMsg = h('p', { class: 'small', 'aria-live': 'polite' });
    var attemptsHost = h('div', { class: 'iv-attempts-host' });
    function drawAttempts() {
      attemptsHost.innerHTML = '';
      var att = App.attempts.list('design', d.id).slice().reverse();
      if (!att.length) { attemptsHost.appendChild(h('p', { class: 'muted small' }, 'No saved attempts yet. The last five are kept.')); return; }
      attemptsHost.appendChild(h('ul', { class: 'iv-attempts stack-sm stack' }, att.map(function (a) {
        return h('li', null, h('details', { class: 'card iv-attempt' },
          h('summary', null, when(a.at) + (a.minutes != null ? ' · ' + a.minutes + ' min' : '') + (a.score ? ' · self-score ' + a.score + ' of 4' : '') + (a.model ? ' · model viewed' : '')),
          a.notes ? h('p', { class: 'note-text' }, a.notes) : h('p', { class: 'muted small' }, 'No notes were saved with this attempt.')));
      })));
    }
    drawAttempts();
    function save() {
      var mins = minIn.value !== '' ? clampInt(minIn.value, 0, 600) : minutesOf(tb.timer.elapsed());
      if (!minEdited) minIn.value = String(mins);
      var rec = App.attempts.record('design', d.id, { minutes: mins, score: draft.score || null, model: !!draft.model, cost: !!draft.cost, notes: (notes.value || '').trim().slice(0, 4000) });
      dw.flush();
      saveMsg.textContent = 'Attempt saved, ' + when(rec.at) + '. It is listed under Your attempts with your notes.';
      App.toast('Design attempt saved.', { kind: 'ok' });
      drawAttempts();
    }
    function startAgain() {
      UI.confirm({ title: 'Start this exercise again?', body: 'Your notes, the self-score and the timer on this page are cleared, and the model is hidden again. Saved attempts stay.', confirmLabel: 'Start again' }).then(function (ok) {
        if (!ok) return;
        dw.clear();
        App.refresh();
      });
    }

    var reqs = (d.requirements || []).filter(Boolean);
    var briefEl = h('div', { class: 'prose', html: md(d.brief, 'iv-db') });
    var view = h('div', { class: 'interview iv-design stack-lg stack' },
      UI.pageHead({ eyebrow: 'Interview · Design exercise · ' + minutes + ' minutes', title: d.title || d.id,
        lede: 'Design it on paper first: requirements and assumptions, the architecture, scaling, failure, security and cost. Then compare with the model.', actions: [backButton()] }),
      tb.el,
      UI.section({ title: 'The brief', id: 'iv-brief' }, briefEl),
      reqs.length ? UI.section({ title: 'Requirements', id: 'iv-reqs' }, h('ul', { class: 'prose iv-reqs' }, reqs.map(function (r) { return h('li', { html: inl(r) }); }))) : null,
      UI.section({ title: 'Your design notes', id: 'iv-notes' }, UI.field('Design notes for this exercise', notes, 'Components, data flow, numbers, failure cases, cost drivers. Kept on this device until you start again.')),
      d.model ? UI.section({ title: 'Model architecture', id: 'iv-model-sec' }, h('p', { class: 'small muted' }, 'Look only when your own design is down on paper.'), h('div', { class: 'row' }, modelBtn), model) : null,
      d.cost ? UI.section({ title: 'Cost estimate', id: 'iv-cost-sec' }, h('div', { class: 'row' }, costBtn), cost) : null,
      (d.followups || []).length ? UI.section({ title: 'Follow-up questions', id: 'iv-followups' }, h('p', { class: 'small muted' }, 'Answer each aloud, then open it to compare.'),
        h('div', { class: 'stack-sm stack' }, d.followups.map(function (fu, i) {
          return h('details', { class: 'iv-followup' }, h('summary', null, h('span', { html: inlPlain(fu.q) })), h('div', { class: 'prose iv-followup-a', html: md(fu.a, 'iv-dfu' + (i + 1)) }));
        }))) : null,
      UI.section({ title: 'Save this attempt', id: 'iv-save' }, h('div', { class: 'card stack iv-save' }, scoreSet,
        UI.field('Minutes used', minIn, 'Filled in from the timer; change it if you timed yourself another way.'),
        h('div', { class: 'row' }, UI.button('Save this attempt', { kind: 'primary', icon: 'check', id: 'iv-design-save', onClick: save }), UI.button('Start again', { kind: 'ghost', icon: 'undo', id: 'iv-design-again', onClick: startAgain })), saveMsg)),
      UI.section({ title: 'Your attempts', id: 'iv-attempts' }, attemptsHost));
    ctx.el.appendChild(view);
    App.onThisPage([['iv-brief', 'The brief'], ['iv-reqs', 'Requirements'], ['iv-notes', 'Your design notes'], ['iv-model-sec', 'Model architecture'], ['iv-cost-sec', 'Cost estimate'], ['iv-followups', 'Follow-up questions'], ['iv-save', 'Save this attempt'], ['iv-attempts', 'Your attempts']]
      .filter(function (x) { return document.getElementById(x[0]); }).map(function (x) { return { id: x[0], text: x[1], level: 2 }; }));
    hydrate(briefEl);
    window.addEventListener('pagehide', dw.flush);
    return function () { tb.destroy(); clearInterval(fromTimer); dw.flush(); window.removeEventListener('pagehide', dw.flush); };
  }, { tab: 'more' });

  // ---------------------------------------------------------------- STAR stories (App.notes)
  App.href.star = function (id) { return '#/interview/star' + (id ? '?id=' + encodeURIComponent(id) : ''); };
  function parseStar(text) {
    var out = { Situation: '', Task: '', Action: '', Result: '' };
    var t = String(text || '').replace(/\r\n?/g, '\n');
    if (!t.trim()) return out;
    var re = /^\*\*(Situation|Task|Action|Result):\*\*[ \t]*/gm;
    var marks = [];
    var m;
    while ((m = re.exec(t))) marks.push({ k: m[1], at: m.index, end: m.index + m[0].length });
    if (!marks.length) { out.Situation = t.replace(/^_STAR story[^\n]*\n*/, '').trim(); return out; }
    marks.forEach(function (mk, i) {
      var part = t.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : t.length).replace(/^\n+/, '').replace(/\s+$/, '');
      out[mk.k] = out[mk.k] ? out[mk.k] + '\n\n' + part : part;
    });
    return out;
  }
  function composeStar(b, parts) {
    var body = STAR.filter(function (k) { return parts[k] && parts[k].trim(); }).map(function (k) { return '**' + k + ':** ' + parts[k].trim(); }).join('\n\n');
    if (!body) return '';
    return '_STAR story' + (b.project ? ' · project ' + b.project : '') + ':_ ' + U.stripMd(b.prompt || b.id) + '\n\n' + body;
  }
  function projectLink(code) {
    if (!code) return null;
    var p = find('projects', String(code).toLowerCase()) || find('projects', String(code));
    return p ? h('a', { href: App.href.project(p.id) }, 'Project ' + code + (p.title ? ': ' + p.title : '')) : h('span', null, 'Project ' + code);
  }
  // 'Leadership Principles style (Ownership): "Tell me …"' -> label, principle and question.
  function variantLine(v) {
    var m = /^Leadership Principles style\s*\(([^)]+)\):\s*([\s\S]*)$/.exec(String(v || '').trim());
    return h('p', { class: 'small' }, h('strong', null, 'Leadership Principles variant'), m ? ' (' + m[1] + '): ' : ': ', h('span', { html: inl(m ? m[2] : v) }));
  }
  function wordsIn(s) { var t = String(s || '').trim(); return t ? t.split(/\s+/).length : 0; }

  function starCard(b, i, offs) {
    var parts = parseStar(App.notes.get(b.id));
    var hid = 'iv-star-' + b.id + '-h';
    var status = h('p', { class: 'small muted iv-star-status', id: 'iv-star-' + b.id + '-status', 'aria-live': 'polite' });
    var length = h('p', { class: 'small muted iv-star-length' });
    var fields = {};
    var last = App.notes.get(b.id) || '';
    function drawStatus(msg) {
      var n = STAR.filter(function (k) { return fields[k].value.trim(); }).length;
      var w = STAR.reduce(function (s, k) { return s + wordsIn(fields[k].value); }, 0);
      length.textContent = w ? U.plural(w, 'word') + ', about ' + spoken(w / 140 * 60000) + ' when spoken. Aim for about two minutes.' : '';
      status.textContent = msg || (n ? n + ' of 4 parts written' + (App.notes.at(b.id) ? ' · saved ' + when(App.notes.at(b.id)) : '') + '.' : 'Not started. Each part saves as you type.');
    }
    function save() {
      var p = {};
      STAR.forEach(function (k) { p[k] = fields[k].value; });
      var text = composeStar(b, p);
      if (text === last) return;
      last = text;
      App.notes.set(b.id, text);
      drawStatus(text ? 'Saved.' : 'Story cleared.');
    }
    var saveSoon = U.debounce(save, 600);
    var grid = h('div', { class: 'iv-star-grid' }, STAR.map(function (k) {
      var ta = h('textarea', { class: 'textarea', id: 'iv-star-' + b.id + '-' + k.toLowerCase(), rows: k === 'Action' ? '6' : '3', maxlength: '4000', 'data-part': k });
      ta.value = parts[k];
      ta.addEventListener('input', saveSoon);
      ta.addEventListener('blur', save);
      fields[k] = ta;
      return UI.field(k, ta, STAR_HINT[k], { className: 'iv-star-field' });
    }));
    offs.push(save);
    drawStatus();
    var guideId = 'iv-star-' + b.id + '-guide';
    return h('section', { class: 'card iv-star stack', id: 'iv-star-' + b.id, 'aria-labelledby': hid },
      h('p', { class: 'eyebrow' }, 'Story ' + (i + 1), b.project ? [' · ', projectLink(b.project)] : null),
      h('h2', { class: 'iv-star-prompt', id: hid, html: inl(b.prompt || b.id) }),
      b.variant ? h('div', { class: 'iv-variant' }, variantLine(b.variant)) : null,
      b.guide ? h('details', { class: 'iv-guide', id: guideId }, h('summary', null, 'How to build this story'), h('div', { class: 'prose', html: md(b.guide, 'iv-sg-' + b.id) })) : null,
      h('fieldset', { class: 'iv-star-editor stack-sm stack' }, h('legend', null, 'Your STAR story'), grid, length, status));
  }

  App.route('/interview/star', function (ctx) {
    var stars = list('behavioural');
    var saves = [];
    var mock = list('mocks').filter(function (m) { return /behaviou?ral/.test(m.id); })[0];
    var drafted = stars.filter(function (b) { return starParts(b.id) > 0; }).length;
    var view = h('div', { class: 'interview iv-stars stack-lg stack' },
      UI.pageHead({ eyebrow: 'Interview · Behavioural', title: 'STAR stories',
        lede: stars.length ? U.plural(stars.length, 'prompt') + ' tied to your projects; ' + drafted + ' drafted. Write each story in four parts, then practise telling it aloud in about two minutes.' : '',
        actions: [backButton(), mock ? UI.button('Behavioural mock (' + (mock.minutes || 30) + ' min)', { href: App.href.mock(mock.id), icon: 'timer', size: 'sm' }) : null].filter(Boolean) }));
    if (!stars.length) {
      view.appendChild(UI.emptyState({ title: 'The STAR prompts are not in this build yet', body: 'They appear here as soon as their content is added.', actions: [{ label: 'Interview preparation', href: '#/interview', primary: true }] }));
      ctx.el.appendChild(view);
      return null;
    }
    view.appendChild(h('p', { class: 'small muted' }, 'Stories are saved as notes on this device (one note per prompt), so they also appear in ', h('a', { href: '#/notes' }, 'Notes'), ' and in its Markdown export. Say plainly that the projects are portfolio work, not production at an employer.'));
    stars.forEach(function (b, i) { view.appendChild(starCard(b, i, saves)); });
    ctx.el.appendChild(view);
    App.onThisPage(stars.map(function (b, i) { return { id: 'iv-star-' + b.id + '-h', text: 'Story ' + (i + 1), level: 2 }; }));
    hydrate(view);
    var want = ctx.query && ctx.query.id ? String(ctx.query.id) : '';
    if (want) scrollLater(ctx, function () { var el = document.getElementById('iv-star-' + want); return el ? { el: el, focus: document.getElementById('iv-star-' + want + '-h') } : null; });
    function flush() { saves.forEach(function (fn) { fn(); }); }
    window.addEventListener('pagehide', flush);
    return function () { flush(); window.removeEventListener('pagehide', flush); };
  }, { tab: 'more', title: 'STAR stories' });

  App.iv = { parseStar: parseStar, composeStar: composeStar, countdown: countdown, version: 1 };
})();

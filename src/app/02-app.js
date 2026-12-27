/* The App namespace: events, the progress store, course lookups and the progress APIs that every
   view uses (documented in docs/APP-API.md). Views read App.state and change it only through
   App.update(fn) or the helpers below, so saving, events and the daily log stay consistent. */
var App = (function () {
  'use strict';
  var App = { version: '1.0.0' };
  var listeners = {};
  var store = null;
  var pendingProgress = false; // an unsaved change other than the route or scroll position

  // ---------------------------------------------------------------- events
  // App.on(name, fn) returns an "off" function. Events: change, route, revision, settings,
  // lesson, session, cards, quiz, store:* (blocked, quota, unreadable, conflict, replaced, saved, status).
  App.on = function (name, fn) {
    (listeners[name] = listeners[name] || []).push(fn);
    return function () { App.off(name, fn); };
  };
  App.off = function (name, fn) {
    var l = listeners[name];
    if (!l) return;
    var i = l.indexOf(fn);
    if (i >= 0) l.splice(i, 1);
  };
  App.emit = function (name, detail) {
    (listeners[name] || []).slice().forEach(function (fn) {
      try { fn(detail); } catch (e) { if (window.console) console.error('App event "' + name + '" handler failed', e); }
    });
  };

  // ---------------------------------------------------------------- time
  App.today = function () { return U.ymd(new Date()); };

  // ---------------------------------------------------------------- store
  function course() { return typeof COURSE !== 'undefined' && COURSE ? COURSE : { meta: {}, modules: [], phases: [], facts: { prices: {}, versions: {}, values: {}, sources: [] } }; }
  App.storageKey = function () { return (course().meta && course().meta.storageKey) || 'aws-cloud-course:v1'; };

  App.initStore = function (opts) {
    opts = opts || {};
    var meta = course().meta || {};
    store = StoreCore.create({
      key: App.storageKey(),
      storage: opts.storage || function () { return window.localStorage; },
      session: opts.session || function () { return window.sessionStorage; },
      today: App.today,
      now: U.nowIso,
      defaults: { name: (meta.learner && meta.learner.name) || 'Purvam', pace: meta.defaultPace || 'standard' },
      onEvent: function (type, detail) { if (type === 'saved' || type === 'replaced') pendingProgress = false; App.emit('store:' + type, detail); }
    });
    store.load();
    return store;
  };
  App.store = function () { return store; };
  Object.defineProperty(App, 'state', { enumerable: true, get: function () { return store ? store.get() : null; } });

  // Mutates the state, schedules a debounced save (about 300 ms) and emits 'change'.
  App.update = function (fn, reason) {
    if (!store) throw new Error('App.update before App.boot');
    var r = store.update(fn);
    if (reason !== 'ui') pendingProgress = true;
    App.emit('change', { reason: reason || 'update' });
    return r;
  };
  App.save = function () { return store ? store.save() : false; };
  // True while a change to the learner's progress (not just the route or scroll position) is waiting to be saved.
  App.hasUnsavedProgress = function () { return !!store && store.dirty() && pendingProgress; };

  // Counts one study action on a day (keeps a streak alive on days with reviews but no session).
  function act(s, date) {
    var d = date || App.today();
    var e = s.log[d] || (s.log[d] = {});
    e.act = (e.act || 0) + 1;
  }

  // ---------------------------------------------------------------- course lookups
  var idx = null;
  function sig() {
    var C = course();
    var n = 0;
    (C.modules || []).forEach(function (m) { n += (m.lessons || []).length * 7 + (m.quiz || []).length; });
    return (C.modules || []).length + ':' + n + ':' + (C.glossary || []).length + ':' + (C.saa || []).length;
  }
  function index() {
    var s = sig();
    if (idx && idx.sig === s) return idx;
    var C = course();
    var out = { sig: s, modules: {}, lessons: {}, lessonList: [], items: {}, questions: {}, terms: null, phases: {} };
    (C.phases || []).forEach(function (p) { out.phases[p.num] = p; });
    (C.modules || []).forEach(function (m) {
      out.modules[m.id] = m;
      (m.lessons || []).forEach(function (l, i) {
        if (!l || !l.id) return;
        out.lessons[l.id] = { lesson: l, module: m, index: i };
        out.lessonList.push({ lesson: l, module: m });
        out.items[l.id] = { kind: 'lesson', obj: l, module: m };
        (l.quick || []).forEach(function (q) { if (q && q.id) out.questions[q.id] = { q: q, module: m, lesson: l, source: 'quick' }; });
      });
      ['lab', 'review', 'checkpoint'].forEach(function (k) { if (m[k] && m[k].id) out.items[m[k].id] = { kind: k, obj: m[k], module: m }; });
      (m.quiz || []).forEach(function (q) { if (q && q.id) out.questions[q.id] = { q: q, module: m, source: 'quiz' }; });
      ((m.checkpoint && m.checkpoint.test) || []).forEach(function (q) { if (q && q.id) out.questions[q.id] = { q: q, module: m, source: 'checkpoint' }; });
    });
    (C.saa || []).forEach(function (q) { if (q && q.id) out.questions[q.id] = { q: q, module: null, source: 'saa' }; });
    idx = out;
    return out;
  }
  function termIndex() {
    var i = index();
    if (i.terms) return i.terms;
    var t = {};
    (course().glossary || []).forEach(function (g) {
      if (!g || !g.term) return;
      var k = String(g.term).toLowerCase();
      if (!t[k]) t[k] = g;
      (g.aka || []).forEach(function (a) { var ak = String(a).toLowerCase(); if (!t[ak]) t[ak] = g; });
    });
    i.terms = t;
    return t;
  }
  function moduleNum(m) { return m && (m.num || parseInt(String(m.id).slice(1), 10)) || 0; }

  App.course = {
    data: course,
    modules: function () { return (course().modules || []).filter(function (m) { return m && m.id && (!m._stub || (m.lessons || []).length); }); },
    module: function (id) { return index().modules[id] || null; },
    moduleTitle: function (m) { if (typeof m === 'string') m = index().modules[m]; return m ? (m.title || 'Module ' + moduleNum(m)) : ''; },
    moduleNum: moduleNum,
    phases: function () { return (course().phases || []).slice().sort(function (a, b) { return a.num - b.num; }); },
    phase: function (num) { return index().phases[num] || null; },
    phaseOf: function (m) { if (typeof m === 'string') m = index().modules[m]; if (!m) return null; return index().phases[m.phase] || null; },
    lesson: function (id) { var r = index().lessons[id]; return r ? r.lesson : null; },
    lessonModule: function (id) { var r = index().lessons[id]; return r ? r.module : null; },
    lessons: function (moduleId) {
      return index().lessonList.filter(function (x) { return !moduleId || x.module.id === moduleId; }).map(function (x) { return x.lesson; });
    },
    item: function (id) { return index().items[id] || null; },
    question: function (id) { return index().questions[id] || null; },
    term: function (name) { return termIndex()[String(name || '').toLowerCase()] || null; },
    // The lesson's recall cards with their app ids (<lesson id>-c<n>, n from 1, in content order).
    cardsOf: function (lessonId) {
      var l = App.course.lesson(lessonId);
      var list = (l && l.recall && l.recall.cards) || [];
      return list.map(function (c, i) { return { id: lessonId + '-c' + (i + 1), front: c.front, back: c.back, lesson: lessonId }; });
    }
  };

  // ---------------------------------------------------------------- routes to content (one place)
  // Round 2 may override any of these if its routes differ; search, the sidebar and sessions follow.
  function lessonParts(id) { var m = /^(m\d+)-l(\d+)$/.exec(id || ''); return m ? { module: m[1], n: m[2] } : null; }
  function q(name, v) { return v ? '?' + name + '=' + encodeURIComponent(v) : ''; }
  App.href = {
    today: function () { return '#/today'; },
    session: function (sid) { return '#/session/' + sid; },
    module: function (mid) { return '#/learn/' + mid; },
    lesson: function (lid, part) { var p = lessonParts(lid); return p ? '#/learn/' + p.module + '/l' + p.n + q('part', part) : '#/learn'; },
    lab: function (mid, part) { return '#/learn/' + mid + '/lab' + q('part', part); },
    quiz: function (mid, mode) { return '#/learn/' + mid + '/quiz' + q('mode', mode); },
    review: function (mid) { return '#/learn/' + mid + '/review'; },
    checkpoint: function (mid, part) { return '#/learn/' + mid + '/checkpoint' + q('part', part); },
    flashcards: function () { return '#/practice/flashcards'; },
    retry: function () { return '#/practice/flashcards'; },
    term: function (name) { return '#/reference/glossary' + q('term', name); },
    command: function (cmd) { return '#/reference/commands' + q('q', cmd); },
    cheatsheet: function (id) { return '#/reference/cheatsheet/' + id; },
    page: function (id) { return '#/reference/page/' + id; },
    interview: function (id) { return '#/interview' + q('q', id); },
    saa: function (id) { return '#/practice/saa' + q('q', id); },
    exam: function (id) { return '#/practice/exam/' + id; },
    mock: function (id) { return '#/interview/mock/' + id; },
    drill: function (id) { return '#/interview/drill/' + id; },
    design: function (id) { return '#/interview/design/' + id; },
    glossary: function () { return '#/reference/glossary'; },
    project: function (id) { return '#/projects/' + id; },
    // Any content id: lesson, lab, review, checkpoint, module, or a question id.
    item: function (id) {
      if (!id) return '#/learn';
      if (/^m\d+$/.test(id)) return App.href.module(id);
      if (lessonParts(id)) return App.href.lesson(id);
      var m = /^(m\d+)-(lab|review|checkpoint)$/.exec(id);
      if (m) return App.href[m[2]](m[1]);
      var qq = App.course.question(id);
      if (qq) {
        if (qq.source === 'quick' && qq.lesson) return App.href.lesson(qq.lesson.id, 'quick');
        if (qq.source === 'quiz') return App.href.quiz(qq.module.id);
        if (qq.source === 'checkpoint') return App.href.checkpoint(qq.module.id);
        if (qq.source === 'saa') return App.href.saa(id);
      }
      return '#/learn';
    }
  };

  // ---------------------------------------------------------------- Markdown context (contract section 14)
  var mdCtx = null;
  App.mdContext = function () {
    if (mdCtx) return mdCtx;
    mdCtx = {
      price: function (id) { var p = course().facts && course().facts.prices; return (p && p[id]) || null; },
      cost: function (expr) { return Tokens.evalCost(expr, (course().facts && course().facts.prices) || {}); },
      fact: function (key) { return Tokens.getFact(course().facts || {}, key); },
      lesson: function (id) {
        var l = App.course.lesson(id);
        if (!l) return null;
        var h = App.href.lesson(id);
        return { id: id, num: l.num, title: l.title, hash: h, href: h };
      },
      term: function (name) { return App.course.term(name); },
      link: function (hash) { return hash; }
    };
    return mdCtx;
  };
  // Renders md with the app context; falls back to escaped text when the renderer is not loaded.
  App.md = function (md, opts) {
    if (typeof MD !== 'undefined' && MD && MD.render) { try { return MD.render(md, App.mdContext(), opts); } catch (e) { if (window.console) console.error(e); } }
    return '<div class="md"><p>' + U.esc(U.stripMd(md)) + '</p></div>';
  };
  App.mdInline = function (md) {
    if (typeof MD !== 'undefined' && MD && MD.inline) { try { return MD.inline(md, App.mdContext()); } catch (e) { if (window.console) console.error(e); } }
    return U.esc(U.stripMd(md));
  };

  // ---------------------------------------------------------------- lessons
  App.lessons = {
    isDone: function (id) { var s = App.state; return !!(s && s.lessons[id] && s.lessons[id].done); },
    isTested: function (id) { var s = App.state; return !!(s && s.lessons[id] && s.lessons[id].tested); },
    doneAt: function (id) { var s = App.state; return s && s.lessons[id] ? s.lessons[id].at : null; },
    // Marks a lesson complete (today) and adds its recall cards to the review deck.
    complete: function (id, opts) {
      opts = opts || {};
      var was = App.lessons.isDone(id) && !App.lessons.isTested(id);
      App.update(function (s) {
        var at = (s.lessons[id] && !s.lessons[id].tested && s.lessons[id].at) || opts.at || App.today();
        s.lessons[id] = { done: true, at: at };
        if (!was) act(s);
      }, 'lesson');
      if (opts.cards !== false) App.cards.ensure(App.course.cardsOf(id).map(function (c) { return c.id; }));
      if (!was) App.emit('lesson', { id: id, done: true });
      return true;
    },
    uncomplete: function (id) {
      if (!App.lessons.isDone(id)) return false;
      App.update(function (s) { delete s.lessons[id]; }, 'lesson');
      App.emit('lesson', { id: id, done: false });
      return true;
    },
    // { done, total } for one module or the whole course (tested-out lessons count as done).
    count: function (moduleId) {
      var ls = App.course.lessons(moduleId);
      return { done: ls.filter(function (l) { return App.lessons.isDone(l.id); }).length, total: ls.length };
    }
  };

  // ---------------------------------------------------------------- quizzes
  // Quiz ids: 'm03-quiz', 'm03-l2-quick', 'm03-review', 'm05-checkpoint', 'weekly-<date>', 'placement-m03',
  // 'exam1' … ; question ids as in the content (m03-q01, m03-l2-q1, m05-cp-q01, saa1-001).
  App.quiz = {
    // attempt: { answers: { qid: value }, results: { qid: true|false }, score, max, ms, kind?, retry? }
    record: function (quizId, attempt) {
      attempt = attempt || {};
      var rec = { at: U.nowIso() };
      ['score', 'max', 'ms'].forEach(function (k) { if (typeof attempt[k] === 'number') rec[k] = attempt[k]; });
      if (attempt.answers) rec.answers = JSON.parse(JSON.stringify(attempt.answers));
      if (attempt.results) rec.results = JSON.parse(JSON.stringify(attempt.results));
      ['kind', 'retry', 'mode'].forEach(function (k) { if (attempt[k] !== undefined) rec[k] = attempt[k]; });
      if (rec.results && typeof rec.score !== 'number') {
        var ks = Object.keys(rec.results);
        rec.max = ks.length;
        rec.score = ks.filter(function (k) { return rec.results[k] === true; }).length;
      }
      App.update(function (s) {
        var list = s.quiz[quizId] || (s.quiz[quizId] = []);
        list.push(rec);
        while (list.length > StoreCore.KEEP) list.shift();
        if (rec.results) {
          var miss = (s.misses[quizId] || []).slice();
          Object.keys(rec.results).forEach(function (qid) {
            var i = miss.indexOf(qid);
            if (rec.results[qid] === true && i >= 0) miss.splice(i, 1);
            if (rec.results[qid] === false && i < 0) miss.push(qid);
          });
          if (miss.length) s.misses[quizId] = miss; else delete s.misses[quizId];
        }
        act(s);
      }, 'quiz');
      App.emit('quiz', { id: quizId, attempt: rec });
      return rec;
    },
    attempts: function (quizId) { var s = App.state; return (s && s.quiz[quizId] || []).slice(); },
    last: function (quizId) { var l = App.quiz.attempts(quizId); return l.length ? l[l.length - 1] : null; },
    best: function (quizId) {
      return App.quiz.attempts(quizId).reduce(function (b, a) { return a.max && (!b || a.score / a.max > b.score / b.max) ? a : b; }, null);
    },
    // misses('m03-quiz') -> ['m03-q04', …]; misses() -> [{ quiz, q }] across every quiz.
    misses: function (quizId) {
      var s = App.state;
      if (!s) return [];
      if (quizId) return (s.misses[quizId] || []).slice();
      var out = [];
      Object.keys(s.misses).forEach(function (k) { s.misses[k].forEach(function (qid) { out.push({ quiz: k, q: qid }); }); });
      return out;
    },
    clearMiss: function (quizId, qid) {
      App.update(function (s) {
        var l = s.misses[quizId];
        if (!l) return;
        var i = l.indexOf(qid);
        if (i >= 0) l.splice(i, 1);
        if (!l.length) delete s.misses[quizId];
      }, 'quiz');
    },
    // Latest result per question across all saved attempts: { qid: true|false }.
    latestResults: function () {
      var s = App.state;
      var out = {};
      var when = {};
      if (!s) return out;
      Object.keys(s.quiz).forEach(function (k) {
        s.quiz[k].forEach(function (a) {
          Object.keys(a.results || {}).forEach(function (qid) {
            if (!when[qid] || a.at >= when[qid]) { when[qid] = a.at; out[qid] = a.results[qid]; }
          });
        });
      });
      return out;
    },
    // Accuracy of the latest answer to each question of a module (or of all modules): { correct, total, pct }.
    accuracy: function (moduleId) {
      var r = App.quiz.latestResults();
      var c = 0;
      var t = 0;
      Object.keys(r).forEach(function (qid) {
        var m = /^(m\d+)-/.exec(qid);
        if (!m || (moduleId && m[1] !== moduleId)) return;
        t += 1;
        if (r[qid]) c += 1;
      });
      return { correct: c, total: t, pct: t ? c / t : null };
    }
  };

  // ---------------------------------------------------------------- flashcards (SM-2-lite, src/lib/srs.js)
  App.cards = {
    // Adds new cards (due today) for ids that are not in the deck yet; returns how many were added.
    ensure: function (ids) {
      var s = App.state;
      var add = (ids || []).filter(function (id) { return id && !s.cards[id]; });
      if (!add.length) return 0;
      App.update(function (st) { add.forEach(function (id) { st.cards[id] = Srs.newCard(App.today()); }); }, 'cards');
      App.emit('cards', { added: add });
      return add.length;
    },
    get: function (id) { var s = App.state; return s && s.cards[id] ? Object.assign({}, s.cards[id]) : null; },
    has: function (id) { var s = App.state; return !!(s && s.cards[id]); },
    // Front and back of a card: a lesson recall card (<lesson>-c<n>) or a card the learner made.
    content: function (id) {
      var s = App.state;
      if (s && s.custom[id]) return { id: id, front: s.custom[id].front, back: s.custom[id].back, src: s.custom[id].src || null, custom: true };
      var m = /^(.*)-c(\d+)$/.exec(id || '');
      if (!m) return null;
      var c = App.course.cardsOf(m[1])[+m[2] - 1];
      return c ? { id: id, front: c.front, back: c.back, lesson: m[1], custom: false } : null;
    },
    // Ids due on `date` (default today), most overdue first; cards whose content is missing are left out.
    due: function (date) {
      var s = App.state;
      if (!s) return [];
      return Srs.dueIds(s.cards, date || App.today()).filter(function (id) { return !!App.cards.content(id); });
    },
    // rating: 'again' | 'hard' | 'good' | 'easy' (or 0-3). Returns the new schedule state.
    rate: function (id, rating) {
      var next = null;
      App.update(function (s) {
        next = Srs.rate(s.cards[id] || Srs.newCard(App.today()), rating, App.today());
        s.cards[id] = next;
        act(s);
      }, 'cards');
      App.emit('cards', { rated: id, card: next });
      return Object.assign({}, next);
    },
    intervals: function (id) { var c = App.cards.get(id); return Srs.intervals(c || Srs.newCard(App.today())); },
    // Makes a card from anything (for example a wrong quiz answer): returns its id.
    addCustom: function (card) {
      var id = U.uid('u');
      App.update(function (s) {
        s.custom[id] = { front: String(card.front || '').slice(0, 2000), back: String(card.back || '').slice(0, 4000), at: App.today() };
        if (card.src) s.custom[id].src = String(card.src).slice(0, 200);
        s.cards[id] = Srs.newCard(App.today());
      }, 'cards');
      App.emit('cards', { added: [id] });
      return id;
    },
    removeCustom: function (id) {
      App.update(function (s) { delete s.custom[id]; delete s.cards[id]; }, 'cards');
      App.emit('cards', { removed: id });
    },
    stats: function () {
      var s = App.state;
      var r = Srs.retention(s ? s.cards : {});
      return { total: s ? Object.keys(s.cards).length : 0, due: App.cards.due().length, retention: r.rate, reviews: r.reviews };
    }
  };

  // ---------------------------------------------------------------- checklists
  // Keys: 'lab:m03-lab', 'project:p1:acceptance', 'project:p1:m1', 'practical:m05-checkpoint' (any string works).
  App.checks = {
    get: function (key, index) { var s = App.state; return !!(s && s.checks[key] && s.checks[key].indexOf(index) >= 0); },
    set: function (key, index, value) {
      App.update(function (s) {
        var l = (s.checks[key] || []).filter(function (i) { return i !== index; });
        if (value) { l.push(index); l.sort(function (a, b) { return a - b; }); act(s); }
        if (l.length) s.checks[key] = l; else delete s.checks[key];
      }, 'checks');
      return !!value;
    },
    list: function (key) { var s = App.state; return (s && s.checks[key] || []).slice(); },
    count: function (key) { return App.checks.list(key).length; },
    clear: function (key) { App.update(function (s) { delete s.checks[key]; }, 'checks'); }
  };

  // ---------------------------------------------------------------- notes
  App.notes = {
    get: function (lessonId) { var s = App.state; return s && s.notes[lessonId] ? s.notes[lessonId].text : ''; },
    at: function (lessonId) { var s = App.state; return s && s.notes[lessonId] ? s.notes[lessonId].at : null; },
    set: function (lessonId, text) {
      text = String(text == null ? '' : text);
      App.update(function (s) {
        if (!text.trim()) delete s.notes[lessonId];
        else s.notes[lessonId] = { text: text.slice(0, 20000), at: U.nowIso() };
      }, 'notes');
    },
    // [{ id, text, at }] newest first
    all: function () {
      var s = App.state;
      if (!s) return [];
      return Object.keys(s.notes).map(function (id) { return { id: id, text: s.notes[id].text, at: s.notes[id].at }; })
        .sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
    }
  };

  // ---------------------------------------------------------------- daily log
  App.log = {
    day: function (date) { var s = App.state; return (s && s.log[date || App.today()]) || {}; },
    minutes: function (date) { return App.log.day(date).min || 0; },
    total: function () { var s = App.state; return s ? Object.keys(s.log).reduce(function (n, d) { return n + (s.log[d].min || 0); }, 0) : 0; },
    // Adds minutes to today (or opts.date) and, with opts.session, to that session.
    addMinutes: function (n, opts) {
      opts = opts || {};
      n = Math.round(+n || 0);
      if (n <= 0) return 0;
      var d = opts.date || App.today();
      App.update(function (s) {
        var e = s.log[d] || (s.log[d] = {});
        e.min = (e.min || 0) + n;
        if (opts.session) {
          var r = s.sessions[opts.session] || (s.sessions[opts.session] = {});
          r.minutes = (r.minutes || 0) + n;
          if (!r.status) { r.status = 'partial'; r.at = d; }
          var ss = e.sessions || (e.sessions = []);
          if (ss.indexOf(opts.session) < 0) ss.push(opts.session);
        }
      }, 'log');
      App.emit('log', { date: d, minutes: n, session: opts.session || null });
      return n;
    },
    note: function (date) { return App.log.day(date).note || ''; },
    setNote: function (text, date) {
      var d = date || App.today();
      App.update(function (s) {
        var e = s.log[d] || (s.log[d] = {});
        var t = String(text || '').slice(0, 400);
        if (t.trim()) e.note = t; else delete e.note;
        if (!Object.keys(e).length) delete s.log[d];
      }, 'log');
    },
    isRest: function (date) { return !!App.log.day(date).rest; },
    setRest: function (dates, on) {
      App.update(function (s) {
        [].concat(dates || []).forEach(function (d) {
          var e = s.log[d] || (s.log[d] = {});
          if (on === false) delete e.rest; else e.rest = true;
          if (!Object.keys(e).length) delete s.log[d];
        });
      }, 'log');
    }
  };

  // ---------------------------------------------------------------- other attempts
  // kind: 'interview' | 'mock' | 'drill' | 'design' | 'behavioural' | 'saa' | 'exam' (any short string);
  // attempt: any small JSON object; 'at' (ISO) is added. The last 5 per id are kept.
  App.attempts = {
    record: function (kind, id, attempt) {
      var rec = Object.assign({}, attempt || {}, { at: U.nowIso() });
      App.update(function (s) {
        var k = s.attempts[kind] || (s.attempts[kind] = {});
        var l = k[id] || (k[id] = []);
        l.push(JSON.parse(JSON.stringify(rec)));
        while (l.length > StoreCore.KEEP) l.shift();
        act(s);
      }, 'attempts');
      App.emit('attempt', { kind: kind, id: id, attempt: rec });
      return rec;
    },
    list: function (kind, id) { var s = App.state; return ((s && s.attempts[kind] && s.attempts[kind][id]) || []).slice(); },
    last: function (kind, id) { var l = App.attempts.list(kind, id); return l.length ? l[l.length - 1] : null; },
    all: function (kind) { var s = App.state; return JSON.parse(JSON.stringify((s && s.attempts[kind]) || {})); }
  };

  // SAA practice: per-question results ({ ok, ms, kw: [hits, total] }) and full exams.
  var SAA_WEIGHTS = { 1: 30, 2: 26, 3: 24, 4: 20 };
  var SAA_DOMAINS = { 1: 'Design Secure Architectures', 2: 'Design Resilient Architectures', 3: 'Design High-Performing Architectures', 4: 'Design Cost-Optimized Architectures' };
  App.saa = {
    WEIGHTS: SAA_WEIGHTS,
    DOMAINS: SAA_DOMAINS,
    record: function (qid, result) { return App.attempts.record('saa', qid, { ok: !!(result && result.ok), ms: result && result.ms, kw: result && result.kw }); },
    // attempt: { score, max, ms, answers?, byDomain?: { 1: { ok, n } } }
    exam: function (examId, attempt) { return App.attempts.record('exam', examId, attempt); },
    stats: function () {
      var byDomain = {};
      Object.keys(SAA_WEIGHTS).forEach(function (d) { byDomain[d] = { domain: +d, title: SAA_DOMAINS[d], weight: SAA_WEIGHTS[d], n: 0, ok: 0, pct: null }; });
      var all = App.attempts.all('saa');
      Object.keys(all).forEach(function (qid) {
        var q = App.course.question(qid);
        var d = q && q.q && q.q.domain;
        var last = all[qid][all[qid].length - 1];
        if (!byDomain[d] || !last) return;
        byDomain[d].n += 1;
        if (last.ok) byDomain[d].ok += 1;
      });
      Object.keys(byDomain).forEach(function (d) { var x = byDomain[d]; x.pct = x.n ? x.ok / x.n : null; });
      var exams = {};
      var ex = App.attempts.all('exam');
      ['exam1', 'exam2'].forEach(function (id) {
        var l = ex[id] || [];
        var full = l.filter(function (a) { return a.max && !a.partial; });   // a partial exam never counts towards readiness
        var best = full.reduce(function (b, a) { return Math.max(b, a.score / a.max); }, -1);
        var bestAny = l.reduce(function (b, a) { return a.max ? Math.max(b, a.score / a.max) : b; }, -1);
        exams[id] = { attempts: l.length, best: best >= 0 ? best : null, last: full.length ? full[full.length - 1].score / full[full.length - 1].max : null,
          bestAny: bestAny >= 0 ? bestAny : null, partialOnly: l.length > 0 && !full.length };
      });
      return { byDomain: byDomain, exams: exams, ready: exams.exam1.best >= 0.8 && exams.exam2.best >= 0.8 };
    }
  };

  // ---------------------------------------------------------------- free-form extension space
  // App.ext('saa-trainer') -> object (live); write with App.update(function (s) { s.ext['saa-trainer'] = … }).
  App.ext = function (ns) { var s = App.state; return s && s.ext[ns] ? JSON.parse(JSON.stringify(s.ext[ns])) : null; };
  App.setExt = function (ns, value) { App.update(function (s) { if (value == null) delete s.ext[ns]; else s.ext[ns] = JSON.parse(JSON.stringify(value)); }, 'ext'); };

  // ---------------------------------------------------------------- settings and revision mode
  App.settings = function () { return App.state ? App.state.settings : StoreCore.defaults().settings; };
  App.setSetting = function (key, value) {
    App.update(function (s) { s.settings[key] = value; }, 'settings');
    App.emit('settings', { key: key, value: value });
  };
  App.revisionMode = function () { return !!(App.state && App.state.settings.revision); };
  App.setRevisionMode = function (on) {
    App.setSetting('revision', !!on);
    App.emit('revision', { on: !!on });
  };

  // ---------------------------------------------------------------- placement ("I already know this: test me")
  // Round 2's quiz engine registers a starter: App.placement.register(function (moduleId) { … }).
  // When the test ends it calls App.placement.result(moduleId, { score, max }).
  var placementStarter = null;
  App.placement = {
    PASS: 0.8,
    register: function (fn) { placementStarter = typeof fn === 'function' ? fn : null; },
    available: function () { return !!placementStarter; },
    start: function (moduleId) {
      if (placementStarter) return placementStarter(moduleId);
      if (typeof UI !== 'undefined' && UI.dialog) {
        UI.dialog({
          title: 'Placement check',
          body: U.h('div', { class: 'stack' },
            U.h('p', null, 'The placement check is a test built from the module quiz, so it needs the quiz engine, which is not part of this build yet.'),
            U.h('p', null, 'You can still skip ahead: open any lesson and mark it complete, or start the module from its first session. Nothing is locked.')),
          actions: [{ label: 'Close', primary: true }]
        });
      }
      return null;
    },
    get: function (moduleId) { var s = App.state; return (s && s.profile.placement[moduleId]) || null; },
    // ≥ 80% marks every lesson of the module as tested out (its lesson sessions become "skipped" in the
    // plan; the lab, review and checkpoint stay). Returns the stored result.
    result: function (moduleId, r) {
      var max = +(r && r.max) || 0;
      var score = +(r && r.score) || 0;
      var pct = max ? score / max : 0;
      var passed = max > 0 && pct >= App.placement.PASS;
      var rec = { score: score, max: max, pct: Math.round(pct * 1000) / 1000, at: App.today(), passed: passed };
      App.update(function (s) {
        s.profile.placement[moduleId] = rec;
        if (passed) {
          App.course.lessons(moduleId).forEach(function (l) {
            if (!s.lessons[l.id]) s.lessons[l.id] = { done: true, at: App.today(), tested: true };
          });
        }
        act(s);
      }, 'placement');
      App.emit('placement', { module: moduleId, result: rec });
      return rec;
    }
  };

  return App;
})();

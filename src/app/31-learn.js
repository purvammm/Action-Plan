/* Round 2: the Learn views and the helpers every learning view shares (App.lv).
   Routes: #/learn (modules by phase with per-module progress), #/learn/mNN (intro, objectives, lessons, lab, quiz,
   review, checkpoint, summary, cheat sheet, references, placement check), #/learn/mNN/lK (the lesson in the
   12-part anatomy of BUILD-PROMPT B4; ?part=try|quick|notes|<section id> scrolls to that part).
   Revision mode (the ⚡ toggle) re-renders a lesson with only the interview answer, traps (mistakes and
   "Watch out" callouts), key tables, the quick recall and the references.
   App.lv: blocks(blocks, opts) / example(ex, opts) -> HTML through the renderers with safe fallbacks,
   hydrate(el), ext(url, text), refs(list), notFound(ctx, title, text), scrollToPart(ctx, id), lessonLink(id),
   labelBadge(label), examBadges(tasks), moduleOrNull(id), part(id, title, children, o) (a section with an h2),
   toc(parts), revisionNote(), timeInput helpers. */
(function () {
  'use strict';
  var h = U.h;

  // ---------------------------------------------------------------- shared helpers (App.lv)
  function hasBlocks() { return typeof Blocks !== 'undefined' && Blocks && typeof Blocks.render === 'function'; }
  function fallbackBlocks(blocks) {
    var list = Array.isArray(blocks) ? blocks : [blocks];
    return list.map(function (b) {
      if (b == null) return '';
      if (typeof b === 'string') return App.md(b);
      if (b.md) return App.md(b.md);
      if (b.type === 'table') return '<p>' + U.esc((b.head || []).join(' | ')) + '</p>';
      if (b.code) return '<pre><code>' + U.esc(b.code) + '</code></pre>';
      return '';
    }).join('');
  }
  function blocks(b, opts) {
    if (b == null || b === '') return '';
    if (hasBlocks()) { try { return Blocks.render(b, App.mdContext(), opts); } catch (e) { if (window.console) console.error(e); } }
    return fallbackBlocks(b);
  }
  function example(ex, opts) {
    if (!ex) return '';
    if (hasBlocks() && Blocks.renderExample) { try { return Blocks.renderExample(ex, App.mdContext(), opts); } catch (e) { if (window.console) console.error(e); } }
    return (ex.title ? '<h3>' + U.esc(ex.title) + '</h3>' : '') + (ex.intro ? App.md(ex.intro) : '') + (ex.tabs || []).map(function (t) { return '<pre><code>' + U.esc(t.code || '') + '</code></pre>'; }).join('') + (ex.after ? App.md(ex.after) : '');
  }
  function code(c, opts) {
    if (!c) return '';
    if (hasBlocks() && Blocks.renderCode) { try { return Blocks.renderCode(c, App.mdContext(), opts); } catch (e) { if (window.console) console.error(e); } }
    return '<pre><code>' + U.esc(c.code || '') + '</code></pre>';
  }
  function hydrate(el) {
    if (typeof Blocks !== 'undefined' && Blocks && Blocks.hydrate) { try { Blocks.hydrate(el); } catch (e) { if (window.console) console.error(e); } }
  }
  function ext(url, text) {
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text || url, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'));
  }
  function refs(list) {
    return h('ul', { class: 'ref-list' }, (list || []).filter(function (r) { return r && r.url; }).map(function (r) {
      var host = '';
      try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
      return h('li', null, ext(r.url, r.title || r.url), host ? h('span', { class: 'tiny muted' }, ' · ' + host) : null);
    }));
  }
  function notFound(ctx, title, text, links) {
    ctx.el.appendChild(h('div', { class: 'stack' }, UI.pageHead({ eyebrow: 'Learn', title: title, lede: text }),
      h('div', { class: 'row' }, (links || [{ label: 'All modules', href: '#/learn', primary: true }, { label: 'Today', href: '#/today' }]).map(function (l) {
        return UI.button(l.label, { href: l.href, kind: l.primary ? 'primary' : null });
      }))));
  }
  // Scrolls to a part of the page after the router has set the scroll position (links with ?part=).
  function scrollToPart(ctx, id) {
    if (!id || ctx.why === 'back' || ctx.why === 'refresh') return;
    if (ctx.why === 'initial' && App.state && App.state.ui.scroll && App.state.ui.scroll[ctx.hash]) return;
    setTimeout(function () {
      var t = document.getElementById(id);
      if (!t) return;
      t.scrollIntoView({ block: 'start' });
      var head = /^H[1-4]$/.test(t.tagName) ? t : t.querySelector('h2, h3');
      if (head) {
        if (!head.hasAttribute('tabindex')) head.setAttribute('tabindex', '-1');
        try { head.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
    }, 30);
  }
  function lessonLink(id) {
    var x = App.mdContext().lesson(id);
    if (!x) return h('span', null, id);
    return h('a', { href: x.href }, (x.num ? x.num + ' ' : '') + x.title);
  }
  var LABEL_KIND = { 'Core': 'accent', 'High priority': 'warn', 'Good to know': 'muted' };
  function labelBadge(label) { return label ? UI.badge(label, LABEL_KIND[label] || 'muted') : null; }
  function saaTask(id) {
    var list = (App.course.data().saaTasks || []);
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
    return null;
  }
  function examBadges(tasks) {
    return (tasks || []).map(function (t) {
      var task = saaTask(t);
      return h('a', { class: 'badge badge-info exam-tag', href: '#/reference/saa-map?task=' + encodeURIComponent(t), title: task ? task.title : 'SAA-C03 task statement ' + t }, 'SAA ' + t);
    });
  }
  function moduleOrNull(id) {
    var m = App.course.module(id);
    return m && !(m._stub && !(m.lessons || []).length) ? m : null;
  }
  // A lesson part: <section id> with an h2; o: { className, level, meta }
  function part(id, title, children, o) {
    o = o || {};
    return h('section', { class: 'lesson-part' + (o.className ? ' ' + o.className : ''), id: id, 'aria-labelledby': id + '-h' },
      h('h' + (o.level || 2), { id: id + '-h', class: 'part-title' }, title, o.meta ? h('span', { class: 'part-meta small muted' }, ' ', o.meta) : null), children);
  }
  function revisionNote() {
    return h('div', { class: 'card card-tint revision-note row row-between', role: 'note' },
      h('p', { class: 'small' }, UI.icon('bolt'), ' Revision mode: long explanations are hidden; you see the interview answers, traps, key tables and quick recalls.'),
      UI.button('Show everything', { size: 'sm', onClick: function () { App.setRevisionMode(false); } }));
  }
  function fmtShortDate(ymd) { return ymd ? U.fmtDate(ymd, { year: false }) : ''; }

  App.lv = { blocks: blocks, example: example, code: code, hydrate: hydrate, ext: ext, refs: refs, notFound: notFound, scrollToPart: scrollToPart,
    lessonLink: lessonLink, labelBadge: labelBadge, examBadges: examBadges, saaTask: saaTask, moduleOrNull: moduleOrNull, part: part, revisionNote: revisionNote, fmtShortDate: fmtShortDate };

  // ---------------------------------------------------------------- Learn index
  function firstOpenLesson(mid) {
    var ls = App.course.lessons(mid);
    for (var i = 0; i < ls.length; i += 1) if (!App.lessons.isDone(ls[i].id)) return ls[i];
    return null;
  }
  function quizBest(m) { var b = App.quiz.best(m.id + '-quiz'); return b && b.max ? b.score / b.max : null; }

  function moduleCard(m) {
    var num = App.course.moduleNum(m);
    var lc = App.lessons.count(m.id);
    var plan = App.plan();
    var mp = (plan.modules && plan.modules[m.id]) || {};
    var next = firstOpenLesson(m.id);
    var best = quizBest(m);
    var labSteps = m.lab && m.lab.steps ? m.lab.steps.length : 0;
    var labTicks = m.lab ? App.checks.count('lab:' + m.lab.id) : 0;
    var complete = mp.complete || (lc.total > 0 && lc.done === lc.total);
    return h('article', { class: 'card module-card stack-sm stack' },
      h('div', { class: 'row' }, UI.moduleIcon(num, { done: complete }), h('div', { class: 'grow' }, h('p', { class: 'eyebrow' }, 'Module ' + num + (complete ? ' · lessons complete' : '')),
        h('h3', { class: 'module-title' }, h('a', { href: App.href.module(m.id) }, App.course.moduleTitle(m))))),
      UI.progressBar(lc.total ? lc.done / lc.total : 0, { label: 'Lessons', text: lc.done + ' of ' + lc.total, small: true, ok: complete }),
      h('p', { class: 'small muted' }, [U.plural(mp.sessions || m.sessions || 0, 'session'),
        m.lab ? (labSteps ? 'lab ' + labTicks + '/' + labSteps + ' steps' : 'a lab') : null,
        m.quiz && m.quiz.length ? 'quiz ' + (best == null ? 'not taken' : 'best ' + U.pct(best)) : null].filter(Boolean).join(' · ')),
      h('div', { class: 'row' },
        next ? UI.button(lc.done ? 'Continue ' + (next.num || '') : 'Start', { size: 'sm', kind: 'primary', href: App.href.lesson(next.id), icon: 'play' }) : UI.button('Overview', { size: 'sm', href: App.href.module(m.id) }),
        m.lab ? UI.button('Lab', { size: 'sm', href: App.href.lab(m.id), icon: 'lab' }) : null,
        m.quiz && m.quiz.length ? UI.button('Quiz', { size: 'sm', href: App.href.quiz(m.id), icon: 'quiz' }) : null));
  }

  App.route('/learn', function (ctx) {
    var mods = App.course.modules();
    var phases = App.course.phases();
    var lc = App.lessons.count();
    var next = null;
    for (var i = 0; i < mods.length && !next; i += 1) { var nl = firstOpenLesson(mods[i].id); if (nl) next = { l: nl, m: mods[i] }; }
    var body = h('div', { class: 'stack-lg stack' });
    if (!mods.length) body.appendChild(UI.emptyState({ title: 'The modules are not in this build yet', body: 'They appear here as soon as their content is added to the course.', actions: [{ label: 'Today', href: '#/today' }] }));
    if (next) body.appendChild(h('div', { class: 'card card-tint row row-between continue-card' }, h('div', null, h('p', { class: 'eyebrow' }, 'Continue where you are'),
      h('p', { class: 'item-title' }, (next.l.num ? next.l.num + ' ' : '') + next.l.title), h('p', { class: 'small muted' }, App.v.moduleName(next.m.id) + (next.l.minutes ? ' · ' + next.l.minutes + ' min' : ''))),
      UI.button('Open the lesson', { href: App.href.lesson(next.l.id), kind: 'primary', icon: 'play' })));
    phases.forEach(function (p) {
      var pm = mods.filter(function (m) { return m.phase === p.num; });
      var done = 0;
      var total = 0;
      pm.forEach(function (m) { var c = App.lessons.count(m.id); done += c.done; total += c.total; });
      body.appendChild(UI.section({ title: 'Phase ' + p.num + ': ' + p.title, meta: pm.length ? done + ' of ' + U.plural(total, 'lesson') + ' done' : 'not in this build yet' },
        p.focus ? h('p', { class: 'muted small' }, p.focus + '.') : null,
        pm.length ? h('div', { class: 'grid' }, pm.map(moduleCard)) : h('p', { class: 'muted small' }, 'The modules of this phase are not in this build yet.'),
        p.checkpoint ? h('p', { class: 'small' }, h('strong', null, 'Checkpoint: '), p.checkpoint + '.') : null));
    });
    var orphan = mods.filter(function (m) { return !phases.some(function (p) { return p.num === m.phase; }); });
    if (orphan.length) body.appendChild(UI.section({ title: 'Other modules' }, h('div', { class: 'grid' }, orphan.map(moduleCard))));
    ctx.el.appendChild(h('div', { class: 'learn' }, UI.pageHead({ eyebrow: 'Learn', title: 'Modules and lessons',
      lede: (mods.length ? U.plural(mods.length, 'module') + ', ' + lc.done + ' of ' + U.plural(lc.total, 'lesson') + ' done. ' : '') + 'Open any lesson at any time: nothing is locked.' }), body));
  }, { tab: 'learn', title: 'Learn' });

  // ---------------------------------------------------------------- Module page
  App.route('/learn/:module', function (ctx) {
    var m = moduleOrNull(ctx.params.module);
    if (!m) { notFound(ctx, 'This module is not in this build', 'There is no module "' + ctx.params.module + '" in the course content yet.'); return null; }
    var num = App.course.moduleNum(m);
    var phase = App.course.phaseOf(m);
    var lessons = (m.lessons || []).filter(function (l) { return l && l.id; });
    var lc = App.lessons.count(m.id);
    var next = firstOpenLesson(m.id);
    var list = h('ol', { class: 'list card lesson-list' }, lessons.map(function (l) {
      var done = App.lessons.isDone(l.id);
      var tested = App.lessons.isTested(l.id);
      return h('li', { class: 'row row-between' + (done ? ' is-done' : '') }, h('span', { class: 'grow' }, h('a', { class: 'item-title', href: App.href.lesson(l.id) }, (l.num ? l.num + ' ' : '') + (l.title || l.id)),
        h('span', { class: 'item-meta', style: 'display:block' }, [l.minutes ? l.minutes + ' min' : null, l.label || null, (l.tryIt || []).length ? U.plural(l.tryIt.length, 'task') : null].filter(Boolean).join(' · '))),
        done ? UI.statusLabel(tested ? 'skipped' : 'done', tested ? 'Tested out' : 'Completed') : UI.statusLabel('todo', 'Not started'));
    }));
    var practice = [];
    if (m.lab) {
      var steps = (m.lab.steps || []).length;
      practice.push(h('li', { class: 'row row-between' }, h('span', { class: 'grow' }, h('a', { class: 'item-title', href: App.href.lab(m.id) }, UI.icon('lab'), ' Lab: ' + (m.lab.title || 'hands-on lab')),
        h('span', { class: 'item-meta', style: 'display:block' }, [m.lab.minutes ? m.lab.minutes + ' min' : null, m.lab.project && m.lab.milestone ? m.lab.project + ' · ' + m.lab.milestone : null, steps ? App.checks.count('lab:' + m.lab.id) + ' of ' + steps + ' steps ticked' : null].filter(Boolean).join(' · '))),
        m.lab.billing && m.lab.billing.hourly ? UI.badge('Billed hourly', 'warn', 'clock') : null));
    }
    if (m.quiz && m.quiz.length) {
      var last = App.quiz.last(m.id + '-quiz');
      var miss = App.quiz.misses(m.id + '-quiz').length;
      practice.push(h('li', { class: 'row row-between' }, h('span', { class: 'grow' }, h('a', { class: 'item-title', href: App.href.quiz(m.id) }, UI.icon('quiz'), ' Module quiz'),
        h('span', { class: 'item-meta', style: 'display:block' }, U.plural(m.quiz.length, 'question') + (last && last.max ? ' · last score ' + last.score + '/' + last.max : ' · not taken yet'))),
        miss ? UI.button('Retry ' + U.plural(miss, 'miss', 'misses'), { size: 'sm', href: App.href.quiz(m.id, 'retry'), icon: 'undo' }) : null));
    }
    if (m.review) practice.push(h('li', null, h('a', { class: 'item-title', href: App.href.review(m.id) }, UI.icon('cards'), ' ' + (m.review.title || 'Weekly review')), h('span', { class: 'item-meta', style: 'display:block' }, 'Mixed quiz from ' + ((m.review.covers || []).length || 1) + ' modules, missed questions first')));
    if (m.checkpoint) practice.push(h('li', null, h('a', { class: 'item-title', href: App.href.checkpoint(m.id) }, UI.icon('flag'), ' ' + (m.checkpoint.title || 'Checkpoint')), h('span', { class: 'item-meta', style: 'display:block' }, m.checkpoint.exam ? 'Full practice exam and a mock interview' : 'Mixed test and a practical task')));
    var sheet = m.cheatsheet ? h('a', { class: 'card tile', href: App.href.cheatsheet(m.cheatsheet.ref || m.id) }, h('span', { class: 'item-title' }, UI.icon('print'), ' Cheat sheet'), h('span', { class: 'item-meta' }, (m.cheatsheet.title || (function () {
      var c = (App.course.data().cheatsheets || []).filter(function (x) { return x.id === m.cheatsheet.ref; })[0];
      return c ? c.title : 'printable summary';
    })()) + ' · printable')) : null;
    var placement = App.placement.get(m.id);
    var head = UI.pageHead({ eyebrow: (phase ? 'Phase ' + phase.num + ' · ' : '') + 'Module ' + num, title: App.course.moduleTitle(m),
      lede: h('p', { class: 'lede' }, U.plural(m.sessions || 0, 'session') + ' · ' + U.plural(lessons.length, 'lesson') + ' · ' + lc.done + ' done'),
      actions: [next ? UI.button(lc.done ? 'Continue: ' + (next.num || next.title) : 'Start the first lesson', { kind: 'primary', href: App.href.lesson(next.id), icon: 'play' }) : null,
        m.quiz && m.quiz.length ? UI.button('I already know this: test me', { onClick: function () { App.placement.start(m.id); } }) : null].filter(Boolean) });
    ctx.el.appendChild(h('div', { class: 'module stack-lg stack' }, head,
      UI.progressBar(lessons.length ? lc.done / lessons.length : 0, { label: 'Lessons done', text: lc.done + ' of ' + lessons.length, ok: lessons.length > 0 && lc.done === lessons.length }),
      placement ? h('p', { class: 'small' }, UI.statusLabel(placement.passed ? 'done' : 'partial', 'Placement check: ' + placement.score + '/' + placement.max + (placement.passed ? ', lessons tested out' : ', below 80%: take the lessons'))) : null,
      m.intro ? h('div', { class: 'prose', html: App.md(m.intro) }) : null,
      m.objectives && m.objectives.length ? UI.section({ title: 'By the end of this module you can' }, h('ul', { class: 'prose objectives' }, m.objectives.map(function (o) { return h('li', { html: App.mdInline(o) }); }))) : null,
      UI.section({ title: 'Lessons', meta: lc.done + ' of ' + lessons.length + ' done' }, lessons.length ? list : h('p', { class: 'muted' }, 'The lessons of this module are not in this build yet.')),
      practice.length ? UI.section({ title: 'Practice and review' }, h('ul', { class: 'list card' }, practice)) : null,
      m.summary ? UI.section({ title: 'Summary', id: 'summary' }, h('div', { class: 'card prose module-summary', html: App.md(m.summary) })) : null,
      sheet ? h('div', { class: 'grid-3' }, sheet) : null,
      m.references && m.references.length ? UI.section({ title: 'References' }, refs(m.references)) : null));
    return null;
  }, { tab: 'learn' });

  // ---------------------------------------------------------------- Lesson page
  function prevNext(lid) {
    var all = App.course.lessons();
    for (var i = 0; i < all.length; i += 1) if (all[i].id === lid) return { prev: all[i - 1] || null, next: all[i + 1] || null };
    return { prev: null, next: null };
  }
  function pager(lid) {
    var pn = prevNext(lid);
    function link(l, isNext) {
      if (!l) return h('span');
      return h('a', { class: 'pager-link' + (isNext ? ' is-next' : ''), href: App.href.lesson(l.id) }, h('span', { class: 'small muted' }, isNext ? 'Next lesson' : 'Previous lesson'), h('span', { class: 'pager-title' }, (l.num ? l.num + ' ' : '') + l.title));
    }
    return h('nav', { class: 'pager', 'aria-label': 'Previous and next lesson' }, link(pn.prev, false), link(pn.next, true));
  }

  // The Mark complete control (shown in the header and at the end; both stay in step through the lesson event).
  function completeControl(lid, where) {
    var box = h('div', { class: 'complete-ctl row', 'data-where': where });
    function draw() {
      box.innerHTML = '';
      var done = App.lessons.isDone(lid);
      var tested = App.lessons.isTested(lid);
      var n = App.course.cardsOf(lid).length;
      if (done && !tested) {
        box.appendChild(UI.statusLabel('done', 'Completed ' + App.lv.fmtShortDate(App.lessons.doneAt(lid))));
        box.appendChild(UI.button('Mark as not done', { size: 'sm', kind: 'ghost', className: 'uncomplete-btn', onClick: function () { App.lessons.uncomplete(lid); UI.announce('Marked as not done.'); } }));
      } else {
        if (tested) box.appendChild(UI.statusLabel('skipped', 'Tested out'));
        box.appendChild(UI.button('Mark complete', { kind: 'primary', icon: 'check', className: 'complete-btn', onClick: function () {
          App.lessons.complete(lid);
          App.toast('Lesson complete.' + (n ? ' ' + U.plural(n, 'flashcard') + ' joined your review deck.' : ''), { kind: 'ok' });
          var b = box.querySelector('.uncomplete-btn');
          if (b) b.focus();
        } }));
      }
    }
    draw();
    return { el: box, draw: draw };
  }

  function mistakesList(list) {
    return h('ul', { class: 'mistakes' }, (list || []).map(function (x) {
      return h('li', { class: 'mistake card' }, h('div', { class: 'mistake-what' }, h('p', { class: 'mistake-label small' }, UI.icon('warn'), ' Mistake'), h('div', { html: App.md(x.mistake || '') })),
        h('div', { class: 'mistake-fix' }, h('p', { class: 'mistake-label small' }, UI.icon('check'), ' Fix'), h('div', { html: App.md(x.fix || '') })));
    }));
  }
  function interviewBox(iv) {
    iv = iv || {};
    return h('div', { class: 'stack' },
      h('div', { class: 'card card-tint interview-answer' }, h('p', { class: 'eyebrow' }, 'Spoken answer · about 30–45 seconds'), h('div', { class: 'prose', html: App.md(iv.answer || '') })),
      (iv.followups || []).length ? h('div', { class: 'followups stack-sm stack' }, h('h3', null, 'Likely follow-up questions'), iv.followups.map(function (f) {
        return h('details', { class: 'followup card' }, h('summary', null, h('span', { html: App.mdInline(f.q || '') })), h('div', { class: 'followup-a', html: App.md(f.a || '') }));
      })) : null);
  }
  function cardPreview(lid) {
    var cards = App.course.cardsOf(lid);
    if (!cards.length) return null;
    var done = App.lessons.isDone(lid);
    return h('div', { class: 'stack-sm stack' },
      h('h3', null, 'Flashcards from this lesson'),
      h('p', { class: 'small muted' }, done ? 'These cards are in your review deck.' : 'These ' + U.plural(cards.length, 'card') + ' join your review deck when you mark the lesson complete.'),
      h('ul', { class: 'fc-preview' }, cards.map(function (c) {
        var st = App.cards.get(c.id);
        return h('li', { class: 'fc-mini card' }, h('div', { class: 'fc-front', html: App.md(c.front || '') }),
          h('details', null, h('summary', null, 'Show the answer'), h('div', { class: 'fc-back', html: App.md(c.back || '') })),
          st ? h('p', { class: 'tiny muted' }, st.due <= App.today() ? 'Due for review now' : 'Next review ' + App.lv.fmtShortDate(st.due)) : null);
      })));
  }
  function collect(blocksIn, pred) {
    var list = Array.isArray(blocksIn) ? blocksIn : blocksIn ? [blocksIn] : [];
    return list.filter(function (b) { return b && typeof b === 'object' && pred(b); });
  }

  App.route('/learn/:module/:lesson', function (ctx) {
    var mid = ctx.params.module;
    var lid = mid + '-' + ctx.params.lesson;
    var l = App.course.lesson(lid);
    if (!l) {
      notFound(ctx, 'This lesson is not in this build', 'There is no lesson "' + lid + '" in the course content yet.', [{ label: 'Module overview', href: App.href.module(mid), primary: true }, { label: 'All modules', href: '#/learn' }]);
      return null;
    }
    var m = App.course.lessonModule(lid) || App.course.module(mid);
    var rev = App.revisionMode();
    var offs = [];
    var parts = [];
    var toc = [];
    function add(id, title, children, o) { parts.push(part(id, title, children, o)); toc.push({ id: id, text: title, level: 2 }); }

    // 1 header
    var topCtl = completeControl(lid, 'top');
    var endCtl = completeControl(lid, 'end');
    var meta = h('div', { class: 'lesson-meta row' },
      h('span', { class: 'small' }, UI.icon('clock'), ' ' + (l.minutes || 60) + ' min'), labelBadge(l.label), examBadges(l.exam));
    var pre = (l.prereqs || []).length ? h('p', { class: 'small lesson-prereqs' }, 'Before this: ', l.prereqs.map(function (p, i) {
      return [i ? ', ' : '', lessonLink(p), App.lessons.isDone(p) ? h('span', { class: 'visually-hidden' }, ' (done)') : null, App.lessons.isDone(p) ? h('span', { class: 'tiny muted' }, ' ✓') : null];
    })) : h('p', { class: 'small muted lesson-prereqs' }, 'No prerequisites.');
    var header = h('header', { class: 'page-head lesson-head' },
      h('p', { class: 'eyebrow' }, h('a', { href: App.href.module(m.id) }, 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m)), ' · Lesson ' + (l.num || '')),
      h('h1', null, l.title), meta, pre, topCtl.el);

    if (!rev) {
      // 2 In simple words
      add('simple', 'In simple words', h('div', { class: 'prose lead-simple', html: App.md(l.simple || '') }));
      // 3 Analogy
      if (l.analogy) add('analogy', 'Real-world analogy', h('div', { class: 'prose' }, h('div', { html: App.md(l.analogy.text || '') }),
        l.analogy.limit ? h('div', { class: 'analogy-limit' }, h('h3', null, 'Where the analogy breaks'), h('div', { html: App.md(l.analogy.limit) })) : null));
      // 4 How it works
      add('how', 'How it works', h('div', { class: 'prose-wide', html: blocks(l.how, { idPrefix: 'how-' }) }));
      // 5 Worked examples
      var exs = l.examples || [];
      if (exs.length) add('examples', exs.length > 1 ? 'Worked examples' : 'Worked example', h('div', { class: 'stack-lg stack' }, exs.map(function (ex, i) { return h('div', { class: 'lesson-example', html: example(ex, { idPrefix: 'ex' + (i + 1) + '-', level: 3 }) }); })));
      // 6 Try it
      var tasks = l.tryIt || [];
      if (tasks.length) add('try', 'Try it', h('div', { class: 'stack' }, h('p', { class: 'small muted' }, 'Commit to an answer before you look: each task reveals its explanation only after you check.'),
        h('ol', { class: 'qe-list try-list' }, tasks.map(function (t, i) {
          return h('li', { class: 'qe-item' }, App.qe.card(t, { index: i, total: tasks.length, numLabel: 'Task', domId: lid + '-t' + (i + 1), seed: App.qe.seedOf(lid + '-t' + i) }).el);
        }))));
    } else {
      parts.push(revisionNote());
    }
    // 7 Common mistakes (traps)
    var warns = collect([].concat(l.how || [], l.production || [], l.deeper || []), function (b) { return b.type === 'callout' && b.kind === 'warn'; });
    add('mistakes', rev ? 'Traps and common mistakes' : 'Common mistakes', h('div', { class: 'stack' }, mistakesList(l.mistakes), rev && warns.length ? h('div', { html: blocks(warns, { idPrefix: 'trap-' }) }) : null));
    if (rev) {
      var tables = collect([].concat(l.how || [], l.production || [], l.deeper || []), function (b) { return b.type === 'table'; });
      if (tables.length) add('tables', 'Key tables', h('div', { html: blocks(tables, { idPrefix: 'tbl-' }) }));
    } else {
      // 8 In production
      add('production', 'In production', h('div', { class: 'prose-wide', html: blocks(l.production, { idPrefix: 'prod-' }) }));
      // 9 Go deeper (collapsed)
      if (l.deeper) add('deeper', 'Go deeper', h('details', { class: 'deeper card' }, h('summary', null, 'Show the detail for follow-up questions'), h('div', { class: 'prose-wide', html: blocks(l.deeper, { idPrefix: 'deep-' }) })));
    }
    // 10 Interview
    add('interview', 'Say this in the interview', interviewBox(l.interview));
    // 11 Quick recall + quick questions + flashcards
    var quick = (l.quick || []);
    var quickRunner = quick.length ? App.qe.runner({ id: lid + '-quick', questions: quick, kind: 'quick', compact: true, summaryTitle: 'Quick questions done', againLabel: 'Ask them again' }) : null;
    add('recall', 'Quick recall', h('div', { class: 'stack' },
      l.recall && l.recall.line ? h('p', { class: 'recall-line card card-tint' }, UI.icon('bolt'), ' ', h('span', { html: App.mdInline(l.recall.line) })) : null,
      quickRunner ? h('div', { class: 'stack-sm stack', id: 'quick' }, h('h3', null, 'Three quick questions'), quickRunner.el) : null,
      cardPreview(lid)));
    // 12 Official references
    if ((l.refs || []).length) add('refs', 'Official references', refs(l.refs));
    // Notes
    var notesTa = h('textarea', { class: 'textarea notes-box', id: 'lesson-notes-' + lid, rows: '5', maxlength: '20000', 'aria-describedby': 'notes-status' });
    notesTa.value = App.notes.get(lid) || '';
    var notesStatus = h('p', { class: 'small muted', id: 'notes-status', 'aria-live': 'polite' }, App.notes.at(lid) ? 'Saved ' + App.lv.fmtShortDate(String(App.notes.at(lid)).slice(0, 10)) : 'Notes save automatically on this device.');
    var lastSaved = notesTa.value;
    function saveNotes() {
      if (notesTa.value === lastSaved) return;
      lastSaved = notesTa.value;
      App.notes.set(lid, notesTa.value);
      notesStatus.textContent = notesTa.value ? 'Saved.' : 'Notes cleared.';
    }
    var saveSoon = U.debounce(saveNotes, 600);
    notesTa.addEventListener('input', saveSoon);
    notesTa.addEventListener('blur', saveNotes);
    if (!rev) add('notes', 'Your notes', h('div', { class: 'field' }, h('label', { for: notesTa.id, class: 'visually-hidden' }, 'Notes for lesson ' + (l.num || '') + ' ' + l.title), notesTa, notesStatus,
      h('p', { class: 'tiny muted' }, 'All notes: ', h('a', { href: '#/notes' }, 'Notes'), ' (search and Markdown export).')));

    var finish = h('section', { class: 'card lesson-finish stack-sm stack', 'aria-label': 'Finish the lesson' },
      h('h2', { class: 'card-title' }, 'Finished the lesson?'),
      h('p', { class: 'small muted' }, 'Mark it complete to add its flashcards to your review deck and move your plan forward.'), endCtl.el, pager(lid));

    ctx.el.appendChild(h('article', { class: 'lesson' + (rev ? ' is-revision' : ''), 'data-lesson': lid }, header, parts, finish));
    App.onThisPage(toc);
    hydrate(ctx.el);
    offs.push(App.on('lesson', function (d) { if (d && d.id === lid) { topCtl.draw(); endCtl.draw(); } }));
    offs.push(App.on('revision', function () { saveNotes(); App.refresh(); }));
    var target = ctx.query.part;
    if (target) scrollToPart(ctx, target === 'quick' ? 'quick' : target);
    return function () { saveNotes(); offs.forEach(function (f) { f(); }); if (quickRunner) quickRunner.destroy(); };
  }, { tab: 'learn' });
})();

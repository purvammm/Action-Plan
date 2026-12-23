/* Lesson page (B4 anatomy, in order and numbered):
 *  1 header (number, title, minutes, label, prerequisites, Mark complete and Undo)  2 In simple words
 *  3 Real-world analogy  4 How it works (diagrams, lazily mounted simulators)  5 Worked example (tabs, files,
 *  terminal steps with real recorded output and an honest badge)  6 Try it  7 Common mistakes  8 In production
 *  9 Go deeper (collapsed)  10 Say this in the interview  11 Quick recall, flashcards, three quick questions
 *  12 Official references; then the learner's notes and previous/next.
 * Revision mode shows only the interview answer, mistakes, tables from How it works, recall, flashcards and
 * the module cheat sheet (the router renders the page again when the mode changes). Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = App.learn;
  const st = () => App.store.state;

  const NOTE = { filtered: 'Output filtered to the lines that matter.', trimmed: 'Output trimmed to the first lines.', 'filtered, trimmed': 'Output filtered and trimmed.' };
  const PENDING = {
    kind: 'It is recorded in CI on a kind cluster (Kubernetes 1.37).',
    docker: 'It is recorded in CI with Docker Engine 29.',
    host: 'It is recorded in CI on an Ubuntu 24.04 host with a root shell.',
    kubeadm: 'It is recorded in CI on a single-node kubeadm cluster.',
    kwok: 'It is recorded on the course\'s Kubernetes 1.38 control plane.',
    tools: 'It is recorded on the course\'s Linux tools machine.',
  };

  // ------------------------------------------------------------------ worked example
  function runBadge(t) {
    const box = h('div.run-badge', { class: 'run-' + t.status });
    if (t.status === 'recorded') box.append(L.ui.badge(t.badge || 'Recorded from a real run', 'ok'), h('p.run-env', t.env || '', t.recordedAt ? `${t.env ? ' · ' : ''}recorded ${L.fmtDay(t.recordedAt)}` : ''));
    else if (t.status === 'illustrative') box.append(L.ui.badge('Illustrative (not run)', 'warn'), h('p.run-env', 'Nothing in the course environments can run this, so the output shows what to expect. It was not recorded from a run.'));
    else if (t.status === 'stale') box.append(L.ui.badge('Recorded from an earlier version of this example', 'warn'), h('p.run-env', `${t.env ? t.env + ' · ' : ''}${t.recordedAt ? 'recorded ' + L.fmtDay(t.recordedAt) + '. ' : ''}The commands changed after the recording, so the output may differ until it is recorded again.`));
    else box.append(L.ui.badge('Not yet recorded (output pending)', 'info'), h('p.run-env', `${PENDING[t.run] || ''} The commands are complete, so you can run them yourself now.`));
    return box;
  }
  function stepBlock(s) {
    const notes = [];
    if (s.note) notes.push(NOTE[s.note] || `Output ${s.note}.`);
    if (s.out == null) notes.push('Output not recorded yet.');
    if (s.exit != null && s.exit !== 0 && s.out != null) notes.push(`The command exited with code ${s.exit}; the output is what it really printed.`);
    return h('div.ex-step', L.code.terminal({ cmd: s.cmd, out: s.out == null ? null : s.out, note: notes.join(' ') || null, exit: s.exit, prompt: '$', lang: s.lang || 'text' }));
  }
  function exampleTab(t) {
    const el = h('div.ex-tab', runBadge(t));
    for (const f of t.files || []) el.appendChild(h('div.ex-file', L.code.block(f.content, f.lang, { file: f.path })));
    const steps = (t.steps || []).filter((s) => !s.hidden);
    if (steps.length) el.appendChild(h('div.ex-steps', steps.map(stepBlock)));
    if (t.after) el.appendChild(L.prose(t.after, 'ex-after'));
    return el;
  }
  function example(l) {
    const ex = l.example;
    const wrap = h('div.example');
    if (!ex || !(ex.tabs || []).length) return wrap;
    if (ex.intro) wrap.appendChild(L.prose(ex.intro, 'ex-intro'));
    if (ex.tabs.length > 1) wrap.appendChild(L.ui.tabs(ex.tabs.map((t, i) => ({ id: `ex-${i}`, label: t.label || `Variant ${i + 1}`, render: () => exampleTab(t) })), { label: `Worked example for lesson ${l.n}` }));
    else wrap.appendChild(exampleTab(ex.tabs[0]));
    if (ex.after) wrap.appendChild(L.prose(ex.after, 'ex-after'));
    return wrap;
  }

  // ------------------------------------------------------------------ simulators in How it works
  function mountWidgets(root) {
    const els = App.$$('.widget-embed[data-widget]', root);
    if (!els.length) return;
    const handles = [];
    const mount = (el) => {
      if (el.dataset.mounted) return;
      el.dataset.mounted = '1';
      el.replaceChildren();
      el.classList.add('is-mounted');
      const hd = App.mountWidget(el, el.dataset.widget, { preset: el.dataset.preset });
      if (hd) handles.push(hd);
    };
    for (const el of els) {
      const def = App.widgets && App.widgets[el.dataset.widget];
      el.appendChild(h('p.widget-wait', `Simulator: ${def && def.title ? def.title : el.dataset.widget}. It starts when you scroll to it.`));
    }
    let io = null;
    L.afterAttach(root, () => {
      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver((entries) => { for (const en of entries) if (en.isIntersecting) { io.unobserve(en.target); mount(en.target); } }, { rootMargin: '250px 0px' });
        els.forEach((el) => io.observe(el));
      } else els.forEach(mount);
    });
    L.onLeave(root, () => { if (io) io.disconnect(); for (const x of handles) { try { if (x.destroy) x.destroy(); } catch (e) { console.error(e); } } });
  }
  /** Revision mode keeps only the tables of How it works, with the heading and lead-in sentence before each. */
  function keepTables(how) {
    const tops = new Set();
    for (const tw of App.$$('.table-wrap, table', how)) {
      let top = tw;
      while (top.parentElement && top.parentElement !== how) top = top.parentElement;
      tops.add(top);
    }
    if (!tops.size) return false;
    const keep = new Set(tops);
    for (const top of tops) {
      const prev = top.previousElementSibling;
      if (prev && prev.tagName === 'P' && /:\s*$/.test(prev.textContent)) keep.add(prev);
      let x = top.previousElementSibling;
      while (x && !/^H[3-6]$/.test(x.tagName)) x = x.previousElementSibling;
      if (x) keep.add(x);
    }
    for (const el of Array.from(how.children)) if (!keep.has(el)) el.remove();
    return true;
  }

  // ------------------------------------------------------------------ the page
  L.renderLesson = function renderLesson(l) {
    const m = L.mod(l.module) || { id: l.module, n: '', title: '', cheatsheet: '' };
    const rev = L.isRevision();
    if (App.progress.visitLesson) App.progress.visitLesson(l.id);
    const root = h('article.page.lesson', { class: rev ? 'rev-on' : null, dataset: { lid: l.id } });
    const toc = [];
    const part = (n, key, title, kids, opts = {}) => {
      const s = L.section({ id: `part-${n}`, n, title, cls: `part-${key}` }, ...kids.filter(Boolean));
      toc.push({ id: s.id, text: `${n}. ${title}` });
      if (opts.sub) toc.push(...opts.sub);
      root.appendChild(s);
      return s;
    };

    // 1. Header
    const doneAreas = [];
    const doneArea = () => { const a = h('div.done-area'); doneAreas.push(a); return a; };
    const cardsNote = h('p.cards-note');
    const paintCards = () => {
      const inDeck = (l.flashcards || []).filter((cid) => st().cards[cid]).length;
      cardsNote.replaceChildren(inDeck ? `${L.plural(inDeck, 'card')} from this lesson ${inDeck === 1 ? 'is' : 'are'} in your review deck. ` : `These ${L.plural((l.flashcards || []).length, 'card')} join your review deck when you mark the lesson complete. `, h('a', { href: '#/practice/cards' }, 'Review flashcards'));
    };
    function paintDone(focusArea) {
      const done = App.progress.lessonDone(l.id);
      const x = st().lessons[l.id] || {};
      for (const a of doneAreas) {
        a.replaceChildren(done
          ? h('span.done-state', L.statusBadge('done', `Completed${x.doneAt ? ' ' + L.fmtDay(x.doneAt) : ''}`),
            h('button.btn.btn-sm.btn-ghost.undo-done', { type: 'button', onclick: (e) => setDone(false, e.currentTarget.closest('.done-area')) }, L.icon('undo', 16), 'Undo', h('span.visually-hidden', ': mark the lesson as not complete')))
          : h('button.btn.btn-primary.mark-done', { type: 'button', onclick: (e) => setDone(true, e.currentTarget.closest('.done-area')) }, L.icon('check', 18), 'Mark complete'));
      }
      if (focusArea) L.focus(focusArea.querySelector('button'));
      paintCards();
    }
    function setDone(done, area) {
      if (done) {
        const before = (l.flashcards || []).filter((c) => st().cards[c]).length;
        App.progress.completeLesson(l.id);
        const added = (l.flashcards || []).filter((c) => st().cards[c]).length - before;
        L.ui.toast(`Lesson ${l.n} complete.${added ? ` ${L.plural(added, 'flashcard')} joined your review deck.` : ''}`, { kind: 'ok', action: { label: 'Undo', fn: () => setDone(false) } });
      } else {
        App.progress.uncompleteLesson(l.id);
        L.ui.toast(`Lesson ${l.n} is marked as not complete.`, { kind: 'info' });
      }
      paintDone(area);
    }
    const prereqs = (l.prereqs || []).map((pid) => {
      const p = L.lesson(pid);
      if (!p) return h('span.prereq.is-missing', `Lesson ${pid.slice(1)} (not in this build)`);
      const done = App.progress.lessonDone(pid);
      return h('a.prereq', { href: `#/learn/${p.module}/${pid}` }, `${p.n} ${p.title}`, done ? h('span.prereq-done', { 'aria-hidden': 'true' }, ' ✓') : null, done ? h('span.visually-hidden', ' (complete)') : null);
    });
    const doms = (l.domains || []).map((code) => { const d = (App.C.domains || {})[code]; return h('span.chip.domain-chip', code, d ? h('span.visually-hidden', ` (${d.exam} ${d.name})`) : null); });
    const meta = h('div.lesson-meta-wrap',
      h('ul.lesson-meta',
        h('li', L.icon('timer', 16), h('span.tnum', `${l.minutes} min`)),
        h('li', L.ui.badge(l.label, L.LABEL_KIND[l.label] || 'neutral')),
        doms.length ? h('li.lesson-domains', h('span.muted', 'Exam domains '), doms) : null),
      h('p.prereqs', h('span.muted', 'Before this: '), prereqs.length ? prereqs.reduce((a, x, i) => a.concat(i ? [', ', x] : [x]), []) : 'no prerequisites.'));
    const head = h('div.lesson-head#part-1',
      L.ui.pageHeader({ kicker: `Module ${m.n} · ${m.title}`, title: `${l.n} ${l.title}`, back: { href: `#/learn/${m.id}`, label: `Module ${m.n}` }, actions: doneArea(), meta }));
    root.appendChild(head);
    toc.push({ id: 'part-1', text: '1. Overview' });
    if (rev) root.appendChild(h('div.callout.callout-note.rev-banner', { role: 'note' }, h('p.callout-title', 'Revision mode'), h('p', 'Only the interview answer, common mistakes, key tables, quick recall, flashcards and the module cheat sheet are shown. Turn revision mode off with the Revision button in the top bar to see the whole lesson.')));

    // 2–4
    if (!rev) {
      part(2, 'simple', 'In simple words', [L.prose(l.simple)]);
      part(3, 'analogy', 'Real-world analogy', [L.prose(l.analogy), l.analogyLimit ? h('p.analogy-limit', h('strong', 'Where it stops being accurate: '), L.inlineHtml(l.analogyLimit)) : null]);
    }
    const how = L.prose(l.how, 'how-body');
    if (!rev) {
      const sub = (l.headings || []).filter((x) => how.querySelector('#' + CSS.escape(x.id))).map((x) => ({ id: x.id, text: x.text, level: 3 }));
      part(4, 'how', 'How it works', [how], { sub });
      mountWidgets(how);
    } else if (keepTables(how)) part(4, 'how', 'How it works', [h('p.rev-note.muted', 'Key tables from this part.'), how]);

    // 5–6
    if (!rev) {
      part(5, 'example', 'Worked example', [example(l)]);
      part(6, 'try', 'Try it', [h('p.part-lead', 'Commit to an answer before you reveal anything. Wrong answers are part of learning; nothing here affects your score.'), h('div.tryit-list', (l.tryIt || []).map((t) => App.tryit.render(t, l.id)))]);
    }
    // 7
    part(7, 'mistakes', 'Common mistakes', [h('ul.mistakes', (l.mistakes || []).map((x) => h('li.mistake',
      h('p.mistake-what', h('span.mk-label', 'Mistake'), L.inlineHtml(x.mistake)),
      h('p.mistake-fix', h('span.mk-label.mk-fix', 'Fix'), L.inlineHtml(x.fix)))))]);
    // 8–9
    if (!rev) {
      part(8, 'prod', 'In production', [L.prose(l.production)]);
      const deeper = h('details.accordion.deeper', h('summary', 'Show the detail for follow-up questions'));
      deeper.appendChild(L.prose(l.deeper));
      deeper.addEventListener('toggle', () => { if (deeper.open) L.code.enhance(deeper); });
      part(9, 'deeper', 'Go deeper', [h('p.part-lead.muted', 'Optional. Read it when an interviewer is likely to push further.'), deeper]);
    }
    // 10
    const iv = l.interview || { answer: '', followUps: [] };
    const ans = L.disclosure({ label: 'Show the model answer', openLabel: 'Hide the model answer', content: L.prose(iv.answer, 'interview-answer'), cls: 'interview-disc', revOpen: true });
    const fus = (iv.followUps || []).map((f) => h('li.followup', h('p.fu-q', L.inlineHtml(f.q)), L.disclosure({ label: 'Show the answer', openLabel: 'Hide the answer', content: L.inlineHtml(f.a, 'p', 'fu-a'), revOpen: true })));
    if (rev) [ans, ...fus.map((x) => x.querySelector('.disclosure'))].forEach((d) => d && d.setOpen(true));
    part(10, 'interview', 'Say this in the interview', [
      h('p.part-lead', 'Say your answer aloud first, in 30 to 45 seconds. Then compare it with the model.'), ans,
      fus.length ? h('h3.fu-title', 'Two likely follow-up questions') : null, fus.length ? h('ol.followups', fus) : null]);
    // 11
    const cards = (l.flashcards || []).map((cid) => App.C.flashcards[cid]).filter(Boolean).map((c) => {
      const d = L.disclosure({ label: 'Show answer', openLabel: 'Hide answer', content: L.inlineHtml(c.a, 'p', 'lc-a'), revOpen: true });
      if (rev) d.setOpen(true);
      return h('li.lesson-card', L.inlineHtml(c.q, 'p', 'lc-q'), d);
    });
    paintCards();
    part(11, 'recall', 'Quick recall', [
      h('p.recall', h('span.recall-label', 'Remember'), L.inlineHtml(l.recall)),
      h('h3', 'Flashcards'), cardsNote, h('ul.lesson-cards', cards),
      rev ? null : h('h3', 'Three quick questions'),
      rev ? null : App.quiz.run({ title: `Quick questions for lesson ${l.n}`, questionIds: l.quick || [], kind: 'quick', ref: l.id, headingLevel: 4 })]);
    // 12
    if (!rev) part(12, 'refs', 'Official references', [h('p.part-lead.muted', 'Primary documentation. Links open in a new tab.'), L.refList(l.refs)]);
    if (rev && m.cheatsheet) {
      root.appendChild(L.section({ id: 'part-cheatsheet', title: 'Module cheat sheet', cls: 'part-cheatsheet' }, L.prose(m.cheatsheet, 'cheatsheet')));
      toc.push({ id: 'part-cheatsheet', text: 'Module cheat sheet' });
    }

    // Notes, finish, previous and next
    root.appendChild(notesEditor(l, root));
    toc.push({ id: 'lesson-notes', text: 'Your notes' });
    root.appendChild(h('div.lesson-finish', h('p.lesson-finish-text', 'Finished the lesson?'), doneArea()));
    root.appendChild(L.prevNext(l.id));
    paintDone(null);
    L.toc(root, toc);
    return root;
  };

  function notesEditor(l, root) {
    const id = `notes-${l.id.replace(/\W/g, '-')}`;
    const cur = st().notes[l.id];
    const ta = h('textarea.notes-input', { id, rows: '5', 'aria-describedby': id + '-s' });
    ta.value = (cur && cur.text) || '';
    const status = h('p.notes-status.muted', { id: id + '-s', 'aria-live': 'polite' }, cur && cur.updated ? `Saved ${L.fmtWhen(cur.updated)}.` : 'Saved on this device as you type.');
    const saveNow = () => {
      const text = ta.value.slice(0, 100000);
      const prev = st().notes[l.id];
      if ((prev ? prev.text : '') === text) return;
      const updated = new Date().toISOString();
      App.store.update((s) => { if (text.trim()) s.notes[l.id] = { text, updated }; else delete s.notes[l.id]; }, { what: 'notes', silent: true });
      status.textContent = text.trim() ? `Saved ${L.fmtWhen(updated)}.` : 'Notes cleared.';
    };
    const later = U.debounce(saveNow, 500);
    ta.addEventListener('input', () => { status.textContent = 'Saving…'; later(); });
    ta.addEventListener('blur', saveNow);
    L.onLeave(root, saveNow);
    return h('section.lesson-notes#lesson-notes', { 'aria-labelledby': id + '-h' },
      h('h2', { id: id + '-h' }, 'Your notes'),
      h('label.notes-label', { for: id }, `Notes for lesson ${l.n}. They stay on this device; the Notes screen collects and exports them.`), ta, status);
  }
})();

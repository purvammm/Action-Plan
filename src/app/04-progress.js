/* Progress API: lesson completion, answers, per-module statistics, mastery and exam-domain readiness.
 * Module complete = every lesson of the module is complete. Phase complete = its checkpoint is done
 * (state.checkpoints[cp].done or the checkpoint session finished), as B3 says.
 * Readiness per exam domain = 60% lesson completion + 40% answer accuracy on the domain's questions
 * (no answers yet counts as 0, so readiness rises only when both reading and practice happen).
 * Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const U = App.util;
  const st = () => App.store.state;
  const C = () => App.C;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  const lessonIds = (mid) => { const m = C().modules.find((x) => x.id === mid); return m ? m.lessons.filter((id) => C().lessons[id]) : []; };
  function lessonDone(lid) { const l = st().lessons[lid]; return !!(l && l.done); }

  function moduleComplete(mid) { const ids = lessonIds(mid); return ids.length > 0 && ids.every(lessonDone); }
  function phaseComplete(pid) {
    const cps = Object.values(C().checkpoints || {}).filter((c) => c.phase === pid);
    if (!cps.length) return false;
    return cps.every((cp) => {
      if (st().checkpoints[cp.id] && st().checkpoints[cp.id].done) return true;
      const sess = C().sessions.find((s) => s.kind === 'checkpoint' && (s.refs || []).includes(cp.id));
      return !!(sess && App.plan && App.plan.isDone(sess.id));
    });
  }
  function completedSet() {
    const out = new Set();
    if (!C()) return out;
    for (const m of C().modules) if (moduleComplete(m.id)) out.add(m.id);
    for (const p of C().phases) if (phaseComplete(p.id)) out.add(p.id);
    return out;
  }

  // Celebrate modules and phases as they become complete (not after imports, undo, reset or another tab's change).
  let known = null;
  function checkMilestones(what) {
    const now = completedSet();
    if (known && !['import', 'undo', 'reset', 'sync', 'load'].includes(what)) {
      for (const m of C().modules) if (now.has(m.id) && !known.has(m.id)) {
        App.emit('module-complete', { module: m.id });
        if (App.ui && App.ui.celebrate) App.ui.celebrate(`Module ${m.n} complete: ${m.title}`);
      }
      for (const p of C().phases) if (now.has(p.id) && !known.has(p.id)) {
        App.emit('phase-complete', { phase: p.id });
        if (App.ui && App.ui.celebrate) App.ui.celebrate(`Phase ${p.n} complete: ${p.title}`);
      }
    }
    known = now;
  }
  App.on('change', (what) => { if (C() && App.store.state) checkMilestones(what); });

  /** Mark a lesson complete; adds its flashcards to the deck and emits lesson-complete. opts: {tested} */
  function completeLesson(lid, opts) {
    if (!C().lessons[lid]) return false;
    if (known == null) known = completedSet();
    const was = lessonDone(lid);
    App.store.update((s) => {
      const l = (s.lessons[lid] = s.lessons[lid] || {});
      l.done = true;
      l.doneAt = was && l.doneAt ? l.doneAt : new Date().toISOString();
      l.visitedAt = l.visitedAt || new Date().toISOString();
      if (opts && opts.tested != null) l.tested = !!opts.tested;
    }, { what: 'lesson' });
    const added = App.srs ? App.srs.addLessonCards(lid) : 0;
    if (!was) App.emit('lesson-complete', { lid, module: C().lessons[lid].module, cardsAdded: added });
    return true;
  }
  function uncompleteLesson(lid) {
    App.store.update((s) => { const l = s.lessons[lid]; if (l) { l.done = false; l.doneAt = null; } }, { what: 'lesson' });
    if (App.srs) App.srs.removeUnreviewedLessonCards(lid);
  }
  /** Remember that a lesson was opened (no change event, so screens do not re-render). */
  function visitLesson(lid) {
    App.store.update((s) => { const l = (s.lessons[lid] = s.lessons[lid] || { done: false }); l.visitedAt = new Date().toISOString(); }, { what: 'visit', silent: true });
  }

  /** Count one answer. Wrong answers get a retry date tomorrow; a correct answer clears it. correct=null is ignored (self-checked). */
  function recordAnswer(qid, correct) {
    if (correct == null) return;
    const t = U.dayKey();
    App.store.update((s) => {
      const q = (s.qstats[qid] = s.qstats[qid] || { n: 0, ok: 0, last: null, lastOk: null, retry: null });
      q.n += 1;
      if (correct) q.ok += 1;
      q.last = new Date().toISOString();
      q.lastOk = !!correct;
      q.retry = correct ? null : U.addDays(t, 1);
    }, { what: 'answer' });
  }
  /** Question ids whose retry day has come (wrong answers from earlier days). */
  function retryDue(dayKey) {
    dayKey = dayKey || U.dayKey();
    return Object.entries(st().qstats).filter(([id, q]) => q && q.retry && q.retry <= dayKey && C().questions[id]).map(([id]) => id);
  }

  function accuracyFor(qids) {
    let n = 0, ok = 0;
    for (const id of qids) { const q = st().qstats[id]; if (q) { n += q.n || 0; ok += q.ok || 0; } }
    return { answered: n, correct: ok, accuracy: n ? ok / n : null };
  }
  const moduleQids = (mid) => Object.values(C().questions).filter((q) => q.module === mid).map((q) => q.id);

  /** {lessonsDone, lessonsTotal, pct, accuracy (0-100 or null), answered, labsDone, labsTotal, sessionsDone, sessionsTotal, complete, cards} */
  function moduleStats(mid) {
    const m = C().modules.find((x) => x.id === mid);
    if (!m) return null;
    const ids = lessonIds(mid);
    const done = ids.filter(lessonDone).length;
    const total = m.lessons.length;
    const acc = accuracyFor(moduleQids(mid));
    const labs = m.labs.filter((id) => C().labs[id]);
    const labsDone = labs.filter((id) => st().labs[id] && st().labs[id].verified).length;
    const sess = C().sessions.filter((s) => s.module === mid);
    const sessDone = sess.filter((s) => App.plan && App.plan.isDone(s.id)).length;
    return {
      lessonsDone: done, lessonsTotal: total, pct: pct(done, total), accuracy: acc.accuracy == null ? null : Math.round(acc.accuracy * 100), answered: acc.answered,
      labsDone, labsTotal: m.labs.length, sessionsDone: sessDone, sessionsTotal: sess.length, complete: moduleComplete(mid), written: !!m.written,
      cards: App.srs ? App.srs.stats(mid) : null,
    };
  }

  /** {accuracy, answered, retention, reviews, score} as fractions 0-1 (null when there is no data). mid optional. */
  function mastery(mid) {
    const qids = mid ? moduleQids(mid) : Object.keys(C().questions);
    const acc = accuracyFor(qids);
    const cs = App.srs ? App.srs.stats(mid) : { retention: null, reviews: 0 };
    const parts = [acc.accuracy, cs.retention].filter((x) => x != null);
    return { accuracy: acc.accuracy, answered: acc.answered, retention: cs.retention, reviews: cs.reviews, score: parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null };
  }

  /** Overall numbers for Progress and the sidebar. */
  function overall() {
    const all = C().modules.flatMap((m) => m.lessons);
    const done = all.filter(lessonDone).length;
    const minutes = Object.values(st().log).reduce((a, e) => a + (Number(e && e.minutes) || 0), 0);
    const p = App.plan ? App.plan.progress() : { done: 0, total: 0, pct: 0 };
    const ms = mastery();
    return { lessonsDone: done, lessonsTotal: all.length, pct: pct(done, all.length), sessionsDone: p.done, sessionsTotal: p.total, sessionsPct: p.pct, minutes, hours: Math.round((minutes / 60) * 10) / 10, accuracy: ms.accuracy, retention: ms.retention, modulesComplete: C().modules.filter((m) => moduleComplete(m.id)).length };
  }

  function questionDomains(q) {
    const l = q.topic && C().lessons[q.topic];
    if (l) return l.domains || [];
    return Array.from(new Set(lessonIds(q.module).flatMap((id) => C().lessons[id].domains || [])));
  }
  /** Readiness for one exam ('CKA' or 'CKAD'): {exam, overall (0-100), domains: [{code, name, weight, lessonsTotal, lessonsDone, completion, accuracy, answered, readiness}]} */
  function readiness(exam) {
    const doms = Object.entries(C().domains || {}).filter(([, d]) => d.exam === exam);
    const qs = Object.values(C().questions);
    const rows = doms.map(([code, d]) => {
      const ls = Object.values(C().lessons).filter((l) => (l.domains || []).includes(code));
      const doneN = ls.filter((l) => lessonDone(l.id)).length;
      const acc = accuracyFor(qs.filter((q) => questionDomains(q).includes(code)).map((q) => q.id));
      const completion = ls.length ? doneN / ls.length : 0;
      const r = 0.6 * completion + 0.4 * (acc.accuracy || 0);
      return { code, exam, name: d.name, weight: d.weight, lessonsTotal: ls.length, lessonsDone: doneN, completion: Math.round(completion * 100), accuracy: acc.accuracy == null ? null : Math.round(acc.accuracy * 100), answered: acc.answered, readiness: Math.round(r * 100) };
    });
    const w = rows.reduce((a, r) => a + r.weight, 0);
    return { exam, overall: w ? Math.round(rows.reduce((a, r) => a + r.readiness * r.weight, 0) / w) : 0, domains: rows };
  }
  function domainReadiness() { return { CKA: readiness('CKA'), CKAD: readiness('CKAD') }; }

  /** Weakest areas with links to fix them: [{kind, id, title, accuracy, answered, route, reason}] */
  function weakest(n = 5) {
    const out = [];
    for (const l of Object.values(C().lessons)) {
      const acc = accuracyFor(Object.values(C().questions).filter((q) => q.topic === l.id).map((q) => q.id));
      const cards = (l.flashcards || []).map((id) => st().cards[id]).filter(Boolean);
      const lapses = cards.reduce((a, c) => a + (c.lapses || 0), 0);
      if ((acc.answered >= 2 && acc.accuracy < 0.7) || lapses >= 3) {
        out.push({ kind: 'lesson', id: l.id, title: `${l.n} ${l.title}`, accuracy: acc.accuracy == null ? null : Math.round(acc.accuracy * 100), answered: acc.answered, lapses, route: `#/learn/${l.module}/${l.id}`, reason: acc.answered >= 2 && acc.accuracy < 0.7 ? `${Math.round(acc.accuracy * 100)}% of ${acc.answered} answers correct` : `${lapses} forgotten flashcards` });
      }
    }
    for (const m of C().modules) {
      const acc = accuracyFor(Object.values(C().questions).filter((q) => q.module === m.id && !q.quick).map((q) => q.id));
      if (acc.answered >= 5 && acc.accuracy < 0.7) out.push({ kind: 'module', id: m.id, title: `Module ${m.n}: ${m.title}`, accuracy: Math.round(acc.accuracy * 100), answered: acc.answered, lapses: 0, route: `#/quiz/module/${m.id}`, reason: `quiz ${Math.round(acc.accuracy * 100)}% correct` });
    }
    return out.sort((a, b) => (a.accuracy == null ? 101 : a.accuracy) - (b.accuracy == null ? 101 : b.accuracy) || b.lapses - a.lapses).slice(0, n);
  }

  /** Daily activity for the heatmap: [{day, minutes, sessions, reviews, level 0-4}] for the last `weeks` weeks ending today. */
  function activity(weeks = 12) {
    const t = U.dayKey();
    const days = weeks * 7;
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = U.addDays(t, -i);
      const e = st().log[d] || {};
      const sessions = App.plan ? App.plan.day(d).done.length : (e.sessions || []).length;
      const m = Number(e.minutes) || 0;
      const level = !m && !sessions && !e.reviews ? 0 : m < 20 ? 1 : m < 45 ? 2 : m < 90 ? 3 : 4;
      out.push({ day: d, minutes: m, sessions, reviews: e.reviews || 0, level });
    }
    return out;
  }

  App.progress = { completeLesson, uncompleteLesson, visitLesson, lessonDone, recordAnswer, retryDue, moduleStats, moduleComplete, phaseComplete, mastery, overall, readiness, domainReadiness, weakest, activity, checkMilestones };
})();

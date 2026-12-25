/* SD.progress: completion, mastery (quiz accuracy and flashcard retention), hours, the activity heatmap,
   weakest areas and readiness from mock rubric scores. Read-only views of SD.store.data and SD.C. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const C = () => SD.C || {};
  const D = () => SD.store.data;
  const handled = (sid) => { const r = D().sessions[sid]; return !!(r && (r.status === 'done' || r.status === 'skipped')); };

  /** Accuracy of the latest non-retry attempt of every quiz whose id passes `keep`. → { acc, points, total, quizzes } */
  function quizAccuracy(keep) {
    let points = 0;
    let total = 0;
    let quizzes = 0;
    for (const id of Object.keys(D().quizzes)) {
      if (keep && !keep(id)) continue;
      const a = SD.quiz ? SD.quiz.latest(id) : null;
      if (!a || !a.total) continue;
      points += a.score;
      total += a.total;
      quizzes++;
    }
    return { acc: total ? points / total : null, points, total, quizzes };
  }
  const moduleOfQuiz = (id) => { const m = /^(?:place-)?(m\d\d)/.exec(id); return m ? m[1] : null; };
  function cardRetention(keep) {
    const cards = {};
    for (const [id, c] of Object.entries(D().cards)) {
      if (keep(id)) cards[id] = c;
    }
    return SD.srs ? SD.srs.pure.retention(cards, U.todayISO(), 30) : { rate: null, n: 0 };
  }
  function userCardModule(id) {
    const u = D().userCards.find((c) => c.id === id);
    const m = u && /^quiz:(?:place-)?(m\d\d)/.exec(u.source || '');
    return m ? m[1] : null;
  }
  const mean = (xs) => { const v = xs.filter((x) => x != null && Number.isFinite(x)); return v.length ? U.sum(v) / v.length : null; };

  const progress = {
    /** Per-module session completion for the sidebar: { m03: { done, total, pct } }. */
    modules() {
      const out = {};
      for (const m of C().modules || []) {
        const ids = m.sessions || [];
        const done = ids.filter(handled).length;
        out[m.id] = { done, total: ids.length, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 };
      }
      return out;
    },
    /** Detail for one module: sessions, lessons, quiz accuracy, flashcard retention and mastery. */
    module(id) {
      const m = (C().modules || []).find((x) => x.id === id);
      if (!m) return null;
      const ids = m.sessions || [];
      const lessons = m.lessons || (m.outline || []).map((l) => l.id);
      const lessonsDone = lessons.filter((l) => D().lessons[l] && D().lessons[l].done).length;
      const quiz = quizAccuracy((q) => moduleOfQuiz(q) === id);
      const ret = cardRetention((cid) => cid.startsWith(`${id}-l`) || (cid.startsWith('u-') && userCardModule(cid) === id));
      const cards = Object.keys(D().cards).filter((cid) => cid.startsWith(`${id}-l`)).length;
      const minutes = U.sum(ids, (sid) => (D().sessions[sid] && D().sessions[sid].minutes) || 0);
      return {
        id, num: m.num, title: m.title, short: m.short, done: ids.filter(handled).length, total: ids.length,
        lessonsDone, lessonsTotal: lessons.length, quiz, retention: ret, cards, minutes,
        mastery: mean([quiz.acc, ret.rate]), started: ids.some((sid) => D().sessions[sid]) || lessonsDone > 0,
      };
    },
    /** Totals for the whole course. */
    overall() {
      const sessions = C().sessions || [];
      const done = sessions.filter((s) => handled(s.id)).length;
      const finished = sessions.filter((s) => D().sessions[s.id] && D().sessions[s.id].status === 'done').length;
      const lessonsTotal = (C().modules || []).reduce((n, m) => n + (m.lessons || m.outline || []).length, 0);
      const lessonsDone = Object.values(D().lessons).filter((l) => l && l.done).length;
      const minutes = U.sum(Object.values(D().daily), (d) => (d && d.minutes) || 0);
      const quiz = quizAccuracy(null);
      const st = SD.srs ? SD.srs.stats() : { total: 0, due: 0, retention: { rate: null, n: 0 } };
      return {
        sessionsDone: done, sessionsFinished: finished, sessionsTotal: sessions.length, pct: sessions.length ? (done / sessions.length) * 100 : 0,
        lessonsDone, lessonsTotal, minutes, quiz, cards: st, retention: st.retention, mastery: mean([quiz.acc, st.retention.rate]),
      };
    },
    quizAccuracy,
    /** Weakest started modules first: [{ module detail, links }]. */
    weakest(n) {
      const list = (C().modules || []).map((m) => progress.module(m.id)).filter((x) => x && x.mastery != null);
      list.sort((a, b) => a.mastery - b.mastery);
      return list.slice(0, n || 3).map((x) => {
        const m = (C().modules || []).find((mm) => mm.id === x.id);
        const links = [{ label: 'Revise the module', href: `#/learn/${x.id}` }];
        if (m && (m.quiz || []).length) links.push({ label: 'Retake the quiz', href: `#/quiz/${x.id}-quiz` });
        if (x.cards) links.push({ label: 'Review flashcards', href: '#/practice/cards' });
        return Object.assign({}, x, { links });
      });
    },
    /** The weakest topic for review sessions: the lowest lesson quick-question score, else the weakest module. */
    weakestTopic() {
      let best = null;
      for (const id of Object.keys(D().quizzes)) {
        const m = /^((m\d\d)-l\d+)-(quick|tryit)$/.exec(id);
        if (!m) continue;
        const a = SD.quiz.latest(id);
        if (!a || !a.total) continue;
        const acc = a.score / a.total;
        if (!best || acc < best.acc) best = { acc, lessonId: m[1], moduleId: m[2] };
      }
      if (best && best.acc < 1) {
        const mod = (C().modules || []).find((x) => x.id === best.moduleId);
        const l = mod && (mod.outline || []).find((x) => x.id === best.lessonId);
        return { kind: 'lesson', title: l ? `${l.num} ${l.title}` : best.lessonId, href: `#/learn/${best.moduleId}/${best.lessonId}`, acc: best.acc };
      }
      const w = progress.weakest(1)[0];
      return w ? { kind: 'module', title: `Module ${w.num}: ${w.title}`, href: `#/learn/${w.id}`, acc: w.mastery } : null;
    },
    /** Daily activity for the last `days` days ending today: [{ date, minutes, sessions, level 0–4 }]. */
    heatmap(days, end) {
      const last = end || U.todayISO();
      const n = days || 84;
      const per = {};
      for (const r of Object.values(D().sessions)) if (r && r.status === 'done' && r.finishedAt) { const d = U.iso(r.finishedAt); per[d] = (per[d] || 0) + 1; }
      const out = [];
      for (let i = n - 1; i >= 0; i--) {
        const date = U.addDays(last, -i);
        const minutes = (D().daily[date] && D().daily[date].minutes) || 0;
        const sessions = per[date] || 0;
        const level = minutes >= 60 ? 4 : minutes >= 30 ? 3 : minutes >= 15 ? 2 : minutes > 0 || sessions ? 1 : 0;
        out.push({ date, minutes, sessions, level });
      }
      return out;
    },
    /** Readiness by level from finished mock rounds: a mean of 3 or more with no 1 suggests a hire at that level. */
    readiness() {
      const mocks = (D().mocks || []).filter((m) => m && m.scores && Object.keys(m.scores).length);
      const groups = new Map();
      for (const m of mocks) {
        const lvl = m.level || m.format || 'Mock round';
        if (!groups.has(lvl)) groups.set(lvl, []);
        groups.get(lvl).push(m);
      }
      const levels = Array.from(groups.entries()).map(([level, list]) => {
        list.sort((a, b) => String(a.finishedAt || a.startedAt).localeCompare(String(b.finishedAt || b.startedAt)));
        const latest = list[list.length - 1];
        const vals = Object.values(latest.scores).map(Number).filter(Number.isFinite);
        const mn = vals.length ? Math.min(...vals) : null;
        const avg = mean(vals);
        const recent = mean(list.slice(-3).map((m) => mean(Object.values(m.scores).map(Number))));
        return { level, count: list.length, mean: avg, min: mn, recent, hire: avg != null && avg >= 3 && mn > 1, latest };
      });
      return { mocks: mocks.length, levels };
    },
  };
  SD.progress = progress;
})(typeof window !== 'undefined' ? window : globalThis);

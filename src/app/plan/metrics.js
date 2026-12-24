/* plan/metrics.js · DSA.metrics: the numbers behind Progress, the Pattern atlas, Today and the
 * interview performance record (ARCHITECTURE §7, brief A9 P4, A11, B2).
 *   retention      pass rates of idea retries at +14 days and code retries at +30 days
 *   patternStatus  learned → practised → retained → mastered, per pattern (the atlas)
 *   timeToSolve    minutes to a solve for mediums, with a rolling median and the trend
 *   hintDependence the share of independent attempts that used hints, week by week
 *   pareto         defect categories by count, with the cumulative share
 *   mocks, oas     rubric trends and OA scores; minutes, heatmap; weakest areas; mastery
 *   readiness      the weighted formula shown on the Progress page
 *   streak         consecutive study days with the "never miss twice" rule
 *   record         the P4 interview performance record and its acceptance checks
 * DSA.metrics.pure.* take (data, C, today) and never touch the store; the top-level functions
 * read DSA.store.data, DSA.C and today. plan.js loads after this file and supplies the course
 * index and the plan (used at call time only). Reference: docs/APP-API.md §14. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const U = DSA.util;
  const M = (DSA.metrics = DSA.metrics || {});
  const P = (M.pure = M.pure || {});

  const INDEP = ["practice", "weekly", "oa", "mock", "checkpoint"];
  const DIMS = [
    { id: "understanding", label: "Understanding and clarifying questions" }, { id: "approach", label: "Approach, complexity and trade-offs" },
    { id: "code", label: "Correct, idiomatic Java" }, { id: "testing", label: "Testing and debugging" }, { id: "communication", label: "Communication while coding" }
  ];
  const TARGET = { Easy: 20, Medium: 30, Hard: 45 };
  const WEIGHTS = { patterns: 0.30, code30: 0.25, mediums: 0.20, mocks: 0.15, oas: 0.10 };

  /** Independent attempts schedule retries (practice, weekly, OA, mock, checkpoint); imported 90-day attempts count as history. */
  const isIndependent = a => !!a && (INDEP.includes(a.mode || "practice") || a.mode === "imported");
  const isSolved = a => a.outcome === "clean" || a.outcome === "hinted";
  const byDate = (a, b) => (String(a.date || "") < String(b.date || "") ? -1 : String(a.date || "") > String(b.date || "") ? 1 : 0);
  const mean = list => { const v = list.filter(x => x != null && isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const median = list => { if (!list.length) return null; const s = list.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const PP = () => DSA.plan.pure;                         // loaded after this file; used at call time
  const prob = (C, pid) => PP().problemOf(C, pid);
  const defectLabel = (C, id) => { const d = ((C && C.taxonomy && C.taxonomy.defects) || []).find(x => x.id === id); return d ? d.label : id; };

  // ------------------------------------------------------------ retention
  function retryOffset(data, r) {
    if (r.offset != null && isFinite(+r.offset)) return +r.offset;
    const a = (data.attempts || []).find(x => x && x.id === r.attempt);
    const base = (a && a.date) || r.created;
    return U.isISODate(base) && U.isISODate(r.due) ? U.diffDays(base, r.due) : null;
  }
  const rate = list => { const pass = list.filter(r => r.status === "pass").length; return { pass, fail: list.length - pass, total: list.length, rate: list.length ? pass / list.length : null }; };
  /** { idea: +14 days, code: +30 days, byOffset: [{ kind, offset, label, pass, fail, total, rate }], all } over completed retries. */
  P.retention = function (data) {
    const done = (data.retries || []).filter(r => r && (r.status === "pass" || r.status === "fail")).map(r => ({ r, off: retryOffset(data, r) }));
    const pick = f => done.filter(f).map(x => x.r);
    const buckets = [[1, "+1 day"], [3, "+3 days"], [7, "+7 days"], [14, "+14 days"], [30, "+30 days"]];
    const byOffset = [];
    for (const kind of ["idea", "code"]) buckets.forEach(([d, label], i) => {
      const hi = buckets[i + 1] ? buckets[i + 1][0] : Infinity;
      const r = rate(pick(x => x.r.kind === kind && x.off != null && x.off >= d && x.off < hi));
      if (r.total) byOffset.push(Object.assign({ kind, offset: d, label }, r));
    });
    return { idea: rate(pick(x => x.r.kind === "idea" && x.off >= 14)), code: rate(pick(x => x.r.kind === "code" && x.off >= 30)), byOffset, all: rate(done.map(x => x.r)) };
  };

  // ------------------------------------------------------------ time to solve and hints
  /** Solved independent attempts on mediums: { points, rolling, median (last 5), previous (5 before), change, trend }. */
  P.timeToSolve = function (data, C) {
    const points = (data.attempts || []).filter(a => isIndependent(a) && isSolved(a) && +a.minutes > 0 && (prob(C, a.problem) || {}).difficulty === "Medium")
      .sort(byDate).map(a => ({ date: a.date, minutes: +a.minutes, problem: a.problem, hint: a.hint | 0, outcome: a.outcome }));
    const rolling = points.map((p, i) => ({ date: p.date, minutes: median(points.slice(Math.max(0, i - 4), i + 1).map(q => q.minutes)) }));
    const now = median(points.slice(-5).map(p => p.minutes)), before = median(points.slice(-10, -5).map(p => p.minutes));
    const change = now != null && before != null ? now - before : null;
    return { points, rolling, median: now, previous: before, change, trend: change == null ? null : change <= -1 ? "down" : change >= 1 ? "up" : "flat" };
  };
  /** Week by week for the last `weeks` weeks: { rows: [{ week, attempts, hinted, read, share, mean }], share, attempts }. */
  P.hintDependence = function (data, today, weeks = 12) {
    const first = U.addDays(U.weekStart(today), -7 * (weeks - 1));
    const rows = [];
    for (let i = 0; i < weeks; i++) rows.push({ week: U.addDays(first, 7 * i), attempts: 0, hinted: 0, read: 0, sum: 0 });
    let all = 0, hinted = 0;
    for (const a of data.attempts || []) {
      if (!isIndependent(a) || !U.isISODate(a.date)) continue;
      const h = Math.max(0, Math.min(4, a.hint | 0)) || (a.outcome === "read" ? 4 : 0);
      all++; if (h > 0) hinted++;
      if (a.date < first) continue;
      const row = rows[Math.floor(U.diffDays(first, a.date) / 7)];
      if (!row) continue;
      row.attempts++; row.sum += h;
      if (h > 0) row.hinted++;
      if (h >= 4 || a.outcome === "read") row.read++;
    }
    for (const r of rows) { r.share = r.attempts ? r.hinted / r.attempts : null; r.mean = r.attempts ? r.sum / r.attempts : null; delete r.sum; }
    return { rows, attempts: all, share: all ? hinted / all : null };
  };

  // ------------------------------------------------------------ defects
  /** The defect Pareto from attempts and bug lessons: { total, rows: [{ id, label, hint, count, share, cumulative }] }. */
  P.pareto = function (data, C) {
    const counts = new Map();
    const add = id => { if (id && id !== "none") counts.set(id, (counts.get(id) || 0) + 1); };
    for (const a of data.attempts || []) if (a) add(a.defect);
    for (const b of data.bugLessons || []) if (b) add(b.defect);
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    const defs = (C && C.taxonomy && C.taxonomy.defects) || [];
    let run = 0;
    const rows = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id, count]) => {
      run += count;
      const d = defs.find(x => x.id === id) || {};
      return { id, label: d.label || id, hint: d.hint || "", count, share: total ? count / total : 0, cumulative: total ? run / total : 0 };
    });
    return { total, rows };
  };

  // ------------------------------------------------------------ mocks and OAs
  function mockMean(m) { const v = Object.values(m.scores || {}).map(Number).filter(x => isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
  /** { dims: [{ id, label, series: [{ date, value }] }], mocks: [...], legacy: [...], count } (legacy: 90-day guide scores on its own rubric). */
  P.mocks = function (data, C) {
    const dims = (C && C.interview && C.interview.rubric && Array.isArray(C.interview.rubric.dimensions) && C.interview.rubric.dimensions.length ? C.interview.rubric.dimensions : DIMS).map(d => ({ id: d.id, label: d.label || d.id }));
    const list = (data.mocks || []).filter(m => m && m.scores).slice().sort(byDate);
    const isLegacy = m => !!(m.legacy || m.format === "dsa90");
    const row = m => ({ id: m.id, date: m.date, format: m.format || null, mean: mockMean(m), workingAt: m.workingAt != null ? +m.workingAt : null, scores: m.scores, legacy: isLegacy(m) });
    const scored = list.filter(m => !isLegacy(m));
    return { dims: dims.map(d => ({ id: d.id, label: d.label, series: scored.map(m => ({ date: m.date, value: isFinite(+m.scores[d.id]) ? +m.scores[d.id] : null })) })), mocks: scored.map(row), legacy: list.filter(isLegacy).map(row), all: list.map(row), count: list.length };
  };
  /** OA simulations by date: { list: [{ id, date, format, minutes, passed, total, score, problems }], count }. */
  P.oas = function (data) {
    const list = (data.oas || []).filter(Boolean).slice().sort(byDate).map(o => {
      const ps = Array.isArray(o.problems) ? o.problems : [];
      const passed = ps.reduce((a, p) => a + (+p.passed || 0), 0), total = ps.reduce((a, p) => a + (+p.total || 0), 0);
      return { id: o.id, date: o.date, format: o.format || null, minutes: o.minutes != null ? +o.minutes : null, passed, total, score: total ? passed / total : null, problems: ps.length };
    });
    return { list, count: list.length };
  };

  // ------------------------------------------------------------ minutes and the heatmap
  const dayMinutes = (data, d) => +((data.daily || {})[d] && data.daily[d].minutes) || 0;
  /** { total, today, week, byWeek: [{ week, minutes }] (last `weeks` weeks) }. */
  P.minutes = function (data, today, weeks = 12) {
    let total = 0;
    for (const r of Object.values(data.daily || {})) total += +(r && r.minutes) || 0;
    const ws = U.weekStart(today), first = U.addDays(ws, -7 * (weeks - 1));
    const byWeek = [];
    for (let i = 0; i < weeks; i++) {
      const w = U.addDays(first, 7 * i);
      let m = 0;
      for (let k = 0; k < 7; k++) m += dayMinutes(data, U.addDays(w, k));
      byWeek.push({ week: w, minutes: m });
    }
    return { total, today: dayMinutes(data, today), week: byWeek[byWeek.length - 1].minutes, byWeek };
  };
  /** The last `weeks` weeks as columns of 7 days: [{ start, days: [{ date, minutes, level 0–4, future, today }] }]. */
  P.heatmap = function (data, today, weeks = 12) {
    const act = PP().activeDays(data);
    const first = U.addDays(U.weekStart(today), -7 * (weeks - 1));
    const level = (m, a) => (m >= 90 ? 4 : m >= 60 ? 3 : m >= 30 ? 2 : m > 0 || a ? 1 : 0);
    const cols = [];
    for (let i = 0; i < weeks; i++) {
      const start = U.addDays(first, 7 * i), days = [];
      for (let k = 0; k < 7; k++) {
        const date = U.addDays(start, k), minutes = dayMinutes(data, date), future = date > today;
        days.push({ date, minutes, level: future ? 0 : level(minutes, act.has(date)), future, today: date === today, active: act.has(date) });
      }
      cols.push({ start, days });
    }
    return cols;
  };

  // ------------------------------------------------------------ patterns
  /** pattern id → [problem ids] over core pages, extras and originals. */
  function problemsByPattern(C) {
    const X = PP().index(C);
    if (X._byPattern) return X._byPattern;
    const map = new Map();
    const add = (pid, pats) => { for (const p of pats || []) { if (!map.has(p)) map.set(p, []); if (!map.get(p).includes(pid)) map.get(p).push(pid); } };
    for (const [pid, p] of Object.entries((C && C.problems) || {})) add(pid, p.patterns);
    for (const x of X.extras) add(x.id, x.patterns);
    for (const o of X.originals.values()) add(o.id, o.patterns);
    X._byPattern = map;
    return map;
  }
  M.problemsByPattern = C => problemsByPattern(C || DSA.C);
  /**
   * Every pattern with its status: learned (a lesson complete or tested out), practised (an
   * independent attempt on one of its problems), retained (a retry of one of them passed),
   * mastered (three of them mastered and an unseen one solved without hints within the target time).
   * → [{ id, name, tier, family, status, learned, practised, retained, masteredProblems, unseenClean, problems, attempts, lessons }]
   */
  P.patternStatus = function (data, C, date) {
    const X = PP().index(C), byPat = problemsByPattern(C);
    const S = DSA.sched && DSA.sched.pure;
    const sIdx = S ? S.statusIndex(data) : null;
    const statusOf = pid => (S ? S.problemStatus(data, pid, date, sIdx).status : ((data.problems || {})[pid] || {}).status || "new");
    const firstAttempt = new Map();
    const atts = (data.attempts || []).filter(Boolean).slice().sort(byDate);
    for (const a of atts) if (a.problem && !firstAttempt.has(a.problem)) firstAttempt.set(a.problem, a);
    const passedRetry = new Set((data.retries || []).filter(r => r && r.status === "pass").map(r => r.problem));
    const practised = new Set(atts.filter(isIndependent).map(a => a.problem));
    const lessonDone = lid => { const L = (data.lessons || {})[lid], r = (data.sessions || {})[lid]; return !!((L && (L.done || L.testedOut)) || (r && r.status === "done")); };
    return Array.from(X.patterns.values()).map(pat => {
      const pids = byPat.get(pat.id) || [];
      const lessons = X.lessonsByPattern.get(pat.id) || [];
      const learned = lessons.some(lessonDone);
      const prac = pids.some(pid => practised.has(pid));
      const ret = pids.some(pid => passedRetry.has(pid));
      const masteredProblems = pids.filter(pid => statusOf(pid) === "mastered").length;
      const unseenClean = pids.some(pid => {
        const a = firstAttempt.get(pid);
        if (!a || !isIndependent(a) || a.outcome !== "clean" || (a.hint | 0) > 0 || a.seenBefore === true) return false;
        const p = prob(C, pid) || {};
        const target = +p.minutes || TARGET[p.difficulty] || 30;
        return !(+a.minutes > target);
      });
      const status = masteredProblems >= 3 && unseenClean ? "mastered" : ret ? "retained" : prac ? "practised" : learned ? "learned" : "new";
      return { id: pat.id, name: pat.name, tier: pat.tier, family: pat.family, status, learned, practised: prac, retained: ret, masteredProblems, unseenClean, problems: pids.length, attempts: atts.filter(a => pids.includes(a.problem)).length, lessons };
    });
  };
  /** The weakest practised patterns (Tier 1–4): failures, hints and failed retries per attempt. → [{ pattern, name, tier, score, n, attempts, fails, hinted, retryFail, topDefect }]. */
  P.weakest = function (data, C, opts = {}) {
    const X = PP().index(C);
    const stats = new Map();
    const get = id => { if (!stats.has(id)) stats.set(id, { pattern: id, attempts: 0, fails: 0, hinted: 0, clean: 0, retryPass: 0, retryFail: 0, defects: {} }); return stats.get(id); };
    const patsOf = pid => ((prob(C, pid) || {}).patterns || []).filter(id => { const p = X.patterns.get(id); return p && p.tier >= 1; });
    for (const a of data.attempts || []) {
      if (!isIndependent(a)) continue;
      for (const id of patsOf(a.problem)) {
        const s = get(id);
        s.attempts++;
        if (a.outcome === "failed" || a.outcome === "read") s.fails++; else if (a.outcome === "hinted") s.hinted++; else s.clean++;
        if (a.defect && a.defect !== "none") s.defects[a.defect] = (s.defects[a.defect] || 0) + 1;
      }
    }
    for (const r of data.retries || []) {
      if (!r || !r.status) continue;
      for (const id of patsOf(r.problem)) { const s = get(id); if (r.status === "pass") s.retryPass++; else s.retryFail++; }
    }
    const rows = Array.from(stats.values()).map(s => {
      const n = s.attempts + s.retryPass + s.retryFail;
      const p = X.patterns.get(s.pattern);
      const top = Object.entries(s.defects).sort((a, b) => b[1] - a[1])[0];
      return Object.assign(s, { n, score: n ? (s.fails + 0.5 * s.hinted + s.retryFail) / n : 0, name: p.name, tier: p.tier, topDefect: top ? top[0] : null });
    }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || b.n - a.n || a.tier - b.tier || (a.pattern < b.pattern ? -1 : 1));
    return rows.slice(0, opts.limit || 5);
  };

  // ------------------------------------------------------------ mastery (quizzes and cards)
  /** { quiz: { quizzes, accuracy }, cards: { total, reviewed, reps, lapses, recall, boxes: [b0..b4] } }. */
  P.mastery = function (data) {
    const latest = Object.values(data.quizzes || {}).map(list => (Array.isArray(list) && list.length ? list[list.length - 1] : null)).filter(q => q && +q.total > 0);
    const accuracy = latest.length ? latest.reduce((a, q) => a + (+q.score || 0), 0) / latest.reduce((a, q) => a + (+q.total || 0), 0) : null;
    const cards = Object.values(data.cards || {}).filter(Boolean);
    const reps = cards.reduce((a, c) => a + (c.reps | 0), 0), lapses = cards.reduce((a, c) => a + (c.lapses | 0), 0);
    const boxes = [0, 0, 0, 0, 0];
    for (const c of cards) boxes[Math.max(0, Math.min(4, c.box | 0))]++;
    return { quiz: { quizzes: latest.length, accuracy }, cards: { total: cards.length, reviewed: cards.filter(c => (c.reps | 0) > 0).length, reps, lapses, recall: reps ? Math.max(0, 1 - lapses / reps) : null, boxes } };
  };

  // ------------------------------------------------------------ readiness
  /**
   * readiness = 30% × share of Tier 1–2 patterns mastered + 25% × code-retry pass rate at +30 days
   *           + 20% × share of the last 5 medium attempts solved within 30 minutes without hints
   *           + 15% × mean mock score / 4 (last 3 mocks) + 10% × mean OA score (last 2 OA simulations).
   * Missing data counts as 0; fewer than 5 medium attempts count the missing ones as not solved.
   * → { value (0–100), parts: [{ id, label, weight, value (0–1), points, detail, empty }] }.
   */
  P.readiness = function (data, C, date) {
    const pats = P.patternStatus(data, C, date).filter(p => p.tier === 1 || p.tier === 2);
    const mastered = pats.filter(p => p.status === "mastered").length;
    const code = P.retention(data).code;
    const meds = (data.attempts || []).filter(a => isIndependent(a) && (prob(C, a.problem) || {}).difficulty === "Medium").sort(byDate).slice(-5);
    const quick = meds.filter(a => isSolved(a) && (a.hint | 0) === 0 && +a.minutes > 0 && +a.minutes <= 30).length;
    const mk = P.mocks(data, C);
    const mocks = (mk.mocks.length ? mk.mocks : mk.legacy).filter(m => m.mean != null).slice(-3);
    const mockMeanV = mean(mocks.map(m => m.mean));
    const oas = P.oas(data).list.filter(o => o.score != null).slice(-2);
    const oaMean = mean(oas.map(o => o.score));
    const pct = v => Math.round(100 * v) + "%";
    const parts = [
      { id: "patterns", label: "Tier 1–2 patterns mastered", weight: WEIGHTS.patterns, value: pats.length ? mastered / pats.length : 0, detail: `${mastered} of ${pats.length} patterns`, empty: !pats.length },
      { id: "code30", label: "Code-retry pass rate at +30 days", weight: WEIGHTS.code30, value: code.rate || 0, detail: code.total ? `${code.pass} of ${code.total} retries passed` : "no +30-day code retries yet", empty: !code.total },
      { id: "mediums", label: "Last 5 medium attempts solved within 30 minutes without hints", weight: WEIGHTS.mediums, value: quick / 5, detail: `${quick} of the last ${Math.min(5, meds.length) || 5}${meds.length < 5 ? ` (only ${meds.length} logged; the rest count as not solved)` : ""}`, empty: !meds.length },
      { id: "mocks", label: "Mean mock score ÷ 4, last 3 mocks", weight: WEIGHTS.mocks, value: mockMeanV != null ? Math.min(1, mockMeanV / 4) : 0, detail: mocks.length ? `mean ${mockMeanV.toFixed(1)} of 4 over ${U.plural(mocks.length, "mock")}` : "no scored mocks yet", empty: !mocks.length },
      { id: "oas", label: "Mean OA score, last 2 OA simulations", weight: WEIGHTS.oas, value: oaMean || 0, detail: oas.length ? `${pct(oaMean)} over ${U.plural(oas.length, "simulation")}` : "no OA simulations yet", empty: !oas.length }
    ];
    for (const p of parts) p.points = 100 * p.weight * p.value;
    return { value: Math.round(parts.reduce((a, p) => a + p.points, 0)), parts, weights: WEIGHTS };
  };

  // ------------------------------------------------------------ streak
  /**
   * Consecutive study days counted back from today, where one missed planned day is forgiven
   * and two missed planned days in a row end the streak ("never miss twice"). Rest days (no
   * sessions planned, or marked as rest) neither count nor break it.
   * → { days, best, missedYesterday, atRisk, activeToday }.
   */
  P.streak = function (data, C, today, plan) {
    plan = plan || PP().build(data, C, today);
    const act = PP().activeDays(data);
    const rest = d => !!(data.daily && data.daily[d] && data.daily[d].rest);
    const planned = d => PP().plannedOn(plan, d) > 0;
    let days = act.has(today) ? 1 : 0, misses = 0;
    for (let d = U.addDays(today, -1), i = 0; i < 3660 && d >= plan.start; i++, d = U.addDays(d, -1)) {
      if (act.has(d)) { days++; misses = 0; continue; }
      if (rest(d) || !planned(d)) continue;
      if (++misses >= 2) break;
    }
    let best = 0, cur = 0, m2 = 0;
    for (let d = plan.start, i = 0; d <= today && i < 3660; d = U.addDays(d, 1), i++) {
      if (act.has(d)) { cur++; m2 = 0; if (cur > best) best = cur; continue; }
      if (d === today || rest(d) || !planned(d)) continue;
      if (++m2 >= 2) cur = 0;
    }
    const y = U.addDays(today, -1);
    const missedYesterday = y >= plan.start && !act.has(y) && !rest(y) && planned(y);
    return { days, best: Math.max(best, days), missedYesterday, atRisk: missedYesterday && !act.has(today), activeToday: act.has(today) };
  };

  // ------------------------------------------------------------ P4: the interview performance record
  /** { mocks, oas, retention, contests, readiness, checks: [{ id, label, ok, detail }] }. */
  P.record = function (data, C, today) {
    const mocks = P.mocks(data, C), oas = P.oas(data), retention = P.retention(data);
    const contests = (data.contests || []).filter(Boolean).slice().sort(byDate);
    let run = 0, best = 0;
    for (const m of mocks.all) { if (m.workingAt != null && m.workingAt > 0 && m.workingAt <= 45) { run++; best = Math.max(best, run); } else run = 0; }
    const checks = [
      { id: "mocks", label: "At least 6 mock interviews logged", ok: mocks.count >= 6, detail: `${mocks.count} logged` },
      { id: "oas", label: "At least 4 OA simulations logged", ok: oas.count >= 4, detail: `${oas.count} logged` },
      { id: "consecutive", label: "A working solution within 45 minutes in 3 consecutive mocks", ok: best >= 3, detail: best ? `longest run: ${best}` : "no timed mocks yet" }
    ];
    return { mocks, oas, retention, contests, readiness: P.readiness(data, C, today), checks };
  };

  // ------------------------------------------------------------ store-bound API
  const d = () => DSA.store.data, c = () => DSA.C, t = () => U.todayISO();
  Object.assign(M, {
    DIMS, TARGET, WEIGHTS, isIndependent, isSolved, defectLabel: id => defectLabel(DSA.C, id),
    retention: () => P.retention(d()),
    timeToSolve: () => P.timeToSolve(d(), c()),
    hintDependence: weeks => P.hintDependence(d(), t(), weeks),
    pareto: () => P.pareto(d(), c()),
    mocks: () => P.mocks(d(), c()),
    oas: () => P.oas(d()),
    minutes: weeks => P.minutes(d(), t(), weeks),
    heatmap: weeks => P.heatmap(d(), t(), weeks),
    patternStatus: () => P.patternStatus(d(), c(), t()),
    patternsMastered: () => P.patternStatus(d(), c(), t()).filter(p => p.status === "mastered").length,
    weakest: opts => P.weakest(d(), c(), opts),
    mastery: () => P.mastery(d()),
    readiness: () => P.readiness(d(), c(), t()),
    streak: () => P.streak(d(), c(), t(), DSA.plan.build()),
    record: () => P.record(d(), c(), t())
  });
})();

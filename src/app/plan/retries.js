/* plan/retries.js · DSA.sched, part 2: spaced retries and mastery (ARCHITECTURE §6, brief A11).
 * Only independent attempts (practice, weekly, oa, mock, checkpoint) schedule retries, by outcome:
 *   clean            → idea +14
 *   hinted           → idea +3, code +14
 *   read or failed   → idea +1, idea +3, code +7, code +30
 * A lesson's first problem (mode "guided", and the Phase 3+ "warmup") gets one idea retry at +3.
 * A new independent attempt replaces the problem's pending retries. A failed retry cancels the
 * pending ones and restarts the "failed" schedule from that day. A problem is mastered when the
 * last retry of its schedule passes without hints; a hinted pass of that last retry adds one
 * more retry of the same kind 14 days later, so mastery stays reachable.
 * Retry: { id, problem, kind: "idea" | "code", due, status: "" | "pass" | "fail", attempt, doneAt,
 *          sched, rule, offset, created, n (code retries: draft key "<pid>#code-<n>"), hint, from }
 * DSA.sched.pure.* take the state object first and never touch the store (unit-tested in
 * tests/unit/sched.test.mjs); the top-level functions read DSA.store.data or wrap
 * DSA.store.update. Reference: docs/APP-API.md §13. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const S = (DSA.sched = DSA.sched || {});
  const P = (S.pure = S.pure || {});
  const U = () => DSA.util;
  const today = () => U().todayISO();

  const RULES = {
    clean: [["idea", 14]],
    hinted: [["idea", 3], ["code", 14]],
    read: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]],
    failed: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]],
    lesson: [["idea", 3]]
  };
  const INDEPENDENT = ["practice", "weekly", "oa", "mock", "checkpoint"];
  const LESSON_FIRST = ["guided", "warmup"];
  const OUTCOMES = ["clean", "hinted", "read", "failed"];
  const RANK = { new: 0, attempted: 1, solved: 2, mastered: 3 };
  const EXTEND_DAYS = 14;

  const copy = r => (r ? Object.assign({}, r) : r);
  const schedKey = r => r.sched || r.attempt || r.id;
  const isPending = r => r && !r.status;

  /** Tier of a problem (1–4); unknown problems sort last (5). */
  function tierOf(pid) {
    const p = DSA.course && DSA.course.problem(pid);
    if (p && +p.tier >= 1) return +p.tier;
    const pat = p && p.patterns && p.patterns[0] && DSA.course.pattern(p.patterns[0]);
    return pat && +pat.tier >= 1 ? +pat.tier : 5;
  }

  /**
   * Pure: what an attempt schedules. → { rule, base, items: [{ kind, offset, due }] }.
   * rule is null (and items empty) for modes that schedule nothing (idea, code, imported,
   * revision) or an unknown outcome. A missing mode counts as "practice".
   */
  function planFor(attempt, date) {
    const a = attempt || {};
    const mode = a.mode || "practice";
    const base = U().isISODate(a.date) ? a.date : date || today();
    let rule = null;
    if (LESSON_FIRST.includes(mode)) rule = "lesson";
    else if (INDEPENDENT.includes(mode) && OUTCOMES.includes(a.outcome)) rule = a.outcome;
    const items = rule ? RULES[rule].map(([kind, offset]) => ({ kind, offset, due: U().addDays(base, offset) })) : [];
    return { rule, base, items };
  }

  function newRetry(data, pid, kind, offset, base, extra) {
    const r = Object.assign({ id: U().uid("rt"), problem: pid, kind, due: U().addDays(base, offset), status: "", attempt: null, sched: null, rule: null, offset, created: base }, extra);
    if (kind === "code") {
      // a per-problem counter keeps code-retry draft keys unique, even after cancelled retries
      const rec = (data.problems[pid] = data.problems[pid] || {});
      const seen = data.retries.filter(x => x.problem === pid && x.kind === "code").reduce((m, x) => Math.max(m, x.n | 0), 0);
      r.n = Math.max(rec.codeN | 0, seen) + 1;
      rec.codeN = r.n;
    }
    return r;
  }
  /** The retry that ends a schedule: the latest due date, a code retry before an idea retry on the same day. */
  function lastOf(list) {
    return list.slice().sort((a, b) => (a.due < b.due ? 1 : a.due > b.due ? -1 : (a.kind === "code" ? -1 : 1) - (b.kind === "code" ? -1 : 1) || (b.offset | 0) - (a.offset | 0)))[0] || null;
  }
  function ensure(data) {
    data.retries = Array.isArray(data.retries) ? data.retries : [];
    data.problems = data.problems && typeof data.problems === "object" ? data.problems : {};
    data.attempts = Array.isArray(data.attempts) ? data.attempts : [];
    return data;
  }
  /** Status after an attempt with this outcome (attempted < solved < mastered). */
  function statusAfter(old, outcome) {
    const solved = outcome === "clean" || outcome === "hinted";
    if (old === "mastered") return solved ? "mastered" : "solved";
    if (solved) return "solved";
    return old === "solved" ? "solved" : "attempted";
  }

  // ------------------------------------------------------------ pure state functions
  /** Schedules the retries for an attempt already recorded (or about to be). Returns the new retries. */
  P.scheduleFor = function (data, attempt, opts = {}) {
    ensure(data);
    const plan = planFor(attempt, opts.date);
    if (!plan.rule) return [];
    const pid = attempt.problem;
    if (!pid) throw new Error("scheduleFor: the attempt has no problem id");
    const pending = data.retries.filter(r => r.problem === pid && isPending(r));
    if (plan.rule === "lesson") { if (pending.length) return []; }          // a running schedule already covers it
    else if (pending.length) data.retries = data.retries.filter(r => !(r.problem === pid && isPending(r)));
    const sched = attempt.id || U().uid("sch");
    const made = plan.items.map(it => newRetry(data, pid, it.kind, it.offset, plan.base, { attempt: attempt.id || null, sched, rule: plan.rule }));
    data.retries.push(...made);
    return made.map(copy);
  };

  /**
   * Records an attempt: pushes it to data.attempts (filling id and date), updates
   * data.problems[pid] (status, seen, hints) and schedules its retries.
   * → { attempt, retries }.
   */
  P.recordAttempt = function (data, attempt, opts = {}) {
    ensure(data);
    const a = Object.assign({ id: U().uid("att"), date: opts.date || today(), minutes: 0, hint: 0, outcome: "clean", defect: null, stages: [], mode: "practice", sessionId: null }, attempt);
    if (!a.problem) throw new Error("recordAttempt: the attempt has no problem id");
    data.attempts.push(a);
    const rec = (data.problems[a.problem] = data.problems[a.problem] || {});
    rec.status = statusAfter(rec.status, a.outcome);
    rec.seen = true;
    rec.hints = a.hint | 0;
    const retries = P.scheduleFor(data, a, opts);
    return { attempt: copy(a), retries };
  };

  /**
   * Completes a pending retry. opts: { pass, hint = 0, date, minutes, result, answer }.
   * → { ok, retry, mastered, restarted: [retry], extended: retry | null, status }
   *   or { ok: false, reason: "not-found" | "done" }.
   */
  P.complete = function (data, retryId, opts = {}) {
    ensure(data);
    const r = data.retries.find(x => x && x.id === retryId);
    if (!r) return { ok: false, reason: "not-found" };
    if (r.status) return { ok: false, reason: "done", retry: copy(r) };
    const date = opts.date || today();
    const pass = !!opts.pass, hint = Math.max(0, Math.min(4, opts.hint | 0));
    r.status = pass ? "pass" : "fail";
    r.doneAt = date;
    r.hint = hint;
    if (opts.minutes != null) r.minutes = Math.max(0, Math.round(+opts.minutes || 0));
    if (opts.result) r.result = opts.result;
    if (opts.answer) r.answer = opts.answer;
    const pid = r.problem;
    const rec = (data.problems[pid] = data.problems[pid] || {});
    let mastered = false, restarted = [], extended = null;
    if (!pass) {
      data.retries = data.retries.filter(x => !(x.problem === pid && isPending(x)));
      const sched = U().uid("sch");
      restarted = RULES.failed.map(([kind, offset]) => newRetry(data, pid, kind, offset, date, { attempt: r.attempt || null, sched, rule: "failed", from: r.id }));
      data.retries.push(...restarted);
      if (rec.status === "mastered") { rec.status = "solved"; delete rec.masteredAt; }
      if (!rec.status) rec.status = "attempted";
    } else {
      const key = schedKey(r);
      const last = lastOf(data.retries.filter(x => x.problem === pid && schedKey(x) === key));
      if (last && last.id === r.id) {
        if (!hint) { rec.status = "mastered"; rec.masteredAt = date; mastered = true; }
        else {
          extended = newRetry(data, pid, r.kind, EXTEND_DAYS, date, { attempt: r.attempt || null, sched: key, rule: r.rule || null, from: r.id });
          data.retries.push(extended);
        }
      }
      if (r.kind === "code" && RANK[rec.status || "new"] < RANK.solved) rec.status = "solved";
    }
    rec.seen = true;
    return { ok: true, retry: copy(r), mastered, restarted: restarted.map(copy), extended: copy(extended), status: rec.status || "attempted" };
  };

  /** Pending retries (all dates, or for one problem), earliest due first. */
  P.pending = function (data, pid) {
    return (data.retries || []).filter(r => isPending(r) && (!pid || r.problem === pid)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.kind === b.kind ? 0 : a.kind === "idea" ? -1 : 1)).map(copy);
  };
  const enrich = (r, date) => Object.assign(copy(r), { tier: tierOf(r.problem), overdue: Math.max(0, U().diffDays(r.due, date)) });
  const byTierThenAge = (a, b) => a.tier - b.tier || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (a.kind === b.kind ? 0 : a.kind === "code" ? -1 : 1) || (a.id < b.id ? -1 : 1);
  /** Every pending retry due on or before `date`, ordered by tier, then age (oldest first). kind: "idea" | "code" filters. */
  P.backlog = function (data, date, opts = {}) {
    const d = date || today();
    return (data.retries || []).filter(r => isPending(r) && r.due <= d && (!opts.kind || r.kind === opts.kind)).map(r => enrich(r, d)).sort(byTierThenAge);
  };
  /** Idea retries due on or before `date`, oldest first (they go in review blocks). */
  P.dueIdea = function (data, date) {
    const d = date || today();
    return P.backlog(data, d, { kind: "idea" }).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.tier - b.tier || (a.id < b.id ? -1 : 1)));
  };
  /** Code retries due on or before `date`, by tier then age (the Saturday retry-and-repair session). */
  P.dueCode = function (data, date) { return P.backlog(data, date, { kind: "code" }); };

  /**
   * problemStatus(data, pid, date) → { status: "new" | "attempted" | "solved" | "mastered", due,
   *   next, pending, attempts, last, seen }. due is true when a retry is due on or before date;
   *   next is the earliest pending retry (or null); last is the latest attempt (or null).
   */
  P.problemStatus = function (data, pid, date, index) {
    const d = date || today();
    const rec = (data.problems || {})[pid] || {};
    const atts = index ? index.attempts.get(pid) || [] : (data.attempts || []).filter(a => a && a.problem === pid);
    const pend = index ? index.retries.get(pid) || [] : P.pending(data, pid);
    let status = RANK[rec.status] != null ? rec.status : "new";
    for (const a of atts) {
      const s = a.outcome === "clean" || a.outcome === "hinted" ? "solved" : "attempted";
      if (RANK[s] > RANK[status] && status !== "mastered") status = s;
    }
    const next = pend[0] || null;
    return { status, due: !!(next && next.due <= d), next: copy(next), pending: pend.length, attempts: atts.length, last: atts.length ? copy(atts[atts.length - 1]) : null, seen: !!rec.seen };
  };
  /** One pass over attempts and retries for many problemStatus calls (the problem bank). */
  P.statusIndex = function (data) {
    const attempts = new Map(), retries = new Map();
    for (const a of data.attempts || []) { if (!a || !a.problem) continue; if (!attempts.has(a.problem)) attempts.set(a.problem, []); attempts.get(a.problem).push(a); }
    for (const r of P.pending(data)) { if (!retries.has(r.problem)) retries.set(r.problem, []); retries.get(r.problem).push(r); }
    return { attempts, retries };
  };

  // ------------------------------------------------------------ store-bound API
  const store = () => DSA.store;
  /** scheduleFor(attempt, { date }) → the retries it created (saved). */
  function scheduleFor(attempt, opts = {}) { return store().update(d => P.scheduleFor(d, attempt, opts), { reason: "retries" }); }
  /** recordAttempt(attempt, { date }) → { attempt, retries }: push + problem status + scheduleFor, in one update. */
  function recordAttempt(attempt, opts = {}) { return store().update(d => P.recordAttempt(d, attempt, opts), { reason: "attempt" }); }
  /** complete(retryId, { pass, hint, date, minutes, result, answer }) → see DSA.sched.pure.complete. */
  function complete(retryId, opts = {}) { return store().update(d => P.complete(d, retryId, opts), { reason: "retries" }); }
  const dueIdea = date => P.dueIdea(store().data, date);
  const dueCode = date => P.dueCode(store().data, date);
  const backlog = (date, opts) => P.backlog(store().data, date, opts);
  const pending = pid => P.pending(store().data, pid);
  const problemStatus = (pid, date) => P.problemStatus(store().data, pid, date);
  /** The earliest pending retry of a kind for a problem (or null). */
  const nextRetry = (pid, kind) => pending(pid).find(r => !kind || r.kind === kind) || null;
  /** The IndexedDB draft key of a code retry: "<pid>#code-<n>". */
  const codeDraftKey = r => `${r.problem}#code-${r.n || 1}`;

  Object.assign(S, {
    RULES, INDEPENDENT, LESSON_FIRST, OUTCOMES, STATUS_RANK: RANK, EXTEND_DAYS,
    planFor, statusAfter, tierOf, lastOf,
    scheduleFor, recordAttempt, complete, dueIdea, dueCode, backlog, pending, problemStatus, nextRetry, codeDraftKey
  });
})();

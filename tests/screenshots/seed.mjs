// The saved state behind the screenshots (tests/screenshots/take.mjs).
//
// Purvam started on Monday 4 January 2027 at the Standard pace; "today" is Thursday
// 4 February 2027, 19:30 in Asia/Kolkata (week 5), and the next session is Lesson 5.4
// (m05-l4). The state is built inside the page with the app's own scheduler functions
// (DSA.sched.pure, DSA.plan.pure, DSA.quiz), day by day, so card boxes, retries, statuses and
// problem choices follow the real rules:
//   - 25 module sessions done (M1–M4 and the first four of M5), with lessons, first problems
//     (guided), practice problems, the M1 diagnostic and the Phase 0 checkpoint;
//   - weekly mixed sets and retry-and-repair sessions on the four Saturdays;
//   - a review block before every session: due flashcards rated, due idea retries done;
//   - module quizzes M1–M4 (one retry round), lesson quick questions, weekly quizzes and drills;
//   - one ad-hoc mock (Indian product-company DSA round), one CodeSignal-style OA simulation,
//     a LeetCode contest, a lesson from his own bug, insights, notes and project milestones;
//   - two single missed weekdays (13 and 27 January), so the streak shows "never miss twice".
// Everything is deterministic except the random record ids.

export const SEED = {
  start: "2027-01-04",
  today: "2027-02-04",
  now: "2027-02-04T19:30:00+05:30",
  timezone: "Asia/Kolkata",
  locale: "en-GB",
  missed: ["2027-01-13", "2027-01-27"],
  mockDay: "2027-01-24",
  oaDay: "2027-01-31",
  rng: "screenshots-v1"
};

/** Builds the state in an open page of the course (any route, after boot). → the state object. */
export async function buildState(page, seed = SEED) {
  return page.evaluate(builder, seed);
}

/** A short summary of what the state holds, read through the app's own APIs (for the README and the log). */
export async function describeState(page) {
  return page.evaluate(() => {
    const d = DSA.store.data, M = DSA.metrics, S = DSA.sched;
    const done = Object.values(d.sessions).filter(s => s.status === "done").length;
    const next = DSA.plan.next();
    const outcomes = {};
    for (const a of d.attempts) outcomes[a.outcome] = (outcomes[a.outcome] || 0) + 1;
    const ret = d.retries.reduce((m, r) => { const k = r.status || "pending"; m[k] = (m[k] || 0) + 1; return m; }, {});
    return {
      today: DSA.util.todayISO(), next: next && next.id, sessionsDone: done,
      lessonsDone: Object.values(d.lessons).filter(l => l.done).length,
      attempts: d.attempts.length, outcomes, retries: ret,
      cards: Object.keys(d.cards).length, userCards: d.userCards.length,
      dueCards: S.due().length, dueIdea: S.dueIdea().length, dueCode: S.dueCode().length,
      quizzes: Object.keys(d.quizzes).length, mocks: d.mocks.length, oas: d.oas.length,
      minutes: Object.values(d.daily).reduce((a, x) => a + (+x.minutes || 0), 0),
      streak: M.streak(), readiness: M.readiness().value, bytes: JSON.stringify(d).length
    };
  });
}

// Runs in the page: keep it self-contained (no references to this module's scope).
function builder(seed) {
  const DSA = window.DSA, U = DSA.util, C = DSA.C, course = DSA.course;
  const SP = DSA.sched.pure, PP = DSA.plan.pure;
  const r = U.rng(seed.rng);
  const int = n => Math.floor(r() * n);
  const between = (lo, hi) => lo + int(hi - lo + 1);
  const at = (day, hhmm) => new Date(`${day}T${hhmm}:00+05:30`).toISOString();
  const d = DSA.store.defaults();
  d.createdAt = at(seed.start, "18:05");
  d.profile = { name: "Purvam", startDate: seed.start, onboarded: true, integrityAt: seed.start };
  Object.assign(d.settings, { pace: "standard", theme: "light", textSize: "m", motion: "reduce", timerMinutes: 25 });
  const missed = new Set(seed.missed);
  const queue = course.sessions();
  const addMinutes = (day, m) => { const x = (d.daily[day] = d.daily[day] || { minutes: 0, note: "" }); x.minutes += Math.round(m); };

  // ---------------------------------------------------------------- attempts
  const DEFECTS = ["off-by-one", "off-by-one", "edge-case", "edge-case", "contract", "overflow", "invariant", "update-order", "collection-trap", "wrong-technique", "off-by-one", "state-leak"];
  const STAGES = ["reinterpret", "related", "search", "evaluate", "implement", "verify"];
  const WEIGHTS = {
    guided: [["clean", .55], ["hinted", .35], ["read", .1]],
    practice: [["clean", .35], ["hinted", .4], ["read", .15], ["failed", .1]],
    weekly: [["clean", .35], ["hinted", .33], ["read", .17], ["failed", .15]],
    checkpoint: [["clean", .5], ["hinted", .35], ["failed", .15]],
    mock: [["hinted", 1]], oa: [["clean", .5], ["hinted", .5]]
  };
  function outcomeFor(mode) {
    let x = r();
    for (const [o, w] of WEIGHTS[mode] || WEIGHTS.practice) { if ((x -= w) <= 0) return o; }
    return "clean";
  }
  function attempt(pid, day, mode, sessionId, over = {}) {
    const p = course.problem(pid);
    if (!p) return null;
    const outcome = over.outcome || outcomeFor(mode);
    const hint = outcome === "clean" ? 0 : outcome === "hinted" ? between(1, 3) : outcome === "read" ? 4 : between(2, 4);
    const minutes = over.minutes || (outcome === "clean" ? between(12, 27) : outcome === "hinted" ? between(22, 37) : outcome === "read" ? between(34, 40) : 40);
    const total = DSA.interview && DSA.interview.expectedTotal ? DSA.interview.expectedTotal(p) : 0;
    const ran = (outcome === "clean" || outcome === "hinted") && total > 0 && r() < .7;
    const a = {
      problem: pid, minutes, hint, outcome, mode, sessionId,
      defect: outcome === "clean" ? (r() < .15 ? DEFECTS[int(DEFECTS.length)] : null) : DEFECTS[int(DEFECTS.length)],
      stages: hint ? [STAGES[int(STAGES.length)]] : [], seenBefore: false,
      result: ran ? { passed: total, total, pattern: "1".repeat(total), source: "local" } : { source: "self" }
    };
    return SP.recordAttempt(d, Object.assign(a, over), { date: day }).attempt;
  }

  // ---------------------------------------------------------------- review block (cards, then idea retries)
  function review(day) {
    let seconds = 0;
    const cards = SP.dueCards(d, day).filter(id => DSA.sched.cardText(id, d));
    for (const id of cards.slice(0, 20)) {
      const x = r();
      SP.rate(d, id, x < .09 ? "again" : x < .22 ? "hard" : x < .9 ? "good" : "easy", day);
      seconds += 30;
    }
    for (const it of SP.dueIdea(d, day).slice(0, 2)) {
      SP.complete(d, it.id, { pass: r() < .82, hint: 0, date: day, minutes: 3 });
      seconds += 180;
    }
    return Math.round(seconds / 60);
  }

  // ---------------------------------------------------------------- module sessions
  const quizRecord = (day, hhmm, total, score, seconds, extra) => {
    const wrong = [];
    while (wrong.length < total - score) { const k = int(total); if (!wrong.includes(k)) wrong.push(k); }
    return Object.assign({ at: at(day, hhmm), score, total, seconds, wrong: wrong.sort((a, b) => a - b) }, extra);
  };
  function lessonSession(s, day) {
    const L = course.lesson(s.id), content = L && L.content;
    const right = between(5, 8), wrong = int(3);
    d.lessons[s.id] = {
      done: true, doneAt: day,
      trace: { done: true, right, wrong, total: right + wrong, pass: true, at: at(day, "19:05") },
      completion: { done: true, tries: r() < .3 ? 2 : 1, at: at(day, "19:20") }
    };
    SP.addCards(d, DSA.sched.lessonCardIds(s.id), day);
    const quick = content && Array.isArray(content.quick) ? content.quick.length : 3;
    if (quick) d.quizzes[s.id + ".quick"] = [quizRecord(day, "19:40", quick, r() < .7 ? quick : quick - 1, between(60, 140))];
    const tr = content && content.trace;
    if (tr && tr.widget && tr.engine) {
      const key = tr.widget + "/" + tr.engine, w = (d.widgetLog[key] = d.widgetLog[key] || { right: 0, wrong: 0 });
      w.right += right; w.wrong += wrong; w.last = day;
    }
    const mod = course.module(s.module);
    if (L && L.first) attempt(L.first, day, mod && mod.phase >= 3 ? "warmup" : "guided", s.id);
    return between(52, 64);
  }
  function practiceSession(s, day) {
    for (const pid of s.problems || []) {
      const a = attempt(pid, day, "practice", s.id);
      if (a) { d.insights[pid] = INSIGHTS[pid] || INSIGHTS.default; SP.addCards(d, ["ins:" + pid], day); }   // the debrief saves an insight card
    }
    return between(55, 62);
  }
  function checkSession(s, day) {
    for (const pid of s.problems || []) attempt(pid, day, "checkpoint", s.id, s.kind === "checkpoint" ? { outcome: "clean", minutes: 28 } : {});
    if (s.kind === "checkpoint") {
      d.sessions[s.id] = { passed: true };
      d.notes[s.id] = "Traced the recursion tree for fib(5) without help. Complexity: wrote T(n) = 2T(n/2) + n and got n log n. Lost five minutes on the base case of the timed problem: say the empty case out loud first.";
    }
    return s.kind === "checkpoint" ? 70 : 60;
  }
  const INSIGHTS = {
    P0287: { trigger: "Values 1..n in n + 1 slots, array read-only, O(1) space", technique: "Treat i → nums[i] as a linked list and find the cycle entry (Floyd)", invariant: "Slow moves one step, fast two; they meet inside the cycle", trap: "Sorting or a HashSet breaks the constraints" },
    P0128: { trigger: "Longest run of consecutive values, unsorted, O(n)", technique: "HashSet; start counting only at values whose predecessor is missing", invariant: "Each run is walked once, from its smallest value", trap: "Starting a walk from every value is O(n²) on long runs" },
    default: { trigger: "Read the constraints before choosing", technique: "Name the pattern, then write the invariant", invariant: "State what is true before each loop step", trap: "Off-by-one at the window or range ends" }
  };
  function moduleQuiz(mid, day) {
    const mc = course.moduleContent(mid), qs = mc && (Array.isArray(mc.quiz) ? mc.quiz : mc.quiz && mc.quiz.questions);
    if (!qs || !qs.length) return 0;
    const total = qs.length, score = total - between(1, 4);
    const rec = quizRecord(day, "20:10", total, score, between(540, 900));
    d.quizzes[mid] = [rec];
    if (mid === "m04") d.quizzes[mid].push(quizRecord(day, "20:30", rec.wrong.length, rec.wrong.length - 1, between(120, 240), { retry: true }));
    for (const k of rec.wrong.slice(0, mid === "m03" || mid === "m04" ? 2 : 1)) {
      const card = DSA.quiz.cardFor(qs[k]);
      SP.makeCard(d, { front: card.front, back: card.back, source: mid }, day);
    }
    return Math.round(rec.seconds / 60);
  }

  // ---------------------------------------------------------------- Saturday: weekly session and retry and repair
  function weekly(n, day) {
    const id = "wk-" + n, ch = PP.chooseMixed(d, C, id);
    let minutes = 5 + 10;                                     // the pattern drill and the debrief
    for (const pid of ch.problems) { const a = attempt(pid, day, "weekly", id); if (a) minutes += a.minutes; }
    const right = between(5, 8);
    d.sessions[id] = { status: "done", minutes: Math.min(75, minutes), startedAt: at(day, "10:00"), finishedAt: at(day, "11:10"), date: day, type: "mixed", problems: ch.problems, drill: { right, total: 8 } };
    d.quizzes["drill:weekly-" + n] = [{ at: at(day, "10:05"), score: right, total: 8, seconds: between(240, 300), wrong: [], miss: [], cx: right - int(2) }];
    d.quizzes["weekly-" + n] = [quizRecord(day, "17:30", 10, between(6, 9), between(420, 720))];
    addMinutes(day, d.sessions[id].minutes + 10);
  }
  function repair(n, day) {
    const id = "rp-" + n;
    let minutes = 0;
    for (const x of SP.dueCode(d, day).slice(0, 3)) {
      const m = between(12, 16), pass = r() < .75;
      SP.complete(d, x.id, { pass, hint: pass && r() < .2 ? 1 : 0, date: day, minutes: m });
      minutes += m;
    }
    minutes = Math.max(30, minutes + 15);                     // plus a tracing drill from the top defect
    const drills = DSA.learn && DSA.learn.tracingDrills ? DSA.learn.tracingDrills() : [];
    const drill = drills.length ? drills[(n * 7) % drills.length] : null;
    if (drill && drill.id) d.widgetLog["trace-drill/" + drill.id] = { right: between(3, 5), wrong: int(2), last: day, ok: true };
    d.sessions[id] = { status: "done", minutes, startedAt: at(day, "11:30"), finishedAt: at(day, "12:20"), date: day };
    addMinutes(day, minutes);
  }

  // ---------------------------------------------------------------- an ad-hoc mock and OA simulation, a contest
  // records shaped like the ones screens/mock.js and screens/oa.js save (session = the ad-hoc id)
  function mockOn(day) {
    const sid = "adhoc-" + Date.parse(at(day, "16:00"));
    const mk = PP.chooseMock(d, C, sid);
    if (mk.warmup) attempt(mk.warmup, day, "mock", sid, { outcome: "clean", minutes: 6 });
    for (const pid of mk.problems) attempt(pid, day, "mock", sid, { outcome: "hinted", minutes: 38, hint: 1, defect: "edge-case" });
    d.mocks.push({ id: "mk-" + int(1e6), date: day, format: "india-dsa", problems: mk.problems, warmup: mk.warmup || null,
      scores: { understanding: 3, approach: 2, code: 3, testing: 2, communication: 3 }, workingAt: 34,
      notes: "Clarified the input range first. Froze when asked for a test with duplicates: list the edge cases before coding.",
      repair: "Write three edge cases (empty, one element, duplicates) before coding.", session: sid, minutes: 45,
      startedAt: at(day, "16:00"), endedAt: at(day, "16:52") });
    addMinutes(day, 70);
  }
  function oaOn(day) {
    const sid = "adhoc-" + Date.parse(at(day, "11:00")), fmt = "codesignal";
    const oa = PP.chooseOA(d, C, sid, { format: fmt });
    const spent = {};
    const tasks = (oa.problems || []).map((pid, i) => {
      const p = course.problem(pid), total = Math.max(1, DSA.interview.expectedTotal(p) || 10);
      const passed = i < 2 ? total : i === 2 ? Math.max(0, total - 3) : Math.floor(total / 3);
      const pattern = "1".repeat(passed) + "0".repeat(total - passed), minutes = [9, 14, 24, 17][i] || 15;
      spent[pid] = minutes * 60;
      attempt(pid, day, "oa", sid, { outcome: passed === total ? "clean" : "failed", minutes, hint: 0, result: { passed, total, pattern, source: "local" }, timed: true });
      return { pid, passed, total, pattern };
    });
    d.oas.push({ id: "oa-" + int(1e6), date: day, format: fmt, problems: tasks, minutes: 64, session: sid, limit: 70,
      startedAt: at(day, "11:00"), endedAt: at(day, "12:04"), reason: "submit", spent });
    addMinutes(day, 70);
    d.contests.push({ date: day, site: "LeetCode", name: "Weekly Contest 435", rank: 6120, rating: 1496 });
  }

  // ---------------------------------------------------------------- the days
  let qi = 0;
  for (let day = seed.start; day < seed.today; day = U.addDays(day, 1)) {
    const week = 1 + Math.floor(U.diffDays(seed.start, day) / 7);
    if (missed.has(day)) continue;
    const rev = review(day);
    addMinutes(day, rev);
    if (U.dayKey(day) === "sat") { weekly(week, day); repair(week, day); continue; }
    const s = queue[qi++];
    let minutes = s.kind === "lesson" ? lessonSession(s, day) : s.kind === "practice" ? practiceSession(s, day) : checkSession(s, day);
    minutes = Math.max(minutes, rev + 40);
    d.sessions[s.id] = Object.assign({ status: "done", minutes, startedAt: at(day, "18:40"), finishedAt: at(day, "19:50"), date: day }, d.sessions[s.id]);
    addMinutes(day, minutes - rev);
    const mod = course.module(s.module);
    if (mod && mod.sessions[mod.sessions.length - 1] === s.id) addMinutes(day, moduleQuiz(mod.id, day));
    if (day === seed.mockDay) mockOn(day);
    if (day === seed.oaDay) oaOn(day);
  }

  // ---------------------------------------------------------------- his own bug, notes, projects, end-of-day notes
  const bugPid = d.attempts.find(a => a.defect === "off-by-one" && course.problem(a.problem))?.problem || "P0704";
  const cardId = SP.makeCard(d, { front: "Bug check: a loop over a window of size k ends where?", back: "At i = n − k inclusive: the last window starts at n − k. Write the bound from the last valid start, then test n = k.", source: bugPid }, "2027-01-17");
  d.bugLessons.push({ id: "bl-" + int(1e6), title: "The last window was never checked", problem: bugPid, line: 6,
    input: "nums = [1, 2, 3], k = 3", expected: "6", observed: "0", first: "for (int i = 0; i < n - k; i++)", cause: "The loop bound skips the window that starts at n − k.", fix: "for (int i = 0; i <= n - k; i++)",
    test: "n = k (one window) and k = 1", defect: "off-by-one",
    steps: [{ state: "n = 3, k = 3, i = 0", question: "Does the loop body run?", answer: "No: 0 < 0 is false, so no window is checked." }],
    card: cardId, createdAt: at("2027-01-17", "20:00") });
  d.notes["m05-l3"] = "Group Anagrams: the key is the sorted word, or a 26-count string for long words.\nMap.merge(key, 1, Integer::sum) for counting.";
  d.notes["m04-l2"] = "Trust the recursion: state what the call returns, check the base case, then check one step.";
  d.notes["m02-l4"] = "ArrayDeque for stacks and queues; never Stack. HashMap get/put O(1) average, TreeMap O(log n).";
  const p128 = d.problems.P0128; if (p128) p128.notes = "Only start a run at x when x − 1 is missing. HashSet<Integer> of all values first.";
  d.daily["2027-01-04"].note = "Started. The time ladder feels strict, which is the point.";
  d.daily["2027-01-29"].note = "Checkpoint passed. Base cases first next time.";
  d.daily["2027-02-03"].note = "Hash-map practice went well; Lesson 5.4 next.";
  d.projects.p1 = { done: { "ms:array": true }, notes: "" };
  d.projects.p3 = { done: { "ms:phase0": true }, notes: "" };
  d.last = { route: "#/today", scroll: 0 };
  d.updatedAt = at(U.addDays(seed.today, -1), "21:00");
  return DSA.store.migrate(JSON.parse(JSON.stringify(d)));
}

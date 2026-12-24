/* session.js · #/session/<id> (brief A5, B2, ARCHITECTURE §5): the steps of a session as a
 * checklist with a clock, the focus timer (DSA.ui.focusTimer) and Finish session, which logs
 * the minutes to sessions[id] and daily and moves the plan forward.
 * Structures: every session opens with the review block (up to 10 minutes: due cards, then due
 * idea retries; leftovers wait). Pattern lesson (lesson and trace, completion task, first
 * problem guided in Phases 0–2 or a warm-up from Phase 3), practice (one or two problems on the
 * time ladder, debrief), diagnostic and checkpoints (timed parts from their brief, problems in
 * checkpoint mode, a two-minute recorded explanation, "passing completes the phase"), weekly
 * mixed set (statement-to-pattern drill, 2–3 problems in weekly mode, a debrief that sorts each
 * miss into a defect category), weekly mock and OA simulation (their screens when registered,
 * else the chosen problems in mock and oa mode with a rubric or score), retry and repair (due
 * code retries, Tier 1–2 and oldest first, then a fresh variant or a tracing drill), interview
 * and maintenance sessions, placement checks for M1–M9 and the 15-minute catch-up review.
 * Step ticks live in sessions[id].steps; most steps also tick themselves from the evidence
 * (an attempt in this session, a finished retry, a completed lesson). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const PV = () => DSA.planView;

  // ================================================================ checkpoint parts (from the outline briefs)
  const SCENARIOS = [
    { q: "Fewest stops between two stations, every segment counted the same.", a: "BFS: all edges have the same weight, so the first time BFS reaches a station it has used the fewest segments. O(V + E)." },
    { q: "The cheapest fare between two stations; every segment has a positive fare in rupees.", a: "Dijkstra with a binary heap: non-negative weights, one source. O((V + E) log V)." },
    { q: "Fewest changes of train: staying on the same line costs 0, boarding another line costs 1.", a: "0-1 BFS with a deque (or Dijkstra): weights are only 0 and 1, so pushing 0-edges to the front keeps the deque sorted. O(V + E)." },
    { q: "Some segments carry a rebate (a negative fare), there is no negative cycle, and a ticket allows at most k segments.", a: "Bellman–Ford for k rounds, relaxing from the previous round's copy: it handles negative weights and the round limit is the segment limit. O(k · E)." },
    { q: "A printed table of travel times between every pair of 300 stations.", a: "Floyd–Warshall: all pairs, V = 300 gives 27 million steps, and the code is three loops. Dijkstra from every station also works on a sparse network." }
  ];
  const CP_PARTS = {
    "m01-diag": [
      { key: "trace", title: "One tracing task", minutes: 10, kind: "trace", text: "Trace a short program by hand and predict what it does before you run anything." },
      { key: "problems", title: "An easy and an easy-medium problem on the time ladder", minutes: 45, kind: "problems", each: [20, 25] },
      { key: "log", title: "Log both attempts with defect categories", minutes: 5, kind: "check", text: "In each problem's debrief, choose the defect category of every miss. These results seed your first retry queue and the weakest-pattern list." }
    ],
    "m04-cp": [
      { key: "test", title: "The Phase 0 test: tracing, complexity, Java pitfalls", minutes: 20, kind: "quiz", quizzes: ["m02", "m03", "m04"], text: "Twenty minutes, closed book: trace two short programs, derive the cost of two loops and one recursion, and spot the Java pitfalls (overflow, integer division, Integer with ==)." },
      { key: "problems", title: "One timed easy-medium problem", minutes: 30, kind: "problems" },
      { key: "writeup", title: "A 10-minute write-up", minutes: 10, kind: "text", prompt: "The six questions, the invariant, the complexity, and the tests you chose before running." }
    ],
    "m09-cp": [
      { key: "problems", title: "Two unnamed easy-medium problems in 40 minutes", minutes: 40, kind: "problems", together: true },
      { key: "templates", title: "Two of the three templates from a blank editor in 10 minutes", minutes: 10, kind: "editor", patterns: ["two-pointers", "sliding-window", "binary-search"], text: "Two pointers, sliding window, binary search: write two of them from memory, with the invariant as a comment." },
      { key: "debrief", title: "A 10-minute debrief", minutes: 10, kind: "text", prompt: "For each problem: the cue that named the technique, the invariant, and the first wrong state of any miss." }
    ],
    "m13-cp": [
      { key: "problems", title: "Two timed problems in 40 minutes", minutes: 40, kind: "problems", together: true },
      { key: "build", title: "A deque or a binary heap from scratch, with tests, in 20 minutes", minutes: 20, kind: "editor", text: "Build the one you have not built for the P1 library yet, then test it against ArrayDeque or PriorityQueue on random operations." }
    ],
    "m17-cp": [
      { key: "problems", title: "Two timed problems in 45 minutes: a tree recursion and a backtracking problem", minutes: 45, kind: "problems", together: true },
      { key: "trace", title: "A hand trace that explains a recursion's return value (15 minutes)", minutes: 15, kind: "text", prompt: "Take a tree of five nodes. For each call, write what it returns and how the parent combines its children's results." }
    ],
    "m20-cp": [
      { key: "problems", title: "Two timed problems in 45 minutes: one needs graph modelling, one a shortest path", minutes: 45, kind: "problems", together: true },
      { key: "choice", title: "A shortest-path algorithm for five scenarios, with reasons (15 minutes)", minutes: 15, kind: "scenarios", prompt: "Name the algorithm for each scenario and give the reason in one line." }
    ],
    "m23-cp": [
      { key: "design", title: "One DP designed from scratch in 30 minutes, written before any code", minutes: 30, kind: "text", problemIndex: 0, prompt: "State in words, transition, base cases, evaluation order and where the answer is. Then code it." },
      { key: "problems", title: "One timed greedy or backtracking problem in 20 minutes", minutes: 20, kind: "problems", from: 1 }
    ]
  };
  // The scenarios come from the module page (src/content/modules/m20/module.js) when it defines
  // them, so the session and the page always show the same five; the built-in list is a fallback.
  // Scenario text is authored HTML, so it is inserted with html.raw like other content.
  function scenarioBlock() {
    const mod = DSA.C.modules && DSA.C.modules.m20;
    const list = (mod && Array.isArray(mod.checkpointScenarios) && mod.checkpointScenarios.length) ? mod.checkpointScenarios : SCENARIOS;
    return html`<ol class="ss-scenarios">${list.map(s => html`<li>${raw(s.q)}</li>`)}</ol><details class="disclosure"><summary>${ui.icon("chevron")}Compare with a model answer</summary><ol class="ss-scenarios">${list.map(s => html`<li>${raw(s.a)}</li>`)}</ol></details>`;
  }
  const DIM_ANCHORS = ["1 · not yet", "2 · partly", "3 · solid", "4 · strong"];

  // ================================================================ helpers
  const routeExists = name => DSA.router.routes().includes(name);
  const data = () => DSA.store.data;
  const attemptsIn = (pid, sid) => (data().attempts || []).filter(a => a && a.problem === pid && a.sessionId === sid);
  const solved = a => a && (a.outcome === "clean" || a.outcome === "hinted");
  const OUTCOME = { clean: "Clean solve", hinted: "Solved with hints", read: "Read the solution", failed: "Failed" };
  const plabel = pid => { const p = DSA.course.problem(pid); return p ? [p.source, p.title].filter(Boolean).join(" · ") : pid; };
  const pdiff = pid => { const p = DSA.course.problem(pid); return p ? [p.difficulty, p.minutes ? p.minutes + " min" : null].filter(Boolean).join(" · ") : ""; };
  const defects = () => (DSA.C.taxonomy && DSA.C.taxonomy.defects) || [];
  const isWeekend = date => ["sat", "sun"].includes(U.dayKey(date));
  const href = id => "#/session/" + encodeURIComponent(id);
  const mod = mid => DSA.course.module(mid);

  /** A problem link in a mode for this session, with its status and attempts. */
  function problemItem(pid, mode, sid, opts = {}) {
    const atts = attemptsIn(pid, sid);
    const last = atts[atts.length - 1];
    const st = last ? ui.badge(OUTCOME[last.outcome] || "Logged", solved(last) ? "ok" : "warn", { icon: solved(last) ? "check" : "alert" }) : ui.badge("Not started", "neutral");
    return html`<li class="ss-prob" data-testid="session-problem" data-pid="${pid}" data-mode="${mode}">
      <div class="ss-prob-main"><a href="#/problem/${pid}/${mode}/${encodeURIComponent(sid)}" data-testid="session-problem-link">${opts.label || plabel(pid)}</a>
        <span class="muted small">${opts.meta != null ? opts.meta : pdiff(pid)}${last ? html` · ${U.formatMinutes(last.minutes || 0)}${last.hint ? ` · hint ${last.hint}` : ""}` : ""}</span></div>${st}</li>`;
  }
  /** A two-minute countdown (recorded explanation, say it aloud). */
  const countdown = (key, seconds = 120, label = "Two-minute timer") => html`<div class="ss-countdown" data-countdown="${seconds}" data-key="${key}"><span class="ss-countdown-time" role="timer" aria-label="${label}">${U.formatClock(seconds)}</span><button type="button" class="btn btn-secondary btn-sm" data-cd="start">${ui.icon("play")}<span>Start</span></button><button type="button" class="btn btn-ghost btn-sm" data-cd="reset">${ui.icon("reset")}Reset</button></div>`;
  /** A pass / not yet self-check stored as steps["<key>:pass"] or steps["<key>:fail"]. */
  function selfCheck(S, key, passLabel, failLabel) {
    const st = S.steps;
    const v = st[key + ":pass"] ? "pass" : st[key + ":fail"] ? "fail" : "";
    return html`<fieldset class="ss-self" data-self="${key}"><legend class="label">Self-check</legend><div class="seg seg-sm">
      <label class="seg-opt"><input type="radio" name="sc-${key}" value="pass"${v === "pass" ? raw(" checked") : ""} data-self-key="${key}" data-testid="self-${key}-pass"><span>${ui.icon("check")}${passLabel || "Passed"}</span></label>
      <label class="seg-opt"><input type="radio" name="sc-${key}" value="fail"${v === "fail" ? raw(" checked") : ""} data-self-key="${key}" data-testid="self-${key}-fail"><span>${ui.icon("x")}${failLabel || "Not yet"}</span></label></div></fieldset>`;
  }
  const selfValue = (S, key) => (S.steps[key + ":pass"] ? true : S.steps[key + ":fail"] ? false : null);

  // ================================================================ step builders
  function reviewStep(S, budget = 10) {
    const rb = DSA.plan.reviewBlock(S.date, budget);
    const nothing = !rb.cardsDue && !rb.ideaDue;
    const ideaLinks = rb.idea.map(r => html`<li><a href="#/problem/${r.problem}/idea/${encodeURIComponent(S.id)}" data-testid="review-idea">${plabel(r.problem)}</a> <span class="muted small">· idea retry, about 3 minutes · due ${U.relDay(r.due, S.date)}</span></li>`);
    const body = nothing ? html`<p class="mb-0">Nothing is due. Go straight to the next step.</p>` : html`
      ${rb.cards.length ? html`<p>${ui.icon("practice")} <b>${U.plural(rb.cards.length, "flashcard")}</b> of ${rb.cardsDue} due fit in this block (about ${U.plural(Math.max(1, Math.ceil(rb.cards.length / 2)), "minute")}). <a class="btn btn-secondary btn-sm" href="#/review" data-testid="review-cards">Review cards</a></p>` : ""}
      ${rb.idea.length ? html`<p class="mb-2">Then the idea retries: state the pattern, the invariant or DP state and the complexity from the statement alone.</p><ul class="list-plain ss-links" role="list">${ideaLinks}</ul>` : ""}
      ${rb.cardsLeft || rb.ideaLeft ? html`<p class="muted small mb-0" data-testid="review-leftovers">${[rb.cardsLeft ? U.plural(rb.cardsLeft, "card") : null, rb.ideaLeft ? U.plural(rb.ideaLeft, "idea retry", "idea retries") : null].filter(Boolean).join(" and ")} wait for the next session. Nothing is dropped.</p>` : ""}`;
    return { key: "review", title: "Review block", minutes: nothing ? 0 : Math.max(2, Math.min(budget, rb.minutes || budget)), body, auto: nothing, autoText: "Nothing due" };
  }
  function explainStep(S, key = "explain", title = "A recorded explanation (two minutes)") {
    return { key, title, minutes: 2, body: html`<p>Explain one solution aloud for two minutes and record it (your phone's voice recorder is fine): the idea, the invariant, the complexity, and the test you would run first. Play it back once.</p>${countdown(key)}` };
  }
    // A practice session also points at its module's lab, which runs one practice problem end to end.
  const labLink = mid => {
    const mc = DSA.C.modules && DSA.C.modules[mid];
    return mc && mc.lab ? html`<p class="muted small" data-testid="session-lab-link">${ui.icon("terminal")} The module lab runs a practice problem end to end on your machine: <a href="#/learn/${mid}#lab">${mc.lab.title || "Module lab"}</a>.</p>` : "";
  };
const anchorLink = (mid, lid, part, label) => html`<a class="btn btn-secondary btn-sm" href="#/learn/${mid}/${lid}${part ? "#" + part : ""}" data-testid="lesson-link-${part || "lesson"}">${label}</a>`;

  function lessonSteps(S) {
    const lid = S.id, l = DSA.course.lesson(lid) || {}, mid = S.info.module, m = mod(mid) || {};
    const L = (data().lessons || {})[lid] || {};
    const early = (m.phase || 0) <= 2;
    const first = l.first;
    const firstAtts = first ? (data().attempts || []).filter(a => a && a.problem === first && (a.sessionId === S.id || a.mode === (early ? "guided" : "warmup"))) : [];
    const steps = [reviewStep(S)];
    steps.push({ key: "lesson", title: "Lesson with the trace", minutes: 25, auto: !!(L.done || (L.trace && L.trace.done)), autoText: "Trace done",
      body: html`<p>${l.brief || "Read the lesson, then run the prediction-first trace: predict each step before it is revealed."}</p><p class="btn-row mb-0">${anchorLink(mid, lid, "", html`${ui.icon("learn")}Open the lesson`)}${anchorLink(mid, lid, "trace", html`${ui.icon("step")}Go to the trace`)}</p>` });
    steps.push({ key: "completion", title: "Completion task", minutes: 10, auto: !!(L.completion && L.completion.done), autoText: "Completed",
      body: html`<p>The Parsons or fill-the-blank version of the template. Its distractors are real bugs: read each line before you place it.</p><p class="mb-0">${anchorLink(mid, lid, "completion", html`${ui.icon("code")}Go to the completion task`)}</p>` });
    if (first) steps.push({ key: "first", title: early ? "First problem, guided" : "Warm-up problem", minutes: 15, auto: firstAtts.length > 0, autoText: "Attempt logged",
      body: html`<p>${early ? "A worked start: hint 1 and the first solution step are shown. Finish the rest yourself and ask for more help only when you need it." : "Unguided: a 15-minute cap and one hint at 10 minutes."}</p><ul class="list-plain ss-probs" role="list">${problemItem(first, early ? "guided" : "warmup", S.id)}</ul>` });
    steps.push({ key: "complete", title: "Mark the lesson complete", minutes: 0, auto: !!(L.done || L.testedOut), autoText: L.testedOut ? "Tested out" : "Marked complete",
      body: html`<p class="mb-0">On the lesson page, <b>Mark complete</b> adds the lesson's cards to your review deck.</p>` });
    return steps;
  }
  function practiceSteps(S) {
    const o = S.info.outline || {};
    const ps = o.problems || [];
    const two = ps.length > 1;
    const steps = [reviewStep(S)];
    const done = ps.filter(pid => attemptsIn(pid, S.id).length).length;
    steps.push({ key: "problems", title: two ? "Two shorter problems on the time ladder" : "One problem on the time ladder", minutes: 40, auto: ps.length > 0 && done === ps.length, autoText: "Attempts logged",
      body: html`<p>${o.brief || ""}</p><p class="muted small">${isWeekend(S.date) ? "At the weekend the 60-minute hard cap applies." : "On a weekday the attempt stops at 40 minutes and the solution protocol takes over."} Hints appear at 20, 28 and 33 minutes; asking early is logged.${two ? " About 20 minutes each." : ""}</p><ul class="list-plain ss-probs" role="list">${ps.map(pid => problemItem(pid, "practice", S.id))}</ul>${labLink(S.module || (o && o.module) || String(S.id).slice(0, 3))}` });
    steps.push({ key: "debrief", title: "Debrief", minutes: 10, auto: ps.length > 0 && done === ps.length, autoText: "Debrief saved",
      body: html`<p>On the problem page: log the outcome, the defect category, the insight card, then explain the solution aloud for two minutes.</p>${countdown("debrief-aloud", 120, "Explain-aloud timer")}` });
    return steps;
  }
  function checkpointSteps(S) {
    const o = S.info.outline || {};
    const ps = o.problems || [];
    const parts = CP_PARTS[S.id] || [{ key: "problems", title: "The timed problems", minutes: 30 * Math.max(1, ps.length), kind: "problems", together: true }];
    const steps = [reviewStep(S, 5)];
    for (const part of parts) {
      if (part.kind === "problems") {
        const list = ps.slice(part.from || 0);
        const done = list.filter(pid => attemptsIn(pid, S.id).length).length;
        const each = part.each || [];
        steps.push({ key: part.key, title: part.title, minutes: part.minutes, auto: list.length > 0 && done === list.length, autoText: "Attempts logged",
          body: html`<p>${part.together ? `One clock for the set: ${part.minutes} minutes.` : "Timed, on the time ladder."} The pattern stays hidden until you submit.</p><ul class="list-plain ss-probs" role="list">${list.map((pid, i) => problemItem(pid, "checkpoint", S.id, { meta: each[i] ? `${each[i]} minutes · ${(DSA.course.problem(pid) || {}).difficulty || ""}` : null }))}</ul>` });
      } else if (part.kind === "trace") {
        const tr = ((DSA.C.drills && DSA.C.drills.tracing) || []).find(t => t.module === S.info.module) || null;
        steps.push({ key: part.key, title: part.title, minutes: part.minutes,
          body: html`<p>${part.text}</p><p class="mb-0">${tr ? html`<a class="btn btn-secondary btn-sm" href="#/practice/trace/${tr.id}">${ui.icon("step")}${tr.title || "Open the tracing drill"}</a>` : html`<a class="btn btn-secondary btn-sm" href="#/bugs/lc34-midpoint">${ui.icon("bug")}Trace your own LeetCode 34 bug</a>`}</p>` });
      } else if (part.kind === "quiz") {
        const have = (part.quizzes || []).filter(q => DSA.C.modules && DSA.C.modules[q] && DSA.C.modules[q].quiz);
        steps.push({ key: part.key, title: part.title, minutes: part.minutes,
          body: html`<p>${part.text}</p>${have.length ? html`<p class="btn-row mb-0">${have.map(q => html`<a class="btn btn-secondary btn-sm" href="#/quiz/${q}">${ui.icon("practice")}M${q.slice(1).replace(/^0/, "")} quiz</a>`)}</p>` : ""}${selfCheck(S, part.key)}` });
      } else if (part.kind === "text" || part.kind === "scenarios") {
        const pid = part.problemIndex != null ? ps[part.problemIndex] : null;
        steps.push({ key: part.key, title: part.title, minutes: part.minutes, auto: pid ? attemptsIn(pid, S.id).length > 0 : false, autoText: "Attempt logged",
          body: html`${part.kind === "scenarios" ? scenarioBlock() : ""}
            ${ui.field({ id: "ss-text-" + part.key, type: "textarea", rows: 5, label: part.prompt || "Your write-up", hint: "Saved in Notes with this session.", value: (data().notes || {})[S.id] || "", attrs: { "data-note": S.id, "data-testid": "session-writeup", maxlength: 4000 } })}
            ${pid ? html`<ul class="list-plain ss-probs" role="list">${problemItem(pid, "checkpoint", S.id)}</ul>` : ""}${selfCheck(S, part.key, "Done", "Not yet")}` });
      } else if (part.kind === "editor") {
        steps.push({ key: part.key, title: part.title, minutes: part.minutes, body: html`<p>${part.text || ""}</p>${editorSlot(S, part)}${selfCheck(S, part.key, "Correct, edge cases included", "Not yet")}` });
      } else if (part.kind === "check") {
        steps.push({ key: part.key, title: part.title, minutes: part.minutes, body: html`<p class="mb-0">${part.text}</p>` });
      }
    }
    steps.push(explainStep(S));
    if (S.info.kind === "checkpoint") steps.push(resultStep(S, ps));
    return steps;
  }
  function resultStep(S, ps) {
    const solvedN = ps.filter(pid => attemptsIn(pid, S.id).some(solved)).length;
    const ph = DSA.course.phase(S.info.phase);
    const passed = S.rec && S.rec.passed;
    return { key: "result", title: "The result: passing completes the phase", minutes: 0, auto: !!passed, autoText: "Passed",
      body: html`<p>${ps.length ? html`${U.plural(solvedN, "problem")} of ${ps.length} solved in this session. ` : ""}When you finish, say whether you passed. Passing completes Phase ${S.info.phase}${ph ? ` (${ph.title})` : ""}; if not yet, the plan moves on and you can retake the checkpoint at any time.</p>${passed ? ui.callout("ok", html`<p class="mb-0">Passed${S.rec.date ? ` on ${U.fmtDate(S.rec.date)}` : ""}.</p>`, { title: "Phase complete" }) : ""}` };
  }
  /** The blank editor of a template or build part (draft in IndexedDB, compared with the lesson template on request). */
  function editorSlot(S, part) {
    const lessons = (part.patterns || []).map(p => DSA.course.sessions().find(s => s.kind === "lesson" && s.pattern === p)).filter(Boolean);
    const tpls = lessons.map(s => { const l = DSA.course.lesson(s.id); const f = l && l.content && l.content.template && l.content.template.file; return f && DSA.C.files && DSA.C.files[f] ? { lesson: s, code: DSA.C.files[f] } : { lesson: s, code: null }; });
    return html`<div class="ss-editor" data-editor="${part.key}" data-testid="session-editor" data-no-enhance></div>
      ${tpls.length ? html`<details class="disclosure ss-compare"><summary>${ui.icon("chevron")}Compare with the lesson templates</summary>${tpls.map(t => html`<h3 class="h-sm mt-2">Lesson ${t.lesson.num} ${t.lesson.title}</h3>${t.code ? ui.codeBlock(t.code, "java", { copy: false }) : html`<p class="muted small">This lesson's template page is not written yet: compare with <a href="#/learn/${t.lesson.module}/${t.lesson.id}">the lesson</a> when it is.</p>`}`)}</details>` : ""}`;
  }

  // ------------------------------------------------------------ weekly, interview and maintenance sessions
  function drillStep(S) {
    const n = S.info.week || 0;
    const setId = S.info.kind === "weekly" ? "weekly-" + n : S.id;      // interview sessions get their own cards
    const cards = ((DSA.C.drills && DSA.C.drills.patternCards) || []);
    const runs = S.info.kind === "weekly" ? (data().quizzes || {})["drill:" + setId] || [] : [];   // #/drill records its sets here
    const last = runs.length ? runs[runs.length - 1] : null;
    const done = (S.rec && S.rec.drill) || (last ? { right: +last.score || 0, total: +last.total || 0 } : null);
    let body;
    if (routeExists("drill") && S.info.kind === "weekly") body = html`<p>Eight short statements: name the pattern and the target complexity for each, then see the cue that should have triggered it.</p><p class="mb-0"><a class="btn btn-secondary btn-sm" href="#/drill/${setId}" data-testid="drill-link">${ui.icon("bolt")}Start the drill</a></p>`;
    else if (cards.length) body = html`<p>Eight short statements: name the pattern and the target complexity for each, then see the cue that should have triggered it.</p><div class="ss-drill" data-testid="inline-drill" data-set="${setId}"></div>`;
    else body = html`<p class="mb-0">The statement-to-pattern cards are not in this build yet. For five minutes, take three problems you solved this week and say the cue in each statement that names its pattern.</p>`;
    return { key: "drill", title: "Statement-to-pattern drill", minutes: 5, auto: !!done, autoText: done ? `${done.right} of ${done.total} right` : "", body };
  }
  function setSteps(S, ch, mode) {
    const ps = ch.problems || [];
    const attempted = ps.filter(pid => attemptsIn(pid, S.id).length).length;
    const misses = [];
    for (const pid of ps) for (const a of attemptsIn(pid, S.id)) if (a.outcome !== "clean") misses.push(a);
    const sorted = misses.filter(a => a.defect).length;
    const debriefRows = ps.map(pid => {
      const atts = attemptsIn(pid, S.id), a = atts[atts.length - 1];
      const p = DSA.course.problem(pid) || {};
      const pats = a ? (p.patterns || []).map(x => DSA.course.patternName(x)).join(", ") : "";
      return html`<li class="ss-debrief-row" data-pid="${pid}"><div class="grow"><b>${plabel(pid)}</b><span class="muted small"> · ${a ? `${OUTCOME[a.outcome] || a.outcome}, ${U.formatMinutes(a.minutes || 0)}` : "not attempted yet"}</span>
        ${a ? html`<p class="small mb-0">Pattern: <span data-testid="revealed-pattern">${pats || "not tagged"}</span></p>` : html`<p class="small muted mb-0">The pattern is shown after you submit.</p>`}</div>
        ${a && a.outcome !== "clean" ? html`<div class="field ss-defect"><label class="label small" for="df-${a.id}">Defect category</label><div class="select-wrap"><select class="select" id="df-${a.id}" data-defect="${a.id}" data-testid="debrief-defect"><option value="">Choose…</option>${defects().map(d => html`<option value="${d.id}"${a.defect === d.id ? raw(" selected") : ""}>${d.label}</option>`)}</select>${ui.icon("chevron")}</div></div>` : a ? ui.badge("No miss", "ok", { icon: "check" }) : ""}</li>`;
    });
    const total = ps.reduce((m, pid) => m + ((DSA.course.problem(pid) || {}).minutes || 25), 0);
    return [
      { key: "set", title: `A timed set of ${ps.length || "2–3"} unnamed problems`, minutes: Math.max(45, Math.min(55, total || 50)), auto: ps.length > 0 && attempted === ps.length, autoText: "All attempted",
        body: html`${ch.note ? ui.callout("info", html`<p class="mb-0">${ch.note}</p>`) : ""}<p>About ${U.formatMinutes(Math.max(45, Math.min(55, total || 50)))} for the set. The pattern labels stay hidden until you submit each one: choosing the technique is the skill.</p><ul class="list-plain ss-probs" role="list">${ps.map((pid, i) => problemItem(pid, mode, S.id, { label: `Problem ${i + 1}: ${plabel(pid)}` }))}</ul>` },
      { key: "debrief", title: "Debrief: sort each miss into a defect category", minutes: 10, auto: attempted === ps.length && ps.length > 0 && sorted === misses.length, autoText: misses.length ? "Misses sorted" : "No misses",
        body: html`<p>Every attempt that was not a clean solve gets one defect category. The Pareto in the attempt log grows from these.</p><ul class="list-plain ss-debrief" role="list" data-testid="set-debrief">${debriefRows}</ul>` }
    ];
  }
  function mockSteps(S, ch) {
    const sid = S.id;
    if (routeExists("mock")) return [{ key: "mock", title: "Mock interview", minutes: 70, body: html`<p>A warm-up problem, one round in the chosen format, then scoring on the rubric.</p><p class="mb-0"><a class="btn btn-primary btn-sm" href="#/mock/${encodeURIComponent(sid)}" data-testid="mock-link">${ui.icon("interview")}Open the mock</a></p>` }];
    const ps = ch.problems || [];
    const saved = (data().mocks || []).find(m => m && m.session === sid);
    const dims = DSA.metrics.DIMS.map(dd => { const r = DSA.C.interview && DSA.C.interview.rubric && (DSA.C.interview.rubric.dimensions || []).find(x => x.id === dd.id); return { id: dd.id, label: (r && r.label) || dd.label, anchors: (r && r.anchors) || DIM_ANCHORS }; });
    const form = html`<form class="form ss-rubric" data-testid="mock-rubric" novalidate>
      <div class="grid ss-rubric-grid">${dims.map(dm => ui.field({ id: "rb-" + dm.id, type: "select", label: dm.label, value: saved ? String(saved.scores[dm.id] || "") : "", options: [{ value: "", label: "Score…" }].concat(dm.anchors.map((a, i) => ({ value: String(i + 1), label: a }))), attrs: { "data-dim": dm.id } }))}</div>
      <div class="field-row">${ui.field({ id: "rb-working", type: "number", label: "Minutes to a working solution", value: saved && saved.workingAt != null ? saved.workingAt : "", attrs: { min: 0, max: 120, inputmode: "numeric" } })}</div>
      <button type="submit" class="btn btn-secondary" data-testid="mock-save">${ui.icon("check")}${saved ? "Update the scores" : "Save the scores"}</button>${saved ? html` <span class="small ok-text" data-testid="mock-saved">${ui.icon("check")}Saved</span>` : ""}</form>`;
    return [
      { key: "mock", title: "The mock round", minutes: 50, auto: ps.length > 0 && ps.every(pid => attemptsIn(pid, sid).length), autoText: "Attempted",
        body: html`${DSA.problemPage && DSA.problemPage.integrity ? DSA.problemPage.integrity() : ""}<p>Think aloud the whole time: clarify, give examples, state the brute force, improve it, code, test aloud and give the complexity. The clock cannot be paused and paste is blocked.</p>
          <ul class="list-plain ss-probs" role="list">${ch.warmup ? problemItem(ch.warmup, "practice", sid, { label: `Warm-up (5 minutes): ${plabel(ch.warmup)}` }) : ""}${ps.map(pid => problemItem(pid, "mock", sid))}</ul>` },
      { key: "score", title: "Score yourself on the rubric", minutes: 10, auto: !!saved, autoText: "Scores saved", body: html`<p>Five dimensions, 1 to 4, plus the time to a working solution. Be strict: the trend matters more than the number.</p>${form}` }
    ];
  }
  function oaSteps(S, ch, fixed) {
    const sid = S.id;
    if (routeExists("oa")) return [{ key: "oa", title: "OA simulation", minutes: S.info.minutes || 90, body: html`<p>Real conditions: a fixed clock, standard input, hidden tests, partial credit, plain mode.</p><p class="mb-0"><a class="btn btn-primary btn-sm" href="#/oa/${encodeURIComponent(sid)}" data-testid="oa-link">${ui.icon("shield")}Open the OA simulation</a></p>` }];
    const ps = ch.problems || [];
    const saved = (data().oas || []).find(o => o && o.session === sid);
    const rules = (DSA.C.interview && DSA.C.interview.oaRules) || ["A fixed clock that cannot be paused", "Input from standard input where the problem is judge-style", "Hidden edge-case and performance tests; partial credit per passed test", "Plain mode: no autocomplete, no paste", "Honour system: no other tabs, no AI assistants"];
    const fmt = (DSA.plan.OA_FORMATS.find(f => f.id === (ch.format || S.info.format)) || {});
    return [
      { key: "oa", title: `${fmt.title || "OA simulation"}${fixed ? " (fixed problems)" : ""}`, minutes: S.info.minutes || fmt.minutes || 90, auto: ps.length > 0 && ps.every(pid => attemptsIn(pid, sid).length), autoText: "Attempted",
        body: html`${DSA.problemPage && DSA.problemPage.integrity ? DSA.problemPage.integrity() : ""}<ul class="ss-rules">${rules.map(r => html`<li>${r}</li>`)}</ul><p>${U.formatMinutes(S.info.minutes || fmt.minutes || 90)} for ${U.plural(ps.length, "problem")}, in any order. Paste the RESULT line of each local run so partial scores count.</p><ul class="list-plain ss-probs" role="list">${ps.map((pid, i) => problemItem(pid, "oa", sid, { label: `Task ${i + 1}: ${plabel(pid)}` }))}</ul>` },
      { key: "score", title: "Save the OA score", minutes: 2, auto: !!saved, autoText: saved ? `Saved: ${saved.problems.reduce((a, p) => a + (+p.passed || 0), 0)} of ${saved.problems.reduce((a, p) => a + (+p.total || 0), 0)} tests` : "",
        body: html`<p>The score adds up the verified RESULT lines (passed of total tests); a self-checked task counts as 1 of 1 when solved.</p><button type="button" class="btn btn-secondary" data-act="oa-save" data-testid="oa-save">${ui.icon("check")}${saved ? "Update the score" : "Save the score"}</button>` }
    ];
  }
  function weeklySteps(S) {
    const ch = DSA.plan.choose(S.id);
    const type = ch.type;
    const steps = [reviewStep(S, 5)];                  // retry and repair on the same day has its own review block
    if (type !== "revision") steps.push(drillStep(S));
    if (type === "mock") steps.push(...mockSteps(S, ch));
    else if (type === "oa") { steps.push(...oaSteps(S, ch)); if (!routeExists("oa")) steps.push(setSteps(S, ch, "oa")[1]); }
    else steps.push(...setSteps(S, ch, "weekly"));
    return steps;
  }
  function revisionSteps(S) {
    const weak = DSA.metrics.weakest({ limit: 3 });
    const sheets = weak.map(w => { const l = DSA.course.sessions().find(s => s.kind === "lesson" && s.pattern === w.pattern); return { w, l }; });
    return [reviewStep(S, 15),
      { key: "rev-mode", title: "Revision mode on", minutes: 1, auto: !!data().settings.revision, autoText: "On", body: html`<p>Revision mode shows only the interview answers, traps, key tables, quick recalls and cheat sheets.</p><button type="button" class="btn btn-secondary btn-sm" data-act="revision" aria-pressed="${String(!!data().settings.revision)}">${ui.icon("bolt")}${data().settings.revision ? "Revision mode is on" : "Turn on revision mode"}</button>` },
      { key: "sheets", title: "Cheat sheets for your weakest patterns", minutes: 20, body: weak.length ? html`<ul class="list-plain ss-links" role="list">${sheets.map(({ w, l }) => html`<li><a href="#/atlas/${w.pattern}">${w.name}</a>${l ? html` · <a href="#/reference/${l.module}">M${l.moduleNum} cheat sheet</a> · <a href="#/learn/${l.module}/${l.id}">lesson ${l.num}</a>` : ""}</li>`)}</ul>` : html`<p class="mb-0">No weak pattern yet. Read the <a href="#/reference">cheat sheets</a> of the last two modules.</p>` },
      { key: "aloud", title: "Say three solutions aloud", minutes: 15, body: html`<p>Pick three problems you solved this month. For each: the cue, the invariant, the complexity, in two minutes.</p>${countdown("aloud")}` }];
  }
  function repairSteps(S) {
    const rp = DSA.plan.repair(S.date, S.info.minutes || 60, S.id);
    const doneHere = rp.doneToday.length || !(S.rec && S.rec.date) ? rp.doneToday : (data().retries || []).filter(r => r && r.kind === "code" && r.status && r.doneAt === S.rec.date);
    const row = r => html`<li class="ss-prob" data-testid="repair-retry" data-retry="${r.id}"><div class="ss-prob-main"><a href="#/problem/${r.problem}/code/${encodeURIComponent(S.id)}">${plabel(r.problem)}</a><span class="muted small">Tier ${r.tier < 5 ? r.tier : "?"} · due ${U.fmtShort(r.due)}${r.overdue ? ` (${U.plural(r.overdue, "day")} overdue)` : ""} · 12–15 minutes</span></div>${ui.badge("Due", "warn", { icon: "clock" })}</li>`;
    const doneRow = r => html`<li class="ss-prob"><div class="ss-prob-main"><span>${plabel(r.problem)}</span><span class="muted small">code retry ${r.status === "pass" ? "passed" : "failed"}</span></div>${ui.badge(r.status === "pass" ? "Passed" : "Failed", r.status === "pass" ? "ok" : "bad", { icon: r.status === "pass" ? "check" : "x" })}</li>`;
    const steps = [reviewStep(S, 5)];
    steps.push({ key: "code", title: rp.fit.length ? `Code retries from a blank editor (${rp.fit.length})` : "Code retries from a blank editor", minutes: Math.max(12, Math.round((rp.fit.length + doneHere.length) * 13.5)) || 12, auto: !rp.fit.length, autoText: doneHere.length ? `${doneHere.length} done` : "None due",
      body: html`<p>Tier 1–2 first, oldest first, about 12–15 minutes each: a blank editor, then the harness.</p>
        ${doneHere.length ? html`<ul class="list-plain ss-probs" role="list">${doneHere.map(doneRow)}</ul>` : ""}
        ${rp.fit.length ? html`<ul class="list-plain ss-probs" role="list" data-testid="repair-fit">${rp.fit.map(row)}</ul>` : html`<p class="mb-0">${rp.due.length ? "That is today's share: the rest wait in the backlog below." : `No code retry is due.${doneHere.length ? "" : " Use the time for the fresh variant below."}`}</p>`}
        ${rp.backlog.length ? html`<details class="disclosure mt-3" data-testid="repair-backlog"><summary>${ui.icon("chevron")}Backlog: ${U.plural(rp.backlog.length, "more code retry", "more code retries")}, by tier and age</summary><ul class="list-plain ss-probs" role="list">${rp.backlog.map(row)}</ul><p class="muted small mb-0">They wait for later Saturdays and maintenance mode. Nothing is dropped.</p></details>` : ""}` });
    let body;
    if (rp.variant) body = html`<p>A fresh variant of a pattern you missed recently: <b>${DSA.course.patternName(rp.variant.pattern)}</b>.</p><ul class="list-plain ss-probs" role="list">${problemItem(rp.variant.problem, "practice", S.id)}</ul>`;
    else if (rp.drill) body = html`<p>A tracing drill for your top defect category, <b>${DSA.metrics.defectLabel(rp.defect)}</b>.</p><p class="mb-0"><a class="btn btn-secondary btn-sm" href="#/practice/trace/${rp.drill.id}">${ui.icon("step")}${rp.drill.title || "Open the tracing drill"}</a></p>`;
    else if (rp.defect) body = html`<p class="mb-0">Your top defect category is <b>${DSA.metrics.defectLabel(rp.defect)}</b>. Open the <a href="#/practice/defect/${rp.defect}">find-the-bug and tracing drills</a> for it.</p>`;
    else body = html`<p class="mb-0">No misses to repair yet. Pick one unseen problem from the <a href="#/problems?status=new">bank</a> in a pattern you covered last week.</p>`;
    steps.push({ key: "variant", title: "A fresh variant or a tracing drill", minutes: 15, auto: rp.variant ? attemptsIn(rp.variant.problem, S.id).length > 0 : false, autoText: "Attempt logged", body });
    return steps;
  }
  function maintenanceSteps(S) {
    const ch = DSA.plan.choose(S.id);
    const top = DSA.metrics.pareto().rows[0];
    return [reviewStep(S),
      { key: "fresh", title: "Fresh extra-bank problems for your weakest patterns", minutes: 30, auto: (ch.problems || []).length > 0 && ch.problems.every(pid => attemptsIn(pid, S.id).length), autoText: "Attempted",
        body: html`<p>${ch.weak && ch.weak.length ? html`Chosen for your weakest patterns (${ch.weak.slice(0, 3).map(p => DSA.course.patternName(p)).join(", ")})${ch.defects && ch.defects.length ? html` and your top defect categories (${ch.defects.map(x => DSA.metrics.defectLabel(x)).join(", ")})` : ""}.` : "Chosen from the patterns you covered."} Log each attempt on its page; retries follow the usual rules.</p>
          <ul class="list-plain ss-probs" role="list">${(ch.problems || []).map(pid => { const why = ch.reasons && ch.reasons[pid]; return problemItem(pid, "practice", S.id, { meta: why ? `${(DSA.course.problem(pid) || {}).difficulty || ""} · ${DSA.course.patternName(why.pattern)}${why.defect ? `, where ${DSA.metrics.defectLabel(why.defect).toLowerCase()} happens most` : ", your weakest pattern"}` : null }); })}</ul>` },
      { key: "defect", title: "Check your top defect category", minutes: 5, body: top ? html`<p class="mb-0"><b>${top.label}</b> (${U.plural(top.count, "time")}): ${top.hint}</p>` : html`<p class="mb-0">No defects logged yet.</p>` }];
  }
  function placementSteps(S) {
    const mid = S.info.module, m = mod(mid) || {};
    const lessons = (m.lessons || []).map(l => DSA.course.lesson(l.id)).filter(Boolean);
    const withTrace = lessons.find(l => l.content && l.content.trace);
    const ch = placementProblem(mid);
    const pass = ch ? attemptsIn(ch, S.id).some(a => a.outcome === "clean") : false;
    return [
      { key: "trace", title: "One trace", minutes: 4, auto: selfValue(S, "trace") !== null, autoText: "Checked",
        body: html`${withTrace ? html`<p>Predict each step of the trace from lesson ${withTrace.num}. Pass with at most one miss.</p><div class="ss-widget" data-widget-lesson="${withTrace.id}" data-testid="placement-widget"></div>` : html`<p>Trace the worked example of lesson ${lessons[0] ? lessons[0].num : ""} by hand: write a table of the variables after every iteration, then check it against the lesson.</p>`}${selfCheck(S, "trace")}` },
      { key: "template", title: "One template from a blank editor", minutes: 6, auto: selfValue(S, "template") !== null, autoText: "Checked",
        body: html`<p>Write the module's main template from memory with its invariant as a comment.</p>${editorSlot(S, { key: "template", patterns: lessons.filter(l => l.pattern && !["method", "java", "complexity", "io"].includes(l.pattern)).slice(0, 2).map(l => l.pattern) })}${selfCheck(S, "template", "Matches, edge cases included", "Not yet")}` },
      { key: "problem", title: "One timed problem", minutes: 10, auto: !!ch && attemptsIn(ch, S.id).length > 0, autoText: pass ? "Clean solve" : "Logged",
        body: ch ? html`<p>A clean solve (no hints, within the time) passes this part.</p><ul class="list-plain ss-probs" role="list">${problemItem(ch, "checkpoint", S.id)}</ul>` : html`<p class="mb-0">This module has no problem page for the check yet. Solve any of its problems from a blank editor in 10 minutes and tick the self-check.</p>${selfCheck(S, "problem")}` },
      { key: "result", title: "The result", minutes: 0, body: html`<p class="mb-0">Pass all three and the module's lessons are marked as tested out. Its problems stay in the bank, and its patterns still appear in mixed sets.</p>` }
    ];
  }
  /** The placement problem (frozen when the check starts; see DSA.plan.pure.choosePlacement). */
  const placementProblem = mid => DSA.plan.pure.choosePlacement(data(), DSA.C, mid);
  function catchupSteps(S) {
    const next = DSA.plan.next();
    return [reviewStep(S, 12),
      { key: "continue", title: "Then continue with the plan", minutes: 3, body: next ? html`<p class="mb-0">Next module session: <a href="${href(next.id)}">${next.title}</a>.</p>` : html`<p class="mb-0">Every module session is done: maintenance mode keeps the review going.</p>` }];
  }
  function finalSteps(S) {
    if (S.id === "m28-oa") {
      const ps = (S.info.outline && S.info.outline.problems) || (DSA.C.assessments && DSA.C.assessments.finalOA && DSA.C.assessments.finalOA.problems) || [];
      return [reviewStep(S, 5), ...oaSteps(S, { problems: ps, format: "hackerrank" }, true), resultStep(S, ps)];
    }
    const ch = DSA.plan.choose(S.id);
    return [reviewStep(S, 5), ...mockSteps(S, ch),
      { key: "review-readiness", title: "Readiness review", minutes: 20, body: html`<p>Look at the <a href="#/atlas">pattern mastery map</a>, the retention rates and time-to-solve trends on <a href="#/progress">Progress</a>, then write the three skills to keep practising in maintenance mode.</p>${ui.field({ id: "ss-text-final", type: "textarea", rows: 4, label: "Three skills to keep practising", hint: "Saved in Notes with this session.", value: (data().notes || {})[S.id] || "", attrs: { "data-note": S.id, "data-testid": "session-writeup", maxlength: 4000 } })}` },
      resultStep(S, [])];
  }

  /** All steps of a session. */
  function buildSteps(S) {
    const k = S.info.kind;
    if (k === "lesson") return lessonSteps(S);
    if (k === "practice") return practiceSteps(S);
    if (k === "diagnostic" || (k === "checkpoint" && S.id !== "m28-cp")) return checkpointSteps(S);
    if (k === "assessment" || S.id === "m28-cp") return finalSteps(S);
    if (k === "weekly") return weeklySteps(S);
    if (k === "interview") return S.info.sub === "revision" || (S.rec && S.rec.type === "revision") ? revisionSteps(S) : weeklySteps(S);
    if (k === "repair") return repairSteps(S);
    if (k === "maintenance") return maintenanceSteps(S);
    if (k === "placement") return placementSteps(S);
    if (k === "catchup") return catchupSteps(S);
    return [reviewStep(S)];
  }

  // ================================================================ the inline drill (when #/drill is not registered)
  function mountDrill(el, S, signal) {
    const all = (DSA.C.drills && DSA.C.drills.patternCards) || [];
    const covered = DSA.plan.coveredPatterns();
    let pool = all.filter(c => covered.has(c.pattern));
    if (pool.length < 4) pool = all.slice();
    const cards = U.rng(el.dataset.set).shuffle(pool).slice(0, 8);
    const pats = U.uniq(cards.map(c => c.pattern).concat(Array.from(covered))).map(id => ({ id, name: DSA.course.patternName(id) })).sort((a, b) => a.name.localeCompare(b.name));
    let i = 0, right = 0;
    const show = () => {
      if (i >= cards.length) {
        el.innerHTML = String(html`<p class="ss-drill-score" data-testid="drill-score"><b>${right} of ${cards.length}</b> named correctly.</p>`);
        DSA.plan.saveDrill(S.id, { right, total: cards.length });
        ui.announce(`Drill finished: ${right} of ${cards.length}.`);
        return;
      }
      const c = cards[i];
      el.innerHTML = String(html`<form class="ss-drill-card" novalidate><p class="muted small mb-2">Card ${i + 1} of ${cards.length}</p><p class="ss-drill-q">${c.statement}</p>${c.constraints ? html`<p class="muted small">${c.constraints}</p>` : ""}
        <div class="field-row">${ui.field({ id: "dr-pat", type: "select", label: "Pattern", options: [{ value: "", label: "Choose…" }].concat(pats.map(p => ({ value: p.id, label: p.name }))) })}${ui.field({ id: "dr-cx", label: "Target complexity", placeholder: "O(n log n)", attrs: { autocomplete: "off", spellcheck: "false" } })}</div>
        <button type="submit" class="btn btn-secondary btn-sm" data-testid="drill-check">Check</button><div class="ss-drill-fb" aria-live="polite"></div></form>`);
    };
    U.on(el, "submit", "form", e => {
      e.preventDefault();
      const f = e.target, c = cards[i], fb = f.querySelector(".ss-drill-fb");
      if (fb.dataset.done) { i++; show(); const first = el.querySelector("select, button"); if (first) first.focus(); return; }
      const pat = f.querySelector("#dr-pat").value, cx = f.querySelector("#dr-cx").value;
      const okP = pat === c.pattern || (c.alternatives || []).includes(pat);
      const n = s => U.normAnswer(s).replace(/^o\(|\)$/g, "");
      const okC = !!cx && n(cx) === n(c.complexity || "");
      if (okP && okC) right++;
      fb.dataset.done = "1";
      fb.innerHTML = String(html`<p class="mb-1">${ui.badge(okP ? "Pattern right" : "Pattern: " + DSA.course.patternName(c.pattern), okP ? "ok" : "bad", { icon: okP ? "check" : "x" })} ${ui.badge(okC ? "Complexity right" : "Complexity: " + (c.complexity || "?"), okC ? "ok" : "bad", { icon: okC ? "check" : "x" })}</p><p class="small mb-2">${c.cue || ""}</p>`);
      const b = f.querySelector('[type="submit"]'); b.textContent = i + 1 < cards.length ? "Next card" : "See the score"; b.focus();
    }, { signal });
    show();
  }

  // ================================================================ the countdown and the editors
  function wireCountdowns(root, signal) {
    const timers = new Map();
    U.on(root, "click", "[data-cd]", (e, b) => {
      const box = b.closest("[data-countdown]");
      const total = +box.dataset.countdown;
      const out = box.querySelector(".ss-countdown-time");
      const key = box.dataset.key;
      const stop = () => { const t = timers.get(key); if (t) clearInterval(t.iv); timers.delete(key); };
      if (b.dataset.cd === "reset") { stop(); out.textContent = U.formatClock(total); box.querySelector('[data-cd="start"] span').textContent = "Start"; return; }
      if (timers.has(key)) { stop(); b.querySelector("span").textContent = "Resume"; box.dataset.left = String(Math.max(0, +box.dataset.left || 0)); return; }
      const left = box.dataset.left ? +box.dataset.left : total;
      const end = Date.now() + left * 1000;
      b.querySelector("span").textContent = "Pause";
      const iv = setInterval(() => {
        const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        out.textContent = U.formatClock(s); box.dataset.left = String(s);
        if (!s) { stop(); box.dataset.left = ""; b.querySelector("span").textContent = "Start"; ui.announce("Two minutes are up."); ui.toast("Two minutes are up.", "info", { timeout: 3000 }); }
      }, 250);
      timers.set(key, { iv });
    }, { signal });
    return { stopAll() { for (const t of timers.values()) clearInterval(t.iv); timers.clear(); } };
  }
  function mountEditors(root, S, handles) {
    if (!DSA.editor) return;
    for (const slot of root.querySelectorAll("[data-editor]")) {
      const key = `session:${S.id}:${slot.dataset.editor}`;
      const ed = DSA.editor.mount(slot, { value: "", label: "Blank editor", testid: "session-editor-input", onChange: U.debounce(text => { DSA.drafts.put(key, { code: text, at: Date.now() }).catch(() => {}); }, 400) });
      handles.push(ed);
      DSA.drafts.get(key).then(v => { if (v && v.code && !ed.value) ed.setValue(v.code); }).catch(() => {});
    }
  }
  function mountWidgets(root, S, handles) {
    if (!DSA.widgets || !DSA.widgets.mount) return;
    for (const slot of root.querySelectorAll("[data-widget-lesson]")) {
      const l = DSA.course.lesson(slot.dataset.widgetLesson);
      const tr = l && l.content && l.content.trace;
      if (!tr) continue;
      try {
        const h = DSA.widgets.mount(slot, { widget: tr.widget, engine: tr.engine, input: tr.input, mode: "predict", headingLevel: 3, editable: false, onEvent: e => {
          if (e.type !== "complete") return;
          const ok = (e.wrong | 0) <= 1;
          DSA.plan.setStep(S.id, "trace:" + (ok ? "pass" : "fail"), true);
          DSA.plan.setStep(S.id, "trace:" + (ok ? "fail" : "pass"), false);
          ui.toast(ok ? `Trace passed: ${e.right} right, ${e.wrong} wrong.` : `Trace not passed yet: ${e.wrong} wrong.`, ok ? "ok" : "warn");
        } });
        handles.push(h);
      } catch (err) { console.warn("DSA: the placement trace could not be mounted", err); }
    }
  }

  // ================================================================ render
  function celebrate(title, text) {
    const dots = Array.from({ length: 12 }, (_, i) => `<span style="--i:${i}"></span>`).join("");
    const h = ui.dialog({ title, size: "sm", className: "ss-celebrate-dlg", body: html`<div class="ss-celebrate" aria-hidden="true">${raw(dots)}<span class="ss-celebrate-mark">${ui.icon("star")}</span></div><p class="text-center">${text}</p>`, actions: [{ label: "Back to Today", value: "today", tone: "primary" }] });
    return h.closed;
  }

  function render(root, args, ctx) {
    const raw0 = args[0] || "";
    const pid = DSA.plan.parseId(raw0);
    if (pid.id !== raw0 && pid.kind) { DSA.router.go(href(pid.id), { replace: true }); return; }
    const plan = DSA.plan.build();
    const info = DSA.plan.pure.sessionInfo(plan, pid.id);
    if (!info) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Today", href: "#/today" }, { label: "Session" }], title: "Session not found", lead: html`There is no session <code>${raw0}</code> in this course.` })}${ui.empty({ icon: "calendar", level: 2, title: "Pick a session from the plan", actions: html`<a class="btn btn-primary" href="#/today">Today</a><a class="btn btn-secondary" href="#/plan">Plan</a>` })}`);
      return;
    }
    const id = info.id;
    const handles = [];
    let timer = null, clockIv = null;
    const S = () => {
      const rec = (data().sessions || {})[id] || null;
      return { id, info: DSA.plan.session(id) || info, rec, steps: (rec && rec.steps) || {}, date: U.todayISO(), plan };
    };
    const m = info.module ? mod(info.module) : null;
    const outlineBrief = info.outline && info.outline.brief;
    const crumbs = [{ label: "Today", href: "#/today" }, { label: "Plan", href: "#/plan" }, { label: info.title }];
    const eyebrow = [PV().kindLabel(info), m ? `M${m.num} ${m.title}` : info.week ? `Week ${info.week}` : null].filter(Boolean).join(" · ");

    function stepsHTML(st) {
      const s0 = S();
      const steps = buildSteps(s0);
      const total = steps.reduce((a, x) => a + (x.minutes || 0), 0);
      let cum = 0;
      const items = steps.map((x, i) => {
        const manual = !!s0.steps[x.key];
        const done = manual || !!x.auto;
        const from = cum; cum += x.minutes || 0;
        return html`<li class="ss-step${done ? " is-done" : ""}" data-step="${x.key}" data-testid="session-step" data-done="${String(done)}" id="step-${x.key}">
          <div class="ss-step-head"><input type="checkbox" class="ss-check" id="ck-${x.key}" data-step-check="${x.key}"${done ? raw(" checked") : ""}${x.auto ? raw(` disabled aria-describedby="auto-${x.key}"`) : ""}>
            <label for="ck-${x.key}" class="ss-step-label"><span class="ss-step-num" aria-hidden="true">${i + 1}</span><span class="ss-step-title">${x.title}</span></label>
            <span class="ss-step-min">${x.minutes ? html`<span class="sr-only">planned </span>${U.formatMinutes(x.minutes)}<span class="ss-step-at" aria-hidden="true"> · ${U.formatClock(from * 60).replace(/:00$/, "")}–${U.formatClock(cum * 60).replace(/:00$/, "")}</span>` : ""}</span>
            ${x.auto ? html`<span class="ss-auto" id="auto-${x.key}">${ui.badge(x.autoText || "Recorded", "ok", { icon: "check" })}</span>` : ""}</div>
          <div class="ss-step-body">${x.body}</div></li>`;
      });
      return { html: html`<h2 class="sr-only">Steps</h2><ol class="ss-steps list-plain" role="list" data-testid="session-steps">${items}</ol>`, steps, total };
    }

    const st0 = stepsHTML();
    const rec0 = S().rec;
    const done0 = rec0 && rec0.status === "done";
    root.innerHTML = String(html`<div class="ss" data-testid="session-page" data-kind="${info.kind}" data-sub="${info.sub || ""}">
      ${ui.pageHead({ crumbs, eyebrow, title: info.title, lead: outlineBrief || null })}
      <div class="ss-bar card" data-testid="session-bar">
        <div class="ss-clock"><span class="ss-clock-label">Session clock</span><span class="ss-clock-time" role="timer" data-testid="session-clock">0:00</span><span class="ss-clock-plan muted small">of about ${U.formatMinutes(Math.max(st0.total, info.minutes || 0))}</span></div>
        <p class="ss-now small mb-0" id="ss-now" aria-live="polite"></p>
        <div class="ss-bar-actions">
          <a class="btn btn-ghost btn-sm ss-timer-link" href="#ss-timer">${ui.icon("timer")}Focus timer</a>
          ${done0 ? html`${ui.badge(`Done${rec0.date ? " " + U.fmtShort(rec0.date) : ""} · ${U.formatMinutes(rec0.minutes || 0)}`, "ok", { icon: "check" })}<button type="button" class="btn btn-secondary btn-sm" data-act="finish" data-testid="finish-session">${ui.icon("edit")}Update the log</button>`
            : rec0 && rec0.startedAt ? html`<button type="button" class="btn btn-primary" data-act="finish" data-testid="finish-session">${ui.icon("check")}Finish session</button>`
            : html`<button type="button" class="btn btn-primary" data-act="start" data-testid="start-session">${ui.icon("play")}Start session</button><button type="button" class="btn btn-ghost btn-sm" data-act="finish" data-testid="finish-session">${ui.icon("check")}Finish session</button>`}
        </div></div>
      <div class="ss-layout">
        <div class="ss-main" id="ss-steps">${st0.html}</div>
        <aside class="ss-aside" aria-label="Focus timer"><div id="ss-timer" tabindex="-1"></div><p class="muted small mt-2">Focused minutes go to this session and to today's log. Leaving the page logs the minutes so far.</p></aside>
      </div></div>`);

    // ---------------------------------------------------------- the clock
    const clockEl = root.querySelector(".ss-clock-time"), nowEl = root.querySelector("#ss-now");
    let lastNow = "";
    function tickClock() {
      const r = S().rec;
      const startedMs = r && r.startedAt ? Date.parse(r.startedAt) : null;
      if (r && r.status === "done") { clockEl.textContent = U.formatClock((r.minutes || 0) * 60); nowEl.textContent = "This session is done."; return; }
      if (!startedMs) { clockEl.textContent = "0:00"; if (lastNow !== "n") { nowEl.textContent = "Not started yet."; lastNow = "n"; } return; }
      const sec = Math.max(0, Math.round((Date.now() - startedMs) / 1000));
      if (sec > 6 * 3600) { clockEl.textContent = "–"; nowEl.textContent = `Started ${U.fmtDateTime(startedMs)}.`; return; }
      clockEl.textContent = U.formatClock(sec);
      const steps = cur.steps, s0 = S();
      const open = steps.find(x => !(s0.steps[x.key] || x.auto));
      const msg = open ? `Now: ${open.title}` : "All steps are ticked: finish the session.";
      const over = sec / 60 > Math.max(cur.total, info.minutes || 0) + 5;
      const text = msg + (over ? " · over the planned time" : "");
      if (text !== lastNow) { nowEl.textContent = text; lastNow = text; }
    }
    let cur = st0;
    const rerenderSteps = () => {
      for (const h of handles.splice(0)) { try { h.destroy(); } catch (e) { /* already gone */ } }
      cd.stopAll();
      const drill = root.querySelector("[data-testid='inline-drill']");          // a drill in progress survives
      if (drill) drill.remove();
      cur = stepsHTML();
      const box = root.querySelector("#ss-steps");
      box.innerHTML = String(cur.html);
      ui.enhance(box);
      const slot = drill && box.querySelector("[data-testid='inline-drill']");
      if (slot) slot.replaceWith(drill);
      mountParts(!!slot);
      tickClock();
    };
    function mountParts(keepDrill) {
      mountEditors(root, S(), handles);
      mountWidgets(root, S(), handles);
      if (!keepDrill) for (const el of root.querySelectorAll("[data-testid='inline-drill']")) mountDrill(el, S(), ctx.signal);
    }
    const cd = wireCountdowns(root, ctx.signal);
    mountParts();
    tickClock();
    clockIv = setInterval(tickClock, 1000);

    // ---------------------------------------------------------- the focus timer
    if (ui.focusTimer) {
      timer = ui.focusTimer({ label: "Focus timer", onDone: o => { if (o.minutes > 0) { DSA.plan.logMinutes(id, o.minutes); ui.toast(`${U.plural(o.minutes, "focused minute")} logged to this session.`, "ok"); } } });
      root.querySelector("#ss-timer").appendChild(timer.el);
    }

    // ---------------------------------------------------------- events
    U.on(root, "change", "[data-step-check]", (e, cb) => { DSA.plan.setStep(id, cb.dataset.stepCheck, cb.checked); const li = cb.closest(".ss-step"); li.classList.toggle("is-done", cb.checked); li.dataset.done = String(cb.checked); tickClock(); }, { signal: ctx.signal });
    U.on(root, "change", "[data-self-key]", (e, r) => {
      const key = r.dataset.selfKey, v = r.value;
      DSA.plan.setStep(id, `${key}:${v}`, true);
      DSA.plan.setStep(id, `${key}:${v === "pass" ? "fail" : "pass"}`, false);
      rerenderSteps();
      const again = root.querySelector(`[data-self-key="${key}"][value="${v}"]`); if (again) again.focus();
    }, { signal: ctx.signal });
    U.on(root, "change", "[data-defect]", (e, sel) => {
      const aid = sel.dataset.defect, v = sel.value || null;
      DSA.store.update(d => { const a = (d.attempts || []).find(x => x && x.id === aid); if (a) a.defect = v; }, { reason: "attempt-defect" });
      ui.toast(v ? `Sorted as “${DSA.metrics.defectLabel(v)}”.` : "Defect cleared.", "ok", { timeout: 2500 });
      rerenderSteps();
      const again = root.querySelector(`[data-defect="${aid}"]`); if (again) again.focus();
    }, { signal: ctx.signal });
    const saveNote = U.debounce((key, text) => DSA.store.update(d => { if (text.trim()) d.notes[key] = text; else delete d.notes[key]; }, { reason: "note" }), 500);
    U.on(root, "input", "[data-note]", (e, ta) => saveNote(ta.dataset.note, ta.value.slice(0, 4000)), { signal: ctx.signal });
    U.on(root, "submit", "[data-testid='mock-rubric']", e => {
      e.preventDefault();
      const f = e.target, scores = {};
      let missing = null;
      for (const sel of f.querySelectorAll("[data-dim]")) { if (!sel.value) { missing = missing || sel; ui.fieldError(sel, "Choose a score."); } else { ui.fieldError(sel, null); scores[sel.dataset.dim] = +sel.value; } }
      if (missing) { missing.focus(); return; }
      const w = f.querySelector("#rb-working").value;
      const ch = DSA.plan.choose(id);
      DSA.store.update(d => {
        const ex = (d.mocks || []).find(mm => mm && mm.session === id);
        const rec = { id: ex ? ex.id : U.uid("mk"), date: U.todayISO(), format: ch.format || "india-dsa", problems: (ch.problems || []).slice(), scores, workingAt: w === "" ? null : Math.max(0, Math.round(+w)), session: id };
        if (ex) Object.assign(ex, rec); else d.mocks.push(rec);
      }, { reason: "mock" });
      ui.toast("Mock scores saved.", "ok");
      rerenderSteps();
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act]", async (e, b) => {
      const act = b.dataset.act;
      if (act === "start") {
        DSA.plan.startSession(id); ctx.refresh();
        const f = root.querySelector('[data-testid="finish-session"]'); if (f) f.focus();
        ui.announce("Session started. The clock is running.");
      }
      else if (act === "finish") finishFlow();
      else if (act === "revision") { DSA.shell.toggleRevision(); rerenderSteps(); }
      else if (act === "oa-save") {
        const s0 = S();
        const ps = id === "m28-oa" ? ((s0.info.outline && s0.info.outline.problems) || []) : DSA.plan.choose(id).problems || [];
        const problems = ps.map(p => {
          const atts = attemptsIn(p, id), a = atts[atts.length - 1];
          if (a && a.result && a.result.source === "local" && +a.result.total > 0) return { pid: p, passed: +a.result.passed || 0, total: +a.result.total, pattern: a.result.pattern || null };
          return { pid: p, passed: a && solved(a) ? 1 : 0, total: 1, self: true };
        });
        const minutes = ps.reduce((acc, p) => acc + attemptsIn(p, id).reduce((x, a) => x + (+a.minutes || 0), 0), 0);
        DSA.store.update(d => {
          const ex = (d.oas || []).find(o => o && o.session === id);
          const rec = { id: ex ? ex.id : U.uid("oa"), date: U.todayISO(), format: DSA.plan.choose(id).format || "hackerrank", problems, minutes, session: id };
          if (ex) Object.assign(ex, rec); else d.oas.push(rec);
        }, { reason: "oa" });
        ui.toast("OA score saved.", "ok");
        rerenderSteps();
      }
    }, { signal: ctx.signal });


    // ---------------------------------------------------------- finish
    function finishFlow() {
      const s0 = S();
      const rec = s0.rec || {};
      const startedMs = rec.startedAt ? Date.parse(rec.startedAt) : null;
      const elapsed = startedMs && recDateOf(rec.startedAt) === U.todayISO() ? Math.round((Date.now() - startedMs) / 60000) : 0;
      const suggested = rec.status === "done" ? +rec.minutes || 0 : Math.min(240, Math.max(+rec.minutes || 0, elapsed || info.minutes || 60));
      const isCp = info.kind === "checkpoint" || info.kind === "assessment";
      const isPl = info.kind === "placement";
      const pl = isPl ? placementResult(s0) : null;
      const ps = (info.outline && info.outline.problems) || [];
      const autoPass = isCp ? (ps.length ? ps.every(p => attemptsIn(p, id).some(solved)) : null) : null;
      const pass0 = rec.passed != null ? !!rec.passed : autoPass;
      const body = html`${ui.field({ id: "fin-min", type: "number", label: "Minutes for this session", hint: rec.minutes ? `The focus timer already logged ${U.formatMinutes(rec.minutes)}.` : "From the session clock; change it if you paused.", value: String(suggested), attrs: { min: 0, max: 600, inputmode: "numeric", "data-testid": "finish-minutes" } })}
        ${isCp ? html`<fieldset class="mt-3"><legend class="label">Did you pass?</legend><div class="checks">${ui.check({ id: "fin-pass", label: "Passed: this completes the phase", checked: !!pass0 })}</div><p class="hint">${autoPass ? "Every timed problem of this session was solved." : ps.length ? "Not every timed problem was solved in this session." : "Judge it against the brief."}</p></fieldset>` : ""}
        ${isPl ? html`<div class="mt-3">${placementSummary(pl)}</div>` : ""}`;
      const h = ui.dialog({
        title: rec.status === "done" ? "Update the session log" : "Finish this session", size: "sm", body, initialFocus: "#fin-min",
        actions: [{ label: "Cancel", value: false, tone: "secondary" }, { label: rec.status === "done" ? "Save" : "Finish session", value: true, tone: "primary", onClick: hh => {
          const inp = hh.el.querySelector("#fin-min");
          const v = Math.round(+inp.value);
          if (!isFinite(v) || v < 0 || v > 600) { ui.fieldError(inp, "Enter the minutes, from 0 to 600."); inp.focus(); return false; }
          hh.minutes = v; hh.passed = isCp ? !!hh.el.querySelector("#fin-pass").checked : null;
          return true;
        } }]
      });
      h.closed.then(async v => {
        if (v !== true) return;
        if (timer) { try { timer.stop(); } catch (e) { /* not running */ } }
        const minutes = h.minutes;
        const result = DSA.plan.finishSession(id, { minutes, passed: isCp ? h.passed : undefined, extra: isPl ? { passed: pl.passed } : undefined });
        if (isPl) applyPlacement(s0, pl);
        if (result.phaseDone) {
          const ph = result.phaseDone;
          await celebrate(`Phase ${ph.id} complete`, `${ph.title ? ph.title + ": " : ""}every checkpoint passed. Well done, ${data().profile.name || "Purvam"}.`);
          DSA.router.go("#/today");
          return;
        }
        if (result.moduleDone) {
          const mm = result.moduleDone;
          ui.toast(`Module ${mm.num} complete: ${mm.title}.`, "ok", { timeout: 8000 });
        }
        if (isPl) ui.toast(pl.passed ? `Placement passed: the lessons of M${m.num} are tested out.` : "Not yet: the module's lessons stay in your plan.", pl.passed ? "ok" : "info", { timeout: 8000 });
        else ui.toast(`Session done: ${U.formatMinutes(minutes)} logged.${result.next ? " Next: " + result.next.title + "." : ""}`, "ok", { timeout: 8000 });
        DSA.router.go("#/today");
      });
    }
    function placementResult(s0) {
      const p = placementProblem(info.module);
      const trace = selfValue(s0, "trace"), template = selfValue(s0, "template");
      const problem = p ? attemptsIn(p, id).some(a => a.outcome === "clean") : selfValue(s0, "problem") === true;
      return { trace: trace === true, template: template === true, problem, passed: trace === true && template === true && problem, pid: p };
    }
    const placementSummary = r => html`<ul class="list-plain ss-pl-sum">${[["trace", "One trace"], ["template", "One template"], ["problem", "One timed problem"]].map(([k, l]) => html`<li>${r[k] ? ui.icon("check-circle", { label: "Passed" }) : ui.icon("x-circle", { label: "Not passed" })} ${l}</li>`)}</ul><p class="mb-0"><b>${r.passed ? "Passed: the module's lessons will be marked as tested out." : "Not yet: the module's lessons stay in your plan."}</b></p>`;
    function applyPlacement(s0, r) {
      const mid = info.module, mm = mod(mid);
      DSA.store.update(d => {
        d.placement[mid] = Object.assign({}, d.placement[mid], { passed: r.passed, at: U.todayISO(), parts: { trace: r.trace, template: r.template, problem: r.problem } });
        if (r.pid) d.sessions[id] = Object.assign({}, d.sessions[id], { problems: [r.pid] });
        if (r.passed) for (const l of (mm && mm.lessons) || []) d.lessons[l.id] = Object.assign({}, d.lessons[l.id], { testedOut: true, doneAt: (d.lessons[l.id] && d.lessons[l.id].doneAt) || U.todayISO() });
      }, { reason: "placement", now: true });
    }

    return () => {
      clearInterval(clockIv);
      cd.stopAll();
      saveNote.flush();
      if (timer) { try { if (timer.state().phase === "focus" && timer.state().minutes > 0) timer.stop(); } catch (e) { /* ignore */ } timer.destroy(); }
      for (const h of handles.splice(0)) { try { h.destroy(); } catch (e) { /* ignore */ } }
    };
  }
  const recDateOf = iso => { const d = new Date(iso); return isNaN(d) ? null : U.iso(d); };

  DSA.router.register("session", render, { title: args => { const s = DSA.plan.session(args[0] || ""); return s ? s.title : "Session"; }, nav: "today" });
})();

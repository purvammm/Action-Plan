# App architecture

The course is one offline HTML file built by `tools/build.mjs` from `src/template.html`, the CSS files listed in `src/styles/manifest.json`, the scripts listed in `src/app/manifest.json`, and the course data (`COURSE`). Content authors follow `docs/AUTHORING.md`; this document is for the people building the app.

## 1. Build and boot

- `node tools/build.mjs --dev` builds `dsa-mastery-java-course.html` without validating content (use it while content is incomplete; problems without a Java run have `ready: false`). `node tools/build.mjs` validates first.
- `src/template.html` contains `{{CSP}}` (inside `<meta http-equiv="Content-Security-Policy" content="{{CSP}}">`), `{{TITLE}}`, `{{STYLES}}`, `{{DATA}}` and `{{SCRIPTS}}`. The build replaces them. The CSP allows only the one inline script (by hash) and inline styles: **no `onclick=` attributes, no `eval`, no `new Function`, no external URLs at runtime.** Attach every handler with `addEventListener` (event delegation on the screen root is the easiest).
- The data arrives in `<script id="course-data">` either as JSON (`type="application/json"`) or, when large, as gzip + base64 (`data-encoding="gzip-base64"`, decode with `atob` and `DecompressionStream("gzip")`). Boot is async: read the data, open the store, render the shell, route.
- Scripts are concatenated in manifest order into one `<script>`; each file is a plain script (no modules). Put everything under one global namespace, `window.DSA`. `src/app/harness-core.js` is first and defines `window.HarnessCore`.
- Expose `window.DSA` for tests (Playwright reads it), and mark key elements with `data-testid`.

## 2. COURSE (the data the build provides)

```
COURSE.meta        { title, storageKey: "dsa-mastery:v1", schemaVersion, builtAt, factsDated, java, dev }
COURSE.outline     { phases, modules, patterns, originals, paces, weeklyRotation }   (src/content/outline.js)
COURSE.taxonomy    { defects, stages, sixQuestions, timeLadder, hintLevels, outcomes, lessonLabels, difficulties }
COURSE.widgets     the visualiser catalogue (src/content/widgets.js)
COURSE.modules     { m05: { intro, objectives, quiz, lab, summary, cheatsheet, references, lessons: { "m05-l4": {...} } } }
COURSE.problems    { P0560: { ...page fields (AUTHORING §3.1), ready, code, brute, harness, run, wrong: [{ id, label, defect, why, code, test|testIndex|perf, verified, buggyOutput, referenceOutput, fullSuite }] } }
COURSE.extras      [{ id, source, title, url, difficulty, tier, patterns, module, hint1, hint2 }]
COURSE.questions   [{ id, category, module, difficulty, frequency, q, answer, why, followups }]
COURSE.glossary, COURSE.drills, COURSE.projects, COURSE.interview, COURSE.reference, COURSE.method, COURSE.sources, COURSE.assessments, COURSE.codebase
COURSE.files       { "practice/templates/m05-l4.java": "source text", ... }   every file a page shows
COURSE.exampleRuns { "practice/examples/m05-l4/PrefixDemo.java": { ok, output, ms } }   recorded runs
COURSE.templates   the Java harness templates for HarnessCore.create(COURSE.templates)
```

Missing banks are empty (`[]` or `{}`) during development; every screen must render without them.

In `outline.modules[i]`: `sessions` (ordered session ids), `lessons` (`{ id, num, title, pattern, first, brief }`), `practice` (`{ id, title, problems, brief }`), optional `diagnostic`, `checkpoint`, `assessment`, and `home` (core problem ids). There are 175 module sessions in total.

### Harness (in the browser)

```js
const H = HarnessCore.create(COURSE.templates);
H.methodHarness(problem, code, { oa })    // → { name: "P0560.java", content }   (method, design, driver kinds)
H.stressHarness(problem, code)            // → { name: "StressP0560.java", content } or null
H.judgePackage(problem, code)             // → [{ name, content }]  (stdin kind: Main.java, Checker.java, tests/, run-tests.sh, run-tests.ps1, README.txt)
HarnessCore.zip(files, folder)            // → Uint8Array of a store-only zip
HarnessCore.verifyResult(line, problemId, problem.harness.suite, expectedTotal)
   // → { ok, passed, total, pattern, full } or { ok: false, reason }
```

`expectedTotal` is `tests.length + hidden.length + perf.length` (for stdin: `harness.stdin.tests + hidden + perf`). A pasted RESULT line marks an attempt "Passed (local run)" only when `ok && full`; partial scores are recorded with their pattern (OA simulations give partial credit). Without a verified line the result is "Self-checked".

## 3. Namespace and core API (`src/app/core.js`, `store.js`, `shell.js`)

```js
DSA.C                       // COURSE
DSA.util  = { esc, $, $$, uid, clamp, debounce, todayISO, parseISO, iso, addDays, diffDays, weekStart, fmtDate, fmtShort, plural, normAnswer, download(name, textOrBytes, mime), copy(text) }
DSA.ui    = { icon(name), card(), badge(text, tone), progressBar(pct), ring(pct), callout(kind, html), tabs(...), accordion(...), dialog(...), toast(msg, tone), codeBlock(code, lang, opts), highlight(code, lang), pageHead({ crumbs, eyebrow, title, lead, actions }), empty(msg) }
DSA.store = { data, save(), saveSoon(), update(fn), exportJSON(), importJSON(obj, mode), undoAvailable, undo(), reset(), ok, blocked, on(event, fn) }
DSA.drafts = { get(id), put(id, value), delete(id), all(), clear() }    // IndexedDB "dsa-mastery", store "drafts"; Promise-based; memory fallback
DSA.router = { go(hash), current(), register(name, renderFn, { title, nav }) }
DSA.screens = {}            // render functions by route name
DSA.plan, DSA.sched, DSA.metrics, DSA.widgets, DSA.editor   // see sections 5–8
```

Routing: hash routes `#/name/arg1/arg2`. `DSA.router.register("problem", (root, [pid]) => …)`. A render function fills `root` (the `<main>` element) and may return a cleanup function. Only the current view is in the DOM. The router saves the last route and scroll position; reopening the file restores them.

## 4. Stored state (`localStorage["dsa-mastery:v1"]`)

One JSON object; keep it compact (under about 500 KB after months of use: store ids and short strings, never copies of content). Code drafts and harness output live in IndexedDB, not here.

```
schemaVersion: 1, createdAt, updatedAt
profile   { name: "Purvam", startDate: "YYYY-MM-DD", onboarded: false }
settings  { pace: "standard"|"light"|"intensive"|"custom", custom: { mon, tue, wed, thu, fri, sat, sun },
            weeklyDay: "sat", quietWeeks: ["YYYY-MM-DD" (Mondays)], interviewDate: null, interviewWeeks: 4,
            theme: "light"|"dark"|"system", textSize: "s"|"m"|"l", motion: "system"|"reduce"|"full",
            revision: false, timerMinutes: 25, maintenancePerWeek: 3 }
sessions  { [sessionId]: { status: "done"|"partial"|"missed"|"rest", minutes, startedAt, finishedAt, steps: { [stepKey]: true } } }
lessons   { [lessonId]: { done, doneAt, testedOut, tryIt: { [i]: { a, ok } }, quick: { [i]: { a, ok } }, trace: { done, right, wrong }, completion: { done, tries } } }
placement { [moduleId]: { passed, at, parts: { trace, template, problem } } }
quizzes   { [quizId]: [{ at, score, total, seconds, wrong: [questionIndex] }] }      quizId: "m05", "m05-l4.quick", "weekly-<n>"
cards     { [cardId]: { box, due, reps, lapses, last } }     cardId: "m05-l4#2" (lesson card), "ins:P0560", "u:<uid>" (user card)
userCards [{ id, front, back, source, createdAt }]
problems  { [pid]: { seen, gate, hints, status: "attempted"|"solved"|"mastered", notes } }
attempts  [{ id, problem, date, minutes, hint, outcome: "clean"|"hinted"|"read"|"failed", defect, stages: [stageId], mode, sessionId,
             result: { passed, total, pattern, source: "local"|"self"|"cheerpj" }, six: { ... }, handOk }]
retries   [{ id, problem, kind: "idea"|"code", due, status: ""|"pass"|"fail", attempt, doneAt }]
insights  { [pid]: { trigger, technique, invariant, trap } }
bugLessons[{ id, title, problem, line, input, expected, observed, first, cause, fix, test, steps: [{ state, question, answer }] }]
widgetLog { ["array/prefix-count"]: { right, wrong } }
mocks     [{ id, date, format, problems, scores: { understanding, approach, code, testing, communication }, workingAt, notes, legacy }]
oas       [{ id, date, format, problems: [{ pid, passed, total, pattern }], minutes }]
contests  [{ date, site, name, rank, rating }]
projects  { [projectId]: { done: { [itemKey]: true }, notes } }
notes     { [lessonId | pid]: "text" }
daily     { ["YYYY-MM-DD"]: { minutes, note } }
last      { route, scroll }
imports   [{ from: "dsa90", at, summary }]
```

Rules: save on every change (debounced 300 ms) and on `visibilitychange`/`pagehide`; listen to the `storage` event and offer to reload when another tab changed the key; handle `QuotaExceededError` with a clear message and an export prompt; if parsing fails, keep the raw text in memory, start fresh and offer to download it; if storage is blocked, show a banner, work in memory and remind the learner to export. Read and write only this key. Export (`.json`, including IndexedDB drafts), Import with validation, a summary, Replace or Merge, and a one-step undo; Reset requires typing `RESET`, offers a backup first, and can be undone once. Include `migrate(data)` for future schema versions.

**Import from the 90-day guide.** The guide's export is `{ app: "dsa90", version, exported, data: { settings: { start, cat }, days, problems: { LC34: { hint, committed, contract, ... } }, log: [{ id, date, problem: "LC34", problemTitle, seen: "yes"|"no", solved: bool, hint: 0–4, explain, minutes, defect, input, expected, observed, first, cause, repair, retries: [{ due, status: ""|"pass"|"fail" }] }], skills, mocks: { "30": { correctness, explanation, tests, complexity, time, repair } }, displaced, handled } }`. Its localStorage key is `dsa90.v1` (offer "read it from this browser" when present, plus file upload). Map `LCn` → `P` + four digits, `CSESn` → `CSESn`; ids not in this course stay as external entries with their title. Map its defects: none → (none), contract, choice → wrong-technique, bound → off-by-one, state → state-leak, invariant, update → update-order, edge → edge-case, overflow, null → null-pointer, visited, base → recursion, greedy, mod → modulo, io, other. Hint levels H0–H4 map to 0–4; `solved: false` → outcome "failed"; hint 4 → "read"; hint 1–3 → "hinted"; else "clean". Import its log as attempts (mode "imported"), its pending retries as retries (idea retries due on their dates), its problem notes as notes, and its mocks as legacy mocks with their own 0–4 rubric. Show the summary (counts by kind, unmapped ids) before importing.

## 5. Plan engine (`DSA.plan`)

- The 175 module sessions form an ordered queue. Dates are projections: done sessions keep their dates; unfinished ones are laid out from today using the pace. Today shows the next unfinished module session (nothing is locked).
- Calendar weeks run Monday to Sunday from the start date. The pace gives sessions per weekday (`outline.paces`); the two sessions on the weekly day (Saturday by default) are always the **weekly session** and the **retry-and-repair session** of that week; the other slots take module sessions. Standard: 6 module sessions a week (about 29 weeks); Light: 4 (about 44); Intensive: 10 (about 18). A quiet week uses the Light pace. Custom pace: sessions per day and rest days.
- Weekly session type: until half of the module sessions (88) are done, a **mixed set** (2–3 unnamed problems from covered patterns, 45–55 minutes, then a debrief that sorts each miss into a defect category); after that, rotate `outline.weeklyRotation` (mock, OA simulation, mock, mixed set). Every weekly session starts with a 5-minute statement-to-pattern drill (8 cards from `COURSE.drills.patternCards` on covered patterns). Session ids: `wk-<n>` and `rp-<n>` for week n (1-based from the start week).
- Interview mode: with an interview date, the last `interviewWeeks` (3–6) weeks before it halve the module slots and fill the rest with mocks, OA simulations, mixed sets and revision.
- Maintenance mode after the last module session: `maintenancePerWeek` sessions (default 3): due retries and cards, one weekly mixed set or mock, and fresh extra-bank problems chosen by the weakest patterns and top defect categories.
- After missed days, show a "Welcome back" card: continue, mark the missed days as rest, or start with a 15-minute catch-up review.
- Problem choice for mixed sets, mocks and OA simulations is deterministic per week (seeded by the week number): unseen core problems whose patterns are covered, preferring problems that no lesson or practice session uses, mixing families and difficulties. OA simulations use judge-style problems where possible. The final OA (`m28-oa`) uses its fixed problems.

Session structures (the Session screen shows the steps and a clock): review block (up to 10 minutes: due cards, then due idea retries; leftovers wait); pattern lesson (10 review, 25 lesson with the trace, 10 completion task, 15 first problem: guided with a worked start in Phases 0–2, an unguided warm-up with a 15-minute cap and one hint at 10 minutes from Phase 3); practice (10 review, up to 40 for one problem on the time ladder, 10 debrief; weekday attempts stop at 40 minutes, the 60-minute cap applies at weekends; from Phase 2 some practice sessions have two problems); retry and repair (due code retries oldest first, Tier 1–2 first, 12–15 minutes each, then a fresh variant of a missed pattern or a tracing drill from the top defect category); checkpoint (about 60 minutes: timed problems, blank-editor templates or a hand trace, and a recorded explanation; passing completes the phase). Placement ("I already know this: test me") for M1–M9: a 20-minute check (one trace, one template from a blank editor, one timed problem); passing marks the module's lessons as tested out.

## 6. Schedulers (`DSA.sched`)

- **Flashcards**: Leitner boxes with intervals 1, 3, 7, 16 and 35 days. A card enters box 0 due the next day. Again → box 0, due tomorrow, lapses + 1; Hard → same box, due after half its interval (at least 1 day); Good → next box; Easy → two boxes up; box 4 repeats every 35 days. Lesson cards join when the lesson is marked complete; insight cards join when a debrief saves one; "Make a card" on a wrong quiz answer creates a user card.
- **Retries** (only independent attempts schedule them: practice, weekly, OA, mock, checkpoint; the guided first problem of a lesson gets one idea retry at +3 days): clean → idea +14; hinted → idea +3, code +14; read or failed → idea +1 and +3, code +7 and +30. A failed retry cancels that problem's pending retries and restarts the "failed" schedule from that day. A problem is mastered when the last retry in its schedule passes without hints. Idea retries (about 3 minutes: state the pattern, the invariant or DP state and the complexity, then compare with the insight card) appear in review blocks; code retries (12–15 minutes, blank editor, then the harness) appear in the Saturday session; show the backlog ordered by tier and age when more are due than fit.

## 7. Metrics (`DSA.metrics`)

Lead the Progress screen with delayed retention (pass rate of idea retries at +14 days and of code retries at +30 days), patterns mastered, and the time-to-solve trend for mediums; also hint dependence over time, the defect Pareto, mock rubric trends, OA scores, minutes logged, a 12-week activity heatmap, the weakest areas with links, and a readiness indicator whose formula is shown on the page:

```
readiness = 30% × share of Tier 1–2 patterns mastered
          + 25% × code-retry pass rate at +30 days
          + 20% × share of the last 5 medium attempts solved within 30 minutes without hints
          + 15% × mean mock score / 4 (last 3 mocks)
          + 10% × mean OA score (last 2 OA simulations)
```

Pattern status (the Pattern atlas): learned (its lesson is complete or tested out) → practised (an independent attempt on one of its problems) → retained (a retry of one of its problems passed) → mastered (three of its problems mastered and an unseen problem of that pattern solved without hints within the target time).

## 8. Widgets (`DSA.widgets`)

```js
DSA.widgets.mount(container, { widget: "array", engine: "prefix-count", input, mode: "predict" | "explore", onEvent })
   // → { destroy() }.  onEvent({ type: "prediction", correct, step }) is called for every committed prediction.
DSA.widgets.engines["array/prefix-count"] = input => ({ code: "java source", steps: [ step, ... ] })
// step = { subgoal, line (1-based line in code), vars: { name: value }, invariant, view: { ...widget-specific },
//          ask: { prompt, kind: "choice" | "number" | "text", options?, answer } | null, note? }
```

Every widget asks for a prediction before each step it reveals (learner-controlled stepping, no autoplay by default; play, pause, step, back, reset and speed controls), groups steps by subgoal, lets the learner edit the input (validated, with the format from the catalogue), shows the invariant in words, the Java line that produced the step and the current variables, works with the keyboard (←/→ to step, Enter to commit), has a reduced-motion mode, and offers a static "print snapshot" (all steps as a table). Region shading always has labels or patterns as well as colour. Each engine mirrors a Java method in `practice/widgets/` and `tools/verify-widgets.mjs` checks that their states match on sample inputs.

## 9. Look and feel

CSS custom properties (light values; dark theme overrides them on `[data-theme="dark"]`):

```
--bg #ffffff  --bg-soft #f7f7fb  --surface #ffffff  --surface-2 #f3f4f8  --border #e4e4ec
--text #16161d  --muted #5b5b6b  --accent #4338ca  --accent-strong #3730a3  --accent-soft #eef0ff  --on-accent #ffffff
--ok #15803d --ok-soft #e8f6ed  --warn #b45309 --warn-soft #fdf3e3  --bad #b91c1c --bad-soft #fdecec  --info #1d4ed8 --info-soft #eaf1ff
--radius 14px  --radius-sm 10px  --shadow 0 1px 2px rgba(16,16,29,.06), 0 4px 16px rgba(16,16,29,.06)
--font system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif
--mono ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace
```

Diagram classes (inline SVG in lessons): `.c-box` (cell: surface fill, border stroke), `.c-hl` (accent-soft fill, accent stroke), `.c-alt` (warn-soft fill, warn stroke), `.c-mute` (surface-2 fill), `.t` (text, 14 px), `.t-s` (muted 12 px), `.t-b` (bold), `.ar` (accent stroke with an arrow marker), `.ln` (border stroke). Diagrams scale to the container width and keep a text description (`role="img"` and `aria-label`, plus a visually hidden description).

Clean white by default, generous whitespace, 1 px light borders, soft shadows, 12–18 px radii, base font 16–17 px with line height about 1.6, reading width about 70 characters, tabular figures in statistics. Light (default), Dark and System themes with tuned colours. Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers in their own scroll container, terminal blocks (prompt, command, output), code blocks with a built-in highlighter, copy buttons and optional line highlights. Motion 150–250 ms, off under `prefers-reduced-motion` or the setting. WCAG 2.2 AA contrast in both themes, keyboard everywhere, visible focus rings, a skip link, landmarks, correct ARIA for tabs, dialogs and accordions, labels on every input, nothing conveyed by colour alone, text size S/M/L. Responsive at 320–1920 px with no page-level horizontal scrolling: from 1024 px a left sidebar (modules, lessons, progress) plus an optional "On this page" list; 641–1023 px a collapsible sidebar; up to 640 px a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet. Print: navigation hidden, collapsed sections expanded, page breaks between modules. Performance: first paint under 1 second, interactions under 100 ms, no layout shift.

## 10. Screens and owners

| Route | Screen |
|---|---|
| `#/welcome` | first run: name, start date, pace, optional interview date, optional placement per module M1–M9, the side-by-side routine table, the integrity statement |
| `#/today` | day number and date, phase and module, today's sessions at the pace, due reviews (cards, idea retries, code retries), streak with "never miss twice", minutes today, **Start session**, a two-line end-of-day note, the Welcome-back card |
| `#/session/<id>` | the steps as a checklist with a clock and the focus timer, **Finish session** |
| `#/plan` | phases → modules → sessions with status and projected dates, milestones, finish date; a month calendar on wide screens and an agenda on phones |
| `#/learn`, `#/learn/<mid>`, `#/learn/<mid>/<lid>` | modules with progress; module page (intro, objectives, lessons, practice, lab, quiz, summary, cheat sheet); lesson page in the anatomy |
| `#/practice` | hub: quizzes, flashcard review (`#/review`), statement-to-pattern drill (`#/drill`), mixed sets, labs, tracing and find-the-bug drills |
| `#/problems`, `#/problem/<pid>` | the bank with filters and search; the problem page (AUTHORING §3, A6 of the brief) |
| `#/log`, `#/bugs` | attempt log, due list, retry calendar, defect Pareto; "lesson from my bug" builder and list |
| `#/atlas`, `#/atlas/<pattern>` | pattern tiles and pattern pages |
| `#/interview`, `#/mocks`, `#/mock/<id>`, `#/oa/<id>`, `#/companies` | question bank, mock formats and history, OA simulations, company formats |
| `#/projects`, `#/projects/<id>` | portfolio projects |
| `#/reference`, `#/reference/<id>`, `#/glossary`, `#/toolbox`, `#/stuck` | cheat sheets, glossary, Java toolbox, When stuck |
| `#/progress`, `#/notes`, `#/settings`, `#/settings/sources`, `#/settings/import` | as in the brief |

Global search (`/` or `Ctrl/⌘ + K`) covers lessons, problems, questions, glossary terms and cheat sheets, with keyboard navigation.

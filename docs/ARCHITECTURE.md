# Architecture: System Design Blueprint (single-file course app)

This is the contract between the build pipeline, the app, the widgets and the content. The course brief is `docs/BRIEF.md` (Part A is the course, Part B the build standard). Content authors read `docs/AUTHORING.md`; diagram specs are in `docs/DIAGRAMS.md`; computational models (estimator, simulators) are in `docs/MODELS.md`.

Sandbox note for every developer: source `/projects/sandbox/.work/env.sh` in every shell call (only `/projects/sandbox` persists; `/tmp` and `$HOME` are private or read-only). The repository is `/projects/sandbox/Action-Plan`, branch `system-design-course`. Do not commit, switch branches or push unless your task says so; the lead commits.

## 1. Build

```
src/content/**/*.yaml   course data (AUTHORING.md)
src/shared/*.js         universal scripts used in the page AND in Node (diagram renderer, models, estimator)
src/app/*.js            the app (plain scripts, concatenated in file-name order)
src/styles/*.css        the design system (concatenated in file-name order)
src/template.html       the page template
labs/, examples/        files the page shows or offers for download
generated/              recorded outputs of runnable examples (tools/run-examples.mjs)
tools/build.mjs         validates, transforms and inlines everything into system-design-course.html
```

- `node tools/build.mjs` validates (fails on any error), then writes `system-design-course.html`. `--dev` skips validation errors (prints them as warnings) and marks `COURSE.meta.dev = true`. `--no-minify` keeps scripts readable (minification is optional; if used, it must be a dev dependency such as terser, never a runtime library).
- Script order: `src/shared/*.js` (sorted), then `src/app/*.js` (sorted by file name; use numeric prefixes `00-`, `10-`, ...). Each file is a classic script (no ES modules, no `import`). Everything lives under `window.SD` (the app) plus the shared globals `SDDiagram`, `SDModels`, `SDEstimator`.
- Shared files use this pattern so that Node tests can `await import()` them for their side effect and then read the global:
  ```js
  (function (root) {
    'use strict';
    const api = { /* ... */ };
    root.SDModels = Object.assign(root.SDModels || {}, { ring: api });
  })(typeof globalThis !== 'undefined' ? globalThis : window);
  ```
- `src/template.html` placeholders: `{{CSP}}`, `{{TITLE}}`, `{{STYLES}}`, `{{DATA}}`, `{{SCRIPTS}}`, `{{BUILD_INFO}}` (an HTML comment). The build computes the SHA-256 hash of the single inline script and writes the CSP:
  `default-src 'none'; script-src 'sha256-…'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'`.
  Consequences: **no inline event-handler attributes (`onclick=`), no `eval`/`new Function`, no external URLs at runtime, no `<script src>`.** Attach handlers with `addEventListener` (delegation on a screen root is easiest). Styles may be inline (`style=""` attributes and `<style>` are allowed).
- Course data goes into `<script id="course-data" type="application/octet-stream" data-encoding="gzip-base64">…</script>` (gzip, then base64). In `--dev` builds it may be plain JSON with `type="application/json"` and no `data-encoding`. Boot is async: decode (`atob` → `Uint8Array` → `DecompressionStream("gzip")` → text → `JSON.parse`), set `SD.C`, open the store, render the shell, route. Show a small inline loading state in the template so there is no layout shift.
- Size budget: aim under 3 MB, never over 8 MB. The build prints the size and a breakdown (scripts, styles, data before and after compression).
- Never hand-edit `system-design-course.html`.

## 2. `COURSE` (what the build gives the app)

Every Markdown field in the YAML (marked "md" in AUTHORING.md) arrives as an **HTML string under the same field name**. Plain-text fields (titles, labels, flashcard sides, option texts) stay plain strings and must be escaped by the app; inline Markdown in short fields (option text, card sides, question stems) arrives as **inline HTML** (no wrapping `<p>`), as AUTHORING.md says per field.

```
COURSE.meta         { title, subtitle, storageKey: "system-design-course:v1", schemaVersion: 1, builtAt, factsDated: "2026-12-23",
                      checkedAt, java: "25", dev, counts: { sessions, lessons, walkthroughs, mc, labs, questions, glossary, cards } }
COURSE.phases       [{ id: "p1", num, title, focus, sessions: ["s01", …], checkpoint: "m02-checkpoint" }]
COURSE.modules      [{ id: "m03", num: 3, phase: 2, title, short, intro, objectives: [html], sessions: [ids], lessons: [ids],
                      lab: "m03-lab", review: "m03-review" | null, checkpoint: "m06-checkpoint" | null, quiz: [Question],
                      summary, cheatsheets: [ids], references: [Ref], relies: [lessonIds] }]
COURSE.sessions     [{ id: "s19", num: 19, module, phase, kind: "lesson"|"walkthrough"|"mc"|"lab"|"review"|"checkpoint",
                      title, minutes: 60, items: [contentIds] }]        // in the standard order, s01…s90
COURSE.orders       { standard: [sessionIds], lldFirst: [sessionIds] }  // LLD first: M1, M2, M9, M10, then M3–M8
COURSE.paces        { light: { mon, tue, wed, thu, fri, sat, sun }, standard: {…}, intensive: {…} }   // sessions per weekday
COURSE.lessons      { "m03-l4": Lesson }        // concept, walkthrough and machine-coding pages (AUTHORING §3–§5)
COURSE.labs         { "m03-lab": Lab }
COURSE.reviews      { "m03-review": Review }
COURSE.checkpoints  { "m02-checkpoint": Checkpoint }
COURSE.diagrams     { "<diagramId>": DiagramSpec }       // global, unique ids (DIAGRAMS.md)
COURSE.questions    [InterviewQuestion]                  // the interview bank (≥ 180)
COURSE.drills       [Drill]                              // scenario and troubleshooting drills
COURSE.prompts      [DesignPrompt]                       // unseen prompts for mocks (≥ 30)
COURSE.interview    { formats: [MockFormat], hldRubric, mcRubric, behavioural: [StoryPrompt], companies: [FormatNote] }
COURSE.projects     [Project]                            // P1–P4
COURSE.cheatsheets  [{ id, title, modules: [ids], body, printable: true }]
COURSE.glossary     [{ id, term, aliases: [..], def, module, see: [termIds] }]   // def is inline html
COURSE.commands     [{ id, group, title, cmd, lang, note }]                       // command and API quick reference
COURSE.facts        [Fact]                               // "numbers to know", each with source and check date
COURSE.sources      [{ group, name, value, url, checked, note }]                  // Versions & sources page
COURSE.calibration  { prompt, intro, answers: { sde1, sde2, senior }, notes }      // level-calibration page
COURSE.presets      { "<presetId>": EstimatorInputs }    // estimator presets (MODELS.md)
COURSE.files        { "labs/m03-balance-and-cache/starter/pom.xml": "text", … }  // downloadable text files
COURSE.search       [{ t: title, k: kind, r: route, s: snippet, w: "extra words" }]  // prebuilt search index
```

Missing banks are empty (`[]` or `{}`) during development; every screen must render without them.

Content ids: modules `m01`…`m10`; sessions `s01`…`s90`; lessons `m03-l4` (lesson 3.4); labs `m03-lab`; reviews `m03-review`; checkpoints `m02-checkpoint`; machine-coding problems also have `mc: { problem: "mc01" }`; questions `iq-…`; prompts `pr-…`; drills `dr-…`; projects `p1`…`p4`; flashcards `<lessonId>#<n>`.

## 3. Namespace and core API

```js
SD.C            // COURSE
SD.util         // esc, html`…` (escapes interpolations unless wrapped in SD.util.raw()), $, $$, on(root, ev, selector, fn),
                // uid, clamp, debounce, todayISO, iso, parseISO, addDays, diffDays, weekStart, fmtDate, fmtShort, fmtMinutes,
                // plural, rng(seed), normAnswer, download(name, textOrBytes, mime), copy(text)
SD.ui           // icon(name), button(), badge(), progressBar(pct), ring(pct), callout(kind, html), tabs(el), accordion(),
                // dialog({ title, body, actions }) → Promise, toast(msg, tone), codeBlock(code, lang, opts), terminal(blocks),
                // highlight(code, lang), pageHead({ crumbs, eyebrow, title, lead, actions }), empty(msg), focusTimer(opts)
SD.store        // data, update(fn), save(), saveSoon(), exportJSON(), importJSON(obj, mode), undo(), reset(), ok, blocked, on(ev, fn)
SD.router       // register(name, render, { title, nav }), go(hash), current(), refresh()
SD.plan         // queue(), projected(), today(), nextSession(), status(sid), finish(sid, minutes), weekInfo(), welcomeBack()
SD.srs          // due(date), rate(cardId, rating), add(cardIds), stats()
SD.quiz         // render(el, questions, { id, mode, onDone }), check(question, answer) → { ok, partial, explain }
SD.widgets      // register(name, def), mount(el, name, config, ctx), hydrate(root)  (§8)
SD.embeds       // hydrate(root): diagrams, widgets, code blocks, callouts, gates inside content HTML
SD.screens      // render functions by route name
```

Rendering: one view at a time in `<main id="main">`. A render function gets `(root, args)` and may return a cleanup function. Never build a giant DOM: lists of more than about 100 rows are paginated or virtualised.

## 4. Stored state: `localStorage["system-design-course:v1"]`

One JSON object. Keep it compact (target under 500 KB after months of use): store ids, short strings and numbers, never copies of content.

```
schemaVersion: 1, createdAt, updatedAt
profile    { name: "Purvam", startDate: "YYYY-MM-DD", targetDate: null, onboarded: false }
settings   { pace: "standard"|"light"|"intensive"|"custom", custom: { mon…sun: 0–3 }, restDays: [], order: "standard"|"lldFirst",
             theme: "light"|"dark"|"system", textSize: "s"|"m"|"l", motion: "system"|"reduce"|"full", revision: false,
             timerMinutes: 25|50 }
sessions   { [sid]: { status: "done"|"partial"|"rest"|"skipped", minutes, startedAt, finishedAt, steps: { [stepKey]: 1 } } }
lessons    { [lessonId]: { done: 1, doneAt, tried: { [taskId]: answerOrFlag }, gates: { [gateId]: "committed"|"skipped" } } }
placement  { [moduleId]: { at, score, total, passed } }
quizzes    { [quizId]: [{ at, score, total, seconds, wrong: [questionIds], answers: { [qid]: compactAnswer } }] }   // keep last 10 per quiz
cards      { [cardId]: { box, due, reps, lapses, last } }
userCards  [{ id, front, back, source, createdAt }]
labs       { [labId]: { steps: { [n]: 1 }, result: { line, ok, at }, reflection } }
projects   { [projectId]: { items: { [key]: 1 }, notes } }
canvases   { [canvasId]: CompactCanvas }        // A8 canvas, compact arrays (§8.2)
mocks      [{ id, prompt, format, startedAt, finishedAt, phase, elapsed, interruption, scores: { [dim]: 1–4 }, level, canvas, notes }]
mockActive { … }                                 // an in-progress timed round (survives reloads)
estimates  { [taskId]: { value, at, ok } }        // committed estimates (calculator, try-it, M1 lab)
predictions{ [widgetId]: { right, wrong } }
interview  { [questionId]: { seen, rating } }
notes      { [lessonOrPageId]: "text" }
daily      { ["YYYY-MM-DD"]: { minutes, note } }
streak     { current, best, lastDay, missedOnce }
last       { route, scroll }
```

Rules (B6): save on every change (debounced 300 ms) and on `visibilitychange`/`pagehide`; listen to the `storage` event and offer to reload when another tab changed the key (never overwrite silently); handle `QuotaExceededError` with a clear message and an export prompt; if parsing fails, keep the raw text, start fresh and offer to download it; if storage is blocked, show a banner, work in memory and remind the learner to export. Read and write only this key; never clear other keys. Export (`.json`), Import with validation, a summary of what will change, Replace or Merge, and a safety copy for one undo; Reset requires typing `RESET`, offers a backup first, and can be undone once. Include `migrate(data)` for future schema versions.

## 5. Plan engine (`SD.plan`)

- The 90 sessions form an ordered queue (`COURSE.orders[settings.order]`). Calendar dates are projections: done sessions keep their finish dates; unfinished ones are laid out from today using the pace. Today shows the session(s) due today: the next unfinished sessions in queue order, as many as today's pace allows. A missed day never breaks the plan.
- Paces (sessions per weekday): Light 6 a week (Mon–Thu 1, Fri 0, Sat 1, Sun 1, about 15 weeks); Standard 9 (Mon–Fri 1, Sat 2, Sun 2, about 10 weeks, the default); Intensive 14 (2 every day, about 7 weeks); Custom (0–3 per weekday plus rest days). Changing the pace recalculates projected dates and the finish date immediately.
- "Welcome back" card after missed days (no session finished on a day that had planned sessions): continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review (due cards plus a short mixed quiz).
- Streak with "never miss twice": a day counts when at least one session or 15 logged minutes happen; one missed planned day keeps the streak but flags it; a second consecutive missed planned day resets it. Rest days never break it.
- Weekly mixed quiz: each calendar week, Practice offers a 10-question mixed quiz seeded by the week number from the quizzes of modules already started (interleaving earlier modules).
- Checkpoints: finishing a checkpoint session marks its phase complete (small celebration, reduced-motion aware).
- Nothing is locked: any lesson can be opened at any time.

Session steps (the Session screen shows them as a checklist with a focus timer and **Finish session**, which logs minutes and moves the plan forward):
- lesson / walkthrough: Review due cards (up to 10 min) → Read → Try it → Quick questions → Mark complete. Walkthroughs with `assist: independent` (M8) start with "Design it first" (timed canvas) before Read.
- mc: Review → Read the prompt and model → Timed build from the starter (local) → Paste the test summary → Compare with the model and the rubric.
- lab: Setup → Steps → Verify (paste the PASS line; recorded as "Self-checked (local run)") → Clean-up → Reflection.
- review: Mixed quiz → Due flashcards → Weakest topic → Timed mini-round.
- checkpoint: Mixed test → Practical (timed design scored with the A10 rubric) → Phase complete.

## 6. Flashcards (`SD.srs`)

Leitner boxes with intervals of 1, 3, 7, 16 and 35 days (documented on the Practice screen). A new card enters box 0, due the next day. Ratings: **Again** → box 0, due tomorrow, lapses + 1; **Hard** → same box, due after half its interval (at least 1 day); **Good** → next box (max 4) and its interval; **Easy** → two boxes up (max 4). Box 4 repeats every 35 days. Lesson cards join the deck when the lesson is marked complete; "Make a card" on a wrong quiz answer creates a card from the question and its explanation; learners can add their own cards. Retention metric = share of Good/Easy ratings on cards reviewed at box ≥ 2 in the last 30 days.

## 7. Questions (`SD.quiz`)

One engine renders module quizzes, lesson quick questions, try-it tasks, review and checkpoint tests, placement checks and the weekly mixed quiz. Types (AUTHORING §6): `single`, `multi`, `order`, `match`, `text` (tolerant matching), `number` (tolerance), `estimate` (commit a number; the factor-of-two band), `open` (free text, then model answer and self-check list: "Self-checked"), `design` (canvas task, §8.2), `code` (local build; paste a Surefire or verify summary line). The learner commits before any reveal. Every option shows why it is right or wrong after the commit. **Retry incorrect** re-asks only the misses. Wrong answers offer **Make a card**. Results are saved under `quizzes[quizId]`.

## 8. Widgets

```js
SD.widgets.register("cache-sim", {
  title: "Cache simulator",
  label: "Real algorithms on seeded streams",      // shown as a badge: "Simulated", "Real arithmetic", …
  mount(el, config, ctx) { …; return { destroy() {} }; }
});
// ctx = { lessonId, store: SD.store, log(right: boolean), reducedMotion: boolean, theme }
```

Content embeds a widget with `{{widget:cache-sim key=value …}}` (AUTHORING §7); the pipeline turns it into `<div class="sd-embed" data-widget="cache-sim" data-config='{"key":"value"}'></div>` and `SD.embeds.hydrate()` mounts it. Widgets also have their own page under Practice → Simulators (`#/sim/<name>`).

Every simulator has play, pause, step, reset and speed controls, works with the keyboard, respects reduced motion, explains every step in words (an `aria-live="polite"` log), and asks for a prediction before the reveal. Labels: "Simulated" for documented models, "Real arithmetic" for the estimator, "Real algorithm" where the code is the real algorithm on seeded input.

### 8.1 Widget list (A8)

`estimator`, `latency`, `lb-sim`, `cache-sim`, `ring`, `quorum`, `shards`, `rate-limiter`, `canvas`, `mock`. Models live in `src/shared/models/` and `src/shared/estimator.js` (MODELS.md); UIs in `src/app/6x-w-*.js` and `src/styles/6x-w-*.css`.

### 8.2 Design canvas and timed mock round

The canvas is the core experience (A8 #9). Compact stored form (`canvases[id]`):
`{ v: 1, n: [[id, type, x, y, label, note?]], e: [[fromId, toId, kind: "call"|"event", label?]], notes: { req, est, api, data, deep, wrap }, check: { [itemKey]: 1 }, committed: ISO|null, minutes }`.
Component palette and shapes come from `SDDiagram.shapes` (DIAGRAMS.md), so canvas drawings look like lesson diagrams. Export PNG and SVG. Self-review checklist (requirements, numbers, single points of failure, data model against access patterns, consistency per feature, failures, observability, security, cost) labelled "Self-checked". Model answers open only after **Commit**. Works with touch on a 390 px phone (tap to place, tap two nodes to connect, list view of components as an accessible alternative to dragging) and with the keyboard.

Timed mock (A8 #10): unseen prompt from `COURSE.prompts`; phased clock (requirements 5, estimates 5, API and data 8, design 12, deep dives 12, wrap-up 3 minutes for the 45-minute SDE-2 format; the senior 60-minute format adds failure modes, multi-region and cost); one random interruption ("traffic is 10 times higher", "the cache cluster failed", …); then rubric self-scoring (A10) with the level each score suggests (a mean of 3 or more with no 1 suggests a hire at that level). State lives in `mockActive` so a reload resumes the round; finished rounds go to `mocks`.

## 9. Routes and screens

| Route | Screen |
|---|---|
| `#/welcome` | first run: name (default "Purvam"), start date (today), pace, optional target date, optional placement per module |
| `#/today` | day number and date, phase and module, today's sessions, due reviews, streak, minutes today, **Start session**, end-of-day note |
| `#/session/<sid>` | steps checklist, focus timer, **Finish session** |
| `#/plan` | phases → modules → sessions with status and projected dates; month calendar (wide) or agenda (phone); order switch (standard / LLD first) |
| `#/learn`, `#/learn/<moduleId>`, `#/learn/<moduleId>/<lessonId>` | modules, module page (intro, objectives, sessions, quiz, summary, cheat sheet), lesson pages |
| `#/lab/<labId>`, `#/review/<id>`, `#/checkpoint/<id>`, `#/quiz/<quizId>` | lab, review, checkpoint and quiz pages |
| `#/practice`, `#/practice/cards`, `#/practice/weekly`, `#/practice/drills`, `#/sim/<widget>`, `#/canvas/<id>` | practice hub, flashcards, weekly mixed quiz, drills, simulators, canvas |
| `#/projects`, `#/projects/<id>` | portfolio projects |
| `#/interview`, `#/interview/q/<id>`, `#/interview/mock`, `#/interview/prompts`, `#/interview/calibration` | bank with filters, mock rounds, prompt bank, level calibration |
| `#/reference`, `#/reference/<cheatsheetId>`, `#/glossary`, `#/numbers`, `#/commands` | cheat sheets, glossary, numbers to know, command quick reference |
| `#/progress`, `#/notes`, `#/settings`, `#/settings/sources` | progress, notes, settings, Versions & sources |

Layout: from 1024 px a left sidebar (screens, then the course outline with per-module progress) plus an optional "On this page" list on the right of lessons from 1280 px; 641–1023 px a collapsible sidebar; up to 640 px a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet. Global search with `/` or `Ctrl/⌘ + K` over lessons, questions, glossary terms, commands, prompts and cheat sheets (`COURSE.search`), keyboard navigable. Reopening the file returns to the last route and scroll position. Revision mode (⚡) sets `body.revision`: elements with `.rev-hide` are hidden and `.rev-only` shown (long explanations hidden; interview answers, traps, key tables, quick recall and cheat sheets stay).

## 10. Look and feel (A11 + B7)

- Light (default), Dark (tuned, not inverted) and System. Accent `#334155` (slate) for navigation, buttons and accents; secondary `#1d4ed8` (blueprint blue) for diagrams and the canvas; tints `#f1f5f9`, `#eff6ff`. Dark theme uses lighter tuned shades so text, lines and buttons pass WCAG 2.2 AA.
- Motif: a faint blueprint grid with dimension lines (page header, empty states, progress shown as a plan being drawn). Keep it subtle.
- System font stack (`system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`; mono `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`), base 16–17 px, line height about 1.6, reading width about 70 characters, tabular figures in statistics.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks (prompt, command, output separated), code blocks with a built-in highlighter (java, sql, bash, powershell, yaml, json, http, properties, lua, text), copy buttons and optional line highlights.
- Diagrams are inline SVG drawn with CSS variables (DIAGRAMS.md) so they follow the theme; each has a text description for screen readers.
- Motion 150–250 ms, off under `prefers-reduced-motion` or the setting. Accessibility: WCAG 2.2 AA, keyboard everywhere, visible focus rings, skip link, landmarks, correct ARIA for tabs, dialogs and accordions, labels on every input, never colour alone, text size S/M/L.
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px with no page-level horizontal scrolling (wide tables and diagrams scroll inside their own container).
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view, first paint under 1 s on a mid-range laptop, interactions under 100 ms, no layout shift.
- `data-testid` on key elements; `window.SD` exposed for tests.

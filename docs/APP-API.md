# App shell API (core, for round 2)

This is the API of the app shell core in `src/app/01–29`, `src/lib/{srs,schedule,match}.js` and `src/styles/10–39`. Round 2 builds the learning views (`src/app/30–39`, `src/styles/40–49`) on top of it. Everything here is plain ES2019 in global scope; no framework. If you change a core file, add a line to [Changes to the core](#changes-to-the-core) at the end.

## 1. Load order and globals

`tools/build.mjs` inlines, in filename order: `src/lib/*.js` (`PlanCore`, `Schedule`, `Srs`, `Match`, `Tokens`, `WidgetCatalog`) → `src/widgets/*.js` → `src/app/*.js` → each `src/content/*.js` in its own guarded `<script>` → generated outputs and lab files → `App.boot()`.

| Global | File | What |
|---|---|---|
| `U` | 00-util.js | DOM and date helpers: `h(tag, attrs, ...children)`, `esc`, `$`, `$$`, `ymd`, `addDays`, `daysBetween`, `fmtDate(ymd, { weekday, long, year })`, `fmtDay`, `fmtMinutes`, `plural(n, one, many)`, `pct`, `debounce`, `download(name, data, type)`, `copyText`, `stripMd`, `isTyping`, `focusables`, `slug`, `uid`, `shuffle(arr, seed)` |
| `StoreCore` | 01-store.js | the storage engine (pure; unit-tested). Views never use it directly |
| `App` | 02-app.js and later | everything below |
| `UI` | 06-ui.js | components (section 6) |
| `Widgets` | 05-widgets.js | `define`, `mount`, `controls`, `reducedMotion`, `list`, `get` (contract section 10) |

App code runs **before** `COURSE` exists. Read `COURSE` (through `App.course`) only inside route handlers, event handlers or `App.boot`.

## 2. Router

```js
App.route('/learn/:module/:lesson', function (ctx) {
  // ctx = { el, params: { module, lesson }, query: { part }, path, hash, pattern, why }
  ctx.el.appendChild(UI.pageHead({ eyebrow: 'Lesson 3.2', title: 'Subnets, route tables and gateways' }));
  App.onThisPage([{ id: 'how', text: 'How it works', level: 2 }]);
  return function cleanup() { /* unmount widgets, remove listeners */ };
}, { tab: 'learn', title: 'Lesson' });
```

- Patterns: static segments, `:param` and a trailing `*` (`params.rest`). The most specific match wins (static beats `:param`, wildcard last). **Registering the same pattern again replaces it**: that is how round 2 replaces the core index views (`/learn`, `/learn/:module`, `/practice`, `/projects`, `/interview`, `/reference`).
- The handler renders synchronously into `ctx.el` (empty `#view`) and may return a cleanup function or `{ destroy() }`. It may also return a Node (appended). A thrown error shows an error view; other pages keep working.
- `opts`: `tab` (bottom-bar tab: `today | learn | practice | progress | more`; default from the first path segment), `title` (document title; default: the view's `<h1>`), `wide: true` (wider view, 1180 px), `noSave: true` (do not remember as last route).
- `ctx.why`: `initial` (first render after load), `link`, `back` (history), `refresh`, `replace`.
- Query strings: `#/learn/m03/l2?part=quick` → `ctx.query.part === 'quick'`. Links into a lesson part use `App.href.lesson(id, part)` with parts `try`, `quick`, `notes` (round 2 decides how to scroll to them).
- `App.navigate(hash, { replace, keepScroll })`, `App.refresh()` (re-render in place, keeps scroll and focus), `App.current()` → `{ hash, path, params, query, pattern, tab }`, `App.routes()`, `App.parseHash(hash)`, `App.matchRoute(hash)`.
- Scroll and focus: leaving a view saves its scroll position; the initial load and back/forward restore it; in-app links start at the top; focus moves to the new view's `<h1>` (give every view exactly one `<h1>`, `UI.pageHead` does).
- `App.setTitle(text)` sets `document.title` to `text · AWS Solutions Architecture`.
- `App.onThisPage(headings | null)`: the right-hand "On this page" list (shown from 1240 px). `headings` is `[{ id, text, level }]` (for example from `MD.headings(md)`); ids must exist in the view. Links scroll without changing the hash. The router clears it on every route change.
- Unknown routes show a not-found view with links. Hash links that are not routes (`#something`) are ignored.

### Routes

| Route | Owner | Screen |
|---|---|---|
| `#/welcome` | core | first run: name, start date, pace, rest days, target date, placement checks |
| `#/today` | core | Today |
| `#/session/sNN` | core | session checklist, focus timer, Finish session |
| `#/plan` | core | plan, calendar/agenda, milestones, pace switch, print, .ics |
| `#/progress` | core | completion, mastery, heatmap, weakest areas, SAA readiness |
| `#/notes` | core | notes search, edit, Markdown export |
| `#/settings`, `#/settings/sources` | core | settings; Versions & sources |
| `#/learn`, `#/learn/mNN`, `#/practice`, `#/projects`, `#/interview`, `#/reference` | core now, **round 2 replaces** | index views |
| `#/learn/mNN/lK`, `…/lab`, `…/quiz`, `…/review`, `…/checkpoint` | round 2 | learning views (`?part=`, `?mode=retry`) |
| `#/practice/flashcards` (reviews and retries), `#/practice/saa`, `#/practice/exam/exam1` | round 2 | practice |
| `#/interview/mock/<id>`, `#/interview/drill/<id>`, `#/interview/design/<id>`, `#/projects/<id>` | round 2 | |
| `#/reference/glossary?term=`, `#/reference/commands?q=`, `#/reference/cheatsheet/<id>`, `#/reference/page/<id>`, `#/reference/service-map`, `#/reference/adrs`, `#/reference/saa-map` | round 2 | |

`App.href` builds every content link in one place (`today, session, module, lesson(id, part), lab(mid, part), quiz(mid, mode), review, checkpoint(mid, part), flashcards, retry, term, glossary, command, cheatsheet, page, interview, saa, exam, mock, drill, design, project, item(anyId)`). Search, the sidebar, sessions and Progress use it. **If round 2 uses a different route, override the `App.href` function** instead of editing callers.

## 3. State and saving

- `App.state` is the live state object (read it; do not keep references across renders). Change it only with `App.update(fn, reason)`: `fn(state)` mutates, then a save runs debounced (300 ms) and `change` is emitted. `reason` is a short word; `'ui'` marks route/scroll-only writes. `App.save()` saves now (also on `visibilitychange`/`pagehide`).
- One key in `localStorage`: `COURSE.meta.storageKey` (`aws-cloud-course:v1`). Nothing else is read or written, except a one-undo safety copy in `sessionStorage` under the same key. `App.store()` returns the store (`status()`: `ok | blocked | quota`, `size()`, `exportData()`, `preview(obj, mode)`, `importData(obj, mode)`, `undo()`, `reset({ keepSettings })`, `safety()`, `unreadable()`).
- Failure handling is built in (banners): blocked storage (in-memory, export reminder, `beforeunload` prompt), full quota, unreadable data (raw copy kept and downloadable), another tab saving (adopted quietly when this tab has no unsaved progress; otherwise the learner chooses), content files that failed to load (`window.__contentErrors`, developer banner).

### Storage schema (schemaVersion 1)

Empty sections are omitted; `StoreCore.sanitize()` runs after every load, import and undo, so these shapes always hold.

```
app: 'aws-cloud-course', schemaVersion: 1, created, updated            (ISO timestamps)
profile   { name, startDate: 'YYYY-MM-DD', pace: light|standard|intensive|custom, custom: { mon..sun: 0-6 },
            restDays: ['sun'], targetDate|null, setup: bool, placement: { m03: { score, max, pct, at, passed } } }
settings  { theme: light|dark|system, text: s|m|l, motion: system|reduce|full, revision: bool, timer: 25|50 }
sessions  { s05: { status: done|partial|skipped, at: 'YYYY-MM-DD', minutes, steps: [0, 2] } }
lessons   { 'm03-l2': { done: true, at: 'YYYY-MM-DD', tested?: true } }        tested = placement test-out
quiz      { 'm03-quiz': [ { at: ISO, score, max, ms, answers: { qid: any }, results: { qid: bool }, kind?, retry?, mode? } ] }  last 5
misses    { 'm03-quiz': ['m03-q04'] }                                          for Retry incorrect
cards     { 'm03-l2-c1': { ease, interval, due, reps, lapses, last, n, again } } SM-2-lite, src/lib/srs.js
custom    { 'u-…': { front, back, src?, at } }                                  cards the learner made
checks    { 'lab:m03-lab': [0, 1, 4] }                                         ticked indexes per checklist
notes     { 'm03-l2': { text (≤ 20,000 chars), at: ISO } }
log       { 'YYYY-MM-DD': { min, sessions: ['s05'], note (≤ 400), rest: true, act } }   act = other study actions that day
attempts  { interview|mock|drill|design|behavioural|saa|exam|…: { id: [ { at, … } ] } }  last 5 per id
ext       { namespace: any JSON }                                               free space (App.ext / App.setExt)
ui        { route, scroll: { hash: y } (last 20), wb: 'YYYY-MM-DD' (Welcome back dismissed), seen: {} }
recovered { at, raw }                                                           unreadable earlier save (≤ 100 KB)
```

Months of heavy use stay well under 500 KB (unit-tested). To change the schema, bump `SCHEMA_VERSION` and add `MIGRATIONS[n]` in 01-store.js.

## 4. Progress APIs

| API | Notes |
|---|---|
| `App.lessons.complete(id, { at?, cards? })`, `.uncomplete(id)`, `.isDone(id)`, `.isTested(id)`, `.doneAt(id)`, `.count(moduleId?)` → `{ done, total }` | `complete` adds the lesson's recall cards (`<lessonId>-c<n>`, from 1, content order) unless `cards: false`; emits `lesson` |
| `App.quiz.record(quizId, { answers, results: { qid: bool }, score?, max?, ms, kind?, retry?, mode? })` | keeps the last 5; score/max are derived from `results` when omitted; updates `misses` (a right answer clears a miss). Quiz ids: `m03-quiz`, `m03-l2-quick`, `m03-review`, `m05-checkpoint`, `weekly-<date>`, `placement-m03`, `exam1` |
| `App.quiz.attempts(id)`, `.last(id)`, `.best(id)`, `.misses(id?)` (no id → `[{ quiz, q }]`), `.clearMiss(quizId, qid)`, `.latestResults()`, `.accuracy(moduleId?)` → `{ correct, total, pct }` | accuracy uses the latest answer to each question id |
| `App.cards.ensure(ids)`, `.due(date?)` (most overdue first), `.rate(id, 'again'|'hard'|'good'|'easy'|0-3)` → new state, `.get(id)`, `.content(id)` → `{ front, back, lesson? , custom }`, `.intervals(id)` (for button labels), `.addCustom({ front, back, src })` → id ("Make a card"), `.removeCustom(id)`, `.stats()` | scheduler rules are in the header of `src/lib/srs.js` |
| `App.checks.get(key, i)`, `.set(key, i, bool)`, `.list(key)`, `.count(key)`, `.clear(key)` | keys: `lab:m03-lab`, `project:p1:acceptance`, `project:p1:m1`, `practical:m05-checkpoint` |
| `App.notes.get(id)`, `.set(id, text)` (empty deletes), `.at(id)`, `.all()` | Notes view and Markdown export read these |
| `App.log.addMinutes(n, { session?, date? })`, `.minutes(date?)`, `.total()`, `.note()`, `.setNote(text)`, `.setRest(dates, on)`, `.isRest(date)`, `.day(date)` | |
| `App.attempts.record(kind, id, obj)`, `.list(kind, id)`, `.last(kind, id)`, `.all(kind)` | interview self-scores, mocks, drills, designs |
| `App.saa.record(qid, { ok, ms, kw: [hits, total] })`, `App.saa.exam(examId, { score, max, ms, answers?, byDomain? })`, `App.saa.stats()` → `{ byDomain, exams, ready }`, `App.saa.WEIGHTS`, `.DOMAINS` | Progress shows readiness from these |
| `App.ext(ns)`, `App.setExt(ns, value)` | small extra state for a feature |
| `App.settings()`, `App.setSetting(key, value)`, `App.revisionMode()`, `App.setRevisionMode(on)` | emits `settings`, `revision`; `html[data-revision="on"]` is set for CSS |
| `App.placement.register(fn(moduleId))`, `.start(moduleId)`, `.result(moduleId, { score, max })`, `.get(moduleId)`, `.PASS` (0.8) | **round 2 registers the quiz engine**; until then `start` explains that the quiz engine is needed. `result` with ≥ 80% marks the module's lessons tested out (their sessions become skipped) |
| `App.sessions.list()`, `.get(sid)`, `.status(sid)` (`done|partial|skipped|todo`), `.record(sid)`, `.date(sid)`, `.next()`, `.byItem(itemId)`, `.stepsFor(sid)`, `.steps(sid)`, `.setStep(sid, i, on)`, `.finish(sid, { minutes })`, `.finishItem(itemId, { minutes })`, `.skip(sid)`, `.reopen(sid)`, `.minutes(sid)` | a lesson session counts as done when its lessons are complete. A lab/review/checkpoint view should call `App.sessions.finishItem('m03-lab')` (or link to the session) when the learner finishes it |
| `App.plan()` | cached model: `sessions, byId, records, dates, finish, remaining, todayIds, next, streak, missed, onTrack, modules, phases, perWeek, week, dayNumber, startsIn, dayStatus(date)` |
| `App.course.modules()`, `.module(id)`, `.moduleTitle(m)`, `.moduleNum(m)`, `.phases()`, `.phase(n)`, `.phaseOf(m)`, `.lesson(id)`, `.lessonModule(id)`, `.lessons(moduleId?)`, `.item(id)` (lesson, lab, review, checkpoint), `.question(id)` → `{ q, module, lesson?, source }`, `.term(name)`, `.cardsOf(lessonId)`, `.data()` (COURSE) | missing modules are simply absent: every core screen has an empty state |

## 5. Markdown context, timer, search, printing, celebration

- `App.mdContext()` → `{ price(id), cost(expr) → { usd, ids }, fact(key), lesson(id) → { id, num, title, hash, href }, term(name) → glossary entry | null, link(hash) }` for `MD.render(md, ctx)`. `App.md(md)` and `App.mdInline(md)` render with it and fall back to escaped text if the renderer is missing.
- `App.toast(message, { kind: 'ok'|'info'|'warn'|'bad', action: { label, onClick }, timeout })` (used by `Blocks.hydrate` for "Copied").
- `App.timer.start({ minutes, session, label })`, `.pause()`, `.resume()`, `.stop()` (logs whole minutes once), `.skipBreak()`, `.state()`, `.panel({ session })` → `{ el, destroy }`. Labs can start a 50-minute billing timer with `App.timer.start({ minutes: 50, session })`. Events: `timer`.
- `App.search.open(initialText?)`, `App.search.query(text)` → results `{ type, title, sub, href }`; `/` and Ctrl/⌘+K open it. The index covers screens, modules, lessons, quick/quiz/checkpoint/SAA questions, interview questions, glossary terms, commands, cheat sheets and pages.
- `App.print('lesson' | 'cheatsheet' | 'plan' | 'page')` sets `html[data-print]` and prints. The print stylesheet hides navigation and buttons, expands `.acc-panel[hidden]`, `details`, `.tabpanel[hidden]` and `.print-expand[hidden]`, and breaks pages before `.page-break` / `.module-break`.
- `App.celebrate(kind, message)` (`module | phase | course | lesson | session`): a small stacked-blocks card; repeats within 6 s are ignored; no animation under reduced motion. Module, phase and course completions are detected by the core.
- Backup helpers: `App.exportProgress()`, `App.importProgress(file)`, `App.undoLast()`, `App.resetProgress()`, `App.exportNotes()`, `App.exportIcs()`, `App.downloadUnreadable()`. Banners: `App.banner(id, { kind, title, text, body, actions, dismissible })`, `App.removeBanner(id)`.

### Events (`App.on(name, fn)` returns an unsubscribe function)

`change {reason}`, `route`, `lesson {id, done}`, `session {id, status}`, `quiz {id, attempt}`, `cards`, `log`, `attempt`, `placement`, `profile`, `settings {key, value}`, `revision {on}`, `timer`, `boot`, and `store:` + `blocked | quota | unreadable | conflict | replaced | saved | status`. After `store:replaced` (import, undo, reset, another tab) the core re-renders the frame and calls `App.refresh()`.

## 6. UI components (`UI.*`)

| Function | Returns |
|---|---|
| `UI.dialog({ title, body, actions: [{ label, primary, danger, ghost, value, onClick(api) → false keeps it open, disabled, id }], wide, className, dismissible, initialFocus, onClose })` | `{ el, body, foot, close(value), promise }`. Native `<dialog>` with `showModal()`: focus stays inside, Esc closes, focus returns to the opener |
| `UI.confirm({ title, body, confirmLabel, cancelLabel, danger })` | `Promise<boolean>` |
| `UI.toast(message, opts)` | `{ close() }` (same as `App.toast`) |
| `UI.tabs({ label, tabs: [{ id, label, render(panel) }], selected, onChange })` | element; arrow keys, Home, End; panels render on first show; `el.selectTab(id)` |
| `UI.accordion({ items: [{ id, title, meta, open, render(panel) | content }], level, lazy, onToggle })` | element; buttons with `aria-expanded`; panels render at once (so print shows them) unless `lazy` |
| `UI.progressRing(value 0–1, { label, text, sub, size, stroke, large })` | `role="img"` ring with a dotted route track |
| `UI.progressBar(value, { label, text, valueText, small, ok, showLabel })` | `role="progressbar"` |
| `UI.badge(text, kind?, icon?)` | `kind`: `accent ok warn bad info muted` |
| `UI.statusLabel(status, text?)` | icon + word for `done partial skipped missed rest todo today` (never colour alone) |
| `UI.emptyState({ title, body, actions: [{ label, href | onClick, primary }], compact, level, motif })` | dashed card with the block-and-route motif |
| `UI.pageHead({ eyebrow, title, lede, actions })`, `UI.section({ title, id, meta, level }, ...children)`, `UI.stat(label, value, sub, { unit, card })`, `UI.table({ caption, head, rows, numeric, rowHeaders, label })` | page structure; tables are focusable scroll regions with sticky headers |
| `UI.button(label, { kind, size, icon, iconOnly, href, onClick, id, disabled, pressed, title, ariaLabel })`, `UI.field(label, control, hint)`, `UI.switch({ label, checked, onChange, id })`, `UI.segmented({ legend, name, options, value, onChange })` | form pieces |
| `UI.icon(name, cls?)`, `UI.moduleIcon(num, { done })`, `UI.motif()`, `UI.announce(text)` | icons: `today plan learn practice projects interview reference progress notes settings more search bolt menu close check chev chevLeft timer play pause stop download upload print calendar flame cards clock info warn external sun moon lab quiz flag undo trash edit list rest partial missed skip route shield` |
| `App.v.*` | `sessionRow(x, { badge, module })`, `kindBadge(kind)`, `sessionNo(x)`, `moduleName(id)`, `day(ymd)`, `setupCard()`, `paceEditor(draft, onChange)`, `projectFor(profile)`, `onTrackText(o)`, `retentionFor(moduleId)` |

## 7. CSS

- Use only the variables in `src/styles/00-tokens.css` plus the app variables in `10-base.css` (`--input-border`, `--link`, `--heat-0…4`, `--sidebar-w`, `--toc-w`, `--topbar-h`, `--tabbar-h`, `--view-max`, `--gap`, `--scrim`). `tools/qa/contrast.mjs` checks the colour pairs in both themes.
- Shared classes (contract section 16): `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-danger`, `.btn-sm`, `.btn-lg`, `.btn-icon`, `.btn-block`; `.badge` + `-accent -ok -warn -bad -info -muted`; `.card`, `.card-tint`, `.card-title`; `.muted`, `.subtle`, `.small`, `.tiny`, `.visually-hidden`; `.kbd`; `.field` (`.hint`, `.error`), `.input`, `.input-sm`, `.select`, `.textarea`, `.check`; `.stack` (`.stack-sm`, `.stack-lg`), `.row` (`.row-between`, `.row-end`, `.row-top`), `.grow`; `.tabs`/`.tab`/`.tabpanel`; `.table-wrap` + `table.tbl` (`td.num`). Also `.page-head`, `.eyebrow`, `.lede`, `.section`, `.section-head`, `.grid`, `.grid-2`, `.grid-3`, `.stats`, `.stat`, `.list`, `.item-title`, `.item-meta`, `.status`, `.empty`, `.choice`, `.seg`, `.switch`, `.prose` (70ch), `.sess-list`.
- Layout: `#view` is at most 1000 px wide (`opts.wide` gives 1180 px). Breakpoints 1024 px (sidebar), 1240 px ("On this page"), 640 px (tab bar). No page-level horizontal scroll from 320 px: give wide content its own scroll container (`.table-wrap`, `overflow-x: auto`).
- Motion: use `var(--dur)` and `var(--ease)`; under reduced motion (system or Settings) transitions are off (`transition: none`) and animations end at once.
- Revision mode: `html[data-revision="on"]` (also `App.revisionMode()`); round 2 decides what to hide.

## 8. Tests and QA

- Unit: `node --test tests/unit/*.test.mjs` (srs, schedule, match, store, App APIs). Note: `npm run test:unit` passes directories, which Node 22+ no longer accepts.
- Browser: `node tests/browser/run.mjs [--target fixture|content|real|all] [--only text] [--list]`. Add a file `tests/browser/<feature>.spec.mjs` exporting `default (t) => { t.test(name, async (c) => {…}, { viewport, isMobile, init, targets }) }`. `c` gives `page`, `open(hash)`, `reload()`, `setup(profile)`, `go(hash)`, `h1()`, `hash()`, `info()` (first lesson/module, session count), `noHScroll(label)`, `tabTo(selector)`, `axe(label)` (serious and critical violations), `download(trigger)`, `newPage()`, `assert`. Every test fails on any console error, page error or network request.
- Targets: `fixture` = the real app with the small content in `tests/fixtures/content/` (deterministic); `content` = the real app with the real `src/content/`, built the same way (skips source files that do not parse); `real` = `aws-cloud-course.html` from `node tools/build.mjs --no-validate`.
- Screenshots: `node tools/qa/screens.mjs [--fixture] [--only today,lesson] [--full]` → `docs/screenshots/<screen>-<desktop|phone>-<light|dark>.png` (Today, a lesson, a quiz, Progress, Settings). Extend `SCREENS` for new screens.

## Changes to the core

Record every change round 2 makes to `src/app/01–29`, `src/styles/10–39` or `tests/browser/run.mjs` here (file, what, why).

| File | What | Why |
|---|---|---|
| `src/app/02-app.js` | `App.saa.stats()` ignores exam attempts marked `partial: true` (a build where an exam has fewer than 65 questions) for `best` and `last` | a partial exam must not satisfy the "80% on both exams" booking rule |
| `src/app/08-search.js` | indexes drills, design exercises, mocks, STAR prompts, projects, ADRs and service-map rows (types `practice`, `project`, `adr`, `map`) | global search across everything the learner can open |
| `src/app/15-progress.js` | "Practise this domain" opens `#/practice/saa?focus=domain-N` | lands on the weak domain instead of the trainer's default |
| `src/app/16-notes.js` | notes stored under `star-NN` are titled "STAR story: …" and link to `App.href.star(id)` | STAR stories are notes (see below) |
| `src/app/33-lab.js` | the lab lede links "Project Pn" to the project page when the project exists | navigation from a lab to its portfolio milestone |
| `src/app/38-reference.js` | glossary entries show "Taught in" (the entry's `lesson`, else the first lesson that links the term, else its `module`); reference pages render `intro` | entries carry `module`, not `lesson`; pages use `intro` |
| `src/styles/39-print.css` | print resets the code and syntax-colour variables too | code printed from the dark theme was dark on dark |
| `src/styles/45-quiz.css` (new) | spacing and cards for quiz-engine questions; feedback buttons wrap | questions ran into each other; long "Revise …" buttons overflowed at 390 px |
| `src/app/30-engine.js` | try-it code blocks sit in their own scroll box | a wide code line widened the page (lesson 11.4 was 1,411 px wide at 1,280 px) |
| `src/app/33-lab.js`, `src/styles/40-lab.css` | "Steps ticked" updates as steps are ticked; two lab texts wrap at 320 px | the count stayed stale; sideways scroll on phones |
| `src/styles/20-layout.css` | top-bar buttons never shrink; the brand name gives way first | the search button was squeezed and the bar overflowed by 4 px with a lab timer running |
| `src/styles/25-components.css` | print expands every collapsed section; focus rings on tabs are no longer clipped | Go deeper, follow-up answers and flashcard backs did not print |
| `src/styles/30-views.css` | lighter glossary layout | the glossary took 70–170 ms to open and lost 40 px of width on phones |
| `src/styles/50-renderers.css` | focus rings on code blocks are no longer clipped | keyboard focus was visible on one edge only |

## Round 2 screens (views registered after the index views)

| Route | File | Notes |
|---|---|---|
| `#/interview` (`?q=<id>`) | `src/app/35-interview.js` | question bank with filters, speaking timer, reveal, follow-ups, self-score |
| `#/interview/mock/:id`, `#/interview/drill/:id`, `#/interview/design/:id` | `35-interview.js` | timed mock (sections, notes, rubric), drill (hints, checklist, walk-through), design exercise (model and cost) |
| `#/interview/star` (`?id=star-NN`) | `35-interview.js` | STAR prompts with a four-field story editor; `App.href.star(id)` |
| `#/practice/saa` (`?focus=weak|all|drills|domain-N|task-N.N`, `?q=<id>`) | `src/app/36-saa.js` | scenario trainer with keyword highlighting; questions of untaken practice exams are held back unless the learner includes them |
| `#/practice/exam/:id` (`?review=`) | `36-saa.js` | 65 questions, 130-minute countdown that survives reloads, flags, results by domain |
| `#/reference/saa-map` (`?task=`) | `36-saa.js` | task statements → lessons, labs and practice questions |
| `#/projects`, `#/projects/:id` | `src/app/37-projects.js` | milestones and acceptance as checklists, README download, rubric self-score |
| `#/reference/service-map` (`?cat=`, `?q=`), `#/reference/commands` (`?q=`), `#/reference/adrs` (`?id=`) | `src/app/39-reference-more.js` | `App.href.adr(id)` |

Saved state added by these screens (all through the documented APIs, inside the one storage key):

- `App.attempts` kinds: `interview` `{ score }`; `mock` `{ scores, total, minutes, notes }`; `drill` and `design` (minutes used, self-check); `project` `{ scores, total, max }`; `saa` per question `{ ok, ms, kw: [hits, total] }`; `exam` `{ score, max, ms, answers, byDomain, …, partial? }`.
- `App.checks` keys: `drill:<id>`, `project:<id>:m<n>` (milestone n, counted from 1), `project:<id>:acceptance`.
- `App.notes`: STAR stories under the prompt id (`star-01` …), so they appear in Notes and its Markdown export.
- `App.ext` namespaces: `interview` (bank filters and unsaved notes), `saa-trainer` (focus and current question), `saa-exam` (the running exam: order, answers, flags, deadline).

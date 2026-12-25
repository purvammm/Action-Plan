# App API (app core)

Reference for developers who build screens (`src/app/30-…` to `59-…`) and widgets (`src/app/60-…` to `79-…`) on top of the app core. The contract behind it is `docs/ARCHITECTURE.md`; this file documents what the core actually provides. Everything lives on `window.SD`; `window.SD` is exposed for tests.

## 1. Files, load order and lifecycle

| Files | What they define |
|---|---|
| `src/app/00-core.js` | `SD.util`, `SD.bus`, `SD.onReady` |
| `01-icons.js`, `02-highlight.js`, `03-ui.js` | `SD.ui.icon`, `SD.highlight`, the components in `SD.ui` |
| `04-store.js`, `05-router.js`, `06-layout.js`, `07-search.js` | `SD.store`, `SD.router`, `SD.layout`, `SD.search` |
| `08-plan.js`, `09-srs.js`, `10-quiz.js`, `11-timer.js` | `SD.plan`, `SD.srs`, `SD.quiz`, `SD.timer` and `SD.ui.focusTimer` |
| `12-embeds.js`, `13-zip.js`, `14-progress.js`, `15-sessions.js` | `SD.widgets`, `SD.embeds`, `SD.zip`, `SD.files`, `SD.progress`, `SD.sessions` |
| `20-…` to `28-…` | core screens: welcome, today, session, plan, progress, notes, settings (+ sources), dev gallery |
| `99-boot.js` | boot |
| `src/styles/00-tokens.css` … `06-screens-core.css`, `90-print.css` | tokens, base, layout, components, code, lesson content, core screens, print |

All scripts are classic scripts concatenated in file-name order at the end of `<body>` (one inline script, CSP-hashed: no `eval`, no inline `on…=` attributes, no external URLs). Scripts only **define** things at load time; nothing touches content until boot.

Boot (`99-boot.js`): apply the saved theme early → decode `#course-data` (gzip-base64 through `DecompressionStream`, or plain JSON in `--dev` builds) → `SD.C` (missing banks become `[]`/`{}`) → `SD.store.open()` → shell → `SD.onReady` callbacks → route (first run goes to `#/welcome`; an empty hash reopens the last route and scroll position). `document.documentElement.dataset.ready === "1"` when the first screen is drawn (tests wait for it).

**Add a script or stylesheet:** drop a file into `src/app/` or `src/styles/` with a number in your range (screens `30-`–`59-`, widgets `60-`–`79-`; CSS the same numbers, for example `30-learn.css`, `62-w-cache.css`) and rebuild with `node tools/build.mjs --dev`. Use the IIFE pattern of the existing files: `(function (root) { const SD = root.SD; … })(typeof window !== 'undefined' ? window : globalThis);`.

## 2. `SD.util`

HTML safety:

| | |
|---|---|
| ``html`…` `` | Tagged template; every interpolation is escaped unless it is `SafeHtml` (from `raw()` or another ``html``). Arrays are joined; `null`, `undefined`, `true` and `false` render nothing. Returns `SafeHtml`: use `String(x)` or `el.innerHTML = String(x)`. |
| `raw(s)` | Marks trusted HTML (content HTML from the build, our own markup). |
| `esc(s)`, `textOf(html)` | Escape text; plain text of an HTML string (not a sanitiser). |

```js
const { html, raw } = SD.util;
el.innerHTML = String(html`<h2>${lesson.title}</h2><div class="prose">${raw(lesson.how)}</div>`);
```

DOM: `$(sel, root)`, `$$(sel, root)` (array), `on(root, event, selector, fn)` → `off()` (delegation; `fn(event, matchedElement)`), `setHTML(el, html)`.

Dates (the learner's local time zone; dates are `"YYYY-MM-DD"` strings): `todayISO()`, `iso(dateOrTimestamp)`, `isDateStr`, `parseISO` (local noon), `addDays(d, n)`, `addMonths`, `diffDays(a, b)` (a − b), `weekday(d)` (Mon = 0), `weekdayKey(d)` (`"mon"`), `weekStart(d)` (Monday), `isoWeek(d)` → `{ year, week }`, `monthStart`, `daysInMonth`, `fmtDate(d, { weekday, year })` ("Thursday 7 January 2027"), `fmtShort(d, { year })` ("Thu 7 Jan"), `fmtMonth`, `fmtTime(ts)`, `fmtRelDay`. `SD.util.now()` returns the current `Date`; tests replace it.

Numbers and text: `fmtNum(n, digits)`, `pct(x)`, `fmtBytes`, `fmtMinutes(m)` ("1 h 5 min"), `plural(n, "card")`, `clamp`, `sum(arr, fn)`, `uniq`, `groupBy(arr, fn)` → `Map`, `uid(prefix)`, `debounce(fn, ms)` (with `.flush()`, `.cancel()`, `.pending()`), `normAnswer(s)` (case, spaces, punctuation, hyphens and accents removed), `parseNumber("1.5 lakh" | "2.5k" | "3e6" | "20 GB", unit)`.

Randomness: `rng(seed)` (mulberry32; a string seed is hashed with FNV-1a `hash32`, as in `SDModels.core`), `shuffle(arr, rand)`.

Files (work on `file://`): `download(name, textOrBlob, mime)`, `copy(text)` → `Promise<boolean>` (clipboard API, then a `textarea` fallback), `readFile(file)` → `Promise<string>`.

Events: `SD.bus` is an emitter (`on`, `off`, `emit`); the router emits `"route"`. `SD.util.emitter()` makes a new one.

## 3. `SD.ui` components

Builders return `SafeHtml`; behaviour (copy buttons, tabs, dialogs) is wired once by `SD.ui.install()` with delegation, so markup inserted later works too.

| Builder | Notes |
|---|---|
| `icon(name, { size, label, cls })` | 71 inline SVG icons (`SD.icons`; see `#/dev/ui`). Decorative unless `label` is given. |
| `button({ label, kind, size, icon, iconRight, iconOnly, href, external, act, testid, attrs, disabled, pressed, block, cls })` | `kind`: `primary`, `secondary`, `ghost`, `danger`; `size`: `sm`, `lg`. `href` renders a link. `act` sets `data-act` for delegation. `iconOnly` needs `label` (becomes `aria-label`). |
| `badge(text, tone, { icon, title })`, `kindBadge(kind)`, `kindLabel(kind)` | tones `neutral`, `accent`, `blue`, `ok`, `warn`, `danger`, `outline`; session kinds have their own icon and tone. |
| `chip(text, { pressed, act, value, count })` | Toggle filter (`aria-pressed`). |
| `kbd(text)` | Key cap. |
| `progressBar(pct, { label, size, tone, showValue })`, `ring(pct, { size, label, text, sub, tone })` | `role="progressbar"` / `role="img"` with labels. |
| `blueprint({ done, total, label, marks: [{ at: 0–1, label, done }] })` | Progress drawn as a plan: solid done line, dashed rest, milestone ticks. |
| `callout(kind, html, { title })` | `tip`, `watch`, `interview`, `prod`, `note` (same markup as content callouts). |
| `tabs({ id, label, tabs: [{ id, label, html, icon }], selected })` | ARIA tabs; arrow keys, Home and End. Fires `sd:tab` (bubbles). Panels carry `data-label` (printed). |
| `accordion([{ title, html, open, meta, id }])` | Native `<details>`. |
| `codeBlock(code, lang, { lines, highlight: [n], title, copy, maxHeight, wrap })` | Highlighted block with a Copy button; `lines: true` adds line numbers. |
| `highlight(code, lang)`; `SD.highlight.html/lines/tokens/norm/label` | Highlighter for `java`, `sql`, `bash`/`console`, `powershell`, `yaml`, `json`, `http`, `properties`, `lua`, `xml`, `text` (aliases: `sh`, `yml`, `ps1`, `html`, `ini`, …). |
| `terminal([{ cmd, out, prompt }] \| consoleText, { title })` | Prompt, command and output kept apart; "Copy commands" copies only commands. |
| `pageHead({ crumbs: [{ label, href }], eyebrow, title, lead, actions, meta, testid })` | The page header; the `<h1 id="page-title" tabindex="-1">` receives focus after navigation. |
| `empty(msg \| { title, body, action, compact, cls: 'empty-row' })` | Empty state with the blueprint drawing. |
| `statTile({ label, value, sub, icon, tone, href })`, `dimension(label)`, `heatmapScale(labels)` | |
| `segmented({ name, label, options: [{ value, label, icon, hint }], value, size, hideLabel })` | Radio group styled as a segmented control (arrow keys work). |
| `field({ id, label, type, value, hint, placeholder, rows, options, attrs, optional, labelHidden })` | `type`: any input type, `textarea` or `select`. Label, hint and `aria-describedby` wired. |
| `switchField({ id, label, checked, hint })`, `table({ columns: [{ label, key, align, render }], rows, caption, maxHeight, empty })` | Tables get a sticky header inside their own keyboard-scrollable container. |
| `dialog({ title, body, actions: [{ label, value, kind, disabled, testid, onClick(dialog, close) }], size, sheet, dismissible, initialFocus, onOpen(dialog, close), onClose, testid })` → `Promise<value \| null>` | Native modal `<dialog>`: focus trapped and restored, Escape closes. `onClick` returning `false` keeps it open. `sheet: true` is a bottom sheet on phones. |
| `confirm(message, { title, ok, cancel, danger })` → `Promise<boolean>` | |
| `toast(message, tone, { action: { label, onClick }, timeout })` | `#toasts` is `aria-live="polite"`; `danger` toasts are alerts. |
| `banner({ id, tone, title, html, actions: [{ label, kind, onClick(close) }], dismissible })`, `closeBanner(id)` | Page-level notices above the content (storage warnings use them). `data-testid="banner-<id>"`. |
| `announce(text)` | Screen-reader announcement (`#sd-live`). |
| `celebrate({ title, body, action: { label, href } })` | Small "plan drawn" celebration; static under reduced motion. |
| `focusTimer({ el, sid, minutes, onMinutes, onLength })` | See §9. |
| `reducedMotion()`, `theme()` | Current effective settings (for widgets). |

```js
SD.ui.dialog({ title: 'Delete this card?', body: SD.util.html`<p>${card.front}</p>`,
  actions: [{ label: 'Cancel', value: null }, { label: 'Delete', value: 'yes', kind: 'danger' }] })
  .then((v) => { if (v === 'yes') SD.srs.removeUser(card.id); });
```

## 4. CSS: tokens and classes

Tokens (`00-tokens.css`) exist for both themes; a container with `.theme-dark` or `.theme-light` re-scopes them (the gallery uses this). Use tokens, never raw colours:

- Surfaces: `--bg`, `--bg-soft` (sidebar), `--surface` (cards), `--surface-2` (panels), `--surface-3` (tints), `--border`, `--border-strong`, `--control-border` (inputs, 3:1), `--overlay`.
- Text: `--text`, `--text-2`, `--muted`. Accent (slate): `--accent`, `--accent-hover`, `--accent-fg`, `--accent-tint`. Blueprint blue: `--blue`, `--blue-tint`, `--blue-soft`, `--blue-border`, `--link`, `--focus`.
- Status: `--ok`, `--warn`, `--danger` with `-tint` and `-border`; `--danger-fg`.
- Diagrams (DIAGRAMS.md §1): `--d-ink`, `--d-line`, `--d-fill`, `--d-fill-2`, `--d-accent`, `--d-muted`, `--d-hot`, `--d-ok`, `--d-warn`, `--d-region`.
- Code: `--code-bg`, `--code-text`, `--code-gutter`, `--tk-*` (token colours); terminal: `--term-*`. Heatmap: `--heat-0` … `--heat-4`. Grid motif: `--grid-line`, `--dim-line`.
- Shape and type: `--r-xs` … `--r-xl` (6–18 px), `--shadow-sm`, `--shadow`, `--shadow-md`, `--shadow-lg`, `--font`, `--mono`, `--fs-*`, `--measure` (70ch), spacing `--s1` … `--s16`, motion `--t-fast`/`--t`/`--t-slow` (150/200/250 ms).

Settings on `<html>`: `data-theme="light|dark"`, `data-motion="reduce|full"` (all transitions and animations stop under `reduce`), `class="text-s|text-m|text-l"` (root size 15/16/18 px; size everything in `rem`). `body.revision` is revision mode: `.rev-hide` disappears, `.rev-only` appears.

Layout and helpers: `.card` (+ `.card-head`, `.card-title`, `.card-sub`, `.card-foot`, `.card-lg`, `.card-flat`, `.card-tint`, `.card-blue`), `.grid .grid-2/3/4/auto`, `.layout-2` (content + 340 px side column), `.col-stack`, `.stats`, `.btn-row`, `.row`, `.row-sm`, `.spread`, `.stack`, `.section-title`, `.muted`, `.small`, `.nums` (tabular figures), `.visually-hidden`, `.print-only`, `.no-print`, `.page-break-before`.

Lesson content goes inside `.prose` (`05-content.css`): headings, lists, `.table-wrap` tables, `.callout-*`, `pre.code`, `pre.terminal` (`.t-line`, `.t-prompt`, `.t-cmd`, `.t-out`), `.sd-fact`, `.sd-xref`, `.sd-term`, `.rev-hide`/`.rev-only`, `.sd-embed`. Shared lesson-part styles: `.lesson-part`, `.part-title`, `.part-num`.

Print (`90-print.css`): navigation hidden, `<details>` opened (on `beforeprint`), every tab panel printed with its label, `section[data-module] + section[data-module]` and `[data-print-break]` start new pages.

## 5. Screens and routes

```js
SD.router.register('learn', render, { title: (args) => 'Learn', nav: 'learn' });
function render(root, args, ctx) {          // root = <main>, args = path segments after the name
  root.innerHTML = String(SD.util.html`${SD.ui.pageHead({ title: 'Learn' })}…`);
  const off = SD.util.on(root, 'click', '[data-act="x"]', (e, b) => { … });
  return () => off();                       // optional cleanup, called before the next route
}
```

- Hashes are `#/name/arg1/arg2?key=value#anchor`. The longest registered prefix wins (`settings/sources` and `settings` coexist). `ctx` is `{ name, path, query, anchor, hash, initial }`.
- After `render`, the router sets `document.title`, marks the navigation item (`nav`; sub-routes such as `lab`, `quiz`, `sim`, `canvas` map to Practice, `review`/`checkpoint` to Learn, `glossary`/`numbers`/`commands` to Reference), hydrates embeds in `<main>` (`hydrate: false` to opt out), scrolls to `#anchor` when present, focuses `#page-title`, and stores the route for reopening. Widgets mounted under `<main>` are destroyed on the next navigation.
- `SD.router.go(hash, { replace })`, `refresh()` (redraw, keep scroll), `current()`, `href(name, ...args)`, `has(name)`, `names()`, `setTitle(text)`.
- Unregistered routes show "Page not found"; in `--dev` builds the routes listed in ARCHITECTURE §9 say which build step adds them.
- In-page links (`href="#id"`, the skip link) never change the route; anchors inside a route use `#/route#id`.
- **Anchors the Session screen links to** (please give these ids to the parts of lesson and lab pages): lessons `#part-tryit`, `#part-quick`, `#part-example`; labs `#setup`, `#steps`, `#cleanup`; reviews `#miniround`; checkpoints `#practical`.
- "On this page" (≥ 1280 px): `SD.layout.setToc([{ id, text, level }])` or `SD.layout.tocFrom(root, 'h2, h3')` (adds ids where missing); it clears on navigation.
- `SD.sessions`: `steps(session)`, `row(session, { relative, module, date })` (a `<li>` for `ul.srows`), `itemLink(contentId, anchor)` → `{ href, label, kind }`, `lessonInfo(lessonId)` (outline entry with `module`), `lessonItems(session)`, `moduleById`, `phaseByNum`, `STATUS`, `relDate`.
- `SD.layout`: `render()`, `refreshOutline()`, `setActive(nav)`, `openSidebar()`, `closeSidebar()`, `openMore()`, `applySettings()`, `setSetting(key, value)`, `toggleRevision()`, `cycleTheme()`, `setToc`, `tocFrom`.
- `SD.search.open(text)`, `query(text)` → entries `{ t, k, r, s }` (from `COURSE.search` plus pages, sessions and the outline). Shortcuts: `/` and `Ctrl/⌘ + K`.

## 6. State: `SD.store`

`SD.store.data` is the object in `localStorage["system-design-course:v1"]` (ARCHITECTURE §4). Read it directly; **change it only through `update`**:

```js
SD.store.update((d) => { d.notes['m03-l4'] = text; }, { note: 'm03-l4' });  // saves within 300 ms, emits "change"
SD.store.on('change', (data, info) => { … });                               // info.replaced after import, undo or reset
```

- `save()` (now), `saveSoon()`, `touch()` (save without a change event), `flush()` (also on `pagehide` and `visibilitychange`).
- Status: `ok`, `blocked` (memory mode; banner shown), `quotaFull`, `conflict` (another tab wrote the key: saving pauses until the learner reloads or keeps this tab's version), `bytes`, `rev` (increments on every change; use it as a memo key).
- Other tabs: the store keeps the raw text it last read or wrote and reads the key again before every write (debounced saves, `save()`, `flush()` on `visibilitychange`/`pagehide`, imports, resets and undo). When the text differs, another tab wrote it: nothing is written, `conflict` is set and `external` fires (`{ via: "check" }`; the `storage` event fires it too, with `{ via: "storage", event }`), which opens the "changed in another tab" banner. **Reload** writes nothing on the way out; **Keep this tab's version** asks for a confirmation and then calls `keepMine()`, which writes this tab's data over the other tab's and resumes saving.
- Events: `change`, `saved`, `flush`, `blocked`, `quota`, `quota-ok`, `external`, `replaced`, `exported`.
- Backup: `exportObject()`, `exportJSON()`, `exportFile()`; `validateImport(obj)` → `{ ok, errors, data }`; `summarize(current, incoming)` → rows; `importJSON(obj, 'replace' | 'merge')`; `undoInfo()` → `{ kind, at } | null`; `undo()`; `reset()`; `migrate(obj)`; `defaults()`.
- Unreadable stored data is kept as `data.recovered = { at, text }` until the learner downloads or deletes it.
- Additions to the ARCHITECTURE §4 shape: `ui: { welcomeSeen }` (UI state), `undo: { kind, at, snapshot }` (one-step undo of an import or reset; never exported), `recovered` (above), card history `cards[id].h = [[date, boxBefore, rating 1–4], …]` (last 6, for retention), session `startedAt`/`steps`, lab `result: { line, ok, at }` (Self-checked).
- Merge keeps this browser's profile, settings and last route, and the more advanced or newer entry elsewhere (done beats partial; newer card state; quiz attempts united, last 10 kept; notes joined).

## 7. `SD.plan`

Pure functions in `SD.plan.pure` take `{ course, data, today }` (unit tests: `tests/unit/plan.test.mjs`); wrappers use `SD.C` and `SD.store.data`.

| Call | Returns |
|---|---|
| `queue()` | session ids in the chosen order |
| `projected()` | `{ items: [{ sid, date, status, projected }], bySid, byDate, start, finish, remaining, weekly, complete }`. Done and skipped sessions keep their finish dates; the rest are laid out from today (or the start date) at the pace, after the sessions already finished today |
| `today()` | `{ date, capacity, rest, due: [sid], doneToday: [sid], next, nextDate, complete, beforeStart }` |
| `nextSession()`, `session(sid)`, `status(sid)` (`todo`/`partial`/`done`/`skipped`), `dateOf(sid)` | |
| `capacity(date)`, `weekTotal()`, `paceTable()`, `paceLabel()` | pace: Light 6, Standard 9, Intensive 14 a week, or Custom 0–3 per weekday; `settings.restDays` dates have none |
| `weekInfo()` | `{ day, week, weekStart, weekEnd, iso, started }` |
| `streak()` | `{ current, best, lastDay, missedOnce, missedDay }`: a day counts with a finished session or 15 logged minutes; one missed planned day is flagged, a second in a row resets; rest days never break it |
| `welcomeBack()` | `{ missed: [dates], next }` or `null`; `markRest(dates)`, `dismissWelcome()` |
| `phases()`, `currentPhase()`, `currentModule()` | a phase is complete when its checkpoint session is done |
| `setStep(sid, key, on)`, `logMinutes(sid \| null, minutes)`, `finish(sid, minutes)` → `{ session, phaseCompleted, courseCompleted }`, `skip(sid)`, `reopen(sid)` | `finish` sets the session's total minutes and adjusts today's log by the difference |
| `completeLesson(lessonId, on = true)`, `isLessonDone(lessonId)` | completing adds the lesson's flashcards |
| `placementQuestions(module)`, `recordPlacement(moduleId, { score, total })` | the placement check shared by the welcome page and the module page: up to 8 auto-checked questions from the module quiz and its lessons' quick questions (seeded per module and day); recording stores `placement[moduleId] = { at, score, total, passed }` and, on a pass (80% or more), `lessons[id].testedOut = today` for every lesson of the module → the record |
| `weeklyQuiz(date)`, `catchupQuiz(date)` | `{ id, title, modules, questions }`: seeded by ISO week (or date), interleaved across started modules' quizzes; each question has `_ref` and `_module` |
| `ics()` | iCalendar text: one all-day event per projected session |

## 8. `SD.srs` (flashcards)

Leitner boxes 0–4 with intervals 1, 3, 7, 16, 35 days. New: box 0, due tomorrow. Again → box 0, due tomorrow, lapses + 1; Hard → same box, `max(1, floor(interval / 2))` days; Good → next box (max 4); Easy → two boxes up (max 4). Retention = Good/Easy share of reviews made at box ≥ 2 in the last 30 days.

- Card ids: `<lessonId>#<n>` (n from 1, the lesson's `recall.cards`), `u-…` for the learner's own cards (`userCards`, plain text, escaped when shown).
- `due(date)` (cards whose content is in the build), `stats()`, `add(ids)`, `addLesson(lessonId)`, `lessonCardIds(lessonId)`, `addUser({ front, back, source })` → `{ id, existed }` (a quiz miss uses `source: "quiz:<quizId>/<questionId>"` and is not duplicated), `editUser`, `removeUser`, `rate(id, 'again' | 'hard' | 'good' | 'easy' | 1–4)`, `preview(id, rating)` ("in 3 days"), `content(id)` → `{ front, back, source, href }`.
- `SD.srs.review(el, { ids, limit, onDone, compact, autofocus })` → `{ destroy }`: the review UI (Show answer, then Again/Hard/Good/Easy; keys Space and 1–4 while focus is inside). The Practice → Flashcards screen can use it as is.

## 9. Focus timer

`SD.ui.focusTimer({ el, sid, minutes: 25 | 50, onMinutes(m, sid), onLength(m) })` → `{ destroy }` mounts the timer card. There is one timer for the app (`SD.timer`: `start({ minutes, sid, onMinutes })`, `pause`, `resume`, `reset`, `skipBreak`, `setLength`, `state()`, `minutesFor(sid)`, `subscribe(fn)`): it keeps running across screens (a pill in the top bar and sidebar links back), reports whole focus minutes to the `onMinutes` given at start (when a block ends, on pause and on stop) and runs a 5-minute break after each block. The Session screen passes `onMinutes: (m) => SD.plan.logMinutes(sid, m)`.

## 10. `SD.quiz` (one engine for every question)

```js
const q = SD.quiz.render(el, module.quiz, { id: `${module.id}-quiz`, mode: 'quiz', onDone: (r) => …, doneHref: `#/learn/${module.id}` });
SD.quiz.render(el, lesson.quick, { id: `${lesson.id}-quick`, mode: 'list', lessonId: lesson.id });
```

- `render(el, questions, { id, mode: 'quiz' | 'list', save = true, seed, lessonId, onResult(q, result, answer), onDone({ score, total, seconds, wrong, pct, retry }), doneHref, doneLabel })` → `{ destroy, restart }`. `quiz` shows one question at a time with progress and a summary; `list` shows all questions (quick questions, try-it tasks) and adds the summary when every question is committed. Every attempt is saved to `quizzes[id]` (`{ at, score, total, seconds, wrong, answers, retry? }`, last 10).
- Types (AUTHORING §6): `single`, `multi` (partial credit, wrong picks subtract), `order` (arrow buttons or Alt + ↑/↓), `match` (a select per row), `text` (tolerant, optional `pattern`), `number` (`tolerance: { rel | abs | factor }`, accepts "2.5k", "1.5 lakh", units), `estimate` (`SDEstimator.compute(inputs or COURSE.presets[preset].inputs)[ask]`, else `answer`; factor-of-two band; excluded from the score when no model exists), `open` and `design` (model answer, self-check list and a Got it / Partly / Missed it rating: "Self-checked"), `code` (paste a Surefire "Tests run: N, Failures: F, Errors: E" summary or a verify PASS/FAIL line: "Self-checked (local run)"; offers the starter as a zip when `starter` files are in `COURSE.files`). `task: predict | fill | fixbug | order | command | choose` adds a label.
- The learner commits before any reveal; afterwards every option shows its `why`, the question shows `why`/`explain`, wrong answers offer **Make a card**, and the summary offers **Retry incorrect**.
- `check(question, answer)` → `{ ok, points, partial, … }` is pure (`tests/unit/quiz.test.mjs`). Also `parseSummary(text)`, `estimateModel(q)`, `correctText(q)`, `latest(id)`, `attempts(id)`, `save(id, attempt)`, `makeCard(q, quizId)`, `routeFor(id)`, `titleFor(id)`, `mountQuestion(el, q, opts)` (one question without a summary).
- Quiz ids: `<moduleId>-quiz`, `<lessonId>-quick`, `<lessonId>-tryit`, `<reviewId>`, `<checkpointId>`, `place-<moduleId>`, `weekly-<year>-w<NN>`, `catchup-<date>`, `sprint-<NN>`. Mastery and "Retry incorrect" on Today read these. `titleFor` names them "Module 3 quiz", "Lesson 3.4 quick questions", "Lesson 3.4 Try it", "Module 3 review quiz", "Phase 1 checkpoint test" (from `COURSE.phases[].checkpoint`), "Placement: module 3", "Weekly mixed quiz, week 2", "Catch-up quiz, Mon 4 Jan" and "Estimation sprint 1: SangamLink at launch" (from the preset's title); `routeFor` sends sprints to `#/practice/sprints/<id>` and catch-up quizzes to `#/session/catchup`.
- Design questions mount the `canvas` widget when it is registered: config `{ id: "<quizId>--<questionId>", task: { prompt, minutes, checklist, model, first } }`. The canvas then owns **Commit** and the model answer (its Check tab holds the checklist): the question draws no commit button and no model of its own, records the commit from `ctx.onCommit({ id, committed, minutes })` (the answer is `{ text: "", rating, canvas, minutes }`, stored as `{ r, t, min }`) and asks only for the Got it / Partly / Missed it rating. A canvas committed on an earlier visit opens with the rating. Without the widget (or if it fails to start) the question is a text area with its own commit button, model answer and checklist.

## 11. Widgets and embeds

```js
SD.widgets.register('cache-sim', {
  title: 'Cache simulator', label: 'Real algorithms on seeded streams',
  mount(el, config, ctx) { /* draw into el */ return { destroy() { /* stop timers */ } }; },
});
```

- `ctx = { lessonId, store: SD.store, log(right), reducedMotion, theme, onCommit }`; `log(true | false)` counts a prediction under `predictions[config.id || name]`.
- `SD.widgets.mount(el, name, config, { lessonId, onCommit, frame: false })` → `{ destroy }` draws a titled frame with the label badge (`frame: false` skips it, for full-page simulators). Unknown names show "Simulator not available in this build"; a widget that throws shows an error box. Also `has`, `get`, `list`.
- `SD.embeds.hydrate(root)` (the router runs it on `<main>`; call it after inserting content later): diagrams from `SD.C.diagrams` via `SDDiagram.render(spec, { width })`, re-rendered when the container width changes (a `data-min-width` on the SVG turns on sideways scrolling; without `SDDiagram` the title and `alt` show in a box), widgets from `data-widget`/`data-config`, `pre.code` highlighting with copy, `pre.terminal` frames, keyboard-scrollable `.table-wrap`, external links (new tab, `rel="noopener noreferrer"`), callout icons and glossary tooltips. `SD.embeds.diagram(el, id)` draws one diagram; `SD.embeds.add(fn)` adds a hydration step; `cleanup(root)` destroys what was mounted.

## 12. Files and zips

`SD.zip({ "folder/file.txt": "text" | Uint8Array })` → `Uint8Array` (store-only zip with CRC-32 and UTF-8 names; `SD.zip.crc32(bytes)`). `SD.files.all()`, `under(prefix)`, `download(path)`, `downloadZip(prefix, name)` (paths in the zip start at the prefix's last folder).

`COURSE.files` holds each lab's `fileList` (the lab files: everything under `dir` except `solution/`, or the lab's `files` subset), the text files of each lab's `dir/solution/` (the lab page's separate "Model solution (.zip)"), every machine-coding folder and every project folder (build output and binaries are left out).

## 13. Progress and notes

`SD.progress`: `modules()` → `{ m03: { done, total, pct } }`, `module(id)` (sessions, lessons, quiz accuracy, retention, mastery), `overall()`, `quizAccuracy(filter)`, `weakest(n)` (with fix links), `weakestTopic()`, `heatmap(days)`, `readiness()` (from `mocks[].scores`: a mean ≥ 3 with no 1 is a hire signal). `SD.notes`: `entries()`, `markdown()`, `exportMarkdown()`.

## 14. Testing

- Unit: `node --test tests/unit/plan.test.mjs tests/unit/srs.test.mjs tests/unit/quiz.test.mjs` (the scripts load into a `vm` context with a fake `localStorage`).
- Every browser suite: `node tests/e2e/run.mjs` builds the course once (`--dev`; `--full` for a validated build, `--html <file>` to test an existing build) plus the fixture course into a scratch folder (`--out <folder>` keeps it), runs `smoke-core`, `learn`, `widgets-a`, `widgets-b` and `canvas` against that file (`--only smoke-core,canvas` for some), prints the checks passed per suite and exits with 1 on any failure. `node tools/test-all.mjs` runs it as its `e2e` step. Each suite also runs alone with the HTML path as its argument (`learn.mjs` takes `[fixture.html] course.html`).
- Browser, app core: `node tests/e2e/smoke-core.mjs <file.html>` (first run, network and console, paint time, persistence, export → reset → import → undo, blocked storage, another tab (the save race, writes without a storage event, Reload and Keep this tab's version), layouts at 320–1920 px, keyboard path, search, revision mode, print, axe-core in both themes). `SD_SHOTS=<folder>` also saves screenshots.
- `#/dev/ui` shows every component and question type in both themes.

## 15. Contrast (WCAG 2.2 AA)

Text needs 4.5:1, non-text parts (focus rings, input borders, progress fills, diagram lines) 3:1. Every pair the components use, computed from `00-tokens.css`:

| Use | Tokens | Light | Dark | Needs |
|---|---|---|---|---|
| Body text | `--text` on `--bg` | 17.85 | 15.72 | 4.5 |
| Text on cards | `--text` on `--surface` | 17.85 | 14.51 | 4.5 |
| Text on panels | `--text` on `--surface-2` | 17.06 | 13.57 | 4.5 |
| Text on tints | `--text` on `--surface-3` | 16.30 | 12.43 | 4.5 |
| Secondary text | `--text-2` on `--surface` | 10.35 | 10.82 | 4.5 |
| Secondary text on tints | `--text-2` on `--surface-3` | 9.45 | 9.26 | 4.5 |
| Muted text | `--muted` on `--surface` | 5.44 | 7.20 | 4.5 |
| Muted text on panels | `--muted` on `--surface-2` | 5.20 | 6.73 | 4.5 |
| Muted text on tints | `--muted` on `--surface-3` | 4.97 | 6.16 | 4.5 |
| Muted text on page | `--muted` on `--bg-soft` | 5.20 | 7.52 | 4.5 |
| Muted text on blue tint (facts, projections) | `--muted` on `--blue-tint` | 5.00 | 6.62 | 4.5 |
| Muted text on OK tint | `--muted` on `--ok-tint` | 5.20 | 6.35 | 4.5 |
| Muted text on warning tint | `--muted` on `--warn-tint` | 5.25 | 6.58 | 4.5 |
| Links | `--link` on `--surface` | 6.70 | 8.35 | 4.5 |
| Links on panels | `--link` on `--surface-2` | 6.41 | 7.81 | 4.5 |
| Primary button | `--accent-fg` on `--accent` | 10.35 | 13.04 | 4.5 |
| Primary button, hover | `--accent-fg` on `--accent-hover` | 14.63 | 15.88 | 4.5 |
| Danger button | `--danger-fg` on `--danger` | 6.47 | 7.05 | 4.5 |
| Blue badge, tip callout title | `--blue` on `--blue-tint` | 6.16 | 6.70 | 4.5 |
| Text in tip callouts | `--text` on `--blue-tint` | 16.40 | 13.36 | 4.5 |
| OK badge, correct verdict | `--ok` on `--ok-tint` | 4.79 | 8.80 | 4.5 |
| Text on OK tint | `--text` on `--ok-tint` | 17.05 | 12.80 | 4.5 |
| Warning badge, partial verdict | `--warn` on `--warn-tint` | 4.84 | 9.52 | 4.5 |
| Text on warning tint | `--text` on `--warn-tint` | 17.22 | 13.26 | 4.5 |
| Danger badge, wrong verdict | `--danger` on `--danger-tint` | 5.91 | 6.12 | 4.5 |
| Text on danger tint | `--text` on `--danger-tint` | 16.32 | 14.12 | 4.5 |
| Interview callout text | `--text-2` on `--accent-tint` | 9.45 | 9.26 | 4.5 |
| Code text | `--code-text` on `--code-bg` | 17.06 | 15.25 | 4.5 |
| Line numbers | `--code-gutter` on `--code-bg` | 5.20 | 5.63 | 4.5 |
| Code token .tk-c | `--tk-c` on `--code-bg` | 5.20 | 7.12 | 4.5 |
| Code token .tk-s | `--tk-s` on `--code-bg` | 5.23 | 12.35 | 4.5 |
| Code token .tk-k | `--tk-k` on `--code-bg` | 7.54 | 10.07 | 4.5 |
| Code token .tk-l | `--tk-l` on `--code-bg` | 6.41 | 10.13 | 4.5 |
| Code token .tk-n | `--tk-n` on `--code-bg` | 4.80 | 10.83 | 4.5 |
| Code token .tk-t | `--tk-t` on `--code-bg` | 8.34 | 10.13 | 4.5 |
| Code token .tk-f | `--tk-f` on `--code-bg` | 6.79 | 9.89 | 4.5 |
| Code token .tk-a | `--tk-a` on `--code-bg` | 6.04 | 10.38 | 4.5 |
| Code token .tk-v | `--tk-v` on `--code-bg` | 6.98 | 10.83 | 4.5 |
| Code token .tk-key | `--tk-key` on `--code-bg` | 8.34 | 9.16 | 4.5 |
| Code token .tk-o | `--tk-o` on `--code-bg` | 5.67 | 10.95 | 4.5 |
| Code token .tk-p | `--tk-p` on `--code-bg` | 7.24 | 12.30 | 4.5 |
| Code token .tk-m | `--tk-m` on `--code-bg` | 5.77 | 10.07 | 4.5 |
| Code token .tk-tag | `--tk-tag` on `--code-bg` | 6.41 | 10.13 | 4.5 |
| Code token .tk-attr | `--tk-attr` on `--code-bg` | 6.98 | 10.83 | 4.5 |
| Terminal output | `--term-text` on `--term-bg` | 12.02 | 13.18 | 4.5 |
| Terminal command | `--term-cmd` on `--term-bg` | 17.06 | 18.70 | 4.5 |
| Terminal prompt | `--term-prompt` on `--term-bg` | 6.96 | 7.63 | 4.5 |
| Terminal title | `--term-title` on `--term-head` | 9.85 | 11.97 | 4.5 |
| Focus ring on page (non-text) | `--focus` on `--bg` | 6.70 | 9.05 | 3 |
| Focus ring on cards (non-text) | `--focus` on `--surface` | 6.70 | 8.35 | 3 |
| Input and checkbox borders (non-text) | `--control-border` on `--surface` | 3.51 | 4.09 | 3 |
| Progress fill on track (non-text) | `--blue` on `--surface-3` | 6.12 | 6.24 | 3 |
| Diagram text | `--d-ink` on `--d-fill` | 17.85 | 14.10 | 4.5 |
| Diagram text in regions | `--d-ink` on `--d-region` | 16.40 | 12.67 | 4.5 |
| Diagram sub-labels | `--d-muted` on `--d-fill` | 4.76 | 6.78 | 4.5 |
| Diagram lines (non-text) | `--d-line` on `--d-fill` | 7.58 | 6.78 | 3 |
| Diagram accent | `--d-accent` on `--d-fill` | 6.70 | 9.64 | 4.5 |
| Diagram hot | `--d-hot` on `--d-fill` | 6.47 | 9.16 | 4.5 |
| Diagram ok | `--d-ok` on `--d-fill` | 5.02 | 12.38 | 4.5 |
| Diagram warn | `--d-warn` on `--d-fill` | 5.02 | 12.06 | 4.5 |
| Toast text | #f8fafc on #0f172a / #0f172a on #e6ebf2 | 17.06 | 14.90 | 4.5 |

## 16. Content screens (`src/app/30-…` to `52-…`)

The content screens render the course data on top of the core. Shared helpers live on `SD.learn` (`30-learn-kit.js`); every screen file registers its routes and uses only the core APIs above. Styles: `src/styles/30-learn.css` (shared pieces, Learn, module and concept lesson pages), `33-walkthrough.css` (walkthroughs and machine coding), `35-lab.css` (labs, reviews, quiz page, checkpoints), `40-practice.css` (Practice, drills, simulators, canvases, projects), `46-interview.css` (bank, mock rounds, prompts, calibration, companies) and `50-reference.css` (Reference, glossary, numbers, commands and the print rules of these pages).

| File | Routes |
|---|---|
| `31-learn.js` | `#/learn` (modules by phase with lessons done, quiz best and the sessions of each module), `#/learn/<moduleId>` (intro, objectives, sessions with status, the module quiz `<moduleId>-quiz`, the summary, cheat sheets, references, "Relies on" for M9, the placement check) |
| `32-lesson.js`, `33-walkthrough.js`, `34-mc.js` | `#/learn/<moduleId>/<lessonId>`: one renderer for the B4 anatomy; `SD.learn.kinds.walkthrough` and `.mc` replace How it works, Worked example and Try it (and add the "Design it first" gate) |
| `35-lab.js` | `#/lab/<labId>` |
| `36-review.js` | `#/review/<reviewId>`, `#/quiz/<quizId>` (module quizzes full page with "Retry the ones you missed"; other quiz ids redirect to their page) |
| `37-checkpoint.js` | `#/checkpoint/<checkpointId>` (with the readiness report on `m10-checkpoint`) |
| `40-practice.js`, `41-drills.js`, `42-sim.js` | `#/practice`, `#/practice/cards`, `#/practice/weekly`, `#/practice/sprints[/<presetId>]`, `#/practice/drills[/<drillId>]`, `#/sim[/<widget>]`, `#/canvas[/<canvasId> \| new]` |
| `44-projects.js` | `#/projects[/<projectId>]` |
| `46-interview.js`, `47-mock.js`, `48-prompts.js` | `#/interview`, `#/interview/q/<questionId>`, `#/interview/mock[/<formatId>][?prompt=<promptId>]` (the prompt bank's "Run it as a timed mock" passes its prompt; the `mock` widget gets it as `config.prompt`), `#/interview/prompts[/<promptId>]`, `#/interview/calibration`, `#/interview/companies`. The mock launcher resumes a round in progress on `#/interview/mock/<mockActive.format>` and discards a widget round with `SD.mock.discard()`; prompt titles fall back to `SD.mock.promptById(id).title` (the sample prompts) |
| `50-reference.js`, `51-glossary.js`, `52-numbers.js` | `#/reference[/<cheatsheetId>]`, `#/glossary[/<termId>]`, `#/numbers`, `#/commands` (anchors `#/commands#<commandId>`) |

**Anchors.** Lesson parts: `part-simple`, `part-analogy`, `part-how`, `part-example`, `part-tryit`, `part-mistakes`, `part-production`, `part-deeper`, `part-interview`, `part-recall`, `part-quick`, `part-refs`; the independent-walkthrough gate `design-first` (a Session link to `#part-tryit` lands on the gate while it is open); walkthrough sections `wt-req`, `wt-est`, `wt-api`, `wt-data`, `wt-hld`, `wt-flow`, `wt-deep`, `wt-fail`, `wt-trade`, `wt-levels`, `wt-rubric`, `wt-demo`; machine coding `mc-req`, `mc-ent`, `mc-uml`, `mc-pat`, `mc-conc`, `mc-run`. Labs: `goal`, `setup`, `steps`, `expected`, `verify`, `failures`, `cleanup`, `rubric` (modules 9 and 10), `reflection`. Reviews: `quiz`, `cards`, `weakest`, `miniround`. Checkpoints: `test`, `practical`, `finish`, `readiness`. Projects: `problem`, `milestones`, `acceptance`, `rubric`, `publish`, `bullets`, `stories`.

**Quiz and canvas ids.** Quizzes follow §10: `<moduleId>-quiz`, `<lessonId>-quick`, `<lessonId>-tryit`, the review's mixed quiz under `<reviewId>` and the checkpoint test under `<checkpointId>` (the ids `SD.quiz.routeFor` and `titleFor` know), `place-<moduleId>`, `weekly-…`, and `sprint-NN` for estimation sprints. Not saved as quiz attempts: review mini-rounds (`<reviewId>-mini`, logged in `mocks`) and mock-round estimate questions. Canvases: design questions use `<quizId>--<questionId>` (the "Design it first" gate shares the id of the walkthrough's Try-it design task, so it is one drawing), checkpoint practicals `<checkpointId>--practical`, the prompt bank `prompt-<promptId>`, rounds run by this screen `mock-<seed>-<promptId>`, blank canvases `free-<date>-<suffix>`. Without the canvas widget, `SD.learn.canvas` falls back to a text area saved in `notes["canvas:<canvasId>"]`.

**Stored state used by these screens** (additions to ARCHITECTURE §4 are marked +):

| Key | Written by |
|---|---|
| `lessons[id].done`, `doneAt` | Mark complete (`SD.plan.completeLesson`, which adds the lesson's cards) |
| `lessons[id].testedOut` + | the placement check, on the module page and on the welcome page alike (`SD.plan.placementQuestions` and `SD.plan.recordPlacement`): a pass (80% or more of 8 auto-checked questions) stores the date on every lesson of the module; `placement[moduleId] = { at, score, total, passed }`. Nothing is locked or skipped unless the learner asks to skip the lesson sessions |
| `lessons[id].tried[taskId]` | Try-it results (1 or 0); for walkthrough gates also `dd-N` and `first` with the committed text (up to 800 characters) |
| `lessons[id].gates` | `{ "dd-N": "committed" \| "skipped", first: "committed" \| "skipped" }` (help fading, BRIEF A5) |
| `lessons[id].rubric` + | the machine-coding rubric of a problem page: `{ s: { runs, modelling, extensibility, quality, concurrency, tests, time: 1–4 }, r: { dim: reason }, safe: 0/1, ext: 0/1, at }` |
| `labs[id]` | `steps: { n: 1 }`, `result: { line, ok, at }` (Self-checked (local run)), `reflection`, + `rubric` (as above, modules 9 and 10). The lab page offers the lab files (`fileList`) as one zip and one by one, and `dir/solution/` as its own "Model solution (.zip)" |
| `projects[id]` | `items` (`m<i>.<j>` milestones, `a<i>` acceptance, `s<i>` stretch), + `scores: { r<i>: 1–4 }`; notes in `notes["project:<id>"]` |
| `interview[id]` | questions `{ seen, rating: 1–3, at }`; drills `{ seen }`; prompts `{ seen, designed, designedAt }` |
| `notes` | lesson notes under the lesson id, drill notes under the drill id, behavioural stories under `mock:<seed>:<storyId>`, round notes under `mock:<seed>:mc` |
| `mocks[]` | checkpoint practicals (`format: "checkpoint"`, 8 HLD scores, `level`), review mini-rounds (`format: "miniround"`, `rating`), and rounds run by `47-mock.js` (`format`: `lld`, `mc`, `estimation`, `behavioural`, or an HLD format when the `mock` widget is missing); the `mock` widget writes its own HLD rounds |
| `mockActive` | rounds run by `47-mock.js`: `{ by: "screens", format, seed, prompt, startedAt, interruption, interruptAt }` (a reload resumes the clock); the `mock` widget uses `by: "widget"` |
| `estimates["<presetId>/<ask>"]` | committed sprint estimates `{ value, at, ok }` |

**`SD.learn` helpers** (for screens and tests):

- Lookups: `lesson(id)`, `module(id)`, `outline(lessonId)`, `lessonOrder()`, `prevNext(id)`, `sessionOf(contentId)`, `lessonHref(id, anchor)`, `lessonLink(id)`; status: `lessonStatus(id)` (`done`, `tested`, `started`, `todo`), `itemStatus(id)` (labs, reviews and checkpoints from their session), `bestScore(quizId)`, `statusBadge(status)`.
- Page parts: `part({ id, num, title, body, sub, revHide, actions })`, `prose(html, cls)`, `refsList(refs)`, `facts(items)`, `checkList(items)`, `exampleTabs(tabs, { id })` (code with copy, `status: illustrative` and `config` labels, console tabs as terminals) and `recorded(tab)` (the recorded output as "Recorded run on <date> (JDK 25 or the services it needed)", the exit code, the Surefire summary and a stale warning).
- `mountQuiz(el, questions, opts)`: `SD.quiz.render` plus `SD.embeds.hydrate` on everything the quiz draws later (question stems may hold `{{diagram:…}}` embeds, lesson 1.6). Returns `{ destroy, restart, quiz }`.
- `countdown(el, { id, minutes, label, compact, onEnd })` → `{ start, elapsedMs, state, destroy }`: a task clock kept in memory per id (leaving and returning keeps it; the mock round persists its start in `mockActive`).
- `canvas(el, { id, task, onCommit, lessonId, label })`: `SD.canvas.open`, else the `canvas` widget, else a text area.
- Rubrics: `HLD_DIMS` (the eight A10 dimensions with the SDE-1, SDE-2 and senior descriptors), `MC_DIMS` (seven lines), `dims('hld' \| 'mc')` (labels from `SD.C.interview` when present), `rubricForm({ id, dims, scores, examples, levels, reasons })`, `readRubric(root, id, dims)`, `verdict(scores, dims)` → `{ n, total, mean, min, complete, hire }` (a mean of 3 or more with no 1), `verdictBox(v, { level, extra })`, `mcRubric({ id, value, onChange })` (adds the SDE-2 conditions: shared state safe, an extension within 15 minutes).
- Others: `notesBox(key, prompt)` with `wireNotes(root)`, `zipButton(prefix, label)` with `wireDownloads(root)`, `zipPaths(paths, base, name)`, `weakTopic()` (lowest quiz accuracy by topic, else `SD.progress.weakestTopic()`), `estimatesBlock(lesson)` and `wireCalc(root, inputs)` (live `SDEstimator.compute`, "Open in calculator"), `readinessReport(checkpointId)`, `mockFormats()`, `sprintQuestions(preset)`, `canvasTask(id)`, `canvasList()`, `factValue(fact)` (the build's "value unit" rule), `toc(root, items)` (skips parts hidden by revision mode), `onRevision(fn)`, `dedupeIds(root, ids)` (renames content heading ids that equal a part id such as `setup`), `srcNote(file)` (empty-state text: the source file in dev builds only), `SIMS` (simulator descriptions for `#/sim`), `interviewNav(active)`, `resetBank()` (tests that replace `SD.C.questions`), `kinds`, `renderLesson`, `runPlacement`.

**Degrading gracefully.** Widgets mount through `SD.widgets` and the screens check `SD.widgets.has(name)`: without `estimator` the estimates still show the live results (from `SDEstimator`) with a note; without `canvas` design tasks use a text area and the page's own countdown; HLD mock formats mount `mock` when it is registered and otherwise run the phased clock, the seeded interruption and the rubric here; a missing simulator page says "not in this build". Missing content (a module not written yet, an empty bank) shows a short empty state; dev builds also mark planned items "Not in this build".

**Tests.** `node tests/e2e/learn.mjs` builds the fixture course (`node tools/build.mjs --dev --root tests/fixtures/content --out …`) and the real course (or takes `[fixture.html] course.html`), then checks every route above at 1440×900 and 390×844 in both themes (titled page, no page-level horizontal scroll, no console errors, no network requests), completion that survives a reload, saved quiz attempts and retries, the placement check on the module page and on the welcome page (lessons tested out), the walkthrough gates, live estimates, valid zips (`unzip -t`, including the lab's separate model solution), lab steps and verify, checkpoint scoring and the phase celebration, the readiness report, the interview filters with 200 synthetic questions, mock rounds (resume and discard of a widget round, "Run it as a timed mock" with its prompt, sample prompt titles in the history), quiz titles and routes, preset sources without internal names, revision mode, printing a lesson and a cheat sheet, the keyboard path, and axe-core (no serious or critical issues; widget internals are excluded). `SD_SHOTS=<folder>` saves screenshots; `SD_LEARN_OUT=<folder>` keeps the builds and downloads.

## 17. Canvas and mock round (widgets `canvas` and `mock`)

Files: `src/app/68-w-canvas.js` (drawing model, stored form, geometry, SVG drawing with `SDDiagram.shape`/`arrow`, export, the `SD.canvas` helpers and the shared clock), `68a-w-canvas-editor.js` (the editor, the `canvas` widget and `SD.canvas.open`), `69-w-mock.js` (the `mock` widget and `SD.mock`), `69a-w-mock-samples.js` (three built-in sample prompts, used only while `SD.C.prompts` is empty); styles `68-w-canvas.css` (`.cv-*`) and `69-w-mock.css` (`.mk-*`). Both layouts follow the widget's own width (container queries), so the same widget works in a 644 px lesson column, on a full page and on a 390 px phone.

**The canvas widget.**

```js
SD.widgets.mount(el, 'canvas', { id: 'm01-l7-tryit--t1', task: { title, prompt, minutes, checklist, model, first } }, { lessonId, onCommit });
```

- Config: `id` (the `canvases` key; design questions use `<quizId>--<questionId>`), `task` (`prompt`, `model` and the checklist items are HTML; `minutes` adds the timer; `first: true` shows the "Design it first" badge; optional `diagram` (an `arch` spec id shown with the model) and `preset` (for the inline estimator)), `readonly: true`, `data` (a stored canvas; shown read-only unless `readonly: false`), `diagram` (an `arch` spec id drawn read-only, for model diagrams), `timer: false` (the host shows its own clock). Embeds may also pass `prompt`, `minutes`, `checklist` and `model` at the top level.
- `ctx.onCommit({ id, committed, minutes })` is called once, when the learner commits: the toolbar **Commit** (with a confirmation), the button in the Model tab, or the submit of a surrounding form (the design question's own commit button). Only then does the Model tab show `task.model`: beside the drawing when the widget is 760 px wide or more, below it on phones; in a lesson column, **Compare side by side** opens full screen. The drawing stays editable after the commit.
- Panels (tabs): Task, Notes (requirements, estimates with **Open the estimator** when `estimator` is registered, API, data model, deep dives, wrap-up; the senior mock adds failure modes, multi-region and cost, and the second deep dive), Check (the nine "Self-checked" review items plus the task's checklist as `t1`, `t2`…, each with an optional note), Trace (the traced request in words) and Model.
- Input: palette click then board click, or drag from the palette (mouse); tap then tap (touch); Enter on a palette item adds it in the middle of the board (keyboard). Drag to move (20 px snap grid), double-click, Enter or F2 to rename (long-press on touch), Delete or Backspace, Ctrl/⌘ + Z and Ctrl/⌘ + Shift + Z (or Ctrl + Y), arrow keys move the selected component (Shift: five steps), Tab cycles components then connections, C opens **Connect** (pick the other component from a list), T traces a request (Enter adds the focused component), + − 0 zoom and fit, Escape leaves a mode, the selection, then full screen. Ctrl + wheel and pinch zoom; dragging the empty board pans (on a phone a vertical swipe scrolls the page instead, and **Full screen** gives the whole screen to the board). The **List** view is the same drawing as a form (add, rename, connect, delete).
- Connections are `call` (solid arrow) or `event` (dashed arrow) with an optional label (QPS, sizes); a label that does not fit along a short line sits beside it. Free notes are the `note` node type.

**`SD.canvas`.**

| Call | Returns or does |
|---|---|
| `open(el, id, task, ctx)` | the editor without the widget frame (`#/canvas/<id>`, reviews, checkpoints, the walkthrough gate). `task` is looked up from the id (`taskFor`) when it has no prompt, model or checklist; `ctx: { onCommit, lessonId, readonly, timer }`. The canvas of a mock round still in progress opens without Commit. |
| `list()` | saved canvases, newest first: `[{ id, title, kind: "task" \| "mock" \| "sketch", nodes, edges, committed, updatedAt, minutes, href: "#/canvas/<id>", from: { label, href } \| null }]` |
| `get(id)`, `put(id, model)` → saved?, `remove(id)` | the expanded model, a save through `SD.store.update` (an empty, never-committed canvas is not stored), a delete |
| `title(id)`, `taskFor(id)`, `kindOf(id)`, `sourceOf(id)`, `newId()` | a readable title, the task behind a canvas id (lesson try-its, module quizzes, review mini-rounds, checkpoint practicals, mock rounds), the kind, where it came from, a new `sketch-…` id |
| `svg(idOrModel, { label, height })` | inline SVG of a saved canvas (or a model) that follows the theme: thumbnails and previews |
| `exportSvg(model, { title, colours: "theme" \| "light", grid, el })` → `{ svg, w, h }`; `pngBlob(svg, w, h, scale = 2)` → `Promise<Blob>` | standalone files: title, text description, every colour concrete (no `var()`); PNG through a `blob:` image |
| `createEditor(el, { id, task, ctx, mode: "edit" \| "view" \| "mock", data, model, noteFields, timer, commit, save, onChange })` | the editor: `{ el, id, model(), data(), commit({ confirm }), isCommitted(), setPhase(noteKeys), fit(), focus(), flush(), extra() (mock mode: a toolbar slot), collapse(), destroy() }` |
| `fromDiagram(spec)` | an `arch` spec as a canvas model |
| `model`, `geo`, `draw` | pure helpers: `expand`/`compact` (stored form ↔ model, malformed input cleaned), geometry (`nodeBox`, `edgeLine`, `bounds`, `traceSteps`, `labelSpot`), `drawingSvg`, `describe` |
| `CHECKS`, `NOTE_FIELDS`, `LIM`, `G` | the review list (`req num spof data cons fail obs sec cost`), the phase note fields, limits (60 components, 120 connections, label lengths), the grid step (20 px) |
| `clock` | `now()`, `onTick(fn)`, and the test hook `advance(ms)`, which moves every canvas timer and mock clock forward at once |

**Stored form** (`canvases[id]`, ARCHITECTURE §8.2 plus optional fields): `{ v: 1, n: [[id, type, x, y, label, note?]], e: [[fromId, toId, "call" | "event", label?]], notes: { req, est, api, data, deep, wrap, fail, region, deep2 }, check: { key: 1 }, committed: ISO | null, minutes (timer minutes used), t (title), at (last change), tr: [nodeIds] (the trace), cn: { key: "note" } (checklist notes) }`. `x` and `y` are grid steps of the node's anchor; empty parts are left out. Twenty labelled components with nineteen labelled connections store in about 1.4 KB (the target is under 4 KB).

**The mock widget.**

```js
SD.widgets.mount(el, 'mock', { format: 'hld-sde2', level: 'SDE-2', prompt: 'pr-…' }, { frame: false });
```

- Config (all optional): `format` (`hld-sde2`, `hld-senior` or the id of a format in `SD.C.interview.formats`; without it the learner picks one), `level` (the bar the round is scored against; default the format's), `prompt` (start with this prompt id instead of an unseen one), `seed` (repeatable prompt order).
- Stages, shown as `data-stage` on `[data-testid="mock"]`: `setup` (an unseen prompt: bank prompts not in `mocks`, in a seeded order; **Another prompt** and a list of all; the phase plan) → `run` (a sticky clock with the phase, the time left in it and overall, a gentle prompt at each phase change, **Pause**/**Resume**, **Next** to move on early (the saved time carries over), **Finish and score**; the prompt; one interruption, seeded per round, during the design or the deep dives, with a box for how the design changes; the canvas in mock mode with the phase notes of the current phase lit up; the senior round's second deep dive names the interviewer's choice) → `score` (the eight A10 dimensions, 1–4 each, with the SDE-1, SDE-2 and senior descriptors, the prompt's "sounds like a 2 / a 4" examples when it has `rubric`, and what each score suggests) → `result` (the verdict at the round's level, the ladder for every level, the scores table, then the SDE-2 and senior model answers next to the learner's drawing).
- Formats: SD.C.interview.formats when it has HLD formats (phases `{ name, minutes, prompt }` are mapped to the canvas notes by name), else the BRIEF A10 rounds: SDE-2 45 minutes (5, 5, 8, 12, 12, 3) and senior 60 minutes (5, 5, 8, 12, 12, then failure modes, multi-region and cost 8, second deep dive 7, wrap-up 3).
- Prompts: `SD.C.prompts` (prompts tagged `lld` are left out); while the bank is empty, the samples `pr-sample-otp`, `pr-sample-coupons` and `pr-sample-fantasy` (marked "Sample prompt"). Optional prompt fields the round reads: `checklist`, `rubric: { dimension: { two, four } }` and `x-deep2: [topics]`.
- `mockActive` while a round runs: `{ v: 1, by: "widget", id, format, level, prompt, canvas: "mock-<id>", stage: "run" | "score", startedAt, finishedAt, elapsed (seconds), running, at (clock time of the save), phase (the phase moved to with Next), shown, up, interruption: { k, at (seconds), shown (seconds, 0 = not yet) }, d2, notes: { int }, scores }`. It is written at each phase change, pause, interruption and score, every 15 seconds while running, and on `SD.store.flush()`. A reload resumes the round in the same phase; the clock keeps running if the page was away for 5 minutes or less, otherwise it waits for **Resume**. If a round is in progress, the widget continues it whatever `format` it was mounted with, and says so.
- A finished round is appended to `mocks` (the last 60 are kept): `{ id, prompt, format, startedAt, finishedAt, phase (key of the last phase), elapsed (seconds), interruption (text, or null), scores: { requirements, estimation, api, hld, deepdives, tradeoffs, reliability, communication }, level ("SDE-2" | "senior"), suggested (the highest level whose bar the scores meet, or null), canvas, notes (the interruption answer) }`, `mockActive` is cleared and the round's canvas gets its `committed` time. `SD.progress.readiness()` and the mock history read these entries.
- Verdict: scores are against the round's level (3 = that level's column, 4 = the next one up, 2 = the one below); a mean of 3 or more with no 1 is a hire signal. For the other levels every score moves one step per level (a 3 at SDE-2 counts as a 4 at SDE-1 and a 2 at senior).

**`SD.mock`.** `formats()`, `format(id)`, `prompts()`, `promptById(id)` (bank or sample), `promptOrder(seed)`, `usingSamples()`, `dims()` (through `SD.learn.dims('hld')` when the Learn screens are in the build, else BRIEF A10), `verdict(scores, level)` → `{ n, total, complete, mean, min, hire, level, ladder: [{ level, name, mean, min, hire, own }], suggested }`, `scoreMeans(score, level)` ("At the SDE-2 bar"), `plan(format)` (phase ends and the interruption window), `active()` (the widget's `mockActive`), `discard()`, `INTERRUPTIONS`, `PHASES`, `DIMS`, `samples`.

**Tests.** `node tools/build.mjs --dev --out /projects/sandbox/.work/canvas/app.html && node tests/e2e/canvas.mjs /projects/sandbox/.work/canvas/app.html` (place by click and drag, move, connect calls and events, edge labels, rename, delete, undo and redo, zoom, trace, checklist, notes, timer, commit and the model, export SVG and PNG, reload, `list()`, read-only views, the 20-component size, keyboard only, the list view, lesson 1.7 (one Commit and one model answer for the design question, the rating recorded, the rating again after a reopen) and the M1 review, touch at 390 × 844 with tap, long-press and pinch, the full SDE-2 round with an accelerated clock, the interruption, a reload mid-round, scoring and the suggested level, the senior round, axe-core in both themes, no console errors and no network requests). `SD_SHOTS=<folder>` saves screenshots. Useful test ids: `canvas`, `cv-board`, `cv-pal-<type>`, `cv-mode-select|connect|trace`, `cv-kind-call|event`, `cv-undo`, `cv-redo`, `cv-view-board|list`, `cv-export`, `cv-export-svg|png`, `cv-expand`, `cv-zin`, `cv-zout`, `cv-fit`, `cv-zval`, `cv-in-label`, `cv-in-elabel`, `cv-tab-<task|notes|check|trace|model>`, `cv-note-<key>`, `cv-check-<key>`, `cv-steps`, `cv-timer-btn`, `cv-commit`, `cv-model`, `cv-model-locked`; `mock`, `mk-start`, `mk-another`, `mk-phase`, `mk-phase-left`, `mk-total-left`, `mk-say`, `mk-pause`, `mk-next`, `mk-finish`, `mk-int`, `mk-int-notes`, `mk-score-<dimension>`, `mk-verdict`, `mk-save`, `mk-models`, `mk-discard`.

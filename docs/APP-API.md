# App API

The reference for everyone who builds screens on the app core. The contract behind it is `docs/ARCHITECTURE.md`; the look is in `#/dev/ui` (open the dev build, `node tools/build.mjs --dev`, then `dsa-mastery-java-course.html#/dev/ui`), which shows every component below in both themes and measures contrast live.

Contents: 1 files and load order · 2 adding a screen · 3 the router · 4 the shell · 5 `DSA.util` · 6 `DSA.course` · 7 `DSA.ui` components · 8 state (`DSA.store`) · 9 drafts · 10 other services · 11 CSS · 12 rules and testing hooks.

## 1. Files and load order

Everything lives on `window.DSA`. Each file is a plain script wrapped in an IIFE (no modules, no `eval`, no inline handlers: the page's CSP allows only the one bundled script).

`src/app/manifest.json` (globs are expanded and sorted; names starting with `_` sort first):

| Order | File | Defines |
|---|---|---|
| 1 | `harness-core.js` | `window.HarnessCore` |
| 2 | `core.js` | `DSA.util`, `DSA.course` |
| 3 | `ui.js` | `DSA.ui` (and the delegated behaviour of tabs and copy buttons) |
| 4 | `store.js` | `DSA.store` |
| 5 | `drafts.js` | `DSA.drafts` |
| 6 | `shell.js` | `DSA.router`, `DSA.shell` |
| 7 | `plan/*.js` | `DSA.plan`, `DSA.sched`, `DSA.metrics` (next round) |
| 8 | `screens/*.js` | one file per screen; core: `devui`, `notes`, `search` (`DSA.search`), `settings` (`DSA.backup`, `DSA.calendar`, `DSA.importers`), `welcome` |
| 9 | `widgets/*.js`, `editor/*.js` | `DSA.widgets`, `DSA.editor` |
| 10 | `boot.js` | starts everything |

**Boot sequence.** The bundled script sits at the start of `<body>`, so it runs before anything is painted: `boot.js` calls `DSA.store.init()` and `DSA.shell.applyPrefs()` synchronously (theme, text size, motion, revision mode are right from the first frame). After `DOMContentLoaded` it reads `#course-data` (JSON or gzip + base64), sets `DSA.C`, opens IndexedDB, calls `DSA.shell.init()` and `DSA.router.start()`, then sets `<html data-ready="true">`.

So at **load time** your file may define functions and call `DSA.router.register(…)`, but must not read `DSA.C` or the DOM inside `<main>`; do that inside render functions. `document.body` exists at load time.

**Adding a file.** Drop `src/app/screens/<name>.js` (or `plan/`, `widgets/`, `editor/`) and its stylesheet `src/styles/screens/<name>.css` (or `widgets/`); the globs pick them up. No manifest edit is needed.

## 2. Adding a screen

```js
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;

  function render(root, [mid, lid], ctx) {            // root is <main id="main">
    const lesson = DSA.course.lesson(lid);
    if (!lesson) { root.innerHTML = String(ui.empty({ title: "Lesson not found", level: 2 })); return; }
    root.innerHTML = String(html`
      ${ui.pageHead({ crumbs: [{ label: "Learn", href: "#/learn" }, { label: lesson.title }], eyebrow: `Lesson ${lesson.num}`, title: lesson.title })}
      <div class="prose">${raw(lesson.content ? lesson.content.how : "")}</div>
      <button type="button" class="btn btn-primary" data-act="done">${ui.icon("check")}Mark complete</button>`);
    U.on(root, "click", '[data-act="done"]', () => {
      DSA.store.update(d => { d.lessons[lid] = Object.assign({}, d.lessons[lid], { done: true, doneAt: U.todayISO() }); });
      ui.toast("Lesson complete.", "ok");
    }, { signal: ctx.signal });                       // removed automatically on navigation
    return () => { /* optional cleanup: timers, observers, widgets */ };
  }
  DSA.router.register("learn", render, { title: args => (args[1] ? "Lesson" : "Learn"), nav: "learn" });
})();
```

What the router does for every render:

- empties `<main>`, sets `main[data-route]`, clears the "On this page" list, closes the drawer;
- calls `render(root, args, ctx)`; the function may be `async` (check `ctx.signal.aborted` after each `await` before writing to `root`);
- runs `DSA.ui.enhance(root)` (code highlighting, copy buttons, table wrappers, external-link marks, `[data-icon]` placeholders);
- sets `document.title` to `"<title> · DSA Mastery in Java"` (from the `title` option, `ctx.title(…)`, or the text of the first `<h1>`);
- moves focus to the first `<h1>` (not on the first load) and restores or resets the scroll position;
- records the route for "where I left off" and sets `main[data-rendered="<hash>"]`.

Each screen must have exactly one `<h1>` (use `ui.pageHead`). If rendering throws, the router shows an error page and logs the error; other screens keep working.

`ctx`: `{ name, args, params, hash, signal, title(text), refresh() }`. `params` comes from a query string: `#/problems?pattern=hashing` → `{ pattern: "hashing" }`. `ctx.refresh()` re-renders in place and keeps the scroll position.

Store events do **not** re-render your screen, except `change` with `reason: "replace"` (import, undo, reset), which re-renders the current route. If your screen shows data that other parts can change while it is open, listen with `DSA.store.on("change", …)` and remove the listener in your cleanup.

## 3. `DSA.router`

| Member | Description |
|---|---|
| `register(name, render, { title, nav })` | `name` may contain slashes (`"settings/sources"`); the longest registered prefix of the path wins, the rest become `args`. `title`: string or `(args, ctx) => string`. `nav`: the id of the navigation item to mark current (`"today"`, `"learn"`, … or `null`); by default the first path segment, with these mapped: session → today; review, drill → practice; problem → problems; bugs → log; mocks, mock, oa, companies → interview; glossary, toolbox, stuck → reference. Registering a route after start re-renders the page if it was waiting for it. |
| `go(hash, { replace })` | Navigate (`"#/problem/P0560"`; `"problem/P0560"` also works). The same hash re-renders. |
| `current()` | `{ name, args, params, hash }` or `null`. |
| `refresh()` | Re-render the current route, keeping the scroll position. |
| `parse(hash)` | `{ name, args, params, hash, path, unknown? }`, or `null` for in-page anchors (`#section`). |
| `routes()` | Registered names. |
| `on("route", fn)` | Called after every render with `{ name, args, params, hash }`; returns an unsubscribe function. |

Unregistered routes show "This screen is part of a later build step" in dev builds (`DSA.C.meta.dev`) and "Page not found" otherwise. `#/` goes to `#/welcome` until onboarding is done, then `#/today`. Opening the file without a hash restores the last route and scroll position.

**Links.** Use normal links: `<a href="#/problem/P0560">`. Links to in-page anchors (`<a href="#invariant">`) scroll to the element and focus it without changing the route.

**Route ids used by the core** (other screens should accept them): `#/learn/<mid>`, `#/learn/<mid>/<lid>`, `#/session/<id>`, `#/problem/<pid>` (also for extra-bank ids and Rail Saathi originals: search links extras here, so the problem screen should render them, for example hints and the official link), `#/interview/<questionId>`, `#/glossary/<slug(term)>`, `#/reference/<id>` (module cheat sheets use the module id, `#/reference/m05`), `#/projects/<id>`, `#/settings?section=<id>`.

## 4. `DSA.shell`

| Member | Description |
|---|---|
| `NAV` | The navigation items `[{ id, label, short, icon, href, tab }]` (sidebar, rail, tab bar and More sheet are built from it). |
| `setToc([{ id, label }], { title })` | Shows "On this page" beside the content from 1280 px, with the current section marked while scrolling. Cleared on every navigation; `setToc(null)` removes it. Give each target a unique `id`. |
| `banner(id, { tone, icon, title, text, actions, dismissible })` | A notice above the page. `tone`: `"warn"` (default), `"info"`, `"bad"`. `actions: [{ label, primary, onClick(el) }]`. Replaces a banner with the same id. `clearBanner(id)` removes it. |
| `applyPrefs()` | Applies theme, text size, motion and revision mode from the settings (the shell calls it on every store change). |
| `resolvedTheme(settings)` | `"light"` or `"dark"` (resolves `"system"`). |
| `toggleRevision()`, `toggleTheme()` | What the ⚡ and moon buttons do. |
| `openMore(opener)` | Opens the phone "More" sheet. |
| `refreshNav()` | Re-renders the sidebar and tab bar (batched; it also happens on every store change). |
| `exportNow()` | Downloads a backup and shows a toast. |

What the shell puts on the page: `<html data-theme="light|dark" data-theme-pref="light|dark|system" class="text-s|text-m|text-l">`, `<body class="reduce-motion revision">` (each class only when on), and `<html data-ready="true">` after boot.

Layout: sidebar from 1024 px; at 641–1023 px an icon rail whose menu button opens the full sidebar as a drawer (Escape, the scrim or leaving it closes it); up to 640 px a top bar, a bottom tab bar (Today, Learn, Practice, Progress, More) and a More sheet. Global keys: `/` (outside text fields) and Ctrl/⌘ + K open search.

## 5. `DSA.util`

**Escaping and markup.**

| Helper | Description |
|---|---|
| `html\`…\`` | Tagged template. Interpolated values are **escaped** unless they are `SafeHTML` (from `html`, `raw` or any `DSA.ui` builder); arrays are joined; `null`, `undefined` and `false` render nothing. Returns `SafeHTML`: use `root.innerHTML = String(view)` or nest it in another `html\`\``. |
| `raw(str)` | Marks trusted HTML (authored content from `DSA.C`) as safe: `html\`<div class="prose">${raw(lesson.how)}</div>\``. Never pass learner input to `raw`. |
| `esc(str)` | Escapes `& < > " '`. |
| `attrs({ id: "x", disabled: true, hidden: false })` | → ` id="x" disabled` as `SafeHTML`. |
| `stripTags(html)` | Plain text from HTML (for search and summaries). |
| `isSafe(v)`, `SafeHTML` | The wrapper type. |

**DOM and events.**

| Helper | Description |
|---|---|
| `$(sel, root)`, `$$(sel, root)` | `querySelector`, and `querySelectorAll` as an array. |
| `on(root, type, selector, fn(event, matched), { signal })` | Event delegation; the selector is optional (`on(input, "input", fn)`). Returns an off function. Pass `ctx.signal` to remove it on navigation. |
| `frag(html)` | The first element built from markup. |
| `setHTML(node, html)` | `node.innerHTML = String(html)`; returns the node. |
| `emitter()` | `{ on(type, fn) → off, emit(type, data) }`. |

**Dates.** Dates are local calendar days stored as `"YYYY-MM-DD"`; weeks run Monday to Sunday.

| Helper | Example |
|---|---|
| `todayISO()`, `iso(date)` | `"2026-12-23"` |
| `parseISO(s)` | `Date` at local noon, or `null` (rejects `2026-02-30`); `isISODate(s)` |
| `addDays(s, n)`, `diffDays(a, b)` | `addDays("2026-12-28", 7)` → `"2027-01-04"`; `diffDays(a, b)` is `b − a` in days |
| `weekStart(s)`, `dayKey(s)` | the Monday of that week; `"mon"` … `"sun"` |
| `fmtDate(s)`, `fmtDate(s, { long: true })`, `fmtDate(s, { noWeekday: true })` | `"Mon, 5 Jan 2026"`, `"Monday, 5 January 2026"`, `"5 Jan 2026"` (en-GB) |
| `fmtShort(s)`, `fmtMonth(s)`, `fmtDateTime(isoOrMs)` | `"5 Jan"`, `"January 2026"`, `"5 Jan 2026, 19:05"` |
| `relDay(s, from)` | `"today"`, `"tomorrow"`, `"yesterday"`, `"in 3 days"`, `"3 days ago"` |
| `DAY_KEYS`, `DAY_NAMES` | `["mon", …, "sun"]`, `{ mon: "Monday", … }` |

**Numbers and text.** `clamp(n, lo, hi)`, `pct(part, whole)` (rounded, 0 when `whole` is 0), `sum(list, fn)`, `uniq(list)`, `sortBy(list, keyOrFn)`, `groupBy(list, keyOrFn)` → `{ key: [items] }`, `plural(3, "session")` → `"3 sessions"` (`plural(1, "box", "boxes")`), `fmtNum(1234)` → `"1,234"`, `formatMinutes(95)` → `"1 h 35 min"`, `formatClock(75)` → `"1:15"`, `slug("Binary search")` → `"binary-search"`, `normAnswer(" Sum − K. ")` → `"sum-k"` (case, spaces, Unicode minus and dashes, × and a final full stop ignored; use it for typed answers and `accept` lists), `pad2(5)` → `"05"`.

**Other.** `uid("att")` → a unique id; `debounce(fn, ms)` (with `.flush()`, `.cancel()`, `.pending()`); `clone(v)`; `parseJSON(text)` → `{ ok, value | error }`; `getPath(obj, "a.b")`, `setPath(obj, "a.b", v)`; `rng(seed)` → a deterministic generator for numbers or strings such as `"week-12"`: `r()` in [0, 1), `r.int(n)`, `r.int(lo, hi)`, `r.pick(list)`, `r.shuffle(list)`; `hashSeed(seed)`; `download(name, textOrBytesOrBlob, mime)`; `copy(text)` → `Promise<boolean>`; `readFile(file)` → `Promise<string>`; `reducedMotion()` → whether `body.reduce-motion` is on.

## 6. `DSA.course` (read-only lookups into `DSA.C`)

| Member | Returns |
|---|---|
| `phases()`, `phase(n)` | outline phases |
| `modules()`, `module(mid)` | outline module entries (`{ id, num, phase, title, label, brief, lessons, practice, sessions, home, … }`) |
| `moduleContent(mid)` | authored `DSA.C.modules[mid]` or `null` |
| `sessions()` | the 175 module sessions in plan order: `{ id, kind, title, module, moduleNum, phase, index, num?, problems?, brief, pattern?, first? }` |
| `session(id)` | one session (also `wk-<n>` and `rp-<n>`, with `week`); `sessionKind(id)` → `"lesson"`, `"practice"`, `"diagnostic"`, `"checkpoint"`, `"assessment"`, `"weekly"`, `"repair"` or `null` |
| `totalSessions()` | 175 |
| `lesson(lid)` | outline entry plus `module` and `content` (the authored lesson or `null`) |
| `pattern(id)`, `patterns()`, `patternName(id)` | `{ id, name, tier, family }` |
| `problem(pid)` | a core page (`kind: "core"`), an extra-bank entry (`"extra"`) or an original's brief (`"original"`), as a shallow copy; `null` if unknown. `isProblemId(id)` |
| `link(id)` | the route for a module, lesson, session or problem id, or `null` |
| `label(id)` | `"M5 Arrays in place…"`, `"Lesson 5.4 Prefix sums…"`, `"LeetCode 560 · Subarray Sum Equals K"` |
| `paces()`, `paceDays(settings, paceId?)`, `weekShape(settings, paceId?)` | sessions per weekday (the weekly day takes Saturday's count); `{ days, perWeek, moduleSlots, weeklyDay }` |
| `estimate(settings, startDate)` | `{ weeks, finish, perWeek, moduleSlots, total }`: a quick projection (quiet weeks at the Light pace, interview-mode weeks at half the module slots) used by Welcome and Settings; `DSA.plan` is the authority once it exists |

## 7. `DSA.ui` components

Builders return `SafeHTML`. Parameters named `body` or `html` take trusted HTML (a string or `SafeHTML`); `text`, `title`, `label`, `msg` are escaped unless they are `SafeHTML`. Behaviour of tabs and copy buttons is delegated on `document`, so re-rendered markup needs no wiring.

**Basics.**

| Builder | Example |
|---|---|
| `icon(name, { label, cls, size, stroke })` | `ui.icon("search")`; with `label` it gets `role="img"`. Names: `ui.icons` (today, learn, practice, problems, log, atlas, interview, projects, reference, progress, notes, settings, search, timer, play, pause, step, back, reset, check, x, alert, info, tip, flame, calendar, download, upload, copy, external, chevron, chevron-down, chevron-left, menu, more, moon, sun, bolt, code, terminal, bug, star, lock, eye, plus, minus, arrow-left/right/up/down, trash, edit, print, link, clock, user, filter, keyboard, grid, check-circle, x-circle, help, storage, train, refresh, shield, coffee, trend). `<span data-icon="name"></span>` placeholders are filled by `enhance`. |
| `badge(text, tone, { icon, title })` | `ui.badge("Solved", "ok", { icon: "check" })`. Tones: `neutral`, `accent`, `ok`, `warn`, `bad`, `info`, `solid`. |
| `chip(text, { pressed, value, href, removable, icon, attrs })` | `ui.chip("Hashing", { pressed: true, value: "hashing" })` → a toggle button with a check mark when on (flip `aria-pressed` yourself); `href` makes a link; `removable: key` adds a remove button with `data-remove="key"`. |
| `card({ title, body, foot, href, eyebrow, icon, aside, tone, level, cls, attrs })` | `tone`: `soft`, `flat`, `accent`. With `href` the whole card is clickable through its title link (one tab stop). `level` is the heading level (default 3). |
| `stat({ label, value, unit, sub, trend, icon })` | `ui.stat({ label: "Streak", icon: "flame", value: 12, unit: "days", sub: "Never miss twice" })`; `trend: "up" \| "down"` adds an arrow. Wrap tiles in `<div class="stats">`. |
| `progressBar(pct, { label, tone, size, showValue, valueText, meta })` | `role="progressbar"`; always give `label`. `size: "sm" \| "lg"`, `tone: "ok" \| "warn" \| "bad"`. |
| `ring(pct, { size, stroke, label, tone, showValue, text })` | `ui.ring(72, { label: "Module 5", size: 64 })`. |
| `callout(kind, html, { title, icon })` | kinds: `tip`, `watch` ("Watch out"), `interview`, `production` ("In production"), `info` ("Note"), `ok`, `warn`, `bad`. |
| `empty(msg)` or `empty({ icon, title, msg, actions, level })` | An empty state; `level` is the heading level (default 3; use 2 directly under the page title). |
| `pageHead({ crumbs: [{ label, href }], eyebrow, title, lead, actions })` | The page header with the route's `<h1>`. |
| `kbd("Ctrl", "K")`, `spinner(label)`, `heat(level 0–4, label, { today })`, `heatLegend()` | Heat cells go in `<div class="heat-grid">` (7 rows, filled by column); every cell needs a label. |

**Forms** (labels and hints wired with `aria-describedby`).

| Builder | Notes |
|---|---|
| `field({ id, name, label, type, value, hint, error, optional, required, options, rows, placeholder, size, attrs, cls })` | `type`: any input type, `"select"` (with `options: [{ value, label }]`) or `"textarea"`. |
| `fieldError(input, msg \| null)` | Shows or clears the error under a field (sets `aria-invalid`). |
| `segmented({ name, legend, options: [{ value, label, icon }], value, hint, legendHidden, size, block })` | A radio group in a fieldset, styled as a segmented control (arrow keys move the choice). Listen to `change` on the radios. |
| `toggle({ id, name, label, hint, checked, disabled })` | `role="switch"` checkbox. |
| `check({ id, name, value, label, hint, checked, required })` | A checkbox with its label. |

For selectable cards use the `.option-cards` / `.option-card` markup (see `screens/welcome.js`). Forms: always `preventDefault()` on `submit` (the CSP blocks form submission).

**Structures.**

| Builder | Notes |
|---|---|
| `table({ columns: [{ key, label, num, render(row), rowHeader, width }], rows, caption, maxHeight, compact, rowClass(row), empty })` | Sticky header inside its own scroll container (`--table-max`, default 520 px). `caption` names the region. `num` right-aligns with tabular figures. |
| `tabs({ id, label, tabs: [{ id, label, html, icon, badge }], selected, pills })` | ARIA tabs: ←/→/Home/End; a bubbling `tabchange` event with `detail.id`. `selectTab(tabEl, focus)` selects in code. |
| `accordion([{ title, sub, html, open, id, icon }], { single })` | Native `<details>`; `single` lets one section open at a time. For a single disclosure use `<details class="disclosure"><summary>${ui.icon("chevron")}Show the hint</summary>…</details>`. |

**Code.**

| Builder | Notes |
|---|---|
| `codeBlock(code, lang, { title, lines, highlight, start, copy, wrap, maxHeight, caption, head })` | `lang`: `java` (default), `json`, `bash`, `powershell`, `text` (aliases: sh, ps1, txt, …). `highlight: [3, "5-7"]` marks lines; `lines` shows numbers (default: more than one line); line numbers are never copied. |
| `terminal(lines, { shell, title, prompt, copy })` | `lines`: `[{ cmd }, { out }, { ok }, { bad }, { com }]` or text whose `$ ` (or `PS> `) lines are commands. Copy copies the commands only. |
| `highlight(code, lang)`, `highlightLines(code, lang)`, `tokenize(code, lang)` | The highlighter (token classes `tok-kw`, `tok-str`, `tok-com`, `tok-num`, `tok-type`, `tok-ann`, `tok-fn`, `tok-attr`, `tok-var`, `tok-opt`). |
| `<button data-copy="text">` | Any button with `data-copy` copies its value and shows a toast. |

**Overlays and feedback.**

| Member | Notes |
|---|---|
| `dialog({ title, body, actions: [{ label, value, tone, icon, onClick(handle) }], size, sheet, dismissible, initialFocus, className, onOpen, onClose })` | A native modal `<dialog>`: focus stays inside, Escape and the backdrop close it (unless `dismissible: false`), focus returns to the opener. An action's `onClick` may return `false` (or a promise of `false`) to keep it open. Returns `{ el, body, close(value), closed }` (`closed` resolves with the action's `value`, or `"dismiss"`). `size`: `sm`, `md`, `lg`; `sheet: true` docks it at the bottom (phones). |
| `confirm({ title, message, okLabel, cancelLabel, danger })` | `Promise<boolean>`. |
| `toast(msg, tone, { action: { label, onClick }, timeout })` | `tone`: `info`, `ok`, `warn`, `bad`. 5 s by default, 10 s with an action, `0` keeps it; stays while hovered or focused; at most three. |
| `announce(text)` | Polite screen-reader announcement. |
| `focusTimer({ minutes, breakMinutes, autoBreak, label, onTick, onDone, onBreakDone })` | Returns `{ el, start(), pause(), stop(), destroy(), state() }`; append `el` yourself and call `destroy()` in your cleanup. 25 or 50 minutes (default: the setting), then a 5-minute break. Focused minutes are reported: `onDone({ minutes, total, completed })` when a block ends (`completed: true`) or is stopped early with "Stop and log" (`completed: false`); `onTick({ phase, running, remaining, minutes, total })` once a second. Uses `Date.now()`, so background tabs stay accurate. |

**Content.** `enhance(root)` (the router calls it after every render; call it yourself after inserting content later): highlights `<pre><code>` (Java unless the `<code>` has `class="language-…"`; skip with `data-no-enhance` on an ancestor), adds copy buttons, wraps `.prose table` in scroll containers, opens `http(s)` links in a new tab with an icon and "(opens in a new tab)" for screen readers (skip the icon with `.no-ext-icon`), fills `[data-icon]` placeholders and gives overflowing code and tables a tab stop. It is idempotent. `svgDefs()` injects the shared SVG patterns and arrow markers (done at boot).

## 8. State: `DSA.store`

One key, `localStorage["dsa-mastery:v1"]`, shaped as in ARCHITECTURE §4.

```js
const d = DSA.store.data;                        // read freely; never mutate without update()
DSA.store.update(d => { d.daily[U.todayISO()] = { minutes: 45, note: "" }; });
DSA.store.set("settings.timerMinutes", 50);      // dotted path; same as an update
const off = DSA.store.on("change", ({ reason }) => { … });   // call off() in your cleanup
```

| Member | Description |
|---|---|
| `data` | The live state object. It is **replaced** on import, undo and reset: read `DSA.store.data` again after awaits and in event handlers; do not keep references to its sub-objects across events. |
| `update(fn, { silent, now, reason })` | Mutate in `fn`; a save follows after 300 ms (`now: true` saves at once) and `change` fires with `{ reason }` (not when `silent`). Returns `fn`'s result. |
| `get(path)`, `set(path, value, opts)` | Dotted paths. |
| `save()`, `saveSoon()`, `flush()` | Saves also happen on `visibilitychange` (hidden) and `pagehide`. |
| `ok`, `blocked`, `quotaFull`, `paused` | `ok` is true while saves reach localStorage. `paused`: `null`, `"recovery"` (saved text unreadable; kept for download), `"newer"` (saved by a newer schema; never overwritten), `"external"` (another tab saved; the banner offers Reload or Keep). The shell shows a banner for each state; you do not need to. |
| `exportJSON()`, `exportFile()` | A backup `{ app: "dsa-mastery", kind: "backup", version, schemaVersion, exported, data, drafts }` (drafts from IndexedDB included). |
| `validateImport(obj)` | `{ ok, errors, warnings, data, drafts, summary }`; accepts backups and raw saved state; rejects newer schemas and 90-day exports (with `dsa90: true`). |
| `importJSON(objOrValidation, "replace" \| "merge")` | Saves an undo snapshot first. Merge keeps everything here, adds missing records and list entries, keeps the newer of two versions of a record (by `finishedAt`, `doneAt`, `last`, `at`, `date`), keeps both texts of differing notes, and keeps the current profile and settings. |
| `summary(data, drafts)`, `SUMMARY_LABELS` | Counts for summaries. |
| `undoAvailable`, `undoLabel`, `undo()` | One step back from the last import, reset or `checkpoint`. In memory only (gone when the tab closes). |
| `checkpoint(label)` | Take an undo snapshot before a bulk change of your own (the 90-day importer uses it). |
| `reset()` | Erase state and drafts (the UI asks for "RESET" first: use `DSA.backup.resetFlow()`). |
| `defaults()`, `migrate(data)`, `normalize(data)`, `SCHEMA`, `KEY` | To change the schema: raise `SCHEMA` and add `MIGRATIONS[oldVersion] = d => { … }` in `store.js`. |
| `on(event, fn)` | `change`, `saved`, `error` (`{ kind: "quota" \| "blocked" }`), `external`, `resolved`, `flush`, `import`, `reset`, `undo`. |

Keep the state compact: ids and short strings, never copies of content; code and harness output go to `DSA.drafts`.

**Fields the core writes beyond ARCHITECTURE §4:** `profile.integrityAt` (date the integrity statement was accepted); `placement[mid].planned` (chosen on Welcome to test out of; the placement check sets `passed`, `at`, `parts`); attempts imported from the 90-day guide carry `mode: "imported"`, `seenBefore`, optional `explain`, `bug: { input, expected, observed, first, cause, repair }`, and for problems outside the course `external: true` and `title`; their retries carry `source: "dsa90"`; legacy mocks have `format: "dsa90"`, `day`, `legacy: true` and the guide's own rubric keys in `scores`.

## 9. `DSA.drafts` (IndexedDB "dsa-mastery", store "drafts")

All methods return promises: `get(id)` → value or `undefined`; `put(id, value)`; `delete(id)`; `entries()` → `[{ id, value, updatedAt }]`; `all()` → `{ id: value }`; `clear()`; `replaceAll({ id: value })`; `ready()` → whether IndexedDB opened. `persistent` is `false` when drafts live only in memory (IndexedDB unavailable or not answering within 4 s, as in some `file://` setups); show a note in the editor when it is false. Values are structured-cloned; keep them JSON-friendly because backups serialise them.

## 10. Other services

| Service | Description |
|---|---|
| `DSA.search.open(query?)`, `.query(text, limit)`, `.rebuild()`, `.close()` | Global search over modules, lessons, core problems, originals, extras, interview questions, glossary terms and cheat sheets (module `cheatsheet`, and `DSA.C.reference` as a list, `{ sheets: [...] }` or `{ id: { title, html } }`). `query` returns `[{ type, id, title, sub, href }]` ranked; screens with their own filters can reuse it. |
| `DSA.notes.collect()`, `.toMarkdown(list)`, `.download()` | Every note (`state.notes`, `problems[pid].notes`, `projects[id].notes`, end-of-day `daily[date].note`) as `{ key, kind, title, href, text }`, and the Markdown export. |
| `DSA.backup.exportNow()`, `.restoreFlow(file, { mergeAllowed })`, `.resetFlow()`, `.undo()` | The backup dialogs used by Settings and Welcome. |
| `DSA.calendar.available()`, `.download({ time })`, `.ics(events, { time, name })` | The `.ics` export. **Contract for the plan engine:** `DSA.plan.projected()` returns `[{ id, date: "YYYY-MM-DD", title, minutes, kind, done, description? }]` for the projected sessions; Settings enables the button when the function exists and exports the events from today that are not done (with `time`, sessions on one day follow each other with 10-minute gaps). |
| `DSA.importers.dsa90.read(obj, { fromBrowser })`, `.apply(result)`, `.mapId("LC34")` | The 90-day guide importer (ARCHITECTURE §4). `read` never writes; `apply` takes an undo checkpoint and imports in one update. |

## 11. CSS

Files: `src/styles/manifest.json` lists `tokens.css`, `base.css`, `layout.css`, `components.css`, `code.css`, `diagrams.css`, `content.css`, `utilities.css`, then the globs `screens/*.css` and `widgets/*.css`, then `print.css`. Add your own file to `screens/` or `widgets/`; scope its selectors with a screen class (for example `.plan-…`) and use only the tokens below, so both themes, print and the contrast checks keep working.

**Tokens** (light on `:root`/`[data-theme="light"]`, overridden on `[data-theme="dark"]`; any element can carry `data-theme`):

- Surfaces and text: `--bg`, `--bg-soft`, `--surface`, `--surface-2`, `--surface-3`, `--border` (decorative), `--border-strong` (3:1 boundaries of controls), `--text`, `--muted`.
- Accent: `--accent` (links, focus, primary), `--accent-strong` (hover, text on `--accent-soft`), `--accent-soft`, `--accent-line`, `--on-accent`, `--focus`.
- Status: `--ok`, `--warn`, `--bad`, `--info` (icons, bars, text on `--bg`), `--*-soft` (backgrounds), `--*-ink` (text on `--*-soft`), `--*-line` (borders), `--on-bad`.
- Shape: `--radius` (14 px), `--radius-sm` (10 px), `--radius-lg` (18 px), `--radius-pill`, `--shadow`, `--shadow-sm`, `--shadow-lg`, `--scrim`.
- Type: `--font`, `--mono`, `--fs-xs` … `--fs-2xl`, `--lh`, `--measure` (70ch). Sizes are in rem, so text sizes S/M/L (15, 16.5 and 18.5 px) scale everything.
- Code: `--code-bg`, `--code-hl`, `--tok-*`, `--term-bg`, `--term-text`, `--term-prompt`, `--term-out`. Heatmap: `--heat-0` … `--heat-4`. Shading: `--shade-ink`.
- Layout: `--topbar-h`, `--sidebar-w`, `--rail-w`, `--tabbar-h`, `--content-max`, `--toc-w`; spacing `--s1` (4 px) … `--s8` (64 px); motion `--dur-fast`, `--dur`, `--dur-slow`, `--ease`; stacking `--z-sticky`, `--z-drawer`, `--z-toast`.

Checked pairs (WCAG 2.2 AA, both themes): `--text`/`--muted`/`--accent` on `--bg`, `--bg-soft`, `--surface-2`; `--accent-strong` on `--accent-soft`; `--on-accent` on `--accent`; `--on-bad` on `--bad`; each `--*-ink` on its `--*-soft`; every `--tok-*` on `--code-bg` and `--code-hl`; terminal colours on `--term-bg`; `--border-strong` and `--focus` at 3:1. Use `--*-ink` (not `--ok` etc.) for small text on soft backgrounds.

**Classes.**

- Page: `.page`, `.page-narrow`, `.section`, `.section-title`, `.page-head`, `.eyebrow`, `.page-title`, `.lead`, `.page-actions`, `.crumbs`.
- Content: `.prose` (authored HTML, 70-character measure), `.prose-wide`.
- Buttons: `.btn` + `.btn-primary | -secondary | -ghost | -danger`, sizes `.btn-sm | -lg`, `.btn-icon`, `.btn-block`, `.btn-row`, `.icon-btn` (toolbar icons, `aria-pressed` styles), `.link-btn`.
- Components: `.card` (+ `-flat`, `-soft`, `-accent`, `-link`, `.card-head`, `.card-title`, `.card-eyebrow`, `.card-body`, `.card-foot`, `.card-icon`), `.badge` (+ tones), `.chip`, `.chips`, `.stat`, `.stats`, `.progress` (+ `-sm`, `-lg`, tones), `.ring`, `.callout` (+ kinds), `.banner` (+ `-info`, `-bad`), `.tabs`, `.tabs-pills`, `.acc`, `.acc-item`, `details.disclosure`, `.dlg` (+ `-sm`, `-lg`, `-sheet`), `.toast`, `.table-wrap`, `.table` (+ `-compact`, `tr.is-current`, `.num`), `.empty`, `.heat`, `.heat-grid`, `.timer`, `.meta-list` (a `<dl>` of label/value pairs), `.list-plain`, `.list-rows`, `.status-dot`.
- Forms: `.form`, `.field`, `.field-row`, `.label`, `.hint`, `.input`, `.select-wrap` + `.select`, `.textarea`, `.field-error`, `.check`, `.checks`, `.switch`, `.switch-row`, `.seg-field`, `.seg`, `.option-cards`, `.option-card`.
- Code: `.code`, `.code-head`, `.code-title`, `.line`, `.line.hl`, `.term`, `.term-line`, `.term-prompt`, `.term-cmd`, `.term-out`, `.term-ok`, `.term-bad`.
- Diagrams (inline SVG in content): `.diagram` (a `<figure>`), `.c-box`, `.c-hl`, `.c-alt`, `.c-ok`, `.c-bad`, `.c-mute`, `.c-hatch`, `.c-dots`, `.c-cross`, `.t`, `.t-s`, `.t-b`, `.t-m`, `.t-accent`, `.ar` (arrow marker), `.ar-muted`, `.ln`, `.ln-dash`. Patterns for your own SVG: `fill="url(#dsa-hatch)"`, `#dsa-dots`, `#dsa-cross`; markers `#dsa-arrow`, `#dsa-arrow-muted`. Give every diagram `role="img"` and an `aria-label`, plus a text description.
- Region shading for HTML (visualisers): `.shade-hatch`, `.shade-dots`, `.shade-cross`, `.shade-solid`, with `.shade-legend` and `.shade-swatch` for legends. Always pair shading with a label or pattern, never colour alone.
- Utilities: `.stack`, `.stack-xs | -sm | -lg`, `.cluster`, `.cluster-lg`, `.split`, `.grow`, `.grid`, `.grid-2`, `.grid-3`, `.muted`, `.small`, `.xsmall`, `.strong`, `.mono`, `.num`/`.tabular` (tabular figures), `.nowrap`, `.truncate`, `.pre-wrap`, `.ok-text | warn-text | bad-text | accent-text`, `.mt-0` … `.mt-5`, `.mb-0` … `.mb-4`, `.w-full`, `.sr-only`.
- Modes: `.rev-hide` (hidden in revision mode), `.rev-only` (shown only in revision mode), `.hide-mobile`, `.only-mobile`, `.only-desktop`, `.print-only`, `.no-print`, `.print-break` (page break before), `[data-print-module]` (page break between modules).
- Motion: wrap transitions and animations in normal CSS; `body.reduce-motion` turns them all off, and the shell sets it from the setting or the system preference. Keep durations to `--dur-fast` … `--dur-slow`.

Breakpoints: 640 px (phone), 1023 px (rail), 1280 px ("On this page"). Use `min-width: 0` on flex and grid children that contain code or tables, so nothing forces page-level horizontal scrolling at 320 px.

## 12. Rules and testing hooks

- **Accessibility.** One `<h1>` per screen; headings in order (cards directly under the page title are `level: 2`); a visible label for every input (`ui.field`); buttons for actions and links for navigation; `aria-pressed`/`aria-expanded` on toggles; nothing by colour alone (pair tones with icons or text). Keyboard: everything reachable with Tab, visible focus rings come from `:focus-visible` (do not remove outlines). Touch targets at least 44 px on phones.
- **No network.** No external URLs for scripts, styles, fonts or images (the CSP blocks them anyway). External links are fine; `enhance` marks them. Images only as inline SVG or `data:`.
- **Text.** British spelling and the plain style of `docs/AUTHORING.md` §1 for UI copy too.
- **Performance.** Render only the current view; build heavy indexes lazily (as search does); keep handlers under 100 ms.
- **Testing hooks.** `window.DSA` is exposed; `html[data-ready="true"]` after boot; `main[data-rendered="<hash>"]` after each render (wait for it in Playwright); `main[data-route]`. Core `data-testid`s: `welcome-form`, `welcome-start`, `welcome-restore-file`, `search-input`, `search-results`, `export-backup`, `import-file`, `backup-status`, `reset`, `reset-confirm`, `notes-search`, `dsa90-browser`, `dsa90-file`, `dsa90-apply`. Add `data-testid` to the key controls of your screens.

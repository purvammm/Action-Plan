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

## 13. Practice core: `DSA.sched`, `DSA.editor` and the problem screens

Files: `plan/cards.js` and `plan/retries.js` (`DSA.sched`), `editor/editor.js` (`DSA.editor`), `screens/problems.js` (`#/problems`), `screens/problem.js` with `screens/problem-*.js` (`#/problem/…`; the shared helpers are on `DSA.problemPage`, internal to these screens), `styles/screens/problem.css`, `problems.css` and `editor.css`. Unit tests: `node tests/unit/sched.test.mjs` (no dependencies).

Every scheduler function exists twice: the top-level one reads `DSA.store.data` or wraps `DSA.store.update` (change reasons `"cards"`, `"retries"`, `"attempt"`), and `DSA.sched.pure.<name>(data, …)` takes the state object first and never touches the store, for tests and for batching several changes into one `update`. Dates are `"YYYY-MM-DD"` and default to today; every function accepts `{ date }`.

### 13.1 Flashcards (`plan/cards.js`)

Leitner boxes 0–4 with intervals `DSA.sched.BOXES` = 1, 3, 7, 16, 35 days. A new card is in box 0, due the next day. Again → box 0, due tomorrow, `lapses + 1`; Hard → same box, due after half its interval, rounded, at least 1 day (1, 2, 4, 8, 18); Good → next box; Easy → two boxes up; box 4 repeats every 35 days. State: `cards[id] = { box, due, reps, lapses, last }`.

| Member | Description |
|---|---|
| `addCards(ids, { date })` | Adds the ids not in the deck yet; returns the added ids. Lesson complete: `addCards(DSA.sched.lessonCardIds(lid))`. |
| `lessonCardIds(lessonId)` | `["m05-l4#0", "m05-l4#1", …]`: one id per `content.recall.cards[i]` (0-based). |
| `makeCard({ front, back, source })` | A user card (`"u:<uid>"` in `userCards`, added to the deck, due tomorrow); returns its id. `source` is an id such as `"m05"` or `"m05-l4"` (shown and linked by `cardText`). Throws without a front and a back. |
| `due(date, { all })` | Card ids due on or before `date`, most overdue first, then the lower box. Cards whose text no longer exists are left out unless `all`. |
| `cardText(id)` | `{ id, kind: "lesson" \| "insight" \| "user", front, back, source, href }` or `null`. Plain text with line breaks (render escaped with `white-space: pre-line`). Insight cards `"ins:<pid>"` use the learner's `insights[pid]`, else the problem's `insight`. |
| `rate(id, "again" \| "hard" \| "good" \| "easy", { date })` | Saves and returns the new state (adds the card first if needed). |
| `intervals(card)` | `{ again, hard, good, easy }` in days, for button labels such as "Good · 3 days". |
| `next(card, rating, date)`, `fresh(date)` | Pure: the next state; a new card's state. |
| `card(id)`, `removeCard(id)` | A copy of one card's state; remove a card (and a user card's text). |

### 13.2 Retries and mastery (`plan/retries.js`)

`DSA.sched.RULES`: only independent attempts (`INDEPENDENT`: modes `practice`, `weekly`, `oa`, `mock`, `checkpoint`; a missing mode counts as practice) schedule retries: **clean** → idea +14; **hinted** → idea +3, code +14; **read** or **failed** → idea +1, idea +3, code +7, code +30. A lesson's first problem (`LESSON_FIRST`: `guided`, and the Phase 3+ `warmup`) gets one idea retry at +3, and only when nothing is pending for that problem. Modes `idea`, `code`, `imported` and `revision` schedule nothing. A new independent attempt replaces the problem's pending retries. A failed retry deletes the pending ones and starts the failed schedule from that day. A problem is **mastered** when the last retry of its schedule (the latest due date; a code retry before an idea retry on the same day) passes without hints; a hinted pass of that last retry adds one more retry of the same kind 14 days later. Failing a retry of a mastered problem sets it back to solved.

| Member | Description |
|---|---|
| `recordAttempt(attempt, { date })` | The one call for a finished attempt: pushes it to `attempts` (filling `id` and `date`), updates `problems[pid]` (`status`, `seen`, `hints`) and schedules its retries. Returns `{ attempt, retries }`. |
| `scheduleFor(attempt, { date })` | Only the scheduling (when you record the attempt yourself). Returns the new retries. `planFor(attempt)` is the pure preview: `{ rule, base, items: [{ kind, offset, due }] }`. |
| `complete(retryId, { pass, hint, date, minutes, result, answer })` | Records a retry. Returns `{ ok, retry, mastered, restarted, extended, status }`, or `{ ok: false, reason: "not-found" \| "done" }`. |
| `dueIdea(date)` | Pending idea retries due on or before `date`, oldest first: they belong in review blocks (link: `#/problem/<pid>/idea/<sessionId>`). |
| `dueCode(date)` | Pending code retries due on or before `date`, by tier then age: the Saturday retry-and-repair session (link: `#/problem/<pid>/code/<sessionId>`). |
| `backlog(date, { kind })` | Every pending retry due by `date`, ordered by tier (problem tier 1–4, unknown last) then age; entries also carry `tier` and `overdue` (days). |
| `pending(pid?)`, `nextRetry(pid, kind)` | Pending retries (all dates), earliest first; the earliest pending one of a kind for a problem. |
| `problemStatus(pid, date)` | `{ status: "new" \| "attempted" \| "solved" \| "mastered", due, next, pending, attempts, last, seen }`; `due` is true when a retry is due by `date`; `next` is the earliest pending retry. For many problems use `pure.statusIndex(data)` and pass it as the fourth argument of `pure.problemStatus`. |
| `codeDraftKey(retry)` | `"<pid>#code-<n>"`, the IndexedDB key of a code retry's draft (so it starts blank). |
| `statusAfter(old, outcome)`, `tierOf(pid)`, `lastOf(retries)` | Helpers used by the rules above. |

Retry record: `{ id, problem, kind, due, status: "" | "pass" | "fail", attempt, sched, rule, offset, created, n?, doneAt?, hint?, minutes?, result?, answer?, from? }`. `sched` groups the retries of one schedule (imported 90-day retries have none and are grouped by `attempt`); `n` numbers a problem's code retries; `from` is the failed retry that started a schedule; `answer` holds the learner's idea-retry answers.

### 13.3 The editor (`DSA.editor`)

```js
const ed = DSA.editor.mount(container, { value, onChange(text), readOnly, blockPaste, label, id, testid, onPasteBlocked });
ed.value; ed.setValue(text); ed.focus(); ed.setReadOnly(true); ed.setBlockPaste(true); ed.destroy();
```

A transparent `<textarea>` over a `<pre>` highlighted with `DSA.ui.tokenize` (Java), in one grid cell, with a line-number gutter, the caret's line and column, and bracket matching that skips strings and comments (`.ed-br`, unmatched `.ed-br-bad`). Enter keeps the indentation and adds a level after `{`, `(` or `[` (and puts a closing bracket that follows the caret on its own line); typing `}` on a blank line lines it up with its opening line; Tab and Shift+Tab indent or outdent the caret's line or every selected line by four spaces. **Esc, then Tab** (or Shift+Tab) leaves the editor; the switch is announced. Edits go through `execCommand("insertText")`, so Ctrl+Z works. No autocomplete, autocorrect or spellcheck. `blockPaste` (OA and mock modes) blocks paste and drop with a visible note and an announcement. `onChange` fires on every edit; debounce your own saving (the problem page saves drafts after 400 ms and when the tab is hidden). Size: `--ed-max-h` (default `min(72vh, 860px)`, none on phones, where the page scrolls) and `--ed-min-lines` (12). At 640 px and below the font is 16 px, so iPhone Safari does not zoom on focus. A keystroke on a 300-line file takes about 5 ms.

### 13.4 Routes and modes

`#/problems` takes its filters from the query string, so any screen can link to a filtered bank: `q` (search), `pattern` (one pattern id), `tier` (`1,2`), `diff` (`Easy,Medium`), `site` (`leetcode,cses,atcoder,original`), `status` (`new,attempted,solved,mastered,due`), `due` (`now`, `week`, `month`, `any`, `none`), `bank` (`core,extra`), `sort` (`course`, `due`, `recent`, `number`, `title`, `difficulty`, `tier`). Example: `#/problems?status=due&sort=due`.

`#/problem/<pid>` and `#/problem/<pid>/<mode>/<sessionId>`. Extra-bank ids and originals without a page get a light page (official link, two hints behind buttons, a self-checked attempt log that schedules retries, notes). The attempt in progress is stored per problem, so one attempt per problem runs at a time; opening the problem in another mode offers to go to it or discard it.

| Mode | Behaviour |
|---|---|
| `practice` (default) | Time ladder: hint 1 at 20 min, hint 2 at 28, the key idea at 33, the solution at 40; the attempt stops at 40 on weekdays and at the 60-minute cap at weekends. Pattern hidden when the session title contains "unnamed" or "choose the technique". |
| `guided` | Hint 1 and solution step 1 shown as a worked start; more help on request. One idea retry at +3. |
| `warmup` | One hint at 10 minutes, a 15-minute cap. One idea retry at +3. |
| `weekly`, `checkpoint` | Pattern and module hidden (and the target complexity behind a reveal) until the debrief is saved. |
| `oa` | As weekly, plus: no hints, no pausing, paste blocked, the harness built with `{ oa: true }`, the integrity reminder, a 60-minute limit. |
| `mock` | As weekly, plus no pausing, paste blocked and the integrity reminder; hints on request. |
| `idea` | An idea retry: statement, contract and constraints only, a 3-minute timer, three answers, then the comparison with the insight cards, then Pass or Fail (`complete`). |
| `code` | A code retry: the stub in a draft of its own, a clock with a 12–15 minute target, hints on request, the harness, then "Record the code retry" (`complete`, pass suggested from a verified RESULT line). |

For `idea` and `code`, the third part may be a retry id (or `?retry=<id>`; `?session=<id>` then names the session); otherwise the problem's oldest pending retry of that kind is used.

### 13.5 State and drafts written by these screens

- `attempts[]` (beyond ARCHITECTURE §4): `stuck` (the stage chosen in the debrief; `stages` lists the stages logged at each hint), `ladder` (`[level, minute, stage, kind]`, kind 0 offered on time, 1 asked early, -1 declined, 2 logged when the time ran out), `gateTries`, `seenBefore`, `timed`, `extra` (an extra-bank problem); `result` is `{ passed, total, pattern, source: "local" }` only for a verified RESULT line, else `{ source: "self" }`.
- `problems[pid]`: `seen`, `gate: { ok, by: "match" | "tries", tries, at }`, `hints` (hint level of the last attempt), `status`, `live` (the attempt in progress: `{ id, mode, session, retry, date, weekday, started, paused, pausedAt, stopped, stopReason, level, after, ladder, announced, result }`, times in ms), `sol` (solution parts revealed), `peeked` (solution read without an attempt), `codeN`, `lastRun` (the last verified RESULT outside an attempt), `masteredAt`, `xhints` (extra-bank hints opened).
- `insights[pid]` (from the debrief), `notes[pid]` (the notes box; shown in `#/notes`), `cards["ins:<pid>"]`.
- `DSA.drafts` keys: `<pid>` and `<pid>#code-<n>` (`{ code, at }`; `<pid>#code-practice` when no code retry is pending), `<pid>#six` (`{ six, at }`, the six answers until the debrief saves them), `<draftKey>#run` (the last verified RESULT line with its score).

### 13.6 Testing hooks

`main[data-render-ms]` (render time of the problem page and the bank). Bank: `problem-bank`, `bank-search`, `bank-sort`, `bank-pattern`, `bank-due`, `bank-clear`, `bank-count`, `bank-list`, `bank-more`; filter chips carry `data-facet` and `data-value`. Problem page: `problem-page` (with `data-mode`), `problem-meta`, `official-link`, `patterns` / `patterns-hidden`, `gate-input`, `gate-check`, `gate-example`, `attempt-start`, `attempt-pause`, `attempt-finish`, `attempt-bar`, `attempt-stopped`, `hint-offer` (`data-level`), `hint-decline`, `ask-<level>`, `rung-<level>`, `worked-start`, `editor`, `editor-slot`, `download-harness`, `download-stress`, `download-judge`, `result-input`, `result-check`, `result-status`, `solution-locked`, `solution-parts`, `solution-next`, `read-solution`, `peek-solution`, `say-aloud`, `debrief-form`, `debrief-minutes`, `debrief-hint`, `outcome-<id>`, `debrief-save`, `debrief-saved`, `debrief-manual`, `code-finish`, `retry-pass`, `retry-fail`, `retry-record`, `idea-timer`, `idea-compare-btn`, `idea-compare`, `idea-pass`, `idea-fail`, `revision-view`, `notes`. Light page: `problem-light`, `extra-hint-btn-<n>`, `extra-hint-<n>`, `extra-log`, `extra-minutes`, `extra-save`, `extra-retry`, `extra-retry-pass`, `extra-retry-fail`.

## 14. The learning layer: Learn, lessons, quizzes, review, practice, drills and reference

Files: `screens/learn.js` (`#/learn`, `#/learn/<mid>`), `screens/lesson.js` with `lesson-kit.js` (`DSA.learn`), `lesson-try.js`, `lesson-trace.js` and `lesson-parts.js` (`#/learn/<mid>/<lid>`), `screens/quiz.js` (`DSA.quiz`, `#/quiz`), `review.js` (`#/review`), `practice.js` (`#/practice/…`), `drill.js` (`DSA.drill`, `#/drill`), `reference.js` (`DSA.reference`), `glossary.js` (`DSA.glossary`), `toolbox.js`, `stuck.js`, `widgets/parsons.js` (`DSA.widgets.parsons`, widget 15); styles `screens/{learn,lesson,quiz,review,practice,drill,reference}.css` and `widgets/parsons.css` (prefixes `.ln-`, `.qz-`, `.rv-`, `.pr-`, `.dr-`, `.rf-`, `.gl-`, `.tb-`, `.st-`, `.pz-`). Tests: `node tests/unit/quiz.test.mjs` (no dependencies) and, after a build, `node tests/e2e/learn.e2e.mjs` (Playwright; it writes throwaway copies of the page with sample content to `.work/learn/` through `tests/e2e/learn-fixture.mjs`, never touching `src/content/`).

Every screen renders with empty banks (`drills`, `reference`, `method`, module content) and shows what is missing instead of failing; lessons without content show their outline entry, first problem, Mark complete and notes.

### 14.1 Routes other screens can link to

| Route | What it shows |
|---|---|
| `#/learn` | phases and modules with progress and labels, the next lesson, the M1–M9 placement offer (links `#/session/pl-<mid>`) |
| `#/learn/<mid>` (`?at=<id>`) | intro, objectives, lessons with status, practice sessions with their problems, the lab (B5 anatomy, harness downloads of `lab.problem`, starter files), quiz, summary, cheat sheet, references; ids `intro`, `objectives`, `lessons`, `practice`, `lab`, `quiz`, `summary`, `cheat`, `refs` |
| `#/learn/<mid>/<lid>` (`#<id>` or `?at=<id>`) | the lesson (B4 order with the A6 points); section ids `simple`, `analogy`, `how`, `example`, `try`, `cues`, `idea`, `correct`, `cost`, `template`, `trace`, `trace-table`, `completion`, `ladder`, `bugs`, `whatif`, `contrast`, `mistakes`, `production`, `deeper`, `interview`, `recall`, `quick`, `refs`, `notes` (revision mode adds `key-tables` and `cheatsheet`). The router focuses `#<id>`; `?at=<id>` does the same |
| `#/quiz`, `#/quiz/<mid>`, `#/quiz/<lid>.quick`, `#/quiz/weekly-<n>` | the quiz list, a module quiz, a lesson's quick questions, the weekly mixed quiz (10 questions from the covered modules, seeded by n, module labels hidden until checked) |
| `#/review` | the flashcards due today (Space flips, 1–4 rate), and a form to add a card |
| `#/practice` | the hub; `#/practice/defect/<defectId>` one defect category; `#/practice/trace/<id>` a tracing drill; `#/practice/bug/<id>` a find-the-bug item (`COURSE.drills.findBug` ids, or `<pid>-<wrongId>` for a verified wrong version such as `P0560-w1`) |
| `#/drill`, `#/drill/weekly-<n>`, `#/drill/mixed`, `#/drill/misses`, `#/drill/all` | the statement-to-pattern drill: its sets; the weekly set (8 cards seeded by n, covered patterns only, choices limited to them); 8 cards from the bank, new each day; the cards last missed; the whole bank |
| `#/reference`, `#/reference/<id>` | printable pages: a `COURSE.reference.cheatsheets` id, a module id (its cheat sheet) or a lesson id (its template page) |
| `#/glossary` (`?q=`), `#/glossary/<slug>` | the glossary with search and letters index; one term (`slug = DSA.util.slug(term)`) |
| `#/toolbox`, `#/stuck` | the Java toolbox; When stuck (falls back to the method parts in `COURSE.taxonomy` until `COURSE.method.stuck` exists) |

### 14.2 `DSA.learn` (screens/lesson-kit.js and the lesson files)

| Member | Description |
|---|---|
| `lessonState(lid)`, `updateLesson(lid, fn, reason)` | read `state.lessons[lid]` (or `{}`); mutate it in one store update |
| `lessonStatus(lid)` | `{ key: "done" \| "tested" \| "started" \| "new", label, tone, icon, at }` ("tested": `testedOut` or a passed placement of its module); `lessonFinished(lid)` is done or tested; `statusBadge(st)` |
| `moduleProgress(mid)` | `{ lessons, lessonsDone, sessions, sessionsDone, pct }` |
| `covered()` | `{ modules, patterns, lessons }` (Sets): lessons complete, tested out or whose session is done, practice sessions done, passed placements. Weekly quizzes and drill sets use it |
| `currentModule()`, `nextLesson()`, `weekNo(date)` | the module of the next unfinished session; the next lesson not finished (outline entry plus `content`); the 1-based week (Monday–Sunday) from `profile.startDate` |
| `makeCardOnce({ front, back, source })` | `{ id, existed }`: `DSA.sched.makeCard` unless a user card with the same front and source exists |
| `placementHref(mid)`, `PLACEMENT_MAX` | `"#/session/pl-<mid>"`; 9 |
| `problemRow(pid, { mode, session })`, `problemBadges(pid)` | a problem row with its difficulty and status (`DSA.sched.problemStatus`), linking `#/problem/<pid>[/<mode>/<session>]` |
| `traceTableRows(trace, input, columns)` | `{ ok, code, rows: [{ subgoal, vars, line }], truncated, missing }`: the engine's states that record every column (or the most columns), without consecutive repeats |
| `bugLines(ref, bug)`, `diffHTML(ref, bug, label)`, `lineDiff(a, b)` | the buggy version's line numbers where the bug is (added lines and the lines around a deletion); the changed lines with context (− reference, + buggy) |
| `tracingDrills()`, `bugItems()`, `drillLog(kind, id)` | the tracing drills; every find-the-bug item (`{ id, kind: "drill" \| "wrong", defect, module, title, … }`); a drill's log |
| `focusPart(id, signal)`, `sec(id, title, body, o)`, `notesHTML(key, o)` / `bindNotes(root, key, signal, id)`, `sayHTML(min, max)` / `bindSay(root, signal)`, `labelBadge(label)`, `defectLabel(id)`, `familyName(f)`, `fileText(path)`, `run(path)`, `ranOk(path, tab)`, `inputText(input)`, `rich(s)`, `plain(s)` | small helpers: focus a part of the page, a section with a focusable h2, a notes box saved to `state.notes[key]`, the spoken-answer timer, label badges, files and their recorded runs (`ranOk` is true only for a successful recorded run), `{ nums: [1] }` → `nums = [1]`, authored text as markup or plain text |

### 14.3 `DSA.quiz` (screens/quiz.js; pure functions load in Node)

| Member | Description |
|---|---|
| `check(question, answer)` | `{ answered, ok, per? }`. Answers: single → option index; multi → indices; short → text; order → item indices in the learner's order; match → per pair, the index into `matchRights(q)` (the distinct right-hand texts) |
| `matchText(given, accepted, { typos })` | true, false, or null when empty: case, spaces, quotes, a leading article, trailing punctuation and dashes ignored; equal numbers match ("1,000" = "1000"); one slip forgiven in words of 6+ letters (two in 12+) |
| `matchCode(given, accepted)` | whitespace and a final semicolon ignored, case kept; a typed line containing an accepted fragment of 6+ characters counts |
| `matchComplexity(given, expected)`, `normComplexity(s)` | "O(n log n) time" = "n log n" = "O(nlogn)"; "O(q + n)" = "O(n + q)"; "n²" = "n^2"; "linear" = "O(n)"; the first O(…) of the expected text counts |
| `matchCell(given, value)`, `matchOutput(given, expected)`, `fmtValue(v)` | a trace-table cell against a recorded variable (numbers by value; maps as `{0=1}`, `0:1` or `0 → 1`); program output with spacing inside lines and trailing blank lines ignored; a value as Java prints it |
| `resolve(id)` | `{ id, kind: "module" \| "quick" \| "weekly", title, back, source, questions, hideSource? }` or null; questions carry `src: { module, lesson, index, label }` |
| `mount(container, { id, questions, indices, inline, headingLevel, hideSource, restore, record, retry, source, onSubmit, onRetry, onRestart, backHref, backLabel })` | the question form: Check my answers shows every option's explanation, saves the attempt (unless `record: false`), offers Retry incorrect and Make a card. `restore: { answers }` shows a committed attempt read-only. Returns `{ el, destroy(), results() }` |
| `cardFor(q)`, `lastAttempt(id)`, `validQuestion(q)`, `orderFor(seed, n)`, `pickInterleaved(pools, count, seed)`, `orderListHTML` / `moveOrderItem` / `orderValue` | a question as a flashcard; `{ last, best, n }` of the non-retry attempts; whether a question can be shown; seeded orders; the round-robin weekly mix; the Up/Down order list shared with Try it |

### 14.4 `DSA.widgets.parsons` (widget 15) and `DSA.drill` (widget 16)

`DSA.widgets.parsons.mount(container, { task, id, seed, onEvent, headingLevel, title })` → `{ el, destroy(), state(), check(), reset() }` for `task.type` `"parsons"` (AUTHORING §4.5: `lines` in order with `indent`, `distractors` with `defect` and `why`) or `"blanks"` (`code` with `[[n]]`, `blanks: [{ answer, options?, accept?, why }]`: a select when options exist, else a text box checked with `matchCode`). Parsons: two listboxes (Lines to choose from, Your program); ↑ ↓ Home End select, Enter or Space adds, Alt+↑ ↓ moves, → ← indent and outdent, Delete puts a line back, and every action has a button. Checking names the first wrong line (a distractor with its `why`, a line out of place, a wrong indent, or a missing line); after every two failed tries one distractor is removed (for blanks, one wrong option of the first wrong blank); Show the solution appears after two tries. Events: `{ type: "check", ok, tries, first }`, `{ type: "solved", tries }`, `{ type: "removed", code }`, `{ type: "reveal" }`. Pure: `evaluate(task, program)`, `evaluateBlanks(task, values)`, `solutionCode(task)`, `parseBlanks(code)`.

`DSA.drill.cards()` (valid `COURSE.drills.patternCards`), `resolve(setId)` → `{ id, kind, title, lead, cards, choices }`, `patternOk(card, patternId)` (the card's pattern or one of its `alternatives`).

`DSA.reference.sheets()`, `moduleSheets()`, `templates()`, `resolve(id)`; `DSA.glossary.terms()`, `find(slug)`.

### 14.5 State written by these screens

- `lessons[lid]`: `done`, `doneAt` (Mark complete, which also calls `DSA.sched.addCards(DSA.sched.lessonCardIds(lid))`; undoing keeps the cards); `tryIt[i] = { a, ok }` (write tasks `{ a, ok, self: "yes" | "partly" | "no" }`); `quick[i] = { a, ok }`; `trace = { done, right, wrong, total, pass, at, table: { right, total, at } }` (the latest full pass of the predictions and the latest trace-table check); `completion = { done, tries, at, revealed }` (tries counts every check).
- `quizzes[id]`: `{ at, score, total, seconds, wrong: [index] }` for `<mid>`, `<lid>.quick` and `weekly-<n>` (a Retry incorrect round adds `retry: true`; leave it out of accuracy figures); `quizzes["drill:<setId>"]` for drill sets: `{ at, score (patterns right), total, seconds, wrong, miss: [cardId], cx (complexities right) }`. At most 40 (drills 30) entries per id.
- `widgetLog[key] = { right, wrong, last }` for every lesson-trace prediction (`key` = `"array/prefix-count"`); `widgetLog["pattern-drill/<cardId>"]` adds `ok` (latest) and `given`; `widgetLog["trace-drill/<id>"]` and `widgetLog["find-bug/<id>"]` add `ok`.
- `userCards` and `cards`: a missed trace prediction (front "Trace: …" with the input, the state before the step and the question; back the answer, its why and the step's note; `source: lid`), Make a card on a wrong quiz answer (`source` the module or lesson id) or a drill miss, and the learner's own cards from `#/review`. A card made from a miss or with Make a card is not made twice (same front and source).
- `notes[lid]` (the lesson notes box) and `notes[mid]` (the lab's reflection answer); both appear in `#/notes`.

### 14.6 Testing hooks

Learn: `learn-index`, `learn-next`, `learn-placement`, `placement-<mid>`, `learn-module-<mid>`; module: `module-page`, `module-lessons`, `module-lab`, `lab-download-harness`, `lab-download-stress`, `lab-download-judge`, `lab-files-zip`, `lab-notes`, `module-quiz-link`, `module-cheatsheet`, `module-placement`. Lesson: `lesson-page` (`data-lesson`), `lesson-meta`, `lesson-complete`, `lesson-uncomplete`, `lesson-complete-bottom`, `lesson-uncomplete-bottom`, `example-real`, `example-illustrative`, `try-<i>`, `try-input-<i>`, `try-opt-<i>-<k>`, `try-check-<i>`, `try-reveal-<i>`, `try-again-<i>`, `try-self-<i>-<yes|partly|no>`, `cues`, `template-download`, `trace-widget`, `trace-table`, `trace-cell-<row>-<col>`, `trace-check`, `trace-reveal`, `trace-result`, `trace-answers`, `ladder`, `bug-<i>`, `whatif-<i>`, `mistake-<i>`, `deeper`, `say-clock`, `say-start`, `followup-<i>`, `recall-line`, `recall-cards`, `quick`, `lesson-notes`, `revision-view`. Parsons: `parsons`, `parsons-pool`, `parsons-program`, `parsons-add`, `parsons-up`, `parsons-down`, `parsons-indent`, `parsons-outdent`, `parsons-remove`, `parsons-check`, `parsons-reset`, `parsons-feedback`, `parsons-solution-btn`, `parsons-solution`; blanks: `blanks`, `blank-<n>`, `blanks-check`, `blanks-feedback`, `blanks-solution-btn`, `blanks-solution`. Quiz: `quiz-page` (`data-quiz`), `quiz-form`, `quiz-q-<i>`, `quiz-short-<i>`, `quiz-fb-<i>`, `quiz-card-<i>`, `quiz-submit`, `quiz-result`, `quiz-score`, `quiz-retry`, `quiz-restart`. Review: `review-page`, `review-left`, `review-card` (`data-card`), `review-front`, `review-back`, `review-flip`, `review-rate-<again|hard|good|easy>`, `review-done`, `review-add-form`, `review-add-front`, `review-add-back`, `review-add-save`. Practice: `practice-hub`, `hub-review`, `hub-weekly-quiz`, `hub-drill-weekly`, `hub-defects`, `defect-page`, `defect-bugs`, `bug-item`, `bug-page`, `bug-test`, `bug-line`, `bug-why`, `bug-check`, `bug-reveal`, `trace-drill`, `trace-drill-answer`, `trace-drill-check`, `trace-drill-reveal`. Drill: `drill-index`, `drill-weekly`, `drill-run` (`data-set`), `drill-card` (`data-card`), `drill-clock`, `drill-statement`, `drill-pattern`, `drill-complexity`, `drill-check`, `drill-verdict`, `drill-next`, `drill-summary`. Reference: `reference-index`, `sheet` (`data-sheet`), `print-sheet`, `glossary`, `glossary-search`, `glossary-count`, `glossary-letters`, `glossary-list`, `glossary-term`, `glossary-term-page`, `toolbox`, `stuck`, `stuck-research`, `print-stuck`.

## 15. The plan engine, metrics and the daily screens

Files: `plan/plan.js` (`DSA.plan`), `plan/metrics.js` (`DSA.metrics`), `screens/today.js` (`#/today`, `DSA.planView`), `session.js` (`#/session/<id>`), `plan-screen.js` (`#/plan`), `progress.js` (`#/progress`, `#/progress/report`, `DSA.charts`), `log.js` (`#/log`), `atlas.js` (`#/atlas`, `#/atlas/<pattern>`), `bugs.js` (`#/bugs`, `#/bugs/new`, `#/bugs/<id>`, `#/bugs/<id>/edit`, `DSA.bugs`); styles `screens/{today,session,plan,progress,log,atlas,bugs}.css` (prefixes `.pv-` for the shared session rows, `.today-`, `.ss-`, `.pp-` `.pc-` `.pa-`, `.pg-` `.ch-` `.rp-`, `.lg-`, `.at-`, `.bg-`). Tests: `node tests/unit/plan.test.mjs` (no dependencies; the real outline, problems and extras); after a build, `node tests/e2e/plan-flow.mjs`, `plan-a11y.mjs` and `plan-keyboard.mjs` (Playwright with a fake clock; `COURSE_HTML=<file>` picks the build, default `.work/app-plan/course.html`, else the root file; `tests/e2e/plan-seed.mjs` makes a realistic 14-week state).

### 15.1 Session ids and the layout

| Id | Session |
|---|---|
| `m05-l4`, `m05-p2`, `m01-diag`, `m09-cp`, `m28-oa` | the 175 module sessions (outline order) |
| `pl-<mid>` | a placement check for M1–M9 (also accepted: `placement-<mid>`, `<mid>-placement`, `<mid>-pl`, `<mid>-place`; the session screen redirects to `pl-<mid>`). It sits in the queue before its module when `placement[mid].planned` |
| `wk-<n>`, `rp-<n>` | the weekly session and the retry-and-repair session of week n: the first two slots of the weekly day |
| `iv-<n>-<k>` | the k-th interview session of week n (interview mode) |
| `mx-<n>-<k>` | the k-th fresh-problems session of a maintenance week |
| `cu-<yyyymmdd>` | the 15-minute catch-up review started from the Welcome-back card |

- Week 1 is the Monday–Sunday week of `profile.startDate`; days before the start date have no slots (a first week that starts after its weekly day has no weekly session). Sessions per weekday come from `outline.paces` (named paces move Saturday's count to `settings.weeklyDay`) or `settings.custom` (0 is a rest day); a quiet week uses the Light pace. The weekly day always holds `wk-<n>` and `rp-<n>`; extra sessions on it are module slots.
- Done sessions keep their dates (`sessions[id].date`, else `finishedAt`; tested-out lessons the placement date). Unfinished queue items fill the module slots from today; sessions finished today use up today's slots first. Past fixed sessions that were not done are `missed` (or `rest`).
- Weekly type: a mixed set while fewer than half of the module sessions (88) are done before that week's weekly day (done or projected), then `outline.weeklyRotation` (mock, OA, mock, mixed). Except at the Intensive pace, future mixed sets of the second half become OA simulations, then mocks, until it holds 6 mocks and 4 OA simulations (`f.toppedUp`); whatever does not fit is the `shortfall`, scheduled as the weekly sessions of the first maintenance weeks (`f.carry`). A weekly session keeps the type it started with (`sessions[id].type`); past weeks never change.
- Interview mode: the `settings.interviewWeeks` calendar weeks ending with the week of `settings.interviewDate` (the dates Settings shows). Every second module slot of those weeks becomes `iv-<n>-<k>`, rotating mock, OA simulation, mixed set, revision across the whole period. In maintenance weeks the fresh-problem slots become interview sessions and the weekly session alternates mock and OA.
- Maintenance mode: the weeks after the week of the last module session hold `settings.maintenancePerWeek` sessions: `rp-<n>` always, `wk-<n>` from 2 (a mixed set, then a mock, alternating; carried mocks and OAs first), `mx-<n>-<k>` from 3 (Wednesday, Monday, Friday, Sunday, Tuesday, Thursday, preferring days that have slots at the pace). `plan.mode` is `"maintenance"` once all 175 are done. Twelve maintenance weeks are projected.
- A custom pace without module slots never finishes: `plan.stalled` is true and `finish` is null.
- Minutes: lesson, practice, diagnostic 60; checkpoint 70; final OA 90; placement 20; mixed set 70; mock 70; OA 90 (HackerRank style) or 70 (CodeSignal style), alternating; revision 45; fresh problems 45; retry and repair takes the rest of two hours (30–60).

### 15.2 `DSA.plan`

| Member | Description |
|---|---|
| `build({ date, noCache, horizon })` | the plan for the current state, cached until the next store change: `{ today, start, week1, todayWeek, total, mid, done, settings, pace, mode: "course" \| "maintenance" \| "before-start", queue, items, byId, frames, byWeek, finish, finishWeek, weeks, weeksExact, shortfall: { mock, oa }, second: { weeks, mock, oa, mixed }, stalled, interview: { date, weeks, active }, shape: { days, perWeek, moduleSlots } }` |
| `projected({ from, to })` | `[{ id, type, kind, sub, title, date, minutes, done, status, week, description }]` for every dated item (Settings' `.ics` export keeps those from today that are not done) |
| `next()`, `today()` | the next unfinished queue item (a module session or a placement check); `{ date, day, week, frame, items, open, next, module, phase, mode, interview, quiet, maintenance }` (`items`: today's sessions, done ones on the day they were finished; `open`: this week's earlier fixed sessions still open) |
| `week(n)`, `weekOf(date)` | `{ n, start, end, quiet, interview, maintenance, weeklyType, second, toppedUp, carry, items, days: [{ date, key, items }] }`; the week number of a date |
| `missedDays()`, `dayStatus(date)` | the run of planned days with no activity before today, back to the last active or rest day; `"today" \| "planned" \| "free" \| "done" \| "partial" \| "missed" \| "rest" \| "none"` |
| `session(id)` | the plan item for any id above, also outside the projected horizon: `{ id, type, kind, sub, title, minutes, date, week, done, status, module, phase, outline, rec, passed }`, or null |
| `choose(id)` | the problems of a weekly, interview or maintenance session: `{ type, problems, warmup, format, minutes, note, frozen }` (frozen into `sessions[id]` when the session starts) |
| `repair(date, minutes, seed)` | `{ due, fit, backlog, capacity, doneToday, variant: { problem, pattern } \| null, drill, defect, missedPatterns }`: due code retries Tier 1–2 first, oldest first, about 13.5 minutes each |
| `reviewBlock(date, budget = 10)` | `{ cards, cardsLeft, cardsDue, idea, ideaLeft, ideaDue, minutes }`: cards first (30 s each), up to two idea retries kept (3 min each) |
| `milestones()`, `moduleProgress()`, `phaseComplete(phase)` | checkpoints and the final assessment with their items and `passed`; `[{ id, num, title, phase, total, done, sessions }]`; whether every checkpoint of a phase passed |
| `preview(settingsOver)` | a plan for other settings, not cached (the pace switcher's dates) |
| `startSession(id)`, `logMinutes(id, m)`, `setStep(id, key, on)` | status `"partial"` and `startedAt` (restarted on a new day), plus the frozen `type`, `problems`, `warmup` and `format` for weekly, interview and maintenance sessions and the problem of a placement; focused minutes to `sessions[id].minutes` and `daily[today].minutes`; a checklist tick |
| `finishSession(id, { minutes, passed, extra })` | status `"done"`, `minutes` (today's log gets the difference from what the focus timer logged), `finishedAt`, `date`, `passed`; returns `{ item, next, moduleDone, phaseDone }` |
| `markRest(dates)`, `acknowledge()` | the Welcome-back answers: `daily[d].rest` plus `"rest"` on the fixed sessions of those days; `daily[today].back` |
| `parseId`, `kindOf`, `index(C)`, `settingsOf`, `paceDays`, `shape`, `recDate`, `coveredPatterns()`, `activeDays()` | helpers; `ROTATION`, `IV_ROTATION`, `NEED`, `TYPE_LABEL`, `OA_FORMATS`, `MOCK_FORMAT`, `INDEPENDENT` |
| `pure.*` | `build(data, C, today, opts)`, `next`, `today`, `week`, `weekOf`, `itemsOn`, `plannedOn`, `dayStatus`, `missedDays`, `projected`, `milestones`, `phaseComplete`, `moduleProgress`, `sessionInfo`, `chooseMixed(data, C, seed)`, `chooseMock`, `chooseOA(data, C, seed, { format })`, `chooseFresh`, `choosePlacement(data, C, mid)`, `choose(data, C, plan, id)`, `repair(data, C, date, minutes, seed)`, `reviewBlock(data, date, budget)`, `coveredPatterns(data, C)`, `seenProblems(data)`, `activeDays(data)`, `isCovered(C, covered, problem)`, `problemOf(C, pid)` |

Problem choice (seeded by the session id, so the same week gives the same set): candidates are core problems whose lesson-taught patterns are all covered (a lesson done, tested out or its session done), never checkpoint or final-OA problems (`outline` checkpoints and assessments, `COURSE.assessments.finalOA`) and never `COURSE.assessments.heldBack` (until assessments.js exists, originals whose `use` says "checkpoint", "final OA" or "OA pool"). Mixed sets: unseen first, a bonus for problems no lesson or practice session uses, new families and difficulties preferred, 45–60 estimated minutes, 2–3 problems; then unseen extras; early in the course, problems of finished modules (with a note). Mocks: one unseen medium of a method, design or driver kind (or `COURSE.interview.formats[0].pick`) and an easy warm-up. OA simulations: one problem per difficulty of the format, from the held-back pool, then judge-style (`harness.kind === "stdin"`), then any unseen covered problem. Maintenance: two unseen extras from the weakest patterns. Placement: an unseen, not-hard problem of the module that no session uses.

### 15.3 `DSA.metrics`

| Member | Returns |
|---|---|
| `retention()` | `{ idea, code, byOffset, all }`; `idea`/`code` are `{ pass, fail, total, rate }` for idea retries at +14 days or more and code retries at +30 (offsets from `retry.offset`, else attempt date to due date) |
| `timeToSolve()` | `{ points: [{ date, minutes, problem, hint, outcome }], rolling, median (last 5), previous (5 before), change, trend: "down" \| "up" \| "flat" }` over solved independent attempts on mediums |
| `hintDependence(weeks = 12)` | `{ rows: [{ week, attempts, hinted, read, share, mean }], attempts, share }` |
| `pareto()` | `{ total, rows: [{ id, label, hint, count, share, cumulative }] }` from attempt defects and bug lessons |
| `mocks()`, `oas()` | `{ dims: [{ id, label, series }], mocks, legacy, all, count }` (legacy: the 90-day guide's own rubric); `{ list: [{ id, date, format, minutes, passed, total, score, problems }], count }` |
| `minutes(weeks)`, `heatmap(weeks)` | `{ total, today, week, byWeek }`; 12 columns of 7 days `{ date, minutes, level 0–4, future, today, active }` (levels: none, under 30, 30, 60, 90+ minutes; activity without minutes is level 1) |
| `patternStatus()`, `patternsMastered()`, `problemsByPattern(C)` | `[{ id, name, tier, family, status: "new" \| "learned" \| "practised" \| "retained" \| "mastered", learned, practised, retained, masteredProblems, unseenClean, problems, attempts, lessons }]`. Mastered: three problems of the pattern mastered (`DSA.sched` status) and a first attempt on an unseen one (`seenBefore` not true) solved clean, without hints, within its estimated minutes |
| `weakest({ limit })` | `[{ pattern, name, tier, score, n, attempts, fails, hinted, retryFail, topDefect }]`: (failed or read + ½ hinted + failed retries) per attempt or retry |
| `mastery()` | `{ quiz: { quizzes, accuracy }, cards: { total, reviewed, reps, lapses, recall, boxes } }` |
| `readiness()` | `{ value 0–100, parts: [{ id, label, weight, value 0–1, points, detail, empty }], weights }`: 30% Tier 1–2 patterns mastered, 25% code retries passed at +30, 20% of the last 5 medium attempts solved within 30 minutes without hints (missing attempts count as not solved), 15% mean mock score ÷ 4 (last 3), 10% mean OA score (last 2) |
| `streak()` | `{ days, best, missedYesterday, atRisk, activeToday }`: one missed planned day is forgiven, two in a row end the streak; rest days are neutral |
| `record()` | the P4 record: `{ mocks, oas, retention, contests, readiness, checks: [{ id, label, ok, detail }] }` (6 mocks, 4 OA simulations, a working solution within 45 minutes in 3 consecutive mocks) |
| `pure.*` | the same over `(data, C, today)` |

### 15.4 State written

- `sessions[id]`: `status` (`"partial"` when started, `"done"`, `"rest"`), `minutes`, `startedAt`, `finishedAt` (ISO), `date` (local day finished), `steps` (`{ key: true }`; self-checks as `"<key>:pass"` or `"<key>:fail"`), `type`, `problems`, `warmup`, `format` (frozen at the start), `passed` (checkpoints, the final OA, placement), `drill: { right, total }` (the inline drill).
- `daily[date]`: `minutes`, `note` (the end-of-day note on Today, 280 characters), `rest: true`, `back: true` (the Welcome-back card was answered that day).
- `placement[mid]`: `{ planned, passed, at: "YYYY-MM-DD", parts: { trace, template, problem } }`; a pass sets `lessons[lid].testedOut` (and `doneAt`) for every lesson of the module.
- `mocks[]` from the fallback rubric (`{ id, date, format, problems, scores, workingAt, session }`) and `oas[]` from the fallback score (`{ id, date, format, problems: [{ pid, passed, total, pattern?, self? }], minutes, session }`); `session` links a record to its session.
- `notes[sessionId]`: checkpoint write-ups and the readiness review. `attempts[i].defect`: the weekly debrief and the log's edit dialog; deleting an attempt removes its pending retries and recomputes `problems[pid].status`. `contests[]`: `{ date, site, name, rank, rating }`.
- `bugLessons[]`: `{ id, title, problem, problemText, line, input, expected, observed, first, cause, fix, test, defect, steps: [{ state, question, answer, wrong? }], card, createdAt }`. Its review card is a user card (`DSA.sched.makeCard`, `source` = the problem id); the built-in LeetCode 34 lesson (`DSA.bugs.builtin`, id `lc34-midpoint`, not stored) finds its card by `source: "P0034"` and its front.
- Drafts: `session:<id>:<part>` for the blank editors of templates and placement checks.

### 15.5 Links to other screens

Lessons `#/learn/<mid>/<lid>` with `#trace` and `#completion`; problems `#/problem/<pid>/<mode>/<sessionId>` in `guided` (Phases 0–2) or `warmup` (Phase 3+), `practice`, `weekly`, `checkpoint`, `mock` and `oa`; idea retries `#/problem/<pid>/idea/<sessionId>` in review blocks and `#/problem/<pid>/idea/<retryId>` elsewhere; code retries `#/problem/<pid>/code/<sessionId>`; `#/review`; `#/drill/weekly-<n>` when registered (otherwise 8 cards from `COURSE.drills.patternCards` run inline; the drill's own record `quizzes["drill:weekly-<n>"]` also ticks the step); `#/mock/<sessionId>` and `#/oa/<sessionId>` when registered (otherwise the chosen problems in `mock` and `oa` mode, with a rubric form or an OA score); `#/quiz/<mid>`, `#/practice/trace/<id>`, `#/practice/defect/<id>`, `#/reference/<mid>`, `#/problems?pattern=<id>&status=new`, `#/settings?section=…`.

For the Interview screens: `DSA.plan.choose("wk-21")` gives the problems the plan shows for that week (frozen once started); save `mocks[]` and `oas[]` with `session` set, and call `DSA.plan.finishSession(id, { minutes })` to move the plan on.

### 15.6 View helpers

- `DSA.planView`: `kindLabel(item)`, `kindIcon(item)`, `statusBadge(item)`, `sessionRow(item, { date, testid })`, `href(id)`, `routineFor(date, plan)`, `KIND`, `SUB`, `STATUS_TEXT`.
- `DSA.charts`: `line({ id, title, label, xLabels, series: [{ name, values, noMarks }], yMin, yMax, ticks, fmt, table })` and `bars({ id, title, label, bars: [{ label, value, text, axis, short, muted }], max, fmt, horizontal, cumulative, table })` return a `<figure>` with an SVG (`role="img"`, the summary as its label; series differ by dash and marker shape as well as colour) and a data-table toggle; call `wire(root, signal)` once per screen; `fmtPct`.
- `DSA.bugs`: `builtin`, `all()`, `get(id)`.

### 15.7 Changes to core files

- `shell.js`, the router: a second `#` names a part of the page (`#/learn/m05/m05-l4#trace`): `parse` returns it as `anchor` and leaves it out of `args`; after the render the element with that id is scrolled to and focused. `main[data-rendered]` keeps the full hash.
- `store.js`, merge: two versions of a `daily` record keep the other fields of both (`rest`, `back`) instead of only `minutes` and `note`.

### 15.8 Testing hooks

Today: `today-page`, `today-sessions`, `today-session` (`data-id`, `data-status`), `start-session`, `start-next`, `open-session`, `welcome-back`, `wb-continue`, `wb-rest`, `wb-catchup`, `due-cards`, `due-idea`, `due-code`, `backlog-count`, `streak`, `minutes-today`, `day-note`, `routine`, `maintenance-plan`. Session: `session-page` (`data-kind`, `data-sub`), `session-bar`, `session-clock`, `start-session`, `finish-session`, `finish-minutes`, `session-steps`, `session-step` (`data-step`, `data-done`), `session-problem` (`data-pid`, `data-mode`), `session-problem-link`, `review-cards`, `review-idea`, `review-leftovers`, `lesson-link-lesson`, `lesson-link-trace`, `lesson-link-completion`, `drill-link`, `inline-drill`, `drill-check`, `drill-score`, `set-debrief`, `debrief-defect`, `revealed-pattern`, `mock-link`, `mock-rubric`, `mock-save`, `mock-saved`, `oa-link`, `oa-save`, `repair-fit`, `repair-retry`, `repair-backlog`, `session-editor`, `session-editor-input`, `session-writeup`, `self-<key>-pass`, `self-<key>-fail`, `placement-widget`. Plan: `plan-page`, `plan-finish`, `quiet-toggle`, `plan-calendar`, `plan-calendar-grid`, `cal-prev`, `cal-next`, `cal-day` (`data-date`, `data-status`), `cal-details`, `plan-agenda`, `agenda-more`, `plan-milestones`, `mock-count`, `plan-phases`, `plan-weeks`, `plan-item` (`data-id`, `data-status`). Progress: `progress-page`, `progress-headline`, `ret-idea`, `ret-code`, `patterns-mastered`, `tts-median`, `chart` (`data-chart`), `table-toggle`, `readiness`, `module-progress`, `heatmap`, `weakest`, `open-report`, `report-page`, `report-print`, `report-download`. Log: `log-page`, `due-list`, `log-filters`, `log-search`, `log-count`, `log-edit`, `log-delete`, `backlog`, `retry-calendar`, `contest-form`, `contest-add`. Atlas: `atlas-page`, `atlas-tile` (`data-pattern`, `data-status`), `atlas-filter-<status|tier>-<value>`, `atlas-pattern`, `atlas-bugs`. Bugs: `bugs-page`, `bug-new`, `bug-item`, `bug-builder`, `bug-form`, `bf-title`, `bf-line`, `bf-first`, `bf-fix`, `bf-add-step`, `bf-save`, `bug-lesson`, `bug-steps`, `bug-step`, `bug-prediction`, `bug-reveal`, `bug-match-yes`, `bug-match-no`, `bug-next`, `bug-summary`, `bug-add-card`, `bug-in-deck`, `bug-replay`, `bug-edit`, `bug-delete`.

## 16. Interview screens and Projects

Files: `screens/interview-kit.js` (`DSA.interview`, shared), `screens/interview.js` (`#/interview`), `mock.js` (`#/mocks`, `#/mock/…`), `oa.js` (`#/oa`, `#/oa/…`), `companies.js` (`#/companies`), `projects.js` (`#/projects…`, `DSA.projects`), `codebase.js` (`#/codebase`); styles `screens/{interview,mock,oa,projects,codebase}.css` (prefixes `.iv-` shared, `.iq-` questions, `.co-` companies, `.mk-`, `.oa-`, `.pj-` and `.hb-`, `.cb-`). Tests, after a build: `node tests/e2e/interview-flow.mjs`, `interview-a11y.mjs` and `interview-keyboard.mjs` (Playwright with a fake clock; `tests/e2e/interview-fixture.mjs` writes `.work/interview/sample.html` and `empty.html` from the built page with small sample banks, never touching `src/content/`; the flow test runs the downloaded harnesses with JDK 21, `JAVA21=<path>` to choose one; `COURSE_HTML=<file>` tests another build).

Every screen renders with empty banks. Built-in fallbacks from the brief (A10) cover the mock formats (the six formats), the OA formats (CodeSignal and HackerRank styles), the rubric with written anchors, the OA rules, the integrity statement and the protocol card; the question bank, STAR prompts, company table, project briefs and the codebase show what is missing instead.

### 16.1 Routes

| Route | What it shows |
|---|---|
| `#/interview` (`?q=&module=&cat=&diff=&freq=`) | the question bank: search (question and answer text), a module select, chips for category, difficulty (1–3, shown as Easy, Medium, Hard) and how often it is asked, with counts; the filters live in the query string; Practise aloud opens the first filtered question; Answers only toggles revision mode, which shows the answer under each question |
| `#/interview/<id>` (same query) | practise aloud: the question, a 2-minute timer, then the model answer, why it works and the two follow-ups behind reveals, a self-rating (Nailed it, Partly, Missed it) and Make a review card; Previous and Next within the filter; the related lesson (`question.lesson`, else its module); in revision mode only the answers |
| `#/interview?view=star` | the STAR prompts grouped by project, their hints, a 2-minute timer and a saved story per prompt |
| `#/mocks` | the formats (each with Practise this format), the plan's mocks, history, rubric trends (`DSA.charts.line`), the P4 checks and the rubric |
| `#/mock/<id>` (`?format=<formatId>`) | `wk-<n>`, `iv-<n>-<k>`, `m28-cp` or `adhoc-<ms>` (`adhoc-0` makes a fresh id): setup (format, integrity, the timeline) → warm-up (an easy problem, ends by itself) → round (clock, protocol card, problem pages in mock mode, Mark a working solution, End the round, Discard) → scoring (rubric, time to a working solution, notes, one repair action, session minutes for plan sessions) → summary (scores with the change since the last mock, Edit the scores) |
| `#/mock/<id>/pack` (`?format=`) | the interviewer sheet (format and timeline, how to run it, the warm-up, each problem with its contract or statement, examples, constraints, answers to clarifying questions, the hints in order and the follow-ups, then the rubric with anchors, tick boxes and space for notes); hidden on screen until Show it on screen, printed with Print the pack, or downloaded as standalone HTML |
| `#/oa` | the OA formats (each with Start in this format), the plan's OA simulations, history, the score chart and the rules |
| `#/oa/<id>` (`?format=` for ad-hoc ones) | `wk-<n>`, `iv-<n>-<k>`, `m28-oa` or `adhoc-<ms>` (`adhoc-0`): setup (format, rules, honour checklist, integrity) → live (fixed clock, task tabs, each task with its statement, editor, harness and RESULT form, Submit now) → results |
| `#/companies` (`?region=<region>`) | the dated table with a region filter |
| `#/projects`, `#/projects/<id>` | the project cards (P3 and P4 cards also when the bank lacks them) and a project page |
| `#/projects/handbook`, `#/projects/<id>/handbook` | the pattern handbook (P3): Print and Download Markdown |
| `#/codebase` (`?file=<path>`) | the M28 codebase round |

A plan id whose session holds another type shows a short page that links to the right screen (`#/mock/wk-20` for an OA week links to `#/oa/wk-20`). One mock and one OA simulation run at a time; another one's page offers to go to it, or to discard (mock) or submit (OA) it. While a mock or an OA simulation runs, every other screen shows a banner with a button back to it; an OA whose time runs out while another screen is open is submitted there (a watchdog checks every 5 seconds and on every route) and a banner links to the results.

The OA task view is the problem's own content in OA mode inside the OA screen (statement or contract, examples from the visible tests, constraints and the answers to clarifying questions; no hints, solution, target complexity or pattern labels; an editor with paste blocked; the harness built with `{ oa: true }`, or the judge package for standard-input problems; the RESULT form), because the simulation needs one clock and a task switcher for all its tasks. Each task's page `#/problem/<pid>` is linked from the results for the solution and the debrief.

### 16.2 `DSA.interview` (screens/interview-kit.js)

| Member | Description |
|---|---|
| `formats()`, `format(id)`, `kindOf(format)`, `formatsFromBank()`, `KIND_LABEL` | the mock formats, normalised: `{ id, title, kind, minutes, warmup (default 5), structure, steps: [{ minutes, label, html }], pick: { count, difficulty, kinds, sites, followup } }`; kind is `round`, `pair`, `defend`, `paper` or `codebase` (the format's `kind`, else from its id or title) |
| `rubric()` | `{ dims: [{ id, label, anchors: [{ n: 1–4, text }] }], time, fromBank }` (a leading "1 · " is stripped from the anchors); `mean(scores)`, `REPAIRS` (one repair suggestion per dimension) |
| `oaFormats()`, `oaFormat(id)`, `oaRules()`, `HONOUR` | the OA formats `{ id, title, minutes, tasks, difficulty, partialCredit, stdin, html }`, the rules, the honour checklist (`tabs`, `ai`, `plain`, `time`) |
| `integrityHTML()`, `integrity()`, `PROTOCOL`, `protocolHTML()` | the integrity statement (bank or built-in) and its callout; the seven protocol steps (clarify, examples, brute force, improve, code, test aloud, complexity) and the bank's protocol text |
| `companies()`, `star()`, `questions()`, `question(id)`, `CATEGORIES`, `categoryLabel`, `LEVELS`, `levelOf(q)`, `FREQ`, `freqOf(q)` | the other banks, filtered to usable entries |
| `problem(pid)`, `plabel(pid)`, `ready(p)`, `expectedTotal(p)`, `suiteKinds(p)`, `examples(p, max)`, `problemSheet(p, { level, clarify, hints, followups })` | problem helpers; the sheet is what the mock pack, the paper round and the OA tasks show |
| `pick(seed, { count, difficulty, kinds, sites, stdin, exclude, session })` | a seeded choice of ready core problems, never reserved for checkpoints or the final OA nor held back: unseen with covered patterns and the preferred sites or judge style first, then unseen and covered, then unseen, then any; the result's `tier` (0–3) says how far it had to relax |
| `mockChoice(id, format)`, `oaChoice(id, format)` | below (16.3) |
| `whyPrompts(code, problem)` | `{ lines: [{ line, code, q }], whatIf }`: at most eight "why this line?" prompts spread over the code (loops, conditions, midpoints, data structures, long, sorting, returns) and "what if" prompts from the problem's follow-ups and variations |
| `live()`, `setLive(kind, rec)`, `updateLive(kind, fn, opts)`, `refreshBanners()` | the running mock or OA in `state.ivLive` (16.5) |
| `isAdhoc(id)`, `newAdhoc()`, `validMockId(id)`, `validOAId(id)`, `isPlanId(id)`, `planInfo(id)`, `planType(id)`, `sessionLink(id)`, `titleOf(id, what)` | id helpers |
| `rich(s)`, `plain(s)`, `diffBadge(d)`, `subnav(current)`, `clock(ms)`, `patternHTML(p, pattern)`, `patternParts(p, pattern)`, `hm(ms)`, `timerHTML`, `bindTimers`, `scheduleHTML(type, testid)`, `rubricHTML(R)` | view helpers (authored text that may be HTML or plain text; the interview sub-navigation; the pass pattern as icon cells with text) |
| `oa.submit(reason)`, `oa.ensureWatch()` | submits the running OA simulation (`"submit"` or `"time"`) and returns its record; starts the time-out watchdog |

`DSA.projects`: `handbookData()` → one entry per Tier 1–2 pattern `{ pattern, lesson, cues, invariant, idea, template, tplFile, insights: [{ pid, card }], solved: [{ pid, st }], bug: { id, label, count, example }, own }`, and `handbookMarkdown(list)`.

### 16.3 Problem choice

- **Mocks.** Plan sessions take `DSA.plan.choose(id)` (frozen into `sessions[id]` by `DSA.plan.startSession` when the mock starts) and are topped up with `pick` when the format's `pick.count` asks for more; ad-hoc mocks use `pick(id, format.pick)`. The warm-up is the plan's warm-up or an unseen easy problem. Defend formats use one of the learner's solved problems (`problems[pid].status` solved or mastered), preferring one whose IndexedDB draft differs from the stub (a seeded pick, changeable before the start); without a draft the reference solution is shown and labelled. Codebase formats use no problem.
- **OA simulations.** `m28-oa` takes `COURSE.assessments.finalOA` (`problems`, `format`, `minutes`), else the outline's assessment problems; plan sessions take `DSA.plan.choose(id)` (judge-style problems first for the HackerRank style, the held-back pool first); ad-hoc ones take `DSA.plan.pure.chooseOA`. Missing difficulty slots are filled with `pick` (with a note when the tasks use patterns not covered yet), so an ad-hoc OA has tasks early in the course too. Task titles stay hidden until the clock starts. A task without a runnable page is self-checked (Solved or Not solved, worth one test).

### 16.4 The plan

Starting a mock or an OA simulation of a plan session calls `DSA.plan.startSession(id)` and writes the format and the problems used to `sessions[id]`. Saving a mock of `wk-<n>` or `iv-<n>-<k>` ticks the step `mock` and calls `DSA.plan.finishSession(id, { minutes })` with the minutes from the scoring form (suggested: what the session had logged plus the mock's time); submitting an OA simulation ticks `oa` and finishes the session with the logged minutes plus the time used. `m28-cp` and `m28-oa` only tick their step: their session pages hold the readiness review and the pass decision. An ad-hoc mock adds its minutes to `daily[today].minutes`.

### 16.5 State written

- `mocks[]`: `{ id, date, format, problems, warmup, scores: { [dimension id]: 1–4 }, workingAt (minutes, or null for no working solution), notes, repair, session, minutes (the round's length), startedAt, endedAt }`; `session` is the plan or ad-hoc id. Edit the scores changes `scores`, `workingAt`, `notes` and `repair` in place.
- `oas[]`: `{ id, date, format, problems: [{ pid, passed, total, pattern | null, self? }], minutes (used), limit, session, startedAt, endedAt, reason: "time" | "submit", spent: { [pid]: seconds } }`. A task's credit is its latest verified RESULT line (`HarnessCore.verifyResult` against its suite); a task without one scores 0 of its suite; the score is passed over total tests (as `DSA.metrics.oas`).
- `attempts[]`: one per task that was opened, recorded with `DSA.sched.pure.recordAttempt` in the submit's store update: `mode: "oa"`, `sessionId`, `hint: 0`, `outcome: "clean"` (a full verified pass, or a self-checked task marked solved) or `"failed"`, `minutes` (time with the task's tab open), `timed: true`, `seenBefore`, and `result` (`{ passed, total, pattern, source: "local" }` for a verified line, else `{ source: "self" }`), so retries follow §13.2. The results page sets `defect` on the attempts without full credit.
- `ivLive` (removed when nothing runs): `mock` = `{ id, format, kind, problems, warmup, defend, startedAt, roundAt, warmupMin, minutes, workingAt, endedAt, ticks: { [protocol step]: true } }`; `oa` = `{ id, format, problems, minutes, startedAt, endsAt, checks, results: { [pid]: { passed, total, pattern, full, at } }, self: { [pid]: boolean }, spent: { [pid]: ms }, active, activeSince, seen: { [pid]: boolean } }` (times in ms; the clock is `endsAt − Date.now()`, so it survives reloads). Import merges keep this device's `ivLive`.
- `widgetLog["iq/<questionId>"] = { right, wrong, last, given: "yes" | "partly" | "no", ok }`; review cards through `DSA.learn.makeCardOnce` (front: the question; back: the model answer in plain text, at most 600 characters; source: the question's lesson, else its module).
- `projects[id]`: `done` with `"acc:<acceptanceId>"` and `"ms:<milestoneId>"` keys, `notes` (in `#/notes`), `star: { [promptId]: story }` (under the prompt's project, else `general`), `at`.
- `codebase`: `{ plans: { [taskId]: { text, at } }, asked: { [replyId]: ISO time }, judged: { [replyId]: { verdict: "correct" | "wrong" | "unsure", why, ok, at } }, done: { [taskId]: true } }`; a plan needs 40 characters and a verdict a reason of 12. Import merges keep this device's `codebase`.
- Drafts: `oa:<sessionId>:<pid>` (`{ code, at }`) for each OA task's code.

Bank fields read beyond DATA.md, all optional: `interview.formats[].kind` and `steps`, `pick.sites` (preferred sites, for example `["original"]` for the pair round) and `pick.followup`; `interview.companies` as an object or a plain array of rows, `rows[].sources[].date`; `questions[].lesson`; `questions[].difficulty` as 1–3 or Easy, Medium, Hard; `projects[].generated` (`"handbook"` or `"record"`; ids `p3` and `p4` work too).

### 16.6 Testing hooks

Questions: `question-bank`, `iq-search`, `iq-module`, `iq-<cat|diff|freq>-<value>`, `iq-clear`, `iq-count`, `iq-list`, `iq-more`, `iq-practise`, `iq-revision`, `question-page` (`data-question`), `iq-lesson`, `iq-prev`, `iq-next`, `iq-practise-mode`, `iq-timer`, `iq-timer-start`, `iq-answer`, `iq-why`, `iq-followup-<i>`, `iq-rate-<yes|partly|no>`, `iq-card`, `iq-card-made`, `iq-revision-view`, `star-page`, `star-<id>`, `star-story-<id>`, `star-timer-<id>`. Mocks: `mocks-page`, `mk-new`, `mk-format-card`, `mk-schedule`, `mk-live-link`, `mock-page` (`data-stage`: setup, warmup, round, score, summary, other), `mk-format-<id>`, `mk-start`, `mk-pack-link`, `mk-defend-select`, `mk-bar`, `mk-clock`, `mk-round`, `mk-working`, `mk-working-at`, `mk-end`, `mk-discard`, `mk-warmup`, `mk-warmup-link`, `mk-problem` (`data-pid`), `mk-problem-link`, `mk-attempt`, `mk-protocol`, `mk-followup`, `mk-defend`, `mk-why`, `mk-paper`, `mk-print-problem`, `mk-pair`, `mk-codebase`, `mk-codebase-link`, `mk-rubric`, `mk-score-<dimension>-<1–4>`, `mk-working-min`, `mk-notes`, `mk-repair`, `mk-session-min`, `mk-save`, `mk-summary`, `mk-sum-<dimension>`, `mk-sum-repair`, `mk-edit`, `mk-other-link`, `mk-discard-other`, `mock-pack`, `mock-pack-sheet`, `pack-print`, `pack-download`, `pack-show`. OA: `oa-index`, `oa-new`, `oa-format-card`, `oa-schedule`, `oa-live-link`, `oa-page` (`data-stage`: setup, live, results, other), `oa-format`, `oa-format-<id>`, `oa-task-count`, `oa-check-<honour id>`, `oa-start`, `oa-bar`, `oa-clock`, `oa-summary`, `oa-submit`, `oa-task-<i>`, `oa-editor-<i>`, `oa-editor-slot-<i>`, `oa-download-<i>`, `oa-result-input-<i>`, `oa-result-check-<i>`, `oa-result-status-<i>`, `oa-self-<i>-<1|0>`, `oa-results`, `oa-total`, `oa-compare`, `oa-task-table`, `oa-row-<i>`, `oa-row-score-<i>`, `oa-defect-<i>`, `oa-other-link`, `oa-submit-other`. Companies: `companies-page`, `companies-dated`, `companies-count`, `co-region-<slug or all>`. Projects: `projects-page`, `project-card` (`data-project`), `project-page` (`data-project`), `project-milestones`, `acceptance-count`, `acc-<id>`, `readme-download`, `resume-copy-<i>`, `project-zip`, `project-notes`, `handbook-open`, `record-open`, `handbook-page`, `handbook-entry` (`data-pattern`), `handbook-print`, `handbook-markdown`. Codebase: `codebase-page`, `cb-file`, `cb-viewer`, `cb-zip`, `cb-task-<id>`, `cb-plan-<id>`, `cb-plan-save-<id>`, `cb-locked-<id>`, `ai-ask-<id>`, `ai-thread-<id>`, `ai-why-<id>`, `ai-check-<id>`, `ai-verdict-<id>` (`data-correct`, `data-ok`), `cb-log`, `cb-log-summary`, `cb-log-empty`, `cb-log-download`.

### 16.7 Changes to other files

- `tools/build.mjs`: the files listed in `COURSE.projects[].files` are added to `COURSE.files`, so a project's starter files can be zipped in the browser.
- `tests/e2e/plan-flow.mjs`: the interview-mode mock step checks the link to `#/mock/<id>` when the mock screen is registered, and the session page's fallback rubric otherwise.

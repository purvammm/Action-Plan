# App specification (contract between the parts of the app)

The app is one HTML file built by `node tools/build.mjs` from `src/template.html`, `src/styles/*.css` (concatenated in file-name order), `src/vendor/*.js` and `src/app/*.js` (concatenated in file-name order, plain scripts, no modules, no build step). Course data is embedded as JSON and parsed once into `App.C`. The prompt's **Part B build standard** is the requirements document; this file fixes the shared names so several people can build in parallel.

Hard rules:
- **No network requests at runtime.** No CDNs, fonts, analytics. The CSP allows only the inline script (by hash) and inline styles; `img-src data: blob:`. Never add inline event-handler attributes (`onclick="…"`): they are blocked by the CSP. Use `App.h(…, {onclick: fn})` or `addEventListener`.
- **Render only the current view.** No giant DOM. First paint under 1 s; interactions under 100 ms.
- **Accessibility:** WCAG 2.2 AA in both themes, everything keyboard-operable, visible focus, landmarks, correct ARIA for tabs/dialogs/accordions, labels on inputs, never colour alone, reduced motion honoured.
- **Responsive** at 320, 375, 390, 768, 1024, 1280, 1920 px with no page-level horizontal scroll (wide tables, code and diagrams scroll inside their own containers).
- **Learner content is untrusted:** notes, imported files and custom cards are rendered with `textContent` or `App.esc`, never as HTML. Course content (`App.C`) is trusted HTML produced at build time.
- British/Indian English in UI text ("Practise", "behaviour"). Plain, direct labels.

## Files and owners

| Files | Owner | Contents |
|---|---|---|
| `src/app/00-core.js`, `src/styles/00-tokens.css`, `src/template.html` | course lead | helpers `App.h`, `App.util`, data `App.C`, event bus, store base, router, widget registry, design tokens, diagram styles |
| `src/app/01-*.js` … `src/app/19-*.js`, `src/app/99-main.js`, `src/styles/10-*.css` … `src/styles/19-*.css`, `src/styles/90-print.css` | **shell-core** (infrastructure) | full store, plan engine, flashcard scheduler, progress API, layout (sidebar, top bar, bottom tabs, More sheet), router rendering, UI kit, code highlighter and terminal blocks, global search, themes, boot |
| `src/app/20-*.js` … `src/app/29-*.js`, `src/styles/20-*.css` … `src/styles/29-*.css` | **shell-screens** | Welcome, Today, Session, Plan (calendar and agenda), Progress, Notes, Settings, Versions & sources |
| `src/app/30-*.js` … `src/app/39-*.js`, `src/styles/30-*.css` … `src/styles/39-*.css` | **shell-learn** | Learn (modules, lessons, labs), quiz and try-it engine, YAML checks, flashcard review screen, weekly reviews, checkpoints, zip/download |
| `src/app/40-*.js` … `src/app/49-*.js`, `src/styles/40-*.css` … `src/styles/49-*.css` | **shell-pages** | Practice hub, Projects, Interview, Reference (cheat sheets, glossary, commands, extra pages), practice exams |
| `src/app/50-*.js` … `src/app/79-*.js`, `src/styles/50-*.css` … `src/styles/79-*.css`, `src/content/widgets/*.yaml`, `research/recordings/widgets/`, `tools/record/` | **widget authors** (one number range each, see below) | simulators |

Never edit a file you do not own. If you need something from another owner, use the API below; if it does not exist yet, write a small fallback guarded by `if (!App.x)`, and note it in your report.

## Data: `App.C` (built by `tools/build.mjs`)

```text
meta        {title, short, storageKey, schemaVersion, defaultName, factsDate, teachVersion, examVersion, sessions, totalMinutes, version, builtAt, release}
paces       {light|standard|intensive: {label, note, week: {mon..sun: n}}}
phases      [{id, n, title, modules[], focus, evidence}]
modules     [{id, n, title, phase, sessions, plan, written, intro(html), objectives[html], lessons[ids], labs[ids], quiz[qids], summary(html), cheatsheet(html), refs[{title,url}]}]
lessons     {id: {id, n, title, minutes, label, module, prereqs[], domains[], keywords[], simple, analogy, analogyLimit, how(html incl. diagrams and widget embeds),
                  example: {intro, tabs: [{label, run, status: recorded|illustrative|missing|stale, badge, env, recordedAt, files: [{path, lang, content}], steps: [{cmd, out, note, exit, lang, hidden}], after}], after},
                  tryIt: [{id, type, prompt, explain, options?, blanks?, answers?, model?, items?, starter?, checks?, selfCheck?, hint?}],
                  mistakes: [{mistake, fix}], production, deeper, interview: {answer, followUps: [{q, a}]}, recall, flashcards[card ids], quick[qids], refs[{title,url}], headings[{id,text}]}}
labs        {id: {id, title, minutes, module, folder, env, project, goal, done, peakMemory, setup, steps: [{title, body, expect}], verify, failures: [{symptom, cause, fix}], cleanup, reflection}}
questions   {qid: {id, type: single|multi|order|match|text, topic, module, quick?, q(html), options?: [{text, correct, why}], items?, pairs?, answers?, explain?}}
flashcards  {cardId: {id, q, a, lesson, module}}
sessions    [{id: s01…s80, n, kind: lesson|lab|review|checkpoint, module, refs[], minutes, title}]
reviews     {rev1..rev4: {id, title, module, minutes, quizFrom[], quizCount, drill}}
checkpoints {cp1..cp5: {id, title, module, phase, minutes, content: {mixed: {modules[], count, minutes}, practical: {...}, walkthrough: {...}, ...} | null}}
interview   {cats, questions: [{id, cat, q, must?, type, difficulty, freq, modules[], answer, why, followUps}], drills, designs, mocks, rubric, star, certs}
glossary    [{term, def, module, aliases[]}]       cheatsheets [{id, title, modules[], body}]
pages       {version-matrix|changes-2026|ingress-migration|flowcharts|gallery: {...}}
projects    [{id: P1..P4, ...}]                    exams [{id, title, ..., tasks[16]}]
drills      [{id, title, layer, module, symptom, ns, commands[], cause: {options}, fix, prevention, rec: {commands: {cmd: output}} | null}]
widgets     {name: data from src/content/widgets/name.yaml, 'rec:file': research/recordings/widgets/file.json}
versions    src/content/versions.yaml               files {"labs/…/path": "text"}   search [{t, id, title, text, route}]   domains {code: {exam, name, weight}}
```

## State (localStorage key `k8s-course:v1`, one JSON object)

`App.defaultState()` in `00-core.js` is the source of truth. Add new top-level keys only in `01-store.js` (shell-core) with a migration. Keys and owners of writes:

| Key | Shape | Written by |
|---|---|---|
| `profile` | `{name, startDate, pace, custom: {mon..sun}|null, restDays[], targetDate, onboarded}` | core |
| `settings` | `{theme: light|dark|system, textSize: s|m|l, reducedMotion: system|on|off, revision, timerMinutes}` | core |
| `sessions[sid]` | `{status: done|partial, minutes, startedAt, doneAt, steps: {stepKey: true}}` | core (Session) |
| `lessons[lid]` | `{done, doneAt, visitedAt, tested?}` | learn (via `App.progress.completeLesson`) |
| `tries[tid]` | `{answer, correct: true|false|null(self-checked), at}` | learn |
| `attempts[]` | `{id, kind: module|quick|mixed|retry|checkpoint|placement|exam, ref, at, ms, score, total, answers: {qid: 0|1}}` (keep the last 300) | learn |
| `qstats[qid]` | `{n, ok, last, lastOk, retry: dayKey|null}` | learn (via `App.progress.recordAnswer`) |
| `cards[cid]` | `{ease, interval, due, reps, lapses, last, added}` | core (`App.srs`) |
| `customCards[]` | `{id, q, a, source, created}` | core (`App.srs.addCustom`) |
| `labs[labId]` | `{steps: {i: true}, verified, notes}` | learn |
| `projects[P]` | `{checks: {key: true}, rubric: {criterion: 1-4}, fields: {...}}` | pages |
| `checkpoints[cp]` | `{practical: {key: true}, walkthrough: {...}, done, doneAt}` | learn |
| `exams[id]` | `{attempts: [{at, ms, scores: {taskId: points}}], current: {...}}` | pages |
| `drills[id]` | `{attempts: [{at, ms, commands, correct}]}` | widgets (`api.record`) |
| `interview` | `{seen: {qid: at}, self: {qid: 1-4}, mocks: [{format, at, ms, scores, notes}], stars: {id: text}}` | pages |
| `notes[lid]` | `{text, updated}` | learn (editor), core (Notes screen) |
| `log[dayKey]` | `{minutes, sessions: [sid], note}` | core |
| `placement[mid]` | `{score, total, at, passed}` | core (Welcome) |
| `widgets[name]` | widget preferences | widgets |
| `ui` | `{route, scroll: {route: y}, lastSeen, sidebar, welcomeBackFor}` | core |

## Shared services (implemented by the owner, called by everyone)

Core (`01`–`19`, shell-core; the screens in `20`–`29` use these):
- `App.store.update(fn, {what})`, `App.store.state`, `App.store.save()`; `App.store.exportJson()`, `App.store.importJson(text, mode: 'replace'|'merge')`, `App.store.undo()`, `App.store.reset()`.
- `App.progress.completeLesson(lid, {tested})` (adds the lesson's flashcards to the deck, emits `lesson-complete`, celebrates when a module or phase completes), `App.progress.uncompleteLesson(lid)`, `App.progress.recordAnswer(qid, correct)`, `App.progress.moduleStats(mid)` → `{lessonsDone, lessonsTotal, pct, accuracy}`, `App.progress.lessonDone(lid)`.
- `App.plan.capacity(dayKey)`, `.schedule()` → `[{session, date, status}]`, `.next()`, `.dueToday()`, `.finishDate()`, `.dayStatus(dayKey)` → `done|partial|missed|rest|today|future|before`, `.streak()` → `{current, best}`, `.completeSession(sid, minutes)`, `.logMinutes(n, sid)`.
- `App.srs.addLessonCards(lid)`, `.addCustom({q, a, source})`, `.due(dayKey?)` → card ids, `.review(cid, 'again'|'hard'|'good'|'easy')`, `.card(cid)` → `{q, a, …}`.
- `App.ui.toast(msg, {action: {label, fn}, kind})`, `App.ui.dialog({title, body(Node), actions: [{label, primary, fn}]})` → Promise, `App.ui.confirm(text)` → Promise<boolean>, `App.ui.tabs([{id, label, render()}], {label})` → Node, `App.ui.ring(pct, label)`, `App.ui.bar(pct, label)`, `App.ui.badge(text, kind)`, `App.ui.celebrate(text)`, `App.ui.setToc(headings|null)`, `App.ui.pageHeader({title, kicker, actions})`, `App.ui.timer({minutes, onDone})` → Node, `App.ui.empty(text)`.
- `App.code.highlight(code, lang)` → html, `App.code.enhance(root)` (copy buttons, highlighting for `.code` blocks), `App.code.terminal({cmd, out, note, prompt})` → Node (prompt, command and output visually separated; copy copies the command only).
- `App.prefersReducedMotion()`, `App.isRevision()`.
- Events: `change`, `lesson-complete`, `session-complete`, `route`, `theme`, `storage-error`.

Learn (`30`–`39`):
- `App.quiz.renderQuestion(q, {onAnswer})` → Node; `App.quiz.run({title, questionIds, kind, ref, onDone(result)})` → Node (full quiz with score, explanations, **Retry incorrect**, **Make a card** on wrong answers); `App.quiz.mixed(moduleIds, count, seed)` → qids; `App.quiz.retryQueue()` → qids due for retry.
- `App.tryit.render(task, lessonId)` → Node.
- `App.yamlcheck.run(yamlText, checks)` → `{ok, results: [{check, pass, actual}] , error}`.
- `App.download(name, text|Blob, type)`, `App.zip(files: {path: text})` → Blob.

Pages (`40`–`49`): routes only.

## Routes

| Route | Owner |
|---|---|
| `#/welcome`, `#/today`, `#/session/:id`, `#/plan`, `#/progress`, `#/notes`, `#/settings`, `#/settings/versions` | shell-screens |
| `#/learn`, `#/learn/:module`, `#/learn/:module/:item` (lesson or lab id), `#/quiz/:kind/:ref` (`module/m06`, `lesson/l6.2`, `mixed/rev2`, `retry/all`, `placement/m05`), `#/review/:id`, `#/checkpoint/:id`, `#/practice/cards` | learn |
| `#/practice`, `#/practice/labs`, `#/practice/drills`, `#/practice/drills/:id`, `#/practice/sim`, `#/practice/sim/:widget`, `#/projects`, `#/projects/:id`, `#/interview`, `#/interview/q/:id`, `#/interview/mock`, `#/interview/mock/:format`, `#/interview/star`, `#/interview/drills/:id`, `#/interview/design/:id`, `#/reference`, `#/reference/cheatsheets`, `#/reference/cheatsheets/:id`, `#/reference/glossary`, `#/reference/glossary/:term`, `#/reference/commands`, `#/reference/page/:id`, `#/exams`, `#/exams/:id` | pages |

Register with `App.route(pattern, (params, main) => Node, {title, tab: 'today'|'learn'|'practice'|'progress'|'more'})`. The handler returns a Node (or fills `main`). The router sets `document.title`, moves focus to the page heading, restores scroll, and highlights the tab/sidebar item.

## UI vocabulary (classes defined by shell-core in `src/styles/1x-*.css`)

`.page` (max reading width wrapper), `.page-wide`, `.page-header`, `.kicker`, `.card`, `.card-grid`, `.stack` (vertical gap), `.row` (flex row, wraps), `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm`, `.btn-danger`, `.icon-btn`, `.badge` (+ `.badge-ok|warn|bad|info|accent`), `.chip`, `.progress-bar`, `.ring`, `.callout` (+ `.callout-tip|watch|interview|prod|legacy|note`, produced by the Markdown renderer), `.tabs` / `[role=tablist]`, `.accordion` (styled `<details>`), `.table-wrap` (scrolling tables, sticky headers), `.code` (code block wrapper with `pre > code.lang-x`), `.terminal`, `.kbd`, `.toast`, `.dialog`, `.empty`, `.muted`, `.visually-hidden`, `.check-list` (checkbox list), `.field` (label + input), `.seg` (segmented control).

## Widgets

Register in your own file: `App.registerWidget(name, {title, description, mount(el, config, api) { …; return {destroy() {}} }})`. Lessons embed widgets with `{{widget:NAME}}` or `{{widget:NAME:PRESET}}` (rendered as `<div class="widget-embed" data-widget data-preset>`; shell-learn mounts them with `App.mountWidget(el, name, {preset})`). The Practice → Simulators page mounts each widget full-size.

Names, owners and presets (implement every preset listed):

| Name | Owner range | Presets |
|---|---|---|
| `scheduler` | 50–54 | `resources`, `taints`, `affinity`, `spread`, `preemption` |
| `rollout` | 50–54 | `default`, `surge25`, `zero-surge`, `never-ready`, `recreate` |
| `hpa` | 50–54 | `booking-spike`, `warmup`, `scale-down` |
| `manifest-validator` | 55–59 | `blank`, `booking-api` |
| `kubectl-builder` | 55–59 | `get-pods`, `jsonpath` |
| `rbac` | 55–59 | `ci-deployer`, `oncall`, `aggregation` |
| `packet-path` | 60–64 | `clusterip`, `nodeport-local`, `deny-policy`, `cilium` |
| `image-layers` | 60–64 | `naive`, `multistage`, `hardened` |
| `drill` | 60–64 | config `{id}`: one troubleshooting drill (from `App.C.drills`) |

Every widget: play, pause, step, reset and speed where it animates; works with the keyboard; honours `api.reducedMotion()`; explains every step in words in an `aria-live="polite"` region; makes the learner predict before revealing where the prompt says so; labels simulated vs real ("Simulated with …", "Recorded from a real run").

## Testing your part

- Build: `node tools/build.mjs` (development build tolerates missing content).
- Screenshot any route: `HOME=/tmp/h CHROME=$(ls /inner_container/opt/playwright/chromium_headless_shell-1232/*/chrome-headless-shell) node tools/preview.mjs route '#/learn/m06/l6.2' [--dark] [--width 390] [--full]`, then open the PNG under `qa-output/` with the image viewer to look at it. The script prints console errors.
- Playwright is available as `require('/root/.nvm/versions/node/v24.24.0/lib/node_modules/@playwright/mcp/node_modules/playwright-core')` with `executablePath` set to the headless shell above and `HOME=/tmp/h`.
- Do not commit; the course lead commits.

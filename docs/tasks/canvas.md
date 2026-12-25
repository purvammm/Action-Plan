# Task: the design canvas and the timed mock round

Read `docs/tasks/_common.md`, then `docs/ARCHITECTURE.md` §3, §4 (stored state), §8 and especially §8.2, `docs/APP-API.md` (helpers, components, store, `SD.widgets.register`, how design questions mount the canvas: `{ id, task: { prompt, minutes, checklist, model, first } }` and `ctx.onCommit()`), `docs/DIAGRAMS.md` (§2 node types and §13 `SDDiagram.shape`, `arrow`, `nodeTypes`, `defs`) and BRIEF A8 #9 and #10, A10 (rubric and mock formats) and A11. The canvas is "the core experience" of the course: a timed design canvas with estimates, a self-review checklist and model answers that explain why each choice wins. Make it a pleasure to use on a laptop and usable on a 390 px phone.

## Files you own

`src/app/68-w-canvas.js`, `src/app/69-w-mock.js` (split further inside `68-`/`69-` if you like, for example `68a-…`), `src/styles/68-w-canvas.css`, `69-w-mock.css`, `tests/e2e/canvas.mjs`, and a "Canvas and mock" section appended to `docs/APP-API.md`. Do not change other files; report needed changes.

## The canvas (`canvas` widget, A8 #9)

- Palette of components from `SDDiagram.nodeTypes` (client, DNS, CDN, load balancer, gateway, service, cache, database, queue or log, object store, search, scheduler, worker, external provider, note) drawn with `SDDiagram.shape` so drawings match lesson diagrams; connectors for **synchronous calls** (solid) and **asynchronous events** (dashed) with optional labels (QPS, sizes); free notes; a snap-to-grid board with the blueprint grid; select, move, rename (double-click or Enter), delete (Delete/Backspace), undo/redo (Ctrl/⌘+Z, Shift+Z), zoom and pan (wheel/pinch, buttons), fit to view.
- Side panel with notes per phase: requirements, estimates (a button to open the `estimator` widget inline if registered), API, data model, deep dives, wrap-up.
- **Trace a request** mode: the learner clicks a path through the components; the steps are numbered on the edges and listed in words.
- **Self-review checklist** labelled "Self-checked": requirements, numbers, single points of failure, data model against access patterns, consistency per feature, failures, observability, security, cost; plus the task's own `checklist` items. Each item can be ticked with an optional note.
- **Commit**: stores `committed` time; only then the model answer (`task.model`, HTML) opens, side by side with the learner's drawing on wide screens and below on phones. Calls `ctx.onCommit()`.
- Timer when the task has `minutes` (count-down, pause, the elapsed time saved).
- **Save** to `canvases[id]` in the compact form of ARCHITECTURE §8.2 (debounced through `SD.store.update`); keep each canvas small (target < 4 KB for 20 components); a list of saved canvases is shown on `#/canvas/<id>` by the screens developer (provide `SD.canvas.list()` and `SD.canvas.open(el, id, task)` helpers).
- **Export** PNG (render the SVG to an image via a `data:` or `blob:` URL; the CSP allows `img-src data: blob:`) and SVG (standalone, with the theme colours resolved to concrete values).
- **Accessibility and touch**: every action is available from the keyboard (arrow keys move the selected component, Tab cycles components, a "Connect" command connects the selected component to another chosen from a list); an accessible **list view** of components and connections (add, rename, connect, delete) as the alternative to dragging; on touch screens: tap a palette item then tap the board to place, tap two components in connect mode to connect, long-press to edit. Works at 390 px wide (palette as a horizontal strip or a bottom sheet, side panel as tabs).
- Read-only mode for showing a saved canvas or a model diagram.

## The timed mock round (`mock` widget, A8 #10)

- Picks an unseen prompt from `SD.C.prompts` (or the one given in config), with the learner able to choose another; formats: **HLD SDE-2 45 min** (requirements 5, estimates 5, API and data 8, high-level design 12, deep dives 12, wrap-up 3) and **HLD senior 60 min** (adds failure modes, multi-region and cost, and an interviewer-chosen second deep dive) from `SD.C.interview.formats` when present.
- A phased clock that shows the current phase, time left in it and overall, with gentle prompts at each phase change ("Move on to estimates: what number drives the design?"), pause and resume.
- One **random interruption** during the design or deep-dive phase (seeded per round): "Traffic is 10 times higher", "The cache cluster just failed", "Legal says EU users' data must stay in the EU", "The database primary is down", "A celebrity with 50 million followers joined"; the learner writes how the design changes.
- The canvas and phase notes inside the round (reuse your canvas).
- Afterwards: **rubric self-scoring** on the eight A10 dimensions (requirements and scope, estimation, API and data model, high-level design, deep dives, trade-offs, reliability and operations, communication), 1–4 each, with the descriptors for SDE-1, SDE-2 and senior hire from BRIEF A10 (and the prompt's "2" and "4" examples when the prompt has them); the result shows the level each score suggests (a mean of 3 or more with no 1 suggests a hire at that level), then the SDE-2 and senior model answers.
- **Resumes after a reload** from `mockActive` (phase, elapsed time, interruption, canvas id, notes); finished rounds go to `mocks` (ARCHITECTURE §4). Works offline (everything is in the file).

## How to test

Build to a scratch file (`node tools/build.mjs --dev --out /projects/sandbox/.work/canvas/app.html`) and drive it with Playwright Chromium (`tests/e2e/canvas.mjs`): place, move, connect, rename, delete, undo/redo; keyboard-only flow and list view; touch emulation at 390×844 (`hasTouch: true`); trace mode; checklist; commit reveals the model; save → reload → the canvas is back; export PNG and SVG produce valid files (check the PNG signature and the SVG parses); stored size for 20 components; a full mock round with the clock accelerated (inject a fake clock through config or a test hook), an interruption, a reload mid-round that resumes in the same phase, rubric scoring and the suggested level; zero console errors and network requests; axe-core with no serious or critical issues; both themes. Take screenshots into `/projects/sandbox/.work/canvas/shots/` (laptop and phone, both themes) and **look at them**; iterate until it looks like a polished product.

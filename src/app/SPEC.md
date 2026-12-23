# App shell specification

The app is one HTML file: `src/template.html` + `src/styles.css` +
`src/app/*.js` + `src/widgets/*.js`, inlined by `tools/build.mjs`. This file is
the contract between the shell, the content and the simulators. The behaviour
required by the course brief (Part B, sections B1 to B7) is summarised here;
the brief wins where this file is silent.

## 1. Build contract

- `src/template.html` must contain exactly these placeholders:
  `{{CSP}}` (inside `<meta http-equiv="Content-Security-Policy" content="{{CSP}}">`),
  `/*{{CSS}}*/` (inside the only `<style>`), `<!--{{DATA}}-->` (where the data
  `<script type="application/octet-stream">` tag goes) and `/*{{APP}}*/`
  (inside the only executable `<script>`, placed at the end of `<body>`).
- The build concatenates `src/app/*.js` then `src/widgets/*.js` in file-name
  order inside one IIFE (`'use strict'`). Files share one scope: declare
  shared objects with `const` at the top level of a file (`const Store = ...`).
  No ES module syntax, no `import`/`export`, no `eval`, no `new Function`, no
  inline event-handler attributes (the CSP allows only the hashed app script).
- CSP: `default-src 'none'; script-src 'sha256-…'; style-src 'unsafe-inline';
  img-src data: blob:; font-src data:; connect-src 'none'; …`. So: no network
  requests of any kind, no external fonts, no web workers. Downloads use
  `Blob` + `URL.createObjectURL` + `<a download>`.
- Data: `<script type="application/octet-stream" id="course-data"
  data-encoding="gzip-base64">` holds the gzipped JSON. Decode with `atob`,
  decompress with `DecompressionStream('gzip')`, `JSON.parse`. Show a small,
  accessible loading state until the data is ready (target: first paint of the
  real view under 1 second on a mid-range laptop).
- `node tools/build.mjs --dev` writes the HTML from whatever content exists and
  also writes `dist/course-data.json` (pretty-printed) for inspection. Read
  `tools/build.mjs` for the exact data shape.

## 2. Data shape (from tools/build.mjs)

```
{ builtAt, course: {title, storageKey, phases[], paces{light,standard,intensive}, scenario, ...},
  modules: [{ id, num, title, phase, intro(html), objectives[], summary(html), refs[],
              lessons: [{ id, num, title, minutes, label, prereqs[], widget, simple, analogy{text,limit},
                          how, example{intro, tabs[{label, files[{name,lang,code,hl}], cmd, output, outputLang,
                          recordedAt, env, services, illustrative?, why?, legacy?}], after},
                          tryIt[task], mistakes[{mistake,fix}], production, deeper,
                          interview{answer, followUps[{q,a}]}, recall{line, cards[{id,front,back}]},
                          quick[question x3], refs[] }],
              labs: [{ id, title, after, minutes, dir, project?, goal, setup, steps[{title,body}], expected, verify,
                       failures[{symptom,fix}], cleanup, reflection, done, files[{p, t|b, x}] }],
              closing: { type: review|checkpoint, id, title, minutes, steps[{title, minutes, kind, from?, count?, body?}],
                         spoken{q, points[], model}, practical?{title, brief, steps[], checklist[], model, dir, files[]} },
              quiz: [question], cheatsheets: [{id, title, module, intro, sections[{title, md(html)}]}] }],
  sessions: [{ id: 's001', n, type: lesson|lab|review|checkpoint, ref, title, minutes, module, phase }],
  totals, interview: [{ id, cat, q, answer, why, followUps[{q,a}], difficulty, type, freq, freqNote, modules[], mustInclude? }],
  drills: { drills[], exercises[], mocks[], rubric, star[] }, certs: { intro, exams[], advice, practice[question] },
  glossary: [{ term, def(html), aliases[], module?, see[] }], cheatsheets: [all, including module sheets],
  pages: { migration, annotations, readiness, commands, ... }, sources: { versions[], sources[] },
  projects: [ P1..P4 ], recordings: { <widget id>: json } }
```

Fields named in the build as block Markdown arrive as HTML strings (trusted,
generated at build time): insert them with `innerHTML`. Short strings (titles,
`q`, option `text`, card `front`/`back`, checklist items, objectives, `line`,
symptoms, points) contain light inline Markdown (`code`, **bold**, *italic*,
[text](url)); render them with a small inline renderer that escapes HTML
first. External links open in a new tab with `rel="noopener noreferrer"`.

Question objects: `{ id, type, prompt(html), code?, options?[{text, correct, why(html)}], items?, pairs?,
accept?, answer?, answerHtml?, blanks?, bugLines?, fix?(html), checklist?, model?(html), why?(html) }`.
Types: single, multi, order, match, short, predict, fill, fixbug, command, design, self.

## 3. Screens and routes (hash routes; back button, reload and bookmarks work)

| Route | Screen |
|---|---|
| `#/welcome` | First run: name (default from `course.learner.defaultName`), start date (default today), pace, optional target date, optional placement check per module ("I already know this: test me" runs that module's quiz; 80%+ offers to mark its lessons complete). Everything is editable later in Settings. |
| `#/today` | Day number and date; current phase and module; the session(s) due today at the chosen pace; due flashcards and "retry incorrect" items; streak with the "never miss twice" rule; minutes logged today; **Start session**; a two-line end-of-day note; a "Welcome back" card after missed days (continue from the next session, mark the missed days as rest, or start a 15-minute catch-up review). |
| `#/session/<sessionId>` | The steps of that session as a checklist (lesson: read, try it, quick recall, due flashcards, say the interview answer aloud, notes; lab: set up, steps, verify, clean up and reflect; review and checkpoint: the closing steps), a focus timer (25 or 50 minutes plus a 5-minute break, minutes logged to the session), **Finish session** (logs minutes, marks done or partial, moves the plan forward). |
| `#/plan` | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. Month calendar (done, partial, missed, rest, today, each with a text or icon label, never colour alone) from 1024 px; agenda list on phones. Pace switcher that recalculates immediately. |
| `#/learn`, `#/learn/<m>`, `#/learn/<m>/<lessonId>`, `#/learn/<m>/lab/<labId>`, `#/learn/<m>/closing` | Modules with progress; module page (intro, "By the end of this module you can", lessons, labs, quiz, summary, cheat sheets, references); lesson page in the anatomy order (section 4); lab page; review or checkpoint page. |
| `#/practice` (+ `/labs`, `/quiz/<m>`, `/mixed/<week>`, `/cards`, `/drills`, `/drills/<id>`, `/sims`, `/sims/<id>`) | Labs list with status; module quizzes; weekly mixed quizzes that interleave modules already started; flashcard review (due queue, browse, add your own card); scenario drills (timed, root cause revealed afterwards); all simulators. |
| `#/projects`, `#/projects/<id>` | P1 to P4: milestones (linked to labs), acceptance checklists (saved), scoring rubric, README template (copy), resume-bullet templates. |
| `#/interview` (+ `/q/<id>`, `/mock`, `/mock/<format>`, `/star`, `/certs`) | Question bank with filters (category, module, type, difficulty, how often asked) and search; model answers hidden until revealed; follow-ups; self-rating saved; timed mock-interview mode with a 1-4 rubric on five dimensions; STAR story prompts tied to the projects; optional certification pages with practice questions labelled "Practice". |
| `#/reference` (+ `/cheatsheets/<id>`, `/glossary`, `/glossary/<slug>`, `/commands`, `/versions`, `/migration`, `/annotations`, `/readiness`) | Printable cheat sheets, glossary (US spellings as search aliases), command and API quick reference, version matrix, Boot 3 to 4 migration page, annotation index, printable production-readiness checklist. |
| `#/progress` | Overall and per-module completion; mastery (quiz accuracy and flashcard retention); hours logged; a 12-week activity heatmap; weakest areas with links to fix them; certification readiness. |
| `#/notes` | All lesson notes, searchable, exportable as Markdown. |
| `#/settings` (+ `/sources`) | Profile, pace (presets and custom: sessions per weekday and weekend day, rest days), theme (Light default, Dark, System), text size (S, M, L), reduced motion, revision mode, backup and restore, notes export, calendar `.ics` export, print, reset, **Versions & sources**. |

Global search: `/` or `Ctrl/⌘ + K` opens a dialog searching lessons, labs,
interview questions, glossary terms, cheat sheets and commands, with keyboard
navigation (↑ ↓ Enter Esc). Build the index lazily on first open.

Layout: from 1024 px a left sidebar (modules, lessons, progress) and an
optional "On this page" list on the right (from 1280 px); 641 to 1023 px a
collapsible sidebar; up to 640 px a top bar and a bottom tab bar (Today, Learn,
Practice, Progress, More) with a "More" sheet. Reopening the file returns to
the last route and scroll position.

## 4. Lesson page (anatomy, in this order)

1. Header: number, title, minutes, label badge (Core, High priority, Good to know), prerequisites (links), **Mark complete** (adds the lesson's flashcards to the review deck, timestamps completion; toggling off keeps card history).
2. In simple words. 3. Real-world analogy plus "Where the analogy stops". 4. How it works (HTML with inline SVG diagrams). 5. Worked example: tabs; each tab shows its files (sub-tabs when several) with copy buttons and line highlights, then a terminal block with `$ cmd` and the recorded output, labelled **"Real output · recorded <date> · <env>"**, or **"Illustrative (not run)"** with the reason; legacy tabs carry a "Legacy, for migration" badge. 6. Try it: tasks (commit an answer before the reveal; auto-check where possible; "Self-checked" label otherwise) and the simulator if the lesson has `widget`. 7. Common mistakes. 8. In production. 9. Go deeper (collapsed by default, expanded when printing). 10. Say this in the interview: answer, two follow-ups with collapsible answers, a 45-second "practise aloud" timer. 11. Quick recall: the line, the flashcards (flip), and the three quick questions. 12. Official references. Then the learner's notes for this lesson (autosaved) and previous/next links.

Revision mode (⚡ toggle in the header and Settings): lesson pages show only
the header, the interview answer and follow-ups, common mistakes (as "Traps"),
the tables from "How it works", quick recall and a link to the module cheat
sheet.

## 5. Questions, quizzes and flashcards

- One question renderer for all types. The learner answers, presses **Check**,
  and only then sees right/wrong and every option's explanation. Short answers
  match case-insensitively after trimming, collapsing spaces and stripping a
  trailing full stop; `accept` entries starting with `/` are regular
  expressions. `order` items are shuffled deterministically per attempt and can
  be moved with buttons (keyboard) as well as drag; `match` uses selects;
  `fixbug` shows numbered code lines as toggle buttons; `fill` shows inputs in
  place of each `___`; `self` shows the checklist and model answer, labelled
  "Self-checked".
- Module quiz and mixed quiz screens: progress through questions, score at the
  end, time taken, **Retry incorrect** (re-asks only the misses), and **Make a
  card** on any wrong answer (one click creates a flashcard from the question
  and its explanation). Attempts are saved (answers, score, time).
- Weekly mixed quiz: 12 questions interleaved from modules the learner has
  started, weighted towards questions previously missed.
- Flashcards: SM-2-lite with Again, Hard, Good and Easy (documented in the
  README and in Settings → Help):
  new card `ease 2.5, interval 0, reps 0`;
  Again → `reps 0, lapses+1 (if reps>0), ease −0.2 (min 1.3)`, due again in this session and tomorrow;
  Hard → `interval max(1, round(interval × 1.2))`, `ease −0.15`;
  Good → `interval 1` (first), `3` (second), then `round(interval × ease)`, `reps+1`;
  Easy → `interval 3` (first) else `round(interval × ease × 1.3)`, `ease +0.15`, `reps+1`;
  `due = today + interval`. Keyboard: Space flips, 1 to 4 rate.
- Cards enter the deck when their lesson is marked complete, from "Make a
  card", or when the learner adds one.

## 6. Plan and pace

- The plan is the ordered queue `sessions[]`. Calendar dates are projections:
  from today (or the start date if later), fill each day's capacity from the
  pace with the next unfinished sessions. Completed sessions keep their
  completion dates. A missed day never breaks the plan; Today always shows the
  next unfinished session(s).
- Paces: `course.paces` (sessions per day, Monday first) plus Custom (per
  weekday, Saturday, Sunday) and rest days. Changing the pace recalculates the
  projected dates and finish date immediately.
- Streak, "never miss twice": a day with planned capacity counts as missed if
  no session or minutes were logged. The streak survives one missed day but
  breaks on two consecutive missed planned days; Today says so plainly.
- Nothing is locked. Every lesson opens at any time.
- `.ics` export: one all-day event per projected session (title, module),
  generated locally.

## 7. Storage (key from `course.storageKey`, one JSON object)

```
{ schemaVersion: 1, createdAt, updatedAt,
  profile: { name, startDate: 'YYYY-MM-DD', targetDate, placement: { m03: { score, at, applied } } },
  settings: { pace: 'standard'|'light'|'intensive'|'custom', custom: { days: [1,1,1,1,1,2,2] }, restDates: [],
              theme: 'light'|'dark'|'system', textSize: 'S'|'M'|'L', motion: 'system'|'reduce'|'full',
              revision: false, timer: 25 },
  sessions: { s012: { st: 'done'|'partial'|'skipped', min, at, steps: { 0: true } } },
  lessons: { 'l6-3': { done: true, at } },
  quiz: { attempts: [{ q: 'm06'|'mixed-3'|'l6-3', at, ans: {qid: answer}, score, total, secs }], wrong: { qid: n } },
  cards: { 'l6-3-c1': { e, i, d, r, l, at } }, myCards: [{ id, front, back, from }],
  labs: { 'lab-m05-inventory': { steps: {0: true}, done } }, projects: { P1: { 'acc-0': true } },
  checklists: { readiness: {...} }, notes: { 'l6-3': 'text' },
  log: { 'YYYY-MM-DD': { min, s: ['s012'], note: '' } },
  interview: { rated: { qid: 1-4 }, mocks: [{ f, at, scores: {correctness:3,...}, note }] },
  widgets: { <id>: small state }, ui: { route, scroll: { route: y } } }
```

- Save on every change, debounced about 300 ms, and on `visibilitychange`
  and `pagehide`. Keep it compact (well under 500 KB after months: cap quiz
  attempts, e.g. keep the last 300). Read and write only this key; never clear
  other keys.
- `QuotaExceededError`: clear message plus an export prompt. Storage blocked
  (private window, some `file://` setups): a banner, in-memory mode, a reminder
  to export before closing. Unparseable data: keep the raw string, start fresh,
  offer to download the raw copy.
- `migrate(data)` upgrades older `schemaVersion`s (identity for v1, but the
  hook exists and is tested).
- Export (`.json`, with a header naming the course and date); Import with
  validation, a summary of what will change, Replace or Merge, and a safety
  copy that allows one undo. Reset requires typing `RESET`, offers a backup
  first, and can be undone once.
- Listen for the `storage` event: when another tab changes the key, reload the
  state and show a toast instead of silently overwriting it.

## 8. Simulator host (used by src/widgets/*.js)

```js
// provided by the shell
Widgets.register(id, {
  title: 'N+1 query visualiser',
  source: 'Recorded from a real run: Hibernate ORM 7.4.18 on PostgreSQL 19.0',   // or 'Simulated with a documented model'
  mount(el, ctx) { ...; return { destroy() {} }; },
});
// ctx = { data: COURSE.recordings[id] || null, h, inline, reducedMotion: boolean,
//         announce(text), stepper(opts), load(), save(value), go(route) }
// h(tag, attrs, ...children): element builder (attrs: class, text, html, on: {click: fn}, aria-*, data-*)
// stepper({ steps: [{ title, explain, run() }], onReset(), intervalMs: 1400 }) returns an element with
//   Play, Pause, Step, Reset and a speed select (0.5x, 1x, 2x); keyboard: Space play/pause, → step, R reset;
//   an aria-live explanation panel that shows each step's `explain` text; with reduced motion, no animation.
```

The lesson page mounts `lesson.widget` under "Try it" in a card titled with
the widget title and its source line ("Recorded from a real run" or
"Simulated"). Practice → Simulators lists all registered widgets, each on
its own route. Mount only when visible; call `destroy()` on navigation.

## 9. Look and feel

- Clean, modern, white by default: near-white background, generous
  whitespace, near-black text, 1 px light borders, soft shadows, 12 to 18 px
  radii. Accent green `#15803d` with tint `#f0fdf4`; tune shades so text and
  buttons pass WCAG 2.2 AA in both themes. Motif: a sprouting leaf for icons
  and progress (inline SVG). Dark theme with its own tuned colours.
- Typography: system UI stack, monospace for code, base 16 to 17 px, line
  height about 1.6, reading width about 70 characters, tabular figures in
  statistics. Text size S, M, L.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch
  out, Interview, In production, Note, Legacy for migration), tabs (ARIA),
  accordions, accessible dialogs and toasts, tables with sticky headers inside
  their own scroll container, terminal blocks (prompt, command and output
  separated), code blocks with a small built-in highlighter (java, xml, yaml,
  properties, sql, bash, powershell, json, http, kotlin, groovy, dockerfile),
  copy buttons and line highlights (`data-hl="3,5-7"`).
- Diagram classes come from `tools/lib/diagram.mjs` (`.diagram`,
  `.diagram-scroll`, `svg.dg`, `.dg-*`): style them with CSS variables so they
  follow the theme. Solid arrows for calls, dashed for events; service boxes
  rounded; stores as cylinders; gateway as an arch. Diagrams sit in a
  horizontally scrollable container with a sensible minimum width so text stays
  readable on a 320 px phone; the page itself never scrolls sideways.
- Motion 150 to 250 ms, off under `prefers-reduced-motion` or the setting. A
  small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast; everything works with the keyboard;
  visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs,
  accordions; labels on every input; never colour alone.
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px with no page-level
  horizontal scrolling. Print styles for lessons, cheat sheets and the plan
  (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view, interactions under 100 ms, no
  layout shift.

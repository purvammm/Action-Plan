# Task: write course content (lessons, walkthroughs, module pages, reviews)

Read `docs/tasks/_common.md`; then **all of** `docs/AUTHORING.md`, `docs/DIAGRAMS.md` and `docs/SCENARIO.md`; `docs/MODELS.md` §2 (estimator) if your pages have estimates; and in `docs/BRIEF.md`: A1 (your voice: a principal engineer who interviews), A3 (the learner), A4 (outcomes), A5 (how help fades), A6 (your module's syllabus lines: cover every topic named there), A10 (rubric and levels), A11 (scenario, look, page types) and B4–B5, B8. Your assignment (which pages) is in the message that started your task.

## Quality bar

- Write as the senior practitioner in BRIEF A1 teaching a strong Java developer: precise mechanisms, real numbers with units, explicit trade-offs, what interviewers listen for, and what goes wrong in production. Every claim must be correct and current (December 2026). When a fact is version-specific or dated, check the primary documentation with `web_fetch` before you write it, and cite it in `references` or the text.
- Cover **every topic named in the syllabus line** for each lesson, in a sensible order. Depth over breadth where they conflict, but nothing named may be missing.
- Make it active: each concept lesson has at least one try-it task that is checked automatically (single, multi, order, match, text, number or estimate) and at least one that makes the learner produce something (open, estimate, design or a prediction). Quick questions test recall of the lesson's key points.
- Diagrams: at least one per lesson where a picture helps (most lessons need two or three: architecture, sequence, state, timeline, bars). Use the spec language exactly; give every diagram a useful `alt`.
- Indian context where natural (₹, UPI, Indian cities, festival peaks), and the SangamOne scenario throughout. Public figures only through `{{fact:<id>}}` with the ids in `docs/tasks/research.md` (the research developers are creating `src/content/facts-*.yaml` in parallel; if you need a figure that has no id there, state it with its source and date in the text and list it in your final message).
- No copied text from books, courses or blogs. No real company's internal architecture.

## Worked examples (BRIEF B8: run what can run)

- Prefer small, self-contained **Java 25** programs (`java File.java`, the source launcher; several files in one folder also work with `java Main.java`) that print something instructive: measurements, simulations, a protocol exchange with the JDK `HttpServer`/`HttpClient`, a data structure, a concurrency effect. Put them under `examples/mNN/lN/<name>/`. Keep each under about 150 lines, readable, with comments that teach.
- SQL examples run on PostgreSQL 19 and Valkey commands on Valkey 9 through the service wrapper (`needs: [postgres]` or `[valkey]`, docs/ENV.md, `tools/sandbox/with-services.sh`). If the wrapper or the runner (`tools/run-examples.mjs`) does not exist yet when you finish, still run your code by hand to prove it works (`java File.java`, or the services wrapper) and list the tabs that still need recording in your final message.
- Run every example you write. Never paste output you did not produce: the page shows the recorded output from the runner. Anything that cannot run here (a cloud console, Docker Compose, Windows-only commands) is `status: illustrative` with a `note` saying why.

## Tools that exist now

- `node tools/validate.mjs --dev --only <id>`: the validator (fix every error for your files; warnings about pages nobody has written yet are expected).
- `node tools/diagram-gallery.mjs --page <id>`: renders your page's diagrams with the real renderer into PNGs under `/projects/sandbox/.work/diagrams/<id>/` (light and dark, 1280 px and 360 px). Open and look at them. Keep `arch` diagrams to about 5 columns and 4 rows so they stay readable on phones; long labels make wide diagrams.
- `node tools/run-examples.mjs --only <id>`: runs and records your page's examples (`generated/examples/<id>.json`); `--check` re-runs and compares.
- `tools/sandbox/with-services.sh postgres,valkey,kafka -- <cmd>`: local PostgreSQL 19.0, Valkey 9.2.2 and Kafka 4.4.0 for one command (docs/ENV.md); `haproxy`, `openssl`, `dig`, `curl-h3` (HTTP/3), `k6`, `toxiproxy-server`, `pwsh` are on the PATH after sourcing env.sh.
- Estimator: `src/shared/estimator.js` (inputs and outputs in docs/MODELS.md §2 and §11, including `writesPerMonth`, `readsPerWrite`, `cacheItemSize`); presets in `src/content/presets.yaml` (`sangamlink`, `sangampaste`, `upi-2026-11`, `tatkal-10am`, `live-final-stream`, `chat-messages`, `photo-uploads`, `ride-locations`, `food-orders`, `ad-clicks`, `notifications`, `sprint-01`…`sprint-10`). Compute expected values with it: `node -e "await import('./src/shared/estimator.js'); console.log(SDEstimator.compute({...}))"` (run from the repository with `--input-type=module`, or write a small script under `/projects/sandbox/.work/`).
- Widget embed keys: docs/MODELS.md §11 "Widget embed keys".

## Workflow

1. Plan your pages against the syllabus lines and BRIEF A4 outcomes; note how each page connects to the previous and next lesson.
2. Write each page as `src/content/mNN/lN.yaml` (AUTHORING §3–§5), its diagrams under `diagrams:`, its examples under `examples/`.
3. Validate: `node tools/validate.mjs --dev --only mNN-lN` (when it exists; fix every error and the warnings that concern your files). Parse check otherwise: `node -e "import('js-yaml').then(y=>y.load(require('fs').readFileSync('src/content/mNN/lN.yaml','utf8')))"`.
4. Render your diagrams and **look at them**: `node tools/diagram-gallery.mjs --page mNN-lN` (when it exists; it writes PNGs you can open). Fix overlaps and crowding by changing the spec.
5. Record examples: `node tools/run-examples.mjs --only mNN-lN` (when it exists).
6. Re-read each page once as the learner: is every term defined at first use, is every number sourced or derived, does the try-it make them think?

## Your final message

The pages you wrote (ids and files), examples (which ran, which are recorded, which are illustrative and why), facts you needed that have no id, validator status, and anything left undone.

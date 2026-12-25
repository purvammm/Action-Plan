# Task: simulator and calculator widgets (two parts: `A` and `B`)

Read `docs/tasks/_common.md`, then `docs/ARCHITECTURE.md` §3, §8 and §10, `docs/APP-API.md` (helpers, components, `SD.widgets.register`, `ctx`, CSS tokens), `docs/MODELS.md` (all, especially §11 API reference and widget embed keys: the models are written and tested; you build the interfaces) and BRIEF A8 (what each widget must do) and B5 (simulator requirements). Two developers work at the same time: **Part A** builds `estimator`, `latency`, `lb-sim`, `cache-sim`; **Part B** builds `ring`, `quorum`, `shards`, `rate-limiter`. The design canvas and timed mock are a separate task.

## Files you own

Part A: `src/app/60-w-estimator.js`, `61-w-latency.js`, `62-w-lb.js`, `63-w-cache.js` and `src/styles/60-w-*.css` … `63-w-*.css`. Part B: `src/app/64-w-ring.js`, `65-w-quorum.js`, `66-w-shards.js`, `67-w-limiter.js` and `src/styles/64-w-*.css` … `67-w-*.css`. Both: one shared helper file only if you agree on it through its name: Part A may create `src/app/59-w-kit.js` and `src/styles/59-w-kit.css` (a small widget toolkit: transport controls, prediction prompt, step log, speed control, a canvas-free SVG chart helper for line and bar charts); Part B reads it if it exists when you start and otherwise writes its own helpers inside its files. Tests: `tests/e2e/widgets-a.mjs` or `widgets-b.mjs`. Do not change `src/shared/**` (report model bugs instead) or other screens.

## Requirements (every widget)

- Register with `SD.widgets.register(name, { title, label, mount(el, config, ctx) })` (ARCHITECTURE §8); config keys = MODELS.md §11 embed keys (validate them; unknown keys are ignored with a console-free on-page note in dev builds only). The widget works embedded in a lesson (about 680 px wide) and full width on `#/sim/<name>` (the screens developer builds that page; it calls your `mount`).
- **Predict first** (A8): before the reveal or the run, the learner commits a prediction (a number, a choice or a slider), stored via `ctx.log(right)` and `predictions[widgetId]`; feedback says why. The estimator follows A8 #1 exactly (commit an estimate, then the factor-of-two band, every formula with its numbers, and the input that moved the result most).
- **Controls** (B5): play, pause, step, reset and speed, all keyboard operable with visible focus; a reduced-motion mode (no animation: each step renders its end state) honouring `ctx.reducedMotion` and the setting; every step explained in words in an `aria-live="polite"` log (the models return sentences).
- **Honest labels**: a badge with `label` ("Real arithmetic", "Simulated", "Real algorithm on seeded input") and a one-line "Model and assumptions" disclosure listing the documented assumptions.
- **Drawing**: inline SVG with the theme's `--d-*` variables and the app tokens; readable at 320 px (stack controls above the chart, no page-level horizontal scroll); charts with axes, units and labels; never colour alone (patterns, labels or icons for hot/failed states).
- **Performance**: interactions under 100 ms; long simulations step in `requestAnimationFrame` chunks; `destroy()` cancels timers and frames.
- Presets: each widget offers 2–4 named scenarios (for example the cache simulator's "Zipf 1.1, LRU", "One hot key", "Scan pollution", "Stampede after a flush"), drawn from MODELS.md and BRIEF A8.

## Part A specifics (BRIEF A8 #1–#4)

1. `estimator`: inputs grouped (traffic, sizes and retention, cache, servers, prices) with units and helpful defaults; a preset picker (`SD.C.presets`, with source and date for Indian-scale presets); outputs table (average and peak QPS, storage by year as a small bar chart, bandwidth, cache memory, servers, monthly cost in rupees with the breakdown) each with its formula; `mode=commit` (default in try-it tasks) asks for the learner's number for the `ask` output first. Embedded as `{{widget:estimator preset=sangamlink}}` or with explicit inputs.
2. `latency`: the waterfall (DNS, TCP, TLS, LB, service, cache, DB) as a `timeline`-style SVG with toggles (HTTP/1.1, 2, 3; connection reuse; 0-RTT; DNS cached; cache hit; region); predict p50 and p99 first; feedback names the dominant hop.
3. `lb-sim`: 3–8 servers of different speeds, arrival rate, algorithm, health checks; kill or slow a server; charts of queue depth per server and p99 over time; the learner predicts errors and p99 before the run.
4. `cache-sim`: key streams (uniform, Zipf with adjustable skew, one hot key, a scan) against LRU, LFU and W-TinyLFU, TTLs and jitter, a **Flush** button that provokes a stampede with or without coalescing; hit ratio, database QPS and evictions over time.

## Part B specifics (BRIEF A8 #5–#8)

5. `ring`: add and remove nodes, change virtual nodes and replication; ownership arcs, moved keys, load imbalance; comparison with modulo and rendezvous; predict the moved share first. Mention on the widget that the model is cross-checked against the M4 lab's Java code (`tools/compare-models.mjs`).
6. `quorum`: N replicas with R and W, latency, failures, partitions and clock skew; replay writes and reads; highlight stale reads, lost updates under last-writer-wins, hinted handoff and read repair; predict for each read whether it can be stale.
7. `shards`: partitioning scheme × traffic pattern; load per shard, the hottest shard's share and what rebalancing moves; the learner picks a fix and sees the new distribution.
8. `rate-limiter`: the same trace against the five algorithms on a timeline (allowed vs rejected marks), burst behaviour at window edges, memory per key, the approximation error; the learner sets limits to meet a stated policy and the widget checks it against the trace.

## How to test

Build with `node tools/build.mjs --dev --out /projects/sandbox/.work/widgets-<part>/app.html` (so you never overwrite the shared file at the same time as others) and drive it with Playwright Chromium: open `#/dev/ui`, or a scratch page that mounts each widget into a lesson-width container and a full-width one via `page.evaluate`, and check: zero console errors, zero network requests, predictions commit and give feedback, play/pause/step/reset/speed work from the keyboard, reduced motion, 360 px and 1280 px without page-level horizontal scroll, both themes, axe-core scan of each mounted widget with no serious or critical issues. Take screenshots into `/projects/sandbox/.work/widgets-<part>/shots/` and **look at them**; iterate until they look polished and clear.

# Task: build the remaining visualiser engines (one family set per developer)

You are extending the prediction-first visualisers of the "DSA Mastery in Java" app in `/projects/sandbox/Action-Plan` (branch `dsa-mastery-java-course`; do not commit, switch branches or push). The framework and 41 engines exist and are verified (array, binary-search, recursion, linked-list, stack, heap, hashmap). Your prompt names the engines you build. Several developers work in parallel on different families.

Read first: `docs/WIDGETS.md` (your main guide; follow its checklist for a new engine), `docs/ARCHITECTURE.md` §8–§9, the course brief `docs/BRIEF.md` A8 (the widget descriptions), `src/content/widgets.js` (the catalogue: each engine's input format and its **`vars` contract**), and two finished families with their mirrors (for example `src/app/widgets/recursion.js` and `heap.js`, `practice/widgets/recursion/`, `practice/widgets/heap/`).

## Rules for every engine

- Mirror a real Java 21 method in `practice/widgets/<widget>/<engine>.java` exactly as WIDGETS.md describes, with 3–5 samples in `practice/widgets/samples.json` (edge cases included; add only your own keys; other developers add theirs, so edit the file with a small script that merges keys rather than rewriting it from memory, and re-read it just before writing).
- **The `vars` list in the catalogue is a contract.** Every name in it must be recorded, under exactly that name, by at least one step (the verifier checks this). Lessons build their trace tables from these names. You may record more variables.
- Do not change any engine's `input` format or `vars` in `src/content/widgets.js`. If one is unworkable, build the closest faithful version and report it.
- A prediction before every revealed step, subgoals, the invariant in words, the Java line, the variables, editable and validated input, keyboard support, reduced motion, a print snapshot, region shading with labels or patterns as well as colour: the framework gives you most of this; your renderer must keep it accessible (text equivalents for drawings).
- Faithful algorithms: the Java method is the textbook version a learner would write in an interview (for example Dijkstra with a `PriorityQueue` of `long[]{dist, node}` and lazy deletion; Kahn with an `ArrayDeque`; union by size with path compression). Where the brief asks for something specific (A8), show it: BFS layers; DFS colours white, grey and black; Dijkstra's stale entries; the 0-1 BFS deque; Bellman–Ford rounds; Kruskal and Prim; DP cells filled by prediction with dependency arrows, reconstruction of the answer path and the space-reduced version where it applies; comparison and swap counts and a stability demonstration for sorting; segment-tree node ranges, update paths and query decomposition; Fenwick lowest-set-bit jumps; recorded Java timings for the complexity explorer (see below).

Files you own: `src/app/widgets/<family>.js` and `src/styles/widgets/<family>.css` for the families in your prompt (for families that already exist, add your engines to the existing file without changing the other engines), `practice/widgets/<family>/**` for your engines, your keys in `practice/widgets/samples.json`, and an appended section in `docs/WIDGETS.md` describing your renderer and any shared parts you added. If a framework change is unavoidable, keep it backward compatible, run the full verifier, and list it in your report.

**Complexity explorer** (if in your prompt): `calculator` turns n into the operation counts of each complexity class and whether each fits in about 10⁸ simple operations per second (say plainly that this is a rule of thumb); `growth` compares operation counts for O(log n) to O(2ⁿ) and shows **recorded Java timings** for O(n), O(n log n) and O(n²) solutions at growing n. Record the timings with a small benchmark in `practice/widgets/complexity/Bench.java` (run it with JDK 21; warm up first; take the median of several runs), save them to `practice/widgets/complexity/timings.json` with the machine and Java version, and have the engine read them from the catalogue data the build provides (add the file to `COURSE.files` through `tools/build.mjs` only if needed, with one line, and report it). Label them "Recorded on [machine], Java 21: your laptop will differ".

## How to test

`node tools/verify-widgets.mjs` passes for every engine, old and new. Then `node tools/build.mjs --dev` and, in Chromium via Playwright (scripts under `.work/`), open `#/dev/widgets` and check every new engine with each sample: the prediction flow with the keyboard only, the print snapshot, reduced motion, light and dark themes, 360 px and 1280 px wide, no console errors, axe-core clean (`@axe-core/playwright`).

## Your final message

Under 250 words: engines built, the verifier result, what you tested, anything the lead must change.

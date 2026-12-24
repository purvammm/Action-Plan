# Task: visualisers for recursion, linked lists, stacks and queues, heaps and the Java HashMap

You are extending the prediction-first visualisers of the "DSA Mastery in Java" app in `/projects/sandbox/Action-Plan` (branch `dsa-mastery-java-course`; do not commit, switch branches or push). The framework and the array and binary-search families exist and are verified. Read `docs/WIDGETS.md` (your main guide), `docs/APP-API.md` §1–§3 and the widget sections, `docs/ARCHITECTURE.md` §8–§9, `src/content/widgets.js` (the catalogue: engines and input formats), the course brief `docs/BRIEF.md` A8 (widgets 3–7), and the existing `src/app/widgets/array.js`, `binary-search.js` with their mirrors under `practice/widgets/`.

## What to build

All engines in the catalogue for these families, each with a Java 21 mirror, samples and verification exactly as `docs/WIDGETS.md` describes:

- `recursion` (7 engines: fib, climb, grid-paths, pow, merge-sort, subsets, permutations): the call stack with each frame's locals, return values flowing back up, the recursion tree, and a memo toggle that shows which subtrees memoisation removes.
- `linked-list` (5: reverse, merge, floyd, middle, remove-nth): nodes as boxes with `next` arrows, labelled `prev`, `curr` and `next` pointers, reversal and merge step by step, and Floyd's cycle detection with the distances that prove where the cycle starts (μ, λ and the meeting point).
- `stack` (5: valid-brackets, next-greater, histogram, window-max, two-stack-queue): the stack or deque drawn beside the array, pushes and pops counted to show amortised O(n).
- `heap` (5: insert, poll, heapify, lazy-deletion, top-k): the array and the tree side by side, sift-up and sift-down, heapify, and `PriorityQueue` with lazy deletion (stale entries skipped at the top).
- `hashmap` (2: put-get, integer-cache): how a key's `hashCode` becomes a bucket index (`h ^ (h >>> 16)` then `(n - 1) & hash`), collisions as chains, resizing at load factor 0.75 with the split of each chain into "lo" and "hi" lists, and the treeify thresholds explained (TREEIFY_THRESHOLD 8, UNTREEIFY_THRESHOLD 6, MIN_TREEIFY_CAPACITY 64: chains are treeified only when the table has at least 64 buckets, otherwise it resizes); the `Integer` cache trap (`Integer.valueOf` caches −128 to 127, so `==` on boxed values compares identity). **Check every internal detail against the JDK 21 source** (`java.util.HashMap`, `java.lang.Integer.IntegerCache`; the source is in the JDK's `lib/src.zip` under `/root/.local/share/mise/installs/java/corretto-21.0.13.1.2/`), and label simplifications on screen ("Simplified: tree bins are shown as a sorted list"). The mirror for `put-get` should reproduce the bucket indices that a real `java.util.HashMap` uses (verify with reflection on the `table` field in a test run, using `--add-opens java.base/java.util=ALL-UNNAMED`, or by recomputing the hash exactly as the JDK source does), and the integer-cache mirror must print real `==` results.

Files you own: `src/app/widgets/{recursion,linked-list,stack,heap,hashmap}.js`, `src/styles/widgets/{recursion,linked-list,stack,heap,hashmap}.css`, `practice/widgets/{recursion,linked-list,stack,heap,hashmap}/**`, additions to `practice/widgets/samples.json` for your engines only, and an appended section in `docs/WIDGETS.md` if you add shared parts. If the framework needs a small shared helper, add it in your own files; if a framework change is unavoidable, keep it backward compatible, re-run the full verifier, and list it in your report.

## How to test

`node tools/verify-widgets.mjs` passes for every engine (old and new). In Chromium via Playwright (`node tools/build.mjs --dev`, then `#/dev/widgets`): every new engine mounts with each sample, the prediction flow works with the keyboard only, the print snapshot works, reduced motion, light and dark, 360 px and 1280 px wide, no console errors, axe-core clean.

## Rules

No external libraries, no network, no `eval`, no inline handlers. Do not edit `src/content/widgets.js`; report any catalogue format that is unworkable.

## Your final message

Engines built, the verification result, what you tested, anything the lead must change.

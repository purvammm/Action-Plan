# Task: write a batch of core problem pages

You are one of several authors working in parallel on the "DSA Mastery in Java" course in `/projects/sandbox/Action-Plan` (git branch `dsa-mastery-java-course`; do not commit, switch branches or push: the lead integrates). Your batch of problem ids is in your prompt.

## Before you start

1. Read `docs/AUTHORING.md` completely. It is the contract; the validator enforces it.
2. Study the reference problem end to end: `src/content/problems/P0560.js`, `practice/problems/P0560/` (tests.json, Brute.java, Gen.java) and `practice/solutions/P0560/Solution.java`. Run `node tools/run-java.mjs --only P0560 --force` once and read `generated/java/P0560.json` and `.work/P0560/reference-run.txt` to see what the tools record.
3. Look at the other kinds: design `P0146`, driver `P0141`, checker `P0210`, judge-style `CSES1068`. For these four the tests and the reference already exist and pass; their page files are skeletons that only hold `wrong` versions. If one is in your batch, keep the tests and the reference (improve them if you must), and write the full page, keeping or improving the wrong versions.
4. For each problem, find its context in `src/content/outline.js`: its home module, the lesson that uses it as `first` (a guided first problem in Phases 0–2, an unguided 15-minute warm-up from Phase 3), or the practice, diagnostic, checkpoint or assessment session that lists it. For originals (`RS..`), the brief in `outline.originals` defines the problem: follow it, make the constraints precise, and write the statement and examples yourself.

## For each problem, in order

1. Write the reference solution (`practice/solutions/<ID>/Solution.java`, or `Main.java` for `kind: "stdin"`): the clean, idiomatic Java 21 an interviewer would want, with the invariant as a comment above the main loop and short comments only where they help. Add `Trace.row(...)` lines marked `// @trace` if the problem has a `trace` input.
2. Write `practice/problems/<ID>/tests.json` and the helpers it needs (`Gen.java` for perf tests and stress inputs; `Brute.java` when a simple brute force exists; `Hooks.java` for driver, checker, adapt or post hooks; `Custom.java` for custom judge-style checks). Write visible expected values by hand, from your own reasoning, before running anything. Cover the edge cases. Size perf tests at the real constraints so that a too-slow approach fails.
3. Write the page `src/content/problems/<ID>.js` with every field in AUTHORING §3.1. Use the official title exactly (`research/data/leetcode-catalogue.json`, `cses-catalogue.json`, `atcoder-dp-catalogue.json`). Write 2–4 wrong versions that learners really write, each with the smallest separating test; mark one `stress: true` when the problem has a stress test.
4. Run `node tools/run-java.mjs --only <ID>` and fix everything it reports. Then run `node tools/validate.mjs --only <ID>` and fix every error and every warning.
5. Move on. When the whole batch is done, run `node tools/run-java.mjs --only <all your ids>` and `node tools/validate.mjs --only <all your ids>` once more.

## Quality bar

- Faithful paraphrase of the contract (never copied), real clarifying questions with answers, a correctness argument a sceptical interviewer accepts, a step-by-step complexity derivation with Java collection costs, subgoal-labelled steps, an explain-aloud script that sounds like speech, hints that climb from direction to invariant to idea.
- British/Indian spelling and plain words (AUTHORING §1). Rail Saathi only for originals and examples you invent.
- Java 21 language level; `ArrayDeque`, `Integer.compare`, `lo + (hi - lo) / 2`, `long` for sums that can overflow.
- Every claim about output, timing or bugs comes from a real run; the tools record them, so do not type traces or outputs into the page.

## Rules

- Create or edit only files for your own ids: `src/content/problems/<ID>.js`, `practice/problems/<ID>/*`, `practice/solutions/<ID>/*`. Never edit tools, templates, the outline, the taxonomy, the widget catalogue, docs, or other authors' files.
- Keep runs small (`--only` with one or a few ids; the default of 2 parallel jobs). Other authors share the machine.
- If something outside your files blocks you (a tool bug, a wrong outline entry, a premium-only or renamed problem), work around it where you can and report it.

## Your final message

A short report: for each id, done or not (with the reason); which kinds and hooks you used; anything outside your files that needs the lead's attention.

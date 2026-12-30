# Task: QA part 1: example outputs, the build checks of A13, and heading order

Read docs/AGENT-BRIEF.md and docs/APP-ARCHITECTURE.md and follow them. Other agents are changing labs 2, 10, 11, 13 and
15a and the ragstep widget at the same time: do not edit those. For this task you own tools/run_examples.py,
research/example-outputs/*, the `after:` fields of lessons whose recorded output changes (src/content/mNN/lK.yaml, that
field only), tools/validate.py and tools/content_lib.py (only for part 3), and src/app/30-*.js to 39-*.js except
34-practice.js's stepper (only for part 4). B9 in research/COURSE-PROMPT.md is the standard.

1. **Stale outputs without running models.** Add `--check-stale` to tools/run_examples.py: for every runnable example
   and python try-it task, compute the code hash the way `--only-missing` does (tokens substituted, tests appended for
   try-its) and compare it with the stored record's `code_sha`; list the stale and missing records, exit non-zero if
   any. Run it.
2. **Re-run.** Run every deterministic example in compare mode, module by module (each tool call under 28 minutes), and
   re-run every stale or failing model-calling example with `--update` (model examples share the CPU with other agents'
   recordings; run them with `WITH_OLLAMA_PRIVATE=1` if your command starts its own server, and retry after a pause if
   one is killed). Where a re-recorded output no longer matches its lesson's `after:` text, correct the text so that
   every number and claim it makes matches the new output. A deterministic mismatch is a bug: find out why before you
   change anything. Record what ran, how long it took and every mismatch for the QA report (write the summary to
   research/qa/examples.md, a new file you own).
3. **The A13 build checks.** On a scratch copy of the repository under /root/.cache (never in the repository), plant a
   shut-down model id (`gpt-4o`) in a lesson, a retired service (GitHub Models) in a lesson, and a model id that is not
   in the matrix; confirm `tools/validate.py` fails on each and passes again without them, and that the same words inside
   "What changed in 2026" (src/content/changed.yaml) do not fail. If a check is missing, add it to the validator with a
   test. Record the results in research/qa/build-checks.md.
4. **Heading order.** The Practice, Flashcards, Projects, Interview and Reference hub pages skip from h1 to h3 (axe
   `heading-order`, moderate): fix the hierarchy without changing how the pages look, then run `tools/test_ui.sh`
   (Chromium and `--browser firefox`) and an axe scan of those pages at 1440×900 and 390×844 in both themes.

Validate with `tools/validate.py` (0 errors). Final report ≤ 250 words: stale and re-run counts, mismatches found and
how each was resolved, build-check results, test results.

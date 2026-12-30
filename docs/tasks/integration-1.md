# Task: integration fixes from the 29 December batch (app, build, facts, M12 checkpoint text)

Read docs/AGENT-BRIEF.md and follow it. You are acting for the integrator on the files listed below. Other agents are
building labs 12b, 15a and 15b at the same time (labs/m12-serve-route, labs/m15-*, src/content/m12/lab2.yaml,
src/content/m15/lab1.yaml and lab2.yaml, src/content/prompts/m12b.yaml and m15.yaml): never edit those, and if their
half-written files make the validator or a preview build fail, wait and retry rather than touching them.

You own for this task: src/app/*.js, src/styles.css, src/styles-learn.css, src/template.html, tools/build.py,
tools/content_lib.py, tools/validate.py, tests/ui/*, tests/unit/*.mjs and *.py (not tests/unit/widgets/*),
src/content/facts/*.yaml, src/content/m08/facts.yaml, src/content/m13/facts.yaml, src/content/m14/facts.yaml,
src/content/m14/l1.yaml (only for the overflow fix), src/content/m12/module.yaml (only the checkpoint changes below),
src/content/prompts/m12.yaml (only the new v14 entry) and src/content/interview/mocks.yaml.

1. Widget stepper (APP-ARCHITECTURE.md contract): `ctx.ui.stepper` must respect reduced motion (no auto-play
   animation, instant steps) and must not take over Space on every button inside a widget; keyboard shortcuts apply
   only when the stepper's own controls (or the widget's stepper region) have focus. Check the ragstep, tracer,
   injection and sampling widgets still work with the keyboard.
2. The simulator page (`#/practice/sim/<id>`) puts an h3 straight under its h1 (axe heading-order): fix the hierarchy.
3. `#/learn/m14/l1` is 426 px wide at a 390 px viewport (the UI suite's all-routes test): find the element and fix it
   (wrapping, the table or code container, or the content), then check every route at 320 and 390 px.
4. Size: the HTML is 6.7 MB; 18 `uv.lock` files are 2.33 MB raw and 0.71 MB gzipped, and their `[[package]]` blocks
   repeat across labs (0.22 MB gzipped when deduplicated). Store lock files in the embedded data as references to a
   shared, deduplicated block list, rebuild the exact text in the app wherever lab files are read (the lab page's file
   list and zip, the session screen, any other user), and assert at build time that every rebuilt file is byte-identical
   to the original. Add a unit test. Report the size before and after.
5. Facts, checked today against official pages (`checked: 2026-12-29`): research/RESEARCH-NOTES.md section 4 and its
   final notes list them. Update `ver.vllm` (0.36.0 reported), `ver.langchain4j` (1.25.1 shipped 28 December; lab 14
   pins 1.25.0, the lessons' version), the stale `m08.inspector.version` note, `hf.rerank` and `hf.guard` status and
   dates, and the date of OpenAI's per-key spend limits. Keep values the labs and lessons were tested with where they
   differ from the latest, and say both. Copy lab 14's "Facts relied on" (labs/m14-java-service-desk/README.md) into
   src/content/m14/facts.yaml where they are not there yet, and add lab 13's spend-cap fact (labs/m13-ship-it/README.md)
   to src/content/m13/facts.yaml. Grep lessons for literal version numbers that now contradict a fact and list them in
   your report (do not edit lessons other than m14/l1).
6. The Phase 4 checkpoint: apply labs/m12-checkpoint/MODULE-CHANGES.md to src/content/m12/module.yaml exactly (success
   item 4 and the model answer's paragraph 5), and add its `mitra-system.v14` prompt to src/content/prompts/m12.yaml
   with the template text identical to labs/m12-checkpoint/solution/prompts/mitra-system-v14.txt.
7. src/content/interview/mocks.yaml: add the six design ids from src/content/interview/designs.yaml to the system-design
   pool and the eight coding ids to the coding pool, after checking that the app's pool handling renders them.
8. Run `tools/test_ui.sh` (Chromium) and the unit tests, fix every failure in the files you own, and try to make
   Firefox launch for the suite (tools/dev/setup-sandbox.sh's node step reported missing host dependencies today); if it
   cannot be fixed without root, say why.

Validate with `tools/validate.py` (no errors from your files). Final report ≤ 250 words: what changed, the size before
and after, test results, facts changed, and lesson sentences that now contradict a fact.

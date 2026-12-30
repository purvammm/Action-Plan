# Build status

Integrator's tracker. Each unit is done by one agent that owns its files (docs/AGENT-BRIEF.md); task files are in
docs/tasks/. The integrator validates, builds, commits and pushes after every batch. Updated 30 December 2026, at
commit d94282c0.

Every area of the course is built. The course file, built from d94282c0, validates with 0 errors and 0 warnings:
15 modules, 110 sessions, 6,600 minutes; the browser suite passes 20 of 20 in Chromium and Firefox.

| Area | Done | Commits (2026) |
|---|---|---|
| Foundation | authoring contract, validator, example runner and exemplar lesson; synthetic corpus; app shell and learning screens; diagram renderer and highlighter; dated model matrix; facts, "What changed in 2026" and research notes R1 to R3; schemas, 75 emails and 1,590 tickets; fake Pravah API, agent scenarios, attack suite and incident traces; sandbox restore script and service wrappers | cf599c17, e501ccb6, e54c414e, 4175365b, 9980df13, a9c6d0c0 (23 Dec); 19a3c9e6, 72a48843, 4b0a4b0b, e6abc93f (25 Dec) |
| Build and checks | data embedded as gzip and base64; tokens in code and lab outputs; shared Ollama server and private servers for long runs; lock files stored as shared package blocks (6.72 to 6.03 MB); A13 validator checks, extended to labs, recordings and example outputs, with a 27-case unit test; `run_examples.py --check-stale` (0 of 195 stale); the labs' "Facts relied on" tables on Versions & sources (112 rows) | f62b1b97, d778ac1c, 7d501a24 (25 Dec); bf9ee474 (27 Dec); 606420ee, e536d5fb, 60f76349, 807515ea, 0121cd78, ba183667 (30 Dec) |
| Modules | M1 to M15: 78 lessons, module pages, quizzes, cheat sheets, 10 reviews and 5 checkpoints | 50249696 (M1, 23 Dec); 9dbd4ecb, c2e6135c, ba435169, e154c4bf, 790b609e, d2319a3a (M2 to M7, 25 Dec); 19656486, 0b9c045a, cb32e0df, 1b5f64f3 (M8 to M11, 27 Dec); 374019e2, 5d3c1173, 77767292, 0c32635c (M12 to M15, 28 Dec); text matched to later labs in 9e34f82b (29 Dec), fecfb8db, 54c73f5b, 60f76349, e6017728, 1b53c67e (30 Dec) |
| Labs | all 17 labs, and the checkpoint folders of M3, M6, M9 and M12 (the M15 checkpoint is the design mock in the app) | lab 1 50249696; lab 2 c658c9ad; lab 3 and M3 folder 36b95b00; lab 4 502439d2; lab 5 a1d5f105; lab 6 and M6 folder 16d5edfc; lab 7 637fa6a1; lab 8 9180127c; lab 9 and M9 folder 69150dc9; lab 10 a2467b0c; lab 11 27b6bf58; lab 12a 9e34f82b; lab 12b 4d1f44ec; M12 folder 51ecb3ee; lab 13 c73886fc; lab 14 4920e7ea; lab 15a e2d9d6c3; lab 15b 8b241f72 |
| Lab follow-ups | `llmkit` passes `num_ctx` and sends rules as the first developer message; lab 7's guard patterns; lab 11's B6 and its run with `qwen3.5:4b`; lab 10 gates `mitra-answer.v2` (blocked); lab 13 ships the gated v1 and prices with its own policy; lab 15a gates the shipped prompt and was re-frozen; lab 8's offline Inspector and lab 9's missing vectors, both from clean clones | f89487ee (25 Dec); 9b1b4c3f, 389308db (29 Dec); 6b0978c1, 57b474d0, c158f06a, dafd6085, c6295711, 0473f58f, 10b791c7, 524cd122, 29136792 (30 Dec) |
| Widgets | all 10: tokeniser, sampling, costcalc, gpucalc, embedmap, chunking, scorecard, ragstep (31 of 31 variants recorded), tracer, injection | db5b2cde (23 Dec); f07e9964, 62b72920, 7d0bcd0d, 170c5810, 3dd08b3d (25 Dec); 709de2e5, 2f194624, 50304412, 0686af5c (30 Dec) |
| Interview | 216 questions in parts A to F (all 36 must-include), 11 drills and 10 system designs; mock formats with the 8-dimension rubric and 9 STAR prompts; AIP-C01 page with 30 practice questions; part G (6 design exercises, 8 coding tasks) | 54a9ce8b (25 Dec); 264dbde2, aff2fc24, 6ca55d5c (28 Dec); 711c2a47, 2caf187e (29 Dec); b32ec896 (30 Dec) |
| Reference and projects | glossary of 295 terms, 111 commands in 16 groups, design-review and launch checklists, prompt library (39 prompts, added with their modules and labs), project pages P1 to P4 | 4fc06c13, b6f6f25a (28 Dec); 17e6b14c (29 Dec) |
| Research | `research/RESEARCH-NOTES.md`: sources with dates, the A12 checklist, 34 differences from the course prompt; facts re-checked on 30 Dec; section 7 (changes from 29 to 30 Dec) | 919bec5a, ea2ef23f, c6d8fae4 (30 Dec); section 7 in this batch |
| QA | B9 browser suite in Chromium and Firefox (`tools/test_ui.sh`); full example check (106 runs without models, 5 M9 examples re-recorded); QA scripts for screenshots, performance, print and axe on every route; app fixes for headings, tables, print, Tab order and the trace viewer's keys | b4f6d98c (27 Dec); e7b15824 (28 Dec); 4339dd81 (29 Dec); f5c4a259, 41ce19a8, 60f76349, bc08d618, 37160dd8, 0686af5c, 58b61669, 6b97f4bd, d94282c0 (30 Dec); `QA-REPORT.md` |
| Course file | rebuilt with 110 sessions, all labs and all widgets: 6,465,679 bytes, built from d94282c0 | committed with the docs (30 Dec) |
| Docs | `README.md`, `QA-REPORT.md`, research-notes section 7, this tracker | committed with the course file (30 Dec) |

## Open: cannot be done in the build sandbox

The sandbox has no hosted API keys, no GPU, no Docker, no cloud account, no Windows, macOS or WebKit, and one tool
call ends at 30 minutes. `README.md` section 8 gives the measured details.

1. Hosted `--live` runs, and the measured spend of a full live run under the USD 10 cap (A13).
2. Lab 12a's QLoRA notebook and lab 12b's vLLM notebook on a T4, with the GPU minutes.
3. The `compose.yaml` files, lab 13's Docker image, lab 14's Testcontainers tests, and a real Cloud Run deploy and
   teardown (only a simulated cloud CLI ran).
4. The 30-minute soak test: 25.0 minutes fitted, so lab 15a's checklist stays at 22 of 26.
5. The 5-minute demo video.
6. `verify.sh` and `verify.ps1` on Windows 11 with WSL 2 and on macOS; the app in Safari and the hosted copy on an
   iPhone.
7. Human labels for the judges of labs 6 and 10, and a mock interview with a person (lab 15b).
8. Langfuse ingest of the GenAI spans (only Phoenix was tested).

## Open: needs more compute time than the build had

- Lab 10's full 150-item golden set (62 items recorded), which decides `mitra-answer.v2`, now an open pull request.
- P3's 100 randomised runs, the project's held-out test.

## Small follow-ups (not blocking)

- Give lab 13 an `out` setting, like the Phase 4 checkpoint's `CHECKPOINT_OUT`, so two capstone releases can run at once.
- Three stored example outputs keep a Hugging Face Hub warning in their stderr from their original runs (QA-REPORT.md,
  section 9.5); re-record them the next time their lessons change.

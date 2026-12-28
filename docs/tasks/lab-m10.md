# Task: lab builder for lab 10 "Eval gate" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M10 lessons (src/content/m10/*.yaml:
the pytest gate, judge calibration, bootstrap, promptfoo), lab 6 (labs/m06-pravah-mitra-v1: the system under test,
its judge and fixtures), the scorecard widget's recording (research/recordings/scorecard.json) and
labs/data/pravah/golden-set.jsonl (150 items; slices answerable 60, unanswerable 25, safety-critical 25, hindi 20,
hinglish 20) and DATASETS.md.

You own labs/m10-eval-gate/, src/content/m10/lab1.yaml, src/content/prompts/m10.yaml.

Syllabus (A6 M10 lab): a 150-item golden set (answerable, unanswerable, safety-critical, Hindi and Hinglish slices),
a judge calibrated on 40 human labels with kappa reported, and a GitHub Actions workflow that fails when faithfulness
or task success drops; done when a deliberately worse prompt fails CI and the current one passes.

Notes:
- Compute budget: at most about 4 hours of local-model time across all your tool calls. Grade with deterministic
  checks wherever they are reliable (declines on unanswerable items, required safety instructions, language of the
  reply, citation checks), and use the LLM judge only where meaning must be judged; cache every model call by a hash
  of its input; use {{model:local.tiny}} where quality allows and say so. Record with `WITH_OLLAMA_PRIVATE=1
  with-ollama ...`, keep each tool call under 28 minutes, make runs resumable.
- Labels: there is no human annotator in the build sandbox. The 40 calibration labels you write are an AI's labels;
  say so in the lab and in the report, and make the lab's first step the learner replacing them with their own (the
  scorecard widget teaches this).
- The gate: one command (`make gate`) that CI runs: replay or run the suite, compute per-slice task success and
  faithfulness with paired bootstrap intervals against a stored baseline, and exit non-zero on a drop beyond the
  threshold. Show both outcomes for real: the current prompt passes, a deliberately worse prompt fails.
- GitHub Actions: `.github/workflows/eval-gate.yml` inside the lab folder (learners copy it to their repository),
  caching model calls, pinned action versions (lesson 10.5 lists the current ones). It cannot run here (no runner);
  lint it for real if you can (for example `go install github.com/rhysd/actionlint/cmd/actionlint@latest` with
  GOBIN under /root/.cache), and run the gate script locally exactly as the workflow does.

Validate with `tools/validate.py --module m10 --strict` (must pass). Final report ≤ 250 words with measured numbers.

# Task: module writer for M10 "Evaluation-driven development"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m10/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m10/ except lab files: l1.yaml … l5.yaml, module.yaml, facts.yaml.

Lessons (A6 M10): 10.1 The eval loop (error analysis first; assertions, reference-based, rubric-based and
pairwise evals; offline vs online; what to measure for extraction, RAG and agents; the cost of evals);
10.2 Golden datasets (sources, coverage and slices, adversarial and unanswerable items, labelling guidelines,
inter-annotator agreement, versioning, keeping test items out of prompts); 10.3 Metrics and statistics (exact
match, F1, ROUGE and its limits, task success, groundedness, refusal correctness, latency and cost; sample sizes,
bootstrap confidence intervals, comparing two systems on the same items); 10.4 LLM-as-judge (rubric design,
pointwise vs pairwise, reference-guided judging, position, verbosity and self-preference bias, calibration
against human labels with Cohen's kappa, pinning the judge model and prompt, judge drift; embed
{{widget:scorecard}} in "How it works" — the widget exists: src/widgets/scorecard.js with real recorded data in
research/recordings/scorecard.json); 10.5 Eval tooling and CI (a pytest harness, Ragas, promptfoo — part of
OpenAI since 2026, still open source — DeepEval and Inspect AI as awareness, Phoenix or Langfuse experiments;
gating pull requests, caching model calls, variance, online signals, canary and A/B releases). Closing session:
review. Lab "Eval gate" (P4) is built by a lab builder: call it lab 10.

Notes:
- Real data and runs: labs/data/pravah/golden-set.jsonl (150 items, slices answerable/unanswerable/
  safety-critical/hindi/hinglish), the scorecard recording (80 real answers under two prompt versions with judge
  verdicts: judge passes v1 28/40 and v2 30/40; paired bootstrap 95% CI −10 to +20 points), lab 3's measured
  extractor numbers (labs/m03-extractor/prompts/CHANGELOG.md and fixtures/README.md). Run bootstrap, kappa,
  McNemar-style discordant-pair counts, position-bias swaps and judge calls with local models through Ollama
  ({{model:local.small}} as judge; keep runs short). promptfoo can run with `npx promptfoo@latest` against Ollama
  if it works offline here; run it for real or mark `run: none` with a reason. Show a GitHub Actions workflow as
  YAML (illustrative unless you can run it locally with a runner such as `act`; do not install heavy tools).
- Facts: versions.yaml (ver.ragas, ver.promptfoo, promptfoo.status, ver.deepeval, ver.inspect_ai, ver.phoenix,
  ver.langfuse) and changed.yaml ({{changed:openai-evals}}, {{changed:promptfoo-openai}}); add m10 facts verified
  on official pages.
- Earlier modules: M6 lesson 6.3 implemented Ragas-style metrics in code; link back, do not repeat.
- Prepare for must-include questions 26 (build a golden dataset for a new feature from nothing) and 27 (judge
  biases and calibration). Story: after the pre-Diwali rush, every change to Pravah Mitra must prove it does not
  regress. Cheat sheet: eval statistics.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

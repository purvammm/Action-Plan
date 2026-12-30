# Task: lab builder for lab 15a "Capstone release" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. If labs/m15-capstone-release/ or
src/content/m15/lab1.yaml exist from an interrupted attempt, review them and continue.

You own labs/m15-capstone-release/, src/content/m15/lab1.yaml and, only if the lab adds versioned prompts,
src/content/prompts/m15.yaml.

Syllabus (A6 M15 lab 1): freeze the capstone, run the eval, security and load suites, write the README and
architecture diagram, and record a 5-minute demo; done when every item on the P4 release checklist is ticked.

Read first: src/content/projects/p4.yaml (features, milestones, acceptance, rubric, `readme_template`, `publish`: this is
the release checklist), A9 P4 and A13 in research/COURSE-PROMPT.md, src/content/m15/module.yaml and lessons 15.1 and
15.4 (what a deep dive asks of the release artefacts), src/content/reference/checklists.yaml (design-review and launch
checklists), and the labs P4 is built from, all committed: lab 10 (labs/m10-eval-gate: `make gate`, the hotfix
regression), lab 11 (labs/m11-break-and-defend: the attack suite and false refusals; B6 is the final build), the Phase 4
checkpoint (labs/m12-checkpoint: prompt v14, the ingestion and output fixes, the cost gate, INCIDENT.md), lab 12a
(labs/m12-small-model), lab 13 (labs/m13-ship-it: the service, `soak.py`, Phoenix, the cost dashboard, `preflight.py`,
`deploy.sh` and `teardown.sh` with the simulated cloud CLI, `router-policy.yaml`) and lab 14
(labs/m14-java-service-desk). Lab 12b (labs/m12-serve-route) is being finished in parallel: read it if it is there, but
do not depend on it; when `labs/m12-serve-route/routing/router-policy.yaml` exists, the release uses it as the routing
policy, otherwise lab 13's default, and the manifest records which.

Build:
- A freeze step that writes a release manifest: the git commit and whether the tree is dirty, the version and SHA-256 of
  every prompt, the routing policy, the model keys with their Ollama digests, the price table's date, and the hashes
  of the fixtures and lock files the suites use. A release whose inputs changed after the freeze is refused.
- One command (`make release` and a Python entry point; `verify.sh` calls it with a short soak) that runs, against the
  frozen inputs: lab 10's gate for the current prompt (must pass) and the hotfix (must fail); lab 11's suite for the
  final build (attack success, false refusals end to end with N and the model, and the layers' own refusals); the Phase 4
  checkpoint's cost gate on the frozen prompt; lab 13's soak test against the replay back end (`--minutes` with a default
  of 30) and the service tests; lab 13's preflight and the simulated deploy-and-teardown check; lab 12b's routing
  report when present; optionally (`--with-java`) lab 14's tests. Each suite writes a report under `release/reports/`;
  the command reuses the labs by import or subprocess, never by copying their code.
- A checklist checker for the P4 release checklist (p4.yaml acceptance and publish items plus the readme_template
  sections): automatic where a real check exists (reports present, newer than the manifest and passing their bars; the
  README has every section and no `[X]`-style blanks left; the diagram exists and is referenced; at least three
  decision records; a runbook with cost-spike and injection steps; known limitations), and "Self-checked" items the
  learner confirms in a small file (for example the demo video's link). It prints every item as ticked or open and ends
  with PASS only when all are ticked.
- The release artefacts as the learner's capstone repository would hold them: a README generated from the reports'
  numbers (never typed by hand) following p4.yaml's readme_template, an architecture diagram (SVG, readable on GitHub
  in light and dark), short decision records drawn from what the labs measured (for example pgvector rather than a
  dedicated vector database, the reranker measured and not shipped, the router policy, approval in the app, the replay
  back end for soak tests), a runbook, known limitations, and a 5-minute demo script with timings that shows one failure
  being caught (the gate blocking the hotfix, or an injection stopped), plus a `demo.sh` that runs those steps in the
  terminal for screen recording.
- Run the full release here for real: the longest soak that fits in one tool call (about 25 to 27 minutes, with the
  service started inside the same call), and record the actual duration next to the 30-minute target. The demo video
  cannot be recorded here: say so, and leave that item open in the reference run with the reason. Report every bar
  that is not met as not met (for example false refusals with {{model:local.tiny}}), with N.
- `verify.sh` and `verify.ps1`: offline, under about 10 minutes, PASS for the solution with the reference self-check
  file, FAIL for `--starter` (an unfilled README and no self-checks); `expected-output.txt` from a real run.
- If the release finds a defect in an earlier lab, do not edit that lab: describe it exactly in your final report.

Validate with `tools/validate.py --module m15 --strict` (an error about the second lab page, lab 15b, may remain until
that lab lands) and run verify both ways and with pwsh. Final report ≤ 250 words with the release's measured numbers
and the checklist's ticked and open items.

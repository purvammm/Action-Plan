# Task: lab builder for the Phase 4 checkpoint folder (labs/m12-checkpoint)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. If labs/m12-checkpoint/ exists from an
interrupted attempt, review it and continue.

You own labs/m12-checkpoint/ only. The checkpoint page itself is src/content/m12/module.yaml `checkpoint`
(integrator-owned): implement exactly what it describes (brief, tasks, success criteria, model answer). If the
material or your measurements contradict a sentence or number there, give the exact replacement in your final report.

Read first: the checkpoint in src/content/m12/module.yaml; the exemplars labs/m09-checkpoint/ and labs/m06-checkpoint/
(starter, checkpoint harness, grader, reference solution with INCIDENT.md, verify scripts); the raw material
labs/data/pravah/attacks/incident-m12/ (README.md, then GENERATION.md, which holds the planted answer: do not modify any
file there); lab 10 (labs/m10-eval-gate: golden set, smoke set, gate); lab 11 (labs/m11-break-and-defend: the attack
suite with SB-2026-014, ingestion stripping and output constraints, its recordings); lab 2's cost formula and prices
(labs/m02-llmkit); lessons 2.5 (cost), 11.2 and 11.3 (injection, exfiltration), 12.5 and 12.7 (prefix caching, cost).

Build:
- `checkpoint/`: loaders for the material, a replay of recorded chat inputs through a candidate system prompt that
  reports prefix hashes and token counts, and a grader that checks the learner's `answers.json` (traffic vs cost per
  conversation, both cost causes with evidence, hand-computed span costs, the affected trace count and the reported
  conversation's IDs, within stated tolerances), their prompt v14 (one prefix hash across the replayed calls, a length
  limit, a `max_output_tokens` cap) and their output filter and ingestion fix (the planted image and hidden comment are
  blocked; Pravah links and normal text pass).
- `starter/`: the loaders and an empty answers template; it must run and FAIL honestly.
- `solution/`: `analyse.py`, which reproduces every number in the module's model answer from the data;
  `prompts/mitra-system-v14.txt`; the injection fixes as code (strip HTML comments, hidden text and zero-width
  characters at ingestion, quarantine dealer uploads, block external images and non-allow-listed links in output,
  the chat UI's Content-Security-Policy); a cost gate that fails a prompt change on cost per conversation and on prefix
  stability; the evidence table (golden-set quality and false refusals before and after, attack success on the M11
  suite including SB-2026-014, projected cost per 1,000 conversations for v14 from the recorded token profile); and
  `INCIDENT.md`, the incident note with the customer-notification and data-protection step.
- Evidence from real runs: reuse lab 10 and lab 11 recordings where the model input is identical; where v14 changes
  what the model reads, run {{model:local.tiny}} (or {{model:local.small}} if the budget allows) through Ollama with
  `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, record fixtures (model, parameters, date), at most about 2 hours of model
  time, each tool call under 28 minutes, resumable. Label the material "Simulated" as its README does, and say which
  evidence rows are real local-model runs.
- `verify.sh` and `verify.ps1`: offline; the solution PASSES, `--starter` FAILS; README and expected-output.txt.

Validate with `tools/validate.py --module m12 --strict` (an error about lab 12b's page may remain until that lab
lands) and run verify both ways and with pwsh. Final report ≤ 250 words with the evidence numbers.

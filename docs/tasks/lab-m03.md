# Task: finish lab 3 "Service-request extractor" (P1) and build the M3 checkpoint folder

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M3 lessons
(src/content/m03/*.yaml, module.yaml incl. its `checkpoint`), labs/m02-llmkit/README.md (llmkit API) and
labs/data/pravah/DATASETS.md (emails, labels, splits, schemas).

You own labs/m03-extractor/, labs/m03-checkpoint/, src/content/m03/lab1.yaml, src/content/prompts/m03.yaml.

## State (built by the integrator; review, keep, finish)

- `prompts/extractor.v1.md`, `v2.md`, `v3.md` (front matter: id, version, examples, calendar) and `CHANGELOG.md`.
- `solution/extractor/`: `data.py` (paths, loaders), `prompt.py` (field guide generated from the Pydantic model,
  calendar, message rendering with three dev emails as worked examples), `rules.py` (language detector and
  deterministic policy rules), `extract.py` (schema-constrained call through llmkit, rules, validation with the
  received date as context, repair loop showing the model its validation errors, `unknown` path), `evaluate.py`
  (field accuracy overall/per field/per language, repairs, unknown path, p50/p95 latency, tokens, USD per 1,000
  emails at hosted prices; `--record` and `--replay` of answers keyed by prompt|model|email|attempt).
- `pyproject.toml` (llmkit as a path dependency). Run from `solution/` with
  `PYTHONPATH=.:../../m02-llmkit/solution/src` or through uv.
- `fixtures/responses.jsonl`: 59 real answers from {{model:local.small}} (temperature 0, seed 7, num_ctx 8192,
  Ollama 0.40.25, 25 Dec 2026) for extractor.v3 on all 57 non-example emails. Replay result:
  field accuracy 91.8% (en 92.0, hi 92.1, hinglish 91.5); invalid results passed on 0; first answers invalid 2,
  repaired 2, unknown path 0; latency p50 34.8 s, p95 50.0 s; 3,515 input and 203 output tokens per email;
  USD per 1,000 emails at hosted prices 1.56 (Gemini 3.5 Flash-Lite) and 0.45 (GPT-6 Luna).
  Weakest fields: human_reason, issue_category, needs_human, preferred_date.

## To do

1. Record more real data (append to fixtures/responses.jsonl with `--record`): extractor.v1 and v2 on the
   first 10 dev emails (for the CHANGELOG's numbers), and v3 with {{model:local.tiny}} on the test split (the P1
   acceptance asks for latency and cost for two models). Each local.small call takes about 35 s on CPU; keep each
   tool call under 28 minutes (`timeout 1650`); `--record` resumes. Update CHANGELOG.md with the real numbers.
2. Tests (pytest, no model): repair loop (fake client: invalid JSON, then valid; the second request contains the
   validation errors), unknown path (three invalid answers give a valid fallback with needs_human), rules, the
   language detector on dev emails, prompt rendering (calendar present; examples are dev emails; no test email is
   ever used as an example), and an offline replay of extractor.v3 that must reach ≥ 0.90 field accuracy with zero
   invalid results.
3. Starter (`starter/extractor/`): numbered steps for the learner (prompt v3 rendering with calendar and examples;
   repair loop; unknown path; two or three policy rules); `raise NotImplementedError("Step N: ...")`.
4. `Makefile` (`make eval`, `make eval SPLIT=dev PROMPT=v2`, `make test`, `make replay`), `verify.sh` and
   `verify.ps1` (default: tests + offline replay of the solution, PASS/FAIL; `--starter`: tests on the starter,
   then a live eval of the learner's prompt on the test split with the local model; say how long it takes),
   `.env.example`, `uv.lock`, `README.md`, `fixtures/README.md`, `expected-output.txt` (real).
5. Lab page `src/content/m03/lab1.yaml` (AUTHORING §4.3; tokens for model IDs, never literal IDs in prose) and
   prompt library `src/content/prompts/m03.yaml` (extractor.v1–v3, identical text to the files, changelog, tests).
6. `labs/m03-checkpoint/`: the Phase 1 practical from src/content/m03/module.yaml `checkpoint` (roadside-assistance
   emails: learner writes a schema, a new prompt version and tests in 45 minutes). Starter folder with the brief,
   the dev emails, a grader script that scores the learner's predictions against
   labs/data/pravah/emails/roadside-labels.jsonl, verify scripts and a reference solution. Never ship the
   RoadsideRequest answer key in the starter; check the module's checkpoint text matches what you build.

Validate with `tools/validate.py --module m03 --strict` (must pass). Final report ≤ 250 words with the measured numbers.

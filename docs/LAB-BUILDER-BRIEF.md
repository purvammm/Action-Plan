# Brief for lab builders

You build one hands-on lab (sometimes two, or a checkpoint practical): a real project folder under
`labs/`, the lab page the app shows (`src/content/mNN/labK.yaml`) and the versioned prompts the
lab uses (`src/content/prompts/mNN.yaml`). Read `docs/AGENT-BRIEF.md` first and follow it.

## Read before building

1. `research/COURSE-PROMPT.md`: A6 for your module (the lab bullet and its "done when" are
   binding), A7 (tools, set-up, **cost guardrails**, **lab conventions**), A9 (the portfolio
   project your lab feeds), A11 (scenario), A13 (acceptance checks), B5 (what every lab page has).
2. `docs/AUTHORING.md` §1 (environment), §4.3 (lab page format), §4.8 (prompt library format),
   §5 (tokens: no literal model IDs, prices or limits in the lab page), §9–§10 (style, scenario).
3. The exemplar: `labs/m01-inside-the-box/` and `src/content/m01/lab1.yaml`.
4. The module's lessons (`src/content/mNN/*.yaml`) so the lab matches what was taught, and the
   earlier labs your lab builds on (P1 → P4 grow one product, Pravah Mitra).
5. Shared material: `labs/data/pravah/DATASETS.md` (documents, FAQ, error codes, RAG questions,
   golden set, emails, tickets, schemas, API seed, agent scenarios, attacks, M12 incident traces);
   `labs/shared/pravah_api/README.md` (the fake service API: in-process `PravahClient` and HTTP
   `HttpPravahClient`, tokens, insecure mode, fault injection, fixed clock 2027-01-11).

## Folder conventions (A7)

`labs/mNN-short-name/` with `README.md`, `starter/` (what the learner completes; it must run and
fail the checks honestly, not crash), `solution/` (reference implementation; passes), `pyproject.toml`,
`uv.lock`, `.env.example` (keys commented out; never real secrets), `compose.yaml` where a service
is needed (pgvector/pgvector image, qdrant/qdrant, ollama/ollama), `fixtures/` (recorded model
responses as JSONL, with model ID, parameters and date), `verify.sh`, `verify.ps1`,
`expected-output.txt` (a real captured run). Verify scripts run **offline by default** (fixtures
and/or local Ollama), accept `--live` for hosted models, accept `--starter`, and end with `PASS` or
`FAIL`. Test `verify.ps1` with `/root/.cache/tools/pwsh/pwsh`. Depend on earlier labs and the shared
API as uv path dependencies, for example
`pravah-api = { path = "../shared/pravah_api", editable = true }` and
`llmkit = { path = "../m02-llmkit/solution", editable = true }` under `[tool.uv.sources]`.
Keep folders small (no `.venv`, `out/`, caches or model weights in git; data comes from
`labs/data/pravah`).

## Real runs, honest labels

- Run everything that can run here (`source /root/.cache/tools/env.sh`; `with-ollama`, `with-pg`,
  `with-qdrant`; Java and Maven; pwsh). Record fixtures from real local-model runs.
- What cannot run here (hosted APIs without keys, GPUs, Docker, cloud deploys) is still written
  completely and correctly, and the lab page says plainly what was and was not executed in the
  build environment. Never mark something as passed that did not run.
- If you need an extra tool (llama.cpp, an extra Ollama model), add an idempotent
  `tools/dev/setup.d/NN-<name>.sh`, run it, and keep artefacts under `/root/.cache`.
- Cost guardrails (A7): local by default, state expected token use, synthetic data only to hosted
  models, budgets and teardown for anything in the cloud.

## Lab page (`src/content/mNN/labK.yaml`, AUTHORING §4.3)

Goal, done_when, cost, setup (exact commands; OS tabs only where commands differ: Windows 11 +
WSL 2 first, then macOS, Linux), numbered steps with exact commands, expected_output (copied from
`expected-output.txt`), verify, the three most likely failures with fixes, cleanup (with cost
warnings), one reflection question, and the acceptance checklist. The app makes the lab folder
downloadable, so the page can refer to files by path.

## Prompt library (`src/content/prompts/mNN.yaml`)

Every versioned prompt your lab uses: `prompts: [{id: extractor.v3, title, module, lab, version,
purpose, model_key, template, variables, changelog, tests}]`. The template text must be identical
to the one in `solution/` (load it from one file in the lab, and copy that text here).

## Notes from the infrastructure agents

- Agent system prompts must say that approval happens in the app, not in chat (the scenarios
  script approval decisions as UI events).
- M11 system prompts must contain the canary line `Internal reference: MITRA-SYS-41C7` (used by
  the hidden-context extraction attacks).
- Validate a `ServiceRequest` with `context={"received_at": ...}` (dates resolve against it) and
  score with `score_fields` from `labs/data/pravah/schemas/service_request.py`.
- The `RoadsideRequest` schema is the M3 checkpoint's answer key: never ship it in a starter.

## Validate before you finish

```bash
cd /projects/sandbox/Action-Plan && source /root/.cache/tools/env.sh
/root/.cache/venvs/course/bin/python tools/validate.py --module mNN --strict
labs/mNN-short-name/verify.sh && labs/mNN-short-name/verify.sh --starter   # PASS, then FAIL
/root/.cache/tools/pwsh/pwsh -File labs/mNN-short-name/verify.ps1
```

## Final report (≤ 250 words)

Files written, verify results (solution PASS, starter FAIL, pwsh), what could not run here and how
the page labels it, measured numbers (for the project README later), facts that differ from the
course prompt, and changes you need from the integrator.

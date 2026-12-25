# Brief for module writers

You write one module of the course: its lessons (`src/content/mNN/lK.yaml`), its module page
(`src/content/mNN/module.yaml`) and optional module facts (`src/content/mNN/facts.yaml`). Lab
pages (`labK.yaml`) and lab folders belong to lab builders; interview-bank questions are written
later by other agents. Read `docs/AGENT-BRIEF.md` first and follow it.

## Read before writing

1. `research/COURSE-PROMPT.md`: A1–A4 (voice, learner, outcomes), **A6 for your module** (the
   lesson list is binding: one lesson file per bullet, in order, ids `mNN-l1`…), A7 (tools),
   A8 (widgets that belong in your lessons), A10 (must-include questions your lessons must prepare
   for), A11 (scenario, story beat, cheat sheets), A12/A13 (facts to verify, acceptance checks),
   B4 (lesson anatomy), B5 (practice and feedback), B8 (content quality).
2. `docs/AUTHORING.md` in full: formats, tokens (§5), real examples (§6), diagrams (§7), style
   (§9), scenario (§10), validation (§11).
3. Exemplars of the expected depth: `src/content/m04/l3.yaml`, `src/content/m01/l4.yaml`,
   `src/content/m01/module.yaml` (module page with quiz, review, cheat sheets).
4. Dated facts you can cite with `{{fact:key}}`: `src/content/facts/*.yaml` (providers,
   versions, regulation, OWASP), `src/content/changed.yaml` (`{{changed:id}}`), the model matrix
   (`src/content/matrix.yaml`, `matrix-local.yaml`). Use `grep -n "key:"` to list keys. Add
   anything else you rely on to `src/content/mNN/facts.yaml` (keys start with `mNN.`), verified
   on official pages with web_fetch today.
5. Shared data you may use in examples (as `./data/...` when examples run):
   `labs/data/pravah/` (see `DATASETS.md` and `README.md` there).
6. Earlier modules, to avoid repeating them and to link back: `src/content/m01/`, and any
   other `src/content/mNN/` that already exists.

## What good looks like

- Every lesson has every part of AUTHORING §4.2, in order, at the depth of the exemplars
  (2,000–3,000 words; "How it works" 700–1,500 words with `###` subheadings and at least one
  diagram where a picture helps).
- Worked examples are real: `run: python|shell|sql|java` executed by `tools/run_examples.py`,
  outputs never pasted into YAML, `after:` written from the real output. Model calls go to local
  models through Ollama (`services: [ollama]`, `model:` + `params:` on the tab, temperature 0
  and a seed, short outputs). Hosted-only code (needs a key) is `run: none` with `reason:`; give
  it a runnable local twin in another tab when you can (for example the same OpenAI SDK code
  against Ollama's compatible endpoint).
- Try-it tasks are auto-checkable wherever a real check exists; `python` tasks for small pure
  Python exercises (their `solution` + `tests` are executed by the runner).
- Pravah Mitra runs through everything (AUTHORING §10), with your module's story beat from A11.
- No model IDs, prices or rate limits in prose or code except through tokens. No retired names
  outside `changed.yaml`. British/Indian spelling. No placeholders, no filler, no hype.
- `module.yaml`: intro, objectives, story, summary, the cheat sheet(s) assigned to you below,
  2–5 references, a 10–15 question quiz (≥ 2 multi, ≥ 1 order, ≥ 1 match, ≥ 2 short; every
  option has a `why`), and the closing `review` or `checkpoint` (AUTHORING §4.1).

## Cheat sheets by module (A11)

M2 provider API comparison (request shape, streaming, structured outputs, caching, batch);
M3 prompt patterns and the JSON Schema subset; M4 HNSW, IVF and pgvector SQL; M5 chunking
recipes and retrieval metrics; M6 RAG debugging checklist; M7 tool design and agent loops;
M8 MCP; M9 LangGraph; M10 eval statistics; M11 OWASP Top 10 for LLM Applications 2026 and PII
patterns; M12 LoRA and QLoRA settings, and vLLM flags and quantisation formats; M13
OpenTelemetry GenAI attributes, and FastAPI SSE and Docker commands; M14 Spring AI and
LangChain4j; M15 the AI system design method.

## Running examples

```bash
cd /projects/sandbox/Action-Plan && source /root/.cache/tools/env.sh
/root/.cache/venvs/course/bin/python tools/validate.py --module mNN
/root/.cache/venvs/course/bin/python tools/run_examples.py --module mNN --update --only-missing
/root/.cache/venvs/course/bin/python tools/validate.py --module mNN --strict
```

The runner starts Ollama, PostgreSQL and Qdrant itself when an example declares them. Other
agents share the machine (8 CPUs, 30 GB RAM): prefer `local.tiny` where answer quality does not
matter, keep generations short, run your module's examples in one call, and retry once after a
pause if a run is killed (exit 137) or times out.

## Final report (≤ 250 words)

Files written, validator result (`--strict`), number of examples run, facts that differ from
the course prompt, anything you could not do, and changes you need from the integrator.

# M3 checkpoint · Extend the extractor to roadside-assistance emails

The practical half of the Phase 1 checkpoint (45 minutes): Pravah Assist's dispatch team receives roadside emails in
English, Hindi and Hinglish and wants one validated record per email. You write the schema, a new versioned prompt,
the repair loop with an emergency route to a person, and offline tests, working on five dev emails and running the
ten test emails once. Start with [`starter/BRIEF.md`](starter/BRIEF.md).

**Done when** `./verify.sh --starter` prints `PASS`: the contract tests and your own tests pass offline, your one run
on the test split has been graded, and your prompt's changelog holds the measured results.

## Layout

| Path | What it is |
|---|---|
| `starter/BRIEF.md` | The situation, the intake contract, the 45-minute plan, the tasks and the success criteria |
| `starter/data/` | The five dev emails and the dispatch team's records for them (copies of `labs/data/pravah/emails/`) |
| `starter/roadside/` | Your package: data loading, prompt rendering and the evaluation script are done; `schema.py` (task 2) and `extract.py` (task 4) are yours |
| `starter/prompts/roadside/` | Where your `1.0.0.yaml` goes (task 3; the format is in its README) |
| `starter/tests/test_mine.py` | Your offline tests (task 5) |
| `tests/` | Contract tests that run on either package: intake fields, portable schema, the team's own records validate, priority enforced by a validator, a versioned prompt with an owner, a block customer text cannot close, a bounded loop, emergencies to a person |
| `grade.py` | Scores predictions against `labs/data/pravah/emails/roadside-labels.jsonl`: exact match per field after normalisation, `location` by keywords; for the test split it names wrong fields without printing expected values |
| `solution/` | A reference solution with its own tests and recorded answers; not part of the app's download |
| `verify.sh`, `verify.ps1` | PASS or FAIL: the reference by default, yours with `--starter`, a hosted dev run with `--live` |

It depends on `../m02-llmkit/solution` (uv path dependency) and `../data/pravah`. The schema reuses the normalisers
in `labs/data/pravah/schemas/service_request.py`; the starter never imports the course's own `RoadsideRequest`
answer key.

## Run it

```console
$ cd ~/pravah/labs/m03-checkpoint
$ uv sync
$ ./verify.sh                    # the reference, offline: PASS
$ ./verify.sh --starter          # yours: FAIL until the tasks are done (see starter/BRIEF.md)
```

## The reference run (25 December 2026)

`roadside@1.0.0` with `qwen3.5:4b` through Ollama 0.40.25 on CPU, temperature 0, seed 7:

| Split | Emails | Field accuracy | Answers | Schema violations | Repaired | To a person |
|---|---|---|---|---|---|---|
| dev | 5 | 95.0% | 5 | 0 | 0 | 0 |
| test, run once | 10 | 91.2% | 11 | 0 | 1 | 2 emergencies |

The weakest field is `city` (60% on dev, 50% on test): the model did not know which city a locality such as
Kukatpally or Silk Board belongs to. Two test records copied the example vehicle ID from a field description although
the email gave none, which a grounding check in code would catch. The details and the next version are in the
changelog of `solution/prompts/roadside/1.0.0.yaml`. Latency (20 to 80 s per email) was measured on a CPU shared
with other jobs.

## Cost

Local only by default: a full run is 15 calls of about 1,200 input and 200 output tokens. `./verify.sh --live` sends
the five dev emails to `LIVE_MODEL` from `.env` (nothing on the Gemini free tier). The hosted path was written but not
run in the build environment, which has no API keys.

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric and its customers are fictional.

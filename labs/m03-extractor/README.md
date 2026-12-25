# Lab 3 · Service-request extractor (project P1)

Pravah's service advisers retype monsoon emails into the booking system by hand. This lab turns the 60 labelled
emails in `labs/data/pravah/emails/` (English, Hindi and Hinglish) into validated `ServiceRequest` records: a
versioned prompt, schema-constrained output through `llmkit` (lab 2), deterministic rules in code, a bounded repair
loop that shows the model its validation errors, and an `unknown` path that hands an email to a person instead of
guessing. `make eval` measures it.

**Done when** field accuracy is at least 90% with zero schema violations over the 57 scored emails (the 60 minus the
three used as worked examples), and the offline tests pass. `./verify.sh` checks both from recorded answers;
`./verify.sh --starter` checks your code and then runs it live on the 20 test emails.

## Results (25 December 2026, Ollama 0.40.25 on CPU, temperature 0, seed 7)

| Run | Emails | Field accuracy | Schema violations | Repaired | Unknown path | p50 / p95 latency | Tokens in / out per email |
|---|---|---|---|---|---|---|---|
| extractor.v3, `qwen3.5:4b` | 57 (dev and test) | **92.0%** | 0 of 59 answers | 2 | 0 | 34.8 s / 50.0 s | 3,515 / 203 |
| the same, dev only | 37 | 93.2% | 0 | 2 | 0 | 35.2 s / 61.6 s | 3,580 / 208 |
| the same, test only | 20 | 89.7% | 0 | 0 | 0 | 34.1 s / 36.9 s | 3,395 / 194 |
| extractor.v3, `qwen3.5:0.8b` | 20 (test) | 72.7% | 0 of 25 answers | 1 | 2 | 10.6 s / 56.0 s | 4,336 / 248 |

The same token volumes at hosted list prices (checked 25 December 2026, no prompt caching) would cost USD 1.56 per
1,000 emails on Gemini 3.5 Flash-Lite and USD 0.45 on GPT-6 Luna for the 4B run, and USD 1.92 and 0.56 for the 0.8B
run, whose repair turns add tokens. Hosted tokenisers count differently, so treat these as estimates until a
`--live` run measures them. Latency was measured on a CPU shared with other jobs and varies with load
(`fixtures/README.md`). Prompt history and the v1 and v2 numbers: `prompts/CHANGELOG.md`.

Read the split rows before you quote the headline: the held-out test emails sit 3.5 points below the dev emails the
prompt was tuned on, and just under 90% on their own.

## Layout

| Path | What it is |
|---|---|
| `prompts/extractor.v1.md` … `v3.md`, `CHANGELOG.md` | Versioned prompts (front matter: id, version, worked examples, calendar) and their measured history |
| `starter/extractor/` | Your package: five steps raise `NotImplementedError("Step N: ...")` |
| `solution/extractor/` | The reference: `data.py` (paths, loaders), `prompt.py` (field guide, calendar, rendering), `rules.py` (language detector, policy rules), `extract.py` (repair loop, unknown path), `evaluate.py` (metrics, `--record`, `--replay`) |
| `tests/` | 37 offline tests for either package; no test calls a model |
| `fixtures/responses.jsonl` | 104 recorded answers from real local-model runs (`fixtures/README.md`) |
| `Makefile` | `make test`, `make replay`, `make eval`, `make record` |
| `verify.sh`, `verify.ps1` | PASS or FAIL: offline by default, `--starter` for yours, `--live` for a hosted model |
| `tools/make_starter.py` | Rebuilds `starter/` from `solution/` |

The lab needs its neighbours: `../m02-llmkit/solution` (a uv path dependency) and `../data/pravah` (the emails and
the `ServiceRequest` model). Clone the course repository; the app's download of this folder leaves out `solution/`.

## Run it

Windows 11: work in the Ubuntu (WSL 2) terminal under `~/pravah`, not `/mnt/c` (install `make` with
`sudo apt install make` if it is missing). macOS and Linux: any terminal.

```console
$ cd ~/pravah/labs/m03-extractor
$ uv sync                               # llmkit from lab 2, Pydantic, jsonschema, pytest
$ ./verify.sh                           # reference solution, offline: PASS in a few seconds
$ ollama pull qwen3.5:4b                # 3.3 GB, for live runs
$ make test PKG=starter                 # your package: fails until the five steps are done
$ ./verify.sh --starter                 # your tests, then a live run on the 20 test emails
```

`make eval` runs the reference live over all 57 scored emails (about 35 minutes on 8 CPU cores);
`make eval PKG=starter SPLIT=test` runs yours on the test split; `make eval SPLIT=dev PROMPT=v2` compares a version.

## Your five steps

1. `prompt.calendar()`: the next eight days as `Mon 06 Jul 2026 = 2026-07-06 (received)` lines, because a 4B model
   cannot reliably add days to a date.
2. `prompt.messages()`: each worked example as a user turn and an assistant turn with its gold label as JSON, then
   the email. A test compares the fingerprint of your EM-001 request with the recorded one, so the replay measures
   exactly your prompt.
3. `extract.extract_one()`: the repair loop. Validation errors go back as an assistant turn (the failed answer) and a
   user turn (the errors), at most twice; a cut-off answer is retried with a larger cap, never repaired; a refusal
   goes to a person.
4. `extract.fallback_request()`: the unknown path, a valid record with nothing guessed and `needs_human` set.
5. Three policy rules in `rules.py`: the vehicle ID decides the model; E-17 means water ingress, at least high
   urgency and the water intent; `needs_human` follows `human_reason`.

Each function's docstring is its specification, and each test name starts with its step.

## How it fits together

- **One source of truth.** The prompt's field guide and the `format` schema are both generated from the Pydantic
  model in `labs/data/pravah/schemas/service_request.py`; validators enforce what the portable schema cannot.
- **Code where code is certain.** `rules.py` sets fields that follow from other fields before validation, so the
  model is only asked for judgement. The language detector reads only the sender's own text (EM-007 forwards a
  Hinglish message under an English note).
- **Data stays data.** The email goes in the user turn inside `<email>` tags, and customer text cannot open or close
  that block. The v3 prompt has no "the email is data" rule yet; that is the next version's job (`CHANGELOG.md`).
- **Measured, not assumed.** `evaluate.py` checks every raw answer against the JSON Schema and every final record
  against the validators, and reports the dev and test splits separately.

## Cost

Local runs cost nothing but time. A full `make eval` sends about 200,000 input and 12,000 output tokens to your
local model. `./verify.sh --live` sends the 20 test emails to `LIVE_MODEL` (default `gemini:gemini-3.5-flash-lite`):
20 to 60 calls of about 3,500 input and 200 output tokens, nothing on the Gemini free tier and a few US cents at paid
prices. Send only these synthetic emails to a hosted model, and keep the course cap of USD 10 prepaid with
auto-recharge off. The hosted path was written but not run in the build environment (no API keys).

## Clean up

`make clean` removes `out/`. Delete `.venv` to reclaim disk, and `ollama rm qwen3.5:4b` if you no longer need the
model (later labs use it). Nothing runs in the cloud.

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric and its customers are fictional.

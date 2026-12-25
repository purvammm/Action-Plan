# Phase 1 checkpoint · Roadside-assistance emails (45 minutes)

The second monsoon week brings a new kind of email. Riders stranded on flooded roads, with flat tyres or with a red
code on the dashboard are writing to Pravah Assist instead of calling, and the dispatch team retypes them just as the
service advisers did. They want what you built in lab 3: one validated record per email, so that a van can be sent
without anyone reading the email twice.

## What you have

- `data/roadside-dev.jsonl`: the five development emails (RS-001, RS-002, RS-003, RS-011, RS-015), copied from
  `labs/data/pravah/emails/roadside.jsonl`, which holds all 15 (`emails/splits.json`: 5 dev, 10 test).
- `data/roadside-dev-labels.jsonl`: the dispatch team's expected records for those five. Their keys are the intake's
  field names. The test rows live in `labs/data/pravah/emails/roadside-labels.jsonl`: do not open them;
  `../grade.py` reads them for you and never prints an expected test value.
- `labs/data/pravah/docs/roadside-assistance.md`: the guide. "What to tell us" says what dispatch needs, "Response
  times" which requests are handled first, "Accidents and emergencies" when to call 112.
- Your lab 3 extractor (prompt files, repair loop, rules, evaluation) to copy from.
- This starter: `roadside/` with the plumbing done (data, prompt loading and rendering, the evaluation script) and
  the parts that are yours marked "Task N".

## The intake contract

The dispatch system accepts exactly these fields. For the closed sets it accepts only these codes:

| Field | Codes the intake accepts |
|---|---|
| `scooter_model` | `swift`, `swift_pro`, `unknown` |
| `city` | `pune`, `bengaluru`, `hyderabad`, `other`, `unknown` |
| `problem` | `flat_tyre`, `will_not_start`, `out_of_charge`, `warning_code`, `key_or_phone_key`, `accident`, `flooded`, `smoke_or_fire`, `other` |
| `priority` | `emergency`, `priority`, `standard` |
| `language` | `en`, `hi`, `hinglish` |
| `error_codes` | a list of `E-01` to `E-40`, written `E-17` |

Phone numbers arrive as `+91 NNNNN NNNNN`, vehicle IDs like `PRVSW25A0001234` and registrations like `MH12ZZ0042`,
without spaces. Everything else is your design: the types, which fields may be null, what each code means and when it
wins over another, the descriptions the model reads, the validators, and the rule that decides `priority`.

## Plan

| Minutes | Task | Where |
|---|---|---|
| 0 to 10 | 1. Read the three guide sections and the five dev records; write down each field, its type and the priority rule. 2. Write `RoadsideRequest` | `roadside/schema.py` |
| 10 to 20 | 3. Write the prompt `roadside@1.0.0` with an owner and a changelog entry | `prompts/roadside/1.0.0.yaml` (format in `prompts/roadside/README.md`) |
| 20 to 35 | 4. Write the bounded repair loop with every emergency sent to a person. 5. Write your offline tests | `roadside/extract.py`, `tests/test_mine.py` |
| 35 to 45 | 6. Run dev until you are happy, run test once, then add the results, known failures and your next change to the changelog | `roadside/evaluate.py` (given) |

## Commands

Run from `labs/m03-checkpoint` (Windows 11: in the Ubuntu terminal of WSL 2). The local model is `qwen3.5:4b`,
which lab 3 already pulled.

```console
$ uv sync
$ ./verify.sh --starter              # the contract tests and yours; FAIL until tasks 2 to 5 are done
$ PYTHONPATH=.:starter uv run python -m roadside.evaluate --split dev --record out/starter-answers.jsonl
$ PYTHONPATH=.:starter uv run python -m roadside.evaluate --split test --record out/starter-answers.jsonl
$ ./verify.sh --starter              # PASS once your tests pass and your test run has been graded
```

A dev run is five calls of about 1,100 input and 200 output tokens; the reference needed 20 to 80 seconds per email
on a shared 8-core CPU. `--record` keeps your answers, so `--replay out/starter-answers.jsonl` re-scores them
offline after a change to the rules or the grader, and refuses them after a change to the prompt or the schema.

## Done when

- The exported schema passes `check_portable()` and Ollama accepts it as `format`.
- All 15 emails produce zero schema violations, and every validation failure was repaired within two turns or sent to
  a person.
- Priority is enforced by a validator with a test each for `emergency`, `priority` and `standard`, not only stated in
  the prompt.
- Field accuracy on the 10 test emails is reported once, per field, with `location` graded by keywords.
- The prompt file has a version, an owner and a changelog entry with the measured results.
- The offline tests pass without a model, using recorded answers where a test needs one.

Fifteen emails cannot rank two prompts; they can show whether your contract holds.

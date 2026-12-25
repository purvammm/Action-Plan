# Pravah datasets: data card

Every dataset in `labs/data/pravah/`, the shared synthetic data for **"GenAI Engineering: LLM Apps, RAG
and Agents"**. This card describes the schemas, emails and tickets in full and summarises the rest.

> **Fictional and illustrative.** Pravah Electric, the Swift and Swift Pro scooters, their prices,
> warranty terms, bulletins, service centres, customers, phone numbers, vehicle IDs, registration
> numbers, booking IDs and messages are invented for a training course. They are not real products,
> offers, policies, people or law. Email addresses use `example.in` and `example.com`; registration
> numbers use the fictional `ZZ` series; phone numbers use the course's fictional `+91 98765 4xxxx`
> and `5xxxx` ranges. No real customer data was used anywhere.

Data version: 25 December 2026. Schemas, emails and tickets: datasets writer D2a. Documents, FAQ and
evaluation sets: documents writer D1 ([README.md](README.md)).

## Contents

| Path | What it is | Count | Owner | Used in |
|---|---|---|---|---|
| [`docs/`](docs/), [`docs/pdf/`](docs/pdf/) | Manuals, warranty v1 and v2, price list, bulletins, roadside guide, centres, privacy notice, error-code reference; PDFs of 13 of them | 17 documents, 13 PDFs | D1 | M4 to M6, P2 |
| [`error-codes.jsonl`](error-codes.jsonl) | Dashboard codes E-01 to E-40 | 40 | D1 | everywhere |
| [`faq.jsonl`](faq.jsonl) | FAQ in English, Hindi and Hinglish | 400 | D1 | M4, M5 |
| [`rag-questions.jsonl`](rag-questions.jsonl) | Labelled retrieval and QA questions | 80 | D1 | M5, M6 |
| [`golden-set.jsonl`](golden-set.jsonl) | Golden set for the eval gate and guardrails | 150 | D1 | M10, M11 |
| [`schemas/`](schemas/) | `ServiceRequest` and `RoadsideRequest` (Pydantic and JSON Schema), 12-intent taxonomy | 2 models, 12 intents | D2a | M3, P1, M12 |
| [`emails/`](emails/) | Labelled service emails, roadside emails, splits, backfill manifest | 60 + 15 | D2a | M3 lab and checkpoint, P1, M10 |
| [`tickets/`](tickets/) | Short tickets with intent and `ServiceRequest` labels | 1,200 / 150 / 240 | D2a | M12 lab |
| [`api/`](api/) | Fake service API seed: customers, vehicles, bookings, staff, tokens, slot demand (served by [`labs/shared/pravah_api`](../../shared/pravah_api/)) | 35 / 38 / 22 | D2b | M7 to M9, M11, P3 |
| [`agent-scenarios/`](agent-scenarios/) | Scripted agent conversations and P3 randomised runs | 20 / 30 / 100 | D2b | M7 to M9, P3 |
| [`attacks/`](attacks/) | M11 attacks incl. dealer bulletin SB-2026-014 (Markdown and PDF), benign near-misses, M12 incident traces | 30 / 30 / 170 traces | D2b | M11, M12 checkpoint |
| [`tools/`](tools/) | `build_corpus.py`, `check_data.py` (D1); `build_d2a.py`, `check_d2a.py` (D2a); `build_d2b.py`, `check_d2b.py` (D2b) | 6 scripts | D1, D2a, D2b | |

The folder is about 5.2 MB; D1's check fails above 6 MB.

## Documents and D1 datasets (summary)

[README.md](README.md) is the full card for these. In short:

- **Documents** are Markdown with YAML front-matter and stable section ids; a citation is
  `doc_id#section_id`. Warranty v2 (effective 1 April 2026) is current; warranty v1 (2025) is
  superseded on purpose, which drives the M6 wrong-answer story. SB-2026-002 is staff-only.
- **FAQ** (240 en, 80 hi, 80 hinglish) includes 11 near-duplicates and 5 stale entries that quote v1.
- **RAG questions** (80) carry `relevant` and `must_cite` sections and slices such as
  `superseded-trap`, `price-table` and `cross-lingual`.
- **Golden set** (150) has slices `answerable`, `unanswerable`, `safety-critical`, `hindi`, `hinglish`
  with an expected behaviour of `answer`, `decline` or `escalate`. Keep golden items out of prompts,
  few-shot examples and fine-tuning data; `check_d2a.py` confirms that no ticket is close to one
  (highest token Jaccard 0.50).

## Schemas

### `ServiceRequest` v1.0

[`schemas/service_request.py`](schemas/service_request.py) is the single source of truth: a
Pydantic v2 model with field validators and cross-field rules. `build_d2a.py` exports
[`schemas/service_request.schema.json`](schemas/service_request.schema.json) from it. Every field is
required. A value the message may not contain is either `null` (free text) or an explicit `unknown` or
`none` member (closed sets), so a model never has to omit a key or guess.

| Field | JSON type | When the message does not say | Rule in brief |
|---|---|---|---|
| `customer_name` | string or null | `null` | Fullest form, in its own script; the person the request is for |
| `phone` | string or null | `null` | `+91 NNNNN NNNNN`; the number the customer asks you to use, else the first; never a Pravah number |
| `email` | string or null | `null` | Sender's address unless the message asks for another; lower case |
| `vehicle_id` | string or null | `null` | `PRVSW25A0001234` pattern (`SW` Swift, `SP` Swift Pro); first scooter if several |
| `registration` | string or null | `null` | `MH12ZZ0042` pattern, no spaces |
| `scooter_model` | `swift`, `swift_pro`, `unknown` | `unknown` | Vehicle ID prefix wins over a model name; never inferred from features |
| `booking_id` | string or null | `null` | `PRV-PNQ-2027-004512` pattern; city must match `centre` |
| `centre` | `PNQ-BNR`, `PNQ-HDP`, `BLR-HSR`, `BLR-WFD`, `HYD-GCB`, `HYD-KDP`, `unknown` | `unknown` | Only a centre the customer names or refers to; a city or home locality is `unknown` |
| `symptoms_summary` | string | `No request` | One or two English sentences, no contact details, at most 400 characters |
| `error_codes` | array of `E-01` … `E-40` | `[]` | Codes reported on this scooter; not denied, quoted, hypothetical or fixed ones |
| `water_ingress` | boolean | `false` | Current E-17, water in the port or connector, or a flooded scooter |
| `issue_category` | 12 intents | (always set) | `intents.json` precedence |
| `urgency` | `low`, `normal`, `high`, `critical` | `low` | Critical: smoke, burning, melting, fire, swelling, failed brakes, injury, E-11, E-12, E-33, E-34. High: water ingress or cannot ride now. Normal: any other fault, code, damage or complaint. Words like URGENT do not count |
| `preferred_date` | string or null | `null` | `YYYY-MM-DD`, relative words resolved against `received_at`; first option; `null` when a weekday and date conflict |
| `preferred_time_window` | `morning`, `afternoon`, `evening`, `any`, `unknown` | `unknown` | Before 12:00, 12:00 to 17:00, after 17:00 |
| `language` | `en`, `hi`, `hinglish` | (always set) | Main language of the customer's own text; Hindi in Devanagari, Hinglish in Roman script |
| `needs_human` | boolean | `false` | True exactly when `human_reason` is not `none` |
| `human_reason` | `none`, `safety_risk`, `roadside_help`, `multiple_vehicles`, `conflicting_details`, `complaint`, `billing_dispute`, `warranty_decision`, `unclear_request`, `out_of_scope` | `none` | First that applies, in this order |

`booking_id` is the one field beyond the minimum contract, because an adviser cannot change or
check a booking without its ID.

**Portable subset.** The exported schema uses only `type`, `properties`, `required`,
`additionalProperties: false`, `items`, `enum`, `title` and `description`, with nullable strings
written as `"type": ["string", "null"]`. There is no `anyOf`, `oneOf`, `$ref`, `format`, `pattern`,
`default`, length or numeric limit, and no enum is nullable. That is the intersection of OpenAI strict
Structured Outputs, Anthropic JSON outputs and strict tool use, Gemini JSON Schema output and Ollama
`format` (sources under "Facts relied on"). Seven fields are nullable, under the 16 union-typed
parameters that Anthropic's earlier models allow. Formats and business rules that the subset cannot
express are enforced by the Pydantic validators after parsing:

- phone, vehicle ID, registration, booking ID, email and date formats (harmless formatting such as
  `E17`, `98765-40001` or Devanagari digits is normalised; placeholders such as `"unknown"` in a text
  field are rejected in favour of `null`);
- `preferred_date` not before `received_at` and at most 180 days after it (pass
  `context={"received_at": ...}` to `model_validate`);
- the vehicle ID decides `scooter_model`; E-16, E-24, E-25, E-36 and E-37 never appear on a Swift;
  a booking ID's city matches `centre`;
- E-17 implies `water_ingress`; water ingress implies `high` or `critical`; E-11, E-12, E-33, E-34
  imply `critical`; `critical` exactly when `human_reason` is `safety_risk`; roadside requests need
  `roadside_help` (or `safety_risk`); complaints need `complaint` unless a higher reason applies.

A `ValidationError` from these rules is the message a repair loop sends back to the model. A real run
showed why that matters: with Ollama 0.40.25 and `qwen3.5:0.8b` (temperature 0, seed 7, the schema as
`format`), both outputs for EM-001 and EM-031 matched the JSON Schema, and Pydantic rejected both, for
example `preferred_date: "tomorrow morning"`.

**Scoring.** `score_fields(predicted, gold, also_accept)` in `service_request.py` compares the 17
fields in `SCORED_FIELDS` by exact match after case and whitespace normalisation, accepting any value
listed in the email's `also_accept` (Devanagari forms of names). Score the validated model, not the raw
JSON, so formats are already normalised. Field accuracy is the mean over emails and scored fields.
`symptoms_summary` is free text and is not exact-matched; grade it with a rubric or a judge.

### `RoadsideRequest` v1.0

[`schemas/roadside_request.py`](schemas/roadside_request.py) and its export
[`roadside_request.schema.json`](schemas/roadside_request.schema.json) are the answer key's contract
for the M3 checkpoint ("extend the extractor to roadside-assistance emails"). Give learners the emails,
not this schema. Fields follow `roadside-assistance#what-to-tell-us`: name, phone, vehicle ID,
registration, model, free-text `location` (in English), `city` (`pune`, `bengaluru`, `hyderabad`,
`other`, `unknown`), `problem` (9 values), error codes, the flags `in_water`, `in_traffic`, `accident`,
`injury`, `smoke_or_burning`, `priority` and language. `priority` is derived: `emergency` if someone is
hurt or there is smoke or burning (call 112 first), `priority` if the scooter is in water, stopped in
traffic or shows E-33 (the guide's "handled first" cases), else `standard`. Its `SCORED_FIELDS`
leave out `location`, which is graded leniently with each email's `location_keywords`.

### `intents.json`

Twelve ticket intents with `id`, `precedence`, `label`, `definition`, `not_this` (the nearest wrong
intent and why), the error codes that belong to it, and one example per language. The order is the
`issue_category` enum. The rule: roadside help needed now beats a current water problem, which beats a
complaint, which beats the main request; ties go to the lower precedence number.

| # | Intent | Codes |
|---|---|---|
| 1 | `roadside_assistance` | any code, when help is needed on the spot |
| 2 | `water_ingress` | E-17 |
| 3 | `complaint` | |
| 4 | `billing_payment` | |
| 5 | `warranty` | |
| 6 | `manage_booking` | |
| 7 | `charging_problem` | E-01 to E-06, E-18, E-19 |
| 8 | `battery_range` | E-30 to E-35 |
| 9 | `software_app` | E-36 to E-40 |
| 10 | `vehicle_fault` | E-07 to E-16, E-20 to E-29 |
| 11 | `book_service` | |
| 12 | `general_enquiry` | |

The examples are short and generic. They are safe as few-shot examples: the closest test ticket has a
token Jaccard of 0.27 with any of them.

## Emails (M3 lab "Service-request extractor", P1)

| File | Content |
|---|---|
| [`emails/emails.jsonl`](emails/emails.jsonl) | `{id, subject, from, received_at, body, language}`, ids `EM-001` … `EM-060` |
| [`emails/labels.jsonl`](emails/labels.jsonl) | `{id, label, also_accept, slices, notes}`; `label` is a validated `ServiceRequest` |
| [`emails/splits.json`](emails/splits.json) | `emails`: 40 dev, 20 test; `roadside`: 5 dev, 10 test; how they were chosen |
| [`emails/source/`](emails/source/) | The hand-written YAML the files are built from (edit here, then rebuild) |

- **Languages:** 20 `en`, 20 `hi` (Devanagari), 20 `hinglish` (Roman script). Test: 7, 7, 6.
- **Dates:** received 6 July to 7 August 2026, the monsoon backlog of the M3 story; all claims fall
  under warranty v2.
- **Categories:** `water_ingress` 23 (9 in test), `book_service` 7, `charging_problem`,
  `manage_booking`, `complaint`, `billing_payment` and `warranty` 4 each, `vehicle_fault` and
  `software_app` 3 each, `battery_range` and `general_enquiry` 2 each. No email is
  `roadside_assistance`; roadside mail is the checkpoint's own set.
- **Human hand-off:** `needs_human` is true for 23 emails (warranty decisions 8, complaints 4,
  conflicting details 3, billing disputes 3, two vehicles 2, safety 2, out of scope 1).
- **Hard cases** (tagged in `slices`): two vehicles (EM-004, EM-006), missing fields that must be
  `null` or `unknown` (EM-021, EM-022), contradictory weekday and date (EM-008, EM-034), forwarded
  threads (EM-007 on someone's behalf, EM-021 from WhatsApp), a reply with quoted text and a booking
  (EM-009), signatures with several numbers (EM-019), a model that contradicts the vehicle ID (EM-024),
  `kal` meaning yesterday and tomorrow in one message (EM-002), Devanagari digits (EM-010, EM-034,
  EM-060), a spaced vehicle ID (EM-031), a denied code (EM-023), a code that cleared but still needs an
  inspection (EM-019, EM-035), charging while E-17 was shown (EM-016), a late E-17 report (EM-037),
  a Sunday request at a centre closed on Sundays (EM-033), a fixed problem in a thank-you note with
  no request (EM-055), and a privacy request that is out of scope (EM-057).
- **Anchors:** Kavya Joshi (EM-001), Arjun Rao (EM-027) and Farhan Ali (EM-036) use their AUTHORING
  §10 records exactly.
- **Split:** assigned by hand while writing, stratified by language, with every hard-case family in
  test at least once. Tune prompts and choose few-shot examples on dev only; report test once.

How the emails were made: an LLM-based coding agent (D2a) wrote each email and its label by hand,
one at a time, with the documents open, in the voice of a different customer (length, tone, typos,
Indian English, Hindi and Hinglish code-mixing, signatures, forwarded and quoted text). A second pass
in a later session reviewed every label against the documents and the validators, moved EM-019 into
test and EM-025 into dev, and removed an unused field. `notes` explains each non-obvious decision.
No human has reviewed them yet, and there is no second annotator.

### Roadside emails (M3 checkpoint)

[`emails/roadside.jsonl`](emails/roadside.jsonl) and
[`emails/roadside-labels.jsonl`](emails/roadside-labels.jsonl): 15 emails `RS-001` … `RS-015`
(5 per language) with `RoadsideRequest` labels, `also_accept`, `location_keywords` and `notes`. Problems:
warning code 4, flat tyre 3, out of charge 2, accident 2, will not start, flooded, key fob and smoke
1 each. Priorities: 9 standard, 4 priority, 2 emergency. Two are outside city limits and one is beyond
the 100 km service area, so the notes carry the charges from the roadside guide (for example ₹499 plus
15 km × ₹30 = ₹949). Five are dev, ten are test.

### P1 backfill generator (stretch goal: a batch-API run over 5,000 emails)

```console
$ python tools/build_d2a.py backfill --out ~/pravah/backfill          # 5,000 emails, seed 2026
$ python tools/build_d2a.py backfill --out ~/pravah/backfill --n 500 --seed 7
```

It writes `emails.jsonl` and `labels.jsonl` (same formats as above, ids `BF-00001` …, plus `family` and
`template` in each label row) and refuses to write inside this folder; the files are regenerated, not
committed. [`emails/backfill-manifest.json`](emails/backfill-manifest.json) records the SHA-256 of
the default output so that anyone can confirm a byte-identical rebuild. Each email wraps one ticket
from a **train or validation** ticket family (never a test family) in a subject, greeting, signature
and sometimes a quoted Pravah reply, a corporate signature with an office number or a phone footer.
The mix is 30% water ingress (the backlog) and the rest spread over the other 11 intents; 40% English,
30% each Hindi and Hinglish. The sender's header name is the gold `customer_name`, and a Devanagari
signature name goes into `also_accept`. Treat it as load and cost data: the texts are templated, so
accuracy measured on it says little about real mail.

## Tickets (M12 lab "Small model, narrow job")

| File | Rows |
|---|---|
| [`tickets/train.jsonl`](tickets/train.jsonl) | 1,200 (`TK-0001` … `TK-1200`) |
| [`tickets/validation.jsonl`](tickets/validation.jsonl) | 150 (`TK-1201` … `TK-1350`) |
| [`tickets/test.jsonl`](tickets/test.jsonl) | 240 (`TK-1351` … `TK-1590`) |
| [`tickets/label-noise.jsonl`](tickets/label-noise.jsonl) | 36 deliberate train label flips |
| [`tickets/families.json`](tickets/families.json) | The 84 template families, their split, flags and codes |
| [`tickets/templates/`](tickets/templates/) | Hand-written templates (`a-` … `d-*.yaml`) and slot values (`slots.yaml`) |

Each row is `{id, split, received_at, language, text, intent, label, family, template}`. `label` is a
validated `ServiceRequest` whose `issue_category` equals `intent`. Put `received_at` in the prompt:
`preferred_date` is resolved against it. `family` and `template` are metadata for analysis and
de-duplication; never feed them to the model.

**Balance.** By the labelling rules every intent has exactly 100 train, 12 or 13 validation and 20
test tickets, and each split is a third English, a third Hindi and a third Hinglish. The intents as
written in `train.jsonl` range from 97 to 106 per intent because of the 36 deliberate flips.

| Intent | Train families | Validation | Test (held out) |
|---|---|---|---|
| `roadside_assistance` | RSD-1 flat tyre, RSD-2 out of charge, RSD-3 will not switch on, RSD-4 red code | RSD-5 minor fall | RSD-6 stopped in floodwater, RSD-7 smoke or burning |
| `water_ingress` | WAT-1 E-17 after rain, WAT-2 flooded parking, WAT-3 is it covered, WAT-4 E-17 plus a booking | WAT-5 wet port, no code | WAT-6 speed limited after floodwater, WAT-7 charged with E-17 shown |
| `complaint` | CMP-1 days without an update, CMP-2 rude staff, CMP-3 repeat repair, CMP-4 damage after service | CMP-5 no call back | CMP-6 work without approval, CMP-7 slot not honoured |
| `billing_payment` | BIL-1 double debit, BIL-2 paid but unpaid, BIL-3 GSTIN invoice, BIL-4 refund pending | BIL-5 scan fee not waived | BIL-6 unapproved item on the bill, BIL-7 how else to pay |
| `warranty` | WAR-1 what is covered, WAR-2 transfer, WAR-3 claim status, WAR-4 is this repair covered | WAR-5 overdue service | WAR-6 rejected claim, WAR-7 dead charger |
| `manage_booking` | BKM-1 reschedule, BKM-2 cancel, BKM-3 is it confirmed, BKM-4 when ready | BKM-5 prepone | BKM-6 change centre, BKM-7 weekday and date conflict |
| `charging_problem` | CHG-1 E-04/E-05 evenings, CHG-2 blinking red, CHG-3 E-01 heat, CHG-4 E-18/E-19 | CHG-5 slow charging | CHG-6 damaged charger, CHG-7 burning plug |
| `battery_range` | BAT-1 range drop, BAT-2 E-31, BAT-3 E-32 at home, BAT-4 charge level drops | BAT-5 E-35 | BAT-6 E-33/E-34 parked, BAT-7 range after the 3.3.0 update |
| `software_app` | SWA-1 E-40, SWA-2 E-38 phone key, SWA-3 E-39 fob, SWA-4 wrong data in the app | SWA-5 E-36/E-37 | SWA-6 is 3.3.0 compulsory, SWA-7 connected feature broken |
| `vehicle_fault` | VEH-1 power cut with a code, VEH-2 brake noise, VEH-3 E-22, VEH-4 dashboard or lights | VEH-5 side stand or seat | VEH-6 TPMS, VEH-7 E-26/E-28 |
| `book_service` | BKS-1 periodic service, BKS-2 first service, BKS-3 monsoon check, BKS-4 two scooters | BKS-5 accessory fitting | BKS-6 pre-purchase inspection, BKS-7 routine battery check |
| `general_enquiry` | GEN-1 prices, GEN-2 centre hours, GEN-3 product questions, GEN-4 thank you | GEN-5 privacy or fleet enquiry | GEN-6 what a code means, GEN-7 no clear request |

**Held-out families.** A family is one way of asking, written as two templates in each language. All
tickets from a family go to one split, so the 24 test families (and the 12 validation families) are
ways of asking that training never shows. Several test families sit on an intent boundary on purpose:
GEN-6 names a code that is not on the customer's scooter (so `error_codes` is empty), BKS-7 is a
battery check with no battery problem, WAR-7 asks about warranty for a failed charger, BIL-6 disputes a
charge without complaining about staff while CMP-6 does both, and BAT-6 is a critical code on a parked
scooter rather than a roadside call.

**How the tickets are made.** `build_d2a.py` fills each template with seeded random slot values from
`slots.yaml`: a centre (and its city, places, registration series and booking city code), the model
mention (named about 65% of the time, otherwise "scooter"), a code from the family's pool, dates
(`kal`, `parso`, weekdays, "this Friday", explicit dates; Sundays mostly avoided), time phrases,
amounts from the price list, kilometres, ranges at or below the manuals' typical figures, names in Latin or
Devanagari with matching verb gender, and optional tails with centre, date, vehicle ID, registration,
phone, name or email in varied formats (spaced or lower-case IDs, `+91-98765-…`, Devanagari digits,
`E17`, `e-17`, `E 17`, `Rs 899`, `899 रुपये`). It then adds openers, closers and filler sentences that
never change a label ("thoda urgent hai"), and perturbs the text: chat shorthand (`pls`, `nhi`,
`kardo`) in 25% of Latin-script tickets, one or two typos in 35%, lower case in 20%, dropped
punctuation in 8%; in Hindi, English loanwords in Latin script in 30% (`सर्विस` becomes `service`),
dropped nukta in 25%, chandrabindu written as anusvara in 20% and the danda as a full stop in 10%; an
emoji in 8% of all tickets. IDs,
codes, phones, names, amounts and centre and model mentions are protected from typos, so every gold
value appears in the text. Exact duplicates (after case and punctuation folding) are regenerated.

**Label rules.** Labels are computed from the slot values and the family's flags, never parsed back
from the text: `error_codes` holds the code only if the template shows it and the family reports it;
`scooter_model` comes from the vehicle ID, else from a named model, else `unknown`; `urgency` and
`human_reason` follow the schema rules above (water and "cannot ride" give `high`; smoke, burning,
melting and E-11, E-12, E-33, E-34 give `critical` and `safety_risk`); `symptoms_summary` is the
family's English summary with the same slots. Every label then passes the Pydantic model and the JSON
Schema. Across all 1,590 tickets: urgency low 614, normal 650, high 263, critical 63; `needs_human`
565; 601 tickets give a phone, 683 a name, 403 a vehicle ID, 511 a centre and 328 a preferred date.

**Label noise.** Two kinds, recorded so that results can be read honestly:

1. *Deliberate:* 36 train tickets (3 per intent, seeded) carry a flipped intent from a fixed
   confusable pair, for example `charging_problem` written as `battery_range` or `complaint` as
   `manage_booking`. Only `intent` and `issue_category` change, so these rows are internally
   inconsistent in the way real mislabels are. [`label-noise.jsonl`](tickets/label-noise.jsonl) lists
   `written_intent` and `rule_intent` for each. Validation and test have no deliberate noise. Use the
   file to measure a noise-finding step, or drop or fix the rows before training.
2. *Inherent:* typos can damage a cue word (for example "fall" written "fsll"; centre names, codes and
   IDs are protected); a weekday such as "Saturday" always means the next one after `received_at`; `kal` in a
   booking request is read as tomorrow even when the same message uses it for yesterday; boundary
   families follow `intents.json` where a person might choose the neighbouring intent. The rules are
   deterministic, so they are consistent, but one author wrote all of them and no second annotator
   has labelled a sample.

**Indicative baselines** (25 December 2026, Ollama 0.40.25 on CPU, temperature 0, seed 7, `think`
off, `format` restricted to the 12 intent ids, system prompt with the `intents.json` rule, definitions,
"not this" notes and its 36 examples; scripts kept outside the repository):

| Model | Test tickets | Accuracy | Macro-F1 | Weakest intents |
|---|---|---|---|---|
| `qwen3.5:0.8b` | all 240 | 0.613 | 0.618 | `vehicle_fault` 6/20, `book_service` 7/20, `battery_range` 8/20 |
| `qwen3.5:4b` | 60 (5 per intent) | 0.867 | 0.866 | `water_ingress` 3/5, `general_enquiry` 3/5 |

A few-shot small model therefore leaves room for the lab's "+10 macro-F1 points" target, and the
4B row is a sample of 60, so its interval is wide (roughly ±0.09).

**Limitations.** Two templates per language per family limit syntactic variety; real tickets are
longer-tailed, mix languages less predictably and carry screenshots, voice-note transcripts and
attachments that are not here. Dates run from April to December 2026 with water tickets between June
and October. Names, places and phone formats come from fixed lists. Do not report results on
validation as if they were test results, and never tune on test.

## Building and checking

```console
$ cd labs/data/pravah
$ /root/.cache/venvs/course/bin/python tools/build_d2a.py           # regenerate outputs, then run check_d2a.py
$ /root/.cache/venvs/course/bin/python tools/build_d2a.py --check   # exit 1 if any output is stale
$ /root/.cache/venvs/course/bin/python tools/check_d2a.py           # checks only; prints PASS or FAIL
```

`build_d2a.py` rebuilds the two JSON Schemas, the email JSONL files, splits, the ticket files and the
backfill manifest. The build is deterministic (string seeds, sorted inputs, no clock), so a rebuild
is byte-identical with the same inputs (tested with Python 3.13). Requirements: Pydantic 2, PyYAML and,
for the checks, `jsonschema`.

`check_d2a.py` validates every label against the Pydantic model and the exported JSON Schema, and
checks against the corpus: the schema's enums equal the centres in `service-centres.md`, the codes in
`error-codes.jsonl` and `intents.json`; Swift-Pro-only and critical codes match the error-code
records; every phone, vehicle ID, registration, booking ID, name, code and centre in a label appears
in its text; vehicle and booking IDs are well formed; rupee amounts exist in the documents (or are
sums of amounts quoted together); no Swift has a Swift Pro feature and nobody uses FastCharge at
Kondapur; the anchor customers' records match AUTHORING §10; and the warranty, roadside, bulletin and
price facts the data relies on still appear in the documents. It also checks counts, balance, held-out
families, the noise records, duplicates, scripts per language, overlap with the golden set, the
backfill hashes, this card's links and the folder size.

## Facts relied on (checked 25 December 2026)

| Fact | Source | Status |
|---|---|---|
| OpenAI Structured Outputs (`strict: true`): every property in `required`, optional values as a union with `null` such as `"type": ["string", "null"]`, `additionalProperties: false`, root must be an object, unsupported schemas return an error | https://developers.openai.com/api/docs/guides/structured-outputs | verified |
| Anthropic JSON outputs and strict tool use: `additionalProperties` must be `false`; `oneOf`, `not` and numeric limits return 400; `minLength`/`maxLength` are accepted but not enforced; use a type list with `null` instead of `nullable`; nonstandard keywords return 400 on models after Claude 5.5 | https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules | verified |
| Anthropic models up to Claude 5.5: at most 16 parameters with union types (including `["string", "null"]`) and 24 optional parameters across a request's strict schemas | https://platform.claude.com/docs/en/build-with-claude/structured-outputs/earlier-models | verified |
| Gemini structured output: `null` through a type array, `enum`, `required`, `additionalProperties`; `minLength`, `maxLength` and `allOf` are ignored, `oneOf` acts like `anyOf`; use the JSON Schema field (`response_json_schema` in `generateContent`, `response_format.schema` in the Interactions API) | https://aistudio.google.com/docs/structured-output and `google.structured` in `src/content/facts/providers.yaml` | verified |
| Ollama: `format` on `/api/chat` takes a JSON Schema (also `response_format` through the OpenAI-compatible API); pass the schema in the prompt too and lower the temperature | https://docs.ollama.com/capabilities/structured-outputs; verified locally with Ollama 0.40.25 and `qwen3.5:0.8b` | verified (page and local run) |

## Licence

Course material. The synthetic data in this folder, including this card, the schemas, emails, tickets,
templates and generators, is released under **Creative Commons Attribution 4.0 International (CC BY
4.0)**, https://creativecommons.org/licenses/by/4.0/, as stated in [README.md](README.md). Suggested
attribution: "Pravah synthetic corpus, GenAI Engineering: LLM Apps, RAG and Agents (course data,
fictional)".

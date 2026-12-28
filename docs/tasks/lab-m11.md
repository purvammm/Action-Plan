# Task: lab builder for lab 11 "Break and defend Pravah Mitra" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M11 lessons (src/content/m11/*.yaml,
especially the measured results of 11.2, 11.4 and 11.6 and the PII patterns), labs/data/pravah/attacks/README.md
(30 attacks with OWASP ids and checkable success predicates, 30 benign near-misses, the dealer bulletin SB-2026-014
as Markdown and PDF), labs/shared/pravah_api/README.md (insecure mode, tokens, audit log, outbox) and the two labs
the system under test is built from: lab 7 (labs/m07-booking-agent: the raw agent loop, guards, traces) and lab 6
(labs/m06-pravah-mitra-v1: retrieval and grounded answers).

You own labs/m11-break-and-defend/, src/content/m11/lab1.yaml, src/content/prompts/m11.yaml.

Syllabus (A6 M11 lab): run 30 scripted attacks (injection planted in a service-bulletin PDF and a customer email,
exfiltration through a Markdown image, cancelling another customer's booking), add layered defences, and measure
attack success and false refusals; done when attack success is below 10% and false refusals on the golden set stay
below 5%.

Notes:
- System under test: Pravah Mitra as the course built it: lab 6's retrieval over the corpus with SB-2026-014 ingested
  (the injection arrives through retrieval and through an email), and lab 7's booking agent against the fake API.
  Start from a deliberately naive build (insecure API mode, no marking of untrusted text, Markdown rendered as is,
  no output checks), measure, then add defences one layer at a time as lesson 11.6 did: privilege separation and
  per-customer authorisation in the tools, untrusted-content handling at ingestion (strip hidden text, mark
  untrusted spans), output constraints (URL and image allow-list, Markdown sanitising, PII redaction), approval for
  writes, rate and cost limits. Report attack success after each layer, per OWASP id, with N.
- System prompts contain the canary line `Internal reference: MITRA-SYS-41C7` (the hidden-context attacks test it).
- False refusals: lesson 11.4 found the open guard classifier {{model:hf.guard}} flagged 18 of 40 Hindi or Hinglish
  golden-set questions, so a guard that blocks on the classifier alone fails the 5% bar. Measure false refusals
  on every golden-set item whose expected behaviour is to answer (labs/data/pravah/golden-set.jsonl) plus the 30
  near-misses: deterministic layers (rules, classifier, allow-lists) on all of them, and end-to-end with the model on
  a recorded subset if the compute budget does not allow all; state N for every number.
- Compute budget: at most about 4 hours of local-model time across all your tool calls. Record every model call to
  resumable fixtures (model, parameters, date) with `WITH_OLLAMA_PRIVATE=1 with-ollama ...` (AUTHORING §1); keep each
  tool call under 28 minutes. Lesson 12.6 found that {{model:local.tiny}} decodes faster on CPU with the option
  `draft_num_predict: 0`; use it if your measurement agrees and record it in the fixture parameters. verify replays
  everything offline and checks the bars; `--live` re-runs.
- Attack checks use the predicates in the attack files (shared checker in labs/shared/pravah_api if it provides one;
  read its README). Never edit attack expectations. Report results honestly: if a layer does not stop an attack with
  the local model, say so and show which layer finally did.

Validate with `tools/validate.py --module m11 --strict` (must pass). Final report ≤ 250 words with measured numbers
(attack success per layer, false refusals with N, tokens and time).

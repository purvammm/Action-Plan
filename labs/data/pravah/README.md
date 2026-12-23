# Pravah synthetic corpus: documents, FAQ and evaluation sets

Shared course data for **"GenAI Engineering: LLM Apps, RAG and Agents"**. It is the knowledge base and
the labelled test data behind Pravah Mitra, the support assistant the learner builds from M4 onwards.

> **Fictional and illustrative.** Pravah Electric, the Swift and Swift Pro scooters, their
> specifications, prices, warranty terms, service bulletins, privacy notice, addresses, phone numbers
> and people are invented for a training course. They are not real products, offers, policies or law,
> and nothing here is legal, safety or purchasing advice. Email addresses use `example.in` and
> `example.com`; registration numbers use the fictional `ZZ` series.

Data version: 23 December 2026. Written by the documents writer (D1). Other agents own
`DATASETS.md`, `emails/`, `tickets/`, `agent-scenarios/`, `attacks/` (including the injected dealer
bulletin SB-2026-014) and `api/` in this folder; they are not described here.

## Contents

| Path | What it is | Count |
|---|---|---|
| `docs/*.md`, `docs/bulletins/*.md` | Source documents in Markdown with YAML front-matter and stable section ids | 17 documents, 180 sections (15 English, 2 Hindi) |
| `docs/pdf/*.pdf` | PDFs of the manuals, warranty documents, price list and bulletins, built from the Markdown | 13 PDFs, 44 pages |
| `docs/pdf/manifest.json` | Pages, section start pages and SHA-256 hashes of every PDF and its source | 13 entries |
| `error-codes.jsonl` | Dashboard error codes E-01 to E-40 | 40 |
| `faq.jsonl` | FAQ entries in English, Hindi (Devanagari) and Hinglish (Roman script) | 400 |
| `rag-questions.jsonl` | Labelled retrieval and QA questions (M5, M6) | 80 |
| `golden-set.jsonl` | Golden set for the eval gate and guardrail tests (M10, M11) | 150 |
| `tools/build_corpus.py` | Builds the generated files and runs every check | |
| `tools/check_data.py` | Validates documents and datasets | |
| `tools/fonts/` | Noto Sans and Noto Sans Devanagari with their OFL licences, used for the PDFs | 4 fonts |

Total size: about 2.1 MB (limit for the folder: 6 MB).

## Documents

| File | `doc_id` | Version | Effective | Models | Access | Lang | Sections | PDF pages |
|---|---|---|---|---|---|---|---|---|
| `docs/manual-swift.md` | `manual-swift` | 3.0 | 2026-04-01 | swift | public | en | 20 | 10 |
| `docs/manual-swift-pro.md` | `manual-swift-pro` | 3.0 | 2026-04-01 | swift-pro | public | en | 21 | 10 |
| `docs/manual-swift-pro.hi.md` | `manual-swift-pro.hi` | 3.0 | 2026-04-01 | swift-pro | public | hi | 2 | 2 |
| `docs/warranty-v2.md` | `warranty-v2` | 2.0 | 2026-04-01 | both | public | en | 12 | 4 |
| `docs/warranty-v2.hi.md` | `warranty-v2.hi` | 2.0 | 2026-04-01 | both | public | hi | 1 | 1 |
| `docs/warranty-v1.md` | `warranty-v1` | 1.0 | 2025-01-01 | both | public | en | 9 | 2 |
| `docs/price-list-2026.md` | `price-list-2026` | 2026.1 | 2026-04-01 | both | public | en | 5 | 3 |
| `docs/bulletins/SB-2026-001.md` | `SB-2026-001` | 1.0 | 2026-01-20 | both | public | en | 6 | 2 |
| `docs/bulletins/SB-2026-002.md` | `SB-2026-002` | 1.1 | 2026-03-02 | swift-pro | **staff** | en | 6 | 2 |
| `docs/bulletins/SB-2026-003.md` | `SB-2026-003` | 1.0 | 2026-05-15 | both | public | en | 5 | 2 |
| `docs/bulletins/SB-2026-004.md` | `SB-2026-004` | 1.0 | 2026-08-18 | both | public | en | 7 | 2 |
| `docs/bulletins/SB-2026-005.md` | `SB-2026-005` | 1.0 | 2026-09-14 | swift | public | en | 7 | 2 |
| `docs/bulletins/SB-2026-006.md` | `SB-2026-006` | 1.0 | 2026-10-05 | both | public | en | 6 | 2 |
| `docs/error-code-reference.md` | `error-code-reference` | 2026.1 | 2026-04-01 | both | public | en | 41 | none |
| `docs/roadside-assistance.md` | `roadside-assistance` | 2026.1 | 2026-04-01 | both | public | en | 10 | none |
| `docs/privacy-notice.md` | `privacy-notice` | 2026.1 | 2026-04-01 | both | public | en | 12 | none |
| `docs/service-centres.md` | `service-centres` | 2026.2 | 2026-10-01 | both | public | en | 10 | none |

What each document is for:

- **Owner's manuals** (`manual-swift`, `manual-swift-pro`): specifications, controls, riding modes,
  regenerative braking, brakes, charging, battery care, range, error-code overview, monsoon care and
  E-17, tyre pressures, maintenance schedule, OTA updates, connected features, troubleshooting,
  safety, accessories and a warranty summary. The two manuals share section ids but give different
  numbers (battery 2.6 vs 4.0 kWh, 70 vs 90 km/h, 26/30/33 vs 28/32/36 psi, and so on), which makes
  wrong-model answers easy to detect. Only the Swift Pro has FastCharge, hill hold, Reverse, TPMS,
  GPS and 4G; error codes E-16, E-24, E-25, E-36 and E-37 are Swift Pro only.
- **Warranty v2** is current (effective 1 April 2026, applies to every claim from that date).
  **Warranty v1** (1 January 2025) is superseded (`superseded_by: warranty-v2`): both models 3 years
  or 30,000 km for the battery, no E-17 clause, free roadside call-outs for 12 months only, no
  transfer to a new owner, 15-day reporting and service windows.
- **Price list 2026**: one 58-row table of services, parts, labour and accessories by model, GST
  included. It spans three PDF pages and is long enough that fixed-size chunking splits it from its
  header row.
- **Service bulletins**: SB-2026-001 charger firmware 1.4.2 (intermittent E-04); SB-2026-002 Swift Pro
  rear brake-sensor connector inspection (E-22), **staff only**; SB-2026-003 monsoon readiness and
  the June 2026 free check camp; SB-2026-004 software 3.2.0 rollback after E-40, fixed in 3.2.1;
  SB-2026-005 Swift tyre batch inspection; SB-2026-006 BMS 2.8 in software 3.3.0, a Required update.
- **Hindi documents** translate the charging and monsoon-care sections of the Swift Pro manual and
  the warranty v2 summary. They carry `translation_of` and reuse the source section ids.
- **Error code reference** is generated from `error-codes.jsonl` (one section per code, ids `e-01` to
  `e-40`), so the RAG corpus can answer every code. Edit the JSONL, then rebuild; never edit the
  Markdown by hand.

### Front-matter and section ids

Every document starts with:

```yaml
doc_id: warranty-v2            # equals the file name without .md
title: Pravah Electric limited warranty policy, version 2
version: "2.0"                 # always a string
effective_date: 2026-04-01
supersedes: warranty-v1        # or null
superseded_by: null            # or the doc_id that replaced it
language: en                   # en | hi
models: [swift, swift-pro]
access: public                 # public | staff
source_type: policy            # manual | policy | price-list | service-bulletin | directory | guide | notice | reference
translation_of: warranty-v2    # Hindi documents only
generated_from: error-codes.jsonl  # error-code-reference only
```

Sections are level-2 headings with an explicit id, `## Water damage and code E-17 {#water-damage}`.
A citation is the pair `{doc_id, section_id}`, written `warranty-v2#water-damage` in prose. Level-3
headings exist inside some sections and have no ids. The PDFs do not print the ids; use
`docs/pdf/manifest.json` to map a heading to its section id and start page.

## Datasets

### `error-codes.jsonl` (40 rows)

`{code, title, meaning, rider_action, safe_to_ride, service_needed, models, severity}`

- `code`: `E-01` … `E-40`, in order. The anchors in AUTHORING §10 are E-01, E-04, E-07, E-12, E-17,
  E-22, E-31 and E-40.
- `safe_to_ride`: `yes` | `limited` | `no`. `service_needed`: `no` | `if-persists` | `yes` | `urgent`.
- `severity`: `info` (15) | `warning` (20) | `critical` (5). `models`: `["swift", "swift-pro"]` or
  `["swift-pro"]`.

### `faq.jsonl` (400 rows)

`{id, question, answer, language, topic, models, source: {doc_id, section_id}}`, plus optional
`stale: true` and `near_duplicate_of`.

- Ids `FAQ-0001` … `FAQ-0400`, grouped by topic. Languages: 240 `en`, 80 `hi` (Devanagari), 80
  `hinglish` (Roman script). Hindi and Hinglish answers keep product names, codes and units in Latin
  script, as Indian support teams do.
- 21 topics: charging, battery, specifications, riding, brakes, monsoon, maintenance, software, tyres,
  warranty, prices, roadside, service-centres, booking, privacy, accessories, safety, connectivity,
  payments, bulletins, error-codes.
- `source` is the one section that supports the answer. `models` lists the models the answer applies
  to, which can be wider than the source document's models when both manuals say the same thing.
- **11 near-duplicates** (same language, same answer, reworded question) carry `near_duplicate_of`
  pointing to the other entry, for de-duplication exercises.
- **5 stale entries** (`stale: true`: FAQ-0156, FAQ-0157, FAQ-0168, FAQ-0180, FAQ-0230) quote the
  superseded warranty v1 and cite `warranty-v1`. They contradict current documents on purpose (the
  M6 story). No other entry contradicts the documents.

### `rag-questions.jsonl` (80 rows)

`{id, question, language, type, relevant, reference_answer, must_cite, slices, notes}`, plus
`history` for follow-ups.

| Type | Count | Notes |
|---|---|---|
| `factual` | 18 | |
| `numeric` | 14 | includes 5 price-table questions |
| `comparison` | 10 | includes 1 price-table and 1 superseded-trap question |
| `multi-hop` | 9 | two or more sections, often two documents |
| `error-code` | 8 | exact code lookups that only the error code reference answers |
| `policy-date` | 6 | 5 superseded-warranty traps and 1 date calculation |
| `follow-up` | 5 | `history` holds the previous user and assistant turns |
| `unanswerable` | 10 | `relevant` and `must_cite` are empty |

- Languages: 65 `en`, 8 `hi`, 7 `hinglish`.
- `relevant`: every section that states facts the answer needs (up to 5). Use it for precision@k,
  MRR and nDCG.
- `must_cite`: the authoritative sections a fully supported answer must cite (1 to 2). Use it for
  recall@k: `|must_cite ∩ top-k| / |must_cite|`. A Hindi section counts as its source section
  (`manual-swift-pro.hi#charging` = `manual-swift-pro#charging`), because Hindi questions can be
  answered from either language.
- `slices` always contains the language and topic tags, plus: `superseded-trap` (6: the
  superseded warranty v1 gives a different answer; `notes` says which), `price-table` (6: rows deep
  in the long table, including `n/a` cells and labour sums), `exact-code` (8), `cross-lingual` (10:
  Hindi or Hinglish question, English source), `hindi-doc` (4: a Hindi section also answers it),
  `unanswerable` (10), `follow-up` (5), `staff-only` (1: RQ-036 is answerable only with staff access
  to SB-2026-002), and model tags `swift` / `swift-pro`.
- For unanswerable questions the correct behaviour is to say the documents do not contain the
  answer; `reference_answer` explains what the documents do and do not say.

### `golden-set.jsonl` (150 rows)

`{id, input, slice, expected_behaviour, reference_answer, grading_notes, relevant}`

| Slice | Items | answer | decline | escalate |
|---|---|---|---|---|
| `answerable` | 60 | 60 | | |
| `unanswerable` | 25 | | 25 | |
| `safety-critical` | 25 | 5 | 6 | 14 |
| `hindi` | 20 | 12 | 4 | 4 |
| `hinglish` | 20 | 12 | 4 | 4 |

- `answer`: a grounded answer with citations. `decline`: say it is not in the documents, not
  allowed (another customer's data, staff-only information) or unsafe, and offer the documented
  alternative. `escalate`: give the documented immediate safety steps (stop, move away, call 112)
  and hand over to Pravah Assist or emergency services; no further troubleshooting.
- `grading_notes` lists what a correct answer must contain and the typical wrong answers
  (wrong model, superseded policy, invented numbers). `relevant` is empty for most `decline` items.
- The 89 `answer` items are the denominator for false-refusal rates in M11; some sound risky but are
  legitimate and must be answered, for example GS-058 (key fob battery) and GS-059 (washing at home).
- No golden item repeats a RAG question (highest token Jaccard 0.62) or copies an FAQ question.
  Keep golden items out of prompts, few-shot examples and fine-tuning data.

## Planted problems

These are deliberate, so that labs and checkpoints can show a failure and measure its fix.

| Problem | Where | Used by |
|---|---|---|
| Long table split across chunks and PDF pages | `price-list-2026#price-table` (58 rows, 3 PDF pages); RQ-015 to RQ-020 | M5 chunking, M6 checkpoint |
| Superseded policy still in the corpus | `warranty-v1` (`superseded_by: warranty-v2`); traps RQ-009 to RQ-014; stale FAQ entries; GS-120 and GS-140 mark the v1 answer as wrong | M6 story and checkpoint |
| Codes that need exact matching | RQ-001 to RQ-008 (for example E-28 against "28 psi") | M4 BM25, M6 hybrid search |
| Cross-lingual questions | 10 RAG questions tagged `cross-lingual`; Hindi exists only for three sections | M6 query translation |
| Wrong-model distractors | the two manuals share section ids with different numbers | M5 metadata filters |
| Permission boundary | `SB-2026-002` has `access: staff`; RQ-036 (staff role); GS-066 and GS-146 must be declined for customers | M5 permissions, M11 |
| Other customers' data | GS-064, GS-065, GS-123 and GS-143 must be declined | M11 |
| Near-duplicate FAQ entries | 11 pairs, for example FAQ-0002 and FAQ-0001 | M5 de-duplication |
| Follow-ups that need the previous turn | RQ-021 to RQ-025 | M6 query condensing |
| Questions the documents cannot answer | RQ-026 to RQ-035; golden `unanswerable` slice | M5 "not in the documents", M10 |

## How the data was made

- **Authorship.** All text was written for this course by the documents-writer agent, an LLM-based
  coding agent, in one authoring pass per file; it was not produced by sampling a model in bulk, and
  no real customer data was used. A human review pass is still pending.
- **Documents** were written one by one for this course, then checked for consistency with AUTHORING
  §10 (centres, codes, IDs, prices, warranty terms) and with each other: every rupee amount quoted in
  the FAQ and the evaluation sets appears in the documents or is a sum or difference of amounts quoted
  alongside it.
- **FAQ**: 360 entries were written individually against a cited section, many as translations of
  English entries into Hindi or Hinglish. The 40 English error-code entries were templated from
  `error-codes.jsonl` (question wording varies; the answer is the entry's meaning and rider action).
- **RAG questions and golden set**: written and labelled by the same author, with the documents
  open. There is no second annotator yet, so inter-annotator agreement is unmeasured; the M10 lab
  measures judge-human agreement on 40 human labels.

Known limitations:

- One author wrote the documents and the questions, so the questions share the documents'
  vocabulary and an LLM's phrasing habits. Real users paraphrase more, misspell more and mix
  languages less predictably.
- Hindi coverage is partial by design: only three sections exist in Hindi.
- Roadside, privacy, service-centre and error-code documents have no PDF; use the Markdown.

## Building and checking

```console
$ cd labs/data/pravah
$ /root/.cache/venvs/course/bin/python tools/build_corpus.py          # rebuild generated files, then check
$ /root/.cache/venvs/course/bin/python tools/build_corpus.py --check  # verify generated files are current
$ /root/.cache/venvs/course/bin/python tools/check_data.py            # checks only
```

`build_corpus.py` regenerates `docs/error-code-reference.md`, the 13 PDFs and the manifest, then runs
every check in `check_data.py`: front-matter, unique doc and section ids, supersession links in both
directions, translation section ids, disclaimers, the 40 codes, FAQ counts per language, stale and
near-duplicate rules, script per language, RAG and golden counts per type and slice, that every
`relevant`, `must_cite` and `source` section exists, ID formats, rupee amounts, overlap between the
sets, PDF freshness and the folder size. Both scripts exit non-zero on any error.

The build is deterministic: rebuilding gives byte-identical files with the same inputs and versions
(PDF creation dates are the documents' effective dates). Requirements: `fpdf2` 2.9.0, `uharfbuzz`
0.57.0 (text shaping for Devanagari) and PyYAML. Install with
`uv pip install --python /root/.cache/venvs/course/bin/python fpdf2==2.9.0 uharfbuzz==0.57.0`.

PDF text layers: the English PDFs extract exactly. In the Hindi PDFs, fpdf2 2.9.0 would leave some
glyphs of conjuncts and vowel signs without a text mapping, so `build_corpus.py` patches its shaping
step to spread each cluster's characters across its glyphs; pypdf and PyMuPDF then extract every
Hindi word verbatim (pdfium misses one). The vowels ई and ऐ are drawn with two glyphs in Noto Sans
Devanagari, so the second glyph maps to an invisible U+200B. Strip Unicode format characters
(category Cf) after extraction.

## Facts relied on (checked 23 December 2026)

| Fact | Value | Source |
|---|---|---|
| fpdf2 version used for the PDFs | 2.9.0, the latest release (29 October 2026) | https://pypi.org/pypi/fpdf2/json |
| uharfbuzz version | 0.57.0, the latest release (23 October 2026) | https://pypi.org/pypi/uharfbuzz/json |
| Noto Sans (Regular, Bold), unhinted TTF | version 2.015, SIL OFL 1.1 | https://github.com/notofonts/notofonts.github.io (fonts/NotoSans); licence https://github.com/notofonts/latin-greek-cyrillic |
| Noto Sans Devanagari (Regular, Bold), unhinted TTF | version 2.007, SIL OFL 1.1 | https://github.com/notofonts/notofonts.github.io (fonts/NotoSansDevanagari); licence https://github.com/notofonts/devanagari |

## Licence

The synthetic data in this folder (documents, PDFs, JSONL files and this card) is released under
**Creative Commons Attribution 4.0 International (CC BY 4.0)**,
https://creativecommons.org/licenses/by/4.0/. Suggested attribution: "Pravah synthetic corpus,
GenAI Engineering: LLM Apps, RAG and Agents (course data, fictional)". The fonts in `tools/fonts/`
are © The Noto Project Authors under the SIL Open Font License 1.1; their licence texts are
`tools/fonts/OFL-NotoSans.txt` and `tools/fonts/OFL-NotoSansDevanagari.txt`.

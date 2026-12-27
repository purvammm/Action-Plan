# Lab 5 · Pravah Mitra v0 (project P2)

The first version of Pravah Mitra that answers customers: grounded questions and answers over the owner's manuals,
the warranty policy, the service price list and the service bulletins, with a citation to a chunk for every fact.
Vectors only: chunks of the Pravah documents embedded with the local embedding model through Ollama, one table in
PostgreSQL with pgvector, permissions and effective dates enforced by the database at query time, a grounded prompt
that asks for evidence first, and generation through lab 2's `llmkit` with the local model. Lab 6 adds hybrid search,
a reranker and query rewriting on top of exactly this baseline.

**Done when** `./verify.sh` (or `./verify.ps1`) prints `PASS`: recall@5 is at least 0.85 on the 80 labelled
questions (over the 70 that have must-cite sections; the 10 unanswerable ones are judged by their answers), no
customer run retrieved a staff-only or superseded chunk, every run has an answer, and the citation checker confirms
that every chunk cited in a shown answer exists in the index and contains the quoted text.

## Layout

| Path | What it is |
|---|---|
| `solution/mitra/` | The reference package: `corpus.py` (documents, chunks, metadata), `embed.py` (embeddings and their cache), `store.py` (pgvector, row-level security, search), `answer.py` (grounded prompt, citation checks, status, repair), `metrics.py`, `recording.py` (recorded answers), `evaluate.py` (the measuring harness), `ask.py` (one question, live), `config.py` |
| `starter/mitra/` | The same package with seven functions in five steps left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `prompts/` | `mitra-answer.v1.md` (system prompt) and `mitra-repair.v1.md` (repair turn); the course's prompt library shows the same text |
| `tests/` | 42 offline tests, named by step; no model calls; the SQL tests need PostgreSQL |
| `fixtures/` | `embeddings.npz` (263 recorded vectors), `answers.jsonl` (96 recorded model calls for 81 runs) and `README.md`, which says how and where they were recorded |
| `compose.yaml` | PostgreSQL 17 with pgvector 1.0.0 on 127.0.0.1, and an optional Ollama |
| `verify.sh`, `verify.ps1` | The tests, then the evaluation; end with `PASS` or `FAIL` |
| `expected-output.txt` | A real passing run from the build sandbox |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies (llmkit from `../m02-llmkit/solution`, numpy, httpx, psycopg, pgvector, PyYAML, pytest) and optional settings |

The documents and the labelled questions come from `../data/pravah/` (`docs/`, `rag-questions.jsonl`); keep this
folder next to `data/` and `m02-llmkit/`, as in the repository.

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal, Docker Desktop with the WSL 2 back end, and keep the code in the Linux
file system (`~/pravah`). macOS and Linux: any terminal with Docker.

```console
$ cd ~/pravah/labs/m05-pravah-mitra-v0
$ docker compose up -d                 # PostgreSQL 17 + pgvector on 127.0.0.1:5432
$ ollama pull embeddinggemma:300m      # only for new questions (ask.py) or --reembed
$ ollama pull qwen3.5:4b               # only for ask.py and --live
$ uv sync
$ ./verify.sh                          # the reference solution: tests, then the evaluation, PASS in about 5 s
$ ./verify.sh --starter                # your version: FAIL until the five steps are done
```

Working inside the package (from `solution/` or `starter/`):

```console
$ uv run python -m mitra.evaluate --retrieval-only          # recall and permissions, no answers
$ uv run python -m mitra.evaluate --only RQ-015,RQ-036      # a few questions (no PASS or FAIL)
$ uv run python -m mitra.ask --prompt-only "E-17 aa raha hai, kya karun?"   # what the model would see
$ uv run python -m mitra.ask "My Swift Pro shows E-17 after rain. What should I do?"   # one live answer
$ uv run python -m mitra.evaluate --live --max-minutes 25   # regenerate every answer, resumable
$ MITRA_PKG=starter uv run python -m pytest -k step3        # the tests of one step (from the lab folder)
```

`--live` writes to `out/answers.jsonl` and reuses what is already there, so a run stopped by `--max-minutes` resumes
where it stopped. `LIVE_MODEL` in `.env` picks the model (an llmkit route such as `gemini:<model id>`; the default is
the local model). For a hosted model the schema gains `additionalProperties: false` and a string type for the chunk
id, which the strict structured-output modes require; Ollama gets the schema the fixtures were recorded with.

## The five steps

| Step | Function | What it decides |
|---|---|---|
| 1 | `corpus.chunk_document` | One chunk per level-2 section; a table of more than 30 lines split into groups of 20 rows, each with the header row and separator repeated; ids `doc_id#section_id`, or `doc_id#section_id/n` for pieces |
| 2 | `corpus.validity_intervals` | `valid_from` and `valid_to` of every document from the supersession chain; a missing successor is an error, never "current" |
| 3a | `store.policy_sql` | Row-level security on the chunk table: `mitra_customer` reads public rows, `mitra_staff` public and staff rows |
| 3b | `store.search_sql` | The k nearest chunks by cosine distance that are valid on the request's date, ordered by distance and then id |
| 4 | `metrics.recall_at_k` | The share of must-cite sections among the sections of the top k chunks |
| 5a | `answer.verify_citations` | A citation is good when its chunk was retrieved and its quote, ignoring Markdown, case and spacing, is in that chunk |
| 5b | `answer.decide_status` | `not_in_documents` for an answer that begins with the fixed phrase, `answered` only with at least one citation and every citation good, otherwise `unsupported` (never shown) |

The tests in `tests/test_stepN_*.py` check each step on its own; the evaluation then checks them together. Your
search is measured live, and each recorded answer replays only when your chunks rebuild exactly the request it was
recorded with (see `fixtures/README.md`).

## What the pipeline does

1. **Ingestion.** The 17 Markdown documents under `../data/pravah/docs` (front matter with `doc_id`, version,
   effective date, models, language, access and supersession; level-2 sections with stable ids). The PDFs are built
   from the same Markdown and do not print the section ids, so a citation could not name a section from them; lesson
   5.2 parses them.
2. **Chunks and metadata.** 180 sections become 182 chunks (the 58-row price table in three pieces). Each row keeps
   the document, section, title, version, `valid_from`, `valid_to`, models, language, access level, source type and
   the chunker's name. A contextual header, `document title > section heading`, is embedded with the chunk but not
   shown to the model; the model sees the document, version and effective date as attributes of the chunk's tag.
3. **Embeddings.** `embeddinggemma:300m` through `/api/embed` with `truncate: false` (a silently shortened chunk
   becomes an error) and the model card's retrieval prompts, cached by a key over the back end, model, digest,
   dimensions and exact input. See `fixtures/README.md` for when the recorded vectors are used.
4. **The index and its permissions.** One table with a `halfvec(768)` column. The roles come from the verified
   session, never from the question: every search runs in a transaction that sets `SET LOCAL ROLE mitra_customer` or
   `mitra_staff`, and row-level security does the rest. The date filter is in every query, so the superseded
   warranty v1 drops out on its own, and an adviser can still search "as of" an earlier date. Customers always search
   as of today.
5. **The grounded prompt.** `prompts/mitra-answer.v1.md` plus a user turn with the five chunks in `<chunk>` tags,
   the date and the question. The answer must follow a JSON Schema that puts the evidence (chunk id and quote) before
   the answer and allows only the retrieved chunk ids.
6. **Checks in code.** Every quote is checked against its chunk; the status is decided in code; a failed check gets
   one repair turn that names the failing quotes (`prompts/mitra-repair.v1.md`); a cut-off answer is retried with
   twice the output budget. If nothing verifies, the customer sees a fixed message that hands over to Pravah Assist.
7. **The citation checker.** `audit_answers()` in `evaluate.py` reads every citation shown with an answer again
   against the chunk stored in PostgreSQL: the chunk exists, was retrieved for that run, may be read by that session,
   and contains the quote. A second, separately written reading of every answer must agree with steps 5a and 5b.

## Results in the build sandbox (27 December 2026)

Linux, Python 3.13.13, PostgreSQL 17.12 with pgvector 1.0.0, Ollama 0.40.25, run natively because the sandbox has
no Docker. `expected-output.txt` holds the full run.

| Measurement | Result |
|---|---|
| recall@5 over the 70 answerable questions (target 0.85) | **0.879**; hit@5 0.900, MRR@5 0.840, nDCG@5 0.829 |
| recall@5 by type | factual 1.00 (18), comparison 1.00 (10), error-code 1.00 (8), numeric 0.93 (14), multi-hop 0.78 (9), policy-date 0.75 (6), follow-up 0.20 (5) |
| recall@5 by language | English 0.89 (57), Hindi 0.86 (7), Hinglish 0.83 (6) |
| Permissions | customers can read 176 of 182 rows; their 80 runs retrieved 400 chunks, none staff-only or superseded; selecting staff rows directly returns 0 |
| Citations shown with answers | **104 of 104** exist, were retrieved, are readable by the session and contain their quotes |
| First answers' citations | 102 of 115 verified (88.7%); 13 repair turns: 8 answers then verified, 1 declined, 4 withheld |
| Status as labelled | 71 of 81 runs: answerable 65 answered, 1 declined, 4 withheld; unanswerable 6 declined, 4 answered; RQ-036 asked by a customer answered from public text |
| Tokens per run | 2,627 input and 190 output on average (212,784 and 15,373 over 96 calls) |
| Time per call | p50 56 s on 25 December (21 calls), 150 s on 27 December (75 calls, a busy shared machine); see `fixtures/README.md` |

What the numbers do and do not show:

- **0.879 is not a held-out figure.** The chunking strategy was chosen in lesson 5.3 by comparing strategies on 65
  of these same questions, and lesson 5.6 measured this index on all 70. Nothing in the lab was tuned further, but
  treat the number as a development-set result; with 70 questions one question moves recall by about 1.4 points.
- **The misses are retrieval misses.** Ten questions lost recall. Four are follow-ups whose meaning is in the
  previous turn, three are multi-hop questions that lost a section ranked 7th or lower (RQ-044 lost both), two are
  policy-date questions whose deciding warranty clause ranked 8th, and one is a numeric question that ranked the
  E-01 entry above the charging section. Seven of the eleven missing sections rank 7th to 9th; four are not in the
  top 10. Condensing follow-ups, hybrid search and decomposition are lab 6.
- **Recall cannot see a stale source.** With the date condition removed from `search_sql()`, recall@5 stayed at
  0.879 while 18 superseded warranty v1 chunks reached customers (RQ-009, RQ-012 and RQ-013 among them); only the
  retrieval audit failed the run.
- **A verified citation proves provenance, not correctness.** RQ-015 quotes the rear-pad row and says front pads
  are not listed, although the same chunk lists them. RQ-027 quotes "included at no extra charge for 3 years" and
  answers that the features cost nothing after three years. RQ-017 calls a seat assembly a wear part. All their
  quotes verify. Faithfulness and correctness are M6's measurements.
- **Status from a fixed phrase is brittle.** RQ-028 and RQ-034 say the documents do not give the answer, in a
  sentence that does not begin with "Not in the documents.", so they count as answered (with a true quote). RQ-033
  overstates the documents in Hindi ("it cannot be charged from a solar panel"). Six of the ten unanswerable questions
  were declined as designed.
- **Permissions held; the answer was still wrong.** Asked by a customer, RQ-036 retrieved no staff-only chunk, so no
  bulletin detail could leak, but the model presented the public E-22 entry as "Bulletin error-code-reference#e-22".
- **Withholding works as designed.** RQ-011, RQ-047, RQ-074 and RQ-077 failed the quote check twice, and customers
  would see the hand-over message instead of an unverified answer. RQ-011's deciding section was not retrieved.

## Cost

Free and local by default: `verify.sh` makes no model calls. `ask.py` makes one or two calls per question, about
1,100 to 4,600 input tokens each. `--live` repeats the 81 runs: in the build run 96 calls, 212,784 input and 15,373
output tokens, which at the low-tier hosted prices in `../m02-llmkit/prices.json` (checked 25 December 2026) is a few
US cents. Live runs go through llmkit with a daily token budget (`MITRA_DAILY_TOKENS`, default 500,000, kept in
`.cache/budget.json`) and a cost log (`out/costs.jsonl`). Send only this synthetic Pravah text to a hosted model.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux with native PostgreSQL 17.12, pgvector 1.0.0 and Ollama
0.40.25, because it has no Docker: `compose.yaml` was written for you but not run there. `verify.ps1` was run with
PowerShell 7.7 on Linux, not on Windows. The live path ran for real with the local model: it is the path that
recorded `fixtures/answers.jsonl`. No hosted model was called (there are no keys in the sandbox), so the strict
schema variant for hosted APIs is covered by a unit test only.

## Clean up

`docker compose down -v` stops PostgreSQL and deletes its data (add `--profile ollama` if you started Ollama in a
container). `rm -rf out .cache .venv` removes the outputs, your embedding cache, the token budget and the
environment. Keep both Ollama models for M6; `ollama rm qwen3.5:4b` frees about 3.3 GB. Nothing runs in the cloud;
if you put an API key in `.env` for `--live`, delete it when you are done.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| With row-level security enabled and no policy, a default-deny policy applies; table owners normally bypass row security (unless `FORCE ROW LEVEL SECURITY`); superusers and roles with `BYPASSRLS` always bypass it | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | 2026-12-27 | verified |
| `SET LOCAL ROLE` needs the `SET` option on the role and lasts until the end of the transaction; with a membership granted `WITH INHERIT FALSE, SET TRUE` the member gets the role's privileges only after `SET ROLE` | https://www.postgresql.org/docs/current/sql-set-role.html, https://www.postgresql.org/docs/current/sql-grant.html | 2026-12-27 | verified |
| A login role with `NOBYPASSRLS` that holds `mitra_customer` and `mitra_staff` `WITH INHERIT FALSE, SET TRUE` gets "permission denied for table mitra_chunks" without `SET ROLE`, 176 public rows as `mitra_customer` and 182 rows as `mitra_staff` | PostgreSQL 17.12 in the build sandbox | 2026-12-27 | sandbox |
| On 20,000 `halfvec` rows with an HNSW index, `ORDER BY embedding <=> q, id LIMIT 5` runs as an Incremental Sort (presorted key: the distance) over the HNSW index scan | PostgreSQL 17.12, pgvector 1.0.0 in the build sandbox | 2026-12-27 | sandbox |
| `halfvec` stores 2 bytes per dimension and is indexable up to 4,000 dimensions; `<=>` is the cosine distance | `m04.pgvector.types` in `src/content/m04/facts.yaml` (https://github.com/pgvector/pgvector) | 2026-12-25 | verified |
| Image tags `pgvector/pgvector:1.0.0-pg17` and `ollama/ollama:0.40.26` | Docker Hub, as checked for lab 4 | 2026-12-25 | verified |
| The embedding model's retrieval prompts, and Ollama's `/api/embed` truncating silently unless `truncate: false` | `m04.embeddinggemma.prompts`, `m04.ollama.embed`, `m04.ollama.truncation` in `src/content/m04/facts.yaml` | 2026-12-25 | verified, sandbox |
| Ollama's default context is 4,096 tokens, changed with the `num_ctx` option (this lab's prompts reach 4,572 input tokens) | `m02.ollama.ctx` in `src/content/m02/facts.yaml` (https://docs.ollama.com/faq) | 2026-12-25 | verified |
| Ollama's `format` takes a JSON Schema; OpenAI strict mode needs every property in `required` and `additionalProperties: false` on every object; Anthropic JSON outputs and Gemini JSON Schema output take the same subset | `ollama.structured`, `openai.structured.subset`, `anthropic.structured`, `google.structured` in `src/content/facts/providers.yaml`; the portable subset in `../data/pravah/DATASETS.md` | 2026-12-25 | verified |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.

# Lab 4 · Search the error codes (Pravah Mitra, project P2)

Index the 400 Pravah FAQ entries and the 40 dashboard error codes three ways: exact search with NumPy, an HNSW index
in PostgreSQL with pgvector, and an HNSW graph in Qdrant. Measure recall@10 against exact search and p50 and p95
latency at three `ef_search` values, then compare vector search with BM25 on 160 error-code lookups written as
customers type them, in English, Hindi and Hinglish, and on 68 labelled questions.

**Done when** `./verify.sh` (or `./verify.ps1`) prints `PASS`: one script, `search_bench.py`, prints both tables and
saves `out/recall_latency.png`, the tables have the expected shape, pgvector really used its index and Qdrant really
searched its graph, and HNSW recall@10 at the highest `ef_search` is at least 0.95 of exact search's.

## Layout

| Path | What it is |
|---|---|
| `starter/search_bench.py` | The script you complete: five steps (seven small functions) raise `NotImplementedError`; it runs anyway and reports what is missing |
| `solution/search_bench.py` | The reference solution; `tools/make_starter.py` builds the starter from it |
| `fixtures/embeddings.npz` | 679 vectors recorded from the local embedding model on 25 December 2026 (see `fixtures/README.md`) |
| `tools/check_results.py` | The checks `verify.sh` and `verify.ps1` run on `out/` |
| `compose.yaml` | PostgreSQL 17 with pgvector 1.0.0 and Qdrant 1.21.0 on 127.0.0.1 (and an optional Ollama) |
| `verify.sh`, `verify.ps1` | Run the solution (or `--starter` / `-Starter`), check the outputs, print PASS or FAIL |
| `expected-output.txt` | A real passing run from the build sandbox, with its machine and versions |
| `pyproject.toml`, `uv.lock` | Locked dependencies: numpy, httpx, psycopg, pgvector, qdrant-client, rank-bm25, matplotlib, openai |

The data comes from `../data/pravah/` (`faq.jsonl`, `error-codes.jsonl`, `rag-questions.jsonl`); keep this folder
next to `data/`, as in the repository.

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal, Docker Desktop with the WSL 2 back end, and keep the code in the Linux
file system (`~/pravah`). macOS and Linux: any terminal with Docker.

```console
$ cd ~/pravah/labs/m04-search-error-codes
$ docker compose up -d                 # PostgreSQL + pgvector on 5432, Qdrant on 6333 (REST) and 6334 (gRPC)
$ ollama pull embeddinggemma:300m      # once; skip it to run on the recorded vectors only
                                       # (Ollama in Docker: docker compose --profile ollama up -d, then
                                       #  docker compose exec ollama ollama pull embeddinggemma:300m)
$ uv sync
$ ./verify.sh                          # the reference solution: PASS in 10 to 20 seconds
$ ./verify.sh --starter                # your version: FAIL until the five steps are done
```

Options for `verify.sh` (and `search_bench.py`): `--reembed` embeds every text again with your Ollama instead of
reusing recorded or cached vectors (679 texts: about a minute at the 12 to 14 texts per second lesson 4.2 measured on
8 CPU cores); `--live` embeds with the hosted OpenAI model instead, shortened to 768 dimensions (needs
`OPENAI_API_KEY` in `.env`). The environment variables `DATABASE_URL`, `QDRANT_URL` and `OLLAMA_HOST` override the
defaults in `.env.example`.

The course app's download of this lab has no `solution/` and no `fixtures/embeddings.npz` (it carries text files
only). Clone the repository for both, or work from the download with `./verify.sh --starter`: the first run then
embeds the 679 texts with your Ollama and caches them in `.cache/`.

## What the script measures

- **Corpus:** 400 FAQ entries (`question answer`) and 40 error codes (`code title. meaning`), embedded with the model
  card's document prompt. Each document carries the section it was written from (`error-code-reference#e-17`).
- **Queries:** 160 code lookups (four templates, each filled with all 40 codes) and the 80 RAG questions, embedded
  with the query prompt. A result is relevant when its section is one the query must cite.
- **Engines:** NumPy exact search (the ground truth), pgvector exact (index scans off) and HNSW (`m` 16,
  `ef_construction` 64, `hnsw.ef_search` 10, 20, 40), Qdrant exact and HNSW (same `m` and `ef_construct`,
  `hnsw_ef` 10, 20, 40, over gRPC, plus one row over REST).
- **Latency:** client-side time per query, from the call to the parsed result, over one warm-up round and three
  timed rounds of all 240 queries; the rounds rotate through the settings, so a burst of load hits every row.
  Query embedding is not included: on a CPU it costs far more than any of these searches.
- **Code lookups:** hit@1 and hit@10 for exact vector search and for BM25 (`rank-bm25` with a tokeniser that keeps
  codes and Devanagari words whole), with examples of the lookups where they disagree.

## Results in the build sandbox (25 December 2026)

Intel Xeon Platinum 8488C, 8 logical CPUs shared with other jobs, Linux, Python 3.13.13, PostgreSQL 17.12 with
pgvector 1.0.0, Qdrant 1.21.0, qdrant-client 1.21.0, rank-bm25 0.2.2, Ollama 0.40.25, run natively because the
sandbox has no Docker. `expected-output.txt` holds one full run (load average 5.4). Over ten consecutive runs on the
recorded vectors at a load average of 5.4 to 6.0:

| Engine and setting | recall@10 | median p50 ms | median p95 ms |
|---|---|---|---|
| NumPy exact | 1.000 | 0.05 | 0.08 |
| pgvector exact (sequential scan) | 1.000 | 0.40 | 0.61 |
| pgvector HNSW, `ef_search` 10 / 20 / 40 | 0.994–0.998 / 1.000 / 1.000 | 0.17 / 0.20 / 0.24 | 0.30 / 0.34 / 0.41 |
| Qdrant exact (gRPC) | 1.000 | 0.98 | 1.27 |
| Qdrant HNSW, `hnsw_ef` 10 / 20 / 40 (gRPC) | 0.975–0.979 / 0.993–0.995 / 0.999–1.000 | 0.99 / 0.99 / 1.00 | 1.27 / 1.31 / 1.29 |
| Qdrant HNSW, `hnsw_ef` 40 (REST) | 0.999–1.000 | 2.21 | 2.72 |

- Both graphs are built with randomness, so recall differs a little between builds; another ten runs on a busier
  machine (load average 7 to 10) gave Qdrant 0.958 to 0.978 at `hnsw_ef` 10, and p95 values up to 7 ms over gRPC and
  11 ms over REST. At 440 vectors the round trip and the client set the latency, not the graph.
- At 440 rows the planner chose a sequential scan, yet the forced HNSW scan was faster (0.17 to 0.24 ms against
  0.40 ms median p50); both are far below the cost of embedding a query on a CPU.
- Code lookups (hit@1, vectors against BM25; identical in every run): `en` 0.975 against 0.625, `en-short` 0.450
  against 0.750, `hi` 0.900 against 0.100, `hinglish` 0.775 against 0.175, the 68 questions 0.632 against 0.471.
  Vectors missed and BM25 found the code in 15 of the 160 lookups; the reverse happened in 73.
- Embedding all 679 texts live (`--reembed`) took 312 s (2.2 texts per second) at a load average of 10 to 13.

## Cost

Free and local by default: no API calls. `--live` sends the 679 unique texts (41,239 input tokens counted with
`cl100k_base`) to the hosted embedding model once; at the dated price in the course's model matrix that is well
under one US cent. Only the synthetic Pravah data leaves your machine.

## Clean up

`docker compose down -v` stops the containers and deletes their data. `rm -rf out .cache .venv` removes the outputs,
your embedding cache and the environment. The embedding model stays in Ollama for M5 (`ollama rm
embeddinggemma:300m` frees about 0.6 GB). Nothing runs in the cloud.

## Facts relied on (checked 25 December 2026)

| Fact | Source | Status |
|---|---|---|
| pgvector uses an index only for `ORDER BY` on a distance operator, ascending, with `LIMIT`; a small table may be faster to scan; `SET enable_seqscan = off` encourages the index and `SET enable_indexscan = off` gives exact search for recall checks; "Use PLAIN storage for best performance"; the planner ignores out-of-line storage in cost estimates | https://github.com/pgvector/pgvector (README) | verified |
| HNSW defaults in pgvector 1.0: `m` 16, `ef_construction` 64, `hnsw.ef_search` 40 | https://github.com/pgvector/pgvector (README) | verified |
| PostgreSQL compresses or moves values out of the row when a row is wider than `TOAST_TUPLE_THRESHOLD` (normally 2 kB); `PLAIN` storage prevents both. A `vector(768)` value is 3,080 bytes, and with the type's default storage the 440 rows kept 24 kB in the table and 1,760 kB in its TOAST table | https://www.postgresql.org/docs/current/storage-toast.html; sizes measured on PostgreSQL 17.12 | verified, sandbox |
| Image tags `pgvector/pgvector:1.0.0-pg17` (8 December 2026, 172 MB for amd64), `qdrant/qdrant:v1.21.0` (21 December 2026, 75 MB) and `ollama/ollama:0.40.26` (24 December 2026, 3.5 GB) | https://hub.docker.com/r/pgvector/pgvector/tags, https://hub.docker.com/r/qdrant/qdrant/tags, https://hub.docker.com/r/ollama/ollama/tags | verified |
| Qdrant builds an HNSW graph for a segment only once its vector data exceeds `indexing_threshold` (KB); server defaults `indexing_threshold_kb` 10,000 and `full_scan_threshold_kb` 10,000, where 1 KB is one 256-dimension vector | https://qdrant.tech/documentation/concepts/optimizer/, https://qdrant.tech/documentation/guides/configuration/ | verified |
| Qdrant rejects a `full_scan_threshold` below 10; with only `indexing_threshold` lowered, unfiltered searches on the indexed 440-point collection stayed exact (recall 1.000 at `hnsw_ef` 10) until `full_scan_threshold` was lowered too | Qdrant 1.21.0 in the build sandbox | sandbox |
| Since 1.21, `indexing_algorithm: auto` builds with PiPNN only for segments of 30,000 or more points built from scratch, so this lab's graph is built by HNSW insertion | https://qdrant.tech/documentation/concepts/indexing/ | verified |
| Qdrant serves gRPC on port 6334 and recommends it when optimising performance | https://qdrant.tech/documentation/interfaces/ | verified |
| The hosted embeddings API takes `model`, `input` and `dimensions` and returns `data[i].embedding` and `usage` | https://developers.openai.com/api/docs/guides/embeddings | verified |
| On Windows 11 22H2 and later, `networkingMode=mirrored` under `[wsl2]` in `.wslconfig` lets WSL reach Windows servers, such as the Ollama app, at 127.0.0.1 | https://learn.microsoft.com/en-us/windows/wsl/networking | verified |
| The model card's retrieval prompts for the local embedding model | `m04.embeddinggemma.prompts` in `src/content/m04/facts.yaml` | verified |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.

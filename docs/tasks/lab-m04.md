# Task: lab builder for lab 4 "Search the error codes"

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M4 lessons
(src/content/m04/*.yaml) so the lab uses what they teach, and labs/data/pravah/DATASETS.md.

You own labs/m04-search-error-codes/, src/content/m04/lab1.yaml, src/content/prompts/m04.yaml (only if the lab
uses versioned prompts).

Syllabus (A6 M4 lab): index 400 Pravah FAQ entries and 40 error codes with exact NumPy search, pgvector HNSW and
Qdrant; report recall@10 against exact search and p95 latency at three `ef_search` values, plus BM25 on code
lookups; done when one script prints the table and saves the plot.

Notes:
- Embeddings from {{model:local.embed}} through Ollama (768 dims, the model card's query/document prompts as in
  lesson 4.1); cache them to a file so re-runs do not re-embed. pgvector via psycopg (`with-pg` here; compose.yaml
  with the pgvector/pgvector image for learners), Qdrant via qdrant-client (`with-qdrant` here; compose service for
  learners), BM25 via rank-bm25. Use queries that include exact error-code lookups (E-17, E-04 ...) and
  natural-language and Hinglish questions; show where vectors miss codes and BM25 finds them.
- One script (`search_bench.py`) prints the comparison table and saves `out/recall_latency.png`; verify checks
  the table's shape and that recall@10 for HNSW at the highest ef_search is at least 0.95 of exact search.
- Real numbers only, measured here; record the environment (CPU, versions) in expected-output.txt. Keep total
  runtime of verify under about 5 minutes on a laptop (cache embeddings in fixtures/ if needed, labelled).

Validate with `tools/validate.py --module m04 --strict` (must pass). Final report ≤ 250 words with measured numbers.

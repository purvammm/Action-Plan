# Task: module writer for M5 "RAG end to end"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m05/
already holds files from an interrupted attempt, review them and continue rather than starting over.
Save each lesson as soon as it is written (your session may be cut short; finished files must stay valid).

You own src/content/m05/ except lab files: l1.yaml … l6.yaml, module.yaml, facts.yaml.

Lessons (A6 M5): 5.1 When RAG and when not (failure map); 5.2 Ingestion and parsing (PDF text layers vs
scans, OCR, layout-aware parsers such as Docling, PyMuPDF and Unstructured, tables kept whole, headers and
footers, de-duplication, document versions, incremental re-indexing); 5.3 Chunking strategies (embed
{{widget:chunking}} in "How it works"; the widget is built later); 5.4 Metadata, filters and permissions
(enforce tenancy and permissions at query time, never in the prompt); 5.5 The baseline pipeline and grounded
prompts (citations tied to chunk ids, "not in the documents" behaviour, conflicting and outdated sources);
5.6 Measuring retrieval (recall@k, precision@k, MRR, nDCG, hit rate, choosing k, error analysis by query type
and language). Closing session: review. Lab "Pravah Mitra v0" (P2) is built by a lab builder: call it lab 5,
create no lab files.

Notes:
- Real data: labs/data/pravah/docs/*.md and docs/pdf/*.pdf (stable section ids, manifest; SB-2026-002 is a
  staff-only bulletin, a natural permission example; warranty-v1 is superseded by warranty-v2 from 1 April
  2026), rag-questions.jsonl (80 labelled), faq.jsonl. Read labs/data/pravah/README.md and DATASETS.md.
  PyMuPDF is installed; for Docling or similar, install into the venv and run for real, or present as
  awareness with a verified version; never fake output.
- Real runs: embeddings from {{model:local.embed}} via Ollama, generation with {{model:local.small}} or
  {{model:local.tiny}} (temperature 0, seed), pgvector with `services: [pg]`. Measure chunking and retrieval
  choices with real numbers (subsets are fine if you say so). M4 (src/content/m04/) already teaches
  embeddings, HNSW, pgvector, Qdrant and BM25: build on it and link back, do not repeat it.
- Facts: src/content/facts/*.yaml; extra facts in m05/facts.yaml, verified on official pages.
- Prepare for must-include questions 16 (choose a chunking strategy and prove it), 17 (debug a wrong RAG
  answer step by step, retrieval before generation), 20 (RAG vs fine-tuning vs long context).
- Story beat: Pravah Mitra's launch. Cheat sheets: chunking recipes; retrieval metrics.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

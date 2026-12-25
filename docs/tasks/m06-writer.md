# Task: module writer for M6 "Advanced retrieval and RAG evaluation"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m06/
already holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is
written (your session may be cut short; finished files must stay valid).

You own src/content/m06/ except lab files: l1.yaml … l5.yaml, module.yaml, facts.yaml.

Lessons (A6 M6): 6.1 Hybrid search and reranking (BM25 plus vectors, reciprocal rank fusion and weighted
fusion, cross-encoder rerankers local vs hosted, LLM reranking, top-50 to top-5 and its latency cost; embed
{{widget:ragstep}} in "How it works"; the widget is built later); 6.2 Query transformation (rewriting,
multi-query, HyDE, decomposition for multi-hop, condensing follow-ups, language detection and translation for
Hindi and Hinglish); 6.3 Evaluating generation (faithfulness, answer relevance, context precision and recall
as in Ragas, reference-based correctness, a human review rubric, synthetic test sets and their bias, slices);
6.4 Beyond flat RAG (GraphRAG and when it repays its cost, agentic RAG, text-to-SQL with read-only roles,
multimodal retrieval as awareness); 6.5 RAG in production (embedding, retrieval and semantic answer caches and
their staleness and leakage risks, index refresh, embedding-model migration with dual indexes, cost per query,
monitoring retrieval quality). Lab "Pravah Mitra v1" (P2) is built by a lab builder: call it lab 6.

Closing session: the Phase 2 CHECKPOINT (AUTHORING §4.1 `checkpoint`): 15-minute mixed test plus a
45-minute practical "fix a planted failure (a price table split across chunks plus a superseded warranty
document still indexed) with before-and-after metrics"; set `lab_dir: labs/m06-checkpoint` (built later).

Notes:
- Real data: labs/data/pravah/docs/ (warranty-v1 superseded by v2 from 1 April 2026; price-list tables),
  rag-questions.jsonl (80), faq.jsonl, golden-set.jsonl; read DATASETS.md. Real runs: rank-bm25, embeddings
  from {{model:local.embed}}, the cross-encoder {{model:hf.rerank}} (sentence-transformers CrossEncoder,
  downloaded; CPU: keep candidate lists small, report real latency), generation and LLM-as-judge with
  {{model:local.small}} (temperature 0, seed), text-to-SQL against PostgreSQL with a read-only role
  (`services: [pg]`). Ragas is not installed: implement metrics transparently in code (cite {{fact:ver.ragas}}
  for awareness) or install it and run it for real offline with Ollama; never fake output.
- M4 and M5 (src/content/m04/, m05/) teach embeddings, vector search, BM25, chunking, the baseline pipeline
  and retrieval metrics: build on them and link back.
- Prepare for must-include questions 18 (retrieval vs generation metrics) and 19 (rerankers and when the
  latency pays). Story beat: wrong answers from the superseded warranty v1. Cheat sheet: RAG debugging checklist.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

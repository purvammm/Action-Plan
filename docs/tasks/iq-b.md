# Task: interview bank part B: embeddings and vector search (14) and RAG design, debugging and evaluation (28)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-embeddings.yaml and src/content/interview/questions-rag.yaml (top-level key
`questions:`). If they exist from an interrupted attempt, review and continue.

- embeddings: at least 14 questions (ids iq-embeddings-01…), module m04: what embeddings capture, similarity
  measures, choosing models, ANN indexes (HNSW, IVF, quantisation), pgvector vs dedicated stores, BM25 and sparse
  retrieval. Must-include questions 12–15 go here, each with `must: N`.
- rag: at least 28 questions (ids iq-rag-01…), modules m05 and m06: when to use RAG, ingestion and parsing,
  chunking, metadata and permissions, grounded prompts and citations, retrieval metrics, hybrid search and
  reranking, query transformation, generation evaluation, GraphRAG and agentic RAG, text-to-SQL, caching and
  index migration, debugging wrong answers, cost per query. Must-include questions 16–20 go here.
- Use the course's real measurements: lab 4 (labs/m04-search-error-codes/expected-output.txt: recall and latency of
  NumPy, pgvector and Qdrant; BM25 vs vectors on code lookups by language), lesson 6.1's finding that the
  cross-encoder lowered recall@5 on this corpus while weighted fusion helped, and the chunking widget's hit rates
  (lesson 5.3). Debugging and design questions should feel like real loops (the superseded warranty, Hindi queries
  retrieving nothing, a price table split across chunks).

Validate (`tools/validate.py --quiet`: no errors from your files). Final report ≤ 250 words.

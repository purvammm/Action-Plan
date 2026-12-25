# Task: lab builder for lab 5 "Pravah Mitra v0" (P2)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M5 lessons (src/content/m05/*.yaml),
the M6 lessons' measured results (src/content/m06/*.yaml), labs/m02-llmkit/README.md (llmkit API), labs/m04-search-error-codes/
(how lab 4 runs pgvector and caches embeddings) and labs/data/pravah/DATASETS.md.

You own labs/m05-pravah-mitra-v0/, src/content/m05/lab1.yaml, src/content/prompts/m05.yaml.

Syllabus (A6 M5 lab): grounded Q&A over the owner's manual, warranty policy, service price list and service
bulletins with chunk-level citations; done when recall@5 is at least 0.85 on 80 labelled questions and a checker
confirms every cited chunk exists and contains the quoted text.

Notes:
- Ingest labs/data/pravah/docs (Markdown with stable section ids; PDFs exist too), heading-aware chunking with
  metadata (doc_id, section, model, language, effective date, access level: SB-2026-002 is staff-only and must never
  reach a customer; warranty-v1 is superseded), embeddings from {{model:local.embed}} via Ollama (cache them),
  pgvector (`with-pg` here, compose.yaml for learners), permission filters at query time, a grounded prompt with
  chunk-id citations and quotes, "not in the documents" behaviour, generation through llmkit with
  {{model:local.small}}. This is the v0 baseline (vectors only); lab 6 adds hybrid search and reranking.
- Two measurements: recall@5 on rag-questions.jsonl (80; needs no generation) and the citation checker over the
  generated answers. CPU generation is slow (about 20-40 s per answer): record answers for all 80 with a resumable
  `--record` file of fixtures (model, params, date), keeping each tool call under 28 minutes; verify replays them
  offline and also runs live retrieval; `--live` regenerates.
- Real numbers only; put them in expected-output.txt and the lab page. If recall@5 < 0.85, improve chunking and
  metadata honestly (and say what you changed), do not tune on the reported set without saying so.
- Prompt library entries in src/content/prompts/m05.yaml must match the lab's prompt files exactly.

Validate with `tools/validate.py --module m05 --strict` (must pass). Final report ≤ 250 words with measured numbers.

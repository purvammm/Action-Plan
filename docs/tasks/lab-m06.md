# Task: lab builder for lab 6 "Pravah Mitra v1" (P2) and the Phase 2 checkpoint folder

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M6 lessons (src/content/m06/*.yaml,
especially their measured results) and module.yaml (its `checkpoint`), lab 5 (labs/m05-pravah-mitra-v0/: README,
solution, fixtures, verify scripts) and labs/data/pravah/DATASETS.md.

You own labs/m06-pravah-mitra-v1/, labs/m06-checkpoint/, src/content/m06/lab1.yaml, src/content/prompts/m06.yaml.

Syllabus (A6 M6 lab): add hybrid search, a reranker and query rewriting to Pravah Mitra v0, and run retrieval and
generation metrics before and after; done when recall@5 and faithfulness both improve on the 80-question set and
`make eval` produces the comparison report.

Notes:
- Build on lab 5's code (path dependency or a documented copy), same chunks, same embeddings cache, same k.
- Measure honestly. Lesson 6.1 found on this corpus that equal-weight RRF lowered recall@5 (0.850 vs 0.879 for
  vectors), weighted fusion raised it (0.907), and the cross-encoder {{model:hf.rerank}} lowered it (0.864) at about
  3 s per question on CPU; condensing follow-ups and translating Hindi for BM25 helped. Ship the configuration that
  the dev numbers support, keep the reranker as a measured option in the report, and say plainly which stages
  helped. Do not tune on the reported numbers without saying so; if you need a dev/test split of the 80 questions,
  define it once and record it.
- Faithfulness and correctness: a calibrated local judge as in M6 lesson 6.3 and M10 ({{model:local.small}},
  temperature 0, seed), with the judge prompt versioned in src/content/prompts/m06.yaml. Generation is slow on CPU
  (about 30-60 s per answer under load): record answers and judge verdicts to resumable fixtures with model,
  parameters and date; use `WITH_OLLAMA_PRIVATE=1 with-ollama ...` for long runs (AUTHORING §1); keep each tool
  call under 28 minutes. verify replays offline; `--live` re-runs.
- `make eval` writes the before/after comparison report (Markdown + JSON): recall@5, MRR, nDCG, faithfulness,
  correctness, per slice, with N and paired bootstrap intervals.
- Checkpoint folder `labs/m06-checkpoint/`: implement exactly what src/content/m06/module.yaml `checkpoint`
  describes (the planted index: fixed-size chunking that splits the 58-row price table and an archive folder that
  re-adds warranty-v1 as current). Provide the starter that reproduces the planted index, the trap-slice
  questions, a grader, verify scripts and a reference solution; if anything in the module's checkpoint text does
  not match what you build, report the exact change needed.

Validate with `tools/validate.py --module m06 --strict` (must pass). Final report ≤ 250 words with measured numbers.

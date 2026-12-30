# 0002 · The reranker was measured and not shipped

Status: accepted for release 1.0 (30 December 2026)

## Context

A cross-encoder rescores each retrieved chunk against the question, and it is the usual next step after hybrid
search. Lab 6 built one as an option over v1's retrieval (BM25 and vectors fused with weight 0.8, chosen on the
development split, with follow-ups condensed and Hindi and Hinglish translated for BM25), using the multilingual
cross-encoder the course pins as `hf.rerank`.

## Decision

Ship v1's retrieval without the reranker. The latency budget of an answer goes to generation.

## Evidence

- Lab 6, 70 labelled questions on the test split: recall@5 was 0.929 without the reranker, 0.886 with the
  cross-encoder over the top 10 and 0.879 over the top 20. It lost RQ-012, RQ-023, RQ-044, RQ-050 and RQ-051 and
  gained RQ-037 (labs/m06-pravah-mitra-v1/README.md, 27 and 28 December 2026).
- It took 9 s per question for the top 10 and 18 s for the top 20 at p50 on the build machine's CPU.
- The ceiling was low: 0.979 of the must-cite sections were already in v1's top 20 and 0.929 in its top 5, so the
  most any reranker could add was 5 points, and this one ranks by a notion of relevance that differs from Pravah's
  labels.
- Lesson 6.1 saw the same direction on its own retriever: recall@5 fell from 0.907 to 0.864 and MRR from 0.834 to
  0.772, at 3.2 s per question at p50.

## Consequences

- No reranking step in the request path, and no cross-encoder to load and keep warm in the service.
- The labels define relevance for this product. A reranker tuned on Pravah's labelled questions, or a hosted one
  with a latency under a few hundred milliseconds, is a new decision that needs its own measurement, not a reversal
  of this one.

## Revisit when

- recall@20 stays high while recall@5 falls, which is the only room a reranker has to help;
- the labelled set grows into document types where v1 misses (tables, Hindi bulletins);
- a GPU or a hosted reranker is available at a cost the latency budget can carry.

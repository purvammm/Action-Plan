# 0001 · pgvector in PostgreSQL, not a dedicated vector database

Status: accepted for release 1.0 (30 December 2026)

## Context

Pravah Mitra searches a small corpus: lab 5 chunks Pravah's 17 documents (manuals, the warranty policies in force and
superseded, the price list, service bulletins, the error-code reference) into 182 sections, and lab 11 adds the
dealer bulletin SB-2026-014 after cleaning it. Every chunk carries an audience
(customers or staff) and an effective-date window, because a superseded warranty must never answer a customer (the
M6 incident) and staff-only bulletins must never reach one. The team already runs PostgreSQL for bookings. The two
candidates were pgvector in that PostgreSQL and Qdrant as a separate engine, and lab 4 ran both on the same vectors.

## Decision

Keep the vectors in PostgreSQL with pgvector, in the same table as the chunk text and its metadata. The audience is
enforced by row-level security and the effective date by a filter inside every query, so neither depends on a prompt
or on application code remembering it.

## Evidence

- Lab 4, 440 recorded vectors, HNSW in both engines with the same build parameters: pgvector reached recall@10 of
  1.000 at `ef_search` 40 with a median p95 of 0.41 ms; Qdrant reached 0.999 to 1.000 at `hnsw_ef` 40 with 1.29 ms
  over gRPC and 2.72 ms over REST. At this size the client round trip sets the latency, and both are far below the
  cost of embedding the query on a CPU (labs/m04-search-error-codes/README.md, measured 25 December 2026).
- Lab 5, with row-level security: customers can read 176 of the 182 rows, and their 80 runs retrieved 400 chunks
  with no staff-only or superseded one among them (labs/m05-pravah-mitra-v0/README.md, 27 December 2026).
- Lab 14, the Java desk on the same corpus in pgvector: 0 superseded chunks in 350 retrievals; without the status
  filter, one of the top five for the Swift Pro battery question came from the superseded warranty v1
  (labs/m14-java-service-desk/expected-output.txt).
- Lab 10's `tests/test_retrieval_matches_postgres.py` checks that the in-memory retrieval used by the gate returns
  the same chunks as lab 6's PostgreSQL retrieval.

## Consequences

- One database to secure, back up and pay for. Permissions and dates are SQL that is reviewed like any other access
  rule.
- The release's service ranks the 183 chunks in memory with lab 6's code and lab 11's permission check, because they
  fit in memory with room to spare; pgvector holds the same chunks in labs 5, 6 and 14 and in lab 13's
  `compose.yaml`. When the corpus outgrows memory, the service queries pgvector with the same filters.
- Vector search competes with bookings for the same instance, and HNSW memory and rebuild time grow with the corpus.

## Revisit when

- the corpus reaches millions of chunks, or vector queries need to scale apart from bookings (a read replica first);
- filtered queries at that size lose recall that iterative HNSW scans cannot win back (measure recall@k per filter);
- tenants need physically separate stores.

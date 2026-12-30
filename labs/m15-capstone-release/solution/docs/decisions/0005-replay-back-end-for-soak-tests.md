# 0005 · Soak tests replay recorded answers

Status: accepted for release 1.0 (30 December 2026)

## Context

P4 asks for a 30-minute soak test at 2 requests per second with errors below 1%. Every turn calls a model: against
a hosted model that costs money, and against a local model on a laptop it costs minutes per answer.

## Decision

Soak-test the service against lab 13's replay back end: real answers recorded from the local models, streamed at
their recorded token timing, and priced from their recorded token counts at the hosted rates of each model tier. A
request the recordings do not cover fails with `not_recorded`; nothing is invented. A short pass with real
generation checks the live path on its own.

## Evidence

- Lab 13: at its measured USD 3.20 per 1,000 conversations, 30 minutes against paid models would cost about
  USD 10.60 (3,600 requests at USD 0.0030 each), more than the course's whole USD 10 budget
  (labs/m13-ship-it/README.md, 29 December 2026).
- Lab 13's real-model pass on the build machine's CPU sustained one request every 75 s (5 requests, 0 errors); one
  every 40 s failed 2 of 6, one at the stream cap and one at the deadline.
- Lab 12b ran its routing variants through the same replay soak: the variants that put answers on the larger tier
  cost more per conversation and tripped lab 13's burn-rate alert, which a live soak would have found only after the
  money was spent (labs/m12-serve-route, its report).
- Replayed timing keeps the queueing real: at 2 requests per second hundreds of answers are in flight at once, so the
  soak test still exercises streams, memory, the approval path and the error path.

## Consequences

- The soak test's latency is the recorded CPU timing of a small local model, not what a customer would wait for a
  hosted one. Quote its error rate, time to first event, service overhead, memory curve and cost; do not quote its
  p95 latency as product latency.
- A change to a prompt, a model, the context size or the conversation mix stops matching the recordings, and the
  soak test fails loudly until they are recorded again (lab 13's `fixtures/README.md`).
- A routing policy whose classifier calls a model (lab 12a's tuned router) needs a recording pass before it can be
  soaked here.

## Revisit when

- a staging deployment with a hosted model and a spending cap exists: then a short live soak before each launch is
  affordable;
- production traffic drifts from the soak mix (turn traces into new soak conversations).

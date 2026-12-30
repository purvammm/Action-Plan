# Task: lab builder for lab 13 "Ship it" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. If labs/m13-ship-it/ or
src/content/m13/lab1.yaml exist from an interrupted attempt, review them and continue.

Read first: the M13 lessons (13.1 spans and the scrubber; 13.2 Phoenix, cost per trace, dashboards and alerts; 13.3
latency budgets, cancellation, hand-over, AI disclosure; 13.4 the FastAPI service, its token bucket and offline tests;
13.5 the Dockerfile, compose.yaml, deploy.sh, teardown.sh and preflight.py) and src/content/m13/facts.yaml; lab 6
(labs/m06-pravah-mitra-v1: retrieval and grounded answers), lab 9 (labs/m09-langgraph-agent: the booking agent with
approval and MCP tools) or lab 7, lab 11 (labs/m11-break-and-defend: the B6 layers), lab 12a (labs/m12-small-model:
the router package) and lesson 12.7 (the cascade policy), lab 2 (labs/m02-llmkit: prices, budgets, cost logs).

You own labs/m13-ship-it/, src/content/m13/lab1.yaml and, if the lab adds versioned prompts,
src/content/prompts/m13.yaml.

Syllabus (A6 M13 lab): deploy Pravah Mitra (RAG, agent, guardrails, router) as a FastAPI service in Docker with traces
in Phoenix and a cost dashboard, locally and then on one cloud service with a budget alert; done when a 30-minute soak
test at 2 requests per second reports p95 latency, error rate and cost, and `teardown.sh` removes every cloud resource.

Notes:
- The service composes the earlier labs by import (uv path dependencies), not by copying: retrieval and grounded
  answers, the booking agent with approval decided in the app, lab 11's layers, and a router whose policy is read from
  configuration (lab 12b, built in parallel, measures the policies; its chosen policy must drop in through that file).
  Lesson 13.4's service features stay: SSE events, API keys, a token bucket, a stream cap, deadlines, cancellation on
  disconnect, liveness and readiness, JSON logs without content, settings and secrets.
- Model back ends: `ollama` (local development), `hosted` (OpenAI-compatible through llmkit; needs a key), and `replay`,
  which streams real recorded answers with their recorded timing, for soak tests (lesson 13.5's advice).
- Observability: OpenTelemetry GenAI spans over OTLP to Arize Phoenix (installed by tools/dev/setup.d/20-phoenix.sh;
  run it for real here), cost per trace from token counts and the dated price table, a cost dashboard generated from
  the spans (requests, p50 and p95 latency, errors, cost per 1,000 conversations, per minute) and alert rules for cost
  per conversation and error rate.
- Docker and cloud cannot run here: write the multi-stage Dockerfile, compose.yaml (service, Phoenix, PostgreSQL with
  pgvector, Ollama), deploy.sh and teardown.sh for Cloud Run (consistent with lesson 13.5: Mumbai, minimum 0 and
  maximum 1 instance, secrets, USD 1 budget alert, spend cap, rollback) completely, and label them "not run in the build
  sandbox". Run lesson 13.5's preflight checks on them, and prove that teardown removes everything deploy creates by
  running both scripts against a stub `gcloud` on PATH that records commands into a state file (label it "simulated
  cloud CLI").
- Soak test: `soak.py` at a fixed 2 requests per second for `--minutes 30` (default) against the running service with
  the replay back end, reporting p50, p95 and p99 latency, time to first event, error rate, cost per 1,000
  conversations at hosted prices from the recorded tokens, and memory drift. Tool calls here end at 30 minutes and
  background processes die with the call, so start the service and run the soak inside one call for as long as fits
  (about 25 to 27 minutes) and report the actual duration honestly next to the 30-minute target. Also run a short
  real-model pass ({{model:local.tiny}} through Ollama, a few minutes at a rate this CPU sustains) to show the whole path
  with real generation.
- verify.sh and verify.ps1: offline tests with a fake model, a 60-second soak against the replay back end, preflight,
  and the stub-cloud deploy-and-teardown test; PASS or FAIL; `--starter` FAILS honestly.

Validate with `tools/validate.py --module m13 --strict` (must pass). Final report ≤ 250 words with measured numbers
(soak duration, requests, p50/p95/p99, error rate, cost per 1,000 conversations, memory drift, real-model pass).

# Task: module writer for M13 "Observability, product and deployment"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m13/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m13/ except lab files: l1.yaml … l5.yaml, module.yaml, facts.yaml.

Lessons (A6 M13): 13.1 Tracing LLM applications (spans for model calls, retrieval, tools and agent steps; the
OpenTelemetry GenAI semantic conventions: gen_ai.operation.name, gen_ai.provider.name, token-usage attributes,
opt-in content capture; their Development status and separate repository; what never to log); 13.2 An LLM
observability tool (Arize Phoenix locally: traces, evaluations, datasets; Langfuse as the alternative, self-hosted
v4 or cloud; cost per trace computed from tokens; dashboards for latency, cost, errors and quality; alerts on cost
and error spikes); 13.3 Product, UX and feedback loops (streaming and perceived latency, latency budgets per step,
cancellation, showing citations and uncertainty, fallbacks and handover to a human, feedback capture with a
reason, telling users they are talking to an AI, turning traces and feedback into eval items with consent);
13.4 A FastAPI service for LLM features (async endpoints, SSE streaming, validation, authentication and rate
limiting, timeouts and cancellation, health and readiness checks, configuration and secrets, structured logs,
tests); 13.5 Containers and the cloud (a multi-stage Docker image, Compose for the local stack, one managed
container service — Google Cloud Run's free allowance, or the AWS free plan as taught in the AWS Cloud
Architecture course — secret managers, budget alerts, minimum instances 0 and maximum 1, rollbacks, teardown).
Closing session: review. Lab "Ship it" (P4) is built by a lab builder: call it lab 13.

Notes:
- Facts: versions.yaml (ver.otel_genai, otel.genai.status, otel.genai.attrs, otel.genai.ingest, ver.phoenix,
  ver.langfuse, langfuse.v4, langfuse.v3_eol, ver.fastapi), providers.yaml (cloudrun.free, hf.spaces),
  regulation.yaml (euai.art50), changed.yaml ({{changed:otel-genai-repo}}, {{changed:langfuse-v3}},
  {{changed:hf-docker-spaces}}). Verify anything new on official pages today and add m13 facts.
- Real runs: the OpenTelemetry SDK (installed) emitting GenAI spans for a real local-model call through llmkit
  (labs/m02-llmkit/solution) and a tool call against labs/shared/pravah_api, exported to the console or an
  in-memory exporter; cost per trace from token attributes and labs/m02-llmkit/prices.json; a FastAPI SSE endpoint
  started inside the example and consumed with httpx (streaming, cancellation when the client disconnects, a
  timeout, a 429 from a rate limiter, health and readiness); structured JSON logs with PII redacted (M11).
  Arize Phoenix: install it (a separate venv under /root/.cache if it conflicts with the course venv; record the
  steps in an idempotent tools/dev/setup.d/NN-phoenix.sh) and run it for real if it works offline here, otherwise
  `run: none` with a reason. Lab 7's traces (labs/m07-booking-agent, `python -m booking_agent.run` writes
  out/traces/) use OTel-shaped spans: link to them. No Docker or cloud here: Dockerfiles, compose files and
  `gcloud run deploy` commands are complete and correct but `run: none` with a reason; give cost guardrails
  (budget alert, min 0 / max 1 instances, teardown) exactly.
- Prepare for must-include question 35 (which traces and metrics to collect for an LLM feature, and what to alert
  on). Story beat: Pravah Mitra's production launch. Cheat sheets: OpenTelemetry GenAI attributes; FastAPI SSE and
  Docker commands.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

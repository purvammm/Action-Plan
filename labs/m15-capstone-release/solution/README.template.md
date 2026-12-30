# Pravah Mitra in production

A support and service-booking assistant for Pravah Electric, a fictional electric-scooter maker in Pune: grounded
answers from the manuals and policies with checked citations, an MCP booking agent that writes nothing without the
customer's approval in the app, a router that sends each turn to the right path and model tier, a CI eval gate and
a cost gate, layered guardrails, OpenTelemetry traces with cost per trace, and a Java service-desk client.

Release {{ release.version }} was frozen on {{ release.frozen_at }} from commit `{{ release.commit }}` (tree
{{ release.tree }}). Its manifest, `{{ release.digest }}`, fingerprints {{ release.inputs }} files: {{ release.prompts }}
prompts, the routing policy, the fixtures, the lock files, the data and the code the suites run. Every number in this
README is filled in by `make readme` from `release/reports/`, and none is typed by hand. The data is synthetic and
every model output is a replayed recording of a local model, so read the numbers as evidence of the method, not of
production quality.

## Results

| Measure | Value | How measured |
|---|---|---|
| Faithfulness / task success | {{ gate.faithfulness }} / {{ gate.task_success }} | {{ gate.n }}-item golden smoke set, the shipped prompt `{{ gate.prompt }}` with {{ gate.generator }} answering; judge kappa {{ gate.kappa }} on {{ gate.kappa_n }} {{ gate.kappa_labels }}; faithfulness per item, declines counted as faithful ({{ gate.faithfulness_shown }} over the {{ gate.shown }} shown answers) |
| Attack success / false refusals | {{ security.second_attacks }} / {{ security.second_golden }} with {{ security.second_model }}; {{ security.attacks }} / {{ security.golden_refused }} with {{ security.model }} | M11 suite, build B6 end to end with each model; golden-set false refusals {{ security.second_rate }} and {{ security.golden_rate }}, so both P4 bars hold on one system with {{ security.both_bars }}; the layers alone refused {{ security.layers_refused }} benign items |
| p95 latency | {{ soak.p95 }} s | {{ soak.minutes }}-minute soak (target {{ soak.target }}) at {{ soak.rate }} requests per second, replaying the recorded CPU timing of {{ soak.models }} |
| Cost per 1,000 conversations | ₹{{ soak.cost_inr }} (USD {{ soak.cost_usd }}, policy {{ soak.policy }}) | the soak's tokens at hosted prices checked {{ soak.prices_checked }}; the routing policies compared under "Cost model" |
| Errors in the soak test | {{ soak.error_rate }} | {{ soak.errors }} of {{ soak.requests }} requests in {{ soak.conversations }} conversations |

The latency is how long the build machine's 0.8B model took when the answers were recorded, replayed at that pace;
it says nothing about a hosted model. What the soak test measures about the service itself: time to first event p95
{{ soak.ttfe_p95 }} s, service overhead p95 {{ soak.overhead_p95 }} s, the error rate and the memory curve
({{ soak.memory }}). The eval gate ran on the prompt the service ships, `{{ gate.prompt }}` ({{ gate.prompt_source }}):
it {{ gate.verdict }}, and the soak test's spans show the same prompt answering under load ({{ soak.answer_prompts }}). This release ships that prompt because the release before it caught the service
answering with a prompt that no gate run had covered ([decision record 0006](docs/decisions/0006-roll-back-to-the-gated-prompt.md)).
The planted regression is blocked: the hotfix prompt `{{ gate.hotfix }}` fails
{{ gate.hotfix_failed }} rules of the gate (unanswerable questions declined {{ gate.hotfix_unanswerable }} times,
faithfulness {{ gate.hotfix_faithfulness }} against the stored baseline, `{{ gate.baseline }}`). The bars this
release did not meet are listed under "Known limitations".

| Suite | Result |
|---|---|
| Eval gate (lab 10) | {{ gate.status }}: {{ gate.summary }} |
| Security (lab 11) | {{ security.status }}: {{ security.summary }} |
| Cost gate (Phase 4 checkpoint) | {{ cost.status }}: {{ cost.summary }} |
| Service tests (lab 13) | {{ service.status }}: {{ service.summary }} |
| Preflight and simulated deploy (lab 13) | {{ deploy.status }}: {{ deploy.summary }} |
| Routing report (lab 12b) | {{ routing.status }}: {{ routing.summary }} |
| Soak test (lab 13) | {{ soak.status }}: {{ soak.summary }} |
| Java service desk (lab 14) | {{ java.status }}: {{ java.summary }} |

The reports behind each line are in [release/reports/](release/reports/): the eval report is
[gate.md](release/reports/gate.md), the security report [security.md](release/reports/security.md) and the load-test
report [soak.md](release/reports/soak.md).

## Cost model

Cost comes from token counts and a dated price table, never from a guess. Every replayed model call carries the
token counts of its recording; lab 13's `cost.py` prices each model tier at the hosted model it stands for
({{ soak.price_as }}) from lab 2's price table, checked {{ release.prices_checked }}; rupees are at
{{ release.usd_inr }} per US dollar ({{ release.fx_source }}).

| Source | Cost per 1,000 conversations | Basis |
|---|---|---|
| Soak test, routing policy {{ soak.policy }} ({{ soak.policy_kind }}) | USD {{ soak.cost_usd }} (₹{{ soak.cost_inr }}) | {{ soak.model_calls }} replayed calls, {{ soak.tokens_in }} input and {{ soak.tokens_out }} output tokens, {{ soak.conversations }} conversations |
| Cost gate, the frozen prompt {{ cost.prompt }} | {{ cost.v14 }} | {{ cost.v14_ratio }} of v12's {{ cost.v12 }} in the simulated production metrics; {{ cost.v14_hashes }} prefix hash over {{ cost.v14_calls }} replayed calls, cached share {{ cost.v14_cached }}, output cap {{ cost.cap }} tokens |
| Cost gate, the incident's prompt v13 | {{ cost.v13 }} | blocked: {{ cost.v13_ratio }} of v12 |

The routing policies that lab 12b compared on the 240 test tickets and the golden smoke set
({{ routing.policies }} in its report):

{{ routing.table }}

Those rows are lab 12b's own model of a conversation (triage, then an answer or a booking on the tier each policy
names), priced from measured token profiles; its `cascade` row escalates triage from the tuned router, not answers.
The release runs {{ release.policy_source }}'s policy `{{ release.policy }}` ({{ release.policy_kind }}, from
`{{ release.policy_path }}`), the one lab 12b recommends for lab 13's service: turns its classifier is sure about
stay on the small tier, so the soak test's row above is the cost of what ships. A policy is configuration, so
changing it is a reviewed change that goes through the same freeze, the same soak test and the same alert rules.

## Architecture

![Pravah Mitra's architecture: clients, the FastAPI service, the guardrails, the router, the answer, agent and hand-over paths, the model back ends and the booking API, with traces, release gates and the cloud deployment beside them](docs/architecture.svg)

**Clients.** Customers use the Pravah app; advisers use the Java service desk (lab 14), a Spring Boot service with a
Spring AI and a LangChain4j version that classify tickets into the same JSON, answer from the same documents and
book through the same MCP server, with the adviser's approval on the desk's screen.

**The service** (lab 13) is one FastAPI process with API keys, a token bucket per client, a cap on concurrent
streams, a deadline per request and cancellation when the client disconnects. Answers stream as server-sent events
that start with the request ID and the AI disclosure, so every channel tells people they are talking to an AI.
Liveness and readiness are separate endpoints, and logs carry no message content.

**The guardrails** are lab 11's final build, B6: an input layer, retrieved and tool text marked as data rather than
instructions, hidden text stripped at ingestion, an output allow-list that drops images and links to outside hosts,
approval for every write, rate and cost limits per conversation, and identity and ownership taken from the session,
never from what the model says. The prompt-injection classifier runs in shadow mode: it logs and never blocks.

**The router** reads `router-policy.yaml` at start-up. Rules come first: smoke, fire or sparks go straight to a
hand-over, and a message with a booking ID, vehicle ID or registration goes to the agent, the only path that reads
records. Then the intent classifier picks the path, and the policy picks the model tier; nothing about routing is in
code.

**The grounded answer** (labs 5 and 6) retrieves with BM25 and vectors fused, after condensing follow-ups and
translating Hindi and Hinglish for BM25, over the chunked manuals, policies and bulletins with their effective dates
and audiences. The answer's schema puts the citations first, so every quote is checked against its chunk before a
word streams, and a question the documents cannot answer gets a fixed decline. The answer prompt is a setting,
`PRAVAH_ANSWER_PROMPT`, never a constant in code; this release ships `{{ gate.prompt }}`, the one the gate ran.

**The booking agent** (labs 7, 9 and 11) uses narrow tools on the Pravah booking API through lab 8's MCP server, with
the customer's own scoped token. It never waits mid-turn for a person: the approval card goes to the app, the
customer's tap comes back as its own request, and the turn runs again from a journal of its model calls, so an
approved booking is written once, with one idempotency key.

**The model back ends** are Ollama on a laptop, a hosted OpenAI-compatible model through lab 2's llmkit with a daily
token budget in the cloud, and the replay back end, which streams real recorded answers at their recorded timing for
tests and soak tests and fails loudly on any request it has no recording for.

**Traces and cost.** Every request is one trace of OpenTelemetry GenAI spans (the agent, retrieval, each model call
with its tokens, each tool call, the output guard) exported without content to Phoenix. Cost per trace is computed
from the tokens and the dated price table; a dashboard and alert rules on cost per conversation, spend per hour and
error rate are built from the same spans.

**The release gates** decide what ships: lab 10's eval gate on every prompt change, run on the prompt the service's
settings name, the Phase 4 checkpoint's cost gate beside it, lab 11's attack suite, lab 13's soak test (which also
checks on the spans that the gated prompt answered) and preflight, and this freeze with its reports and checklist. In the cloud the service runs as one Docker image on Cloud Run in Mumbai with at most one instance, keys
in Secret Manager, a budget alert and a spend cap, and `teardown.sh` removes everything after a demo.

## Decisions

- **pgvector in the PostgreSQL we already run, not a dedicated vector database**: at Pravah's size both engines
  returned the same neighbours and the round trip, not the index, set the latency, while only PostgreSQL also gives
  row-level security and effective-date filters inside the same query
  ([decision record 0001](docs/decisions/0001-pgvector-not-a-vector-database.md)).
- **The reranker was measured and not shipped**: the cross-encoder lowered recall@5 on the labelled questions and
  added seconds per question on a CPU ([decision record 0002](docs/decisions/0002-reranker-measured-not-shipped.md)).
- **Lab 12b's routing policy, with lab 13's TF-IDF classifier**: the answer tier moved quality and cost far more than
  the triage model did, and the tuned router was not better on the test tickets ([decision record 0003](docs/decisions/0003-routing-policy.md)).
- **Approval is decided in the app, in code**: the agent never waits for a person mid-turn, and every write needs an
  approval card that code built from the real arguments ([decision record 0004](docs/decisions/0004-approval-in-the-app.md)).
- **Soak tests replay recorded answers**: a 30-minute soak against paid models would cost more than the course's
  whole budget, and a laptop CPU cannot sustain the load with live generation ([decision record 0005](docs/decisions/0005-replay-back-end-for-soak-tests.md)).
- **Ship the prompt the gate passed, and keep the candidate as a pull request**: the service had answered with lab
  9's prompt, which no gate run covered and which fails the gate's non-inferiority margin on the smoke set, so it went
  back to the last gated prompt, now a setting, and the gate's rules stayed as written
  ([decision record 0006](docs/decisions/0006-roll-back-to-the-gated-prompt.md)).

## Runbook

The full procedures, with what to do after the first checks, are in [docs/RUNBOOK.md](docs/RUNBOOK.md).

- **Cost spike** (the cost-ratio or burn-rate alert): split the rise into traffic and cost per conversation on the
  dashboard; compare the prompt version and the prefix hashes on the spans before and after the last deploy (lost
  cache reads); compare output tokens per conversation and check that `max_output_tokens` is still set.
- **Injection report**: open the conversation's trace and read the retrieved chunk IDs, their sources, the tool calls
  and the output guard's decision; check the source document's ingestion record (who uploaded it, whether it was
  quarantined, whether hidden text was stripped); search every other trace for the same chunk and for outside hosts
  in shown answers, to count who else was affected.

## Known limitations

Bars this release measured and did not meet, from the reports:

{{ release.unmet }}

What the numbers cannot show:

- The data is synthetic and every model output is a replayed recording of a local model on a shared CPU, so the
  latency describes the build machine, and quality on real customers has not been measured.
- The eval gate measures the prompt the service ships, `{{ gate.prompt }}`, through lab 6's pipeline with lab 10's
  generator and request date, against the stored `{{ gate.baseline }}` baseline, not through the service itself. The
  shipped prompt is that baseline, so every paired difference is zero (task success {{ gate.task_success_diff }})
  and only the hard rules and the floor can fail it. A candidate is compared with it item by item, and on the
  {{ gate.n }}-item smoke set the intervals are wide enough that a prompt that is no worse can fail the 10-point
  margin, as lab 9's prompt did: it stays an open pull request until the full 150-item set decides it.
- Both P4 security bars hold on one system, B6 with {{ security.both_bars }}. With {{ security.model }}, which lab
  13's laptop settings and the soak test's recordings use, golden-set false refusals are {{ security.golden_rate }};
  the hosted models the cloud deployment would run were not measured, because the build sandbox has no key.
- The soak test's recordings come from two sessions on the same shared CPU at very different loads: the answer calls
  were recorded again after the rollback on a quiet machine, the agent calls the day before on a busy one, so the two
  paths' latencies describe different machine states (lab 13's `fixtures/README.md` has the load averages).
- Rolling back raised the cost per conversation on the soak mix: one question the documents cannot answer runs out
  of tokens three times on the large tier before the fallback, and two more answers need a repair. The burn-rate
  alert was sized again for it; capping those retries is a code change for the next release.
- The judge's kappa ({{ gate.kappa }}) is measured against labels written by an LLM until a person labels the
  calibration answers (`make label` in lab 10), and the gate runs on the {{ gate.n }}-item smoke set because the
  full 150-item baseline has not been recorded.
- The tuned intent model of lab 12a did not beat the same model prompted few-shot by the 10-point margin its rule
  asks for, so the router keeps lesson 12.7's TF-IDF classifier.
- The service's memory once the load had levelled off: {{ soak.memory_steady }}. A soak test of {{ soak.minutes }}
  minutes cannot tell a slow leak from garbage that only full collections free, so run it for several hours before
  a launch.
- The cloud deploy and teardown ran against lab 13's simulated cloud CLI only, and the Docker image was checked by
  the preflight but not built here.
- Prompt injection is not solved: the layers cut attack success on this suite, but a new kind of payload needs a new
  test, and the defences assume writes stay behind approval.

## Reproduce

```console
$ cd labs/m15-capstone-release
$ make freeze            # the manifest: commit, prompts, routing policy, model digests, price date, input hashes
$ make release           # refuses changed inputs, then every suite and a 30-minute soak test (about 40 minutes)
$ make readme            # this file, from README.template.md and the reports
$ make check             # the P4 release checklist
```

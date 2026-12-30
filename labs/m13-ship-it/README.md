# Lab 13 · Ship it (project P4)

Pravah Mitra goes live in the Pravah app on Monday 1 February 2027, and operations has set the launch conditions:
every request traced without customer content, cost and error alerts, streamed answers with sources, a hand-over to
advisers, an AI disclosure, one service with keys and limits, and a cloud deployment that cannot cost more than a
dollar and comes down with one command. This lab puts the whole assistant behind one FastAPI service and runs it the
way a team would before a launch: traces in Arize Phoenix, a cost dashboard from those traces, alert rules, a long
soak test, the container and cloud files, a preflight check and a teardown that is proved to remove everything.

**Done when** (syllabus): a 30-minute soak test at 2 requests per second reports p95 latency, error rate and cost,
and `teardown.sh` removes every cloud resource. `./verify.sh` (or `./verify.ps1`) prints `PASS` for your `starter/`
(`--starter`): the offline tests pass, a 60-second soak test against the replay back end has errors below 1% and runs
every path, the preflight checks pass, and deploy plus teardown against the simulated cloud CLI leave nothing behind.

## What ran in the build sandbox, and what did not

| Part | Status here |
|---|---|
| The service, its 50 offline tests, the soak tests, the dashboards and alert rules | ran (Python 3.13.13) |
| Arize Phoenix 23.3.0 (`tools/dev/setup.d/20-phoenix.sh`), receiving every soak test's spans over OTLP | ran |
| Real generation with `qwen3.5:0.8b` and `embeddinggemma:300m` through Ollama 0.40.25 on CPU | ran |
| The hosted back end: llmkit's Responses adapter, tools, streaming, retries, budget | ran against a scripted transport (tests) and Ollama's OpenAI-compatible endpoint (`index.py`); **no hosted key here** |
| `Dockerfile`, `compose.yaml` | **not run in the build sandbox** (no Docker); checked by `preflight.py`, and the build context was rebuilt from `Dockerfile.dockerignore` and the service started from it |
| `deploy.sh`, `teardown.sh` on Cloud Run | **not run in the build sandbox** (no cloud account); run end to end against the **simulated cloud CLI** in `tools/sim-cloud/` |

## Layout

| Path | What it is |
|---|---|
| `solution/pravah_ship/` | The reference package: `service.py` (FastAPI), `pipeline.py` (one turn), `router.py`, `answer.py`, `agent.py`, `retrieval.py`, `backends.py` (ollama, hosted, replay, recording), `turn.py`, `telemetry.py`, `logs.py`, `limits.py`, `cost.py`, `dashboard.py`, `soak.py`, `preflight.py`, `cloudsim.py`, `index.py`, `settings.py`, `deps.py` |
| `starter/pravah_ship/` | The same package with five functions to write (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it |
| `router-policy.yaml`, `alerts.yaml` | The routing policy and the alert rules, read at start-up; neither is in code |
| `soak-mix.yaml`, `real-pass-mix.yaml` | The 13 conversations the soak test sends, round robin by weight, and the 5 of them the real-model pass sends |
| `fixtures/` | 25 recorded model calls with their streaming timing, and 4 vectors ([fixtures/README.md](fixtures/README.md)) |
| `tests/` | Offline tests, step tests first; `fakes.py` is the scripted model |
| `Dockerfile`, `Dockerfile.dockerignore`, `compose.yaml` | The image (build context `labs/`, an allow-list) and the local stack: the API, Phoenix, PostgreSQL with pgvector, Ollama |
| `deploy.sh`, `teardown.sh` | Cloud Run in Mumbai with the guardrails, rollback and teardown |
| `tools/sim-cloud/` | The simulated cloud CLI: `gcloud.py`, `docker.py` and `curl.py` keep a fake project in a JSON file; `cloudsim.py` puts wrappers named `gcloud`, `docker` and `curl` first on `PATH` |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | Verification, and a real captured run |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies; settings with fake values |

## What comes from where

The service imports the earlier labs instead of copying them: llmkit and the fake API are uv path dependencies, and
`solution/pravah_ship/deps.py` puts the other labs' package folders on the import path (their `solution/` in a
clone, or your own `starter/`). Keep this folder next to `data/`, `shared/` and labs 2, 5, 6, 7, 11 and 12a.

| Lab | Used for |
|---|---|
| 2 `llmkit` | the dated price table, the daily token budget, the OpenAI adapter and error classes of the hosted back end |
| 5 `mitra` | the chunker, the embedding contract and recorded chunk vectors, the grounded-answer schema, the quote check, the answer prompt `mitra-answer.v1` (the default of `PRAVAH_ANSWER_PROMPT`) and the repair prompt |
| 6 `mitra_v1` | the v1 retrieval: BM25 and vectors fused at 0.8, condensed follow-ups, Hindi and Hinglish translated for BM25 |
| 7 `booking_agent` | the agent loop's pieces (through lab 11), the emergency rule and texts |
| 9, 10 | nothing by default: their `prompts/` folders are where an answer prompt's id is also looked up (lab 9 holds `mitra-answer.v2`, the open pull request below) |
| 11 `mitra_shield` | build B6: the agent with all five defence layers and identity from the session, SB-2026-014 ingested clean, the output layer |
| 12a `pravah_router` | the 12 intents, the training tickets and the router prompts |

## Run it

Windows 11: the Ubuntu (WSL 2) terminal, code in the Linux file system (`~/pravah`). macOS and Linux: any terminal.

```console
$ cd ~/pravah/labs/m13-ship-it
$ uv sync
$ ./verify.sh                                   # the reference solution: PASS in about two minutes
$ ./verify.sh --starter                         # yours: FAIL until the five steps are done
```

The service on your laptop, with Ollama running and Phoenix in another terminal:

```console
$ uv tool install arize-phoenix && phoenix serve                    # UI and OTLP on http://127.0.0.1:6006
$ cp .env.example .env                                              # then edit the keys
$ cd solution
$ OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://127.0.0.1:6006/v1/traces uv run uvicorn pravah_ship.service:app --port 8080
$ curl -N http://127.0.0.1:8080/v1/answer -H "Authorization: Bearer change-me-app-key" \
    -H "X-Customer-Token: pvh_cus_0001_ec16bc6e60cc8eb8" -H "Content-Type: application/json" \
    -d '{"question": "What does E-11 mean?"}'
```

The soak test (from `solution/` or `starter/`):

```console
$ uv run python -m pravah_ship.soak                                 # 30 minutes at 2 requests/s, replay back end
$ uv run python -m pravah_ship.soak --phoenix http://127.0.0.1:6006 # also send the spans to Phoenix
$ uv run python -m pravah_ship.dashboard --spans ../out/soak/spans.jsonl
$ uv run python -m pravah_ship.dashboard --phoenix http://127.0.0.1:6006
$ uv run python -m pravah_ship.soak --backend ollama --mix ../real-pass-mix.yaml --rate 0.01333 --minutes 6 \
    --deadline 1100 --max-streams 4                                 # the real-model pass (./verify.sh --live)
```

## The five steps

| Step | Function | What it decides |
|---|---|---|
| 1 | `limits.TokenBucket.take` | A client's request either spends a token or gets 429 with the whole seconds until one is back |
| 2 | `answer.SentenceGuard.feed` | Streamed text leaves only as whole sentences that lab 11's output layer has checked |
| 3 | `cost.trace_cost` | Cost per trace from inference spans only, cached input at its own price, local calls at their tier's hosted price |
| 4 | `dashboard.minute_rows` | The dashboard's rows: requests, errors, p50 and p95 of successes, conversations, cost per 1,000 conversations |
| 5 | `dashboard.evaluate_alerts` | Which minutes each rule of `alerts.yaml` fires for: a ratio to the baseline, an absolute burn rate, an error rate with a minimum volume |

`tests/test_stepN_*.py` check each step on its own; the service tests and the soak test then check them together.

## How the service works

```text
POST /v1/answer  ->  key and token bucket -> stream slot -> lab 11's input layer -> router
                       |- answer:   lab 6 retrieval -> lab 5's grounded answer (evidence first) -> sentences -> sources
                       |- agent:    lab 11's B6 agent (tools on the fake API) -> approval card, or the reply
                       |- handover: the emergency text and an adviser, written by code
POST /v1/approvals/{id} -> the same turn again, decided: the journal replays its model calls, then it continues
SSE events: meta (request ID, AI disclosure) -> progress -> token -> sources | approval -> done, or error
```

- **Evidence first makes streaming safe.** Lab 5's schema puts the citations before the answer, so the service
  checks every quote while the answer has not started, and streams it only when they verify; a failed check streams
  nothing and goes to lab 5's repair turn. What streams passes lab 11's output layer sentence by sentence (step 2).
- **Approval is decided in the app.** The agent never waits in the middle of a turn: lab 11's approval gate raises
  with the card that code built from the real arguments, the stream sends it and ends, and the customer's tap comes
  back as `POST /v1/approvals/{id}`. The service runs the turn again, as a LangGraph interrupt resumes (lab 9): a
  journal answers every model call the first run made, reads repeat harmlessly, the ticket write has lab 7's
  idempotency key, and what the first run appended is rolled back first.
- **The router is configuration.** `router-policy.yaml` names the classifier, the two thresholds, the path per
  intent, the tiers and the hosted price of each tier. Rules come first (smoke or fire to a hand-over, a booking or
  vehicle ID to the agent). The default classifier is lesson 12.7's TF-IDF stand-in for lab 12a's tuned model,
  fitted at start-up on lab 12a's tickets (about 8 s); `classifier.kind: model` uses the tuned model through the
  back end, with the intent's probability from its logprobs. Lab 12b's chosen policy replaces this file, or
  `PRAVAH_ROUTER_POLICY` names another one; the soak test and the dashboard price each tier with the `price_as` of
  the policy the service runs (`cost.service_price_book`, resolved like every file setting), never with this
  file's when another one is set.
- **Three back ends.** `ollama`, `hosted` (an OpenAI-compatible Responses API through llmkit's adapter, with a daily
  token budget; the system rules go first as one `developer` input item, not as top-level `instructions`, which
  GPT-6.2 and later bill uncached even on a cache hit) and `replay` (real recorded answers, released at their
  recorded offsets).
- **Traces.** One trace per request: an `invoke_agent` root, then `retrieval`, `embeddings`, one `chat` span per
  model call with provider, model, tokens, finish reason and time to first chunk, `execute_tool` per API call and
  the output guard. An allow-list exporter drops anything else before export and masks what it keeps; content capture
  stays `NO_CONTENT`. Tokens go on spans and prices never do: `cost.py` prices them from lab 2's dated table.
- **Operations.** JSON logs without content (phone numbers, e-mail addresses, registrations, vehicle and booking IDs
  masked), a health line every 30 s (worst event-loop lag, garbage-collection pauses, streams, conversations,
  threads), `/healthz` with no dependencies and `/readyz` naming the failed check.

## The answer prompt: what the gate passed, and only that

Until 30 December this service answered with lab 9's `mitra-answer.v2`, written into `answer.py` as a constant, and
no run of lab 10's gate had covered it. Lab 15a's capstone release caught it: its gate suite reads the prompt from
this lab and ran v2 the way a pull request that names it would. On the 40-item smoke set v2 holds the hard rules, the
unanswerable floor and all ten slice rules, and fails both non-inferiority rules: task success +0.025 [−0.125,
+0.175] and faithfulness −0.042 [−0.152, +0.060], whose lower ends are below the −0.10 margin. The gate's rules do
not change to let a candidate pass, so the service went back to lab 5's `mitra-answer.v1`, the last prompt the gate
passed:

- **The prompt is a setting**, `PRAVAH_ANSWER_PROMPT`, whose default is `mitra-answer.v1`; it is never a constant in
  code. The id is looked up in lab 10's `prompts/`, then lab 9's, then lab 5's, the order lab 10's gate uses, so the
  id the gate passed names the same text here. A file whose front matter declares another id is refused, and an id
  that is not found stops the start-up. Every answer and repair span records the prompt as `gen_ai.prompt.name` and
  `gen_ai.prompt.version`, and the start-up log line names it.
- **The image holds only the gated prompt**: `Dockerfile.dockerignore` no longer lets lab 9's v2 in.
- **The recordings follow the prompt**: the 13 answer and repair calls recorded with v2 were replaced by 15 recorded
  with v1; the agent and translation calls were kept ([fixtures/README.md](fixtures/README.md)).
- **The rollback costs more on this soak mix** (USD 5.13 per 1,000 conversations against 3.20, "Results" below), so
  the burn-rate rule in `alerts.yaml` was sized again in the same change: USD 50 an hour instead of 30, the same
  headroom over the measured spend. With the old ceiling it would have paged in 20 of the soak test's 25 minutes.

v2 stays an open pull request. Before it can ship, the full golden set has to decide it, in lab 10:

```console
$ cd ../m10-eval-gate
$ make baseline SET=full                          # v1's results on all 150 items, stored as the baseline
$ make record PROMPT=mitra-answer.v2 SET=full     # v2's answers and verdicts on the same items (hours on a CPU)
$ make gate PROMPT=mitra-answer.v2 SET=full       # the verdict: exit 0, or the rules v2 fails
```

Lab 10's README expects 150 items to roughly halve the intervals, which would let task success clear the margin and
leave faithfulness on it, so the hole that its item GS-063 shows (a shown answer whose figures appear in none of its
verified quotes) needs a code check as well. If v2 passes, the change that ships it sets `PRAVAH_ANSWER_PROMPT` (or
the default), adds the file to `Dockerfile.dockerignore`, records the answer calls again and runs lab 15a's release,
whose gate suite gates the prompt the settings name and whose soak suite checks it on the spans.

## Results in the build sandbox (30 December 2026)

Linux, an 8-core Intel Xeon Platinum 8488C shared with other jobs, Python 3.13.13, this lab's locked environment
(FastAPI 0.169.1, uvicorn 0.58.0, OpenTelemetry SDK 1.46.2), the answer prompt `mitra-answer.v1`.

**The soak test** (replay back end, recorded timing, 2 requests per second, Phoenix 23.3.0 ingesting the spans):

| Measure | Result |
|---|---|
| Duration | **25.0 minutes of arrivals** (the 30-minute target does not fit: tool calls end at 30 minutes, and the longest recorded turns take 7 minutes to finish), then 2.0 minutes for requests in flight; 27.0 minutes in all |
| Requests | **2,896** finished, in 2,664 conversations; 104 still in flight at the end were left out (not counted as errors or latencies) |
| Error rate | **0 of 2,896 (0.00%)** |
| Latency p50 / p95 / p99 | **14.5 s / 422.3 s / 422.3 s** (the 2,398 requests that started before the first cut-off one: 16.3 s / 422.3 s / 422.3 s) |
| Time to first event p50 / p95 / p99 | **0.007 s / 0.009 s / 0.014 s** |
| Time to first token p50 / p95 | 14.5 s / 422.2 s |
| Service overhead (latency minus model time) p50 / p95 / p99 | 0.013 s / 0.037 s / 0.044 s |
| By path, p95 | answer 85.6 s (1,936), agent 422.3 s (589), approval 14.5 s (232), hand-over 0.008 s (139) |
| Outcomes | answer path: 968 answered and 968 ended with lab 5's fallback message, which offers an adviser (5 of the 9 questions; 4 of 9 with v2); agent path: 335 answered and 254 approval cards, then 232 approvals booked; 139 hand-overs |
| Cost at hosted prices | **USD 5.133 per 1,000 conversations** (USD 13.68 in all, 5,091 replayed calls, 15.1 million input and 1.07 million output tokens; small tier priced as gpt-6-luna, large as gpt-6.2-sol, openai.low and openai.balanced in the course matrix, prices checked 25 December 2026) |
| Memory (service RSS) | 221 MB after warm-up, 499 MB at the end; from minute 13, with about 740 conversations held and 190 streams in flight both flat, **484 to 552 MB, about 34 MB per 10 minutes**, in a saw-tooth that drops at each full garbage collection |
| Concurrency | about 190 streams in flight (197 at most), 183 threads, 208 file descriptors; the event loop never more than 51 ms late; 4 full garbage collections, the longest 291 ms |
| Traces | 15,449 spans written, and Phoenix stored all 15,449; both dashboards give the same 2,896 requests and USD 5.133 |
| Alerts | none fired. With the burn-rate ceiling of USD 30 an hour that was sized for v2, the rule would have fired in 20 of the 25 minutes (USD 34.5 an hour at the median, 37.4 at most) |

Read the latency with care: the replay reproduces a 0.8B model on a shared CPU at two loads (the answer calls were
recorded on a quiet machine, 10.6 s at the median; the agent calls on a busy one, 132 s), so the p95 says how long
the build machine took, not what a customer would wait with a hosted model. What the soak test measures about the
service itself is the error rate, the time to the first event, the overhead, memory and the cost per conversation
from real token counts.

**Against the 29 December run with v2** (22.5 minutes, 2,595 requests, 0 errors): p50 latency fell from 90.7 s to
14.5 s because the answer recordings are faster, not the service, and fewer streams were in flight (about 190
against 300). Cost per 1,000 conversations rose from USD 3.204 to USD 5.133 because of the answers themselves:
RQ-026, which the documents cannot answer, now runs out of tokens three times on the large tier before the fallback
(USD 0.034 per conversation against 0.010), and RQ-006 and RQ-058 need a repair turn. First event, overhead and
memory stayed where they were.

**What the seven soak runs found.** The first two showed the event loop stalling for up to 26 seconds while the heap
grew in the first minutes (time to first event p95 32.6 s, then 13.6 s): full garbage collections were walking the
start-up state, the classifier's n-gram vocabulary above all. `gc.freeze()` after start-up removed them (run 3:
first event p95 7.75 s, then 0.016 to 0.020 s). Run 3 also failed one approval with 404: the conversation had been
dropped while its card was still valid, because the idle limit counted from the start of a long turn; it now counts
from the end, and a waiting card keeps its conversation. Runs 4 to 6 show memory still rising slowly with flat
load; breaking a reference cycle (conversation, agent state, approval callback) and `MALLOC_ARENA_MAX=2` did not
remove it. Run 7, with v1 on 30 December, rose more slowly (about 34 MB per 10 minutes against 60) in the same
saw-tooth. Garbage that only full collections free fits that shape, but 25 minutes cannot tell it from a slow leak:
run the soak test for hours before a launch.

**The real-model pass** (`qwen3.5:0.8b` and `embeddinggemma:300m` through Ollama, `OLLAMA_NUM_PARALLEL=2`, load
average up to 5.7): 5 requests at one every 75 s, 0 errors; answers p50 10.5 s and p95 15.8 s, the agent turn 24.2 s,
the hand-over 0.008 s; time to first token p50 8.9 s. Every answer call came back word for word as recorded
(RQ-002, RQ-006 with its repair, RQ-013; temperature 0, seed 7), so RQ-006 failed its quote check live too and showed
the fallback. The agent's first call chose the same tool with the same arguments; only the call id that Ollama
generates differed, and because the next two prompts carry that id they went past the recordings. `./verify.sh
--live` then ran the same pass on the same Ollama server: 5 requests, 0 errors, answers p95 13.7 s, the agent turn
4.9 s (Ollama reused the cached prompt prefixes), the whole script PASS in 5.5 minutes. On 29 December, a first
attempt at one request every 40 s fell behind: 2 of 6 failed (one 503 at the stream cap of 4, one past a
1,200-second deadline), which is this CPU's limit under load.

**The rest.** 50 offline tests pass (46 before the rollback; the four new ones check that the answer prompt is a
setting whose default is lab 5's v1, that ids resolve in lab 10's order, and that every answer and repair call sends
and traces the configured prompt). `preflight.py`: 23 of 23 checks, the last one rebuilding the image's build context
(211 files, 4.3 MB) and starting the service from it with `mitra-answer.v1`; a rushed change (ten instances, a
public endpoint, a key pasted into the flags) fails 3. The simulated cloud: `deploy.sh` ran 37 commands and created
2 budgets (the USD 1 alert and the USD 1 spend cap), 1 repository with its image, 3 secrets, 1 service account and 1
Cloud Run service; `teardown.sh` left 0 of each, and no secret value appeared on any command line. `./verify.sh` took
98 s (PASS) and 81 s with `--starter` (FAIL: 29 of the 50 tests wait for the five steps, and every soak request gets
500); `./verify.ps1` with PowerShell 7.7.1 took 98 s (PASS) and 82 s (FAIL). On 29 December, `index.py` through
Ollama's OpenAI-compatible `/v1/embeddings` gave the recorded vectors back for all 187 chunks (cosine 1.0000).

## Deploy to Cloud Run (not run in the build sandbox)

You need a Google Cloud project linked to a billing account, the gcloud CLI and Docker, and a hosted model key with
its own monthly limit. Then:

```console
$ export PROJECT=<your project> PRAVAH_API_KEYS=pravah-app:$(openssl rand -hex 24)
$ export PRAVAH_HOSTED_API_KEY=<a project key> PRAVAH_CUSTOMER_REF_KEY=$(openssl rand -hex 24)
$ ./deploy.sh                                   # budget alert and spend cap first, then image, secrets, service
$ ./deploy.sh --rollback pravah-mitra-api-00001-abc   # all traffic back to an earlier revision
$ ./teardown.sh                                 # everything deploy.sh made, then the listings: "nothing left"
```

The guardrails: Mumbai (`asia-south1`), `--min=0` and `--max=1`, no GPU, the IAM invoker check on, the three keys in
Secret Manager readable only by the service's own account, content capture off, a USD 1 budget alert at 50%, 90% and
100%, a USD 1 spend cap on Cloud Run through the Budget API (gcloud has no flag for it). The soak test uses about
1% of the free vCPU-seconds of a month (lesson 13.5), but the model behind it is not free: at the measured USD 5.13
per 1,000 conversations, a 30-minute soak against paid models would cost about USD 17 (3,600 requests at
USD 0.0047 each), more than the whole course budget of USD 10. That is why the soak test replays.

## Troubleshooting

- **`no recording for this answer call`** in the soak test: the answer prompt (`PRAVAH_ANSWER_PROMPT`), a model,
  `num_ctx` or a conversation changed, so the request no longer matches `fixtures/model-calls.jsonl`. The error names
  the nearest recording; record again (fixtures/README.md) or undo the change.
- **The service stops at start-up with `answer prompt ... is not in ...`**: `PRAVAH_ANSWER_PROMPT` names an id that
  none of lab 10's, lab 9's or lab 5's `prompts/` folders has (the image has lab 5's only). Set the id the gate passed,
  or unset it for the default.
- **The service is not ready after start-up** (`/readyz` 503): with `ollama`, a model in the settings is not pulled
  (`ollama pull qwen3.5:0.8b`, `ollama pull embeddinggemma:300m`); with `hosted`, the key or `index/` is missing.
- **Every answer ends with `deadline_exceeded` on a laptop**: a CPU model needs minutes; raise `PRAVAH_DEADLINE_S`
  (240 in `.env.example`) and keep `PRAVAH_MAX_STREAMS` at what Ollama serves at once.

## Clean up

`rm -rf out .venv .cache index`. Stop Phoenix (Ctrl+C) and delete its working folder if you set one. If you
deployed, run `./teardown.sh` and check that it prints `nothing left`; storage, secrets and the image repository bill
quietly otherwise. To stop all billing for the project, unlink billing first, then shut the project down.

## Facts relied on

| Fact | Source | Checked |
|---|---|---|
| Spend cap budgets: one project and one service (Cloud Run is `152E-C115-5142`), monthly, `EXCLUDE_ALL_CREDITS`, thresholds 0.5, 0.8 and 1.0, `spendCap.inputState: CONFIGURED`, created through the Budget API; not instant, overage billed | https://docs.cloud.google.com/billing/docs/how-to/budget-api-spend-cap | 29 Dec 2026 |
| `gcloud billing budgets list --billing-account --filter` and `gcloud billing budgets delete BUDGET --billing-account` | https://docs.cloud.google.com/sdk/gcloud/reference/billing/budgets/list, `.../delete` | 29 Dec 2026 |
| A Dockerfile-specific `<Dockerfile>.dockerignore` next to the Dockerfile takes precedence over the context's `.dockerignore` | https://docs.docker.com/build/concepts/context/ | 29 Dec 2026 |
| Responses API function tools (`type`, `name`, `description`, `parameters`, `strict`) and `function_call` / `function_call_output` input items | https://developers.openai.com/api/docs/guides/function-calling | 29 Dec 2026 |
| Ollama 0.40.25's `/v1/responses` streams `response.output_text.delta` and `response.completed`, accepts function tools and JSON Schema; `/v1/embeddings` returns the native vectors; `/api/chat` returns `prompt_eval_cached_count` and logprobs | run in the build sandbox | 29 Dec 2026, sandbox |
| Cloud Run flags, probes, lifecycle, billing, free tier, invoker check, rollback; Phoenix serve, auth and REST; FastAPI SSE; the GenAI conventions | `src/content/m13/facts.yaml` (`m13.*`) | 27 Dec 2026 |
| Phoenix 23.3.0 keeps `gen_ai.*` and custom attributes as sent and adds OpenInference copies (`llm.token_count.*`); `invoke_agent` is stored as AGENT, `chat` as LLM | run in the build sandbox | 29 Dec 2026, sandbox |

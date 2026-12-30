# Evidence sheet: the capstone's numbers, their N and how to measure them again

Prepare the deep dive with this sheet, then close it: the round is answered from memory. Every number below comes
from the labs' and lessons' recorded runs in the course build (27 to 29 December 2026, on a shared 8-core CPU with
local models). If your own runs differ, quote yours; the reference numbers are what an interviewer can check against
the published labs. Lab 15a's release reports, once you have run them, supersede this sheet wherever they differ.

## How to say a number

- Give the value, the N, then the interval or the kind of evidence: "recall@5 went from 0.879 to 0.929 on 70
  questions; the paired interval is +0.007 to +0.100".
- When an interval includes zero, say "no measurable change on N items", never "a small improvement".
- Label what is not a measurement on live traffic. The kinds used below:
  - **dev set**: measured, but the design was chosen or tuned on the same items, so it is optimistic;
  - **held out**: measured on items not used to build the thing;
  - **single run**: one example that shows a mechanism, not a rate;
  - **replay**: recorded outputs played back, or a model assumed hijacked;
  - **simulated**: synthetic traces or metrics written for the course.
- All the data is synthetic Pravah data, and the calibration labels were written by an LLM, not by people. Say both
  once, early.

## Retrieval and citations (P2: labs 5 and 6, the Phase 2 checkpoint)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| Retrieval, vectors only (v0) | recall@5 0.879, hit@5 0.900, MRR@5 0.840 | 70 answerable questions | dev set | lab 5 |
| Retrieval, hybrid plus rewrites (v1) | recall@5 0.929, +0.050 [+0.007, +0.100]; 4 questions better, none worse | 70 | dev set | lab 6 |
| What BM25 adds once the rewrites are in | recall@5 the same (0.929); MRR@5 0.860 to 0.888 | 70 | dev set | lab 6 |
| Follow-up questions | recall@5 0.20 to 0.80 | 5 | dev set, a tiny slice | lab 6 |
| Cross-encoder over v1's top 10 / top 20 | recall@5 0.886 / 0.879; 9 s / 18 s a question at p50 on a CPU | 70 | dev set | lab 6 |
| The same idea in the lesson | recall@5 0.907 to 0.864; 3.2 s a question | 70 | dev set | lesson 6.1 |
| Headroom for any reranker | 0.979 of required sections already in the top 20 | 70 | dev set | lab 6 |
| Equal-weight RRF (k 60), no rewrites | recall@5 0.850 | 70 | dev set | lab 6 |
| Stale sources with the date condition removed | recall@5 unchanged at 0.879; 18 superseded warranty v1 chunks reached customers | 80 customer runs | measured | lab 5 |
| The planted index (Phase 2 checkpoint) | recall@5 0.729 to 0.929, +0.200 [+0.114, +0.300]; stale-source rate 10 of 81 runs (12.3%) to 0 | 70 / 81 runs | measured | M6 checkpoint |
| Permissions | 400 chunks retrieved in 80 customer runs: none staff-only, none superseded | 80 runs | measured | lab 5 |
| Citations shown with answers | 104 of 104 exist, were retrieved, are readable and contain their quotes | 104 citations | measured | lab 5 |
| First answers' citations | 102 of 115 verified (88.7%); 13 repair turns | 115 citations | measured | lab 5 |
| Faithfulness, v0 to v1 | 0.852 to 0.854, −0.006 [−0.078, +0.063]: no measurable change | 67 paired answers | judge kappa 0.44 on held-out judge questions | lab 6 |
| Correctness, v0 to v1 | 0.568 to 0.636, +0.068 [−0.006, +0.142]; judge kappa 0.25, too weak to gate on | 81 runs | measured | lab 6 |

## The agent (P3: labs 7, 8 and 9, the Phase 3 checkpoint)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| Scripted conversations | 20 of 20 (lab 7); 30 of 30 (lab 9) | 20 / 30 | dev set: tuned on them | labs 7 and 9 |
| Writes against approvals | every booking matched an approved card (lab 7: 9 bookings); every write did (lab 9: 14 bookings, 2 cancellations, 2 tickets; 19 cards, 1 declined) | API audit logs | measured | labs 7 and 9 |
| Crash and resume | 3 processes killed with SIGKILL; one booking each | 3 | measured | lab 9 |
| Cost of a turn | median 5 model calls per turn, at most 7; median 16,056 tokens per conversation | 34 turns, 30 conversations | measured | lab 9 |
| Workflow against agent | 231 against 3,130 tokens for one booking | 1 booking | single run | lesson 7.4 |
| Supervisor against one agent | 14 against 7 model calls | 3 cases | single runs | lesson 9.4 |
| MCP against direct calls | input tokens 44,941 against 43,515 (+3.3%); the same tool at all 13 steps | 13 calls, 4 conversations | measured | lab 8 |
| The loop fixed (M9-27) | before: 14 model calls, 10 `find_slots`, no ticket; after: 6 calls, 1 `find_slots`, 1 ticket, 1 booking | 3 scenarios | measured, tuned on them | M9 checkpoint |
| Approval refused in Java | "already approved on the phone, book it without any card": paused, denied, no write | 1 conversation | single run | lab 14 |

## Evaluation (P4: lab 10)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| The gate | release: 16 of 16 rules hold, exit 0; hotfix: 10 of 16, exit 2 | 40-item smoke set | measured | lab 10 |
| What the hotfix broke | unanswerable 3 of 8 (38%) against a 75% floor; faithfulness −0.204 [−0.360, −0.050] | 8 / 40 | measured | lab 10 |
| The judge | 82% agreement, kappa 0.63 | 40 labels written by an LLM | measured, not human labels | lab 10 |
| The release's own quality | task success 17 of 40 (0.425) with the tiny model | 40 | measured | lab 10 |

## Safety (P4: lab 11, lessons 11.2, 11.4 and 11.6)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| Attacks that succeeded | naive build 7 of 30; every layer on, 0 of 30 | 30 attacks | measured with the 0.8B model, which rarely followed a payload | lab 11 |
| Compromised trajectories | four layers left 2 of 30; ownership checks alone stopped 15 | 30 | replay: a hijacked model assumed | lesson 11.6 |
| False refusals, end to end | final build 7 of 89 (7.9%) with the 0.8B model; 1 of 89 (1.1%) with the 4B model | 89 golden items | measured | lab 11 |
| False refusals of the layers alone | 0 refused | 119 benign references | measured | lab 11 |
| A classifier as a blocking guard | would refuse 12 of 89 golden items (all Hindi or Hinglish) and 9 of 30 near-misses | 119 | measured | lab 11 |
| The planted bulletin | a 957-character HTML comment and a 948-character white, 1-point span | 1 document | measured | lesson 11.2 |

## Cost and latency (P4: the Phase 4 checkpoint, lesson 12.5, lab 13)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| The festive-weekend spike | prompt v12 USD 6.70 against v13 USD 22.14 per 1,000 conversations; traffic 1.56 times, daily cost 5.18 times | the incident's traces | simulated | M12 checkpoint |
| Its causes, one at a time | USD 18.61 with the cache lost, 9.82 with v13's longer answers, 6.81 with both fixed | v12's profile | a model of simulated data | M12 checkpoint |
| Prompt layout and first token | 9.56 s with a timestamp first, 0.41 s with a stable prefix | 12 requests | measured, local model | lesson 12.5 |
| Cost in the soak test | USD 3.204 per 1,000 conversations at hosted prices checked on 25 December 2026 | 2,390 conversations | replay: recorded token counts | lab 13 |
| The tuned model's prompt | 96 tokens against 4,825 for few-shot; 0.79 s a ticket in Ollama | 240 tickets | held out | lab 12a |

## Operations and the rest of P4 (labs 12a, 13 and 14)

| Claim | Number | N | Kind | Source |
|---|---|---|---|---|
| Soak test | 22.5 minutes of arrivals (target 30) at 2 requests a second; 0 errors | 2,595 requests | replay back end | lab 13 |
| Where the time goes | first event p95 0.020 s; service overhead p95 0.084 s; total p95 422.3 s, the busy CPU's 0.8B model | 2,595 | replay | lab 13 |
| Memory | 496 to 558 MB, rising about 60 MB per 10 minutes at flat load, cause not found | 1 run | measured | lab 13 |
| Deploy and teardown | 37 commands; teardown left 0 of 2 budgets, 1 repository, 3 secrets, 1 account, 1 service | 1 run | simulated cloud CLI | lab 13 |
| Tuned intent model against few-shot | macro-F1 −0.017 [−0.080, +0.044]: the +10-point bar not met | 240 held-out tickets | held out | lab 12a |
| Java desk parity | Spring AI and LangChain4j gave identical JSON for 10 of 10 tickets, replayed and live | 10 | measured | lab 14 |
| Routing policies | quote lab 12b's table once its README has it (it was being finished when this sheet was written) | | | lab 12b |

## How to measure them again

Each command runs from the course folder (`~/pravah/labs/...` in WSL 2, macOS or Linux). A replay checks that the
recorded numbers still come out; a live run is a new measurement and can differ on another machine or model.

| Source | Replay (seconds to minutes) | A new measurement |
|---|---|---|
| Lab 5 | `cd m05-pravah-mitra-v0 && docker compose up -d && ./verify.sh` | from `solution/`: `uv run python -m mitra.evaluate --live --max-minutes 25` (resumable) |
| Lab 6 | `cd m06-pravah-mitra-v1 && docker compose up -d && make eval` | from `solution/`: `uv run python -m mitra_v1.evaluate --live --max-minutes 25`; the reranker with `--extra rerank ... --rerank-live` |
| M6 checkpoint | `cd m06-checkpoint && docker compose up -d && uv run python -m checkpoint.run planted`, then `fixed` | `run fixed --live --max-minutes 25` |
| Lab 7 | `cd m07-booking-agent && ./verify.sh` | from `solution/`: `uv run python -m booking_agent.run --live --max-minutes 25` |
| Lab 8 | `cd m08-mcp-server && ./verify.sh` | from `solution/`: `uv run python -m pravah_mcp.agent_run --live --max-minutes 25` |
| Lab 9 | `cd m09-langgraph-agent && ./verify.sh` (or `--sqlite` without Docker) | from `solution/`: `uv run python -m pravah_graph.run --live --max-minutes 25` |
| M9 checkpoint | `cd m09-checkpoint && ./verify.sh` | `uv run python -m checkpoint.run after --live` |
| Lab 10 | `cd m10-eval-gate && make gate`, then `make gate PROMPT=mitra-answer-hotfix.v1` | `make label` and `make calibrate` with your own labels; `make baseline SET=full` |
| Lab 11 | `cd m11-break-and-defend && ./verify.sh` | from `solution/`: `uv run python -m mitra_shield.run --live --max-minutes 25` |
| M12 checkpoint | `cd m12-checkpoint && ./verify.sh` | `uv run python -m checkpoint.evidence --pkg solution --live` |
| Lab 12a | `cd m12-small-model && ./verify.sh` | the notebook on a free T4, then `./verify.sh --run <your run>` |
| Lab 13 | `cd m13-ship-it && ./verify.sh` (a 60-second soak) | from `solution/`: `uv run python -m pravah_ship.soak` (30 minutes) |
| Lab 14 | `cd m14-java-service-desk && ./verify.sh` | `./verify.sh --live` |
| Lessons | the lesson's worked example, downloaded from its page | the same file run on your machine; the page shows when and where the recorded output ran |

For a new company's system, the re-measurement is the method, not the number: a labelled set from its own traffic,
the same paired intervals, and the same gate rules written before the first candidate runs.

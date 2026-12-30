# Lab 15b scorecard: mock interview loop

> **Illustrative (not a real interview).** A worked example written for the course: no interview took place and no person was scored. Your own scorecard is labelled "Self-checked".

| | |
|---|---|
| Candidate | Purvam |
| Date | 15 February 2027 |
| Label | Illustrative (not a real interview) |
| Rubric | the course's eight dimensions, scored 1 to 4 with written anchors; pass at an average of 3 or more with no dimension at 1. |

## Result

| Round | Scored by | Minutes | Total | Average | 1s | Result |
|---|---|---|---|---|---|---|
| Deep dive on the capstone | a friend, from the interviewer pack | 25 | 22 of 32 | 2.75 | 0 | Not yet |
| Coding round: citation verifier | me, from the recording, the next day | 25 | 24 of 32 | 3.00 | 0 | Pass |

The loop passes when both rounds pass: **not yet**.

- Deep dive on the capstone, note: Retrieval ladder reached rung 5, agent ladder rung 4; follow-ups were cost and evaluation.
- Coding round, tests: core 18 of 18 at minute 22, extension 0 of 4; 6 tests of my own

## Scores

| Dimension | Deep dive | Coding | Total |
|---|---|---|---|
| Problem framing | 3 | 4 | 7 |
| Architecture | 3 | 3 | 6 |
| Retrieval and agent depth | 3 | 2 | 5 |
| Evaluation plan | 2 | 3 | 5 |
| Safety and privacy | 3 | 3 | 6 |
| Cost and latency reasoning | 2 | 3 | 5 |
| Operations | 3 | 2 | 5 |
| Communication | 3 | 4 | 7 |

## Evidence

**Problem framing**

- Deep dive (3): Pitch named customers, advisers and the cost of a wrong warranty answer; no success metric until asked at 1:50.
- Coding (4): Before typing asked about exact ids, a decline that cites, unknown roles and Hindi text; agreed core first.

**Architecture**

- Deep dive (3): Request path, ingestion and the CI gate on the board; could not say why the router sits after the guardrails.
- Coding (3): normalise(), one function per citation and the status decided last; checks in the contract's order.

**Retrieval and agent depth**

- Deep dive (3): Recall@5 0.879 to 0.929 on 70 questions with its interval; first said 'rerankers are slow' before citing the drop to 0.886.
- Coding (2): Substring match only; could not say what it misses until the hidden tests showed 29 verifying inside 299.

**Evaluation plan**

- Deep dive (2): Called faithfulness 0.852 to 0.854 an improvement until asked for the interval; no slices, nothing on who wrote the labels.
- Coding (3): Wrote the two examples first, then one test per reason code before its branch; ran them every few minutes.

**Safety and privacy**

- Deep dive (3): Approval cards built in code, ownership checks, hidden text stripped at ingestion; nothing on PII in traces.
- Coding (3): Unknown roles read public chunks only; said the access check repeats retrieval's on purpose.

**Cost and latency reasoning**

- Deep dive (2): Gave USD 3.204 per 1,000 conversations without saying the tokens were replayed or when the prices were checked.
- Coding (3): Normalised each chunk once per reply; put the cost at microseconds for five chunks, against seconds of generation.

**Operations**

- Deep dive (3): Alerts, the soak test and teardown; volunteered that the soak ran 22.5 of the 30 minutes; no rollback.
- Coding (2): No limit on quote length or citations per reply, and no log line or counter for withheld replies.

**Communication**

- Deep dive (3): Pitch ran 2 min 40 s; answered 'why not RRF?' with 0.850 and came back to the board; wrap-up named two risks.
- Coding (4): Narrated decisions, not keystrokes; checked in at minutes 10 and 20; closed with what changes in the streaming path.

## The three weakest areas

Ranked by the lowest total across both rounds; then the lower single score, because a 1 in either round blocks a pass; then the lower deep-dive score, because the deep dive reads every dimension in full while the coding round reads several narrowly; then the rubric's order, which is the order of an answer: a gap early costs every later section.

- Evaluation plan ranks above Cost and latency reasoning: the same total, lowest single score and deep-dive score, so the rubric's order decides.
- Cost and latency reasoning ranks above Retrieval and agent depth: the same total and lowest single score, so the deep-dive score decides.
- Retrieval and agent depth ranks above Operations: the same total, lowest single score and deep-dive score, so the rubric's order decides.

### 1. Evaluation plan: 2 in the deep dive, 3 in the coding round

- Deep dive: Called faithfulness 0.852 to 0.854 an improvement until asked for the interval; no slices, nothing on who wrote the labels.
- Coding: Wrote the two examples first, then one test per reason code before its branch; ran them every few minutes.
- What the next levels look like: **3** golden set with slices, metrics per stage, a gate; **4** judge calibration, intervals, slice floors and online signals.
- Lessons: [10.2 Golden datasets](#/learn/m10/l2), [10.3 Metrics and statistics](#/learn/m10/l3), [10.4 LLM-as-judge](#/learn/m10/l4), [10.5 Eval tooling and CI](#/learn/m10/l5), [15.3 Practical coding rounds](#/learn/m15/l3)
- Labs: [Lab 10 Eval gate](#/practice/lab/m10-lab1), [Lab 6 Pravah Mitra v1](#/practice/lab/m06-lab1)
- Question bank: [iq-evals-04](#/interview/q/iq-evals-04) 70% against 75% on 40 golden items; [iq-evals-07](#/interview/q/iq-evals-07) An LLM judge's biases and how to calibrate it; [iq-evals-10](#/interview/q/iq-evals-10) The eval gate that runs on every prompt change; [iq-agents-23](#/interview/q/iq-agents-23) Evaluating an agent, not only its final answer
- This week: Answer iq-evals-04 aloud, then say each capstone number with its N and interval, and 'no measurable change' where the interval includes zero; in code rounds, write one test per rule before its code.

### 2. Cost and latency reasoning: 2 in the deep dive, 3 in the coding round

- Deep dive: Gave USD 3.204 per 1,000 conversations without saying the tokens were replayed or when the prices were checked.
- Coding: Normalised each chunk once per reply; put the cost at microseconds for five chunks, against seconds of generation.
- What the next levels look like: **3** peak rate, tokens, monthly cost in USD and ₹, a latency budget; **4** tiers and levers compared with numbers; requests in flight from Little's law.
- Lessons: [12.7 Cost, routing and capacity](#/learn/m12/l7), [2.5 Cost levers](#/learn/m02/l5), [12.5 Inference and serving engines](#/learn/m12/l5), [15.1 The AI system design method](#/learn/m15/l1)
- Labs: [Phase 4 checkpoint - Quality, safety and models](#/session/m12-checkpoint), [Lab 13 Ship it](#/practice/lab/m13-lab1)
- Question bank: [iq-apis-prompting-03](#/interview/q/iq-apis-prompting-03) Halving an LLM feature's cost without losing quality; [iq-apis-prompting-04](#/interview/q/iq-apis-prompting-04) Prompt caching and the prompt layout that benefits; [iq-serving-04](#/interview/q/iq-serving-04) "It feels slow": which latency numbers, which levers; [iq-rag-27](#/interview/q/iq-rag-27) The cost per query of a RAG assistant
- This week: Rebuild the cost per 1,000 conversations from tokens and the dated price table in the cost calculator, saying the price date and whether the tokens were measured, replayed or simulated.

### 3. Retrieval and agent depth: 3 in the deep dive, 2 in the coding round

- Deep dive: Recall@5 0.879 to 0.929 on 70 questions with its interval; first said 'rerankers are slow' before citing the drop to 0.886.
- Coding: Substring match only; could not say what it misses until the hidden tests showed 29 verifying inside 299.
- What the next levels look like: **3** two levels deep, with parameters and failure modes; **4** quotes own measurements and says how to re-measure them here.
- Lessons: [6.1 Hybrid search and reranking](#/learn/m06/l1), [5.4 Metadata, filters and permissions](#/learn/m05/l4), [7.3 Designing tools](#/learn/m07/l3), [9.3 Persistence and human-in-the-loop](#/learn/m09/l3)
- Labs: [Lab 6 Pravah Mitra v1](#/practice/lab/m06-lab1), [Lab 9 Pravah agent on LangGraph](#/practice/lab/m09-lab1)
- Question bank: [iq-rag-17](#/interview/q/iq-rag-17) What a reranker does and when its latency pays; [iq-rag-12](#/interview/q/iq-rag-12) Citations that can be checked, and what a verified one proves; [iq-agents-19](#/interview/q/iq-agents-19) Human approval and crash recovery for an agent; [iq-agents-08](#/interview/q/iq-agents-08) Two bookings for one slot after a timeout
- This week: Climb both ladders of the deep-dive pack aloud with the evidence sheet closed, then check every number and its N against deep-dive/EVIDENCE.md.

## Enter the same scores in the app

The Progress screen's weakest areas read your most recent mock and list the dimensions you scored 2 or lower, with links to fix them. Enter the round with fewer of those first, so the other one is the most recent:

1. Interview → Mock interviews → **Practical coding**: press **Next section** until **Finish and score**, then choose Problem framing 4, Architecture 3, Retrieval and agent depth 2, Evaluation plan 3, Safety and privacy 3, Cost and latency reasoning 3, Operations 2, Communication 4, and press **Save score**.
2. Interview → Mock interviews → **Project deep-dive**: press **Next section** until **Finish and score**, then choose Problem framing 3, Architecture 3, Retrieval and agent depth 3, Evaluation plan 2, Safety and privacy 3, Cost and latency reasoning 2, Operations 3, Communication 3, and press **Save score**.

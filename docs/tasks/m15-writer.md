# Task: module writer for M15 "Capstone and interview readiness"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m15/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m15/ except lab files: l1.yaml … l4.yaml, module.yaml, facts.yaml.

Lessons (A6 M15): 15.1 The AI system design method (clarify, estimate users, tokens, requests per second and cost,
architecture, deep dive on retrieval, agent or evals, safety and operations; worked designs for enterprise document
Q&A with permissions and an LLM gateway with routing and caching); 15.2 Fundamentals rapid-fire (attention, KV cache,
sampling, LoRA, DPO vs RLHF, embeddings, retrieval metrics and judge bias, each answered aloud in under a minute, with
the follow-ups interviewers use); 15.3 Practical coding rounds (BM25, reciprocal rank fusion, a chunker, a Pydantic
repair loop, a rate-limited async caller and an eval harness with confidence intervals, each written and tested
within 30 minutes while explaining choices aloud: make them `python` try-it tasks whose solution + tests the runner
executes); 15.4 Project deep-dives and behavioural stories (presenting P2 to P4 with architecture, metrics and
trade-offs; STAR stories about a failed eval, a security fix, a cost cut and a disagreement; explaining the move from
IT services to a product AI role; European loop formats). Labs "Capstone release" and "Mock interview loop" are
built by lab builders: call them labs 15a and 15b.

Closing session: the final CHECKPOINT (AUTHORING §4.1 `checkpoint`): the final mixed test (15 minutes) and a
45-minute AI system design mock interview scored with the rubric (A10: clarify 5, requirements and estimates 5,
architecture 10, deep dive 15, safety, cost and operations 7, wrap-up 3; rubric dimensions problem framing,
architecture, retrieval and agent depth, evaluation plan, safety and privacy, cost and latency reasoning, operations,
communication; pass at an average of 3 with no 1s). No lab_dir is needed for it.

Notes:
- Use the course's real measurements from labs 1–8 and the lessons (read the labs' READMEs and expected-output.txt,
  and the lessons' `after:` text) so the worked designs, deep-dive scripts and STAR stories cite real numbers the
  learner produced. Estimates use {{price:...}}, {{fact:fx.usd_inr}} and {{usd:...}} tokens; the cost calculator
  widget ({{widget:costcalc}}) belongs in 15.1.
- Loop formats and what changed in 2026: research/notes/r3-jobs-and-interviews.md and interview-frequency.md (take-
  homes, AI-allowed and AI-banned coding rounds, interrupted 30-minute designs, DSA screens at large GCCs, EU AI Act
  and GDPR inside European design answers).
- The interview bank in src/content/interview/ exists (131 questions so far): link to it, do not duplicate it.
- Cheat sheet: the AI system design method (one screen, printable).

Validate with --strict (missing-lab-page errors are expected) and run all examples. Final report ≤ 250 words.

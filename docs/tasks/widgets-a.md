# Task: widgets `ragstep` (RAG pipeline step-through, lesson 6.1) and `tracer` (agent trace viewer, lesson 9.5)

Read docs/AGENT-BRIEF.md and docs/WIDGET-BUILDER-BRIEF.md and follow both. A8 items 5 and 7 are binding. Exemplars:
src/widgets/chunking.js, scorecard.js and their recording scripts in research/scripts/.

You own src/widgets/ragstep.js(.css), src/widgets/tracer.js(.css), research/recordings/ragstep.json,
research/recordings/tracer.json, research/scripts/record_ragstep.py, research/scripts/record_tracer.py and
tests/unit/widgets/ragstep.test.mjs, tracer.test.mjs.

- ragstep: one question at a time through rewriting, hybrid retrieval, fusion, reranking, prompt assembly, answer,
  citation check and judge scores, with toggles (no rewrite, vectors only, no reranker, k of 3 or 10) that switch
  between recorded variants and show each stage's effect on recall and faithfulness. Build the recordings from lab 6
  (labs/m06-pravah-mitra-v1: its code, cached embeddings and fixtures — answers, judge verdicts, rewrites, reranker
  scores) for 4–6 questions that show different lessons (an exact error code, a Hindi question, a follow-up that needs
  condensing, a price-table question, a superseded-warranty trap). Reuse lab 6's recorded answers where the retrieved
  context is identical; generate the missing variants with the same model, prompt and parameters as lab 6 (record them,
  `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, each tool call under 28 minutes, at most about 2 hours of model time).
  Nothing is generated in the browser. Show where a variant changes recall, citations or the judge's verdict.
- tracer: recorded runs as span trees with OpenTelemetry GenAI attributes (gen_ai.operation.name, gen_ai.provider.name,
  gen_ai.request.model, gen_ai.usage.input_tokens and output_tokens, gen_ai.tool.name, plus the labs' pravah.*
  attributes) and cost per span computed from tokens and the dated price table (ctx.matrix; local models priced at a
  hosted model's rates for comparison, labelled). Sources: lab 7's traces (labs/m07-booking-agent: `python -m
  booking_agent.run` writes out/traces/) and lab 9's (labs/m09-langgraph-agent/out/traces). Tasks: the learner finds
  the root-cause span in planted failures — a loop, wrong arguments, an invented tool result, a missing approval — and
  gets feedback that explains the evidence. Produce the planted failures by running the real agent code against the
  real fake API with scripted model responses where the local model does not fail on its own, and label those traces
  "planted". Do not use labs/m09-checkpoint's failing trace (it is the Phase 3 checkpoint).
- Both: B5 controls (play, pause, step, reset, speed for the step-through; keyboard; reduced motion), both themes,
  readable at 320 px, `ctx.announce`, tiny `ctx.state`. Keep each recording under about 150 KB.

Check with the brief's commands (preview build, the lessons #/learn/m06/l1 and #/learn/m09/l5 and
#/practice/sim/<id>, 1440×900 and 390×844, light and dark, zero console errors). Final report ≤ 250 words.

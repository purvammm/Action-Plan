# Task: interview bank part D: safety (16), fine-tuning (12), serving, optimisation and cost (14)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-safety.yaml, questions-finetuning.yaml and questions-serving.yaml (top-level key
`questions:`). If they exist from an interrupted attempt, review and continue. Read the existing bank files for style
and to avoid duplicates.

- safety: at least 16 (ids iq-safety-01…), module m11: threat modelling, direct and indirect prompt injection,
  exfiltration and output handling, excessive agency, jailbreaks and content safety, guard classifiers and their
  error rates, PII and DPDP/GDPR, guardrails, supply chain, AI incident response, EU AI Act Article 50.
  Must-include 28, 29 and 30 here, each with `must: N`.
- finetuning: at least 12 (ids iq-finetuning-01…), module m12 (12.1–12.4): when to fine-tune, data preparation,
  LoRA and QLoRA memory, DPO and GRPO, evaluating a tuned model, shipping adapters and GGUF. Must-include 31 here.
- serving: at least 14 (ids iq-serving-01…), module m12 (12.5–12.7): prefill and decode, KV-cache maths, vLLM
  continuous batching and PagedAttention, quantisation, speculative decoding, routing and cascades, semantic caches,
  self-hosting break-even, load testing and percentiles. Must-include 32, 33 and 34 here.
- Use the course's real measurements: M11 (the guard classifier caught 13 of 30 attacks and flagged 9 of 30
  near-misses and 18 of 40 Hindi or Hinglish golden-set questions; the layered defence cut attack success from 30 of
  30 to 2 with no false refusals; marking untrusted content did not stop the small model repeating a planted rule),
  M12 (read the lessons' `after:` text for the CPU LoRA run, memory, TTFT, throughput, quantisation and routing
  numbers) and research/recordings/gpucalc.json. Debugging questions should feel like real loops (an email that makes
  the agent reveal another customer's booking; costs tripling after a prompt change; vLLM running out of memory at 16
  users).

Validate (`tools/validate.py --quiet`: no errors from your files). Final report ≤ 250 words.

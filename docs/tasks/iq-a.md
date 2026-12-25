# Task: interview bank part A: fundamentals (24) and APIs, prompting and structured outputs (18)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-fundamentals.yaml and src/content/interview/questions-apis-prompting.yaml
(top-level key `questions:`). If they exist from an interrupted attempt, review and continue.

- fundamentals: at least 24 questions (ids iq-fundamentals-01…), modules m01 (and m12 where KV cache or LoRA
  appear), covering tokenisers and multilingual cost, attention and the transformer, KV cache, pre-/post-training
  (SFT, RLHF, DPO, GRPO), decoding and sampling, non-determinism, reasoning models, long context, multimodality,
  hallucination. Must-include questions 1–7 (A10) go here, each with `must: N`.
- apis-prompting: at least 18 questions (ids iq-apis-prompting-01…), modules m02 and m03: provider APIs and
  streaming, errors and retries, rate limits, cost levers and prompt caching, local models, prompt anatomy,
  few-shot and reasoning, structured outputs, extraction, context engineering, prompts as code. Must-include
  questions 8–11 go here.
- Use the course's real measurements where they make an answer concrete (lessons' `after:` text and labs:
  for example lab 3's extractor numbers in labs/m03-extractor/fixtures/README.md and prompts/CHANGELOG.md, lab 2's
  llmkit design). Mix types: concept, debugging, design, coding (a short code task in the answer), behavioural only
  where natural. Tokens for model IDs, prices and limits.

Validate (`tools/validate.py --quiet`: no errors from your files). Final report ≤ 250 words.

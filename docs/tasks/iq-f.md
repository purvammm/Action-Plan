# Task: interview bank part F: AI system design questions (10) and the scenario drills (11)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-system-design.yaml (top-level key `questions:`) and src/content/interview/drills.yaml
(top-level key `drills:`). If they exist from an interrupted attempt, review and continue. Read the existing bank
files, M15 lesson 15.1 (the design method and its two worked designs) and src/app/36-interview.js (what the app
shows for questions and drills).

- system-design: at least 10 full designs (ids iq-system-design-01…, category system-design, type design), each a
  complete spoken answer of 400-700 words following lesson 15.1's method (clarify, estimates with tokens, requests per
  second and cost using {{price:...}}, {{fact:fx.usd_inr}} and {{usd:...}} tokens, architecture, one deep dive,
  safety, cost and operations), with two follow-ups. Another writer owns designs.yaml with these six exercises, so do
  not use them: a support assistant for 10 lakh users with RAG, tools and human handover; document Q&A with
  document-level permissions; extraction of 1 crore invoices a month with batch APIs; an LLM gateway with routing,
  caching and budgets; a multilingual voice booking assistant; an evaluation platform shared by many teams. Choose
  ten others that Indian product companies, GCCs and European teams really ask, for example a code-review assistant,
  a meeting-notes summariser under DPDP, an agentic refund workflow with approvals, Hinglish product search for a
  marketplace, insurance email triage and drafting, a text-to-SQL analytics assistant with row-level security,
  post-call summarisation and QA scoring at scale, content moderation with LLMs and classifiers, a grounded tutor that
  generates quizzes, contract clause extraction for long documents.
- drills.yaml: the 11 timed scenario and troubleshooting drills of A10, in the format of AUTHORING §4.7 (`id, title,
  minutes, modules, scenario, evidence, questions, root_cause, fix, prevention, model_answer`): costs tripled after a
  prompt change; JSON failures after a model upgrade; Hindi questions retrieve nothing; the assistant cites a
  superseded warranty; p95 doubled after adding a reranker; the agent loops on find_slots; an email makes the agent
  reveal another customer's booking; judge scores jumped; vLLM runs out of memory at 16 users; a remote MCP tool returns
  401 after deployment; a free-tier key hits 429 during a demo. `evidence` gives what the learner sees (log lines,
  trace excerpts, metrics, config) so the root cause can be found from evidence. Ground them in the course's real
  behaviour (lesson and lab numbers, the fake API's error shapes, lab 8's rejection codes) but do not reuse the exact
  traces or numbers of the M9 or M12 checkpoint practicals (labs/m09-checkpoint, src/content/m12/module.yaml), so the
  checkpoints are not spoiled.

Validate (`tools/validate.py --quiet`: no errors from your files) and check in a preview build (`tools/build.py --out
/root/.cache/preview/<you>.html`) that the drills render in Practice → Scenario drills with zero console errors.
Final report ≤ 250 words.

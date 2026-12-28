# Task: interview bank part E: observability, product and deployment (10), Java integration (6), behavioural (10)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-observability.yaml, questions-java.yaml and questions-behavioural.yaml (top-level key
`questions:`). If they exist from an interrupted attempt, review and continue. Read the existing bank files in
src/content/interview/ for style and to avoid duplicates (176 questions so far; must-include 1-34 are covered).

- observability: at least 10 (ids iq-observability-01…), module m13: tracing with the OpenTelemetry GenAI
  conventions, what never to log, Phoenix or Langfuse, cost per trace, dashboards and alerts, streaming and perceived
  latency, feedback loops, a FastAPI LLM service (SSE, cancellation, rate limits, health checks), containers and the
  cloud with cost guardrails. Must-include 35 here (`must: 35`).
- java: at least 6 (ids iq-java-01…), module m14: Spring AI ChatClient and advisors, structured output into records,
  tools with confirmation, RAG on pgvector, MCP from Java, LangChain4j AiServices and tool approval, testing with
  Testcontainers and recorded responses, virtual threads, when to keep AI logic in Python behind an API. Must-include
  36 here (`must: 36`). Frame answers as adding LLM features to existing Java services (research: Java appears in
  about a fifth of Indian AI postings, but sampled postings did not name Spring AI or LangChain4j).
- behavioural: at least 10 (ids iq-behavioural-01…), modules m15 and the projects: STAR answers about a failed eval,
  a security fix, a cost cut, a disagreement, a decision not to ship something, learning a new stack fast, working
  with non-technical stakeholders, and explaining the move from an IT-services training role to a product AI role
  (and to Europe: loop formats, EU AI Act and GDPR awareness). Build every story on what the learner actually built
  in this course, with the real numbers (read the labs' READMEs and expected-output.txt and the lessons' `after:`
  text: for example lab 3's v1 to v3 extractor changelog, lab 6 not shipping the reranker that lowered recall, lab 10's
  hotfix that the eval gate blocked, lab 7's fixes after the local model failed, lab 8's auth rejections, M11's
  layered defence). Never invent employers, colleagues or production incidents; where a story needs a team or a
  stakeholder, say how the learner should adapt it to their own experience. Lesson 15.4 covers the STAR method: link
  to it, do not repeat it.

Validate (`tools/validate.py --quiet`: no errors from your files). Final report ≤ 250 words.

# Task: module writer for M14 "Java integration: Spring AI and LangChain4j"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m14/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m14/ except lab files: l1.yaml … l4.yaml, module.yaml, facts.yaml.

Lessons (A6 M14): 14.1 Spring AI essentials (ChatClient, advisors, prompt templates, structured output into Java
records, streaming with Flux, portability across OpenAI, Anthropic, Gemini and Ollama, observations, the Spring Boot
4.2 baseline); 14.2 Tools, RAG and MCP in Spring AI (@Tool methods, tool-call confirmation, VectorStore on pgvector,
document readers and splitters, retrieval advisors, chat memory, MCP client and server starters); 14.3 LangChain4j
(AiServices, @Tool with requiresApproval, tool guardrails, RAG building blocks, the agentic module and A2A clients;
Spring AI vs LangChain4j vs ADK for Java and Embabel, and when to keep AI logic in Python behind an API);
14.4 Testing and operating Java AI services (Testcontainers with Ollama and pgvector, recorded responses, evaluation
from JUnit, timeouts and resilience, virtual threads for concurrent model calls, tracing with Micrometer and
OpenTelemetry). Closing session: review. Lab "Pravah service desk in Java" (P4) is built by a lab builder: lab 14.

Notes:
- Java 25 and Maven 3.9 are installed (mise); `source /root/.cache/tools/env.sh` sets the Maven repository under
  /root/.cache/m2 (~/.m2 is read-only). Examples run as `run: shell` with a small Maven project in `files:` (pom.xml +
  sources) built and run for real against local Ollama (`services: [ollama]`, {{model:local.small}} or
  {{model:local.tiny}}) and PostgreSQL with pgvector (`services: [pg]`). Verify the exact artifact coordinates,
  versions and APIs against the official Spring AI and LangChain4j documentation and Maven Central today; the first
  build downloads dependencies (allow time; keep each tool call under 28 minutes).
- No Docker here: Testcontainers code is complete and correct but `run: none` with a reason; show the same test
  passing against the native services where you can.
- Facts: versions.yaml (ver.jdk, ver.spring_boot, ver.spring_ai, spring_ai.mcp, spring_ai.confirmation,
  ver.langchain4j, langchain4j.approval, ver.testcontainers); add m14 facts verified on official pages today.
- Research (research/notes/r3-jobs-and-interviews.md): Java appears in about 19% of Indian AI postings but none of
  the sampled postings named Spring AI or LangChain4j, so frame the module as adding LLM features to existing Java
  services, honestly.
- The fake Pravah API (labs/shared/pravah_api, HTTP mode `uv run pravah-api` on 127.0.0.1:8088) and lab 8's MCP
  server (labs/m08-mcp-server) are what the Java code calls for tools.
- Prepare for must-include question 36 (add RAG and tool calling to an existing Spring Boot service). Story beat: the
  Java service-desk team joins. Cheat sheet: Spring AI and LangChain4j.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

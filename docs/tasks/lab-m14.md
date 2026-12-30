# Task: lab builder for lab 14 "Pravah service desk in Java" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M14 lessons (src/content/m14/*.yaml:
the Maven projects that ran, versions, Session API, tool confirmation, LangChain4j approval, Testcontainers) and
module facts, lab 8 (labs/m08-mcp-server: the Python MCP server, Streamable HTTP and tokens), lab 5 or 6 (pgvector
RAG over the corpus) and labs/data/pravah/tickets/ (tickets with intents).

You own labs/m14-java-service-desk/, src/content/m14/lab1.yaml, src/content/prompts/m14.yaml (include the
`desk-triage.v1` prompt the M14 writer asked for, identical to the lab's prompt file).

Syllabus (A6 M14 lab): a Spring Boot 4.2 service that classifies tickets with structured output, answers from
pgvector-backed RAG and books slots through the Python MCP server, plus a LangChain4j booking tool with approval;
done when Testcontainers-based JUnit tests pass and both versions return the same JSON for 10 recorded tickets.

Notes:
- Java 25 and Maven via mise; `source /root/.cache/tools/env.sh` sets the Maven repository under /root/.cache/m2.
  The sandbox was reset on 29 December, so that repository starts empty: the network is open and Maven downloads
  what the M14 lessons' projects and your lab need (Spring Boot 4.2, Spring AI 2.1.x, LangChain4j 1.25.x,
  Testcontainers); pin the versions from src/content/m14/facts.yaml. If labs/m14-java-service-desk/ or
  src/content/m14/lab1.yaml exist from an interrupted attempt, review them and continue. Local models through Ollama ({{model:local.small}}),
  PostgreSQL with pgvector via `with-pg` (the sandbox's PostgreSQL has no uuid-ossp: use gen_random_uuid()), lab 8's
  MCP server started inside your test command.
- No Docker here: write the Testcontainers tests completely (pgvector/pgvector and ollama/ollama images) and give them
  a profile or system property that runs the same tests against already-running native services; run that variant
  for real and say plainly that the Testcontainers variant was compiled but not run.
- "Both versions return the same JSON for 10 recorded tickets": record the model responses for 10 tickets once
  (fixtures with model, parameters, date), replay them into the Spring AI and the LangChain4j implementations, and
  assert identical ServiceRequest-style JSON; also run them live once against Ollama and report agreement honestly.
- Approval: the LangChain4j booking tool and the Spring AI tool both require an approval decision that comes from the
  app (a test double for the UI), never from model text.
- verify.sh / verify.ps1: `mvn -q verify` with the native-services profile (start services the way the README says),
  PASS/FAIL; `--starter`; keep a full verify under about 10 minutes on a laptop after dependencies are cached.

Validate with `tools/validate.py --module m14 --strict` (must pass). Final report ≤ 250 words with measured numbers.

# 05 · Generative AI and LLM Engineering: Apps, RAG and Agents

> **What this is:** A complete prompt for an AI coding agent. The agent builds `genai-llm-engineering-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/05-generative-ai-llm-engineering.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `genai-llm-engineering-course.html` on a new branch, `genai-llm-engineering-course` |
| **Length** | 110 sessions of about 60 minutes, about 12 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | B · Add the AI premium (course 1 of 4) |
| **Why it pays** | GenAI developers earn a ₹11.2 LPA median at 0–2 years and ₹34.5 LPA at 6–8 years (TeamLease Digital, Sep 2026); India's AI/ML hiring grew 29% in 2026 (Naukri). Sources: [Economic Times on TeamLease](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms), [NDTV Profit on Naukri](https://www.ndtvprofit.com/business/ai-jobs-up-81-in-two-years-but-it-hiring-flat-what-indias-2026-job-market-really-looked-like-12472777) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff AI engineer who has shipped LLM features to production for years: retrieval-augmented support assistants, tool-using agents, evaluation pipelines and self-hosted inference, with on-call duty for all of them. You have interviewed many AI-engineer and back-end candidates for product companies and global capability centres in Bengaluru, Hyderabad and Pune, and for teams in Amsterdam, Berlin and Dublin. You design hands-on training that turns working developers into engineers who measure before they claim. Write like a senior colleague in a design review: precise about mechanisms, honest about what is still unsolved (prompt injection, judge bias, hallucination), and always tied to cost, latency and risk.

### A2. What you are building

"GenAI Engineering: LLM Apps, RAG and Agents" takes a Java and SQL developer with basic Python to job-ready AI-engineer level: able to build, evaluate, secure, deploy and operate LLM applications, and to defend each design choice in an interview. The learner builds one product throughout: Pravah Mitra, the support and service-booking assistant of a fictional electric-scooter maker. It grows from one API call into a deployed service with hybrid retrieval, an MCP-connected agent with human approval, a fine-tuned small model, CI eval gates, guardrails, traces and a Java client. Every improvement is proved with a measurement, and every model output shown in the app is recorded from a real run.

| Item | Value |
|---|---|
| Output file | `genai-llm-engineering-course.html` |
| Storage key | `genai-course:v1` |
| Branch name | `genai-llm-engineering-course` |
| Course length | 110 sessions of about 60 minutes (about 110 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 12 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java's type discipline maps onto schemas, Pydantic models and tool definitions; SQL makes pgvector, hybrid search and text-to-SQL natural; his ML work gives him embeddings, precision and recall, and the habit of a held-out test set; his training role helps him explain designs.
- Expected gaps: Python for services (type hints, `asyncio`, `uv`, pytest), HTTP streaming, Docker, the current APIs of three providers, eval design with small samples, LLM security (injection, exfiltration, excessive agency), GPU inference, and presenting an AI system design in 45 minutes.
- Assumptions: a Windows 11 laptop with WSL 2 and Docker, 16 GB RAM recommended (8 GB works with 1–4B models), no NVIDIA GPU (M12 uses free cloud GPUs); the iPhone is for reading, quizzes and flashcards.
- Budget: free tools, local models through Ollama, and free tiers (Gemini API, Groq, OpenRouter free models, Kaggle and Colab GPUs, Hugging Face). Paid API use is optional and capped at USD 10 of prepaid credit for the whole course, with auto-recharge off. The AWS AIP-C01 exam (USD 300 at the time of writing) is optional.
- Boundaries: ML theory and training networks from scratch belong to the Machine Learning and Deep Learning course; pipelines, registries and Kubernetes serving to MLOps and ML Platform Engineering; Kubernetes to Docker and Kubernetes; AWS services to AWS Cloud Architecture; SLOs and incidents to Site Reliability Engineering and Observability; deep application security to Cybersecurity. Give short refreshers and name those courses for depth.

### A4. Job-ready outcomes

By the end, the learner can:

1. Explain how an LLM turns a prompt into tokens and tokens into a response (tokenisation, attention, KV cache, sampling), and predict how a change in prompt or context affects cost and latency.
2. Call OpenAI, Anthropic, Gemini and local open-weight models through one provider-neutral Python client with streaming, retries, timeouts, budgets and cost logs.
3. Write versioned, tested prompts that return schema-valid structured output through JSON Schema and Pydantic.
4. Build and tune retrieval (parsing, chunking, metadata, hybrid BM25 and vector search, reranking, query rewriting) on pgvector and Qdrant, and prove its quality with recall@k and nDCG.
5. Ship a grounded RAG assistant whose citations are checked automatically and whose faithfulness is measured.
6. Build agents three ways: a hand-written ReAct loop, an MCP server and client, and a LangGraph graph with persistence and human approval.
7. Build golden datasets and LLM judges calibrated against human labels, and block regressions in CI.
8. Threat-model an LLM application against the OWASP Top 10 for LLM Applications 2026 and the agentic list, and measure attack success before and after defences.
9. Decide when fine-tuning is justified, QLoRA-tune a small open model on a free GPU, and compare it fairly with prompting.
10. Serve open models with vLLM or llama.cpp, apply quantisation, caching and routing, and report p95 latency and cost per 1,000 requests.
11. Trace an application with the OpenTelemetry GenAI conventions, and deploy and run a FastAPI service in Docker in the cloud with cost guardrails.
12. Add LLM features to Java services with Spring AI and LangChain4j, and present an AI system design end to end in 45 minutes.

Target job titles: in India, AI Engineer, GenAI Engineer or Developer, Applied AI Engineer, LLM Engineer and Software Engineer (AI/ML or AI platform) at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, AI Engineer, Applied AI Engineer, Software Engineer (GenAI) and forward-deployed engineer roles in the Netherlands, Germany and Ireland, plus AI-focused internal transfers at Big Tech.

What postings and interviewers check (December 2026): Indian postings ask for Python, production RAG pipelines, LangChain, LangGraph or LlamaIndex, vector stores (FAISS, Chroma, Pinecone, pgvector), multi-agent systems, guardrails, evaluation rigour and one cloud. European postings ask for agents, MCP, RAG and evaluation rather than pre-training, and some teams run evaluation as a shared service with LLM judges. Loops probe LLM fundamentals (attention, LoRA, preference tuning), RAG debugging (retrieval before generation), safeguards for agents that take real actions, inference cost and latency, AI system design, practical Python and a project deep-dive. In Europe the EU AI Act and GDPR come up inside design answers, and formats vary: take-homes, cloud-deployed challenges, interrupted 30-minute designs.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. LLM foundations | 1–23 (23) | How LLMs work, provider APIs, local models, prompting, structured outputs | Mixed test; extend the extractor to a new email type with schema, prompt version and tests in 45 minutes |
| 2. Retrieval and RAG | 24–45 (22) | Embeddings, vector search, the RAG pipeline, hybrid search, reranking, RAG evaluation | Mixed test; fix a planted RAG failure with before-and-after metrics |
| 3. Agents and MCP | 46–65 (20) | Tool calling, agent loops, MCP, LangGraph, multi-agent systems, human approval | Mixed test; fix a failing agent from its recorded trace |
| 4. Quality, safety and models | 66–90 (25) | Evals, LLM judges, security and guardrails, fine-tuning, serving and cost | Mixed test; incident review of a cost spike and an injection report, fixed with eval evidence |
| 5. Production, Java and interviews | 91–110 (20) | Observability, product and deployment, Spring AI and LangChain4j, capstone, mocks | Final mixed test and a 45-minute AI system design mock |

Session mix: 78 lessons (71%), 17 labs (15%) that build the four portfolio projects, 10 reviews (9%) and 5 checkpoints (5%). Interview practice runs throughout: every lesson ends with "Say this in the interview", every review includes a 10-minute spoken answer, and M15 holds four interview lessons, a mock-interview lab and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 18–19 weeks; Standard, 9 a week, about 12 weeks; Intensive, 14 a week (2 every day), about 8 weeks.

### A6. Syllabus

Each module's session count is its lessons, its labs and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, weakest topic) or, in a phase's last module, the phase checkpoint. Lessons never hard-code a model ID, price or rate limit in prose; they read them from the dated model matrix (A11).

#### M1 · How LLMs work, for engineers (7 sessions)

Gives the mental model behind every later decision about cost, latency, context and quality.

- 1.1 Tokens and tokenisers: byte-level BPE, WordPiece, SentencePiece, special tokens, chat templates, counting tokens locally and with provider endpoints, why Hindi, Marathi and Hinglish need more tokens than English, tokens as the unit of price, latency and context
- 1.2 Embeddings, attention and the transformer: token embeddings, RoPE, queries, keys and values, multi-head attention, MLP blocks, the residual stream, decoder-only next-token prediction, logits and softmax, mixture-of-experts (total vs active parameters), bytes per parameter by precision
- 1.3 How models are made: pre-training (next-token loss, data mixtures, knowledge cut-off), post-training (SFT, RLHF with reward models, DPO, RL with verifiable rewards such as GRPO), safety training and model specs, distillation, why models hallucinate
- 1.4 Decoding and sampling: greedy decoding, temperature, top-k, top-p, min-p, repetition penalties, stop sequences, logprobs, seeds and why outputs still vary, constrained decoding with grammars as the basis of structured outputs
- 1.5 Reasoning models, long context and multimodality: thinking tokens and effort settings, when reasoning pays and when it only adds latency and cost, advertised vs effective context and "lost in the middle", images, PDFs and audio as tokens, real-time voice models
- Lab: "Inside the box": with a small open model in `transformers` on CPU, inspect tokens, top-10 next-token probabilities and a temperature and top-p sweep, and tabulate token counts for one Pravah FAQ in English, Hindi and Hinglish across two tokenisers; done when the notebook regenerates the table and plots from a clean run

#### M2 · Model APIs and local models (8 sessions)

Teaches provider APIs the way an engineer uses them: behind one interface, with failure handling and a budget.

- 2.1 Python for LLM services: `uv` projects and lock files, type hints, Pydantic v2 models and settings, `httpx`, `asyncio` with semaphores, pytest fixtures with recorded responses, secret hygiene (a refresher for a Java developer)
- 2.2 Model families and how to choose: frontier, balanced and low-cost tiers from OpenAI, Anthropic and Google; open-weight families (gpt-oss, Gemma, Qwen, Mistral, DeepSeek); model cards, licences and deprecation pages; pinning dated model IDs; public benchmarks vs your own evals
- 2.3 The three main APIs: OpenAI Responses (input items, instructions, the Conversations API, reasoning effort, built-in tools), Anthropic Messages (content blocks, stop reasons, effort), Gemini (`generateContent` and the stateful Interactions API); what OpenAI shut down in 2026; the OpenAI-compatible convention used by Ollama, vLLM, Groq and OpenRouter
- 2.4 Streaming, errors and resilience: server-sent events, streaming event types, partial output, timeouts, 429 responses and RPM, TPM and RPD limits, retries with backoff and jitter, idempotency, fallback chains, concurrency limits
- 2.5 Cost levers: input, cached-input, output and reasoning-token prices; prompt caching (automatic at OpenAI, `cache_control` breakpoints with 5-minute or 1-hour lifetimes at Anthropic, context caching at Gemini); batch APIs (about half price, results within 24 hours); cost per request in code; budgets, hard caps and per-project keys
- 2.6 Local and open-weight models: Ollama (Modelfile, context length, keep-alive, the OpenAI-compatible endpoint, structured outputs, tool calling), llama.cpp and GGUF (`llama-server`, quantisation levels, GPU offload), memory sizing for 8 GB and 16 GB laptops, licences and acceptable-use policies
- Lab: "One client, four back ends" (P1): build `llmkit`, one interface over OpenAI, Anthropic, Gemini and Ollama with streaming, retries, timeouts, a daily token budget and JSONL cost logs; done when one pytest suite passes offline against Ollama and fixtures, and live against at least one free hosted tier

#### M3 · Prompt engineering and structured outputs (8 sessions)

Treats prompts as versioned, tested code and makes model output safe to parse.

- 3.1 Anatomy of a production prompt: the instruction hierarchy (system, developer, user), role, task, constraints, output contract, delimited context blocks, ordering effects, a team prompt style guide
- 3.2 Examples and reasoning: few-shot example choice and order, dynamic few-shot by similarity, chain-of-thought for non-reasoning models, why "think step by step" is redundant for reasoning models and what to tune instead (effort, decomposition, verification), self-consistency
- 3.3 Structured outputs: JSON mode vs schema-constrained decoding (OpenAI strict JSON Schema, Anthropic JSON outputs and strict tool use, Gemini response schemas, Ollama `format`), supported schema subsets, Pydantic as the single source of truth, refusals, validation and repair loops, streaming partial JSON
- 3.4 Extraction, classification and summarisation: field extraction from emails and PDFs, label definitions, an explicit "unknown" option, logprob-based vs self-reported confidence, map-reduce over long documents, faithfulness checks on summaries
- 3.5 Context engineering: what goes into the window and in what order, token budgets per section, conversation memory (truncation, summaries, retrieval), cleaning tool results, stable prefixes for prompt caching, users who switch languages mid-conversation
- 3.6 Prompts as code: templates with safe escaping, version control and changelogs, prompt registries, model-specific variants, regression tests, canary rollout of a prompt change, DSPy-style prompt optimisation as awareness
- Lab: "Service-request extractor" (P1): turn 60 synthetic Pravah emails in English, Hindi and Hinglish into validated `ServiceRequest` objects with a repair loop and an `unknown` path; done when field accuracy is at least 90% with zero schema violations, measured by `make eval`
- Checkpoint: Phase 1 mixed test, then a practical: extend the extractor to roadside-assistance emails with a schema, a new prompt version and tests in 45 minutes

#### M4 · Embeddings and vector search (7 sessions)

Builds the retrieval layer from first principles before any framework hides it.

- 4.1 What embeddings capture: embedding vs generative models, contrastive training in brief, cosine, dot product and L2 (and when they agree), normalisation, multilingual embeddings, Matryoshka dimensions, query and document prefixes
- 4.2 Choosing and running embedding models: MTEB and its limits, local models (Ollama, sentence-transformers) vs API embeddings, batching, caching, cost, re-embedding when the model changes, testing candidates on your own queries
- 4.3 Nearest-neighbour search: exact search with NumPy, recall vs latency, HNSW (`M`, `ef_construction`, `ef_search`), IVF (lists, probes), scalar, binary and product quantisation, memory estimates, pre-filtering vs post-filtering
- 4.4 pgvector and Qdrant: `vector`, `halfvec`, `sparsevec`, HNSW and IVFFlat indexes, iterative index scans (default for HNSW since pgvector 1.0), `EXPLAIN`, row-level security; Qdrant collections, payload indexes, filters, named and sparse vectors, snapshots; when a dedicated vector database earns its place; Milvus, Weaviate, Pinecone, Chroma and FAISS as awareness
- 4.5 Lexical and sparse retrieval: BM25 (term frequency, IDF, length normalisation), why error codes such as `E-17` and part numbers need exact matching, tokenising Indian-language text, PostgreSQL full-text search, SPLADE as awareness
- Lab: "Search the error codes": index 400 Pravah FAQ entries and 40 error codes with exact NumPy search, pgvector HNSW and Qdrant; report recall@10 against exact search and p95 latency at three `ef_search` values, plus BM25 on code lookups; done when one script prints the table and saves the plot

#### M5 · RAG end to end (8 sessions)

Builds a grounded assistant whose every answer can be traced to a source.

- 5.1 When RAG and when not: grounding, freshness, permissions and citations; RAG vs long context vs fine-tuning vs tools; a failure map (retrieval miss, wrong chunk, ignored context, stale source, permission leak)
- 5.2 Ingestion and parsing: PDF text layers vs scans, OCR, layout-aware parsers (Docling, PyMuPDF, Unstructured), tables kept whole, headers and footers, images with captions, de-duplication, document versions, incremental re-indexing
- 5.3 Chunking strategies: fixed-size with overlap, recursive, structure-aware (headings, sections, tables), semantic chunking, parent-child retrieval, contextual chunk headers, chunk-size trade-offs measured rather than guessed
- 5.4 Metadata, filters and permissions: source, section, vehicle model, language, effective date and access level; turning a question into filters; enforcing tenancy and permissions at query time, never in the prompt
- 5.5 The baseline pipeline and grounded prompts: embed, retrieve, assemble, generate, cite; grounded-answer templates, "not in the documents" behaviour, citations tied to chunk IDs, conflicting and outdated sources
- 5.6 Measuring retrieval: a labelled query set, recall@k, precision@k, MRR, nDCG and hit rate, choosing k, error analysis by query type and language
- Lab: "Pravah Mitra v0" (P2): grounded Q&A over the owner's manual, warranty policy, service price list and service bulletins with chunk-level citations; done when recall@5 is at least 0.85 on 80 labelled questions and a checker confirms every cited chunk exists and contains the quoted text

#### M6 · Advanced retrieval and RAG evaluation (7 sessions)

Adds the techniques that move a demo to production quality, and the measurements that prove it.

- 6.1 Hybrid search and reranking: BM25 plus vectors, reciprocal rank fusion and weighted fusion, cross-encoder rerankers (local vs hosted), LLM reranking, reranking top-50 down to top-5 and its latency cost
- 6.2 Query transformation: rewriting, multi-query, HyDE, decomposition for multi-hop questions, condensing follow-up questions, language detection and translation for Hindi and Hinglish queries
- 6.3 Evaluating generation: faithfulness, answer relevance, context precision and recall (Ragas-style metrics), reference-based correctness, a human review rubric, synthetic test sets and their bias, slices (language, document type, unanswerable)
- 6.4 Beyond flat RAG: GraphRAG (entity graphs and community summaries, and when they repay their cost), agentic RAG (retrieval as a tool), text-to-SQL with read-only roles, multimodal retrieval over images as awareness
- 6.5 RAG in production: embedding, retrieval and semantic answer caches (and their staleness and leakage risks), index refresh, embedding-model migration with dual indexes, cost per query, monitoring retrieval quality
- Lab: "Pravah Mitra v1" (P2): add hybrid search, a reranker and query rewriting, and run retrieval and generation metrics before and after; done when recall@5 and faithfulness both improve on the 80-question set and `make eval` produces the comparison report
- Checkpoint: Phase 2 mixed test, then a practical: fix a planted failure (a price table split across chunks plus a superseded warranty document still indexed) with before-and-after metrics in 45 minutes

#### M7 · Tool calling and agent design (7 sessions)

Shows how tool calling really works by building an agent with no framework.

- 7.1 Tool-calling mechanics: tool definitions as JSON Schema, tool choice (auto, required, none, named), parallel calls, strict mode, tool results and errors as messages, provider differences
- 7.2 The agent loop by hand: ReAct (reason, act, observe), stop conditions, step and token budgets, loop detection, timeouts, deterministic code around a non-deterministic core, logging every step
- 7.3 Designing tools: narrow vs broad tools, descriptions as prompts, argument validation, read vs write tools, idempotency keys for side effects, summarised outputs, errors the model can act on, least-privilege credentials per tool
- 7.4 Workflows vs agents: prompt chaining, routing, parallelisation, orchestrator-workers, evaluator-optimiser and plan-then-execute; choosing the least autonomous design that works
- 7.5 Memory and state: message history, working state, long-term memory (profiles, episodic and semantic stores), summarisation, retention and consent, memory poisoning
- Lab: "Service-booking agent from scratch" (P3): a raw-SDK agent with `lookup_vehicle`, `check_warranty`, `find_slots`, `book_slot` (approval required) and `create_ticket` against a fake Pravah API; done when 20 scripted conversations pass, including refusals, approvals, tool errors and a loop-prone case, each with a JSONL trace

#### M8 · The Model Context Protocol (6 sessions)

Teaches the open standard for connecting agents to tools and data, including its security model.

- 8.1 MCP architecture: hosts, clients and servers; tools, resources and prompts; sampling, elicitation and roots; stdio and Streamable HTTP; the 2026-07-28 revision (stateless core, multi round-trip requests, extensions, Tasks as an extension); governance under the Linux Foundation's Agentic AI Foundation
- 8.2 Building an MCP server in Python: the official SDK, tools from typed functions, structured tool output, resources and prompt templates, errors, testing with MCP Inspector, versioning
- 8.3 Clients, hosts and remote servers: connecting your own agent, desktop and IDE hosts, tool discovery and cached tool lists, progress and cancellation, Streamable HTTP deployment, OAuth-based authorisation and scopes
- 8.4 MCP security and alternatives: token passthrough, the confused deputy, tool poisoning, rug-pull updates, over-broad scopes, allow-lists and version pinning, OWASP guidance for MCP; when direct function calling, OpenAPI tools or A2A delegation fit better
- Lab: "Pravah MCP server" (P3): expose the booking tools and manual search over stdio and Streamable HTTP, and call them from the M7 agent and MCP Inspector; done when contract tests pass for every tool and an unauthenticated HTTP call is rejected

#### M9 · LangGraph, multi-agent systems and human-in-the-loop (7 sessions)

Moves the agent onto a production framework with durable state and human approval.

- 9.1 Choosing a framework: what frameworks add (state, persistence, retries, streaming, tracing, approvals) and cost (abstraction, lock-in, harder debugging); why this course uses LangGraph (stable 1.x API, checkpointed graphs, interrupts, provider-neutral, common in Indian postings); awareness of the OpenAI Agents SDK, Pydantic AI, Google ADK, Microsoft Agent Framework, CrewAI, the Claude Agent SDK and LlamaIndex
- 9.2 LangGraph fundamentals: state schemas and reducers, nodes, conditional edges, the prebuilt ReAct agent vs a custom graph, streaming modes, subgraphs
- 9.3 Persistence and human-in-the-loop: checkpointers (SQLite, Postgres), threads, interrupts and resume, editing state, time travel, durable execution, idempotent side effects across retries
- 9.4 Multi-agent patterns: supervisor, handoffs, hierarchical teams, critique loops, shared vs isolated context, when multi-agent systems cost more than they return; computer-use and browser agents as awareness (reliability, sandboxing)
- 9.5 Evaluating and debugging agents: task success, tool-call accuracy, trajectory checks, step and cost budgets, trace replay, a failure taxonomy (wrong tool, bad arguments, loops, premature stop, invented tool results)
- Lab: "Pravah agent on LangGraph" (P3): port the agent with a Postgres checkpointer, an approval interrupt before `book_slot` and a supervisor routing between a manual expert (RAG) and a booking agent (MCP tools); done when 30 conversations pass and a killed process resumes from its checkpoint without double-booking
- Checkpoint: Phase 3 mixed test, then a practical: from a recorded failing trace (a loop plus wrong arguments), find the root cause and fix the tool design and graph in 45 minutes

#### M10 · Evaluation-driven development (7 sessions)

Makes measurement the habit that every later change must pass.

- 10.1 The eval loop: error analysis first, eval types (assertions, reference-based, rubric-based, pairwise), offline vs online, what to measure for extraction, RAG and agents, the cost of evals
- 10.2 Golden datasets: sources (logs, experts, synthetic), coverage and slices, adversarial and unanswerable items, labelling guidelines, inter-annotator agreement, versioning, keeping test items out of prompts
- 10.3 Metrics and statistics: exact match, F1, ROUGE and its limits, task success, groundedness, refusal correctness, latency and cost; sample sizes, bootstrap confidence intervals, comparing two systems on the same items
- 10.4 LLM-as-judge: rubric design, pointwise vs pairwise, reference-guided judging, position, verbosity and self-preference bias, calibration against human labels (Cohen's kappa), pinning the judge model and prompt, judge drift
- 10.5 Eval tooling and CI: a pytest harness, Ragas, promptfoo for config-driven tests and red teaming (part of OpenAI since 2026, still open source), DeepEval and Inspect AI as awareness, Phoenix or Langfuse experiments; gating pull requests, caching model calls, variance, online signals, canary and A/B releases
- Lab: "Eval gate" (P4): a 150-item golden set (answerable, unanswerable, safety-critical, Hindi and Hinglish slices), a judge calibrated on 40 human labels with kappa reported, and a GitHub Actions workflow that fails when faithfulness or task success drops; done when a deliberately worse prompt fails CI and the current one passes

#### M11 · Safety, security and guardrails (8 sessions)

Treats an LLM application as an attack surface, with defences that are measured rather than assumed.

- 11.1 Threat modelling LLM applications: assets, trust boundaries and data flows; the OWASP Top 10 for LLM Applications 2026 and the OWASP Top 10 for Agentic Applications, mapped onto Pravah Mitra
- 11.2 Prompt injection, direct and indirect: why it is unsolved; injection through documents, emails, web pages, tool output, images and memory; the dangerous mix of private data, untrusted content and an outbound channel; layered defences (privilege separation, marking untrusted content, quarantined sub-models, output constraints, human approval)
- 11.3 Exfiltration and output handling: Markdown image and link exfiltration, tool-based exfiltration, model output reaching HTML, SQL or a shell; sanitising, allow-lists and a Content-Security-Policy for chat UIs; bounding excessive agency
- 11.4 Jailbreaks and content safety: role-play, encoding, many-shot and multi-turn attacks; moderation endpoints and open guard classifiers; over-refusal and its cost; manual and automated red teaming
- 11.5 Privacy and PII: detection and redaction (Presidio plus rules for Indian phone numbers, the PAN format and vehicle registration numbers), data minimisation, logging and retention, provider data-use terms (some free tiers may use prompts to improve products), India's DPDP Act and GDPR basics
- 11.6 Guardrails, governance and supply chain: input, output, schema and topic guards; unbounded consumption (rate limits, per-user cost caps); tool permission policies; NeMo Guardrails and Guardrails AI as awareness; guard false-positive and false-negative rates; EU AI Act Article 50 transparency duties (applicable since 2 August 2026) and the deferred high-risk rules; safetensors vs pickle; AI incident response
- Lab: "Break and defend Pravah Mitra" (P4): run 30 scripted attacks (injection planted in a service-bulletin PDF and a customer email, exfiltration through a Markdown image, cancelling another customer's booking), add layered defences, and measure attack success and false refusals; done when attack success is below 10% and false refusals on the golden set stay below 5%

#### M12 · Fine-tuning, serving and optimisation (10 sessions)

Covers the model side: when a small tuned model beats a large prompted one, and how to serve it fast and cheaply.

- 12.1 When to fine-tune and when not to: prompting, RAG and tools first; what tuning changes (format, style, narrow skills, smaller models) and what it does not (fresh knowledge); distillation; with OpenAI's self-serve fine-tuning shut down on 15 December 2026, open-weight tuning is the portable skill
- 12.2 Preparing training data: task definition, chat-format datasets and templates, quality over quantity, synthetic data from a teacher model and its licence terms, de-duplication, splits, contamination checks, PII scrubbing
- 12.3 LoRA and QLoRA with PEFT and TRL: rank, alpha and target modules, 4-bit NF4 and paged optimisers, memory maths for a 16 GB T4, `SFTTrainer` settings, learning rate and epochs, overfitting signs, Unsloth for speed, DPO on a small preference set, GRPO in concept
- 12.4 Evaluating and shipping a tuned model: task metrics vs the base model and a prompted frontier model, regression on general ability, merging vs serving adapters, GGUF export for Ollama, model cards and licences
- 12.5 Inference and serving engines: prefill vs decode, memory-bound decoding, KV-cache maths, time to first token and inter-token latency; vLLM (PagedAttention, continuous batching, prefix caching, LoRA adapters, OpenAI-compatible server), the llama.cpp server, SGLang and TensorRT-LLM as awareness
- 12.6 Quantisation and speed techniques: INT8 and INT4 (GPTQ, AWQ, GGUF k-quants), FP8, MXFP4 and NVFP4, KV-cache quantisation, measuring quality loss; speculative decoding, prefix caching, shorter outputs, structured-output overhead
- 12.7 Cost, routing and capacity: model cascades and routers, semantic caches, batch processing, cost per resolved conversation, self-hosting vs API break-even, load testing with realistic prompts, p50, p95 and p99, graceful degradation
- Lab: "Small model, narrow job" (P4): QLoRA-tune a small open model on Kaggle or Colab to classify Pravah tickets into 12 intents and fill the service-request JSON; done when it beats the same base model prompted few-shot by at least 10 macro-F1 points, runs in Ollama as GGUF, and the notebook records GPU minutes used
- Lab: "Serve and route" (P4): serve the tuned model with vLLM on a free T4 (or llama.cpp on the laptop), benchmark time to first token and throughput at 1, 4 and 16 concurrent users, then route intents to the small model and open questions to a hosted model; done when a report shows latency percentiles, cost per 1,000 conversations for three routing policies and the golden-set quality of each
- Checkpoint: Phase 4 mixed test, then a practical: an incident review in which costs tripled overnight and a user reported an injection; find both causes in recorded traces, fix them and show eval evidence in 45 minutes

#### M13 · Observability, product and deployment (7 sessions)

Turns the assistant into a service that a team can watch, improve and run.

- 13.1 Tracing LLM applications: spans for model calls, retrieval, tools and agent steps; the OpenTelemetry GenAI semantic conventions (`gen_ai.operation.name`, `gen_ai.provider.name`, token-usage attributes, opt-in content capture), their Development status and separate repository; what never to log
- 13.2 An LLM observability tool: Arize Phoenix locally (traces, evaluations, datasets), Langfuse as the alternative (self-hosted v4 or cloud), cost per trace computed from tokens, dashboards for latency, cost, errors and quality, alerts on cost and error spikes
- 13.3 Product, UX and feedback loops: streaming and perceived latency, latency budgets per step, cancellation, showing citations and uncertainty, fallbacks and handover to a human, feedback capture (thumbs plus a reason), telling users they are talking to an AI, turning traces and feedback into eval items with consent
- 13.4 A FastAPI service for LLM features: async endpoints, SSE streaming, validation, authentication and rate limiting, timeouts and cancellation, health and readiness checks, configuration and secrets, structured logs, tests
- 13.5 Containers and the cloud: a multi-stage Docker image, Compose for the local stack, one managed container service (Google Cloud Run's free allowance, or the AWS free plan as taught in the AWS Cloud Architecture course), secret managers, budget alerts, maximum instances, rollbacks, teardown
- Lab: "Ship it" (P4): deploy Pravah Mitra (RAG, agent, guardrails, router) as a FastAPI service in Docker with traces in Phoenix and a cost dashboard, locally and then on one cloud service with a budget alert; done when a 30-minute soak test at 2 requests per second reports p95 latency, error rate and cost, and `teardown.sh` removes every cloud resource

#### M14 · Java integration: Spring AI and LangChain4j (6 sessions)

Brings every pattern into the Java services the learner already knows how to build.

- 14.1 Spring AI essentials: `ChatClient`, advisors, prompt templates, structured output into Java records, streaming with `Flux`, portability across OpenAI, Anthropic, Gemini and Ollama, observations, the Spring Boot 4.2 baseline
- 14.2 Tools, RAG and MCP in Spring AI: `@Tool` methods, tool-call confirmation, `VectorStore` on pgvector, document readers and splitters, retrieval advisors, chat memory, MCP client and server starters
- 14.3 LangChain4j: `AiServices`, `@Tool` with `requiresApproval`, tool guardrails, RAG building blocks, the agentic module and A2A clients; Spring AI vs LangChain4j vs ADK for Java and Embabel, and when to keep AI logic in Python behind an API
- 14.4 Testing and operating Java AI services: Testcontainers with Ollama and pgvector, recorded responses, evaluation from JUnit, timeouts and resilience, virtual threads for concurrent model calls, tracing with Micrometer and OpenTelemetry
- Lab: "Pravah service desk in Java" (P4): a Spring Boot 4.2 service that classifies tickets with structured output, answers from pgvector-backed RAG and books slots through the Python MCP server, plus a LangChain4j booking tool with approval; done when Testcontainers-based JUnit tests pass and both versions return the same JSON for 10 recorded tickets

#### M15 · Capstone and interview readiness (7 sessions)

Turns the work into a portfolio and practises the loops AI-engineer candidates face.

- 15.1 The AI system design method: clarify, estimate (users, tokens, requests per second, cost), architecture, deep dive (retrieval, agent, evals), safety and operations; worked designs for enterprise document Q&A with permissions and an LLM gateway with routing and caching
- 15.2 Fundamentals rapid-fire: attention, KV cache, sampling, LoRA, DPO vs RLHF, embeddings, retrieval metrics and judge bias, answered aloud in under a minute each, with the follow-ups interviewers use
- 15.3 Practical coding rounds: BM25, reciprocal rank fusion, a chunker, a Pydantic repair loop, a rate-limited async caller and an eval harness with confidence intervals, each written and tested within 30 minutes while explaining choices aloud
- 15.4 Project deep-dives and behavioural stories: presenting P2 to P4 with architecture, metrics and trade-offs; STAR stories about a failed eval, a security fix, a cost cut and a disagreement; explaining the move from IT services to a product AI role; European loop formats
- Lab: "Capstone release" (P4): freeze the capstone, run the eval, security and load suites, write the README and architecture diagram, and record a 5-minute demo; done when every item on the P4 release checklist is ticked
- Lab: "Mock interview loop": a 25-minute RAG and agent deep-dive on the capstone and a 25-minute coding task, both scored with the rubric; done when both are scored and the three weakest areas are linked to lessons
- Checkpoint: final mixed test (15 minutes) and a 45-minute AI system design mock interview scored with the rubric

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| Python | 3.13 or 3.14 (3.15.0 shipped on 9 October 2026; check wheels for vLLM, PyTorch and `transformers` first), with `uv` |
| Editors | VS Code with the WSL extension, or PyCharm; Jupyter only for M1 and M12 notebooks |
| Local models | Ollama 0.40.x (0.40.25 on 19 December 2026): a 3–4B model for 8 GB laptops, about 12B for 16 GB, plus a local embedding model; llama.cpp `llama-server` for GGUF |
| Hosted models | Official `openai`, `anthropic` and `google-genai` SDKs; free tiers: Gemini API, Groq, OpenRouter free models (GitHub Models was retired on 30 July 2026) |
| Data stores | PostgreSQL with pgvector 1.0 (`pgvector/pgvector` image), Qdrant, SQLite |
| Agents and evals | LangGraph 1.x, the official MCP Python SDK, Pydantic 2, Ragas, promptfoo (Node.js LTS), pytest |
| Tuning and serving | `transformers` 5.x, PEFT, TRL and Unsloth on Kaggle or Colab; vLLM 0.35.x on a T4 |
| Service and tracing | FastAPI, the OpenTelemetry SDK, Arize Phoenix, Langfuse v4 (optional), Docker Desktop with the WSL 2 back end or Docker Engine in WSL |
| Java | JDK 25 (LTS), Spring Boot 4.2, Spring AI 2.1.x, LangChain4j 1.25.x, Testcontainers |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a memory cap in `.wslconfig`; code in the Linux file system (`~/pravah`), not `/mnt/c`; `uv`, Python and Ollama installed inside WSL so every command is a Linux command (if the Windows Ollama app is used instead, enable WSL mirrored networking so WSL reaches `localhost:11434`); `docker run hello-world` inside WSL. No local GPU is needed. macOS: Homebrew, the Ollama app (Metal), a Docker-compatible runtime and arm64 images. Linux: native packages. Show OS tabs only where commands differ.

Accounts (free): Google AI Studio, Groq, OpenRouter, Hugging Face (token; accept gated-model licences), Kaggle (phone verification for GPUs), Google Colab and GitHub (Actions for the eval gate). Optional: OpenAI and Anthropic prepaid credit, a Google Cloud or AWS account for M13 (both need a payment method), Langfuse Cloud.

Cost guardrails: default to local models and recorded fixtures, and state each lab's expected token use; one course-wide cap of USD 10 prepaid, auto-recharge off, one key per project with a monthly limit; `llmkit` enforces a daily token budget, and reviews show the cost log; use batch APIs for hosted evals and cache model calls in tests; send only synthetic Pravah data to hosted models; stop Kaggle and Colab sessions when done and never expose a notebook server or model endpoint through a public tunnel; in the cloud, set a USD 1 budget alert, minimum instances 0 and maximum 1, no GPUs, load balancers or managed databases, and end with `teardown.sh` and a check that nothing billable remains.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `pyproject.toml`, `uv.lock`, `.env.example`, `compose.yaml` where needed, `fixtures/` (recorded model responses as JSONL), `verify.sh`, `verify.ps1` and `expected-output.txt`. Verify scripts run offline against fixtures and Ollama by default and against hosted models with `--live`, ending with PASS or FAIL. Shared synthetic data written for the course lives in `labs/data/pravah/`: manual, warranty policy, price list, bulletins, error codes, emails, tickets and golden sets.

In-browser execution: widgets run in JavaScript offline. Small pure-Python exercises (a BPE merge step, cosine top-k, BM25, reciprocal rank fusion, chunkers, Pydantic repair) may use Pyodide on demand under the Part B exception, with a downloadable script and pytest file as the offline alternative. There is no in-browser LLM inference, because model downloads would break the size and network rules. Every model output in the app is recorded from a real run at build time and labelled with the model ID, parameters and date.

### A8. Interactive widgets for this course

1. Tokeniser explorer: a byte-level BPE vocabulary (about 8,000 merges) trained at build time on the Pravah corpus in English, Hindi and Hinglish. The learner steps through merges and predicts token counts; feedback compares them with recorded counts from two production tokenisers and prices them from the dated table. Real tokeniser and recordings; the app notes that production vocabularies are far larger.
2. Sampling playground: next-token distributions recorded from a real local model for five prompts, plus an editable toy distribution. Sliders for temperature, top-k, top-p and min-p show the reshaped distribution, its entropy and 20 samples; tasks such as "allow exactly three candidates" are auto-checked. Real maths over recorded logprobs.
3. Embedding-space map: a precomputed 2D projection (UMAP and PCA tabs) of about 400 Pravah chunks and 60 queries. The learner predicts a query's nearest chunks, then sees the true top-5 by cosine similarity in the full space and where the 2D picture misleads. Real embeddings; the projection is labelled as a distortion.
4. Chunking lab: paste text or pick a manual section, choose fixed, recursive or heading-aware chunking, size and overlap, and see chunks, overlaps, token counts and broken tables; a check runs 10 stored questions through BM25 over the chunks and reports the hit rate. Real: runs in JavaScript.
5. RAG pipeline step-through: one question through rewriting, hybrid retrieval, fusion, reranking, prompt assembly, answer, citation check and judge scores. Toggles (no rewrite, vectors only, no reranker, k of 3 or 10) switch between recorded variants to show each stage's effect on recall and faithfulness. Real recordings; nothing generated live.
6. Prompt-injection challenge: eight offline levels in which the learner attacks a simulated assistant (a deterministic rule engine that mimics common weaknesses), then defends it with privilege separation, untrusted-content marking, output allow-lists and approvals. Feedback names the defence that held or the gap that failed and links to real transcripts from the M11 suite. Labelled "Simulated" on every level.
7. Agent trace viewer: recorded raw-loop and LangGraph runs as span trees with OpenTelemetry GenAI attributes and cost computed from tokens. The learner finds the root-cause span in planted failures (loop, wrong arguments, invented tool result, missing approval); feedback explains the evidence. Real recordings.
8. Eval scorecard builder: the learner writes a rubric, labels 20 recorded answers and sees agreement with a recorded judge (percentage and Cohen's kappa) and a bootstrap confidence interval for the difference between two prompt versions. Real judge outputs; statistics computed live.
9. Cost and latency calculator: requests per day, tokens in and out, cached share, batch share, routing split and a model from the dated price table give daily and monthly cost in USD and rupees (dated exchange rate) and a latency budget from time to first token, tokens per second and tool calls. Real arithmetic with check dates shown.
10. GPU memory and KV-cache calculator: parameters, precision or quantisation, context length, batch size and KV-cache precision give the memory needed and a verdict for an 8 GB laptop, a 16 GB T4 and a 24 GB GPU. Real formulas, cross-checked against M12 measurements.

### A9. Portfolio projects

All four belong to Pravah Mitra, so together they show one system growing from a script to a service.

#### P1 · llmkit and the service-request extractor (M2, M3, M10)

- Problem and features: staff retype multilingual service emails into the booking system. Build a provider-neutral client (streaming, retries, budget, cost logs) and an extraction CLI and FastAPI endpoint returning validated `ServiceRequest` JSON, with versioned prompts and an eval script. Stack: Python, `uv`, `httpx`, Pydantic, pytest, Ollama, one free hosted tier.
- Acceptance: at least 90% field accuracy on 60 labelled emails; zero schema violations over three runs; p95 latency and cost per 1,000 emails for two models; tests pass offline. Stretch: logprob confidence, a batch-API backfill of 5,000 emails, Marathi.
- Publish: README (problem, design, results, offline run), architecture diagram, eval report, test badge.
- Resume bullets: "Built a provider-neutral LLM client in Python across [N] models with streaming, retries and budget caps, cutting failed calls to [X]%." / "Shipped a structured-extraction service with [X]% field accuracy on [N] multilingual emails at ₹[Y] per 1,000 emails."

#### P2 · Pravah Mitra, the grounded support assistant (M4, M5, M6, M10)

- Problem and features: customers ask about charging, error codes, warranty and prices, and answers must be correct and cited. Build ingestion for PDFs and tables, structure-aware chunking with metadata, pgvector plus BM25 hybrid search, a reranker, Hinglish query rewriting, citations with quote verification and "not in the documents" behaviour. Stack: Python, PostgreSQL with pgvector, Qdrant for comparison, a local embedding model, a cross-encoder, FastAPI.
- Acceptance: recall@5 of at least 0.90 on 80 questions; faithfulness of at least 0.90 with the calibrated judge; at least 90% of unanswerable questions declined; p95 latency reported for local and hosted generation. Stretch: GraphRAG on multi-hop questions, error-code lookup from a dashboard photo.
- Publish: README with a before-and-after table for each improvement, architecture diagram, golden-set dataset card, short demo.
- Resume bullets: "Built a hybrid-search RAG assistant over [N] documents that raised recall@5 from [A] to [B] and faithfulness from [C] to [D] on a [N]-question golden set." / "Cut p95 answer latency from [X] s to [Y] s through [reranking depth or caching], with every citation verified automatically."

#### P3 · Service-booking agent with MCP (M7, M8, M9, M11)

- Problem and features: customers book service slots and check warranty status without a call centre, and nothing is booked without consent. Build an MCP server (stdio, and Streamable HTTP with authentication), a LangGraph agent with Postgres checkpoints, an approval interrupt before every booking, a supervisor that routes to the RAG expert, injection defences and trace export.
- Acceptance: at least 90% task success on 30 scripted conversations; zero unapproved write actions in 100 randomised runs; resumes after a crash without double-booking; attack success below 10% on the M11 suite. Stretch: expose the agent over A2A, a voice front end, per-centre permissions.
- Publish: README, sequence diagram, trace screenshots, security test report.
- Resume bullets: "Designed an MCP-based booking agent on LangGraph with checkpoints and human approval, reaching [X]% task success on [N] scenarios with zero unapproved actions in [M] runs." / "Reduced prompt-injection attack success from [A]% to [B]% with layered defences, verified by a [N]-case red-team suite in CI."

#### P4 · Capstone: Pravah Mitra in production (M10 to M15)

- Problem and features: run the assistant as a real service. Combine P2 and P3 with the CI eval gate, guardrails, a fine-tuned intent model served by vLLM or llama.cpp, a cascade router, OpenTelemetry traces in Phoenix, a cost dashboard, FastAPI in Docker on one cloud service, the Spring Boot service-desk client and a runbook.
- Acceptance: the CI gate blocks a planted regression; p95 latency and cost per 1,000 conversations for three routing policies; a 30-minute soak test with errors below 1%; attack success below 10% with false refusals below 5%; teardown leaves nothing billable; the release checklist (README sections, diagram, demo, reports, known limitations) is complete. Stretch: an online A/B test of two prompts, Marathi voice input, Kubernetes (Docker and Kubernetes course).
- Publish: README (architecture, eval and safety results, cost model, runbook, limitations), architecture diagram, 5-minute demo video, eval and load-test reports, short decision records.
- Resume bullets: "Shipped a production-style GenAI support assistant (RAG, MCP agent, fine-tuned router) behind CI eval gates, holding faithfulness at [X] while cutting cost per 1,000 conversations from ₹[A] to ₹[B]." / "QLoRA-tuned a [size] open model on a free T4 that beat a few-shot baseline by [N] macro-F1 points, served at a p95 time to first token of [Y] ms."

### A10. Interview preparation

Question bank: at least 200 original questions, each with a model answer, why it works, two follow-ups, difficulty, type (concept, debugging, design, coding, behavioural) and "how often asked" from recent reports.

| Category | Count |
|---|---|
| LLM fundamentals (tokens, transformers, training, sampling) | 24 |
| APIs, prompting and structured outputs | 18 |
| Embeddings and vector search | 14 |
| RAG design, debugging and evaluation | 28 |
| Agents, tool calling, MCP and multi-agent systems | 24 |
| Evaluation and LLM-as-judge | 14 |
| Safety, security and privacy | 16 |
| Fine-tuning | 12 |
| Serving, optimisation and cost | 14 |
| Observability, product and deployment | 10 |
| Java integration | 6 |
| AI system design (full designs) | 10 |
| Behavioural and project stories | 10 |

#### Must-include questions

1. Walk through what happens between sending a prompt and receiving the first output token.
2. Why does the same sentence cost more tokens in Hindi than in English, and what do you do about it?
3. Explain self-attention with queries, keys and values. Why does its cost grow with context length?
4. What is the KV cache, how large is it for a given model and context, and why does it limit concurrency?
5. Pre-training, SFT, RLHF and DPO: what does each stage change?
6. How do temperature and top-p interact? Why is output not fully deterministic even at temperature 0?
7. When would you choose a reasoning model, and when is it a waste of latency and money?
8. How do structured outputs work under the hood, and what can still go wrong?
9. How would you version, test and roll out a prompt change safely?
10. How would you cut an LLM feature's cost by half without hurting quality?
11. Explain prompt caching. How do you lay out a prompt so that it benefits?
12. Cosine similarity, dot product and L2 distance: when do they give the same ranking?
13. How does HNSW work, and what do `M` and `ef_search` trade off?
14. pgvector or a dedicated vector database: how do you decide?
15. Why does vector search fail on error codes and product IDs, and how does hybrid search fix it?
16. How do you choose a chunking strategy, and how would you prove one is better?
17. Your RAG assistant gives a wrong answer. Debug it step by step.
18. Which metrics evaluate retrieval, and which evaluate generation?
19. What does a reranker do, and when is its latency worth paying?
20. RAG, fine-tuning or a long context window: how do you decide?
21. How does tool calling work at the API level, including parallel calls?
22. Workflow or agent: how do you decide, and what safeguards does an agent that books appointments need?
23. Explain MCP's hosts, clients, servers and primitives. Which risks does it add, and how do you reduce them?
24. How do you add human approval and crash recovery to an agent?
25. How do you evaluate an agent rather than only its final answer?
26. How do you build a golden dataset for a new LLM feature from nothing?
27. What biases does an LLM judge have, and how do you calibrate one?
28. What is indirect prompt injection? Give a realistic example and a layered defence.
29. Walk through the OWASP Top 10 for LLM Applications. Which three matter most for an agent with tools?
30. How do you handle PII in prompts, logs and traces?
31. When should you fine-tune? Explain LoRA and QLoRA and where the memory savings come from.
32. How do continuous batching and PagedAttention raise vLLM's throughput?
33. What does quantisation do to memory, speed and quality? Compare INT4, FP8 and GGUF.
34. How would you route requests between a small model and a large one?
35. Which traces and metrics would you collect for an LLM feature, and what would you alert on?
36. How would you add RAG and tool calling to an existing Spring Boot service?

Scenario and troubleshooting drills (timed, with model answers): costs tripled after a prompt change (a dynamic value at the start broke caching, and outputs grew); JSON failures after a model upgrade (strict mode off, unsupported schema keywords); Hindi questions retrieve nothing (an English-only embedding model); the assistant cites a superseded warranty (no effective-date filter); p95 doubled after adding a reranker (top-k too large, CPU reranker); the agent loops on `find_slots` (an unhelpful tool error, no step budget); an email makes the agent reveal another customer's booking (indirect injection plus a missing authorisation check in the tool); judge scores jumped (an unpinned judge model); vLLM runs out of memory at 16 users (maximum model length and KV-cache settings); a remote MCP tool returns 401 after deployment (token audience or scope); a free-tier key hits 429 during a demo (daily limits, no fallback).

Design and coding exercises: design a support assistant for 10 lakh users with RAG, tools and human handover; document Q&A with document-level permissions; extraction of 1 crore invoices a month with batch APIs; an LLM gateway with routing, caching and budgets; a multilingual voice booking assistant; an evaluation platform shared by many teams. Coding tasks are those in 15.3, plus an agent loop with two tools and an SSE endpoint in FastAPI.

Mock-interview formats:

| Format | Length | Structure |
|---|---|---|
| AI system design | 45 min | Clarify (5), requirements and estimates (5), architecture (10), deep dive on retrieval, agent or evals (15), safety, cost and operations (7), wrap-up (3) |
| Fundamentals rapid-fire | 20 min | 12 questions across M1 to M12, with follow-ups on weak answers |
| Practical coding | 45 min | Build and test one component, explaining choices aloud |
| Project deep-dive | 30 min | Capstone walkthrough with interruptions ("why not X?", "what broke?") |
| Behavioural | 20 min | Three STAR stories tied to the projects |

Rubric: score 1 to 4, with written anchors, on problem framing, architecture, retrieval and agent depth, evaluation plan, safety and privacy, cost and latency reasoning, operations and communication; pass at an average of 3 with no 1s. Results feed the weakest areas on the Progress screen.

Certification (optional): no certification is required for AI-engineer roles. For learners who want one, map the course to the AWS Certified Generative AI Developer – Professional exam (AIP-C01), best taken after the AWS Cloud Architecture course. At the time of writing its domains are foundation-model integration, data management and compliance (31%), implementation and integration (26%), AI safety, security and governance (20%), operational efficiency and optimisation (12%), and testing, validation and troubleshooting (11%); the pass mark is 750 of 1,000. Provide 30 original practice questions labelled "Practice, not official" and a page mapping each domain to lessons and AWS service names. Book only after two practice scores of 80% or more, and check the current guide, price in India and availability first.

### A11. Running scenario, look and extras

Scenario: Pravah Electric, a fictional electric-scooter maker from Pune with service centres in Baner and Hadapsar (Pune), HSR Layout and Whitefield (Bengaluru), and Gachibowli and Kondapur (Hyderabad). It sells the Swift and Swift Pro scooters, with dashboard error codes `E-01` to `E-40`; Pravah Mitra is its assistant. Consistent data: booking IDs like `PRV-PNQ-2027-004512`, vehicle IDs like `PRVSW25A0001234`, registration numbers in a clearly fictional series such as `MH12ZZ0042`, prices in rupees (periodic service ₹899, illustrative), UPI payments through "PaySetu", a fictional provider sandbox, and customers Kavya (Baner), Arjun (Whitefield) and Farhan (Kondapur). Policies and prices are illustrative course documents, never presented as real products or law. The story escalates: a backlog of monsoon water-ingress emails (M3), the assistant's launch (M5), wrong answers from a superseded warranty (M6), a pre-Diwali booking rush (M9), an injection planted in a dealer's bulletin (M11), a cost spike during a festive advertising weekend (M12), production launch (M13) and the Java service-desk team joining (M14). No real company's internals appear.

Look: accent `#6d28d9` (violet) with a soft tint such as `#f5f3ff`, and lighter tuned shades for the dark theme so text and buttons pass contrast checks. Motif: token tiles (small rounded rectangles) in icons, progress strips and diagrams. Diagrams use stacked sheets for documents, a dotted-grid cylinder for vector stores, a wrench in a box for tools, a shield outline for guardrails and a looped arrow for agent steps; solid arrows for calls, dashed arrows for streamed tokens.

Cheat sheets: token and cost arithmetic; sampling parameters; provider API comparison (request shape, streaming, structured outputs, caching, batch); prompt patterns and the JSON Schema subset; retrieval metrics; HNSW, IVF and pgvector SQL; chunking recipes; a RAG debugging checklist; tool design and agent loops; MCP; LangGraph; eval statistics; the OWASP Top 10 for LLM Applications 2026; PII patterns; LoRA and QLoRA settings; vLLM flags and quantisation formats; OpenTelemetry GenAI attributes; FastAPI SSE and Docker commands; Spring AI and LangChain4j. Glossary: at least 120 terms, with US spellings as search aliases.

Extra pages: a model matrix (provider, model ID, context window, prices, structured outputs, caching, batch, deprecation date, check date); "What changed in 2026" (OpenAI's Assistants, hosted Evals and self-serve fine-tuning shutdowns, GitHub Models' retirement, MCP 2026-07-28, OWASP 2026, pgvector 1.0, the OpenTelemetry GenAI repository move, the Gemini Interactions API, EU AI Act Article 50); a library of every versioned prompt in the course; a design-review checklist and a printable launch checklist for LLM features.

### A12. Verify at build time

1. Model families, IDs, context windows, prices and deprecations at OpenAI, Anthropic and Google. At the time of writing: the GPT-6 family (GPT-6.3 Astra from 11 December 2026), Claude Opus 5.6 and Sonnet 5.6 (21 December 2026; USD 4 and 20, and 2 and 10, per million input and output tokens), Gemini 4 Carbon (generally available since November 2026) and Gemini Helium (18 December 2026). `gpt-4o`, `gpt-4o-mini` and `gpt-4.1` shut down on 14 January 2027, so no example may use them.
2. OpenAI platform status: Responses and Conversations as the default APIs; Chat Completions support; Assistants API shut down 26 August 2026; hosted Evals, Agent Builder and prompt objects shut down 30 November 2026; self-serve fine-tuning shut down 15 December 2026.
3. Per-provider features: OpenAI strict JSON Schema; Anthropic JSON outputs (`output_config.format`) and strict tool use; prompt-cache lifetimes (5 minutes or 1 hour) and discounts; batch discounts and windows; Gemini's Interactions API vs `generateContent`.
4. Free tiers and their data-use terms: Gemini limits (developers reported 5 RPM and 20 RPD on Flash, 15 RPM and 500 RPD on Flash-Lite in autumn 2026), Groq and OpenRouter limits, Google Cloud Run's free allowance and billing requirement; Hugging Face Docker Spaces now need a paid plan.
5. Ollama's version (0.40.25 on 19 December 2026) and the chat and embedding models recommended for 8 GB and 16 GB laptops, with licences.
6. MCP: the current revision (2026-07-28; revisions are now planned for March and September), the Python SDK's Streamable HTTP and authorisation support, MCP Inspector, and the A2A version.
7. Agent frameworks: LangGraph 1.x (1.3.5 at the time of writing) and any breaking changes in the M9 APIs; current versions of the OpenAI Agents SDK, Pydantic AI v2, Google ADK and Microsoft Agent Framework.
8. The OWASP Top 10 for LLM Applications 2026 (published 3 August 2026): confirm IDs and order on the official page, because secondary sources give LLM03 Excessive Agency and LLM08 Hidden Context Exposure while the 2025 numbering still circulates; also the Agentic Applications and MCP lists.
9. OpenTelemetry GenAI semantic conventions: status (Development), the `semantic-conventions-genai` release (v0.1.0 on 21 November 2026), the attribute names used in M13, and whether Phoenix and Langfuse ingest the current shape.
10. Eval and observability tools: Ragas, promptfoo (acquired by OpenAI in March 2026; check licence and features), DeepEval, Inspect AI, Arize Phoenix, Langfuse v4 (v3 security patches end on 31 January 2027).
11. Tuning and serving: `transformers` 5.x (and whether the reported tokeniser-normaliser regression that weakened some guard classifiers is fixed), TRL, PEFT, Unsloth, vLLM 0.35.x (with its `--root-path` authentication-bypass fix) on T4s; Kaggle (only T4 x2 since 15 September 2026, about 30 GPU hours a week, 12-hour sessions) and Colab limits.
12. pgvector 1.0 (8 December 2026) defaults (iterative HNSW scans on, IVFFlat probes at the square root of lists), supported PostgreSQL versions, and the Qdrant version.
13. Spring AI (2.1.1 on 18 December 2026, Spring Boot 4.2 baseline) and LangChain4j (1.25, experimental tool approval) APIs used in M14.
14. Python support across the stack (3.15.0 shipped 9 October 2026): check wheels before moving labs off 3.13 or 3.14.
15. Regulation and certification: EU AI Act dates after the Digital Omnibus (Regulation (EU) 2026/1744; Article 50 since 2 August 2026; Annex III high-risk duties from 2 December 2027), the phase-in of India's DPDP Rules, and the AIP-C01 guide, price and status.

### A13. Course-specific acceptance checks

- [ ] No lesson, lab or widget hard-codes a model ID, price or limit outside the dated model matrix; a build check fails on any model ID missing from the matrix and on any shut-down model or retired service (such as `gpt-4o`, the Assistants API or GitHub Models) outside "What changed in 2026".
- [ ] Every lab's `verify.sh` and `verify.ps1` pass offline from a clean clone with fixtures and Ollama, on Windows 11 with WSL 2 and on macOS or Linux; a full live run stays under the USD 10 cap, and its measured spend is published.
- [ ] The RAG step-through, agent trace viewer, sampling playground and eval scorecard use recordings under `research/recordings/` that carry model ID, parameters and date, and one script regenerates them.
- [ ] The prompt-injection challenge is labelled "Simulated" on every level, and the M11 suite reports attack success and false refusals from real runs.
- [ ] The cost and latency calculator reads the same dated price table as the model matrix, and its worked examples are unit-tested.
- [ ] The interview bank meets the A10 category counts and includes all 36 must-include questions, each with a model answer and two follow-ups.
- [ ] The capstone passes its CI eval gate, soak test and teardown check, with results recorded in `QA-REPORT.md`.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `genai-llm-engineering-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `genai-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `genai-llm-engineering-course` with no shared history (`git switch --orphan genai-llm-engineering-course`), as the other guides in that repository do. Put `genai-llm-engineering-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.

# Interview topic frequency: AI-engineer and GenAI-engineer loops

Owner: research agent R3. **Status: v1 (25 December 2026), complete. It covers all 13 A10
categories, the 36 must-include questions, the 11 scenario drills and the 6 design exercises.**
Evidence was re-checked on 25 December 2026 against 99 dated 2026 postings and 2026 interview
reports and question banks (details in `research/notes/r3-jobs-and-interviews.md`). Re-check before
the course ships if more than three months have passed. The changelog at the end records every
label that moved from v0.

Markets: India (product companies and global capability centres, GCCs, in Bengaluru, Hyderabad
and Pune) and Europe (the Netherlands, Germany and Ireland), for the A4 titles: AI Engineer,
GenAI Engineer or Developer, Applied AI Engineer, LLM Engineer, Software Engineer (AI/ML or AI
platform), Software Engineer (GenAI) and forward-deployed engineer.

## How to use this table

- `frequency` in `interview/questions-*.yaml` takes one of: `very common`, `common`,
  `sometimes`, `rare`.
- Use the **India** label by default (the learner's first target is India in 2027). Use the
  **Europe** label when the question is Europe-specific (EU AI Act, GDPR, EU-only hosting, take-home
  formats) and say so in `evidence`.
- For the 36 must-include questions, take the label from the "Must-include questions" table below.
  For any other question, use the closest topic row. If a question spans two rows, use the lower
  label. For drills and designs, use their own tables.
- Labels are editorial judgements from the sources listed below, not survey statistics.
  Meaning: **very common** = expected in most loops for the role; **common** = asked in many
  loops, often as a follow-up; **sometimes** = depends on team or company; **rare** = niche
  roles or unusual teams.
- `evidence` in the bank should summarise where the topic comes up, for example "Indian GenAI
  postings list it; European loop reports describe it in design rounds [S5, S6]". Never copy question
  text from a source. Percentages below are shares of the 2026 posting samples [S6] (India, n=48)
  and [S7] (Europe, n=51).
- Two cautions from the evidence. Theory questions rarely get a round of their own; they come up
  inside the hiring-manager, deep-dive or design rounds [S10]. Postings rarely name low-level topics
  (KV cache, HNSW, quantisation, OWASP), so labels for those rest on question banks and reports.

## Topic table (v1)

### LLM fundamentals (`fundamentals`, 24 questions)

| Topic | India | Europe | Evidence (summarised; see Sources) |
|---|---|---|---|
| Prompt → first token walk-through (tokenise, prefill, decode, KV cache, sample) | common | common | First pillar of 2026 question banks (prefill and decode, why the first token is slow) [S9]; Google's 2026 screen asks the LLM lifecycle from pre-training to serving [S5] |
| Tokenisation, BPE, token counts and token-based cost | common | common | Indian question sets start with tokens and pricing [S11]; cost arithmetic questions in global banks [S9] |
| Indic scripts (and other non-English text) cost more tokens | sometimes | sometimes | Comes up inside multilingual designs: Hindi-and-English bank bot [S11], 24-language EU assistant [S5]; rarely asked on its own |
| Self-attention (Q, K, V), why cost grows with context | very common | common | Indian concept rounds and question sets ask attention and transformers [S11, S14]; Europe asks it at labs and ML-heavy teams (implement attention at Google Zurich and Mistral) [S5, S9]; internals matter most where the company does that work [S10] |
| KV cache: size, effect on concurrency | sometimes | common | KV-cache memory questions at Mistral and in global banks [S5, S9]; postings rarely name it; Indian application roles seldom go this deep |
| Pre-training, SFT, RLHF, DPO: what each stage changes | sometimes | common | The European shared core includes "LoRA and preference tuning" (DeepMind PPO vs GRPO, 2026) [S5]; Indian question sets ask fine-tuning vs RAG more than alignment stages [S11] |
| Sampling: temperature, top-p, determinism at temperature 0 | very common | common | In Indian basics lists [S11]; temperature-0 JSON failure scenario [S9]; sampling in AI deep dives [S10] |
| Hallucination: causes and mitigations | very common | common | Indian question sets and deep dives [S10, S11]; grounding and guardrails in 35% of Indian postings [S6] |
| Reasoning models: when they are worth the latency and cost | common | common | In 2026 fundamentals content [S9]; asked as a cost and latency follow-up |
| Context windows, long context vs retrieval, lost in the middle | common | common | "Middle documents ignored" question [S9]; long-document handling at Aleph Alpha [S5] |
| Decoding strategies (greedy, beam search, speculative decoding) | sometimes | sometimes | Beam search in UiPath's 2026 rapid round [S5]; speculative decoding in serving content [S9] |
| Mixture-of-experts (total vs active parameters) | sometimes | sometimes | Model-choice follow-ups; no 2026 report asks it directly |
| Choosing a model; why benchmarks are not enough | common | common | Postings list several model families [S6]; "how do you decide the new model can replace production?" (DeepL) [S5] |
| Encoders vs decoders; embedding models vs generative models | sometimes | sometimes | Mistral intern round [S5]; Indian concept rounds [S14] |
| Multimodal inputs (images, documents, audio) | sometimes | sometimes | EY (Document AI, image understanding) [S3]; voice agents at Paytm [S6] |

### APIs, prompting and structured outputs (`apis-prompting`, 18 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Prompt techniques: system prompts, few-shot, chain-of-thought, delimiters | very common | common | Indian question sets [S11]; "prompt engineering" in 27% of Indian and 8% of European postings [S6, S7] |
| Structured outputs: JSON Schema, Pydantic, constrained decoding, what still fails | common | common | One of ten European core questions [S5]; Indian question sets and postings (Staffnix) [S6, S11]; live coding at EPAM [S5] |
| Prompt versioning, testing and rollout (release gates, shadow mode) | common | common | "Shadow-mode release gates" (Everpure, Bengaluru) [S6] and "release gates" (Microsoft, Hyderabad; listing only); gating on a golden set [S9] |
| Cost reduction (caching, routing, shorter outputs, batching) | very common | very common | "LLM bill doubled" scenario [S11]; cost in 40% of Indian and 25% of European postings [S6, S7]; inference cost in the European core [S5] |
| Prompt caching and prompt layout | sometimes | common | LLMOps content (prompt and semantic caching) [S9]; caching in 16% of Indian postings [S6] |
| Rate limits, retries, timeouts, fallbacks | common | common | Coding rounds: call an LLM with retries [S11], live coding with retries and cost control [S5]; circuit breaker for LLM providers (Wise) [S5] |
| Streaming responses to a UI (SSE) | common | common | Streaming named in 10–14% of postings [S6, S7]; applied coding round (streaming, rate limiter) [S9] |
| Choosing a provider; hosted vs open-weight | common | common | European core: open-weight vs frontier API for regulated clients [S5]; Azure OpenAI, Bedrock, Vertex in Indian postings [S6] |
| Context engineering (what goes into the window, in what order) | common | common | "Engineer the context window to stay accurate and lean" (Staffnix, Pune) [S6]; context rot in fundamentals content [S9] |
| Batch APIs for offline workloads | sometimes | sometimes | Extraction-at-scale designs (A10); rarely named in postings |
| Provider API shapes and a provider-neutral client | sometimes | sometimes | Postings ask for experience with Anthropic, OpenAI and Google APIs [S6]; rarely asked as theory |

### Embeddings and vector search (`embeddings`, 14 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Embeddings: what they capture, choosing a model, dimensions and cost | common | common | Indian question sets [S11]; embedding models named in postings (GTE, BGE) [S6]; cosine similarity in NumPy at Amazon's GenAI Innovation Center [S10] |
| Cosine similarity, dot product, L2 distance | common | sometimes | Amazon phone screen [S10]; "implement a dot product, then make it fast" (Adyen) [S5] |
| Vector store choice (FAISS, Chroma, Pinecone, pgvector, Qdrant, Weaviate) | very common | common | Named stores in Indian services-firm postings (Deloitte, Staffnix, Synechron) [S6]; managed vs self-hosted in RAG banks [S4] |
| ANN index internals (HNSW `M`, `ef_search`; IVF, PQ) | sometimes | sometimes | RAG question banks (HNSW parameters, IVF-PQ memory) [S4]; not named in postings |
| Hybrid search (BM25 + vectors, RRF), exact IDs and error codes | common | common | RAG banks [S4]; keyword vs vector question in Indian sets [S11] |
| Multilingual embeddings and cross-lingual retrieval | sometimes | sometimes | Hindi-and-English bot design [S11]; 24-language evaluation [S5] |
| Metadata filters, pre-filtering vs post-filtering | common | common | Retrieval-time ACLs and filters in RAG banks [S4]; superseded-document drills |
| Index sizing and memory (vectors × dimensions × bytes) | sometimes | sometimes | "Dimension is a RAM bill" [S4]; sizing on a whiteboard [S4, S9] |
| Re-embedding and migrating embedding models | sometimes | sometimes | Embedding swaps in RAG banks [S4] |

### RAG design, debugging and evaluation (`rag`, 28 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| RAG pipeline end to end | very common | very common | RAG or retrieval in 44% of Indian and 31% of European postings [S6, S7]; the baseline design prompt across companies [S4]; Indian sets [S11] |
| Document parsing (PDFs, tables, scans) | common | common | Most take-homes are RAG systems and PDF parsing [S10]; Docling and Unstructured in postings [S6]; "parsing is stage zero" [S4] |
| Chunking strategy and how to prove it | very common | common | Indian sets [S11, S14]; chunk size and overlap "and how do you know" (EPAM) [S5]; RAG banks [S4] |
| Debugging a wrong RAG answer (retrieval before generation) | very common | very common | "Localise before you fix" is the highest-signal move [S4]; Indian sets [S11]; "How do you evaluate a RAG system?" (Mistral, 2026) [S5] |
| Retrieval metrics (recall@k, MRR, nDCG) vs generation metrics (faithfulness) | common | common | RAG banks [S4]; Indian sets [S11] |
| Reranking: cross-encoders and their latency | common | common | RAG banks [S4]; Indian sets [S11] |
| RAG vs fine-tuning vs long context | very common | very common | Classic opener [S10, S11]; RAG-vs-fine-tuning-vs-prompt in global banks [S9] |
| Citations, grounding and checking them | common | common | Grounding and attribution in RAG banks [S4]; measuring an assistant's resolution claims honestly (Intercom) [S5] |
| Freshness, document versions, effective dates | common | common | Re-indexing and dated chunks [S11]; silent freshness drift [S4] |
| Query rewriting, HyDE, multi-query | sometimes | sometimes | Advanced RAG follow-ups [S4] |
| GraphRAG and agentic RAG | sometimes | sometimes | Agentic RAG as the 2026 default for multi-step queries, GraphRAG for whole-corpus questions [S4]; Graph RAG in a Pune listing (MomentText, listing only) |
| Permissions and multi-tenant retrieval (ACLs) | common | common | Secure, enterprise RAG has become its own round [S4]; document-level permissions in A10 designs |
| Text-to-SQL over structured data | sometimes | sometimes | Text2SQL in Databricks FDE postings [S6, S7]; natural-language querying over structured data (EY) [S3] |
| Contextual retrieval and orphaned chunks | sometimes | sometimes | Contextual retrieval as table stakes in RAG banks [S4] |
| RAG cost and latency (top-k, caching, model size) | common | common | Production, latency and cost section of RAG banks [S4] |

### Agents, tool calling, MCP and multi-agent systems (`agents`, 24 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Tool calling at the API level, parallel calls | very common | very common | Tool calling in 56% of Indian and 63% of European postings [S6, S7]; "how an LLM calls tools, how you keep it stable" (UiPath, 2026) [S5]; Indian sets [S11] |
| Workflow vs agent; the ReAct loop | very common | very common | Agents in 90% of Indian and 80% of European postings [S6, S7]; agent-vs-workflow judgement [S9]; "when not to use an agent" [S11] |
| Safeguards for agents that act (approval, idempotency, least privilege) | common | very common | Least privilege and HITL gates (Everpure, NTT DATA) [S6]; "strict authorization boundaries" (Delivery Hero) [S7]; keeping multi-agent HR workflows safe (Booking.com posting, 2026) [S5] |
| Frameworks (LangGraph, LangChain, LlamaIndex, CrewAI, Google ADK) | very common | sometimes | LangGraph 35%, LangChain 23%, Google ADK 17% of Indian postings [S6]; 2–8% in Europe, often "nice to have" (Delivery Hero, GitLab) [S7] |
| MCP: hosts, clients, servers, primitives, risks | common | common | MCP in 12% of postings in both markets [S6, S7]; about 30 minutes on RAG and MCP in an Indian GCC loop [S13]; MCP servers in European postings (Booking.com, Riskified) [S5] |
| Multi-agent systems: supervisor, handoffs, cost | common | sometimes | "Multi-agent" in 35% of Indian and 10% of European postings [S6, S7]; single vs multi-agent in Indian sets [S11] |
| Human approval and crash recovery (checkpoints, durable execution) | common | common | Checkpointing and HITL (NTT DATA), HITL (Staffnix) [S6]; human approval for risky actions [S11] |
| Agent memory and state | sometimes | sometimes | State and memory in Indian postings [S6]; stateless model, stateful harness [S9] |
| Evaluating agents (trajectory, task success, pass^k) | common | common | Trajectory vs outcome evaluation, pass@k vs pass^k [S9]; success rates after tool failures (GitLab), "prompts, flows, guardrails and evals" (Paytm) [S6]; agent-behaviour evaluation (Delivery Hero) [S7] |
| Agent failure modes: loops, step budgets, error compounding | common | common | Error compounding [S9]; step limits [S11]; agents still finishing after a tool fails (GitLab) [S6] |
| Tool design: schemas, descriptions, error messages | common | common | "Clean tool schemas" (Staffnix) [S6]; tool and interface design [S9] |
| A2A and agent interoperability | sometimes | sometimes | MCP and A2A (NTT DATA), agent-to-agent communication (Zscaler) [S6]; MCP and A2A orchestration at Booking.com [S5] |
| Voice and messaging agents (latency, turn-taking, WhatsApp) | sometimes | sometimes | Voice AI, WhatsApp, RCS and SMS agents (Paytm) [S6]; no European report found |
| Computer-use and browser agents | rare | rare | No 2026 report in the target markets |

### Evaluation and LLM-as-judge (`evals`, 14 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| How do you evaluate an LLM feature? | very common | very common | Evaluation in 58% of Indian and 55% of European postings [S6, S7]; "how do you know it works" is the main 2026 shift [S9]; Indian sets [S11] |
| Golden datasets from nothing | common | common | Gating on a golden set [S9]; test sets of real questions [S11]; take-homes graded on the eval section [S9] |
| LLM-as-judge: biases and calibration | common | very common | Judge-bias core question and Booking.com's Evaluation-as-a-Service with LLM judges [S5]; "judge models that validate outputs" (Delivery Hero) [S7]; Indian sets [S11] |
| Eval gates in CI, regression testing, release gates | common | common | Release gates in Indian postings (Everpure [S6]; Microsoft listing); gating [S9] |
| Statistics: sample size, confidence intervals | rare | sometimes | "Prove your claim numerically" (Intercom) [S5]; senior or research-adjacent roles |
| Online evaluation: A/B tests, feedback, resolution rates | sometimes | common | A/B testing (MongoDB Dublin) [S7]; resolution-rate measurement (Intercom) [S5]; AI system design includes A/B tests and feedback collection [S10] |
| Eval tools (Ragas, DeepEval, promptfoo, LangSmith) | common | sometimes | Ragas or DeepEval in 17% and LangSmith in 15% of Indian postings; almost none in Europe [S6, S7] |
| Error analysis and failure taxonomies | sometimes | common | Error analysis in eval content [S9]; European loops probe how you diagnose failures [S5] |
| Red-teaming and safety evaluation (attack success, false refusals) | sometimes | sometimes | Analysing "evaluation and safety results" (Rubrik) [S6]; security content [S9] |

### Safety, security and privacy (`safety`, 16 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Prompt injection, direct and indirect | common | common | Indian sets [S11]; security content (lethal trifecta, indirect injection) [S9]; prompt defence (Everpure) [S6]; injection and authorisation (Delivery Hero) [S7]; named in only 6–10% of postings |
| OWASP Top 10 for LLM Applications | sometimes | sometimes | In security content [S9]; named in none of the 99 postings [S6, S7] |
| Guardrails (input, output, topic, schema) | very common | common | Guardrails or safety in 35% of Indian and 31% of European postings [S6, S7] |
| Excessive agency and tool authorisation (per-user checks inside tools) | common | common | Least privilege and secure tool access (Everpure, NTT DATA) [S6]; authorisation boundaries [S7] |
| PII in prompts, logs and traces | common | very common | Detect, redact or pseudonymise PII is a European core question [S5]; mask PII and follow DPDP [S11]; PII masking (Everpure) [S6] |
| EU AI Act (Article 50, risk tiers, GPAI duties) | rare | common | European core questions (posting-derived) [S5]; named in 2 of 51 European postings [S7]; facts in `facts/regulation.yaml` |
| GDPR for LLM apps (lawful basis, erasure across RAG index, logs and models, transfers) | rare | common | European core questions [S5]; named in 2 of 51 European postings [S7] |
| India's DPDP Act and Rules | sometimes | rare | PII answers in Indian sets mention DPDP [S11]; named in no Indian posting [S6]; main duties start 13 May 2027 |
| Jailbreaks and content moderation | sometimes | sometimes | Moderation system design (Criteo) [S5]; consumer-facing products |
| Data residency, EU-only or on-premise deployment | sometimes | common | European core question (no data leaves the EU, on-prem) [S5]; public-sector AI roles in Germany on the Celonis and Cohere boards (non-engineering titles, Dec 2026) |
| Secrets, keys and supply chain (models, packages) | sometimes | sometimes | Secrets management and IAM (NTT DATA) [S6] |
| Responsible AI: bias, fairness, transparency | sometimes | sometimes | Fairness under the AI Act (Intesa) [S5]; AIP-C01 domain 3 |

### Fine-tuning (`finetuning`, 12 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| When to fine-tune (vs prompting and RAG) | very common | common | Classic opener [S10, S11]; fine-tuning in 17–18% of postings [S6, S7] |
| LoRA and QLoRA: where the memory savings come from | common | common | LoRA in the European core and UiPath's 2026 rapid round [S5]; fine-tuning content [S9] |
| Comparing a tuned model fairly with prompting (held-out set, cost) | common | common | "Decide whether the new model can replace production" (DeepL) [S5]; RAG vs fine-tuning vs prompt [S9] |
| Preparing training data; synthetic data | sometimes | sometimes | Synthetic data as a nice-to-have (Delivery Hero) [S7] |
| DPO vs RLHF (and GRPO) | sometimes | sometimes | PPO vs GRPO at DeepMind (2026) [S5]; post-training content [S9] |
| Distillation to a small model | sometimes | sometimes | Own models "at a fraction of the cost" (Intercom) [S7] |
| Fine-tuning embedding models and rerankers | sometimes | sometimes | Fine-tuning GTE or BGE embeddings (Deloitte, Hyderabad) [S6] |
| Forgetting and regressions after tuning | sometimes | sometimes | Follow-up to fair comparison; no direct 2026 report |

### Serving, optimisation and cost (`serving`, 14 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Latency: TTFT, tokens per second, p95 | common | common | Why the first token is slow [S9]; latency in 35% of Indian and 22% of European postings [S6, S7] |
| Model routing and cascades | common | common | Route easy queries to cheaper models [S11]; tiered routing [S9]; load balancing for an LLM service (UiPath, vendor list) [S5] |
| Quantisation (INT4, FP8, GGUF) | sometimes | sometimes | Inference content [S9]; named in 0 of 48 Indian and 2 of 51 European postings [S6, S7] |
| vLLM: continuous batching, PagedAttention | sometimes | sometimes | PagedAttention in inference content [S9]; vLLM integrations (Intercom AI infrastructure) [S7]; AI-platform roles |
| Semantic caching | sometimes | sometimes | LLMOps and RAG production content [S4, S9] |
| GPU memory estimates (weights plus KV cache) | sometimes | sometimes | 7B fine-tune memory budget (Mistral) [S5]; AI-platform roles |
| Self-hosting vs API: total cost of ownership | sometimes | common | European core question for regulated clients [S5] |
| Throughput vs latency, batching, concurrency limits | sometimes | sometimes | Serving content [S9]; the vLLM out-of-memory drill |
| LLM gateway (routing, budgets, fallbacks, circuit breakers) | sometimes | sometimes | Gateway and circuit-breaker questions in Lisbon and Tallinn [S5]; A10 design exercise |
| Speculative decoding and other speed-ups | rare | sometimes | Inference content [S9]; "make transformers more efficient" (Hugging Face) [S5] |

### Observability, product and deployment (`observability`, 10 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Monitoring LLM apps (traces, metrics, alerts) | common | common | What to monitor after launch [S11]; observability in 35% of Indian and 20% of European postings [S6, S7] |
| Observability tools (LangSmith, Langfuse, Phoenix, OpenTelemetry) | sometimes | sometimes | LangSmith in 15% of Indian postings; OpenTelemetry named in none of the 99 [S6, S7] |
| Deploying a FastAPI service in Docker on one cloud | common | common | FastAPI 23% and Docker 25% of Indian postings [S6]; Kubernetes in 20% of European postings [S7] |
| Cost guardrails and budgets per feature or user | common | sometimes | Token-cost control (Staffnix), cost visibility [S6, S7]; doubled-bill scenario [S11] |
| Feedback loops and UX (streaming, citations, handover) | sometimes | common | Resolution-rate and feedback questions (Intercom) [S5]; feedback collection in AI design [S10] |
| Incident response for LLM features (silent regressions, provider outages) | sometimes | common | Silent regressions [S9]; on-call and root causes (GitLab) [S6] |
| Rollouts and A/B tests for prompts and models | sometimes | common | Shadow mode (Everpure) [S6]; A/B testing (MongoDB Dublin) [S7] |
| Product framing: success metrics, ROI | sometimes | common | Use-case ideation and ROI estimation (Amazon GenAI Innovation Center) [S10]; business outcomes in FDE postings [S6, S7] |

### Java integration (`java`, 6 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Spring AI and LangChain4j specifics | sometimes | rare | Named in none of the 99 postings [S6, S7]; Java-heavy GCCs (banks, retail) are where it helps |
| Adding LLM calls to an existing Java service (timeouts, structured output to records) | sometimes | rare | Java in 19% of Indian and 8% of European postings; Java and Spring Boot plus agents (Zscaler, Bengaluru) [S6] |
| RAG and tool calling from a Spring Boot service | sometimes | rare | As above; must-include 36 |
| Splitting work between Java and Python services | sometimes | rare | Java stacks with agent features (Hevo, Pune; MongoDB FDE) [S6] |
| Modernising legacy SQL and stored procedures with LLMs | sometimes | rare | Oracle and SQL Server stored procedures in an AI FDE role (MongoDB, Bengaluru) [S6] |

### AI system design and coding (`system-design`, 10 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| AI system design (45 minutes, end to end) | very common | very common | The signature round [S9, S10]; interrupted 30-minute design at Adyen [S5]; Indian design scenarios [S11] |
| Estimation inside designs (tokens, cost, QPS, memory) | common | common | "Put a number on every box" [S9]; sizing on a whiteboard [S4] |
| Practical Python coding (LLM client, chunker, BM25, async, SSE) | common | very common | Indian coding round [S11]; implementation rounds [S10]; Adyen, Stripe and EPAM practical tasks [S5] |
| DSA rounds (covered by the separate DSA course) | very common | sometimes | Online DSA test in an Indian GCC loop [S13]; Amazon's SDE bar [S8, S10]; LeetCode as an early filter in European FDE loops [S12] |
| Take-home or build-and-defend | sometimes | common | Take-homes of 1–7 days, mostly RAG or agents [S10]; build, then defend [S12]; Booking.com take-home [S5] |
| AI-assisted coding round | rare | sometimes | Canva and Meta run one; Anthropic and DeepMind forbid AI unless told [S9, S15]; Microsoft's applied-AI intern loop has one AI round and one no-AI round [S10]; no Indian report found; ask the recruiter |
| Classical ML system design (ranking, fraud, risk) | sometimes | common | Booking.com cases, Adyen risk workflow [S5]; outside this course's focus |

### Behavioural and project stories (`behavioural`, 10 questions)

| Topic | India | Europe | Evidence |
|---|---|---|---|
| Project deep-dive with interruptions | very common | very common | A ~30-minute deep dive is the best seniority signal [S10]; Indian GCC loop [S13]; Zalando, Intercom [S5] |
| STAR stories (failure, disagreement, ownership) | very common | very common | Behavioural rounds use Amazon-style principles [S10]; DeepMind and Zalando reports [S5] |
| Measuring before claiming (impact in numbers) | common | very common | "Show the impact of a past ML project in numbers" (Intercom, Dublin) [S5] |
| Moving from IT services to a product AI role | common | sometimes | Typical for TCS, Infosys and Wipro candidates; services firms also hire for GenAI [S11] |
| Explaining trade-offs to non-engineers (customer-facing) | sometimes | common | Customer-facing work in 67% of European postings [S7]; FDE loops [S12] |
| Working with AI coding tools and checking their output | sometimes | sometimes | "Can explain how they check what the tools produce" (MongoDB, Dublin) [S7]; Mistral asks when you last coded without an agent [S5] |
| Mission, values and safety views | rare | sometimes | Safety discussion in some lab loops [S9] |

## Must-include questions (A10): labels for the bank

| # | Question (short) | Category | India | Europe | Evidence |
|---|---|---|---|---|---|
| 1 | Prompt to first output token | fundamentals | common | common | [S9] first pillar; [S5] lifecycle question |
| 2 | Hindi costs more tokens than English; what to do | fundamentals | sometimes | sometimes | [S11] Hindi-English design; [S5] 24 languages; asked inside designs |
| 3 | Self-attention with Q, K, V; cost vs context length | fundamentals | very common | common | [S11], [S14]; [S5] implement attention |
| 4 | KV cache size and concurrency | fundamentals | sometimes | common | [S5] Mistral KV-cache memory; [S9] |
| 5 | Pre-training, SFT, RLHF, DPO | fundamentals | sometimes | common | [S5] preference tuning, PPO vs GRPO |
| 6 | Temperature and top-p; non-determinism at 0 | fundamentals | very common | common | [S11]; [S9] temperature-0 JSON failure |
| 7 | When a reasoning model is worth it | fundamentals | common | common | [S9] reasoning models; cost follow-ups |
| 8 | Structured outputs under the hood; what still fails | apis-prompting | common | common | [S5] core question; [S11]; [S6] |
| 9 | Version, test and roll out a prompt change | apis-prompting | common | common | [S6] release gates, shadow mode; [S9] |
| 10 | Halve an LLM feature's cost without hurting quality | apis-prompting | very common | very common | [S11] doubled bill; [S6], [S7] cost; [S5] |
| 11 | Prompt caching and prompt layout | apis-prompting | sometimes | common | [S9] caching; [S6] 16% |
| 12 | Cosine, dot product, L2: same ranking when? | embeddings | common | sometimes | [S10] Amazon; [S5] Adyen |
| 13 | HNSW, `M` and `ef_search` | embeddings | sometimes | sometimes | [S4] ANN internals |
| 14 | pgvector or a dedicated vector database | embeddings | very common | common | [S6] named stores; [S4] |
| 15 | Vector search fails on IDs; hybrid search | embeddings | common | common | [S4]; [S11] |
| 16 | Choosing and proving a chunking strategy | rag | very common | common | [S11]; [S5] EPAM; [S4] |
| 17 | Debug a wrong RAG answer step by step | rag | very common | very common | [S4]; [S11]; [S5] |
| 18 | Retrieval metrics vs generation metrics | rag | common | common | [S4]; [S11] |
| 19 | Rerankers and when their latency is worth it | rag | common | common | [S4]; [S11] |
| 20 | RAG, fine-tuning or long context | rag | very common | very common | [S10]; [S11]; [S9] |
| 21 | Tool calling at the API level, parallel calls | agents | very common | very common | [S6] 56%, [S7] 63%; [S5] UiPath |
| 22 | Workflow or agent; safeguards for a booking agent | agents | very common | very common | [S6], [S7] agents 80–90%; [S11]; [S5] |
| 23 | MCP hosts, clients, servers, primitives, risks | agents | common | common | [S6], [S7] 12%; [S13] MCP deep dive |
| 24 | Human approval and crash recovery | agents | common | common | [S6] HITL, checkpointing; [S11] |
| 25 | Evaluate an agent, not only its answer | agents | common | common | [S9] trajectory eval; [S6] GitLab, Paytm; [S7] |
| 26 | Golden dataset from nothing | evals | common | common | [S9]; [S11] |
| 27 | LLM-judge biases and calibration | evals | common | very common | [S5] judge bias, Booking.com; [S7]; [S11] |
| 28 | Indirect prompt injection and a layered defence | safety | common | common | [S11]; [S9]; [S6], [S7] |
| 29 | OWASP Top 10 for LLM Applications; top three for agents | safety | sometimes | sometimes | [S9]; no posting names OWASP |
| 30 | PII in prompts, logs and traces | safety | common | very common | [S5] core; [S11] DPDP; [S6] |
| 31 | When to fine-tune; LoRA and QLoRA memory | finetuning | common | common | Opener alone is very common [S10, S11]; LoRA detail [S5] |
| 32 | Continuous batching and PagedAttention in vLLM | serving | sometimes | sometimes | [S9]; [S7] Intercom; AI-platform roles |
| 33 | Quantisation: INT4, FP8, GGUF | serving | sometimes | sometimes | [S9]; rare in postings |
| 34 | Routing between a small and a large model | serving | common | common | [S11]; [S9]; [S5] |
| 35 | Traces, metrics and alerts for an LLM feature | observability | common | common | [S11]; [S6], [S7] |
| 36 | RAG and tool calling in an existing Spring Boot service | java | sometimes | rare | [S6] Java 19%, Spring AI and LangChain4j 0% |

## Scenario and troubleshooting drills (A10)

| Drill | India | Europe | Evidence |
|---|---|---|---|
| Costs tripled after a prompt change (dynamic prefix broke caching; outputs grew) | common | common | Doubled-bill scenario [S11]; caching and silent regressions [S9] |
| JSON failures after a model upgrade (strict mode off, unsupported schema keywords) | common | common | Temperature-0 JSON crash [S9]; structured-output core question [S5] |
| Hindi questions retrieve nothing (English-only embedding model) | sometimes | sometimes | Bilingual design [S11]; multilingual evaluation [S5] |
| The assistant cites a superseded warranty (no effective-date filter) | common | common | Dated chunks and re-indexing [S11]; freshness drift [S4] |
| p95 doubled after adding a reranker (top-k too large, CPU reranker) | sometimes | sometimes | Reranker latency budget [S4] |
| The agent loops on `find_slots` (unhelpful tool error, no step budget) | common | common | Step limits [S11]; error compounding [S9]; agents after tool failures (GitLab) [S6] |
| An email makes the agent reveal another customer's booking (indirect injection plus a missing authorisation check) | common | common | Lethal trifecta and injection content [S9]; authorisation boundaries [S6, S7] |
| Judge scores jumped (unpinned judge model) | sometimes | common | Judge bias and calibration [S5, S9] |
| vLLM runs out of memory at 16 users (maximum model length, KV-cache settings) | sometimes | sometimes | Memory budgets [S5]; PagedAttention [S9]; AI-platform roles |
| A remote MCP tool returns 401 after deployment (token audience or scope) | sometimes | sometimes | Least-privilege MCP servers (Everpure) [S6]; MCP deep dive [S13]; auth details are rarely asked yet |
| A free-tier key hits 429 during a demo (daily limits, no fallback) | common | common | Retries and fallbacks in coding rounds [S11]; circuit breaker for providers [S5] |

## Design exercises (A10)

| Design | India | Europe | Evidence |
|---|---|---|---|
| Support assistant for 10 lakh users with RAG, tools and human handover | very common | very common | "Design a RAG system for a customer-support chatbot" is the baseline prompt [S4]; Indian bank bot [S11]; agentic support chatbot (EPAM, 2026) [S5] |
| Document Q&A with document-level permissions | common | common | Secure RAG round, multi-tenant retrieval [S4] |
| Extraction of 1 crore invoices a month with batch APIs | sometimes | sometimes | JSON extraction at scale (resume screening) [S11]; PDF-parsing take-homes [S10] |
| LLM gateway with routing, caching and budgets | sometimes | sometimes | Gateway design (Feedzai, Lisbon) [S5]; tiered routing [S9] |
| Multilingual voice booking assistant | sometimes | sometimes | Voice and WhatsApp agents (Paytm) [S6]; 24-language design [S5] |
| Evaluation platform shared by many teams | sometimes | common | Booking.com Evaluation-as-a-Service with LLM judges [S5] |

## Loop formats (v1)

- **India, Big Tech and large GCCs:** an online DSA test, then rounds mixing DSA, low-level design and
  your projects, a GenAI deep dive (RAG, MCP, agents), and a hiring-manager or HR round [S13]. Amazon
  keeps its standard SDE bar and Leadership Principles; GenAI appears in postings' descriptions, not
  in basic qualifications [S8, S10].
- **India, services firms and consultancies:** a concept round (RAG, embeddings, chunking,
  transformers), problem-solving tasks, basic DSA, and sometimes a short take-home [S11, S14].
- **India, product companies and startups:** practical Python with an LLM API (JSON validation,
  retries, FastAPI), a RAG or agent design, and a project deep dive [S6, S11].
- **Europe (NL, DE, IE):** a recruiter screen (sometimes already technical), then a take-home or a
  build-and-defend task, practical coding (timed HackerRank at Adyen, ML bug squash at Stripe), an AI
  or ML system design round (interrupted at 30 minutes at Adyen), and a values or behavioural round
  [S5, S12]. Forward-deployed roles add a customer case and often a German or Dutch requirement [S7,
  S12]. OpenAI describes one process for all locations: intro call, skills assessment, then 4–6 hours
  of finals over 1–2 days (as quoted in [S12]).
- **AI-tool rules** differ by company and round. Anthropic's rule is no AI in live interviews or
  take-homes unless stated [S15]. Canva and Meta run AI-assisted rounds next to classic ones [S9]. Ask
  before each round.

## Sources (v1, checked 25 December 2026)

- [S1] Wipro Careers, "Generative AI Engineer" (Sep 2026; session 1). Not re-readable on 25 Dec 2026
  (script-only page); kept as session-1 evidence.
- [S2] jobaaj listing, Generative AI Engineer, Bengaluru (21 Dec 2026; session 1). Not re-readable
  (HTTP 403).
- [S3] Tech Junction listing, EY GenAI Developer, Bengaluru and Kolkata (24 Nov 2026), re-read.
- [S4] Landed, `rag-engineer-interview-questions` on GitHub ("What's new (2026-07)"), re-read;
  secondary.
- [S5] AI Engineering Insider, "AI Engineering Interviews in Europe: 20 Markets, 150 Questions"
  (data collected 27 Oct – 3 Nov 2026), re-read; secondary, questions labelled reported,
  vendor-tagged or posting-derived.
- [S6] Indian 2026 postings sample: 48 engineering postings from official job boards (Greenhouse,
  Lever, Ashby) and aggregator pages carrying employer text, Bengaluru, Hyderabad, Pune and
  India-remote, January–December 2026. Listed in `r3-jobs-and-interviews.md`.
- [S7] European 2026 postings sample: 51 postings (Germany 22, Netherlands 16, Ireland 13) from
  official job boards and SmartRecruiters. Listed in `r3-jobs-and-interviews.md`.
- [S8] Amazon jobs search API, India, "generative ai": 150 postings, August–December 2026.
- [S9] Landed, `awesome-ai-engineer-interview` on GitHub (2026), including the AI-assisted coding
  round page (last checked 17 Nov 2026); secondary.
- [S10] Alexey Grigorev, *AI Engineering Field Guide*, "The AI Engineering Interview Process"
  (16 Sep 2026) and webinar notes "The interview process" (3 Mar 2026); secondary, based on 1,600+
  job descriptions (including India) and candidate reports.
- [S11] Weekday, "Gen AI Interview Questions 2026: 35 LLM, RAG and Agent Questions" (updated
  Nov 2026), Indian hiring platform; secondary.
- [S12] Tekkr, "Forward Deployed Engineer jobs and interviews in Europe" (Oct 2026); secondary.
- [S13] LeetCode Discuss, "Mastercard AI Engineer Interview Experience (SWE-1)" (2026); first-person,
  read from a search excerpt only (page returned HTTP 403).
- [S14] Glassdoor India interview pages (Deloitte Gen AI Engineer; CloudJune GenAI Engineer), search
  excerpts only (November 2026 listings); weak signal.
- [S15] Anthropic, "Guidance on Candidates' AI Usage" (official, n.d.).

## Changelog

- v0, 23 Dec 2026: first table from the course prompt's sources (A4, A10) and reviewer
  judgement; verification in progress.
- v1, 25 Dec 2026: evidence re-checked against 99 dated 2026 postings [S6, S7], Amazon India
  postings [S8] and 2026 interview sources [S9–S15]. Added: per-category sections covering all 13
  A10 categories, a must-include table (all 36), drill and design tables, and new topic rows
  (decoding strategies, model choice, encoders vs decoders, multimodal, streaming, context
  engineering, batch APIs, provider API shapes, multilingual embeddings, metadata filters, index
  sizing, re-embedding, document parsing, citations, freshness, Text-to-SQL, contextual retrieval,
  RAG cost, agent failure modes, tool design, voice agents, computer-use agents, online evaluation,
  eval tools, error analysis, red-teaming, excessive agency, data residency, secrets and supply
  chain, responsible AI, fair comparison after tuning, fine-tuning embeddings, forgetting, self-host
  TCO, throughput, LLM gateway, speculative decoding, cost budgets, incident response, rollouts,
  product framing, the Java rows, estimation, take-homes, AI-assisted coding, classical ML design,
  measuring before claiming, customer-facing communication, AI coding tools, mission and values).
  Removed the v0 row "DSA rounds" from the unlabelled category and filed it under `system-design`.
  Label changes:
  - Tokenisation and cost, Europe: sometimes → common (cost questions are global [S9]). The Indic
    angle is now its own row (sometimes / sometimes).
  - KV cache, India: common → sometimes (Indian application loops rarely go this deep).
  - Pre-training, SFT, RLHF, DPO, India: common → sometimes (Indian sets ask fine-tuning vs RAG
    instead).
  - Prompt versioning, testing and rollout, India: sometimes → common (release gates in Indian
    postings).
  - Rate limits, retries and fallbacks, India: sometimes → common (Indian coding rounds); streaming
    split into its own row.
  - ANN internals, India: common → sometimes (no posting or report evidence beyond question banks).
  - Permissions and multi-tenant retrieval, India: sometimes → common (secure RAG is now its own
    round [S4]).
  - Frameworks, Europe: common → sometimes (2–8% of European postings; often nice-to-have).
  - MCP, Europe: very common → common (12% of postings in both markets).
  - Multi-agent systems: India very common → common; Europe common → sometimes.
  - Evaluating agents, India: sometimes → common.
  - A2A, India: rare → sometimes (named in Indian postings).
  - Eval gates in CI, India: sometimes → common.
  - Prompt injection, Europe: very common → common (named in 6–10% of postings; asked in banks).
  - OWASP Top 10, Europe: common → sometimes (named in no posting).
  - Quantisation, India: common → sometimes (no Indian posting names it).
  - Model routing, India: sometimes → common (in Indian cost answers [S11]).

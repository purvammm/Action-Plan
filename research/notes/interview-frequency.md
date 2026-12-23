# Interview topic frequency: AI-engineer and GenAI-engineer loops

Owner: research agent R3. **Status: draft v0 (23 December 2026), usable now; the evidence
column is being deepened and re-checked in this session.** Labels may move by one step as
evidence comes in; the changelog at the end records every change.

Markets: India (product companies and global capability centres, GCCs, in Bengaluru, Hyderabad
and Pune) and Europe (the Netherlands, Germany and Ireland), for the A4 titles: AI Engineer,
GenAI Engineer or Developer, Applied AI Engineer, LLM Engineer, Software Engineer (AI/ML or AI
platform), Software Engineer (GenAI) and forward-deployed engineer.

## How to use this table

- `frequency` in `interview/questions-*.yaml` takes one of: `very common`, `common`,
  `sometimes`, `rare`.
- Use the **India** label by default (the learner's first target is India in 2027). Use the
  **Europe** label when the question is Europe-specific (EU AI Act, GDPR, take-home formats)
  and say so in `evidence`.
- Labels are editorial judgements from the sources listed below, not survey statistics.
  Meaning: **very common** = expected in most loops for the role; **common** = asked in many
  loops, often as a follow-up; **sometimes** = depends on team or company; **rare** = niche
  roles or unusual teams.
- `evidence` in the bank should summarise where the topic comes up (for example "Indian GenAI
  postings list it; European loop reports describe it in design rounds"). Never copy question
  text from a source.

## Topic table (v0)

| Topic | Bank category | India | Europe | Evidence (summarised; see Sources) |
|---|---|---|---|---|
| Prompt → first token walk-through (tokenise, prefill, KV cache, sample) | fundamentals | common | common | Fundamentals rounds open with it; A10 must-include 1 |
| Tokenisation, BPE, token counts and cost; Indic scripts cost more | fundamentals | common | sometimes | India: cost and multilingual support questions; Europe: cost framing |
| Self-attention (Q, K, V), why cost grows with context | fundamentals | very common | common | Indian GenAI loops test transformer basics; European loops less theory-heavy [S5] |
| KV cache: size, effect on concurrency | fundamentals | common | common | Serving and cost follow-ups [S5] |
| Pre-training, SFT, RLHF, DPO: what each changes | fundamentals | common | common | "LLM fundamentals (attention, LoRA, preference tuning)" [S5] |
| Sampling: temperature, top-p, determinism at temperature 0 | fundamentals | very common | common | Asked as a quick check in most screens |
| Hallucination: causes and mitigations | fundamentals | very common | common | Postings ask for grounding and guardrails [S1–S3] |
| Reasoning models: when worth the latency and cost | fundamentals | common | common | Rising through 2026; cost and latency framing |
| Context windows, long context vs retrieval, lost in the middle | fundamentals | common | common | Links to RAG-vs-long-context questions |
| Mixture-of-experts (total vs active parameters) | fundamentals | sometimes | sometimes | Model-choice follow-ups |
| Prompt techniques: few-shot, chain-of-thought, role, delimiters | apis-prompting | very common | common | Standard screen topic in India |
| Structured outputs: JSON Schema, Pydantic, what still fails | apis-prompting | common | common | Extraction and tool-calling roles |
| Prompt versioning, testing and rollout | apis-prompting | sometimes | common | Europe emphasises evaluation discipline [S5] |
| Cost reduction (caching, batching, smaller models, shorter outputs) | apis-prompting | very common | very common | "Inference cost and latency" probed in loops [S5] |
| Prompt caching and prompt layout | apis-prompting | sometimes | common | Follow-up to cost questions |
| Rate limits, retries, streaming, fallbacks | apis-prompting | sometimes | common | Practical/production rounds |
| Choosing a model and provider; open-weight vs hosted | apis-prompting | common | common | Design rounds; data residency in Europe |
| Embeddings: what they capture, choosing a model, multilingual | embeddings | common | common | Postings list embedding work [S1–S3] |
| Cosine, dot product, L2 | embeddings | common | sometimes | Quick-check question |
| Vector store choice (FAISS, Chroma, Pinecone, pgvector, Qdrant) | embeddings | very common | common | Indian postings name these stores [S1–S3] |
| ANN index internals (HNSW `M`, `ef_search`; IVF) | embeddings | common | sometimes | Product companies probe beyond the API |
| Hybrid search (BM25 + vectors), exact IDs and error codes | embeddings | common | common | RAG question banks [S4] |
| RAG pipeline end to end | rag | very common | very common | Most-listed skill in Indian postings; core of European applied-LLM loops [S1–S5] |
| Chunking strategy and how to prove it | rag | very common | common | RAG question banks [S4] |
| Debugging a wrong RAG answer (retrieval before generation) | rag | very common | very common | Named directly in loop reports [S4, S5] |
| Retrieval metrics (recall@k, MRR, nDCG) vs generation metrics (faithfulness) | rag | common | common | RAG question banks [S4] |
| Reranking: cross-encoders and their latency | rag | common | common | RAG question banks [S4] |
| RAG vs fine-tuning vs long context | rag | very common | very common | Classic opener in both markets |
| Query rewriting, HyDE, multi-query | rag | sometimes | sometimes | Advanced RAG follow-ups |
| GraphRAG and agentic RAG | rag | sometimes | sometimes | Some Indian postings name GraphRAG |
| Permissions and multi-tenant retrieval | rag | sometimes | common | Enterprise designs; tenant security in RAG banks [S4] |
| Tool calling at the API level, parallel calls | agents | very common | very common | Agents and MCP in European postings [S5] |
| Workflow vs agent; ReAct loop | agents | very common | very common | 2026 loops centre on agents |
| Frameworks (LangChain, LangGraph, LlamaIndex, CrewAI) | agents | very common | common | Named in most Indian postings [S1–S3]; Europe asks for concepts more than frameworks |
| MCP: hosts, clients, servers, risks | agents | common | very common | European postings ask for MCP [S5] |
| Multi-agent systems: supervisor, handoffs, cost | agents | very common | common | "Multi-agent systems" in Indian postings [S1] |
| Safeguards for agents that act (approval, idempotency, least privilege) | agents | common | very common | Loops probe agents that take real actions [S5] |
| Agent memory and state | agents | sometimes | sometimes | Follow-up topic |
| Evaluating agents (trajectories, task success) | agents | sometimes | common | Europe: evaluation as a shared service [S5] |
| A2A and agent interoperability | agents | rare | sometimes | Awareness only |
| How do you evaluate an LLM feature | evals | very common | very common | "Evaluation rigour" in postings [S3, S5] |
| Golden datasets from nothing | evals | common | common | Follows evaluation questions |
| LLM-as-judge: biases and calibration | evals | common | very common | Teams run LLM judges centrally [S5] |
| Eval gates in CI, regression testing | evals | sometimes | common | Production rounds |
| Statistics: sample size, confidence intervals | evals | rare | sometimes | Senior or research-adjacent roles |
| Prompt injection, direct and indirect | safety | common | very common | Agent safeguards; Europe security-conscious |
| OWASP Top 10 for LLM Applications | safety | sometimes | common | Security-focused teams and BFSI GCCs |
| Guardrails (input, output, topic, schema) | safety | very common | common | "Guardrails" named in Indian postings [S1, S3] |
| PII in prompts, logs and traces | safety | common | very common | GDPR inside design answers [S5] |
| EU AI Act (Article 50, risk tiers) | safety | rare | common | Comes up inside European design answers [S5] |
| GDPR basics for LLM apps | safety | rare | common | Same |
| India's DPDP Act | safety | sometimes | rare | BFSI and health GCCs; emerging |
| Jailbreaks and content moderation | safety | sometimes | sometimes | Consumer-facing products |
| When to fine-tune | finetuning | very common | common | Classic opener |
| LoRA and QLoRA: where memory savings come from | finetuning | common | common | "LoRA" named in loop reports [S5] |
| Preparing training data; synthetic data | finetuning | sometimes | sometimes | Fine-tuning roles |
| DPO vs RLHF | finetuning | sometimes | sometimes | Preference-tuning follow-ups [S5] |
| Distillation to a small model | finetuning | sometimes | sometimes | Cost follow-ups |
| Latency: TTFT, tokens per second, p95 | serving | common | common | "Inference cost and latency" [S5] |
| Quantisation (INT4, FP8, GGUF) | serving | common | sometimes | Self-hosting teams |
| vLLM: continuous batching, PagedAttention | serving | sometimes | sometimes | AI-platform roles |
| Model routing and cascades | serving | sometimes | common | Cost and gateway designs |
| Semantic caching | serving | sometimes | sometimes | Cost follow-ups |
| GPU memory estimates | serving | sometimes | sometimes | AI-platform roles |
| Monitoring LLM apps (traces, metrics, alerts) | observability | common | common | Production rounds |
| Observability tools (LangSmith, Langfuse, Phoenix) | observability | sometimes | sometimes | Named in some postings |
| Deploying a FastAPI service in Docker on one cloud | observability | common | common | "One cloud" in Indian postings; cloud-deployed challenges in Europe [S5] |
| Feedback loops and UX (streaming, citations, handover) | observability | sometimes | common | Product-minded roles |
| Spring AI / LangChain4j / LLMs in Java services | java | sometimes | rare | Java-heavy GCCs (banks, retail); rare in Europe |
| AI system design (45 minutes, end to end) | system-design | very common | very common | Product companies and GCCs; interrupted designs in Europe [S5] |
| Practical Python coding (non-DSA: BM25, chunker, async caller) | system-design | common | very common | Europe favours practical coding and take-homes [S5] |
| DSA rounds (covered by the separate DSA course) | — | very common | sometimes | Indian product companies keep DSA screens |
| Project deep-dive with interruptions | behavioural | very common | very common | Every loop [S5] |
| STAR stories (failure, disagreement, ownership) | behavioural | very common | very common | Behavioural rounds |
| Moving from IT services to a product AI role | behavioural | common | sometimes | Typical for TCS/Infosys/Wipro candidates |

## Loop formats (v0)

- **India product companies:** online coding test, 2–3 technical rounds (GenAI concepts,
  practical coding, AI system design), a project deep-dive, then a hiring-manager and HR round.
- **India GCCs:** often a GenAI concepts round, a project deep-dive and a coding round; some
  set a short take-home (build a small RAG or agent app).
- **Europe (NL, DE, IE):** recruiter screen, then a take-home or a cloud-deployed challenge, a
  practical coding round, an AI system design round (sometimes interrupted at 30 minutes), and
  a values or behavioural round [S5].

## Sources (v0, being verified)

- [S1] Wipro Careers, "Generative AI Engineer" (Sep 2026).
- [S2] jobaaj listing, Generative AI Engineer, Bengaluru (21 Dec 2026).
- [S3] Tech Junction listing, EY GenAI Developer, Bengaluru/Kolkata (Nov 2026).
- [S4] landedjobs, `rag-engineer-interview-questions` on GitHub (Oct 2026).
- [S5] AI Engineering Insider, "AI Engineering Interviews in Europe" (Nov 2026, secondary).

## Changelog

- v0, 23 Dec 2026: first table from the course prompt's sources (A4, A10) and reviewer
  judgement; verification in progress.

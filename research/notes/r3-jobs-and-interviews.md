# R3 research note: jobs and interviews for the A4 roles (India, Netherlands, Germany, Ireland)

Owner: research agent R3. Read on **25 December 2026**. This note feeds A4 (outcomes), A10
(interview preparation) and `research/notes/interview-frequency.md`, which turns it into
`frequency` labels for the interview bank.

## 1. Summary

- **Agents are now the headline skill; RAG is assumed.** In 99 dated 2026 engineering postings
  (94 read from official job boards, 5 from aggregator pages), 90% of the Indian ones and 80% of the European ones mention agents,
  against 44% and 31% for RAG or retrieval. Python (61–67%), tool calling (56–63%) and evaluation
  (55–58%) are the other constants in both markets.
- **Evaluation and production proof gate the job.** Postings ask for "automated evaluation suites,
  shadow-mode release gates" (Everpure, Bengaluru), "evaluation pipelines and release gates"
  (Microsoft listing, Hyderabad) and judge models (Delivery Hero, Berlin). Some say plainly that
  "POC, tutorial, certification or hackathon-only experience is not sufficient" (NTT DATA,
  Bengaluru). Interview banks call this the main 2026 shift: "how do you know it works, and how does
  it fail?"
- **The two markets differ in emphasis.** Indian postings name frameworks and tools: LangGraph 35%,
  LangChain 23%, FastAPI 23%, Docker 25%, Google ADK 17%, Ragas or DeepEval 17%, all three clouds at
  48–54%. European postings are more often customer-facing (67%; 22 of 51 have "forward deployed" in
  the title). They mention Kubernetes in 20% and require German or Dutch in 22%. Big Tech and large-GCC
  loops in India still open with DSA screens. European loops lean on build-and-defend take-homes, practical coding and
  interrupted design rounds.
- **New in 2026:** MCP appears in 12% of postings in both markets (A2A in a few) and in interviews
  (one Indian GCC report: about 30 minutes on RAG and MCP). AI-assisted coding rounds now sit next
  to no-AI rounds (Canva, Meta; Microsoft's applied-AI intern loop). The EU AI Act and GDPR now come up inside
  European design answers. The prompt's "Why it pays" figures check out, with one wording fix (§2).

## 2. "Why it pays" claims in the prompt header

| Claim in the prompt | Source read | What the source actually says | Verdict |
|---|---|---|---|
| "GenAI developers earn a ₹11.2 LPA median at 0–2 years and ₹34.5 LPA at 6–8 years (TeamLease Digital, Sep 2026)" | Economic Times (PTI), "India's tech sector faces 53-60% talent gap in GenAI, cloud: Report", https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms, published 29 Sep 2026 (page metadata) | TeamLease Digital's *Digital Skills & Salary Primer FY27* is based on 37,000 technology and digital roles from TeamLease's 2026–27 employee data, across GCCs, tech firms and core industries. It says a "GenAI Developer (AI-Core) earns Rs 11.2 LPA at 0-2 years, rising to Rs 34.5 LPA at 6-8 years". GenAI, ML and data-science roles reach ₹31–35 LPA at 6–8 years. Projected FY28 salary growth is 16.2% for GenAI developers. The talent gap is about 53% in GenAI, only about 16% of IT professionals hold AI skills, and GenAI demand is expected to cross 10 lakh roles by 2026. | **Figures and date correct.** The article does not say "median"; drop the word or say "earns about". The report's name is the *Digital Skills & Salary Primer FY27*. |
| "India's AI/ML hiring grew 29% in 2026 (Naukri)" | NDTV Profit (the prompt's link) returned HTTP 403 to both tools. Read instead: The Hindu BusinessLine, "AI/ML hiring in India rises 29% in 2026 as specialised skills gain demand", https://www.thehindubusinessline.com/info-tech/aiml-hiring-in-india-jumps-29-in-2026-as-demand-for-specialised-skills-grows/article71821717.ece, 16 Dec 2026. Business Standard and ANI carry the same report (16 Dec 2026). | Naukri JobSpeak Year-End Review 2026: AI/ML hiring rose 29% year on year in 2026 and 81% since 2024. AI/ML roles within IT and software services grew 19% while overall IT hiring stayed flat. White-collar hiring grew 5% (index average 2,956 for January–November, against 2,802). GCC hiring grew 4%. Hyderabad was the fastest-growing metro for the second year. Freshers (0–3 years) grew 8%. | **Correct.** Note that JobSpeak tracks new job postings and recruiter searches on Naukri (NDTV Profit, search listing of 16 Dec 2026) for January–November, not completed hires. |

## 3. Method and limits

- **Official job boards first.** Public posting APIs were read on 25 Dec 2026: Greenhouse, Lever,
  Ashby and SmartRecruiters for about 130 employers, plus Amazon's job-search API. Kept: 2026 posting
  dates, engineering titles (AI Engineer, Applied AI, GenAI, LLM, ML or software engineer on AI work,
  forward-deployed engineer), and locations in Bengaluru, Hyderabad or Pune (or "India") and in the
  Netherlands, Germany and Ireland. Dropped: sales, product, consulting, support and manager titles.
- **Aggregators for Indian services firms and GCCs.** Many Indian GCCs (banks, retailers) and IT
  services firms use Workday, Oracle or SuccessFactors portals that do not serve text to a script.
  They are covered by aggregator pages that carry the posting text: Instahyre, Cutshort, Tech
  Junction and Deloitte's careers site. Some others are covered only by search-listing summaries
  (jobaaj blocked all fetches with HTTP 403); those are marked "listing only" and are not counted.
- **Counts are a frequency signal, not a survey.** A term counts if it appears anywhere in a posting,
  including nice-to-haves; boilerplate after equal-opportunity or benefits sections was cut. The
  sample over-represents companies with public APIs: AI labs, data platforms and US-headquartered
  product companies. Under-represented: Indian bank and retail GCCs, Indian unicorns (Flipkart,
  Swiggy, Razorpay, PhonePe and others whose boards could not be read) and Dutch and German
  corporates (Booking.com, Adyen, ING, Zalando, SAP), which appear here only through secondary
  interview reports.
- **Interview evidence** comes from dated 2026 question banks and reports that name their sources,
  official candidate guidance (Anthropic; OpenAI's page, partly), and individual candidate reports.
  Glassdoor and LeetCode Discuss pages could not be fetched; their search excerpts are used only as
  weak, labelled signals.

## 4. Term frequency in 2026 engineering postings

Sample: 99 postings (48 India: 28 Bengaluru, 11 Hyderabad, 2 Pune or multi-city including Pune,
7 India-remote; 51 Europe: 22 Germany, 16 Netherlands, 13 Ireland), first published 26 January to
23 December 2026. Pune is thin in the sample: its 2026 evidence is mostly aggregator listings
(MomentText, Accelirate, Persistent Systems; listing only) and the Hevo Data posting below. All are
listed in the appendix. "Forward deployed" titles: 14 of 48 in India, 22 of 51 in Europe.

| Term (matched anywhere in the posting) | India (n=48) | NL, DE, IE (n=51) |
|---|---|---|
| Agents / agentic | 43 (90%) | 41 (80%) |
| Python | 32 (67%) | 31 (61%) |
| Tool or function calling | 27 (56%) | 32 (63%) |
| Evaluation / evals | 28 (58%) | 28 (55%) |
| Customer-facing work | 10 (21%) | 34 (67%) |
| AWS (incl. Bedrock) | 26 (54%) | 16 (31%) |
| Azure | 24 (50%) | 14 (27%) |
| GCP (incl. Vertex) | 23 (48%) | 15 (29%) |
| RAG / retrieval | 21 (44%) | 16 (31%) |
| Guardrails / safety | 17 (35%) | 16 (31%) |
| Cost | 19 (40%) | 13 (25%) |
| Latency | 17 (35%) | 11 (22%) |
| Observability / tracing | 17 (35%) | 10 (20%) |
| Inference / serving | 11 (23%) | 13 (25%) |
| Multi-agent | 17 (35%) | 5 (10%) |
| LangGraph | 17 (35%) | 3 (6%) |
| Embeddings | 12 (25%) | 7 (14%) |
| Prompt engineering | 13 (27%) | 4 (8%) |
| Fine-tuning | 8 (17%) | 9 (18%) |
| Privacy / compliance | 7 (15%) | 10 (20%) |
| LangChain | 11 (23%) | 4 (8%) |
| Docker | 12 (25%) | 1 (2%) |
| Java | 9 (19%) | 4 (8%) |
| Vector database or vector search | 7 (15%) | 6 (12%) |
| FastAPI | 11 (23%) | 1 (2%) |
| MCP | 6 (12%) | 6 (12%) |
| Kubernetes | 2 (4%) | 10 (20%) |
| German or Dutch required | 0 (0%) | 11 (22%) |
| LLM judge | 7 (15%) | 3 (6%) |
| Ragas or DeepEval | 8 (17%) | 0 (0%) |
| Google ADK | 8 (17%) | 0 (0%) |
| Prompt injection / AI security | 3 (6%) | 5 (10%) |
| Human-in-the-loop | 3 (6%) | 2 (4%) |
| Spring AI or LangChain4j | 0 (0%) | 0 (0%) |

How to read it: a gap of a few points means nothing at this sample size. Large gaps (LangGraph,
FastAPI, Docker, Google ADK in India; customer-facing work, Kubernetes and language requirements in
Europe) are real differences in how postings are written. Postings rarely name low-level topics
(KV cache, HNSW, quantisation, OWASP, DPDP), and none of the 99 names Spring AI or LangChain4j.
Interview banks, not postings, are the evidence for those topics (§6).

Amazon (official job-search API, India, "generative ai", read 25 Dec 2026): 150 postings from
August to December 2026 (65 in December; 91 Bengaluru, 43 Hyderabad). Of the 50 software-engineer
postings among them, 49 mention generative AI in the description, 7 in preferred qualifications and
**none in basic qualifications**. At Big Tech, GenAI is the team's context; the hiring bar is still
the standard SDE bar.

## 5. Postings read in full (what each shows)

### India (Bengaluru, Hyderabad, Pune; product companies, GCCs, services firms)

| Employer, title (type) | City | Date | URL | What it shows |
|---|---|---|---|---|
| Everpure (Pure Storage), Staff and Senior AI Engineer, Agentic AI for Finance (product company R&D centre) | Bengaluru | 29 Oct 2026 | https://job-boards.greenhouse.io/purestorage/jobs/8330271 | Multi-agent workflows on LangGraph and Bedrock AgentCore; "secure, least-privilege" MCP servers; Snowflake retrieval; human-in-the-loop governance for SOX; automated evaluation suites and shadow-mode release gates; observability for latency, drift and cost; prompt defence and PII masking; Python, TypeScript, SQL, FastAPI, AWS, Docker, CI/CD. In-office. |
| Rubrik, Senior AI Engineer – Enterprise Agentic Systems, 7 postings (product company) | Bengaluru | 15 Oct – 25 Nov 2026 | https://www.rubrik.com/company/careers/departments/job.8273834?gh_jid=8273834 | Agent frameworks (ADK, LangGraph) in production; OpenAPI; Docker, CI/CD, unit and integration tests; React tooling; one cloud; LLM fundamentals (RAG, prompting, alignment); Pandas and SQL for analysing evaluation and safety results. |
| Zscaler, Sr. Software Development Engineer – Java/Agentic AI/Big Data (product company) | Bengaluru | 3 Nov 2026 | https://job-boards.greenhouse.io/zscaler/jobs/5267221007 | **Java and Spring Boot** (3+ years) with LLM or agent architectures, multi-agent orchestration, agent-to-agent communication, Redis, BigQuery or ADX, distributed systems. Direct evidence for a Java-to-AI path. |
| MongoDB, Staff Forward Deployed AI Engineer (product company) | Bengaluru / India remote | 26 Nov 2026 | https://www.mongodb.com/careers/job/?gh_jid=8304154 | Python and Java or C#; deep SQL and **stored procedures on Oracle, SQL Server or PostgreSQL**; enterprise architecture; works directly with enterprise clients. Matches the learner's PL/SQL background. |
| Databricks, AI Engineer, AI FDE (data platform) | Bengaluru | 11 Dec 2026 | https://databricks.com/company/careers/open-positions/job?gh_jid=8878948002 | Customer-facing ML practice that owns production rollouts. Asks for experience with "RAG, multi-agent systems, Text2SQL, fine-tuning" using Hugging Face, LangChain and DSPy, and for production deployment "including evaluation and optimizations" (the same list as the Netherlands posting). |
| GitLab, Senior and Staff Software Engineer – AI Engineering: Agent Foundations | Bengaluru | 21 Dec 2026 | https://job-boards.greenhouse.io/gitlab/jobs/8987961002 | The harness for GitLab Duo agents, in Python or Go with some Ruby, using LangGraph ("helpful but not required" in the Staff role). Test whether agents still finish multi-step tasks after a model or tool fails; decide with evaluations and production data on success rate, reliability, latency and cost; on-call for the systems you own. Every employee is expected to use AI daily. |
| Paytm, Forward Deployed Engineer, Pi Agents (Indian product company) | Bengaluru / Noida | 23 Oct 2026 | https://jobs.lever.co/paytm/7e33e30e-af1e-4f21-ae0c-b91881731bb7 | Voice and chat agents over Voice AI, WhatsApp, RCS and SMS: "prompts, flows, guardrails and evals"; from POC to production with clients, measured on business outcomes. |
| HighRadius, Forward Deployed Engineer II and Architect (Indian-founded product company) | Hyderabad | Feb – Sep 2026 | https://www.highradius.com/about/careers-list/?gh_jid=7705552003 | Here "FDE" is technical pre-sales: quota-bearing, CFO-office finance and ERP knowledge, with LLM knowledge an advantage. The title varies by employer; read the duties. |
| Hevo Data, Director of Engineering, Agentic Connectors (Indian product company; read, not counted because of the director title) | Pune | 12 Dec 2026 | https://jobs.lever.co/hevodata/ac0280cd-321a-427f-b83a-f9827d6d415d | Java, Kafka and Kubernetes stack; owns "the agent, the runtime, the evaluations, the economics". Says the role is not for people whose "LLM experience is mostly prototypes or prompt engineering". |
| OpenAI, Applied AI Engineer (AI lab, India team) | Delhi / Mumbai / Bengaluru remote | 3 Dec 2026 | https://jobs.ashbyhq.com/openai/bf036b23-cd23-46d0-a02f-4b1483f4698a | Customer-facing: use-case selection, architecture, prototyping, evaluation, production launch and scale. |
| NTT DATA, AWS AI Engineer, Req 393407 (IT services) | Bengaluru | listing 27 Nov 2026 | https://careers-inc.nttdata.com/job/Bengaluru-AWS-AI-Engineer-KA/1444850500/ | LangGraph and LangChain multi-agent systems; tool calling, state, checkpointing and HITL; **MCP and A2A**; Bedrock and AgentCore; evaluation, guardrails, observability, IAM least privilege. "Must have personally built, deployed and supported at least two production-grade multi-agent AI solutions." Preferred certifications: **AIP-C01** and MLA-C01, but "hands-on production experience takes priority". |
| Synechron, AI / Generative AI Engineer (IT services for banks) | Pune, Bengaluru, Hyderabad, Mumbai | listing 7 Nov 2026 | https://www.instahyre.com/job-450734-ai-generative-ai-engineer-python-llms-rag-at-synechron-bangalore/ | RAG pipelines; agents with LangChain, LangGraph and MCP; Azure OpenAI, Bedrock, OpenAI APIs; vector databases; measuring "quality, relevance, accuracy, latency, reliability and cost"; guardrails and governance; tests and code review. |
| Staffnix (client not named), AI Engineer (Agentic AI, LLM, Python) | Pune | 27 Nov 2026 | https://cutshort.io/job/AI-Engineer-Agentic-AI-LLM-Python-Pune-Staffnixcom-ahxBpCtX | The most detailed checklist: LangGraph state graphs with HITL; MCP servers to SQL databases and APIs with clean tool schemas; tool calling, structured outputs and streaming across Anthropic, OpenAI and Google; RAG with Docling or Unstructured, pgvector, Qdrant and others, evaluated with Ragas or DeepEval; context engineering; success-rate, failure and token-cost monitoring; asyncio. Almost a map of M2–M10. |
| Deloitte India, Assistant Manager, AIML/GenAI Integration (consulting/GCC) | Hyderabad | n.d. (open Dec 2026) | https://southasiacareers.deloitte.com/job/Hyderabad-Assistant-Manager-AIMLGenAI-Integration-Hyderabad-Engineering-as-a-Service-Operate/59781744/ | RAG with ChromaDB locally and Databricks vector stores; LangGraph agents; embedding models (GTE, BGE) and fine-tuning them; transformer understanding; Python, LangChain, Hugging Face. |
| EY, GenAI Developer (consulting) | Bengaluru / Kolkata | 24 Nov 2026 | https://techjunction.co/job/19595-genai-developer-google-cloud-gcp-vertex-ai-gemini-models-document-ai-google-adk-langgraph-langchain-ey-bengaluru-kolkata/ | A GCP stack: Google ADK, LangGraph, Vertex AI, Gemini, Document AI; "rigorous LLM evaluation, output validation, safety guardrails, model fine-tuning, and prompt optimization"; 2–6 years. |
| Seismic, Software Engineer I – AI (product company, entry level) | Hyderabad | 14 Dec 2026 | https://freshershunt.in/seismic-off-campus-drive-2027/ (secondary mirror) | 0–2 years: Python, SQL, DSA, OOP, REST APIs and "ML evaluation basics"; the team decides whether AI features are ready to ship. |
| Microsoft, Principal Software Engineer – Agentic AI, M365 Copilot Chat (Big Tech) | Hyderabad / Bengaluru | listing 21 Dec 2026 | https://www.jobaaj.com/job/microsoft-principal-software-engineer-agentic-ai-hyderabad-ts-in-bengaluru-ka-india-8-to-15-years-2371648 (listing only, HTTP 403) | Retrieval and grounding, model and tool integration, evaluation pipelines and release gates (search summary). Not counted. |
| Wipro, Generative AI Engineer; Saaki Argus (jobaaj) | Bengaluru | session-1 sources | PROMPT-SOURCES 56, 57 | Not re-readable on 25 Dec 2026 (script-only page; HTTP 403). Kept as session-1 evidence only. |

### Europe (Netherlands, Germany, Ireland)

| Employer, title | City | Date | URL | What it shows |
|---|---|---|---|---|
| OpenAI, Forward Deployed Engineer (Munich; Dublin) | Munich, Dublin | 5 Oct, 23 Nov 2026 | https://jobs.ashbyhq.com/openai/05223b5a-5ff1-4fe7-9f97-4ef7fc68b8ef | 5+ years including customer-facing work; production code front and back end (Python, JavaScript); has built LLM-powered systems and "understand[s] how model behaviour affects product experience"; communication under pressure. |
| OpenAI, Applied AI Engineer (Digital Natives; Large Enterprise) | Munich | 13 Oct, 9 Nov 2026 | https://jobs.ashbyhq.com/openai/0cbc002e-bd6e-4aa3-9dbc-ed7fe59511ea | Requires fluent **German** and English. |
| Anthropic, Forward Deployed Engineer | Munich | 17 Aug 2026 | https://job-boards.greenhouse.io/anthropic/jobs/5391016008 | Embeds with strategic customers to ship LLM applications; production LLM experience; fluent German and English. |
| Databricks, AI Forward Deployed Engineer (Netherlands; Germany) | Amsterdam, Munich | 4 Nov 2026 | https://databricks.com/company/careers/open-positions/job?gh_jid=8930378002 | "RAG, multi-agent systems, Text2SQL, fine-tuning, etc., with tools such as HuggingFace, LangChain, and DSPy"; production deployment "including evaluation and optimisations"; pandas, scikit-learn, PyTorch; one cloud. |
| Celonis, Senior Software Engineer – AI Agent Platform; FDE roles | Munich | 24 Nov; 9 Nov, 9 Dec 2026 | https://job-boards.greenhouse.io/celonis/jobs/7978346003?gh_jid=7978346003 | Platform for agents working with enterprise tools ("German is a plus"); its FDE and solution roles require **native-level German**. |
| Delivery Hero, Principal ML Engineer (Agentic AI); Senior ML Engineer (AI focused) | Berlin | 23 Jun, 12 Jun 2026 (now closed) | https://jobs.smartrecruiters.com/DeliveryHero/744000133609345 | Agents with tool calling; "judge models that validate outputs"; RAG and embedding pipelines; evaluation frameworks and guardrails for agent behaviour; observability and cost visibility; secure prompt handling, protection against injection, "strict authorization boundaries"; Python, SQL, Docker, Kubernetes, Terraform. **Frameworks (LangGraph, AutoGen, CrewAI) and Langfuse or LangSmith are only nice-to-haves.** |
| n8n, Forward Deployed Engineer – EMEA | Germany (remote EMEA) | 16 Nov 2026 | https://jobs.ashbyhq.com/n8n/c9fc97fa-a473-4133-b3cb-502785649ecd | Integrations and APIs, authentication patterns, event-driven systems; customer-facing; judging between a workaround, a reusable node and a product feature. |
| Intercom (Fin), Staff and Senior Forward Deployed Engineer; Staff AI Infrastructure Engineer | Dublin (and London) | 23 Dec, 26 Jan, 17 Apr 2026 | https://job-boards.greenhouse.io/intercom/jobs/7820671 | The AI-infrastructure role: GPU kernels, training and inference for Fin's own models, "model integrations in vLLM". The FDE roles deploy the Fin agent with customers. The postings say Fin is "now part of Salesforce". |
| MongoDB, Software Engineer 3, Search Developer and Agentic Experience | Dublin | 22 Dec 2026 | https://www.mongodb.com/careers/job/?gh_jid=8306658 | TypeScript and React, Java backend; "uses AI coding tools in their work and can explain how they check what the tools produce"; preferred: building MCP servers for agents. |
| Sierra, Software Engineer, Agent (Dutch speaking) | Amsterdam | 24 Nov 2026 | https://jobs.ashbyhq.com/Sierra/8c3f4128-2618-4b92-a148-b9669efd8a48 | Customer-facing agent engineering; **Dutch** required. |
| HighRadius, Forward Deployed Engineer; Cloudflare, Forward Deployed Engineer | Amsterdam | 8 Dec, 14 Dec 2026 | https://www.highradius.com/about/careers-list/?gh_jid=8228441003 | More FDE roles based in the Netherlands; HighRadius lists French and German as a plus. |
| Salesforce, Forward Deployed Engineer (Dutch/German speakers) | Dublin, Amsterdam | listings Sep–Nov 2026 | https://www.salesforce.com/company/careers/jobs/JR363569/forward-deployed-engineer-dutchgerman-speakers/ | Builds agentic solutions (Agentforce) inside customer environments (listing only; Workday page not read). Not counted. |
| Booking.com, Adyen, Zalando, DeepL, SAP | Amsterdam, Berlin, Cologne, Walldorf | 2024–2026 (per I1) | via AIEI (§6, I1) | Not readable from their own career sites by script; evidence comes from AIEI's posting-derived and reported questions only. |

## 6. Interview reports, question banks and official guidance

| # | Source (type) | URL | Date | What it shows |
|---|---|---|---|---|
| I1 | AI Engineering Insider, "AI Engineering Interviews in Europe: 20 Markets, 150 Questions" (secondary; questions labelled Reported, Vendor-tagged or Posting-derived) | https://aiengineeringinsider.substack.com/p/ai-engineering-interviews-in-europe | data 27 Oct – 3 Nov 2026 | The shared core across Europe: attention, LoRA and preference tuning, RAG evaluation, agents with tools, inference cost, plus the AI Act and GDPR in design answers. **NL:** Booking.com runs an online test, a live case, a prepared case or take-home and a culture round; its GenAI postings describe Evaluation-as-a-Service with LLM judges and (May 2026) MCP and A2A orchestration. Adyen gives a 30-minute design with interruptions and timed HackerRank tasks. **DE:** Zalando runs a screen and a four-part final (coding, depth, collaboration, scope); DeepL asks training maths and Python internals; SAP asks PyTorch fill-in-the-blank questions; Mistral hires FDEs in Munich. **IE:** Stripe runs an online assessment, coding, ML design, an ML bug squash and the hiring manager; Intercom asks for numbers on impact and on resolution-rate claims. It also lists ten core questions for every market (Article 50, Annex III, GPAI provider status, GDPR erasure across a RAG index, logs and a fine-tuned model, EU-only deployment, open-weight TCO, 24-language evaluation, PII redaction, structured-output methods, judge bias). Indeed AI Tracker: 15% of Irish postings mentioned AI in July 2026; Germany had 288 AI-labelled titles in Q1 2026. |
| I2 | Landed, `awesome-ai-engineer-interview` (secondary, MIT; questions labelled Reported or Representative) | https://github.com/landedjobs/awesome-ai-engineer-interview | 2026 (README listed 26 Nov 2026) | Five pillars: LLM mechanism (prefill and decode, KV cache, sampling, attention from memory), RAG as information retrieval, agents with tools and MCP, evals ("eval is the new system design"), AI system design with LLMOps. Loop map: recruiter, coding screen (Python primitives), take-home graded on its eval section, AI system design, applied coding (streaming, rate limiter), specialist round (fine-tuning, quantisation, KV cache, RLHF/DPO/GRPO), behavioural. "The single biggest 2026 shift: interviewers stopped asking 'can you call the API?' and started asking 'how do you know it works, and how does it fail?'" |
| I3 | Landed, `awesome-ai-engineer-interview/content/10-ai-assisted-coding-round.md` | https://github.com/landedjobs/awesome-ai-engineer-interview/blob/main/content/10-ai-assisted-coding-round.md | last checked 17 Nov 2026 | AI-assisted rounds: Canva (official, 2025) and Meta (second-hand, from October 2025; one AI-enabled round, one classic round). Graded on planning before prompting, reviewing and correcting AI output, testing, and explaining. Anthropic (official) and Google DeepMind (official): no AI in live interviews unless stated. CodeSignal and Codility record candidates' prompts. |
| I4 | Landed, `rag-engineer-interview-questions` (secondary) | https://github.com/landedjobs/rag-engineer-interview-questions | "What's new (2026-07)" | The seven things RAG interviewers probe: debug retrieval before generation; recall@k, precision@k and nDCG; deliberate chunking, hybrid search and reranking; offline and online evaluation; citations; sizing (RAM, latency, cost); tenant security. "Design a RAG system for a customer-support chatbot" is the baseline design prompt. Secure RAG (ACLs, PII, injection) has become a whole round. |
| I5 | Alexey Grigorev, *AI Engineering Field Guide*, "The AI Engineering Interview Process" (secondary, data-based) | https://aishippinglabs.com/blog/ai-engineering-interview-process | 16 Sep 2026 | 1,765 job descriptions; only about 80 (4.5%, 51 companies) publish their process; median 4 steps. Candidate reports: recruiter (15–30 min), coding (45–60 min, LeetCode-style, sometimes with an AI flavour), AI/ML deep dive (45–90 min: RAG, hallucinations, fine-tuning versus prompting), take-home (1–7 days, a RAG or agent system), system design (about 60 min, scaling, cost, latency), behavioural (STAR). Microsoft's applied AI/ML intern loop has one round solving problems with ChatGPT and one with no AI. Amazon's GenAI Innovation Center pairs a LeetCode problem with cosine similarity in NumPy and runs Leadership Principles throughout. "DSA hasn't gone away." |
| I6 | Grigorev, webinar "The interview process" notes (secondary) | https://github.com/alexeygrigorev/ai-engineering-field-guide/blob/main/webinars/03-the-interview-process.md | 3 Mar 2026 | Dataset of 1,600+ JDs that adds India. Theory questions rarely get their own round; they sit inside the hiring-manager or design round. Transformer internals and fine-tuning matter "only for companies that do that work". Most take-homes are RAG systems and PDF parsing. A ~30-minute project deep dive reveals seniority best. |
| I7 | Weekday, "Gen AI Interview Questions 2026: 35 LLM, RAG and Agent Questions" (Indian hiring platform; secondary) | https://www.weekday.works/post/gen-ai-interview-questions | updated Nov 2026 | Of 148 LinkedIn hiring posts (14–23 Nov 2026), 21 had AI titles and 13 of those were in India. Many are "SDE" or "backend" titles with LLM work inside, so GenAI questions now come up in ordinary software interviews. Its question set covers attention, temperature and top-p, hallucination, prompting vs RAG vs fine-tuning, JSON output, prompt injection, chunking, hybrid search, reranking, RAG debugging (retrieval first), tool calling, ReAct, agent safety, evals, LLM-as-judge, cost, latency, monitoring, PII and DPDP, a Hindi and English bank bot, and a doubled LLM bill. Coding round: call an LLM API, parse JSON, add retries, wrap it in FastAPI. A r/developersIndia thread lists the same topics. Pay (secondary): ₹8–14 LPA for freshers, ₹22–38 LPA at 2–4 years. |
| I8 | Tekkr, "Forward Deployed Engineer jobs and interviews in Europe" (secondary) | https://www.tekkr.io/blog/forward-deployed-engineer-jobs-europe | Oct 2026 | More than 30 employers have FDE roles in Europe. Munich has Anthropic and OpenAI; Berlin has n8n, Langdock, Parloa, JetBrains and Zauber; Amsterdam and Dublin have a few. Anthropic's Munich and Paris roles needed native German or French and 8+ years; Langdock wanted German at C1. Interviews come in two kinds: "build something, then defend it" (take-homes from a few hours to a week, often with an LLM allowed) or the classic coding screen (Google, Salesforce). LeetCode "moved from the main test to a filter". It quotes OpenAI's guide: intro call, skills assessment, then 4–6 hours of finals with 4–6 people over 1–2 days. |
| I9 | Anthropic, "Guidance on Candidates' AI Usage" (official) | https://www.anthropic.com/candidate-ai-guidance | n.d. | AI may be used to prepare and to polish an application you drafted yourself. Take-homes and live interviews are done without AI unless the interviewer says otherwise. |
| I10 | OpenAI, "Interview Guide" (official) | https://openai.com/interview-guide/ | n.d. | The fetched text has only the hiring values: one consistent process for all candidates, not credential-driven, looking for high potential and collaboration. The process steps are script-rendered; they are taken from I8 (secondary). |
| I11 | LeetCode Discuss, "Mastercard AI Engineer Interview Experience (SWE-1)" (first-person; **search excerpt only**, page HTTP 403) | https://leetcode.com/discuss/post/8539984/mastercard-ai-engineer-interview-experie-u5ak/ | 2026 (no date visible) | An Indian GCC loop: HackerRank online assessment (two medium DSA, 60 min); round 1 with DSA, project architecture, LangChain basics, OOP, LLD and design patterns; round 2 a GenAI deep dive, "roughly 30 minutes" on **RAG and MCP**; then HR. |
| I12 | Glassdoor India interview pages (**search excerpts only**) | https://www.glassdoor.co.in/Interview/Deloitte-Gen-AI-Engineer-Interview-Questions-EI_IE2763.0,8_KO9,24.htm | Nov 2026 listing | Deloitte Gen AI Engineer: a virtual first round, then in office; knowledge questions, real-life problem tasks, tech stack, basic DSA. A CloudJune GenAI Engineer report: one round on projects, transformers, RAG, agentic AI, PyTorch and LangChain. Weak signal; not counted. |
| I13 | Amazon jobs search API (official) | https://www.amazon.jobs/en/search.json?base_query=generative%20ai&normalized_country_code%5B%5D=IND&sort=recent | read 25 Dec 2026 | See §4: GenAI in descriptions, not in basic qualifications; the SDE bar is unchanged. |

## 7. What the evidence says

### Skills that appear most

1. **Agents and tool calling** (80–90% and 56–63% of postings), usually multi-step workflows with
   tools, state and some human approval. India adds "multi-agent" (35%) and names the framework
   (LangGraph 35%, LangChain 23%, Google ADK 17%). Europe describes behaviour and outcomes; Delivery
   Hero lists the frameworks only as nice-to-haves.
2. **Python services** (61–67%): FastAPI, async, streaming, Docker. FastAPI and Docker are named
   mainly in India.
3. **Evaluation** (55–58%): test suites, release gates, judges (15% India), Ragas or DeepEval (17%
   India); in interviews, "how do you know it works".
4. **RAG and retrieval** (31–44%): ingestion and parsing, chunking, embeddings, a vector store
   (pgvector, Chroma, Pinecone, Qdrant, Weaviate, Databricks), evaluation.
5. **Production concerns:** cost (25–40%), latency (22–35%), observability (20–35%), guardrails
   (31–35%), least privilege and security for agents (Everpure, NTT DATA, Delivery Hero).
6. **Cloud:** Indian postings list AWS (54%), Azure (50%) and GCP (48%), often together.
   Bedrock and AgentCore (AWS) and ADK and Vertex (Google) appear by name.
7. **MCP** (12% in both markets) in postings that are recent and senior; A2A and agent-to-agent
   communication appear in a few Indian ones (NTT DATA, Zscaler).
8. **Customer-facing delivery** (67% in Europe): FDE and applied-AI titles, often with a local
   language.

### Loop formats

- **Indian Big Tech and big GCCs:** online DSA test, then DSA plus low-level design and project
  rounds, a GenAI deep dive (RAG, MCP, agents), and a hiring-manager or HR round (I11, I5). Amazon
  keeps the standard SDE bar and Leadership Principles (I5, I13).
- **Indian services firms and consultancies:** a knowledge round (RAG, embeddings, chunking,
  transformers), problem tasks, basic DSA, and sometimes a short take-home such as document parsing
  with an agent framework (I12, I7).
- **Indian product companies and startups:** practical coding (call an LLM, validate JSON, retries,
  FastAPI), a RAG or agent design, and a project deep dive (I7, Staffnix and Rubrik postings).
- **Europe:** recruiter screen; a take-home or build-and-defend task (hours to a week, AI sometimes
  allowed); practical coding (HackerRank at Adyen, bug squash at Stripe); ML or AI system design,
  sometimes interrupted at 30 minutes (Adyen); a values round (I1, I8). FDE loops add a customer case
  and a language check (I8).
- **AI-tool rules vary by company and by round** (I3, I5, I9). Candidates should ask before each round.

### What changed in 2026

1. Agents replaced RAG as the lead requirement; RAG is now a component of agents.
2. Evaluation moved from "nice to have" to a gate in postings and in interviews.
3. MCP and A2A entered postings and interview deep dives.
4. Forward-deployed and applied-AI-engineer roles multiplied in both markets (14 of 48 and 22 of 51
   titles in the sample), bringing build-and-defend interviews and language requirements in
   Germany and the Netherlands.
5. AI-assisted coding rounds appeared next to no-AI rounds.
6. European design rounds now include the AI Act (Article 50 has applied since August 2026) and GDPR.
7. Employers ask for production proof over demos (NTT DATA, Hevo).
8. Indian hiring: AI/ML postings +29% on Naukri while IT hiring stayed flat; GenAI appears in
   ordinary SDE postings (Amazon, Weekday).

## 8. Implications for the course

| # | Evidence | Change or emphasis for the course |
|---|---|---|
| 1 | Evaluation in 55–58% of postings; "eval is the new system design" (I2, I4); take-homes graded on the eval section | Keep M10 central and make every project README lead with an eval table (P1–P4). In the bank, label eval questions `very common`. Add a question on shadow-mode release gates and one on agent evaluation by trajectory and task success (must-include 25). |
| 2 | Agents in 80–90% of postings, LangGraph named in 35% of Indian ones | Give agents (M7–M9) at least as much interview weight as RAG. Keep LangGraph hands-on in M9 and P3. Name Google ADK, the OpenAI Agents SDK and Bedrock AgentCore once in 9.1 as alternatives the learner will meet in postings (no lab). |
| 3 | MCP and A2A in senior postings; about 30 minutes on RAG and MCP in an Indian GCC loop (I11); "least-privilege MCP servers" (Everpure) | In M8 and P3, cover MCP authorisation (token audience, scopes) and least-privilege tool design. Label must-include 23 `common` in both markets, and keep the "401 after deployment" drill. |
| 4 | Build-and-defend take-homes (I1, I5, I8); AI-assisted and no-AI rounds (I3, I9) | M15 mock lab: a timed 2–3 hour take-home (RAG or agent with a written eval section) and a 30-minute defence with interruptions. The practical-coding mock gets two variants: no AI, and AI allowed with a visible plan, small requests, review and tests. |
| 5 | FastAPI 23% and Docker 25% in India; the Weekday and EPAM coding rounds | Add timed coding drills to the bank's coding tasks: SSE endpoint, retries and timeouts, structured output with validate-and-retry, an embedding cache with TTL. Most are already in M2, M3 and M13; make them interview tasks. |
| 6 | AWS in 54% of Indian postings; AIP-C01 named as preferred by one IT-services firm | Keep the optional AIP-C01 page. Add an "AWS equivalents" table to M13 or the certification page (Bedrock, Knowledge Bases, Guardrails, AgentCore, OpenSearch, Aurora pgvector) mapped to what the course builds. |
| 7 | Java in 19% of Indian postings (Zscaler Java plus agents; MongoDB FDE Java plus Oracle stored procedures; Hevo Java plus Kafka); Spring AI and LangChain4j in none of 99 | Keep M14 at six sessions and frame it as "LLM features in an existing Java service". Use the learner's SQL and PL/SQL background as a selling point in the M15 behavioural stories. Leave Java-question frequency at `sometimes` in India and `rare` in Europe. |
| 8 | Fine-tuning in 17–18% and inference or serving in 23–25% of postings; deep serving questions mainly in AI-platform roles | Keep M12 as specified. In the bank, "when to fine-tune" is `very common` but vLLM internals and quantisation formats are `sometimes`. |
| 9 | AI Act and GDPR in European design answers (I1); DPDP from 13 May 2027 | M11 privacy lesson and M13 deployment: one worked "EU launch" answer (Article 50 disclosure, GDPR erasure across RAG index, logs and fine-tuned model, EU-only hosting) and one "India from May 2027" answer (DPDP notice, 72-hour breach report, one-year logs). Use `facts/regulation.yaml` tokens. |
| 10 | DSA still gates Big Tech and many GCC loops (I5, I11, I13) | Say so on the Interview page and point to the separate DSA course; do not add DSA content here. |
| 11 | 22% of European postings require German or Dutch; FDE roles are customer-facing | Outside course content. Record it in the README's assumptions and career notes: target engineering (not FDE) roles first in Germany and the Netherlands, or plan language study; Ireland has no language barrier. |

## 9. Checks against A4 ("What postings and interviewers check", December 2026)

| A4 claim | Finding |
|---|---|
| Indian postings ask for Python, production RAG, LangChain/LangGraph/LlamaIndex, vector stores (FAISS, Chroma, Pinecone, pgvector), multi-agent systems, guardrails, evaluation rigour and one cloud | **Confirmed with nuances.** Agents (90%) are mentioned more often than RAG (44%). LlamaIndex is rare (1 of 48). Named vector stores appear mainly in services-firm postings. "One cloud" is often "AWS, Azure or GCP". Google ADK (17%) and Bedrock AgentCore are new names. |
| European postings ask for agents, MCP, RAG and evaluation rather than pre-training; some teams run evaluation as a shared service with LLM judges | **Confirmed.** Agents 80%, evaluation 55%, MCP 12%; pre-training appears only at labs. The shared evaluation service is Booking.com's, via I1 (secondary); Delivery Hero's "judge models that validate outputs" is first-hand. Add: Kubernetes (20%), customer-facing FDE roles (67%) and German or Dutch requirements (22%). |
| Loops probe LLM fundamentals (attention, LoRA, preference tuning), RAG debugging, agent safeguards, inference cost and latency, AI system design, practical Python and a project deep dive | **Confirmed** (I1, I2, I5, I7). Add two things: DSA still gates Big Tech and many Indian GCC loops, and fundamentals are usually folded into other rounds (I6). |
| In Europe the AI Act and GDPR come up inside design answers | **Supported by I1 only** (its core questions are posting-derived, not reported). Postings mention the AI Act in 2 of 51 and GDPR in 2 of 51. Keep the claim, but label Europe-only regulation questions `common`, not `very common`. |
| Formats vary: take-homes, cloud-deployed challenges, interrupted 30-minute designs | **Confirmed**, but the cloud-deployed challenge in I1 is ML6 in Ghent (Belgium), outside the three target countries. The interrupted 30-minute design is Adyen (Amsterdam). |

## Appendix: the 99 postings counted in §4

Read through official job-board APIs on 25 December 2026, except rows 12, 13, 39, 40 and 44
(aggregator pages carrying the employer's text). "First published" comes from the board (Greenhouse
`first_published`, Ashby `publishedAt`, Lever `createdAt`, SmartRecruiters `releasedDate`) or the
page's `datePosted`. Location is shown as posted, trimmed.

| # | Market | Employer | Title | Location (as posted) | First published | URL |
|---|---|---|---|---|---|---|
| 1 | IN | Anthropic | Applied AI Architect | Mumbai, India Bangalore, India | 2026-09-21 | https://job-boards.greenhouse.io/anthropic/jobs/5424310008 |
| 2 | IN | Celonis | Full stack AI Engineer | Bangalore, India Bangalore, India | 2026-08-18 | https://job-boards.greenhouse.io/celonis/jobs/7885808003?gh_jid=7885808003 |
| 3 | IN | Databricks | Specialist Solutions Architect - AI/ML | Bengaluru, India Bengaluru, India | 2026-06-16 | https://databricks.com/company/careers/open-positions/job?gh_jid=8585164002 |
| 4 | IN | Databricks | Specialist Solutions Architect - AI/ML | Mumbai, India Bengaluru, India | 2026-06-16 | https://databricks.com/company/careers/open-positions/job?gh_jid=8593505002 |
| 5 | IN | Databricks | Staff Forward Deployed Engineer | Remote - India Remote - India | 2026-07-08 | https://databricks.com/company/careers/open-positions/job?gh_jid=8530855002 |
| 6 | IN | Databricks | Sr Software Engineer - Agentic Applications (Full Stack) | Bengaluru, India Bengaluru, India | 2026-08-20 | https://databricks.com/company/careers/open-positions/job?gh_jid=8679982002 |
| 7 | IN | Databricks | Senior Forward Deployed Engineer (Sr FDE) | Remote - India Karnataka, India | 2026-10-19 | https://databricks.com/company/careers/open-positions/job?gh_jid=8876680002 |
| 8 | IN | Databricks | Forward Deployed Engineer (FDE) | Remote - India Karnataka, India | 2026-10-19 | https://databricks.com/company/careers/open-positions/job?gh_jid=8876613002 |
| 9 | IN | Databricks | Staff Software Engineer- Databricks AI | Bengaluru, India USCA | 2026-11-02 | https://databricks.com/company/careers/open-positions/job?gh_jid=8926498002 |
| 10 | IN | Databricks | Evergreen - AI Engineer, AI FDE | Mumbai, India Karnataka, India | 2026-12-11 | https://databricks.com/company/careers/open-positions/job?gh_jid=8878949002 |
| 11 | IN | Databricks | AI Engineer, AI FDE | Bengaluru, India Karnataka, India | 2026-12-11 | https://databricks.com/company/careers/open-positions/job?gh_jid=8878948002 |
| 12 | IN | Deloitte India | Assistant Manager, AIML/GenAI Integration | Hyderabad, India | n.d. | https://southasiacareers.deloitte.com/job/Hyderabad-Assistant-Manager-AIMLGenAI-Integration-Hyderabad-Engineering-as-a-Service-Operate/59781744/ |
| 13 | IN | EY (via Tech Junction) | GenAI Developer (GCP, Google ADK, LangGraph) | Bengaluru/Kolkata, India | 2026-11-24 | https://techjunction.co/job/19595-genai-developer-google-cloud-gcp-vertex-ai-gemini-models-document-ai-google-adk-langgraph-langchain-ey-bengaluru-kolkata/ |
| 14 | IN | Everpure (Pure Storage) | Senior AI Engineer, Agentic AI for Finance | Bangalore, India Office - India (Bangalore - 1 S | 2026-10-29 | https://job-boards.greenhouse.io/purestorage/jobs/8330273 |
| 15 | IN | Everpure (Pure Storage) | Staff AI Engineer, Agentic AI for Finance | Bangalore, India Office - India (Bangalore - 1 S | 2026-10-29 | https://job-boards.greenhouse.io/purestorage/jobs/8330271 |
| 16 | IN | Everpure (Pure Storage) | Member of Technical Staff, Flash Blade (AI Infrastructure/Systems) | Bangalore, India Office - India (Bangalore - Pre | 2026-11-30 | https://job-boards.greenhouse.io/purestorage/jobs/8418667 |
| 17 | IN | GitLab | Enterprise Applications Developer, Enterprise AI | Bangalore, India India | 2026-11-23 | https://job-boards.greenhouse.io/gitlab/jobs/8940982002 |
| 18 | IN | GitLab | Senior Software Engineer - AI Engineering: Agent Foundations | Bangalore, India India | 2026-12-21 | https://job-boards.greenhouse.io/gitlab/jobs/8987961002 |
| 19 | IN | GitLab | Staff Software Engineer, AI Engineering: Agent Foundations | Bangalore, India India | 2026-12-21 | https://job-boards.greenhouse.io/gitlab/jobs/8988161002 |
| 20 | IN | HighRadius | Forward Deployed Engineer (Expansion) | Hyderabad, Telangana, India Hyderabad | 2026-02-05 | https://www.highradius.com/about/careers-list/?gh_jid=7565703003 |
| 21 | IN | HighRadius | Forward Deployed Architect II | Hyderabad, Telangana, India Hyderabad | 2026-02-23 | https://www.highradius.com/about/careers-list/?gh_jid=7608479003 |
| 22 | IN | HighRadius | Forward Deployed Engineer (AP) | Hyderabad, Telangana, India Hyderabad | 2026-02-27 | https://www.highradius.com/about/careers-list/?gh_jid=7601743003 |
| 23 | IN | HighRadius | Forward Deployed Architect II | Hyderabad, Telangana, India Hyderabad | 2026-08-03 | https://www.highradius.com/about/careers-list/?gh_jid=7807746003 |
| 24 | IN | HighRadius | Agent Product Builder | Hyderabad, Telangana, India Hyderabad | 2026-08-18 | https://www.highradius.com/about/careers-list/?gh_jid=7734268003 |
| 25 | IN | HighRadius | Forward Deployed Engineer II | Hyderabad, Telangana, India Hyderabad | 2026-08-18 | https://www.highradius.com/about/careers-list/?gh_jid=7705552003 |
| 26 | IN | HighRadius | Agent Product Builder | Hyderabad, Telangana, India Hyderabad | 2026-08-18 | https://www.highradius.com/about/careers-list/?gh_jid=7734235003 |
| 27 | IN | HighRadius | Forward Deployed Architect II | Hyderabad, Telangana, India Hyderabad | 2026-09-01 | https://www.highradius.com/about/careers-list/?gh_jid=7807744003 |
| 28 | IN | HighRadius | Forward Deployed Architect II | Hyderabad, Telangana, India Hyderabad | 2026-09-11 | https://www.highradius.com/about/careers-list/?gh_jid=7811494003 |
| 29 | IN | MongoDB | Staff Forward Deployed AI Engineer | Bengaluru Remote India | 2026-11-26 | https://www.mongodb.com/careers/job/?gh_jid=8304154 |
| 30 | IN | OpenAI | Applied AI Engineer | Delhi, India / Mumbai, India Bangalore - Remote | 2026-12-03 | https://jobs.ashbyhq.com/openai/bf036b23-cd23-46d0-a02f-4b1483f4698a |
| 31 | IN | Paytm | Forward Deployed Engineer | Bangalore, Karnataka Bangalore, Karnataka Noida, | 2026-10-23 | https://jobs.lever.co/paytm/7e33e30e-af1e-4f21-ae0c-b91881731bb7 |
| 32 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bangalore Bangalore, India Office | 2026-10-15 | https://www.rubrik.com/company/careers/departments/job.8273834?gh_jid=8273834 |
| 33 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bangalore, India Bangalore, India Office | 2026-10-21 | https://www.rubrik.com/company/careers/departments/job.8273808?gh_jid=8273808 |
| 34 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bangalore Bangalore, India Office | 2026-10-21 | https://www.rubrik.com/company/careers/departments/job.8273717?gh_jid=8273717 |
| 35 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bangalore Bangalore, India Office | 2026-10-21 | https://www.rubrik.com/company/careers/departments/job.8273724?gh_jid=8273724 |
| 36 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bengaluru, India Bangalore, India Office | 2026-10-28 | https://www.rubrik.com/company/careers/departments/job.8318044?gh_jid=8318044 |
| 37 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bangalore, India Bangalore, India Office | 2026-11-21 | https://www.rubrik.com/company/careers/departments/job.8358790?gh_jid=8358790 |
| 38 | IN | Rubrik | Senior AI Engineer - Enterprise Agentic Systems | Bengaluru, India Bangalore, India Office | 2026-11-25 | https://www.rubrik.com/company/careers/departments/job.8318071?gh_jid=8318071 |
| 39 | IN | Staffnix (client not named) | AI Engineer (Agentic AI, LLM, Python) | Pune, India | 2026-11-27 | https://cutshort.io/job/AI-Engineer-Agentic-AI-LLM-Python-Pune-Staffnixcom-ahxBpCtX |
| 40 | IN | Synechron | AI / Generative AI Engineer | Pune/Bengaluru/Hyderabad/Mumbai, India | n.d. | https://www.instahyre.com/job-450734-ai-generative-ai-engineer-python-llms-rag-at-synechron-bangalore/ |
| 41 | IN | Twilio | Machine Learning Engineer (L3) | Remote - India Remote - India | 2026-10-08 | https://job-boards.greenhouse.io/twilio/jobs/8258587 |
| 42 | IN | Twilio | Principal, Machine Learning Engineer (L5) | Remote - India Remote - India | 2026-10-08 | https://job-boards.greenhouse.io/twilio/jobs/8258597 |
| 43 | IN | Twilio | Staff Machine Learning Engineer (L4) | Remote - India Remote - India | 2026-10-08 | https://job-boards.greenhouse.io/twilio/jobs/8258593 |
| 44 | IN | Wissen Technology (VY Systems listing) | Python GenAI | Hyderabad, India | 2026-09-30 | https://cutshort.io/job/Python-GenAI-Hyderabad-VY-SYSTEMS-PRIVATE-LIMITED-76djFeQ7 |
| 45 | IN | Zscaler | Principal Software Development Engineer - Agentic Systems | Bangalore, IND Office - Bangalore, India | 2026-09-17 | https://job-boards.greenhouse.io/zscaler/jobs/5233066007 |
| 46 | IN | Zscaler | Principal Machine Learning Engineer | Bangalore, IND Office - Bangalore, India | 2026-11-02 | https://job-boards.greenhouse.io/zscaler/jobs/5267225007 |
| 47 | IN | Zscaler | Sr. Software Development Engineer - Java/ Agentic AI/ Big Data | Bangalore, IND Office - Bagmane, India | 2026-11-03 | https://job-boards.greenhouse.io/zscaler/jobs/5267221007 |
| 48 | IN | Zscaler | Senior Principal Engineer – Agentic AI & Distributed Systems | Bangalore, IND Office - Bangalore, India | 2026-11-12 | https://job-boards.greenhouse.io/zscaler/jobs/5290020007 |
| 49 | NL | Cloudflare | Forward Deployed Engineer, Professional Services - App Services & Dev | Distributed Amsterdam, Netherlands Dubai, United | 2026-12-14 | https://boards.greenhouse.io/cloudflare/jobs/8472824?gh_jid=8472824 |
| 50 | NL | Cloudflare | Forward Deployed Engineer, Professional Services - App Services & Dev - Hebrew speaking | Distributed Amsterdam, Netherlands Dubai, United | 2026-12-14 | https://boards.greenhouse.io/cloudflare/jobs/8473256?gh_jid=8473256 |
| 51 | NL | Cloudflare | Forward Deployed Engineer, Professional Services - Zero Trust/CF1 | Distributed Amsterdam, Netherlands Dubai, United | 2026-12-14 | https://boards.greenhouse.io/cloudflare/jobs/8473213?gh_jid=8473213 |
| 52 | NL | Databricks | Forward Deployed Engineer - full Stack | Amsterdam, Netherlands Amsterdam, Netherlands | 2026-03-13 | https://databricks.com/company/careers/open-positions/job?gh_jid=8462016002 |
| 53 | NL | Databricks | Lead Solutions Architect - Generative AI (EMEA Emerging DNB) | Amsterdam, Netherlands London, United Kingdom | 2026-10-15 | https://databricks.com/company/careers/open-positions/job?gh_jid=8892965002 |
| 54 | NL | Databricks | AI Forward Deployed Engineer - Netherlands | Amsterdam, Netherlands Remote - France | 2026-11-04 | https://databricks.com/company/careers/open-positions/job?gh_jid=8930378002 |
| 55 | NL | Databricks | Sr. Specialist Solutions Engineer - AI & ML | Amsterdam, Netherlands Amsterdam, Netherlands | 2026-12-11 | https://databricks.com/company/careers/open-positions/job?gh_jid=8982504002 |
| 56 | NL | ElevenLabs | Full-Stack Engineer - Creative Agents | Remote / Europe Switzerland United Kingdom Nethe | 2026-10-07 | https://jobs.ashbyhq.com/ElevenLabs/35813150-a851-4821-b732-a037b4e6c4fe |
| 57 | NL | GitLab | Staff Solutions Architect, AI Subject Matter Expert | Remote, France; Remote, Germany; Remote, Netherl | 2026-10-16 | https://job-boards.greenhouse.io/gitlab/jobs/8860196002 |
| 58 | NL | HighRadius | Forward Deployed Architect - Amsterdam | Amsterdam, North Holland, Netherlands Amsterdam | 2026-07-08 | https://www.highradius.com/about/careers-list/?gh_jid=7799074003 |
| 59 | NL | HighRadius | Forward Deployed Engineer - Amsterdam | Amsterdam, North Holland, Netherlands Amsterdam | 2026-12-08 | https://www.highradius.com/about/careers-list/?gh_jid=8228441003 |
| 60 | NL | Reddit | Staff Machine Learning Engineer, Ads Foundational Representations | Remote - The Netherlands London | 2026-06-19 | https://job-boards.greenhouse.io/reddit/jobs/8018517 |
| 61 | NL | Sierra | Software Engineer, Agent (Dutch speaking) | Amsterdam / | 2026-11-24 | https://jobs.ashbyhq.com/Sierra/8c3f4128-2618-4b92-a148-b9669efd8a48 |
| 62 | NL | Zscaler | Principal AI Security Specialist, BeNeLux & Nordics | Remote - Netherlands Remote - Netherlands | 2026-06-29 | https://job-boards.greenhouse.io/zscaler/jobs/5174743007 |
| 63 | NL | n8n | Staff Platform Engineer, Agentic Engineering | Germany / Bosnia Romania Norway Estonia Latvia S | 2026-11-10 | https://jobs.ashbyhq.com/n8n/24ad7d68-fac9-476c-b9fa-3410d73a6d7d |
| 64 | NL | n8n | Forward Deployed Engineer - EMEA | Germany / Bosnia Norway Estonia Latvia Slovenia | 2026-11-16 | https://jobs.ashbyhq.com/n8n/c9fc97fa-a473-4133-b3cb-502785649ecd |
| 65 | DE | Anthropic | Forward Deployed Engineer | Munich, Germany Munich, Germany | 2026-08-17 | https://job-boards.greenhouse.io/anthropic/jobs/5391016008 |
| 66 | DE | Black Forest Labs | Forward Deployed Engineer, ML Infrastructure & Inference | San Francisco (United States) / Zurich Freiburg | 2026-11-19 | https://jobs.ashbyhq.com/black-forest-labs/077c8cc1-90ce-4c82-a262-f53cac85fb03 |
| 67 | DE | Celonis | Lead Deployment Architect - AI | Munich, Germany Munich, Germany | 2026-08-21 | https://job-boards.greenhouse.io/celonis/jobs/7928952003?gh_jid=7928952003 |
| 68 | DE | Celonis | Principal Enterprise Architect - AI & Cloud Integrations | Munich, Germany Munich, Germany | 2026-09-29 | https://job-boards.greenhouse.io/celonis/jobs/7800468003?gh_jid=7800468003 |
| 69 | DE | Celonis | Forward Deployed Engineer - CPG/Retail | Munich, Germany Munich, Germany | 2026-11-09 | https://job-boards.greenhouse.io/celonis/jobs/8198943003?gh_jid=8198943003 |
| 70 | DE | Celonis | Senior Applied AI Solution Engineer | Munich, Germany Munich, Germany | 2026-11-16 | https://job-boards.greenhouse.io/celonis/jobs/8204700003?gh_jid=8204700003 |
| 71 | DE | Celonis | Principal Enterprise Architect - AI & Cloud Integrations | Madrid, Spain Munich, Germany | 2026-11-20 | https://job-boards.greenhouse.io/celonis/jobs/8210402003?gh_jid=8210402003 |
| 72 | DE | Celonis | Senior Software Engineer - AI Agent Platform | Munich, Germany Munich, Germany | 2026-11-24 | https://job-boards.greenhouse.io/celonis/jobs/7978346003?gh_jid=7978346003 |
| 73 | DE | Celonis | Forward Deployed Engineer - Life Sciences & Chemicals | Munich, Germany Munich, Germany | 2026-12-09 | https://job-boards.greenhouse.io/celonis/jobs/8229623003?gh_jid=8229623003 |
| 74 | DE | Cloudflare | Senior Customer Engineer, Start Up AI | Distributed Munich, Germany Remote Germany | 2026-09-16 | https://boards.greenhouse.io/cloudflare/jobs/8185549?gh_jid=8185549 |
| 75 | DE | Cohere | Forward Deployed Engineer, Agentic Platform (Europe) | Europe / London Paris Berlin United Kingdom Prag | 2026-05-12 | https://jobs.ashbyhq.com/cohere/2d256112-b336-4539-8133-a0bf7f6698f0 |
| 76 | DE | Databricks | Staff Forward Deployed Engineer | Berlin, Germany; Munich, Germany Berlin, Germany | 2026-09-04 | https://databricks.com/company/careers/open-positions/job?gh_jid=8653264002 |
| 77 | DE | Databricks | Sr. Forward Deployed Engineer - FDE (Fullstack) | Belgrade, Serbia; Munich, Germany; Zürich, Switz | 2026-09-16 | https://databricks.com/company/careers/open-positions/job?gh_jid=8782216002 |
| 78 | DE | Databricks | Lead Solutions Architect - Generative AI (EMEA Emerging DNB) | Remote - Germany London, United Kingdom | 2026-10-15 | https://databricks.com/company/careers/open-positions/job?gh_jid=8892971002 |
| 79 | DE | Databricks | AI Forward Deployed Engineer - Germany | Munich, Germany Remote - France | 2026-11-04 | https://databricks.com/company/careers/open-positions/job?gh_jid=8930374002 |
| 80 | DE | Delivery Hero | Senior Machine Learning Engineer (AI focused) - (Logistics, Data & ML) | Berlin, Germany | 2026-06-12 | https://jobs.smartrecruiters.com/DeliveryHero/744000131863989 |
| 81 | DE | Delivery Hero | Principal ML Engineer (Agentic AI)-Vendor Data Team | Berlin, Germany | 2026-06-23 | https://jobs.smartrecruiters.com/DeliveryHero/744000133609345 |
| 82 | DE | Helsing | Staff AI Research Engineer - ML Engineering | Berlin; London; Munich Berlin London Munich | 2026-02-10 | https://helsing.ai/jobs/4778869101?gh_jid=4778869101 |
| 83 | DE | Helsing | Staff AI Research Engineer - 3D Computer Vision | Munich - Berlin - London - Paris Berlin London M | 2026-11-06 | https://helsing.ai/jobs/5028718101?gh_jid=5028718101 |
| 84 | DE | OpenAI | Forward Deployed Engineer - Munich | Munich, Germany / | 2026-10-05 | https://jobs.ashbyhq.com/openai/05223b5a-5ff1-4fe7-9f97-4ef7fc68b8ef |
| 85 | DE | OpenAI | Applied AI Engineer, Digital Natives | Munich, Germany / | 2026-10-13 | https://jobs.ashbyhq.com/openai/d039c0ef-ab36-4d40-bc5e-5c70295b2eb7 |
| 86 | DE | OpenAI | Applied AI Engineer, Large Enterprise | Munich, Germany / | 2026-11-09 | https://jobs.ashbyhq.com/openai/0cbc002e-bd6e-4aa3-9dbc-ed7fe59511ea |
| 87 | IE | ElevenLabs | Application Security Engineer - Agents platform | United Kingdom / Dublin London | 2026-11-13 | https://jobs.ashbyhq.com/ElevenLabs/709b53e4-9db5-47ae-9c4b-a6fb9f33044c |
| 88 | IE | Intercom (Fin) | Senior Forward Deployed Engineer | Dublin, Ireland; London, England Dublin, Ireland | 2026-01-26 | https://job-boards.greenhouse.io/intercom/jobs/7556413 |
| 89 | IE | Intercom (Fin) | Staff AI Infrastructure Engineer | Dublin, Ireland Dublin, Ireland London, England | 2026-04-17 | https://job-boards.greenhouse.io/intercom/jobs/7820671 |
| 90 | IE | Intercom (Fin) | Staff AI Infrastructure Engineer | London, England Dublin, Ireland London, England | 2026-04-17 | https://job-boards.greenhouse.io/intercom/jobs/7824137 |
| 91 | IE | Intercom (Fin) | Staff Forward Deployed Engineer | London, England Dublin, Ireland London, England | 2026-12-23 | https://job-boards.greenhouse.io/intercom/jobs/8511122 |
| 92 | IE | MongoDB | Senior Site Reliability Engineer, Agent Engine | Dublin Dublin | 2026-11-13 | https://www.mongodb.com/careers/job/?gh_jid=8366599 |
| 93 | IE | MongoDB | Software Engineer 3, Search Developer and Agentic Experience | Dublin, Ireland Dublin | 2026-12-22 | https://www.mongodb.com/careers/job/?gh_jid=8306658 |
| 94 | IE | Notion | Forward Deployed Architect | Dublin, Ireland / | 2026-08-14 | https://jobs.ashbyhq.com/notion/77861b77-9493-4869-bbaf-eaa11477a251 |
| 95 | IE | Notion | Forward Deployed Architect | Dublin, Ireland / | 2026-11-12 | https://jobs.ashbyhq.com/notion/31c2d810-ddb3-40f6-b883-c1c7f999ac69 |
| 96 | IE | OpenAI | Forward Deployed Engineer - Dublin | Dublin, Ireland / | 2026-11-23 | https://jobs.ashbyhq.com/openai/b40efa93-da3c-4593-bc98-03d203cd0488 |
| 97 | IE | Perplexity | Member of Technical Staff (Machine Learning Engineer, Ranking Quality - Search) | Belgrade / London Dublin | 2026-08-12 | https://jobs.ashbyhq.com/Perplexity/19d8bcfd-e493-4b3a-b8fd-11a2a6502da2 |
| 98 | IE | Perplexity | Member of Technical Staff (Machine Learning Engineer, Search Agent RL) | Belgrade / London Dublin | 2026-10-06 | https://jobs.ashbyhq.com/Perplexity/9cec9b33-06f2-4ba1-8c9e-20a598361ca2 |
| 99 | IE | Perplexity | Member of Technical Staff (AI Researcher) | San Francisco / Palo Alto London New York City D | 2026-11-25 | https://jobs.ashbyhq.com/Perplexity/8fe61c73-0daf-4432-a47d-44714c1ef764 |


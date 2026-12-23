# Sources: 05 · Generative AI and LLM Engineering: Apps, RAG and Agents

Sources consulted while writing [`prompts/05-generative-ai-llm-engineering.md`](../../prompts/05-generative-ai-llm-engineering.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted 23 December 2026. "Date" is the date shown on the page or in the search listing; "n.d." means none was shown. Secondary sources are marked; their facts are in A12 for checking against the official page.

## Models and provider APIs

1. OpenAI Help Center, "Model Release Notes". https://help.openai.com/en/articles/9624314-model-release-notes. Entries to 11 Dec 2026. GPT-6.3 Astra (11 Dec), GPT-6.2 Astra and Sol (17 Nov), GPT-6.1 Terra with USD 1 / 0.05 cached / 5 pricing (26 Oct); informed the model-matrix approach and A12 item 1.
2. OpenAI API docs, "Deprecations". https://developers.openai.com/api/docs/deprecations. Read 23 Dec 2026. `gpt-4o`, `gpt-4o-mini`, `gpt-4.1` shut down 14 Jan 2027; notice periods; informed A12 item 1 and A13.
3. OpenAI API docs, "Assistants migration guide". https://developers.openai.com/api/docs/assistants/migration. n.d. Assistants API sunset 26 Aug 2026; Responses and Conversations APIs replace it; informed lesson 2.3.
4. OpenAI API docs, "Supervised fine-tuning" and the fine-tuning job reference. https://developers.openai.com/api/docs/guides/supervised-fine-tuning. n.d. Self-serve fine-tuning API and dashboard shut down 15 Dec 2026; informed 12.1 and A12 item 2.
5. OpenAI, "Introducing AgentKit, new Evals, and RFT for agents" (update dated 3 Jun 2026). https://openai.com/index/introducing-agentkit. Agent Builder and Evals unavailable from 30 Nov 2026; informed 10.5.
6. OpenAI API docs, "Migrate from OpenAI Evals". https://developers.openai.com/api/docs/guides/evals. n.d. Evals API shut down 30 Nov 2026, Promptfoo suggested; informed 10.5.
7. OpenAI Developer Community, "Nov 30 shutdown checklist: Agent Builder, Evals, prompt objects". https://community.openai.com/t/nov-30-shutdown-checklist-agent-builder-evals-prompt-objects-evals-go-read-only-oct-31/1411075. Oct 2026. Prompt objects shut down with Evals; informed A12 item 2.
8. Anthropic, "Introducing Claude Opus 5.6 and Claude Sonnet 5.6". https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6. 21 Dec 2026. Current Claude models, effort settings, unchanged prices; informed A12 item 1.
9. AI Catchup, "Claude Opus 5.6: Benchmarks, Pricing" (secondary). https://aicatchup.com/news/claude-opus-5-6. 21 Dec 2026. USD 4/20 (Opus) and 2/10 (Sonnet) per million tokens; informed A12 item 1.
10. Claude Platform docs, "Structured outputs". https://platform.claude.com/docs/en/build-with-claude/structured-outputs. Dec 2026. JSON outputs via `output_config.format` and strict tool use; informed 3.3 and A12 item 3.
11. Claude Platform docs, "Prompt caching". https://platform.claude.com/docs/fr/build-with-claude/prompt-caching. Sep 2026. `cache_control`, automatic caching, 5-minute and 1-hour lifetimes; informed 2.5.
12. Claude Platform docs, "Batch processing". https://platform.claude.com/en/docs/build-with-claude/batch-processing. n.d. Batches cost 50% less and finish within 24 hours (most within 1 hour); informed 2.5.
13. Google, Gemini API release notes. https://ai.google.dev/gemini-api/docs/changelog. n.d. `gemini-4-argon` routes to `gemini-4-carbon` from 15 Dec 2026; informed A12 item 1.
14. Google blog, "Introducing Gemini Helium". https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/. 18 Dec 2026. New fast model; informed A12 item 1.
15. Gemini API docs, "Migrate to the Interactions API" and Google Cloud "Interactions API developer guide". https://ai.google.dev/gemini-api/docs/migrate-to-interactions and https://docs.cloud.google.com/gemini/platform/models/capabilities/interactions/developer-guide. Jul and Dec 2026. Stateful Interactions API recommended for new work, `generateContent` still supported; informed 2.3.
16. AI Free API, "Gemini API Free Tier in 2026" (secondary). https://www.aifreeapi.com/en/posts/google-gemini-api-free-tier. Oct 2026. Developer-observed free limits (5 RPM and 20 RPD on Flash, 15 RPM and 500 RPD on Flash-Lite); informed A12 item 4.
17. freellm.today, "12 Free Tiers Compared, Checked 14 Dec 2026" and flatkey.ai free-API comparison (secondary). https://freellm.today/ and https://flatkey.ai/pt/blog/free-llm-apis-2026. Dec 2026. Groq about 1,000 RPD; OpenRouter free models 50 requests a day (1,000 after buying USD 10 of credit); informed A3 and A7.
18. GitHub Changelog, "GitHub Models is now retired". https://blog.github.com/changelog/2026-07-30-github-models-is-now-retired/. 30 Jul 2026. Not recommended as a free tier; informed A7 and A13.

## Local models and serving

19. dev.to, "Ollama v0.40.25: What Changed" (secondary). https://dev.to/karleeov/ollama-v04025-what-changed-and-how-to-update-a-local-install-384h. 21 Dec 2026. Ollama 0.40.25 released 19 Dec 2026; informed A7 and A12 item 5.
20. Notebookcheck, "Qwen4, Gemma 4, gpt-oss: Which free AI fits your laptop" (secondary). https://www.notebookcheck.net/Qwen4-Gemma-4-gpt-oss-Which-free-AI-fits-your-laptop.1469974.0.html. Dec 2026. Memory needs of current open-weight models; informed 2.6 and A7.
21. omidsaffari.com, "Best Local LLMs 2026" (secondary). https://omidsaffari.com/blog/best-local-llms-2026. Dec 2026. Gemma 4 12B on 16 GB, gpt-oss-20b on larger GPUs; informed A7 sizing.
22. dev.to, "vLLM 0.35.0 upgrade checklist" (secondary). https://dev.to/metaqsolapp/vllm-0350-upgrade-checklist-python-314-images-cuda-1321-and-the-root-path-auth-bypass-fix-32g1. Dec 2026. Python 3.14 images, CUDA 13.2.1, `--root-path` auth-bypass fix; informed A12 item 11.
23. Hugging Face, TRL documentation. https://huggingface.co/docs/trl/index. Nov 2026. SFT, GRPO, DPO and reward modelling; informed 12.3.
24. Hugging Face blog, "Transformers v5". https://huggingface.co/blog/transformers-v5. Dec 2025. v5 redesign including tokenisers; informed A7.
25. Hugging Face community blog, "transformers 5 silently changes prompt-injection detectors" (secondary). https://huggingface.co/blog/korben99/same-weights-different-guard-transformers-5-silent. Nov 2026. Reported normaliser regression weakening guard classifiers; informed A12 item 11 and the "pin and regression-test guards" point in 11.6.
26. AIMultiple, "Free cloud GPU" and Kaggle docs "Efficient GPU usage". https://aimultiple.com/free-cloud-gpu and https://www.kaggle.com/docs/efficient-gpu-usage. Oct 2026. P100 retired 15 Sep 2026, T4 x2, about 30 hours a week, 12-hour sessions; informed A7 and A12 item 11.
27. Kaggle product feedback, "Tutorial wave is converting Kaggle Notebooks into free public LLM servers". https://www.kaggle.com/discussions/product-feedback/743898. Sep 2026. Why labs forbid public tunnels from notebooks; informed A7 guardrails.
28. dev.to, "RunPod vs Colab in December 2026" (secondary). https://dev.to/wayne_lay_957709c8ebac47a/runpod-vs-colab-in-december-2026-027-an-hour-vs-free-and-queued-4948. Dec 2026. Colab free sessions up to 12 hours, no published quota; informed A7.

## Retrieval, agents and MCP

29. pgvector CHANGELOG. https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md. 1.0.0 dated 8 Dec 2026. Iterative HNSW scans on by default, IVFFlat probes at sqrt(lists), Postgres 13 and 14 dropped; informed 4.4 and A12 item 12.
30. Model Context Protocol, "Versioning" and the 2026-07-28 specification. https://modelcontextprotocol.io/specification/versioning. Nov 2026. 2026-07-28 is the current revision; informed 8.1.
31. MCP repository blog post on the 2026-07-28 spec. https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/blog/content/posts/2026-07-28-spec-ga/index.md. Jul 2026. Stateless core, multi round-trip requests, header-based routing, authorisation hardening, extensions; informed 8.1.
32. MCP blog, "MCP roadmap". https://blog.modelcontextprotocol.io/posts/mcp-roadmap/. Aug 2026. Tasks moved to an extension; multi round-trip requests replace server-initiated requests; informed 8.1 and 8.3.
33. Microsoft, "OWASP MCP Top 10 Security Guidance for Azure: What's new". https://microsoft.github.io/mcp-azure-security-guide/whats-new/. 26 Nov 2026. No newer MCP revision; March and September cadence (SEP-3398); informed A12 item 6 and 8.4.
34. Linux Foundation press releases on the Agentic AI Foundation (formation; four new projects, 22 Oct 2026). https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation and https://www.linuxfoundation.org/press/agentic-ai-foundation-announces-four-new-projects-agent-skills-open-responses-openenv-and-opensandbox. Governance of MCP; Agent Skills and Open Responses; informed 8.1 and 8.4.
35. Forbes, "Agent2Agent Joins The Agentic AI Foundation Alongside MCP". https://www.forbes.com/sites/janakirammsv/2026/08/19/agent2agent-joins-the-agentic-ai-foundation-alongside-mcp/. 19 Aug 2026. A2A v1.0 (Mar 2026) and its move to the AAIF; informed 8.4 and 9.4.
36. MarkTechPost, "Best AI Agent Frameworks in 2026". https://www.marktechpost.com/2026/12/20/best-ai-agent-frameworks/. 20 Dec 2026. LangGraph 1.3.5, OpenAI Agents SDK 0.28.0; informed 9.1 and A12 item 7.
37. Crio, "Agentic AI Frameworks Compared". https://www.crio.do/blog/agentic-ai-frameworks-compared/. Nov 2026. Main Python and Java framework options; informed 9.1 and 14.3.
38. dev.to, "LangGraph vs CrewAI vs OpenAI Agents SDK" (secondary). https://dev.to/jamilxt/langgraph-vs-crewai-vs-openai-agents-sdk-picking-your-agent-framework-in-2026-2heo. Nov 2026. LangGraph 1.0 GA 22 Oct 2025 with no breaking changes until 2.0; informed the framework choice.
39. Pydantic AI releases and changelog. https://github.com/pydantic/pydantic-ai/releases. v2.82.0 on 16 Dec 2026. V2 since June 2026; GitHub Models provider deprecated; informed 9.1 and A12 item 7.

## Evaluation, security and observability

40. dev.to, "Promptfoo alternatives (2026)" (secondary). https://dev.to/shubhampalriwala/promptfoo-alternatives-2026-eval-and-red-teaming-tools-now-that-promptfoo-is-part-of-openai-437g. Dec 2026. OpenAI acquisition announced 9 Mar 2026; stays open source; informed 10.5.
41. dev.to, "Best LLM evaluation frameworks (2026)" (secondary). https://dev.to/shubhampalriwala/best-llm-evaluation-frameworks-2026-deepeval-vs-ragas-vs-trulens-vs-promptfoo-vs-inspect-3hfk. Dec 2026. Roles of DeepEval, Ragas, TruLens, promptfoo and Inspect AI; informed 10.5.
42. Langfuse, "January Update" (joining ClickHouse), "Langfuse v4" changelog and "Versions & Compatibility". https://langfuse.com/blog/2026-01-31-langfuse-january-update, https://langfuse.com/changelog/2026-08-17-langfuse-v4, https://langfuse.com/docs/compatibility. Jan, Aug and Nov 2026. v4 GA, Cloud v4-only since 16 Nov 2026; informed 13.2 and A12 item 10. The v3 security-patch end date (31 Jan 2027) comes from a secondary lab guide, https://github.com/litkhai/langfuse-hols (n.d.).
43. CSA research note on the OWASP GenAI Top 10 2026. https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/09/CSA_research_note_owasp_genai_top10_2026_agent_control_standard_20260904-csa-styled.pdf. 4 Sep 2026. 2026 edition published 3 Aug 2026; Hidden Context Exposure replaces System Prompt Leakage; informed 11.1 and A12 item 8.
44. HackerDNA, "OWASP LLM Top 10 (2026): What Changed" and helix.ml list (secondary). https://hackerdna.com/blog/owasp-llm-top-10 and https://helix.ml/cyber-security/owasp-top-10-for-llm-applications. Aug–Nov 2026. Order of the 2026 list; informed A12 item 8.
45. Superwise, "OWASP Top 10 for LLM Applications: 2026 and 2025" (secondary). https://superwise.ai/learn/owasp-top-10-for-llm-applications/. 8 Oct 2026. Both numberings still circulate; informed A12 item 8.
46. dev.to (Agnost), "OpenTelemetry GenAI semantic conventions: status in 2026" (secondary). https://dev.to/shubhampalriwala/opentelemetry-genai-semantic-conventions-what-they-cover-their-status-in-2026-and-which-tools-4nhk. 3 Dec 2026, updated 19 Dec. Development status, move to `semantic-conventions-genai`, v0.1.0 on 21 Nov 2026, key attributes, no cost attribute; informed 13.1 and A12 item 9.
47. GitHub Agentic Workflows blog, "OpenTelemetry GenAI changes". https://github.github.com/gh-aw/blog/2026-12-18-opentelemetry-genai-semantic-conventions/. 18 Dec 2026. Breaking changes in span shape for tools that adopt the current conventions; informed A12 item 9.

## Java, deployment and regulation

48. Spring blog, "Spring AI 2.1.1 and 2.0.4 Available Now", plus the 2.1.0-M1 and RC1 posts. https://spring.io/blog/2026/12/18/spring-ai-2-1-1-and-2-0-4-available-now/, https://spring.io/blog/2026/09/25/spring-ai-2-1-0-M1-available-now, https://spring.io/blog/2026/10/23/spring-ai-2-1-0-RC1-available-now. Sep–Dec 2026. Boot 4.2 baseline, Responses API support, session memory, tool-call confirmation; informed M14.
49. LangChain4j, "LangChain4j 1.25: highlights". https://docs.langchain4j.dev/blog/langchain4j-1-25/. Dec 2026. Tool approval, tool guardrails, A2A client configuration; informed 14.3 and A12 item 13.
50. Python, "Python 3.15.0 (final) is here!". https://blog.python.org/2026/10/python-3150-final-is-here/. 9 Oct 2026. Informed A7 and A12 item 14.
51. Hugging Face docs, "Spaces Overview". https://huggingface.co/docs/hub/en/spaces-overview. n.d. Docker and Gradio Spaces need a paid plan; informed the choice of Cloud Run in 13.5 and A12 item 4.
52. Hugging Face Space README citing Cloud Run's free allowance (secondary). https://huggingface.co/spaces/carlratberg/car/blob/main/README.md. Mid-2026. 2 million requests, 360,000 vCPU-seconds and 180,000 GiB-seconds a month; informed 13.5 and A12 item 4.
53. Baker Botts, "EU AI Act Article 50 Transparency Obligations Go Live", and Pillsbury, "Transparency and Enforcement Rules Take Effect as High-Risk Regime Is Deferred". https://www.bakerbotts.com/thought-leadership/publications/2026/september/eu-ai-act-article-50-transparency-obligations-go-live and https://consumer-protection-dispatch.pillsburylaw.com/eu-ai-act-transparency-enforcement-rules-high-risk-regime-deferred/. Sep and 3 Aug 2026. Digital Omnibus (Regulation (EU) 2026/1744), Article 50 from 2 Aug 2026, Annex III from 2 Dec 2027; informed 11.6 and A12 item 15.
54. European Commission, "Guidelines on transparency obligations". https://digital-strategy.ec.europa.eu/en/policies/guidelines-ai-transparency-obligations. Nov 2026. Article 50 scope; informed 11.6 and 13.3.
55. AWS, "AWS Certified Generative AI Developer – Professional" page and exam guide (AIP-C01). https://aws.amazon.com/certification/certified-generative-ai-developer-professional/ and https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01.html. Dec 2026. Exam scope; domain weights confirmed only in secondary sources (CertEmpire, CloudThat, Nov–Dec 2026); informed A10 and A12 item 15.

## Jobs and interviews

56. Wipro Careers, "Generative AI Engineer". https://careers.wipro.com/job/Generative-AI-Engineer/187523-en_US/. Sep 2026. Production RAG and multi-agent systems with LangChain, LangGraph or LlamaIndex; informed A4.
57. jobaaj, Generative AI Engineer, Bengaluru (Saaki Argus and Averil Consulting). https://www.jobaaj.com/job/saaki-argus-and-averil-consulting-generative-ai-engineer-bengaluru-bangalore-karnataka-3-to-8-years-2371786. 21 Dec 2026. LangChain, LangGraph, Pinecone, FAISS, ChromaDB; informed A4.
58. Tech Junction, EY GenAI Developer (Google ADK, LangGraph, Vertex AI). https://techjunction.co/job/19595-genai-developer-google-cloud-gcp-vertex-ai-gemini-models-document-ai-google-adk-langgraph-langchain-ey-bengaluru-kolkata/. Nov 2026. GCP-shop stack, guardrails and evaluation rigour; informed A4.
59. AI Engineering Insider, "AI Engineering Interviews in Europe: 20 Markets, 150 Questions". https://aiengineeringinsider.substack.com/p/ai-engineering-interviews-in-europe. Nov 2026. European loop formats, applied-LLM focus, EU AI Act in design answers; informed A4 and A10.
60. landedjobs, "rag-engineer-interview-questions" (GitHub). https://github.com/landedjobs/rag-engineer-interview-questions. Oct 2026. What RAG interviewers probe (retrieval debugging, recall@k, nDCG, sizing, tenant security); informed A10.
61. Pack research note, "Skills research: 15 high-paying tech skills" (Appendix sections 4.2 and 6). [research/skills-research.md](../skills-research.md). 23 Dec 2026. Demand and pay evidence and the course's place in Track B; informed A3 and A4.

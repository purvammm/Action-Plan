# R2 research notes: tool versions and defaults

Research agent R2, session 2. All sources were read on **25 December 2026**. Facts are in
`src/content/facts/versions.yaml` (67 facts: the 45 central keys plus 22 extra keys for A12
items 5–7 and 9–14), each with `checked: 2026-12-25`. Corrections to the local model entries
are in `src/content/matrix-local.yaml`.

Method: registries and official pages read with web_fetch (PyPI JSON, npm registry, Maven
Central metadata, GitHub releases and security advisories through the GitHub REST API, project
docs). A few narrow GitHub reads (issue state, a commit's changed files, a file's contents, tag
comparisons) used the read-only `gh api` client against the same official API, because the
JSON pages were too large to read whole. Release dates are the PyPI first-upload date or the
GitHub `published_at` date (UTC).

## Differences from the course prompt (A7, A12) and earlier notes

| Topic | Course prompt or earlier note | Official source on 25 Dec 2026 | Fact key |
|---|---|---|---|
| LangGraph | 1.3.5 | 1.3.6 (22 Dec 2026) | `ver.langgraph` |
| Ollama | 0.40.25 on 19 Dec 2026 (date confirmed) | 0.40.26 (24 Dec 2026) is now latest | `ver.ollama` |
| OpenAI Agents SDK | 0.28.0 (PROMPT-SOURCES 36) | 0.30.0 (24 Dec 2026) | `ver.openai_agents` |
| Pydantic AI | 2.82.0 on 16 Dec (PROMPT-SOURCES 39) | 2.84.0 (23 Dec 2026) | `ver.pydantic_ai` |
| uv | 0.13.13 (AUTHORING §1) | 0.14.0 (17 Dec 2026), with changes marked breaking | `ver.uv` |
| Python 3.13 | "3.13 or 3.14" | 3.13 is now security-only; 3.13.16 (1 Oct 2026) was its last binary bugfix release. 3.14.11 is the latest 3.14 | `ver.python` |
| Python 3.15 | "check wheels" | torch 2.16 has 3.15 wheels; vLLM 0.35 and Unsloth stop below 3.15; CrewAI stops below 3.14 | `python.wheels`, `ver.crewai` |
| Node.js LTS | unnumbered | Node 26 is Active LTS (since 28 Oct 2026); the sandbox's Node 24 is in maintenance | `ver.node_lts` |
| Gemma 4 licence | matrix-local: "Gemma licence terms" | Apache 2.0 on the Hugging Face model tags (Gemma 3 used the Gemma terms) | matrix-local `local.medium` |
| transformers regression | "is it fixed?"; secondary post: unfixed in 5.24.1 | Partly: the DeBERTa v2/v3 fix shipped in 5.25.0 (1 Dec 2026); the wider normaliser loss (#50674, #49578) is still open | `transformers.guard_regression` |
| vLLM 0.35.x | "0.35.x with the root-path fix" | Only 0.35.0 exists (8 Dec 2026); fix confirmed in its notes; it pins torch 2.14.0 and transformers <5.26 | `ver.vllm`, `vllm.rootpath_fix`, `vllm.pins` |
| pgvector defaults | "iterative HNSW scans on" | Confirmed; the default mode is `strict_order` (from `src/hnsw.c` at v1.0.0) | `pgvector.defaults` |
| PostgreSQL | not stated | 19.0 shipped on 19 Nov 2026; 14 reached end of life on 12 Nov 2026 | `ver.postgres` |
| MCP next revision | "March and September" | Confirmed; next release targeted for 30 Mar 2027, replacing a December 2026 target | `ver.mcp.spec` |
| Langfuse v3 end of patches | 31 Jan 2027 from a secondary lab guide | Now confirmed on the official compatibility page | `langfuse.v3_eol` |
| Spring AI 2.1.1 | 18 Dec 2026 | Blog dated 18 Dec; GitHub release stamped 17 Dec 22:08 UTC; built on Boot 4.2.1 | `ver.spring_ai` |
| MCP Python SDK | "official MCP Python SDK" | It is on the v2 line (2.4.1); servers use `MCPServer` from `mcp.server` | `ver.mcp.python`, `mcp.python.api` |

Confirmed unchanged: Python 3.15.0 on 9 Oct 2026; pgvector 1.0.0 on 8 Dec 2026 with probes at
`sqrt(lists)`; OTel `semantic-conventions-genai` v0.1.0 on 21 Nov 2026 and Development
status; MCP 2026-07-28 current; A2A 1.0 (March 2026); promptfoo acquisition announced on
9 Mar 2026, still MIT; Spring Boot 4.2 baseline; LangChain4j 1.25 with experimental tool
approval; JDK 25 LTS; vLLM `--root-path` fix; T4 support in vLLM.

## Sources

Date on page is the date the page shows (release date for registry entries); "n.d." means
none was shown. All read on 25 Dec 2026.

### Python and packaging

1. Python Developer's Guide, "Status of Python versions". https://devguide.python.org/versions/. n.d. 3.13 security, 3.14 and 3.15 bugfix, 3.16 in development (PEP 826). Changed `ver.python` (3.13 security-only).
2. PEP 790 (3.15 schedule). https://peps.python.org/pep-0790/. 3.15.0 final 9 Oct 2026; 3.15.3 on 8 Dec 2026. Confirmed the prompt; `ver.python.next`.
3. PEP 745 (3.14 schedule). https://peps.python.org/pep-0745/. 3.14.11 on 8 Dec 2026. `ver.python`.
4. PEP 719 (3.13 schedule). https://peps.python.org/pep-0719/. 3.13.16 on 1 Oct 2026 was the final regular bugfix release with binary installers. `ver.python`.
5. PyPI JSON, uv. https://pypi.org/pypi/uv/json. 0.14.0, 17 Dec 2026. Breaking-change list from https://github.com/astral-sh/uv/releases/tag/0.14.0. `ver.uv`.
6. PyPI JSON, torch. https://pypi.org/pypi/torch/json. 2.16.0, 17 Dec 2026; wheels cp311–cp315 plus cp314t and cp315t. `ver.torch`, `python.wheels`.

### Local models and serving

7. Ollama GitHub releases. https://api.github.com/repos/ollama/ollama/releases. v0.40.26 on 24 Dec 2026; v0.40.25 on 19 Dec 2026 (llama.cpp b13494). `ver.ollama`.
8. Ollama library tags: qwen3.5, gemma4, embeddinggemma, gpt-oss. https://ollama.com/library/qwen3.5/tags (and /gemma4/tags, /embeddinggemma/tags, /gpt-oss/tags). Page shows "Updated 2 months ago" (qwen3.5, gemma4, gpt-oss) and "1 year ago" (embeddinggemma). Sizes: qwen3.5:4b 3.3–4.0 GB, 0.8b 1.2–1.3 GB, gemma4:12b 7.7–8.0 GB (256K context), embeddinggemma:300m 622 MB (2K), gpt-oss:20b 14 GB (128K). `ollama.models.8gb`, `ollama.models.16gb`; confirmed matrix-local sizes.
9. Hugging Face model API (licence tags). https://huggingface.co/api/models?author=google&search=gemma-4 and the same query for Qwen3.5-4B, Qwen3.5-0.8B, embeddinggemma, gpt-oss-20b, bge-reranker-v2-m3, deberta-v3-base-prompt-injection-v2. Gemma 4 apache-2.0 (google/gemma-4-12B-it created 23 May 2026); Qwen3.5 apache-2.0; embeddinggemma-300m gemma; gpt-oss-20b apache-2.0; BGE reranker and ProtectAI guard apache-2.0. Changed matrix-local `local.medium` licence. Also noted: EmbeddingGemma 2 (14 Sep 2026, Apache 2.0, multimodal) exists; the course keeps EmbeddingGemma 300M, which the sandbox tested.
10. llama.cpp GitHub releases. https://api.github.com/repos/ggml-org/llama.cpp/releases/latest and /releases. v1.2.0 on 16 Dec 2026 is "latest"; numbered builds (b13709 on 25 Dec 2026) are pre-releases. `ver.llamacpp`.
11. PyPI JSON, vllm. https://pypi.org/pypi/vllm/json. 0.35.0, 8 Dec 2026; requires_python <3.15,>=3.11; pins torch==2.14.0, transformers>=5.16.1,<5.26.0. `ver.vllm`, `vllm.pins`.
12. vLLM v0.35.0 release notes. https://github.com/vllm-project/vllm/releases/tag/v0.35.0. 8 Dec 2026. "fixed `--root-path` prefix-matching authentication bypass in `AuthenticationMiddleware` (#52794)"; Python 3.14 Docker images; CUDA 13.2.1. `vllm.rootpath_fix`.
13. vLLM security advisories. https://api.github.com/repos/vllm-project/vllm/security-advisories. 40 most recent, 23 Sep–8 Dec 2026; 19 medium-severity advisories published 8 Dec are patched in 0.35.0; none is about `--root-path`. Note on `ver.vllm`.
14. vLLM docs, GPU installation. https://docs.vllm.ai/en/latest/getting_started/installation/gpu/. n.d. (labelled "latest developer preview"). "compute capability 7.5 or higher (e.g., T4 …)", Python 3.11–3.14. `vllm.t4`.
15. PyPI JSON, unsloth, transformers, peft, trl, sentence-transformers. https://pypi.org/pypi/unsloth/json (2026.12.16, 24 Dec), https://pypi.org/pypi/transformers/json (5.27.1, 11 Dec; 5.25.0, 1 Dec), https://pypi.org/pypi/peft/json (0.22.0, 19 Nov), https://pypi.org/pypi/trl/json (1.20.0, 9 Dec), https://pypi.org/pypi/sentence-transformers/json (6.3.0, 11 Nov). Unsloth pins torch<2.15, transformers<=5.18.0, Python <3.15. `ver.*`, `unsloth.pins`.
16. transformers issues and PRs. https://github.com/huggingface/transformers/issues/49622 (closed 11 Dec 2026), /issues/50674 and /issues/49578 (open; updated 4 and 17 Dec), /pull/50908 (open, unmerged), /pull/49579 (closed unmerged 22 Dec), commit ea1ea8d7 (PR #50895, merged 25 Nov 2026; adds `normalizers.Precompiled` to `DebertaV2Tokenizer`). GitHub compare shows the commit inside v5.25.0, v5.26.0, v5.27.0 and v5.27.1, not v5.24.1. `transformers.guard_regression`.
17. Hugging Face community post (secondary), "Same weights, different guard". https://huggingface.co/blog/korben99/same-weights-different-guard-transformers-5-silent. Upstream status dated 27 Nov 2026. Impact numbers only; cited in the note, not as the fact's source.

### Data stores

18. pgvector CHANGELOG. https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md. 1.0.0 (2026-12-08); 1.0.1 unreleased. `ver.pgvector`.
19. pgvector README. https://github.com/pgvector/pgvector/blob/master/README.md. n.d. "supports Postgres 15+"; Docker tags pg15–pg19, Trixie default; 1.0 upgrade notes. `pgvector.postgres`, `pgvector.defaults` note.
20. pgvector source at v1.0.0. https://github.com/pgvector/pgvector/blob/v1.0.0/src/hnsw.c and src/ivfflat.c. `hnsw.iterative_scan` default `HNSW_ITERATIVE_SCAN_STRICT`; `ivfflat.probes` default −1 = `sqrt(lists)`; `ivfflat.iterative_scan` default off. Added the `strict_order` detail to `pgvector.defaults`.
21. PostgreSQL versioning policy. https://www.postgresql.org/support/versioning/. n.d. 19.0 first release 19 Nov 2026; current minors 18.7, 17.12, 16.16, 15.20; 14 unsupported since 12 Nov 2026. `ver.postgres`.
22. Qdrant release v1.21.0. https://github.com/qdrant/qdrant/releases/tag/v1.21.0. 21 Dec 2026. PiPNN on by default. `ver.qdrant`.
23. Qdrant docs, "Upgrading Qdrant". https://qdrant.tech/documentation/upgrades/. n.d. Client within one minor version of the cluster; v1.21 notes. `qdrant.version`, `qdrant.indexing`.
24. PyPI JSON, qdrant-client. https://pypi.org/pypi/qdrant-client/json. 1.21.0, 21 Dec 2026. `qdrant.version`.

### MCP and A2A

25. MCP "Versioning". https://modelcontextprotocol.io/specification/versioning. n.d. Current revision 2026-07-28; per-request negotiation. `ver.mcp.spec`.
26. MCP site search results for the release cycle: https://modelcontextprotocol.io/community/release-cycle, https://modelcontextprotocol.io/seps/3398-release-cycle-updates, https://modelcontextprotocol.io/development/roadmap. n.d. Last Tuesday of March and September; next release 30 Mar 2027. `mcp.revision.cadence`, `ver.mcp.spec` note.
27. MCP governance (site search). https://modelcontextprotocol.io/community/governance. n.d. "Model Context Protocol a Series of LF Projects, LLC"; Apache 2.0 code and specs. `mcp.governance` note.
28. Linux Foundation press release on the AAIF. https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation. 9 Dec 2025. `mcp.governance`.
29. PyPI JSON, mcp. https://pypi.org/pypi/mcp/json. 2.4.1, 23 Dec 2026; 2.0.0 on 28 Jul 2026. `ver.mcp.python`.
30. MCP Python SDK docs. https://py.sdk.modelcontextprotocol.io. n.d. `MCPServer`, stdio/Streamable HTTP/SSE, OAuth client, authorisation. `mcp.python.api`, `mcp.python.transports`.
31. MCP authorisation tutorial (2026-07-28 docs). https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/authorization. n.d. Python `TokenVerifier` and `AuthSettings`. `mcp.python.transports` note.
32. MCP Inspector releases and npm. https://github.com/modelcontextprotocol/inspector/releases (2.20.0, 18 Dec 2026; 1.0.9, 11 Dec 2026, v1 end of life 1 Jan 2027) and https://registry.npmjs.org/@modelcontextprotocol/inspector/latest (engines). `mcp.inspector`.
33. A2A releases. https://github.com/a2aproject/A2A/releases. v1.0.0 on 12 Mar 2026; v1.0.1 on 28 May 2026. Spec page https://a2a-protocol.org/latest/specification/ says "Latest Released Version 1.0.0". `ver.a2a`.
34. PyPI JSON, a2a-sdk. https://pypi.org/pypi/a2a-sdk/json. 1.4.1, 8 Dec 2026. `ver.a2a` note.

### Agent frameworks

35. PyPI JSON for langgraph (1.3.6, 22 Dec), openai-agents (0.30.0, 24 Dec), pydantic-ai (2.84.0, 23 Dec), google-adk (2.17.1, 17 Dec), agent-framework (1.29.0, 18 Dec), crewai (1.15.54, 19 Dec), llama-index and llama-index-core (0.14.26, 13 Nov), pydantic (2.14.4, 19 Nov), fastapi (0.168.4, 21 Dec). https://pypi.org/pypi/<package>/json. Corresponding `ver.*` keys.
36. LangGraph GitHub releases. https://github.com/langchain-ai/langgraph/releases. 1.2.0 (12 May 2026) to 1.3.6 (22 Dec 2026); deprecations only. `langgraph.breaking`.
37. Microsoft Agent Framework releases. https://github.com/microsoft/agent-framework/releases. python-1.29.0 on 18 Dec 2026; dotnet-1.29.0 on 8 Dec 2026. `ver.ms_agent_framework` note.

### Evaluation and observability

38. PyPI JSON for ragas (0.4.4, 14 Nov), deepeval (4.3.7, 1 Dec), inspect-ai (0.3.298, 16 Dec), arize-phoenix (23.3.0, 23 Dec; Elastic-2.0), langfuse (5.3.0, 2 Dec). https://pypi.org/pypi/<package>/json.
39. promptfoo npm and releases. https://registry.npmjs.org/promptfoo/latest (0.128.0, MIT, engines ^22.22.2 || ^24.15.0 || >=26) and https://github.com/promptfoo/promptfoo/releases (0.128.0 on 13 Dec 2026). `ver.promptfoo`.
40. promptfoo, "Promptfoo is joining OpenAI". https://www.promptfoo.dev/blog/promptfoo-joining-openai/. 9 Mar 2026 (post front matter). README: "now part of OpenAI … remains open source and MIT licensed". `promptfoo.status`.
41. Langfuse releases. https://github.com/langfuse/langfuse/releases. v4.105.0 on 24 Dec 2026. `ver.langfuse`.
42. Langfuse "Versions & Compatibility". https://langfuse.com/docs/compatibility. n.d. v4 GA for self-hosting since 29 Jul 2026; Cloud v4-only since 16 Nov 2026; v3 security patches through 31 Jan 2027; Python SDK v5 needs server v4.59.0+. `langfuse.v3_eol`, `langfuse.v4`. Replaces the secondary source in PROMPT-SOURCES 42.
43. Langfuse OpenTelemetry integration. https://langfuse.com/integrations/native/opentelemetry. n.d. Attribute mapping for `gen_ai.*`; OTLP HTTP only. `otel.genai.ingest`.
44. OTel `semantic-conventions-genai` v0.1.0 release. https://github.com/open-telemetry/semantic-conventions-genai/releases/tag/v0.1.0. 21 Nov 2026. Breaking renames; `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` defaults to `NO_CONTENT`. `ver.otel_genai`, `otel.genai.attrs`.
45. OTel GenAI client inference spec and span registry. https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/client-inference.md and docs/gen-ai/registry/spans/gen_ai.client.inference.md. n.d. Status Development; requirement levels of each attribute; span name. `otel.genai.status`, `otel.genai.attrs`.
46. Phoenix release note, "OTel GenAI Semantic Convention Auto-Conversion". https://raw.githubusercontent.com/Arize-ai/phoenix/main/docs/phoenix/release-notes/05-2026/05-15-2026-otel-semconv-conversion.mdx. 15 May 2026 (arize-phoenix 15.10.0+). And Phoenix release arize-phoenix-v22.1.0 (26 Nov 2026) on GitHub. `otel.genai.ingest`.

### Java and Node.js

47. Maven Central metadata: spring-ai-bom (latest 2.1.1), spring-boot (4.2.1), langchain4j (1.25.0), testcontainers (2.0.5). https://repo1.maven.org/maven2/org/springframework/ai/spring-ai-bom/maven-metadata.xml and the matching paths. Last-updated stamps 17 Dec, n.d. shown, 11 Dec 2026 and 20 Apr 2026.
48. Spring blog, "Spring AI 2.1.1 and 2.0.4 Available Now". https://spring.io/blog/2026/12/18/spring-ai-2-1-1-and-2-0-4-available-now/. 18 Dec 2026. Boot 4.2.1, MCP Java SDK 2.2.1, three CVEs. `ver.spring_ai`, `spring_ai.mcp`.
49. Spring blog, "Spring AI 2.1.0-RC1 and 2.0.2". https://spring.io/blog/2026/10/23/spring-ai-2-1-0-RC1-available-now. 23 Oct 2026. Tool call confirmation API, session memory. `spring_ai.confirmation`.
50. Spring Boot and Spring AI GitHub releases. https://github.com/spring-projects/spring-boot/releases (v4.2.1 on 18 Dec, v4.2.0 on 19 Nov 2026) and https://github.com/spring-projects/spring-ai/releases (v2.1.0 on 20 Nov 2026). `ver.spring_boot`, `ver.spring_ai`.
51. LangChain4j, "LangChain4j 1.25: highlights". https://docs.langchain4j.dev/blog/langchain4j-1-25/. n.d. Tool approval (experimental), tool guardrails. And release 1.25.0 on GitHub, 10 Dec 2026. `ver.langchain4j`, `langchain4j.approval`.
52. Testcontainers for Java release 2.0.5. https://github.com/testcontainers/testcontainers-java/releases/tag/2.0.5. 20 Apr 2026. `ver.testcontainers`.
53. OpenJDK JDK project. https://openjdk.org/projects/jdk/. Last update 3 Dec 2026. JDK 27 GA 15 Sep 2026; 28 and 29 in development. `ver.jdk` note.
54. Oracle Java SE Support Roadmap. https://www.oracle.com/java/technologies/java-se-support-roadmap.html. n.d. 25 is LTS; next LTS Java 29 in September 2027. `ver.jdk`.
55. Node.js release schedule. https://github.com/nodejs/Release/blob/main/schedule.json. n.d. v26 LTS from 28 Oct 2026; v24 maintenance from 20 Oct 2026. `ver.node_lts`.
56. Node.js downloads, latest-v26.x. https://nodejs.org/dist/latest-v26.x/. 26.15.1 files dated 17 Dec 2026. `ver.node_lts`.

## Sandbox compared with the registries

The ENV agent was restoring the sandbox during this session. At 25 Dec 2026 (last check) the
course venv held only 12 packages (pydantic 2.14.4, pyyaml 6.0.5, markdown, jsonschema and
their dependencies); `/root/.cache/tools/bin` (Ollama, PostgreSQL, Qdrant wrappers), the
Hugging Face cache and PowerShell were not present yet. Nothing was installed by R2. Where the
tool is absent, the comparison uses the versions AUTHORING §1 records for session 1.

| Tool | Sandbox | Latest (registry) | Note |
|---|---|---|---|
| Python | 3.13.13 (venv) | 3.13.16 / 3.14.11 / 3.15.3 | venv three 3.13 patches behind; 3.13 is security-only |
| uv | 0.13.13 | 0.14.0 | lab `uv.lock` files were written by 0.13.13 |
| Node.js | 24.24.0 | 26.15.1 (Active LTS) | 24 still satisfies promptfoo (^24.15.0) and the MCP Inspector (^24.22.1) |
| Java | Corretto 25.0.5.1 | JDK 25 LTS | matches |
| Maven | 3.9.16 | not checked | |
| pydantic | 2.14.4 | 2.14.4 | matches |
| Ollama | 0.40.25 (AUTHORING) | 0.40.26 | one patch behind |
| PostgreSQL / pgvector | 17.12 + 1.0.0 (AUTHORING) | 19.0 / 17.12 current minor; pgvector 1.0.0 | 17.12 is current for 17.x |
| Qdrant | 1.21.0 (AUTHORING) | 1.21.0 | matches |
| torch / transformers / sentence-transformers | 2.16 / 5.27(.1) / 6.3 (AUTHORING) | 2.16.0 / 5.27.1 / 6.3.0 | match; transformers 5.27.1 includes the DeBERTa normaliser fix |
| vLLM, Unsloth | not installed (Kaggle/Colab only) | 0.35.0, 2026.12.16 | both conflict with the course venv's torch and transformers |

When the restore finishes, two checks would turn verified facts into sandbox facts:
`SHOW hnsw.iterative_scan;` inside `with-pg` should print `strict_order`, and the ProtectAI
guard's `AutoTokenizer` ids should match `tokenizers.Tokenizer.from_file("tokenizer.json")`
on fullwidth and zero-width text under transformers 5.27.1.

## Changes to `src/content/matrix-local.yaml`

- `local.medium` (Gemma 4 12B): licence "Gemma licence terms (check the model card)" →
  "Apache 2.0"; status secondary → verified; checked 2026-12-25 (size 7.7–8.0 GB and 256K
  context confirmed).
- `local.oss` (gpt-oss 20B): status secondary → verified; checked 2026-12-25 (14 GB, 128K,
  Apache 2.0 confirmed).
- File-level `checked` → 2026-12-25. Other entries were confirmed (sizes, contexts, licences)
  and left unchanged.

## Not verified or left to others

- Which models suit 8 GB and 16 GB laptops is the course's judgement from download sizes;
  Ollama's README gives no RAM guidance.
- Phoenix and Langfuse do not say which `semantic-conventions-genai` release they track;
  Phoenix's conversion table names `gen_ai.system`, not `gen_ai.provider.name`. An end-to-end
  trace test is the only proof.
- A2A's move to the Agentic AI Foundation (Forbes, 19 Aug 2026) was not confirmed on an
  official page, so no fact relies on it.
- Kaggle and Colab GPU limits (A12 item 11) are the central keys `kaggle.gpu` and `colab.gpu`,
  owned by R1.
- The vLLM T4 statement comes from the docs page labelled "latest developer preview"; the
  0.35.0 release notes do not mention Turing.

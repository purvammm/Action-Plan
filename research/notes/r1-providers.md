# R1 research notes: providers, free tiers, "What changed in 2026" and the model matrix

Researcher: R1. Pages read on 25 December 2026 with web_fetch. "Date on page" is the date the page itself
shows (n.d. = none shown). Status follows AUTHORING §5: verified = official page, secondary = only
non-official sources.

Files written: `src/content/facts/providers.yaml` (63 facts, 61 verified, 2 secondary),
`src/content/changed.yaml` (23 entries, 22 verified, 1 secondary), corrections to `src/content/matrix.yaml`.

## 1. Model matrix re-check (A12 item 1)

Nothing was released or repriced after 23 December 2026: the newest entries are 21 December 2026 in the
OpenAI API changelog, 22 December 2026 in the Claude Platform release notes and 18 December 2026 in the
Gemini API release notes. Every hosted entry was re-verified and now carries `checked: 2026-12-25`.

Corrections (the session-1 values were wrong or incomplete):

| Key | Field | Was | Now | Source |
|---|---|---|---|---|
| `openai.frontier` | batch | "50% off (Batch API); Flex also 50%" | "50% off (Batch API only; no Flex)" | Pricing page: "For GPT‑6.3 Astra, GPT‑6.2 Astra, and GPT‑6.2 Sol, these rates apply only to the Batch API. These models don't support Flex processing." |
| `openai.embed` | context | 8191 | 8192 | Embeddings guide table: max input 8192 |
| `google.low` | context, max_output | 1000000, 64000 | 1048576, 65536 | Gemini 3.5 Flash-Lite model page: input limit 1,048,576, output limit 65,536 |
| `google.low` | price.cached_input | null | 0.03 | Model and pricing pages: context caching price USD 0.03 per 1M (plus storage for explicit caches) |
| `google.low` | caching, source | "Context caching per the pricing page", choosing-a-model page | implicit caching at 0.1x; explicit caches bill storage; model page | Caching guide and model page |
| top level | checked, notes | 23 Dec | 25 Dec; Flex note added | as above |

Rendering note for the integrator: `fmt_ctx` prints 1,048,576 as "1.04858M tokens" (already true for
`google.frontier` and `google.balanced`). Rounding to three significant figures, or printing binary
millions as "1M", would fix it.

## 2. Sources

### OpenAI

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://developers.openai.com/api/docs/deprecations | n.d. (latest notice 1 Dec 2026) | 25 Dec 2026 | Shutdowns: Assistants API 26 Aug 2026 (notice 26 Aug 2025); `/v1/prompts`, Evals platform and Agent Builder 30 Nov 2026 (notice 3 Jun 2026); self-serve fine-tuning 15 Dec 2026 (notice 7 May 2026, `/v1/fine_tuning` returns 410); GPT-5 and o3 family 11 Dec 2026; GPT-3.5/4 Turbo, o1, o3-mini, o4-mini 23 Oct 2026; `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini` shut down 14 Jan 2027 (notice 14 Oct 2026), replacement `gpt-6-luna` |
| https://developers.openai.com/api/docs/changelog | entries to 21 Dec 2026 | 25 Dec 2026 | No release after 23 Dec. 17 Nov: Flex winds down, background windows 30%/40% off; 20 Oct: 12-hour cache writes at 2.5x; 6 Oct: tiers Build, Launch, Grow; 20 Aug: hard spend limits; 2 Sep: `429 slow_down` and `503 server_is_overloaded`; 10 Sep: Agents API public beta |
| https://developers.openai.com/api/docs/pricing | n.d. | 25 Dec 2026 | All matrix prices; long-context rule above 272,000 tokens; 30-minute and 12-hour write prices; no Flex on GPT-6.3 Astra, GPT-6.2 Astra, GPT-6.2 Sol; Priority renamed Fast mode on 30 Jul 2026; fine-tuning closed |
| https://developers.openai.com/api/docs/models/gpt-6.3-astra | n.d. | 25 Dec 2026 | 1,050,000 context, 922,000 max input, 128,000 output; effort low to max; endpoints |
| https://developers.openai.com/api/docs/models/gpt-6.2-sol | n.d. | 25 Dec 2026 | Rejects effort `none`; prices; Ultrafast 3x until 28 Feb 2027 |
| https://developers.openai.com/api/docs/models/gpt-6-luna | n.d. | 25 Dec 2026 | Effort values; Chat Completions function calling only with `none`; Batch and Flex 50%; no free tier |
| https://developers.openai.com/api/docs/models/text-embedding-3-small | n.d. | 25 Dec 2026 | USD 0.02 per 1M; Batch supported |
| https://developers.openai.com/api/docs/guides/embeddings | n.d. | 25 Dec 2026 | 1,536 dimensions; max input 8,192 (matrix correction) |
| https://developers.openai.com/api/docs/guides/migrate-to-responses | n.d. | 25 Dec 2026 | "While Chat Completions remains supported, Responses is recommended for all new projects"; capability table; `text.format` replaces `response_format`; typed streaming events |
| https://developers.openai.com/api/docs/guides/conversation-state | n.d. | 25 Dec 2026 | Conversations API; `previous_response_id`; 30-day storage; chained input still billed |
| https://developers.openai.com/api/docs/guides/reasoning | n.d. | 25 Dec 2026 | Effort values and defaults; Chat Completions tool limits; `max_output_tokens` and incomplete status |
| https://developers.openai.com/api/docs/guides/structured-outputs | n.d. | 25 Dec 2026 | Strict schema subset and limits; JSON mode requires the word "JSON" |
| https://developers.openai.com/api/docs/guides/prompt-caching | n.d. | 25 Dec 2026 | 1,024-token minimum; writes 1.25x (30m) or 2.5x (12h); reads 0.1x or 0.05x; `instructions` billed uncached from GPT-6.2 |
| https://developers.openai.com/api/docs/guides/batch | n.d. | 25 Dec 2026 | 50% off, 24 h, 50,000 requests, 200 MB, one model per file, results by `custom_id` |
| https://developers.openai.com/api/docs/guides/rate-limits | n.d. | 25 Dec 2026 | Rate-limit headers, retry rules, spend limits, output-token parameter names |
| https://developers.openai.com/api/docs/guides/streaming-responses | n.d. | 25 Dec 2026 | Streaming event types |
| https://developers.openai.com/api/docs/guides/token-counting | n.d. | 25 Dec 2026 | `POST /v1/responses/input_tokens` |
| https://developers.openai.com/api/docs/assistants/migration | n.d. | 25 Dec 2026 | Assistants to request config, Threads to Conversations, Runs to Responses, Run steps to Items |
| https://developers.openai.com/api/docs/guides/evals | n.d. | 25 Dec 2026 | Evals shut down 30 Nov 2026; recreate in promptfoo |
| https://developers.openai.com/api/docs/guides/agent-builder/migrate-from-agent-builder | n.d. | 25 Dec 2026 | Agent Builder shut down 30 Nov 2026; Agents SDK or ChatGPT workspace agents |
| https://developers.openai.com/api/docs/guides/prompting/migrate-from-prompt-object | n.d. | 25 Dec 2026 | Prompt objects shut down 30 Nov 2026; move prompts into code |
| https://openai.com/index/openai-to-acquire-promptfoo/ | n.d. | 25 Dec 2026 | Acquisition; integration into OpenAI Frontier; open-source project continues |
| https://www.promptfoo.dev/blog/promptfoo-joining-openai/ | 9 Mar 2026 (RSS pubDate) | 25 Dec 2026 | Announcement date; stays open source |
| https://www.promptfoo.dev/blog/rss.xml | 9 Mar 2026 item | 25 Dec 2026 | Publication date of the announcement |
| https://github.com/promptfoo/promptfoo | n.d. | 25 Dec 2026 | "Promptfoo is now part of OpenAI. Promptfoo remains open source and MIT licensed." |

### Anthropic

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://platform.claude.com/docs/en/release-notes/overview | entries to 22 Dec 2026 | 25 Dec 2026 | No release after 23 Dec. 21 Dec: Opus 5.6 and Sonnet 5.6, new stop reason `schema_enforcement_failed`; 21 Oct: API version 2026-10-21 and new SDK majors (Apache 2.0); 7 Oct: Haiku 5.5; 26 Jun: tiers Start, Build, Scale; 19 Feb: automatic caching |
| https://platform.claude.com/docs/en/about-claude/pricing | n.d. | 25 Dec 2026 | All matrix prices; cache multipliers 1.25x and 2x, reads 0.025x to 0.1x; Batch 50%; Haiku 5.5 long-prompt prices; no free tier, USD 5 minimum |
| https://platform.claude.com/docs/en/about-claude/models/overview | n.d. | 25 Dec 2026 | IDs, 1M context, 128K output, retirement dates, default effort |
| https://platform.claude.com/docs/en/build-with-claude/structured-outputs | n.d. | 25 Dec 2026 | `output_config.format`, strict tool use, limitations |
| https://platform.claude.com/docs/en/build-with-claude/prompt-caching | n.d. | 25 Dec 2026 | TTLs, automatic caching, 4 breakpoints, 20-block lookback, 512-token minimum on current models |
| https://platform.claude.com/docs/en/build-with-claude/batch-processing | n.d. | 25 Dec 2026 | 100,000 requests or 256 MB, most within 1 h, 24 h expiry, 29-day results |
| https://platform.claude.com/docs/en/build-with-claude/streaming | n.d. | 25 Dec 2026 | Event types and delta types |
| https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | n.d. | 25 Dec 2026 | Stop reason values |
| https://platform.claude.com/docs/en/api/rate-limits | n.d. | 25 Dec 2026 | Response headers |
| https://platform.claude.com/docs/en/api/errors | n.d. | 25 Dec 2026 | Error types; SDK retry behaviour |
| https://platform.claude.com/docs/en/build-with-claude/token-counting | n.d. | 25 Dec 2026 | `POST /v1/messages/count_tokens` |
| https://platform.claude.com/docs/en/api/versioning | n.d. | 25 Dec 2026 | Version 2026-10-21 removes `temperature`, `top_p`, `top_k` |
| https://platform.claude.com/docs/en/api/migration-2026-10-21 | n.d. | 25 Dec 2026 | SDK versions that send 2026-10-21; 400 error even at default values |
| https://platform.claude.com/docs/en/build-with-claude/effort | n.d. | 25 Dec 2026 | Effort levels and defaults |
| https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk | n.d. | 25 Dec 2026 | OpenAI-compatible endpoint and its limits |

### Google (Gemini API and Google Cloud)

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://aistudio.google.com/docs/changelog | entries to 18 Dec 2026 | 25 Dec 2026 | No release after 23 Dec. 18 Dec: Gemini Helium; 15 Dec: `gemini-4-argon` routes to `gemini-4-carbon`; 11 Dec: Gemini 4 cache writes 1.25x from 12 Jan 2027; 4 Dec: SSD implicit cache; 1 Dec: Carbon standard pricing, Gemini 2.5 Pro and Flash rerouted; 26 Oct: `generateContent` stores requests by default for new paid projects; 6 May: Interactions schema change, legacy removal 8 Jun; 1 Jun: Gemini 2.0 Flash shut down. The ai.google.dev docs now redirect here |
| https://aistudio.google.com/docs/interactions-overview | n.d. ("As of June 2026") | 25 Dec 2026 | GA and recommended for new projects; `generateContent` legacy but supported; storage 55 days paid, 1 day free; no batch |
| https://aistudio.google.com/docs/migrate-to-interactions | n.d. | 25 Dec 2026 | Same recommendation; `steps` timeline |
| https://aistudio.google.com/docs/pricing | n.d. | 25 Dec 2026 | Carbon, Helium and Flash-Lite prices; Batch 50%; free-tier rows; free-tier content used to improve products |
| https://aistudio.google.com/docs/models/gemini-helium | "Latest update December 2026" | 25 Dec 2026 | Context 1,048,576; output 65,536 default; implicit caching only |
| https://aistudio.google.com/docs/models/gemini-4-carbon | n.d. | 25 Dec 2026 | Context 1,048,576; output 65,536 default; implicit caching only |
| https://aistudio.google.com/docs/models/gemini-3.5-flash-lite | n.d. | 25 Dec 2026 | Input 1,048,576, output 65,536; caching USD 0.03 plus storage (matrix corrections) |
| https://aistudio.google.com/docs/choosing-a-model | n.d. | 25 Dec 2026 | Helium and Flash-Lite on the free tier; Carbon and Neon paid only; 4,096-token implicit-cache minimum |
| https://aistudio.google.com/docs/rate-limits | n.d. | 25 Dec 2026 | Limits per project; RPD resets at midnight Pacific; spend-based limits; tiers; no free figures for the main text models |
| https://aistudio.google.com/docs/caching | n.d. | 25 Dec 2026 | Implicit caching table; January 2027 change; explicit caches only on Gemini 3 and 2.5 via `generateContent` |
| https://aistudio.google.com/docs/structured-output | n.d. | 25 Dec 2026 | `response_format` (Interactions); supported and ignored keywords |
| https://aistudio.google.com/docs/structured-output?generate-content=true | n.d. | 25 Dec 2026 | `response_mime_type` plus `response_json_schema` |
| https://aistudio.google.com/docs/streaming | n.d. | 25 Dec 2026 | Interactions SSE event flow |
| https://aistudio.google.com/docs/text-generation?generate-content=true | n.d. | 25 Dec 2026 | `streamGenerateContent?alt=sse` |
| https://aistudio.google.com/docs/batch-api | n.d. | 25 Dec 2026 | 50% of standard cost, 24-hour target, `generateContent` only |
| https://aistudio.google.com/docs/terms | n.d. | 25 Dec 2026 | Unpaid Services data use; EEA, Switzerland and UK exception |
| https://aistudio.google.com/docs/troubleshooting | n.d. | 25 Dec 2026 | Retry advice; Gemini 3.5+ and 4 ignore `temperature` and `top_p` |
| https://aistudio.google.com/docs/tokens | n.d. | 25 Dec 2026 | `count_tokens` and usage fields |
| https://aistudio.google.com/docs/openai | n.d. | 25 Dec 2026 | OpenAI-compatible base URL; `reasoning_effort` mapping |
| https://cloud.google.com/run/pricing | n.d. | 25 Dec 2026 | Free tier 180,000 vCPU-s, 360,000 GiB-s, 2 million requests (request-based) |
| https://docs.cloud.google.com/free/docs/free-cloud-features | n.d. | 25 Dec 2026 | Free Trial needs a payment method; USD 300 credit cannot pay for Gemini API in AI Studio |
| https://research.google.com/colaboratory/faq.html | n.d. | 25 Dec 2026 | Free notebooks up to 12 h; no published limits |

### Free tiers and hosting

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://console.groq.com/docs/rate-limits | n.d. | 25 Dec 2026 | Table of 10 RPM, 100 RPD, 8K TPM, 200K TPD for gpt-oss models, labelled "base limits for the Developer plan"; headers |
| https://console.groq.com/docs/billing-faqs | n.d. | 25 Dec 2026 | Free and Developer tiers; only Developer needs a payment method |
| https://console.groq.com/docs/changelog | entries to 21 Sep 2026 | 25 Dec 2026 | Llama 3.1/3.3 shut down 16 Aug 2026; Qwen 3 32B and Llama 4 Scout 17 Jul 2026 |
| https://console.groq.com/docs/openai | n.d. | 25 Dec 2026 | Base URL and unsupported fields |
| https://openrouter.ai/docs/api-reference/limits | n.d. | 25 Dec 2026 | Free variants: 20 RPM; 50 or 1,000 RPD depending on credits bought |
| https://openrouter.ai/docs/guides/privacy/provider-logging | n.d. | 25 Dec 2026 | Separate training opt-out for free models |
| https://openrouter.ai/docs/quickstart | n.d. | 25 Dec 2026 | Base URL `https://openrouter.ai/api/v1` |
| https://huggingface.co/docs/hub/en/spaces-overview | n.d. | 25 Dec 2026 | Gradio and Docker Spaces need a paid plan; Static free; 2 ZeroGPU Spaces on free accounts |
| https://api.github.com/repos/huggingface/hub-docs/commits?path=docs/hub/spaces-overview.md | commit of 21 Jul 2026 | 25 Dec 2026 | Date of the paid-plan change (#2624) |
| https://huggingface.co/pro | n.d. | 25 Dec 2026 | PRO costs USD 9 a month |
| https://www.kaggle.com/docs/notebooks | n.d. ("at time of writing") | 25 Dec 2026 | 12-hour GPU sessions; T4 x2 and P100 both still listed (read via the `.md` variant) |
| https://www.kaggle.com/docs/efficient-gpu-usage | n.d. | 25 Dec 2026 | Weekly quota of 30 hours or sometimes higher; still names the P100 |
| https://blog.github.com/changelog/2026-07-30-github-models-is-now-retired/ | 30 Jul 2026 | 25 Dec 2026 | Retirement complete; Microsoft Foundry and GitHub Copilot as alternatives |
| https://www.rbi.org.in/home.aspx | rate as at 1.00 pm, 24 Dec 2026 | 25 Dec 2026 | INR 92.8311 per USD (FBIL) |

### Ollama

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://docs.ollama.com/api/openai-compatibility | n.d. | 25 Dec 2026 | Chat Completions and stateless Responses (since v0.13.3) |
| https://docs.ollama.com/api/anthropic-compatibility | n.d. | 25 Dec 2026 | Messages API support and unsupported features |
| https://docs.ollama.com/capabilities/structured-outputs | n.d. | 25 Dec 2026 | `format` with `"json"` or a schema; cloud unsupported |

### Standards, tools and regulation (changed.yaml)

| URL | Date on page | Read | What it confirmed or changed |
|---|---|---|---|
| https://modelcontextprotocol.io/specification/versioning | n.d. | 25 Dec 2026 | Current revision 2026-07-28; per-request version in `_meta` |
| https://modelcontextprotocol.io/specification/2026-07-28/changelog | n.d. | 25 Dec 2026 | Changes since 2025-11-25: stateless core, `server/discover`, multi round-trip requests, tasks extension |
| https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/ | 3 Aug 2026 (per R3's check on 23 Dec; not in today's extract) | 25 Dec 2026 | 2026 edition; IDs and order taken from `src/content/facts/owasp.yaml` (R3) |
| https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md | 1.0.0 dated 2026-12-08 | 25 Dec 2026 | New defaults; Postgres 13 and 14 dropped; Trixie Docker tags |
| https://github.com/open-telemetry/semantic-conventions-genai | n.d. | 25 Dec 2026 | Repository and schema URL |
| https://api.github.com/repos/open-telemetry/semantic-conventions-genai/releases | v0.1.0 published 2026-11-21 | 25 Dec 2026 | First standalone release; breaking changes |
| https://digital-strategy.ec.europa.eu/en/policies/guidelines-ai-transparency-obligations | n.d. | 25 Dec 2026 | Article 50 applies from 2 Aug 2026; provider and deployer duties |
| https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai | n.d. | 25 Dec 2026 | AI Omnibus in force 27 Jul 2026; Annex III from 2 Dec 2027; Annex I from 2 Aug 2028 |
| https://langfuse.com/docs/compatibility | n.d. | 25 Dec 2026 | Cloud v4-only since 16 Nov 2026; self-hosted v4 GA 29 Jul 2026; v3 patches through 31 Jan 2027 |

### Secondary sources (used only where no official figure exists)

| URL | Date on page | Read | Used for |
|---|---|---|---|
| https://www.aifreeapi.com/en/posts/google-gemini-api-free-tier | 11 Nov 2026 | 25 Dec 2026 | `free.gemini.flash` and `free.gemini.flashlite` (developer-observed limits, 2 Sep and 21 Oct 2026) |
| https://aimultiple.com/free-cloud-gpu | 6 Nov 2026 | 25 Dec 2026 | `kaggle-gpus` (P100 retired 15 Sep 2026 per a Kaggle staff announcement) |
| https://freellm.today/ | values read 14 Dec 2026 | 25 Dec 2026 | Cross-check only: Groq 30 RPM and 1,000 RPD on 14 Dec, which the official page no longer shows |

## 3. Where the course prompt differs from the official pages

1. **Sampling parameters on hosted models (affects lessons 1.4, 2.3 and llmkit).** Anthropic API version
   2026-10-21 (21 Oct 2026) removes `temperature`, `top_p` and `top_k`; the current SDKs send that version.
   GPT-6 Astra rejects custom `temperature`, `top_p` and logprobs, and Gemini 3.5+ and Gemini 4 silently
   ignore `temperature` and `top_p`. The prompt treats these as cross-provider knobs; on current hosted
   models they work mainly on local models (Ollama, `transformers`).
2. **OpenAI prompt caching is automatic but no longer free to write.** On GPT-5.6 and later, writes cost
   1.25x (30 minutes) or 2.5x (12 hours) and reads 0.1x or 0.05x. The prompt says only "automatic at OpenAI".
3. **Anthropic caching also has an automatic mode** (one top-level `cache_control`, since 19 Feb 2026), not
   only breakpoints. TTLs (5 minutes, 1 hour) and multipliers match the prompt.
4. **Gemini "context caching" is implicit-only on Gemini 4.** Explicit caches exist only on Gemini 3 and 2.5
   models through `generateContent`, and Gemini 4 cache writes cost 1.25x from 12 Jan 2027.
5. **OpenAI Flex is being wound down**; GPT-6.3 Astra has no Flex (the session-1 matrix said it had). The
   Batch API (50%, 24 h) and new background windows (30% or 40% off) are the discounted options.
6. **Chat Completions on GPT-6 models cannot call tools** unless effort is `none` (only GPT-6 Luna allows
   it). The prompt lists "Chat Completions support" without that limit.
7. **Groq free limits.** The prompt (via a secondary tracker) says about 1,000 RPD. Groq's official page now
   lists 10 RPM and 100 RPD for its gpt-oss models, labelled "base limits for the Developer plan", so the
   free figures are ambiguous; `free.groq` points learners to their Limits page.
8. **Cloud Run free allowance.** PROMPT-SOURCES #52 (a secondary Space README) swapped the units: the
   official page gives 180,000 vCPU-seconds and 360,000 GiB-seconds (plus 2 million requests) for
   request-based services.
9. **Hugging Face:** both Gradio and Docker Spaces need a paid plan to create (documented 21 Jul 2026), with a
   ZeroGPU exception for up to two Gradio Spaces on free personal accounts. The prompt mentions only Docker.
10. **Kaggle:** "only T4 x2 since 15 September 2026" is secondary (AIMultiple). Kaggle's own docs still list
    the P100; the 12-hour sessions and about 30 GPU hours a week are official.
11. **Gemini free limits** remain unpublished by Google; the prompt's figures stay secondary, and they are
    for Gemini 3.8 Flash and Gemini 3.5 Flash-Lite. Gemini Helium (free since 18 Dec 2026) has no reported
    figures yet.
12. **Langfuse v3 end of patches (31 Jan 2027)** was secondary in the prompt; it is now confirmed on
    Langfuse's compatibility page, with Cloud v4-only since 16 Nov 2026.
13. **Gemini Interactions API** is generally available (June 2026) and Google now calls `generateContent`
    legacy; the prompt describes them as alternatives.
14. **Extra OpenAI-compatible endpoints:** Anthropic (`https://api.anthropic.com/v1/`, testing only) and
    Gemini (`.../v1beta/openai/`) also offer them; Ollama also speaks the Anthropic Messages API, and its
    Responses support is stateless only.
15. Confirmed as written: Assistants 26 Aug 2026; Evals, Agent Builder and prompt objects 30 Nov 2026;
    self-serve fine-tuning 15 Dec 2026; `gpt-4o`, `gpt-4o-mini`, `gpt-4.1` shut down 14 Jan 2027 (plus
    `gpt-4.1-mini`); GitHub Models retired 30 Jul 2026; Opus 5.6 and Sonnet 5.6 prices; GPT-6.3 Astra on
    11 Dec 2026; promptfoo acquisition announced 9 Mar 2026 and still MIT; OpenRouter free limits; MCP
    2026-07-28; pgvector 1.0.0 on 8 Dec 2026; OTel GenAI v0.1.0 on 21 Nov 2026; Article 50 from 2 Aug 2026.

## 4. Not verifiable on an official page

- Gemini free-tier request limits (Google shows them only per project in AI Studio): secondary.
- Kaggle P100 retirement date: secondary; official docs contradict it by still listing the P100.
- Groq's free-plan limits: the official table's label is ambiguous (see item 7).
- Exact day the Gemini Interactions API became generally available: the docs say "June 2026"; the
  changed entry uses 8 June 2026, the announced removal date of the legacy schema.
- The OWASP resource page extract did not show its date today; the 3 August 2026 date comes from R3's
  verified fact (`owasp.llm.edition`).

## 5. Keys added beyond the central list (for M2 and M3 writers)

OpenAI: `openai.structured.subset`, `openai.json_mode`, `openai.instructions`, `openai.reasoning.effort`,
`openai.max_output_tokens`, `openai.conversations`, `openai.store`, `openai.streaming.events`,
`openai.ratelimit.headers`, `openai.errors`, `openai.token_counting`, `openai.background`, `openai.flex`,
`openai.tiers`, `openai.spend_limits`.
Anthropic: `anthropic.cache.min`, `anthropic.cache.auto`, `anthropic.stop_reasons`,
`anthropic.streaming.events`, `anthropic.ratelimit.headers`, `anthropic.errors`, `anthropic.token_counting`,
`anthropic.version`, `anthropic.effort`, `anthropic.tiers`, `anthropic.openai_compat`.
Gemini: `gemini.store`, `gemini.streaming`, `gemini.ratelimit`, `gemini.retry`, `gemini.sampling`,
`gemini.token_counting`, `gemini.openai_compat`, `gemini.free_models`.
Others: `groq.openai_compat`, `groq.ratelimit.headers`, `openrouter.openai_compat`, `ollama.openai_compat`,
`ollama.anthropic_compat`, `ollama.structured`.

Extra changed.yaml ids: `anthropic-api-2026-10-21`, `openai-flex-winddown`, `openai-gpt5-o3-shutdown`,
`gemini-25-routing`, `gemini-cache-writes-2027`, `groq-llama-retirement`.

## 6. Build issue found while previewing (integrator)

`tools/build.py` `render_md` marks token placeholders with `\u0002`/`\u0003`. Python-Markdown 3.11.5 (the
course venv) strips those characters, so every `{{fact:}}`, `{{model:}}`, `{{price:}}`, `{{changed:}}` and
`{{owasp:}}` token inside Markdown renders as a bare number; the committed HTML shows "names at all (3)" in
lesson 1.1. Private-use characters such as `\ue000`/`\ue001` survive Markdown (tested), so switching the
delimiters in `ph()` and in the two step-6 regexes should fix it.

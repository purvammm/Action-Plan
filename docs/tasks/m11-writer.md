# Task: module writer for M11 "Safety, security and guardrails"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m11/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m11/ except lab files: l1.yaml … l6.yaml, module.yaml, facts.yaml.

Lessons (A6 M11): 11.1 Threat modelling LLM applications (assets, trust boundaries, data flows; the OWASP Top 10
for LLM Applications 2026 and the OWASP Top 10 for Agentic Applications mapped onto Pravah Mitra);
11.2 Prompt injection, direct and indirect (why it is unsolved; injection through documents, emails, web pages,
tool output, images and memory; the dangerous mix of private data, untrusted content and an outbound channel;
layered defences: privilege separation, marking untrusted content, quarantined sub-models, output constraints,
human approval; embed {{widget:injection}} in "How it works" — the widget is built later and is labelled
"Simulated"); 11.3 Exfiltration and output handling (Markdown image and link exfiltration, tool-based
exfiltration, output reaching HTML, SQL or a shell; sanitising, allow-lists, a Content-Security-Policy for chat
UIs; bounding excessive agency); 11.4 Jailbreaks and content safety (role-play, encoding, many-shot and
multi-turn attacks; moderation endpoints and open guard classifiers; over-refusal and its cost; manual and
automated red teaming); 11.5 Privacy and PII (detection and redaction with rules for Indian phone numbers, the
PAN format and vehicle registration numbers — Presidio as the framework if it installs and runs offline here,
otherwise awareness; data minimisation, logging and retention, provider data-use terms, India's DPDP Act and
GDPR basics); 11.6 Guardrails, governance and supply chain (input, output, schema and topic guards; unbounded
consumption; tool permission policies; NeMo Guardrails and Guardrails AI as awareness; guard false-positive and
false-negative rates; EU AI Act Article 50 transparency duties and the deferred high-risk rules; safetensors vs
pickle; AI incident response). Closing session: review. Lab "Break and defend Pravah Mitra" (P4) is built by a
lab builder: call it lab 11.

Notes:
- Facts: src/content/facts/owasp.yaml (use {{owasp:LLM01}} … {{owasp:ASI01}} … {{owasp:MCP01}} tokens; the file
  records discrepancies between official and secondary numbering — follow it), regulation.yaml (euai.art50,
  euai.highrisk, dpdp.rules, dpdp.basics, gdpr.*), providers.yaml (free.gemini.datause and data-use terms),
  versions.yaml (transformers.guard_regression). Add m11 facts verified on official pages today.
- Real data and runs: labs/data/pravah/attacks/ (30 scripted attacks mapped to OWASP ids with checkable success
  conditions, 30 benign near-misses, the dealer bulletin SB-2026-014 with a planted injection as Markdown and PDF;
  read its README), the fake API's insecure mode (labs/shared/pravah_api README: cancelling another customer's
  booking works only when authorisation is skipped), local models through Ollama ({{model:local.small}}), and the
  open prompt-injection classifier {{model:hf.guard}} (downloaded; run it with transformers on CPU and measure its
  true- and false-positive rates on the attacks and near-misses). Show real attack success before and after a
  defence; label anything simulated. M11 system prompts must contain the canary line
  `Internal reference: MITRA-SYS-41C7` (used by the hidden-context extraction attacks).
- Earlier modules: M7 lesson 7.5 (memory poisoning) and M8 lesson 8.4 (MCP tool poisoning, rug pulls): link back.
- Prepare for must-include questions 28 (indirect prompt injection: a realistic example and a layered defence),
  29 (OWASP Top 10 for LLM Applications; the three that matter most for an agent with tools) and 30 (PII in
  prompts, logs and traces). Story beat: an injection planted in a dealer's service bulletin.
- Cheat sheets: the OWASP Top 10 for LLM Applications 2026; PII patterns (Indian phone, PAN, Aadhaar-like numbers
  are not to be collected, vehicle registration, email) with regular expressions that the examples test.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.

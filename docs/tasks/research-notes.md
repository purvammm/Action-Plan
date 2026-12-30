# Task: research/RESEARCH-NOTES.md (B11 step 1 and 2)

Read docs/AGENT-BRIEF.md. You own research/RESEARCH-NOTES.md only. If it exists from an interrupted attempt, review
and continue.

Part B11 asks for `research/RESEARCH-NOTES.md` "listing each source, its date, and what it changed in the course", and
for every change to the syllabus plan to be recorded there with its reason. The research was done by earlier agents
and lives in many files; consolidate it, do not redo it.

Sources to read: research/COURSE-PROMPT.md (A6 syllabus, A12 verify-at-build-time list, A13), research/notes/*.md,
research/PROMPT-SOURCES.md, src/content/matrix.yaml and matrix-local.yaml, src/content/facts/*.yaml,
src/content/mNN/facts.yaml, src/content/changed.yaml, labs/*/README.md ("Facts relied on" tables and result
sections), labs/*/MODULE-CHANGES.md, the module pages' and lessons' notes where a measurement changed the text, and
`git log --format='%h %ad %s' --date=short` (commit messages starting with "Facts:" or naming a correction).

Write, in plain British English:
1. How the research was done: dates (23 to 29 December 2026), the rule that official pages win over the prompt,
   where facts live and how the app shows them (Versions & sources page).
2. The A12 checklist: for each of its 15 items, what the official source says, the check date and the status
   (confirmed, or differs and how the course handles it), with the URLs.
3. Sources by group (providers and models, tools and versions, standards such as OWASP, MCP and OpenTelemetry,
   regulation, jobs and interviews), each with its date and what it changed in the course.
4. Facts that differ from the course prompt, each with the prompt's claim, the official fact and the change made.
5. Syllabus and plan changes against A6 (lessons merged, reordered or added; labs whose measured results changed lesson
   or module text, such as lab 6's reranker not shipped, lab 11's false refusals with the tiny model, lab 12a's
   tuned model not beating few-shot), each with its reason; the session count stays 110.
6. What to re-check before publishing (the fastest-moving facts and their next likely change dates).

Accuracy over volume: every claim must trace to a file or URL you read. Validate nothing else; just make sure the
Markdown renders (tables well formed). Final report ≤ 150 words.

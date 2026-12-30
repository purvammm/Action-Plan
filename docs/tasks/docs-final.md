# Task: README.md, the research-notes addendum and the build tracker

Read docs/AGENT-BRIEF.md and follow it. You own README.md (new, at the repository root), research/RESEARCH-NOTES.md
(add to it; do not rewrite its existing sections except the stale sentences named below) and docs/BUILD-STATUS.md. A QA
agent is writing QA-REPORT.md and research/qa/ at the same time and may fix small app bugs: do not edit those files.

The standard: research/COURSE-PROMPT.md B10 (what the README explains), B11 step 5 (assumptions listed in the README),
B8 (no placeholders; if anything in scope was not built, list exactly what remains) and B12 (definition of done).

## 1. README.md

Write it for two readers: Purvam, who opens the course and studies with it, and an engineer who rebuilds or checks it.
Plain British English (the course's style guide is docs/AUTHORING.md §9), short sentences, no hype. Every number must
come from a file you read (cite the file where a reader would want to check it). Cover, in this order:

1. What the course is: the title, who it is for, 110 sessions of about 60 minutes in five phases and 15 modules (src/
   content/course.yaml, the module pages), the running scenario, the four portfolio projects, and what the app holds
   (lessons, labs, quizzes, spaced flashcards, the ten simulators, interview bank and mocks, reference). Count things
   from the built data rather than guessing: build to /root/.cache/preview/docs.html and read the embedded JSON the
   way tools/build.py writes it (gzip + base64 in `#ga-data`), or load src/content with tools/content_lib.py.
2. How to open it: double-click the HTML file on a laptop (current Chrome, Edge, Firefox, Safari); on iPhone and iPad
   the Files preview does not run JavaScript, so open a hosted copy in Safari (for example GitHub Pages serving this
   branch, with the steps to switch it on); the app needs no server.
3. Where progress is stored (localStorage key `genai-course:v1`; several local HTML files share one storage area in
   Chrome; export, import with replace or merge and one undo, reset; what happens when storage is blocked) and how to
   back it up. Nothing leaves the device.
4. What needs internet: nothing at runtime, except the optional "Run Python in the browser" button (Pyodide from
   jsDelivr, allowed only for that origin in the Content-Security-Policy); documentation links open in a new tab. The
   labs need downloads once (uv, Ollama models, Maven), then run offline from fixtures.
5. The versions covered and the date of the facts (from src/content/facts/*.yaml, matrix.yaml and the Versions &
   sources page): the course's facts are dated 23 December 2026 and checked through 30 December 2026; name the main
   pins (Python, uv, Ollama and its models, PostgreSQL and pgvector, Qdrant, LangGraph, MCP revision and SDK,
   transformers, PEFT, TRL, llama.cpp, vLLM, FastAPI, OpenTelemetry GenAI conventions, Phoenix, JDK, Spring Boot,
   Spring AI, LangChain4j) and where to see the rest.
6. The labs: one line each (folder, what it builds, its project, and its headline measured result as its README states
   it, honestly, including results that missed a bar), and how to run any lab (`./verify.sh`, `verify.ps1`, `--starter`,
   `--live`; Windows 11 with WSL 2 first). Mention labs/data/pravah and labs/shared.
7. How to rebuild and test: tools/build.py, tools/validate.py, tools/run_examples.py (including --check-stale),
   tools/test_ui.sh, tests/, and tools/dev/setup-sandbox.sh for the build sandbox; the repository layout (src/, tools/,
   tests/, labs/, research/, docs/); point to QA-REPORT.md for the test results.
8. Known limitations, specific and measured (read the labs' READMEs, research/qa/*.md and the git log): for example the
   file size against the 3 MB aim (report the size of genai-llm-engineering-course.html), what was not run in the build
   sandbox (hosted APIs and the live USD 10 run, GPUs, Docker and the cloud, Windows and macOS, WebKit), the soak test's
   25 of 30 minutes, the demo video, false refusals with the tiny model, lab 12a's tuned model not beating few-shot, the
   blocked mitra-answer.v2, the stand-ins for hosted tiers in lab 12b, and anything else the labs list.
9. Assumptions made while building (B11 step 5), for example the dates, prices and exchange rate used, the learner's
   laptop, the free tiers, and the decisions recorded in research/RESEARCH-NOTES.md.
10. Licences and the fictional scenario (Pravah Electric and its people are fictional; check what the repository and
   the course data say about licences before stating any).

## 2. research/RESEARCH-NOTES.md

Add a section "7. Changes from 29 to 30 December 2026" covering what the later labs found that changed course text or
facts, each with its reason and the commit (read `git log --format='%h %ad %s' --date=short` from 2026-12-29 on): for
example llmkit's rules moved to the first developer message (fact `openai.instructions`); lab 12b measured serving on CPU
and priced routing with local stand-ins, and lessons 12.6 and 12.7 were corrected; lab 13 shipped mitra-answer.v2
without a gate run, lab 15a's release caught it, lab 10 blocked v2 on 40 items, and lab 13 rolled back to v1; lab 11's
final build meets both P4 bars with qwen3.5:4b; the Phase 4 checkpoint's caching rules; lab 9's missing vectors; facts
re-checked on 30 December. Then update the sentences in sections 5 and 6 that say labs 12b, 13, 15a and 15b do not exist
yet or that lab 14 and the Phase 4 checkpoint are not committed.

## 3. docs/BUILD-STATUS.md

Bring the tracker up to date: every area done with its commit range or summary, and a short list of what stays open
because it cannot be done in the build sandbox (from the README's limitations).

Validate that the Markdown renders (tables well formed). Final report ≤ 200 words: files written, counts used and where
they came from, anything you could not confirm.

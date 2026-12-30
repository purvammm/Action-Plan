# Brief for every agent working on this course

You are one of several agents building **"GenAI Engineering: LLM Apps, RAG and Agents"**, a
standalone offline course app for Purvam (a Java/SQL developer at TCS moving into AI engineering).
Many agents work in parallel in the same repository, so these rules matter.

## Read first

1. `research/COURSE-PROMPT.md` — the full course specification (Part A: the course; Part B: the
   build standard). Read A1–A13 and the parts of Part B that concern your task.
2. `docs/AUTHORING.md` — the content contract (file formats, tokens, examples, diagrams, style,
   scenario). It overrides your habits.
3. `docs/APP-ARCHITECTURE.md` — app/data contracts (if you build code for the app).
4. `src/content/m04/l3.yaml` — an exemplar lesson showing the expected depth and format.

Repository: `/projects/sandbox/Action-Plan` (branch `genai-llm-engineering-course`, already
checked out). Python: `/root/.cache/venvs/course/bin/python`. Services: see AUTHORING §1.
Progress tracker: `docs/BUILD-STATUS.md` (integrator-owned).

Session note (29 December): the sandbox was reset and restored this morning; Chromium works, Firefox and
WebKit do not launch here, and the Maven repository under /root/.cache/m2 starts empty (the network is open, so
Maven downloads what it needs). The sandbox can be reset between sessions. `tools/dev/setup-sandbox.sh` restores
the venv, Ollama and its models, PostgreSQL with pgvector, Qdrant, PowerShell, Playwright and the
Hugging Face models (idempotent; safe to re-run). If a wrapper or package is missing, run it
before reporting a blocker. If a command needs environment variables, `source
/root/.cache/tools/env.sh` first.

## Rules

- **Write only the files your task owns.** Never edit, move or delete other files. If you need
  a change elsewhere, describe it in your final report.
- **No git commands that change state** (no add, commit, checkout, switch, stash, reset,
  restore, clean). The integrator commits. Read-only git (`git show`, `git log`) is fine.
- **Today is 29 December 2026.** Facts that earlier agents checked on 23, 25, 27 or 28 December 2026
  stay valid unless an official page now says otherwise; anything you check now gets
  `checked: 2026-12-29`. Verify fast-moving facts (versions, API shapes, defaults,
  prices, limits, dates) against official sources with web_fetch before writing them. Record
  each fact you rely on in your module's `facts.yaml` (or your research file) with source URL,
  check date and status. If an official page contradicts the course prompt, follow the official
  page and report the difference.
- **Real over illustrative.** Run code where it can run (AUTHORING §6). Use local models through
  Ollama for anything that calls a model. Label the rest honestly.
- **Quality bar:** a staff AI engineer writing for a capable working developer. Precise
  mechanisms, honest limits, cost/latency/risk trade-offs, British/Indian English spelling,
  original writing, no placeholders, no filler, no hype.
- **Background processes do not survive between tool calls and `/tmp` is wiped between
  calls**; start services inside the same command with the wrappers in
  `/root/.cache/tools/bin/` (AUTHORING §1). Many agents share 8 CPU cores and 30 GB of RAM:
  keep model runs short, prefer the tiny model where quality does not matter, and retry after a
  pause if a run is killed.
- Validate your files with `tools/validate.py` (and `tools/run_examples.py --update` for
  examples) before you finish. Fix all errors.
- Do not overwrite `genai-llm-engineering-course.html`. To preview your work in a browser,
  build to a scratch path: `tools/build.py --out /root/.cache/preview/<you>.html`.
- **Final report** (your last message): at most 250 words. List the files you wrote, the
  validation result, facts that differ from the course prompt, anything you could not do, and
  any change you need from the integrator. Do not paste file contents.

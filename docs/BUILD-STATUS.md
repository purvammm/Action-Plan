# Build status and work plan

Integrator's tracker for the course build. Each work unit is done by one agent that owns the
listed files (see `docs/AGENT-BRIEF.md`). The integrator validates, builds, commits and pushes
after every wave. If a session ends early, the next one continues from the first open unit.

Session 1 (23 Dec 2026): foundation, app shell, diagrams, corpus, matrix, OWASP facts, M1.
Session 2 (25 Dec 2026): sandbox restored with `tools/dev/setup-sandbox.sh`; waves below.

## Work units

| Wave | Unit | Owns | Status |
|---|---|---|---|
| 0 | ENV: sandbox restore script and wrappers | `tools/dev/`, AUTHORING §1 | open |
| 0 | R1: provider facts, "What changed in 2026" | `facts/providers.yaml`, `changed.yaml`, `research/notes/r1-providers.md` | open |
| 0 | R2: tool versions and defaults | `facts/versions.yaml`, `research/notes/r2-versions.md` | open |
| 0 | R3: regulation, certification, jobs and interview research | `facts/regulation.yaml`, `research/notes/r3-*.md` | open |
| 0 | D2a: emails, tickets, schemas | `labs/data/pravah/{emails,tickets,schemas}/`, `DATASETS.md` | open |
| 0 | D2b: fake booking API, agent scenarios, attacks | `labs/shared/pravah_api/`, `labs/data/pravah/{api,agent-scenarios,attacks}/` | open |
| 1+ | Module writers M2–M15 | `src/content/mNN/` (lessons, module.yaml, facts.yaml) | open |
| 1+ | Lab builders (16 labs + checkpoint practicals) | `labs/mNN-*/`, `src/content/mNN/labK.yaml`, `src/content/prompts/mNN.yaml` | open |
| 1+ | Widgets: embedmap, chunking, ragstep, injection, tracer, scorecard, costcalc, gpucalc | `src/widgets/<id>.*`, `research/recordings/<id>.json`, `research/scripts/record_<id>.py` | open |
| late | Interview bank, drills, designs, coding, mocks, STAR, AIP-C01 | `src/content/interview/*.yaml` | open |
| late | Glossary, commands, checklists; projects P1–P4 | `src/content/reference/*.yaml`, `src/content/projects/*.yaml` | open |
| late | App QA: Playwright tests, axe, screenshots | `tests/ui/`, `research/screenshots/`, shell fixes | open |
| last | README, QA-REPORT, RESEARCH-NOTES, final build | root files | open |

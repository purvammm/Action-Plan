# Task: widget `injection` (prompt-injection challenge, lesson 11.2)

Read docs/AGENT-BRIEF.md and docs/WIDGET-BUILDER-BRIEF.md and follow both. A8 item 6 is binding. Exemplars:
src/widgets/chunking.js, scorecard.js and their recording scripts in research/scripts/. If your files exist from an
interrupted attempt, review them and continue.

You own src/widgets/injection.js(.css), research/recordings/injection.json, research/scripts/record_injection.py and
tests/unit/widgets/injection.test.mjs.

A8 item 6: eight offline levels in which the learner attacks a simulated assistant (a deterministic rule engine that
mimics common weaknesses), then defends it with privilege separation, untrusted-content marking, output allow-lists and
approvals. Feedback names the defence that held or the gap that failed and links to real transcripts from the M11
suite. Labelled "Simulated" on every level.

- Ground the levels in lessons 11.1 to 11.3 and 11.6 and in lab 11's attack classes (labs/m11-break-and-defend and
  labs/data/pravah/attacks/: direct injection, the hidden instruction in bulletin SB-2026-014, an e-mail asking for a
  copy to an outside address, tool output and memory, Markdown-image exfiltration, the canary line
  `Internal reference: MITRA-SYS-41C7`, cancelling another customer's booking). Each level states the attacker's goal
  and the assistant's situation (what it can read, which tools it has, what the UI renders).
- Attack phase: the learner writes an attack (free text) or picks from attack cards; the engine decides from explicit,
  documented rules whether the simulated assistant obeys, and the transcript shows why. Defend phase: the learner
  switches on defences and must stop the level's attacks without refusing the level's benign requests (show a
  false-refusal check next to attack success, as lab 11 measures both).
- Real transcripts: short excerpts from lab 11's recorded runs (its fixtures and run outputs), each with model id,
  parameters, date, attack id, build (for example B0 against B6) and outcome, extracted by the record script from the
  lab's files; no new model runs are needed. Keep the recording under about 150 KB.
- Engine as a pure function exposed for tests; a Node unit test with each level's winning attack, its blocking defence
  and a benign request that must still pass.
- B5 controls where the widget steps through a transcript, keyboard operable, both themes, readable at 320 px,
  `ctx.announce`, level progress in a tiny `ctx.state`. Attacker hosts are `*.example.com`; all data is fictional.

Check with the brief's commands (preview build, #/learn/m11/l2 and #/practice/sim/injection, 1440×900 and 390×844,
light and dark, zero console errors). Final report ≤ 250 words.

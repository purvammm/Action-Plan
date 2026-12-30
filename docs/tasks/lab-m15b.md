# Task: lab builder for lab 15b "Mock interview loop"

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. If labs/m15-mock-loop/ or
src/content/m15/lab2.yaml exist from an interrupted attempt, review them and continue.

You own labs/m15-mock-loop/ and src/content/m15/lab2.yaml.

Syllabus (A6 M15 lab 2): a 25-minute RAG and agent deep-dive on the capstone and a 25-minute coding task, both scored
with the rubric; done when both are scored and the three weakest areas are linked to lessons.

Read first: A10 in research/COURSE-PROMPT.md (mock formats and the rubric: score 1 to 4 with written anchors on problem
framing, architecture, retrieval and agent depth, evaluation plan, safety and privacy, cost and latency reasoning,
operations and communication; pass at an average of 3 with no 1s), src/content/interview/mocks.yaml (formats, pools and
the shared rubric with its anchors), src/app/36-interview.js (the app's timed mock mode and how its scores feed the
Progress screen's weakest areas), lessons 15.3 (coding rounds) and 15.4 (deep dives, the two-minute pitch, the
interruption ladder; it already links "Lab 15b runs a 25-minute version on your capstone"), the coding pool in
src/content/interview/designs.yaml (do not reuse its tasks or lesson 15.3's), src/content/projects/p4.yaml, and the
measured results in the labs' READMEs (labs 5 to 14 and labs/m12-checkpoint) so the deep dive asks about real numbers.

Build:
- An interviewer pack for the 25-minute deep dive on the learner's capstone (P4, with P2 and P3 inside it): timings
  (pitch, interruptions, follow-ups, wrap-up), a question ladder for retrieval and for the agent that climbs from "what"
  to "why not X" to "what broke", the evidence a strong answer cites (numbers and their N from the labs, how to
  re-measure them), red flags, and what to score on each rubric dimension. It must work with a friend as interviewer or
  alone with a recording and a timer.
- A 25-minute practical coding task drawn from the capstone (for example a citation verifier that checks every cited
  chunk ID exists and contains the quoted text, or an approval guard that refuses a write without a valid card), with
  `starter`, `tests`, `solution` and an `explain` note on the choices a candidate should say aloud. The solution must
  pass the tests with /root/.cache/venvs/course/bin/python and the starter must fail them.
- `score.py`: records 1-to-4 scores with a one-line evidence note per dimension for both rounds, applies the pass rule,
  picks the three weakest dimensions with a stated tie-break, links each to the lessons, labs and question-bank ids that
  fix it (a mapping table in the lab, consistent with mocks.yaml and the module contents), and writes a Markdown
  scorecard and JSON. The lab page tells the learner to enter the same scores in the app's mock mode as well, so the
  Progress screen's weakest areas update.
- Honest labels: a human mock cannot run in the build sandbox. Ship one worked, illustrative scorecard labelled
  "Illustrative (not a real interview)", and mark the learner's own results "Self-checked". What did run here: the
  coding task's tests and `score.py`'s tests.
- `verify.sh` and `verify.ps1` (offline): the coding task's solution passes and the starter fails, `score.py`'s tests pass,
  and a sample score file produces the expected scorecard; PASS or FAIL; `expected-output.txt` from a real run.
- If mocks.yaml or another file you do not own needs a change (for example a new pool entry), give the exact change in
  your final report instead of editing it.

Validate with `tools/validate.py --module m15 --strict` (an error about lab 15a's page may remain until that lab lands)
and run verify both ways and with pwsh. Final report ≤ 250 words.

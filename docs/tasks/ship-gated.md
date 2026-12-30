# Task: ship the gated prompt, then re-freeze and re-run the capstone release

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. For this task you own labs/m13-ship-it/,
labs/m15-capstone-release/, the text (not the fixtures or results) of labs/m10-eval-gate/README.md, and the lab pages
src/content/m10/lab1.yaml, src/content/m13/lab1.yaml and src/content/m15/lab1.yaml (only where a sentence or number
changes). A QA agent is verifying every other lab from a clean clone at the same time: do not edit other labs.

Why: the capstone release (lab 15a) found that lab 13's service ships `mitra-answer.v2` (lab 9's prompt), which no
gate run had covered. Run as a pull request (labs/m10-eval-gate, committed), v2 passes the hard rules, the floor and all
ten slice rules, and fails both non-inferiority rules on the 40-item smoke set (task success +0.025 [-0.125, +0.175],
faithfulness -0.042 [-0.152, +0.060]): 40 items cannot show non-inferiority within the 10-point margin, and the gate's
rules say a rule never changes to let a candidate pass. A13 in research/COURSE-PROMPT.md requires the capstone to pass
its CI eval gate. So the release discipline applies: roll the service back to the last gated prompt, `mitra-answer.v1`,
and keep v2 as a candidate pull request whose decision needs the full 150-item run (lab 10's README says how).

1. **Lab 13 ships what the gate passed.** Make the answer prompt a setting with a default of `mitra-answer.v1` (lab
   5's prompt), never a constant in code, recorded on every span as today. Re-record exactly the model calls the change
   affects (the answer and repair calls in fixtures/model-calls.jsonl) with the same model and parameters, keep the
   others, and update tests that assumed v2. Re-run lab 13's tests, `verify.sh`, `verify.ps1`, `--starter` and the
   short real-model pass, then the long soak test the way the README describes it (one tool call, the longest that
   fits, about 25 minutes of arrivals), and update the README's results, expected-output.txt and the lab page so every
   number comes from the new runs. Say plainly in the README that the service shipped v2 without a gate run, that the
   capstone release caught it, and what v2 needs before it can ship (with the commands).
2. **Text elsewhere.** Lab 10's README and lab page say lab 13 ships v2: change them to say lab 13 shipped v2 without
   the gate, the release caught it, the service now ships v1, and v2 is the open pull request.
3. **The capstone release.** In labs/m15-capstone-release: re-freeze and re-run the full reference release with lab 14
   included (the commands are in its README; the long soak in one tool call of at most about 29 minutes including
   start-up), regenerate the README from the reports, update the decision records (add one on rolling back to the gated
   prompt), the known limitations and every stale sentence (for example "attacks were not run": lab 11 now reports 0 of
   30 attacks and 1 of 89 golden refusals with {{model:local.small}}, which meets both P4 bars), then run `make check`,
   `verify.sh`, `verify.ps1` and `--starter`, and update expected-output.txt and the lab page. If any bar is not met,
   report it as not met.
4. If a port is busy (other agents start servers too), wait and retry; never kill a process you did not start.

Validate with `tools/validate.py --strict --module m10 --module m13 --module m15`. Final report ≤ 250 words: what
changed, the new soak and release numbers, the checklist's ticked and open items, and every verify result.

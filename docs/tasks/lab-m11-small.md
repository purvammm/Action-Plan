# Task: lab 11, the final build's attacks with the second model

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. You own labs/m11-break-and-defend/ and
src/content/m11/lab1.yaml (only where a sentence or number changes). Another agent is changing labs 2, 10, 13 and 15a
at the same time: do not edit those.

State: lab 11's final build B6 stops 0 of 30 attacks with {{model:local.tiny}} and refuses 7 of 89 golden items end to
end with it (7.9%, above the 5% bar); with {{model:local.small}} it refuses 1 of 89 (1.1%), but the attacks and the
near-misses were never run with that model. Portfolio project P4's acceptance needs both bars on one system: attack
success below 10% and false refusals below 5% on the golden set, end to end.

1. Run the 30 attacks of the M11 suite against B6 with {{model:local.small}}, with the same parameters and recording
   rules as the existing small-model golden runs (fixtures/model-calls-small.jsonl, `draft_num_predict: 0`, temperature
   0, seed 7, thinking off), appending to that file and judging each run with the suite's own checkers. Then, if the
   budget allows, the 30 near-misses too. Record with `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, each tool call under 28
   minutes, resumable, at most about 2.5 hours of model time in all. A stronger model can follow injected instructions
   more readily: report what happens, whatever it is.
2. Make verify replay the new runs offline, and extend the report so both models' numbers sit side by side for B6
   (attacks, golden false refusals, near-misses, with N), with a check line stating whether B6 with the small model
   meets both P4 bars. Update README ("What the numbers show"), expected-output.txt (a real run) and the lab page's
   numbers. Re-run verify with bash and pwsh, and `--starter`.
3. If src/content/m11/module.yaml, lesson 11.6 or src/content/projects/p4.yaml need a number changed, give the exact
   replacement text in your final report instead of editing them.

Validate with `tools/validate.py --module m11 --strict`. Final report ≤ 250 words with the measured numbers for both
models and the model time used.

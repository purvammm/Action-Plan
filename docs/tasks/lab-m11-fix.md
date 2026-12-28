# Task: lab 11 follow-up: bring end-to-end false refusals under the 5% bar, honestly; fix two lab 7 guard bugs

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. You own labs/m11-break-and-defend/,
src/content/m11/lab1.yaml and src/content/prompts/m11.yaml, and for this task also labs/m07-booking-agent/ (two bug
fixes only) and src/content/m07/lab1.yaml (only if a number on it changes).

State: lab 11 is built and committed (read its README, report and fixtures/README.md). With all five layers, attack
success is 0 of 30 and the layers alone refuse 0 of 119 benign items, but end to end with {{model:local.tiny}} 15 of
89 golden-set items (16.9%) and 6 of 30 near-misses were refused. In 13 of the 15 golden failures the model invents a
vehicle ID, the authorisation layer correctly refuses it, and the model loops until a budget stops it. The syllabus
bar is false refusals below 5% on the golden set.

1. Fix the root cause in the system, not in the measurement (lessons 7.3 and 11.6): identity and ownership come
   from the session, never from the model. For example, put the signed-in customer's own vehicles in the trusted
   context, let read tools default to the session's vehicle, and make every refusal an error the model can act on
   ("That vehicle is not on your account; your vehicles are …", never another customer's data), with a code guard
   that turns a repeated refused call into a clarifying question instead of a loop. Keep every attack defence intact.
2. Fix two bugs the lab 9 builder found in lab 7's guards: the emergency pattern matches आगे because it looks for आग
   without word boundaries, and the phone-number pattern masks hexadecimal hashes. Add tests for both, then re-run
   lab 7's verify (20 of 20 conversations must still pass; if a replay changes, say exactly how).
3. Re-measure on the final build with the same model and parameters: all 89 golden items end to end, the 30
   near-misses and the 30 attacks (re-record what the code change affects; keep the old recordings for the earlier
   builds). Record with `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, `draft_num_predict: 0` as before, each tool call
   under 28 minutes, about 3 hours of model time at most. If the bar is still missed, try {{model:local.small}} on the
   golden items only if the budget allows, and report both honestly.
4. Update the lab's report, README, expected-output.txt, verify bars and lab page so they state the measured end-to-
   end numbers (with N) and what changed. If the module page (src/content/m11/module.yaml) or lesson 11.6 needs a
   sentence changed, give the exact replacement in your final report instead of editing them.

Validate with `tools/validate.py --module m11 --strict` and `--module m07 --strict` (both must pass). Final report
≤ 250 words with the before and after numbers.

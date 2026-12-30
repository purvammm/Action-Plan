# Task: P4 integrity fixes: llmkit's rules placement, lab 13's soak pricing, and gating the prompt that ships

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. For this task you own labs/m02-llmkit/,
labs/m13-ship-it/, labs/m10-eval-gate/ (only what part 3 needs), labs/m15-capstone-release/ (only part 4) and the lab
pages src/content/m02/lab1.yaml, src/content/m10/lab1.yaml, src/content/m13/lab1.yaml and src/content/m15/lab1.yaml
(only where a sentence or number changes). Another agent is re-recording lab 11 (labs/m11-break-and-defend) at the same
time: do not edit lab 11.

1. **llmkit sends system rules as top-level `instructions`** (labs/m02-llmkit/solution/src/llmkit/adapters/openai.py).
   The course's fact `openai.instructions` (src/content/facts/providers.yaml) says that from GPT-6.2 on, `instructions`
   are appended after `input` and billed at the uncached rate even on a cache hit, so reusable rules belong in the first
   `developer` message; lessons 2.3 and 2.5 teach exactly that, and lab 12b priced triage at USD 10.11 per 1,000 with
   `instructions` against 1.06 with a developer message. Send the rules as the first input item with role `developer`
   (developer messages from the request follow it). Update lab 2's contract tests, regenerate `starter/` with its
   `tools/make_starter.py`, and fix any README, lab page or comment that says `instructions` carries the rules. Find
   every other lab or test that depends on the old shape (for example labs/m13-ship-it/tests/test_hosted.py) and update
   it. Re-run lab 2's verify (bash and pwsh) and the verify of every lab you changed.
2. **Lab 13's soak test prices with the wrong policy**: labs/m13-ship-it/solution/pravah_ship/soak.py (about lines
   561 and 562) reads lab 13's own router-policy.yaml and ignores `PRAVAH_ROUTER_POLICY`. Use the same policy resolution
   as the service, add a test, regenerate the starter if the file is in it, re-run lab 13's verify (bash and pwsh).
3. **The gate does not cover the prompt that ships.** Lab 13's service answers with `mitra-answer.v2` (lab 9's prompt:
   lab 5's v1 plus the script rule, whole table rows and totals), but lab 10's gate only ever ran `mitra-answer.v1` and
   the hotfix. Run lab 10's gate on v2 exactly as a pull request that changes `release.toml` would: the same 40-item
   smoke set, the same generator and judge with the same parameters, the stored v1 baseline. Record the new model calls
   with `WITH_OLLAMA_PRIVATE=1 with-ollama ...` (each tool call under 28 minutes, resumable) into lab 10's fixtures by
   appending, leaving every v1 and hotfix record unchanged, and add the v2 run to lab 10's README and expected output
   as a third reference result. If v2 fails a rule, do not change the prompt or lab 13: report which rules failed with
   their intervals, as a release blocker the gate caught, and propose the fix in your final report.
4. **Lab 15a gates the shipped prompt.** Change labs/m15-capstone-release so that its release runs lab 10's gate on the
   prompt lab 13 actually ships (read it from lab 13, never a constant), keeps the hotfix run as the planted
   regression, and reports both. Run its tests and its unit-level checks, but do not run the full release or re-freeze
   the reference release: the next batch does that after lab 11 is re-recorded. Say in your report exactly which
   commands re-freeze and re-run it.

Validate with `tools/validate.py --strict --module m02 --module m10 --module m13 --module m15`. Final report ≤ 250
words: what changed, every verify result, the v2 gate result rule by rule, and anything you could not do.

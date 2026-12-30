# Task: finish the RAG step-through recording and the stepper region

Read docs/AGENT-BRIEF.md and docs/WIDGET-BUILDER-BRIEF.md and follow both. You own src/widgets/ragstep.js(.css),
research/recordings/ragstep.json, research/scripts/record_ragstep.py and tests/unit/widgets/ragstep.test.mjs (and the
tracer's files only if the stepper change below affects them).

State: the ragstep widget (A8 item 5, lesson 6.1) is committed, but 11 of its 31 question-variants show retrieval stages
only, because the first builder's model budget ran out when the shared CPU was decoding at 0.4 to 2 tokens a second.
The widget labels them; the B8 rule "no placeholders" means they must be finished.

1. Record the missing answers and judge verdicts for those 11 variants with exactly the model, prompts and parameters
   the other variants used (qwen3.5:4b through Ollama, temperature 0, seed 7, thinking off; lab 6's answer prompt and
   pinned judge), reusing lab 5's and 6's recorded answers wherever the request is identical, through the script's
   resumable path. Use `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, keep each tool call under 28 minutes and stay within
   about 1.5 hours of model time. Keep the recording under about 150 KB; the script must regenerate the file byte for
   byte without model calls afterwards.
2. Remove the "not recorded" path from the widget once every variant is complete (keep a defensive message only for a
   corrupt recording), and make sure every variant shows where it changes recall, citations or the judge's verdict.
3. The integration agent changed `ctx.ui.stepper` (src/app/34-practice.js): its keyboard shortcuts now act only on its
   own controls or on a `region` element passed in its options. Pass the widget's stage list as `region` so ArrowRight
   steps through the stages again; check the tracer the same way.
4. Re-run the unit tests, `tools/validate.py`, and a Playwright check of #/learn/m06/l1 and #/practice/sim/ragstep at
   1440×900, 390×844 and 320 px wide, light and dark, keyboard only, zero console errors.

Final report ≤ 250 words with the model time used and the recording size.

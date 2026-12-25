# Brief for widget builders

You build one or two interactive simulators (A8): plain JavaScript in `src/widgets/<id>.js`
(+ optional `src/widgets/<id>.css`), the data it replays in `research/recordings/<id>.json`, and
the script that recorded that data from real runs, `research/scripts/record_<id>.py`. Read
`docs/AGENT-BRIEF.md` first and follow it.

## Read before building

1. `research/COURSE-PROMPT.md` A8 (your widget's spec is binding), B5 (simulator controls:
   play, pause, step, reset, speed, keyboard, reduced motion, every step explained in words),
   B7 (look, accessibility, both themes, 320 px), A13 (recordings carry model ID, parameters
   and date; one script regenerates them).
2. `docs/APP-ARCHITECTURE.md` (the widget contract: `GA.widgets.register(id, {title, summary,
   mount(el, ctx)})`, `ctx.data`, `ctx.matrix`, `ctx.facts`, `ctx.state`, `ctx.ui.stepper`,
   `ctx.ui.tabs`, `ctx.fmt`, `ctx.announce`, `ctx.reducedMotion`).
3. The two finished widgets as exemplars: `src/widgets/tokeniser.js`, `src/widgets/sampling.js`,
   `src/widgets/m01-widgets.css`, `research/scripts/record_m01_widgets.py`,
   `research/recordings/*.json`.
4. The lesson(s) that embed your widget (`{{widget:<id>}}` in `how`) so the widget teaches what
   the lesson says, and the lab whose code produced the numbers if your recording comes from one.

## Rules

- No network, no libraries, no `eval`; everything inline in the single HTML file. Keep the
  recording small (aim under 150 KB; the whole app must stay within its size budget) and the JS
  readable. Use CSS variables from `src/styles.css` so both themes work; text at least 12 px;
  readable at 320 px; keyboard operable with visible focus; ARIA labels; announce results with
  `ctx.announce`; respect `ctx.reducedMotion`.
- Real data: recordings come from real runs in this sandbox (local models through Ollama, real
  embeddings, real judge outputs), labelled in the UI with model ID, parameters and date. Simulated
  behaviour (only the prompt-injection challenge) is labelled "Simulated" on every level.
- Prices, model IDs and limits come from `ctx.matrix` and `ctx.facts`, never literals.
- Auto-checked tasks inside the widget record their result in `ctx.state` (tiny).
- Pure calculation code that a test can check (cost arithmetic, memory formulas, statistics) goes
  in a small function block that the widget also exposes for tests; add a Node unit test under
  `tests/unit/widgets/<id>.test.mjs` with worked examples.

## Check before you finish

```bash
cd /projects/sandbox/Action-Plan && source /root/.cache/tools/env.sh
/root/.cache/venvs/course/bin/python research/scripts/record_<id>.py      # regenerates the recording
/root/.cache/venvs/course/bin/python tools/build.py --out /root/.cache/preview/<id>.html
node tests/unit/widgets/<id>.test.mjs
```

Open the preview headless with Playwright (`NODE_PATH` is set by env.sh) on the lesson that embeds
the widget (`#/learn/mNN/lK`) and on `#/practice/sim/<id>`, at 1440×900 and 390×844, light and
dark; zero console errors; operate it with the keyboard; take screenshots for yourself.

## Final report (≤ 250 words)

Files, recording size and how it was produced (models, parameters, date), checks run, anything
that differs from A8, and changes you need from the integrator.

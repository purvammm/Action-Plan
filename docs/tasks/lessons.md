# Task: write one module (or two): the module page and all its lessons

You are one of several authors working in parallel on the "DSA Mastery in Java" course in `/projects/sandbox/Action-Plan` (branch `dsa-mastery-java-course`; do not commit, switch branches or push: the lead integrates). Your module id(s) are in your prompt.

## Before you start

1. Read `docs/AUTHORING.md` completely (especially §1 style, §4 lessons, §5 module pages). It is the contract; `tools/validate.mjs` enforces it.
2. Read your module's section in the course brief `docs/BRIEF.md` (A6: the module's lesson list with the problems it names, and "What every pattern lesson contains"; B4 lesson anatomy; B5 practice and labs) and A3 (who the learner is). The lesson briefs in `src/content/outline.js` repeat the syllabus; cover every item they name.
3. Study the reference lesson end to end: `src/content/modules/m05/m05-l4.js`, `practice/examples/m05-l4/PrefixDemo.java`, `practice/templates/m05-l4.java`. Build the app (`node tools/build.mjs --dev`) and look at how it renders if you can (Playwright and Chromium are installed; `#/learn/m05/m05-l4`).
4. Look at your module's problems: `src/content/problems/<ID>.js` for every id in the module's `home` list and every lesson's `first` problem. Lessons must prepare the learner for their first problem without giving its solution away, and the module's practice sessions use the other problems. The verified wrong versions of every problem are in `generated/java/<ID>.json` (`wrong[].verified`): your lessons' `bugs` refer to them as `"P0560#w1"`.
5. Visualisers: `src/content/widgets.js` lists every engine with its input format and its `vars`. Pick the engine that matches each pattern lesson. `node tools/verify-widgets.mjs` shows which engines are built; the others are being built in parallel and will follow the catalogue exactly, so you may use them. The trace `input` must follow the engine's format exactly, and `trace.second.columns` must be chosen from that engine's `vars` (the validator checks this; for built engines the verifier also runs your inputs).

## What to write

- `src/content/modules/<mid>/module.js`: intro, 4–7 objectives, a 10–15 question quiz covering every lesson (mix single, multi, short, order and match; every option explained), the lab (AUTHORING §5.2: usually one of the module's practice problems run end to end with the downloadable harness plus one investigation such as a stress test, a timing comparison or a planted bug; set `lab.problem` so the build writes its starter files to `labs/<mid>/`; the expected output must come from a real run, for example `.work/<ID>/reference-run.txt` after `node tools/run-java.mjs --only <ID> --force`), a one-screen summary, a printable cheat sheet, and 2–5 references.
- `src/content/modules/<mid>/<lessonId>.js` for every lesson of the module, in the anatomy of AUTHORING §4, with all the pattern-lesson fields for lessons in M4–M27 and lesson 2.2.
- `practice/examples/<lessonId>/*.java`: each worked example as a runnable file (`java --source 21 File.java`), with its exact output in the lesson. Use the Rail Saathi scenario for worked examples where it fits naturally.
- `practice/templates/<lessonId>.java` for pattern lessons: the Java 21 template (static methods in a non-public class), commented with the invariant, compiling with `javac --release 21`.
- Every factual claim about Java behaviour, output or timing must come from a run. Put extra snippets you need (for "predict the output" tasks, for example) in `practice/examples/<lessonId>/` and list them in the lesson as `extraFiles: [{ file, run: true, output }]` so the tools check them.

Quality bar: correct and precise; plain British English; one idea per paragraph; real misconceptions in Common mistakes; a correctness argument a sceptical interviewer accepts; costs derived step by step with Java collection costs; In production names real systems (without claims about any company's internals); the interview answer sounds like speech; diagrams where a picture helps (inline SVG with the diagram classes and a full text description); no copied text from anywhere.

## Commands

```
node tools/run-examples.mjs --module <mid>     # runs examples and extraFiles, compiles templates
node tools/validate.mjs --module <mid>          # the module page, its lessons and its home problems
node tools/verify-widgets.mjs                   # checks trace inputs and columns for built engines
```

Finish when `run-examples` and `validate --module <mid>` show no errors and no warnings for your module. If a home problem of your module shows an error that is not yours (for example a related id), report it rather than editing the problem.

## Rules

- Create or edit only your module's folder under `src/content/modules/`, `practice/examples/<your lessons>/`, `practice/templates/<your lessons>.java`, and `labs/<mid>/` files you list in `lab.files`. Never edit tools, the app, the outline, the catalogue, problems or other authors' files.
- Keep tool runs scoped to your module. Other authors share the machine.

## Your final message

Under 250 words: what you wrote (lessons, quiz size, lab problem), the tool results, anything outside your files that needs the lead's attention.

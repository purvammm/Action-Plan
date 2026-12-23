# Guide for module authors

You own one module: `src/content/modules/mNN.yaml`, its lab folder(s) under `labs/`, and (if named in your task) one checkpoint file `src/content/checkpoints/cpN.yaml` with its folder under `labs/checkpoints/`. Read `src/AGENT-BRIEF.md` first.

## What "done" means

- Every lesson in your module (ids and order from `src/content/course.yaml`; lessons paired in one session are the 30-minute ones) is fully written in the 12-part anatomy, to the standard of `src/content/examples/golden-lesson-l6.2.yaml`. A 30-minute lesson is shorter, not thinner: fewer words, same parts.
- Each lesson's `how` is precise and complete for the syllabus bullets in the brief (A6). Cover every bullet listed for the lesson; if research shows a better structure, you may reorder within the module, but keep the lesson ids and say what you changed in your report.
- At least one diagram in most lessons (architecture, flow, sequence, layers). Look at each one with `node tools/preview.mjs diagram <id>` and fix overlaps or cramped labels.
- A worked example with **real recorded output** in every lesson. Prefer `kwok` for anything the API server, scheduler or controllers do; `tools` for client-side tools; `kind`, `docker`, `host` or `kubeadm` for real container behaviour (recorded in CI later, so make the commands deterministic, idempotent and quick, and keep prose independent of values that change between runs). Use tabs when two views teach more than one. Use `run: none` only when nothing can run it.
- Try-it tasks: 2–4 per 60-minute lesson, 1–3 per 30-minute lesson, mixing types. Prefer automatically checked types (`predict`, `choose`, `fill`, `command`, `order`, `yaml` with `checks`). Use `fixbug` only for open answers, with a self-check list.
- 3–6 common mistakes, an "In production" section with trade-offs, cost and security, a "Go deeper" section, a 30–45-second interview answer (80–130 words) with exactly two follow-ups, a one-line recall, 2–4 flashcards, exactly 3 quick questions and 1–3 official references.
- Module extras: intro (with the SeatSaathi story beat), 4–7 objectives, a 12–15 question quiz using at least three question types (every option explained), a one-screen summary, a module cheat sheet (commands and fields), 2–5 references.
- Lab(s): the page data in the module file **and** the folder with `README.md`, `starter/`, `solution/`, `verify.sh`, `verify.ps1`, `expected-output.txt`, `cleanup.sh` (and `kind-config.yaml` for kind labs; `break.sh`, sealed `answers.md` and `unseal.sh` for break-fix labs). Follow `labs/INFRA.md` exactly (`../infra/lib.sh`, `../infra/kind-up.sh`, `../apps/build-images.sh`, image names from SCENARIO.md). The solution must pass `verify.sh`. Check every script with `bash -n`. CI will run `solution` and `verify.sh` on Ubuntu 24.04; write them to pass first time. Record a realistic `peakMemory` estimate and say it is an estimate until CI measures it (for example "about 3 GB (estimate; CI measures it)").
- Embed simulators where they teach better than text, with `{{widget:NAME}}` or `{{widget:NAME:PRESET}}` on its own line inside `how` (names and presets are listed in `src/APP-SPEC.md`). Do not invent other names or presets.
- `node tools/validate.mjs --module mNN --manifests` ends with `OK`; `node tools/examples.mjs list --module mNN` shows every kwok/tools example as `recorded`. Read each recorded output and make sure your `after:` text matches what actually happened.

## Process

1. Read the brief, SCHEMA, SCENARIO, versions, golden lesson, INFRA and your syllabus section in `research/prompt-04-docker-kubernetes.md`.
2. Check fast-moving facts for your module on official docs (kubernetes.io, docs.docker.com, project docs, release notes). Use `kubectl explain` on the 1.38 API server for field names and defaults: `tools/kwok/with-cluster.sh --nodes none -- kubectl explain pod.spec.containers.lifecycle --recursive`.
3. Write the module file lesson by lesson. Validate after each lesson (`node tools/validate.mjs --module mNN`); errors about lessons you have not written yet are expected until the end.
4. Record examples (`node tools/examples.mjs run --module mNN`), read the outputs, adjust prose.
5. Write the lab folder(s) and checkpoint (if yours).
6. Final validation with `--manifests`, preview diagrams, build, then report.

## Quality checklist for every lesson

- Would a senior platform engineer sign off every sentence? No hand-waving, no wrong defaults, no outdated flags.
- Does it say what breaks in production and how you would notice it at 2 a.m.?
- Does the example show something the learner could not easily guess, and does the `after:` text point at it?
- Is every term defined at first use? Is anything a simplification, and is it marked as one?
- Does the interview answer sound like a person talking (first person, plain, specific), and do the follow-ups match what interviewers ask next?
- Are the try-it tasks answerable from the lesson, with the answer committed before the reveal?

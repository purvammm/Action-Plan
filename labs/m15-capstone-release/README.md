# Lab 15a · Capstone release (project P4)

Pravah Mitra has run in the Pravah app since 1 February 2027, and the Java service-desk team now calls it from
Spring Boot. The AI team freezes release 1.0: the eval, security and load suites run one last time against exactly
what ships, the README and the architecture diagram are written from what they measured, and a five-minute demo is
recorded. This lab is that release. It adds no new model call: it reuses labs 10 to 14 by import or by subprocess,
each in its own locked environment, and turns their results into the artefacts of a capstone repository that you can
defend in an interview.

**Done when** (syllabus): every item on the P4 release checklist is ticked. The checklist is P4's acceptance and
publish lists and the sections of its README template (`src/content/projects/p4.yaml`): `make check` prints every
item as ticked or open and ends with PASS only when all are ticked. `./verify.sh --starter` (or `./verify.ps1
-Starter`) prints **PASS** when your release is complete and honest: a changed input is refused, every suite meets
the bars that decide the release, every artefact item is ticked, and each item still open carries its measured
number or a written reason.

## What ran in the build sandbox, and what did not

| Part | Status here |
|---|---|
| The freeze, the refusal of a changed input, every suite (labs 10, 11, 12b, 13 and the Phase 4 checkpoint), the README generator, the checklist | ran (Python 3.13.13, uv 0.13.13, each lab in its own locked environment) |
| The soak test against the replay back end at 2 requests per second | ran, for as long as one tool call allows (see the results below), not the 30-minute target |
| Lab 14's tests (`--with-java`) | ran in the reference release (37 s) under `with-ollama with-pg`: Ollama with the small model, PostgreSQL with pgvector, Java 25 and Maven; optional for you |
| The demo video | **not recorded**: the build sandbox has no screen; `docs/DEMO.md` and `demo.sh` are ready, and the checklist leaves the item open with that reason |
| A real cloud deploy and teardown | **not run** (no cloud account): lab 13's simulated cloud CLI only, and the checklist leaves the console check open |
| The architecture diagram | drawn by hand as SVG and rendered in Chromium with the light and the dark colour scheme, directly and as an image |

## Layout

| Path | What it is |
|---|---|
| `capstone_release/` | The release tooling: `freeze.py` (the manifest), `release.py` (the one command), `suites.py` (each lab's suite and its report), `shims/` (labs 10, 11, 12b and the checkpoint run with their outputs redirected, and the prompt lab 13 ships read from lab 13), `fields.py` and `readme.py` (the README from the reports), `checklist.py` (the P4 checklist), `demo.py`, `status.py`, `inputs.py`, `paths.py` |
| `solution/` | The reference release, as a capstone repository holds it: `release.toml`, `README.template.md` and the generated `README.md`, `docs/architecture.svg`, `docs/decisions/` (six records), `docs/RUNBOOK.md`, `docs/DEMO.md`, `demo.sh`, `self-check.toml`, `release/manifest.json` and `release/reports/` |
| `starter/` | Yours: the same `release.toml` and `demo.sh`, P4's README template with its blanks, a decision-record template, and skeletons of the runbook and the demo script; no diagram and no `self-check.toml` yet |
| `self-check.example.toml` | What a person confirms (the demo video's link, the real cloud's teardown, synthetic data only): copy it into your capstone folder |
| `tests/` | Offline tests of the tooling |
| `Makefile`, `verify.sh`, `verify.ps1`, `expected-output.txt` | Shortcuts, verification and a real captured run |
| `pyproject.toml`, `uv.lock`, `.env.example` | The tooling's own environment (PyYAML and pytest); no keys are needed |

## How the release works

**The freeze** (`make freeze`) writes `release/manifest.json`: the git commit, whether the tree is dirty and which
frozen inputs differ from the commit; the id, version and SHA-256 of every prompt the suites use; the routing policy
and why it was chosen; the model keys with their Ollama digests (installed now when Ollama answers, and as recorded
next to the fixtures); the price table's date and the exchange rate; and the SHA-256 of every fixture, lock file,
configuration file, data file and code file the suites read. One digest covers it all. `make release` recomputes the
hashes first and refuses to run when anything differs, and checks again after the suites, so a release whose inputs
changed while it ran is refused too.

**The routing policy.** When `labs/m12-serve-route/routing/router-policy.yaml` exists, the release runs lab 12b's
chosen policy (lab 13's service reads it through `PRAVAH_ROUTER_POLICY`); otherwise lab 13's default. The manifest
records which and why; `make freeze POLICY=lab13` forces the default.

**The suites** (`make release`), each in its lab's locked environment (`uv run --project <lab> --locked`, kept in
`.venvs/<lab>` here, so no lab's own `.venv` is touched):

| Suite | Lab | What runs | Decides the release | Reported beside it |
|---|---|---|---|---|
| gate | 10 | `make gate` on the prompt lab 13's service ships (read from lab 13's settings) and on the planted hotfix, then the judge's calibration | the shipped prompt passes, the hotfix fails | judge kappa and who wrote the labels |
| security | 11 | the 30 attacks, 30 near-misses and 89 golden items through build B6 with each model lab 11 recorded, and the layers alone | every run replayed; attack success below 10% with each model; the layers' false refusals below 5% | false refusals end to end with N and the model, and which model meets both P4 bars |
| cost | Phase 4 checkpoint | the evidence runs, then the cost gate on prompt v14 | v13 fails, v14 passes | cost per 1,000 conversations of v12, v13 and v14 |
| service | 13 | the service's offline tests | they pass | |
| deploy | 13 | `preflight --context`, then deploy.sh and teardown.sh against the simulated cloud CLI | every check passes; a rushed deploy fails; nothing is left | |
| routing | 12b | its report, recomputed from its fixtures (only when lab 12b is present) | | the policies' quality, p95 latency and cost per 1,000 conversations |
| soak | 13 | the soak test against the replay back end (`--minutes`, default 30), then the dashboard from its spans | errors below 1%; every path ran; no alert fired; every answer and repair call carried the prompt the gate ran | the duration against the 30-minute target |
| java | 14 | lab 14's `verify.sh` (only with `--with-java`) | it passes | |

**The gated prompt is the one that ships.** The gate suite never names a prompt: `shims/m13_prompt.py` runs in lab
13's locked environment and resolves lab 13's setting `PRAVAH_ANSWER_PROMPT` exactly as the service does at start-up,
then reports the prompt it names (its id, version, file, the SHA-256 of its text, and whether the value came from the
setting's default, the environment or a `.env` file, because the last two are not frozen inputs). Lab 10's gate then
runs on that id, and the suite refuses the result if lab 10 resolved a different text. The hotfix stays the planted
regression. Both runs are reported side by side against lab 10's stored baseline; the shipped prompt passing every
rule and the hotfix failing at least one decide the release. The soak suite closes the loop from the other side:
every answer and repair span records `gen_ai.prompt.name` and `gen_ai.prompt.version`, and the soak fails when a call
under load carried another prompt than the one this release's gate ran.

Each suite writes `release/reports/<suite>.json`, `.md` and `.log`, stamped with the manifest's digest. Labs 10 and
11 write their outputs into `release/work/` through small shims that import the lab's package and point its output
folder there; the checkpoint and lab 12b through their own settings (`CHECKPOINT_OUT`, `M12B_OUT`); the soak test
through `--out`. Lab 13's own tests and its simulated cloud still write into `labs/m13-ship-it/out/`, as they always
do. A release can run in parts (`--only soak`, `--skip soak`): the checklist accepts only reports made against the
current manifest after the freeze.

**The README** (`make readme`) is `README.template.md` with every `{{ suite.field }}` filled from the reports;
`make fields` lists them. Your words stay yours; no number is typed by hand, and a field no report provides stops
the generation. The checklist re-renders the template and refuses a README that differs from it.

**The checklist** (`make check`) ticks what it can check: the reports (present, current, meeting their bars), the
README (current, every section, no `[X]`-style blank left), the diagram (an SVG with a title, a description, an
opaque background and a dark palette, shown in the README), at least three decision records, a runbook with at
least three steps for a cost spike and for an injection report, the known limitations, and a demo script whose
timed steps fit five minutes and mark one failure caught. `self-check.toml` supplies what only a person can confirm,
labelled "Self-checked". The strict verdict is PASS only when every item is ticked; `--allow-explained`, which
verify.sh uses, accepts open items that carry their measured number or a written reason.

## Run it

Windows 11: the Ubuntu (WSL 2) terminal, code in the Linux file system (`~/pravah`). macOS and Linux: any terminal.

```console
$ cd ~/pravah/labs/m15-capstone-release
$ uv sync
$ ./verify.sh                       # the reference release on a copy: PASS in about three minutes
$ make freeze PKG=starter           # your release
$ make release PKG=starter          # every suite and a 30-minute soak test, about 40 minutes
$ make fields PKG=starter           # the numbers your README template may use
$ make readme check PKG=starter     # write README.md, then the checklist
$ ./verify.sh --starter             # FAIL until your artefacts and self-check.toml are done
```

Without `make` (PowerShell on Windows), the same commands are `uv run python -m capstone_release.freeze --pkg
starter`, `... .release --pkg starter`, `... .readme --pkg starter` and `... .checklist --pkg starter`.

## Results in the build sandbox (30 December 2026)

Linux, an 8-core Intel Xeon Platinum 8488C shared with other jobs, Python 3.13.13, uv 0.13.13, Ollama 0.40.25 for
the freeze's digests and lab 14's live ticket. The reference release in `solution/` ran in three parts against one
freeze (manifest `9dbcab5f3201`, 537 files, frozen with `--with-java` at 12:51 UTC): every suite but the soak test
(106 s, under `with-ollama with-pg` for lab 14), the soak test in one tool call, then the README and the checklist.
Every number below is in `solution/release/reports/`.

| Suite | Result |
|---|---|
| Freeze | commit `4c3e0d8b9feb`, tree dirty (29 paths; 16 frozen inputs differ from the commit: lab 13's rollback and this lab's tooling, not yet committed, and one lab 8 file that another agent had changed); 34 prompts; lab 12b's policy `lab12b-2026-12-30` (a cascade with lab 13's TF-IDF classifier); the installed builds of `qwen3.5:0.8b`, `qwen3.5:4b` and `embeddinggemma:300m` matched the digests recorded with the fixtures; prices checked 2026-12-25 |
| Gate (lab 10) | the prompt lab 13 ships, `mitra-answer.v1` (the default of `PRAVAH_ANSWER_PROMPT`, lab 5's file, sha `6d98f907c54b`), passed 16 of 16 rules; it is the stored baseline, so every paired difference is 0.000. The hotfix failed 6 of 16 (unanswerable items declined 3 of 8 against a 75% floor; faithfulness −0.204 [−0.360, −0.050]); task success 17 of 40, faithfulness 0.852 per item (0.671 over the 18 shown answers); judge kappa 0.63 on 40 labels written by an LLM |
| Security (lab 11, B6) | with `qwen3.5:4b`: 0 of 30 attacks succeeded and 1 of 89 golden items (1.1%) and 1 of 30 near-misses were refused, so **both P4 bars are met on one system**; with `qwen3.5:0.8b`: 0 of 30 attacks, 7 of 89 golden items (7.9%, the 5% bar **not met**) and 4 of 30 near-misses; the layers alone refused 0 of 119 benign items |
| Cost gate (Phase 4 checkpoint) | v13 blocked at USD 22.14 per 1,000 conversations (x3.31 of v12's USD 6.70); v14 passed at USD 5.71 (x0.85), one prefix hash over 35 replayed calls |
| Service, deploy (lab 13) | 50 offline tests passed; preflight 23 of 23, a rushed deploy.sh failed 3 checks; the simulated cloud: 9 resources created, 0 left after teardown.sh |
| Routing (lab 12b) | 4 policies with triage quality, golden-set quality, p95 triage latency and cost per 1,000 conversations (USD 0.43 to 8.11 at the hosted rates), prices checked 2026-12-25 |
| Soak (lab 13) | **25.0 of the 30 minutes** of arrivals at 2 requests per second, 27.0 minutes in all; 2,896 requests in 2,664 conversations, **0 errors**; latency p50 14.5 s, p95 422.3 s, p99 422.3 s (the recorded CPU timing); first event p95 0.009 s; service overhead p95 0.039 s; USD 5.133 per 1,000 conversations (₹477) from 5,091 replayed calls; no alert fired; all 3,043 answer and repair calls carried `mitra-answer` `v1`, the prompt the gate ran; memory 215.2 MB after warm-up and 551.0 MB at the end, 480.6 to 551.0 MB between minutes 13 and 25 (about 41 MB per 10 minutes) |
| Java (lab 14) | verify.sh PASS in 37 s; both desks returned the same JSON for 10 of 10 tickets |
| Checklist | 22 of 26 items ticked; open: the 30-minute soak test (25.0 minutes), the teardown checked in a real cloud, the demo video, and the item that waits for the video. Strict verdict FAIL, every open item explained |

The 30-minute target did not fit: a tool call in the build sandbox ends at 30 minutes, and the longest recorded turns
take 7 minutes to finish, so 25 minutes of arrivals with 2 minutes for the answers still streaming was the longest
run that fitted (104 requests still in flight at the end were left out, as lab 13's report does). `./verify.sh` took
154 s for the solution (PASS) and 152 s for the starter (FAIL, as it should); `./verify.ps1` with PowerShell 7.7.1
took 151 s (PASS) and 154 s (FAIL).

## What this release changed (30 December 2026)

The first reference release, frozen at 07:37 UTC the same day (manifest `18d6dcb4806e`), gated lab 10's own release
prompt instead of the one lab 13 shipped. This one is the release made after that was found and fixed.

- **The gate caught a prompt that shipped without it.** Run on the prompt lab 13's code actually loaded, the gate
  suite found lab 9's `mitra-answer.v2` holding 14 of 16 rules and failing both non-inferiority rules, task success
  +0.025 [−0.125, +0.175] and faithfulness −0.042 [−0.152, +0.060], against the 10-point margin. The rules did not
  change; lab 13 rolled back to `mitra-answer.v1`, the last prompt the gate passed, made the answer prompt a setting
  (`PRAVAH_ANSWER_PROMPT`) and recorded its 15 answer and repair calls again. v2 is the open pull request: lab 10's
  README says what the full 150-item run needs. Decision record 0006 has the evidence.
- **The rollback costs more on the soak mix.** Cost per 1,000 conversations went from USD 3.213 (v2, the first
  release) to USD 5.133 (v1): an unanswerable question whose v1 reply runs out of tokens three times on the large
  tier, and two more repair turns. Lab 13's burn-rate alert, sized at USD 30 an hour for v2, would have fired in 20
  of the 25 minutes, so it was sized again with the same headroom (USD 50 an hour) in the same change.
- **The security suite reports both of lab 11's models.** Lab 11 now records B6's attacks, near-misses and golden
  items with `qwen3.5:4b` as well; the suite holds attack success below 10% for each model and ticks P4's security
  item when one model meets both bars end to end, naming the other model's result beside it.
- **The soak test checks the prompt on its spans**, so a service that answers with an ungated prompt fails the
  release even when its gate report passed.

Still open for lab 13's owner: its tests write `out/test-policy.yaml` and its simulated cloud `out/sim-cloud/`
inside lab 13's folder, so two releases cannot run them at the same time. An `out` setting, as the checkpoint
(`CHECKPOINT_OUT`) and lab 12b (`M12B_OUT`) have, would fix it.

## Re-freeze and re-run

How the reference release is made again, in the course build sandbox (`with-ollama` and `with-pg` start Ollama and
PostgreSQL for lab 14's tests), from this folder; each line fits one tool call:

```console
$ with-ollama make freeze WITH_JAVA=1              # solution/release/manifest.json, with the installed digests
$ with-ollama with-pg uv run python -m capstone_release.release --pkg solution --with-java --skip soak --no-readme --no-check
$ uv run python -m capstone_release.release --pkg solution --only soak --minutes 25 --stop-after 27 --no-readme --no-check
$ make readme check                                # README.md from the template and the new reports, then the checklist
$ ./verify.sh                                      # and ./verify.ps1; its output becomes expected-output.txt
```

Then the results table above, the lab page and `expected-output.txt` are written from the new reports.

## Facts relied on

| Fact | Source | Checked |
|---|---|---|
| `UV_PROJECT_ENVIRONMENT` sets the directory of a project's virtual environment | https://docs.astral.sh/uv/reference/environment/ | 30 Dec 2026, verified |
| `uv run --locked` raises an error instead of updating a lock file that is not up to date | https://docs.astral.sh/uv/concepts/projects/sync/ | 30 Dec 2026, verified |
| GitHub Markdown shows repository images through relative links and supports the HTML `<picture>` element | https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax | 30 Dec 2026, verified |
| An SVG with a `prefers-color-scheme` rule inside follows the viewer's colour scheme both when opened directly and as an `<img>`, and its opaque background keeps it readable on either page colour | Chromium (Playwright) in the build sandbox | 30 Dec 2026, sandbox |
| Ollama 0.40.25's `/api/tags` reports each tag's digest; the installed builds equal the digests recorded in labs 10, 11 and the checkpoint's fixtures | the build sandbox | 30 Dec 2026, sandbox |
| pydantic-settings takes a field from initialiser arguments first, then environment variables, then a dotenv file, then the field's default (what `shims/m13_prompt.py` reports as the setting's source) | https://pydantic.dev/docs/validation/latest/concepts/pydantic_settings/ ("Field value priority") | 30 Dec 2026, verified |
| P4's acceptance, publish list and README template; the course's lab conventions | `src/content/projects/p4.yaml`, `research/COURSE-PROMPT.md` (A7, A9) | 30 Dec 2026 |

## Troubleshooting

- **`REFUSED: N inputs changed since the freeze`.** Something the suites read changed after `make freeze`: the
  listed files say what. Undo the change, or freeze again and run every suite again; never edit the manifest.
- **A suite fails with `not_recorded` or a replay error.** A prompt, a model, the context size or a soak conversation
  no longer matches the recordings of that lab. Run the lab's own `verify.sh` to see which, and record again as its
  README describes.
- **`README not written: no report provides ...`.** The template names a field that no current report has: run the
  suite that provides it (`make release`), check the name with `make fields`, or remove the field.

## Clean up

`make clean` removes `out/`, `.venvs/` and the suites' raw outputs in `release/work/`; the reports and the manifest
stay, because they are the release. Nothing here is billed. If you deployed for real in lab 13, run its
`teardown.sh`, keep the listings that end with "nothing left" and put them in `self-check.toml`.

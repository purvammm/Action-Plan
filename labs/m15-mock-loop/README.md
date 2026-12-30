# Lab 15b · Mock interview loop (M15)

Pravah Mitra release 1.0 is frozen (lab 15a), and the capstone is now evidence. This lab turns it into interview
practice: a 25-minute deep dive on the capstone, the way AI-engineer loops probe a candidate's own project, and a
25-minute practical coding round drawn from it, a verifier for the citations in Pravah Mitra's answers. Both rounds
are scored on the course's eight-dimension rubric, and `score.py` turns the scores into a scorecard that names the
three weakest dimensions and links each one to the lessons, labs and question-bank ids that fix it.

**Done when** (syllabus): both rounds are scored with the rubric and the three weakest areas are linked to lessons.
`./verify.sh --starter` (or `./verify.ps1 -Starter`) prints `PASS`: `score.py`'s tests pass, your coding round
passes the interviewer's core tests with at least four tests of your own, and your score file, `scores/mine.toml`,
produces `out/scorecard.md` and `out/scorecard.json`. Then enter the same scores in the app's mock mode, so the
Progress screen's weakest areas update.

## What ran in the build sandbox, and what did not

| Part | Status here |
|---|---|
| The coding round's 22 interviewer tests and the reference's own 7 tests | **ran**: `solution/` passes all of them; the shipped `starter/` fails all 22 with `NotImplementedError` and crashes none |
| `score.py`: 38 tests, plus 6 tests that check the lab against the course content | **ran** |
| The sample score file, scored into the illustrative scorecard | **ran**: the output equals `examples/illustrative-scorecard.md` and `.json` byte for byte |
| `verify.ps1` | ran with PowerShell 7.7 on Linux, not on Windows |
| The deep dive and the coding round with a person | **not run**: a human mock cannot run in the build sandbox. The scorecard in `examples/` is labelled **Illustrative (not a real interview)**: its scores and evidence lines were written for the course. Your own scorecard is labelled **Self-checked**. |

Nothing in this lab calls a model, a database or a cloud service.

## Layout

| Path | What it is |
|---|---|
| `deep-dive/INTERVIEWER.md` | The interviewer pack for the 25-minute deep dive: timings, the question ladders for retrieval and the agent, what a strong answer cites, red flags, what to score on each dimension, running it alone, a score sheet |
| `deep-dive/CARDS.md` | The questions only, with their times, to read aloud |
| `deep-dive/EVIDENCE.md` | The capstone's numbers with their N, the kind of evidence (dev set, held out, single run, replay, simulated) and the commands that measure them again |
| `coding/TASK.md` | The 25-minute coding round: the prompt the interviewer reads, the files, the timings, the commands |
| `coding/INTERVIEWER.md` | Answers to the candidate's questions, hints, follow-ups, red flags and what to score on each dimension |
| `coding/EXPLAIN.md` | The choices a candidate should say aloud, and why (read after the round) |
| `starter/citecheck.py`, `starter/test_mine.py` | Yours: the contract and two functions to write; your own tests |
| `solution/` | The reference verifier and its own tests (not in the app's download) |
| `tests/test_citecheck.py` | The interviewer's tests: 18 core, 4 extension (do not read before the round) |
| `tests/test_score.py`, `tests/test_consistency.py` | `score.py`'s tests, and checks that the rubric, the links and the lab page match the course |
| `score.py`, `rubric.toml` | The scorer, and the rubric with its fix map (dimension to lessons, labs and questions) |
| `scores/TEMPLATE.toml`, `scores/sample.toml` | Your score file's template; the illustrative example |
| `examples/illustrative-scorecard.md`, `.json` | What `score.py` writes for the example |
| `verify.py`, `verify.sh`, `verify.ps1`, `expected-output.txt` | Verification (offline) and a real captured run |
| `INTEGRATION.md` | Changes proposed for files outside this lab (the app's mock formats and weakest areas) |

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal and keep the course in the Linux file system (`~/pravah`). macOS and
Linux: any terminal. The commands are the same.

```console
$ cd ~/pravah/labs/m15-mock-loop
$ uv sync
$ ./verify.sh                                  # the reference: PASS in a few seconds
$ ./verify.sh --round                          # your coding round's tests only (minute 23 of the round)
$ cp scores/TEMPLATE.toml scores/mine.toml     # after the rounds: fill it in
$ uv run python score.py scores/mine.toml      # out/scorecard.md and out/scorecard.json
$ ./verify.sh --starter                        # yours: FAIL until your round is coded and both rounds are scored
$ uv run python score.py --map                 # the fix map as a Markdown table
```

## The loop, about 60 minutes

1. **Deep dive, 25 minutes.** With a friend as the interviewer, give them `deep-dive/INTERVIEWER.md`; alone, follow
   its "Running it alone" section with `deep-dive/CARDS.md`, a recording and a timer. Prepare beforehand with
   `deep-dive/EVIDENCE.md` and your architecture diagram, then put both away except the diagram.
2. **Score it, 5 minutes**, with the table at the end of the pack: a score from 1 to 4 and one evidence line per
   dimension. Alone, score the recording the next day instead.
3. **Coding round, 25 minutes**, with `coding/TASK.md` and `starter/citecheck.py`. At minute 23 run
   `./verify.sh --round`.
4. **Score it, 5 minutes**, with the table in `coding/INTERVIEWER.md`. Write both rounds into `scores/mine.toml` and
   run `score.py`.
5. **Enter both rounds in the app**: Interview → Mock interviews → Project deep-dive, then Practical coding (the
   scorecard says which goes first), clicking **Next section** through to **Finish and score**.
6. **Afterwards**, read `coding/EXPLAIN.md`, finish the verifier until the core tests pass, and work through the
   scorecard's "This week" steps for the three weakest dimensions.

## How the scoring works

- **The rubric** is the course's shared one (`src/content/interview/mocks.yaml`, also the M15 checkpoint's): eight
  dimensions scored 1 to 4 with written anchors. In the coding round, "architecture" means the structure of the code,
  "evaluation plan" the tests, and "operations" error handling and limits.
- **The pass rule**, per round: an average of 3 or more with no dimension at 1, computed on integers (a total of at
  least 24 of 32), so no rounding decides a pass. The loop passes when both rounds pass.
- **The three weakest dimensions** come from both rounds together, ranked by: the lowest total across the two
  rounds; then the lower single score, because a 1 in either round blocks a pass; then the lower deep-dive score,
  because the deep dive reads every dimension in full while the coding round reads several narrowly; then the
  rubric's order, which is the order of an answer, so a gap early costs every later section. The scorecard names the
  rule that separated each tie.
- **The fix map** in `rubric.toml` links each dimension to lessons, labs and question-bank ids; the lab page shows the
  same table (`score.py --map` prints it, and a test keeps them equal). The first lesson of each dimension sits in
  the module the app's Progress screen links that dimension to.
- **The app.** The Progress screen's weakest areas read your most recent mock and list the dimensions scored 2 or
  lower. The scorecard therefore tells you which round to enter first, so the round with more low scores is the most
  recent.

## Results in the build sandbox (30 December 2026)

Linux, Python 3.13.13, pytest 9.2.0, an 8-core shared CPU.

| Measure | Result |
|---|---|
| `./verify.sh` (the reference) | PASS: score.py's tests 44 passed; the solution passes core 18 of 18 and extension 4 of 4, and its own 7 tests; the shipped starter fails all 22 with `NotImplementedError`; the sample's scorecard equals the example byte for byte |
| `./verify.sh --starter` on the unchanged starter | FAIL, as it should: core 0 of 18, 2 tests of your own (4 needed), no `scores/mine.toml` |
| How sharp the interviewer's tests are | a plain substring version of the contract passes all 18 core tests and fails all 4 extension tests; one that treats only `str.isalnum()` characters as part of a word fails just the Hindi boundary test |
| The verifier's speed | about 0.14 ms for a reply with four citations over four 189-word chunks (median of five runs of 2,000 calls) |
| The illustrative scorecard | deep dive 2.75 (not yet), coding 3.00 (pass); weakest: evaluation plan, cost and latency reasoning, retrieval and agent depth, after a four-way tie at a total of 5 settled by the deep-dive score and the rubric's order |

`./verify.sh` took 5.1 s and `./verify.sh --starter` 4.2 s on this machine, including `uv run`'s start-up;
`expected-output.txt` holds both runs and a passing `--starter` run in a copy of the lab with a finished starter.

## Cost

Free: no model calls, no API keys, no services. The cost is your time: about 60 minutes for the two rounds and their
scoring, plus about 25 minutes the next day if you score a recording. Lab 15a's release artefacts are useful
preparation but not required.

## Privacy

Recordings of yourself and your score files are personal data. The lab's `.gitignore` keeps `scores/mine*.toml` and
`recordings/` out of git; if you publish your capstone, publish the illustrative scorecard, not your own, unless you
mean to.

## Clean up

`rm -rf out .venv` removes the outputs and the environment. Delete your recordings when you have scored them, or keep
them somewhere private to compare with your next mock. Nothing runs in the cloud.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| `tomllib` is in the standard library from Python 3.11 (TOML 1.0.0), loads entries in source order, and turns a local date into `datetime.date` | https://docs.python.org/3/library/tomllib.html | 2026-12-30 | verified |
| NFKC maps U+2011 to U+2010 (not to "-"), "…" to "...", a no-break space to a space and U+095E to U+092B U+093C, and leaves curly quotes, en and em dashes and U+2212 unchanged; Devanagari vowel signs are category Mn or Mc, so `str.isalnum()` is false for them | Python 3.13.13 `unicodedata` in the build sandbox | 2026-12-30 | sandbox |
| The app's mock mode saves the eight rubric scores per mock, and the Progress screen's weakest areas read only the most recent mock's dimensions scored 2 or lower (`src/app/36-interview.js`, `src/app/33-cards.js`) | the course repository | 2026-12-30 | sandbox |
| The capstone's numbers in `deep-dive/EVIDENCE.md` | the READMEs of labs 5 to 14 and the checkpoints, lessons 6.1, 7.4, 9.4, 11.2, 11.4, 11.6 and 12.5 | 2026-12-30 | sandbox |

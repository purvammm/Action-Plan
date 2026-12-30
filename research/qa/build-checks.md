# QA part 1: the A13 build checks (30 December 2026)

A13 asks for "a build check [that] fails on any model ID missing from the matrix and on any shut-down model or retired
service (such as `gpt-4o`, the Assistants API or GitHub Models) outside 'What changed in 2026'". The check is
`tools/validate.py`, which `tools/build.py` runs on every build and which fails the build with `--strict`.

## Method

A scratch copy of the working tree (without `.git` and virtual environments) at `/root/.cache/qa1/scratch`, never the
repository. For each plant, a harness inserted lines into one file, ran `tools/validate.py --quiet`, recorded the exit
code and the errors, and restored the file byte for byte. The lesson was `src/content/m04/l3.yaml` (its `production`
prose and the `ivf-recall` example code); "What changed in 2026" was the summary of the `github-models` entry in
`src/content/changed.yaml`. Before the first plant and after the last one, the copy validated with 0 errors.

## Results

| # | Where | Planted | Should | Validator before | After the fix |
|---|---|---|---|---|---|
| L1 | lesson prose | `gpt-4o` | fail | fails (retired name; model ID in prose) | fails |
| L2 | lesson prose, code span | `` `gpt-4o-mini` `` | fail | fails (retired name) | fails (also: not in the matrix) |
| L3 | lesson example code | `MODEL = "gpt-4o"` | fail | fails (retired name; not in the matrix) | fails |
| L4 | lesson prose | GitHub Models | fail | fails | fails |
| L5 | lesson prose | "GitHub" at a line end, "Models" on the next line | fail | **passes** | fails |
| L6 | lesson prose | "Assistants" at a line end, "API" on the next line | fail | **passes** | fails |
| L7 | lesson prose | `claude-sonnet-4-5` (not in the matrix) | fail | fails | fails |
| L8 | lesson prose, code span | `` `gemini-2.5-pro` `` (not in the matrix) | fail | **passes** | fails |
| L9 | lesson prose, fenced console block | `ollama pull llama3.2:3b` (not in the matrix) | fail | **passes** | fails |
| L10 | lesson example code | `MODEL = "qwen2.5:7b"` (not in the matrix) | fail | fails | fails |
| L11 | lesson prose | `text-embedding-3-large` (not in the matrix) | fail | **passes** | fails |
| K1 | lesson prose (control) | `{{changed:github-models}}` | pass | passes | passes |
| K2 | lesson prose, code span (control) | `` `qwen3.5:4b` `` (in the matrix) | pass | passes | passes |
| K3 | lesson prose (control) | `qwen3.5:4b` without a token | fail | fails | fails |
| C1 | changed.yaml prose | `gpt-4o` | pass | **fails** ("hard-coded model ID in prose") | passes |
| C2 | changed.yaml prose, code span | `` `gpt-4o-mini` `` | pass | passes | passes |
| C3 | changed.yaml prose | GitHub Models | pass | passes | passes |
| C4 | changed.yaml prose | GitHub / Models across a line break | pass | passes | passes |
| C5 | changed.yaml prose | Assistants / API across a line break | pass | passes | passes |

Six of 19 plants behaved wrongly before the fix and none after it. A strict build of the scratch copy with L5 planted
exited 1 (`retired name 'GitHub Models' outside changed.yaml`) and exited 0 once the file was restored.

## What changed in `tools/validate.py`

1. **Wrapped names (L5, L6).** The retired-name pattern joined words with one literal space, so a name that wraps
   across two lines of a YAML block was missed. Words are now joined by `\s+`, and the error prints the name on one
   line.
2. **Code inside prose (L8, L9).** Code spans and fenced blocks inside Markdown fields were removed before the
   model-ID check and never checked at all. They are now held to the rule for code fields: any model ID must be in
   the matrix.
3. **Embedding IDs (L11).** `text-embedding-…` and `gemini-embedding-…` were not recognised as model IDs; they are now.
4. **"What changed in 2026" (C1).** A shut-down model named in plain prose there failed as a hard-coded model ID.
   In `changed.yaml` an ID that is itself a retired name is now allowed in prose, and code spans may name any past
   model, as the GPT-5 shutdown and Gemini 2.5 deprecation entries already do. A current-looking ID in plain prose
   there still needs a token.
5. **No new false positives.** An Ollama tag must start with a letter or digit, so the placeholder `qwen3.5:...` in
   lab 10's troubleshooting is not an ID, and a full stop after an ID is not part of it.

The real content passes with the new checks: `tools/validate.py` and `tools/validate.py --strict` both report 0
errors and 0 warnings for 110 sessions.

**Test:** `tests/unit/validate_checks.test.py` runs 21 cases through `walk_text` as the validator does for a lesson
and for `changed.yaml`. All pass; with the previous validator, 9 fail. `tools/test_ui.sh` (shell-owned) does not run
it yet. It needs one line: `step "validator A13 unit tests" "$PY" tests/unit/validate_checks.test.py`.

## Not covered

A13 also names labs and widgets, and the validator reads only `src/content`.

- `src/widgets/*.js` and `src/app/*.js` (29 files): one scan with the same patterns found no retired name and no
  model ID outside the matrix.
- `research/recordings/gpucalc.json` names three Hugging Face models that are not in the matrix (`Qwen/Qwen3.5-4B`,
  `Qwen/Qwen2.5-7B-Instruct`, `openai/gpt-oss-20b`). A check on recordings would fail until they are added to the
  matrix or the GPU calculator's reference models are exempted.
- Lab folders (`labs/`) are not checked. A raw scan finds over a thousand IDs, almost all in vendored virtual
  environments (`labs/m15-capstone-release/.venvs/`) and benchmark fixtures, so a lab check needs a scoped list of
  authored files.

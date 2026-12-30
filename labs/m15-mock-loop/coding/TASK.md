# Coding round (25 minutes): the citation verifier

This is what the candidate sees. The interviewer's notes are in `INTERVIEWER.md`, and the choices worth saying aloud
are in `EXPLAIN.md`: read that one only after the round.

## The prompt (read aloud by the interviewer)

> "Pravah Mitra streams an answer only after every citation in it checks out. The model replies with JSON, evidence
> first: a list of citations, each a chunk ID and a quote it copied from that chunk, then the answer. Write
> `verify_reply(reply, request, index)`. It returns one verdict per citation, in order, with a reason code, and the
> reply's status: answered, declined or withheld. The contract, the types and the reason codes are in
> `starter/citecheck.py`. You have 25 minutes, tests included. Finish the contract first; there are two extension
> rules if you have time."

The task comes from the capstone: lab 5 checks every quote before an answer is shown, and lab 13 streams an answer
only after its citations verify. Here you write the whole check yourself, with edge cases from the course's data:
tables, list markers, Hindi, superseded documents and staff-only bulletins, plus typographic quotes and dashes.

## What you have

| File | What it is |
|---|---|
| `starter/citecheck.py` | The contract in the module docstring, the types (`Chunk`, `Request`, `Verdict`, `Result`), the reason codes, and two functions to write: `normalise()` and `verify_reply()` |
| `starter/test_mine.py` | Your tests, starting with the two examples to agree in the first three minutes |

Plain Python 3.13 and its standard library, with pytest for the tests. No model, no network and no database. Do not
open `tests/` or `solution/` before the round: the interviewer runs `tests/test_citecheck.py` at minute 23.

## The 25 minutes

| Minute | Do |
|---|---|
| 0–3 | Read the contract. Ask your questions aloud. Agree the two examples in `starter/test_mine.py` with the interviewer. |
| 3–5 | Say your plan in two or three sentences before you type. |
| 5–17 | Write the core: `normalise()`, then the checks in contract order, then the status. Narrate decisions, not keystrokes. |
| 17–21 | Add a test for each edge case you have not covered, and run them. |
| 21–23 | The extension rules (E1 ellipsis, E2 boundaries), or fix what fails. |
| 23–25 | Run `./verify.sh --round`. Then talk through the complexity, the trade-offs and what changes in production. |

When time is short, cut the extension, not the tests: a smaller verifier with passing tests beats a complete one that
nobody has run (lesson 15.3).

## Commands

```console
$ cd ~/pravah/labs/m15-mock-loop
$ uv sync
$ MOCK_PKG=starter uv run pytest -q starter/test_mine.py      # your tests, as often as you like
$ ./verify.sh --round                                          # minute 23: the interviewer's tests and yours
```

On native Windows PowerShell, run `$env:MOCK_PKG = "starter"` before the `uv run pytest` line, and
`./verify.ps1 -Round` instead of `./verify.sh --round`.

## AI assistants

Some 2026 loops allow an AI assistant in coding rounds and some do not, and the rules can differ between rounds at
the same company (lesson 15.3). Agree the rule before you start. If one is allowed, write the tests yourself, ask
for one small piece at a time, and say what you checked in every piece you keep.

## After the round

1. Score the round with the interviewer (or from your recording the next day) on the eight dimensions, using the
   table in `INTERVIEWER.md`, and write the scores into your score file.
2. Read `EXPLAIN.md` and compare it with what you said.
3. Finish the verifier until `./verify.sh --round` passes the core tests, then try the extension. The score stays the
   one you earned in the 25 minutes.

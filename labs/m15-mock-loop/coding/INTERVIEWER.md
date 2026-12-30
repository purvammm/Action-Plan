# Coding round: the interviewer's notes (25 minutes)

You run the round from these notes; the candidate works from `TASK.md` and `starter/citecheck.py`. You need no
Python of your own: the answers to the questions candidates ask are below, and `./verify.sh --round` checks the code
at minute 23. Read `EXPLAIN.md` beforehand, but do not show it to the candidate.

## Before you start

- Read the prompt in `TASK.md` aloud, word for word, and start the timer.
- Agree the rule on AI assistants (allowed or not) before minute 0.
- Keep this page and a score sheet open. Note the minute of anything you want to cite when scoring.

## Answers to the questions candidates ask

Give these answers only when asked. A candidate who asks several of them in the first three minutes is showing
problem framing; note which.

| Question | Answer |
|---|---|
| Are chunk IDs case-sensitive? Should I trim them? | "Exactly as the contract says: compared exactly." |
| A decline that also cites chunks? | "Declined. Nothing is shown with it, but its citations still get verdicts for the logs." |
| Where does the role come from? Can I trust it? | "From the verified session. Treat any role other than `staff` as a customer." |
| What if the reply is not valid JSON or not the schema? | "You get the parsed object. If it is not the schema's shape, the reply is withheld with no verdicts; never raise." |
| How big are the chunks, and how many? | "Five chunks a request, a few hundred words each, and usually one to four citations." |
| Can I use regular expressions, `unicodedata`, `re`? | "Anything in the standard library." |
| Must I do the ellipsis and the boundaries? | "Contract first. E1 and E2 are for the time you have left." |
| Hindi text? | "Normalise it like the rest. The contract's rule 1 covers how it is stored." |
| Does the order of checks matter? | "Yes: the first check that fails names the reason, in the contract's order." |

## Hints, if the candidate is stuck

Give one hint at a time and note the minute: a hint is evidence for the score, not a penalty in itself.

- Minute 8 with no `normalise()`: "What do the chunk and the quote look like once the formatting is gone?"
- Minute 13 with no checks: "Could each check be an early return, in the contract's order?"
- Minute 18 with no tests of their own: "Which reason codes have no test yet?"
- A failing test they cannot explain for two minutes: "Print both normalised strings."

## Minutes 23 to 25

Ask the candidate to run `./verify.sh --round` and read out the counts (core tests, extension tests and their own
tests). Then ask one or two of these follow-ups:

1. "A quote verifies, but the answer says ₹999 where the chunk says ₹899. What now?" Listen for: a verified citation
   proves where the quote came from, not that the answer is right (lab 5 met this: RQ-015, RQ-027); check every amount,
   code and date in the answer against the verified quotes, and keep the judge for meaning.
2. "The model quotes the whole chunk every time. Is that a problem?" Listen for: a quote should pin the claim to a
   sentence; a limit on quote length (and on citations per reply), and the output tokens that whole-chunk quotes cost.
3. "Where does this run, and what does it cost?" Listen for: between generation and streaming, because the schema
   puts the evidence first (lab 13); normalising each chunk once per reply; a fraction of a millisecond against seconds
   of generation (the reference takes about 0.14 ms for four citations over 189-word chunks on the build machine).
4. "What would you log when a reply is withheld?" Listen for: the reason codes and chunk IDs, never the quote or the
   customer's text; a counter per reason; an alert when the withheld share rises after a prompt or model change.
5. "An attacker controls one of the documents. Does this check stop them?" Listen for: no; a planted chunk passes a
   provenance check. The verifier stops invented IDs, staff-only leaks and stale sources; ingestion cleaning and
   permissions stop planted text (lab 11, the Phase 4 checkpoint).

## Red flags

- Typing before asking anything, or before the two examples are agreed.
- Normalising the quote but not the chunk, or the two in different ways.
- A verifier that raises on `None`, a string or a missing key.
- Showing a partial answer when one citation fails (failing open).
- Tests only for the happy path, or no tests at all at minute 21.
- Silence for more than a minute while debugging, or blaming the contract instead of asking.

## Scoring: what each dimension means in this round

The course's rubric scores every round on the same eight dimensions. In a coding round, "architecture" is the
structure of the code, "evaluation plan" is the tests, and "operations" is error handling and limits
(`src/content/interview/mocks.yaml`). A round passes at an average of 3 or more with no dimension at 1.

| Dimension | A 3 in this round | A 4 adds | A 2 or a 1 |
|---|---|---|---|
| Problem framing | agreed the signature and the two examples, and asked at least two questions before typing | surfaced a hidden requirement (Hindi storage, ellipses, a number inside a number) and agreed what "done" means (the core first) | 2: one question, then typing; 1: typing at once |
| Architecture (code structure) | `normalise()` in one place, one function or block per citation, the status decided after all verdicts, checks in contract order | small pure functions, no change to the input, each normalised chunk cached per reply, a new check easy to add | 2: one long function with normalisation repeated; 1: code that does not run |
| Retrieval and agent depth | says why the retrieved set, access and dates are checked again after retrieval, and why NFKC and casefold | explains provenance against correctness, numbers inside numbers, Hindi combining marks and the risk of an ellipsis splice | 2: plain substring matching with no idea of what it misses; 1: no idea why the checks exist |
| Evaluation plan (tests) | own tests for the two examples and at least three edge cases, written before the code for them; the core tests pass | a test per reason code and for the order of checks, and says what the tests cannot prove | 2: happy-path tests only; 1: no tests |
| Safety and privacy | fails closed (withheld) on anything unexpected; unknown roles read public chunks only | names what the check stops (invented IDs, staff-only leaks, stale sources) and what it cannot (planted text), and keeps chunk text out of errors and logs | 2: shows partial answers; 1: fails open |
| Cost and latency reasoning | states the complexity and that the check runs before streaming | puts a number on it against generation time, and normalises each chunk once | 2: "it's fast"; 1: no idea |
| Operations (errors and limits) | malformed input never raises; reasons are codes a log can count | limits on quote length and citations per reply, a log line per withheld reply without content, a metric per reason | 2: crashes on a bad reply; 1: no error handling |
| Communication | narrates decisions, explains when stuck, keeps to time | checks in with the interviewer, wraps up with trade-offs and the production twist | 2: long silences; 1: hard to follow |

Write one evidence line per dimension, with the minute where you can, for example "12:30 said 'normalise both sides
the same way' before writing the chunk cache".

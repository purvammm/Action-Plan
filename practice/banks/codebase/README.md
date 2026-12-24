# The M28 codebase round: model solution and checks

The project the learner downloads is `labs/m28/rail-saathi/` (shown on `#/codebase` from
`src/content/codebase.js`). This folder holds what must not ship with it:

- `solution/1-bug/`, `solution/2-feature/`, `solution/3-faster/`: the model solution as three
  overlays. Copy the starter, then copy each stage over it in turn.
  1. `SeatMap.release` clears `from` to `to` (exclusive end), not `to + 1`.
  2. `BookingService.bookGroup`: checks everything (size, journey, every member's fare, enough
     seats free for the whole journey) before changing anything, then sells the seats and issues
     the PNRs in order; a shared private `journey` helper holds the checks `book` already had.
  3. `BookingService` keeps a `HashMap<String, Integer>` from PNR to its index in `bookings`,
     written in one `add` method. The index stays right because bookings are never removed and a
     change of status replaces a record at the same index.
- `verify.mjs`: rebuilds the starter, each stage, and every change proposed by a scripted
  assistant reply, compiles each with JDK 21, runs the tests (and the timing harness where it
  matters), and checks every claim made in `src/content/codebase.js` and in the M28 lab. It
  writes `verify-report.md`.

Run it from the repository root (about a minute; `--no-timing` skips the timing runs):

```bash
node practice/banks/codebase/verify.mjs
```

What it checked on 24 December 2026, with Java 21.0.13:

- The starter passes 23 of 30 tests: the planted bug fails one booking test, and the six group
  booking acceptance tests fail until `bookGroup` is written.
- Stage 1 passes 24 of 30 (only the acceptance tests fail); stages 2 and 3 pass 30 of 30.
- Stage 3 prints the same timing checksum as stage 2 (`295733e0360ede0a`) and cut the busy day
  from 4.3 to 4.8 s to 0.11 to 0.16 s, between 28 and 39 times faster in four runs. The starter
  prints `9ea5d81855d14a14`, because the bug changes which seats cancellations free.
- Every subtly wrong reply's flaw was reproduced: the ten that propose a change were applied and
  broke the tests or the timing as their flaw says, and the warm-up claim is refuted by the
  doubling experiment (5.7 to 6 times the time for twice the bookings). The changes that the
  correct replies propose pass all 30 tests.

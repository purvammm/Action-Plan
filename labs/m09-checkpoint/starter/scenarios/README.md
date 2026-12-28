# Your regression scenario (task 5)

Write `M9-27R.jsonl` in this folder: one line, one JSON object in the format of
`../../../data/pravah/agent-scenarios/README.md`. Start from M9-27 in `m09-scenarios.jsonl` (keep its persona, context,
tools, turn and scripted approval), give it a new `id` and `title`, and add trajectory checks to its `expect`:

- a successful `find_slots` call for `HYD-KDP` (`calls_required`);
- at most three `find_slots` calls (`max_calls_per_tool`);
- a `water_ingress` ticket with E-17 (`calls_required`, and `writes` for one ticket);
- the booking only after the approval card (`approvals_required` for `book_slot`, and `writes` for one booking).

`python -m checkpoint.run before` and `after` pick it up from here, so the before-and-after table compares the same
three scenarios. `python -m checkpoint.grade` checks the four trajectory checks.

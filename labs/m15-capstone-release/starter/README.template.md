<!--
Your capstone README, from P4's README template. `make readme` turns this file into README.md; never edit README.md.
- Every number comes from a report: replace each [X], [N], [date] and [policy] in the table with a field, for example
  {{ soak.p95 }}, {{ security.attacks }} or {{ gate.kappa }}. `make fields` lists every field with its value.
- Write the words yourself: the summary, one paragraph per component under the diagram, each decision with its
  evidence and a link to its record in docs/decisions/, the first three checks of each runbook procedure, and what
  still fails. {{ release.unmet }} lists the bars this release did not meet.
- `make check` finds every blank you have not filled yet.
-->
# Pravah Mitra in production

A support and service-booking assistant for a fictional electric-scooter maker: grounded answers, an MCP booking
agent with approval, a fine-tuned intent router, CI eval gates, guardrails and traces.

## Results

| Measure | Value | How measured |
|---|---|---|
| Faithfulness / task success | [X] / [X] | [N]-item golden set, judge kappa [X] |
| Attack success / false refusals | [N] of 30 / [N] of [N] | M11 suite, golden set |
| p95 latency | [X] s | 30-minute soak at [N] requests per second |
| Cost per 1,000 conversations | ₹[X] ([policy]) | three routing policies, prices checked [date] |
| Errors in the soak test | [X]% | |

## Cost model

[How cost per 1,000 conversations is computed: the tokens, the tiers, the dated prices, the three routing policies]

## Architecture

[Diagram, then one paragraph per component]

## Decisions

- [Decision]: [evidence] ([link to decision record])

## Runbook

- Cost spike: [first three checks]
- Injection report: [first three checks]

## Known limitations

- [What still fails]

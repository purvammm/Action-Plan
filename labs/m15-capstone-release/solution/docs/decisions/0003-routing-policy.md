# 0003 · The routing policy: lab 12b's recommendation, with lab 13's TF-IDF classifier

Status: accepted for release 1.0 (30 December 2026)

## Context

Every customer turn needs a path (the grounded answer, the booking agent or a hand-over) and a model tier (small or
large, priced as the course's low and balanced hosted tiers). Lab 12a tuned a small model to classify Pravah's tickets
into 12 intents. Lab 13's service shipped lesson 12.7's TF-IDF classifier in its place, inside a cascade: the small
tier when the classifier is sure, the large one when it is not. Lab 12b measured routing policies on the test tickets
and the golden set and wrote its recommendation in lab 13's schema, `labs/m12-serve-route/routing/router-policy.yaml`,
so that it drops into the service without a code change.

## Decision

Run lab 12b's recommended policy: the cascade with lab 13's TF-IDF classifier and lab 13's thresholds (the intent's
path at a probability of 0.35 or more, the small tier at 0.5 or more), with the rules first for emergencies and for
messages that name the customer's own records. The policy is a file that the freeze fingerprints; the tuned router
stays out of the request path.

## Evidence

- Lab 12a: the tuned model did not beat the same base model prompted few-shot on 240 held-out tickets, −0.017
  macro-F1 with a 95% interval of −0.080 to +0.044, against the +0.10 its rule asks for
  (labs/m12-small-model/README.md).
- Lab 12b, lab 13's path decision on the 240 test tickets: the tuned router put 80.8% on their right path and TF-IDF
  81.2%. On validation the tuned router led by 92.0% to 70.0%, so the split that chose it did not predict the split
  that tested it, and it costs a model call per turn.
- Lab 12b, the answer tier on the 40-item golden smoke set with local stand-ins: the balanced tier completed 30 items
  and the low tier 17, but the low tier's stand-in is a 0.8B model, not the hosted model it is priced as.
- Lab 12b, its variants through lab 13's replay soak: the recommended policy cost USD 3.35 per 1,000 conversations
  and fired no alert; answers on the large tier cost USD 5.80 and every turn on it USD 8.17, and both fired lab 13's
  burn-rate alert, which is sized for the recommended policy (labs/m12-serve-route, its report, 30 December 2026).
  Lab 12b measured with lab 13's recordings of `mitra-answer.v2`, before the rollback of
  [decision record 0006](0006-roll-back-to-the-gated-prompt.md), which raised the recommended policy's cost and
  re-sized the alert.
- This release: the [routing report](../../release/reports/routing.md) recomputes lab 12b's numbers from its
  fixtures, and the [soak report](../../release/reports/soak.md) measures this policy's cost at the soak's load.

## Consequences

- Confident turns are answered on the small tier, and the quality gap between the tiers is measured only on
  stand-ins, which this release states as a known limitation.
- Moving answers to the large tier would raise cost per conversation by about three quarters at this load, so the
  tier, the burn-rate alert and the budget have to change together, in one reviewed change.
- Routing spends no model call: the classifier is fitted at start-up on lab 12a's training tickets.

## Revisit when

- lab 12b's hosted tiers have been measured with `--live` on the golden set, so that the tier rests on the real models;
- a tuned router beats TF-IDF on the test tickets' path decision with an interval that excludes zero;
- the share of turns the classifier is sure about drifts (`pravah.route.tier` on the spans).

# 0006 · Roll back to the prompt the gate passed

Status: accepted for release 1.0 (30 December 2026)

## Context

Lab 13's service answered with lab 9's `mitra-answer.v2`: lab 5's `mitra-answer.v1` plus a rule on the script of the
reply, whole table rows in quotes and stated totals, written for the M9 conversations. It went into the service as a
constant in code, and no run of lab 10's gate had covered it. The first reference release gated lab 10's own release
prompt, `mitra-answer.v1`, so it passed a prompt that the service did not ship. Once the release's gate suite read
the prompt from lab 13 itself, it ran v2 the way a pull request that names it would, and v2 failed.

## Decision

Ship the last prompt the gate passed, lab 5's `mitra-answer.v1`, and keep v2 as an open pull request whose decision
needs the full 150-item run. The answer prompt is now a setting, `PRAVAH_ANSWER_PROMPT`, whose default is
`mitra-answer.v1`, never a constant in code; its id is looked up in the order lab 10's gate uses, so the id the gate
passed names the same file in the service. The release gates whatever the setting names, and its soak test checks on
the spans that the answers under load came from that prompt. The gate's rules stay as they were written before any
candidate ran: a rule never changes to let a candidate pass.

## Evidence

- Lab 10, v2 run as a pull request on the 40-item smoke set (30 December 2026): the three hard rules, the
  unanswerable floor (7 of 8) and all ten slice rules hold; both non-inferiority rules fail, task success +0.025
  (95% interval −0.125 to +0.175) and faithfulness −0.042 (−0.152 to +0.060), whose lower ends are below the margin of
  −0.10. Twelve of the 40 items changed, in both directions, and GS-063 got an answer whose figures are invented
  (faithfulness 0.00) behind two real quotes that contain no number (labs/m10-eval-gate/README.md).
- This release's gate: `mitra-answer.v1`, the stored baseline, holds 16 of 16 rules, and the planted hotfix still
  fails 6 of 16 ([gate report](../../release/reports/gate.md)).
- This release's soak test: all 3,043 answer and repair calls under load carried `mitra-answer` version `v1` on their
  spans, the prompt the gate ran ([soak report](../../release/reports/soak.md)).
- Lab 13 recorded the 15 answer and repair calls of its soak mix again with v1, on the same model build with the same
  parameters, and kept the agent and translation calls (labs/m13-ship-it/fixtures/README.md). On the mix's 9
  questions, 4 answers now pass lab 5's quote check against 5 with v2. Nine questions cannot say which prompt is
  better; that is what the gate's 40 and 150 items are for.
- Cost on the same soak mix and policy, at hosted prices: USD 3.21 per 1,000 conversations with v2 (the previous
  reference release, 30 December 2026) and USD 5.13 with v1 (this release), about 60% more. Most of the rise is
  RQ-026, a question the documents cannot answer, whose v1 reply runs out of tokens three times on the large tier
  (400, 800 and 1,600 output tokens) before the fallback; RQ-006 and RQ-058 now need a repair turn. Lab 13's
  burn-rate alert, sized at USD 30 an hour for v2's cost, would have fired in 20 of the soak's 25 minutes (USD 34.5 an
  hour at the median), so it was sized again in the same change: USD 50 an hour, the same headroom over v1's cost.

## Consequences

- What ships is what the gate passed, and the traces prove it; a release whose answer spans carry another prompt than
  the gated one fails its soak suite.
- v1 has known weaknesses that the gate reports and does not hide: with the tiny generator, task success is 0.425 on
  the smoke set, Hindi questions get English replies and 2 of 8 safety-critical items get the documented steps (lab
  10's README). The rollback trades v2's unproven gains for a measured baseline.
- Cost per conversation rose, and the burn-rate alert and the budget moved with it. Capping the retries of an answer
  that is cut off before its first word would remove most of RQ-026's cost; that is a code change, and it goes through
  the gate and the cost gate like any other.
- The image holds only the gated prompt: lab 13's `Dockerfile.dockerignore` no longer lets v2 in, so the cloud cannot
  be switched to it by configuration alone.
- Pull request v2 stays open. In lab 10 it needs `make baseline SET=full`, `make record PROMPT=mitra-answer.v2
  SET=full` and `make gate PROMPT=mitra-answer.v2 SET=full` (several hours on a laptop CPU), and the hole that GS-063
  shows, a code check that every figure in a shown answer appears in one of its verified quotes, before it can be
  judged honestly.

## Revisit when

- v2, or a later version, passes the gate on the full 150-item set: then set `PRAVAH_ANSWER_PROMPT`, add the file to
  the image's allow-list, record lab 13's answer calls again and run the release;
- the gate's generator changes (the small model or a hosted one): the baseline is recorded again, and the shipped
  prompt is gated again against it.

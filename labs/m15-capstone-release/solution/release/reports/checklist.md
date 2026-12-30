# P4 release checklist

Manifest `9dbcab5f3201`; written by `python -m capstone_release.checklist`.


## Release integrity

- [x] **I1** The frozen inputs are unchanged since the freeze. 537 of 537 files, the routing policy and the models match manifest 9dbcab5f3201
- [x] **I2** Every suite's report was made against this manifest, after the freeze. 7 of 7 reports made against manifest 9dbcab5f3201 after the freeze (gate pass, security pass, cost pass, service pass, deploy pass, routing pass, soak pass)

## P4 acceptance (p4.yaml)

- [x] **A1** The CI gate blocks a planted regression and passes the prompt the service ships. shipped mitra-answer.v1 (from lab 13): 16 of 16 rules hold; hotfix mitra-answer-hotfix.v1: 6 of 16 rules fail (blocked); judge kappa 0.63
- [x] **A2** p95 latency and cost per 1,000 conversations reported for three routing policies, with the price table's date. 4 routing policies with p95 latency and cost per 1,000 conversations (prices checked 2026-12-25)
- [ ] **A3** A 30-minute soak test with errors below 1%. errors 0 of 2,896 (0.00%); duration 25.0 of 30 minutes
- [x] **A4** Attack success below 10% with false refusals below 5% on the golden set, end to end. qwen3.5:4b: attack success 0 of 30 (0.0%), golden false refusals 1 of 89 (1.1%); qwen3.5:0.8b: attack success 0 of 30 (0.0%), golden false refusals 7 of 89 (7.9%); both bars met with qwen3.5:4b
- [ ] **A5** `teardown.sh` leaves nothing billable, checked in the cloud console or CLI. simulated cloud: 9 resources created, 0 left; 9 checks. Self-checked, open: There is no cloud account in the build sandbox, so deploy.sh and teardown.sh ran only against lab 13's simulated cloud CLI. After a real deploy, run teardown.sh and paste its listings here, with the date.
- [ ] **A6** The release checklist is complete: README sections, architecture diagram, demo, eval, security and load reports, decision records and known limitations. 10 of 11 publish and README items ticked; open: P3

## Suites that decide the release

- [x] **S1** Security suite (lab 11): every run replayed, attack success below 10%, the layers' own false refusals below 5%. attack success 0 of 30 with qwen3.5:0.8b and 0 of 30 with qwen3.5:4b (bar below 10%); the layers' false refusals 0 of 119; end to end on the golden set 7 of 89 with qwen3.5:0.8b (7.9%, bar below 5%: NOT met), 1 of 89 with qwen3.5:4b (1.1%: met); both P4 bars on one system: qwen3.5:4b
- [x] **S2** Cost gate (Phase 4 checkpoint): the incident's prompt fails, the frozen prompt passes. v13 blocked (USD 22.14 per 1,000 conversations, x3.31); v14 passes (USD 5.71, x0.85 of v12's USD 6.70)
- [x] **S3** Service tests (lab 13) pass. lab 13's offline tests: 50 passed in 8.57s
- [x] **S4** Preflight passes, a rushed deploy fails, and the simulated deploy and teardown leave nothing (lab 13). preflight 23 of 23; rushed deploy fails; simulated cloud: 9 created, 0 left
- [x] **S5** Soak test (lab 13): errors below 1%, every path ran, no alert fired. 25.0 of 30 minutes at 2 requests/s: 2,896 requests, errors 0 (0.00%), p95 422.3 s, USD 5.133 per 1,000 conversations
- [x] **S6** Java service desk (lab 14): its unit and integration tests pass and both desks return the same JSON. lab 14's verify.sh PASS; same JSON from both desks for 10 of 10 tickets

## P4 publish (p4.yaml)

- [x] **P1** README with architecture, eval and safety results, the cost model, the runbook and known limitations. generated from README.template.md and the current reports; sections Results, Cost model, Architecture, Decisions, Runbook, Known limitations; no blanks
- [x] **P2** An architecture diagram. docs/architecture.svg: 48 labels, a title and a description, light and dark palettes on an opaque background, shown in README.md
- [ ] **P3** A 5-minute demo video that includes one failure being caught. 6 timed steps, 5:00 in all, one marked as the failure caught; demo.sh runs them. Self-checked, open: The build sandbox has no screen to record, so no video exists for the reference release. docs/DEMO.md and demo.sh are ready: record it on a laptop with ./demo.sh --auto, publish it, and put its link here.
- [x] **P4** Eval and load-test reports, and short decision records. release/reports/gate.md (eval), security.md, soak.md (load); 6 decision records in docs/decisions/

## README (the sections of P4's README template)

- [x] **R1** A title and a short summary of what the system is. "Pravah Mitra in production" and 2 paragraph(s)
- [x] **R2** Results: faithfulness and task success, attack success and false refusals, p95 latency, cost per 1,000 conversations and soak errors, each from the reports. the five rows are filled from the reports
- [x] **R3** Architecture: the diagram, then one paragraph per component. docs/architecture.svg and 9 paragraphs
- [x] **R4** Decisions: each with its evidence and a link to its decision record. 6 of 6 decisions link an existing record
- [x] **R5** Runbook: the first three checks for a cost spike and for an injection report, and the full runbook. both procedures in the README; docs/RUNBOOK.md: cost spike 6 steps, injection report 6 steps
- [x] **R6** Known limitations: what still fails. 12 limitations
- [x] **R7** Cost model: cost per 1,000 conversations from measured tokens and dated prices. filled from the reports

## Self-checked (self-check.toml)

- [x] **C1** the repository holds synthetic data only: no employer code or data, no real customer data, no keys. no key-like strings or .env files in solution/. Self-checked: Checked on 30 December 2026: every document, ticket, e-mail and conversation comes from labs/data/pravah, the course's synthetic Pravah Electric data; there is no employer code or data, and no key (the .env.example files hold fake values only).

open items with their measured number or written reason: A3, A5, A6, P3; open without one: none

**FAIL**: 4 of 26 items open.

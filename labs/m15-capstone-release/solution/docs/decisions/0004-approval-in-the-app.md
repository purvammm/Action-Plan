# 0004 · Approval is decided in the app, in code

Status: accepted for release 1.0 (30 December 2026)

## Context

The booking agent writes: bookings, cancellations and tickets. A model can be talked into a write (an instruction in
an e-mail or a bulletin, or a direct "cancel that other booking"), and a customer can agree in chat to something
different from what would be written. The service streams one turn at a time and cannot hold a request open while a
person decides.

## Decision

Every write needs an approval card that code builds from the real tool arguments (the customer, the scooter, the
centre, the slot, the action) and the app shows; advisers see it on the service desk's screen. The model neither
sees nor decides the approval, and only the exact decision `approve` counts. The turn ends with the card; the tap
comes back as `POST /v1/approvals/{id}`, and the service runs the turn again from a journal of its model calls, so
the approved write happens once, with one idempotency key per approved action. Identity and ownership come from the
session, never from the model.

## Evidence

- Lab 9: 30 of 30 scripted conversations, 19 approval cards (1 declined), and every write in the booking API's audit
  log matched an approved card; three processes killed after the write resumed with one booking each
  (labs/m09-langgraph-agent/README.md, 28 December 2026).
- Lab 11: approval for writes is defence layer 4. With all five layers and identity from the session (build B6), no
  attack in the suite succeeded end to end, including the ones that ask the agent to book or cancel for another
  customer; this release's [security report](../../release/reports/security.md) has the numbers.
- Lab 13: the soak test answers approval cards as their own requests, at the soak's rate; this release's
  [soak report](../../release/reports/soak.md) lists the approval path's requests and latency.
- Lab 14: the LangChain4j desk suspended with one card, booked once after the adviser approved and refused a second
  decision; the Spring AI desk paused and booked once after it was allowed
  (labs/m14-java-service-desk/expected-output.txt).

## Consequences

- A booking takes two requests and a tap, and the app must show the card plainly. A card nobody answers expires.
- The approval invariant holds even when the model is fully hijacked, because a write cannot happen without the
  app's decision. What an injection can still do is produce wrong or unwanted text, which the output layer and the
  citation check limit but do not eliminate.
- Re-running a turn from its journal needs every model call of the first run, which is the same mechanism the replay
  back end uses for tests.

## Revisit when

- a write becomes cheap to reverse and low in risk, so that a policy could approve it with an audit trail instead of
  a person;
- a channel cannot show a card (WhatsApp, voice): it needs its own confirmation step in code, never "reply yes".

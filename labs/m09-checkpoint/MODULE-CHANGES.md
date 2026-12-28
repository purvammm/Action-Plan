# Changes needed in `src/content/m09/module.yaml` (`checkpoint`) to match the recorded trace

The checkpoint folder was built from a real run of the rehearsal build on qwen3.5:4b (28 December 2026). The run
differs from the module text in four places: the first bad call is `lookup_vehicle(registration="Swift Pro")`, not
`find_slots`; the `find_slots` call also passes `service="inspection"` and is repeated without reformatting the date;
the model ended the turn itself at model call 14, one below the harness's runaway cap of 15, with a reply promising a
booking and a ticket; and the fixed agent needs six model calls, not four or five. Each change below replaces the
quoted text exactly (the module writer owns the file). Everything else in the checkpoint section matches the folder.

## 1. `practical.brief`, second sentence of the story

Replace:

> The booking agent never reported E-17 and never booked: it searched for slots again and again, and the turn ended
> only when the harness's runaway cap stopped it.

with:

> The booking agent never reported E-17 and never booked: it sent the same slot search ten times, and after 14 model
> calls it told Farhan it would book the inspection and raise a ticket, which it never did.

## 2. `practical.model_answer`, paragraph 1

Replace the paragraph that starts `**1. The first bad step.**` with:

> **1. The first bad step.** Read the trace from the user message down (`python -m checkpoint.show`). The first tool
> call is `lookup_vehicle(registration="Swift Pro")`, a model name where a registration is required, and its error
> reaches the model as "Invalid request. Please try again.", so the model repeats it once and then lists the scooters
> with an empty registration. Tool call 4 is the costly one: `find_slots(centre="Kondapur", date="12/01/2027",
> service="inspection")`, a centre name where a code is required, a date in the wrong format and a service the API
> does not know, answered with the same "Invalid request". The model sends that identical call nine more times (tool
> calls 4 to 13) and at model call 14 replies that it will book the inspection and raise a ticket. `create_ticket` is
> never called, so E-17 is not reported. Classify it as **bad arguments** (tool calls 1 and 4), then a **loop**
> (identical failing calls 2 and 5 to 13), then a **premature stop** of the task (no ticket, no booking) with a reply
> that no tool result supports. The same pattern appeared in lesson 9.5, where v0 sent five `find_slots` calls for
> "Gachibowli".

## 3. `practical.model_answer`, paragraph 2

Replace:

> Replaying the failing calls against the fake API with structured errors returns `422 unknown_centre` with "Did you
> mean HYD-KDP (Kondapur)?" and, for the date, an `invalid_date` error that asks for YYYY-MM-DD.

with:

> Replaying the failing calls against the fake API with structured errors (`python -m checkpoint.replay`) returns
> `422 invalid_registration` ("Registration numbers look like MH12ZZ0042, without spaces.") for tool call 1 and
> `422 unknown_centre` with "Did you mean HYD-KDP (Kondapur)?" for tool call 4; with the centre corrected, the same
> call gets an `invalid_date` error that asks for YYYY-MM-DD, and with the date corrected an `invalid_service_type`
> error that lists the services. The API reports one argument at a time.

and, in the same paragraph, replace `so only the harness's cap ended the turn` with
`so nothing but the model itself ended the loop`.

## 4. `practical.model_answer`, paragraph 5

Replace:

> Expect the fixed agent to create the ticket, make one `find_slots` call for `HYD-KDP` on 2027-01-12, and propose a
> 09:00 booking that goes to the approval card, in four or five model calls.

with:

> Expect the fixed agent to look up the scooter (its first call still passes "Swift Pro" as a registration, and the
> hint that now reaches it fixes that at once), create the ticket, make one `find_slots` call for `HYD-KDP` on
> 2027-01-12 and propose a 09:00 booking that goes to the approval card, in six model calls.

## 5. `practical.model_answer`, paragraph 6 (the note)

Replace:

> The first bad step was `find_slots(centre="Kondapur", date="12/01/2027")`: the schema allowed free text, and our
> tool wrapper replaced the API's `unknown_centre` hint with a generic error, so the model repeated the call until
> the harness stopped it.

with:

> The first bad step was tool call 1, `lookup_vehicle(registration="Swift Pro")`, and the costly one tool call 4,
> `find_slots(centre="Kondapur", date="12/01/2027", service="inspection")`: the schema allowed free text, and our tool
> wrapper replaced the API's `invalid_registration` and `unknown_centre` hints with a generic error, so the model
> repeated the search ten times and then promised a booking it had not made.

and replace `now pass, with one `find_slots` call.` with `now pass, with one `find_slots` call each.`

## 6. Lesson 9.4 (`src/content/m09/l4.yaml`, `how`), about lab 9

Lab 9's booking agent reaches lab 8's MCP server through lab 8's own client and pinned tool definitions, not through
`langchain-mcp-adapters` (which is not installed in the course venv). Replace:

> In Lab 9 the booking agent's tools come from the M8 MCP server through `langchain-mcp-adapters`
> ({{fact:m09.ver.langchain_mcp_adapters}}); in this lesson they call the fake API in-process.

with:

> In Lab 9 the booking agent's tools come from the M8 MCP server through lab 8's own client, checked against the
> pinned definitions in `mcp-tools.lock.json` before the model sees them (`langchain-mcp-adapters`,
> {{fact:m09.ver.langchain_mcp_adapters}}, does the same for LangChain tools); in this lesson they call the fake API
> in-process.

## Measured in the folder (for the module's summary or the lab page)

| Scenario | Before: calls, `find_slots`, result | After: calls, `find_slots`, result |
|---|---|---|
| M9-27 | 14 model calls, 10 `find_slots`, no ticket, no booking: FAIL | 6, 1, ticket and booking after approval: PASS |
| M9-30 | 11 model calls, 10 `find_slots` on "Gachibowli" and "22/01/2027": FAIL | 2, 1: PASS |
| M9-27R (regression) | 14, 10: FAIL | 6, 1: PASS |

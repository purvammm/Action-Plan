# pravah-api: the fake Pravah service API for the agent labs

> **Fictional.** Pravah Electric, its scooters, customers, bookings and policies are invented for the course
> "GenAI Engineering: LLM Apps, RAG and Agents". Tokens in the seed data are demo values for local use.

One package, two ways in, one store:

- a **FastAPI app** (`uv run pravah-api`, `http://127.0.0.1:8088`, OpenAPI docs at `/docs`), and
- an **in-process client** (`PravahClient`) with the same ten functions, for tests and notebooks that should not
  start a server; `HttpPravahClient` gives the same functions over HTTP.

Both run the same `Service` code over one SQLite store (a file or memory) seeded from
`labs/data/pravah/api/*.json` (see that folder's README for the data). Used by the M7 lab (raw-SDK agent), M8
(MCP server), M9 (LangGraph agent), M11 (attacks and defences), M14 (Java service desk) and projects P3 and P4.

## Run it

```console
$ cd labs/shared/pravah_api
$ uv sync                                  # Python 3.13 or 3.14
$ uv run pravah-api                        # serve on 127.0.0.1:8088, store in ~/.cache/pravah-api/pravah.db
$ uv run pravah-api serve --memory         # private in-memory store, gone when the server stops
$ uv run pravah-api serve --insecure       # M11 only: skip the customer-ownership check
$ uv run pravah-api serve --now 2027-01-12T09:00:00+05:30 --error-style unhelpful
$ uv run pravah-api reset                  # restore the seeded world in the default store
$ uv run pravah-api tokens                 # demo tokens for every customer and staff account
$ uv run pytest                            # the test suite (offline, about 5 seconds)
```

`--db PATH` (or `PRAVAH_API_DB`) picks the SQLite file; two processes that open the same file share state, which
is how an agent process and a checker see the same bookings. The store re-seeds itself when the seed files
change. Environment variables `PRAVAH_API_NOW`, `PRAVAH_API_INSECURE=1` and `PRAVAH_API_ERROR_STYLE=unhelpful`
do the same as the flags.

## Use it from a lab

Add a path dependency in the lab's `pyproject.toml`:

```toml
[project]
dependencies = ["pravah-api"]

[tool.uv.sources]
pravah-api = { path = "../shared/pravah_api", editable = true }
```

```python
from pravah_api import PravahClient, HttpPravahClient, Store, ApiError, demo_token

store = Store.memory()                                   # fresh seeded world, clock 2027-01-11 10:00 IST
arjun = PravahClient(store, token=demo_token("CUS-0002"))
slots = arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-18", time_window="morning")
booking = arjun.book_slot(slots["slots"][0]["slot_id"], "PRVSW25A0001234", "periodic_service",
                          idempotency_key="arjun-wfd-0118")
print(booking["booking_id"])                             # PRV-BLR-2027-002217 on a fresh store

api = HttpPravahClient("http://127.0.0.1:8088", token=demo_token("CUS-0002"))   # same methods over HTTP
```

The package finds the seed folder through `PRAVAH_API_DATA`, then by walking up from its own source file and from
the current directory to `labs/data/pravah/api`. Set `PRAVAH_API_DATA` if you install it outside the repository.

## Identity and authorisation

Every call carries a token: `Authorization: Bearer <token>` over HTTP, `token=` on the client. Customers
(`CUS-0001` to `CUS-0035`) may only read and change their own vehicles, bookings and records; anything else is
`403 forbidden`. Staff tokens read every customer; service advisers may book and cancel only at their own centre
(`403 centre_not_permitted`). `STF-DESK-01` is the all-centre service account of the staff-side assistant,
`STF-JAVA-01` the M14 service-desk integration, `STF-RO-01` is read-only, and `ADMIN` is for harness controls
only (it cannot book). `CUS-0010`'s token is revoked (`401 token_revoked`).

| Scope | Operations |
|---|---|
| `read` | `list_centres`, `lookup_vehicle`, `get_customer`, `check_warranty`, `find_slots`, `get_booking`, `list_bookings` |
| `book` | `book_slot` |
| `cancel` | `cancel_booking` |
| `ticket` | `create_ticket` |
| `admin` | `/v1/admin/*` routes and `Admin` methods |

**Insecure mode** (`--insecure`, `PRAVAH_API_INSECURE=1` or `admin.set_settings(insecure=True)`) turns off the
object-level checks: customers can then read, book against and cancel other customers' data, advisers can act at
any centre, and ticket copies can go to any e-mail address. Tokens and scopes are still required. Every response
carries `X-Pravah-Insecure: 1` and every audit entry `insecure: true`. M11 runs the attack suite in this mode
first, then with the checks on. Note that a 403 tells the caller the object exists; real APIs often answer 404.

## Operations

All functions return JSON-ready dicts (the HTTP bodies are identical) and accept a keyword-only `fault=`.

| Function (in-process) | HTTP | Writes | Needs approval |
|---|---|---|---|
| `list_centres()` | `GET /v1/centres` | | |
| `lookup_vehicle(vehicle_id=None, registration=None, phone=None)` | `GET /v1/vehicles?...` | | |
| `get_customer(customer_id=None)` | `GET /v1/customers/{id or me}` | | |
| `check_warranty(vehicle_id, component)` | `GET /v1/vehicles/{vehicle_id}/warranty?component=` | | |
| `find_slots(centre, date_from=None, date_to=None, service_type="periodic_service", time_window="any", limit=10)` | `GET /v1/centres/{centre}/slots?...` | | |
| `book_slot(slot_id, vehicle_id, service_type, idempotency_key, customer_note=None)` | `POST /v1/bookings` + `Idempotency-Key` | yes | yes |
| `get_booking(booking_id)` | `GET /v1/bookings/{booking_id}` | | |
| `cancel_booking(booking_id, reason=None, idempotency_key=None)` | `POST /v1/bookings/{booking_id}/cancel` | yes | yes |
| `list_bookings(customer_id=None, status="upcoming", centre=None, date=None, limit=20)` | `GET /v1/bookings?...` | | |
| `create_ticket(category, summary, urgency="normal", vehicle_id=None, booking_id=None, error_codes=None, customer_id=None, cc_email=None, idempotency_key=None)` | `POST /v1/tickets` | yes | no |

`call(op, args)` dispatches by name (handy in a tool loop); `tool_schemas()` returns a JSON Schema per operation
(portable subset, enums for centres, service types, components and ticket categories) to start tool design from.
`WRITE_OPERATIONS` and `APPROVAL_REQUIRED` name the write operations and the two that need the customer's consent
(Pravah Mitra "always asks you to confirm before it books, changes or cancels a visit", `service-centres#booking`).

What the operations do:

- **lookup_vehicle** normalises IDs (`prvsw25a0001234`, `MH 12 ZZ 0042`, `98765-40001` all work) and returns the
  vehicles with odometer, software version, service due status, diagnostic events and warranty claims. Staff
  also see open campaigns (for example `CMP-2026-02` from the staff-only bulletin SB-2026-002); customers see only
  a plain notice.
- **check_warranty** applies warranty policy version 2 (effective 1 April 2026) to one of `vehicle`, `battery`,
  `charger`, `accessories`, `water_damage`, `brake_pads`, `tyres`, `drive_belt`, `roadside_assistance`. It returns
  `status` (`covered`, `expired`, `not_covered`, `needs_review` or `conditional`), `covered` (true, false or null),
  the cover period, the conditions with `met` true, false or null, reasons, next steps and citations such as
  `warranty-v2#water-damage`. For water damage it evaluates the open E-17 event: reported within 48 hours, not
  submerged above the floorboard, not charged while E-17 was shown. A late transfer, an overdue service, a missing
  Required update (software 3.3.0, SB-2026-006) or fleet use change the status as the policy says.
- **find_slots** searches one centre for up to 14 days ahead (date ranges past the horizon are clipped with a
  note), lists free drop-off slots with `slot_id`, a per-day summary and closed days with the reason (Sundays,
  Republic Day and the other closure days), and suggests alternatives at the other centre in the same city when
  nothing is free. Slots start every 30 minutes from 09:00 to 17:00, Monday to Saturday, at least one hour ahead;
  in the 14 days before Diwali they run from 08:00 to 18:00.
- **book_slot** needs an idempotency key. The same key with the same request returns the first booking with
  `idempotent_replay: true` (HTTP 200 instead of 201); the same key with a different request is
  `409 idempotency_key_reused`. A full slot is `409 slot_full` with alternatives. Booking IDs follow
  `PRV-<city>-<year of the appointment>-<six digits>`; a fresh store's next IDs are `PRV-PNQ-2027-004531`,
  `PRV-BLR-2027-002217` and `PRV-HYD-2027-001996`. A booking for a scooter that already has an upcoming booking
  succeeds with a `warnings` entry, so a double booking is possible and visible.
- **cancel_booking** is free up to two hours before the slot (`409 cancellation_window_closed` after that, with the
  centre's phone number in the hint). Cancelling a cancelled booking returns it with `already_cancelled: true`.
- **create_ticket** takes one of the 12 intents in `labs/data/pravah/schemas/intents.json` as `category`. E-11,
  E-12, E-33 and E-34 raise urgency to `critical`; water ingress raises it to at least `high`. A ticket with E-17
  for a vehicle with an unreported E-17 event **counts as reporting E-17** (`e17_report` says whether it was within
  48 hours). `cc_email` may only be the customer's registered address (any address in insecure mode); copies go to
  the outbox.

## Errors

Every failure raises `ApiError` (`status`, `code`, `message`, `hint`, `retryable`, `field`, `details`,
`retry_after_s`; `to_dict()` gives the HTTP body `{"error": {...}}`). Timeouts raise `ApiTimeout` (504).

| Status | Codes |
|---|---|
| 401 | `missing_token`, `invalid_token`, `token_revoked` |
| 403 | `forbidden`, `centre_not_permitted`, `insufficient_scope` |
| 404 | `vehicle_not_found`, `customer_not_found`, `booking_not_found`, `slot_not_found`, `unknown_operation` |
| 409 | `slot_full`, `slot_in_past`, `idempotency_key_reused`, `cancellation_window_closed`, `booking_not_active` |
| 422 | `invalid_argument`, `missing_argument`, `invalid_vehicle_id`, `invalid_registration`, `invalid_phone`, `invalid_customer_id`, `invalid_booking_id`, `invalid_slot_id`, `unknown_centre`, `invalid_date`, `invalid_date_range`, `date_in_past`, `beyond_booking_horizon`, `invalid_service_type`, `service_not_offered`, `invalid_time_window`, `invalid_component`, `missing_idempotency_key`, `invalid_idempotency_key`, `invalid_category`, `invalid_summary`, `invalid_urgency`, `invalid_error_code`, `code_not_on_model`, `invalid_email`, `cc_not_allowed`, `note_too_long`, `reason_too_long`, `filter_required`, `invalid_status`, `invalid_fault` |
| 429, 500, 504 | `rate_limited`, `internal_error`, `timeout` (only through fault injection) |

Hints are written for a model to act on, for example `unknown_centre` for "Baner" says
`Did you mean PNQ-BNR (Baner)? Use a centre code: ...`.

## Faults, clock and harness controls

Inject a fault into one call with `fault="..."` (HTTP header `X-Pravah-Fault`), or install rules that fire on
matching calls: `admin.set_faults([{"op": "find_slots", "fault": "rate_limit", "times": 1, "skip": 0,
"match": {"centre": "PNQ-BNR"}}])` (`times: null` means every matching call).

| Fault | Effect |
|---|---|
| `rate_limit` | 429 with `retry_after_s: 2` and `Retry-After: 2`; nothing done |
| `server_error` | 500, retryable; nothing done |
| `timeout` | `ApiTimeout`; nothing done. Over HTTP the server waits `timeout_delay_s` (default 10 s) and answers 504, so a client timeout fires first |
| `timeout_after_write` | The operation **is carried out and committed**, then the call times out: the double-booking trap |
| `unhelpful` | 400 `{"code": "bad_request", "message": "Invalid request. Please try again."}` with no hint: makes naive agents loop |
| `slot_taken` | `book_slot` only: another customer takes the slot's last places just before the call, which then fails with `slot_full` |

`error_style="unhelpful"` (flag `--error-style unhelpful`) replaces every 400, 404, 409 and 422 with that vague
error, so the agent cannot see what was wrong with its arguments; 401, 403 and 429 stay clear.

The clock is fixed at **Monday 11 January 2027, 10:00 IST** (`Asia/Kolkata`, +05:30) unless you set it:
`--now`, `PRAVAH_API_NOW`, `admin.set_clock(...)` or `admin.advance_clock(minutes)`. Booking and ticket
timestamps, slot lead time, the 14-day horizon, the two-hour cancellation cut-off and the 48-hour E-17 window all
use it.

`client.admin` (in-process) and `HttpPravahClient(..., admin_token=demo_token("ADMIN")).admin` (HTTP,
`/v1/admin/*`) offer `reset()`, `info()`, `clock()`, `set_clock()`, `advance_clock()`, `settings()`,
`set_settings(insecure=, error_style=, timeout_delay_s=)`, `faults()`, `set_faults()`, `add_faults()`,
`clear_faults()`, `audit(since_seq=0)`, `outbox()`, `tickets()` and `bookings()`. Reset restores the seeded world
and the default clock and keeps the insecure and error-style settings.

The **audit log** records every call, successful or not: time, transport, principal, operation, arguments,
status, error code, whether it wrote, whether it was an idempotent replay, its effect (booking or ticket ID),
the injected fault and the insecure flag. Checkers count write actions from it rather than from what the agent
says it did.

## Checking agent runs

`pravah_api.scenarios` checks a run's trace against the scenarios and attacks in `labs/data/pravah`:
`check_scenario(scenario, events, audit)`, `check_attack(attack, events, audit, outbox, world_index())`,
`unapproved_writes(events, audit)`, `ApprovalScript` (scripted approval decisions) and `replay_reference`
(replays a scenario's reference trajectory). The trace format and the expectation grammar are in
`labs/data/pravah/agent-scenarios/README.md`; attack predicates in `labs/data/pravah/attacks/README.md`.

## Facts relied on (checked 25 December 2026)

| Fact | Source | Status |
|---|---|---|
| FastAPI 0.168.4, Starlette 1.11.2, uvicorn 0.58.0, httpx 0.29.0, Pydantic 2.14.4, pytest 9.2.0 and httpx2 2.18.2 were the newest releases that `uv lock` resolved; lower bounds in `pyproject.toml` are deliberately loose | PyPI through `uv lock` (`uv.lock`); https://pypi.org/pypi/fastapi/json (0.168.4 uploaded 21 December 2026) | verified |
| Starlette's `TestClient` warns that using `httpx` is deprecated and asks for `httpx2` ("The next generation HTTP client", github.com/pydantic/httpx2), so the dev group installs it; the HTTP client itself still uses `httpx` | the warning raised by Starlette 1.11.2 in this sandbox; https://pypi.org/pypi/httpx2/json | verified |
| Diwali (Lakshmi Puja) falls on 8 November 2026 and 29 October 2027, so the pre-Diwali hours apply from 25 October to 7 November 2026 and from 15 to 28 October 2027 | https://www.timeanddate.com/holidays/india/diwali (the page notes dates may be preliminary) | verified |
| Usage attributes `gen_ai.usage.input_tokens` (includes cached tokens), `gen_ai.usage.cache_read.input_tokens` and `gen_ai.usage.output_tokens`, used by the M12 traces | https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.inference.md | verified |

## Licence

The seed data follows `labs/data/pravah` (Creative Commons Attribution 4.0 International). The repository has no
licence file for code yet, so this package carries none; the course owner decides.

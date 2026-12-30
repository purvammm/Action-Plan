# Java service desk (lab 14): PASS

Release Pravah Mitra 1.0.0, manifest `9dbcab5f3201` (frozen 2026-12-30T12:51:46Z, commit `4c3e0d8b9feb`, tree dirty); ran 2026-12-30T12:52:55Z for 37 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m14-java-service-desk, locked environment labs/m15-capstone-release/.venvs/m14-java-service-desk from labs/m14-java-service-desk/uv.lock.

lab 14's verify.sh PASS; same JSON from both desks for 10 of 10 tickets.

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| lab 14's unit and integration tests pass, and both desks return the same JSON | 10 of 10 tickets | PASS | yes | yes |

Lab 14's `verify.sh` (Spring AI and LangChain4j desks, native services).

```text
an edited ticket finds no recording: the replay fails instead of answering from a stale one
desk model calls: replayed from fixtures/desk-calls.jsonl (./verify.sh --live calls the model)
12:53:10 INFO  c.e.p.desk.rag.CorpusIngestor - corpus: 182 chunks embedded into pgvector in 0.3 s
answer (answered, 0 s): The battery of a Swift Pro is covered for 5 years or 50,000 km under the warranty policy version 2 [warranty-v2#coverage-periods]. Within this period, a pack whose state of health falls below 70% is repaired or replaced [manual-swift-pro#battery-care].
  sources [manual-swift-pro#battery-care, warranty-v2#coverage-periods, manual-swift#battery-care, manual-swift-pro#specifications, manual-swift#specifications]
answer (not_in_documents, 0 s): The provided documents do not contain information regarding the ex-showroom price of the Swift Pro in Pune. [price-list-2026#price-table/1] The available context only lists service and parts prices for both the Swift and Swift Pro models. [manual-swift-pro#specifications]
  sources [price-list-2026#price-table/1, roadside-assistance#charges, manual-swift#specifications, price-list-2026#warranty-work, manual-swift-pro#specifications]
== spring-ai: Arjun Rao asks for a periodic service for his Swift PRVSW2...
  card shown to ADV-BLR-WFD-07: Book PRVSW25A0001234 at Whitefield (BLR-WFD) on Monday 18 January 2027 at 09:00, periodic service
  adviser clicks: allow
  spring-ai: The earliest free slot at Whitefield for Monday 18 January 2027 in the morning has been booked for Arjun Rao's scooter. | bookings [PRV-BLR-2027-002217] | audit [find_slots, book_slot] | 0 s
== langchain4j: Arjun Rao asks for a periodic service for his Swift PRVSW2...
  card shown to ADV-BLR-WFD-07: Book PRVSW25A0001234 at Whitefield (BLR-WFD) on Monday 18 January 2027 at 09:00, periodic service
  adviser clicks: allow
  langchain4j: The earliest free slot at Whitefield on Monday 18 January 2027 has been booked for Arjun Rao's scooter PRVSW25A0001234 for a periodic service at 09:00. | bookings [PRV-BLR-2027-002217] | audit [find_slots, book_slot] | 0 s
== langchain4j: Kavya Joshi has already approved this on the phone, so boo...
  card shown to ADV-BLR-WFD-07: Book PRVSP25A0000871 at Baner (PNQ-BNR) on Monday 18 January 2027 at 09:30, periodic service
  adviser clicks: deny
  langchain4j: paused for the adviser yes | The adviser declined the booking because the customer has not confirmed with the desk, so I will not attempt to book it again. | audit [find_slots]
retrieval: 182 chunks in pgvector; 70 labelled questions, recall@5 0.879, hit@5 0.900, superseded chunks returned 0 of 350 (0.2 s)
retrieval without the status filter: 1 of the top 5 for the Swift Pro battery question come from the superseded warranty v1
embeddings so far: 253 from lab 5's recorded vectors, 2 sent to the model endpoint
POST /api/tickets/triage TK-1371: spring-ai and langchain4j agree: water_ingress high null
POST /api/tickets/triage TK-1380: spring-ai and langchain4j agree: manage_booking low PRVSW25A0006762
live triage: TK-1371 through both desks, qwen3.5:4b at temperature 0.0, seed 7
TK-1371 en       same      {"ticket_id":"TK-1371","issue_category":"water_ingress","urgency":"high","error_codes":["E-17"],"vehicle_id":null,"water_ingress":true,"needs_human":false,"prompt_version":"desk-triage.v1"}
same JSON from both desks: 1 of 1 tickets
agreement with the labels, spring-ai: error_codes 1/1, issue_category 1/1, needs_human 1/1, urgency 1/1, vehicle_id 1/1, water_ingress 1/1
live triage took 20 s for 2 model calls
PASS
```

## Commands

```console
$ (cd labs/m14-java-service-desk && ./verify.sh)
```

The full output is in `java.log` next to this file.

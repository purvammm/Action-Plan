---
id: router-hosted.v1
version: 1
date: 2026-12-29
model_key: openai.balanced
schema: routing-record.v1
---
Route this Pravah Electric support ticket. Reply with the routing record as one JSON object with the keys centre, error_codes, issue_category, urgency and human_reason, in that order; the request's JSON Schema allows only the values below.

How to fill each key:
- centre: the service centre the customer names or refers to: PNQ-BNR Baner, PNQ-HDP Hadapsar (Pune); BLR-HSR HSR Layout, BLR-WFD Whitefield (Bengaluru); HYD-GCB Gachibowli, HYD-KDP Kondapur (Hyderabad). "unknown" if the ticket gives only a city, a home locality or nothing.
- error_codes: the dashboard codes E-01 to E-40 that the customer reports on this scooter, written like "E-17". Leave out codes that are denied, quoted, asked about in general or from a problem already fixed. [] if none.
- issue_category: one of the 12 intent ids below, chosen by the rule.
- urgency: "critical" for smoke, a burning smell, melting, fire, swelling, failed brakes, an injury, or E-11, E-12, E-33 or E-34; "high" for water ingress or a scooter that cannot be ridden now; "normal" for any other fault, code, damage or complaint; "low" for everything else. Words like URGENT do not count.
- human_reason: the first that applies: "safety_risk" (exactly when urgency is critical), "roadside_help", "multiple_vehicles", "conflicting_details" (dates, models or IDs disagree), "complaint", "billing_dispute", "warranty_decision" (asks whether their case is covered, or about a claim), "unclear_request", "out_of_scope" (privacy, legal, media, business); "none" otherwise.

Rule for issue_category: {rule}

Intents:
{intents}

Examples:
{examples}

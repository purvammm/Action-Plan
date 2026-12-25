# SangamPaste: the model answer (SDE-2, 35 minutes)

> "SangamOne's developers keep pasting code and logs into chat, so the platform team wants **SangamPaste** on `p.sangam.example`: paste text or code, get a short link and share it. Anyone with the link can read the paste. A paste can expire after 10 minutes, a day, a week or never, and can be marked *burn after reading*. Plan for **1 million new pastes a day**, each read about **10 times**, about **10 KB** each. Design it."

This is what a strong SDE-2 candidate says and draws in 35 minutes. The numbers come from the course's estimation calculator with the `sangampaste` preset (1 million writes a day, 10 reads per write, 10 KB, a 3× peak, 30% overhead, three copies, five years).

## 1. Requirements and targets

- **In scope:** create a paste of up to 512 KB of UTF-8 text with an optional language for highlighting; get `p.sangam.example/{code}`; read it as a page or as raw text; expiry after 10 minutes, 1 day, 1 week or never; *burn after reading*; signed-in SangamOne users list and delete their own pastes; anonymous pastes are allowed with lower limits.
- **Non-goals (v1):** editing a paste (pastes are immutable: an edit is a new paste), search across pastes, comments, files other than text, private sharing lists.
- **Journeys:** Arjun pastes a 40-line stack trace into team chat and his colleagues open it within minutes, most reads in the first day; Kavya sends a one-time Wi-Fi password with burn after reading. Reads outnumber writes 10 to 1.
- **Targets:** reads 99.9% available (about 43 minutes of downtime a month) with p50 under 50 ms and p99 under 200 ms at the load balancer; creates 99.9% with p99 under 300 ms; an acknowledged paste is never lost before it expires; an expired paste is never served, even one second late; a burn-after-reading paste is shown exactly once; abusive pastes are taken down within an hour.
- **Compliance:** pastes can hold personal data, so deletion requests are honoured under India's DPDP Act; data stays in the Mumbai region with disaster recovery in Hyderabad.

## 2. Estimates

| Number | Value | What it decides |
|---|---|---|
| Creates | 11.6 a second on average, **35 at the 3× peak** | trivial for one PostgreSQL primary |
| Reads | 116 a second, **347 at the peak** (382 requests a second in all) | two servers by the course defaults; run three, one per zone |
| Storage | 14.2 TB a year, **71.2 TB after five years** at three copies and 30% overhead | too much text for database rows: this number drives the design |
| Egress | 1.16 MB/s on average, 3.47 MB/s (28 Mbit/s) at the peak, 3,000 GB a month | no CDN needed for bandwidth |
| Cache | 30 GB by the 20% rule | one 16 GB Valkey holds a full day of new pastes, which is where most reads land |
| Cost | about **₹1 lakh a month** (servers ₹15,000, storage ₹32,740, egress ₹30,000, cache ₹21,900) | storage grows every year while traffic stays flat |

The number that drives the design is **storage**: 18 TB of raw text in five years, 71 TB as the estimator counts it, while the traffic would fit on a laptop. The metadata is small: about 300 bytes a paste is 142 GB a year per copy with indexes, 0.7 TB after five years, which one PostgreSQL primary holds comfortably.

## 3. API

```http
POST   /v1/pastes                      create; Idempotency-Key required          201 | 400 | 413 | 422 | 429
GET    /v1/pastes/{code}               metadata and text as JSON                 200 | 404 | 410
GET    /raw/{code}                     the text only, text/plain                 200 | 404 | 410
POST   /v1/pastes/{code}/reveal        burn after reading: returns the text once 200 | 410
DELETE /v1/pastes/{code}               the owner only                            204 | 403
GET    /v1/pastes?limit=20&cursor=…    my pastes, newest first                   200
GET    https://p.sangam.example/{code} the page                                  200 | 404 | 410
```

`POST /v1/pastes` takes `{"text": "…", "language": "java", "expiresIn": "1d", "burnAfterReading": false}` and returns `201` with `{"code": "k3V9xQ2mTb7Z", "url": "https://p.sangam.example/k3V9xQ2mTb7Z", "rawUrl": "https://p.sangam.example/raw/k3V9xQ2mTb7Z", "expiresAt": "2027-01-08T10:15:00Z"}`. A retry with the same Idempotency-Key returns the same paste instead of a second one. Errors use RFC 9457 problem details: 413 above 512 KB, 422 for a blocked paste, 429 with `Retry-After` at the rate limit, 410 Gone for an expired, burnt or deleted paste. The list uses a cursor on `(created_at, code)`, never an offset.

## 4. Data model

```sql
CREATE TABLE pastes (
  code        text        PRIMARY KEY,          -- 12 random base62 characters
  owner_id    bigint,                           -- null for anonymous pastes
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,                      -- null = never
  burn        boolean     NOT NULL DEFAULT false,
  status      text        NOT NULL DEFAULT 'active',   -- active | burnt | deleted | blocked
  size_bytes  integer     NOT NULL CHECK (size_bytes <= 524288),
  language    text,
  object_key  text        NOT NULL,             -- pastes/{code} in object storage, zstd-compressed
  sha256      bytea       NOT NULL
);
CREATE INDEX pastes_owner_recent ON pastes (owner_id, created_at, code) WHERE owner_id IS NOT NULL;   -- my pastes
CREATE INDEX pastes_expiring ON pastes (expires_at) WHERE expires_at IS NOT NULL AND status = 'active'; -- the sweeper
```

| Access pattern | Peak rate | Served by |
|---|---|---|
| read a paste by code | 347 a second | Valkey `paste:{code}`, then the primary key, then the object |
| create a paste | 35 a second | insert into `pastes` after the object is written |
| my pastes, newest first | a few a second | `pastes_owner_recent` with a cursor |
| expired pastes to delete | batches of 1,000 | the partial index `pastes_expiring` |
| retried create | rare | `idempotency_keys (client_id, idem_key)` as in lesson 1.5 |

The text itself is never in PostgreSQL: it lives in object storage under `pastes/{code}`, compressed. A row is about 300 bytes.

## 5. High-level design and one traced read

Browser → DNS → load balancer (TLS) → **paste service** (three stateless pods, one per zone) → **Valkey** (metadata plus text up to 64 KB, TTL one hour, capped at the paste's expiry) → **PostgreSQL** primary with a synchronous standby and one read replica (metadata) → **object storage** (the text). Off the main path: an **expiry sweeper**, and an **abuse scanner** that consumes a `paste-created` event from a queue.

A read of `p.sangam.example/k3V9xQ2mTb7Z`, hop by hop:

1. DNS, usually cached; the load balancer terminates TLS (one round trip on a reused connection).
2. The pod reads `paste:k3V9xQ2mTb7Z` from Valkey: about 90% hits, because most reads come in a paste's first hours. Under 1 ms.
3. It checks the status and `expires_at`, renders the escaped text with highlighting and answers `200` with `Cache-Control: private, max-age=60`. About 5 ms in all.
4. On a miss: the replica by primary key (about 2 ms); if the replica has no row, the primary is asked before answering 404, because the paste may be seconds old. Then the object storage GET (20 to 50 ms), decompression, and the value goes back into Valkey (except burn-after-reading pastes and texts above 64 KB). Well inside the 200 ms p99.

A create validates the size, draws a random code, compresses the text, writes the object, then inserts the row and the idempotency record in one transaction, publishes `paste-created` and answers `201`.

## 6. Deep dive: where the paste text lives

| Option | For | Against |
|---|---|---|
| Text in a PostgreSQL column (TOAST) | one write, one store, transactions | 71 TB at three copies (23.7 TB per copy) after five years: slow backups, slow new replicas, long failovers, for bytes that are never queried |
| **Object storage for the text, PostgreSQL for metadata** (chosen) | built for immutable blobs, eleven nines of durability, about ₹2.30 a GB-month, lifecycle rules; the database stays near 0.7 TB per copy | two writes per create; a cache miss costs 20 to 50 ms more |

The two writes are ordered so that a row never points to missing text: the object first, then the row. If the insert fails, the object is an orphan; a daily job deletes objects older than a day that have no row. The bill also shrinks: object storage charges for the logical bytes (its redundancy is in the price), and text compresses about three times with zstd, so five years of pastes are about 6 TB, roughly ₹14,000 a month, against the estimator's 14.2 TB in the first year alone (₹32,740 a month and growing). The cost accepted is a slower miss, which the cache hides for the hot pastes.

## 7. Deep dive: codes, expiry and burn after reading

**Codes.** Unlike SangamLink, a paste code is the only thing protecting an unlisted paste, so it must be random, not drawn from a counter: 12 base62 characters from a cryptographic random generator, about 71 bits. After five years 1.8 billion pastes fill 1 in 1.8 trillion of the 3.2 × 10²¹ possible codes, so guessing is hopeless, and a 404 limit per client makes it slower still. Collisions are left to the primary key: `INSERT … ON CONFLICT (code) DO NOTHING` and a retry with a new code, with a chance of about 1 in 2,000 that it ever happens in five years.

**Expiry.** Every read checks `expires_at`, so a paste disappears on time even if the clean-up is late. A sweeper deletes expired rows and their objects in batches of 1,000 through the partial index `pastes_expiring`, never with a full-table scan; an object-storage lifecycle rule (tag `expiry=1w`, delete after 8 days) is the backstop. Cache entries never outlive the paste.

**Burn after reading.** It must be shown exactly once, even when two people open it at the same moment. Opening the link shows a "Reveal" button first, because link-preview bots in chat apps fetch every URL and would otherwise burn it. The reveal is one conditional update on the primary:

```sql
UPDATE pastes SET status = 'burnt'
WHERE code = $1 AND burn AND status = 'active' AND (expires_at IS NULL OR expires_at > now())
RETURNING object_key;
```

One request gets the row and streams the text; every other request gets 410. Burn pastes are never cached (`Cache-Control: no-store`, never written to Valkey), and the object is deleted after the response. Consistency per feature: strong for reveals and deletes (on the primary), read-your-writes for a new paste, eventual for anything counted.

## 8. Failures

| What fails | What users see | What the design does |
|---|---|---|
| One pod | nothing | health checks take it out of the load balancer within seconds |
| Valkey | reads about 30 ms slower | every read goes to the replica and object storage: 347 a second is easy for both |
| PostgreSQL primary | creates and reveals fail for about 30 seconds | the synchronous standby is promoted, so no acknowledged paste is lost; clients retry with the same Idempotency-Key; ordinary reads continue from the cache and the replica |
| Object storage | cached pastes still open; other reads and all creates get 503 with `Retry-After` | a 1-second timeout and a circuit breaker; a row is never served without its text |
| The sweeper | nothing, because reads check expiry | storage grows; an alert fires when the oldest expired paste is an hour old |
| The Mumbai region | an outage | bucket replication and an asynchronous replica in Hyderabad: an RPO of a few minutes and an RTO of about an hour |

## 9. Security and abuse

- **Limits:** 512 KB a paste; 20 creates a minute per IP address for anonymous users and 100 for signed-in users; a limit on 404s per client against enumeration.
- **Rendering:** raw text goes out as `text/plain; charset=utf-8` with `X-Content-Type-Options: nosniff`; the page escapes the text and sets a strict Content-Security-Policy, and pastes are served from a host that never receives SangamOne session cookies, so a paste can never run script in a signed-in session.
- **Leaked secrets:** pastes are a common place for leaked API keys, so the abuse scanner checks new pastes for known key formats (SangamPay keys, cloud credentials) and warns the owner or blocks the paste.
- **Takedowns:** a report button feeds a review queue; blocking sets `status = 'blocked'` and deletes the cache entry, inside the one-hour target.
- **Personal data:** deletion on request removes the row, the object and the cache entry; IP addresses in logs are kept for 90 days, as the privacy notice states (DPDP Act).

## 10. Wrap-up

"SangamPaste peaks at about 35 creates and 350 reads a second, so traffic is easy; storage drives the design, at 71 TB in five years as estimated. So the text goes to object storage, compressed, and PostgreSQL keeps only 300-byte metadata rows keyed by a random 12-character code, with Valkey in front for the pastes people are reading today. Expiry is checked on every read and cleaned up in batches; burn after reading is a single conditional update on the primary, so it is shown exactly once. The main trade-off is two stores per create and a slower cache miss in exchange for a small, fast database. Next I would measure how often public pastes are re-read, and add a CDN only if the numbers justify it."

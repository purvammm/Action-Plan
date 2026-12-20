# Security model

## What ReachDesk protects against

* A changed field in the browser, a crafted API request, a web page or job ad telling an AI to send somewhere
  else, a CSV or backup with addresses in it, an AI-written draft, a bug in the UI or importer, and direct edits to
  the SQLite database by another program that does not have the private keys.

## What it does not protect against

* Someone who controls your user account or laptop (they can read the keys and tokens, or send from Gmail directly).
* A stolen Google token: Google's `gmail.send` permission lets the holder email anyone. Keep the laptop locked;
  disconnect or revoke at the first doubt.

## Controls

**Sealed evidence (discovery worker).** The discovery process (job search and Find people) is the only process
allowed to load the *discovery* Ed25519 private key. It seals an address only if that exact spelling occurs in
content it fetched itself: a company page, or a provider's API response (method `provider:hunter`,
`provider:apollo` or `provider:snov`, shown as a provider record). The seal covers the address, employer, source
URL, retrieval time, extraction method, excerpt hash and content hash. The `evidence` table rejects updates
(trigger) and the sender re-verifies the signature and every column.

**Address classes.** *Published* addresses can be used once their purpose is decided. *Provider-reported*
addresses stay out of the send queue unless Settings allow them and you approve the person; the gate re-checks
this at freeze, approval and send. *Inferred* and unsupported addresses (pattern guesses, SMTP-"unknown" results,
CSV imports) are kept in a separate `candidate_addresses` table, are never sealed and can never be sent. Provider
addresses outside the company's domain are dropped before storage. Apollo enrichment always sends
`reveal_personal_emails=false` and `reveal_phone_number=false`.

**Purpose and eligibility rules.** Only addresses an employer or its recruiter published for candidate questions or
applications are *published*. Privacy, accommodation, fraud-report, agency, legal/compliance, union, sales, press,
support, security, placeholder and personal (free-mail) addresses are dropped. Addresses near instruction-like text
aimed at automated tools are dropped; every other address on such a page needs independent confirmation. Domains
must match the employer (or a documented recruiting partner). Portal-only and "do not contact" statements block the
employer. No address guessing, no mailbox probing, no code-commit mining, no restricted networks; obfuscated
addresses are not decoded. A work address on a team page is not an invitation: it needs your per-person decision
(*This approach suits their role*) before it can be drafted into a batch. Hiring authority is never inferred from
seniority.

**Freeze and approval (local service).** A batch is created from explicit draft ids (never filters). Every To
address comes from the contact's sealed evidence; no API route accepts an address and unknown fields are rejected.
Frozen rows are immutable (triggers), hashed individually and together (freeze digest). Approval requires the digest
and the exact count, re-runs all checks, and signs one single-use grant per item with the *approval* key, binding
sender account, To, evidence seal digest, contact, employer, job (empty for people-first enquiries), purpose,
view, subject and body hashes, links, attachment hash, schedule, window and expiry. The writing checks run again at
freeze and approval. Editing a draft cancels its pending item. A people search never freezes, approves or sends
anything, so broad discovery cannot trigger a bulk send.

**Sender.** A separate process with only public keys and, in live mode, the Gmail token. For each due item it
verifies the approval and the evidence seal, compares every bound value with the frozen row, re-checks
suppression, contact status, source presence and freshness, job status, portal-only, company pause, cooldown,
ceilings, spacing, window, live-mode prerequisites and the signed-in account (via Google's token-info endpoint).
It builds a new plain-text message with Python's `email` package and re-parses the exact bytes: exactly one From
and one To (equal to the approved values), no Cc, Bcc, Reply-To, Sender or Resent headers, no unknown headers,
identical subject and body, and either no attachment or exactly the approved bytes. It claims the item and consumes
the approval in one transaction (unique send key), re-checking pause and suppression inside it. Uncertain outcomes
are held as *Unknown — check Sent* and never retried. A lease plus database uniqueness stops duplicate workers.

**Key separation.** `discovery` and `approval` private keys live in the OS credential store when available,
otherwise in `~/.reachdesk/keys` with mode 0600, never in the database. Each process declares a role and may only
load its own key: the web service cannot mint seals; the sender cannot mint seals or approvals.

**Gmail.** OAuth for desktop apps with the system browser, a `127.0.0.1` loopback redirect, state validation and
PKCE, scopes `gmail.send` + `openid` + `email`. Tokens are stored only in the OS credential store (fail closed if none),
never in the database, logs, exports, browser storage or model requests. Switching accounts invalidates pending
live approvals. Simulation approvals can never use the Gmail transport.

**Local service.** Bound to `127.0.0.1`; one-time sign-in link; HttpOnly SameSite=Strict session cookie; Host
header allow-list (DNS-rebinding guard); Origin and Sec-Fetch-Site checks; CSRF header; JSON-only bodies with size
limits and strict schemas; CSP `default-src 'none'`, no inline scripts or styles; the UI renders with DOM text
nodes only and never renders fetched HTML.

**Fetching untrusted content.** http/https only, ports 80/443, no credentials in URLs, DNS resolved once and the
connection pinned to a public IP (blocks loopback, private, link-local, CGNAT and metadata addresses), redirects
re-validated, size limits including decompressed size, timeouts, per-host pacing, Retry-After backoff, robots.txt
for HTML pages. Company crawls follow only same-site people pages (team, about, leadership, careers, contact, blog
authors) within a page budget; directory and listing domains are only candidates until the company's homepage
names the company.

**External services.** Paid or account-based connectors are off with a zero budget. Keys come only from
environment variables, travel only in request headers (or the Snov.io token request body), and never reach the
database, logs, exports or the browser. Each call is recorded in the usage ledger and refused beyond the budget or
the search's cap; a quota error stops that provider for the rest of the search. In test mode the HTTP client for
these services refuses to run, so tests can only use injected fakes.

**Data handling.** Logs redact addresses and tokens. Backups exclude approvals, credentials and keys. CSV exports
neutralise formulas. Imports never create sendable contacts: people from CSV exports are leads and their addresses are unsupported
candidates. Restores fill gaps only and keep newer suppressions.
Retention controls delete old closed jobs and uncontacted people while keeping minimal suppression records.

## Reporting a problem

Pause all sending first (`./reachdesk.sh pause`), revoke Gmail if a token may be exposed, then inspect
Settings → audit history.

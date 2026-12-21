# ReachDesk

A private job-search desk that runs on your own laptop, or on your own small cloud server so that searches keep
running while your phone is closed. It finds companies and the people in them (recruiters,
talent acquisition, HR, hiring and engineering managers, team leads, heads of department, founders, CTOs,
developers and other staff), finds their published work addresses, and writes a short enquiry asking whether they
have any current or upcoming openings in your field. **No vacancy is needed.** It sends only the exact emails you
approved, one at a time, inside the time window you approved. It starts in **simulation mode with Gmail
disconnected** and never sends anything until you connect Gmail, switch on live mode and approve a new live batch.

Version 0.3.0 (people first, plus cloud mode). Built for Purvam Prajapati from the ReachDesk briefs of 19 and 20
December 2026. Upgrading: [docs/MIGRATION.md](docs/MIGRATION.md).

## Cloud mode (your own server, ₹0 a month)

The same app can run on one small VM (Oracle Cloud Always Free, or Azure for Students for a year) with an HTTPS
address (Duck DNS + Caddy), used from Safari or the Home Screen on an iPhone:

* **Saved searches** run on the server every few hours (6 by default), with every browser closed. Missed runs become
  one catch-up run; a crashed worker's run is taken over and finished. New people wait for your review; a search never
  drafts or sends.
* **Home** answers "what happened since my last visit": new people, companies checked, sent, failed, waiting for you.
  Every number opens the records behind it.
* **Sign-in with a passkey** (Face ID), set up with a one-time code from the server console. No passwords.
* **Gmail is off on the server by default**; when you switch it on, the sender service owns the Google connection and
  the encrypted token. Simulation stays the default.
* **Encrypted daily backups** to your recovery key, copied off the VM; restore on a new server always starts with
  sending paused.

Status: running for the owner on an Azure for Students VM; the same installer targets Oracle Cloud Always Free.
Phone-first steps: [docs/RUNBOOK.md](docs/RUNBOOK.md). Design, costs and limits: [docs/CLOUD.md](docs/CLOUD.md).

## What it does

* **Find people** (the default screen): pick fields, target roles, countries and contact types, or leave a group
  on *All*. ReachDesk starts from companies and teams (directories, your company lists, bulk domains, the
  registry), crawls each company's own pages within robots.txt and pacing limits, and records every person with
  name, title, company, country, team, work address (if published), source, date checked, confidence,
  restrictions and last contact. Companies with no openings stay visible.
* **Three views that can run together:** *India*, *Overseas* (relocation; sponsorship confirmed, unknown or
  restricted) and *Remote from India*. Remote companies get one of four labels from their strongest evidence:
  *India explicitly supported*, *Worldwide stated*, *India eligibility unclear* or *India excluded*. "Remote",
  "APAC" or a single listing is never treated as proof.
* **Short enquiries:** two or three sentences, one question about current or upcoming openings, a résumé offer,
  three subject options with one recommended. No backstory, no current role, no requests for advice, meetings or
  referrals. Details: [docs/WRITING.md](docs/WRITING.md).
* **Job search** is a separate, optional feature (off by default). People searches never need it, and a vacancy
  closing never removes a person or a conversation.

## Quick start

```bash
./install.sh            # macOS/Linux
./reachdesk.sh demo     # safe demo: fictional companies, fake transport, separate data folder
./reachdesk.sh          # your real desk on http://127.0.0.1:8765 (one-time sign-in link is printed)
./reachdesk.sh open     # reopen the running app in your browser
```

Windows (PowerShell, from the ReachDesk folder; step by step in [docs/WINDOWS.md](docs/WINDOWS.md)):

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
.\reachdesk.bat demo
.\reachdesk.bat
```

Then: **Find people → Run search**, open a person and decide *This approach suits their role* where asked, select
people → **Draft enquiries for selected**, then **Review & schedule**: review, **Freeze**, and approve a
*simulation* batch to see the whole path with nothing delivered. The plain-language guide is
[docs/GUIDE.md](docs/GUIDE.md).

## How sending is restricted

| Step | Who | What it can do |
|---|---|---|
| Discovery worker (people search and job search) | separate process, holds the **discovery** signing key | fetches permitted public sources, seals each exact address it found together with the source URL, time and excerpt |
| Local web service | holds the **approval** signing key, never Gmail credentials | shows evidence, drafts, freezes a fixed batch, signs one single-use approval per item when you click "Approve and schedule these N emails" |
| Sender worker | separate process, holds Gmail credentials, only **public** keys | takes an approved item id, verifies both signatures, re-runs every check, builds a fresh plain-text message, inspects the bytes (one To, no Cc/Bcc/Reply-To, no extra headers, no unapproved attachment), then calls `users.messages.send` |

Only *published* addresses (and *provider-reported* ones, if you allow them and approve the person) can be sent
to. *Inferred* and unsupported addresses are shown with their label and never used. A typed, pasted, imported or
AI-written address has no discovery seal, so it can never be sent. Broad discovery never creates a batch; a new
discovery, an edited draft or a blocked item never fills a free slot. Google's `gmail.send` permission does not
limit who you can email; ReachDesk's sender enforces it in code. A stolen token or a compromised computer is
outside that guarantee: disconnect or revoke at any time (Settings, `./reachdesk.sh sender revoke`, or your Google
account permissions page). Details: [docs/SECURITY.md](docs/SECURITY.md).

## Stop all sending

* Press **Pause all sending** (top right of every screen), or run `./reachdesk.sh pause`.
* Stop the sender: Settings → *Stop sender*, or close the app.
* Disconnect or revoke Gmail: Settings → Gmail connection.

A message already handed to Gmail cannot be recalled by ReachDesk.

## Documents

* [docs/GUIDE.md](docs/GUIDE.md): Find people, Remote from India, drafts, dry run, Gmail, pause, revoke, restore
* [docs/WRITING.md](docs/WRITING.md): the enquiry rules, the four styles and subject lines
* [docs/SOURCES.md](docs/SOURCES.md): every connector, its terms, limits, cost and status
* [docs/MIGRATION.md](docs/MIGRATION.md): upgrading (0.1.0 → 0.2.0 → 0.3.0), and rolling back
* [docs/WINDOWS.md](docs/WINDOWS.md): step-by-step Windows install and daily use
* [docs/CLOUD.md](docs/CLOUD.md): cloud mode design, costs in rupees, sizing, failure modes
* [docs/RUNBOOK.md](docs/RUNBOOK.md): set up, restore, upgrade and fix the server from an iPhone
* [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md): your own Google OAuth client (gmail.send only), laptop and server
* [docs/SECURITY.md](docs/SECURITY.md): threat model, controls and their limits
* [docs/TESTING.md](docs/TESTING.md): acceptance tests with actual results
* [docs/CONTINUATION.md](docs/CONTINUATION.md): handoff note for another developer or AI agent

## Layout

```
reachdesk/            application package (Python 3.10+, SQLite, stdlib HTTP server, vanilla JS UI)
  people/             Find people: search runs and tasks, company crawl, person extraction, roles, eligibility, ranking
  connectors/         Remote In Tech, Himalayas public API, directory pages; connector status
  discovery/          optional job search (Greenhouse, Lever, Ashby, SmartRecruiters, JobTech, Remotive, Arbeitnow),
                      page parsing and address-purpose rules shared with Find people
  drafting/           the enquiry writer (enquiry.py), quality checks, voice
  sender/             message builder + inspector, fake and Gmail transports, OAuth, worker
  security/           Ed25519 keys, sealed evidence, signed approvals
  server/, web/       loopback-only local service and UI (the cloud web service reuses the same routes)
  cloud/              cloud mode: schedules, leased worker, passkeys, web adapter, Gmail web OAuth, backups, importer
  migrations/         SQLite schema (003_people_first.sql is the v2 upgrade, 004_cloud.sql the 0.3.0 one)
  optional.py         Hunter, Apollo, Snov.io, Brave Search and the model adapter (all off, zero budget)
deploy/               server installer, systemd units, Caddyfile, reachdesk-admin, upgrade and rollback
tests/                acceptance tests (fictional data under reserved .example domains)
scripts/              starter report, hosted proof, UI check, gateway check
```

Your data lives outside the code in `~/.reachdesk` (or `$REACHDESK_HOME`): database, signing keys, frozen
attachments, backups. Keep that folder private; never commit it. On a server the data is on its own volume at
`/var/lib/reachdesk` and the keys and secrets under `/etc/reachdesk` (docs/RUNBOOK.md, section J).

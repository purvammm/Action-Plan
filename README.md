# ReachDesk

A private job-outreach desk that runs on your own laptop. It finds openings and hiring contacts across five tracks
(software, QA, technical support, data, technical training) and many countries, records where every work address
came from, drafts short emails in your voice, and sends only the exact emails you approved, one at a time, inside
the time window you approved. It starts in **simulation mode with Gmail disconnected** and never sends anything
until you connect Gmail, switch on live mode and approve a new live batch.

Built for Purvam Prajapati from the ReachDesk brief (19 December 2026).

## Quick start

```bash
./install.sh            # macOS/Linux
./reachdesk.sh demo     # safe demo: fictional employers, fake transport, separate data folder
./reachdesk.sh          # your real desk on http://127.0.0.1:8765 (one-time sign-in link is printed)
./reachdesk.sh open     # reopen the running app in your browser
```

Windows (PowerShell, from the ReachDesk folder; step by step in [docs/WINDOWS.md](docs/WINDOWS.md)):

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
.\reachdesk.bat demo
.\reachdesk.bat
```

Then: **Discover → Run now**, **Review & schedule → Prepare drafts**, review, **Freeze**, and approve a
*simulation* batch to see the whole path with nothing delivered. The plain-language guide is
[docs/GUIDE.md](docs/GUIDE.md).

## How sending is restricted

| Step | Who | What it can do |
|---|---|---|
| Discovery worker | separate process, holds the **discovery** signing key | fetches permitted public sources, seals each exact address it found together with the source URL, time and excerpt |
| Local web service | holds the **approval** signing key, never Gmail credentials | shows evidence, drafts, freezes a fixed batch, signs one single-use approval per item when you click "Approve and schedule these N emails" |
| Sender worker | separate process, holds Gmail credentials, only **public** keys | takes an approved item id, verifies both signatures, re-runs every check, builds a fresh plain-text message, inspects the bytes (one To, no Cc/Bcc/Reply-To, no extra headers, no unapproved attachment), then calls `users.messages.send` |

A typed, pasted, imported or AI-written address has no discovery seal, so it can never be sent. A new discovery,
an edited draft or a blocked item never fills a free slot. Google's `gmail.send` permission does not limit who you
can email; ReachDesk's sender enforces it in code. A stolen token or a compromised computer is outside that
guarantee: disconnect or revoke at any time (Settings, `./reachdesk.sh sender revoke`, or your Google account
permissions page). Details: [docs/SECURITY.md](docs/SECURITY.md).

## Stop all sending

* Press **Pause all sending** (top right of every screen), or run `./reachdesk.sh pause`.
* Stop the sender: Settings → *Stop sender*, or close the app.
* Disconnect or revoke Gmail: Settings → Gmail connection.

A message already handed to Gmail cannot be recalled by ReachDesk.

## Documents

* [docs/WINDOWS.md](docs/WINDOWS.md) — step-by-step Windows install and daily use
* [docs/GUIDE.md](docs/GUIDE.md) — install, dry run, Gmail connection, first live batch, pause, revoke, restore
* [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md) — creating your own Google OAuth desktop client (gmail.send only)
* [docs/SOURCES.md](docs/SOURCES.md) — what each source provides, terms, limits, verified prices, first-run yield
* [docs/SECURITY.md](docs/SECURITY.md) — threat model, controls and their limits
* [docs/TESTING.md](docs/TESTING.md) — acceptance tests A–I with actual results
* [docs/CONTINUATION.md](docs/CONTINUATION.md) — handoff note for another developer or AI agent

## Layout

```
reachdesk/            application package (Python 3.10+, SQLite, stdlib HTTP server, vanilla JS UI)
  discovery/          feeds (Greenhouse, Lever, Ashby, SmartRecruiters, JobTech, Remotive, Arbeitnow), pages, contact rules
  drafting/           local evidence-based drafting, voice inference, quality checks
  sender/             message builder + inspector, fake and Gmail transports, OAuth, worker
  security/           Ed25519 keys, sealed evidence, signed approvals
  server/, web/       loopback-only local service and UI
  migrations/         SQLite schema
tests/                acceptance tests (fictional data under reserved .example domains)
scripts/              starter report generator
```

Your data lives outside the code in `~/.reachdesk` (or `$REACHDESK_HOME`): database, signing keys, frozen
attachments, backups. Keep that folder private; never commit it.

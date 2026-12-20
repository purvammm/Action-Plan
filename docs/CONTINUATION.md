# Continuation note (for another developer or AI agent)

State on 20 Dec 2026: version 0.1.0, 114 tests passing (107 offline + 7 live). Simulation path complete end to end;
Gmail path implemented and tested with a fake live transport, never connected to a real account. Read
`docs/SECURITY.md` before changing anything in `security/`, `batches.py`, `gate.py` or `sender/`.

## Map

| Area | Files |
|---|---|
| Schema and migrations | `reachdesk/migrations/*.sql`, `reachdesk/db.py` |
| Discovery (separate process) | `discovery/runner.py` (runs, pacing, retries, coverage, path B pages, re-assessment), `discovery/adapters/*` (feeds), `discovery/classify.py` (tracks, eligibility), `discovery/contacts.py` (address purpose rules, `RULES_VERSION`), `discovery/store.py` (upserts, sealing, demotion) |
| Evidence and approvals | `security/keys.py` (Ed25519, process roles), `security/seal.py` |
| Gate shared by freeze/approve/sender | `gate.py` |
| Batches | `batches.py` (plan, freeze, approve, cancel) |
| Scheduling | `scheduling.py` |
| Sender (separate process) | `sender/worker.py`, `sender/message.py`, `sender/transports.py`, `sender/gmail_auth.py` |
| Drafting | `drafting/engine.py`, `drafting/quality.py`, `drafting/voice.py`, `ranking.py` |
| Services and API | `services.py`, `portability.py`, `optional.py`, `server/app.py`, `server/api_views.py`, `web/*` |
| Seeds | `data/registry_seed.py`, `data/india_pages_seed.py`, `data/profile_seed.py`, `data/policies.py`, `data/geo.py` |
| Fixtures | `demo_data.py` (fictional `.example` web), `demo.py` |

## Commands

```
./install.sh                      # venv + deps + setup
./reachdesk.sh                    # app + simulation sender
./reachdesk.sh discover --tasks   # discovery run + queued page tasks
./reachdesk.sh reassess           # apply new classification/contact rules to stored data (can only withhold)
./reachdesk.sh drafts             # prepare review drafts
./reachdesk.sh sender run --live  # live sender (needs Gmail + live mode)
./reachdesk.sh pause [--off]      # pause/resume all sending
./reachdesk.sh open                # reopen the running app with a fresh one-time sign-in link
./reachdesk.sh demo [--reset]     # fictional demo (idempotent; --reset rebuilds)
# Windows: the same commands through .\reachdesk.bat; install with install.ps1 (docs/WINDOWS.md)
python scripts/starter_report.py OUT   # private starter report (needs REACHDESK_HOME)
```

## Invariants that must hold

1. Only `discovery/store.store_found_address` → `security/seal.seal_email_evidence` creates sendable evidence, and
   only inside the discovery process role.
2. No API route accepts a recipient. `batches.freeze` takes the To address from sealed evidence only.
3. Approval binds every value the sender uses; the sender reloads frozen content itself and re-runs `gate.*`.
4. Unknown outcomes are never retried. Missed windows go to review. One dispatch per tick.
5. Simulation approvals never use Gmail; live needs a new live batch.

## Known limitations and next steps

* Contact coverage for India is thin from job-board APIs; most routes there are "apply officially". Path B (employer
  pages) found 5 published inboxes from 28 Gujarat/Indian sites. Next: more employer pages, careers-page JSON-LD,
  Workday/SuccessFactors are portals (application routes only).
* Russia: hh.ru API needs an authorised app (403 without). Manual links only.
* Track/eligibility rules are regex-based. Re-run `./reachdesk.sh reassess` after changing them (bump
  `contacts.RULES_VERSION` to re-check addresses on unchanged postings at the next refresh).
* `parse_location` uses a city table; unknown cities fall back to the country zone (marked uncertain).
* `install.ps1` was run under PowerShell 7 on Linux only; Windows PowerShell 5.1, `reachdesk.bat` (kept CRLF via
  `.gitattributes`) and OS credential stores were not executed on Windows/macOS.
* The model adapter, Hunter and Brave adapters are implemented but only tested with fake HTTP; they stay off with
  zero budget until the user enables them.
* The UI is a single vanilla JS file (`web/app.js`); there is no build step.

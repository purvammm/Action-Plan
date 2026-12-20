# Continuation note (for another developer or AI agent)

State on 20 Dec 2026: version 0.2.0 on branch `reachdesk-v2` (0.1.0 is on `reachdesk`). People first: Find people
is the default; vacancies are an optional feature that is off by default. Simulation path complete end to end;
Gmail path implemented and tested with a fake live transport, never connected to a real account. Test results:
[TESTING.md](TESTING.md). Read [SECURITY.md](SECURITY.md) before changing anything in `security/`, `batches.py`,
`gate.py` or `sender/`, and [WRITING.md](WRITING.md) before changing `drafting/`.

## Map

| Area | Files |
|---|---|
| Schema and migrations | `reachdesk/migrations/*.sql` (`003_people_first.sql` is v2), `reachdesk/db.py` (pre-migration copy) |
| Find people (discovery process) | `people/search.py` (search runs, staged tasks, pause/resume, retries, provider caps), `people/crawl.py` (company pages within robots.txt, pacing, page budget, cache), `people/extract.py` (people from JSON-LD, cards, bylines), `people/store.py` (people, sources, address classes, sealing, dedup, best route), `people/roles.py` (actual role from title), `people/eligibility.py` (remote labels and evidence), `people/rank.py` (relevance without vacancy points) |
| Connectors | `connectors/remoteintech.py`, `connectors/himalayas.py`, `connectors/directories.py`, `connectors/__init__.py` (status), `optional.py` (Hunter, Apollo search and enrichment, Snov.io, Brave, model adapter) |
| Seeds | `data/roles_seed.py` (fields, roles, contact types, search titles, query templates), `data/registry_seed.py`, `data/india_pages_seed.py`, `data/profile_seed.py`, `data/policies.py`, `data/geo.py` |
| Optional job search (discovery process) | `discovery/runner.py`, `discovery/adapters/*`, `discovery/classify.py`, `discovery/contacts.py` (address purpose rules, shared with Find people), `discovery/store.py`, `ranking.py` |
| Evidence and approvals | `security/keys.py` (Ed25519, process roles), `security/seal.py` |
| Gate shared by freeze, approve and sender | `gate.py` |
| Batches | `batches.py` (plan, freeze, approve, cancel; writing checks re-run here) |
| Scheduling | `scheduling.py` |
| Sender (separate process) | `sender/worker.py`, `sender/message.py`, `sender/transports.py`, `sender/gmail_auth.py` |
| Drafting | `drafting/enquiry.py` (the writer), `drafting/quality.py` (checks), `drafting/voice.py` |
| Services and API | `services.py`, `portability.py`, `server/app.py`, `server/api_views.py`, `web/app.js`, `web/app.css` |
| Fixtures | `demo_people.py` (fictional people web, provider fakes), `demo_data.py` (fictional job web), `demo.py` |

## Commands

```
./install.sh                         # venv + deps + setup (migrates an existing folder after copying it)
./reachdesk.sh                       # app + simulation sender
./reachdesk.sh find [--countries IN,SE --views india,remote --types recruiter,engineering_manager]
./reachdesk.sh find --resume RUN_ID  # continue a paused people search
./reachdesk.sh connectors            # every source and its status
./reachdesk.sh drafts [--jobs]       # prepare review drafts (people by default; --jobs for job search)
./reachdesk.sh discover --tasks      # optional job search run + queued page tasks
./reachdesk.sh reassess              # apply new contact rules to stored data (can only withhold)
./reachdesk.sh sender run --live     # live sender (needs Gmail + live mode)
./reachdesk.sh pause [--off]         # pause/resume all sending
./reachdesk.sh open                  # reopen the running app with a fresh one-time sign-in link
./reachdesk.sh demo [--reset]        # fictional demo (idempotent; --reset rebuilds)
# Windows: the same commands through .\reachdesk.bat; install with install.ps1 (docs/WINDOWS.md)
python scripts/starter_report.py OUT # private people-first starter report (needs REACHDESK_HOME)
```

## Invariants that must hold

1. Only the discovery process role can seal evidence (`security/seal.seal_email_evidence`, called from
   `discovery/store.py` and `people/store.py`). Inferred and unsupported addresses live in `candidate_addresses`
   and are never sealed.
2. No API route accepts a recipient. `batches.freeze` takes the To address from sealed evidence only.
3. Approval binds every value the sender uses (including the view for new approvals); the sender reloads frozen
   content itself and re-runs `gate.*`. Writing checks re-run at freeze and approval.
4. A people search never creates drafts, batches or approvals. Nothing is added to a batch after freezing.
5. No vacancy is required anywhere in the people workflow, and no job row is ever created to stand in for one.
   `people/rank.py` gives zero points for a vacancy.
6. A listing, a directory tag, "remote" or "APAC" never makes a company *India explicitly supported*.
7. Unknown outcomes are never retried. Missed windows go to review. One dispatch per tick.
8. Simulation approvals never use Gmail; live needs a new live batch.

## Known limitations and next steps

* No directory pages (associations, accelerators, technology parks) ship with ReachDesk; add the ones you trust in
  Settings. The Himalayas company directory cannot be fetched (bot challenge, terms), so Himalayas is used through
  its public jobs API only.
* Hunter, Apollo, Snov.io and Brave were tested with fake HTTP only (no keys, zero budget by design). Snov.io's
  free plan needs test access granted by Snov.io before its API works.
* Person extraction and role classification are rule-based (`people/extract.py`, `people/roles.py`). Pages that
  render people only with JavaScript yield nothing; add those people by CSV import or use a provider.
* Remote labels come from English phrases in `people/eligibility.py`; pages in other languages give no remote
  evidence. A company with no clear statement stays *India eligibility unclear*; use *Set label* with a reason
  after you check.
* Russia: hh.ru API needs an authorised app (403 without). Manual links only.
* `parse_location` uses a city table; unknown cities fall back to the country zone (marked uncertain).
* `install.ps1` was run under PowerShell 7 on Linux only; Windows PowerShell 5.1, `reachdesk.bat` (kept CRLF via
  `.gitattributes`) and OS credential stores were not executed on Windows/macOS.
* The UI is a single vanilla JS file (`web/app.js`); there is no build step.

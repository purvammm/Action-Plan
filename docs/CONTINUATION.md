# Continuation note (for another developer or AI agent)

State on 20 Dec 2026: version 0.3.0 on branch `reachdesk-v2` (0.1.0 is on `reachdesk`). People first: Find people
is the default; vacancies are an optional feature that is off by default. 0.3.0 adds cloud mode: the same app run as
supervised services on one Ubuntu VM (Oracle Cloud Always Free), with saved searches on schedules, owner passkeys,
a phone dashboard, sender-owned Gmail web OAuth (off by default), encrypted backups and a deploy package. Cloud mode runs
for the owner on an Azure for Students VM since 21 Dec 2026 (installer, systemd, Let's Encrypt and the permission split
checked there; see TESTING.md). Simulation path
complete end to end; Gmail path implemented and tested with fake transports and a fake Google, never connected to a
real account. Test results: [TESTING.md](TESTING.md). Read [SECURITY.md](SECURITY.md) before changing anything in
`security/`, `batches.py`, `gate.py`, `sender/` or `cloud/auth.py`, [WRITING.md](WRITING.md) before changing
`drafting/`, and [CLOUD.md](CLOUD.md) before changing `cloud/` or `deploy/`.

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
| Cloud: config and storage | `cloud/settings.py` (environment), `cloud/storage.py` (refuse wrong storage, init), `cloud/health.py` (heartbeats, warnings) |
| Cloud: schedules and worker | `cloud/schedules.py` (occurrences, catch-up, tick), `cloud/worker.py` (leases, fencing, slices), `cloud/fixtures.py` (Lotus Ledger fixture web) |
| Cloud: web and sign-in | `cloud/web.py` (WSGI adapter, request rules, safe mode), `cloud/auth.py` (passkeys, sessions, codes), `cloud/cloud_views.py`, `server/extra_views.py` (dashboard, history, health), `cloud/activity.py` |
| Cloud: sender, Gmail, backups | `cloud/sender_service.py`, `cloud/gmail_web.py`, `cloud/backup.py`, `cloud/importer.py`, `cloud/cli.py` (`reachdesk cloud …`), `cloud/smoke.py` |
| Deploy | `deploy/install.sh`, `deploy/lib.sh`, `deploy/reachdesk-admin`, `deploy/upgrade.sh`, `deploy/rollback.sh`, `deploy/systemd/*`, `deploy/Caddyfile`, `deploy/gunicorn.conf.py`, `deploy/reachdesk.env.example`, `requirements-cloud.in` / `.lock` |
| Proof scripts | `scripts/hosted_proof.py` (closed-browser run), `scripts/ui_check.py` (layout at phone widths), `scripts/gateway_check.py` (Caddy + gunicorn config) |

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

# Server (cloud mode), on the VM; reachdesk-admin runs each command as the right service user
sudo /opt/reachdesk/src/deploy/install.sh --domain NAME.duckdns.org --data-device /dev/sdb --format --new
sudo reachdesk-admin status | logs SERVICE | smoke | enroll-code | stop-sending | backup | restore FILE | upgrade
# Locally: python -m reachdesk cloud {init,check,doctor,discovery,sender,tick,backup,restore,...} with the
# REACHDESK_* environment from deploy/reachdesk.env.example (tests use tests/cloudkit.py)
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
9. Cloud: a service never creates a database or writes elsewhere when storage looks wrong (`cloud/storage.check`).
   Only `reachdesk cloud init` creates one, once, on an empty volume.
10. Cloud: one active run per saved search and one run per occurrence (`UNIQUE(schedule_id, scheduled_for_utc)`);
    every write by a worker is fenced by its lease (`LostLease`). A scheduled search never drafts or sends.
11. Cloud: no private route works without an owner session; sensitive routes need a recent passkey check
    (`RECENT_AUTH` in `cloud/web.py`); pausing never does. The web service never holds the Gmail token or the seal key.
12. Cloud: a restore always ends in lockdown and never restores approvals; backups never contain private keys,
    tokens or sessions.
13. Keep-going searches (`cloud/schedules.py`, `_tick_keep_going`) count named people only (`activity.usable_people`),
    run one at a time, and stop at the goal, when nothing in scope is due, at `KEEP_GOING_DAILY_REQUESTS` page
    requests per 24 hours and after a failed run. They still never draft, approve or send.
14. Provider keys on a server live only in `/etc/reachdesk/secrets/discovery.env` (root, read by systemd for the
    discovery unit); the web service learns key names, never values, from the discovery heartbeat.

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
* Cloud mode runs on Azure for Students (docs/RUNBOOK.md, section K). Not yet run: an Oracle VM, an Oracle Object
  Storage upload and a restore on a real VM. The free Azure services end about 21 Dec 2027; move before then.
* Cloud: all services share one SQLite file (group-writable); keys and secrets are separated, rows are not.
* Cloud: a restore onto a new server creates new signing keys, so earlier seals stop verifying until discovery
  re-finds each address. Carrying keys inside backups would avoid that but widens what a stolen archive could do.

# Testing record

Run: `./.venv/bin/python -m pytest -q` (offline) or `REACHDESK_LIVE=1 ./.venv/bin/python -m pytest -q` (adds 9
read-only calls to public sources).

**Result on 20 Dec 2026, version 0.3.0:**

* offline, Linux, Python 3.11.15: **185 passed, 9 skipped** (the skipped ones are the live tests);
* the 46 cloud tests (`tests/test_cloud_*.py`) on Python 3.12.16 with SQLite 3.54.1, in a virtualenv holding only
  `requirements-cloud.lock` (installed with `--require-hashes`) plus pytest: **46 passed**.

0.2.0 had 136 offline tests (0.1.0 had 107). 0.3.0 adds the cloud tests. All offline tests use fictional companies
and people under the reserved `.example` domain, a controlled clock and the fake transport. `REACHDESK_TEST_MODE=1`
disables the Gmail transport, OAuth, backup uploads and the HTTP client for paid services, so a real email, a real
Google call or a paid call is impossible during tests.

## Cloud mode (0.3.0)

Status: **running on the owner's Azure for Students VM since 21 Dec 2026** (results below the table). Not run yet: an
Oracle VM.

| Requirement | Expected | Actual | Evidence | Result |
|---|---|---|---|---|
| Searches run with every browser closed | the timer queues runs and the worker finishes them with nobody signed in | runs 2 and 3 were started by the schedule; the web log shows **0 requests** between 21:33:02Z and 21:35:08Z | `scripts/hosted_proof.py` (evidence below), `test_recurring_search_runs_finds_new_person_and_never_drafts` | pass |
| One run per occurrence | duplicate ticks and double taps start one run | one run | `test_duplicate_ticks_and_double_taps_start_one_run` (UNIQUE schedule + time) | pass |
| Keep-going searches | next run 2 minutes after the last; pauses at the goal and restarts when the count drops; waits when nothing is left, at 5,000 requests a day, after a failure and for another keep-going search | as expected; team inboxes listed, not counted; a site that does not name its company is not re-checked every run | `test_keep_going_runs_back_to_back_until_the_goal_then_waits_for_sending`, `test_keep_going_stops_at_the_daily_page_limit_and_takes_turns`, `test_team_inboxes_are_listed_but_not_counted`, `test_a_website_that_does_not_name_the_company_is_not_rechecked_every_run`, `test_a_company_whose_site_check_failed_waits_for_the_recheck_interval` | pass |
| Profile links and provider keys | a company page's LinkedIn link goes to the right person; on a server only the search service holds lookup keys; Hunter asks for personal addresses only | as expected | `test_profile_links_on_a_team_page_go_to_the_right_person`, `test_on_a_server_only_the_people_search_service_holds_provider_keys`, `test_hunter_asks_for_personal_addresses_only` | pass |
| Missed intervals | one catch-up run, not a burst | one | `test_missed_intervals_collapse_into_one_catch_up` | pass |
| Worker killed mid-run | the run is taken over and finished, nothing lost or doubled | SIGKILL at 21:34:09Z; run finished with attempts=2 and found the new person | proof; `test_a_takeover_reruns_the_task_a_killed_worker_left_running`, `test_lease_fencing_stops_a_worker_that_lost_its_run` | pass |
| Pause, stop after this run, cancel | survive restarts | as expected | `test_pause_survives_a_restart_and_resume_continues`, `test_stop_after_this_run_and_cancel` | pass |
| Phone dashboard | "Since your last visit", windows, every count opens its records, no overflow | 52 views (13 screens × 375/390/430/1280 px), no overflow, no console errors | `scripts/ui_check.py`; `test_saved_search_through_the_api_and_activity_checkpoint` | pass (Chromium); Safari unverified |
| Owner-only access | nothing private before enrollment; first passkey needs the console code | as expected; second browser signs in with the synced passkey | `test_everything_private_is_closed_until_the_owner_enrolls`, `test_enroll_sign_in_second_browser_and_sign_out_everywhere`, `test_a_stale_enrollment_code_explains_itself_and_never_locks_the_owner_out`, proof browser B | pass |
| Request checks | wrong Host, Origin, missing CSRF and cross-site requests refused; sensitive actions need a recent passkey; pausing never does | as expected | `test_forged_and_cross_site_requests_are_refused`, `test_sensitive_actions_need_a_recent_passkey_check_but_pausing_never_does`, `test_recovery_code_gives_a_short_session_once` | pass |
| Gmail web OAuth | PKCE, single-use state, scope and account checks, token encrypted, live mode untouched | as expected against a fake Google | `tests/test_cloud_gmail.py` (6 tests) | pass; real Google consent unverified |
| No real email | simulation by default; live needs the server switch, a confirmed account and live mode | as expected | `test_live_needs_the_server_switch_and_a_confirmed_account`, `test_gmail_switch_off_blocks_connect_and_live_mode`; proof: drafts, approvals, send attempts, jobs all **0** | pass |
| Sender safety on the server | one sender; lost responses never retried; restart marks "Unknown, check Sent" | as expected | `tests/test_cloud_sender.py` (6 tests) | pass |
| Wrong storage | refuse to start, explain on every page | missing mount, marker, empty, corrupt, foreign, emptied and read-only all refused | `test_storage_refuses_missing_mount_marker_empty_corrupt_foreign_and_emptied`, `test_a_read_only_volume_is_reported`, `test_storage_problems_put_the_web_service_in_safe_mode` | pass |
| Encrypted backup and restore | unreadable without the recovery key; tamper and truncation detected; restore in lockdown on a clean host; same recovery key keeps working | as expected | `test_encrypted_backup_restores_on_a_clean_host_in_lockdown`, `test_backup_status_works_for_a_service_that_cannot_see_the_upload_url`, `test_uploads_go_to_oracle_or_azure_write_only_links`; upload from the VM to Azure Blob Storage: HTTP 201 | pass; restore on a real VM and an Oracle upload unverified |
| Laptop import | dry run; twice adds nothing; most restrictive state wins | as expected | `test_importing_laptop_history_twice_keeps_the_most_restrictive_state` | pass |
| Upgrade and rollback | 0.2.0 → 0.3.0 migration; the old code still runs on the migrated file | as expected | `test_previous_code_version_runs_on_the_migrated_database`; on the VM: upgrade, rollback and upgrade again, each ending with 51 passing smoke checks | pass |
| HTTPS gateway | TLS, headers, `/oauth/gmail/*` only to the sender, sign-in required, 10 MB limit, no query strings in logs, friendly page when down | **12 of 12** checks passed locally (Caddy v2.11.9, local CA); on the VM a Let's Encrypt certificate, TLS 1.3, HTTP/2, HSTS, CSP, http → https (308), `/api` 401 without sign-in, `/oauth/gmail/*` answered by the sender | `scripts/gateway_check.py`; checks from outside the VM | pass |
| systemd units | valid units with the hardening options | `systemd-analyze verify` clean; on the VM (systemd 255) all services and the three timers run | units in `deploy/systemd/` | pass |
| Install scripts | no shell errors | ShellCheck 0.12.0 clean; `install.sh --format --new --seed-registry` ran start to finish on Ubuntu 24.04.5 | `deploy/*.sh`, `deploy/reachdesk-admin` | pass |
| Separate service users | each user reads only its own secrets; network limits on each unit | on the VM each of the five users can read exactly its own secrets (25 read checks) and each unit has its own user, `NoNewPrivileges` and its network limit | `sudo reachdesk-admin smoke` | pass |
| Pinned dependencies | install with hashes on ARM64 and x86_64 | x86_64 installed with `--require-hashes`; all 17 ARM64 wheels downloaded and hash-checked | `requirements-cloud.lock` | pass |
| SQLite with the WAL-reset fix | bundled SQLite ≥ 3.51.3 | 3.54.1 in Python 3.12.16 (x86_64 build checked; ARM64 is the same release) | `reachdesk cloud check` | pass (x86_64) |
| ₹0 per month | only free resources | Azure for Students: free VM size and disks; the public IPv4 address (at most $3.65 a month) comes from the student credit, no card | docs/CLOUD.md | pass for 12 months (see the first bill in the portal); Oracle unverified |
| iPhone | Safari and the Home Screen app, passkey with Face ID | the live site opens at iPhone size in Chromium with no console errors | — | unverified until the owner signs in |

**The owner's VM** (21 Dec 2026): Azure for Students, Standard_B2ats_v2 (2 vCPUs, 836 MB usable memory) in India
South Central, Ubuntu 24.04.5, systemd 255, a 64 GB Premium SSD data disk at `/var/lib/reachdesk`. The installer ran
once from start to finish (data disk formatted, Python 3.12.16 with SQLite 3.54.1, release built from
`requirements-cloud.lock` with hashes, Duck DNS updated, Let's Encrypt certificate issued) and ended with every smoke
check passing; after the backup link was added there were 51. With all services running the VM used 351 MB of memory
and none of the 2 GB swap file. The backup link was tested directly: creating a file worked (201) and overwriting,
reading, listing and deleting were all refused (403). Real people searches have not run there yet; the owner starts
them after signing in.

**Hosted proof** (`scripts/hosted_proof.py`, 20 Dec 2026, real processes and a real browser, fictional data): the
services ran as separate processes (gunicorn with `deploy/gunicorn.conf.py`, the discovery worker, the sender in
simulation, the schedule timer) under a supervisor that restarts them like systemd. Browser A enrolled a passkey
through the UI, saved "India + Remote from India" with *Run now and repeat* every minute, and closed at 21:33:02Z.
Run 1 found 23 people; between runs a sixth person joined a fixture team page; run 2 was killed mid-fetch and finished
on its second attempt with that 1 new person; run 3 found nothing new. A clean browser B signed in with the copied
passkey and saw the same results, with no console errors. Requests and bytes per run: 49 / 18.0 kB, 30 / 10.3 kB,
26 / 11.9 kB. Peak memory (PSS): web 67.5 MB, discovery 27.7 MB, sender 21.6 MB, timer 21.7 MB.
Screenshots (fictional data): [passkey setup](screenshots/08-cloud-set-up-passkey.png),
[home on a phone](screenshots/09-cloud-home-phone.png), [saved searches](screenshots/10-cloud-saved-searches.png).

## The brief's section 6 ("Prove it")

All in `tests/test_v2_people_first.py` unless another file is named. Every one passed.

| Requirement | Test | What it checks |
|---|---|---|
| Job connectors disabled, empty jobs table | `test_search_across_countries_with_job_connectors_off_and_no_jobs`, `test_no_fake_jobs_from_pages` | job search is off; a full people search stores no vacancy, calls no job board and invents no job; addresses found on pages have no job attached |
| Multi-country search including overseas remote teams | `test_search_across_countries_…` | one search over IN, SE, PT, SG, CA and US finds people in India and Sweden and remote teams (Orbit Remote, Kestrel Cloud) |
| A company with no openings and more than three relevant people | `test_search_across_countries_…` | Sabarmati Systems says "We have no open positions right now"; 6 relevant people found: Kavya Desai (CTO), Rohan Shah (engineering manager), Meera Joshi (team lead), Imran Patel (recruiter), Nisha Iyer (HR), Vikram Rao (developer) |
| Manager found → email sourced → enquiry → approved → simulated, with no job record | `test_manager_found_email_sourced_enquiry_written_and_simulated_without_a_job` | Rohan Shah's address is sealed from the team page; freezing fails until you decide the purpose; the enquiry matches the brief's manager example; one simulated send with `job_id` empty and zero jobs in the database; the sent draft cannot be edited or rejected afterwards |
| India-supported, unclear and country-restricted remote teams | `test_remote_labels_supported_worldwide_unclear_and_excluded`, `test_eligibility_never_trusts_remote_apac_or_one_listing`, `test_locations_recorded_separately` | Kestrel Cloud *supported* (its own page outranks an APAC directory tag), Orbit Remote *worldwide*, Driftwood Data and Quiet Corp *unclear*, Maple Ledger ("must be based in the United States or Canada") and Prairie Pay *excluded*; "remote", "APAC" and one listing never prove support; HQ, team, recipient and permitted locations are stored separately; excluded companies get no Remote from India draft |
| Duplicates | `test_duplicates_across_sources_roles_and_runs` | the same person from a page, Hunter and Apollo (obfuscated surname) and from a second run is one contact with several sources |
| Missing emails | `test_missing_work_email_keeps_person_with_best_official_route` | people with no address stay visible with the best official route (here the company's recruiting inbox) and cannot be drafted |
| Exhausted credits | `test_exhausted_provider_credits_leave_free_discovery_working`, `test_a_failed_connector_shows_its_status_and_the_rest_keeps_working` | Hunter answering 429 is marked *quota exhausted*, its remaining tasks are skipped and the free crawl still finds people; a failed Remote In Tech download shows *failed* with the HTTP status and recovers on the next search |
| An opt-out | `test_opt_out_survives_rediscovery_and_person_stays_visible` | after "stop contacting", a forced re-search keeps the person visible as do-not-contact and no batch can include them |
| An edited message after approval | `test_edited_message_after_approval_is_not_sent` | of two approved items, the one edited afterwards is cancelled; only the unchanged one is sent |
| Four styles, short, no backstory | `test_four_styles_match_the_brief_and_stay_short`, `test_every_generation_path_follows_the_rules`, `test_quality_blocks_unsupported_claims_and_placeholders` | recruiter, manager, remote and peer enquiries match the brief's examples word for word with three subject options; regeneration, alternative wording, follow-ups and the model adapter prompt follow the same rules; backstory, asks, invented vacancies, clickbait and placeholders are blocked |

Other people-first tests: broad discovery never creates batches, approvals or sends; an unrelated vacancy closing
leaves people and conversations intact; ranking gives zero points for a vacancy; actual roles from titles and no
hiring authority inferred from seniority; no cap on names per company; pause, resume and incremental refresh;
robots.txt respected; a "do not contact our employees" statement blocks the company; Hunter and Apollo search, and
Snov.io, Apollo enrichment and Brave Search with fixtures (keys never in URLs, reveal flags always false, personal
and off-domain addresses dropped, SMTP-unknown kept as unsupported, on-site results re-checked and off-site results
left unfetched, usage recorded per provider); an imported CSV row cannot authorise a send; search queries never
contain "jobs", "vacancies" or "hiring"; a 0.1.0 database migrates with its placeholder jobs removed and a complete
pre-migration copy.

Printed by the tests (fictional data):

```
SIMULATED (no job record): To rohan.shah@sabarmati.example
Subject: Is your Java team hiring?

Hi Rohan,

I'd love to join your Java team at Sabarmati Systems. Do you have any openings now or coming up soon?

I'd be happy to send over my résumé.

Thanks,
Purvam Prajapati
```

## The 0.1.0 acceptance tests (A–I)

All still pass. They cover deduplication (A), the fixed batch with a new discovery, an opt-out and an edit (B),
rejected recipients and forged evidence (C), failure handling (D), scheduling and time zones (E), outcomes (F),
writing (G), load (H) and live sources (I), plus contact rules (25), security (22), optional services (3) and the
launcher (5). Four were rewritten because 0.2.0 changes what they assert:

* `test_a_dedup.py`: a closed vacancy now withholds only the draft about that vacancy; a people-first enquiry to the
  same person still goes out.
* `test_f_outcomes.py`: an overseas enquiry asks the one openings question and never mentions sponsorship (0.1.0
  asked about work permits).
* `test_g_writing.py`: one clean enquiry per field, 12–60 words, at most three sentences, no backstory and no job.
* `test_optional_services.py`: Hunter results become provider-reported or unsupported candidates instead of leads.

## Live checks (real sources, not test data)

Read-only, on 20 Dec 2026 with `REACHDESK_LIVE=1`. Only aggregate counts were printed; nothing was stored.

| Source | Result |
|---|---|
| Remote In Tech archive (`codeload.github.com/remoteintech/remote-jobs`) | 877 company profiles. Region tags: worldwide 397, americas 184, other 145, europe 84, americas-europe 42, asia-pacific 25. Remote policies: fully-remote 397, remote-friendly 252, hybrid 136, remote-first 92 |
| Himalayas public API (`q=java developer`, `country=IN`, page 1) | 20 listings from 12 companies; 19 name India in their location restrictions, 1 lists none. From listings alone every company stays *India eligibility unclear*, as designed |
| Job-board APIs (optional job search) | Greenhouse `gitlab` 228 jobs, Lever `palantir` 315, Ashby `ashby` 60, SmartRecruiters `Endava` 171, JobTech "junior utvecklare" 48; unknown Greenhouse and Lever boards return 404 and are reported |

Earlier the same day `himalayas.app/companies` answered HTTP 403 with a bot challenge, which is why the company
directory is linked rather than fetched. No paid provider was called: there are no keys and the budgets are zero.

## Demo (fictional data)

`./reachdesk.sh demo --reset`: 8 companies in scope, 23 people, 27 pages fetched, 0 failures, 7 purpose decisions
made on your behalf, 6 drafts, one batch of 6 approved, 6 simulated sends, 0 vacancies in the database.

## Upgrade and rollback on a 0.1.0 folder

A 0.1.0 demo folder was built with the 0.1.0 code (schema 2; 24 jobs, 18 contacts, 6 drafts in review, 10 sent).
`reachdesk setup` from 0.2.0 saved `backups/pre-migration-003-20261220-152222.sqlite3`, migrated to schema 3,
classified 18 contacts and re-checked the 6 drafts in review: all 6 were blocked by the 0.2.0 writing rules (they
described your teaching work). `report` and `connectors` worked on the upgraded folder. Copying the pre-migration
file back and deleting the `-wal`/`-shm` files brought back schema 2 with the original drafts, and the 0.1.0 code
ran `report` on it.

## UI check

Headless Chromium (Playwright) against the demo app: every view at 1366×900 and 390×844 (iPhone width) with no
console errors, no horizontal overflow and no heading hidden under the navigation. The app opens on Find people with
separate counts (companies 10, people 20, team inboxes 3, work emails 19, eligible recipients 10, needing your
decision 7, drafts 6, approvals 6, replies 1, useful replies 1, vacancies 0) and 23 rows. The person drawer shows
sources, "Hiring authority: not stated (never inferred from seniority)" and the company controls. Remote from India
shows supported 2, worldwide 1, unclear 2, excluded 3. A sent draft opens read-only. Results shows outcomes by
subject style. Screenshots (fictional demo data): [Find people](screenshots/01-find-people.png),
[person drawer](screenshots/02-person-drawer.png), [Remote from India](screenshots/03-remote-from-india.png),
[draft editor](screenshots/04-draft-editor.png), [Results](screenshots/05-results.png),
[Settings → Connectors](screenshots/06-settings-connectors.png) and [Find people on a phone](screenshots/07-find-people-phone.png).

## Not tested here

* A real Gmail send and the real OAuth consent flow (no Google account was connected, by design). The Gmail
  transport is exercised through a fake live transport.
* Hunter, Apollo, Snov.io, Brave Search and the model adapter against their real endpoints: fixtures only.
* OS credential stores (macOS Keychain, Windows Credential Manager): the build machine has none, so key files with
  mode 0600 were used and persistent Gmail storage correctly refused.
* Windows: `install.ps1` was executed under PowerShell 7.7.1 on Linux. Windows PowerShell 5.1, `reachdesk.bat` and
  the macOS `.command` launcher were not executed; the batch file is checked for CRLF line endings and plain ASCII.
* Safari on iPhone and a private tunnel (Tailscale/SSH).
* Cloud: an Oracle VM and an Oracle Object Storage upload, a restore on a real VM, and a physical iPhone (see the
  cloud table above).

# Testing record

Run: `./.venv/bin/python -m pytest -q` (offline) or `REACHDESK_LIVE=1 ./.venv/bin/python -m pytest -q` (adds 9
read-only calls to public sources).

**Result on 20 Dec 2026 (Linux, Python 3.11.15), version 0.2.0:**

* offline: **136 passed, 9 skipped** (the skipped ones are the live tests);
* with `REACHDESK_LIVE=1`: **145 passed, 0 failed**.

0.1.0 had 107 offline tests; 0.2.0 adds 28 people-first tests in `tests/test_v2_people_first.py` and one launch
test for the starter report. All offline tests use fictional companies and people under the reserved `.example`
domain, a controlled clock and the fake transport. `REACHDESK_TEST_MODE=1` disables the Gmail transport, OAuth and
the HTTP client for paid services, so a real email or a paid call is impossible during tests.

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

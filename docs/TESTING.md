# Testing record

Run: `./.venv/bin/python -m pytest -q` (offline, 107 tests) or `REACHDESK_LIVE=1 ./.venv/bin/python -m pytest -q`
(adds 7 read-only calls to public job APIs).

**Result on 20 Dec 2026 (Linux, Python 3.11.15): 114 passed, 0 failed** (including the 7 live tests). A clean
install through `install.sh` on Python 3.12.13 ran the batch, rejection and security files: 34 passed.

All offline tests use fictional employers and people under the reserved `.example` domain, a controlled clock and
the fake transport. `REACHDESK_TEST_MODE=1` disables the Gmail transport and OAuth entirely, so a real email is
impossible during tests.

## Acceptance tests from the brief

| Brief | File | What is checked | Result |
|---|---|---|---|
| A | `test_a_dedup.py` | same feeds imported twice do not change any count; one job posted in Bengaluru and Pune is one opening with both locations; one recruiter linked to 3+ roles is one contact and one draft; a shared inbox linked to 3 jobs gets one draft; a closed job and a source that removed the address both withhold an approved item; an outage marks jobs *inaccessible* (not closed) and queues a retry | 7 passed |
| B | `test_b_batch.py` | 12 approved items, then one new discovery, one opt-out and one edited draft: exactly 10 simulated sends to the 10 unchanged approved addresses, 0 replacements, 2 withheld; the comparison of approved vs sent addresses is printed | passed |
| C | `test_c_rejections.py` | a typed address (API rejects unknown fields), a CSV-inserted contact, a forged discovery record (bad seal), a swapped database address (trigger blocks it; bypassing the trigger breaks the signed approval), a swapped contact address, a newly generated message, modified résumé bytes, hidden Bcc, two To headers, a recipient list, Reply-To, a header newline, an instruction in a job description to forward the résumé, and a changed address at the same company | 11 passed |
| D | `test_d_failures.py` | copied approval, double-clicked approval (one grant), wrong digest/count, two concurrent workers (one send), crash after hand-off (held as unknown, never resent), timeout after possible acceptance (held, reconciled, no retry), expired freeze and expired grant, disconnected Gmail, wrong sender (all pending live items invalidated), simulation never becomes live, fake live path sends exactly the approved item, stale approval, pause just before dispatch (approval not consumed, sends once after resume), restore from an old backup (no restarted campaign, newer suppression kept) | 13 passed |
| E | `test_e_schedule.py` | India→Stockholm across the 28 Mar 2027 DST change (09:30 CET = 08:30 UTC Friday, 09:30 CEST = 07:30 UTC Monday, window ends 15:30/14:30 UTC); UAE works Fridays, Saudi weekend skips to Sunday; unknown location flagged; sleeping laptop: no burst, spacing ≥ 7 min; missed window returns to review; overlapping batches stay within daily/hourly ceilings; employer cooldown; daily ceiling | 8 passed |
| F | `test_f_outcomes.py` | no reply data stays unknown; a recorded reply cancels pending items and pauses the company; opt-out survives rediscovery; two bounces pause all sending; portal-only employer and no-email routes go to official application; unconfirmed sponsorship produces a question and a visa claim is blocked; follow-up off by default and needs a new approval; drafts make no delivery, inbox, application, attachment, visa, years or certification claims | 8 passed |
| G | `test_g_writing.py` | exaggerated and stale claims, fabricated familiarity, wrong and other names, other employers, generic text, clichés, attachment claims, false `Re:`, placeholders; one clean draft per track printed for all five tracks | 4 passed |
| H | `test_h_load.py` | 10,000 synthetic contacts, 4,000 jobs, 2,000 employers: insert 0.20 s, search 7 ms, review queue + coverage 7 ms | passed |
| I | `test_i_live_sources.py` | live, read-only: Greenhouse `gitlab` 228 jobs (146 ms), Lever `palantir` 315 (565 ms), Ashby `ashby` 60 (116 ms), SmartRecruiters `Endava` 171 (987 ms), JobTech "junior utvecklare" 48 (1,667 ms); unknown Greenhouse and Lever boards return 404 and are reported | 7 passed |

Other files: `test_contact_rules.py` (25: purpose rules built from patterns seen in real postings: accommodation,
privacy, fraud, agency, legal/AI-opt-out and document-return notices excluded; explicit invitations published;
union and placeholder mailboxes excluded; run-together addresses repaired; domain relations), `test_security.py`
(22: SSRF guards for local/private/metadata addresses, DNS to private IPs, redirects, decompression bombs; key
roles; Gmail/OAuth disabled in tests; CSV formula protection; UI never uses `innerHTML`; local service requires the
session, checks Host/Origin/Sec-Fetch-Site/CSRF and rejects unknown fields), `test_optional_services.py` (3), `test_launch.py` (4: demo re-run and reset, refusal to reset a non-demo folder, `open` when the app is not running, Windows launcher line endings and encoding).

## Live discovery pass (actual, not demo)

Private data folder, 19 Dec 2026 15:00–15:22 UTC, plus an employer-page crawl 15:27–15:31 UTC:

| Measure | Count |
|---|---|
| Sources checked / worked / failed | 266 / 183 / 83 (failures are mostly unknown board tokens, each recorded with its HTTP status) |
| Distinct employers with openings | 864 |
| Distinct open openings | 20,473 |
| In the five tracks | 4,608 |
| Credible (eligible 204, stretch 60, uncertain 1,305) | 1,569 |
| Named people / team inboxes | 380 / 37 |
| Distinct sealed work addresses | 349 |
| Published for candidate questions or applications | 213 |
| Needs review | 136 |
| Named, no public address (manual route) | 68 |
| Drafts prepared for review | 38 |
| Approved / sent / Gmail connected | 0 / 0 / never |

Simulated counts (demo and tests) are separate: the demo dispatches 10 fictional simulated sends; Results labels
them `accepted_simulated`.

## UI check

Headless Chromium against the running app (demo data): every view rendered at 1366×900 and three views at 390×844
(iPhone width) with no console errors and no horizontal overflow; keyboard `j`/`x` selected two rows; the schedule
preview, freeze screen, person drawer and draft editor opened; the approve button stayed disabled until the
"I have read every message" box was ticked and read "Approve and schedule these 2 emails".

## Not tested here

* A real Gmail send and the real OAuth consent flow (no Google account was connected, by design). The Gmail
  transport is exercised through a fake live transport; the real one needs your desktop OAuth client.
* OS credential stores (macOS Keychain, Windows Credential Manager): the build machine has none, so key files with
  mode 0600 were used and persistent Gmail storage correctly refused.
* Windows: `install.ps1` was executed end to end under PowerShell 7.7.1 on Linux (fresh install, re-run, and the
  missing-Python message). Windows PowerShell 5.1, `reachdesk.bat` and the macOS `.command` launcher were not
  executed; the batch file is checked for CRLF line endings and plain ASCII.
* Safari on iPhone and a private tunnel (Tailscale/SSH).
* Optional paid services against real endpoints (Hunter, model provider, Brave Search): tested with fake HTTP only.

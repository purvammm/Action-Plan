# ReachDesk guide

This walks from a fresh install to a dry run, a Gmail connection, your first live batch, and how to pause, revoke
and restore. Everything runs on your laptop. Nothing is sent until you complete the live-mode steps in section 8.

## 1. Install

You need Python 3.10 or newer and Chrome or Edge.

* macOS / Linux: `./install.sh`
* Windows: `powershell -ExecutionPolicy Bypass -File .\install.ps1` (step by step: [WINDOWS.md](WINDOWS.md))

The installer creates `.venv`, installs pinned dependencies (`requirements.txt`) and runs `reachdesk setup`, which
creates your private data folder (`~/.reachdesk`, or `REACHDESK_HOME`), the SQLite database, two signing keys and
the starter employer registry. Re-running it is safe.

To try everything with fictional data first: `./reachdesk.sh demo` (separate folder `~/.reachdesk-demo`, fake
transport, opens on port 8766).

## 2. Start the app

`./reachdesk.sh` (macOS: double-click `ReachDesk.command`; Windows: `reachdesk.bat`).

* The terminal prints a **one-time sign-in link** (`http://127.0.0.1:8765/login?t=…`) and opens it. If you close
  the browser, run `./reachdesk.sh open` (Windows: `.\reachdesk.bat open`) to open a fresh one-time link.
* The service listens on `127.0.0.1` only. It checks the Host and Origin headers, needs the session cookie, and
  every change needs a CSRF token.
* A **simulation sender** starts with it. The header always shows the mode, the Gmail state, whether the sender
  is running and the next due item. The red **Pause all sending** button is on every screen.

## 3. Confirm your profile (Settings → Profile fact bank)

The fact bank is seeded from your brief. Only facts with **May appear in emails** switched on are used. The
200-question figure and all projects start switched off until you reconfirm them; personal details (notice period,
compensation, work rights, relocation, links, availability) stay empty until you add them. Editing a fact updates
its confirmation date. Use *Import a résumé* to get proposed facts: nothing is added until you accept a candidate,
and accepted facts start with email use off. Click **I have reviewed these facts** before your first live batch.

Voice: choose a style or paste two or three of your own emails (private details removed). Only the inferred
settings are stored, never the sample text. *Learn from my approved edits* is off by default.

## 4. Discover

**Discover → Run now** starts the discovery worker in its own process. It:

* reads documented job-board APIs (Greenhouse, Lever, Ashby, SmartRecruiters), Sweden's public JobTech API,
  Remotive and Arbeitnow, with per-host pacing, backoff and a retry queue;
* classifies each opening (track, level, years, graduation window, sponsorship, relocation, language, shifts,
  on-call, travel, remote scope, portal-only text) and keeps the evidence snippet for each decision;
* reads addresses the employer wrote into the posting or listed as a vacancy contact, decides what each is for,
  and seals the ones it stores. Privacy, accommodation, fraud-report, agency, union, legal, sales, press and
  support mailboxes are dropped;
* records a coverage row for every market and track, including zeros, plus failures and suggested searches.

The starter registry also queues 40 Indian employer career pages (mostly Gujarat) for the employer-first path;
they are checked by the first run. Progress is written to `~/.reachdesk/logs/discovery.log`.

Refresh is incremental: unchanged postings are skipped, a posting missing from a complete successful fetch becomes
*closed*, and a temporary outage marks jobs *inaccessible* instead of closing them. Pause and resume a run from the
same screen. *Add a company* (domain, careers page, optional board token) and *Paste links* queue permitted pages
for the employer-first path: robots.txt is checked and only a few relevant same-site links are followed.

Scheduling discovery: set `discovery.auto_refresh_hours` in Settings to refresh while the app is open, or use your
operating system:

* macOS/Linux (cron, 07:30 daily): `30 7 * * * cd /path/to/reachdesk && ./reachdesk.sh discover --tasks`
* Windows Task Scheduler: action `reachdesk.bat`, arguments `discover --tasks`, start in the ReachDesk folder.

## 5. People and routes

Each address has one state:

* **published** — the employer or its recruiter listed it for questions about this role or for applications;
* **confirmed** — a current work address with evidence, but not explicitly for candidates; you decide with
  *This approach suits their role* before it can be used;
* **needs review** — the screen lists exactly what is missing (domain proof, purpose, owner);
* **no email** — a named person with no public address; use the official application or the manual link;
* **blocked** — opt-out, bounce, portal-only or another disqualifier; never sent.

The drawer shows the sealed source URL, retrieval time, method, excerpt and recent source checks.

## 6. Drafts

**Review & schedule → Prepare drafts** writes one draft for the best route at each employer (one contact per
employer at a time). Drafts use one verified detail from the posting and one approved fact, one question, and an
easy way to decline. The evidence panel shows what supports every claim. Checks block unsupported numbers or
durations, fabricated familiarity, wrong names, other employers' names, attachment or application claims,
visa-sponsorship claims, placeholders and false `Re:`/`Fwd:` subjects; they warn about clichés, generic text (the
swap test), length, repetition, near-duplicates and more than one question. Edit freely; your edits are kept with
history. *Shorter*, *Warmer*, *More direct*, *Concise alternative* and *Change the question* make a new version.

No attachment is added by default. To attach a résumé, add the PDF in Settings, open *Preview*, confirm you checked
it, then choose it in the draft.

## 7. Dry run (simulation)

1. Select specific rows (nothing is preselected; `j`/`k` move, `x` selects, `o` opens).
2. **Preview schedule** shows each time in IST and in the recipient's zone, the zone basis, per-day counts and why
   anything is excluded.
3. **Freeze selected for approval** shows the sender, every exact To address, contact, employer, job, source,
   subject, full body, links, attachment, times, window and expiry.
4. Tick *I have read every message* and click **Approve and schedule these N emails**.

The simulation sender dispatches each item inside its window through the fake transport (it stores only a hash of
the message). Results counts simulated acceptances separately from Gmail acceptances.

## 8. Connect Gmail and go live

Follow [GMAIL_SETUP.md](GMAIL_SETUP.md) to create your own OAuth desktop client, then:

1. Save the client file as `~/.reachdesk/secrets/google_oauth_client.json`.
2. Settings → **Connect Gmail** (or `./reachdesk.sh sender connect`). Your browser opens Google's sign-in on a
   `127.0.0.1` loopback address; ReachDesk asks for `gmail.send` plus `openid`/`email` to show and bind the account.
   Tokens go into your operating system's credential store. If none is available, persistent sending stays off.
3. Settings → set and confirm daily/hourly ceilings; confirm your profile; read and confirm the Gmail note and the
   note for each recipient region (Settings → Outreach rules).
4. Turn on **Live mode**, then **Start live sender**.
5. Freeze a **new** batch with mode *LIVE (Gmail)* and approve it. Earlier simulation approvals stay simulations.

Start with 3–5 emails. After they go, open **Conversations → Inbox check**, use the Gmail search links, and record
what happened.

Switching Google accounts invalidates pending live approvals. In Google's *Testing* publishing status, refresh
tokens expire after 7 days; reconnect when the sender pauses with an authentication message.

## 9. Pause, stop, disconnect, revoke

* **Pause all sending** (header) or `./reachdesk.sh pause` — the sender re-checks pause inside the same
  transaction that hands a message to Gmail. `./reachdesk.sh pause --off` resumes.
* Pause one company: open any of its jobs → *Pause company* (*Resume company* undoes it). Recording a reply also
  pauses that company for your review. *Exclude company* adds it to the do-not-contact list permanently.
* Cancel one item or a whole batch from the batch view.
* Stop the sender: Settings → *Stop sender*.
* Disconnect: Settings → *Disconnect* (deletes local tokens, invalidates pending live items).
* Revoke: Settings → *Revoke access*, `./reachdesk.sh sender revoke`, or https://myaccount.google.com/permissions.

## 10. Sleep, offline and missed windows

The sender only runs while the app (or `./reachdesk.sh sender run --live`) is running and the laptop is awake.
On wake it re-checks everything and sends at most one message per tick with your minimum spacing, so there is no
catch-up burst. An item whose approved window has passed goes back to review as *missed*. If the network is down,
the attempt is not made; if a request may have reached Gmail but the result is unknown, the item is held as
**Unknown — check Sent** and is never retried automatically. Use *Found in Sent* / *Not in Sent* to reconcile.

## 11. Replies and follow-ups

ReachDesk cannot read your inbox. Record outcomes (replied, interested, referral, interview, declined, out of
office, bounced, wrong person, stop contacting, still waiting). A reply stops pending items to that person and
pauses the company for your review. Opt-outs and hard bounces add the address to the suppression list, which
survives imports, merges and restores. Two bounces in recent sends pause everything. A referral to a new address is
only a research lead; it has to be found on a permitted source before it can be approved. Follow-ups are off by
default; when on, at most one is suggested after 5–7 business days and it needs a new approval.

## 12. Backups, import, export

* Settings → **Write backup**: versioned JSON without approvals, credentials or keys.
* **Restore…** shows a preview, takes a snapshot first, fills gaps only, never restarts an approved campaign and
  never removes newer suppressions. Restored contacts need a fresh discovery before use.
* **Redacted export** keeps profile, voice, settings and counts only (for moving to another AI account).
* CSV exports protect against spreadsheet formulas.
* ApplyDesk JSON/feed or CSV: *Inspect* shows the detected structure and field mapping; *Import* keeps job ids,
  URLs and application dates, never overwrites the original file, can be undone, and stores any addresses only as
  research leads.

## 13. iPhone access

The app is bound to `127.0.0.1` on your laptop. To use it from your iPhone you need a private connection to the
laptop, for example Tailscale (`tailscale serve 8765`) or an SSH tunnel. Never expose the port to the public internet.

## 14. Removing personal data

Settings → *Delete closed jobs older than …* and *Delete uncontacted people older than …* (retention in Settings).
Suppression records are kept so deleted people are not contacted again. To remove everything, delete the data
folder (`~/.reachdesk`) after revoking Gmail access.

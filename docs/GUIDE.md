# ReachDesk guide

This walks from a fresh install to a people search, a dry run, a Gmail connection, your first live batch, and how
to pause, revoke and restore. Everything runs on your laptop. Nothing is sent until you complete the live-mode
steps in section 9.

## 1. Install

You need Python 3.10 or newer and Chrome or Edge.

* macOS / Linux: `./install.sh`
* Windows: `powershell -ExecutionPolicy Bypass -File .\install.ps1` (step by step: [WINDOWS.md](WINDOWS.md))

The installer creates `.venv`, installs pinned dependencies (`requirements.txt`) and runs `reachdesk setup`, which
creates your private data folder (`~/.reachdesk`, or `REACHDESK_HOME`), the SQLite database, two signing keys and
the starter company registry. Re-running it is safe. Upgrading a 0.1.0 folder: [MIGRATION.md](MIGRATION.md).

To try everything with fictional data first: `./reachdesk.sh demo` (separate folder `~/.reachdesk-demo`, fake
transport, opens on port 8766). The demo runs a people search over invented companies, makes the purpose decision
for one manager or recruiter per company on your behalf, drafts six enquiries and simulates sending them. No
vacancy exists anywhere in the demo.

## 2. Start the app

`./reachdesk.sh` (macOS: double-click `ReachDesk.command`; Windows: `reachdesk.bat`).

* The terminal prints a **one-time sign-in link** (`http://127.0.0.1:8765/login?t=…`) and opens it. If you close
  the browser, run `./reachdesk.sh open` (Windows: `.\reachdesk.bat open`) to open a fresh one-time link.
* The service listens on `127.0.0.1` only. It checks the Host and Origin headers, needs the session cookie, and
  every change needs a CSRF token.
* A **simulation sender** starts with it. The header always shows the mode, the Gmail state, whether the sender
  is running and the next due item. The red **Pause all sending** button is on every screen.
* The app opens on **Find people**.

## 3. Settings to check first

* **Target roles.** The five fields (software development, QA, technical support, data and analytics, technical
  training) come with default roles such as Java developer, QA engineer and data analyst. Add custom roles and
  skills in Settings; every enquiry names one role.
* **Voice** (Settings → Voice) holds the greeting, sign-off and signature the enquiry uses. Your profile facts
  (current job, history, experience) are kept in the database but are **never used in emails**.
* **Connectors** (Settings → Connectors). The free sources are on. Hunter, Apollo, Snov.io and Brave Search are
  off with a zero budget; each shows its status. See [SOURCES.md](SOURCES.md) before turning any of them on.

## 4. Find people

Open **Find people**, tick what you want or leave a group on *All*:

* **Fields** and **Target roles** (the role each enquiry names).
* **Contact types**: recruiters, talent acquisition, HR, hiring managers, engineering managers, team leads, heads
  of department, founders, CTOs, developers, other technical staff and peers.
* **Views**: India, Overseas (relocation), Remote from India. All three can run together.
* **Countries**: any of the listed countries, or *All countries (worldwide)*.
* **Sources**: Remote In Tech, Himalayas (public API), directory pages you added, company websites, companies
  already in ReachDesk; paid sources only if enabled in Settings.
* **Companies (optional)**: paste domains or URLs, one per line, and save them as a list. Leave it empty to work
  from directories and the registry.

Click **Run search**. The search runs in the discovery process, in stages: find companies (directories, lists,
registry), confirm each company's domain (a directory's suggested domain is only used after the homepage names the
company), read the company's own pages (team, about, leadership, careers, contact, blog authors) within robots.txt,
per-host pacing and a page budget per company, then provider lookups if you enabled any. Tasks that fail
temporarily are retried with backoff. **Pause** and **Resume** keep the run's progress; companies checked within
the last 14 days are skipped unless you tick *re-check companies checked recently*. Nothing is drafted or sent by a
search. From the command line: `./reachdesk.sh find --countries IN,SE --views india,remote`.

The **Results** area shows separate counts: companies found, people found, team inboxes, work emails located,
eligible recipients, people needing your decision, drafts, approvals, replies, useful replies and vacancies stored
(job search). Below them: breakdowns by country, remote eligibility, role, source and address class, then the
people table.

## 5. People, addresses and your decision

Each row shows name, title, company, country, team, the exact work address if one was found, the source URL or
provider record, the date checked, confidence, restrictions and the last contact. Click a row for the full
record: every source, the sealed excerpt, the person's actual role and whether hiring authority is *stated* (it is
never inferred from seniority).

Every address has one class:

| Class | Meaning | Can be sent to? |
|---|---|---|
| **published** | the exact address appears on the company's own page (or a page it controls) | yes, once its purpose is decided (below) |
| **provider-reported** | Hunter "found", Apollo "verified" or Snov.io "valid" | only if you switch on *allow provider-reported* in Settings **and** approve the person |
| **inferred** | a pattern guess (for example Hunter "inferred") | never; shown with its label |
| **unavailable** | no address found | no; the row shows the best official route instead (careers inbox, contact form, LinkedIn or the company page) |
| **blocked** | opt-out, bounce, suppression, or the company asks not to be contacted this way | never |

An address on a team page is a work address, not an invitation to candidates. For those people the drawer shows
**This approach suits their role**: click it only if a short enquiry to this person makes sense. Recruiting
inboxes that invite candidates (for example "email talent@… about future openings") are usable without that
step. A CSV import (Snov.io, Hunter or Apollo exports, or your own) adds people, but its addresses become
unsupported candidates: **an imported row alone can never authorise a send**.

## 6. Remote from India

**Remote from India** lists remote companies worldwide, including ones with no Indian office, with separate
columns for headquarters, team locations, permitted work locations, time-zone overlap and employment or contractor
rules. Each company has one label with the sentence and source behind it:

* **India explicitly supported**: the company's own page names India (for example "We hire engineers in India").
* **Worldwide stated**: the company says it hires anywhere.
* **India eligibility unclear**: remote, but nothing says whether India is accepted. These stay visible.
* **India excluded**: a confirmed restriction (for example "you must be based in the United States or Canada").
  These companies are left out of Remote from India drafts; their people can still appear in other views.

The strongest source wins: your own decision, then the company's pages, then a directory profile, then a listing.
"Remote", "APAC" or one listing is never treated as proof. **Set label** lets you override the label; you must give
a reason and the label is marked as yours.

## 7. Drafts

Select people with a usable address in Find people → **Draft enquiries for selected**, or **Review & schedule →
Prepare drafts** (the best person per company). The writer follows [WRITING.md](WRITING.md): two or three short
sentences, one question about current or upcoming openings, a résumé offer, no backstory, and three subject options
with one recommended. In the draft editor you can change the role, the view (India, Overseas, Remote from India),
the style (recruiter, manager or team lead, remote team, developer or other employee, recruitment inbox), choose a
subject option, or ask for *Alternative wording*, *Standard wording* or *Without résumé line*. Edit freely; edits
keep their history and every check runs again.

Checks block backstory (teaching, current role, employer, history, experience level, career change), requests for
advice, mentoring, opinions, meetings, portfolio reviews or referrals, invented vacancies or applications,
flattery, urgency, clickbait or fake `Re:` subjects, attachment claims, wrong names and placeholders. They run
when a draft is written or edited and again when it is frozen and approved.

No attachment is added by default. To attach a résumé, add the PDF in Settings, open *Preview*, confirm you checked
it, then choose it in the draft.

## 8. Dry run (simulation)

1. **Review & schedule**: select specific rows (nothing is preselected; `j`/`k` move, `x` selects, `o` opens).
2. **Preview schedule** shows each time in IST and in the recipient's zone, the zone basis, per-day counts and why
   anything is excluded.
3. **Freeze selected for approval** shows the sender, every exact To address, contact, company, view, source,
   subject, full body, links, attachment, times, window and expiry.
4. Tick *I have read every message* and click **Approve and schedule these N emails**.

The batch is fixed: approving schedules exactly these unchanged messages. Nothing is added, substituted or followed
up automatically, and editing a message after approval cancels its item. The simulation sender dispatches each
item inside its window through the fake transport (it stores only a hash of the message). Results counts simulated
acceptances separately from Gmail acceptances.

## 9. Connect Gmail and go live

Follow [GMAIL_SETUP.md](GMAIL_SETUP.md) to create your own OAuth desktop client, then:

1. Save the client file as `~/.reachdesk/secrets/google_oauth_client.json`.
2. Settings → **Connect Gmail** (or `./reachdesk.sh sender connect`). Your browser opens Google's sign-in on a
   `127.0.0.1` loopback address; ReachDesk asks for `gmail.send` plus `openid`/`email` to show and bind the account.
   Tokens go into your operating system's credential store. If none is available, persistent sending stays off.
3. Settings → set and confirm daily/hourly ceilings; read and confirm the Gmail note and the note for each
   recipient region (Settings → Outreach rules).
4. Turn on **Live mode**, then **Start live sender**.
5. Freeze a **new** batch with mode *LIVE (Gmail)* and approve it. Earlier simulation approvals stay simulations.

Start with 3–5 emails. After they go, open **Conversations → Inbox check**, use the Gmail search links, and record
what happened.

Switching Google accounts invalidates pending live approvals. In Google's *Testing* publishing status, refresh
tokens expire after 7 days; reconnect when the sender pauses with an authentication message.

## 10. Pause, stop, disconnect, revoke

* **Pause all sending** (header) or `./reachdesk.sh pause`: the sender re-checks pause inside the same
  transaction that hands a message to Gmail. `./reachdesk.sh pause --off` resumes.
* Pause one company: open a person at that company → *Pause company* (*Resume company* undoes it). Recording a
  reply also pauses that company for your review. *Exclude company* adds it to the do-not-contact list permanently.
* Cancel one item or a whole batch from the batch view.
* Stop the sender: Settings → *Stop sender*.
* Disconnect: Settings → *Disconnect* (deletes local tokens, invalidates pending live items).
* Revoke: Settings → *Revoke access*, `./reachdesk.sh sender revoke`, or https://myaccount.google.com/permissions.

## 11. Sleep, offline and missed windows

The sender only runs while the app (or `./reachdesk.sh sender run --live`) is running and the laptop is awake.
On wake it re-checks everything and sends at most one message per tick with your minimum spacing, so there is no
catch-up burst. An item whose approved window has passed goes back to review as *missed*. If the network is down,
the attempt is not made; if a request may have reached Gmail but the result is unknown, the item is held as
**Unknown — check Sent** and is never retried automatically. Use *Found in Sent* / *Not in Sent* to reconcile.

## 12. Replies and results

ReachDesk cannot read your inbox and never tracks opens. Record outcomes yourself: replied, useful reply, asked
for résumé, introduced me, interview, interested, referral offered, declined, out of office, bounced, wrong person,
stop contacting, still waiting. A reply stops pending items to that person and pauses the company for your review.
Opt-outs and hard bounces add the address to the suppression list, which survives imports, merges, restores and
new searches. Two bounces in recent sends pause everything. An introduction or referral to a new address is only a
research lead; it has to be found on a permitted source before it can be approved. Follow-ups are off by default;
when on, at most one is suggested after 5–7 business days and it needs a new approval.

**Results** shows each stage separately (companies, people, addresses, eligible recipients, drafts, approvals,
replies) and **Outcomes by subject style**: how many useful replies, résumé requests, introductions and interviews
each kind of subject line led to. Use it to test subject ideas on your own outcomes.

## 13. Job search (optional)

**Job search (optional)** is the 0.1.0 vacancy workflow, kept as a separate feature and **off by default**. When
you turn it on, it reads documented job-board APIs (Greenhouse, Lever, Ashby, SmartRecruiters), Sweden's JobTech
API, Remotive and Arbeitnow, classifies each opening and keeps contacts named in postings. Vacancy-specific drafts
come from `./reachdesk.sh drafts --jobs`. A people search can include vacancy feeds only when job search is on and
you tick *also search job listings*. Job data never adds points to a person's ranking, and a vacancy closing only
withholds drafts about that vacancy; the person and the conversation stay.

## 14. Backups, import, export

* Settings → **Write backup** (or `./reachdesk.sh backup`): versioned JSON without approvals, credentials or keys.
* **Restore…** shows a preview, takes a snapshot first, fills gaps only, never restarts an approved campaign and
  never removes newer suppressions. Restored contacts need a fresh check before use.
* **Import people** (Settings): CSV exports from Snov.io, Hunter or Apollo, or your own list. People become leads;
  addresses become unsupported candidates and are never sendable on their own.
* **Redacted export** keeps profile, voice, settings and counts only (for moving to another AI account).
* CSV exports protect against spreadsheet formulas.
* ApplyDesk JSON/feed or CSV import is unchanged from 0.1.0: it keeps job ids, URLs and application dates and stores
  any addresses only as research leads.

## 15. iPhone access

The app is bound to `127.0.0.1` on your laptop. To use it from your iPhone you need a private connection to the
laptop, for example Tailscale (`tailscale serve 8765`) or an SSH tunnel. Never expose the port to the public internet.

## 16. Removing personal data

Settings → *Delete closed jobs older than …* and *Delete uncontacted people older than …* (retention in Settings).
Suppression records are kept so deleted people are not contacted again. To remove everything, delete the data
folder (`~/.reachdesk`) after revoking Gmail access.

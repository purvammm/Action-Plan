# ReachDesk in the cloud (0.3.0)

Status: **running for the owner since 21 Dec 2026 on an Azure for Students VM** (India South Central, Hyderabad);
the checks run there are in [TESTING.md](TESTING.md). The same installer targets Oracle Cloud Always Free, which stays
the option that is free with no end date. [RUNBOOK.md](RUNBOOK.md) has the steps for both, all doable from an iPhone.
Prices and limits below were checked on 20 and 21 Dec 2026.

## What runs where

```
iPhone (Safari or Home Screen app)
   │ https://yourname.duckdns.org
   ▼
Caddy (TLS from Let's Encrypt, ports 80/443) ── /oauth/gmail/* ──► sender's OAuth endpoint (127.0.0.1:8771)
   │ everything else
   ▼
web: gunicorn, 2 workers (127.0.0.1:8770)            user rd-web    holds the approval key
discovery worker (people search)                     user rd-disc   holds the evidence seal key; internet only
sender (simulation unless Gmail + live mode are on)  user rd-send   holds the Gmail token key; public keys only
tick timer, every minute (schedules, leases)         user rd-tick   no keys, no network
backup timer, every 10 min (writes if due)           user rd-backup no keys; uploads encrypted archives
   │
SQLite (WAL) on its own data disk at /var/lib/reachdesk; archives on the boot disk and off the VM
(Oracle Object Storage or Azure Blob Storage, through a link that can only add files)
```

With the phone closed, saved searches keep running (every 6 hours by default, 30 minutes at the shortest), missed
intervals become one catch-up run, backups keep being written, and the sender keeps its schedule. In simulation mode
(the default) nothing leaves the server as email. The hosted proof in [TESTING.md](TESTING.md) shows this with real
processes and no browser open.

## Keep-going searches

A saved search can run every few hours, or **keep going**: the next run starts 2 minutes after the last one ends, until
a goal of named people you can email is reached (300 to start; up to 5,000). Team inboxes such as careers@ and jobs@
are listed but never counted, because the goal is people who can refer you. It pauses by itself:

| When | What it does |
|---|---|
| the goal is reached | waits, and starts again when sending (or opt-outs) brings the count below the goal |
| every company in scope was checked recently (14 days) | waits for the search's interval, then looks again |
| 5,000 page requests in the last 24 hours (all searches together) | continues when the oldest of those runs is 24 hours old |
| the last run failed | tries again after 30 minutes |
| another keep-going search is running | waits its turn (one at a time) |

Keep-going runs check up to 40 companies each (25 otherwise) and read 2 Himalayas pages. A company website that does
not name the company is not checked again for 14 days, so failures cannot take the first places in every run.

What to expect: on the owner's first run (21 Dec 2026), 21 companies gave 74 named people but only 1 address ready to
email; 73 people had no published address. At that rate, company websites alone give roughly 50–100 usable
addresses from the ~1,100 companies ReachDesk knows. Two ways to get more:

* **Email lookup (optional, paid beyond a small free plan).** The built-in Hunter connector asks Hunter's Domain Search
  for personal addresses at each company it checks. Hunter charges 1 credit per address it reveals and nothing when it
  finds none; the free plan has 50 credits a month and Starter is $49 a month for 2,000 (prices on
  [hunter.io/pricing](https://hunter.io/pricing), checked 21 Dec 2026). Only addresses Hunter found on public pages
  (with the source) are used, as *provider-reported*: you allow that class in Settings and approve each person.
  Addresses Hunter guessed from a name pattern are shown and never used. When Hunter's source is the company's own
  site, ReachDesk fetches that page itself and, if the address is there, records it as published. The key lives only
  in the people-search service's environment (`sudo reachdesk-admin provider-key hunter`); the settings page sees
  only whether it is installed.
* **LinkedIn, by hand.** ReachDesk never visits LinkedIn: its User Agreement (section 8.2) forbids scrapers and bots,
  and since 20 Dec 2026 LinkedIn's connections export no longer includes email addresses. What ReachDesk does: when a
  company's own team page links someone's LinkedIn profile, that link is saved on the person, and every person without
  an address has a link that opens LinkedIn's search for their name and company. Free LinkedIn accounts can add a
  personal note to only a few invitations a month; Premium members can personalize every invitation
  ([LinkedIn help](https://www.linkedin.com/help/linkedin/answer/46662)).

## Why this design

| Option | Recurring cost | Works with the phone closed | Keeps the SQLite data | Verdict |
|---|---|---|---|---|
| **Oracle Cloud Always Free Ampere A1 VM**, Caddy, systemd | ₹0 | yes: systemd services and timers | yes: block volume | **chosen** |
| Oracle Always Free AMD E2.1.Micro (1 GB) | ₹0 | yes | yes | fallback if A1 has no capacity; more likely to be reclaimed as idle (Oracle's rule there uses only CPU and network, both low) |
| **Azure for Students**: B2ats v2 VM (2 vCPUs, 1 GB), two 64 GB Premium SSD disks | ₹0 for 12 months; the public IPv4 address (at most $3.65 a month) comes out of the $100 credit; no card | yes | yes | **used for the owner's install** (Oracle sign-up was the blocker); move before the free year ends |
| Google Cloud Run + Cloud Scheduler + managed database | billing account needed; the database is not free | yes | no: needs a database rewrite, cold starts | rejected |
| Render free web service | ₹0 | no: free instances spin down after 15 idle minutes | no: the free disk is ephemeral and free Postgres expires after 30 days | rejected |
| Static hosting, GitHub Actions cron, browser timers | ₹0 | cron runs, but there is no server to hold data or send | no | rejected |
| Small paid VPS (Amazon Lightsail, Mumbai) | about ₹764/month | yes | yes | **paid fallback** (same installer, any Ubuntu VM) |

One VM keeps the code the same as the laptop version: the same routes, gate, seals, approvals and sender checks.
Nothing needed rewriting for a managed database, and there is no Kubernetes, Redis or queue service to look after.

## Costs

### Oracle Cloud Always Free (checked 20 Dec 2026)

| Item | What ReachDesk uses | Free allowance | ₹ per month | Source |
|---|---|---|---|---|
| Compute: VM.Standard.A1.Flex, 1 OCPU, 2 GB | 730 OCPU-hours, 1,460 GB-hours | 1,500 OCPU-hours and 9,000 GB-hours (about 2 OCPUs and 12 GB) | ₹0 | [Oracle: Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) |
| Block storage | 47 GB boot volume + 50 GB data volume | 200 GB in total, boot volumes included | ₹0 | same page |
| Object Storage (off-VM backups) | about 7–60 small archives (MBs each) | 20 GB for Always Free accounts | ₹0 | [Oracle docs: free tier maximum of 20 GB](https://docs.oracle.com/en/cloud/saas/tax-reporting-cloud/agtrc/setup_object_storage_attachments_about.html) |
| Outbound data | well under 1 GB (pages to your phone, backups) | first 10 TB each month | ₹0 | [Oracle: VCN pricing](https://www.oracle.com/cloud/networking/virtual-cloud-network/pricing/) |
| Public IPv4 address | the VM's ephemeral address | not listed as a charge | ₹0 | no Oracle price found for it (unverified as a line item) |
| Name and DNS | a Duck DNS subdomain (`duckdns.org` is on the [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat), so your subdomain is treated as its own site) | free service | ₹0 | [duckdns.org](https://www.duckdns.org/) |
| TLS certificate | Let's Encrypt, obtained and renewed by Caddy | free | ₹0 | [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https) |
| Gmail API (optional) | a few `messages.send` calls a day | Standard Tier: no billing account, never charged | ₹0 | [Google: usage tiers](https://developers.google.com/workspace/guides/quota-usage-tiers) |
| **Total** | | | **₹0** | |

One-off: Oracle verifies the card at sign-up with a temporary authorisation hold that is released; no charge is made
for Always Free resources. Do not create anything outside the Always Free shapes and sizes above, and do not upgrade the
account to Pay As You Go unless you decide to (then only use beyond the free amounts is billed).

### Azure for Students (the owner's install)

Azure for Students needs a college email and no card. It gives $100 of credit for 12 months plus Azure's 12-month free
services, and the subscription is switched off (not billed) if the credit runs out. Each student subscription may
deploy only to a few regions Microsoft picks; this one allows India South Central (Hyderabad), Japan East, Indonesia
Central, East Asia and Korea Central, so the VM is in Hyderabad.

| Item | What ReachDesk uses | Free allowance (12 months) | Cost | Source |
|---|---|---|---|---|
| VM | Standard_B2ats_v2, 2 vCPUs, 1 GB (836 MB usable), Ubuntu 24.04 | 750 hours a month of B1s, B2pts v2 or B2ats v2 | ₹0 | [Microsoft: free services](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services) |
| Disks | 64 GB Premium SSD (P6) system disk + 64 GB P6 data disk | two 64 GB P6 disks | ₹0 | [Microsoft Q&A: free P6 disks](https://learn.microsoft.com/en-us/answers/questions/5556769/which-storage-type-is-free-12months-in-free-tier) |
| Public IPv4 | one Standard static address | not found in the free list | at most $3.65/month ($0.005/hour) from the credit | [Azure retail prices API](https://prices.azure.com/api/retail/prices) (Central India, 21 Dec 2026) |
| Backups | Blob Storage, a few MB a month, deleted after 90 days | 5 GB of Blob Storage | ₹0 | free services page above |
| Outbound data | well under 1 GB | 100 GB a month | ₹0 | [Azure bandwidth pricing](https://azure.microsoft.com/pricing/details/bandwidth/) |

So the credit pays about $44 over the year and nothing is charged to you. After 12 months the free services end. At
list prices (Central India; Microsoft's price list had no B2ats v2 entry for Hyderabad yet) the VM ($4.49), two P6
disks ($10.21 each) and the address ($3.65) come to about $28.60 a month, which a renewed $100 student credit covers
for about three and a half months. Before the free year ends (about 21 Dec 2027),
move to a new server with a backup (RUNBOOK.md, section F) or shrink the disks. The 1 GB of memory is enough: with every service running the VM
used 351 MB, and the installer adds a 2 GB swap file on VMs this small.

### Paid fallback, in rupees

If Oracle has no free capacity, rejects the card, or reclaims the VM and you do not want to wait, the same installer
runs on any Ubuntu 22.04/24.04 VM. Example: Amazon Lightsail in Mumbai.

| Plan (Linux, public IPv4) | USD per month | ₹ at 92.52 per USD | With 18% GST |
|---|---|---|---|
| 1 GB RAM, 2 vCPUs, 40 GB SSD (enough: ReachDesk uses about 140 MB) | $7.00 | ₹648 | **₹764** |
| 2 GB RAM, 2 vCPUs, 60 GB SSD (more headroom) | $12.00 | ₹1,110 | ₹1,310 |

Sources: [Lightsail pricing](https://aws.amazon.com/lightsail/pricing/) (fetched 20 Dec 2026; plans in Mumbai have half
the listed transfer allowance, still far above ReachDesk's use) and the USD/INR rate of 92.519 on 18 Dec 2026
([Trading Economics](https://tradingeconomics.com/india/currency)). The rupee amount on your bill can differ a little
(exchange rate on the billing day, how AWS India invoices). On a single VM without a separate volume, use
`--boot-disk-ok` and keep the off-VM backup going (Lightsail's own snapshots cost extra).

## Workload and sizing

- **Requests.** A saved search checks at most 25 companies and 4 pages per company per run, plus one Himalayas page:
  at most 101 page requests per run. At the default interval (every 6 hours) that is about **400 page requests a day**
  per saved search. Five saved searches, or one search every 72 minutes, is the 5× case: about 2,000 a day.
- **Measured (fictional fixture pages).** The three proof runs made 49, 30 and 26 requests and fetched 18.0, 10.3 and
  11.9 kB, busy for 11.3, 11.0 and 0.9 seconds. Real pages are larger; at an assumed 50–500 KB per page, 400 requests a
  day is 20–200 MB downloaded, and the 5× case up to 1 GB. Oracle does not charge for incoming data, and the outgoing
  side (requests, your dashboard, backups) stays far below 10 TB.
- **Memory (measured, peak proportional set size during the proof).** Web 67.5 MB (master and two workers),
  discovery 27.7 MB, sender 21.6 MB, timer 21.7 MB: about 140 MB. Add Caddy and Ubuntu itself (not measured here;
  check with `free -m` after installing).
- **Disk.** The database grows by a few MB per thousand people; 50 GB (the smallest block volume Oracle offers) is far
  more than needed.

**Why 1 OCPU and 2 GB.** It fits with room to spare, and it matters for Oracle's idle rule: Oracle may reclaim an
Always Free VM if, over 7 days, its 95th-percentile CPU, its network use and (on A1) its memory use all stay under 20%.
ReachDesk's CPU and network use are low by design. On 2 GB its normal memory use is probably above 20% once Ubuntu is
counted; on 6 GB it would be well below. This lowers the risk, it does not remove it, and nothing here generates fake
load to look busy. Plan for reclamation instead: daily encrypted backups off the VM, and a tested restore onto a new VM
(RUNBOOK.md, "Move to a new server").

## SQLite on the server

The installer uses Python 3.12.16 from python-build-standalone (checksum pinned), which bundles SQLite 3.54.1. SQLite
before 3.51.3 has a rare WAL-reset corruption bug (fixed in 3.51.3, backported to 3.50.7 and 3.44.6); Ubuntu's own
Python ships an older SQLite, so `reachdesk cloud check` refuses to run on it. Every service opens the database with
WAL and a busy timeout; schema migrations run only from the upgrade script, with services stopped and a copy taken
first. Dependencies install from `requirements-cloud.lock` with `--require-hashes` (wheels verified for ARM64 and
x86_64).

## Failure modes

| What happens | What you see | What ReachDesk does | What you do |
|---|---|---|---|
| VM reboots | site down for a minute | systemd starts everything; missed search intervals become one catch-up run | nothing |
| A service crashes | dashboard shows it offline (from heartbeats, never a stored flag) | systemd restarts it with growing delays | `sudo reachdesk-admin status` if it lasts |
| Discovery killed mid-search | run shows "running" a little longer | the lease expires after 5 minutes; another start takes the run over and finishes it (tested with SIGKILL) | nothing |
| Data volume not mounted | "ReachDesk stopped safely" on every page | refuses to write anywhere, creates nothing on the boot disk | RUNBOOK.md, "Storage problem" |
| Database emptied, replaced or damaged | same safe page | refuses to start (volume marker, deployment id, row watermark, integrity check) | restore from a backup |
| Disk nearly full | dashboard warning below 1 GB free | keeps running | grow the volume or delete old files |
| Certificate renewal fails | browser warning once the current certificate expires | Caddy keeps retrying | check ports 80/443 and DNS |
| Duck DNS down or wrong address | site unreachable by name | searches and backups continue | `sudo reachdesk-admin duckdns-token`, or another DNS name |
| Oracle reclaims the VM or suspends the account | site gone | the latest encrypted archive is in Object Storage (and in your Files if you downloaded one) | restore on a new VM or the paid fallback |
| Gmail token revoked or expired | Gmail shows unhealthy | live sending stops; nothing is sent by mistake | reconnect in Settings |
| Phone lost | — | sessions can be revoked from the console | RUNBOOK.md, "Phone lost" |
| Upgrade breaks something | upgrade prints the failed step | switches back to the previous release and its database copy | nothing, or `reachdesk-admin rollback` later |

## Not verified

Checked on the Azure VM (TESTING.md): the installer, systemd units, the five-user permission split, Let's Encrypt,
Duck DNS updates and an upload to Blob Storage. Not tested yet: an Oracle VM and an Oracle Object Storage upload, a
restore on a real VM (tested on one machine), Safari and a physical iPhone until the owner signs in, and a real Gmail
send (never attempted, by design).

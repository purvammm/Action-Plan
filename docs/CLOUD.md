# ReachDesk in the cloud (0.3.0)

Status: **deployment-ready and tested on one machine, not yet running on a VM.** Putting it online needs your own
Oracle Cloud account (card verification, terms) and your approval; [RUNBOOK.md](RUNBOOK.md) has the steps, all doable
from an iPhone. Prices and limits below were checked on 20 Dec 2026.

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
SQLite (WAL) on a 50 GB block volume at /var/lib/reachdesk; archives on the boot disk and in Object Storage
```

With the phone closed, saved searches keep running (every 6 hours by default, 30 minutes at the shortest), missed
intervals become one catch-up run, backups keep being written, and the sender keeps its schedule. In simulation mode
(the default) nothing leaves the server as email. The hosted proof in [TESTING.md](TESTING.md) shows this with real
processes and no browser open.

## Why this design

| Option | Recurring cost | Works with the phone closed | Keeps the SQLite data | Verdict |
|---|---|---|---|---|
| **Oracle Cloud Always Free Ampere A1 VM**, Caddy, systemd | ₹0 | yes: systemd services and timers | yes: block volume | **chosen** |
| Oracle Always Free AMD E2.1.Micro (1 GB) | ₹0 | yes | yes | fallback if A1 has no capacity; more likely to be reclaimed as idle (Oracle's rule there uses only CPU and network, both low) |
| Google Cloud Run + Cloud Scheduler + managed database | billing account needed; the database is not free | yes | no: needs a database rewrite, cold starts | rejected |
| Render free web service | ₹0 | no: free instances spin down after 15 idle minutes | no: the free disk is ephemeral and free Postgres expires after 30 days | rejected |
| Static hosting, GitHub Actions cron, browser timers | ₹0 | cron runs, but there is no server to hold data or send | no | rejected |
| Small paid VPS (Amazon Lightsail, Mumbai) | about ₹764/month | yes | yes | **paid fallback** (same installer, any Ubuntu VM) |

One VM keeps the code the same as the laptop version: the same routes, gate, seals, approvals and sender checks.
Nothing needed rewriting for a managed database, and there is no Kubernetes, Redis or queue service to look after.

## Costs (checked 20 Dec 2026)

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

## Not verified here

The sandbox that built this has no cloud account and no running systemd. Not tested: an Oracle VM, Let's Encrypt,
Duck DNS updates, the units under a real systemd (they pass `systemd-analyze verify`), the five-user permission split
on a real system (the smoke check tests it on the VM), Safari/WebKit and a physical iPhone (Chromium emulation only), a
real Object Storage upload (tested against a stand-in), and a real Gmail send (never attempted, by design).

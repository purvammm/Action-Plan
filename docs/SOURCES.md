# Sources: what they provide, terms, limits and cost

Checked on 19 Dec 2026. "First run" numbers come from the live discovery pass on that date (266 sources,
22 minutes of wall-clock time). The free workflow needs none of the optional services.

## Job feeds and searches (used by default, free)

| Source | Provides | Geography | Evidence quality | Permitted use (as published) | Free limits | First run |
|---|---|---|---|---|---|---|
| Greenhouse Job Board API (`boards-api.greenhouse.io`) | full postings per employer board | global | posting text written by the employer | documented for building job boards; read-only GET | none stated; ReachDesk paces 1.5 s/host | 83 of 123 boards worked, 12,265 openings, 5 published contacts |
| Lever Postings API (`api.lever.co`) | postings per site, plain text | global | employer-written | public postings API; published postings are public | none stated | 23 of 62 sites, 1,142 openings, 1 published contact |
| Ashby Job Postings API (`api.ashbyhq.com`) | postings per board | global | employer-written | public API for career pages | none stated | 36 of 40 boards, 3,136 openings, 1 published contact |
| SmartRecruiters Posting API (`api.smartrecruiters.com`) | posting list + per-posting detail | global, strong in EU/India | employer-written | Posting API for customer career sites | one call per detail; ReachDesk caps detail fetches per company | 16 companies, 5,453 openings, 0 published |
| JobTech JobSearch (`jobsearch.api.jobtechdev.se`) | Swedish public job ads, often with a named contact person (name, role, email) | Sweden | employer-published contact for the vacancy | open data from Arbetsförmedlingen; no key | none stated | 21 queries, 895 ads, **201 published contacts** |
| Remotive (`remotive.com/api/remote-jobs`) | remote roles with candidate-location field | worldwide remote | aggregator text, links back | personal use with attribution and link back; ≤ 4 requests/day; jobs delayed 24 h; private API "starting budget $5k/mo" (from the API's own notice) | 4/day | 13 roles |
| Arbeitnow (`arbeitnow.com/api/job-board-api`) | European (mostly German) roles | Germany/EU | aggregator | free public API; do not abuse; link back; commercial use by agreement | none stated | 900 roles (3 pages) |
| Employer pages (path B) | careers/contact/team pages, JSON-LD `JobPosting` | any | employer's own site | robots.txt respected; only a few relevant same-site links | ReachDesk paces per host | 40 Indian employers queued, 28 fetched, 5 published candidate inboxes |

Yield per hour of fetching (published contact routes): JobTech ≈ 12,600/h (201 in 58 s of fetch time); Greenhouse
≈ 34/h; Lever ≈ 25/h; Ashby ≈ 18/h; employer pages ≈ 75/h of wall-clock crawling. Job-board APIs are excellent
for vacancies but rarely contain a recruiter address, which is why most Indian openings are "apply officially".

## Not automated (manual links only)

| Source | Why |
|---|---|
| LinkedIn, Naukri, Indeed, Glassdoor, Bayt, MyCareersFuture, Platsbanken web UI | sign-in or terms that do not allow automated collection. ReachDesk builds search links you open yourself. |
| hh.ru (Russia) | `api.hh.ru/vacancies` returned HTTP 403 without an authorised application on 19 Dec 2026. Russia stays a visible coverage row with manual links (hh.ru, Habr Career). |
| Google/Bing web search | no automated scraping; suggested queries are stored as *suggested* and never shown as executed. |

## Optional services (off by default, zero budget)

| Service | What it adds | Terms / safeguards | Price checked 19 Dec 2026 |
|---|---|---|---|
| Hunter Domain Search | addresses Hunter found on the web for a domain, with source URLs | API key via `HUNTER_API_KEY` header (never in URLs, DB or logs). Results without source URLs are dropped. Every candidate is only a lead; the discovery worker must find the exact address on a supporting page before it can be used. Per-call confirmation, hard credit budget, usage ledger. Email Finder (pattern guesses) is never used. | Free $0 with 50 credits/month; Starter $49/month (2,000 credits); Growth $149/month (10,000); Scale $299/month (25,000). Credits are charged per request (`X-Credits-Used`). Cost per usable contact: unknown until measured in your ledger. |
| Model adapter (OpenAI-compatible endpoint you choose) | rewording suggestions | sends only the fields you allow (default: job title, employer, approved fact text, draft text); proposal re-runs every check; cannot change recipients, attachments or approvals | depends on your provider: unknown |
| Brave Search API | executed web searches that feed URLs into permitted-page checks | key via `BRAVE_SEARCH_API_KEY`; budget in queries | not verified (the pricing page did not load as text) |

ReachDesk never buys credits, starts a trial or silently falls back to a paid service.

## Adding sources

* Board tokens: the last part of `job-boards.greenhouse.io/<token>`, `jobs.lever.co/<token>`,
  `jobs.ashbyhq.com/<token>`, `jobs.smartrecruiters.com/<CompanyId>`. Add them in Discover → Add a company.
* Swedish queries live in `reachdesk/data/registry_seed.py` (`JOBTECH_QUERIES`).
* `./reachdesk.sh verify-registry` probes every token and records success or the exact HTTP error.

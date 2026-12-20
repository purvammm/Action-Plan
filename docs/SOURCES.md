# Sources: what they provide, terms, limits and cost

ReachDesk 0.2.0 starts from companies and people. The free sources below are enough for the whole workflow; the
paid or account-based ones are off with a zero budget and never start a trial, buy credits or fall back to a paid
service on their own. Each connector shows its status in Settings → Connectors and in `./reachdesk.sh connectors`:
`ok`, `ready`, `off`, `needs_key`, `budget_zero`, `quota_exhausted`, `failed` (with the error; retried on the next
search) or `manual_only`. A missing key, a zero budget, an exhausted quota or a failure stops only that connector;
the free path keeps working.

Prices and terms below were checked on 20 Dec 2026 unless a row says otherwise.

## Free sources for Find people

| Connector | What it provides | How ReachDesk uses it | Status on 20 Dec 2026 |
|---|---|---|---|
| [Remote In Tech](https://github.com/remoteintech/remote-jobs) (public GitHub repository, ISC licence per its LICENSE file) | company profiles: name, website, careers page, region tag, remote policy, "remote status" and "region" text | one archive download per search (`codeload.github.com`), parsed in memory; each profile links back to its file. The region tag is directory-level evidence: it can make a company *unclear* or *excluded* for India, never *supported* | live read: 877 profiles. Region tags: worldwide 397, americas 184, other 145, europe 84, americas-europe 42, asia-pacific 25. Policies: fully-remote 397, remote-friendly 252, hybrid 136, remote-first 92 |
| [Himalayas](https://himalayas.app/api) public jobs API (`himalayas.app/jobs/api/search`) | remote listings with company name, location restrictions and time-zone restrictions | discovers companies that hire remotely and records each listing's restrictions as evidence for that listing only. No vacancy is stored in a people search. Up to 3 pages per role | live read: "java developer" with country IN returned 20 listings from 12 companies on page 1; 19 name India in their location restrictions |
| Himalayas company directory (`himalayas.app/companies/…`) | company pages | **linked, never fetched**: automated requests get a bot challenge (HTTP 403) and the terms forbid scraping | manual link |
| Directory pages you add | associations, accelerators, tech parks, business directories | Settings → *Add directory page*, or `./reachdesk.sh find --directories URL`. robots.txt checked, paced per host, cached, backs off on 429/503. Company names and website links on the page become companies; a listed website is only a *candidate* domain until the company's homepage names the company | ready (no pages ship with ReachDesk) |
| Company websites | team, about, leadership, careers, contact and blog-author pages, JSON-LD `Person` records | robots.txt respected; per-host pacing (1.5 s default); up to 12 pages per company, two links deep; pages cached; companies re-checked after 14 days unless you force it. Only addresses that appear on the page are stored; obfuscated addresses are not decoded and nothing is guessed | ready |
| Companies already in ReachDesk | the starter registry, your company lists, bulk domains, earlier searches | domains you paste are normalised and deduplicated; lists can be reused | ready |

## Optional providers (off, zero budget, keys from the environment only)

Keys are read from environment variables of the ReachDesk process (`config.example.env`), sent only in request
headers or token-request bodies, and never stored in the database, logs, exports or the browser. Every call needs
a positive budget, is recorded in the usage ledger and stops at the budget or at the search's own cap.

| Provider | What it adds | Safeguards in ReachDesk | Price |
|---|---|---|---|
| [Hunter Domain Search](https://hunter.io/api-documentation/v2) (`HUNTER_API_KEY`) | people, positions and addresses per domain, each marked "found" (with source URLs) or "inferred" (pattern) | "found" with sources → *provider-reported*; on-site sources are queued so the crawler can find the address on the page itself (then it becomes *published*). "inferred" → shown, never used. Email Finder is never used | Free 50 credits/month (at most 10 results per domain); Starter $49/month (2,000 credits); Growth $149 (10,000); Scale $299 (25,000) |
| [Apollo People API Search](https://docs.apollo.io/reference/people-api-search) (`APOLLO_API_KEY`) | first names, obfuscated surnames and titles by company domain or by title across companies; **no addresses** | adds people as leads only | 0 credits per search, per Apollo's docs; needs an Apollo account |
| [Apollo People Enrichment](https://docs.apollo.io/docs/enrich-people-data) (`APOLLO_API_KEY`) | one person's work address and its email status | only for people Apollo says have an email; `reveal_personal_emails=false` and `reveal_phone_number=false` on every call; an address outside the company's domain is dropped and never stored; "verified" → provider-reported, "extrapolated"/"guessed" → inferred (never used) | 1 credit per match; phone numbers would cost 8 more and are never requested |
| [Snov.io](https://snov.io/api) (`SNOV_CLIENT_ID`, `SNOV_CLIENT_SECRET`) | prospects by domain and position, then each prospect's address with an SMTP status | OAuth client-credentials token; results polled until complete; SMTP "valid" → provider-reported, "unknown" → unsupported (never used); other domains dropped | 1 credit per prospects request and 1 per prospect with an address. API access on the free plan needs Snov.io to grant test access (they ask you to book a demo), so it was evaluated with fixtures only |
| Brave Search API (`BRAVE_SEARCH_API_KEY`) | web results for title searches on a company's own site | queries never contain "jobs", "vacancies" or "hiring"; results on the company's domain are re-checked by the crawler, other results go to the leads inbox and are not fetched | $5 per 1,000 requests; $5 of free credit each month |
| Model adapter (OpenAI-compatible endpoint you choose, `REACHDESK_MODEL_API_KEY`) | rewording proposals | sends only the fields you allow (target role, company, first name, draft text); the proposal re-runs every check and cannot change recipients, attachments or approvals | depends on your provider |

CSV exports from Snov.io, Hunter or Apollo can be imported instead (Settings → Import people). People become
leads; addresses become unsupported candidates and are never sendable on their own.

Search queries (search API) are built from templates such as `site:{domain} ("engineering manager" OR "technical
recruiter")`, `site:{domain} ("distributed team" OR "work from anywhere")` and `"{company}" "{team}" "talent
acquisition"`, plus local-language titles for Sweden, Germany, the Netherlands, Finland, Denmark, Poland, France,
Spain, the UAE and Japan (for example *rekryterare*, *utvecklingschef*). Templates that would contain "jobs",
"vacancies" or "hiring" are dropped.

## Not automated (manual links only)

| Source | Why |
|---|---|
| LinkedIn, Naukri, Indeed, Glassdoor, Bayt, MyCareersFuture, Platsbanken web UI | sign-in or terms that do not allow automated collection. ReachDesk builds search links you open yourself; a manual link is never shown as an integration. |
| Himalayas company pages | bot challenge and terms (see above) |
| hh.ru (Russia) | `api.hh.ru/vacancies` returned HTTP 403 without an authorised application on 19 Dec 2026 |
| Google/Bing web search | no automated scraping; suggested queries are stored as *suggested* and never shown as executed |

## Optional job search (off by default)

The 0.1.0 vacancy feeds stay available under **Job search (optional)**. Figures are from the 19 Dec 2026 live pass.

| Source | Provides | Permitted use (as published) | First run |
|---|---|---|---|
| Greenhouse Job Board API (`boards-api.greenhouse.io`) | full postings per employer board | documented for building job boards; read-only GET | 83 of 123 boards, 12,265 openings |
| Lever Postings API (`api.lever.co`) | postings per site | public postings API | 23 of 62 sites, 1,142 openings |
| Ashby Job Postings API (`api.ashbyhq.com`) | postings per board | public API for career pages | 36 of 40 boards, 3,136 openings |
| SmartRecruiters Posting API (`api.smartrecruiters.com`) | posting list and details | Posting API for customer career sites | 16 companies, 5,453 openings |
| JobTech JobSearch (`jobsearch.api.jobtechdev.se`) | Swedish public job ads, often with a named contact person | open data from Arbetsförmedlingen; no key | 21 queries, 895 ads, 201 published contacts |
| Remotive (`remotive.com/api/remote-jobs`) | remote roles | personal use with attribution; at most 4 requests a day | 13 roles |
| Arbeitnow (`arbeitnow.com/api/job-board-api`) | European roles | free public API; link back | 900 roles |

Board tokens are added in Job search → Add a company; `./reachdesk.sh verify-registry` probes every token.

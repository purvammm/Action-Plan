# Sources: 02 · System Design: High-Level and Low-Level Design

Sources consulted while writing [`prompts/02-system-design-hld-lld.md`](../../prompts/02-system-design-hld-lld.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 22–23 December 2026. "Date" is the date shown on the page or in the search listing; "n.d." means none was shown. Secondary sources (blogs, aggregators, interview-report compilations) are marked; facts taken from them are in A12 for checking against primary sources at build time.

## Interview formats, rubrics and levels

1. Amazon, "Software Development Engineer II interview prep". https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii. n.d., read 23 Dec 2026. Candidates should expect at least one systems-design question; objectives listed as practicality, accuracy, efficiency, reliability, optimisation and scalability. Informed A3, A4 and the level rubric in A10.
2. Pack research note, "Skills research: 15 high-paying tech skills" (section 4.1 and Track A). [research/skills-research.md](../skills-research.md). 23 Dec 2026. Amazon India SDE I, II and III pay bands (Levels.fyi, self-reported) and the case that system design gates SDE-2 and senior bands; informed A3 and A4.
3. Hello Interview, "System Design in a Hurry: Delivery framework". https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery. n.d. Requirements, core entities, API, high-level design and deep dives as a timed sequence; informed lessons 1.2 to 1.6.
4. Hello Interview, "Low Level Design Interview Delivery Framework". https://www.hellointerview.com/learn/low-level-design/in-a-hurry/delivery. n.d. About 35 minutes for requirements, object model, class APIs and core logic in an LLD round; informed 9.6 and the LLD mock format.
5. PracHub, "System Design Interview Rubric by Level: Mid-Level vs Senior vs Staff" (secondary). https://prachub.com/resources/system-design-interview-rubric-by-level-mid-level-vs-senior-vs-staff. Dec 2026 listing. Calibration by scope, independence and judgement; informed the level table in A10.
6. PracHub on Medium, "System Design Interview: the complete 2026 playbook" (secondary). https://medium.com/prachub/system-design-interview-the-complete-2026-playbook-d72005042a22. Jul 2026. Senior scorecards adding an observability line, and tracing one request end to end; informed 1.6 and the self-review checklist in A8.
7. Ryz Labs, "System Design Interview Rubric (Scoring Template)" (secondary). https://www.ryzlabs.com/templates/system-design-interview-rubric. Dec 2026 listing. Dimensions (requirements, high-level design, data modelling, trade-offs, reliability, communication); informed the A10 rubric.
8. daily.dev Recruiter, "System Design Interviews: A Technical Recruiter's Complete Guide" (secondary). https://recruiter.daily.dev/resources/system-design-interviews-complete-guide-technical-recruiters/. Jul 2026. The 60-minute flow and scoring of judgement over memory; informed 1.1.
9. Design Gurus, "System Design Interview Expectations by Company and Level" (secondary). https://designgurus.substack.com/p/faang-system-design-interviews-by. May 2026. What a strong L4 answer looks like; informed the SDE-1 column of the level table.
10. GitHub, jugaldb/faang-interview-prep, "system-design/framework.md" (secondary). https://github.com/jugaldb/faang-interview-prep/blob/main/docs/system-design/framework.md. Jun 2026. Mid-level versus senior expectations on a URL shortener; informed lesson 1.7.

## India and Europe loop reports (all secondary; formats to confirm with recruiters)

11. TechPrep, "Flipkart Interview Process (2026)". https://www.techprep.app/blog/flipkart-interview-process. Dec 2026 listing. One-to-one machine-coding evaluation with live extensions, then PSDS, LLD or HLD and hiring-manager rounds; informed A4, A10 and the M10 lab.
12. TechPrep, "PhonePe SWE Interview Process (2027)". https://www.techprep.app/blog/phonepe-interview-process. Dec 2026 listing. 90-minute machine-coding build with AI tools banned (2026), followed by a live code review; informed the machine-coding mock format and A13.
13. TechPrep, "Razorpay Interview Questions (2027)". https://www.techprep.app/companies/razorpay. Dec 2026 listing. 90-minute machine coding in the candidate's own IDE: compilable, runnable, concurrency-aware, with demo tests; informed 9.6 and the rubric.
14. Codemia, "Flipkart Software Engineer Interview Guide (2026)" and "PhonePe Software Engineer Interview Guide (2026)". https://codemia.io/guides/flipkart-software-engineer and https://codemia.io/guides/phonepe-software-engineer. n.d. Machine coding as an elimination round; 90 to 120 minutes; informed A10.
15. Interview Query, "Flipkart Software Engineer Interview Guide 2026". https://www.interviewquery.com/guides/flipkart-software-engineer. Dec 2026. Candidates defending design choices after the build; informed the "defend your code" step in machine-coding lessons.
16. Final Round AI, "Flipkart interview process: SDE and machine coding guide". https://finalroundai.com/blog/flipkart-interview-process. Aug 2026. System design from SDE-2 upwards; informed A4.
17. TechPrep, "Booking Interview Questions (2027)". https://www.techprep.app/companies/booking. Dec 2026 listing. 60-minute system-design round; reports that pragmatic, right-sized designs beat premature distributed streaming; informed A4 and the "right-sizing" trap in the rubric.
18. TechPrep, "Adyen Interview Questions (2026)". https://www.techprep.app/companies/adyen. Dec 2026 listing. 45 to 60 minutes with two senior engineers on idempotency keys, double-entry ledgers and partial failures; informed lessons 8.3 and 8.4.
19. Final Round AI, "Companies That Allow AI During Interviews in 2026". https://www.finalroundai.com/blog/companies-that-allow-ai-during-interviews. Aug 2026. Which companies allow AI in specific rounds; informed 1.1 and A12.
20. dev.to, "Which Companies Allow AI in Coding Interviews? A Sourced List (November 2026)". https://dev.to/extrabrain/which-companies-allow-ai-in-coding-interviews-a-sourced-list-november-2026-432l. 25 Nov 2026. Snapshot of AI policies (Canva, Google pilot); informed A12.
21. dev.to, "AI Interview Assistant for Coding Interviews: What's Allowed". https://dev.to/undernogabriel/ai-interview-assistant-for-coding-interviews-whats-allowed-25nk. Nov 2026. Reports that Amazon can disqualify candidates for AI use; informed 1.1.
22. codewithseb, "Frontend System Design Interviews in 2026: The AI-Era Rules". https://www.codewithseb.com/blog/frontend-system-design-interview-2026-guide. Aug 2026. Meta's 60-minute AI-enabled coding round; informed 1.1.

## Indian-scale numbers for estimation drills

23. ETBFSI, "UPI achieves 24.72 billion transactions in November 2026". https://bfsi.economictimes.indiatimes.com/articles/upi-records-24-72-bn-transactions-in-november-average-daily-volume-edges-up-to-824-mn/136320407. Dec 2026. NPCI data: 24.72 billion transactions worth ₹31.13 lakh crore, about 824 million a day; October 25.47 billion; informed 1.3, 8.3 and A12.
24. Business Today, "IRCTC new website launch today: 10 new features". https://www.businesstoday.in/india/story/irctc-new-website-launch-today-10-new-features-every-train-passenger-should-know-542992-2026-07-15. 15 Jul 2026. Booking capacity of 1.5 lakh tickets a minute, up from about 32,000; informed 8.5 and the estimation bank.
25. Financial Express, "How is Indian Railways upgrading the Passenger Reservation System?". https://www.financialexpress.com/business/railways-how-is-indian-railways-upgrading-the-passenger-reservation-system-all-changes-in-train-ticket-booking-explainednbsp-4314401/. Jul 2026. 40 lakh enquiries a minute; informed 8.5.
26. Indian Express, "The invisible war for your Tatkal ticket: Railways blocks 17 billion bot attacks in a month". https://indianexpress.com/article/cities/kolkata/war-for-your-tatkal-ticket-railways-blocks-17-billion-bot-attacks-10533450/. Feb 2026. 24.04 billion requests in a peak month, about 70% from bots; informed the bot-defence deep dive in 8.5.
27. Storyboard18, "JioHotstar clocks 451 million monthly active users in FY26". https://www.storyboard18.com/brand-marketing/jiohotstar-clocks-451-million-monthly-active-users-in-fy26-akash-ambani-highlights-content-commerce-push-101705.htm. Jun 2026. 72.5 million peak concurrent viewers reported; informed 7.4 and the estimation bank.
28. Economic Times, "JioStar says IPL 2026 crossed 1.2 billion viewers, final most watched ever". https://economictimes.indiatimes.com/industry/media/entertainment/media/jiostar-says-ipl-2026-crossed-1-2-billion-viewers-final-most-watched-ever/articleshow/131744602.cms. Jun 2026. Season reach and watch-time figures; informed 7.4 (public figures only, no internals).

## Protocols, platforms and versions

29. Cloudflare, "A year in milliseconds: 2026 Radar Year in Review". https://blog.cloudflare.com/radar-2026-year-in-review/. Dec 2026. Bots made up about three in five HTML requests in 2026; informed 8.5 and 6.8.
30. Cloudflare Radar, "Post-Quantum Encryption". https://radar.cloudflare.com/post-quantum. n.d. Hybrid post-quantum key agreement tracked as a share of HTTPS requests; informed 2.4 and A12.
31. Cloudflare docs, "Post-quantum cryptography (PQC)". https://developers.cloudflare.com/ssl/post-quantum-cryptography/. Dec 2026. Post-quantum key agreement only with TLS 1.3 (including HTTP/3); informed 2.4.
32. Cloudflare Radar API docs, "Get HTTP requests by HTTP version". https://developers.cloudflare.com/api/resources/radar/subresources/http/subresources/timeseries_groups/methods/http_version/. n.d. Where the agent can read the current HTTP/1.1, 2 and 3 split; informed A12.
33. Oracle, "Oracle Releases Java 27 and Strengthens Post-Quantum Cryptography Support". https://www.prnewswire.com/news-releases/oracle-releases-java-27-and-strengthens-post-quantum-cryptography-support-302878768.html. 15 Sep 2026. JDK 27 GA, hybrid key exchange for TLS 1.3; informed A7 and A12.
34. Oracle docs, "Significant Changes in JDK 27 Release". https://docs.oracle.com/en/java/javase/27/migrate/significant-changes-jdk-27-release.html. Sep 2026. Structured concurrency still a preview API; informed 9.5 and A12.
35. PostgreSQL, "PostgreSQL 19 Press Kit". https://www.postgresql.org/about/press/presskit19/en/. 19 Nov 2026. `REPACK (CONCURRENTLY)`, `pg_plan_advice`, `WAIT FOR LSN` for read-your-writes on standbys, `INSERT ... ON CONFLICT DO SELECT`; informed 4.3, 4.5 and the M8 lab.
36. Computing for Geeks, "PostgreSQL 19 New Features, Tested" (secondary). https://computingforgeeks.com/postgresql-19-new-features/. Dec 2026. Features reverted before release (SQL/PGQ, partition MERGE and SPLIT); informed A12.
37. acemq, "Redis Licensing in 2026: AGPL, RSAL, SSPL and Valkey" (secondary). https://acemq.com/guides/redis-licensing/. Oct 2026. Redis 8 tri-licence and Valkey's BSD licence; informed 3.4 and A7.
38. dev.to, "Valkey 9.1 vs Redis 8.4: The Fork Finally Grew Up" (secondary). https://dev.to/jamilxt/valkey-91-vs-redis-84-the-fork-finally-grew-up-1p5j. Nov 2026. Current major versions; informed A7 and A12.
39. Apache Kafka, Downloads. https://kafka.apache.org/community/downloads/. Read 23 Dec 2026. Kafka 4.4.0 (22 Oct 2026) is current; used only for the queue and stream lesson boundary with the Kafka course.

## Standards and references named in lessons (stable works for the "Official references" part; only item 45 was checked online in this session)

40. IETF RFC 9562, "Universally Unique IDentifiers (UUIDs)". https://www.rfc-editor.org/rfc/rfc9562. May 2024. UUIDv7 layout; informed 6.3.
41. IETF RFC 9000 and RFC 9114 (QUIC and HTTP/3). https://www.rfc-editor.org/rfc/rfc9000 and https://www.rfc-editor.org/rfc/rfc9114. May 2021 and Jun 2022. Informed 2.3.
42. IETF RFC 8446, "TLS 1.3". https://www.rfc-editor.org/rfc/rfc8446. Aug 2018. Informed 2.4.
43. IETF RFC 9110, "HTTP Semantics". https://www.rfc-editor.org/rfc/rfc9110. Jun 2022. Idempotent methods and status codes; informed 1.5.
44. Uber H3 documentation. https://h3geo.org/docs/. n.d. Hexagonal grid resolutions and k-rings; informed 6.4 and the M6 lab.
45. Martin Kleppmann and Chris Riccomini, "Designing Data-Intensive Applications", 2nd edition, O'Reilly. https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/. Feb 2026. Standard reference for M4 and M5.

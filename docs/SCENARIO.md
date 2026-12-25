# Running scenario: SangamOne

SangamOne is a **fictional** super-app company from Bengaluru. It grows through the course from a link shortener to payments, rides, food, streaming and more. Every example, lab and walkthrough uses it, so examples build on each other. Nothing here describes a real company; public figures (NPCI, rail booking capacity, streaming peaks) appear only as dated calibration numbers from `src/content/facts.yaml`.

## Products

| Product | What it is | Where it appears | Scale used in the course (state your own assumptions when a page needs more) |
|---|---|---|---|
| SangamLink | URL shortener, short domain `s.sangam.example` | 1.7, P1, lessons on caching and IDs | 100 million new links a month, 100 reads per write |
| SangamPaste | paste service | M1 lab | 1 million pastes a day, 10 reads per write |
| SangamPay | UPI-style payments through a fictional switch (**BharatSwitch**) and fictional banks (**Deccan Bank**, **Kaveri Bank**) | M5 lab, 8.3, 8.4, P4 | calibrated from NPCI volumes in facts.yaml; SangamPay assumes a 10% share |
| SangamRide | ride-hailing | 6.4, M6 lab, 8.1, 10.8 | 2 million drivers online at peak, location every 4 s |
| SangamEats | food delivery, restaurant search and "stores near me" | 3.7, 6.4, M6 checkpoint, 8.2 | 3 million orders a day, lunch and dinner peaks |
| SangamPlay | video streaming and live cricket | 2.5, M2 checkpoint (live scores), 7.4 | live peaks calibrated from public streaming figures |
| SangamChat | messaging | 2.5, 7.2 | 150 million daily users |
| SangamOne Social | feed of posts and follows | 7.1, M7 lab | 200 million users |
| SangamSnap | photo sharing | 7.3 | 50 million photos a day |
| SangamDocs | collaborative documents | 7.5 | 5 million documents edited a day |
| SangamDrive | cloud file storage and sync | 7.6 | 100 million users, 15 GB free each |
| SangamAsk | LLM assistant with retrieval | 7.7 | 10 million questions a day |
| SangamRail | train tickets for the fictional **Bharat Rail** (Tatkal-style 10:00 window) | 8.5 | calibrated from public rail booking capacity |
| SangamShows | cinema seat booking | 8.6, M8 lab, 10.6, P2 | a blockbuster first-day release |
| SangamAds | ad-click aggregation | 8.7 | 1 million clicks a second at peak |
| SangamPark | parking at SangamOne offices and malls | 9.9 | 3 levels, 600 spots |
| SangamTrade | share-trading app (order entry, price alerts at the 09:15 market open) | M8 checkpoint | 5 million active traders |
| SangamOne Fantasy | fantasy-cricket contests | 3.6 | 2 million players in one contest |
| SangamNotify (inside SangamOne) | notifications | 5.6 | OTP, transactional and marketing messages |

## People and data

| Person | City | Pin code | Notes |
|---|---|---|---|
| Kavya | Pune | 411004 | heavy SangamEats and SangamRide user; appears in geospatial examples (Pune at rush hour) |
| Arjun | Bengaluru | 560034 | SangamPay user and merchant tests; the cricket fan in streaming examples |
| Farhan | Hyderabad | 500081 | SangamShows and SangamRail bookings; chat examples |
| Lena | Amsterdam | (EU) | EU data-residency and GDPR questions; India–Europe latency |

- Ids: `SGM-PAY-2027-000042` (payments), `SGM-ORD-2027-…` (orders), `SGM-BKG-2027-…` (bookings), `SGM-RIDE-2027-…`; user ids such as `u_kavya`, `u_arjun`. Merchant: `m_sangam_cafe`.
- Money: rupees on screen (₹1,249.50), **integer paise** in code and databases (`124950`). Never `double` for money.
- Domains: only the reserved `sangam.example` domain: `api.sangam.example`, `s.sangam.example` (short links), `pay.sangam.example`, `cdn.sangam.example`, e-mails such as `kavya@sangam.example`. Java packages: `example.sangam.<area>`.
- Regions: primary **Mumbai** region, Indian disaster-recovery region **Hyderabad**, EU region **Frankfurt** (for Lena; EU personal data stays there). Use the latency figures from facts.yaml for Mumbai–Frankfurt and same-zone round trips.
- Fictional sports: the **T20 final** between the Mumbai Mavericks and the Bengaluru Blasters (M2, M3, M7). Fictional events otherwise: the **Diwali sale** (M4, M5), **EU expansion** (M6), the **payments launch** (M8), a **hiring drive** where the learner interviews candidates (M10).

## Story beats by module

| Module | Beat |
|---|---|
| M1 | Launch week: SangamLink ships; the learner learns how the platform team runs design reviews and estimates |
| M2 | The T20 final is announced: live scores must reach millions of phones; the team studies the wire and the machine |
| M3 | Final-day traffic: load balancers, CDNs and caches for scores, the fantasy leaderboard and SangamEats search |
| M4 | The Diwali sale is coming: databases, replication and sharding for orders and payments |
| M5 | Diwali sale: payments must happen once, notifications must not storm, jobs must run on time |
| M6 | EU expansion (Lena): search, storage, IDs, geospatial, resilience, security, DPDP and GDPR, multi-region |
| M7 | Product case studies: social, chat, photos, live streaming of the T20 final, documents, drive, the assistant |
| M8 | The payments launch and Indian-scale commerce: rides, food, UPI-style payments, Tatkal-style rail, cinema, ads |
| M9 | The platform team's LLD guild: patterns and the first machine-coding rounds (SangamPark) |
| M10 | The hiring drive: the learner prepares the machine-coding problems the team asks and sits a final mock |

# Skills research: 15 high-paying tech skills for Purvam's course pack

Prepared on 23 December 2026 to choose and justify the courses in this prompt pack. Pages were read on 22–23 December 2026 unless another date is given.

Conventions: **SR** marks self-reported pay. **LPA** is lakh rupees per annum. **TC** is total compensation (base + stock + bonus). Square-bracket IDs such as [S20] point to the source register in Appendix B, which gives the URL and date behind every number. "Not found" means I looked and found no usable source; nothing was estimated to fill a gap.

**Bottom line**

- Keep all 13 provisional skills, but reorder them on evidence: System Design, GenAI and LLM Engineering, and the Java back end lead. DevOps and Full-Stack TypeScript drop to the last two places and should be re-scoped.
- The two pool picks are **Data Science and Statistics** and **Go for cloud-native back ends**.
- Fold, do not add: OS and networking interview topics into System Design, FastAPI into GenAI and MLOps, Snowflake/Databricks into Data Engineering, and an AWS-to-Azure mapping lesson into AWS.

---

## 1. Method and source quality

### 1.1 How the evidence was gathered and scored

- **India pay, three lenses.** The same job title can differ three- to five-fold between sources, so I read three kinds of source and say which one each number comes from.
  1. Market-wide, self-reported sites (AmbitionBox, Glassdoor, Indeed India). They include IT-services employers, so they show the market floor. Glassdoor's India software-engineer average is ₹7.5 LPA [S41].
  2. Staffing-firm data (TeamLease Digital, Quess, Michael Page). These come from placement and payroll records and give median **fixed** pay by experience band. TeamLease uses 0–2, 6–8 and 15+ year bands, so the 3–6 column often has to come from another source.
  3. Levels.fyi. Self-reported but checked against offer documents, and dominated by product companies and Big Tech. Its India software-engineer median is ₹30.7 LPA TC [S20], about four times Glassdoor's average.
  Purvam's target employers, product companies and global capability centres (GCCs), sit between lens 2 and lens 3.
- **International pay:** Levels.fyi pages for the US, the Netherlands, Germany and Ireland (22–23 Dec 2026), US BLS occupational medians (May 2025 wages), Stack Overflow 2026 role medians (global) and Skillsoft certification pay (US).
- **Demand:** Naukri JobSpeak, foundit, Quess, TeamLease, LinkedIn, Indeed Hiring Lab, Dice, the WEF Future of Jobs Report 2027, CNCF and ISC2.
- **AI-automation exposure:** Indeed Hiring Lab (Jul 2026), Stanford Digital Economy Lab (Aug 2026), Anthropic (Mar 2026), WEF Future of Jobs 2027 (Dec 2026), ISC2 (Dec 2026) and Draup's job-description analysis (Aug 2026). The low/medium/high rating in the table is my judgement from these sources.
- **Score.** Each candidate gets 1–5 for **P**ay, **D**emand, AI **R**esilience (5 = least exposed) and **F**it for Purvam, for a total out of 20. The scores are judgements from the evidence in the table. Ties were broken by the user's explicit requests and by overlap with other courses in the pack.
- **Effort:** 48 web searches and about 40 page reads. Where a page blocked automated access, I used the search snippet only if it came from the primary domain (for example weforum.org or levels.fyi), and I say so.

**Context that frames every row**

- India's tech workforce reached 59.5 lakh in FY26, up 2.3% (NASSCOM Strategic Review 2026, Feb 2026) [S45].
- In October–November 2026 Naukri's IT-software-services index fell 5% year on year (3,266 to 3,105) [S1], while AI/ML hiring rose 20% [S2]. Across 2026, AI/ML hiring grew 29%, and 81% since 2024 [S3].
- GCC pay rose 10.4% in 2026 against 9.1% for India Inc., and AI, ML, cybersecurity and cloud skills carried a 30–40% premium (TeamLease Digital, Oct 2026) [S8].
- In the US, employment of 22–25-year-olds in AI-exposed occupations is 19% below trend, with no such gap for experienced workers (Stanford, Aug 2026) [S25]. 71% of the US software-postings rebound between May 2025 and May 2026 came from senior roles (Indeed, Jul 2026) [S24]. Both point the same way: hiring and pay are moving towards people who can own whole systems. That is why System Design ranks first.

### 1.2 Sources, dates and caveats

| Source family | Dates used | What it measures | Caveats |
|---|---|---|---|
| Naukri JobSpeak (Info Edge) [S1–S4] | Nov 2026 release (1 Dec 2026); Oct 2026 (5 Nov 2026); 2026 round-up (16 Dec 2026) | Job-posting index on Naukri | Postings, not hires. The AI/ML growth figures came from press coverage because the PDF shows them only in chart images; the IT-services figures were read from the PDF annexure. |
| TeamLease Digital, Digital Skills & Salary Primer FY2026-27, and its GCC report [S7–S11] | 29 Sep 2026; 26 Oct 2026; Dec 2026 coverage | Median fixed pay by role and experience, from 37,000 roles in TeamLease data | The report PDF was not located; figures come from PTI, Economic Times, Moneycontrol and NDTV Profit coverage. Fixed pay only, so stock and bonus are excluded. Some 15+ year figures were seen only in MSN syndication. Growth projections are reported without always saying whether they mean pay or headcount. |
| Quess Corp GCC Tech Talent Landscape Q1 and Q2 FY27, Hiring Outlook 2027 [S12–S14] | 15 Jul, 6 Nov and 30 Nov 2026 | Demand share and supply-demand gaps in GCCs | The platform, cloud and cyber gap ranges came from a blog summary of the Q1 report (secondary). |
| foundit Insights Tracker [S15, S49] | Aug–Dec 2026 | Online postings | Read via Economic Times, People Matters and EdexLive coverage. |
| LinkedIn [S5, S6, S44] | 27 Oct 2026; Jobs on the Rise India, 8 Jan 2026 | Hiring growth on LinkedIn | The India Jobs on the Rise list was read via Times of India and HRKatha; the primary LinkedIn page was not found. Job-search counts are loose keyword matches and are used only as a rough volume signal. |
| Levels.fyi [S16–S22] | 22–23 Dec 2026; End of Year Report 2026 (data 1 Jan–7 Dec 2026) | Self-reported, verified TC | Skews towards Big Tech and product firms; includes stock. India pages for specialisations (ML/AI, SRE, security) returned HTTP 403, so India specialty medians are "not found". |
| AmbitionBox [S40] | Read 27 Nov–1 Dec 2026 by Masai School | Self-reported "typical" bands by job title | AmbitionBox would not load during the research (connection failures), so these figures are second-hand from Masai School's dated compilation. Bands mix experience levels. Small samples for MLOps (236) and Generative AI Engineer (674). |
| Glassdoor and Indeed India salary pages [S41, S43] | Various; some city pages carry 2023–2025 "as of" dates | Self-reported, all employers | Used sparingly; stale dates noted where they appear. |
| Stack Overflow Developer Survey 2026 [S23] | Results 6 Oct 2026; fielded 23 Jun–5 Aug 2026; 30,903 valid responses | Self-reported pay and technology use | Role medians are global, mixing countries. Some role samples are small (129 cloud infrastructure engineers). Respondents are experienced (US average 17.4 years). No salary-by-language table was published, so aggregator claims about language pay were not used. |
| US BLS Occupational Outlook Handbook [S36] | May 2025 wages | US occupational medians | Occupations, not skills. No "data engineer" or "ML engineer" category. |
| WEF Future of Jobs Report 2027 [S27] | Published 3 Dec 2026 | Employer expectations for 2027–2032 | Expectations from large employers, not measurements. weforum.org blocked automated reading; growth figures come from weforum.org search snippets, and the decline figures (web developers −22%, testers −16%, the DevOps automation note) from secondary summaries. |
| Dice [S32–S34, S50] | 2025 Tech Salary Report (latest salary edition found); 2026 Tech Jobs Report (3 Nov 2026); Draup analysis (31 Aug 2026) | US postings and pay | US only. No 2026 Dice salary report was found. |
| Skillsoft IT Skills and Salary [S35] | List "for 2025" (2024 survey); page updated 5 Nov 2026 | Self-reported pay of certification holders | Older survey; US list; certification holders skew senior. |
| Other primary sources | CNCF (20 Jan 2026) [S29]; ISC2 (24 Sep and 9 Dec 2026) [S30, S31]; Indeed Hiring Lab (8 Jul 2026) [S24]; Stanford (Aug 2026) [S25]; Anthropic (5 Mar 2026) [S26]; NASSCOM (Feb 2026) [S45]; SAP support portal [S37]; Apache Kafka site [S38]; Amazon interview prep [S39]; GitHub [S51] | Various | Vendor research (Anthropic, CNCF, ISC2) has an interest in its topic. |

### 1.3 What was looked for and not found

- Michael Page, Randstad and Hays India 2026 salary tables by role. Only press coverage of the Michael Page guide was found [S46].
- An Indeed "AI at Work Tracker 2026". I used Indeed Hiring Lab's July 2026 analysis instead [S24].
- A 2026 Dice salary report, and the primary LinkedIn India Jobs on the Rise 2026 page.
- Levels.fyi India medians by specialisation (blocked).
- India-specific demand counts for Kafka, Rust and Salesforce; Go has only a Glassdoor listing count.
- India pay for solutions engineering and fintech engineering, and senior pay for SAP S/4HANA and BTP architects.

---

## 2. Ranking of all 23 candidates

Score = **P**ay / **D**emand / AI **R**esilience / **F**it, each 1–5. India pay is in ₹ LPA for 0–2 / 3–6 / 7+ years; where a source uses other bands, the band is stated.

| # | Skill | India pay ₹ LPA (0–2 / 3–6 / 7+ yrs) | International pay (US; one EU country) | Demand signal | AI-automation exposure | Fit for Purvam | Score | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | System Design (HLD + LLD) | Pay by level, Amazon India TC (SR): SDE I 27.8 / SDE II 63.7 / SDE III 134.9 [S21] | US SWE median $200,000 TC [S19]; NL SWE median €101K, distributed-systems title €130,086 [S16] | 71% of the US software-postings rise (May 2025–May 2026) was senior roles [S24]; senior, staff and principal titles grew faster than generic ones across 2.85M job descriptions [S34] | **Low.** Trade-off judgement and ownership; WEF expects system-engineer work to stay human-led with AI help (secondary) [S27] | Very high. Amazon tells SDE II candidates to expect a systems-design question [S39] | 5/4/5/5 = **19** | Keep, rank 1 |
| 2 | Generative AI and LLM engineering (RAG, agents, evaluation) | 11.2 (tech firms) to 13.2 (GCCs) medians [S7][S9] / 15.3–16.9 (AmbitionBox AI Engineer, 3–6 yrs, SR) [S40] / 34.5 at 6–8 yrs [S7]; AI Architect up to 108.6 at 15+ yrs [S10] | US: AI-lab SWE median $725,597 vs Big Tech $328,000 at 7–10 yrs [S22]; NL forward-deployed engineer €140,156 (nearest title) [S16] | AI/ML hiring +29% in 2026 and +81% since 2024 (Naukri) [S3]; entry-level AI-engineer hiring +55% year on year in India (LinkedIn) [S5] | **Low.** Builds and checks AI systems. Prompt-only work is already cheap (AmbitionBox Prompt Engineer 6–6.6, SR) [S40] | High. Python basics plus academic ML/CV; adds AI to his back-end profile | 5/5/4/4 = **18** | Keep, rank 2 |
| 3 | Java back end: Spring Boot and microservices | Market-wide (AmbitionBox, SR): 4.3–4.7 (1–3 yrs) / 6.1–6.8 (1–4 yrs) / Senior Java Developer 16.2–17.9 [S40]. Product-firm ladder: row 1 [S21] | US software developers median $135,980 (BLS, May 2025) [S36]; DE SWE median €87,684 [S17] | 9,000+ "Java application developer" openings on LinkedIn India (keyword count) [S44]; Java 27.6% and Spring Boot 12.8% of Stack Overflow 2026 respondents [S23] | **Medium–high.** CRUD and boilerplate suit coding agents; programmers have the highest observed AI task coverage, 75% (Anthropic) [S26] | Very high. Uses his Java and SQL; shortest route to a product-company SDE role | 4/5/3/5 = **17** | Keep, rank 3 |
| 4 | Machine learning and deep learning | 11.6 (ML engineer, GCC median) [S9] / 12.7–14 (AmbitionBox ML Engineer, 1–6 yrs, SR) [S40] / 31–35 at 6–8 yrs (GenAI, ML, data science) [S7]; Principal Data Scientist up to 92.8 at 15+ [S10] | US data scientists $120,230 (BLS, nearest occupation) [S36]; DE MLOps engineer €109,691 (nearest title) [S17] | WEF 2027: AI and ML specialists +38% to 2032, third-fastest-growing role [S27] | **Low–medium.** Tools speed up modelling; data, evaluation and deployment judgement remain | High. Builds on his academic ML/CV | 5/4/4/4 = **17** | Keep, rank 4 |
| 5 | Cybersecurity: AppSec, cloud security, DevSecOps | 9.0 (cybersecurity engineer, GCC median) [S8] / 9.3–10.3 (AmbitionBox, 1–8 yrs, SR) [S40], with 20–22% mid-level premiums [S11] / 15–18% senior premiums [S11] | US information security analysts $129,180 (BLS) [S36]; IE cloud security engineer €166,775, the top-paid title [S18] | WEF 2027: security management specialists +44%, the fastest-growing role [S27]; ISC2 India: 74% report critical or significant skills needs [S30] | **Low.** AI widens the attack surface; 32% of ISC2 respondents expect AI to grow teams, 13% to shrink them [S31] | Medium. AppSec and secure Java build on his back end; a full security career is a pivot | 4/5/5/3 = **17** | Keep, rank 5 |
| 6 | AWS cloud architecture | not found / 8.2–9.1 (AmbitionBox Cloud Engineer, 1–7 yrs, SR) [S40] / Cloud Architect average 20.0 plus 1.56 additional pay (Glassdoor, mixed experience, n=573) [S41] | US: AWS Solutions Architect – Associate holders average $155,597 (Skillsoft, 2024 survey) [S35]; EU: not found | Cloud supply gap 55–60%, the widest of four skill families (TeamLease) [S7]; AWS used by 41.8% vs Azure 25.1% (Stack Overflow 2026) [S23] | **Medium.** Console and IaC tasks automate well; architecture, cost and security trade-offs do not | High. Every back-end and AI course deploys to cloud | 4/5/3/4 = **16** | Keep, rank 6 |
| 7 | Data engineering | 9.1 (tech firms) to 10.2 (GCCs) [S7][S9] / 11.4–12.6 (AmbitionBox, 1–7 yrs, SR) [S40] / 29.6 at 6–8 yrs [S7] | Stack Overflow 2026 global data-engineer median $90,000 (n=233, SR) [S23]; US and EU role-specific: not found | Data-engineer roles projected +12% in FY27–28 (TeamLease) [S7]; WEF 2027: data warehousing +35%, big data +31% [S27] | **Medium.** SQL and pipeline code is AI-assisted; data quality and governance need owners (data quality appears in about 107,000 data-engineering postings) [S34] | High. His SQL and PL/SQL transfer directly | 4/4/3/5 = **16** | Keep, rank 7 |
| 8 | MLOps and ML platform engineering | not found / 14–16 (AmbitionBox, 1–8 yrs, only 236 salaries, SR) [S40] / ML Platform Architect 94.8 at 15+ [S10] | DE MLOps engineer median €109,691 [S17]; US: not found | Senior AI-architecture and MLOps skills projected +19.6% in FY27–28 (TeamLease) [S8]; MLOps and deployment are among the biggest premiums (Draup) [S34] | **Low.** Keeping AI reliable in production is the scarce work [S34] | Medium. Needs ML and containers first | 5/4/4/3 = **16** | Keep, rank 8 |
| 9 | Docker and Kubernetes | not found as a separate title (see rows 6, 11 and 15) | DE infrastructure engineer €145,439, the top-paid title [S17]; US: not found | 82% of container users run Kubernetes in production; 66% of organisations hosting GenAI use it for inference (CNCF) [S29] | **Medium.** Manifests are easy to generate; debugging networking, security and upgrades is not | High. Requested by the user; needed to ship his own services | 4/4/3/4 = **15** | Keep, rank 9 |
| 10 | Distributed systems and Apache Kafka | not found | IE distributed-systems engineer €133,474; NL €130,086 (both top-five titles) [S18][S16]; US: not found | Kafka is used by more than 80% of Fortune 100 companies (Apache) [S38]; India count: not found | **Low–medium.** Reasoning about ordering, idempotency and consistency resists automation | High. SDE-2 back-end depth; common in fintech and e-commerce | 4/3/4/4 = **15** | Keep, rank 10 |
| 11 | SRE and observability | not found / 14.5–16 (AmbitionBox, 1–10 yrs, SR) [S40] / not found | NL site reliability engineer €154,909 (second-highest title); IE €128,920 [S16][S18]; US: not found | Reliability engineering named among the top AI-era premiums (Draup, no percentage) [S34]; India SRE count: not found | **Low–medium.** AIOps triages alerts; incident command and SLO trade-offs stay human | Medium. A move towards infrastructure roles | 4/3/4/3 = **14** | Keep, rank 11 |
| 12 | Data science and statistics (pool) | 10.8 (data scientist, GCC median) [S8] / 15.2–16.8 (AmbitionBox, 1–8 yrs, 62.3k salaries, SR) [S40] / 31–35 at 6–8 yrs [S7]; Principal Data Scientist up to 92.8 at 15+ [S10] | US data scientists $120,230 (BLS) [S36]; EU: not found | WEF 2027: data analysts and scientists +25%; mathematicians, actuaries and statisticians +33% [S27] | **Medium–high.** Routine analysis automates; experiment design and causal reasoning less so | Medium–high. Academic ML; feeds ML and GenAI evaluation | 4/3/3/4 = **14** | **Pick**, rank 12 |
| 13 | Go for cloud-native back ends (pool) | AmbitionBox Golang Developer 9.6–10.6 (1–6 yrs, 1.1k salaries, SR) [S40]; 6figr average 39.1 vs Java 26.3 (all experience, SR) [S42] | not found in a primary source | 459 Go job listings on Glassdoor India [S41]; Go used by 16.5% of Stack Overflow 2026 respondents [S23] | **Medium.** Same coding exposure as other languages | Medium–high. Second back-end language; Kubernetes, Docker, Terraform and Prometheus are written in Go [S51] | 4/2/3/4 = **13** | **Pick**, rank 13 |
| 14 | Full-stack TypeScript: React, Next.js, Node.js | 4.2–4.6 (0–1 yr) / 9.1–10.1 (0–7 yrs, 54.8k salaries) / not found (AmbitionBox, SR) [S40]; React Developer 5.7–6.3 [S40] | US web developers $92,650 vs software developers $135,980 (BLS) [S36]; EU: not found | WEF 2027: full-stack engineers +32% [S27]; TypeScript 43.8% and React 41.5% of Stack Overflow 2026 respondents [S23] | **High.** WEF expects web-developer jobs to fall 22% and lists web developers among roles to automate end to end (secondary) [S27] | Medium. Portfolio and AI-product front ends | 3/5/2/3 = **13** | Keep, rank 14; re-scope |
| 15 | DevOps: CI/CD, Terraform, GitOps | 5.8–6.4 (1–3 yrs) / 8.8–9.7 (2–6 yrs, about 1.3 lakh salaries) / not found (AmbitionBox, SR) [S40]; Platform Engineering Manager 75.6 at 15+ [S10] | Stack Overflow 2026 global DevOps median $85,096 (n=307, SR) [S23]; US and EU: not found | Platform-engineering gap 32–36% in GCCs (Quess Q1 FY27, via summary) [S13]; Terraform used by 18.3% (Stack Overflow 2026) [S23] | **Medium–high.** WEF says DevOps engineers lead the move to high-autonomy AI deployment (secondary) [S27] | Medium. Needed to deploy his own services | 3/4/2/3 = **12** | Keep, rank 15; re-scope towards platform engineering |
| 16 | Microsoft Azure (AZ-204 / AZ-305) | not found (the cloud-engineer band in row 6 applies) | US: Azure Administrator Associate holders average $148,849 (Skillsoft, 2024 survey) [S35]; EU: not found | Azure 25.1% vs AWS 41.8% of Stack Overflow 2026 respondents [S23] | **Medium** | Low–medium. Repeats the AWS course | 3/4/3/2 = 12 | Drop; add an AWS-to-Azure mapping lesson to AWS |
| 17 | CS core for interviews (operating systems, networks) | n/a (no pay of its own) | n/a | not found (interview-guide evidence only) | **Low** | Medium. A DBMS crash course already exists (`.scratch-ref/dbms.html`); OS and networking fit inside System Design | 1/3/5/3 = 12 | Fold into System Design |
| 18 | Snowflake / Databricks platform specialist | not found | Employer pay, not skill pay: Databricks tops NL SWE pay (€188,486); Snowflake is second in DE (€198,476) [S16][S17] | Databricks appeared in four of five Levels.fyi SWE leaderboards in 2026 [S22] | **Medium** | Low. A vendor slice of Data Engineering | 3/3/3/2 = 11 | Fold into Data Engineering |
| 19 | Python back end (FastAPI) | Python Developer 6.8–7.6 (AmbitionBox, 0–4 yrs, SR) [S40] / not found / not found | not found | FastAPI 18.5% vs Spring Boot 12.8% of Stack Overflow 2026 respondents [S23] | **Medium–high** | Medium. Needed for AI work, and better taught inside GenAI and MLOps | 2/4/2/3 = 11 | Fold into GenAI and MLOps |
| 20 | SAP technical (ABAP Cloud, RAP, BTP, S/4HANA migration) | SAP ABAP developer average 6.65 (Indeed India, mixed experience) [S43]; Bengaluru average 6.2, 90th percentile 12.0 (Glassdoor) [S41] | not found | ECC mainstream maintenance ends at the end of 2027, optional extended maintenance to the end of 2030 (SAP) [S37] | **Medium.** Deadline-driven demand fades as migrations finish (judgement) | Low. Pulls towards services and consulting | 2/3/3/2 = 10 | Drop |
| 21 | Rust | 6figr average 33.2 (all experience, SR) [S42] | not found | 18.0% use Rust and 67% of Rust users want to keep using it (Stack Overflow 2026) [S23]; India job count: not found | **Low–medium** | Low. Small India market and a long ramp | 3/1/4/2 = 10 | Drop |
| 22 | Mobile (Android Kotlin or Flutter) | Android Developer 6.6–7.3 (AmbitionBox, 1–6 yrs, SR) [S40] | Stack Overflow 2026 global mobile-developer median $84,277 (SR) [S23] | Kotlin 10.8% and Dart 4.9% of Stack Overflow 2026 respondents [S23] | **Medium–high** | Low. A separate career track | 2/3/2/1 = 8 | Drop |
| 23 | Salesforce development | Pune average 5.0 (Glassdoor, n=1,380, as of Sep 2025) [S41] | not found | not found | **Medium–high** (judgement: low-code and agent features) | Low. Services and consulting | 2/2/2/1 = 7 | Drop |

### 2.1 Check of the December 2026 plan's India ranges

| Claim in the earlier plan | What the evidence shows | Verdict |
|---|---|---|
| Java/Spring back end ₹12–25 LPA at 1–3 years in product firms | Levels.fyi India SWE (all levels, product-heavy): 25th percentile ₹17.7 LPA, median ₹30.7 LPA [S20]. Amazon India SDE I averages ₹27.8 LPA TC [S21]. Market-wide AmbitionBox Java band at 1–3 years is ₹4.3–4.7 LPA (SR) [S40]. | Plausible for product firms, and conservative for top-tier ones. It is far above the market-wide band, so it only applies after a move to a product firm. |
| Senior back end ₹30–60 LPA | Amazon India SDE II averages ₹63.7 LPA [S21]; Levels.fyi India 75th percentile is ₹49.7 LPA [S20]; AmbitionBox Senior Java Developer ₹16.2–17.9 LPA (SR) [S40]. | Supported for product firms and GCCs, not for the market as a whole. |
| Cloud/platform ₹12–28 LPA mid-level | AmbitionBox Cloud Engineer ₹8.2–9.1 LPA (1–7 yrs, SR) [S40]; Glassdoor Cloud Architect average ₹20 LPA (mixed experience) [S41]. | The upper half is plausible for architects and product firms; the lower bound is above the market median. |
| DevOps/SRE ₹10–25 LPA mid-level | AmbitionBox DevOps ₹8.8–9.7 LPA (2–6 yrs) and SRE ₹14.5–16 LPA (1–10 yrs), both SR [S40]. | Plausible for SRE; optimistic for DevOps outside product firms. |
| Cybersecurity ₹8–25 LPA mid-level | TeamLease: cybersecurity engineer ₹9.0 LPA median at 0–2 years in GCCs [S8], with 20–22% mid-level premiums [S11]; AmbitionBox ₹9.3–10.3 LPA (1–8 yrs, SR) [S40]. | The lower bound is supported; the upper bound was not verified. |
| Data engineering ₹10–25 LPA mid-level | TeamLease: ₹9.1 LPA (0–2 yrs, tech firms) and ₹29.6 LPA (6–8 yrs) [S7]; ₹10.2 LPA entry median in GCCs [S9]; AmbitionBox ₹11.4–12.6 LPA (1–7 yrs, SR) [S40]. | Supported. |
| ML engineering/MLOps ₹15–40 LPA mid-level, with 30–60% AI premiums | TeamLease: GenAI, ML and data-science roles ₹31–35 LPA at 6–8 years [S7]; AmbitionBox ML Engineer ₹12.7–14 and MLOps ₹14–16 LPA (SR) [S40]. Premiums found: 30–40% (TeamLease [S8]; EY [S47]) and 17.7% in the US (Dice 2025 [S33]). | The pay range is supported for 3–8 years in GCCs and product firms. A 60% premium was not found; use 30–40%. |
| SAP technical ₹8–25 LPA; SAP ECC mainstream maintenance ends 2027 | SAP: mainstream maintenance for Business Suite 7 core applications runs to the end of 2027, with optional extended maintenance to the end of 2030 [S37]. Indeed India: SAP ABAP developer average ₹6.65 LPA [S43]; Glassdoor Bengaluru average ₹6.2 LPA, 90th percentile ₹12 LPA [S41]. | The date is confirmed. The pay range looks high for ABAP developers; senior S/4HANA and BTP architect pay was not found. |
| Solutions engineering ₹15–35 LPA | India: not found. Stack Overflow 2026 global median for solutions, implementation and forward-deployed engineers: $101,710 (n=144, SR) [S23]. Forward-deployed engineer is a top-paid title in the Netherlands (€140,156) and Germany (€118,006) [S16][S17]. | Not verified for India. |
| Fintech engineering ₹12–35 LPA | India: not found. WEF 2025 named fintech engineers among the three fastest-growing jobs to 2030 [S28]. | Not verified for India. |

---

## 3. The recommended 15

Ranked by the evidence score in section 2. The learning order in section 6 is different, because it follows prerequisites and Purvam's 2027 job switch.

1. **System Design (HLD and LLD).** The largest pay jump in Indian product companies is the SDE I to SDE II step (Amazon India ₹27.8 to ₹63.7 LPA), and design rounds are part of that loop. It also has the lowest AI exposure on the list.
2. **Generative AI and LLM Engineering.** The fastest demand growth in India (AI/ML hiring +29% in 2026) and the highest entry median among the GCC roles TeamLease reports (₹13.2 LPA). It moves his back-end and academic ML work into the "AI-core" tier that TeamLease shows pulling away from other roles.
3. **Java Back End: Spring Boot and Microservices.** His quickest route into a product company in 2027, because it uses the Java and SQL he already has. The Levels.fyi India median, which leans towards product companies, is about four times Glassdoor's all-employer average.
4. **Machine Learning and Deep Learning.** Turns his academic ML and computer-vision work into job-ready skill. ML roles start at ₹11.6 LPA in GCCs and reach ₹31–35 LPA by 6–8 years.
5. **Cybersecurity: AppSec, Cloud Security and DevSecOps.** The fastest-growing job in WEF 2027 (+44%) and one of the least exposed to AI. The AppSec and secure-Java parts sit directly on his back-end work.
6. **AWS Cloud Architecture.** Cloud shows the widest skills gap TeamLease measures (55–60%), and AWS is the most used cloud (41.8%). Every other course deploys to it.
7. **Data Engineering.** Fits his SQL and PL/SQL strength, has a steep pay curve (₹9.1 to ₹29.6 LPA from 0–2 to 6–8 years), and employers expect data-warehousing roles to grow 35%.
8. **MLOps and ML Platform Engineering.** Production AI is where Draup's analysis of 2.85 million job descriptions finds the biggest premiums. It combines the ML course with the platform courses.
9. **Docker and Kubernetes.** Requested by the user. Kubernetes runs in production at 82% of container users and serves GenAI inference at 66% of organisations hosting GenAI.
10. **Distributed Systems and Apache Kafka.** Back-end depth for SDE-2 interviews. Distributed-systems engineer is a top-five paid software title in Ireland and the Netherlands.
11. **Site Reliability Engineering and Observability.** One of the highest typical bands in India (₹14.5–16 LPA, SR) and the second-best-paid software title in the Netherlands.
12. **Data Science and Statistics** (pool pick). The highest typical AmbitionBox band among skill-linked roles. Statistics and experiment design are what his ML and GenAI evaluation work will need.
13. **Go for Cloud-Native Back Ends** (pool pick). A second back-end language that pays above Java on self-reported data, and the language Kubernetes, Docker, Terraform and Prometheus are written in.
14. **Full-Stack TypeScript: React, Next.js and Node.js.** Very large usage (TypeScript 43.8%, React 41.5%) and WEF expects full-stack engineer jobs to grow 32%. Web-developer work is the most exposed to automation, so it ranks low and should be scoped as end-to-end product engineering.
15. **DevOps: CI/CD, Terraform and GitOps.** Every cloud role needs it, but it has the weakest pay evidence (AmbitionBox ₹8.8–9.7 LPA at 2–6 years) and high automation exposure. Re-scope it towards platform engineering, policy and supply-chain security.

### 3.1 The two pool picks

**Data Science and Statistics.**

- Pay: the highest typical band in Masai School's AmbitionBox comparison, ₹15.2–16.8 LPA (1–8 years, 62.3k salaries, SR) [S40]. TeamLease places data scientists in the AI-core tier: ₹10.8 LPA entry median in GCCs [S8], ₹31–35 LPA at 6–8 years [S7], up to ₹92.8 LPA for principal data scientists at 15+ years [S10]. US median $120,230 [S36].
- Demand: WEF 2027 expects data analysts and scientists to grow 25%, and mathematicians, actuaries and statisticians 33% [S27].
- Fit: he has academic ML; statistics underpins ML evaluation, LLM evals and product A/B tests.
- Scope it so it does not repeat the ML course: probability and inference, experiment design (A/B tests, power, sequential testing, variance reduction), causal inference, forecasting, product metrics with SQL and pandas, and communicating uncertainty.

**Go for cloud-native back ends.**

- Pay: AmbitionBox shows Golang developers at ₹9.6–10.6 LPA (1–6 years) against ₹6.1–6.8 LPA for Java developers (1–4 years); the experience bands differ, so treat this as indicative [S40]. 6figr's self-reported averages are ₹39.1 LPA for Go and ₹26.3 LPA for Java [S42].
- Leverage: Kubernetes, Docker (Moby), Terraform and Prometheus are Go codebases [S51], so Go strengthens three other courses (Docker and Kubernetes, DevOps, SRE).
- Risk: India volume is small (459 Glassdoor listings) [S41]. Position Go as a second language for platform and high-scale back-end roles, not as a first job target.
- It beat Azure because it adds a new capability, where Azure would be a second dialect of the cloud course.

### 3.2 Why the other pool candidates lost

- **Azure (AZ-204/AZ-305):** 25.1% of developers use Azure against 41.8% for AWS [S23], and the concepts transfer from AWS. Add an AWS-to-Azure service-mapping lesson to the AWS course, and take AZ-204 or AZ-305 only if a target employer is Azure-first. I found no number on how common that is in Europe.
- **CS core (operating systems, networks):** no pay signal of its own, and a DBMS interview crash course already exists in the reference set. Fold OS and networking interview topics (processes and threads, scheduling, memory, TCP and UDP, HTTP, DNS, TLS) into System Design.
- **Python back end (FastAPI):** FastAPI use (18.5%) now exceeds Spring Boot (12.8%) among Stack Overflow respondents [S23], but Python-developer pay on AmbitionBox is low (₹6.8–7.6 LPA, SR) [S40]. Teach FastAPI inside GenAI and MLOps, where it serves models.
- **Snowflake/Databricks specialist:** the employers pay well (Databricks tops the Netherlands SWE list at €188,486) [S16], but the skill is a vendor slice of Data Engineering. Cover lakehouse table formats and Spark there.
- **SAP technical:** the 2027 deadline is real [S37], but ABAP pay is low (₹6.65 LPA average) [S43], and the work pulls towards services and consulting rather than product engineering.
- **Rust:** the most admired language (67% of users want to keep using it) [S23], but no India demand data was found. A long ramp for little evidence of India pay.
- **Mobile (Android Kotlin or Flutter):** AmbitionBox Android band ₹6.6–7.3 LPA (SR) [S40]; a separate career track.
- **Salesforce:** Glassdoor Pune average ₹5.0 LPA (n=1,380) [S41]; oriented to services and consulting.

### 3.3 Changes to the provisional list

- Reordered on evidence: System Design moves to first place as the pay lever, and Cybersecurity moves up to fifth. Full-Stack TypeScript and DevOps move to 14th and 15th.
- Suggested scope changes for the course prompts. These are recommendations, not findings.
  - DevOps: weight it towards platform engineering (internal developer platforms, policy as code, supply-chain security, cost). WEF expects DevOps tasks to move towards high-autonomy automation [S27].
  - Full-Stack TypeScript: frame it as end-to-end product engineering with AI features, testing and accessibility. WEF expects web-developer jobs to fall 22% while full-stack engineer jobs grow 32% [S27].
- Topics folded into other courses are listed in 3.2.

---

## 4. Evidence cards

### 4.1 System Design (HLD and LLD)

- Amazon India pay by level (Levels.fyi, 2026, SR): SDE I averages ₹27.8 LPA TC, SDE II ₹63.7 LPA (2.3 times SDE I) and SDE III ₹1.35 crore (2.1 times SDE II). https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-ii/locations/india (also the sde-i and sde-iii pages), pages dated 2026.
- Amazon's official SDE II interview-prep page tells candidates to expect at least one software-systems-design question, and lists practicality, accuracy, efficiency, reliability, optimisation and scalability as the objectives. https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii, undated, checked 23 Dec 2026.
- Indeed Hiring Lab: 71% of the increase in US software-development postings from May 2025 to May 2026 came from senior roles, and 37% from AI-titled roles. https://hiringlab.indeed.com/2026/07/08/ai-and-job-postings-from-destruction-to-creation/, 8 Jul 2026.
- Draup's analysis of about 2.85 million job descriptions (June 2025 to June 2026) found senior, staff and principal variants growing faster than generic titles in every role studied. Dice, https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last, 31 Aug 2026.
- foundit expects professionals with 7–10 years of experience to be the most sought-after group in 2027, at 21% of hiring demand. People Matters, https://www.peoplematters.in/article/recruiting-and-onboarding/is-ai-the-only-skill-indian-employers-want-in-2027-the-hiring-data-suggests-otherwise-53656, 1 Dec 2026.

### 4.2 Generative AI and LLM Engineering

- TeamLease Digital Skills & Salary Primer FY2026-27: GenAI developers earn a ₹11.2 LPA median at 0–2 years and ₹34.5 LPA at 6–8 years; the GenAI talent gap is about 53%; about 16% of IT professionals hold AI skills. Economic Times/PTI, https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms, 29 Sep 2026.
- TeamLease Digital GCC report: at 0–2 years, GenAI engineers have the highest median fixed pay of the GCC roles reported, ₹13.2 LPA. Pay for LLM, RAG and prompt-engineering skills is projected to grow 20.5% in FY27–28, and 20.8% at senior level for LLM architecture, RAG at scale and agentic AI. Economic Times, https://economictimes.indiatimes.com/comment/135209253.cms, 26 Oct 2026.
- Naukri: AI/ML hiring grew 29% year on year in 2026 and 81% since 2024. NDTV Profit, https://www.ndtvprofit.com/business/ai-jobs-up-81-in-two-years-but-it-hiring-flat-what-indias-2026-job-market-really-looked-like-12472777, 16 Dec 2026. In October–November 2026, AI/ML grew 20% while IT-software services fell 5%. BusinessWorld, https://www.businessworld.in/article/ai-hiring-rises-as-traditional-it-recruitment-declines-638015, 22 Dec 2026; Naukri JobSpeak PDF, https://www.infoedge.in/pdfs/News_Events_pdfs/Naukri-Jobspeak-November-2026.pdf, 1 Dec 2026.
- LinkedIn: AI Engineer was a top-10 fastest-growing occupation in seven economies, including India and Germany, in July–September 2026. Entry-level AI-engineer hiring grew 55% year on year in India. https://news.linkedin.com/2026/linkedin-data-shows-where-opportunity-is-emerging-as-work-changes, 27 Oct 2026.
- Levels.fyi India: Applied AI Engineer is the top-paid software title, with a ₹73.6 LPA median against ₹30.7 LPA for all software engineers (SR). https://www.levels.fyi/t/software-engineer/locations/india, updated 23 Dec 2026.

### 4.3 Java Back End: Spring Boot and Microservices

- Levels.fyi India software engineers: median ₹30.7 LPA TC; 25th percentile ₹17.7 LPA, 75th ₹49.7 LPA, 90th ₹70.3 LPA; 20,036 salaries (SR, product-heavy). https://www.levels.fyi/t/software-engineer/locations/india, updated 23 Dec 2026.
- AmbitionBox, via Masai School: Java developers ₹4.3–4.7 LPA at 1–3 years and ₹6.1–6.8 LPA at 1–4 years (62.6k salaries); Senior Java Developer ₹16.2–17.9 LPA (SR, all employers including IT services). https://www.masaischool.com/resources/java-developer-salary-in-india, read 1 Dec 2026.
- Glassdoor India: software engineers average ₹7.5 LPA plus ₹74,500 additional pay (3,03,253 salaries). https://www.glassdoor.co.in/Salaries/software-engineer-salary-SRCH_KO0,17.htm, as of 10 Apr 2026.
- Stack Overflow 2026: 27.6% of respondents used Java and 12.8% used Spring Boot extensively in the past year. https://survey.stackoverflow.co/2026/technology/data/languages and https://survey.stackoverflow.co/2026/technology/data/web-framework, results published 6 Oct 2026.
- LinkedIn India job search shows 9,000+ "Java application developer" openings (keyword count, not de-duplicated). https://in.linkedin.com/jobs/java-application-developer-jobs, Dec 2026.

### 4.4 Machine Learning and Deep Learning

- TeamLease Digital: ML engineers in GCCs earn a ₹11.6 LPA median entry fixed salary (0–2 years), behind GenAI engineers (₹13.2 LPA) and ahead of data scientists (₹10.8 LPA). NDTV Profit, https://www.ndtvprofit.com/education/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-12460713, 14 Dec 2026.
- TeamLease Digital: GenAI, ML and data-science roles reach ₹31–35 LPA by 6–8 years, nearly twice AI-support roles. Economic Times/PTI, https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms, 29 Sep 2026.
- TeamLease Digital: pay for ML skills (PyTorch, TensorFlow, model deployment) is projected to grow 18.7% in FY27–28. Economic Times, https://economictimes.indiatimes.com/comment/135209253.cms, 26 Oct 2026.
- AmbitionBox, via Masai School: ML Engineer ₹12.7–14 LPA (1–6 years, 10k salaries, SR). https://www.masaischool.com/resources/highest-paying-skills-2027, read 30 Nov 2026.
- WEF Future of Jobs Report 2027: employers expect AI and ML specialist jobs to grow 38% by 2032, the third-fastest of any role. https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook, 3 Dec 2026.

### 4.5 Cybersecurity: AppSec, Cloud Security and DevSecOps

- WEF Future of Jobs Report 2027: security management specialists are the fastest-growing role (+44% by 2032), and information security analysts grow 34%. https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook, 3 Dec 2026.
- TeamLease Digital Primer FY2026-27: mid-level cybersecurity engineers are expected to command 20–22% wage premiums, and senior roles 15–18%. MSN/PTI, https://www.msn.com/en-in/news/other/demand-salaries-for-cybersecurity-talent-surge-as-ai-cloud-investments-rise/ar-AA2daDjk, 2026 (exact date not shown). The cybersecurity talent gap is 25–30% (Economic Times, 29 Sep 2026, URL in 4.2).
- TeamLease Digital GCC report: cybersecurity engineers start at a ₹9.0 LPA median fixed salary in GCCs. Economic Times, https://economictimes.indiatimes.com/comment/135209253.cms, 26 Oct 2026.
- ISC2, India respondents to the 2025 workforce study (524 people): 97% report at least one skills need and 74% call their needs critical or significant. The top needs are AI (52%), cloud security (43%) and application security (38%). https://www.isc2.org/Insights/2026/09/research-india-cybersecurity-workforce-reaches-a-turning-point-skills-ai, 24 Sep 2026.
- Pay abroad: cloud security engineer is the top-paid software title in Ireland (€166,775 median, Levels.fyi, https://www.levels.fyi/t/software-engineer/locations/ireland, 22 Dec 2026). US information security analysts earn a $129,180 median (BLS, https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm, May 2025 wages).

### 4.6 AWS Cloud Architecture

- TeamLease Digital Primer FY2026-27: cloud has the widest supply gap of the four skill families it tracks, 55–60%. Economic Times/PTI, https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms, 29 Sep 2026. Quess puts the cloud and infrastructure gap in GCCs at 28–32%; it uses a different method, via a summary at https://ecorpit.hashnode.dev/indias-gccs-report-a-40-ai-talent-gap-why-reskilling-beat-hiring-in-2026, 16 Jul 2026.
- Stack Overflow 2026: AWS is used by 41.8% of respondents, Azure by 25.1% and Google Cloud by 24.5%. https://survey.stackoverflow.co/2026/technology/data/cloud-plat, 6 Oct 2026.
- Stack Overflow 2026: cloud infrastructure engineer has the highest global median of any individual-contributor role, $110,000 (n=129, SR). https://survey.stackoverflow.co/2026/work/data/compensation, 6 Oct 2026.
- Glassdoor India: cloud architects average ₹20 LPA plus ₹1.56 lakh additional pay (573 salaries, SR). https://www.glassdoor.com/Salaries/india-cloud-architect-salary-SRCH_IL.0,5_IN115_KO6,21.htm, as of 12 Sep 2026.
- Skillsoft's US list "for 2025" (2024 survey): AWS Certified Security – Specialty holders average $203,597 (first place) and AWS Solutions Architect – Associate holders $155,597 (SR). https://www.skillsoft.com/blog/top-paying-it-certifications, page updated 5 Nov 2026.

### 4.7 Data Engineering

- TeamLease Digital Primer FY2026-27: data engineers earn a ₹9.1 LPA median at 0–2 years and ₹29.6 LPA at 6–8 years in tech firms, with 12% growth projected for FY27–28. Economic Times/PTI, https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms, 29 Sep 2026.
- TeamLease Digital: the entry median in GCCs is ₹10.2 LPA. NDTV Profit, https://www.ndtvprofit.com/education/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-12460713, 14 Dec 2026.
- AmbitionBox, via Masai School: Data Engineer ₹11.4–12.6 LPA (1–7 years, 1.2 lakh salaries, SR). https://www.masaischool.com/resources/highest-paying-skills-2027, read 30 Nov 2026.
- WEF Future of Jobs Report 2027: data warehousing specialists +35% and big data specialists +31% by 2032. https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook, 3 Dec 2026.
- Draup: data quality appears in about 107,000 data-engineering job descriptions and data governance in about 67,000; data engineering and governance are among the biggest premiums. Dice, https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last, 31 Aug 2026.

### 4.8 MLOps and ML Platform Engineering

- Draup, about 2.85 million job descriptions: the biggest premiums go to putting AI into production and keeping it there (MLOps, deployment and monitoring, evaluation, security, reliability). AI software-engineer titles grew 57% year on year. Dice, https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last, 31 Aug 2026.
- TeamLease Digital GCC report: senior skills in AI architecture, MLOps, GenAI strategy and model governance are projected to grow 19.6% in pay in FY27–28. Economic Times, https://economictimes.indiatimes.com/comment/135209253.cms, 26 Oct 2026. TeamLease also lists LLMOps among the scarce skills to hire for (Moneycontrol, https://www.moneycontrol.com/artificial-intelligence/only-one-in-six-indian-it-professionals-has-ai-skills-despite-20-lakh-being-upskilled-article-14041763.html, 2026).
- TeamLease Digital: ML platform architects can earn ₹94.8 LPA at 15+ years. MSN/PTI, https://www.msn.com/en-in/news/other/india-faces-53-60-talent-gap-in-genai-and-cloud-teamlease-digital/ar-AA2dcA8J, 2026 (exact date not shown).
- AmbitionBox, via Masai School: MLOps Engineer ₹14–16 LPA (1–8 years; only 236 salaries, SR). https://www.masaischool.com/resources/highest-paying-skills-2027, read 27 Nov 2026.
- Levels.fyi Germany: Machine Learning Ops Engineer is a top-five software title at a €109,691 median. https://www.levels.fyi/t/software-engineer/locations/germany, updated 22 Dec 2026.

### 4.9 Docker and Kubernetes

- CNCF 2025 Annual Cloud Native Survey: 82% of container users run Kubernetes in production, and 98% of organisations have adopted cloud-native techniques. https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/, 20 Jan 2026.
- CNCF: 66% of organisations hosting generative AI use Kubernetes for some or all inference workloads. https://www.cncf.io/blog/2026/07/23/the-future-of-ai-is-community-driven-and-open/, 23 Jul 2026.
- Stack Overflow 2026: Docker is used by 59.1% of respondents, Kubernetes by 26.0% and Helm by 12.4%. https://survey.stackoverflow.co/2026/technology/data/cloud-plat, 6 Oct 2026.
- Levels.fyi Germany: infrastructure engineer is the top-paid software title, at a €145,439 median. https://www.levels.fyi/t/software-engineer/locations/germany, updated 22 Dec 2026.

### 4.10 Distributed Systems and Apache Kafka

- Levels.fyi Ireland: distributed-systems engineer is the fourth-highest-paid software title (€133,474 median). https://www.levels.fyi/t/software-engineer/locations/ireland, updated 22 Dec 2026.
- Levels.fyi Netherlands: distributed-systems engineer is fourth (€130,086 median). https://www.levels.fyi/t/software-engineer/locations/netherlands, updated 22 Dec 2026.
- Apache Kafka: more than 80% of Fortune 100 companies use Kafka, including all ten of the largest insurers and seven of the ten largest banks. https://kafka.apache.org/, checked 23 Dec 2026.
- India-specific demand count for Kafka: not found. The case for this course rests on SDE-2 interview depth and on pay abroad.

### 4.11 Site Reliability Engineering and Observability

- AmbitionBox, via Masai School: Site Reliability Engineer ₹14.5–16 LPA (1–10 years, 9.5k salaries, SR), third-highest in the compilation. https://www.masaischool.com/resources/highest-paying-skills-2027, read 30 Nov 2026.
- Levels.fyi Netherlands: site reliability engineer is the second-highest-paid software title (€154,909 median). https://www.levels.fyi/t/software-engineer/locations/netherlands, updated 22 Dec 2026.
- Levels.fyi Ireland: site reliability engineer is fifth (€128,920 median). https://www.levels.fyi/t/software-engineer/locations/ireland, updated 22 Dec 2026.
- Draup names reliability engineering among the competencies drawing the biggest AI-era premiums, and sees platform and reliability engineers moving into running AI workloads. Dice, https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last, 31 Aug 2026.

### 4.12 Data Science and Statistics (pool pick)

- AmbitionBox, via Masai School: Data Scientist ₹15.2–16.8 LPA (1–8 years, 62.3k salaries, SR), the highest band in the compilation. https://www.masaischool.com/resources/highest-paying-skills-2027, read 30 Nov 2026.
- TeamLease Digital GCC report: data scientists start at a ₹10.8 LPA median fixed salary in GCCs (AI-core tier). Economic Times, https://economictimes.indiatimes.com/comment/135209253.cms, 26 Oct 2026. Principal data scientists earn up to ₹92.8 LPA at 15+ years (MSN/PTI, https://www.msn.com/en-in/news/other/indias-gccs-offer-ai-professionals-salaries-of-up-to-rs-108-crore-report/ar-AA2g5n8e, 2026).
- US BLS: data scientists earn a $120,230 median. https://www.bls.gov/ooh/math/data-scientists.htm, May 2025 wages.
- WEF Future of Jobs Report 2027: data analysts and scientists +25%; mathematicians, actuaries and statisticians +33%. https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook, 3 Dec 2026.

### 4.13 Go for Cloud-Native Back Ends (pool pick)

- AmbitionBox, via Masai School: Golang Developer ₹9.6–10.6 LPA (1–6 years, 1.1k salaries) against Java Developer ₹6.1–6.8 LPA (1–4 years), both SR. https://www.masaischool.com/resources/highest-paying-skills-2027, read 29–30 Nov 2026.
- 6figr data, via upGrad: self-reported average pay of ₹39.1 LPA for Go, ₹26.9 LPA for Python and ₹26.3 LPA for Java. https://www.upgrad.com/blog/highest-paying-programming-languages-in-india/, data updated 21 Nov 2026.
- Glassdoor shows 459 Go job listings in India, a much smaller market than Java. https://www.glassdoor.com/Job/india-golang-jobs-SRCH_IL.0,5_IN115_KO6,12.htm, Dec 2026.
- Stack Overflow 2026: 16.5% of respondents used Go. https://survey.stackoverflow.co/2026/technology/data/languages, 6 Oct 2026.
- GitHub lists Go as the primary language of kubernetes/kubernetes, moby/moby (Docker Engine), hashicorp/terraform and prometheus/prometheus. https://github.com/kubernetes/kubernetes, checked 23 Dec 2026.

### 4.14 Full-Stack TypeScript: React, Next.js and Node.js

- WEF Future of Jobs Report 2027: full-stack engineer jobs are expected to grow 32% by 2032. https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook, 3 Dec 2026. Web-developer jobs are expected to fall 22% (fourth-fastest decline), and employers list web developers among roles to automate end to end. These decline figures come from a secondary summary, https://vanja.io/future-of-jobs-2027/, 14 Dec 2026.
- AmbitionBox, via Masai School: full-stack developers ₹4.2–4.6 LPA at 0–1 year and ₹9.1–10.1 LPA at 0–7 years (54.8k salaries); React Developer ₹5.7–6.3 LPA (SR). https://www.masaischool.com/resources/full-stack-developer-salary-in-india, read 1 Dec 2026.
- US BLS: web developers earn a $92,650 median, against $135,980 for software developers. https://www.bls.gov/ooh/computer-and-information-technology/web-developers.htm, May 2025 wages.
- Stack Overflow 2026: Node.js 46.4%, TypeScript 43.8%, React 41.5% and Next.js 20.6% of respondents. The global full-stack median is $79,610, against $85,296 for back-end developers (SR). https://survey.stackoverflow.co/2026/technology/data/web-framework and https://survey.stackoverflow.co/2026/work/data/compensation, 6 Oct 2026.

### 4.15 DevOps: CI/CD, Terraform and GitOps

- AmbitionBox, via Masai School: DevOps engineers ₹5.8–6.4 LPA at 1–3 years and ₹8.8–9.7 LPA at 2–6 years (about 1.3 lakh salaries, SR). https://www.masaischool.com/resources/devops-engineer-salary-in-india, read 1 Dec 2026.
- TeamLease Digital: platform engineering managers earn ₹75.6 LPA at 15+ years. MSN/PTI, https://www.msn.com/en-in/news/other/india-faces-53-60-talent-gap-in-genai-and-cloud-teamlease-digital/ar-AA2dcA8J, 2026 (exact date not shown).
- Quess Q1 FY27: platform engineering has a 32–36% supply-demand gap in GCCs, second only to AI and data. Secondary summary, https://ecorpit.hashnode.dev/indias-gccs-report-a-40-ai-talent-gap-why-reskilling-beat-hiring-in-2026, 16 Jul 2026.
- WEF Future of Jobs Report 2027: among computer roles, software testers and DevOps engineers are expected to go furthest towards autonomous AI deployment. Secondary summary, https://vanja.io/future-of-jobs-2027/, 14 Dec 2026.
- Stack Overflow 2026: Terraform 18.3%, Helm 12.4% and Ansible 12.0% of respondents; global DevOps median $85,096 (n=307, SR). https://survey.stackoverflow.co/2026/technology/data/cloud-plat, 6 Oct 2026.

---

## 5. "Why it pays" header lines

Each line is at most 30 words. Self-reported figures are labelled.

| Course | Why it pays | Sources |
|---|---|---|
| System Design (HLD and LLD) | Amazon expects a system-design question in SDE II interviews, and Amazon India SDE II pay averages ₹63.7 LPA versus ₹27.8 LPA at SDE I (Levels.fyi, 2026). | [Amazon SDE II prep](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii); [Levels.fyi SDE II India](https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-ii/locations/india) |
| Generative AI and LLM Engineering | GenAI developers earn a ₹11.2 LPA median at 0–2 years and ₹34.5 LPA at 6–8 years (TeamLease Digital, Sep 2026); India's AI/ML hiring grew 29% in 2026 (Naukri). | [ET on TeamLease Primer](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms); [NDTV Profit on Naukri](https://www.ndtvprofit.com/business/ai-jobs-up-81-in-two-years-but-it-hiring-flat-what-indias-2026-job-market-really-looked-like-12472777) |
| Java Back End: Spring Boot and Microservices | Product-company back-end pay sits far above the market: Levels.fyi's India software-engineer median is ₹30.7 LPA, versus Glassdoor's ₹7.5 LPA all-employer average (2026). | [Levels.fyi India](https://www.levels.fyi/t/software-engineer/locations/india); [Glassdoor India](https://www.glassdoor.co.in/Salaries/software-engineer-salary-SRCH_KO0,17.htm) |
| Machine Learning and Deep Learning | ML engineers start at a ₹11.6 LPA median in India's GCCs, and GenAI, ML and data-science roles reach ₹31–35 LPA by 6–8 years (TeamLease Digital, 2026). | [NDTV Profit on TeamLease](https://www.ndtvprofit.com/education/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-12460713); [ET on TeamLease Primer](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms) |
| Cybersecurity: AppSec, Cloud Security and DevSecOps | WEF's 2027 survey ranks security management specialists as the fastest-growing job (+44% by 2032), and TeamLease expects 20–22% pay premiums for mid-level cybersecurity engineers in India. | [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook); [TeamLease via MSN](https://www.msn.com/en-in/news/other/demand-salaries-for-cybersecurity-talent-surge-as-ai-cloud-investments-rise/ar-AA2daDjk) |
| AWS Cloud Architecture | Cloud shows the widest supply gap of the four skill families TeamLease tracks (55–60%, FY27), and Indian cloud architects average ₹20 LPA (Glassdoor, Sep 2026). | [ET on TeamLease Primer](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms); [Glassdoor cloud architect](https://www.glassdoor.com/Salaries/india-cloud-architect-salary-SRCH_IL.0,5_IN115_KO6,21.htm) |
| Data Engineering | Data engineers earn a ₹9.1 LPA median at 0–2 years and ₹29.6 LPA at 6–8 years (TeamLease, Sep 2026); employers in WEF's survey expect data-warehousing roles to grow 35%. | [ET on TeamLease Primer](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms); [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook) |
| MLOps and ML Platform Engineering | Draup's analysis of 2.85 million job descriptions puts MLOps, deployment and monitoring among the biggest AI pay premiums; German MLOps engineers earn a €109,691 median (Levels.fyi, Dec 2026). | [Dice on Draup](https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last); [Levels.fyi Germany](https://www.levels.fyi/t/software-engineer/locations/germany) |
| Docker and Kubernetes | 82% of container users run Kubernetes in production (CNCF, Jan 2026), and infrastructure engineer is Germany's top-paid software title at a €145,439 median (Levels.fyi, Dec 2026). | [CNCF survey](https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/); [Levels.fyi Germany](https://www.levels.fyi/t/software-engineer/locations/germany) |
| Distributed Systems and Apache Kafka | Distributed-systems engineers are among the five best-paid software titles in Ireland (€133,474) and the Netherlands (€130,086) on Levels.fyi; over 80% of Fortune 100 companies use Kafka. | [Levels.fyi Ireland](https://www.levels.fyi/t/software-engineer/locations/ireland); [Apache Kafka](https://kafka.apache.org/) |
| Site Reliability Engineering and Observability | Site reliability engineers report one of India's highest typical bands, ₹14.5–16 LPA (AmbitionBox, self-reported, Nov 2026), and are the second-best-paid software title in the Netherlands (€154,909). | [Masai compilation of AmbitionBox](https://www.masaischool.com/resources/highest-paying-skills-2027); [Levels.fyi Netherlands](https://www.levels.fyi/t/software-engineer/locations/netherlands) |
| Data Science and Statistics | Data scientists post the highest typical band in an AmbitionBox comparison of skill-linked roles, ₹15.2–16.8 LPA (1–8 years, self-reported); US data scientists earn a $120,230 median (BLS). | [Masai compilation of AmbitionBox](https://www.masaischool.com/resources/highest-paying-skills-2027); [BLS data scientists](https://www.bls.gov/ooh/math/data-scientists.htm) |
| Go for Cloud-Native Back Ends | Self-reported Indian pay for Go averages ₹39.1 LPA versus ₹26.3 LPA for Java (6figr, Nov 2026), and Kubernetes, Docker and Terraform are written in Go. | [upGrad on 6figr data](https://www.upgrad.com/blog/highest-paying-programming-languages-in-india/); [Kubernetes on GitHub](https://github.com/kubernetes/kubernetes) |
| Full-Stack TypeScript: React, Next.js and Node.js | WEF's 2027 employer survey expects full-stack engineer jobs to grow 32% while web-developer jobs shrink 22%; AmbitionBox shows full-stack developers at ₹9.1–10.1 LPA (0–7 years, self-reported). | [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook); [Masai on AmbitionBox full-stack pay](https://www.masaischool.com/resources/full-stack-developer-salary-in-india) |
| DevOps: CI/CD, Terraform and GitOps | DevOps engineers report ₹8.8–9.7 LPA at 2–6 years (AmbitionBox, self-reported), and platform engineering managers reach ₹75.6 LPA at 15+ years (TeamLease Digital, 2026). | [Masai on AmbitionBox DevOps pay](https://www.masaischool.com/resources/devops-engineer-salary-in-india); [TeamLease via MSN](https://www.msn.com/en-in/news/other/india-faces-53-60-talent-gap-in-genai-and-cloud-teamlease-digital/ar-AA2dcA8J) |

Notes: the web-developer decline (−22%) in the Full-Stack line comes from secondary coverage of WEF 2027; the +32% full-stack figure was confirmed on weforum.org. The AmbitionBox figures were read through Masai School's dated compilation.

---

## 6. Suggested learning order

Assumption: Purvam works through the DSA flagship every day and one skill course at a time, at the pack's standard pace of 9 sessions a week. Course lengths are set in each prompt, so the tracks below are a sequence, not a calendar.

### Track A. Get hired as a product-company back-end engineer (start now, aim at the 2027 switch)

1. Java Back End: Spring Boot and Microservices
2. System Design (HLD and LLD)
3. AWS Cloud Architecture
4. Docker and Kubernetes

Why this order: Java and Spring Boot build on what he already knows, and they produce the portfolio service the later courses extend. System Design comes second because it is tested from SDE II upwards [S39], and its LLD and machine-coding half also matters for SDE I loops. AWS and Docker/Kubernetes let him deploy that service, and they match the Java + Spring Boot + microservices + cloud combination that Naukri's own career guidance highlights [S4]. Start applying once the first two courses are done; AWS and Kubernetes can run alongside applications. In the 6–8 weeks before interviews, replace two of the nine weekly skill sessions with mock interviews (coding and LLD).

### Track B. Add the AI premium

5. Generative AI and LLM Engineering
6. Machine Learning and Deep Learning
7. MLOps and ML Platform Engineering
8. Data Science and Statistics

Why this order: GenAI pays first because it builds on his back end (RAG and agents inside services he can already ship), and it has the strongest demand signal [S3][S5]. ML formalises his academic base. MLOps needs both ML and Kubernetes. Data Science and Statistics then deepens evaluation and experiment design. Swap rule: if his 2027 search targets AI-engineer roles rather than back-end SDE roles, move GenAI to second place in Track A, after Java.

### Track C. Senior back-end and data depth (SDE-2 and Europe)

9. Distributed Systems and Apache Kafka
10. Data Engineering
11. Go for Cloud-Native Back Ends

Why this order: distributed systems is the depth that SDE-2 and senior interviews probe, and it pays well in Ireland and the Netherlands [S16][S18]. Data Engineering reuses his SQL strength and the Kafka streaming knowledge. Go comes last here because it is a second language, and it pays off most once he works on platform-heavy systems. Swap rule: if back-end SDE interviews stall in 2027, move Data Engineering into Track A; his SQL and PL/SQL make it the quickest alternative entry into GCCs [S7][S9].

### Track D. Production ownership

12. DevOps: CI/CD, Terraform and GitOps
13. Site Reliability Engineering and Observability
14. Cybersecurity: AppSec, Cloud Security and DevSecOps
15. Full-Stack TypeScript: React, Next.js and Node.js

Why this order: SLOs and incident tooling sit on top of pipelines and infrastructure as code, so DevOps comes before SRE. Cybersecurity follows both, so its DevSecOps and cloud-security labs can reuse his pipelines and clusters. Its evidence rank is high (fifth), so if he wants it sooner, it can move straight after Track A. Full-Stack comes last because it is the most automatable and the least tied to his target roles.

---

## Appendix A. DSA flagship: evidence and design input

Purvam asked for one main DSA prompt drafted with particular care, because DSA is his main focus and has to be learned with real understanding. This appendix gives evidence and a design outline for that prompt, [`prompts/00-dsa-mastery-in-java.md`](../prompts/00-dsa-mastery-in-java.md), and for [`dsa-research.md`](dsa-research.md). The existing asset it builds on is "DSA in 90 Days · Java and interview guide" on the `dsa-90-day-guide` branch of this repository.

### A.1 Why DSA is the daily core for this goal

- Product-company screening still runs through coding rounds. Amazon's SDE interview process starts with an online assessment before the interview loop, and its prep page asks candidates to keep refining a working solution's runtime complexity [S39].
- Getting past that gate is worth a lot. Levels.fyi's India software-engineer median is ₹30.7 LPA [S20], against Glassdoor's ₹7.5 LPA all-employer average [S41].
- The entry rung is narrowing, which raises the bar for screening rounds (my inference). IT freshers' share of hiring fell to 24% from 32% (foundit, July 2026) [S49], and young workers in AI-exposed jobs are 19% below trend in the US [S25].
- Employers value fundamentals and judgement over tool familiarity, even as AI coding tools appear in more than 60,000 job descriptions (Draup) [S34]. Interviews that test reasoning, not typing speed, favour deep understanding (my inference).

### A.2 Learning-science principles to build in

- Dunlosky et al. (2013) rated practice testing (retrieval) and distributed (spaced) practice as the two high-utility techniques. They rated interleaved practice, elaborative interrogation and self-explanation as moderate [S48].
- Translate this into the course: daily retrieval of earlier patterns, a spaced review queue (for example 1, 3, 7 and 21 days), mixed sets of problems after every block, and "why does this work?" prompts that the learner must answer in writing before seeing the solution.

### A.3 What "learning with understanding" should mean, per pattern or topic

1. Recognition cues: the signals in a problem statement that point to the pattern.
2. The invariant, plus a short argument for why the algorithm is correct.
3. Time and space complexity worked out step by step, including amortised cost where it applies.
4. A Java reference implementation that names the exact Collections API used and its costs.
5. A hand-trace on a small input (a good place for an interactive widget).
6. A three-step problem ladder (warm-up, core, stretch) that links to practice sites rather than copying problem statements.
7. A common-bug list: off-by-one errors, `int` overflow, comparing `Integer` objects with `==`, mutating keys that are already in a hash map, recursion depth.
8. A script for explaining the solution aloud, the way an interviewer expects.
9. A spaced-review card for the review queue.

### A.4 Proposed scope and sequence (input for the flagship prompt)

- **Phase 0, Java for DSA:** `ArrayList`, `ArrayDeque` (not `Stack`), `PriorityQueue` with comparators, `HashMap` and `TreeMap` (`floorKey`, `ceilingKey`), `StringBuilder`, records for pairs, boxing costs, `int` and `long` overflow, fast input and output. Also Big-O, recursion and the call stack.
- **Phase 1:** arrays and strings, hashing, two pointers, sliding window, prefix sums and difference arrays, sorting with custom comparators, binary search on an index and on the answer.
- **Phase 2:** linked lists, stacks and queues, monotonic stack and queue, heaps and top-k, intervals, matrix traversal.
- **Phase 3:** trees (traversals, recursion patterns, BST operations, lowest common ancestor), tries, union-find. Segment tree and Fenwick tree as stretch topics.
- **Phase 4:** graphs: BFS and DFS, grids, topological sort, shortest paths (BFS, 0-1 BFS, Dijkstra, Bellman-Ford), minimum spanning trees, cycle detection. Strongly connected components as a stretch topic.
- **Phase 5:** backtracking, greedy algorithms with exchange arguments, and dynamic programming taught as a state-design method: 1D, grid, knapsack family, LIS, string DP (LCS, edit distance), interval DP and tree DP, with bitmask DP as a stretch topic.
- **Phase 6:** string algorithms (KMP, Z-function, rolling hash), bit manipulation and modular arithmetic, then interview mode: timed mixed sets, mock interviews, online-assessment-style sets and a communication rubric.
- **Boundaries:** LLD and machine coding belong to the System Design course, and DBMS to the existing DBMS crash course. Point to them by name.

### A.5 A daily routine that fits beside one skill course

- 45–60 minutes a day: about 10 minutes of spaced review, 30–35 minutes on one new problem with a timer and a hint ladder, and 10 minutes writing up the pattern, invariant, complexity and any bug in an error log.
- Weekly: one interleaved set of four or five problems from earlier phases. From the course midpoint, one mock interview a week.
- Monthly: a timed checkpoint set and a review of the error log.

### A.6 Verify at build time

The current Java LTS version and any language features used in code samples; that linked practice problems still exist; any company online-assessment formats the course describes.

---

## Appendix B. Source register

| ID | Source | Date | URL |
|---|---|---|---|
| S1 | Naukri JobSpeak, November 2026 (Info Edge PDF) | 1 Dec 2026 | https://www.infoedge.in/pdfs/News_Events_pdfs/Naukri-Jobspeak-November-2026.pdf |
| S2 | BusinessWorld, "AI Hiring Rises As Traditional IT Recruitment Declines" (Naukri Oct–Nov 2026) | 22 Dec 2026 | https://www.businessworld.in/article/ai-hiring-rises-as-traditional-it-recruitment-declines-638015 |
| S3 | NDTV Profit, Naukri 2026 round-up (AI/ML +29% in 2026, +81% since 2024); also EdexLive, 18 Dec 2026 | 16 Dec 2026 | https://www.ndtvprofit.com/business/ai-jobs-up-81-in-two-years-but-it-hiring-flat-what-indias-2026-job-market-really-looked-like-12472777 ; https://www.edexlive.com/news/ai-hiring-in-india-rises-29-in-2026-despite-flat-it-sector-recruitment-report |
| S4 | Naukri blog, JobSpeak October 2026 (index 2,836 vs 2,480; +14%); Naukri Minis on the Java + Spring Boot + microservices + cloud combination (undated) | 5 Nov 2026 | https://www.naukri.com/blog/naukri-jobspeak-white-collar-hiring-grows-14-in-october-manufacturing-roles-lead/ ; https://www.naukri.com/minis?articleIds=29433c9d-ddb0-4f49-9d5f-411a0af81f17 |
| S5 | LinkedIn News, "LinkedIn data shows where opportunity is emerging as work changes" | 27 Oct 2026 | https://news.linkedin.com/2026/linkedin-data-shows-where-opportunity-is-emerging-as-work-changes |
| S6 | LinkedIn Jobs on the Rise 2026 India (released 8 Jan 2026), via Times of India and HRKatha | 9 and 14 Jan 2026 | https://timesofindia.indiatimes.com/education/careers/news/fastest-growing-jobs-in-india-for-2026-opportunities-students-and-young-professionals-can-aim-for/articleshow/126430909.cms ; https://www.hrkatha.com/features/research/top-10-fast-growing-jobs-in-india-the-paradox-of-preparation/ |
| S7 | TeamLease Digital, Digital Skills & Salary Primer FY2026-27, via Economic Times/PTI; also Moneycontrol coverage | 29 Sep 2026 | https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms ; https://www.moneycontrol.com/artificial-intelligence/only-one-in-six-indian-it-professionals-has-ai-skills-despite-20-lakh-being-upskilled-article-14041763.html |
| S8 | TeamLease Digital GCC report, via Economic Times | 26 Oct 2026 | https://economictimes.indiatimes.com/comment/135209253.cms |
| S9 | TeamLease Digital entry pay by role, via NDTV Profit (MSN syndication seen) | 14 Dec 2026 | https://www.ndtvprofit.com/education/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-12460713 ; https://www.msn.com/en-in/news/other/it-jobs-that-pay-over-rs-1-crore-annual-salary-check-which-skills-and-cities-offer-best-salaries-in-india/ar-AA2juUEE |
| S10 | TeamLease Digital senior pay, via MSN/PTI (AI Architect ₹108.6 LPA, Principal DS ₹92.8 LPA; ML Platform Architect ₹94.8 LPA, Platform Engineering Manager ₹75.6 LPA) | 2026, exact date not shown | https://www.msn.com/en-in/news/other/indias-gccs-offer-ai-professionals-salaries-of-up-to-rs-108-crore-report/ar-AA2g5n8e ; https://www.msn.com/en-in/news/other/india-faces-53-60-talent-gap-in-genai-and-cloud-teamlease-digital/ar-AA2dcA8J |
| S11 | TeamLease Digital cybersecurity premiums, via MSN/PTI | 2026, exact date not shown | https://www.msn.com/en-in/news/other/demand-salaries-for-cybersecurity-talent-surge-as-ai-cloud-investments-rise/ar-AA2daDjk |
| S12 | Quess Corp GCC Tech Talent Landscape Q2 FY27, via ETHRWorld (AI, data and cyber 30.3% of GCC tech demand) | 6 Nov 2026 | https://hr.economictimes.indiatimes.com/news/industry/gccs-ramp-up-hiring-for-ai-data-cybersecurity-professionals-face-talent-shortage-report/135598293 |
| S13 | Quess Corp Q1 FY27 (released 15 Jul 2026), via ETGCC (undated) and a blog summary | 16 Jul 2026 (summary) | https://gcc.economictimes.indiatimes.com/news/industry-trends/ai-talent-reskilling-a-strategic-shift-in-gccs/132741501 ; https://ecorpit.hashnode.dev/indias-gccs-report-a-40-ai-talent-gap-why-reskilling-beat-hiring-in-2026 |
| S14 | Quess Corp Hiring Outlook 2027, via Economic Times (tech hiring +12–15% in 2027) | 30 Nov 2026 | https://m.economictimes.com/jobs/fresher/tech-hiring-in-india-may-grow-12-15-in-2027-led-by-gccs/articleshow/136280548.cms |
| S15 | foundit Annual Hiring Trends 2026, via People Matters; foundit SaaS hiring, via EdexLive (14 Dec 2026) | 1 Dec 2026 | https://www.peoplematters.in/article/recruiting-and-onboarding/is-ai-the-only-skill-indian-employers-want-in-2027-the-hiring-data-suggests-otherwise-53656 ; https://www.edexlive.com/news/hiring-in-saas-sector-falls-7-pc-focus-shifts-to-specialised-skills-report |
| S16 | Levels.fyi, Software Engineer salary in the Netherlands (median €100,951; n=1,332) | updated 22 Dec 2026 | https://www.levels.fyi/t/software-engineer/locations/netherlands |
| S17 | Levels.fyi, Software Engineer salary in Germany (median €87,684; n=2,718) | updated 22 Dec 2026 | https://www.levels.fyi/t/software-engineer/locations/germany |
| S18 | Levels.fyi, Software Engineer salary in Ireland (median €110,057; n=1,099) | updated 22 Dec 2026 | https://www.levels.fyi/t/software-engineer/locations/ireland |
| S19 | Levels.fyi, Software Engineer salary in the US (median $200,000; n=44,446) | updated 23 Dec 2026 | https://www.levels.fyi/t/software-engineer |
| S20 | Levels.fyi, Software Engineer salary in India (median ₹30.7 LPA; n=20,036) | updated 23 Dec 2026 | https://www.levels.fyi/t/software-engineer/locations/india |
| S21 | Levels.fyi, Amazon India SDE I, SDE II and SDE III | 2026 | https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-i/locations/india ; https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-ii/locations/india ; https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-iii/locations/india |
| S22 | Levels.fyi End of Year Report 2026 (192,233 submissions; data 1 Jan–7 Dec 2026) | Dec 2026 | https://www.levels.fyi/2026/ |
| S23 | Stack Overflow Developer Survey 2026 (results; 30,903 valid responses) | 6 Oct 2026 | https://survey.stackoverflow.co/2026/work/data/compensation ; https://survey.stackoverflow.co/2026/work/data/scatter-compensation-country ; https://survey.stackoverflow.co/2026/technology/data/cloud-plat ; https://survey.stackoverflow.co/2026/technology/data/web-framework ; https://survey.stackoverflow.co/2026/technology/data/languages ; https://survey.stackoverflow.co/2026/technology/data/da-language ; https://survey.stackoverflow.co/2026/methodology ; https://stackoverflow.blog/2026/10/06/the-results-of-the-2026-developer-survey-are-here/ |
| S24 | Indeed Hiring Lab, "AI and Job Postings: From Destruction to Creation?" | 8 Jul 2026 | https://hiringlab.indeed.com/2026/07/08/ai-and-job-postings-from-destruction-to-creation/ |
| S25 | Stanford Digital Economy Lab, "Canaries in the Coal Mine?" August 2026 update | Aug 2026 | https://digitaleconomy.stanford.edu/news/canariesaug26/ |
| S26 | Anthropic, "Labor market impacts of AI" | 5 Mar 2026 | https://www.anthropic.com/research/labor-market-impacts |
| S27 | WEF Future of Jobs Report 2027; secondary summary by vanja.io (14 Dec 2026) used for the decline and automation figures | 3 Dec 2026 | https://www.weforum.org/publications/the-future-of-jobs-report-2027/ ; https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook ; https://vanja.io/future-of-jobs-2027/ |
| S28 | WEF Future of Jobs Report 2025, fastest-growing and declining jobs | Jan 2025 | https://www.weforum.org/stories/jobs-and-the-future-of-work/future-of-jobs-report-2025-the-fastest-growing-and-declining-jobs |
| S29 | CNCF 2025 Annual Cloud Native Survey announcement; CNCF blog (23 Jul 2026) | 20 Jan 2026 | https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/ ; https://www.cncf.io/blog/2026/07/23/the-future-of-ai-is-community-driven-and-open/ |
| S30 | ISC2, India findings from the 2025 Cybersecurity Workforce Study (524 respondents) | 24 Sep 2026 | https://www.isc2.org/Insights/2026/09/research-india-cybersecurity-workforce-reaches-a-turning-point-skills-ai |
| S31 | ISC2, 2026 Cybersecurity Workforce Study release | 9 Dec 2026 | https://www.isc2.org/Insights/2026/12/isc2-releases-2026-cybersecurity-workforce-study |
| S32 | Dice 2026 Tech Jobs Report (AI/ML postings +91% in Oct 2026 vs Oct 2025) | 3 Nov 2026 | https://www.dice.com/hiring/recruitment/reports/dice-tech-job-report |
| S33 | Dice 2025 Tech Salary Report (average $112,521; AI premium about 18%) | early 2025 | https://www.dice.com/technologists/ebooks/tech-salary-report/salary-trends.html ; https://www.dice.com/technologists/ebooks/tech-salary-report |
| S34 | Dice, "The AI Skills Premium Is Rising—But Which Skills Will Last?" (Draup, 2.85M job descriptions) | 31 Aug 2026 | https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last |
| S35 | Skillsoft, "20+ Top-Paying IT Certifications for 2025" (2024 survey; 5,191 responses worldwide, 2,217 in the US) | updated 5 Nov 2026 | https://www.skillsoft.com/blog/top-paying-it-certifications |
| S36 | US BLS Occupational Outlook Handbook: software developers, web developers, information security analysts, data scientists | May 2025 wages | https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm ; https://www.bls.gov/ooh/computer-and-information-technology/web-developers.htm ; https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm ; https://www.bls.gov/ooh/math/data-scientists.htm |
| S37 | SAP Support Portal, maintenance strategy | checked Dec 2026 | https://support.sap.com/en/offerings-programs/strategy.html |
| S38 | Apache Kafka home page | checked 23 Dec 2026 | https://kafka.apache.org/ |
| S39 | Amazon, SDE II interview prep (official) | undated; checked 23 Dec 2026 | https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii |
| S40 | AmbitionBox bands compiled by Masai School: "Highest paying skills in 2027" (read 27–30 Nov 2026), Java, DevOps and full-stack pages (read 1 Dec 2026) | Nov–Dec 2026 | https://www.masaischool.com/resources/highest-paying-skills-2027 ; https://www.masaischool.com/resources/java-developer-salary-in-india ; https://www.masaischool.com/resources/devops-engineer-salary-in-india ; https://www.masaischool.com/resources/full-stack-developer-salary-in-india |
| S41 | Glassdoor: India cloud architect (as of 12 Sep 2026); India software engineer (as of 10 Apr 2026); Golang jobs in India (Dec 2026); SAP ABAP Bengaluru (undated); Salesforce developer Pune (as of 19 Sep 2025) | as stated | https://www.glassdoor.com/Salaries/india-cloud-architect-salary-SRCH_IL.0,5_IN115_KO6,21.htm ; https://www.glassdoor.co.in/Salaries/software-engineer-salary-SRCH_KO0,17.htm ; https://www.glassdoor.com/Job/india-golang-jobs-SRCH_IL.0,5_IN115_KO6,12.htm ; https://www.glassdoor.com/Salaries/bengaluru-inde-sap-abap-salary-SRCH_IL.0,14_IM1091_KO15,23_P3.htm ; https://www.glassdoor.com/Salaries/pune-salesforce-developer-salary-SRCH_IL.0,4_IC2856202_KO5,25.htm |
| S42 | 6figr data via upGrad, "Highest Paying Programming Languages in India" | data 21 Nov 2026; article 5 Dec 2026 | https://www.upgrad.com/blog/highest-paying-programming-languages-in-india/ |
| S43 | Indeed India, SAP ABAP developer salaries | indexed 14 Oct 2026 | https://in.indeed.com/career/sap-abap-developer/salaries |
| S44 | LinkedIn India job search, "Java Application Developer Jobs in India (9,000+)" | Dec 2026 | https://in.linkedin.com/jobs/java-application-developer-jobs |
| S45 | NASSCOM Strategic Review 2026, via Moneycontrol and CNBC-TV18 | Feb 2026 | https://www.moneycontrol.com/artificial-intelligence/tech-workforce-grows-2-3-as-ai-drives-non-linear-employment-trend-nasscom-article-13841346.html ; https://www.cnbctv18.com/technology/india-tech-to-hit-315b-in-fy26-add-135000-jobs-as-ai-emerges-key-revenue-driver-nasscom-ws-l-19856576.htm |
| S46 | Michael Page India Salary Guide 2026, via Outlook Business (switchers in AI and similar fields get up to 30% raises against a 9.1% average; AI and data-science postings +49%) | 10 Mar 2026 | https://www.outlookbusiness.com/corporate/ai-ev-chip-roles-command-30-pay-hikes-three-times-market-average |
| S47 | EY increment outlook, via NDTV Profit (9.1% average; 30–40% skill premiums for AI, ML, cybersecurity and cloud) | 16 Dec 2026 | https://www.ndtvprofit.com/education/rs-13-lakh-for-freshers-to-rs-8-crore-for-top-executives-indias-highest-paying-jobs-of-2026-12470743 |
| S48 | Dunlosky, Rawson, Marsh, Nathan and Willingham, "Improving Students' Learning With Effective Learning Techniques", Psychological Science in the Public Interest 14(1) | 2013 | https://doi.org/10.1177/1529100612453266 |
| S49 | foundit Insights Tracker, July 2026, via Economic Times (IT fresher share 24%, down from 32%) | 20 Aug 2026 | https://m.economictimes.com/comment/132996367.cms |
| S50 | Dice, "Tech Hiring Myths vs. Reality" (AI/ML title postings +173%, Q1 2025 to Q1 2026) | 7 Oct 2026 | https://www.dice.com/hiring/recruitment/reports/tech-hiring-myths-vs-reality |
| S51 | GitHub repository metadata: primary language Go for kubernetes/kubernetes, moby/moby, hashicorp/terraform, prometheus/prometheus | checked 23 Dec 2026 | https://github.com/kubernetes/kubernetes ; https://github.com/moby/moby ; https://github.com/hashicorp/terraform ; https://github.com/prometheus/prometheus |

Paraphrase note: all source content above was rephrased for compliance with licensing restrictions. No passage reproduces more than a short phrase from any one source.

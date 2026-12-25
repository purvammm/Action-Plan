# Build-time research, Part M (market)

Research developer M, checked on **25 December 2026** (the sandbox date). Scope: `docs/tasks/research.md` Part M, which covers BRIEF A3 (pay line), A4 (what postings and interviewers check), A10 ("how often asked"), A12.1 (interview formats and AI-tool policies), A12.2 (calibration figures) and A12.11 (rules used in designs).

Outputs written from these notes:

- `src/content/facts-market.yaml`: 37 facts (UPI, rail, streaming, pay, `rule-*`).
- `src/content/sources-market.yaml`: the Versions & sources rows for everything below.
- `src/content/interview/companies.yaml`: interview formats for the eight companies.

**How pages were read.** Static pages: `web_fetch`. JavaScript pages (Amazon A to Z, Meta Careers, Booking.com, NPCI, Levels.fyi, ICC, takeUforward and others): headless Chromium (Playwright). NPCI's statistics page loads its tables from its own JSON endpoint (`/api/product-statistic/tab/detail`), which was called from inside the page. Job postings came from the employers' public job-board APIs (Greenhouse, SmartRecruiters, Workday, amazon.jobs). Copies of every page are in `/projects/sandbox/.work/research-market/`, outside the repository.

**Labels.** "Official" means the organisation's own page. "Secondary" means news, blogs, aggregators and candidate-report collections. Candidate reports describe one person's loop and change between teams and months, so the course presents them as "reported" and tells the learner to confirm every round's format and AI rule with the recruiter. Quotations are kept short; everything else is paraphrased.

---

## A. Interview formats and AI-tool policies (A12.1)

**1. SDE II Interview Prep.** Amazon (A to Z). https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii. Date shown: n.d. Checked 2026-12-25. Official.
- Says: the process is application, online assessment, interview loop, outcome within five business days. The assessment has two technical questions in 90 minutes, then 20 minutes of systems design scenarios and an 8-minute work-style survey. The loop is four 55-minute interviews. Candidates should expect at least one software systems design question; the listed objectives are practicality, accuracy, efficiency, reliability, optimization and scalability, and the candidate is expected to ask questions to complete and validate the design. Coding must be syntactically correct (no pseudocode) and is judged on scalable, well-tested code that handles edge cases. Each interviewer usually asks two or three Leadership Principle questions; STAR is recommended.
- Changes: confirms BRIEF A4 bullet 1. `companies.yaml` `amazon`; lesson 1.1 and the HLD rubric can cite it.

**2. Online Assessment Prep: Software Development Engineer II.** Amazon. https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/software-development-engineer-ii. n.d. Checked 2026-12-25. Official.
- Says: three sections (coding, system design, work styles) plus an optional survey. Only the 90-minute, two-question coding challenge is timed; system design takes about 15 minutes and work styles about 10; reserve two hours; seven days to complete; reapply after six months if unsuccessful.
- Changes: Amazon's two pages disagree on the design section (20 minutes in entry 1, about 15 here), so `companies.yaml` says "about 15 to 20 minutes".

**3. Interview Loop; FAQ: Interview Process.** Amazon A to Z. https://atoz.amazon/en-us/jobs/hiring-process/interview-loop and https://atoz.amazon/en-us/faq/interview-process. n.d. Checked 2026-12-25. Official.
- Says: two to seven interviewers, possibly including a Bar Raiser from another team; 45 to 60 minutes each; remote loops on Zoom or Chime. Amazon offers optional AI transcription of interviews, only with the candidate's consent; transcripts are seen only by the loop's interviewers, the Bar Raiser and the hiring manager. Neither page states a rule on candidates' own AI tools.
- Changes: the Amazon AI-policy line relies on entries 4 and 5, not on these pages.

**4. How 3 AI innovations are creating a better experience for candidates in Amazon's hiring process.** About Amazon, by Ashish Parulekar (Director of Talent Acquisition Science). https://www.aboutamazon.com/news/workplace/artificial-intelligence-resume-jobs-hiring-amazon. Published 2026-01-22. Checked 2026-12-25. Official.
- Says: Amazon has redesigned its SDE technical assessments so candidates work with an interactive AI assistant on a real coding platform, because its engineers use generative AI tools (Amazon Q, Cline, Kiro) daily; 87% of candidates said the coding questions related to their role. It also describes the transcription pilot (83% of candidates reported more engaging interviews) and AI job matching.
- Changes: BRIEF A4 ("a few companies run AI-assisted rounds") now has an official Amazon example. The page does not say which roles, levels or countries get the AI-assisted assessment; the SDE II prep pages (entries 1 and 2) still describe a standard coding section.

**5. Amazon loves AI, except when candidates use it in their job interviews.** Business Insider. https://www.businessinsider.com/amazon-stop-people-using-ai-cheat-job-interviews-2025-2. Published 2025-02-27. Checked 2026-12-25. Secondary.
- Says: guidelines shared with Amazon's internal recruiters ask candidates not to use GenAI tools during interviews unless explicitly permitted, and warn of disqualification; a spokesperson said candidates acknowledge, where applicable, that they will not use unauthorised tools.
- Changes: the "others disqualify candidates for using AI" half of BRIEF A4, with its date.

**6. Amazon online assessment: format, timing and AI round.** Final Round AI. https://www.finalroundai.com/blog/amazon-online-assessment. Listed 2026-12-16 (no date on the page). Checked 2026-12-25. Secondary.
- Says: separates what Amazon publishes (entry 4) from candidate reports of one standard coding question followed by an AI-assisted debugging task in an existing codebase; treats the split as unconfirmed.
- Changes: `companies.yaml` says Amazon has not stated which roles get the AI-assisted format.

**7. Our hiring process.** Google Careers. https://www.google.com/about/careers/applications/how-we-hire/. n.d. Checked 2026-12-25. Official.
- Says: possible assessments (the Google Hiring Assessment for work style; for some roles a coding exercise), one or two recruiter conversations, possible project work, then a panel of interviews by video or in person. Every candidate for a role is scored with the same structured rubric; questions are open-ended, with no brainteasers. The process typically takes 6 to 8 weeks. AI tools are not permitted during interviews.
- Changes: `companies.yaml` `google` rounds and AI line.

**8. Interviewing at Google: best practices, advice and tips.** Google Careers. https://www.google.com/about/careers/applications/interview-tips/. n.d. Checked 2026-12-25. Official.
- Says: Google Search and AI are not permitted during interviews; Google has reintroduced in-person interviews for some roles, often after virtual first rounds; STAR for behavioural answers; outcomes can take several weeks.
- Changes: AI line; lesson 1.1 can note that in-person rounds are back for some roles.

**9. Internal docs reveal how Google is shaking up its interview process with AI.** Business Insider. https://www.businessinsider.com/google-interview-process-ai-gemini-coding-comprehension-software-engineer-2026-10. Published 2026-10-20. Checked 2026-12-25. Secondary.
- Says: from internal documents, Google has been rolling out AI-related interview changes in phases during 2026: a "code comprehension" interview in which candidates may use Gemini (first reported in May 2026 as a pilot in a few organisations, since rolled out more widely), and Gemini-drafted interview feedback. A Google spokesperson said the formats are still pilots and that AI fluency is now required for all software engineering jobs.
- Changes: the Google AI line says "official pages: not permitted; reported pilot with Gemini".

**10. Google Software Engineer interview process (incl 2026 updates).** Prepfully. https://prepfully.com/interview-guides/google-software-engineer. Updated 2026-09-29. Checked 2026-12-25. Secondary.
- Says (from candidate reports): a 30-minute hiring assessment, a recruiter screen, one or two 45 to 60 minute phone screens, then four to six 45-minute onsite or virtual interviews: two to four coding rounds, a code comprehension round (45 minutes, or 60 minutes with Gemini for some US teams), a 45-minute systems architecture round for experienced candidates, and Googleyness and Leadership. Candidates often report 2 to 3 months end to end.
- Changes: Google rounds and design lines (marked "reported"). Other reports seen in search listings disagree on whether L4 loops include system design, so the row says reports differ.

**11. Hiring process (with FAQ).** Meta Careers. https://www.metacareers.com/hiring-process/. n.d. (© 2026). Checked 2026-12-25. Official.
- Says: four stages (apply, recruiter call, interviews, offer); select roles include an authorised AI assistant in CoderPad. The FAQ says many of Meta's interviews now include an AI assistant built into the interview environment and that candidates are expected to use it; the assistant offers Claude, ChatGPT, Gemini and Meta models; **design interviews run in CoderPad with Mermaid Markdown and the same assistant**; no outside AI tools. The AI coding interview supports Python, Java, TypeScript, C++, C#, Kotlin, Swift, Rust and Go. Meta advises practising reading, debugging and building on existing code.
- Changes: the biggest change found. BRIEF A4 says the course trains without AI; that stays, but lesson 1.1, the mock-round notes and `companies.yaml` must say that Meta's loop now expects the built-in assistant and diagrams in Mermaid. The canvas lab could mention Mermaid as the text format Meta uses (a suggestion for the content and canvas developers).

**12. Preparing for your technical screen; Preparing for your full loop interview; Software Engineer Full Loop Interview Guide (IC4 to IC6, PDF).** Meta Careers. https://www.metacareers.com/swe-prep-techscreen/ and https://www.metacareers.com/swe-prep-onsite/ (the PDF is linked from the second page through a signed, expiring CDN address, so the course should link the page). n.d. (PDF title "SWE _Full Loop_IC4-6_access_v1"). Checked 2026-12-25. Official.
- Says: the technical screen is a 45-minute conversation with an engineer. The full loop is four to six 45-minute interviews: coding, design and behavioural. Coding: about two problems in about 40 minutes, scored on communication, problem solving, coding and verification. Design: 45 minutes, either systems design (distributed systems, scalability, performance, efficiency) or product architectural design (API design, usability, data models, client and server); scored on problem navigation, solution design, technical excellence and technical communication. Example prompts: design a URL shortener, build a chat service, architect worldwide video distribution, design a service or product API, a chat or feed API, an email server. The PDF also forbids unauthorised outside help, including AI tools such as ChatGPT; read with entry 11, only the built-in assistant is allowed.
- Changes: Meta's four design focus areas map onto the A10 HLD rubric (problem navigation ↔ requirements and scope, estimation; solution design ↔ API, data model and high-level design; technical excellence ↔ deep dives, trade-offs, reliability; technical communication ↔ communication), which lesson 1.1 can show. The example prompts feed the frequency ranking in section F.

**13. How we hire (FAQs).** Adyen Careers. https://careers.adyen.com/faqs. n.d. Checked 2026-12-25. Official.
- Says: six core stages across teams and regions: application review (reply within five business days), recruiter screen, team interview, skills assessment (a technical skills test or a case-study presentation, by role), leadership interview, and a final interview with a member of the Management Board or Global Leadership team. Candidates should know Adyen's business, products and the Adyen Formula. No AI rule.
- Changes: `companies.yaml` `adyen` rounds.

**14. Interview tips from our Global Recruitment team.** Adyen Knowledge Hub. https://www.adyen.com/knowledge-hub/interview-tips-from-our-global-recruitment-team. Published 2025-09-01. Checked 2026-12-25. Official.
- Says: the same six stages; for some roles the team and leadership interviews swap places; the skills assessment simulates a real-world scenario and rewards explaining your thinking; use STAR.
- Changes: Adyen row detail.

**15. Adyen interview process: 6 rounds explained.** Final Round AI. https://www.finalroundai.com/blog/adyen-interview-process. Updated 2026-10-05. Checked 2026-12-25. Secondary (written by the site's SEO staff; weak evidence).
- Says: a 30-minute recruiter screen, a HackerRank test or take-home, live Java coding in CoderPad with concurrency and null-handling traps (60 to 90 minutes), a payments-specific system design round of about 60 minutes (idempotency keys, retries, double-entry ledgers, fraud checks within a latency budget), an Adyen Formula behavioural round and a final leadership conversation; 4 to 6 weeks.
- Changes: Adyen design and coding lines (marked "reported"); supports BRIEF A4's "payments-grade correctness at fintechs" and lessons 8.3 and 8.4.

**16. Start your journey (How we hire, FAQ).** Booking.com Careers. https://careers.booking.com/start-your-journey/. n.d. Checked 2026-12-25. Official.
- Says: AI analyses CVs to match candidates to roles; a recruiter interview; then several interviews with the manager, team and colleagues that can assess technical expertise; feedback within about a week; 3 to 6 weeks in total, longer for technical roles with technical tests and coding interviews. The FAQ says new back-end systems are written in Java by default and older Perl applications are being ported to Java. On 25 December 2026 the job site (jobs.booking.com) showed an outage notice, so no Booking.com posting could be read.
- Changes: Booking row; the "Java by default" line supports Java as the course language for Netherlands applications.

**17. What is the Booking.com interview process like? (Round by round).** Design Gurus. https://www.designgurus.io/answers/detail/what-is-the-booking-com-interview-process-like-round-by-round. Listed 2026-08-11. Checked 2026-12-25. Secondary.
- Says (from candidate reports): a HackerRank assessment of 90 to 150 minutes that asks for a working feature (for example a REST API) against hidden tests; a 30-minute recruiter screen; sometimes a hiring-manager chat; a live technical round of about an hour (an algorithm plus SQL or a small API task); a 45 to 60 minute system design round for mid-level and senior candidates on a virtual whiteboard, usually hotel search, availability or pricing, with correctness such as preventing double bookings; a long behavioural round.
- Changes: Booking design line; BRIEF A4's 45 to 60 minute European design rounds.

**18. Flipkart SDE-2 Interview Experience, 2026, Selected.** takeUforward (candidate report). https://takeuforward.org/blogs/interview-experience/flipkart-sde-2-interview-experience-2026-selected. Interview month September 2026. Checked 2026-12-25. Secondary.
- Says: five rounds. Machine coding: build a Buy Now, Pay Later system from scratch with an in-memory store (inventory, users with credit limits, prepaid or BNPL orders, dues, delays after 30 days, blacklisting after three defaults). A second round evaluated that code: two concurrent buyers for the last unit, keeping the credit limit consistent, the locking strategy, and extensibility. Then problem solving and data structures (two problems), system design (a 15-minute flash sale that must neither oversell nor undersell) and a hiring-manager project deep dive. Offer 17 days later.
- Changes: `companies.yaml` `flipkart`; machine-coding lessons (M9, M10) and the Tatkal and flash-sale walkthrough (8.5) match these prompts closely.

**19. Flipkart SDE-2 Interview Experience (September 2026), Selected.** takeUforward (candidate report). https://takeuforward.org/community/interview-experiences/flipkart-sde-2-interview-experience-september-2026-selected. September 2026. Checked 2026-12-25. Secondary.
- Says: machine coding on a vehicle-rental service; an evaluation round on concurrency (two threads booking the last vehicle) and extensibility; system design of ticket booking for a popular event with thousands of simultaneous users (no double booking, seat holds, payment failures); a hiring-manager round on a recent project.
- Changes: same as entry 18.

**20. Flipkart Previous Year Coding Questions 2026 (37 reported questions).** Let's Code. https://lets-code.co.in/previousyearcodingquestion/flipkart-previous-year-coding-questions/. Published 2026-09-16, updated 2026-12-09. Checked 2026-12-25. Secondary.
- Says: machine-coding prompts reported in 2025 and 2026: Buy Now, Pay Later (January and September 2026), a quick-commerce ordering system (February 2026), food ordering, an e-commerce loyalty programme, flight search by cost and by hops, peer-to-peer parcel delivery (SDE-3) and an in-memory message-streaming service (SDE-3). Design prompts: airline ticket booking and a flash sale without overselling (September 2026).
- Changes: section F ranking; the course's machine-coding problems should be domain-flavoured, as these are.

**21. Flipkart Software Engineer Interview Guide (2026).** Codemia. https://codemia.io/guides/flipkart-software-engineer. n.d. Checked 2026-12-25. Secondary.
- Says: machine coding of about 90 minutes followed by defending the code; design round low-level for SDE-1 and high-level plus low-level from SDE-2; advises confirming the language, IDE and storage rules beforehand.
- Changes: supports BRIEF A4 "HLD rounds usually start at SDE-2".

**22. PhonePe SDE-2 Backend Interview Experience, 4 Rounds.** takeUforward (candidate report). https://takeuforward.org/community/interview-experiences/phonepe-sde-2-backend-interview-experience-4-rounds. Listed 2026-11-04. Checked 2026-12-25. Secondary.
- Says: machine coding on a to-do list app, sent as a link, with no camera or screen monitoring and written instructions not to use AI tools; then a 45 to 60 minute discussion that worked like a code review, including optimising functions live. A DSA round with two story-based medium problems; an HLD round on identifying a song from an audio sample; a 75-minute hiring-manager round. Rejected after the last round.
- Changes: `companies.yaml` `phonepe`; the "AI tools banned" claim in BRIEF A4 has a dated report.

**23. What is the PhonePe interview process like? (Round by round).** Design Gurus. https://www.designgurus.io/answers/detail/what-is-the-phonepe-interview-process-like-round-by-round. Listed 2026-09-22. Checked 2026-12-25. Secondary.
- Says: four to five rounds; experienced candidates often start at machine coding (about 90 minutes, some reports two hours, then a 15 to 30 minute review); 60-minute DSA, system design and hiring-manager rounds. Reported machine-coding prompts: snake and ladder, a multi-level cache with LFU eviction, a task list with analytics, a product search backend with sponsored results.
- Changes: section F.

**24. PhonePe Previous Year Coding Questions 2026.** Let's Code. https://lets-code.co.in/previousyearcodingquestion/phonepe-previous-year-coding-questions/. Published 2026-06-11, updated 2026-12-09. Checked 2026-12-25. Secondary.
- Says: reported machine-coding prompts: fitness class booking (2025), smart home automation (SDE2, April 2026), an advertisement engine, complaint handling for failed transactions, app version management; online assessment on CodeSignal.
- Changes: section F.

**25. PhonePe Software Engineer Interview Guide (2026).** Codemia. https://codemia.io/guides/phonepe-software-engineer. n.d. Checked 2026-12-25. Secondary.
- Says: about four elimination rounds; machine coding of 90 to 120 minutes, sometimes as a take-home (for example an idempotent in-memory wallet); payments-scale design prompts.
- Changes: section F; lesson 8.3 framing.

**26. Razorpay Previous Year Coding Questions 2026.** Let's Code. https://lets-code.co.in/previousyearcodingquestion/razorpay-previous-year-coding-questions/. Published 2026-06-11, updated 2026-12-09. Checked 2026-12-25. Secondary.
- Says: for experienced hires, machine coding or LLD is usually the first interview. One senior round lasted 90 minutes including explanation and running test cases, with working code expected; a lead round lasted two hours and allowed online references but not generating or pasting code. An SDE2 online assessment (October 2025) was proctored and allowed an AI code assistant for a Git-like design problem. HLD rounds of 45 to 60 minutes: a job scheduler, a chat app, a coding-contest leaderboard, a configuration manager, shared documents with access control, with failure questions such as the cache going down.
- Changes: `companies.yaml` `razorpay`; shows AI rules differ by round even inside one company.

**27. Razorpay Software Engineer Interview Guide (2026).** Codemia. https://codemia.io/guides/razorpay-software-engineer. n.d. Checked 2026-12-25. Secondary.
- Says: an early, heavily filtering machine-coding round (expense splitter, in-memory database, split payments); exact money arithmetic in integer paise; design rounds on idempotency, webhooks, routing and ledgers.
- Changes: supports the course's "integer paise" rule and lessons 8.3 and 8.4.

---

## B. What postings check (A4)

Eight current postings, read through the employers' own job boards on 25 December 2026. Summaries are paraphrased.

**28. Software Engineer, Backend (3-5 years), Bengaluru.** PhonePe (SmartRecruiters). https://jobs.smartrecruiters.com/PHONEPELIMITED/1000000000008763-software-engineer-backend-3-5-years-. Released 2026-12-16. Checked 2026-12-25. Official posting.
- Checks: driving high-level design, module decomposition and system design for business problems; separation of concerns and clean technical contracts; performance tuning of large distributed systems; strong multithreading and concurrency; object-oriented design, design patterns and class-level interfaces; MySQL plus NoSQL stores (HBase, Elasticsearch, Aerospike are named); test-driven development; 3+ years.

**29. Software Development Engineer II, Tax Services, Hyderabad.** Amazon (amazon.jobs). https://www.amazon.jobs/en/jobs/10629931/software-development-engineer-ii-tax-services. Posted 2026-12-15. Checked 2026-12-25. Official posting.
- Checks: 3+ years of professional development and 2+ years of design or architecture of new and existing systems (design patterns, reliability and scaling); preferred: the full life cycle including code reviews, testing and operations. The amazon.jobs search for SDE II roles in India returned 87 results; about 40 of the 50 most recent were SDE II roles in Bengaluru, Hyderabad, Chennai and Gurugram posted between 12 November and 24 December 2026. The three read in full share the first two basic qualifications.

**30. Senior Software Engineer, Hyderabad or Bengaluru.** Wells Fargo, a bank's capability centre (Workday). https://wd1.myworkdaysite.com/recruiting/wf/WellsFargoJobs/job/Hyderabad-India/Senior-Software-Engineer_R-593714. Posted 2026-12-21. Checked 2026-12-25. Official posting.
- Checks: 4+ years; Java, Spring and Spring Boot microservices; MongoDB and Elasticsearch; Kafka or similar messaging; caching (Redis and others); relational databases; payments messaging (SWIFT, ISO 20022); CI/CD; familiarity with AI coding tools, used responsibly.

**31. Software Engineer II, Pune.** Mastercard (Workday). https://mastercard.wd1.myworkdayjobs.com/CorporateCareers/job/Pune-India/Software-Engineer-II_R-208485. Start date 2025-07-31; still listed when checked on 2026-12-25. Official posting.
- Checks: object-oriented Java (8 and later) with SOLID principles and patterns; reusable, scalable Spring Boot microservices and event-driven architecture; choosing relational or NoSQL storage by need; real-time systems; CI/CD and cloud.

**32. Java Software Engineer - Payments, Amsterdam.** Adyen (Greenhouse). https://job-boards.greenhouse.io/adyen/jobs/7369512. First published 2025-10-31, updated 2026-12-24. Checked 2026-12-25. Official posting.
- Checks: Java, web services, REST and PostgreSQL; building and running high-throughput, highly reliable services; weighing trade-offs such as speed against technical debt; explaining technical ideas to non-technical people; nice to have RabbitMQ, Kafka, Elasticsearch; office-first, no remote-only roles.

**33. Engineer II Backend (Quick Commerce - Content), Berlin.** Delivery Hero (SmartRecruiters). https://jobs.smartrecruiters.com/DeliveryHero/744000167901729-engineer-ii-backend-quick-commerce-content-. Released 2026-12-18. Checked 2026-12-25. Official posting.
- Checks: 4+ years (Python); large-scale distributed systems with high request volumes; data structures, algorithms and design patterns; cloud and configuration as code; CI/CD and observability (metrics, dashboards, tracing); relational and NoSQL databases.

**34. Backend Engineer - Cards, Berlin.** SumUp (Greenhouse). https://sumup.com/careers/positions/8583444002?gh_jid=8583444002. First published 2026-06-09, updated 2026-12-09. Checked 2026-12-25. Official posting.
- Checks: end-to-end ownership of backend services including observability, testing and on-call; distributed systems, API design, data modelling and relational databases; architectural discussions; incident reviews; clear written and spoken English; using AI tools to speed up work.

**35. Software Engineer, Differentiated Onboarding, Dublin.** Stripe (Greenhouse). https://stripe.com/jobs/search?gh_jid=8419657. First published 2026-12-08, updated 2026-12-15. Checked 2026-12-25. Official posting.
- Checks: 2 to 6 years; strong coding in any language (Stripe says its interviews are language-agnostic); contributing to design and architecture; building APIs; working across the stack; financial-systems experience preferred.

**What the postings have in common** (and what it changes): every posting asks for design experience (system design, architecture or microservices). PhonePe, Amazon and the Mastercard role in Pune (28, 29, 31) name object-oriented design, design patterns or SOLID, and PhonePe names multithreading and concurrency, which is exactly what the machine-coding round checks. The bank and payments postings (30, 31, 32, 34) name messaging (Kafka or event-driven design), caching or high-throughput transaction processing. The European postings (32 to 35) add ownership in production (on-call, observability) and clear communication, with SumUp naming written and spoken English. This supports BRIEF A4 as written. Lesson 1.1 and the M10 readiness page can quote these themes with the posting dates.

---

## C. Pay context (BRIEF A3 header)

**36. Amazon SDE II Software Engineer Salary in India.** Levels.fyi. https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-ii/locations/india. Page data "last reviewed" 2026-12-24. Checked 2026-12-25. Secondary (self-reported).
- Says: average total compensation US$68,175 (base $53,645, stock $13,548 a year, bonus $982); median $67,803. The page's structured data gives INR medians: total ₹63,48,472, base ₹49,34,281, equity ₹13,08,884, which implies ₹93.63 per dollar. At that rate the average is about ₹63.8 lakh. 23 entries, 3 to 10 years of experience.

**37. Amazon SDE I Software Engineer Salary in India.** Levels.fyi. https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-i/locations/india. Last reviewed 2026-12-24. Checked 2026-12-25. Secondary (self-reported).
- Says: average US$29,714 (base $23,485, stock $5,631, bonus $599); INR median total ₹27,99,188; average about ₹27.8 lakh at the page's rate. 33 entries, 1 to 5 years.
- Changes: the brief's "₹63.7 LPA versus ₹27.8 LPA" is right to within ₹0.1 lakh. Suggested header wording: "about ₹64 lakh a year at SDE II against about ₹28 lakh at SDE I (Levels.fyi, self-reported, December 2026)". Facts `pay-amazon-sde2-india` and `pay-amazon-sde1-india`.

---

## D. Public calibration figures (A12.2)

**38. Unified Payments Interface (UPI) Product Statistics.** NPCI. https://www.npci.org.in/product/upi/product-statistics. November row created 2026-12-01, updated 2026-12-09. Checked 2026-12-25 (re-read through the page's own data endpoint; the earlier attempt's copy from the same morning matched). Official.
- Says: November 2026: 763 banks live, 24,715.00 million transactions worth ₹31,12,916.56 crore. October 2026: 25,466.70 million, ₹31,52,929.46 crore (the highest month so far). November 2025: 20,466.98 million. The 30 daily rows for November add up to the monthly total; the busiest day was 7 November 2026 with 975.80 million transactions, the highest day in the 2026 daily tables (1 January to 23 December). The highest-value day was 2 November (₹1,41,251.61 crore). December 2026 days so far run at 813 to 892 million.
- Computed for the course: 823.8 million a day, 9,535 a second on average, ₹1,259.5 per transaction, about 21% growth on November 2025. The peak day was 1.18 times the November average.
- Changes: facts `upi-monthly-volume` (num 24715000000), `upi-monthly-value`, `upi-daily-avg`, `upi-avg-per-second`, `upi-peak-day`, `upi-record-month`, `upi-avg-transaction-value`. The preset `upi-2026-11` uses the right number but an address that now shows a 404 page (see "Changes needed in files I do not own").

**39. UPI records 24.72 bn transactions in November, average daily volume edges up to 824 mn.** ETBFSI (The Economic Times). https://bfsi.economictimes.indiatimes.com/articles/upi-records-24-72-bn-transactions-in-november-average-daily-volume-edges-up-to-824-mn/136320407. Published 2026-12-01. Checked 2026-12-25. Secondary.
- Says: 24.72 billion transactions worth ₹31.13 lakh crore, down 2.9% from October's 25.47 billion; 824 million a day on average; about 21% higher than a year earlier.
- Changes: confirms the brief's source; NPCI (entry 38) is cited instead.

**40. New Passenger Reservation System capable of over 1.5 lakh tickets a minute, to be ready by year end (release 2140614).** Ministry of Railways via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2140614&lang=2&reg=3. Posted 2025-06-29. Checked 2026-12-25. Official.
- Says: the upgraded PRS, built by CRIS, is designed for ten times the current load and "will allow" over 1.5 lakh bookings a minute, about five times the current 32,000; enquiries rise from 4 lakh to over 40 lakh a minute; the modern PRS was planned "by December 2025". Tatkal booking was limited to authenticated users from 1 July 2025, with OTP authentication from the end of July 2025.
- Changes: these are design figures announced in 2025, not a capacity in service "from July 2026". Facts `rail-bookings-per-min`, `rail-enquiries-per-min`, `rail-bookings-per-min-legacy`. The `PressReleasePage.aspx` address returns "Access Denied" to scripts; the `PressReleseDetailm.aspx` address works.

**41. Current PRS being upgraded to handle over 1,00,000 tickets a minute from 25,000 (release 2154363).** Ministry of Railways via PIB (written reply in the Rajya Sabha). https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2154363&lang=2&reg=48. Posted 2025-08-08. Checked 2026-12-25. Official.
- Says: the present PRS books about 25,000 tickets a minute and the new one is designed for more than four times that.
- Changes: the existing capacity is 25,000 to 32,000 a minute depending on the release; the fact note says so.

**42. Shifting of trains to the upgraded Passenger Reservation System to begin in August (release 2258800).** Ministry of Railways via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2258800&lang=2&reg=48. Posted 2026-05-07. Checked 2026-12-25. Official.
- Says: trains move from the 40-year-old system to the upgraded one starting in August 2026; about 88% of ticketing is online; RailOne books 9.29 lakh tickets a day.
- Changes: dates the migration for `rail-bookings-per-min`.

**43. Railways will soon launch beta version of IRCTC website (release 2283380).** Ministry of Railways via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2283380&lang=2&reg=48. Posted 2026-07-10. Checked 2026-12-25. Official.
- Says: the beta of the revamped IRCTC website (fewer captchas, availability across classes, fewer booking steps) was being integrated with the reservation engine, which was being rebuilt in parallel; the fully working portal would follow "in a few months" and the new reservation engine "very soon". Cutting Tatkal bots is described as a continuing fight with some improvement.
- Changes: confirms that in July 2026 only the website beta was live, not the new PRS capacity; background for lesson 8.5.

**44. Four decades of the Passenger Reservation System (release 2295409, backgrounder).** Ministry of Railways via PIB (PIB Research). https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2295409&lang=2&reg=48. Posted 2026-08-06. Checked 2026-12-25. Official.
- Says: August 2026 marks the start of phased migration of trains to the upgraded PRS; the existing PRS dates from 2010; the upgraded PRS "will deliver" over 1.5 lakh bookings a minute (against 32,000) and over 40 lakh enquiries a minute (against 4 lakh). Between June 2025 and June 2026, 65.08 crore reserved tickets were booked through the PRS, 57.90 crore (89%) online; the PRS serves over 20.5 lakh passengers a day; the new IRCTC website's beta launched in July 2026.
- Changes: the main source for the rail facts; `rail-reserved-tickets-year` added. The release's details of the old system's hardware are an organisation's internal design and stay out of the course.

**45. IRCTC new website launch today: 10 new features every train passenger should know.** Business Today. https://www.businesstoday.in/india/story/irctc-new-website-launch-today-10-new-features-every-train-passenger-should-know-542992-2026-07-15. Published 2026-07-15. Checked 2026-12-25. Secondary.
- Says: the new website was built to process up to 1.5 lakh bookings a minute.
- Changes: this is the brief's source for "from July 2026"; it attributes the PRS design capacity to the beta website. Not used for any fact.

**46. How is Indian Railways upgrading the Passenger Reservation System?** Financial Express. https://www.financialexpress.com/business/railways-how-is-indian-railways-upgrading-the-passenger-reservation-system-all-changes-in-train-ticket-booking-explainednbsp-4314401/. Published 2026-08-10. Checked 2026-12-25. Secondary.
- Says: the phased roll-out has begun and will be load-tested layer by layer before the old PRS is retired; after the beta website launched on 15 July 2026, Tatkal bookings completed within the first three minutes rose by more than 5% between the two halves of July.
- Changes: confirms the phasing; not used for a fact.

**47. 60.43 billion malicious bot requests blocked in the last six months (release 2227511).** Ministry of Railways via PIB (Rajya Sabha reply). https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2227511&lang=2&reg=48. Posted 2026-02-13. Checked 2026-12-25. Official.
- Says: monthly requests and bots for July to December 2025: July 9.06 billion (5.03 bots), August 11.04 (5.07), September 19.04 (12.05), October 24.04 (17.00), November 20.07 (14.03), December 14.28 (7.25); 60.43 billion bots in total. About 3.03 crore suspicious user IDs were deactivated in 2025; Aadhaar OTP for Tatkal, CAPTCHA, a CDN and anti-bot services are named.
- Computed: October 2025 bot share 70.7%; six-month share 62.0% (60.43 of 97.53 billion); October averaged about 9,000 requests a second, 6,300 of them bots.
- Changes: facts `rail-bot-requests`, `rail-bot-share`, `rail-bot-requests-6m`. The brief's "24.04 billion requests in a peak month, about 70% from bots" is confirmed, with October 2025 as the month. The security products and data-centre details in the reply describe an organisation's own setup and are not used.

**48. The invisible war for your Tatkal ticket: Railways blocks 17 billion bot attacks in a month.** The Indian Express. https://indianexpress.com/article/cities/kolkata/war-for-your-tatkal-ticket-railways-blocks-17-billion-bot-attacks-10533450/. Published 2026-02-15. Checked 2026-12-25. Secondary.
- Says: reports the Rajya Sabha reply in entry 47.
- Changes: none; entry 47 is cited.

**49. IRCTC handled 20 lakh train ticket bookings in a day.** The Indian Express. https://indianexpress.com/article/india/irctc-train-ticket-booking-festive-season-rush-10873270/. Published 2026-09-11. Checked 2026-12-25. Secondary (quotes an IRCTC statement).
- Says: IRCTC's highest-ever single-day booking was 20,06,353 tickets on 7 September 2026, during festive advance-reservation bookings; 19,50,699 followed on 8 September; the previous record was 18,40,203 on 19 August 2025.
- Changes: fact `rail-bookings-record-day` (secondary). Useful against the `tatkal-10am` preset's assumed 15 lakh bookings a day.

**50. A game for the world: cricket's growth horizons.** ICC (media release). https://www.icc-cricket.com/media-releases/a-game-for-the-world-cricket-s-growth-horizons. Published 2026-03-23. Checked 2026-12-25. Official.
- Says: at 9 pm on 8 March 2026 the ICC Men's T20 World Cup 2026 final reached 72.5 million digital concurrent users on JioHotstar, a global streaming record that beat the record set three days earlier at the second semi-final.
- Changes: primary source for `stream-peak-concurrency`; it replaces Storyboard18 as the main citation.

**51. JioStar, JioHotstar and Jio Studios FY 2025-26.** Reliance Industries, Annual Report 2025-26. https://www.ril.com/ar2025-26/media-and-entertainment.html. n.d. Checked 2026-12-25. Company report.
- Says: 72.5 million concurrent streams during the T20 World Cup final, called a global record; JioHotstar averaged 451 million monthly active users in the year.
- Changes: corroborates entry 50 and the brief's "FY26" label (the final was in March 2026).

**52. JioHotstar hits 500 million MAUs, 72.5 million concurrency; drives ₹36,248 crore FY26 gross revenue.** Storyboard18. https://www.storyboard18.com/brand-marketing/jiohotstar-hits-500-million-maus-72-5-million-concurrency-drives-%E2%82%B936248-crore-fy26-gross-revenue-96368.htm. Published 2026-04-27. Checked 2026-12-25. Secondary.
- Says: reports the 72.5 million peak with the Q4 FY26 results and about 500 million monthly active users in that quarter.
- Changes: the `live-final-stream` preset cites this page; entry 50 is better.

---

## E. Rules mentioned in designs (A12.11)

**53. The Digital Personal Data Protection Rules, 2025 (G.S.R. 846(E)).** MeitY, Gazette of India, Extraordinary (CG-DL-E-14112025-267650). https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf. Dated 2025-11-13. Checked 2026-12-25 (full text read). Official.
- Says:
  - Commencement (rule 1): rules 1, 2 and 17 to 21 on publication (13 November 2025); rule 4 (Consent Managers) one year later (13 November 2026); rules 3, 5 to 16, 22 and 23 eighteen months later (13 May 2027).
  - Notice (rule 3): understandable on its own; an itemised list of the personal data and the specific purposes; how to withdraw consent, exercise rights and complain to the Board.
  - Security (rule 6): at least encryption, obfuscation, masking or tokens; access control; access logs and monitoring; backups for continued processing; keep logs and personal data for one year to detect and investigate breaches; contracts with processors.
  - Breach (rule 7): tell each affected Data Principal without delay (what happened, likely consequences, mitigation, what they can do, a contact); tell the Board without delay, then send a detailed report within 72 hours (longer only if the Board allows on written request).
  - Retention (rule 8 and the Third Schedule): e-commerce entities and social media intermediaries with at least 2 crore registered users in India and online gaming intermediaries with at least 50 lakh must erase a user's data three years after the user last engaged, with at least 48 hours' warning; every Data Fiduciary must keep personal data, traffic data and processing logs for at least one year (rule 8(3)).
  - Significant Data Fiduciaries (rule 13): a Data Protection Impact Assessment and an audit every 12 months with a report to the Board; due diligence on algorithmic software; personal data specified by the government on a committee's advice, and its traffic data, must not leave India.
  - Rights (rule 14): publish how to exercise rights; resolve grievances within a period not exceeding 90 days.
  - Transfers abroad (rule 15): allowed, subject to requirements the government may set for making data available to a foreign state or its agencies.
- Changes: every `rule-dpdp-*` fact. Lessons 6.8 (security and privacy by design) and 6.9 (data residency) should state that the substantive duties apply from 13 May 2027, so a design written in December 2026 is built to them but not yet audited against them.

**54. Government notifies DPDP Rules to empower citizens and protect privacy (release 2190014).** MeitY via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2190014&lang=2&reg=48. Posted 2025-11-14. Checked 2026-12-25. Official.
- Says: an 18-month phased timeline; standalone consent notices; Consent Managers must be Indian companies; breach notices to individuals in plain language; verifiable parental consent for children; Significant Data Fiduciaries face audits, impact assessments and possible localisation; responses to rights requests within 90 days; a digital-first Board with appeals to TDSAT.
- Changes: plain-language summary for lessons.

**55. DPDP Rules, 2025 Notified (PIB backgrounder).** PIB. https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf. Dated 2025-11-17. Checked 2026-12-25. Official.
- Says: the Act was enacted on 11 August 2023; penalties of up to ₹250 crore for failing to keep reasonable security safeguards, up to ₹200 crore each for failing to notify a breach and for breaching duties about children, up to ₹50 crore for other violations; the Board has four members; 6,915 consultation inputs. It links the official Rules PDF in entry 53.
- Changes: fact `rule-dpdp-max-penalty`.

**56. Notifications G.S.R. 844(E) and 845(E).** MeitY, Gazette of India. https://www.meity.gov.in/static/uploads/2025/11/cc217843dc3bcb37b2b05bcc3b4e031f.pdf and https://www.meity.gov.in/static/uploads/2025/11/f6c0837972422cf79d890bfe84cc04d6.pdf. Dated 2025-11-13. Checked 2026-12-25. Official.
- Says: 844(E) establishes the Data Protection Board of India (headquartered in the National Capital Region); 845(E) fixes it at four members.
- Changes: note on `rule-dpdp-rules-notified`.

**57. MeitY plans to cut short DPDP compliance timeline and notify cross-border restrictions for SDFs.** S.S. Rana & Co. on Legal500. https://www.legal500.com/intelligence/india/privacy/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs. Published 2026-04-15. Checked 2026-12-25. Secondary.
- Says: at a stakeholder meeting on 23 January 2026, MeitY proposed shortening the 18-month window to 12 months (to 13 November 2026), notifying Significant Data Fiduciaries early and bringing rule 13(4) and rule 15 into force at once, with comments due by 4 February 2026. (The article itself mixes up some dates.)
- Changes: none to the facts. No amending notification was found on 25 December 2026, and secondary compliance guides dated September to December 2026 still give 13 May 2027 (see "Could not verify").

**58. Storage of Payment System Data (RBI/2017-18/153, DPSS.CO.OD No.2785/06.08.005/2017-2018).** Reserve Bank of India. https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11244&Mode=0. Dated 2018-04-06. Checked 2026-12-25. Official.
- Says: all payment system providers must store the entire data about the payment systems they operate in systems only in India, including full end-to-end transaction details; the foreign leg of a transaction may also be stored abroad; compliance within six months, reported by 15 October 2018; a board-approved system audit report by a CERT-In empanelled auditor by 31 December 2018. Issued under the Payment and Settlement Systems Act, 2007.
- Changes: fact `rule-rbi-payment-data-local`; SangamPay designs (8.3, P4) keep payment data in the Mumbai and Hyderabad regions.

**59. Storage of Payment System Data (FAQs).** Reserve Bank of India. https://www.rbi.org.in/Scripts/FAQView.aspx?Id=130. Dated 2019-06-26. Checked 2026-12-25. Official.
- Says: applies to all authorised payment system operators and banks, and through them to their service providers and intermediaries; the data covers customer data (name, mobile number, e-mail, Aadhaar, PAN), payment-sensitive data, credentials (OTP, PIN, passwords) and transaction data; processing abroad is allowed, but data must then be deleted abroad and brought back within one business day or 24 hours, whichever is earlier; a copy of the domestic component of a cross-border transaction may be stored abroad; data may be shared with an overseas regulator only with RBI approval.
- Changes: fact `rule-rbi-foreign-processing`; a deep-dive point for the multi-region lesson.

**60. Advice to senders.** TRAI. https://trai.gov.in/advice-to-senders. Page updated 2026-12-24. Checked 2026-12-25. Official.
- Says: every sender of bulk messages registers as a Principal Entity, registers its headers (alphanumeric, at most 11 characters), its content templates (fixed and variable parts) and its consent templates on the operators' DLT platforms, collects customer consent where needed, and passes the entity ID, header and template ID with each message; operators publish codes of practice under TCCCPR, 2018.
- Changes: fact `rule-trai-header-length`; the OTP-delivery prompt and the notification walkthrough should register a header and an OTP template before sending.

**61. TRAI strengthens consumer protection with amendments to TCCCPR, 2018 (press release 11/2025).** TRAI. https://trai.gov.in/sites/default/files/2025-02/PR_No.11of2025.pdf. Dated 2025-02-12. Checked 2026-12-25. Official.
- Says: the Second Amendment adds -P, -S, -T and -G suffixes to headers (promotional, service, transactional, government); spam complaints within 7 days instead of 3, valid with minimal details, actioned within 5 days for unregistered senders; action after 5 complaints in 10 days; a mandatory opt-out in promotional messages; consent for an ongoing transaction lasts 7 days; promotional calls from the 140 series and service and transactional calls from the 1600 series; limits on intermediaries between sender and telemarketer for traceability.
- Changes: fact `rule-trai-header-suffix`.

**62. TRAI's continued efforts to combat spam calls and SMS abuse (release 2068980).** Ministry of Communications via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2068980. Posted 2024-10-28. Checked 2026-12-25. Official.
- Says: from 1 October 2024 operators block messages whose URLs, APKs or OTT links are not whitelisted; from 1 December 2024 messages whose chain of telemarketers is undeclared or does not match the declared chain are rejected.
- Changes: facts `rule-trai-url-whitelist` and `rule-trai-chain-binding`; a short link in an SMS (SangamLink) must be whitelisted by the sender.

**63. TRAI strengthens framework for curbing unsolicited commercial communications (release 2311989).** Ministry of Communications via PIB. https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2311989&lang=2&reg=48. Posted 2026-09-18. Checked 2026-12-25. Official.
- Says: the TCCCPR (Third Amendment) Regulations, 2026 (draft 13 March 2026, final 18 September 2026): operators share AI-based spam detection between themselves; action after 3 complaints in 10 days when the sender is also flagged by those systems; application-driven calls must be declared in advance; senders may contact a customer for 7 days after a written or digital enquiry; verifiable legacy consents count once registered on DLT; consumers can appeal within 15 days; a misused header or template is suspended within six hours; call-management apps may not blanket-block the regulated 140xx and 1600xx series.
- Changes: fact `rule-trai-template-misuse`; the brief asked for 2025 to 2026 changes: this is the 2026 one.

**64. The Telecom Commercial Communications Customer Preference (Third Amendment) Regulations, 2026.** TRAI. https://www.trai.gov.in/telecom-commercial-communications-customer-preference-third-amendment-regulations-2026. Date of release 18/09/2026; page updated 2026-12-24. Checked 2026-12-25. Official.
- Says: the regulation text is available for download (15.55 MB); not read in full.
- Changes: the link for the regulation text.

**65. Adequacy decisions.** European Commission. https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en. Page modified 2026-11-18. Checked 2026-12-25. Official.
- Says: the Commission has recognised Andorra, Argentina, Brazil, Canada (commercial organisations), the Faroe Islands, Guernsey, Israel, the Isle of Man, Japan, Jersey, New Zealand, the Republic of Korea, Switzerland, the United Kingdom (both decisions renewed in December 2025), the United States (organisations in the EU-US Data Privacy Framework), Uruguay and the European Patent Organisation. Brazil and the EU adopted mutual adequacy decisions on 27 January 2026; the Korea decision passed its first review on 23 July 2026; the EU and Kenya announced talks on mutual adequacy on 16 November 2026. India is not on the list.
- Changes: fact `rule-gdpr-adequacy-list`; Lena's EU data needs SCCs (or another article 46 tool) if any of it is processed in India.

**66. Standard Contractual Clauses (SCC).** European Commission. https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/standard-contractual-clauses-scc_en. Page modified 2026-06-03. Checked 2026-12-25. Official.
- Says: the modernised SCCs of 4 June 2021 cover transfers from controllers or processors subject to the GDPR to those outside the EU/EEA that are not; the Commission is developing extra sets for EU institutions and for importers directly subject to the GDPR.
- Changes: fact `rule-gdpr-sccs` note.

**67. Commission Implementing Decision (EU) 2023/1795 (EU-US Data Privacy Framework).** EUR-Lex. https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj. Dated 2023-07-10. Checked 2026-12-25 (EUR-Lex shows "In force"). Official.
- Changes: fact `rule-gdpr-dpf`.

**68. Commission Implementing Decision (EU) 2021/914 (standard contractual clauses).** EUR-Lex. https://eur-lex.europa.eu/eli/dec_impl/2021/914/oj. Dated 2021-06-04. Checked 2026-12-25 ("In force"). Official.
- Changes: fact `rule-gdpr-sccs`.

**69. Regulation (EU) 2016/679 (GDPR), Chapter V.** EUR-Lex. https://eur-lex.europa.eu/eli/reg/2016/679/oj. Dated 2016-04-27. Checked 2026-12-25 ("In force"). Official.
- Says: article 45 (adequacy); article 46 (appropriate safeguards without specific authorisation: binding instruments between public bodies, binding corporate rules, Commission or authority SCCs, approved codes of conduct or certification, each with enforceable rights and remedies); article 47 (binding corporate rules); article 49 (derogations).
- Changes: lesson 6.9 lists the mechanisms in that order.

**70. Case C-703/25 P, Latombe v Commission.** Court of Justice of the EU. https://juris.curia.europa.eu/juris/liste.jsf?language=en&num=C-703/25 and the order at https://infocuria.curia.europa.eu/tabs/document/C/2025/C-0703-25-00000000PV-01-P-01/ORD_NP/322067-FR-1-html. Checked 2026-12-25. Official.
- Says: an appeal lodged on 31 October 2025 against the General Court's judgment of 3 September 2025 (T-553/23), which dismissed the challenge to the Data Privacy Framework. The case list shows "Case in progress"; the only decision so far is an order of 4 June 2026 admitting Microsoft as an intervener in support of the Commission.
- Changes: the DPF stands as of 25 December 2026, with an appeal pending; lessons should say so and name SCCs as the fallback.

---

## F. Interview question frequency (A10 "how often asked")

**71. System design interview questions by company.** System Design LLM. https://systemdesignllm.com/questions/. Updated 2026-12-08. Checked 2026-12-25. Secondary (a vendor list "sourced from recent interview reports, prep communities and question banks"; method unpublished; ten US companies).
- Says (report counts): rate limiter 63, notification system 58, payment system 46, distributed cache 34, distributed web crawler 21, URL shortener 20, news feed 17, ride matching 17, LLM inference serving 17, booking (Airbnb) 16, idempotent payments API 16, dispatch 16, checkout 15, live comments 15, video streaming 15 each for Netflix and YouTube, team chat 15, collaborative documents 14, webhook delivery 14, WhatsApp 14, flash-sale inventory 13, double-entry ledger 12, Ticketmaster 12, job scheduler 11, top-K trending 11.

**72. Question breakdowns.** Hello Interview. https://www.hellointerview.com/learn/system-design/problem-breakdowns/overview. n.d. Checked 2026-12-25. Secondary.
- Says: its worked prompts are Bitly, Dropbox, local delivery, Ticketmaster, Facebook news feed, Tinder, LeetCode, WhatsApp, rate limiter, YouTube, live comments, top-K, Uber, web crawler, ad-click aggregator, post search, Yelp, Instagram, Strava, distributed cache, online auction, job scheduler, news aggregator, price tracking, notification system, Robinhood, Google Docs, payment system, metrics monitoring, online chess, ChatGPT and flash sale.

**73. 50+ system design interview questions and solutions.** IGotAnOffer. https://igotanoffer.com/blogs/tech/system-design-interviews. Updated 2026-11-02. Checked 2026-12-25. Secondary.
- Says: groups reported questions by domain (social and messaging, media and storage, search, commerce and payments, mobility, booking, enterprise, AI, infrastructure, data) and lists low-level design prompts: board games (snake and ladder, chess, tic-tac-toe), parking lot, card games, elevator.

Indian machine-coding and design prompts come from entries 18 to 27; Meta's official examples from entry 12.

### Ranked list for the question bank's `frequency` field

The ranking weighs official examples (entry 12) highest, then repeated 2025 to 2026 candidate reports from Indian product companies (entries 18 to 27), then the counted list (entry 71) and the practice lists (72, 73). It is a judgement from these sources, not a measured frequency.

High-level design:

| Rank | Topic | Suggested `frequency` | Evidence |
|---|---|---|---|
| 1 | Rate limiter | high | 63 reports (71); Hello Interview (72); seller rate limiter at Flipkart (21); PhonePe practice list (24) |
| 2 | Payment system, idempotent payment API, ledger | high | 46 + 16 + 12 reports (71); Indian fintech reports (25 to 27); Adyen (15) |
| 3 | Notification system (incl. OTP and SMS) | high | 58 reports (71); Hello Interview (72) |
| 4 | URL shortener | high | Meta's official example (12); 20 reports (71); first breakdown in 72 |
| 5 | Chat or messaging | high | Meta's official example (12); WhatsApp and team chat 14 to 15 (71); Razorpay HLD report (26) |
| 6 | News feed | high | Meta's official feed API example (12); 17 reports (71) |
| 7 | Booking under contention: tickets, seats, flash sale | high | Flipkart SDE-2 reports, September 2026 (18 to 20); Ticketmaster 12 and flash sale 13 (71); Booking.com (17) |
| 8 | Distributed cache | medium | 34 reports (71); 72 |
| 9 | Video streaming or live events | medium | Meta's video distribution example (12); 15 each (71) |
| 10 | Ride matching and nearby search | medium | 17 reports (71); 72 |
| 11 | Web crawler | medium | 21 reports (71); 72 |
| 12 | Job scheduler | medium | Razorpay report (26); 11 reports (71); 72 |
| 13 | Collaborative documents | medium | Razorpay report (26); 14 reports (71) |
| 14 | Leaderboard or top-K | medium | Razorpay report (26); 11 reports (71) |
| 15 | Typeahead and product search | low to medium | 12 reports (71); 73 |

Low-level design and machine coding:

| Rank | Problem family | Suggested `frequency` | Evidence |
|---|---|---|---|
| 1 | Booking or reservation with concurrency (parking lot, vehicle rental, class, event or flight booking) | high | Flipkart vehicle rental and airline booking (19, 20); PhonePe fitness class booking (24); parking lot in 73 and 24 |
| 2 | Wallet, Buy Now Pay Later, ledger, expense splitting (Splitwise) | high | Flipkart BNPL, January and September 2026 (18, 20); PhonePe wallet (25); Razorpay expense splitter and ledger (26, 27) |
| 3 | Cache with eviction (LRU, LFU, TTL store) | high | PhonePe LFU cache (23); TTL key-value store (24); Flipkart LRU price cache (21) |
| 4 | Rate limiter as a class | medium | PhonePe practice list (24); Flipkart (21) |
| 5 | Task manager or job scheduler | medium | PhonePe to-do list, 2026 (22); task list (23); Razorpay (26) |
| 6 | Order flows: food ordering, cart, coupons, loyalty | medium | Flipkart food ordering, loyalty programme, quick commerce (20); coupons (21) |
| 7 | In-memory infrastructure: search index, key-value database, message queue, load balancer | medium (senior) | Razorpay (26); Flipkart SDE-3 message streaming (20) |
| 8 | Games: snake and ladder, tic-tac-toe, chess | medium | PhonePe (23); 73 |
| 9 | Elevator | low | practice lists only (24, 73); no 2025 to 2026 machine-coding report found |

What it changes: the classic prompts (parking lot, LRU, Splitwise, elevator) are still the right teaching vehicles, but 2025 to 2026 rounds at Flipkart, PhonePe and Razorpay mostly use fresh, domain-flavoured prompts built on the same patterns, followed by a code review on concurrency and extensibility. The machine-coding lessons should say so, and the M10 surprise extensions should look like those reviews. `frequencyNote` can cite the evidence column.

---

## Corrections to the brief

1. **Rail capacity (A12.2, M8):** "1.5 lakh bookings a minute from July 2026" is not right. Over 1.5 lakh bookings and over 40 lakh enquiries a minute are the **design capacity** of the upgraded PRS, announced on 29 June 2025 for "year end"; trains began moving to it **in phases from August 2026** (PIB, 7 May and 6 August 2026). July 2026 was the beta of the new IRCTC website (Business Today's 15 July 2026 article attributes the capacity to the website). The existing system handles 25,000 to 32,000 bookings a minute. Use "designed for" wording (entries 40 to 46).
2. **Streaming peak (A12.2):** 72.5 million is confirmed, but it is "digital concurrent users" (streams) at one match, the **ICC Men's T20 World Cup 2026 final on 8 March 2026**, not an FY26 aggregate. Cite the ICC release of 23 March 2026 or Reliance's 2025-26 annual report instead of Storyboard18 (entries 50 to 52).
3. **UPI (A12.2):** 24.72 billion is confirmed (NPCI: 24,715.00 million). Add the value (₹31.13 lakh crore), the daily average (823.8 million) and the peak day (975.80 million on 7 November 2026). The NPCI address used by `presets.yaml` now shows a 404 page; the statistics page is https://www.npci.org.in/product/upi/product-statistics (entry 38).
4. **Pay (header):** the SDE II average is about ₹63.8 lakh, not ₹63.7 lakh, on 25 December 2026 (median ₹63.5 lakh); SDE I about ₹27.8 lakh is confirmed. Levels.fyi shows these averages in US dollars ($68,175 and $29,714), so the rupee figures are conversions at the site's own rate (entries 36 and 37).
5. **AI policies (A4, A12.1):** more specific than "a few companies run AI-assisted rounds". **Meta** (official) now builds an AI assistant into many interviews, including design interviews held in CoderPad with Mermaid. **Amazon** (official, January 2026) gives candidates an AI assistant in some SDE technical assessments, while its reported interview guidance bans GenAI unless permitted. **Google**'s pages ban AI in interviews but a Gemini-assisted round is being piloted (reported). PhonePe (reported) banned AI in its 2026 machine-coding assignment; Razorpay's rules differ by round (entries 4, 5, 7 to 11, 22, 26).
6. **Amazon assessment (A4):** the SDE II online assessment includes its own systems-design section (15 to 20 minutes) before the loop; the brief mentions only the loop question (entries 1 and 2).
7. **European employers (A4):** "Amsterdam reports say needless streaming is penalised" could not be confirmed; it came from TechPrep, which blocks automated reading. Confirmed instead: Booking.com design rounds of 45 to 60 minutes on travel problems with correctness (no double booking) emphasised (reported), and Adyen's payments-focused design round (reported) (entries 15 and 17).
8. **Rubric sources (A4 "reported rubrics"):** an official rubric exists: Meta's design focus areas (problem navigation, solution design, technical excellence, technical communication). Cite it before the secondary rubric templates (entry 12).
9. **Tatkal bots (sources list of the brief):** "24.04 billion requests in a peak month, about 70% from bots" is confirmed; the month is October 2025 and the primary source is the Rajya Sabha reply of 13 February 2026 (PIB 2227511), not The Indian Express (entry 47).

## Could not verify

- **TechPrep** (techprep.app) pages for Flipkart, PhonePe, Razorpay, Booking.com and Adyen, the brief's sources 11 to 13, 17 and 18: every request (headless browser, curl and a reader proxy) got a Vercel security checkpoint (HTTP 429). Not verified from TechPrep: a 90-minute machine-coding build "in your own IDE" (PhonePe, Razorpay), a Razorpay "AI Edge" round in which candidates use their own AI coding agent, two senior engineers running Adyen's design round, and "needless streaming is penalised" at Booking.com. The closest verified facts are in entries 15, 17, 22 and 26.
- **Interview Query, LeetCode Discuss and PracHub** candidate reports (HTTP 429 or 403). A Flipkart machine-coding problem statement on LeetCode Discuss that reportedly prohibits AI, and a PracHub report of Flipkart asking for another round over suspected AI use, were seen only as search listings, so `companies.yaml` says no Flipkart policy was found.
- **Official interview pages for Flipkart, PhonePe and Razorpay:** none found; their rows rest on dated candidate reports.
- **Booking.com postings:** jobs.booking.com showed an outage notice on 25 December 2026.
- **Measured peak bookings a minute on the upgraded PRS:** no official figure found. The only post-migration record is the IRCTC daily total (entry 49, secondary); an unofficial site's claim that more than 2,200 trains had moved by 30 October 2026 was not used.
- **Google system design at L4:** secondary reports disagree; no official Google page says.
- **DPDP timeline change:** MeitY's January 2026 proposal to shorten the timeline (entry 57) could not be traced to an amending notification. MeitY's HTML pages return HTTP 403 to automated readers (its PDFs download normally), so a notice posted only as an HTML page could have been missed.
- **Second semi-final concurrency (65.2 million):** appears only in secondary reports; the ICC release gives no number for it.
- **TRAI Third Amendment regulation text:** the 15.55 MB file was not read; the PIB summary (entry 63) was used.

## Changes needed in files I do not own

`src/content/presets.yaml` (models developer):

1. `upi-2026-11`: change `url` to https://www.npci.org.in/product/upi/product-statistics (the current address shows a 404 page). The value is right.
2. `tatkal-10am`: say "designed for over 1.5 lakh bookings a minute (upgraded PRS, phased migration from August 2026)" instead of "allows", and use https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2295409&lang=2&reg=48 (the `PressReleasePage.aspx?PRID=2140614` address returns "Access Denied" to scripts; https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2140614&lang=2&reg=3 works). Optional: the official 65.08 crore reserved tickets a year (`rail-reserved-tickets-year`, about 17.8 lakh a day) and the record day of 20,06,353 (`rail-bookings-record-day`) could calibrate the assumed 15 lakh bookings a day.
3. `live-final-stream`: cite the ICC media release of 23 March 2026 (https://www.icc-cricket.com/media-releases/a-game-for-the-world-cricket-s-growth-horizons, primary) and the final's date, 8 March 2026.

Lesson files (content developers), seen on 25 December 2026:

4. `src/content/m01/l3.yaml` (line 115) calls `{{fact:rail-bookings-per-min}}` "India's public rail booking capacity"; it is the upgraded PRS's design capacity, so "the upgraded reservation system's design capacity of …" is accurate.
5. `src/content/m01/l2.yaml` (line 119) links `https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014`, which returns "Access Denied" to automated link checks from this sandbox; `https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2190014&lang=2&reg=48` opens.

`docs/BRIEF.md` and `src/content/course.yaml` are owned by the lead: the corrections above apply to A3 (header), A4, A12.1 and A12.2. The interview screen (app developer) could show each company's `also` list, an extra field in `companies.yaml` that names the supporting sources.

# R3 research note: regulation and certification (EU AI Act, GDPR, DPDP, AWS AIP-C01)

Owner: research agent R3. Read on **25 December 2026**. Facts written to
`src/content/facts/regulation.yaml` (31 facts, 30 verified on official pages, 1 secondary).
This note lists every source, the date shown on it, what it changed in the course, and where the
official pages differ from `research/COURSE-PROMPT.md` (A3, A10, A11, A12 item 15).

## What to tell writers in one paragraph

Article 50 of the EU AI Act has applied since 2 August 2026, and the Digital Omnibus on AI
(Regulation (EU) 2026/1744) did not move it. It only gave generative systems already on the market a
grace period for machine-readable marking, which ended on 2 December 2026. The Omnibus moved the
Annex III high-risk duties to 2 December 2027 and the Annex I (product) duties to 2 August 2028.
The GDPR is unchanged: the separate "Digital Omnibus" that would amend it is still being
negotiated. India's DPDP framework is part-way through its phase-in: the Board rules have applied since
13 November 2025 and Consent Manager registration since 13 November 2026. The main duties on
businesses (notice, security, breach reporting, retention, children, rights, transfers) start on
**13 May 2027**, which may still be in the future when the learner reads the lesson. So lessons
should say "from 13 May 2027", not "now in force". AIP-C01 is a standard (non-beta) exam since
March 2026 at USD 300 (₹25,659 before tax). Its domain weights are now confirmed on the official
exam guide.

## Sources

"Date on page" is the date the page itself shows (n.d. = none shown). All were read on
25 December 2026. Pages that blocked `web_fetch` (HTTP 403 or script-only content) were read
with `curl` from the same official URL; PDFs were read with `pypdf`. This is noted per row.

### EU AI Act

| # | Source (type) | URL | Date on page | What it shows / changed | Facts |
|---|---|---|---|---|---|
| E1 | EUR-Lex, Regulation (EU) 2026/1744, Digital Omnibus on AI (official, full text) | https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng | 8 July 2026 (adoption) | Article 113 now says Annex III high-risk duties apply from 2 Dec 2027 and Annex I duties from 2 Aug 2028. New Article 111(4) gives a grace period for Article 50(2) to 2 Dec 2026 for systems already on the market. New prohibitions (Article 5(1)(ba), (bb)) apply from 2 Dec 2026. Article 50(7) is amended. Public-authority high-risk systems must comply by 2 Aug 2030. Entry into force is the third day after OJ publication. **Changed:** adds the grace period, the Annex I date and the 2030 date, none of which the prompt mentions. | euai.omnibus, euai.art50.grace, euai.highrisk |
| E2 | European Commission, "AI Act" policy page (official) | https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai | n.d. (current) | Omnibus proposed 19 Nov 2025, political agreement 7 May 2026, **entered into force 27 July 2026**. Annex III from 2 Dec 2027, Annex I from 2 Aug 2028, ninth prohibition from 2 Dec 2026, GPAI rules since Aug 2025. Lists the high-risk duties. The page still says the transparency rules "will come into effect in August 2026", which is stale wording. | euai.omnibus, euai.prohibitions |
| E3 | AI Act Service Desk, implementation timeline (official, Commission) | https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act | n.d. (says it reflects the Omnibus) | 2 Aug 2026: Article 50 applies, and enforcement starts for GPAI models, prohibitions, transparency and AI literacy. 2 Dec 2026: new prohibitions and the Article 50(2) transition. 2 Aug 2027: sandboxes. 2 Dec 2027: Annex III. 2 Aug 2028: Annex I. | euai.art50, euai.gpai |
| E4 | AI Act Service Desk, Article 50 (official) | https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50 | n.d. | The full duties in 50(1) to 50(6). Paragraph 7 is marked "AMENDED". | euai.art50 |
| E5 | AI Act Service Desk, Article 99 (official) | https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-99 | n.d. | Article 50 breaches: up to EUR 15M or 3% (99(4)(g)). SME and new SMC caps (99(6), 99(6a)). | euai.fines |
| E6 | AI Act Service Desk, Article 111 (official) | https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-111 | n.d. | GPAI models placed before 2 Aug 2025 have until 2 Aug 2027 (111(3)); new 111(4) as in E1. | euai.gpai, euai.art50.grace |
| E7 | Commission, "General-Purpose AI Models in the AI Act – Questions & Answers" (official) | https://digital-strategy.ec.europa.eu/en/faqs/general-purpose-ai-models-ai-act-questions-answers | n.d. | GPAI duties (Art. 53, 55) since 2 Aug 2025. Indicative GPAI criterion: 10^23 FLOP. Systemic-risk threshold: 10^25 FLOP. Open-source exemption. Fine-tuners count as providers only in specified cases (indicative test: more than one third of the original training compute). AI Office fines up to 3% or EUR 15M. | euai.gpai, euai.finetune |
| E8 | Commission, Guidelines on transparency obligations (official) | https://digital-strategy.ec.europa.eu/en/policies/guidelines-ai-transparency-obligations | n.d. | "Article 50 of the AI Act applies from 2 August 2026". Summarises provider and deployer duties and enforcement (national authorities, AI Office, EDPS). | euai.art50 |
| E9 | Commission, Code of Practice on Transparency of AI-generated Content (official) | https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content | n.d. (timeline to 10 June 2026 closing plenary) | Two sections: providers (marking and detection) and deployers (labelling). About 190 signatories by end of July 2026. EU icons for labels. | euai.art50 (note) |
| E10 | Baker Botts, "EU AI Act Article 50 Transparency Obligations Go Live" (secondary, law firm) | https://www.bakerbotts.com/thought-leadership/publications/2026/september/eu-ai-act-article-50-transparency-obligations-go-live | 10 Sep 2026 (modified 23 Sep 2026) | Agrees with E1 to E3. Adds dates not checked officially: the guidelines were adopted on 20 July 2026 and the Code was published on 31 July 2026. Says content generated before 2 Dec 2026 need not be labelled retroactively. Used only as a cross-check. | none |

### GDPR and the second Digital Omnibus

| # | Source (type) | URL | Date on page | What it shows / changed | Facts |
|---|---|---|---|---|---|
| G1 | EUR-Lex, Regulation (EU) 2016/679, GDPR (official; read with curl) | https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng | 27 April 2016 | Article 5(1)(c) minimisation, Article 6(1) six bases, Article 35 DPIA (35(3) mandatory cases), Articles 44–46 transfers, Article 83(5) fines. | gdpr.basics, gdpr.lawful_basis, gdpr.minimisation, gdpr.dpia, gdpr.transfers, gdpr.fines |
| G2 | European Commission, "Data protection adequacy for non-EU countries" (official) | https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en | latest item 16 Nov 2026 | The adequacy list (Brazil added in January 2026; UK renewed in December 2025). **India is not on it.** | gdpr.transfers |
| G3 | European Parliament Legislative Train, "The Digital Omnibus Regulation Proposal" (official; web_fetch 403, read with curl) | https://www.europarl.europa.eu/legislative-train/spotlight-JD26/file-digital-package | updated 13 Dec 2026 | The GDPR, ePrivacy, Data Act and NIS2 omnibus (2025/0360(COD)) is **not adopted**. The committee draft report of 22 June 2026 drew more than 1,750 amendments, and no committee vote is recorded. The Council mandate of 21 Oct 2026 keeps the current definition of personal data. | gdpr.omnibus |
| G4 | Council press release, 21 Oct 2026 (official) | https://www.consilium.europa.eu/en/press/press-releases/2026/10/21/digital-rulebook-council-agrees-position-to-simplify-data-protection-privacy-and-cyber-reporting-rules/ | 21 Oct 2026 | **Not readable** (bot check, HTTP 403 for both tools). Its content is summarised in G3. | none |
| G5 | EDPB, Opinion 28/2024 on AI models (official; PDF read) | https://www.edpb.europa.eu/our-work-tools/our-documents/opinion-board-art-64/opinion-282024-certain-data-protection-aspects_en | 18 Dec 2024 | Models trained on personal data are not anonymous by default. There is a three-step test for legitimate interests. Unlawful processing during development can taint later use. The page also lists Guidelines 02/2026 (anonymisation) and 03/2026 (web scraping for generative AI), both dated 8 July 2026; these were not used. | gdpr.ai_models |

### India: DPDP Act and Rules

| # | Source (type) | URL | Date on page | What it shows / changed | Facts |
|---|---|---|---|---|---|
| D1 | MeitY, DPDP Rules, 2025, Gazette G.S.R. 846(E) (official PDF) | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | 13 Nov 2025 | Rule 1 phase-in: Rules 1, 2 and 17–21 at once; Rule 4 after one year; Rules 3, 5–16, 22 and 23 after 18 months. Rule 6(1)(e) and Rule 8(3) set one-year log retention. Rule 7: 72-hour report to the Board. Rule 13: SDF DPIA and audit every 12 months, plus possible localisation. Rule 14(3): 90-day grievance period. Rule 15: transfers. | dpdp.rules, dpdp.breach, dpdp.logs |
| D2 | MeitY, DPDP Act, 2023 (official PDF) | https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf | 11 Aug 2023 | Section 3 (scope, including extraterritorial reach), s.4 (consent or legitimate uses), s.9 (children under 18), s.16 (negative-list transfers), Schedule (penalties from ₹10,000 to ₹250 crore). | dpdp.basics, dpdp.children, dpdp.transfers, dpdp.penalties |
| D3 | PIB, "Consent Manager Registration Framework Comes into Effect" (official) | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151 | 14 Nov 2026 (release; framework in effect 13 Nov) | Consent Manager framework in effect from 13 Nov 2026 through the dpbi.gov.in portal (minimum net worth ₹2 crore). Rights, fiduciary duties and the Board's inquiry and penalty process are scheduled for **13 May 2027**. | dpdp.rules, dpdp.main_date |
| D4 | PIB, "DPDP Rules, 2025 Notified" explainer (official) | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655 | 17 Nov 2025 | Says the Rules were "notified on 14 November 2025", against the Gazette date of 13 November. Summarises the 18-month phase-in, 90-day response, the four-member digital Board and the penalty ceilings. | dpdp.rights |
| D5 | Legal500 / S.S. Rana & Co., "MeitY Plans To Cut Short DPDP Compliance Timeline…" (secondary) | https://www.legal500.com/intelligence/india/privacy/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs | 15 Apr 2026 | MeitY consulted on 23 January 2026 on cutting 18 months to 12 and on bringing forward the SDF and transfer rules. The article mixes up 2026 and 2027 dates. D3 shows that no change had been made by November 2026. | dpdp.rules (note) |
| D6 | King Stubb & Kasiwal, "DPDP Act: December 2026 Implementation Update" (secondary) | https://ksandk.com/usa-desk/dpdp-act-december-2026-update-us-businesses/ | 8 Dec 2026 | Schedule "remains unchanged". Reports a Removal of Difficulties Order, S.O. 5458(E) of 6 Oct 2026, with clarifying wording changes to ss. 9(1) and 10(2)(c)(ii); not checked on the Gazette. | dpdp.children (note) |

### AWS AIP-C01

| # | Source (type) | URL | Date on page | What it shows / changed | Facts |
|---|---|---|---|---|---|
| A1 | AWS, certification page (official) | https://aws.amazon.com/certification/certified-generative-ai-developer-professional/ | n.d. | 180 min, 75 questions, USD 300, Pearson VUE centre or online, four languages, target candidate. No beta label. | aws.aipc01 |
| A2 | AWS, AIP-C01 exam guide (official, HTML and PDF) | https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html | PDF © 2026, generated 24 Dec 2026; no version | 65 scored and 10 unscored questions, scaled 100–1,000, pass mark 750, compensatory scoring. **Domain weights 31/26/20/12/11.** 20 task statements naming Bedrock AgentCore, Strands Agents, MCP and Aurora pgvector. Out-of-scope tasks listed. | aws.aipc01, aws.aipc01.domains, aws.aipc01.guide |
| A3 | AWS, "Before Testing" page, exam-price table (official; table is script-rendered, read from page source with curl) | https://aws.amazon.com/certification/policies/before-testing/ | n.d. | Professional: USD 300 / **INR 25,659** (INR only via the Pearson Mindhub voucher store); "Applicable taxes may apply"; prices updated at least yearly in May. | aws.aipc01.india_price |
| A4 | AWS Training and Certification blog, "New courses and certification updates … March 2026" (official) | https://aws.amazon.com/blogs/training-and-certification/march-2026-new-offerings/ | March 2026 | Registration opened for the **standard** exam, refreshed with Amazon Bedrock AgentCore; the beta's last day was 31 March 2026. | aws.aipc01, aws.aipc01.guide |
| A5 | AWS Certification FAQs (official; read with curl) | https://aws.amazon.com/certification/faqs/ | n.d. | Retake after 14 days, recertify every 3 years, results in 5 business days, new exam guide means new exam code. | aws.aipc01.retake |
| A6 | ExamCert, "AWS Certification Cost in India 2026" (secondary) | https://www.examcert.app/blog/aws-certification-cost-india-2026/ | 22 May 2026 (listing) | 18% GST added for Indian billing addresses. Contains errors (calls AIP-C01 a Specialty exam). | aws.aipc01.india_gst |

## Differences from the course prompt

1. **Article 50 grace period (A12 item 15, A11).** The prompt says "Article 50 since
   2 August 2026". That is right, but incomplete: generative systems already on the market before
   2 August 2026 had until **2 December 2026** to add machine-readable marking (Article 111(4), new).
   The deadline has passed, so it is history by the time the course is used.
2. **More dates than the prompt gives.** Annex I (AI in regulated products) applies from
   **2 August 2028**, high-risk systems used by public authorities by **2 August 2030**, and a ninth
   prohibition from **2 December 2026**. Annex III from 2 December 2027 matches the prompt.
3. **Two different "Digital Omnibus" files.** The AI one is law (2026/1744, in force
   27 July 2026). The data and GDPR one (COM(2025) 837) is still in negotiation. Lessons must not
   teach its proposals (legitimate interests for AI training, the narrower definition of personal
   data) as current law.
4. **DPDP phase-in dates (A12 item 15).** The prompt names the phase-in without dates. Verified:
   13 Nov 2025 / 13 Nov 2026 / **13 May 2027**. MeitY's January 2026 proposal to compress the
   timeline was not adopted as of 25 Dec 2026. PIB gives two notification dates (13 and 14 November
   2025). The Gazette says 13 November.
5. **AIP-C01 (A3, A10).** Price USD 300, pass mark 750 and the five domain weights all match the
   prompt. PROMPT-SOURCES item 55 said the weights were "confirmed only in secondary sources"; they
   are now confirmed on the official guide. New details: standard exam since March 2026 (beta ended
   31 March 2026, AgentCore added); 65 of the 75 questions are scored; India price ₹25,659 before
   tax (about ₹30,280 with 18% GST, secondary); the guide has no version number, so cite it by exam
   code and check date.
6. **"Why it pays" (header).** Checked in `r3-jobs-and-interviews.md`. The figures match, but the
   ET source does not call ₹11.2 LPA a "median".

## Notes for writers (M11, M13, interview bank, certification page)

- Do not present Pravah Electric as subject to the EU AI Act: it is an Indian company serving India.
  Use the Act in "if Pravah launched in the Netherlands" design answers, and in European interview
  answers (see `interview-frequency.md`, safety rows).
- India's DPDP duties start on 13 May 2027. Write "from 13 May 2027 … (`{{fact:dpdp.main_date}}`)",
  so the sentence still reads correctly when the date has passed and the app shows the check date.
- `dpdp.logs` (minimum one-year log retention) pulls against GDPR minimisation. That tension makes a
  good interview follow-up for "PII in prompts, logs and traces" (must-include 30). The usual answer
  is to keep the audit trail, minimise or redact the PII inside it, and set retention per law and
  per market.
- AIP-C01 practice questions should follow the official task statements (A2). The guide names AWS
  services the course does not teach, such as Bedrock Knowledge Bases, Guardrails, AgentCore and
  Strands Agents. The mapping page should pair them with the course's open equivalents, not pretend
  the course covers them.

## Still open

- The Gazette copy of S.O. 5458(E) (6 October 2026) was not found; it is mentioned only in a
  secondary source (D6).
- The Council press release (G4) could not be read; its content is reported in G3.
- Re-check G3 before the course ships. A Parliament committee vote on the GDPR omnibus could come
  in early 2027.

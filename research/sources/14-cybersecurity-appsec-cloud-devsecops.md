# Sources: 14 · Cybersecurity: Application Security, Cloud Security and DevSecOps

Sources consulted while writing [`prompts/14-cybersecurity-appsec-cloud-devsecops.md`](../../prompts/14-cybersecurity-appsec-cloud-devsecops.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. "n.d." means the page shows no date. Secondary sources are marked; facts that rest on them are listed in A12 for checking against the primary source at build time.

## Standards and lists

1. OWASP, "Introduction: OWASP Top 10:2025". https://top10.owasp.org/2025/0x00_2025-Introduction. n.d. (2025 edition). The final ten categories, the two new ones, SSRF folded into A01 and the renamed A07 and A09; informed 5.1, M5, M6 and A12 item 1.
2. OWASP API Security Project. https://api-security.owasp.org/. n.d. Confirms the 2023 edition as the latest; informed M7.
3. RESTful API, "OWASP API Security Top 10 for REST APIs" (secondary). https://restfulapi.net/owasp-api-security-top-10-for-rest-apis/. Checked 2 October 2026 by its author. Only the 2019 and 2023 editions exist; informed A12 item 2.
4. OWASP Top 10 for Large Language Model Applications project page. https://owasp.org/www-project-top-10-for-large-language-model-applications/. n.d. Project status; informed 15.1.
5. HackerDNA, "OWASP LLM Top 10 (2026): What Changed and How to Test" (secondary). https://hackerdna.com/blog/owasp-llm-top-10. Aug 2026. Publication in early August 2026, Excessive Agency promoted to third, Hidden Context Exposure replacing System Prompt Leakage; informed 15.1 and A12 item 2.
6. Helix, "OWASP Top 10 for LLM Applications 2026, Explained" (secondary). https://helix.ml/cyber-security/owasp-top-10-for-llm-applications. Nov 2026. Full order of the 2026 list; informed 15.1.
7. FIRST, "Common Vulnerability Scoring System v4.0". https://www.first.org/cvss/v4-0. n.d. CVSS v4.0 as the current version and its metric groups; informed 1.3 and widget 9.
8. FIRST, "CVSS v4.0 Examples", version 1.8. https://www.first.org/cvss/v4-0/cvss-v40-examples.pdf. 2 July 2026. Reference vectors for validating the calculator; informed A12 item 10 and A13.
9. FIRST, "Exploit Prediction Scoring System". https://www.first.org/epss/. n.d. What EPSS estimates; informed 1.3.
10. Brandefense, "EPSS Score Explained" (secondary). https://brandefense.io/knowledge-hub/glossary/epss/. Dec 2026. EPSS v4 (March 2025) and v5 (June 2026); informed A12 item 10.
11. MITRE ATT&CK, "Updates". https://attack.mitre.org/resources/updates/. n.d. v19 split `Defense Evasion` into `Stealth` and `Defense Impairment`; informed 1.5 and 14.2.
12. MITRE ATT&CK, "Updates: August 2026". https://attack.mitre.org/resources/updates/updates-august-2026/. Aug 2026. Agile release adding TeamPCP and CI/CD supply-chain software entries; informed 11.1 and A12 item 9.
13. Angie Agee, "Migrating a Detection Program off Defense Evasion" (secondary). https://angieagee.substack.com/p/migrating-a-detection-program-off. 2026. v19 release date of 28 April 2026 and the TA0005 and TA0112 identifiers; informed A12 item 9.
14. IETF, "The OAuth 2.1 Authorization Framework", draft-ietf-oauth-v2-1-18. https://www.ietf.org/archive/id/draft-ietf-oauth-v2-1-18.html. Dec 2026. OAuth 2.1 is still an Internet-Draft; informed 8.3 and A12 item 14.
15. OAuth.net, "OAuth 2.1". https://oauth.net/2.1/. n.d. The RFCs it consolidates, including RFC 9700 and the browser-based apps BCP; informed 8.3.
16. PCI Security Standards Council, "RFC Instructions: PCI DSS v4.0.1, 3 June to 20 July 2026". https://www.pcisecuritystandards.org/wp-content/uploads/2026/06/RFC_Instructions_PCI-DSS-v4.0.1-June2026.pdf. June 2026. v4.0.1 is current and work on the next version has started; informed 6.5, 16.1 and A12 item 15.
17. PCI SSC blog, "Just Published: PCI DSS v4.0.1". https://blog.pcisecuritystandards.org/just-published-pci-dss-v4-0-1. 2024. No added or deleted requirements in v4.0.1; informed 16.1.
18. NHI Mgmt Group, "Security standards tracker" (secondary). https://nhimg.org/security-standards-tracker. 2026. ISO/IEC 27001:2022 remains current with Amendment 1:2024; informed A12 item 15.

## Indian and EU law

19. Press Information Bureau, "DPDP Rules, 2025 Notified". https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf. 17 Nov 2025. Notification of the Rules in November 2025; informed 2.3.
20. dComply, "DPDP Act 2023 and Rules 2025: Knowledge Hub" (secondary). https://dpdpa.dcomply.in/. n.d. Phased commencement: rules in force on 13 November 2025, Rule 4 on 13 November 2026, the core on 13 May 2027; informed 2.3 and A12 item 3.
21. Grant Thornton Bharat, "Privacy Compliance Guide 2025". https://www.grantthornton.in/globalassets/1.-member-firms/india/assets/pdfs/flyers/privacy-compliance-guide-2025-3.pdf. 2025. Rule 7 breach reporting to the Board and affected people within 72 hours; informed 2.3.
22. Legal500, "DPDP Data Breach Notification in India". https://www.legal500.com/intelligence/india/privacy/dpdp-data-breach-notification-in-india-timelines-requirements-and-key-compliance-considerations. 2026. Breach provisions start after 18 months, in May 2027; informed 2.3.
23. CERT-In, "FAQs on Cyber Security Directions". https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf. May 2022. The 6-hour reporting rule, 180-day log retention and clock synchronisation; informed 2.2, 14.1 and 14.4.
24. ETDatacenters (Economic Times), "Cert-In mandates AI security audits, 6-hour incident reporting". https://datacenters.economictimes.indiatimes.com/amp/news/operations-resilience/cert-in-mandates-ai-security-audits-6-hour-incident-reporting/135555855. 5 Nov 2026. CERT-In's AI security audit guidelines: 6-hour reporting, risk classes, 180-day AI logs; informed 2.2, 15.4 and A12 item 4.
25. Moneycontrol, "New CERT-In guidelines mandate 6 hour reporting for all AI-related cybersecurity incidents". https://www.moneycontrol.com/technology/new-cert-in-guidelines-mandate-6-hour-reporting-for-all-ai-related-cybersecurity-incidents-article-14070205.html. Nov 2026. Release date of 4 November for the guidelines; informed 2.2.
26. Times of India, "Govt exploring ways to update laws to deal with online crimes". https://timesofindia.indiatimes.com/india/govt-exploring-ways-to-update-laws-to-deal-with-online-crimes/articleshow/136863322.cms. Dec 2026. The IT Act was last amended in 2008 and reform is being explored; informed 2.2.
27. Chambers, "Artificial Intelligence 2026: India". https://chambers.com/practice-guides/guides/artificial-intelligence-2026/india/law-and-practice. 2026. The Digital India Act remains a draft; informed 2.2 and A12 item 4.

## Certifications

28. AWS, "AWS Certified Security – Specialty (SCS-C03) exam guide". https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html. n.d. Six domains and weights, 50 scored and 15 unscored questions, the 750 pass mark; informed A10.
29. Jayendra Patil, "AWS Certified Security – Specialty (SCS-C03) Exam Learning Path" (secondary). https://jayendrapatil.com/aws-certified-security-specialty-scs-c03-exam-learning-path/. 2026. SCS-C03 went live on 2 December 2025, replacing SCS-C02; informed A10.
30. CyberSecurityGuide, "CompTIA Security+" (secondary). https://cybersecurityguide.org/programs/cybersecurity-certifications/security/. Nov 2026. SY0-801 launched on 17 November 2026 and SY0-701 (English) stays until 11 June 2027; informed A10 and A12 item 5.
31. Proftia, "Security+ SY0-801 (V8) Exam Guide" (secondary). https://proftia.com/blog/comptia-security-plus-sy0-801-exam-guide.html. Nov 2026. Domain weights and the exam format; informed A10 and A12 item 5.
32. ISC2, "Frequently Asked Questions". https://www.isc2.org/Frequently-Asked-Questions. n.d. One Million Certified codes must be used by 31 December 2026; enrolment ended on 20 May 2026; informed A10 and A12 item 6.
33. ISC2, "ISC2 Provided 1 Million People Globally with Free Access to the CC Certification". https://www.isc2.org/Insights/2026/04/one-million-certified-cyber-conclusion. Apr 2026. The free programme concluded; informed A10.
34. CyberExperts, "ISC2 CC exam" (secondary). https://cyberexperts.com/isc2-cc-exam/. 2026. A new CC outline from 1 September 2026; informed A10 and A12 item 6.
35. CyberExperts, "OSCP exam" (secondary). https://cyberexperts.com/oscp-exam/. Dec 2026. Scaled scoring (100 to 500, pass at 400) for exams from 1 December 2026; informed A10 and A12 item 8.
36. CyberSecurityGuide, "OSCP+" (secondary). https://cybersecurityguide.org/programs/cybersecurity-certifications/oscp/. Dec 2026. Exam and renewal costs; informed A10.

## Incidents, tools and platforms

37. Aqua Security, "Trivy ecosystem supply chain temporarily compromised" (GHSA-69fq-xp46-6x23). https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23. Mar 2026. 19 March 2026, malicious v0.69.4 and force-pushed `trivy-action` and `setup-trivy` tags; informed 10.2, 11.1 and A12 item 12.
38. SafeDep, "Trivy Supply Chain Compromise: What Happened, What Was Stolen, and How to Respond". https://safedep.io/trivy-teampcp-supply-chain-compromise/. Mar 2026. The misconfigured `pull_request_target` workflow as the entry point and the impact window; informed 11.1 and 11.3.
39. The Hacker News, "Trivy Hack Spreads Infostealer via Docker, Triggers Worm and Kubernetes Wiper". https://thehackernews.com/2026/03/trivy-hack-spreads-infostealer-via.html. Mar 2026. The follow-on npm worm; informed 11.1.
40. Sysdig, "TeamPCP expands: supply chain compromise spreads from Trivy to Checkmarx GitHub Actions". https://www.sysdig.com/blog/teampcp-expands-supply-chain-compromise-spreads-from-trivy-to-checkmarx-github-actions. 2026. Spread to other actions; informed 11.1.
41. Inside Java, "Post-Quantum Hybrid Key Exchange for TLS 1.3". https://inside.java/2026/02/17/tls-post-quantum-hybrid-key-exchange/. 17 Feb 2026. JEP 527 integrated into JDK 27; informed 4.5 and A12 item 13.
42. Inside Java, "JDK 27: Post-Quantum Hybrid Key Exchange for TLS 1.3" (quality heads-up). https://inside.java/2026/05/17/quality-heads-up/. 17 May 2026. X25519MLKEM768 offered by default alongside x25519; informed 4.5 and widget 6.
43. Wazuh, "Wazuh 5.0.0 release notes". https://documentation.wazuh.com/current/release-notes/release-5-0-0.html. Dec 2026. New architecture, Wazuh Common Schema and detection in the indexer; informed 14.1, A7 and A12 item 11.
44. Semgrep docs, "Compare Semgrep to Opengrep". https://semgrep-ee9d73d8.mintlify.app/faq/comparisons/opengrep. 2026. Opengrep as a fork of Semgrep CE sharing the rule syntax; informed 10.1.
45. Semgrep, "Important updates to Semgrep OSS". https://semgrep.dev/blog/2024/important-updates-to-semgrep-oss/. Dec 2024. The rename to Community Edition and the feature split; informed 10.1.
46. Code Intelligence, "Jazzer" repository and releases, and OSS-Fuzz issue 11652 ("Jazzer open source project has been discontinued"). https://github.com/CodeIntelligenceTesting/jazzer/releases and https://github.com/google/oss-fuzz/issues/11652. Releases in 2026 (v0.30.0 in February); the issue dates from March 2024. Jazzer's open-source status changed and must be rechecked; informed 10.5 and A12 item 11.
47. OWASP, "Juice Shop v20.0.0". https://owasp.org/blog/2026/05/13/juice-shop-v20.html. 13 May 2026. Current major version for the labs; informed A7.
48. WebGoat, "Releases". https://github.com/WebGoat/WebGoat/releases/latest. 2026 (v2026.5). Current WebGoat version; informed A7.

## Job postings

49. Indeed India, "Application Security Engineer" (Bengaluru). https://in.indeed.com/viewjob?jk=bc83570d4f3f8fe8. Nov 2026. OWASP Top 10, Burp Suite, SAST and DAST, code review and threat modelling; informed A4.
50. Indeed India, "Software Development Engineer 3, AI and Application Security". https://in.indeed.com/viewjob?jk=4d8db0020548ec39. Dec 2026. Development experience and LLM engineering preferred over pentest experience alone; informed A4.
51. Jobaaj, "Skyhigh Security: Senior Security Engineer, Bengaluru". https://www.jobaaj.com/job/skyhigh-security-senior-security-engineer-bengaluru-bangalore-karnataka-6-to-8-years-2365959. Dec 2026. Pipeline controls, LLM guardrails, cloud threat models and AI coding-assistant policies; informed A4.
52. Built In, "Senior Application Security Engineer, AI Agents (Healthcare)". https://builtin.com/job/senior-application-security-engineer-ai-agents-healthcare/13090257. Dec 2026. Pen testing, code and architecture review, CI/CD scanning and LLM agent risks; informed A4 and M15.

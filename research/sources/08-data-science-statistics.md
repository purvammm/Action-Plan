# Sources: 08 · Data Science and Statistics: Experiments, Causal Inference and Product Analytics

Sources consulted while writing [`prompts/08-data-science-statistics.md`](../../prompts/08-data-science-statistics.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted 23 December 2026. "Date" is the date shown on the page or in the search listing; "n.d." means none was shown. Secondary sources are marked; their facts are in A12 for checking against the official page.

## Runtimes and libraries

1. Pyodide, "Packages built in Pyodide" (stable docs, version 314.0.8). https://pyodide.org/en/stable/usage/packages-in-pyodide.html. n.d. Bundled NumPy 2.4.6, pandas 3.0.2, SciPy 1.18.0, statsmodels 0.14.6, patsy 1.0.2, matplotlib 3.10.8, scikit-learn 1.8.0, Polars 1.33.1 and DuckDB 1.5.1; no seaborn, DoWhy or numba. Informed A7 in-browser rules, A12 item 1 and A13.
2. Pyodide, "Change Log". https://pyodide.org/en/stable/project/changelog.html. 13 Nov 2026 (314.0.8). Current release and its iOS Safari stack-switching fix. Informed A7 and A12 item 1.
3. Pyodide documentation (latest). https://pyodide.org/en/latest/. n.d. 314.1.0.dev0 in development; scientific packages ported. Informed A12 item 1.
4. sql.js, "Releases". https://github.com/sql-js/sql.js/releases. n.d. v1.17.0 latest; v1.16.0 moved to SQLite 3.54.1, added native maths functions and deprecated legacy functions (`median`, `stdev`, `variance`); v1.15.0 added single-file inline builds. Informed A7, A12 item 2 and A13.
5. sql.js, "documentation_index.md". https://github.com/sql-js/sql.js/blob/master/documentation_index.md. n.d. The `sql-wasm-inline.js` build. Informed A7.
6. pandas, "Release notes" (3.1.2 documentation). https://pandas.pydata.org/docs/whatsnew. 30 Nov 2026 (listing). 3.1.0 released 22 Oct 2026, plus the 3.0.x patch series. Informed A7 and A12 item 3.
7. pandas, "What's new in 3.0.0 (January 21, 2026)". https://pandas.pydata.org/docs/dev/whatsnew/v3.0.0.html. 21 Jan 2026. Removed deprecations and the upgrade path through 2.3. Informed 1.3 and A12 item 3.
8. pandas, "What's new in 3.0.6 (September 17, 2026)". https://pandas.pydata.org/pandas-docs/stable/whatsnew/v3.0.6.html. 17 Sep 2026. First pandas release generally compatible with Python 3.15. Informed A7 and A12 item 5.
9. Polars, "Releases". https://github.com/pola-rs/polars/releases. n.d. Python Polars 2.2.0 latest; 2.0.0 turned on out-of-core execution by default and deprecated `cut`/`qcut`. Informed 1.3, A7 and A12 item 4.
10. OpenTeams engineering blog, "What's New in Polars 2.0: Streaming by Default and Stricter Types" (secondary). https://openteams.com/engineering-blog/polars-2-whats-new/. 12 Oct 2026. Polars 2.0 release date, 6 Oct 2026. Informed A12 item 4.
11. statsmodels, "Release 0.15.0". https://www.statsmodels.org/stable/release/version0.15.0.html. 27 Aug 2026. SPEC 7 `rng` keyword replacing `seed` and `random_state`, which now raise FutureWarnings. Informed A7 and A12 item 6.
12. statsmodels, "Installing" (development docs). https://www.statsmodels.org/devel/install.html. n.d. Supports Python 3.10 to 3.15, including free-threaded builds. Informed A7.
13. Python, "Python 3.15.0 (final) is here!". https://blog.python.org/2026/10/python-3150-final-is-here/. 9 Oct 2026. Current major Python release. Informed A7 and A12 item 5.
14. Python documentation, "What's new in Python 3.15". https://docs.python.org/el/dev/whatsnew/3.15.html (Greek-language mirror of the English page). 9 Oct 2026. UTF-8 as the default encoding, lazy imports. Informed 1.2 and A12 item 5.
15. Python, "Python 3.15.3 and 3.14.11 are out". https://blog.python.org/2026/12/python-3153-31411/. 8 Dec 2026. Current maintenance releases of 3.14 and 3.15. Informed A7.
16. Streamlit, "Release notes". https://docs.streamlit.io/develop/quick-reference/release-notes. 1 Dec 2026. Version 1.68.0 is the latest. Informed A7 and A12 item 11.
17. marimo, documentation home. https://docs.marimo.io/. 19 Dec 2026. Reactive notebooks stored as pure Python and runnable as scripts. Informed 1.2 and A7.
18. Nixtla, "StatsForecast" documentation and model pages. https://nixtlaverse.nixtla.io/statsforecast/index.html. 8 Apr 2026. AutoARIMA, AutoETS, AutoTheta and AutoCES for many series. Informed 10.2 to 10.4, A7 and A12 item 7.
19. Meta, "prophet" repository README. https://github.com/meta/prophet. 5 Dec 2026. Maintenance mode since v1.4.0, bug fixes only. Informed 10.4, A7 and A12 item 7.
20. Hyndman and Athanasopoulos, "Forecasting: Principles and Practice, the Pythonic Way". https://otexts.com/fpppy/. 30 Nov 2026 (listing). Free Python edition, chosen as the forecasting reference. Informed M10 references and A12 item 7.
21. PyWhy, "DoWhy documentation". https://www.pywhy.org/dowhy/main/. 7 Dec 2026. Effect estimation, refuters and graphical causal models. Informed 8.5, 8.6 and A12 item 8.
22. py-econometrics, "pyfixest" repository. https://github.com/py-econometrics/pyfixest. 2026. Fixed-effects regression and event-study tools in Python. Informed 9.2, A7 and A12 item 8.
23. Carlos Mendez, "Introduction to Difference-in-Differences (DiD) in Python" (secondary tutorial). https://carlos-mendez.rbind.io/tutorials/python_did101/. 7 Dec 2026. A current Python DiD workflow with PyFixest and modern staggered estimators. Informed 9.1 and 9.2.

## Experimentation platforms

24. GrowthBook documentation, "Sequential testing". https://docs.growthbook.io/statistics/sequential. 6 Nov 2026. Sequential testing as the frequentist answer to peeking. Informed 6.7 and 7.4.
25. GrowthBook, "Experimentation and A/B testing platform". https://www.growthbook.io/products/experimentation. n.d. Bayesian and frequentist engines, CUPED, post-stratification, SRM detection and bandits. Informed 6.7 and A12 item 9.
26. GrowthBook blog, "GrowthBook 5.1". https://www.growthbook.io/blog/growthbook-version-5-1. 17 Nov 2026. Current major version and contextual bandits. Informed A12 item 9.
27. Statsig blog, "Statsig is joining OpenAI" (with a later editor's note). https://statsig.com/blog/openai-acquisition. 12 Aug 2026 (listing). Note that Amplitude acquired Statsig on 5 May 2026. Informed A12 item 9.
28. GeekWire, "OpenAI acquires Statsig for $1.1B". https://www.geekwire.com/2025/openai-acquires-statsig-for-1-1b-names-ceo-to-key-exec-role-in-surprise-exit-for-seattle-area-unicorn/. 2025 (per URL). The 2025 acquisition. Informed A12 item 9.
29. Statsig blog, "Why Datadog bought Eppo for $220M". https://statsig.com/blog/datadog-acquires-eppo. 3 May 2025. Datadog's acquisition of Eppo. Informed A12 item 9.

## Privacy law (India)

30. Qodequay, "DPDPA Compliance Timeline: Phase 1, 2, 3 Deadlines Explained" (secondary). https://www.qodequay.com/dpdpa-compliance-timeline-phases-deadlines. 14 Oct 2026. Phase 2 (consent managers) on 13 Nov 2026; Phase 3 (notices, consent, safeguards, breach reporting, retention, children's data) on 13 May 2027. Informed 12.4 and A12 item 10.
31. Legal500, "The Digital Personal Data Protection Consent Manager Framework" (secondary). https://www.legal500.com/intelligence/india/privacy/the-digital-personal-data-protection-consent-manager-framework-what-data-fiduciaries-must-do-before-the-november-2026-deadline. 27 Oct 2026. The consent-manager phase. Informed A12 item 10.
32. Legal500, "Technology Law Updates November 2026" (secondary). https://www.legal500.com/intelligence/india/technology/technology-law-updates-november-2026. 25 Nov 2026. MeitY's consent-manager portal and full obligations from 13 May 2027. Informed A12 item 10.
33. NHIMG, "DPDP Act 2023 and Rules 2025" (secondary). https://nhimg.org/india-dpdp-act-guide. 24 Oct 2026. Rules notified 13 Nov 2025 with an 18-month phase-in. Informed A12 item 10. MeitY's official text was not fetched; A12 item 10 asks the builder to check it.

## Job postings and interview reports

34. Indeed India, "Product Data Scientist jobs in Bengaluru". https://in.indeed.com/q-product-data-scientist-l-bengaluru,-karnataka-jobs.html. n.d. Python or R, SQL, dashboards and BI tools. Informed A4.
35. Built In, "Data Scientist Associate, JPMorganChase" (Bengaluru). https://builtin.com/job/data-scientist-associate/13802629. 19 Dec 2026. Hypotheses from business questions, A/B evaluation, communication with non-technical stakeholders. Informed A4.
36. RevOps Careers, "Data Scientist II, Hotels.com Loyalty Analytics" (Expedia Group, Bengaluru). https://revopscareers.com/job/expedia-group-data-scientist-ii-hotelscom-loyalty-analytics-bengaluru-karnataka-india/. 14 Dec 2026. SQL, Python or R, statistical inference and A/B testing. Informed A4.
37. Built In, "Data Scientist (Analytics) L24, eBay". https://builtin.com/job/data-scientist-analytics-l24/11014906. 4 Sep 2026. A/B tests, causal inference, dashboards and instrumentation quality. Informed A4.
38. StepStone, "Data Scientist jobs in Berlin". https://www.stepstone.de/jobs/data-scientist/in-berlin. 14 Dec 2026. SQL, Python or R and practical statistics required. Informed A4.
39. WeAreDevelopers, "Senior Data Scientist, Marketing Measurement and Causal Inference" (Flix). https://www.wearedevelopers.com/jobs/ext/5247474-senior-data-scientist-marketing-measurement-causal-inference. n.d. Causal measurement and experiments for marketing budgets. Informed the A4 titles and 9.5.
40. Glassdoor, "Data scientist jobs in Germany, December 2026". https://www.glassdoor.com/Job/germany-data-scientist-jobs-SRCH_IL.0,7_IN96_KO8,22.htm. Dec 2026. Advanced SQL on warehouse data. Informed A4.
41. Techscreen, "Data Scientist Interview Questions and Prep Plan for 2026". https://techscreen.app/articles/data-scientist-interview-guide-2026. 21 Sep 2026. Five buckets: SQL, statistics and probability, A/B testing, product sense, ML concepts. Informed A4 and A10.
42. Interview Query, "Google Data Scientist Interview Guide 2026". https://www.interviewquery.com/guides/google-data-scientist. 23 Nov 2026. SQL written in a shared document; A/B questions on sample size, seasonality, SRM, novelty and conflicting metrics. Informed A4 and A10.
43. Codemia, "OpenAI Data Scientist Interview Guide (2026)". https://codemia.io/guides/openai-data-scientist. n.d. SQL and Python screen, take-home, product and experimentation case. Informed the A10 mock formats.
44. DataInterview, "Stripe Data Scientist Interview". https://www.datainterview.com/blog/stripe-data-scientist-interview. 26 Oct 2026. Experiment design, causal scoping and written findings outweigh modelling. Informed M12 and A10.
45. DataInterview, "Product Data Scientist Interview Prep (2026)". https://www.datainterview.com/blog/product-data-scientist-interview-prep. 16 Mar 2026. CUPED, sequential testing and causal inference as the core technical bar. Informed M7 and A10.
46. Interview Query, "Swiggy Data Scientist Interview Guide 2026". https://www.interviewquery.com/guides/swiggy-data-scientist. 1 Dec 2026. Reported rounds of SQL, ML and probability, and a case study; one report includes DSA. Informed A3, A4 and A10.
47. Interview Query, "Meesho Data Scientist Interview Guide 2026". https://www.interviewquery.com/guides/meesho-data-scientist. 3 Dec 2026. A coding-heavy first round mixing DSA, SQL, statistics and ML basics. Informed A3 and A4.
48. Interview Query, "Flipkart Data Scientist Interview Guide 2026". https://www.interviewquery.com/guides/flipkart-data-scientist. 6 Dec 2026. An ML-heavy loop, which confirmed the boundary with the ML course. Informed A2 and A4.

## Pack research

49. Pack research notes, `research/skills-research.md` (sections 4.12 and the ranking table). Local file. 23 Dec 2026. Pay and demand rationale (AmbitionBox via Masai School; WEF Future of Jobs 2027) and the advice to scope the course to statistics and experimentation. Informed A1 to A4.

## Standard texts named for lesson references (from prior knowledge, not re-checked online)

50. Kohavi, Tang and Xu, "Trustworthy Online Controlled Experiments" (Cambridge University Press, 2020). Experiment design, SRM, Twyman's law. Informed M6 and M7.
51. Deng, Xu, Kohavi and Walker, "Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data" (WSDM 2013). CUPED. Informed 7.3.
52. Fabijan et al., "Diagnosing Sample Ratio Mismatch in Online Controlled Experiments" (KDD 2019). SRM causes. Informed 6.5.
53. Johari, Koomen, Pekelis and Walsh, "Always Valid Inference" (Operations Research, 2022). mSPRT and always-valid p-values. Informed 7.4.
54. Wasserstein and Lazar, "The ASA Statement on p-Values" (The American Statistician, 2016). Informed 4.4.
55. Hernán and Robins, "Causal Inference: What If"; Cunningham, "Causal Inference: The Mixtape"; Huntington-Klein, "The Effect". Free causal-inference texts. Informed M8 and M9.
56. Callaway and Sant'Anna (Journal of Econometrics, 2021) and Abadie, Diamond and Hainmueller (JASA, 2010). Staggered DiD and synthetic control. Informed 9.2 and 9.5.

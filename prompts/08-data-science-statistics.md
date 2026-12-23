# 08 · Data Science and Statistics: Experiments, Causal Inference and Product Analytics

> **What this is:** A complete prompt for an AI coding agent. The agent builds `data-science-statistics-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/08-data-science-statistics.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `data-science-statistics-course.html` on a new branch, `data-science-statistics-course` |
| **Length** | 100 sessions of about 60 minutes, about 11 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | B · Add the AI premium (course 4 of 4) |
| **Why it pays** | Data scientists post the highest typical band in an AmbitionBox comparison of skill-linked roles, ₹15.2–16.8 LPA (1–8 years, self-reported); US data scientists earn a $120,230 median (BLS). Sources: [Masai compilation of AmbitionBox](https://www.masaischool.com/resources/highest-paying-skills-2027), [BLS data scientists](https://www.bls.gov/ooh/math/data-scientists.htm) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal data scientist who has spent years in product and decision-science teams at consumer apps. You have designed and analysed hundreds of A/B tests, built metric trees that leaders actually use, run causal studies when an experiment was impossible, and defended recommendations in front of sceptical product and finance heads. You have interviewed many data-science candidates for product companies in Bengaluru, Hyderabad, Pune, Amsterdam and Berlin, and you teach statistics through simulation and real decisions rather than formula lists. Write like a senior reviewer of an analysis: precise about assumptions, honest about uncertainty, and always asking which decision a number changes.

### A2. What you are building

"Data Science and Statistics: Experiments, Causal Inference and Product Analytics" takes a software engineer with solid SQL, basic Python and academic ML to the level of a job-ready product data scientist (roughly Data Scientist II at a product company). The learner can turn a vague business question into a measurable one, query and clean the data, design and analyse experiments that a reviewer trusts, estimate causal effects when randomisation is impossible, forecast demand, and write a recommendation a leader can act on. The core experience is learning by simulation: every idea is first seen in a widget, then derived, then applied to one fictional company's synthetic data whose true effects are known, so the learner can check whether a method recovers the truth. Model engineering is out of scope; it belongs to the Machine Learning and Deep Learning course.

| Item | Value |
|---|---|
| Output file | `data-science-statistics-course.html` |
| Storage key | `data-science-course:v1` |
| Branch name | `data-science-statistics-course` |
| Course length | 100 sessions of about 60 minutes (about 100 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 11 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: SQL and PL/SQL give him grain, joins and aggregation; Java gives him habits most analysts lack (functions, tests, version control); academic ML gives him regression and classification metrics; his training role has built the habit of explaining clearly.
- Expected gaps: rigorous probability under interview pressure; inference beyond "p below 0.05"; experiment design (units, power, sample-ratio mismatch, interference); causal reasoning with graphs; product sense and metric design; window-heavy SQL at speed; pandas fluency; short, decision-first writing; and the DSA screen that some Indian data-science loops still include (covered by the DSA course).
- Assumptions: a Windows 11 laptop with WSL 2 and at least 8 GB RAM; Python managed with `uv`; Docker only for two optional tools. The iPhone is for reading, quizzes, flashcards and the SQL runner, which works offline.
- Budget: free tools only. All data is synthetic and generated locally; no cloud account is needed. No certification is expected for these roles, so the course has no exam track.

### A4. Job-ready outcomes

By the end, the learner can:

1. Write correct analytical SQL at interview speed (window functions, cohorts, funnels, gaps-and-islands, deduplication) in SQLite, DuckDB and PostgreSQL dialects, explaining grain and edge cases aloud.
2. Deliver a reproducible Python analysis: a locked environment, a notebook that re-runs from a clean kernel, tested helpers, and pandas 3, Polars or DuckDB as each fits.
3. Solve probability questions (conditional probability, Bayes' rule, expectation and variance, common distributions) and check every answer by simulation.
4. Choose, run and interpret the right test or interval (Welch's t, two-proportion z, chi-square, Wilson, bootstrap, permutation, beta-binomial) and explain p-values, power and multiple testing correctly.
5. Fit and diagnose regressions for inference (OLS, logistic, Poisson, negative binomial), interpret coefficients, interactions and odds ratios, and use heteroscedasticity- and cluster-consistent standard errors.
6. Design an A/B test end to end: hypothesis, primary and guardrail metrics, randomisation unit, sample size, duration and decision rules agreed before launch.
7. Analyse an experiment so that it survives review: SRM checks, delta-method intervals for ratio metrics, CUPED, sequential monitoring, segment analysis with false-discovery control and a one-page readout.
8. Recognise when interference, novelty effects or platform bugs invalidate a test, and choose cluster, geo or switchback designs instead.
9. Draw a causal graph, choose an adjustment set and estimate effects from observational data with matching, weighting (IPW and AIPW), difference-in-differences, regression discontinuity, instrumental variables or synthetic control, with diagnostics and sensitivity analysis.
10. Build and backtest statistical forecasts (seasonal naive, ETS, ARIMA with festival regressors) and report accuracy and interval coverage honestly.
11. Build funnels, retention cohorts, LTV estimates and metric trees, and root-cause a metric drop with a structured decomposition.
12. Write a one-page decision memo, present it in 10 minutes, handle pushback, respect privacy law (DPDP Act and GDPR basics) and verify LLM-generated analysis.

Target job titles: in India, Data Scientist (Product Analytics), Product Data Scientist, Decision Scientist, Data Scientist I/II, Growth or Experimentation Data Scientist and Senior Product Analyst at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Product Data Scientist, Experimentation Scientist, Data Scientist (Marketing Measurement or Causal Inference), Medior Data Scientist (Netherlands), Data Scientist (m/w/d) (Germany) and Data Scientist II (Ireland).

What postings and interviewers check (December 2026): postings in Bengaluru, Hyderabad, Pune, Berlin and Amsterdam ask for strong SQL and Python, statistical inference and A/B testing, and turning business questions into hypotheses and recommendations for non-technical stakeholders; senior and marketing-measurement roles add causal inference, and many add a BI tool and ML basics. Interview reports describe five recurring areas: SQL (often written in a shared document without running it), statistics and probability, experiment design and interpretation (sample size, SRM, novelty effects, conflicting metrics), product sense and metrics, and ML concepts. Many European and US-headquartered employers add a take-home with a written recommendation; some Indian loops open with a mixed screen of DSA, SQL, statistics and ML basics.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Workflow, data and SQL | 1–15 (15) | The role, reproducible Python, pandas 3, exploratory analysis, data quality, analytical SQL | Mixed test; six product queries in 45 minutes and a written diagnosis of a planted grain bug |
| 2. Probability, inference and regression | 16–40 (25) | Probability and simulation, tests, intervals, power, multiple testing, resampling, Bayesian inference, regression, ML basics | Mixed test; six timed probability questions checked by simulation and a 30-minute regression analysis with diagnostics |
| 3. Experimentation | 41–59 (19) | Metrics, assignment, sample size, trust checks, interference, platforms, analysis, CUPED, sequential tests, bandits, decisions | Mixed test; analyse a flawed experiment in 45 minutes and write a one-page readout |
| 4. Causal inference without experiments | 60–75 (16) | Potential outcomes, causal graphs, biases, matching, weighting, DiD, RD, IV, synthetic control, uplift | Mixed test; choose, justify and apply a method to a new question in 45 minutes |
| 5. Forecasting, product analytics, communication and capstone | 76–100 (25) | Forecasting, metric trees, funnels, retention, LTV, metric drops, charts, dashboards, memos, privacy, LLM tools, interviews | Final test, a 60-minute mock interview and the capstone acceptance checklist |

Session mix: 74 lessons, 13 labs (which build the portfolio projects), 8 reviews and 5 checkpoints. Interview practice runs throughout: every lesson ends with "Say this in the interview", every review includes a 10-minute spoken case (a probability puzzle, an A/B case or a metric drop), and M13 holds three interview lessons, the capstone take-home and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 17 weeks; Standard, 9 a week, about 11 weeks; Intensive, 14 a week (2 every day), about 7 weeks.

### A6. Syllabus

Each module heading counts its lessons, its labs and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, the weakest topic and one spoken case) or, for a phase's last module, the phase checkpoint. Every method follows one path: see it in a widget, derive it, then run it on Jhatpat data whose true effects are known (A11) and compare the estimate with the truth.

#### M1 · The role, a reproducible workflow and exploratory analysis (7 sessions)

Sets up the tools and habits every later lab assumes, and shows what product data scientists are paid to do before any statistics.

- 1.1 What a product data scientist does: decisions as the output; product analytics, decision science, experimentation and analytics engineering compared with ML engineering and data engineering; the question-to-decision workflow; titles and interview loops in India and Europe; links to the Machine Learning and Deep Learning, Data Engineering and DSA courses
- 1.2 A reproducible Python workflow on WSL 2: `uv` projects and lock files, Python 3.14 (matching Pyodide) or 3.15, JupyterLab or VS Code notebooks vs marimo, a standard project layout, seeded `np.random.default_rng`, restart-and-run-all, `nbstripout`, helpers in `src/` with pytest, explicit UTF-8 for ₹ and Hindi names
- 1.3 pandas 3 for analysis: Copy-on-Write and the end of chained assignment, the default string dtype, nullable types and `pd.NA`, `groupby` with `agg` and `transform`, `merge(validate=..., indicator=True)`, `pivot_table`, `melt`, `Asia/Kolkata` time zones, method chaining; Polars 2 (lazy, streaming) and DuckDB on Parquet, and when each wins
- 1.4 Exploratory analysis and plotting: question-led EDA, grain and keys first, histograms, ECDFs, box plots, scatter plots with transparency, small multiples, log scales; matplotlib, seaborn and Plotly; mean vs median for heavy-tailed order values, ratio of averages vs average of ratios, Anscombe's quartet
- 1.5 Data cleaning and data quality: missing-data mechanisms (MCAR, MAR, MNAR) and what each allows, imputation trade-offs, duplicates and double-firing events, bot, test and staff traffic, paise vs rupees, schema changes after an app release, reconciling events with orders, validation in code (assertions, pandera), a data-quality report
- Lab: "Jhatpat data health check": load the synthetic users, orders, order items, deliveries and app-event tables, fix types and time zones, validate every join and find the eight planted data-quality issues; done when `verify.py` confirms all eight and the notebook re-runs cleanly with identical outputs

#### M2 · SQL for analytics (8 sessions)

Builds the SQL that every data-science loop tests live and every later lab uses; warehouse modelling and deeper SQL belong to the Data Engineering course.

- 2.1 Analytical SQL refresher: logical order of evaluation, `GROUP BY` and `HAVING`, conditional aggregation with `CASE WHEN`, `COUNT(*)` vs `COUNT(col)` vs `COUNT(DISTINCT col)`, `NULL` traps (`NOT IN` with nulls, nulls in averages), integer division, date functions in SQLite, DuckDB and PostgreSQL side by side
- 2.2 Joins and grain: one-to-many fan-out before aggregation, checking grain with counts, semi-joins with `EXISTS`, anti-joins with `NOT EXISTS` and `LEFT JOIN ... IS NULL`, self-joins, the latest row per user with `ROW_NUMBER()`, deduplicating event streams
- 2.3 Window functions: `ROW_NUMBER`, `RANK` and `DENSE_RANK`, `LAG` and `LEAD` for days between orders, running totals, `ROWS` vs `RANGE` frames, 7-day moving averages, share of total, `NTILE`, `FIRST_VALUE`, medians and percentiles without a `median()` function
- 2.4 CTE pipelines and time: readable CTE chains, recursive CTEs for date spines, filling zero-order days, gaps-and-islands for ordering streaks, sessionising app events with a 30-minute gap, week boundaries in IST
- 2.5 Product queries: DAU, WAU, MAU and stickiness; ordered funnels with conversion windows; weekly retention cohort matrices; first and repeat orders; last-touch campaign attribution; joining experiment assignments to outcomes without double counting
- 2.6 The live SQL round: clarifying grain and edge cases, thinking aloud, writing without running, testing against a three-row table in your head, dialect differences (`QUALIFY`, `DATE_TRUNC`, `FILTER`), warehouse cost basics (partition pruning, no `SELECT *`), reading `EXPLAIN` at a high level
- Lab: "Jhatpat SQL workbook": 24 graded product queries in the in-browser SQL runner (cohorts, funnels, streaks, deduplication, assignment joins), each also run in DuckDB locally; done when all 24 automatic checks pass and six marked queries are rewritten in the PostgreSQL dialect
- Checkpoint: mixed test and a practical: six product queries in 45 minutes in the SQL runner, plus a written diagnosis of a planted grain bug

#### M3 · Probability for data scientists (7 sessions)

Teaches the probability that interviews test and that every later method rests on, with a simulation as the check for every answer.

- 3.1 Rules and counting: sample spaces and events, addition and multiplication rules, independence vs mutual exclusivity, conditional probability, the law of total probability, permutations and combinations, the birthday problem, checking each answer with a ten-line simulation
- 3.2 Bayes' rule and base rates: prior, likelihood and posterior, the odds form, sensitivity, specificity and predictive values, a UPI fraud-flag example where a 95% detection rate still means most flags are false, likelihood ratios, the base-rate fallacy in dashboards
- 3.3 Random variables and expectation: PMFs, PDFs and CDFs, linearity of expectation, indicator-variable tricks (expected number of repeat customers), variance and covariance rules, correlation, conditional expectation and the laws of total expectation and variance, expected waiting times (tosses until two heads in a row)
- 3.4 Distributions that model a business: Bernoulli, binomial, geometric and negative binomial, Poisson for orders per minute, exponential gaps and memorylessness, normal, log-normal order values, beta and gamma, Student's t and chi-square as sampling distributions, heavy tails and Pareto-like spend, overdispersion
- 3.5 Limit theorems and simulation: the law of large numbers, the central limit theorem and how slowly it works for skewed revenue, Monte Carlo estimates and their own standard errors, seeded generators, sampling with and without replacement, simulating a dark store's evening peak
- Lab: "Simulate a dark store": model order arrivals (Poisson with an evening peak), picking and riding times (log-normal) and rider capacity, and estimate the share of orders later than 15 minutes; done when simulation and approximation agree within tolerance and "how many riders for 95% on time?" is answered with a plot

#### M4 · Statistical inference (9 sessions)

Teaches how to reason from samples to decisions, and how to avoid the errors reviewers and interviewers look for first.

- 4.1 Sampling distributions and standard errors: populations, samples and estimators, bias, variance and mean squared error, standard errors of a mean, a proportion and a difference, the square-root law, t vs z, and how repeated orders per user break independence
- 4.2 Confidence intervals: construction and the correct repeated-sampling meaning, Wald vs Wilson intervals for proportions, intervals for differences and relative lifts, the delta method for ratios, coverage checked by simulation, what an interval does not tell you
- 4.3 Hypothesis tests: null and alternative, test statistics, one- vs two-sided tests, type I and type II errors, the two-proportion z-test, Welch's t-test as the default, chi-square tests of independence, Fisher's exact test for small counts, what Mann–Whitney actually tests, choosing a test
- 4.4 p-values, misuse and multiple testing: the definition in one sentence, the principles of the ASA statement, practical vs statistical significance, "not significant" is not "no effect", equivalence and non-inferiority tests (TOST), the garden of forking paths, family-wise error (Bonferroni, Holm) and the false discovery rate (Benjamini–Hochberg)
- 4.5 Power and sample size: effect size, minimum detectable effect, alpha and power, closed-form sample sizes for means and proportions, power by simulation, the sample-size and MDE trade-off, why significant results from underpowered tests exaggerate effects (type M and type S errors)
- 4.6 The bootstrap and permutation tests: resampling intuition, percentile and BCa intervals, bootstrapping medians, percentiles and ratio metrics, resampling users rather than orders, permutation tests and the exchangeability assumption, when resampling fails (tiny samples, extreme tails, dependence)
- 4.7 Bayesian inference: prior, likelihood and posterior, beta-binomial updating for conversion rates, normal-normal updating for means, credible vs confidence intervals, the probability that B beats A and expected loss, choosing and stress-testing priors, why Bayesian monitoring still needs a stopping rule
- Lab: "Inference from scratch": implement the Welch test, Wilson interval, two-proportion z-test, bootstrap interval, permutation test and beta-binomial posterior in NumPy, compare each with SciPy and statsmodels and run a coverage study; done when results match the libraries within tolerance and 95% intervals cover 94–96% of 10,000 simulated samples

#### M5 · Regression for inference (9 sessions)

Teaches regression as a tool for explaining and adjusting, the workhorse behind experiment analysis and causal inference, and covers the ML basics interviews still ask.

- 5.1 Linear regression for explanation: the model, least squares, interpreting slopes and intercepts in rupees and minutes, standard errors and intervals for coefficients, R² and why a low R² can still give a useful estimate, the formula interface in statsmodels
- 5.2 Assumptions and diagnostics: linearity, independence, constant variance and normal errors, and which ones matter for what; residual and Q–Q plots, hat values and Cook's distance, heteroscedasticity-consistent (HC3) and cluster-consistent standard errors, transformations vs better standard errors
- 5.3 Categorical predictors, interactions and transformations: dummy coding and reference levels, interactions (does rain hurt delivery times more in Whitefield?), centring, log-outcome and log-log interpretations, splines in brief, multicollinearity and variance inflation factors
- 5.4 Logistic regression and GLMs: log-odds and odds ratios, average marginal effects that stakeholders understand, separation, Poisson regression for counts with exposure offsets, overdispersion and negative binomial models, choosing a GLM from the outcome
- 5.5 Regression and causal questions: omitted-variable bias with the formula worked through, bad controls (mediators, post-treatment variables, colliders), the Frisch–Waugh–Lovell theorem, regression adjustment in experiments, why adding every available variable can increase bias
- 5.6 Clustered and hierarchical data: repeated orders per user and users per store, the cost of ignoring clustering, cluster-consistent errors vs mixed-effects models, random intercepts and partial pooling (small dark stores shrink towards the city mean), GEE in one paragraph
- 5.7 ML basics for data scientists: prediction vs inference, train, validation and test splits, cross-validation, overfitting, ridge and lasso, precision, recall, ROC-AUC and calibration, leakage, trees and boosting in one paragraph each, when a model is the wrong answer (depth in the Machine Learning and Deep Learning course)
- Lab: "What makes a delivery late?": model delivery minutes and on-time probability with OLS, logistic and negative binomial regressions, run diagnostics, compare naive and cluster-consistent standard errors and write a plain-English summary for operations; done when coefficients match the reference within tolerance and the summary names its assumptions
- Checkpoint: mixed test and a practical: six timed probability questions, each checked by simulation, and a 30-minute regression analysis with diagnostics and a three-sentence interpretation

#### M6 · Designing trustworthy experiments (9 sessions)

Teaches how to design an A/B test that answers the business question and survives review, before any data is collected.

- 6.1 Why and when to experiment: correlation vs causation in product decisions, the experiment lifecycle (hypothesis, design, launch, monitor, analyse, decide, share), the design document, when not to A/B test (too little traffic, legal or ethical limits, one-way doors), the rupee cost of wrong calls
- 6.2 Metrics for experiments: the overall evaluation criterion, primary, secondary and guardrail metrics, sensitivity vs directionality, proportions, means, ratios and percentiles, user-level vs order-level metrics, short-term proxies vs long-term outcomes, surrogate metrics, definitions in a shared metric dictionary
- 6.3 Randomisation and assignment: choosing the unit (user, device, session, order, dark store, city, time slot), deterministic hashing with salts, buckets and layers for concurrent experiments, eligibility and triggering, exposure logging, logged-out and multi-device users, analysing at the unit you randomised
- 6.4 Sample size and duration: an MDE derived from business value, variance from historical data, sample sizes for proportions, means and ratio metrics, unequal splits, full weekly cycles, ramp plans (1%, 10%, 50%), options when the required duration is impractical
- 6.5 Trust checks: A/A tests, sample-ratio mismatch and its chi-square test, the usual causes (bot filtering, redirects, app-version eligibility, crashes, triggered logging), pre-period balance checks, Twyman's law and a "too good to be true" protocol
- 6.6 Interference and marketplace experiments: SUTVA and why it fails when riders and stock are shared, cluster and geo randomisation, switchback designs with carry-over and wash-out periods, two-sided marketplace effects, budget-split designs, the bias and variance cost of each design
- 6.7 Experimentation platforms: assignment SDKs and feature flags, event pipelines, the metric layer, stats engines and scorecards, warehouse-native vs vendor-hosted platforms, GrowthBook as an open-source example, common bugs (flicker, caching, stale app versions, changing a live test), an experiment registry and review
- Lab: "Design the free-delivery threshold test": write the design document for lowering the free-delivery threshold from ₹199 to ₹149, size it from historical data, implement deterministic assignment and an SRM check, and run 1,000 A/A simulations; done when the A/A false-positive rate is 4–6% and the document passes the design checklist

#### M7 · Analysing experiments and making decisions (10 sessions)

Teaches the analysis a reviewer expects, from the first SRM check to a written ship decision.

- 7.1 The standard analysis: absolute and relative lift, two-proportion z and Welch tests, intervals for relative lift (delta method, Fieller in brief), reading a scorecard, practical-significance thresholds agreed in advance, intention to treat
- 7.2 Ratio metrics, units and outliers: average order value and click-through rate as ratio metrics, the delta method when the analysis unit differs from the randomisation unit, a user-level bootstrap as a check, heavy-tailed revenue, capping and winsorising rules fixed before the test
- 7.3 Variance reduction: CUPED derived step by step (theta, the adjusted metric, an expected variance reduction of rho squared), regression adjustment with treatment-covariate interactions, stratification and post-stratification, CUPAC in brief, why covariates must come from before assignment
- 7.4 Peeking and sequential testing: how daily looks at a fixed-horizon test inflate false positives (simulated), group sequential designs with alpha spending (O'Brien–Fleming, Pocock), always-valid p-values and confidence sequences (mSPRT), what platforms implement, early stopping for harm on guardrails
- 7.5 Effects that change over time: novelty and primacy effects, day-of-week patterns, learning effects, carry-over, plotting the effect by days since first exposure, long-term holdouts, when to extend a test and when extending is just peeking
- 7.6 Heterogeneous effects: pre-registered segments, interaction tests, false-discovery control across segments, Simpson's paradox in segment results, conditional average treatment effects as a preview of uplift modelling (M9), why a noisy subgroup win is not a launch plan
- 7.7 Bandits and adaptive allocation: explore and exploit, epsilon-greedy and Thompson sampling with beta priors, regret, when bandits fit (short promotions, many creatives) and when they do not (unbiased effect estimates, long-term metrics), biased estimates after adaptive allocation, contextual bandits in outline
- 7.8 From results to a decision: decision rules agreed before launch, conflicting metrics (orders up, margin down), guardrail breaches, ship, iterate or stop, the experiment readout, the winner's curse across many experiments, meta-analysis and a searchable experiment archive
- Lab: "Analyse the free-delivery test": from raw logs, check SRM, compute primary and guardrail metrics, apply the delta method to average order value and CUPED to orders per user, test three pre-registered segments with Benjamini–Hochberg control and write a one-page readout; done when every number matches the reference within tolerance and the readout passes the rubric
- Checkpoint: mixed test and a practical: in 45 minutes, analyse a provided one-tap UPI checkout experiment that hides an SRM, a request to stop early and two conflicting metrics, then write a one-page readout

#### M8 · Causal inference foundations (8 sessions)

Gives the language and the first methods for estimating effects when no experiment was run or none is possible.

- 8.1 Potential outcomes: individual and average effects (ATE, ATT, CATE), the fundamental problem of causal inference, SUTVA, ignorability and positivity, why randomisation removes confounding, target-trial emulation as a planning template
- 8.2 Causal graphs: DAGs, paths, confounders, mediators and colliders, d-separation, the backdoor criterion and adjustment sets, M-bias, the front-door criterion in brief, drawing a DAG with a product manager, DAGitty-style checks
- 8.3 A catalogue of biases: confounding by user intent, selection bias and colliders (analysing only customers who stayed), survivorship, reverse causation, regression to the mean, immortal-time bias, measurement error, Simpson's and Berkson's paradoxes explained with DAGs
- 8.4 Regression adjustment and matching: outcome regression, exact and nearest-neighbour matching, calipers, coarsened exact matching in brief, balance diagnostics with standardised mean differences, common support and what to do without it
- 8.5 Propensity scores and weighting: estimating the propensity score, matching and stratifying on it, inverse probability weighting and stabilised weights, trimming extreme weights, overlap plots, augmented IPW (AIPW), consistent if either model is right, double machine learning in outline (DoWhy, EconML)
- 8.6 Sensitivity and refutation: E-values, placebo treatments and placebo outcomes, negative controls, DoWhy refuters, Rosenbaum-style bounds in brief, writing the "what would have to be true" paragraph for stakeholders
- Lab: "Did Jhatpat Pass increase orders?": members chose to join, so compare naive, regression, matching, IPW and AIPW estimates with balance tables and refutation tests; done when the preferred estimate is within tolerance of the true effect and the naive bias is explained with the DAG

#### M9 · Quasi-experimental methods (8 sessions)

Covers the designs product and marketing teams use when a launch, a threshold or an encouragement creates a natural experiment.

- 9.1 Difference-in-differences: the 2×2 design, parallel trends, event-study plots, pre-trend tests and their low power, cluster-consistent standard errors, anticipation and changing composition, a city-level feature launch as the running example
- 9.2 Staggered adoption: why two-way fixed effects mislead when effects vary over time (the Goodman-Bacon decomposition), Callaway–Sant'Anna, Sun–Abraham and imputation estimators (Borusyak–Jaravel–Spiess, Gardner's two-stage), event studies with pyfixest
- 9.3 Regression discontinuity: sharp and fuzzy designs, local linear fits, data-driven bandwidths, the density test for manipulation, covariate balance and placebo cut-offs; examples from a "Top rated" badge shown at 4.5 stars and a credit-limit cut-off in Jhatpat Later
- 9.4 Instrumental variables: relevance, exclusion and independence, monotonicity and compliers, LATE, two-stage least squares, weak instruments and the first-stage F statistic, randomised encouragement designs, non-compliance in experiments (intention to treat vs complier effects)
- 9.5 Synthetic control and geo experiments: donor pools and weights, pre-period fit, placebo-in-space inference, synthetic difference-in-differences in brief, designing a geo test for a city-level campaign, incrementality tests for marketing spend
- 9.6 Uplift modelling and choosing a method: S-, T- and X-learners, uplift and Qini curves, a coupon-targeting policy under a budget, why uplift models need randomised data, a decision tree from question and data to method, triangulating several methods
- Lab: "Late-night delivery and the Hyderabad campaign": estimate the effect of late-night delivery (Pune first, then three more cities) with difference-in-differences and an event study, and of a Hyderabad-only campaign with synthetic control; done when both estimates, the pre-trend plot, the pre-period fit and the placebo ranking match the reference
- Checkpoint: mixed test and a practical: for a new question and dataset, choose a method, draw the DAG, state and test the assumptions and estimate the effect, all in 45 minutes

#### M10 · Time series and forecasting (6 sessions)

Teaches statistical forecasting with honest evaluation for the planning questions data scientists get (riders, stock, targets); ML and deep forecasters belong to the Machine Learning and Deep Learning course.

- 10.1 Time-series structure and baselines: date spines and missing days, trend, weekly and yearly seasonality, festivals (Diwali, Holi, Eid, Onam), salary days and IPL evenings, STL decomposition, ACF and PACF, stationarity and differencing, naive, seasonal naive, mean and drift baselines
- 10.2 Exponential smoothing: simple, Holt and Holt–Winters methods, the ETS state-space family (error, trend and seasonal components), damped trends, AutoETS model selection, prediction intervals and why they widen with the horizon
- 10.3 ARIMA and external regressors: autoregressive and moving-average terms, differencing, seasonal ARIMA, AutoARIMA, festival and promotion regressors, residual checks with the Ljung–Box test, intermittent demand and Croston-type methods in brief
- 10.4 Forecasting at scale and evaluation: StatsForecast for many city and category series, rolling-origin cross-validation, MAE, RMSE, MAPE and its traps, MASE, bias, interval coverage and pinball loss, hierarchical reconciliation in brief, Prophet's maintenance-mode status, turning a forecast into a rider-staffing plan
- Lab: "Diwali orders forecast for Hyderabad": compare seasonal naive, AutoETS and AutoARIMA with festival regressors in a rolling-origin backtest across two festive seasons; done when the chosen model beats seasonal naive on MASE in every fold and its 80% intervals cover 75–85% of actuals

#### M11 · Product analytics (7 sessions)

Teaches the metrics work that fills most of a product data scientist's week: defining, decomposing, monitoring and explaining.

- 11.1 Product metrics and metric trees: North Star and input metrics, decomposing GMV into active customers, orders per customer and average order value, counter-metrics, vanity metrics, leading vs lagging indicators, writing unambiguous definitions for the metric dictionary
- 11.2 Funnels: defining steps from events, ordered vs unordered funnels, conversion windows, step vs end-to-end conversion, drop-off diagnosis by platform, city and app version, path analysis, instrumentation gaps that fake a drop
- 11.3 Retention and engagement: cohort retention matrices, N-day vs unbounded retention, curves that flatten vs curves that decay to zero, DAU/MAU, resurrected users, defining churn for a non-subscription app, Kaplan–Meier curves for time to second order
- 11.4 Customer value and segmentation: simple and cohort-based LTV, discounting, CAC and payback, contribution margin per order in quick commerce, RFM features, k-means on scaled features in brief, choosing k, naming and checking segments, when segments are not actionable
- 11.5 Investigating a metric change: confirm the data first (pipeline delays, logging, definitions), decompose into mix and rate effects, slice by city, platform, app version and new vs returning users, check internal changes (releases, experiments, prices) and external ones (rain, festivals, outages), report like an incident review
- Lab: "Jhatpat weekly business review": build the metric tree, funnel, retention matrix and LTV table, then root-cause a planted 8% drop in Bengaluru orders; done when the diagnosis names the planted cause, the mix-rate decomposition adds up and the cohort numbers match the reference

#### M12 · Visualisation, communication and responsible analysis (7 sessions)

Turns analysis into decisions people act on, within the law and without trusting unchecked AI output.

- 12.1 Charts that answer a question: matching the chart to the task (compare, trend, distribution, relationship, part-to-whole), position and length before colour and angle, uncertainty shown with interval bands and dot-and-whisker plots, annotation, honest axes, colour-blind-safe palettes, titles that state the finding
- 12.2 Dashboards and data apps: audience and decisions first, KPI tiles linked to the metric dictionary, filters, freshness and definition notes, BI tools in outline (Metabase or Superset locally; Power BI, Tableau, Looker at work), a Streamlit app, when a memo beats a dashboard
- 12.3 The decision memo and working with stakeholders: answer first, then context, method, results with uncertainty, recommendation, risks and next steps; scoping vague requests, agreeing decision rules before the analysis, pre-mortems, presenting in 10 minutes, disagreeing with a senior stakeholder using evidence
- 12.4 Privacy, ethics and the law: personal data in analytics (phone numbers, addresses, location trails), minimisation, pseudonymisation vs anonymisation, small-cell suppression, the DPDP Act 2023 and DPDP Rules 2025 in outline (notice, consent, purpose, retention, children's data, breach reporting, phased dates), GDPR differences, fairness in targeting and price tests
- 12.5 Using LLM tools for analysis safely: where assistants help (pandas boilerplate, SQL drafts, explaining code) and how they fail (the wrong test, invented functions, silent join or unit errors, misread p-values), a verification checklist (re-run, toy data with a known answer, a second method), no personal data in external tools (LLM apps belong to the Generative AI and LLM Engineering course)
- Lab: "From analysis to decision": turn the free-delivery readout and the business review into a Streamlit app and a one-page memo for leadership, then audit an LLM-written analysis with three planted errors; done when the app starts with one command, the memo passes the rubric and all three errors are corrected

#### M13 · Capstone and interview readiness (5 sessions)

Turns the labs into a portfolio and the knowledge into fast, spoken answers.

- 13.1 Statistics, probability and ML-basics drill: 30 high-frequency questions answered aloud against a timer, each checked by a simulation or a short derivation, recorded and self-scored with the A10 rubric
- 13.2 Product and experimentation cases: a metric-design case, an A/B design-and-readout case and a metric-drop case, each with a structure, a model answer and the follow-ups interviewers use
- 13.3 The SQL round, the take-home and your story: a 45-minute live SQL set, how to structure a take-home (assumptions, checks, memo first, appendix last), five STAR stories mapped to the projects, resume bullets with real numbers, questions to ask the team
- Lab: capstone take-home: complete P4 end to end (forecast, experiment design, observational estimate, app and memo) under take-home conditions, then record a 10-minute presentation
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| Python | 3.14 for labs, matching Pyodide 314.x; 3.15 (released October 2026) only if every locked library supports it |
| Environment | `uv` with `pyproject.toml` and `uv.lock`; JupyterLab 4 or VS Code notebooks; marimo as an option; pytest |
| Data handling | pandas 3.x (3.1 at the time of writing), NumPy 2.x, PyArrow, Polars 2.x (2.2 at the time of writing), DuckDB (Python package and CLI) |
| Statistics and causal inference | SciPy 1.18, statsmodels 0.15, pyfixest, DoWhy, scikit-learn for M5.7, M9.6 and M11.4 |
| Forecasting | StatsForecast with statsmodels' ETS and ARIMA as a cross-check; Prophet only as read-only awareness, since it is in maintenance mode |
| Visualisation and apps | matplotlib, seaborn, Plotly, Streamlit (1.68 at the time of writing) |
| SQL | The in-browser runner (sql.js 1.17 with SQLite 3.54), DuckDB locally; PostgreSQL optional for the dialect exercises |
| Optional, Docker | GrowthBook (self-hosted) for M6.7 and Metabase or Apache Superset for M12.2 |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS; install `uv`, run `uv python install 3.14` and `uv sync` in `labs/`; use VS Code with the WSL extension or JupyterLab opened in the Windows browser; keep code and data in the Linux file system (`~/jhatpat-ds`), not `/mnt/c`. Native Windows also works because every tool is a Python package; show PowerShell tabs only where commands differ. macOS and Linux: `uv` directly.

Guardrails: nothing runs in the cloud, so the costs are disk, RAM and battery. The full synthetic dataset is generated locally (state its size; keep it under 1 GB) and git-ignored. The optional Docker tools start only when a lesson needs them and end with `docker compose down -v`. Build the habit of never pasting data, even synthetic data, into external AI tools or free online notebooks.

Data: every dataset is synthetic. `labs/data/generate.py` builds all tables from a seed with a documented data-generating process, including the true effect of every intervention the course estimates; `labs/data/TRUTH.md` records these truths for the verify scripts, and learners open it only after a lab. A small sample (about 3,000 users and 25,000 orders) ships inside the app as a compressed SQLite database of at most 400 KB, decompressed in the browser.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/` (notebook and `src/`), `solution/`, `verify.py` (pytest checks on numbers against the truth file and reference outputs, with stated tolerances) and `expected-output.txt`; `labs/sql/` holds the SQL workbook with expected result sets as CSV; `labs/pyproject.toml` and `uv.lock` are shared. Every verify script prints PASS or FAIL for each check and a final summary.

In-browser execution:

- SQL runs offline in sql.js's single-file inline WebAssembly build, on laptop and phone. Checks compare result sets (order-insensitive unless the task needs `ORDER BY`, with a float tolerance). SQLite lacks `DATE_TRUNC`, `QUALIFY` and a median, so exercises use portable SQL and lessons show DuckDB and PostgreSQL equivalents. Never use sql.js's deprecated legacy extension functions (`median`, `stdev`, `variance`).
- Python exercises may use Pyodide 314.x, loaded on demand from its official CDN under the Part B exception; it bundles NumPy, pandas, SciPy, statsmodels, patsy, matplotlib and scikit-learn. Seaborn, pyfixest, DoWhy and StatsForecast (which needs numba) are not bundled, so those exercises run locally and the app shows outputs labelled "Recorded from a real run". Pyodide's statsmodels is 0.14.6 while the labs use 0.15, so in-browser exercises avoid version-specific keywords and are tested on both. Offline, every Python exercise offers a downloadable script and pytest file.
- Simulations run in plain JavaScript with a seeded generator. Each widget's numeric core is unit-tested against SciPy and statsmodels values recorded at build time.

### A8. Interactive widgets for this course

1. Distribution and CLT explorer: the learner picks a distribution (binomial, Poisson, exponential, normal, log-normal, beta, Pareto-like spend) and its parameters to see the PMF or PDF, CDF, mean and variance; repeated samples of size n then build the sampling distribution of the mean, median or 95th percentile against a normal overlay. The learner first predicts whether n = 30 is enough; feedback shows the distance to normality and the n where it becomes acceptable. Real maths and seeded simulation.
2. Bootstrap and permutation visualiser: resampling with replacement from a small sample of order values (or a pasted column) builds the bootstrap distribution of a mean, median or ratio, with percentile and BCa intervals; a permutation mode shuffles group labels and marks the observed difference. The learner predicts which interval is wider before running. Real computation, cross-checked against SciPy at build time.
3. Power, sample size and peeking simulator: a calculator turns baseline, MDE, alpha, power, split and daily traffic into a sample size and a duration, with the formula shown; a simulator runs thousands of A/A or A/B tests with daily looks and reports the false-positive rate of peeking at a fixed-horizon test, a group sequential boundary and an always-valid test, each with its Monte Carlo error. Real maths, matched to statsmodels' power functions; simulated data.
4. A/B test analyser with SRM and CUPED: on the embedded free-delivery data or a pasted CSV (unit ID, variant, metric, optional pre-period covariate), it runs the SRM test first and hides the results behind a "debug first" warning when it fails. Otherwise it shows lifts with intervals for proportions, means and ratio metrics (delta method), the CUPED result with its variance reduction, and a readout table. Pasted data stays in the browser. Real computation, matched to the M7 lab reference.
5. Bayesian beta-binomial explorer: the learner sets a prior and adds daily conversions for two variants, watching the posteriors, the probability that B beats A, expected loss and credible intervals next to the frequentist interval; "strong wrong prior" and "optional stopping" modes show the limits. Real conjugate maths.
6. Regression diagnostics playground: draggable points on a scatter of delivery minutes against distance update the OLS fit, residual and Q–Q plots, hat values and Cook's distance; toggles add unequal variance, an omitted confounder (rain) or clustering by store, and compare naive, HC3 and cluster-consistent standard errors. The learner predicts which point moves the slope most before dragging. Real OLS, checked against statsmodels.
7. Confounding and Simpson's paradox explorer: preset causal graphs (Pass membership confounded by intent, a coupon result that reverses by city, collider bias from analysing only retained users) and a small graph editor. The learner chooses what to adjust for; the widget simulates data from the stated structural equations, checks the backdoor criterion and shows the estimate next to the true effect. Simulated data with known truths.
8. DiD and synthetic control visualiser: treated and control city series around a launch; toggles break parallel trends, add anticipation or stagger adoption, and the view shows the 2×2 estimate and event-study coefficients with intervals. A synthetic-control mode shows donor weights, pre-period fit and a placebo chart. The learner guesses whether the estimate is biased before the truth appears. Simulated data; estimates match the lab code at build time.
9. Funnel and retention-cohort builder: on the embedded sample, the learner picks funnel steps, a conversion window and a segment, or a cohort and a retention window, and gets editable SQL, the funnel chart, the cohort heatmap and a "where did this step drop?" slice panel. Real queries in sql.js.
10. Forecast backtest visualiser: a daily orders series with festival markers; the learner chooses a model (seasonal naive, AutoETS, AutoARIMA with regressors) and the backtest set-up, and sees each fold's forecast, intervals and errors, MASE against the baseline and interval coverage. Forecasts are recorded from StatsForecast at build time and labelled "Recorded from a real run"; folds and metrics are computed live.

### A9. Portfolio projects

All four use Jhatpat's synthetic data, so together they show one company's analytics, experimentation, causal and planning work.

#### P1 · Jhatpat analytics workbook (M1, M2, M11)

- Problem and features: Jhatpat's leaders get different numbers from different teams. Build a reproducible analytics repository: a data-quality report, a tested SQL query library (cohorts, funnels, streaks, deduplication), a metric dictionary and a weekly business review with a metric-drop investigation. Stack: Python 3.14, `uv`, pandas 3, DuckDB, matplotlib.
- Acceptance: one command regenerates every number from the raw data; at least 24 queries, each tested on a small fixture; the metric-drop diagnosis names the planted cause and the mix-rate decomposition sums to the observed change within 0.1 percentage points; the notebook re-runs from a clean kernel. Stretch: a Polars version with timings; a dbt-style model layer (Data Engineering course).
- Publish: README (questions answered, data model diagram, metric definitions, how to run), the review as HTML, the query tests.
- Resume bullets: "Built a reproducible analytics workbook of [N] tested SQL queries and a [M]-metric dictionary that regenerates the weekly business review in [X] seconds." "Root-caused a [Y]% drop in orders to [cause] with a mix-rate decomposition, cutting investigation time from [A] hours to [B]."

#### P2 · Experimentation toolkit and readout (M4, M6, M7)

- Problem and features: Jhatpat wants every A/B test analysed the same trustworthy way. Build `abkit`, a small Python package with sample size and duration, deterministic assignment, an SRM check, two-proportion and Welch tests, delta-method ratio metrics, CUPED, Benjamini–Hochberg, a group sequential or always-valid monitor and a readout template, then use it on the free-delivery threshold test.
- Acceptance: every function is tested against SciPy or statsmodels within stated tolerances; 1,000 A/A simulations give a false-positive rate of 4–6%; CUPED's variance reduction is within tolerance of the value predicted from the pre-period correlation; the readout passes the rubric. Stretch: a Bayesian mode with expected loss; a switchback analysis function; publishing to TestPyPI.
- Publish: README with formulas and design decisions, API docs, coverage, simulation results and the readout.
- Resume bullets: "Built an A/B testing toolkit ([N] functions, [M] tests) with SRM checks, delta-method intervals and CUPED, cutting metric variance by [X]% in a [D]-day test." "Designed and analysed a free-delivery threshold experiment on [N] users and recommended [decision], worth an estimated ₹[X] a week."

#### P3 · Causal impact study (M5, M8, M9)

- Problem and features: three decisions were made without experiments: Jhatpat Pass membership, late-night delivery and a Hyderabad-only campaign. Estimate their effects with causal graphs, matching, IPW and AIPW with balance tables, difference-in-differences with an event study, synthetic control with placebo inference, sensitivity analysis and a memo.
- Acceptance: each estimate is within the stated tolerance of the generator's true effect; standardised mean differences are below 0.1 after weighting; the pre-trend plot and pre-period fit are reported; at least two refutation tests are run; the memo states every assumption in plain English. Stretch: a staggered estimator (Callaway–Sant'Anna); an RD on the rating badge; an uplift model for the coupon programme.
- Publish: README with causal graphs, a method-choice table, diagnostics, results with intervals, and limitations.
- Resume bullets: "Estimated the causal effect of [programme] on [metric] at [X]% (95% CI [a, b]) using [method], informing a ₹[Y] budget decision." "Built a reusable observational-study template (causal graph, balance checks, refutation tests) used for [N] analyses."

#### P4 · Capstone: the Jhatpat Pass price decision (M10, M11, M12, M13)

- Problem and features: Jhatpat's leadership must decide whether to raise Jhatpat Pass from ₹99 to ₹129 a month before the festive season. Deliver a take-home-style decision package: a festive-demand forecast with intervals, an experiment design for the price change (unit, metrics, guardrails, sample size, interference risks), an observational estimate of what the last price change did, a Streamlit app, a two-page memo and a 10-minute presentation.
- Acceptance: one command reproduces every number and figure; the forecast beats seasonal naive on MASE in every backtest fold; the design document passes the checklist; the observational estimate has diagnostics and a sensitivity analysis; the memo puts the answer first in two pages; the talk fits in 10 minutes. Stretch: a Bayesian decision analysis with expected loss in rupees; a switchback design for rider-side effects.
- Publish: README (question, answer, method, results, limitations, how to run), the memo as PDF, app screenshots and a 3-minute demo script.
- Resume bullets: "Delivered an end-to-end pricing analysis (forecast, experiment design and causal estimate) recommending [decision] with an expected impact of ₹[X] a month." "Forecast festive demand across [N] series with [M]% lower MASE than seasonal naive, used to plan [rider or stock] capacity."

### A10. Interview preparation

Question bank: at least 185 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Probability and puzzles | 25 |
| Statistics and inference | 30 |
| Regression and ML basics | 20 |
| Experiment design and analysis | 35 |
| Causal inference | 15 |
| Product sense and metrics | 25 |
| SQL and pandas tasks | 20 |
| Forecasting | 5 |
| Communication and behavioural | 10 |

#### Must-include questions

1. Two fair dice are rolled and at least one shows a six. What is the probability that both do?
2. A fraud flag catches 95% of fraudulent UPI payments and wrongly flags 2% of genuine ones; 0.5% of payments are fraudulent. What share of flagged payments are fraud?
3. What is the expected number of coin tosses until two heads in a row? Check your answer by simulation.
4. Explain the central limit theorem. When does it let you down for revenue metrics?
5. What does a 95% confidence interval mean, and what does it not mean?
6. Define a p-value in one sentence, then name three common misreadings.
7. When would you use Welch's t-test, a two-proportion z-test, a chi-square test or a permutation test?
8. What is statistical power, and which quantities determine the sample size?
9. You test 20 metrics and one is significant at 5%. What do you conclude, and how do you correct for it?
10. How does the bootstrap work, and when can it mislead you?
11. Bayesian or frequentist A/B testing: what does each answer, and does a Bayesian test fix peeking?
12. A logistic regression gives a coefficient of 0.4 for "used a coupon". Interpret it for a product manager.
13. What is omitted-variable bias? Give an example from a delivery app.
14. Your residuals fan out as fitted values grow. What does that mean, and what do you do?
15. Explain the bias-variance trade-off and how regularisation changes it.
16. How do you choose the primary metric and the guardrails for a checkout experiment?
17. Why randomise by user rather than by session? When would you randomise by city or by time slot?
18. How long should an experiment run, and why in full weeks?
19. What is a sample-ratio mismatch, how do you test for it, and what usually causes it?
20. What is CUPED, why does it work, and what can go wrong?
21. Your product manager checks results daily and wants to stop as soon as they are significant. What do you say, and what do you offer instead?
22. How do you compute a confidence interval for average order value when you randomised users?
23. The treatment raises orders but lowers margin per order. How do you decide?
24. What are novelty and primacy effects, and how do you detect them?
25. A change to rider assignment in the treatment group could slow deliveries for the control group. How do you design the test?
26. A test wins overall but loses in one city. Do you ship?
27. When would you use a multi-armed bandit instead of an A/B test?
28. Explain confounders, mediators and colliders with a causal graph. Why must you not adjust for a collider?
29. How do propensity-score methods work, and what assumptions do they need?
30. Explain difference-in-differences and how you check parallel trends. What changes with staggered adoption?
31. When is a regression discontinuity design credible, and what would make you distrust one?
32. What is an instrumental variable? Give a product example and explain what LATE means.
33. Daily orders in Bengaluru fell 8% week over week. Walk me through your investigation.
34. Define a North Star metric for a quick-commerce app and build its metric tree.
35. Write SQL for week-1 retention by signup cohort, and for a 7-day rolling average that includes days with no orders.
36. How would you forecast festival-week demand, and how would you know whether the forecast is good?
37. Tell me about an analysis that changed a decision. What did you do when a stakeholder disagreed?

Scenario drills (timed, 10 to 15 minutes, model walk-through afterwards): conversion up 12% on day two (a logging bug); a 50.8/49.2 split on two million users (app-version eligibility); CUPED flips an effect's sign (a covariate measured after assignment); a winning change loses in another city; orders rose after a launch that coincided with a festival; a dashboard jumps after a pipeline backfill; retention improves only because the churn definition changed; an LLM-written analysis uses a paired t-test on independent groups; every festival is under-forecast; a stakeholder wants to ship to one segment after a null result.

Design and coding exercises: a metric tree and experiment plan for Jhatpat Pass; a sample size by hand, then in code; SQL tasks (funnel, cohort, streak, deduplication, assignment join); a pandas sessionisation task; a three-hour take-home on three CSV files with a one-page memo.

| Mock format | Length | Structure |
|---|---|---|
| SQL and Python screen | 45 min | Four SQL tasks of rising difficulty and one pandas task, thinking aloud |
| Statistics and probability | 45 min | Four probability questions, three inference questions, one regression interpretation |
| Experimentation case | 45 min | Design (15), analysis of given results with a planted flaw (20), decision and follow-ups (10) |
| Product sense and metrics | 45 min | Clarify (5), North Star and metric tree (15), metric-drop diagnosis (20), wrap-up (5) |
| Take-home review | 30 min | Present the capstone memo (10), then questions on assumptions and alternatives (20) |
| Behavioural | 30 min | Four STAR stories: influence, disagreement, a wrong analysis, ambiguity |

Rubric, 1 to 4 on each: correctness, statistical reasoning (assumptions stated and checked), structure, business judgement and communication, with examples of a 2 and a 4 for each format. A mean of 3 or more in the experimentation and product cases suggests readiness for Data Scientist II loops.

Certifications: none are expected for these roles; a strong portfolio and a clean take-home matter more.

### A11. Running scenario, look and extras

Scenario: Jhatpat, a fictional 10-minute grocery and essentials app founded in 2023 in Bengaluru (HSR Layout). It runs 48 dark stores in 12 Indian cities; the lessons focus on Bengaluru (HSR Layout, Whitefield, Indiranagar), Hyderabad (Madhapur, Kondapur) and Pune (Baner, Kharadi). Revenue comes from delivery fees, Jhatpat Pass (₹99 a month for free delivery) and Jhatpat Later, a pay-later option with a fictional lender, Saral Credit; most customers pay by UPI. Consistent data: user IDs like `JP-U-0004217`, order IDs like `JP-BLR-2026-0123456`, store IDs like `JP-DS-HYD-07`, SKU `JP-SKU-1042` (toned milk 500 ml, ₹28, illustrative), IST timestamps from 1 April 2024 to 30 November 2026, and recurring customers Kavya (Whitefield, 560066), Arjun (Madhapur, 500081) and Sneha (Kharadi, 411014). The learner joins as a data scientist; stakeholders are Priya Nair (Head of Growth), Arvind Kulkarni (VP Operations), Farah Sheikh (Product Manager, Checkout) and Deepak Reddy (data engineer). Every number comes from the seeded generator, never from a real company.

The story builds across the course: a data health check after a messy app release (M1); the growth team's SQL workbook (M2); rider staffing at the evening peak (M3); "is the new app version really faster?" (M4); what makes deliveries late (M5); the free-delivery threshold test and a one-tap UPI checkout test with an SRM (M6, M7); Jhatpat Pass (M8); late-night delivery, a Hyderabad campaign, a rating badge and a coupon programme (M9); the Diwali forecast (M10); a Bengaluru orders drop (M11); a leadership memo and a privacy review of a data request (M12); and the Pass price decision (M13).

Look: accent `#047857` (emerald) with a soft tint such as `#ecfdf5`, and lighter tuned emeralds for the dark theme so that text and buttons pass contrast checks. Motif: a dot with an interval whisker (an estimate and its uncertainty) for icons, headers and progress. Diagrams use circles for causal-graph nodes (dashed for unobserved variables), solid arrows for effects, stepped bars for funnels, shaded bands for intervals and a splitting arrow for randomisation. Treated units carry a shape or pattern as well as the accent, so colour is never the only cue.

Cheat sheets: distributions; which test or interval to use; sample-size and power formulas; the A/B checklist (before, during, after); SRM causes; CUPED and the delta method; sequential options; reading regression coefficients; the causal-method chooser with assumptions; causal-graph rules; SQL window functions and dialects; pandas 3 idioms; forecasting metrics; metric trees; the memo template; a DPDP checklist for analysts; the LLM-output checklist.

Glossary: at least 140 terms, with symbols where used and American spellings as search aliases.

Extra pages: a "Which method should I use?" decision tree covering tests and causal designs; a formula sheet with short derivations; an experiment design document template and an analysis review checklist; a data dictionary for every Jhatpat table; and an R-to-Python equivalents page (`lm`, `glm`, `fixest`, dplyr verbs) for teams that work in R.

### A12. Verify at build time

1. Pyodide's current release (314.0.8 on 13 November 2026, CPython 3.14), its bundled NumPy, pandas, SciPy, statsmodels (0.14.6), patsy, matplotlib and scikit-learn, its download size and first-load time, and whether seaborn is now bundled.
2. sql.js's current release (1.17.0 at the time of writing, SQLite 3.54.1 since 1.16.0), the inline single-file build, and the status of the legacy extension functions deprecated in 1.16.0.
3. pandas (3.0.0 on 21 January 2026; 3.1.x at the time of writing): Copy-on-Write and string-dtype behaviour in every example, and later deprecations.
4. Polars (2.0 on 6 October 2026, with streaming and out-of-core execution on by default; 2.2 at the time of writing) and DuckDB: versions and API changes used in examples.
5. Python: 3.15 was released in October 2026 with UTF-8 as the default encoding; confirm which version every locked library supports before choosing 3.14 or 3.15 for the labs.
6. statsmodels 0.15.0 (27 August 2026): the move to a single `rng` keyword (older `seed` and `random_state` now warn), other API changes, and the gap to Pyodide's bundled 0.14.6; SciPy's current version and its `scipy.stats` result objects.
7. StatsForecast's version and API (models, `cross_validation`), Prophet's maintenance-mode status (since v1.4.0) and the URL of the Pythonic edition of "Forecasting: Principles and Practice".
8. Causal-inference packages: DoWhy, EconML, pyfixest and the Python ports of the Cattaneo, Idrobo and Titiunik RD tools: versions, maintenance status and the APIs used.
9. Experimentation platforms: GrowthBook's version (5.x) and stats features (CUPED, sequential testing, SRM checks, bandits), and recent ownership changes (Statsig joined OpenAI in 2025 and, per Statsig, Amplitude on 5 May 2026; Datadog acquired Eppo in 2025) before naming any vendor.
10. India's DPDP Act 2023 and DPDP Rules 2025 (notified 13 November 2025): the phase dates (consent managers from 13 November 2026; most data-fiduciary obligations from 13 May 2027), checked against MeitY's official text, plus any later amendments or FAQs.
11. Streamlit's version (1.68 at the time of writing) and the licences of Metabase and Apache Superset.
12. Interview formats for product data-science roles in Bengaluru, Hyderabad, Pune, Amsterdam, Berlin and Dublin (rounds, whether DSA or PySpark appears, take-home length), from recent reports.

### A13. Course-specific acceptance checks

- [ ] Every statistical routine in the widgets (Welch, two-proportion z, Wilson, chi-square SRM, delta method, CUPED, power, beta-binomial, OLS with HC3) has unit tests against SciPy or statsmodels values recorded at build time, with stated tolerances.
- [ ] A build-time run of at least 10,000 simulated A/A tests shows daily peeking at a fixed-horizon test inflating the false-positive rate well above 5% while the sequential method stays at or below 5%, and the peeking simulator reproduces both rates within Monte Carlo error.
- [ ] All 24 workbook queries and every SQL example run in sql.js and in DuckDB, return the expected result sets, and use no deprecated sql.js extension functions.
- [ ] Every dataset is generated by the seeded script in `labs/data/`, and each lab's verify script checks the learner's estimate against the documented true effect; no real personal data appears anywhere.
- [ ] Pyodide exercises never report "passed" unless the code ran; each passes on Pyodide's bundled statsmodels and on the lab version, and offline each offers a downloadable script with pytest checks.
- [ ] The interview bank meets the A10 category counts and includes all 37 must-include questions, each with a model answer and two follow-ups.
- [ ] The DPDP lesson shows the check date of the Act, the Rules and the phase dates, links to MeitY's official text, and is labelled as general information, not legal advice.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `data-science-statistics-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `data-science-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `data-science-statistics-course` with no shared history (`git switch --orphan data-science-statistics-course`), as the other guides in that repository do. Put `data-science-statistics-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.

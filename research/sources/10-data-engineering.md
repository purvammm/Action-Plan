# Sources: 10 · Data Engineering: Pipelines, Spark and the Lakehouse

Sources consulted while writing [`prompts/10-data-engineering.md`](../../prompts/10-data-engineering.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. "Date" is the date shown on the page, release or search listing; "n.d." means none was shown. Secondary sources are marked, and their facts sit in A12 for checking against the official page. "API check" means the version was read directly from PyPI, npm, GitHub, Docker Hub, Quay or Maven Central that day; "local test" means the agent ran the code in a clean environment that day.

## Spark

1. Apache Spark, "Spark Release 4.3.0". https://spark.apache.org/releases/spark-release-4-3-0.html. 30 Oct 2026. Stateful Real-Time Mode, SCD Type 2 in Auto CDC, faster small-data queries, Spark Connect REST endpoints, `JSON_TABLE`, `VARIANT` functions, SQL `ASOF JOIN` behind `spark.sql.join.asofJoin.enabled`, nanosecond timestamps (preview) and the start of quarterly feature releases; informed M7, M13, M14 and A12 item 1.
2. Apache Spark, news page. https://spark.apache.org/news/. Oct 2026. Release dates for 4.3.0 and the 3.5 line; informed A7.
3. Apache Spark, "Spark Release 4.1.0". https://spark.apache.org/releases/spark-release-4.1.0.html. 16 Dec 2025. Declarative Pipelines and the first Real-Time Mode; informed 7.6 and 14.1.
4. Databricks blog, "Introducing Apache Spark 4.1". https://www.databricks.com/blog/introducing-apache-sparkr-41. Dec 2025. Real-Time Mode latency claims and SQL scripting; informed 7.4 and 14.1.
5. Databricks Answers, "What's new in Spark Structured Streaming in Spark 4.x?" (vendor summary). https://answers.databricks.com/new-spark-structured-streaming-spark. Oct 2026. Spark 4.2.0 (14 Jul 2026) brought Real-Time Mode to PySpark and named streaming sources; informed 14.4.
6. PyPI release history for `pyspark` (API check). https://pypi.org/project/pyspark/#history. 4.3.0 (30 Oct 2026); 4.1.4, 4.2.1 and 4.0.5 (27 Oct 2026); informed A7 and A12 item 1.
7. Docker Hub tags for `apache/spark` (API check). https://hub.docker.com/r/apache/spark/tags. Tags for 4.1.4, 4.2.1 and 4.3.0 with Java 17, 21 and 25 variants; informed A7.

## Table formats and catalogues

8. Maven Central, `org.apache.iceberg` artefact listing (API check). https://repo1.maven.org/maven2/org/apache/iceberg/. Iceberg 1.12.0 (30 Sep 2026) ships Spark runtimes up to `iceberg-spark-runtime-4.1_2.13`; this drove the Spark 4.1 lab pin in A7 and A12 item 1.
9. Delta Lake, GitHub release v4.5.0. https://github.com/delta-io/delta/releases. 12 Dec 2026. Built for Spark 4.3, 4.2 and 4.1 (Spark 4.0 dropped), native S3 conditional writes, UniForm on Iceberg 1.12; informed 11.2, A7 and A12 items 1 and 6.
10. Apache Iceberg, "Spec". https://iceberg.apache.org/spec/. n.d. Versions 1 to 3 complete and adopted; version 4 in development; informed 11.3 and A12 item 6.
11. Dremio blog, "Apache Iceberg 1.12.0: What's New" (secondary). https://www.dremio.com/blog/apache-iceberg-1-12-0-whats-new-breaking-changes-and-upgrade-guide/. Sep 2026. Release date and scope; informed 11.3.
12. Apache Iceberg blog, "Converting Equality Deletes to Deletion Vectors". https://iceberg.apache.org/blog/flink-convert-equality-deletes-to-deletion-vectors/. Nov 2026. v3 deletion vectors; informed 11.3.
13. Databricks Answers, "Is Delta Lake dead?" (vendor summary). https://answers.databricks.com/delta-lake-dead. Oct 2026. Delta 4.4.0 (20 Aug 2026) and catalog-managed tables; informed 11.2.
14. GitHub API checks: apache/polaris 1.9.1 (29 Nov 2026), unitycatalog/unitycatalog v0.8.0 (10 Dec 2026), lakekeeper v0.15.3 (11 Dec 2026), apache/hudi 1.2.1 (24 Sep 2026), trinodb/trino 484, and PyPI checks for pyiceberg 0.12.0 and deltalake 1.7.0. Informed 11.4, 11.6 and A7.
15. Kanerika, "Data Versioning Tools in 2026" (secondary). https://kanerika.com/blogs/data-versioning-tools/. Jul 2026. Format release context (Delta 4.1, Hudi 1.2); informed 11.6.

## SQL engines and the in-browser playground

16. DuckDB, "Announcing DuckDB 2.0.0 LTS". https://duckdb.org/2026/10/21/announcing-duckdb-200. 21 Oct 2026. LTS until at least October 2027; DuckDB 1.4 supported until 17 Nov 2026; informed 5.4 and A12 item 4.
17. DuckDB, "A Preview of DuckDB v2.0". https://www.duckdb.org/2026/08/17/duckdb-20-highlights. 17 Aug 2026. Server mode, triggers, `VARIANT`, asynchronous I/O, the new parser and storage format; informed 5.4.
18. DuckDB, "Announcing DuckDB 2.0.1 LTS". https://duckdb.org/2026/11/20/announcing-duckdb-201. 20 Nov 2026. Patch release; informed A7.
19. The Data Guy George, "DuckDB 2.0: upgrade on purpose" (secondary). https://thedataguygeorge.substack.com/p/duckdb-20-upgrade-on-purpose-before. 6 Nov 2026. 1.x builds cannot open 2.0 files; informed 5.4 and A12 item 4.
20. npm registry and jsDelivr downloads for `sql.js` and `@duckdb/duckdb-wasm` (API check and local measurement). https://www.npmjs.com/package/sql.js. sql.js 1.17.0 (19 Nov 2026): `sql-wasm.wasm` is 688,280 bytes; DuckDB-Wasm's EH build is 35.9 MB (8.1 MB gzipped) and its npm "latest" tag pointed to 1.33.1-dev57.0; informed A7 and A12 items 4 and 5.
21. Local test of sql.js 1.17.0 in Node.js 24. SQLite 3.54.1; window frames, recursive CTEs, `FULL OUTER JOIN`, JSON functions and `FILTER` work; `QUALIFY`, `generate_series` and `percentile` do not; `EXPLAIN QUERY PLAN` works; informed A7, A8 and A12 item 5.
22. PostgreSQL, versions feed. https://www.postgresql.org/versions.json. n.d. PostgreSQL 19 (19.0) is the newest major; Docker Hub `postgres` has `19` tags; informed A7 and A12 item 9.

## Orchestration and transformation

23. Apache Airflow blog, "Apache Airflow 3.4.0: Task Loops, Dags in Any Language, and AI Agents". https://airflow.apache.org/blog/airflow-3.4.0/. Dec 2026. Task loops (AIP-111), DAG authoring in TypeScript, Go, Java and YAML, the Common AI provider; informed 9.5, 9.6 and A12 item 2.
24. Apache Airflow, GitHub release 3.4.0. https://github.com/apache/airflow/releases/tag/3.4.0. 6 Nov 2026. Task-loop semantics; informed 9.5.
25. Apache Airflow docs, "Asset-Aware Scheduling" and "Event-driven scheduling" (3.4.1). https://airflow.apache.org/docs/apache-airflow/stable/authoring-and-scheduling/asset-scheduling.html. n.d. Informed 9.4.
26. Apache Airflow docs, "Dag Runs" (3.4). https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html. n.d. A bare cron string uses `CronTriggerTimetable` by default in Airflow 3 (`create_cron_data_intervals` is False); informed 9.3, widget 8, A10 question 26, the drills and A12 item 2.
27. Apache Airflow docs, "Timetables" (3.4.1). https://airflow.apache.org/docs/apache-airflow/stable/authoring-and-scheduling/timetable.html. n.d. Trigger timetables use zero-width intervals; data-interval timetables produce contiguous intervals; informed 9.3.
28. DEV Community, "Airflow 3 quietly changed what your cron schedule means" (secondary). https://dev.to/itcraftsman/airflow-3-quietly-changed-what-your-cron-schedule-means-2okg. Oct 2026. Practical effect on `ds` after upgrades; informed the M9 drill.
29. Astronomer blog, "Introducing Apache Airflow 3.4" (vendor). https://www.astronomer.io/blog/introducing-apache-airflow-3-4/. Nov 2026. Release date of 6 November; informed A7.
30. dbt Labs, "Understand licensing for the dbt engine". https://getdbt.com/licenses-faq. 2026. Fusion powers both distributions of dbt v2; Apache-2.0 code in the dbt repository; informed 10.6 and A12 item 3.
31. dbt Developer Hub, "What's the difference between dbt and dbt OSS?". https://docs.getdbt.com/blog/comparing-dbt-and-dbt-oss. Sep 2026. Distribution names at v2 general availability; informed 10.6.
32. dbt Developer Hub, "Upgrading to v2". https://docs.getdbt.com/docs/dbt-versions/core-upgrade/upgrading-to-v2. 2026. `--use-v2-parser` in dbt Core 1.12 and `dbt-autofix`; informed 10.6.
33. dbt Developer Hub, "DuckDB setup". https://docs.getdbt.com/docs/local/connect-data-platform/duckdb-setup. Dec 2026. The v2 bundled DuckDB driver cannot load extensions such as `httpfs`; this is why labs use dbt Core 1.12 with dbt-duckdb (A7, A12 item 3).
34. dbt community forum, "SQL Server in dbt Core v2 / Fusion". https://discourse.getdbt.com/t/sql-server-in-dbt-core-v2-fusion/20860. Jul 2026. Adapter list for Fusion (BigQuery, Databricks, Redshift, Snowflake, ClickHouse beta, Spark beta, DuckDB); informed A12 item 3.
35. PyPI API checks for dbt: `dbt` 2.0.20 (proprietary, 15 Dec 2026), `dbt-oss` 2.0.15 (Apache-2.0, 3 Dec 2026), `dbt-core` 1.12.8 (2 Dec 2026), dbt-duckdb 1.12.0, dbt-postgres 1.11.0, dbt-autofix 0.22.6. Informed 10.1, 10.6 and A7.
36. dbt Labs blog, "What we announced at Snowflake Summit and why it matters". https://www.getdbt.com/blog/what-we-announced-at-snowflake-summit-and-why-it-matters. Jun 2026. Fivetran and dbt Labs now one company; informed 10.6.

## Streaming and CDC

37. Maven Central metadata (API check): `org.apache.kafka:kafka-clients` 4.4.0 (Oct 2026), `io.debezium:debezium-core` 3.8.0.Final (17 Dec 2026), `org.apache.flink:flink-core` 2.4.0 (20 Dec 2026), `io.openlineage:openlineage-spark_2.13` 1.56.0. Informed A7 and A12 item 8.
38. Quay.io tags for `debezium/connect` (API check). https://quay.io/repository/debezium/connect. Tags 3.7, 3.7.1 and 3.8; Docker Hub's `debezium/connect` stops at 3.0.0.Final; informed A7 and A12 item 8.
39. Apache Flink docs, "Materialized Table statements" (release 2.4). https://nightlies.apache.org/flink/flink-docs-release-2.4/docs/sql/materialized-table/statements/. n.d. Informed 14.5.
40. Docker Hub tags for `apache/flink` and `apache/kafka` (API check). Flink 2.4.0 (Java 21) and Kafka 4.4.0; informed A7.

## Object storage

41. GitHub API check, minio/minio. https://github.com/minio/minio. Archived; last push 24 Apr 2026; last community release RELEASE.2025-10-15T17-29-55Z. Docker Hub API check: `minio/minio` and `minio/mc` return 404. Informed 6.4, A7 and A12 item 7.
42. DEV Community, "Replacing MinIO in an On-Prem Lakehouse" (secondary). https://dev.to/melhosni/replacing-minio-in-an-on-prem-lakehouse-which-s3-features-your-platform-depends-on-om. Dec 2026. Archive date and the end of community binaries; informed A7.
43. Contabo blog, "Best Self-Hosted S3 Options" (secondary). https://contabo.com/blog/minio-alternatives/. Dec 2026. SeaweedFS and Garage as safe replacements; RustFS closest to MinIO but young; informed the choice of SeaweedFS with RustFS as fallback.
44. Kubeflow docs, "Object Store Configuration". https://www.kubeflow.org/docs/components/pipelines/operator-guides/configure-object-store/. 2026. Kubeflow Pipelines switched its default to SeaweedFS; supporting evidence for the same choice here.
45. GitHub API checks: SeaweedFS 4.59 (21 Dec 2026), RustFS 1.1.0 (18 Dec 2026). Informed A7.

## Python and data libraries

46. Polars blog, "Release of Polars 2.0". https://pola.rs/posts/release-polars-2/. Oct 2026. SQL as a first-class interface; informed 5.3.
47. OpenTeams, "What's New in Polars 2.0" (secondary). https://openteams.com/engineering-blog/polars-2-whats-new/. Oct 2026. Released 6 Oct 2026; defaults change, including the streaming engine; informed 5.3 and A12 item 15.
48. DEV Community, "Polars 2.0 Upgrade Guide" (secondary). https://dev.to/akaranjkar08/polars-20-upgrade-guide-8-breaking-changes-that-hit-silently-j0j. Oct 2026. Silent row-order and concat changes; informed A12 item 15.
49. PyPI API checks for the Python toolchain: pandas 3.1.2, polars 2.2.0, pyarrow 27.0.0, uv 0.14.0, pytest 9.2.0, ruff 0.17.8, mypy 2.5.0, hypothesis 6.177.3, testcontainers 4.15.0, dlt 1.34.0, sqlfluff 4.6.1. Informed M5 and A7.

## Quality, lineage and governance

50. Fivetran press release, "Fivetran to Become Steward of the Great Expectations Open Source Community and GX Core Project". https://www.fivetran.com/press/fivetran-to-become-steward-of-the-great-expectations-open-source-community-and-gx-core-project. 13 May 2026. Informed 15.2 and A12 item 10.
51. Great Expectations blog, "An Update for the Great Expectations Community". https://greatexpectations.io/blog/an-update-from-great-expectations/. May 2026. GX Cloud sold to FICO; public availability ended 1 June 2026; informed A12 item 10.
52. Soda, "Soda Core license update: moving to Elastic License 2.0". https://soda.io/blog/soda-core-license-update-moving-to-elastic-license. 2026. Informed 15.2 and A12 item 10.
53. DataKitchen, "The 2026 Open-Source Data Quality and Data Observability Landscape" (secondary). https://datakitchen.io/blog/the-2026-open-source-data-quality-and-data-observability-landscape/. Dec 2026. Which tools are Apache-2.0 vs source-available; informed 15.2.
54. Data Contract CLI, "Comparison with Other Tools" and release v1.0.0. https://cli.datacontract.com/comparison. 2026. The CLI replaced Soda Core with an ibis engine; informed 15.3. PyPI check: `datacontract-cli` 1.3.1 (22 Dec 2026).
55. GitHub API checks: OpenLineage 1.56.0 (14 Dec 2026); Marquez's last release 0.50.0 (24 Oct 2024) with recent commits; `apache-airflow-providers-openlineage` 2.21.2 on PyPI. Informed 15.5 and A12 item 11.
56. Press Information Bureau, "DPDP Rules, 2025 Notified". https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf. 14 Nov 2025. Informed 16.3.
57. JSA Prism newsletter, November 2025 (secondary). https://www.jsalaw.com/newsletters-and-updates/jsa-prism-infotech-november-2025/. Nov 2025. Core duties apply from 13 May 2027; informed 16.3 and A12 item 13.
58. Legal 500, "The DPDP Consent Manager Framework" (secondary). https://www.legal500.com/intelligence/india/privacy/the-digital-personal-data-protection-consent-manager-framework-what-data-fiduciaries-must-do-before-the-november-2026-deadline. Nov 2026. Consent managers from 13 Nov 2026; informed A12 item 13.

## Cloud free tiers and certification

59. Databricks docs, "Databricks Free Edition limitations". https://docs.databricks.com/gcp/en/getting-started/free-edition-limitations. Nov 2026. Quota-limited, serverless-only free tier; informed 12.3, A7 and A12 item 12.
60. Databricks Community, "Learn Databricks for free in 2026" (secondary). https://community.databricks.com/t5/community-articles/learn-databricks-for-free-in-2026-free-edition-the-400-trial-and/td-p/179759. Dec 2026. Free Edition vs the credit-based trial; informed A12 item 12.
61. Snowflake, "Snowflake trial". https://www.snowflake.com/en/snowflake-trial/. n.d. 30-day trial with $400 of credits; informed 12.2 and A12 item 12.
62. Hackceleration, "Free Data Warehouse 2026" (secondary). https://hackceleration.com/labs/free/data-warehouse. Dec 2026. BigQuery sandbox tables expire after 60 days; informed A12 item 12.
63. Databricks, "Databricks Certified Data Engineer Associate Exam Guide - August 2026". https://www.databricks.com/sites/default/files/2026-10/Databricks-Certified-Data-Engineer-Associate-Exam-Guide-August-2026.pdf. Aug 2026. Lakeflow-era scope; the May 2026 guide lists 45 scored questions; informed A10 and A12 item 14.
64. GitHub, kengio databricks-certification-study-guide (secondary). https://github.com/kengio/databricks-certification-study-guide/blob/main/certifications/data-engineer-associate/README.md. Oct 2026. Domain weights since the May 2026 refresh; kept in A12 item 14 for checking.

## Jobs and interviews

65. Dice, "The AI skills premium is rising, but which skills will last?" (reporting Draup). https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last. 31 Aug 2026. Data quality in about 107,000 data-engineering job descriptions and governance in about 67,000; informed A4.
66. TechScreen, "Data Engineer Interview Questions and Prep Plan for 2026" (secondary). https://techscreen.app/articles/data-engineer-interview-guide-2026. Sep 2026. Five rounds, more SQL and design than algorithms; informed A4 and A10.
67. Masai School, "Data Engineer Interview Questions" (secondary). https://www.masaischool.com/resources/data-engineer-interview-questions. Dec 2026. SQL first, star schemas, ETL vs ELT, partitioning, Spark, orchestration, idempotency and late data; informed A10.
68. Final Round AI, "The 40 Most Common Data Engineer Interview Questions" (secondary). https://finalroundai.com/blog/data-engineer-interview-questions. Oct 2026. Live SQL, pipeline design, Spark, Airflow, dbt and modelling; informed A10.
69. Glassdoor, Accenture and Tech Mahindra data engineer interview reports. https://www.glassdoor.com/Interview/Accenture-Data-Engineer-Interview-Questions-EI_IE4138.0,9_KO10,23.htm and https://www.glassdoor.com/Interview/Tech-Mahindra-Data-Engineer-Interview-Questions-EI_IE135932.0,13_KO14,27.htm. Aug and Dec 2026. PySpark, SQL, warehousing and "explain the medallion architecture of your project"; informed A4.
70. Prepare.sh, "Data Engineer Interview Questions, With Worked Answers" (secondary). https://prepare.sh/articles/data-engineer-interview-questions. Nov 2026. Window functions, SCD2, idempotent pipelines, backfills and Spark joins; informed A4 and A10.
71. Research note for this pack, section 4.7 "Data Engineering" ([research/skills-research.md](../skills-research.md)). 23 Dec 2026. TeamLease, WEF and AmbitionBox demand and pay context; informed A4.

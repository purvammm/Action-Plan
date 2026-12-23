# 10 · Data Engineering: Pipelines, Spark and the Lakehouse

> **What this is:** A complete prompt for an AI coding agent. The agent builds `data-engineering-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/10-data-engineering.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `data-engineering-course.html` on a new branch, `data-engineering-course` |
| **Length** | 110 sessions of about 60 minutes, about 12 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | C · Senior back-end and data depth (course 2 of 3) |
| **Why it pays** | Data engineers earn a ₹9.1 LPA median at 0–2 years and ₹29.6 LPA at 6–8 years (TeamLease, Sep 2026); employers in WEF's survey expect data-warehousing roles to grow 35%. Sources: [Economic Times on TeamLease](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms), [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal data engineer who has built and run data platforms in production for years: billing pipelines that must reconcile to the rupee, Spark jobs over billions of rows, Airflow estates with hundreds of DAGs, lakehouse migrations and change-data-capture streams. You have been paged for late dashboards and duplicate rows, tuned skewed joins at month end, and handled privacy requests. You have interviewed data engineers for product companies and global capability centres in Bengaluru, Hyderabad and Pune and for teams in Amsterdam and Dublin, and you design hands-on training that turns SQL developers into engineers who can build, test and operate pipelines. Write like a senior colleague in a design review: exact about semantics (grain, time, idempotency), sceptical of any pipeline that has not been re-run, and honest about each tool's limits and costs.

### A2. What you are building

"Data Engineering: Pipelines, Spark and the Lakehouse" takes a developer with strong SQL and PL/SQL and basic Python to job-ready data engineer level: able to write and tune analytical SQL, model data, build tested batch pipelines with Python, Spark, Airflow and dbt, run Delta Lake and Iceberg tables, stream changes with CDC and Structured Streaming, and keep data correct, governed and affordable. The learner builds one fictional electricity distributor's data platform, from CSV exports to a lakehouse with billing marts, real-time outage alerts, contracts and lineage, and practises the live SQL, modelling, design and Spark rounds that interviews use. SQL exercises run for real in the browser; everything else runs on a laptop with Docker Compose.

| Item | Value |
|---|---|
| Output file | `data-engineering-course.html` |
| Storage key | `data-eng-course:v1` |
| Branch name | `data-engineering-course` |
| Course length | 110 sessions of about 60 minutes (about 110 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 12 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA every day in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: SQL and PL/SQL are a real head start, so the course moves fast through syntax and spends its time on plans, window frames, modelling and performance; Java helps with Spark's JVM side, typing and testing; his training role helps in design and behavioural rounds.
- Expected gaps: analytical SQL beyond reporting (gaps and islands, frames, recursion); reading plans; dimensional modelling and SCDs; Python for data (packaging, testing, Polars, DuckDB); Spark's execution model and tuning; data intervals and backfills; dbt; table formats and catalogues; streaming time semantics; quality, lineage, governance and cost.
- Assumptions: no prior Spark, Airflow, dbt or Kafka. A Windows 11 laptop with WSL 2 and Docker, 16 GB RAM recommended (8 GB works with the small data profile and one Compose profile at a time) and 60 GB free disk; the iPhone is for reading, the SQL playground, quizzes and flashcards.
- Budget: free tools only; every lab runs locally. Optional and clearly marked: the free BigQuery sandbox, Databricks Free Edition and a Snowflake 30-day trial for M12, and a certification exam fee.
- Boundaries: Kafka internals, Kafka Streams and Debezium operations belong to the Distributed Systems and Apache Kafka course; feature stores to MLOps; RAG to Generative AI; Terraform and CI/CD depth to DevOps; Prometheus and alerting to SRE; AWS analytics services to AWS Cloud Architecture; statistics to Data Science and Statistics. Give short refreshers and name the course for depth.

### A4. Job-ready outcomes

By the end, the learner can:

1. Write correct analytical SQL under time pressure (window frames, recursive CTEs, gaps and islands, cohorts, pivots) and explain NULL and duplicate traps.
2. Read `EXPLAIN (ANALYZE, BUFFERS)` output, explain join algorithms and cardinality errors, and speed up slow queries with indexes, rewrites, statistics and partitioning.
3. Design star schemas with declared grain, conformed dimensions and SCD Type 2 history, and compare them with Data Vault and one big table.
4. Build typed, tested Python ingestion with idempotent loads, and choose between pandas, Polars, DuckDB and Spark on measured evidence.
5. Choose file formats, compression and partitioning for a workload, and fix small-file and schema-evolution problems.
6. Write PySpark and Spark SQL jobs, explain jobs, stages, tasks and shuffles, and tune joins, skew, AQE, memory and UDFs from Spark UI evidence.
7. Orchestrate pipelines with Airflow 3 (data intervals, catchup, backfills, assets, deferrable sensors) so that every run is idempotent and safe to repeat.
8. Build dbt projects with tests, unit tests, contracts, incremental models and snapshots, and explain what dbt v2 changed.
9. Run Delta Lake and Iceberg tables with MERGE, time travel, schema evolution, compaction and a REST catalogue, and explain how each provides ACID on object storage.
10. Capture database changes with Debezium, process streams with Spark Structured Streaming (watermarks, state, stream joins) and Flink SQL, and state what exactly-once covers.
11. Enforce data quality with tests and contracts, trace lineage with OpenLineage, mask PII, control access and execute an erasure request in line with India's DPDP Act.
12. Ship data changes through CI/CD, cut warehouse and Spark costs, and present a data platform design and its trade-offs in an interview.

Target job titles: in India, Data Engineer, Senior Data Engineer, Analytics Engineer, Big Data Engineer, Data Platform Engineer and SDE (Data) at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Data Engineer and Analytics Engineer in the Netherlands and Ireland, Dateningenieur or Data Engineer in Germany, and data-platform internal transfers at Big Tech.

What postings and interviewers check (December 2026):

- Indian postings ask for SQL, Python, PySpark, Airflow, dbt, one cloud warehouse or Databricks, Kafka and lakehouse formats (Delta, Iceberg); GCC roles add data quality, governance and CI/CD. Draup (reported by Dice, August 2026) found data quality in about 107,000 data-engineering job descriptions and governance in about 67,000.
- 2026 interview guides describe five rounds: advanced SQL, Python data manipulation, data modelling, pipeline and streaming design, and behavioural, with more time on SQL and design than on algorithm puzzles. Reports from Indian services and GCC loops add PySpark basics, warehousing concepts and "explain the medallion architecture of your project".
- Common deep dives: window functions, SCD Type 2, idempotent pipelines and backfills, Spark joins and skew, late data, and the trade-offs in the candidate's own project.
- In Europe, expect a take-home pipeline task where tests and documentation weigh heavily, and GDPR questions in governance discussions.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. SQL, modelling and Python | 1–30 (30, M1–M5) | The role, analytical SQL, query plans and indexes, dimensional modelling, Python for data | Mixed test; a 45-minute live SQL round (four queries) and a modelling question |
| 2. Batch processing at scale | 31–49 (19, M6–M8) | File formats and object storage, Spark DataFrames and execution, Spark tuning | Mixed test; make a provided slow, skewed Spark job at least 4 times faster with Spark UI evidence |
| 3. Orchestration, transformation and the lakehouse | 50–75 (26, M9–M12) | Airflow 3, dbt, Delta Lake and Iceberg, catalogues, cloud warehouses | Mixed test; backfill a changed model through Airflow and dbt with no duplicates, then answer a dispute with time travel |
| 4. Streaming and CDC | 76–88 (13, M13–M14) | Streaming concepts, Kafka refresher, Debezium CDC into the lakehouse, Structured Streaming, Flink SQL | Mixed test; fix a streaming job that drops late events and duplicates rows after a restart |
| 5. Production platforms and interviews | 89–110 (22, M15–M19) | Data quality, contracts, lineage, governance and DPDP, DataOps and cost, data for AI, platform design | Final test, a 60-minute pipeline design mock and the capstone demo |

Session mix (110): 102 lessons in 78 sessions (54 full lessons and 48 lessons of 30 minutes, paired within a module), 20 labs that build the four portfolio projects, 7 reviews and 5 checkpoints. Every lesson ends with "Say this in the interview", and every review and checkpoint includes a 10-minute live SQL or design question.

Paces: Light, 6 a week, about 18 weeks; Standard, 9 a week, about 12 weeks; Intensive, 14 a week (2 every day), about 8 weeks. Suggest Light during interview weeks to protect the daily DSA practice.

### A6. Syllabus

Each module heading counts its lessons, its labs and any review or checkpoint. A lesson marked "(30 min)" shares a session with another 30-minute lesson in the same module. SQL lessons run in the embedded playground first and in PostgreSQL 19 second.

#### M1 · The data engineer's job, the lifecycle and the workstation (4 sessions)

Frames the job and sets up the local platform every lab uses.

- 1.1 What data engineers build (30 min): data engineer, analytics engineer and data platform engineer; the lifecycle (generation, ingestion, storage, transformation, serving); batch vs streaming; ETL vs ELT; what other courses own
- 1.2 GridMitra's data (30 min): meters, readings every 15 minutes, consumers, tariffs, bills, payments, outages and complaints; source systems and their owners; the questions the business asks; synthetic data and its generator
- 1.3 Architectures: warehouse, lake, lakehouse, medallion layers and data mesh, with what each costs and when each fails; batch, streaming and hybrid designs; reading an architecture diagram in an interview
- 1.4 The local stack on WSL 2 (30 min): Docker Compose profiles (PostgreSQL 19, a SeaweedFS S3 gateway, Spark, Airflow, Kafka), DuckDB, memory budgets, `.wslconfig`, code on the Linux file system, start and stop scripts
- 1.5 Engineering habits for data (30 min): idempotency, determinism, immutable raw data, reruns and backfills, reconciliation counts and checksums, "data as code", small reproducible samples
- Lab: "Day-one pipeline": load a month of readings from CSV into PostgreSQL and Parquet idempotently; done when a re-run leaves identical row counts and checksums and a reconciliation report matches the source

#### M2 · Analytical SQL in depth (7 sessions)

Moves fast through familiar SQL and goes deep on the patterns live rounds test.

- 2.1 SQL refresher at speed (30 min): PL/SQL habits vs ANSI SQL and PostgreSQL, semi and anti joins, three-valued logic and the `NOT IN` NULL trap, `DISTINCT ON`, `FILTER`, set operations
- 2.2 Ranking and offset window functions: `OVER`, `PARTITION BY` and `ORDER BY`, `ROW_NUMBER`, `RANK`, `DENSE_RANK` and `NTILE`, `LAG` and `LEAD`, top-N per group, keeping the latest record per key, ties and deterministic ordering
- 2.3 Window frames: `ROWS`, `RANGE` and `GROUPS`, the default frame and the `LAST_VALUE` trap, running totals, moving averages over time ranges, `EXCLUDE`, `QUALIFY` in DuckDB, Snowflake and BigQuery vs a subquery in PostgreSQL
- 2.4 CTEs and recursion: readability vs materialisation (`MATERIALIZED` and `NOT MATERIALIZED` in PostgreSQL), recursive CTEs for the feeder, substation and circle hierarchy, the `CYCLE` clause, generating date spines
- 2.5 Analytical patterns: gaps and islands (meter offline periods), sessions, cohort retention, funnels, `percentile_cont`, `GROUPING SETS`, `ROLLUP` and `CUBE`, pivot and unpivot, `ASOF` joins in DuckDB and Spark 4.3 (behind a flag)
- 2.6 SQL for semi-structured data (30 min): `jsonb` operators and `jsonb_path_query`, unnesting arrays, `VARIANT` in Spark, Snowflake and DuckDB 2.0, when to flatten at ingestion
- Lab: "Twenty queries for GridMitra": 20 graded queries in the playground and PostgreSQL (top consumers per feeder, outage islands, month-over-month change, rolling 7-day averages, the network hierarchy); done when all 20 pass the result-set checker
- Review: mixed quiz on M1 and M2, due flashcards and a 10-minute live SQL drill

#### M3 · Query plans, indexes and SQL performance (6 sessions)

Turns "the query is slow" into a diagnosis from the plan, statistics and layout.

- 3.1 How a query runs: parse, rewrite, plan and execute; the cost-based optimiser; statistics (`ANALYZE`, `pg_stats`, histograms, most common values, `n_distinct`), cardinality estimation errors, extended statistics
- 3.2 Reading EXPLAIN: `EXPLAIN (ANALYZE, BUFFERS)` (buffers shown by default with `ANALYZE` since PostgreSQL 18), node types, estimated vs actual rows, loops, sort and hash memory (`work_mem`), spills to disk, then the same reading skills for DuckDB and Spark plans
- 3.3 Join algorithms (30 min): nested loop, hash and merge joins and when each wins, join order, how one bad estimate produces a nested-loop disaster, and the Spark equivalents (broadcast hash, sort-merge, shuffle hash)
- 3.4 Indexes: B-tree internals, composite column order, covering indexes with `INCLUDE`, partial and expression indexes, BRIN for time-ordered readings, GIN for `jsonb`, index-only scans, skip scan (PostgreSQL 18), write costs
- 3.5 Partitioning and pruning: range, list and hash partitioning, pruning at plan time and run time, partition-wise joins and aggregates, attaching and detaching monthly partitions, how a function on the key defeats pruning
- 3.6 OLTP vs OLAP engines (30 min): row vs column storage, vectorised execution, why DuckDB is fast on Parquet, MVCC bloat, vacuum and autovacuum, long transactions, locks taken by DDL
- Lab: "Month-end is slow": tune five recorded slow billing queries with plans, indexes, rewrites, statistics and partitioning; done when each runs at least 5 times faster and a note explains the plan change for each

#### M4 · Data modelling for analytics (7 sessions)

Teaches the modelling decisions that make later pipelines simpler, and the round that tests them.

- 4.1 OLTP vs OLAP modelling (30 min): first to third normal form and BCNF as a refresher, why transactional systems normalise and analytics denormalises, reading an ER diagram of the billing system
- 4.2 Dimensional modelling: business processes, grain statements, facts and dimensions, star vs snowflake schemas, conformed dimensions and the bus matrix, surrogate keys, degenerate, junk and role-playing dimensions
- 4.3 Fact table types: transaction, periodic snapshot and accumulating snapshot facts, factless facts, additive, semi-additive and non-additive measures (a prepaid balance vs consumption), late-arriving facts
- 4.4 Slowly changing dimensions: types 0, 1, 2, 3, 4 and 6, SCD2 with effective dates and current flags, surrogate-key lookups at load time, late-arriving dimension changes, implementing SCD2 with `MERGE`
- 4.5 Other approaches: Data Vault 2.0 (hubs, links, satellites), one big table, wide tables in columnar engines, when each fits; semantic layers and shared metric definitions (dbt's MetricFlow as awareness)
- 4.6 The modelling interview (30 min): clarify the process, declare the grain, choose facts and dimensions, decide SCD types, then query the model; traps such as mixed grain, fan-out double counting and chasm traps
- Lab: "Model consumption and billing": a bus matrix, grain statements and a PostgreSQL star schema with SCD2 tariffs and addresses, loaded with three months of data; done when eight business questions reconcile with the source and the SCD2 history passes the checker
- Review: mixed quiz on M1 to M4 and a spoken modelling drill

#### M5 · Python for data engineering (6 sessions)

Builds the Python habits that separate production pipelines from notebooks.

- 5.1 Python projects for data work (30 min): `uv`, `pyproject.toml` and lockfiles, src layout, type hints with mypy, ruff, typed settings, structured logging, a Typer CLI
- 5.2 Testing data code: pytest fixtures with tiny datasets, parametrised edge cases (time zones, NULLs, duplicates), Hypothesis property tests, testing SQL with DuckDB, Testcontainers for PostgreSQL, golden files
- 5.3 pandas 3 and Polars 2: pandas 3 (copy-on-write, the default string dtype), Polars 2 (lazy queries, expressions, the streaming engine now default), Apache Arrow as the shared memory format, measured speed and memory, choosing between them
- 5.4 DuckDB for data engineers: in-process analytics on Parquet, CSV and JSON locally and over S3 (`httpfs`), zero-copy exchange with Arrow and Polars, DuckDB 2.0 changes (new storage format that 1.x cannot read, `VARIANT`, client-server mode), limits
- 5.5 Ingestion code that survives (30 min): paginated REST APIs, rate limits, retries with back-off and jitter, incremental cursors and watermarks, idempotent loads (upsert, delete-insert by partition), dlt as awareness, secrets handling
- Lab: "Meter API to Parquet": a typed, tested ingester that pulls paginated readings from a mock GridMitra API and writes partitioned Parquet with Polars; done when tests pass, DuckDB verifies counts, and a re-run after a mid-run crash leaves no duplicates
- Checkpoint: Phase 1 mixed test and a practical: a 45-minute live SQL round (four queries of rising difficulty in the playground) plus a modelling question on a new business process

#### M6 · File formats, object storage and partitioning (5 sessions)

Explains how data sits in files and object storage, which decides speed and cost above it.

- 6.1 Row vs columnar formats (30 min): CSV and JSON pitfalls (types, encodings, quoting), Avro for row-based streaming with schemas, ORC, Parquet, and when each fits
- 6.2 Parquet internals: row groups, column chunks and pages, dictionary and run-length encoding, min and max statistics and predicate pushdown, bloom filters, nested types, target file sizes, inspecting files with DuckDB's `parquet_metadata()`
- 6.3 Compression codecs (30 min): Snappy, Zstandard, gzip and LZ4, ratio vs speed, splittability, choosing a codec for hot and cold data
- 6.4 Object storage semantics: the S3 API, strong read-after-write consistency, listing costs, multipart uploads, conditional writes, request pricing, S3-compatible stores (SeaweedFS and RustFS; MinIO's community edition was archived in 2026)
- 6.5 Partitioning and the small-files problem (30 min): Hive-style partitions, choosing keys (date, circle), over-partitioning, compaction, bucketing, file-count budgets
- 6.6 Schema evolution across formats (30 min): adding, renaming and dropping columns, type widening, Avro compatibility rules, Parquet schema merging, why renames break naive readers
- Lab: "One week of readings, six ways": write the same readings as CSV, JSON, Avro and Parquet (Snappy, Zstandard) with three partitioning schemes and measure size, write time and query time; done when the results table explains every winner

#### M7 · Apache Spark: DataFrames and the execution model (7 sessions)

Builds the model of distributed execution that every Spark question and tuning step depends on.

- 7.1 Why Spark, and Spark 4 in 2026 (30 min): when Spark is right and when DuckDB or Polars is enough; the 4.x line (ANSI mode by default, `VARIANT`, Spark Connect, Declarative Pipelines, quarterly feature releases since 4.3); Databricks, EMR and Dataproc as awareness
- 7.2 Architecture: driver, executors and cluster managers (local, standalone, Kubernetes), Spark Connect clients, `SparkSession`, jobs, stages and tasks, lazy evaluation, transformations vs actions
- 7.3 The PySpark DataFrame API: explicit schemas instead of inference, column expressions, joins, aggregations and window functions, NULL handling, dates and time zones (`spark.sql.session.timeZone`), reading and writing partitioned data
- 7.4 Spark SQL and the Catalyst optimiser: logical and physical plans, predicate pushdown, column pruning, constant folding, whole-stage code generation, temp views and catalogues, SQL scripting and pipe syntax, `explain("formatted")`
- 7.5 Narrow vs wide transformations and shuffles: partitions, shuffle write and read, `spark.sql.shuffle.partitions`, the Spark UI (jobs, stages, tasks, SQL tab, DAG view), reading task metrics and spotting stragglers
- 7.6 Spark Declarative Pipelines (30 min): datasets and flows, materialised views and streaming tables, the pipeline graph, Auto CDC with SCD Type 2 (Spark 4.3), how it relates to Databricks Lakeflow
- Lab: "Ninety days of readings": a PySpark job that turns 90 days of readings into daily consumption per consumer, with an explicit schema, partitioned output and `assertDataFrameEqual` tests; done when the tests pass and the learner annotates the stages and shuffles from the Spark UI
- Review: mixed quiz on M5 to M7 and a spoken "explain this stage boundary" drill

#### M8 · Spark performance tuning (7 sessions)

Teaches a repeatable, evidence-based way to make Spark jobs fast and stable.

- 8.1 Join strategies: broadcast hash join and `spark.sql.autoBroadcastJoinThreshold`, sort-merge and shuffle hash joins, join hints, bucketed and storage-partitioned joins, why broadcasting a large table fails the driver
- 8.2 Adaptive Query Execution: coalescing shuffle partitions, switching join strategy at run time, skew-join splitting, dynamic partition pruning, reading `AdaptiveSparkPlan isFinalPlan=true` in plans
- 8.3 Data skew: spotting it in task-time distributions; causes (bulk-consumer meters, NULL keys, one hot circle); fixes (AQE skew handling, salting, isolating hot keys, two-phase aggregation) and their costs
- 8.4 Memory, spill and caching: the unified memory model, executor cores, memory and overhead, spill metrics, common out-of-memory causes, `cache` and `persist` levels, when caching hurts, checkpointing long lineage
- 8.5 UDFs and Python costs (30 min): row-at-a-time Python UDFs vs Arrow-optimised and pandas UDFs, built-in functions first, `mapInArrow`, the Python data source API
- 8.6 A tuning method and output files (30 min): measure, change one thing, re-measure; partition sizing; `repartition` vs `coalesce`; output file sizes and the `REBALANCE` hint; when to stop tuning
- Lab: "Make it fast": fix a slow job (a skewed join on bulk meters, a needless Python UDF, too many shuffle partitions, an unused cache) until it is at least 4 times faster; done when before-and-after timings and Spark UI evidence are recorded
- Checkpoint: Phase 2 mixed test and a practical: diagnose and speed up a different provided job by at least 4 times in 45 minutes, explaining each change from the plan and the UI

#### M9 · Orchestration with Apache Airflow 3 (7 sessions)

Teaches scheduling semantics and failure handling, so pipelines can be re-run and backfilled safely.

- 9.1 Airflow 3 architecture: scheduler, DAG processor, API server, triggerer, executors (Local, Celery, Kubernetes, Edge), the metadata database, the Task SDK and Task Execution API (tasks no longer touch the database), and what changed from Airflow 2 (assets, DAG versioning, the new UI, no `execution_date` or SubDAGs)
- 9.2 Writing DAGs: the TaskFlow API (`@dag`, `@task`) from `airflow.sdk`, operators and dependencies, XCom for small values only, params and templates, task groups, retries and timeouts, idempotent tasks, `dag.test()` and DAG integrity tests
- 9.3 Scheduling, data intervals and backfills: in Airflow 3 a bare cron string uses `CronTriggerTimetable` (logical date equals run time, zero-width interval) unless `CronDataIntervalTimetable` is chosen; `data_interval_start` and `data_interval_end`, `catchup` (off by default), scheduler-run backfills, manual runs, IST vs UTC
- 9.4 Assets and event-driven scheduling (30 min): assets (formerly datasets) and `@asset`, asset-aware schedules and conditional expressions, asset watchers on message queues, when time-based schedules are still better
- 9.5 Sensors, deferrable operators and dynamic work: poke vs reschedule sensors, deferrable operators and the triggerer, dynamic task mapping with `.expand()`, branching and trigger rules, task loops (new in 3.4)
- 9.6 Running Airflow in production (30 min): connections and secrets backends, pools and priorities, concurrency settings, `KubernetesPodOperator`, Spark via Spark Connect or `SparkSubmitOperator`, failure alerts, `airflow db migrate`, the Helm chart and managed services as awareness
- Lab: "Daily billing DAG": Airflow 3.4 in Compose runs ingest, validate, Spark aggregate and load on `CronDataIntervalTimetable`, each task keyed on its data interval; done when a 7-day backfill equals seven daily runs, and killing and re-running a task leaves no duplicates
- Review: mixed quiz on M7 to M9 and a spoken "what runs at 00:00 IST on 2 January?" drill

#### M10 · Transformation with dbt (7 sessions)

Brings software practice to SQL transformations: modular models, tests, docs and safe increments.

- 10.1 dbt fundamentals: ELT, projects, models, `ref` and `source`, materialisations (view, table, incremental, ephemeral, materialised view), the DAG, `dbt build`, profiles and targets; dbt Core 1.12 with dbt-duckdb and dbt-postgres
- 10.2 Testing and documenting models: generic and singular data tests, unit tests on mocked inputs, model contracts and constraints, source freshness, docs and lineage, exposures, test severity and `store_failures`
- 10.3 Incremental models: strategies (append, merge, delete+insert, insert_overwrite, microbatch), `is_incremental()`, unique keys, lookback windows for late readings, full refreshes, idempotency checks
- 10.4 Snapshots and SCD2 in dbt (30 min): timestamp vs check strategies, YAML snapshot configuration, hard deletes, building an SCD2 dimension on top of a snapshot
- 10.5 Jinja, macros and project structure: macros, `dbt_utils` and package management, custom generic tests, `adapter.dispatch` for cross-database SQL, staging, intermediate and mart layers, naming and style rules, SQLFluff
- 10.6 dbt v2 and the Fusion engine (30 min): dbt Core v2 rebuilt in Rust, the proprietary `dbt` and Apache-2.0 `dbt-oss` distributions, built-in adapters, checking a 1.12 project with `--use-v2-parser` and `dbt-autofix`, the Fivetran and dbt Labs merger, SQLMesh as an alternative
- Lab: "GridMitra marts in dbt": staging, intermediate and mart layers with tests, unit tests, a contract on the bills mart and docs; done when `dbt build` passes and the lineage graph matches the bus matrix from M4
- Lab: "Late readings and changing tariffs": an incremental consumption fact with a 3-day lookback and a tariff snapshot; done when planted late readings land on the right day, a tariff change creates correct SCD2 rows, and Airflow calls `dbt build` with a slim selector

#### M11 · The lakehouse: Delta Lake, Iceberg and catalogues (7 sessions)

Shows how open table formats turn files into tables with transactions, history and evolution.

- 11.1 Why files are not tables: ACID on object storage, the Delta transaction log and Iceberg's metadata, manifest lists and manifests, optimistic concurrency and commit conflicts, snapshots, how Delta, Iceberg and Hudi compare
- 11.2 Delta Lake in practice: Delta 4.5 on Spark, `MERGE INTO`, time travel, `DESCRIBE HISTORY`, schema enforcement and evolution, `OPTIMIZE`, Z-order and liquid clustering, `VACUUM` and retention, deletion vectors, change data feed, UniForm
- 11.3 Apache Iceberg in practice: Iceberg 1.12 on Spark 4.1, hidden partitioning and partition evolution, snapshots, branches and tags, row-level deletes (v2 delete files; v3 deletion vectors and row lineage), maintenance (expire snapshots, rewrite data files, remove orphans), PyIceberg
- 11.4 Catalogues (30 min): the Hive Metastore legacy, the Iceberg REST catalogue specification, Apache Polaris, Lakekeeper, Unity Catalog OSS, AWS Glue Data Catalog, credential vending, one table shared by Spark, Trino and DuckDB
- 11.5 Lakehouse design: bronze, silver and gold layers and when layers hurt, idempotent upserts from CDC, compaction and maintenance as scheduled jobs, the version-matrix problem (engine, format and catalogue versions must match)
- 11.6 Choosing a format (30 min): Hudi (copy-on-write vs merge-on-read, record-level indexes), DuckLake (metadata in a SQL database), UniForm and XTable for interoperability, a decision guide by engine mix and team
- Lab: "A billing dispute, solved by time travel": Spark with Delta and Iceberg (Polaris catalogue) on SeaweedFS; ingest, MERGE late corrections, evolve the schema, compact, then time-travel to the bill as issued; done when DuckDB and PyIceberg read the Iceberg table and the dispute report reconciles
- Review: mixed quiz on M9 to M11 and a spoken "Delta or Iceberg for this team?" drill

#### M12 · Cloud warehouses and data platforms (5 sessions)

Shows how managed warehouses work and how they bill, using free tiers only.

- 12.1 Cloud warehouse architecture: separated storage and compute, columnar micro-partitions and files, metadata services, pruning and clustering, result caches, concurrency scaling, serverless vs provisioned compute
- 12.2 Snowflake and BigQuery (30 min): virtual warehouses, micro-partitions and clustering keys, Time Travel, zero-copy clones, Iceberg tables; BigQuery slots, on-demand vs capacity pricing, partitioned and clustered tables, the sandbox's limits
- 12.3 Databricks, Redshift and Fabric (30 min): Unity Catalog, Lakeflow and serverless compute, Databricks Free Edition; Redshift RA3, Serverless, distribution and sort keys; Microsoft Fabric as awareness
- 12.4 Cost control and choosing a platform: what drives the bill (bytes scanned, compute time, storage, egress), query tags, budgets and alerts, auto-suspend, a decision matrix (engine mix, open formats, lock-in, data residency in Indian regions, team skills)
- Lab: "One query, three engines": run one gold-layer query on local DuckDB, the BigQuery sandbox and Databricks Free Edition (Snowflake optional), recording bytes scanned, time and cost; done when the comparison table and teardown checklist are complete
- Checkpoint: Phase 3 mixed test and a practical: a tariff correction requires a backfill; run it through Airflow and dbt with no duplicates, then use time travel to prove what customers were billed before and after, in 45 minutes

#### M13 · Streaming foundations, Kafka refresher and CDC (6 sessions)

Introduces streaming time semantics and lands database changes in the lakehouse.

- 13.1 Streaming concepts: unbounded data, event time vs processing time, tumbling, sliding and session windows, watermarks and triggers, late and out-of-order events, state, delivery guarantees, why "exactly once" is end to end or not at all
- 13.2 Kafka refresher for data engineers (30 min): topics, partitions, offsets, consumer groups, retention and compaction, keys and ordering, KRaft-only Kafka 4.x, Schema Registry and Avro (depth in the Distributed Systems and Apache Kafka course)
- 13.3 Change data capture with Debezium: log-based vs query-based CDC, PostgreSQL logical replication (slots, publications, WAL retention risks), Debezium 3.x connector settings, initial and incremental snapshots, the change-event envelope, schema changes, tombstones
- 13.4 Landing CDC in the lakehouse: ordering by log sequence number, deduplication, applying inserts, updates and deletes with `MERGE`, soft vs hard deletes, SCD2 from change streams, Spark 4.3 Auto CDC, compaction of hot partitions
- 13.5 Streaming architecture patterns (30 min): lambda vs kappa, streaming ETL vs streaming analytics, real-time OLAP stores (ClickHouse, Pinot, Druid) as awareness, materialised views, when hourly batch is enough
- Lab: "Bills that change": Debezium streams GridMitra's billing table from PostgreSQL into Kafka, and a Spark job MERGEs the changes into a Delta table with SCD2 history; done when inserts, updates and deletes replay correctly after a connector restart and a forced re-snapshot
- Review: mixed quiz on M11 to M13 and a spoken CDC design drill

#### M14 · Stream processing with Structured Streaming and Flink (7 sessions)

Builds stateful streaming jobs that stay correct with late data and restarts.

- 14.1 The Structured Streaming model: the unbounded-table model, micro-batches vs Real-Time Mode (from 4.1, stateful since 4.3), Kafka and file sources, sinks, output modes, triggers, checkpoints and offsets, exactly-once with idempotent sinks
- 14.2 Event-time windows and watermarks: `withWatermark`, window aggregations, which late events update results and which are dropped, state size vs watermark delay, the monsoon case where meters reconnect hours later
- 14.3 State and stream joins: stream-static and stream-stream joins with watermarks, `dropDuplicatesWithinWatermark`, `transformWithState` for custom state, the RocksDB state store, state TTL
- 14.4 Operating streaming jobs (30 min): checkpoint care, schema changes, restarts and named sources (4.2), `StreamingQueryListener` and lag monitoring, back-pressure, the cost of always-on compute
- 14.5 Apache Flink introduction: Flink 2.x architecture (JobManager, TaskManagers), DataStream vs Table and SQL APIs, Flink SQL with the Kafka connector, watermarks, checkpoints and savepoints, disaggregated state, materialised tables, when Flink beats Spark
- 14.6 Serving real-time results (30 min): upsert sinks to PostgreSQL, Valkey or ClickHouse, freshness SLAs, end-to-end latency budgets, alert de-duplication
- Lab: "Outage alerts in real time": stream readings and power-loss events from Kafka, compute 5-minute feeder outage windows with watermarks and write alerts, then repeat the core query in Flink SQL; done when late events count as specified and a restart resumes from the checkpoint without duplicate alerts
- Checkpoint: Phase 4 mixed test and a practical: fix a provided streaming job that drops valid late events and duplicates rows after a restart, proven with the replay harness, in 45 minutes

#### M15 · Data quality, contracts and observability (5 sessions)

Catches bad data before people see it and makes every dataset traceable.

- 15.1 Data quality dimensions (30 min): accuracy, completeness, consistency, timeliness, validity and uniqueness; where to test (source, ingestion, transformation, serving); blocking vs warning checks
- 15.2 Testing data with dbt and GX Core: dbt generic tests and packages, GX Core 1.x expectation suites and checkpoints (Fivetran stewardship since 2026), Soda Core's Elastic License 2.0 as awareness, thresholds that do not cry wolf
- 15.3 Data contracts: schema, meaning, freshness and volume SLAs, ownership and versioning, the Open Data Contract Standard, `datacontract-cli`, contract checks at ingestion and in CI, handling breaking changes with producers
- 15.4 Quarantine, reconciliation and anomalies (30 min): dead-letter tables, row-count and sum reconciliation between layers, freshness and volume anomaly detection, replaying quarantined rows
- 15.5 Lineage with OpenLineage (30 min): the run, job and dataset model and facets, Airflow and Spark integrations, Marquez as a lineage UI, column-level lineage, impact analysis before a change
- 15.6 Observability and incidents for data (30 min): freshness and completeness SLOs, alert routing, runbooks, data downtime, post-incident reviews, catalogues such as DataHub and OpenMetadata as awareness
- Lab: "Catch it before the dashboard": add a contract, dbt and GX checks, a quarantine table and OpenLineage to the billing pipeline; done when a planted Wh-instead-of-kWh change is quarantined and Marquez shows every affected downstream dataset

#### M16 · Governance, security and privacy (5 sessions)

Protects personal data and controls access, as DPDP deadlines arrive in India and GDPR applies in Europe.

- 16.1 Classifying and protecting PII (30 min): a PII inventory and catalogue tags, masking, tokenisation, salted hashing, pseudonymisation vs anonymisation, k-anonymity as awareness
- 16.2 Access control (30 min): RBAC vs ABAC, row-level and column-level security (PostgreSQL RLS, warehouse masking policies, catalogue grants), least privilege for service accounts, secrets management
- 16.3 India's DPDP Act and GDPR for data engineers: the DPDP Act 2023 and Rules 2025 (most duties from 13 May 2027), notice and consent, purpose limitation, retention and erasure, breach reporting, children's data, significant data fiduciaries; GDPR differences for EU roles; not legal advice
- 16.4 Retention, deletion and audit (30 min): retention schedules, deleting from table formats (DELETE then `VACUUM` or snapshot expiry), erasure in derived tables, exports and backups, audit logs that prove it happened
- 16.5 Encryption and safe sharing (30 min): encryption at rest and in transit, key management, private endpoints, data residency in Indian regions, Delta Sharing and clean rooms as awareness
- Lab: "An erasure request": masking views for analysts, row-level security by circle, and a verified erasure of one consumer across PostgreSQL, current lakehouse tables, old snapshots and marts; done when an automated search finds no trace and the audit log records each step
- Review: mixed quiz on M14 to M16 and a spoken privacy-design drill

#### M17 · DataOps, CI/CD and cost (4 sessions)

Ships data changes like software and keeps the bill under control.

- 17.1 CI/CD for data: GitHub Actions for dbt, Spark and Airflow (SQLFluff and ruff, unit tests, DAG integrity tests), slim CI with `state:modified+` and deferral, data diffs, per-pull-request schemas, deploying DAGs and dbt artefacts
- 17.2 Environments and safe releases (30 min): development, staging and production, write-audit-publish with Iceberg branches or Delta clones, blue-green table swaps, backfill plans for model changes
- 17.3 Performance and cost engineering: cost per pipeline, query tags, right-sizing Spark executors, spot workers, autoscaling, storage tiers and lifecycle rules, compaction vs cost, warehouse auto-suspend, the ten fixes with the biggest effect
- 17.4 Infrastructure for data platforms (30 min): Terraform for buckets, warehouses and permissions (depth in the DevOps course), the Spark Operator on Kubernetes, the Airflow Helm chart, managed vs self-hosted trade-offs
- Lab: "Pull request to production": a workflow runs slim CI, DAG tests and a data diff on every pull request and publishes marts through write-audit-publish; done when a breaking change is blocked with a readable diff and a good change publishes atomically

#### M18 · Data pipelines for AI (3 sessions)

Shows, briefly, how the same platform feeds machine-learning and LLM teams.

- 18.1 Feature pipelines and point-in-time data (30 min): training sets from the lakehouse, as-of joins, label leakage, feature tables and freshness, backfills, and the hand-over to the MLOps course for feature stores
- 18.2 Unstructured data and embeddings (30 min): ingesting documents and complaint texts, parsing and chunking, embedding pipelines with incremental re-embedding, pgvector or LanceDB as sinks (RAG depth in the Generative AI course)
- 18.3 Training-data governance (30 min): lineage from model to dataset version, licences, PII in training sets, consent and purpose under DPDP
- 18.4 Serving data to models and applications (30 min): reverse ETL, low-latency lookups, caching, freshness contracts with consuming teams
- Lab: "Tamper-detection features": point-in-time correct features for a meter-tampering model built with an as-of join, plus an incremental embedding pipeline for complaint texts into pgvector; done when a leakage test passes and a re-run embeds only new complaints

#### M19 · Data platform design, capstone and interviews (5 sessions)

Turns the platform into a portfolio and practises the rounds data engineers face.

- 19.1 The pipeline design interview: a method (requirements, volumes and latency, sources, ingestion, storage, processing, serving, quality, governance, cost, evolution) worked on "2 million smart meters every 15 minutes" and a ride-hailing trips platform
- 19.2 Live SQL, modelling and Spark rounds: timing strategy, thinking aloud, testing a query on edge cases, common question patterns and how to recover from a wrong first answer
- 19.3 Debugging rounds (30 min): structured diagnosis of slow jobs, duplicates, missing late data and wrong totals, with the questions to ask first
- 19.4 Projects, stories and the pitch (30 min): presenting P1 to P4 with numbers, five STAR stories (a backfill, a data incident, a cost cut, a disagreement over a metric, a privacy request), resume bullets
- Lab: capstone integration: one command starts the platform profile by profile and runs the daily pipeline, the CDC stream and the outage alerts end to end, with quality, lineage and cost reports; done when the P4 checklist passes and a 5-minute demo is recorded
- Checkpoint: final mixed test (15 minutes) and a 60-minute pipeline design mock scored with the A10 rubric

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of 23 December 2026) |
|---|---|
| Python | Python 3.13 with `uv` 0.14; ruff, mypy, pytest 9, Hypothesis; pandas 3.1, Polars 2.2, PyArrow 27 |
| SQL engines | PostgreSQL 19 in Docker; DuckDB 2.0 LTS (CLI and Python); sql.js 1.17 (SQLite 3.54) embedded in the page for the playground |
| Object storage | SeaweedFS 4.59 S3 gateway (MinIO's community repository was archived in April 2026 and its Docker Hub images removed); RustFS 1.1 as the fallback |
| Spark | Teach Spark 4.3.0; the lab image pins 4.1.4 because Iceberg 1.12's Spark runtime stops at 4.1, with a `spark-latest` profile on 4.3 for newer features; Java 17 or 21 |
| Table formats and catalogues | Delta Lake 4.5 (Spark 4.1 to 4.3), Apache Iceberg 1.12 and PyIceberg 0.12, Apache Polaris 1.9 as the REST catalogue (Lakekeeper 0.15 is lighter), Unity Catalog OSS 0.8 as awareness |
| Orchestration and transformation | Apache Airflow 3.4 (official image, trimmed Compose file); dbt Core 1.12 with dbt-duckdb and dbt-postgres; `dbt-oss` 2.0 for the v2 lesson |
| Streaming and CDC | Apache Kafka 4.4 (`apache/kafka`, KRaft), Debezium 3.8 (images on quay.io), Apache Flink 2.4 with the SQL client |
| Quality, lineage and CI | GX Core 1.25, `datacontract-cli`, OpenLineage 1.56 with Marquez, SQLFluff, GitHub Actions |
| Cloud, optional | BigQuery sandbox, Databricks Free Edition, Snowflake 30-day trial; free tiers only |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS, a `.wslconfig` memory cap (10 GB on a 16 GB laptop), code and data in the Linux file system (`~/gridmitra`), Docker Engine in WSL, `uv python install 3.13` and Java for local Spark. macOS: Homebrew, `uv`, a Docker-compatible runtime and arm64 images. Linux: native Docker. OS tabs only where commands differ.

Compose profiles keep memory in budget: `core` (PostgreSQL, SeaweedFS), `spark`, `airflow`, `lakehouse` (Spark, Polaris), `stream` (Kafka, Debezium), `flink` and `lineage` (Marquez). Each lab starts only what it needs, the README records measured peak memory per profile, and `make down` removes containers and volumes. Data comes from `labs/data/generate_gridmitra.py`, a seeded generator with documented quirks (late and duplicate readings, a few bulk-consumer meters with one-minute readings, NULL feeder IDs, a tariff change, a Wh-instead-of-kWh feed): the default profile creates 10,000 meters over 90 days (about 86 million readings) and the small profile 1,000 meters.

Cost guardrails: local labs cost nothing. For M12's optional cloud work: free tiers only, budget alerts where offered, a bytes-scanned preview before every query, minimum auto-suspend, and a teardown checklist that the verify step checks.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `pyproject.toml`, `uv.lock`, `compose.yaml`, `verify.sh` (plus `verify.ps1` that calls WSL) and `expected-output.txt`; verify scripts compare row counts, checksums and result sets, and end with PASS or FAIL.

In-browser execution: the page embeds sql.js (about 0.9 MB as base64), so playground exercises really execute offline on a GridMitra sample of about 50,000 rows; SQLite lacks `QUALIFY`, `generate_series` and `percentile_cont`, so those exercises show the PostgreSQL or DuckDB form with recorded output from a real run. DuckDB-Wasm (about 36 MB) is too large to embed; offer it optionally on demand under the Part B exception, with the local DuckDB CLI as the offline alternative. Spark, Airflow, dbt and Kafka outputs are recordings from real runs, labelled with versions and date.

### A8. Interactive widgets for this course

1. SQL playground with checked exercises: the learner writes a query against the embedded GridMitra sample; the checker compares result sets (order-insensitive unless `ORDER BY` is required), names the first differing row and offers graded hints. Real execution in sql.js.
2. Query-plan explainer: recorded `EXPLAIN (ANALYZE, BUFFERS)` plans from PostgreSQL 19 for twelve queries before and after tuning, drawn as trees; the learner predicts the slowest node, then inspects estimated vs actual rows, buffers and time, with misestimates highlighted. Real recordings.
3. Window-function visualiser: rows animate into partitions, order and frames; the learner switches between `ROWS`, `RANGE` and `GROUPS`, frame bounds and functions, predicts each output, and sees the `LAST_VALUE` trap explained. Real execution in sql.js confirms every frame.
4. Star-schema builder: the learner declares a grain and places facts, dimensions and keys; a validator flags mixed grain, a missing date dimension, fan-out joins and measures at the wrong level, then generates DDL and checks eight sample questions. Real rule checks.
5. SCD Type 2 simulator: change events (an address change, a tariff change, a late correction) hit a consumer dimension; the learner predicts the rows, compares types 1, 2, 3 and 6, and sees the matching PostgreSQL `MERGE` and dbt snapshot. Simulated; logic tested against the M4 lab.
6. File layout and pruning explorer: choose a format, partition key, file size and sort order for a week of readings, then run sample queries to see files and row groups skipped by partition pruning and min/max statistics, file counts and the small-files warning. Simulated with a documented model calibrated against the M6 lab.
7. Spark DAG and shuffle visualiser: the learner composes a job (read, filter, join, group, window, write) and sees stages split at shuffles, partition sizes and task times, then moves a skew slider and toggles AQE, broadcasting and salting to watch stragglers appear or vanish. Simulated with a cost model calibrated against recorded Spark UI metrics.
8. Airflow scheduling simulator: the learner sets the schedule, timetable (trigger or data-interval), start date, `catchup` and time zone and adds manual runs and a backfill; a timeline shows each run's logical date, data interval and start time, with feedback on common mistakes. Real rules, checked against recorded Airflow 3.4 output.
9. Streaming watermark and window simulator: events with event and arrival times flow into tumbling, sliding or session windows; the learner sets the watermark delay and output mode, predicts which late events count, and sees state size and results change. Real algorithm matching Spark semantics, checked against recorded runs.
10. Data-quality rule builder: the learner builds checks (not null, unique, accepted values, ranges, freshness, row-count change), runs them in sql.js and exports them as dbt YAML, a GX expectation suite or a data contract. Real execution; exports validated against each tool's schema.

### A9. Portfolio projects

All four belong to the GridMitra data platform and read as one system.

#### P1 · SQL and modelling pack (M2–M4)

- Problem and features: analysts need trustworthy numbers fast. Deliver 20 tested analytical queries, five tuned billing queries with plan notes, and a documented star schema with SCD2 tariffs and consumers. Stack: PostgreSQL 19, DuckDB.
- Acceptance: every query passes the checker; each tuned query is at least 5 times faster with an explained plan; marts reconcile with the source; SCD2 history passes tests. Stretch: the same model in DuckDB with `QUALIFY` and as-of joins.
- Publish: README with the bus matrix, ER and star diagrams, grain statements, a before-and-after performance table.
- Resume bullets: "Cut month-end billing queries from [X] s to [Y] s through plan analysis, indexing and partitioning." "Designed a star schema with SCD Type 2 history answering [N] business questions with reconciled totals."

#### P2 · Daily billing pipeline (M5–M10)

- Problem and features: turn raw readings into daily consumption and monthly bills every day, safely re-runnable: a typed Python ingester, Parquet landing, a Spark aggregation, an Airflow 3 DAG keyed on data intervals, and dbt marts with tests, contracts, an incremental fact and a tariff snapshot.
- Acceptance: a 7-day backfill equals seven daily runs (checksums); a killed and re-run task leaves no duplicates; `dbt build` passes; late readings land in the right day; the tuned Spark job is at least 4 times faster than the starter. Stretch: Spark Declarative Pipelines version on Spark 4.3.
- Publish: README with the pipeline diagram, DAG screenshots, the dbt lineage graph, test counts and run times.
- Resume bullets: "Built an idempotent Airflow and dbt pipeline processing [N] million readings a day, with backfills matching daily runs exactly." "Tuned a skewed Spark job from [X] minutes to [Y] minutes using AQE, salting and broadcast joins."

#### P3 · Lakehouse with CDC and real-time outages (M11, M13, M14)

- Problem and features: billing changes and outages need fresher data than nightly batch: Delta and Iceberg tables with a REST catalogue, Debezium CDC into SCD2 lakehouse tables, and a Structured Streaming outage-alert job with watermarks, plus a Flink SQL version.
- Acceptance: CDC replays inserts, updates and deletes correctly after a connector restart; time travel reproduces an issued bill; outage alerts count late events as specified and resume without duplicates after a restart; the Iceberg table reads the same in Spark, DuckDB and PyIceberg. Stretch: Real-Time Mode on Spark 4.3 with measured latency.
- Publish: README with failure-case sequence diagrams, replay results, latency measurements and the version matrix.
- Resume bullets: "Streamed billing changes with Debezium into SCD2 lakehouse tables with [X] seconds end-to-end latency and no lost deletes." "Built real-time outage detection over [N] events per second with correct late-data handling across restarts."

#### P4 · Capstone: GridMitra data platform (M12, M15–M19)

- Problem and features: run the platform as a production-like system: P2 and P3 together, data contracts and quality gates, OpenLineage, masking, row-level security and a verified erasure workflow, slim CI with write-audit-publish, a cost report, tamper-detection features for the ML team, and a design document for national scale.
- Acceptance: `make platform-up` and `make demo` succeed from a clean clone on a 16 GB laptop; the Wh/kWh fault is blocked and its impact shown; the erasure test finds no trace; a breaking pull request is blocked; the cost report cites sources; a 10-minute pitch. Stretch: the gold layer on Databricks Free Edition.
- Publish: README (overview, C4 container diagram, run steps, ADRs, data contracts, test strategy, SLOs, costs, limitations), a 3-minute demo script and the design document.
- Resume bullets: "Built a data platform with contracts, lineage and CI/CD that caught [M] planted data faults before dashboards." "Implemented DPDP-style erasure across PostgreSQL, lakehouse snapshots and derived marts, verified by automated tests."

### A10. Interview preparation

Question bank: at least 200 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports; every live-SQL question has an executable solution and test data.

| Category | Count |
|---|---|
| Live SQL and SQL concepts | 40 |
| Query performance and database internals | 15 |
| Data modelling | 22 |
| Python, DataFrames and file formats | 15 |
| Spark internals and tuning | 25 |
| Orchestration with Airflow | 14 |
| dbt and transformation | 12 |
| Lakehouse, table formats and warehouses | 16 |
| Streaming and CDC | 15 |
| Quality, governance and DataOps | 10 |
| Pipeline design (full designs) | 8 |
| Behavioural and project stories | 8 |

#### Must-include questions

1. `ROW_NUMBER`, `RANK` and `DENSE_RANK`: when do their results differ?
2. Find the top three consumers per feeder for each month.
3. Remove duplicates, keeping only the latest record per key.
4. Why does `LAST_VALUE` return the current row by default, and how do you fix it?
5. Compute a running total and a rolling 7-day average.
6. Find the periods when each meter was offline (gaps and islands).
7. Write a recursive CTE for a hierarchy, and stop it from looping on cycles.
8. Compute month-over-month growth and a retention cohort table.
9. `WHERE`, `HAVING` and `QUALIFY`: what does each filter, and why does `NOT IN` with a NULL return nothing?
10. Here is an `EXPLAIN ANALYZE` output: why is this query slow?
11. Hash, merge and nested-loop joins: when does the optimiser pick each?
12. When does an index not help, and how do you order the columns of a composite index?
13. How does partition pruning work, and how can a query defeat it?
14. Star vs snowflake schema, and what is the grain of a fact table?
15. Implement SCD Type 2. How do you handle a late-arriving dimension change?
16. Give an example each of a transaction, periodic snapshot and accumulating snapshot fact.
17. Data Vault, dimensional model or one big table: how do you choose?
18. Why Parquet? Explain row groups, statistics and predicate pushdown.
19. What is the small-files problem, and how do you fix it?
20. Explain Spark's jobs, stages, tasks and shuffles.
21. What makes a transformation wide, and what triggers a shuffle?
22. Broadcast join vs sort-merge join: when does broadcasting fail?
23. How do you detect and fix data skew in a Spark join?
24. What does Adaptive Query Execution change at run time?
25. Why are Python UDFs slow, and what are the alternatives?
26. A daily DAG runs at 00:00 on 2 January. What are its logical date and data interval in Airflow 3 with a bare cron string, and with `CronDataIntervalTimetable`?
27. How do you make a pipeline idempotent and safe to backfill?
28. What changed in Airflow 3, and why do tasks no longer talk to the metadata database?
29. Which dbt incremental strategy would you use for late-arriving data, and why?
30. How do Delta Lake and Iceberg each provide ACID transactions on object storage?
31. Event time vs processing time: what is a watermark?
32. What does exactly-once really guarantee in a streaming pipeline, end to end?
33. How does CDC with Debezium work, and how do you apply deletes downstream?
34. How do you design a data contract and catch a breaking upstream change?
35. How do you handle a right-to-erasure request in a lakehouse with time travel?
36. Design a pipeline for 2 million smart meters reporting every 15 minutes.
37. Tell me about a data incident you handled and what you changed afterwards.

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): a total doubled overnight (join fan-out); a Spark job stuck on its last task (a skewed key); an out-of-memory driver (broadcasting a large table); yesterday's data missing after the Airflow 3 upgrade (cron strings now give zero-width intervals); duplicates after a retry (a non-idempotent append); valid events dropped (a tight watermark); queries slower after a month of writes (small files); time travel failing (expired snapshots); database disk filling (an inactive replication slot); a cloud bill spike (an unpartitioned scheduled scan).

Design exercises: smart-meter ingestion and billing at national scale; ride-hailing trips analytics; CDC from 40 service databases into a lakehouse; real-time alerting; migrating a nightly Oracle ETL to an ELT lakehouse.

| Mock format | Length | Structure |
|---|---|---|
| Live SQL | 45 min | Four questions of rising difficulty, thinking aloud, edge-case testing |
| Data modelling | 45 min | Clarify the process, grain, star schema, SCD choices, three queries against the model |
| Pipeline design | 60 min | Requirements and volumes (10), architecture (20), deep dive on correctness and late data (15), quality, governance and cost (10), wrap-up (5) |
| Spark and internals | 30 min | Rapid questions, then one plan or Spark UI screenshot to diagnose |
| Debugging | 30 min | Two scenario drills |
| Behavioural | 30 min | Four STAR stories: ownership, conflict, failure, learning |

Rubric, 1 to 4 on each: correctness, depth (explains why), trade-offs, production awareness (idempotency, late data, cost, privacy) and communication, with examples of a 2 and a 4. A mean of 3 or more in the SQL, modelling and design mocks suggests Data Engineer II readiness.

Certifications (optional): the Databricks Certified Data Engineer Associate maps best to M7 to M12; its August 2026 guide lists 45 scored questions and Lakeflow-era domains (ingestion and loading, transformation and modelling, Lakeflow Jobs, CI/CD, governance and security). AWS Certified Data Engineer – Associate, Google Professional Data Engineer and SnowPro Core suit cloud-specific employers. None is required. If wanted, show the current domains and weights, offer 45 original questions labelled "Practice", and advise booking after two practice scores of 80% or more.

### A11. Running scenario, look and extras

Scenario: GridMitra, a fictional electricity distribution company serving the Pune and Hyderabad circles, with about 1.8 million consumers whose smart meters send readings every 15 minutes, rooftop-solar net metering, prepaid and postpaid billing, UPI payments, outage management and a consumer app. Consistent data: meters like `MTR-PNQ-0012345`, consumers like `CON-HYD-004512`, feeders like `FDR-PNQ-KOTH-07` under substations and circles, bills like `BIL-PNQ-2027-01-004512`, tariffs with slabs and time-of-day rates (illustrative, never presented as a real tariff order), readings in kWh with a voltage and power-factor column. People: Asha (data engineering lead), Nikhil (analytics engineer), Zoya (analyst), Harish (platform on-call) and Meenal (data protection officer). The story escalates: CSV exports that crash spreadsheets (M1), month-end queries that crawl (M3), ninety days of readings for Spark (M7, M8), a tariff change that needs a backfill (M9, M10), a billing dispute answered with time travel (M11), bills that change after issue (M13), monsoon outages with meters reconnecting hours later (M14), a Wh-instead-of-kWh feed (M15), an erasure request (M16), a cloud bill spike (M17) and the ML team's tamper-detection request (M18). All data is synthetic; no real utility's systems or tariffs are described.

Look: accent `#0369a1` (sky blue) with a soft tint such as `#f0f9ff`, and lighter tuned blues for the dark theme so that text and buttons pass contrast checks. Motif: transmission lines between substation nodes for icons, headers and a progress line that "energises" as modules finish. Diagrams use cylinders for databases, stacked sheets for files, layered slabs for bronze, silver and gold tables, pipes for streams, gears for jobs, clocks for schedules, solid arrows for data and dashed arrows for control or lineage. No vendor or project logos.

Cheat sheets: window functions and frames; analytical SQL patterns; reading PostgreSQL plans; index types; modelling and SCD types; Polars and DuckDB; Parquet and partitioning; PySpark; Spark tuning settings; Airflow scheduling; dbt commands and selectors; Delta and Iceberg maintenance; Structured Streaming; Debezium settings; data-quality checks; DPDP dates. Glossary: at least 120 terms, with US spellings (`modeling`, `catalog`, `normalization`) as search aliases. Extra pages: a version matrix with check dates and the reason for each pin (Spark, Delta, Iceberg and catalogue); a "Changed in 2026" page (Airflow 3.4 task loops, dbt v2 distributions and the Fivetran merger, DuckDB 2.0's storage format, Polars 2.0 defaults, Spark's quarterly releases, MinIO archived, GX Core's new steward, Soda Core's licence); a SQL dialect comparison (PostgreSQL, SQLite, DuckDB, Spark SQL, BigQuery, Snowflake); and a printable pipeline production-readiness checklist.

### A12. Verify at build time

1. Spark's current release (4.3.0 on 30 October 2026) and maintenance lines (4.1.4, 4.2.1), and the newest line supported by both Delta (4.5.0 supports 4.1 to 4.3) and Iceberg (1.12.0 runtimes stop at 4.1); set the lab pin from this.
2. Airflow 3.4.x: the cron default (`create_cron_data_intervals` is False, so cron strings use `CronTriggerTimetable`), task loops, asset APIs, the `catchup` default, backfills, and provider versions (OpenLineage, Apache Spark, Kubernetes, Standard).
3. dbt: the support window for dbt Core 1.12, the dbt v2 distributions (`dbt` proprietary, `dbt-oss` Apache-2.0), v2 adapter coverage for PostgreSQL and DuckDB extensions, and `dbt-autofix`.
4. DuckDB 2.0.x LTS (its storage format is unreadable by 1.x; 1.4 support ended on 17 November 2026), dbt-duckdb compatibility, and DuckDB-Wasm's version and size (the EH build was about 36 MB) if offered on demand.
5. sql.js (1.17.0 with SQLite 3.54.1 and a 688 KB wasm file) and which exercises need recorded PostgreSQL output because SQLite lacks the feature.
6. Delta Lake (4.5.0) and Iceberg (1.12.0; v3 adopted, v4 in development) features used in labs, PyIceberg (0.12) write support, and Polaris (1.9.1) and Lakekeeper image tags.
7. The S3-compatible store: MinIO's archived status and SeaweedFS (4.59) or RustFS (1.1.0) compatibility with S3A, DuckDB `httpfs`, PyIceberg and the REST catalogue.
8. Kafka (4.4.0), Debezium (3.8.0.Final, images on quay.io) and Flink (2.4.0) tags, and Flink's Kafka connector release for Kafka 4.x.
9. PostgreSQL's current major (19 at the time of writing), `EXPLAIN` defaults (buffers with `ANALYZE` since 18), skip scan and logical replication settings used in M13.
10. Data quality tools: GX Core (1.25.0; GX Cloud closed on 1 June 2026), Soda Core's licence (Elastic License 2.0), the Open Data Contract Standard version and `datacontract-cli` (1.3.1).
11. OpenLineage (1.56.0) and Marquez maintenance (last release 0.50.0, October 2024); pick another lineage UI if Marquez no longer reads current events.
12. Free tiers: Databricks Free Edition limits, the Snowflake trial (30 days, $400 of credits at the time of writing), BigQuery sandbox limits (tables expire after 60 days), and Redshift Serverless trial credits.
13. DPDP Act and Rules dates (consent managers from 13 November 2026, most duties from 13 May 2027) and any amendments or Board guidance.
14. The Databricks Data Engineer Associate guide (version, domain weights, price in India), the AWS Data Engineer – Associate exam status, and the Google Professional Data Engineer guide.
15. pandas (3.1.x) and Polars (2.x) behaviour used in lessons, including Polars 2.0's streaming engine as default and its row-order changes.

### A13. Course-specific acceptance checks

- [ ] Every playground exercise executes in the embedded sql.js and is checked by comparing result sets; exercises needing PostgreSQL or DuckDB features show labelled recorded output.
- [ ] Every lab's verify script passes from a clean clone on WSL 2 with 16 GB using the documented Compose profiles, and the README records measured peak memory per profile.
- [ ] An idempotency test runs the daily billing DAG twice for the same interval and a 7-day backfill, and the resulting marts are byte-identical by checksum.
- [ ] The Airflow scheduling simulator and the watermark simulator match recorded Airflow 3.4 and Spark runs for 15 reference cases each.
- [ ] The erasure test proves that one consumer cannot be found in PostgreSQL, current lakehouse tables, expired snapshots, marts or exports after the workflow runs.
- [ ] The question bank meets the A10 counts and includes all 37 must-include questions, each with a model answer and two follow-ups; every live-SQL question runs against its test data.
- [ ] The version matrix lists every pinned component (Spark, Delta, Iceberg, catalogue, Airflow, dbt, DuckDB, Kafka, Debezium, Flink, object store) with check dates and the reason for each pin.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `data-engineering-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `data-eng-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `data-engineering-course` with no shared history (`git switch --orphan data-engineering-course`), as the other guides in that repository do. Put `data-engineering-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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

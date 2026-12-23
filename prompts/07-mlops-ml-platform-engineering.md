# 07 · MLOps and ML Platform Engineering

> **What this is:** A complete prompt for an AI coding agent. The agent builds `mlops-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/07-mlops-ml-platform-engineering.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `mlops-course.html` on a new branch, `mlops-course` |
| **Length** | 80 sessions of about 60 minutes, about 9 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | B · Add the AI premium (course 3 of 4) |
| **Why it pays** | Draup's analysis of 2.85 million job descriptions puts MLOps, deployment and monitoring among the biggest AI pay premiums; German MLOps engineers earn a €109,691 median (Levels.fyi, Dec 2026). Sources: [Dice on Draup](https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last), [Levels.fyi Germany](https://www.levels.fyi/t/software-engineer/locations/germany) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal ML platform engineer who has run ML platforms in production for years: fraud scoring at checkout, recommendation feeds, nightly batch scoring and self-hosted LLM serving. You have carried the pager for models, debugged training-serving skew and GPU out-of-memory errors at 2 a.m., and written the post-incident reviews. You have hired MLOps and ML platform engineers for product companies and global capability centres in Bengaluru, Hyderabad and Pune and for teams in Amsterdam and Berlin, and you design hands-on training that takes software engineers from a notebook to a monitored, rollback-ready service. Write like a senior colleague reviewing a design: specific about versions and numbers, sceptical of any claim without a measurement, and honest about what each tool does not do.

### A2. What you are building

"MLOps and ML Platform Engineering" takes a Java and SQL developer with academic ML experience to job-ready MLOps or ML platform engineer level: able to make training reproducible, build validated feature and training pipelines, serve classical models and LLMs on Kubernetes, release them safely, monitor drift and defend every choice in interviews. The learner builds one fictional marketplace's ML platform step by step, from a notebook hand-over to a fraud-scoring service with a feature store, nightly pipelines, canary releases and drift-triggered retraining, plus a self-hosted LLM assistant with evaluation gates and a cost dashboard. Everything runs on a laptop (WSL 2, Docker and kind) and on free Kaggle or Colab GPUs.

| Item | Value |
|---|---|
| Output file | `mlops-course.html` |
| Storage key | `mlops-course:v1` |
| Branch name | `mlops-course` |
| Course length | 80 sessions of about 60 minutes (about 80 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 9 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA every day in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java gives him testing, packaging and service habits that many notebook-first ML candidates lack; SQL makes feature queries, point-in-time joins and validation rules quick to learn; his academic ML work makes training loops and metrics familiar; his training role makes him good at explaining decisions.
- Expected gaps: Python projects beyond notebooks; Docker and Kubernetes for ML (GPUs, large images, model storage); tracking and registries; feature stores and skew; orchestration; serving performance (batching, ONNX, latency percentiles); LLM serving maths (KV cache, quantisation); drift and delayed labels; CI/CD and release strategies for models; governance, security and GPU cost.
- Assumptions: he has done the Machine Learning and Deep Learning course or similar and knows Kubernetes basics; short refreshers are included. A Windows 11 laptop with WSL 2 and Docker, 16 GB RAM recommended (8 GB works with a single-node kind cluster and one Compose profile at a time), 60 GB free disk and no local NVIDIA GPU; GPU labs run on Kaggle or Colab. The iPhone is for reading, quizzes, flashcards and the calculators.
- Budget: free tools, free GPU notebooks and free tiers only; no cloud account is needed. Optional and clearly marked: an hour or two on a cloud GPU to compare with the free T4 (budget alert at ₹500), and the AWS Certified Machine Learning Engineer – Associate exam fee.
- Boundaries: model building and the modelling half of ML system design belong to the Machine Learning and Deep Learning course; prompts, RAG and agents to Generative AI and LLM Engineering; Kubernetes fundamentals to Docker and Kubernetes; GitHub Actions and Argo CD to DevOps; Prometheus, alerting and SLOs to SRE and Observability; Airflow, Spark and lakehouse tables to Data Engineering; A/B-test statistics to Data Science and Statistics; AI threats to Cybersecurity. Give short refreshers and name the course for depth.

### A4. Job-ready outcomes

By the end, the learner can:

1. Turn a notebook into a tested, locked, containerised project whose training run can be reproduced months later from a Git tag.
2. Version data, pipelines and models with DVC, and explain when lakeFS or table-format time travel fits better.
3. Run a shared MLflow 3 server, log runs with data and code lineage, and promote or roll back models by moving aliases.
4. Validate data at ingestion, training and serving with pandera and Pydantic, and agree data contracts upstream.
5. Build point-in-time correct training sets and online features with Feast, and prove the absence of skew with logged features.
6. Build and schedule Kubeflow Pipelines with gates, caching and recurring runs, and compare them with Airflow 3 and Prefect.
7. Explain GPU memory, mixed precision and data-parallel and sharded training, and run resumable multi-GPU training on free T4s.
8. Serve models in batch, real-time and streaming modes with FastAPI, BentoML and ONNX Runtime, and prove a p95 target with load tests.
9. Deploy and autoscale models on Kubernetes with KServe, and explain GPU scheduling, GPU sharing and cold starts.
10. Serve an open LLM with vLLM, size its KV cache, choose a quantisation, benchmark latency and throughput, and compute cost per million tokens.
11. Build CI/CD and continuous training with model tests and gates, and release models through shadow and canary stages that roll back automatically.
12. Monitor drift with delayed labels, retrain safely, run LLMOps (prompt registry, evaluation gates, tracing, gateway, cost) and produce governance evidence such as model cards, signed models and an EU AI Act triage.

Target job titles: in India, MLOps Engineer, ML Platform Engineer, Machine Learning Engineer (MLOps), AI Infrastructure Engineer and ML Engineer II at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, MLOps Engineer, ML Platform Engineer and AI Platform Engineer in the Netherlands, Germany and Ireland, and ML-infrastructure internal transfers at Big Tech.

What postings and interviewers check (December 2026):

- Indian MLOps postings ask for Python, Docker, Kubernetes, MLflow, Airflow or Kubeflow, one managed ML platform (SageMaker, Vertex AI or Databricks), CI/CD and drift monitoring; newer postings add LLMOps (tracing, evaluation, agent observability) and vLLM or Triton serving; platform roles add GPU capacity, Terraform and GitOps.
- Draup's analysis of about 2.85 million job descriptions (reported by Dice, August 2026) puts the largest AI pay premiums on production skills: deployment, monitoring, evaluation, security and reliability.
- 2026 interview guides and reports repeat one cluster: canary and blue-green releases, training-serving skew and feature stores, rolling back a model in minutes, telling a data problem from a model problem, Kubernetes probes and autoscaling, an ML system design round (fraud or recommendations) and a project deep dive.
- European loops often add a take-home task with tests and a design discussion on cost and governance; EU AI Act awareness helps in the Netherlands and Germany.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Reproducible foundations | 1–16 (16, M1–M3) | Lifecycle and roles, uv, Docker, tests, DVC, MLflow tracking and registry | Mixed test; reproduce a registered model from its run and data hash and explain a planted metric difference, in 45 minutes |
| 2. Data, features and pipelines | 17–32 (16, M4–M6) | Validation, data contracts, point-in-time features, Feast, Kubeflow Pipelines | Mixed test; repair a pipeline with a leaky point-in-time join and a wrongly reused cache |
| 3. Training and serving | 33–53 (21, M7–M10) | GPUs, distributed training, packaging, ONNX, KServe, GPU scheduling, vLLM | Mixed test; diagnose a vLLM out-of-memory error and a Pending GPU Pod |
| 4. Operating models | 54–65 (12, M11–M12) | Model tests, CI/CD, continuous training, shadow and canary releases, drift, delayed labels | Mixed test; an incident drill: find why approvals fell 6%, roll back, write the review |
| 5. LLMOps, governance and interviews | 66–80 (15, M13–M15) | Prompt registry, evaluation gates, tracing, gateways, governance, security, GPU cost, ML system design | Final test, a 45-minute ML system design mock and the capstone demo |

Session mix (80): 82 lessons in 55 sessions (28 full lessons and 54 lessons of 30 minutes, paired within a module), 15 labs that build the four portfolio projects, 5 reviews and 5 checkpoints. Every lesson ends with "Say this in the interview", and every review and checkpoint includes a 10-minute spoken question.

Paces: Light, 6 a week, about 13–14 weeks; Standard, 9 a week, about 9 weeks; Intensive, 14 a week (2 every day), about 6 weeks. Suggest Light during interview weeks to protect the daily DSA practice.

### A6. Syllabus

Each module heading counts its lessons, its lab and any review or checkpoint. A lesson marked "(30 min)" shares a session with another 30-minute lesson in the same module. Labs run on the laptop (Compose or kind) unless marked "GPU" (Kaggle or Colab, always with a CPU-sized configuration).

#### M1 · Foundations: the ML lifecycle and reproducible projects (5 sessions)

Sets out what MLOps must solve and builds the project skeleton that every later lab extends.

- 1.1 Why ML systems fail in production (30 min): code, data and model change independently; silent and gradual failures; hidden technical debt (glue code, pipeline jungles, undeclared consumers, feedback loops); what MLOps covers and what other courses own
- 1.2 The lifecycle, maturity levels and roles (30 min): framing to retraining; Google's levels 0 to 2 and Microsoft's five-level model; data scientist, ML engineer and ML platform engineer; the platform as a product; KaarigarHaat at level 0
- 1.3 An ML refresher for platform engineers (30 min): splits by time and entity, leakage, baselines, precision and recall at a threshold, calibration, why offline metrics and business metrics disagree (depth in the Machine Learning and Deep Learning course)
- 1.4 Python projects with uv: `pyproject.toml`, `uv.lock` and `uv sync --locked`, pinned Python versions, dependency groups, CPU and CUDA PyTorch wheels and index URLs, `uv run`, tools and scripts; conda or pixi only when native libraries demand it
- 1.5 Structure, configuration, tests and determinism (30 min): src layout, notebooks to modules with Jupytext, typed settings with Pydantic Settings, ruff, mypy and pre-commit, pytest with tiny fixtures, Hypothesis for feature functions, seeds and the limits of bitwise reproducibility on GPUs
- 1.6 Docker images for ML workloads: CUDA base images and driver compatibility, multi-stage builds with `uv` cache mounts, CPU-only images for serving, layer order for large wheels, image size (CPU vs CUDA PyTorch), non-root users, pinning by digest, keeping data out with `.dockerignore`
- Lab: "The notebook hand-over": turn Sameer's fraud notebook into a locked, tested, containerised project; done when a clean clone builds and `uv run train` gives the same AUC-PR to four decimal places in two containers, and a risk list names ten production gaps

#### M2 · Data and model versioning with DVC (5 sessions)

Makes "which data trained this model?" answerable with one command, before tracking and pipelines build on it.

- 2.1 Why version data and models (30 min): reproducibility, audit, rollback and lineage; content addressing and hashes; Git LFS limits; DVC, lakeFS and table-format time travel compared; the storage cost of copies
- 2.2 DVC fundamentals and remotes (30 min): `dvc init`, `dvc add`, `.dvc` files and the cache, S3-compatible remotes on SeaweedFS, `dvc push`, `pull` and `checkout`, credentials, WSL file-system speed, DVC under lakeFS stewardship since November 2025
- 2.3 DVC pipelines, parameters and experiments: `dvc.yaml` stages with deps and outs, `params.yaml`, `dvc.lock`, metrics and plots, `dvc repro` and stage caching, `dvc exp run`, experiment queues and `dvc exp show`, promoting an experiment to a branch
- 2.4 Versioning at scale (30 min): lakeFS branches, commits and zero-copy merges for data lakes; Iceberg and Delta snapshots and time travel (depth in Data Engineering); retention and storage cost; where DVC stops scaling
- 2.5 Datasets as products (30 min): dataset cards and datasheets, licences and consent, PII tags, frozen evaluation sets, split manifests, a golden test set that never trains a model
- Lab: "Which data trained v3?": version KaarigarHaat's order data on SeaweedFS, build a prepare, featurise and train pipeline, run three experiments, then rebuild an older model from its Git tag; done when `dvc repro` reports nothing to do and the model hash matches the original
- Review: mixed quiz on M1 and M2, due flashcards, and a 10-minute spoken drill ("prove which data and code produced this model")

#### M3 · Experiment tracking and the model registry with MLflow (6 sessions)

Gives every run a record and every deployable model a version, an alias and an owner.

- 3.1 Experiment tracking with MLflow 3: server architecture (PostgreSQL backend store, S3-compatible artefact store, proxied artefact access), runs, parameters, metrics, tags and artefacts, autologging, system metrics, nested runs, comparing runs in the UI and API
- 3.2 MLflow models: flavours and `pyfunc`, signatures and input examples, the `LoggedModel` entity added in MLflow 3, dependency capture, loading by URI, `mlflow models serve`, models from code, `MLFLOW_ALLOW_MODEL_CODE_EXECUTION`, and why a pickled model is code
- 3.3 The model registry (30 min): registered models and versions, aliases such as `@champion` and `@challenger`, tags that record gate results, stages (deprecated since 2.9) and how to migrate off them, promotion across environments, approvals and audit trails
- 3.4 Hyperparameter tuning you can trust (30 min): Optuna studies logged to MLflow, pruning, search spaces and budgets, cross-validation vs a holdout, overfitting the validation set, seeded and repeatable studies
- 3.5 Running a shared tracking server (30 min): authentication, permissions and workspaces, backups, `mlflow db upgrade` before upgrades, artefact lifecycle rules, managed options (Databricks, SageMaker, Vertex AI) and Weights & Biases as awareness
- 3.6 What to log (30 min): Git SHA, DVC data hash, `uv.lock` hash and image digest; metrics with confidence intervals; slice metrics and plots; run-naming rules; the cost of logging everything
- Lab: "Champion and challenger": run a shared MLflow server in Compose, log logistic-regression and LightGBM fraud models with full lineage, register both, serve `models:/fraud-score@champion`, promote the challenger, then roll back by moving the alias; done when the rollback takes under a minute with no redeploy
- Checkpoint: Phase 1 mixed test and a practical: reproduce a registered model from its run and data hash, then find why its metrics differ from the recorded ones (a planted unpinned dependency), in 45 minutes

#### M4 · Data validation and data contracts (4 sessions)

Stops bad data before it trains or scores a model, because bad data causes more ML incidents than bad models.

- 4.1 What breaks ML data (30 min): schema drift, nulls, unit changes (paise vs rupees), new categories, duplicates, label leakage, late and noisy labels (chargebacks arrive 30 to 90 days later); validating at ingestion, training and serving
- 4.2 DataFrame validation with pandera: `DataFrameModel` schemas, built-in and custom checks, `nullable` and `coerce`, lazy validation with complete error reports, statistical hypothesis checks, pandas and Polars back ends, checks inside pipeline steps and tests
- 4.3 GX Core and other validators (30 min): expectation suites, checkpoints and data docs in GX Core 1.x (Fivetran stewardship since May 2026; GX Cloud closed on 1 June 2026), Soda Core's move to the Elastic License 2.0, choosing a validator
- 4.4 Data contracts with upstream teams (30 min): schema, meaning, freshness and volume SLAs, ownership, versioning and a breaking-change process, the Open Data Contract Standard, contract checks in CI (depth in Data Engineering)
- 4.5 Validating at the serving boundary (30 min): Pydantic request models, range and enum checks, unknown categories and defaults, rejecting vs imputing, logging rejected requests, one shared schema package for training and serving
- Lab: "Stop the bad batch": add pandera checks to the pipeline and Pydantic validation to the API; done when three planted upstream changes (amounts in paise, a new payment method, 20% missing pincodes) fail the build with readable reports, and malformed requests get a 422 response that names the field

#### M5 · Features, point-in-time correctness and Feast (6 sessions)

Teaches the feature problems that silently ruin models, and the feature store that prevents most of them.

- 5.1 Features in production (30 min): batch, streaming and on-demand features, entity keys, aggregation windows, freshness and TTLs, reuse and ownership, the compute and storage cost of a feature
- 5.2 Point-in-time correctness and training-serving skew: as-of joins, event time vs label time, leakage from future rows, skew from duplicated logic, defaults, time zones (IST vs UTC) and stale online values; detecting skew by logging served features and comparing them offline
- 5.3 Feast in practice: entities, data sources, feature views and feature services, `feast apply` and the registry, offline stores (file, DuckDB, PostgreSQL), online stores (Valkey or PostgreSQL), `get_historical_features`, `feast materialize-incremental` and `get_online_features`
- 5.4 Streaming and on-demand features (30 min): push sources, aggregates computed from a Kafka stream (refresher; depth in the Kafka course), on-demand feature views for request-time inputs, latency budgets for feature lookups
- 5.5 Operating a feature store (30 min): materialisation schedules and backfills, freshness monitoring, experimental feature-view versioning, access control, patching (CVE-2026-55563), cost, and when a team does not need one
- 5.6 Embeddings as features (30 min): embedding pipelines, storing the embedding model version with the vectors, re-embedding cost, nearest-neighbour indexes as online stores, drift in embedding space
- Lab: "Same feature, two paths": build buyer velocity, seller dispute rate and device age in Feast (Parquet offline, Valkey online); done when a point-in-time training set is generated, 1,000 logged online lookups match offline values within 0.5%, and a planted UTC/IST bug is found and fixed
- Review: mixed quiz on M3 to M5, due flashcards and a spoken skew-diagnosis drill

#### M6 · ML pipelines with Kubeflow Pipelines (6 sessions)

Turns validate, train, evaluate and register into one scheduled pipeline. Kubeflow Pipelines is the primary tool: it is ML-specific, runs locally and on Kubernetes, and its DSL also runs on Vertex AI Pipelines and OpenShift AI.

- 6.1 Orchestration for ML, and choosing a tool (30 min): DAGs, idempotency, retries, caching, artefact passing, schedules vs events; ML needs (lineage, GPU steps, large artefacts); Kubeflow Pipelines, Airflow 3, Prefect 3, ZenML, Dagster, Metaflow and Flyte compared
- 6.2 KFP components, artefacts and local runs: `@dsl.component` lightweight Python components (base image, packages), container components, artefact types (`Dataset`, `Model`, `Metrics`, `ClassificationMetrics`), parameters, compiling to IR YAML, `kfp.local` with `SubprocessRunner` and `DockerRunner`
- 6.3 Control flow, caching and resources (30 min): `dsl.If`, `dsl.ParallelFor` and `dsl.Collected`, exit handlers, cache keys and when to switch caching off, CPU, memory and GPU requests, retries and timeouts, Pydantic inputs and outputs
- 6.4 KFP on Kubernetes: a standalone install on kind (Argo Workflows, API server, ML Metadata, SeaweedFS as the default object store since KFP 2.15), experiments, runs and recurring runs, lineage in the UI, run retention, the planned removal of v1 support in Kubeflow 27.03
- 6.5 Airflow, Prefect and ZenML for ML teams (30 min): asset-triggered retraining and `KubernetesPodOperator` in Airflow 3 (depth in Data Engineering), Prefect flows and caching, ZenML stacks; working with a data team's Airflow from an ML team's KFP
- 6.6 Pipeline design patterns (30 min): train, evaluate, gate and register; retraining on historical windows; idempotent outputs keyed by run; a small-data fast path for CI; secrets from Kubernetes Secrets, never from parameters
- Lab: "Nightly fraud training pipeline": validate, build features, train, evaluate, gate and register in KFP, run it with `DockerRunner`, then on KFP on kind as a nightly recurring run; done when a failing gate blocks registration and a re-run with unchanged inputs is served from the cache
- Checkpoint: Phase 2 mixed test and a practical: repair a provided pipeline with a leaky point-in-time join and a wrongly reused cache, proven by a corrected metric and the lineage view, in 45 minutes

#### M7 · Training at scale: GPUs, distribution and spot capacity (4 sessions)

Explains what large training costs and how to make it survive interruptions, using free GPUs.

- 7.1 GPUs for ML engineers: memory for weights, gradients, optimiser states and activations; mixed precision (fp16 with loss scaling, bf16 where supported, FP8 as awareness); utilisation vs throughput; `nvidia-smi` and DCGM metrics; data-loader bottlenecks; T4, L4, A100 and H100 compared
- 7.2 Distributed training concepts: data parallelism with DDP and NCCL all-reduce, sharded data parallelism (FSDP2 and ZeRO stages), tensor and pipeline parallelism in outline, gradient accumulation, `torchrun`, scaling efficiency, and when two GPUs are slower than one
- 7.3 Checkpoints and spot capacity (30 min): spot and preemptible VMs (two minutes' notice on AWS, 30 seconds on Google Cloud), checkpoint-interval maths, resumable data loaders, checkpoints in object storage, savings vs risk
- 7.4 Training jobs on Kubernetes and tuning at scale (30 min): gang scheduling, Kubeflow Trainer `TrainJob` (2.4), Kueue quotas, dynamic resource allocation (GA in Kubernetes 1.34), Katib's deprecation and the alpha `OptimizationJob`, Optuna with shared storage, Ray Train and KubeRay as awareness
- Lab (GPU): "Two T4s, one model": train the two-tower recommender on Kaggle's two T4s with DDP and fp16, kill it mid-epoch and resume; done when a table shows samples per second for one vs two GPUs and fp32 vs fp16, and the resumed loss curve matches an uninterrupted run within 1%

#### M8 · Packaging and serving models (6 sessions)

Turns a registered model into a fast, safe service, and picks the serving mode for each use case.

- 8.1 Serving patterns and latency budgets (30 min): batch, online, streaming and embedded inference; precomputation; a latency budget per hop at checkout; why fraud scoring is online while recommendations are batch plus online re-ranking
- 8.2 Model formats and their risks (30 min): pickle and joblib run code on load; skops, safetensors, ONNX and `torch.export`; scanning artefacts with ModelScan; pinning library versions to the artefact
- 8.3 A FastAPI model service: Pydantic request and response models, loading by MLflow alias at start-up, warm-up, health and readiness, sync vs async handlers for CPU-bound inference, thread pools, timeouts, structured logs with request ID, features, score and model version
- 8.4 ONNX Runtime and CPU optimisation: converting scikit-learn and LightGBM with skl2onnx and onnxmltools, exporting PyTorch, graph optimisation levels, dynamic INT8 quantisation, intra-op threads, execution providers (CPU, CUDA, TensorRT), numerical tolerance checks, measured speed-ups
- 8.5 BentoML and Dynamo-Triton (30 min): BentoML services, adaptive batching and Bento images (Modular acquired BentoML in February 2026; it stays Apache-2.0); NVIDIA Dynamo-Triton (formerly Triton Inference Server) with its model repository, `config.pbtxt`, dynamic batching, instance groups and `perf_analyzer`, and when it pays off
- 8.6 Batch and streaming inference (30 min): nightly scoring jobs with DuckDB or Spark, predictions stored with model version and run ID, idempotent re-runs and backfills, scoring from Kafka with at-least-once delivery and idempotent writes
- Lab: "Fraud score under 50 ms": serve the champion with FastAPI (native model), FastAPI with ONNX Runtime, and BentoML with adaptive batching, then load-test with Locust at 50, 200 and 500 requests per second; done when the chosen option meets p95 under 50 ms at 200 requests per second on the recorded hardware
- Review: mixed quiz on M6 to M8 and a spoken "cut this latency" drill

#### M9 · Model serving on Kubernetes (5 sessions)

Runs models as Kubernetes services that scale, share GPUs and update without dropping requests.

- 9.1 Kubernetes refresher for serving (30 min): Deployments, Services, probes, requests and limits, HPA, ConfigMaps and Secrets, a kind cluster with a local registry (depth in the Docker and Kubernetes course)
- 9.2 KServe InferenceService: controller, predictor, transformer and explainer; serving runtimes (scikit-learn, XGBoost, LightGBM, MLflow, Triton, Hugging Face); storage URIs and the storage initialiser; Standard (raw Deployment) vs Knative mode; the V1 and Open Inference Protocol APIs
- 9.3 Autoscaling inference (30 min): CPU-based HPA vs concurrency and requests per second, KEDA triggers on Prometheus queries, scale-to-zero and cold starts, minimum replicas for checkout-critical models, queue-based scaling for batch work
- 9.4 GPUs on Kubernetes: the NVIDIA GPU Operator and device plugin, `nvidia.com/gpu` requests, taints, tolerations and node pools, time-slicing vs MPS vs MIG, DRA resource claims, bin-packing, DCGM exporter metrics; practised on kind with fake GPU capacity advertised on nodes (scheduling only)
- 9.5 Model loading and caching (30 min): baking models into images vs the storage initialiser, LocalModelCache, start-up time against model size, multi-model serving, memory budgets per Pod
- 9.6 Operating a serving platform (30 min): rolling updates under tight GPU quotas, PodDisruptionBudgets, gateway timeouts and retries, payload logging with sampling and PII rules, Seldon Core 2 under the Business Source License, Ray Serve as awareness
- Lab: "Fraud model on KServe": deploy the ONNX model as an InferenceService loading from SeaweedFS, add a transformer that fetches Feast online features, and autoscale with KEDA under a Locust ramp; done when p95 stays under 80 ms at 300 requests per second and a rolling update drops zero requests

#### M10 · LLM serving infrastructure (6 sessions)

Covers the infrastructure side of self-hosted LLMs: memory, throughput, cost and routing on Kubernetes.

- 10.1 How LLM inference uses a GPU: prefill vs decode, why decoding is bound by memory bandwidth, KV-cache size (2 × layers × KV heads × head dimension × tokens × bytes), batch size vs latency, time to first token (TTFT), inter-token latency (ITL), throughput and goodput
- 10.2 vLLM in production: PagedAttention, continuous batching, prefix caching, chunked prefill, `--max-model-len`, `--gpu-memory-utilization` and `--max-num-seqs`, tensor parallelism, the OpenAI-compatible server, API keys (and the 0.35.0 fix for a `--root-path` authentication bypass), Prometheus metrics
- 10.3 Quantisation and benchmarking (30 min): INT4 (AWQ, GPTQ), FP8 and NVFP4 on newer GPUs, FP8 KV cache, GGUF for CPUs; what a T4 supports (fp16, not bf16 or FP8); measuring quality loss on an eval set; `vllm bench serve` with realistic lengths and concurrency sweeps
- 10.4 Self-host or API (30 min): break-even maths (GPU hours vs tokens), data residency, SGLang, TensorRT-LLM, NVIDIA Dynamo and llama.cpp compared, Ollama for development only, when not to self-host (application-level routing and caching in the Generative AI course)
- 10.5 LLM serving on Kubernetes: KServe `LLMInferenceService` built on llm-d, the Gateway API Inference Extension (`InferencePool` and the endpoint picker), prefix-cache-aware and load-aware routing, prefill/decode disaggregation in concept, autoscaling on queue depth and KV-cache use, weight caching, multi-LoRA serving, scale-to-zero trade-offs
- Lab (GPU): "Serve a small model on a free T4": run vLLM with a 1–4B open model in fp16 and AWQ INT4, benchmark at concurrency 1, 8 and 32, and compute cost per million output tokens at recorded T4 and L4 prices; done when the report shows TTFT and ITL percentiles, throughput, KV-cache headroom and the quality change on 50 golden prompts (CPU fallback: llama.cpp)
- Checkpoint: Phase 3 mixed test and a practical: from recorded logs, find why vLLM ran out of memory at 16 users and why a KServe GPU Pod stays Pending, and fix both, in 45 minutes

#### M11 · CI/CD, continuous training and safe rollouts (6 sessions)

Automates testing and promotion, then exposes each new model to a small slice of traffic before everyone sees it.

- 11.1 Testing ML systems: unit tests for feature code, data tests, model tests (minimum functionality, invariance, directional expectations), slice and fairness gates, latency and memory tests, the ML Test Score rubric, keeping the suite under 10 minutes
- 11.2 CI for ML with GitHub Actions (30 min): lint, unit tests, data checks, training on a sample, evaluation, then build, scan and push the image; caching; OIDC instead of long-lived keys; GPU jobs on self-hosted runners; free-minute rules (depth in the DevOps course)
- 11.3 Continuous training and promotion gates (30 min): triggers (schedule, a new data asset, a drift alert), champion vs challenger on a frozen set and a recent slice, confidence intervals, human approval for high-risk models, recording the decision as registry tags
- 11.4 GitOps for models (30 min): the model version as configuration, Argo CD syncing KServe manifests, promotion by pull request, rollback by Git revert or alias move, environment parity (depth in the DevOps course)
- 11.5 Shadow, canary and blue-green releases: mirrored shadow traffic compared offline, canary steps (5%, 25%, 100%) with automatic rollback on error rate, latency and score distribution, blue-green for instant switches, KServe canary traffic and Gateway API weights, Argo Rollouts as awareness
- 11.6 Online experiments for models (30 min): A/B tests (randomisation unit, guardrail metrics, sample size, sample-ratio mismatch), interleaving for rankers, bandits as awareness, feedback loops that hide labels (blocked orders never charge back); statistics in Data Science and Statistics
- Lab: "Ship v2 safely": a GitHub Actions workflow trains and gates a challenger and opens a pull request that bumps the model version; it runs in shadow on kind, then as a 10% and 50% canary; done when a planted bad model rolls back automatically within five minutes and a good one reaches 100% with no failed requests
- Review: mixed quiz on M9 to M11 and a spoken release-strategy drill

#### M12 · Monitoring, drift and retraining (6 sessions)

Shows how models decay, how to see it early and how to retrain without shipping a worse model.

- 12.1 What to monitor (30 min): service health, data quality, feature drift, prediction drift, concept drift, performance with delayed labels and business KPIs; prediction logs with IDs so that labels can be joined later
- 12.2 Drift statistics: PSI with bins and the 0.1 and 0.25 rules of thumb, the Kolmogorov–Smirnov test, chi-squared, Jensen–Shannon and Wasserstein distances; why huge samples make every test significant; reference windows; seasonality such as the Diwali sale; multiple testing across 200 features
- 12.3 Evidently and other tools (30 min): Evidently 0.7's `Report`, `Dataset` and `DataDefinition` API, presets, default tests by column type and sample size, thresholds, snapshots; pin pandas below 3.1 for Evidently 0.7.23; NannyML performance estimation and alibi-detect (Business Source License) as awareness
- 12.4 Model metrics in Prometheus and Grafana (30 min): prediction counts, score histograms and feature null rates exported from the service, label-join jobs, label cardinality limits, alert rules and dashboards (depth in the SRE and Observability course)
- 12.5 Delayed labels, decay and retraining policy: chargebacks 30 to 90 days late, proxy metrics, performance estimation, scheduled vs triggered retraining, window choice, guarding against retraining on broken or poisoned data, backtesting the policy on history
- 12.6 Incident response for ML (30 min): triage (data, code, model or the world), rollback to the previous alias, a rules fallback, working with the risk team, post-incident reviews and follow-ups
- Lab: "Fraudsters adapt": replay eight weeks of synthetic traffic with a planted covariate shift (a new UPI app) and concept drift (a new fraud pattern), compute daily PSI and KS, alert in Grafana and trigger KFP retraining from the alert; done when the alert fires within two simulated days and the retrained model passes the gate
- Checkpoint: Phase 4 mixed test and a practical: the fraud model's approval rate fell 6% overnight; find the cause in dashboards, logs and drift reports (an upstream unit change), roll back and write the incident note, in 45 minutes

#### M13 · LLMOps (5 sessions)

Applies versioning, testing, release and monitoring to LLM features, from the platform side.

- 13.1 What changes with LLMs (30 min): new artefacts (prompts, model snapshots, retrieval indexes, tool definitions), non-determinism, evaluation instead of accuracy, cost per request, provider model deprecations, ownership between platform and product teams
- 13.2 Prompt and model versioning (30 min): the MLflow prompt registry with versions and aliases, prompts as code, pinned model snapshots, configuration bundles (prompt, model, parameters, index version) promoted together
- 13.3 Evaluation pipelines: golden sets and their upkeep, LLM judges calibrated against human labels, MLflow GenAI evaluation with scorers, regression gates in CI, online evaluation on sampled traces, production traces as test cases (with consent); promptfoo and DeepEval as alternatives
- 13.4 Tracing and observability (30 min): MLflow Tracing and the OpenTelemetry GenAI semantic conventions, spans for retrieval, tools and model calls, token and cost attributes, PII redaction in traces, Arize Phoenix (Elastic License 2.0) and Langfuse as awareness
- 13.5 Guardrails and AI gateways as platform services: input and output policies, PII redaction, safety classifiers, per-team keys and rate limits, routing and fallback, response caching, the MLflow AI Gateway, NeMo Guardrails as awareness, the latency cost of each guard (threats in the Cybersecurity course)
- 13.6 LLM cost and capacity (30 min): tokens per request, prompt and prefix caching, model cascades, batch APIs, budgets and alerts per team, showback, cost per resolved question
- Lab: "Seller assistant in production": put the provided RAG assistant behind a gateway with a prompt registry, traces, a CI evaluation gate and a cost dashboard, using the M10 vLLM server or a free-tier API; done when a prompt change that drops the golden-set score by 5 points is blocked and the dashboard shows cost per 1,000 questions

#### M14 · Governance, security and GPU cost (5 sessions)

Produces the evidence that auditors, security teams and finance ask for before a model ships.

- 14.1 Model governance and documentation (30 min): model cards, datasheets, a model inventory, lineage across DVC, MLflow, KFP and OpenLineage, approvals and audit trails, bank-style model risk management as a reference
- 14.2 The EU AI Act and India's DPDP Act in outline: risk tiers; high-risk duties (risk management, data governance, documentation, logging, human oversight, accuracy, post-market monitoring); general-purpose AI duties; Annex III dates after the Digital Omnibus; the fraud-detection carve-out; DPDP consent, purpose limitation and erasure for training data; not legal advice
- 14.3 Responsible ML checks in the pipeline (30 min): Fairlearn metrics as gates, slice reports, SHAP summaries as release artefacts, human review for borderline scores, documenting the trade-off chosen
- 14.4 Securing the ML supply chain (30 min): unsafe deserialisation, model scanning, signing models with OpenSSF model signing and Sigstore, SBOMs and CycloneDX ML-BOMs, pinned dependencies, secrets, patching MLflow, Feast and vLLM CVEs
- 14.5 GPU cost management (30 min): utilisation and idle time, right-sizing, spot capacity, scale to zero, batching and quantisation, GPU sharing, commitments and reservations, showback per team, a walk-through of the cost calculator
- Lab: "Audit-ready release": produce the fraud model's card, a lineage graph, a signed model verified at deploy time, an ML-BOM, a fairness gate and an EU AI Act triage note, plus a GPU cost report for the assistant; done when the deploy rejects an unsigned model and the pack passes its self-check list
- Review: mixed quiz on M12 to M14 and a spoken governance drill

#### M15 · ML system design, capstone and interviews (5 sessions)

Turns the platform into a portfolio and practises the interview rounds. The ML course teaches the modelling side of ML system design; this module covers data, serving, monitoring and the platform.

- 15.1 The ML system design interview, with fraud detection: a method (clarify, metrics and costs, data and labels, features, model, serving, monitoring, iteration) applied to marketplace fraud, covering rules plus a model, the latency budget, imbalance, delayed labels, adversarial drift, review queues and cost-based thresholds
- 15.2 Designing recommendations: candidate generation with two-tower retrieval and an approximate nearest-neighbour index, ranking, real-time features, nightly batch candidates, cold start, feedback loops and position bias, offline and online evaluation, serving cost
- 15.3 Platform design and troubleshooting rounds (30 min): "design an ML platform for 30 data scientists", "design LLM serving for five teams", structured troubleshooting out loud, trade-off questions about the capstone
- 15.4 Projects, stories and the pitch (30 min): presenting P1 to P4 with numbers, five STAR stories (a skew bug, a rollback, a GPU bill, a disagreement with data science, a failed retrain), resume bullets
- Lab: capstone integration: one command brings up the platform on kind and runs the fraud flow end to end (data, features, pipeline, registry, canary, monitoring, retraining) plus the assistant with its gates; done when the P4 acceptance checklist passes and a 5-minute demo is recorded
- Checkpoint: final mixed test (15 minutes) and a 45-minute ML system design mock scored with the A10 rubric

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of 23 December 2026) |
|---|---|
| Python and packaging | Python 3.13 with `uv` 0.14 (kserve 0.21 does not yet support 3.14); ruff, mypy, pytest 9, Hypothesis |
| Containers and clusters | Docker Engine in WSL 2 or Docker Desktop, Compose v5; kind 0.33 with a Kubernetes 1.37 node image (Kubeflow 26.10 is tested on 1.35–1.37); kubectl; Helm |
| Storage and services | PostgreSQL 19, SeaweedFS 4.59 as the S3-compatible store (MinIO's community repository was archived in April 2026 and its Docker Hub images removed), Valkey 9 |
| Versioning and tracking | DVC 3.67, MLflow 3.19 (server and client; needs Python 3.11 or newer), Optuna 5.1 |
| Data and features | pandas 3.0.x in labs that use Evidently (pandas 3.1.2 breaks Evidently 0.7.23), Polars 2.2, pandera 0.37, GX Core 1.25 (awareness), Feast 0.69 |
| Pipelines and training | Kubeflow Pipelines 2.18 SDK and standalone manifests, Kubeflow Trainer 2.4 and Kueue 0.21 (read and simulate), PyTorch 2.16 (CPU locally, CUDA on Kaggle and Colab), scikit-learn 1.10, LightGBM 4.7 |
| Serving | FastAPI, ONNX Runtime 1.32 with skl2onnx and onnxmltools, BentoML 1.4, NVIDIA Dynamo-Triton CPU container (2.76 at the time of writing), KServe 0.21 (0.22 in release candidates), KEDA 2.21, Locust 2.48 |
| LLM serving and LLMOps | vLLM 0.35 on a Kaggle or Colab T4, llama.cpp as the CPU fallback, llm-d 1.1 and Gateway API Inference Extension 1.6 (read and simulate), MLflow tracing, prompt registry, evaluation and AI Gateway |
| Monitoring, governance and CI | Evidently 0.7.23, Prometheus 3, Grafana 13, Fairlearn 0.16, ModelScan, OpenSSF `model-signing`, CycloneDX; GitHub Actions (free for public repositories); Argo CD 3 (optional) |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a `.wslconfig` memory cap (10 GB on a 16 GB laptop); code in the Linux file system (`~/kaarigarhaat`), never `/mnt/c`; Docker Engine inside WSL; `uv python install 3.13`; scripts to create and delete the kind cluster. macOS: Homebrew, `uv`, a Docker-compatible runtime and arm64 images. Linux: native Docker Engine. Show OS tabs only where commands differ.

GPU access: Kaggle offers two T4s with 16 GB each (P100s were retired on 15 September 2026), about 30 GPU hours a week and 12-hour sessions after phone verification; Colab's free tier usually gives one T4 with no published quota. On a T4, use fp16 (no bf16 or FP8). Every GPU lab records GPU minutes used, saves checkpoints to a Kaggle dataset or Drive, and ships a CPU-sized configuration with its expected run time.

Cost guardrails: the default path costs nothing. Never expose a notebook, MLflow or vLLM server through a public tunnel, and stop GPU sessions when done. For the optional cloud GPU: a ₹500 budget alert, spot capacity, an auto-shutdown timer and a verified teardown script. Locally, `make down` deletes the kind cluster and Compose volumes, and KFP run retention is switched on.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `pyproject.toml`, `uv.lock`, `compose.yaml` or `k8s/`, `verify.sh` (plus `verify.ps1` that calls WSL) and `expected-output.txt`; GPU labs add a `kaggle/` notebook. Shared pieces: `labs/platform/` with Compose profiles `core` (PostgreSQL, SeaweedFS, MLflow), `features` (Valkey, Feast) and `monitor` (Prometheus, Grafana), each with its measured memory; `labs/kind/` cluster configs; and `labs/data/generate_kaarigarhaat.py`, a seeded generator with documented fraud patterns, skew bugs and drift scenarios, so that learners can check whether their monitoring found what was planted. Verify scripts end with PASS or FAIL.

In-browser execution: MLflow, KFP, KServe and vLLM need servers and containers, so labs run locally. Widgets compute their maths for real in JavaScript; CLI and UI outputs are recordings labelled "Recorded from a real run" with versions and date. Optional: Pyodide on demand (the Part B exception) for small NumPy, pandas and SciPy exercises in M4 and M12, with downloadable scripts as the offline alternative.

### A8. Interactive widgets for this course

1. Drift detector playground: two adjustable distributions (numeric mean, spread, skew and mixtures; categorical shares and a new category). The learner sets sample sizes and bins, picks PSI, KS, chi-squared, Jensen–Shannon or Wasserstein, and predicts "drift or not" first; feedback explains false alarms at large samples, binning effects and seasonal shifts. Real maths, cross-checked against SciPy and Evidently.
2. Training-serving skew visualiser: a timeline of one buyer's orders, label times and feature values. The learner builds a training row with a naive or an as-of join and toggles TTL, time zone and late data; the widget highlights leaked future rows and offline vs online differences. Real join logic on synthetic data.
3. ML pipeline DAG builder: the learner connects steps (ingest, validate, features, split, train, evaluate, gate, register, deploy) and artefacts. A validator flags cycles, missing validation, evaluation on training data, a missing gate and stale caching, then exports a KFP skeleton. Checks are real; execution is simulated.
4. Model registry simulator: the learner moves `champion` and `challenger` aliases, applies gates and rolls back; each action shows the matching MLflow client call and its effect on serving by alias, and stage transitions appear only as "Legacy". Simulated; calls recorded from MLflow 3.19.
5. Inference batching simulator: arrival rate, maximum batch size, maximum wait, a per-batch cost model, replicas and CPU or GPU profiles feed a discrete-event simulation of queue length, latency percentiles and throughput; the learner finds settings that meet an SLO. Simulated, calibrated against M8 recordings.
6. Deployment-strategy simulator: shadow, canary, blue-green and A/B over simulated traffic. The learner sets splits, steps and rollback thresholds for a challenger with hidden regressions (latency, false positives on one segment, a crash on a rare input); feedback shows what each strategy detects, the user impact and the time to detect. Simulated.
7. KV-cache and GPU memory calculator: model presets or custom values, dtype or quantisation, context length and concurrency give weight memory, KV cache per token and per sequence, maximum concurrent sequences on T4, L4, A100 and H100, and headroom, with an out-of-memory warning. Real arithmetic; presets cite model cards.
8. GPU serving cost calculator: throughput (recorded or the learner's own), utilisation, GPU price (on-demand or spot, editable, with source and check date), hours and replicas give cost per million tokens and per 1,000 requests, the monthly bill, break-even against API prices and the effect of scale to zero. Real arithmetic.
9. EU AI Act triage helper: questions about a use case (domain, affected people, EU users, fraud detection vs credit scoring, use of a general-purpose model) return the likely risk tier with the Annex point, provider and deployer duties, the post-Omnibus dates and the course evidence that helps. Rules encoded from the regulation with article references and test cases; marked "not legal advice" on every screen.

### A9. Portfolio projects

All four belong to the KaarigarHaat ML platform and read as one system.

#### P1 · Reproducible fraud model (M1–M3)

- Problem and features: Sameer's fraud notebook cannot be re-run; deliver a locked, tested, containerised training project with a DVC-versioned pipeline, MLflow tracking with lineage, and registry aliases. Stack: Python 3.13, `uv`, Docker, DVC, SeaweedFS, MLflow 3, LightGBM.
- Acceptance: a clean clone reproduces the registered metrics to four decimal places; `dvc repro` does nothing on unchanged inputs; every version links Git SHA, data hash and image digest; rollback by alias takes under a minute. Stretch: a lakeFS branch per experiment.
- Publish: README with reproduce steps and a lineage diagram, an experiment comparison table, and a "what changed from the notebook" note.
- Resume bullets: "Made fraud-model training reproducible from a Git tag, cutting re-creation time from [X days] to [Y minutes]." "Set up an MLflow 3 server and registry with alias-based promotion and rollback for [N] models."

#### P2 · Feature and training pipeline (M4–M6)

- Problem and features: models were trained on leaky joins and unvalidated data. Build pandera and Pydantic validation, a data contract, Feast feature views, point-in-time training sets, and a nightly KFP pipeline (validate, features, train, evaluate, gate, register) on kind.
- Acceptance: three planted data faults blocked with readable reports; offline vs online mismatch below 0.5% on 1,000 requests; the gate blocks a worse model; a cached re-run takes under 2 minutes; lineage from model to data is visible. Stretch: a streaming feature through a push source; an Airflow 3 asset-triggered variant.
- Publish: README with the pipeline diagram, skew-test results, the contract and a sample failing report.
- Resume bullets: "Built a Feast feature pipeline with point-in-time correct training sets, cutting offline–online feature mismatch from [X%] to [Y%]." "Automated nightly training in Kubeflow Pipelines with validation and promotion gates across [N] steps."

#### P3 · Real-time fraud scoring platform (M8, M9, M11, M12)

- Problem and features: checkout needs a score within its latency budget at sale peaks, and releases must not hurt approvals. Serve the ONNX model on KServe with a Feast transformer and KEDA; add CI with model tests, GitOps promotion, shadow and canary releases with automatic rollback, dashboards, drift reports and drift-triggered retraining.
- Acceptance: p95 under 80 ms at 300 requests per second on kind (hardware recorded); zero failed requests during rollouts; a planted bad model rolled back within 5 minutes; the drift alert fires within 2 simulated days; the retrained model passes the gate. Stretch: a Triton variant.
- Publish: architecture diagram, load-test and rollout results, dashboards as JSON, a runbook and the M12 incident write-up.
- Resume bullets: "Served a fraud model on KServe at p95 [X] ms and [Y] requests per second with autoscaling and zero-downtime rollouts." "Introduced shadow and canary releases with automatic rollback that caught [N] bad models before full traffic."

#### P4 · Capstone: KaarigarHaat ML platform (M7, M10, M13–M15)

- Problem and features: bring the platform together and add the GPU workloads: P1 to P3 started by one command; the two-tower recommender trained with DDP on free T4s, with nightly batch candidates in Valkey; the seller assistant on vLLM (or a free-tier API) behind a gateway with a prompt registry, evaluation gate, traces, guardrails and a cost dashboard; a governance pack (model cards, lineage, signed models, ML-BOM, AI Act triage); and a design document for recommendations.
- Acceptance: `make platform-up` and `make demo` succeed from a clean clone on a 16 GB laptop; P1 to P3 acceptance still passes; the assistant's gate blocks a regressing prompt; an unsigned model is rejected; cost per million tokens is reported with sources; a 10-minute pitch. Stretch: llm-d routing on one cloud GPU node within the spend cap.
- Publish: README (overview, C4 container diagram, run steps, ADRs, test strategy, metrics, limitations), a 3-minute demo script, the design document and the governance pack.
- Resume bullets: "Built an end-to-end ML platform (features, pipelines, serving, monitoring, LLMOps) deployable with one command." "Served an open LLM with vLLM at [X] tokens per second on a T4 and cut cost per million tokens by [Y%] with INT4 quantisation."

### A10. Interview preparation

Question bank: at least 170 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports.

| Category | Count |
|---|---|
| ML lifecycle, reproducibility and versioning | 18 |
| Experiment tracking, registries and pipelines | 20 |
| Data validation, features and training-serving skew | 18 |
| Training at scale and GPUs | 12 |
| Serving, inference optimisation and Kubernetes | 24 |
| LLM serving and LLMOps | 20 |
| CI/CD, model testing and release strategies | 16 |
| Monitoring, drift and retraining | 18 |
| Governance, security and cost | 12 |
| ML system design (full designs) | 8 |
| Behavioural and project stories | 8 |

#### Must-include questions

1. What is MLOps, and how does an ML system differ from an ordinary software service?
2. How do you make a training run reproducible a year later?
3. DVC, lakeFS or table-format time travel: when would you use each?
4. What do you log for every training run, and why?
5. How does a model registry support promotion and rollback, and why did MLflow replace stages with aliases?
6. What is training-serving skew? Give three causes and how you would detect each.
7. What is point-in-time correctness, and how does a feature store provide it?
8. When does a team not need a feature store?
9. How do you validate data before training and at serving time?
10. Design a training pipeline with gates. What makes a step idempotent and safe to cache?
11. Kubeflow Pipelines, Airflow or Prefect: how do you choose?
12. How does data-parallel training work, and what do DDP, FSDP and ZeRO each shard?
13. How do you train safely on spot instances?
14. Batch, online or streaming inference: which would you pick for fraud scoring and for recommendations, and why?
15. Why is a pickled model a security risk, and what would you use instead?
16. How would you halve the p99 latency of a CPU model service?
17. Walk through what happens when you apply a KServe InferenceService.
18. How do you autoscale an inference service, and why is CPU utilisation often the wrong signal?
19. Compare time-slicing, MPS and MIG for sharing GPUs.
20. Explain prefill and decode, and why decoding is memory-bound.
21. Estimate the KV-cache memory for a given model and context length. What limits the number of concurrent users?
22. What problems do PagedAttention and continuous batching solve?
23. What does quantisation cost you, and how do you measure it?
24. How do you test a model before it ships?
25. Shadow, canary or A/B test: what does each tell you, and what can go wrong?
26. How do you decide to promote a challenger over the champion?
27. Data drift, prediction drift and concept drift: how do they differ, and how do you detect each?
28. How do PSI and the KS test work, and why do drift alerts fire too often on large samples?
29. Labels arrive 60 days late. How do you monitor model performance in the meantime?
30. When should retraining be scheduled and when triggered, and how do you stop a bad retrain from shipping?
31. How do you version and evaluate prompts and LLM model upgrades?
32. What belongs in an AI gateway, and why?
33. What does the EU AI Act require of a high-risk system, and is fraud detection high-risk?
34. How would you cut an inference platform's GPU bill by 40% without breaking the SLO?
35. Design a real-time fraud detection system for a marketplace.
36. Tell me about a model that failed in production and what you changed afterwards.

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): strong offline AUC but falling approvals online (IST/UTC skew); p99 spikes every few minutes (model reload on scale-down); a KServe Pod stuck Pending (a GPU taint with no toleration); vLLM out of memory at 16 users (`--max-model-len` too high); a re-run that reuses a stale cache (the key ignores the data version); daily drift alerts after a sale (the reference window); a worse retrained model (a new leaky feature); a model that passes CI but fails to load (an unpinned library); stale online features (a failed materialisation job); LLM cost doubled after a prompt change (longer outputs, broken prefix cache).

Design exercises: real-time fraud detection; marketplace recommendations; an ML platform for 30 data scientists; LLM serving for five teams with budgets; nightly batch scoring for 50 million buyers.

| Mock format | Length | Structure |
|---|---|---|
| ML system design | 45 min | Clarify (5), metrics and data (10), architecture and serving (15), monitoring and iteration (10), wrap-up (5) |
| MLOps deep dive | 45 min | Capstone walkthrough, three decisions drilled, one failure story |
| Troubleshooting | 30 min | Two drills, thinking aloud |
| Practical coding | 45 min | Write and test a feature function, a validated FastAPI endpoint or a KFP component, then review it |
| Behavioural | 30 min | Four STAR stories: ownership, conflict, failure, learning |

Rubric, 1 to 4 on each: correctness, depth (explains why), trade-offs, production awareness (failure modes, monitoring, cost) and communication, with examples of a 2 and a 4. A mean of 3 or more in the design and deep-dive mocks suggests MLOps Engineer II readiness.

Certifications (optional): AWS Certified Machine Learning Engineer – Associate moved to MLA-C02 on 29 September 2026, with four domains (Data Preparation for ML and AI 28%; ML Model and Foundation Model Development 24%; Deployment and Orchestration of ML and AI Workflows 24%; Operating, Monitoring, and Securing ML and AI Solutions 24%) and new GenAI, Bedrock and agent content; AWS lists 13 January 2027 as the last day for MLA-C01. Google's Professional Machine Learning Engineer and Databricks' ML certifications are alternatives. None is required. If wanted, map each course skill to its SageMaker or Bedrock equivalent, offer 40 original questions labelled "Practice", and advise booking after two practice scores of 80% or more.

### A11. Running scenario, look and extras

Scenario: KaarigarHaat, a fictional online marketplace from Hyderabad (HITEC City) that connects about 40,000 artisans and small sellers with buyers across India, with a partner warehouse near Amsterdam for EU shipping from 2027. Payments are UPI, cards, cash on delivery and "Pay Later". Its models: `fraud-score` (real-time order risk at checkout), `for-you` (home-feed recommendations from a two-tower model) and `seller-assist` (an LLM assistant for seller policy questions). Consistent data: orders like `KH-HYD-2027-000123`, buyers like `BUY-PNQ-004512`, sellers `SEL-JAI-00042` (block-printed textiles, Jaipur) and `SEL-KAN-00007` (silk sarees, Kanchipuram), amounts stored as integer paise and shown in rupees, and fraud labels from chargebacks and refused deliveries that arrive 30 to 90 days later. People: Divya (ML platform lead), Sameer (data scientist), Gauri (risk analyst), Tenzin (on-call engineer) and Joost (EU compliance contact). The story escalates: the notebook hand-over (M1), an auditor asking which data trained v3 (M2, M3), a paise-vs-rupees change (M4), an IST/UTC skew bug (M5), the Utsav Diwali sale latency budget (M8, M9), the assistant's GPU bill (M10), a bad release caught by the canary (M11), fraudsters moving to a new UPI app (M12), a prompt change that degrades answers (M13) and the EU launch review (M14). All data is synthetic; no real company's internals appear, and the Pay Later credit model appears only as an AI Act example.

Look: accent `#0f766e` (teal) with a soft tint such as `#f0fdfa`, and lighter tuned teals for the dark theme so that text and buttons pass contrast checks. Motif: a closed loop (train, deploy, monitor, retrain) drawn as a ring of nodes for icons, headers and the progress ring. Diagrams use rounded boxes for services, cylinders for stores, hexagons for pipeline steps, stacked cards with pill-shaped alias tags for model versions, a gauge for drift, a chip outline for GPUs, solid arrows for requests and dashed arrows for asynchronous flows. No vendor or project logos; draw neutral, labelled icons.

Cheat sheets: `uv` and Docker for ML; DVC; MLflow; pandera; Feast; the KFP DSL; GPU memory and KV-cache formulas; serving performance; KServe fields; vLLM flags; drift statistics; release strategies; an ML incident runbook; regulation dates. Glossary: at least 120 terms, with US spellings (`optimize`, `artifact`, `modeling`) as search aliases. Extra pages: a version matrix with check dates; a "Changed in 2026" page (MinIO archived, DVC under lakeFS, BentoML under Modular, Triton renamed Dynamo-Triton, Katib deprecated, KFP v1 removal planned, MLflow stages replaced by aliases, Kaggle P100s retired, the AI Act Digital Omnibus, GX Core's new steward, Soda Core's licence); an open-source to managed-service map (SageMaker, Vertex AI, Azure ML, Databricks); and a printable model production-readiness checklist.

### A12. Verify at build time

1. MLflow's latest release (3.19.0 on 21 December 2026, Python 3.11 or newer), its alias, prompt-registry, GenAI evaluation and AI Gateway APIs, and whether MLflow 4 is announced.
2. Kubeflow's release (26.10: KFP 2.18, Trainer 2.4, KServe 0.21, Kubernetes 1.35–1.37), `kfp.local` runners, the KFP v1 removal date (27.03) and `OptimizationJob` status.
3. KServe's release (0.21.0; 0.22.0-rc1 appeared on 9 December 2026): deployment-mode names, canary fields, KEDA integration and `LLMInferenceService` fields.
4. vLLM's release (0.35.0 on 8 December 2026): removed flags, image Python and CUDA versions, T4 support for the chosen quantisation formats, `vllm bench serve` options.
5. Free GPU rules: Kaggle (two T4s since the P100 retirement on 15 September 2026, about 30 hours a week, 12-hour sessions) and Colab's free tier.
6. DVC's maintenance under lakeFS (last release 3.67.1 on 31 March 2026) and lakeFS licensing.
7. Feast's release (0.69.0 on 4 December 2026), the fix for CVE-2026-55563, and Valkey support in its Redis online store.
8. Evidently's release (0.7.23) and pandas compatibility: on 23 December 2026 it failed to import with pandas 3.1.2 and worked with 3.0.6.
9. The S3-compatible store: MinIO's archived status, and SeaweedFS (4.59) compatibility with DVC, MLflow, KFP and the KServe storage initialiser (RustFS as the fallback).
10. Python support across lab libraries (kserve 0.21 below 3.14; scikit-learn 1.10 needs 3.12 or newer; vLLM below 3.15) and whether 3.14 can replace 3.13.
11. BentoML under Modular (1.4.40), Dynamo-Triton's release and container tags, ONNX Runtime (1.32) and skl2onnx coverage for LightGBM.
12. Gateway API Inference Extension (1.6) and llm-d (1.1) resource names (`InferencePool`, `InferenceObjective`) and how KServe uses them.
13. EU AI Act dates after Regulation (EU) 2026/1744 (Annex III from 2 December 2027, Annex I from 2 August 2028, content marking from 2 December 2026) and DPDP dates (most duties from 13 May 2027).
14. AWS MLA-C02 details (domains 28/24/24/24, MLA-C01 last date 13 January 2027, price in India) and the current Google Professional Machine Learning Engineer guide.
15. GPU prices for the cost calculator (on-demand and spot T4, L4, A10G, L40S and H100 in Mumbai and Frankfurt) and GitHub Actions free-usage rules.

### A13. Course-specific acceptance checks

- [ ] Every lab's verify script passes from a clean clone on WSL 2 (16 GB) and on macOS or Linux with free tools only; GPU labs pass on a free T4 and have a labelled CPU-sized fallback.
- [ ] A reproducibility test deletes all local state, runs `make reproduce MODEL_VERSION=3` and rebuilds the same fraud model (identical DVC hashes, metrics equal to four decimal places).
- [ ] The drift playground's statistics match SciPy and Evidently outputs recorded under `research/recordings/` for 20 reference cases.
- [ ] The canary lab's automated test shows a planted bad challenger rolled back automatically within five minutes with zero requests failed by the rollout.
- [ ] The KV-cache and cost calculators match hand calculations for five reference models and the recorded vLLM benchmark, and every price shows a source and check date.
- [ ] The interview bank meets the A10 category counts and includes all 36 must-include questions, each with a model answer and two follow-ups.
- [ ] Retired items (MLflow stages, MinIO images, Katib, the KFP v1 SDK, Kaggle P100s) appear only in boxes labelled "Legacy" or "Changed in 2026", each with its replacement.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `mlops-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `mlops-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `mlops-course` with no shared history (`git switch --orphan mlops-course`), as the other guides in that repository do. Put `mlops-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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

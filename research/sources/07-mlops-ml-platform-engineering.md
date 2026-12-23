# Sources: 07 · MLOps and ML Platform Engineering

Sources consulted while writing [`prompts/07-mlops-ml-platform-engineering.md`](../../prompts/07-mlops-ml-platform-engineering.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. "Date" is the date shown on the page, release or search listing; "n.d." means none was shown. Secondary sources are marked, and their facts sit in A12 for checking against the official page. Version numbers marked "API check" were read directly from PyPI, GitHub, Docker Hub or Maven Central on 23 December 2026; "local test" means the agent ran the code in a clean virtual environment that day.

## Experiment tracking, versioning and registries

1. MLflow, GitHub releases. https://github.com/mlflow/mlflow/releases. 21 Dec 2026 (3.19.0) and 16 Dec 2026 (3.18.2). 3.19.0 requires Python 3.11 or newer, adds issue detection, judges and AI Gateway changes, and needs `mlflow db upgrade`; informed M3, M13, A7 and A12 item 1.
2. MLflow, release notes index. https://mlflow.org/releases. 2 Nov 2026 (3.18.0), 6 Oct 2026 (3.17.0). GenAI evaluation, tracing and prompt features in the 3.x line; informed M13.
3. AWS What's New, "SageMaker MLflow Apps now support MLflow 3.16". https://aws.amazon.com/about-aws/whats-new/2026/10/mflow-version-3-16/. 27 Oct 2026. Managed MLflow on SageMaker; informed 3.5 and the managed-service map.
4. MLflow, "MLflow Model Registry" documentation. https://mlflow.org/docs/latest/model-registry.html. n.d. Aliases such as `@champion`, tags and model URIs; informed 3.3 and widget 4.
5. MLflow issue #10336, "Deprecating model registry stages". https://github.com/mlflow/mlflow/issues/10336. Nov 2023. Stages deprecated in 2.9 in favour of aliases and tags; informed 3.3, A10 question 5 and A13.
6. PR Newswire, "lakeFS Acquires DVC". https://www.prnewswire.com/news-releases/lakefs-acquires-dvc-uniting-data-version-control-pioneers-to-accelerate-ai-ready-data-302618339.html. 18 Nov 2025. DVC moved from Iterative to lakeFS; informed 2.2 and the "Changed in 2026" page.
7. DVC on GitHub (treeverse/dvc), releases (API check). https://github.com/treeverse/dvc/releases. 31 Mar 2026 (3.67.1). Latest DVC release, Apache-2.0, repository still active; informed A7 and A12 item 6.
8. DVC forum, "New tool: dvc-to-lakefs". https://discuss.dvc.org/t/new-tool-dvc-to-lakefs-zero-copy-import-from-dvc-to-lakefs/2702. Jun 2026. Zero-copy migration path to lakeFS; informed 2.4.
9. Kanerika, "Data Versioning Tools in 2026" (secondary). https://kanerika.com/blogs/data-versioning-tools/. Jul 2026. Consolidation context (Delta Lake 4.1, Iceberg v3 previews, Hudi 1.2); informed 2.1 and 2.4.

## Data validation and features

10. Feast, GitHub releases (API check). https://github.com/feast-dev/feast/releases. 4 Dec 2026 (v0.69.0). Current Feast release; informed M5 and A12 item 7.
11. Feast blog, "Feast Introduces Experimental Feature View Versioning". https://feast.dev/blog/feature-view-versioning/. Mar 2026. Informed 5.5.
12. SentinelOne vulnerability database, CVE-2026-55563 (secondary). https://www.sentinelone.com/vulnerability-database/cve-2026-55563/. Sep 2026. Remote code execution in Feast; informed 5.5, 14.4 and A12 item 7.
13. Rubin Lake technology radar, "Feast" (secondary). https://rubinlake.com/en/technology-radar/data-platforms-and-mlops/feast. May 2026. Release cadence and new offline, online and compute engines; informed 5.3 and 5.4.
14. Fivetran press release, "Fivetran to Become Steward of the Great Expectations Open Source Community and GX Core Project". https://www.fivetran.com/press/fivetran-to-become-steward-of-the-great-expectations-open-source-community-and-gx-core-project. 13 May 2026. Informed 4.3.
15. Great Expectations blog, "An Update for the Great Expectations Community". https://greatexpectations.io/blog/an-update-from-great-expectations/. May 2026. GX Cloud sold to FICO; public availability ended 1 June 2026; informed 4.3.
16. Soda, "Soda Core license update: moving to Elastic License 2.0". https://soda.io/blog/soda-core-license-update-moving-to-elastic-license. 2026. Informed 4.3 and the "Changed in 2026" page.
17. PyPI JSON API for pandera, great-expectations and pandas (API check), for example https://pypi.org/pypi/pandera/json. pandera 0.37.1 (17 Dec 2026), GX Core 1.25.0 (12 Nov 2026), pandas 3.1.2 (30 Nov 2026); informed A7.

## Pipelines, orchestration and training

18. Kubeflow blog, "Kubeflow Community Distribution 26.10 Release Announcement". https://blog.kubeflow.org/kubeflow-26.10-release/. Nov 2026. KFP 2.18.0, Trainer 2.4.0 with alpha `OptimizationJob`, Katib deprecated, KServe 0.21.0, Kubernetes 1.35–1.37, KFP v1 removal planned for 27.03, DRA support; informed M6, 7.4, A7 and A12 item 2.
19. Kubeflow docs, "Object Store Configuration". https://www.kubeflow.org/docs/components/pipelines/operator-guides/configure-object-store/. 2026. SeaweedFS replaced MinIO as the default object store from KFP 2.15; informed 6.4 and A7.
20. Kubeflow Pipelines, GitHub release 2.15.0. https://github.com/kubeflow/pipelines/releases/tag/2.15.0. Aug 2025. Same change at release level; informed 6.4.
21. Local test of `kfp` 2.18.3 (PyPI release 2 Dec 2026). `kfp.local` exposes `SubprocessRunner` and `DockerRunner`; informed 6.2 and the M6 lab.
22. PyPI and GitHub API checks for orchestrators: apache-airflow 3.4.1 (11 Dec 2026), prefect 3.9.9 (22 Dec 2026), zenml 0.100.0 (17 Dec 2026), dagster 1.13.35, metaflow 2.19.41, flytekit 1.16.32. Informed 6.1 and 6.5.
23. GitHub API checks for training on Kubernetes: kubeflow/trainer v2.4.0 (6 Nov 2026), kubernetes-sigs/kueue v0.21.2 (17 Dec 2026), ray 2.61.0 (5 Dec 2026). Informed 7.4 and A7.
24. Kaggle discussion, "Tutorial wave is converting Kaggle Notebooks into free public LLM servers". https://www.kaggle.com/discussions/product-feedback/743898. Sep 2026. P100s sunset on 15 Sep 2026, leaving T4s; the public-tunnel congestion behind the A7 tunnel rule.
25. AIMultiple, "Free cloud GPU" (secondary). https://aimultiple.com/free-cloud-gpu. Nov 2026. Two T4s with 16 GB each, 12-hour sessions, about 30 hours a week; informed A7 and A12 item 5.
26. Google Colab FAQ. https://research.google.com/colaboratory/faq.html. n.d. No guaranteed resources; free sessions of at most 12 hours; informed A7.

## Serving and GPUs

27. KServe blog, "Announcing KServe v0.21". https://kserve.github.io/website/blog/kserve-0.21-release. 4 Nov 2026. Direct KEDA autoscaling with scale to zero for `LLMInferenceService`, canary splitting on raw-deployment HTTPRoutes, LocalModelCache for LoRA, Python 3.13 support; informed M9, 10.5 and A12 item 3.
28. KServe blog, "Announcing KServe v0.17". https://kserve.github.io/website/blog/kserve-0.17-release. 13 Mar 2026. `LLMInferenceService` built on llm-d; informed 10.5.
29. KServe GitHub releases (API check). https://github.com/kserve/kserve/releases. 25 Sep 2026 (v0.21.0), 9 Dec 2026 (v0.22.0-rc1). Informed A7 and A12 item 3; the `kserve` 0.21 Python package requires Python below 3.14 (PyPI).
30. NVIDIA, "Dynamo-Triton". https://developer.nvidia.com/dynamo-triton. n.d. Triton Inference Server renamed Dynamo-Triton; informed 8.5. Triton server GitHub release v2.76.0 (22 Dec 2026, API check) informed A7.
31. Modular forum, "Modular has acquired BentoML! Ask us anything". https://forum.modular.com/t/modular-has-acquired-bentoml-ask-us-anything/2706. Feb 2026. BentoML stays Apache-2.0 and BentoCloud continues; informed 8.5 and A12 item 11.
32. PyPI API checks for serving libraries: bentoml 1.4.40 (23 Oct 2026), onnxruntime 1.32.0 (13 Nov 2026), skl2onnx 1.21.0, onnxmltools 1.17.0, fastapi 0.168.4, locust 2.48.0, seldon-core 1.19.0 (Business Source License 1.1), alibi-detect 0.13.0 (Business Source License 1.1). Informed M8, 9.6, 12.3 and A7.
33. NVIDIA GPU Operator docs, "Time-Slicing GPUs in Kubernetes". https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/gpu-sharing.html. n.d. Time-slicing mechanics; informed 9.4 and A10 question 19.
34. Kubesimplify, "NVIDIA MIG on Kubernetes" (secondary). https://blog.kubesimplify.com/slicing-gpus-in-kubernetes-with-nvidia-mig. Jul 2026. Time-slicing vs MPS vs MIG trade-offs; informed 9.4.

## LLM serving and LLMOps

35. vLLM, GitHub releases (API check). https://github.com/vllm-project/vllm/releases. 8 Dec 2026 (v0.35.0). Informed M10, A7 and A12 item 4.
36. DEV Community, "vLLM 0.35.0 upgrade checklist" (secondary). https://dev.to/metaqsolapp/vllm-0350-upgrade-checklist-python-314-images-cuda-1321-and-the-root-path-auth-bypass-fix-32g1. Dec 2026. Python 3.14 images, CUDA 13.2, removed flags and the `--root-path` authentication-bypass fix; informed 10.2 and A12 item 4.
37. Kubernetes Gateway API Inference Extension, "InferencePool". https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/. n.d. The endpoint picker tracks KV-cache use, queue length and active LoRA adapters; informed 10.5.
38. Microsoft Learn, "Inference gateway" (Application Gateway for Containers). https://learn.microsoft.com/en-ca/azure/application-gateway/for-containers/inference-gateway. Nov 2026. From v1.6 the extension defines `InferencePool` and the picker protocol, while `InferenceObjective` lives in llm-d; informed 10.5 and A12 item 12.
39. GitHub API checks: llm-d v1.1.0 (7 Dec 2026), gateway-api-inference-extension v1.6.2 (17 Sep 2026), NVIDIA Dynamo v1.8.0 (18 Dec 2026), sglang 1.0.1 (PyPI, 19 Dec 2026). Informed 10.4, 10.5 and A7.
40. PyPI API checks for LLMOps tools: arize-phoenix 23.2.0 (Elastic License 2.0), langfuse 5.3.0, nemoguardrails 0.25.0, deepeval 4.3.7. Informed 13.3 to 13.5.

## Monitoring, governance and security

41. Evidently on GitHub and PyPI (API check). https://github.com/evidentlyai/evidently. 11 Sep 2026 (v0.7.23). Informed 12.3 and A7.
42. Local test of Evidently 0.7.23. Importing failed with pandas 3.1.2 (`infer_dtype_from_object` missing) and worked with pandas 3.0.6 and 2.3.3; the default drift method for a 2,000-row numeric column was normed Wasserstein distance; informed 12.3, A7 and A12 item 8.
43. Council of the EU, "Timeline: artificial intelligence". https://www.consilium.europa.eu/en/policies/artificial-intelligence-act/timeline-artificial-intelligence/. n.d. Omnibus dates, including AI-generated content transparency from 2 December 2026; informed 14.2 and A12 item 13.
44. European Parliament press release, "AI Act: EP approves simplification measures and 'nudifier' app ban". https://www.europarl.europa.eu/news/pl/press-room/20260611IPR45207/ai-act-ep-approves-simplification-measures-and-nudifier-app-ban. 11 Jun 2026. Informed 14.2.
45. EU Artificial Intelligence Act site, "Digital Omnibus". https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/. n.d. Entry into force on 27 July 2026; informed 14.2 and widget 9.
46. National Law Review, "AI Omnibus postpones certain AI Act compliance deadlines" (secondary). https://natlawreview.com/article/eu-digital-omnibus-ai-enters-force. Jul 2026. Annex III from 2 Dec 2027 and Annex I from 2 Aug 2028; informed 14.2 and A12 item 13.
47. Press Information Bureau, "DPDP Rules, 2025 Notified". https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf. 14 Nov 2025. Informed 14.2.
48. JSA Prism newsletter, November 2025 (secondary). https://www.jsalaw.com/newsletters-and-updates/jsa-prism-infotech-november-2025/. Nov 2025. Phased dates, core duties from 13 May 2027; informed 14.2 and A12 item 13.
49. PyPI API checks for governance tooling: fairlearn 0.16.0 (22 Dec 2026), modelscan 0.8.8, model-signing 1.1.1 (OpenSSF), cyclonedx-bom 9.0.2. Informed 14.3, 14.4 and A7.

## Storage and platform components

50. GitHub API check, minio/minio. https://github.com/minio/minio. Archived; last push 24 Apr 2026; last community release RELEASE.2025-10-15T17-29-55Z. Docker Hub API check: `minio/minio` and `minio/mc` return 404. Informed A7, A11 and A12 item 9.
51. DEV Community, "Replacing MinIO in an On-Prem Lakehouse" (secondary). https://dev.to/melhosni/replacing-minio-in-an-on-prem-lakehouse-which-s3-features-your-platform-depends-on-om. Dec 2026. Archive date and no community binaries; informed A7.
52. GitHub and Docker Hub API checks: SeaweedFS 4.59 (21 Dec 2026), RustFS 1.1.0 (18 Dec 2026), kind v0.33.0 (26 Aug 2026), KEDA v2.21.2, Argo CD v3.6.7, Prometheus v3.17.0, Grafana v13.4.1, Valkey 9.2.2, NVIDIA GPU Operator v26.7.3. Informed A7.
53. PostgreSQL, versions feed. https://www.postgresql.org/versions.json. n.d. PostgreSQL 19 is the newest major (19.0); informed A7.
54. PyPI API checks for the Python toolchain: uv 0.14.0 (17 Dec 2026), torch 2.16.0 (17 Dec 2026), scikit-learn 1.10.0 (needs Python 3.12 or newer), lightgbm 4.7.0, optuna 5.1.0, polars 2.2.0. Informed A7 and A12 item 10.

## Jobs, interviews and certification

55. Dice, "The AI skills premium is rising, but which skills will last?" (reporting Draup). https://www.dice.com/career-advice/the-ai-skills-premium-is-rising-but-which-skills-will-last. 31 Aug 2026. Production skills carry the largest premiums; informed A4.
56. Indeed India, MLOps Engineer posting, Bengaluru. https://in.indeed.com/viewjob?jk=2a600209b6f6da66. Dec 2026. Infrastructure, pipelines and tooling for ML and GenAI models in production; informed A4.
57. Built In, "DataOps / MLOps Engineer II - Sigmoid". https://builtin.com/job/dataops-mlops-engineer-ii/12976525. Dec 2026. MLOps and LLMOps pipelines, Airflow, Prefect, MLflow, drift monitoring, agent observability and evaluation; informed A4.
58. Capgemini careers, "MLOps Engineer", Bangalore. https://careers.capgemini.com/job/Bangalore-MLOPs-Engineer/1393249033/. Oct 2026. Cloud ML services expected; informed A4.
59. Built In, "MLOps Engineer - Aptiv". https://builtin.com/job/mlops-engineer/9178334. Aug 2026. Airflow and MLflow pipelines on AWS; informed A4 and 6.5.
60. Huru, "MLOps Engineer Interview Questions and Answers (2026)" (secondary). https://huru.ai/mlops-engineer-interview-questions-cicd-monitoring-drift/. Oct 2026. Topic cluster for MLOps interviews; informed A10.
61. Agile Fever, "MLOps Interview Questions With Sample Answers and Follow-Ups" (secondary). https://agilefever.com/mlops-interview-questions/. Dec 2026. Data-vs-model diagnosis, fast rollback and probe questions; informed A10 drills.
62. DEV Community, "MLOps Interview Questions for DevOps and Platform Engineers" (secondary). https://dev.to/devopsinterview_cloud/mlops-interview-questions-for-devops-and-platform-engineers-43nl. Nov 2026. "How is an ML pipeline different from application CI/CD?"; informed A10.
63. Dataford, "Trainline MLOps Engineer Interview Questions & Guide 2026" (secondary). https://dataford.io/interview-guides/trainline/mlops-engineer. Sep 2026. Blue-green and canary trade-off questions in a European loop; informed A10.
64. AWS Certification, "Comparison of MLA-C01 and MLA-C02". https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/mla-02-comparison.html. 2026. Domains and weights (28/24/24/24) and the GenAI additions; informed A10 and A12 item 14.
65. AWS Certification, "AWS Certified Machine Learning Engineer – Associate". https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/. Dec 2026. The last day for MLA-C01 in all languages is 13 January 2027; informed A10 and A12 item 14.
66. DEV Community, "GitHub Actions pricing changes in 2026" (secondary). https://dev.to/kalemi/github-actions-pricing-changes-in-2026-4g0j. Nov 2026. Hosted-runner price cut and the postponed self-hosted fee; informed 11.2 and A12 item 15.
67. Cloudfleet, "How much do GitHub Actions minutes cost?" (secondary). https://cloudfleet.ai/learning/platform-engineering/github-actions-pricing/. Nov 2026. Free on public repositories; $12 of included usage on the Free plan; informed 11.2 and A7.

## Background references used for lesson design (not time-sensitive)

68. Google Cloud Architecture Center, "MLOps: Continuous delivery and automation pipelines in machine learning". https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning. n.d. Maturity levels 0 to 2; informed 1.2.
69. Microsoft Learn, "Machine Learning operations maturity model". https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/mlops-maturity-model. n.d. Five-level model; informed 1.2.
70. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", NeurIPS 2015, and Breck et al., "The ML Test Score", IEEE Big Data 2017. Informed 1.1 and 11.1.

# Job market and interview research (checked 23 December 2026)

What employers in the learner's target markets asked for in AWS-related engineering roles posted between October and December 2026, and what interview reports say about cloud engineer and solutions architect interviews. Used to tune M3, M4, M10 to M13, the interview bank (A10) and the projects.

## Method

- **First-party postings only for the main table.** I queried the public job-board APIs that employers publish their own postings through (Greenhouse and Lever, about 130 company boards tried) and the amazon.jobs search, kept postings whose title matched cloud, DevOps, platform, infrastructure, SRE, backend, solutions architect or support engineer, whose location was in Bengaluru, Hyderabad, Pune, the Netherlands, Germany or Ireland, and whose text mentions AWS. Then I kept the 21 that best match the seven target roles, dated 7 October to 23 December 2026.
- **Skills are tagged by keyword match** on each posting's text (for example "terraform", "cloudformation" or "cdk" for IaC). A tag means the posting mentions the skill, not that it is mandatory. The raw extract is in `research/data/job-postings.json`.
- **Limits.** Most Indian product companies post through systems without a public API (and LinkedIn and Naukri block automated reading), so Pune has one first-party posting; three aggregator search snippets fill the gap and are marked secondary. Titles at Amazon and at database or data-platform vendors are over-represented. Postings by city: Bengaluru 6, Hyderabad 3, Pune 1, Netherlands 2, Germany 3, Ireland 6.

## First-party postings (October–December 2026)

| Market | Employer | Role | Posted | Link | Skills mentioned |
|---|---|---|---|---|---|
| Bengaluru | Amazon | Associate Solutions Architect, APJ ECT SA (PACE) | 2026-11-12 | [posting](https://www.amazon.jobs/en/jobs/10602203/associate-solutions-architect-apj-ect-sa-pace) | VPC/networking, Security, Python, Databases (SQL/NoSQL), Linux |
| Bengaluru | Celonis | Solutions Architect | 2026-11-13 | [posting](https://job-boards.greenhouse.io/celonis/jobs/7991058003?gh_jid=7991058003) | VPC/networking, IAM/multi-account, Containers (Docker/K8s/EKS/ECS), CI/CD, Security, Python, Databases (SQL/NoSQL), Messaging (SQS/SNS/Kafka), Linux, Certification, Go |
| Bengaluru | Zeta | Site Reliability Engineer- II | 2026-11-18 | [posting](https://jobs.lever.co/zeta/f827a249-2537-4f7f-aade-25b829fc13f2) | IaC (Terraform/CDK/CloudFormation), VPC/networking, Containers (Docker/K8s/EKS/ECS), Serverless (Lambda), Monitoring/observability, DR/resilience, CI/CD, Security, Python, Databases (SQL/NoSQL), Go |
| Bengaluru | Okta | Senior Site Reliability Engineer - Kubernetes & AWS | 2026-11-24 | [posting](https://www.okta.com/company/careers/job-listing/?gh_jid=8255907) | IaC (Terraform/CDK/CloudFormation), VPC/networking, IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, DR/resilience, CI/CD, Security, Python, Databases (SQL/NoSQL), Linux, Go |
| Bengaluru | Amazon | System Development Engineer | 2026-12-09 | [posting](https://www.amazon.jobs/en/jobs/10624106/system-development-engineer) | VPC/networking, Serverless (Lambda), Monitoring/observability, CI/CD, Security, Java, Python, Databases (SQL/NoSQL), Linux, Go |
| Bengaluru | MongoDB | Associate Technical Services Engineer, Cloud | 2026-12-23 | [posting](https://www.mongodb.com/careers/job/?gh_jid=8511249) | VPC/networking, IAM/multi-account, Monitoring/observability, DR/resilience, Security, Java, Python, Linux, Go |
| Hyderabad | Zeta | Site Reliability Engineer II | 2026-10-28 | [posting](https://jobs.lever.co/zeta/4dfd3df1-9520-4e20-9b9b-3a1fa80ad323) | IaC (Terraform/CDK/CloudFormation), VPC/networking, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, DR/resilience, CI/CD, Security, Python, Databases (SQL/NoSQL), Linux, Certification, Go |
| Hyderabad | MongoDB | Solutions Architect | 2026-12-14 | [posting](https://www.mongodb.com/careers/job/?gh_jid=8484337) | IAM/multi-account, Databases (SQL/NoSQL) |
| Hyderabad | Amazon | System Development Engineer, Salesforce & AWS Developer, Amazon Shipping | 2026-12-14 | [posting](https://www.amazon.jobs/en/jobs/10627636/system-development-engineer-salesforce-aws-developer-amazon-shipping) | Cost/FinOps, CI/CD, Security, Java, Python, Linux |
| Pune | PubMatic | Architect, Machine Learning Platform | 2026-11-18 | [posting](https://pubmatic.com/job/?gh_jid=5481192008) | IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, CI/CD, Python, Databases (SQL/NoSQL), Linux |
| Netherlands | Amazon | Senior Solutions Architect, Benelux | 2026-11-26 | [posting](https://www.amazon.jobs/en/jobs/10615233/senior-solutions-architect-benelux) | Security |
| Netherlands | HelloFresh | Senior Infrastructure Engineer, Intelligent Platforms (all genders) | 2026-12-07 | [posting](https://careers.hellofresh.com/global/en/job/8437361?gh_jid=8437361) | IaC (Terraform/CDK/CloudFormation), VPC/networking, DR/resilience, Security, Databases (SQL/NoSQL) |
| Germany | Amazon | Cloud Support Engineer (German & English speaking), Support Engineering (German & English speaking) | 2026-10-14 | [posting](https://www.amazon.jobs/en/jobs/10578340/cloud-support-engineer-german-english-speaking-support-engineering-german-english-speaking) | VPC/networking, Security, Java, Python, Databases (SQL/NoSQL), Linux, Certification |
| Germany | SumUp | Senior Backend Engineer (Golang) - Business Account | 2026-12-01 | [posting](https://sumup.com/careers/positions/8966820002?gh_jid=8966820002) | IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, DR/resilience, CI/CD, Java, Databases (SQL/NoSQL), Messaging (SQS/SNS/Kafka), Go |
| Germany | Flix | Senior Cloud Infrastructure Engineer (m/f/d) | 2026-12-16 | [posting](https://flix.careers/job/8988040002?gh_jid=8988040002) | IaC (Terraform/CDK/CloudFormation), VPC/networking, Monitoring/observability, Security, Linux, Certification |
| Ireland | Okta | Senior Site Reliability Engineer | 2026-11-04 | [posting](https://www.okta.com/company/careers/job-listing/?gh_jid=8184826) | IaC (Terraform/CDK/CloudFormation), VPC/networking, IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, CI/CD, Security, Databases (SQL/NoSQL), Certification |
| Ireland | MongoDB | Senior Site Reliability Engineer, InfraSec | 2026-11-06 | [posting](https://www.mongodb.com/careers/job/?gh_jid=8278897) | IaC (Terraform/CDK/CloudFormation), IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Monitoring/observability, CI/CD, Security, Python, Linux, Go |
| Ireland | MongoDB | Software Engineer 3, Kubernetes Platform | 2026-11-06 | [posting](https://www.mongodb.com/careers/job/?gh_jid=8337438) | VPC/networking, IAM/multi-account, Containers (Docker/K8s/EKS/ECS), CI/CD, Databases (SQL/NoSQL), Go |
| Ireland | Elastic | Senior Software Engineer - Serverless - Platform Control Plane | 2026-11-28 | [posting](https://jobs.elastic.co/jobs?gh_jid=8423008&gh_jid=8423008) | IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Serverless (Lambda), Monitoring/observability, Security, Go |
| Ireland | MongoDB | Associate Solutions Architect | 2026-12-04 | [posting](https://www.mongodb.com/careers/job/?gh_jid=8447084) | IAM/multi-account, Containers (Docker/K8s/EKS/ECS), Security, Java, Python, Databases (SQL/NoSQL), Messaging (SQS/SNS/Kafka), Certification |
| Ireland | Amazon | Systems Dev Engineer, European Sovereign Cloud | 2026-12-14 | [posting](https://www.amazon.jobs/en/jobs/10627858/systems-dev-engineer-european-sovereign-cloud) | IaC (Terraform/CDK/CloudFormation), VPC/networking, Serverless (Lambda), Monitoring/observability, CI/CD, Security, Linux |

### Secondary sources for India (search snippets from aggregators)

| Source | URL | Date shown | Checked on | What it showed |
|---|---|---|---|---|
| Indeed India: Senior AWS Cloud Engineer (search snippet) | https://in.indeed.com/viewjob?jk=4a772d4f38ee1c7a | 2026-12-04 | 2026-12-23 | IaC, DevOps automation, containers and cloud operations for an AWS platform |
| Indeed India: AWS DevOps jobs in Baner, Pune (listing page, search snippet) | https://in.indeed.com/q-aws-devops-l-baner,-pune,-maharashtra-jobs.html | 2026-11-28 | 2026-12-23 | CI/CD, Kubernetes, GitOps, security, observability and cloud cost optimisation |
| TechJunction: AWS MLOps / Cloud Platform Engineer, EduRun Group, Bengaluru and Pune among five cities (search snippet) | https://techjunction.co/job/20138-aws-mlops-cloud-platform-engineer-amazon-eks-kubernetes-aws-sagemaker-terraform-iac-harness-github-actions-ci-cd-dynatrace-observability-iam-security-edurun-group-noida/ | 2026-12-03 | 2026-12-23 | EKS, Terraform, GitHub Actions and Harness CI/CD, Dynatrace, IAM |

## What the postings ask for

| Skill area (keyword tag) | Postings that mention it |
|---|---|
| Security | 17 of 21 |
| Databases (SQL/NoSQL) | 14 of 21 |
| VPC/networking | 13 of 21 |
| Monitoring/observability | 12 of 21 |
| CI/CD | 12 of 21 |
| Python | 12 of 21 |
| Linux | 12 of 21 |
| IAM/multi-account | 11 of 21 |
| Containers (Docker/K8s/EKS/ECS) | 11 of 21 |
| Go | 10 of 21 |
| IaC (Terraform/CDK/CloudFormation) | 8 of 21 |
| DR/resilience | 6 of 21 |
| Certification | 6 of 21 |
| Java | 6 of 21 |
| Serverless (Lambda) | 4 of 21 |
| Messaging (SQS/SNS/Kafka) | 3 of 21 |
| Cost/FinOps | 1 of 21 |

Patterns worth teaching to:

1. **Security, networking and IAM come first.** Security appears in 17 of 21 postings, VPC and networking fundamentals (DNS, load balancing, TCP/IP) in 13, IAM and identity in 11. This supports the brief's choice to teach networking from first principles (M3, M4) and IAM evaluation in depth (M2).
2. **Terraform is the IaC tool most postings name.** Where a posting names an IaC tool, Terraform is the usual one (Okta, Zeta, Flix, MongoDB, and the EduRun posting in the secondary table); CloudFormation and CDK appear in the Amazon, Okta and MongoDB postings. The course keeps CDK in Java as its main IaC tool (it fits a Java developer and the SAA exam), but M11 should add a side-by-side Terraform reading exercise and an interview question on choosing between them.
3. **Kubernetes is expected in SRE and platform roles** (11 of 21, often EKS by name). ECS on Fargate stays the hands-on default in M10, but the EKS lesson and the "ECS on Fargate versus EKS" interview question carry real weight.
4. **Operations vocabulary matters.** Monitoring and observability (12 of 21) usually means Prometheus, Grafana, Datadog or CloudWatch, and many SRE postings mention on-call and incident response. M12 should name OpenTelemetry, Prometheus and Grafana alongside CloudWatch, and the STAR prompts should include an incident and its follow-up.
5. **Linux, scripting and a second language.** Linux and Python each appear in 12 and 12 postings; Go appears in 10, mostly European SRE and backend roles; Java in 6. Keep the shell, `jq` and Python helper scripts in the labs.
6. **DR and cost appear less often in the text than in interviews.** DR or resilience is named in 6 postings and cost in 1, but the solutions architect interview reports below centre on trade-offs, failure and cost, so the design exercises keep a cost estimate and a failure walk-through.
7. **Certifications help but are rarely required.** 6 of 21 postings mention certifications, usually as "preferred". SAA-C03 is a reasonable goal for this learner, not a gate.
8. **Language for Europe.** Some European roles require a local language (the AWS Cloud Support Engineer role in Berlin asks for German and English; MongoDB's [Solutions Architect – Dutch Speaking](https://www.mongodb.com/careers/job/?gh_jid=8419377) role in Dublin, posted 2 Dec 2026, asks for Dutch). English-only roles exist in all three countries, especially in SRE and platform teams.

## Interviews: sources and common themes

| Source | URL | Date shown | Checked on | What it confirmed |
|---|---|---|---|---|
| Leadership Principles (About Amazon), official | https://www.aboutamazon.com/about-us/leadership-principles | n.d. | 2026-12-23 | The 16 principles, from Customer Obsession to Success and Scale Bring Broad Responsibility |
| Amazon hiring process (atoz.amazon; amazon.jobs interview pages redirect here) | https://atoz.amazon/en-us/jobs/hiring-process | n.d. | 2026-12-23 | Page content loads with JavaScript and could not be read; nothing taken from it |
| Nora AI: Amazon Associate Solutions Architect interview guide 2026 (secondary, search snippet) | https://interview.norahq.com/interview-guides/amazon-associate-solutions-architect-interview-interview-guide-2026 | 2026-06-19 | 2026-12-23 | Candidates report an online assessment, recruiter and technical phone screens, then a loop of 4 to 5 interviews mixing technical depth and Leadership Principle questions, often with a presentation |
| Nora AI: Amazon AWS Solutions Architect interview guide 2026 (secondary, search snippet) | https://interview.norahq.com/interview-guides/amazon-aws-solution-architect-interview-guide-2026 | 2026-06-19 | 2026-12-23 | Technical breadth, STAR behavioural stories and a clear reason for joining AWS; interviewers type notes while you talk |
| Dataford: Amazon Solutions Architect interview guide 2026 (secondary, search snippet) | https://dataford.io/interview-guides/amazon/solutions-architect | 2026-12-09 | 2026-12-23 | Proof-of-concept building, performance tuning, fault-tolerant migration designs and customer role-play scenarios |
| Day One Careers: Amazon interview tips from ex-Amazon hiring managers (secondary, search snippet) | https://www.dayone.careers/blog/amazon-interview-tips/ | 2026-10-31 | 2026-12-23 | Quantify results, expect deep follow-up questions, say what you would do differently |
| PracHub: AWS behavioural interview questions for technical roles (secondary, search snippet) | https://prachub.com/resources/aws-behavioral-interview-questions-for-technical-roles-leadership-principles-star-stories-and-follow-ups | 2026-10-15 | 2026-12-23 | Eight to ten real stories mapped to the principles, backed by technical evidence for every decision |
| Huru: Amazon Leadership Principles interview questions (secondary, search snippet) | https://huru.ai/amazon-leadership-principles-interview-star-bar-raiser/ | 2026-09-30 | 2026-12-23 | STAR with "I" for your own actions and numbers in the result; one interviewer is the Bar Raiser |

Common themes across these reports (paraphrased; the secondary guides are candidate reports, not official process descriptions):

- **Structure.** A screen (online assessment or recruiter call), a technical phone screen, then a loop of four or five interviews. Solutions architect loops often include a presentation or a whiteboard design with a customer-style scenario.
- **Behavioural depth.** Every interviewer probes one to three Leadership Principles with STAR stories and keeps asking follow-up questions about your own actions, the data and the result. Prepare eight to ten real stories and the technical detail behind each decision.
- **Technical breadth for SA roles.** Requirements first, then architecture, scaling, failure handling, security and cost, with trade-offs said out loud. This matches the 60-minute SA mock format in A10.
- **Hands-on troubleshooting for cloud engineer and support roles.** Live debugging of networking, IAM and service limits, plus Linux fundamentals.

## What this changed in the course

- M11: add a short Terraform comparison (read a Terraform module that builds the same stack as the CDK app) and the matching interview question; CDK stays the tool the labs use.
- M10: keep EKS concepts interview-ready (control plane cost, node options, when a team of five should not run Kubernetes).
- M12: name OpenTelemetry, Prometheus and Grafana as the vocabulary employers use, next to CloudWatch and X-Ray's maintenance-mode status.
- A10: weight the networking, IAM and troubleshooting drills heavily, and add an incident-response STAR prompt and a "Terraform or CDK?" question.
- Projects: each project write-up should state a measurable result (latency, cost, recovery time) so it can become a STAR story.

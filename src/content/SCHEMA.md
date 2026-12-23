# Content schema

All course content is YAML under `src/content/`. `tools/build.mjs` validates it, renders Markdown and diagrams, merges recorded outputs and inlines everything into `docker-kubernetes-course.html`. **Never edit the HTML file by hand.** Run `node tools/validate.mjs` (or `--module m06`) after every change; it must print `OK` with no errors.

Read `SCENARIO.md` (names, images, ports, story) and `versions.yaml` (verified versions and facts) before writing. Do not rely on memory for anything listed in `versions.yaml`.

## Files

| Path | Contents |
|---|---|
| `course.yaml` | Phases, modules, session plan, paces, reviews, checkpoints (owned by the course lead) |
| `modules/mNN.yaml` | One module: intro, objectives, lessons, labs, quiz, summary, cheat sheet, references |
| `checkpoints/cpN.yaml` | One file per checkpoint (`cp1`…`cp5`): mixed test, practical task, spoken walk-through |
| `interview/*.yaml` | Interview question bank, drills, design exercises, mocks, rubric, STAR prompts |
| `glossary.yaml` | At least 150 terms |
| `cheatsheets.yaml` | The 18 printable cheat sheets |
| `pages/*.yaml` | Extra pages (version matrix, what changed in 2026, migration guide, flowcharts, gallery) |
| `projects.yaml` | Portfolio projects P1–P4 |
| `exams.yaml` | Two practice exams (CKA-style and CKAD-style), 16 tasks each |
| `drills.yaml` | Troubleshooting simulator states (outputs come from `research/recordings/drills/`) |
| `widgets/*.yaml` | Data for the simulators |
| `versions.yaml` | Verified versions and facts with sources |

## Writing rules (checked by the validator where possible)

- Plain English, short sentences, one idea per paragraph, every term defined at first use. British/Indian spelling in prose.
- No placeholders: the validator rejects `TODO`, `TBD`, `lorem`, `coming soon`, `FIXME`, `XXX`, `...` used as content, and empty fields.
- Markdown is allowed in every field marked *md*: paragraphs, lists, `code`, fenced code blocks with a language (` ```yaml `, ` ```bash `, ` ```dockerfile `, ` ```java `, ` ```python `, ` ```go `, ` ```json `, ` ```text `, ` ```console `), tables, bold, links. Use `> [!TIP]`, `> [!WATCH]` (watch out), `> [!INTERVIEW]` or `> [!PROD]` (in production) as the first line of a blockquote to make a callout.
- Mark simplifications as simplifications ("Simplified: …").
- Every manifest must be valid for Kubernetes 1.38 (the validator runs kubeconform on YAML code blocks whose first line is `apiVersion:`; lessons can opt out of a block with a first-line comment `# not-a-manifest`). Never use `:latest` except in a mistake you are showing. ingress-nginx annotations may appear only inside a callout or section titled "Legacy, for migration".
- Commands use the scenario's names. Use `kubectl` (not `k`) in prose; the exam aliases are taught in 5.5.
- Do not copy text from courses, books or problem sites. Write original explanations and link to official documentation.

## Module file `modules/mNN.yaml`

```yaml
id: m06
title: "Pods: lifecycle, probes and resources"     # must match course.yaml
intro: |          # md, 1–3 paragraphs: why the module matters + the SeatSaathi story beat
objectives:       # "By the end of this module you can", 4–7 items, each starting with a verb
  - Explain …
lessons: [ … ]    # see Lesson; ids and order must match course.yaml plan
labs: [ … ]       # see Lab; ids must match course.yaml plan (lab06, lab15a …)
quiz: [ … ]       # 10–15 questions (see Question); mix types; ≥2 non-single types
summary: |        # md, one screen: the 6–10 things to remember
cheatsheet: |     # md: commands and fields for this module (tables and code)
refs:             # 2–5 authoritative references for the module
  - {title: "Kubernetes docs: Pod lifecycle", url: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"}
```

## Lesson

All twelve parts are required, in this order. A part can be short; it cannot be missing.

```yaml
- id: l6.2                      # l<module>.<n>
  n: "6.2"
  title: "Probes, hooks and graceful shutdown"
  minutes: 60                   # 60, or 30 for lessons marked "(30 min)" in the syllabus
  label: Core                   # Core | High priority | Good to know
  prereqs: [l6.1]               # lesson ids (may be [])
  domains: [CKAD-OBS, CKA-WS]   # exam domains (codes below); [] if none
  keywords: [readinessProbe, preStop]   # extra search terms (optional)

  simple: |                     # 1. In simple words: 2–4 sentences, no jargon
  analogy: |                    # 2. Real-world analogy: one short paragraph
  analogyLimit: |               #    one sentence on where the analogy stops being accurate
  how: |                        # 3. How it works (md). Precise. Place diagrams with {{diagram:ID}}
  diagrams: [ … ]               #    see Diagrams (required if `how` references one)
  example:                      # 5. Worked example (see Examples)
  tryIt: [ … ]                  # 6. Try it: 1–4 tasks (see Try it)
  mistakes:                     # 7. Common mistakes: 3–6
    - mistake: "Liveness probe checks the database"
      fix: "Liveness checks only the process itself; put dependencies in readiness, if anywhere."
  production: |                 # 8. In production (md): trade-offs, performance, cost, security
  deeper: |                     # 9. Go deeper (md), collapsed by default
  interview:                    # 10. Say this in the interview
    answer: |                   #     30–45 seconds spoken (about 80–130 words), first person, plain
    followUps:                  #     exactly 2
      - {q: "…", a: "…"}
      - {q: "…", a: "…"}
  recall: "One line to remember."   # 11. Quick recall
  flashcards:                   #     2–4 cards; they join the review deck when the lesson is completed
    - {q: "…", a: "…"}
  quick: [ … ]                  #     exactly 3 quick questions (Question schema), shown at the end
  refs:                         # 12. Official references: 1–3 primary docs
    - {title: "…", url: "https://…"}
```

The renderer shows "4. How it works" with diagrams inline. Revision mode shows only: interview answer, mistakes, tables inside `how`, recall, flashcards and the module cheat sheet.

### Exam domain codes

| Code | Domain | Weight |
|---|---|---|
| `CKA-TS` | CKA Troubleshooting | 30% |
| `CKA-ARCH` | CKA Cluster Architecture, Installation and Configuration | 25% |
| `CKA-NET` | CKA Services and Networking | 20% |
| `CKA-WS` | CKA Workloads and Scheduling | 15% |
| `CKA-STO` | CKA Storage | 10% |
| `CKAD-ENV` | CKAD Application Environment, Configuration and Security | 25% |
| `CKAD-BUILD` | CKAD Application Design and Build | 20% |
| `CKAD-DEPLOY` | CKAD Application Deployment | 20% |
| `CKAD-NET` | CKAD Services and Networking | 20% |
| `CKAD-OBS` | CKAD Application Observability and Maintenance | 15% |

## Examples (worked example, part 5)

Every runnable command is executed by `tools/examples.mjs` and the page shows the **real output**. You never paste output for runnable environments; the runner records it into `research/recordings/examples/`.

```yaml
example:
  intro: |                    # md shown before the example
  tabs:                       # one or more; tabs appear only when there are 2+
    - label: "Apply and watch"  # required when there are 2+ tabs
      run: kwok               # kwok | tools | kind | docker | host | kubeadm | none
      nodes: kind             # kwok only: kind (default) | none | list (see below)
      metrics: false          # kwok only: start metrics-server (simulated usage)
      audit: false            # kwok only: API server audit log at $KWOK_CLUSTER_DIR/logs/audit.log (Metadata level; reads by the scheduler and controllers omitted)
      setup: |                # optional hidden bash run first (not shown on the page)
      files:                  # optional files written to the working directory and shown as code
        - path: booking-api-pod.yaml
          lang: yaml
          content: |
            apiVersion: v1
            …
      steps:
        - cmd: kubectl apply -f booking-api-pod.yaml
        - cmd: kubectl get pod booking-api -o wide
          sleep: 2            # optional: seconds to wait before this step
          lang: text          # output highlighting (text default; yaml, json …)
          trim: 40            # optional: keep the first N output lines (the page says "trimmed")
          grep: "Conditions|Ready"   # optional: keep only matching lines (regex), page says "filtered"
      after: |                # md after this tab's output (what to notice)
  after: |                    # md after all tabs
```

Environments:

| `run` | Where it runs | Use it for |
|---|---|---|
| `kwok` | A fresh, real Kubernetes **1.38** control plane (kube-apiserver, etcd, controller manager, scheduler) with nodes simulated by KWOK. Context `kind-ss-local`, nodes `ss-local-control-plane` (tainted), `ss-local-worker`, `ss-local-worker2`. Pods become Running and Ready immediately; there are no containers, so `logs`, `exec`, `port-forward` and real networking do not work. | Anything the API server, scheduler or controllers do: apply, get, describe, explain, events, dry-run=server, admission and Pod Security rejections, RBAC `auth can-i`, rollouts, ReplicaSets, Jobs, PDBs, drains, scheduling decisions, quotas, `kubectl diff`, server-side apply, JSONPath |
| `tools` | Linux shell with kubectl 1.38 (client), helm 4.3.3, kustomize 5.8.3, kubeconform 0.8.0, hadolint 2.17.0, crane 0.22.1, syft 1.58.0, cosign 3.1.7, etcdctl/etcdutl 3.6, yq, jq, python3.11, Java 25, Maven | Client-side generators (`--dry-run=client -o yaml`), `helm template/lint`, `kustomize build`, linters, `crane manifest/config` against public registries |
| `kind` | GitHub Actions runner (Ubuntu 24.04), kind 0.33 cluster `ss-local` on Kubernetes **1.37.0** with three nodes, SeatSaathi images loaded | Real containers: logs, exec, probes, OOMKilled, DNS, Services, NetworkPolicy, node files (`docker exec ss-local-worker …`) |
| `docker` | Same runner with Docker Engine 29.10, Compose 5.8, buildx 0.39 | Builds, image sizes and history, Compose, container runtime flags |
| `host` | Same runner, root shell | Linux primitives: `unshare`, `nsenter`, cgroup files, overlayfs, `/proc` |
| `kubeadm` | Same runner, root shell, with a fresh single-node kubeadm cluster (Kubernetes 1.37.4, containerd 2.x, Calico) created before each example by `labs/infra/ci-kubeadm-up.sh` | `kubeadm` phases, `upgrade plan`, certificates, etcd snapshot and restore, static Pod manifests in `/etc/kubernetes/manifests`, `crictl`, `journalctl -u kubelet` |
| `none` | Not executed | Only when nothing can run it (cloud consoles, Windows-only steps, multi-VM kubeadm). Provide `out:` per step; the page labels it **Illustrative (not run)** |

`kind`, `docker`, `host` and `kubeadm` examples run in CI (`.github/workflows/record.yml`); write commands that are deterministic and finish in under 2 minutes. Keep prose independent of values that change between runs (hashes, ages, IPs).

Custom KWOK nodes for scheduling examples:

```yaml
nodes:
  - {name: ss-local-worker, cpu: "4", memory: 8Gi, labels: {pool: general, topology.kubernetes.io/zone: ap-south-1a}}
  - {name: ss-pay-1, cpu: "4", memory: 8Gi, labels: {pool: payments}, taints: [{key: dedicated, value: payments, effect: NoSchedule}]}
```

Every example's script gets `SS_WORK` (its working directory, shown as `~/seatsaathi` in output) and `SS_REPO` (the repository root, shown as `~/seatsaathi-course`), so it can use files such as `$SS_REPO/labs/apps/booking-api`.

The CI `kind` cluster: kind 0.33 with `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`, one control plane and two workers named as in SCENARIO.md, `kubeProxyMode: nftables`, kindnet (enforces NetworkPolicy), StorageClass `standard` (local-path), metrics-server installed, and the SeatSaathi images pushed to the local registry `localhost:5001`. Before each example every non-system namespace is deleted. The CI `docker` environment has Docker Engine 29.10, buildx, Compose 5.8, hadolint, syft, grype, cosign and Trivy 0.77 (checksum- and signature-verified); containers, networks and volumes are removed before each example (images are kept).

Run your examples locally while writing: `node tools/examples.mjs run --lesson l6.2` (kwok and tools environments). The output appears in `research/recordings/examples/l6.2.*.json` and in the built page.

## Try it (part 6)

The learner commits an answer before the reveal. Check automatically wherever possible.

```yaml
tryIt:
  - id: t6.2a
    type: predict               # predict | choose: options (exactly one correct)
    prompt: |                   # md
    options:
      - {text: "…", correct: true,  why: "…"}
      - {text: "…", correct: false, why: "…"}
  - id: t6.2b
    type: fill                  # fill: prompt contains ___ for each blank
    prompt: "Set `___` to give a slow JVM 3 minutes before liveness starts."
    blanks: [["startupProbe", "startup probe"]]   # accepted answers per blank (case-insensitive; "/regex/i" allowed)
    explain: |
  - id: t6.2c
    type: command               # command: learner types a command
    prompt: |
    answers: ["kubectl rollout undo deployment/booking-api -n seatsaathi-prod", "/^kubectl rollout undo (deploy|deployment)\\/booking-api( -n seatsaathi-prod| --namespace[ =]seatsaathi-prod)$/"]
    model: "kubectl rollout undo deployment/booking-api -n seatsaathi-prod"
    explain: |
  - id: t6.2d
    type: order                 # order: items listed in the CORRECT order; the app shuffles them
    prompt: "Put the shutdown steps in order."
    items: ["…", "…", "…"]
    explain: |
  - id: t6.2e
    type: yaml                  # yaml: learner edits a manifest; checked by parser + schema + checks
    prompt: |
    starter: |
      apiVersion: v1
      …
    checks:                     # all must pass; paths are dot paths with [n] or [name=value] selectors
      - {path: "spec.containers[name=booking-api].readinessProbe.httpGet.path", op: equals, value: "/actuator/health/readiness"}
      - {path: "spec.containers[0].resources.limits.memory", op: exists}
      - {path: "spec.containers[0].image", op: matches, value: "^localhost:5001/seatsaathi/booking-api:2\\.3\\.0$"}
      - {path: "spec.hostNetwork", op: absent}
    model: |                    # the model answer manifest
    explain: |
  - id: t6.2f
    type: fixbug                # fixbug: free-text or code answer that cannot be checked automatically
    prompt: |
    starter: |                  # optional code to fix
    model: |                    # model answer (md)
    selfCheck: ["Did you …?", "…"]   # 2–5 items; the result is labelled "Self-checked"
```

`ops`: `equals`, `exists`, `absent`, `matches` (regex), `contains` (array or string), `gte`/`lte` (numbers; Kubernetes quantities such as `512Mi` and `500m` are understood).

## Question (quizzes and quick questions)

Every option needs a `why`. `topic` is the lesson id the question tests.

```yaml
- id: q6.03                     # q<module>.<nn>; quick questions use k6.2.1 … k6.2.3
  type: single                  # single | multi | order | match | text
  topic: l6.2
  q: |                          # md
  options:                      # single (exactly one correct) and multi (two or more correct)
    - {text: "…", correct: true,  why: "…"}
    - {text: "…", correct: false, why: "…"}
- id: q6.04
  type: order
  topic: l6.2
  q: "Order the events when a Pod is deleted."
  items: ["…", "…", "…", "…"]  # correct order
  explain: |
- id: q6.05
  type: match
  topic: l6.3
  q: "Match each QoS class to its rule."
  pairs: [["Guaranteed", "requests equal limits for CPU and memory in every container"], ["…", "…"]]
  explain: |
- id: q6.06
  type: text
  topic: l6.1
  q: "Which exit code does a container get when the OOM killer ends it?"
  answers: ["137", "/^exit code 137$/i"]   # tolerant matching: case, spaces and quotes are ignored
  explain: |
```

## Diagrams

Diagrams are data; the build draws them as themed inline SVG with a screen-reader description. Shapes follow the course conventions: rounded rectangles for Pods, dashed outlines for namespaces, cylinders for volumes and stores, a gate arch for Gateways, solid arrows for requests, dashed arrows for control-plane watches. Keep text short (labels ≤ 22 characters, `sub` ≤ 28).

```yaml
diagrams:
  - id: d6.2-shutdown           # unique; reference it in md as {{diagram:d6.2-shutdown}}
    type: flow                  # flow | sequence | stack
    title: "What happens when a Pod is deleted"
    alt: |                      # required: the full description in words
    # flow: nodes on a grid (col, row from 0); at most 5 columns
    nodes:
      - {id: user, label: "kubectl delete", kind: client, at: [0, 0]}
      - {id: api, label: "API server", sub: "sets deletionTimestamp", kind: control, at: [1, 0]}
      - {id: pod, label: "booking-api Pod", kind: pod, at: [2, 1]}
      - {id: db, label: "PostgreSQL", kind: store, at: [3, 1]}
    groups:                     # optional dashed outlines around nodes
      - {label: "seatsaathi-prod", nodes: [pod, db], kind: namespace}   # namespace | node | cluster | zone
    edges:
      - {from: user, to: api, label: "DELETE", kind: request}           # request | watch | data | reply
      - {from: api, to: pod, label: "SIGTERM via kubelet", kind: watch}
```

Node kinds: `pod`, `container`, `node`, `control` (control-plane component), `controller` (crane icon), `store` (etcd, database), `volume`, `gateway`, `service`, `client`, `process`, `registry`, `note`.

```yaml
  - id: d6.2-race
    type: sequence
    title: "The endpoint-removal race"
    alt: |
    actors: [{id: api, label: "API server"}, {id: kubelet, label: "kubelet"}, {id: proxy, label: "kube-proxy"}, {id: app, label: "booking-api"}]
    steps:
      - {from: api, to: kubelet, label: "Pod is terminating", kind: watch}
      - {from: api, to: proxy, label: "endpoint removed", kind: watch}
      - {from: kubelet, to: app, label: "preStop: sleep 10", kind: request}
      - {note: "requests still arrive until every node drops the endpoint", over: [proxy, app]}
      - {from: kubelet, to: app, label: "SIGTERM", kind: request}
  - id: d1.2-overlay
    type: stack                  # layers listed bottom first
    title: "overlayfs"
    alt: |
    layers:
      - {label: "lowerdir: image layers", sub: "read-only", kind: lower}     # lower | upper | merged | kernel | base | layer | cgroup
      - {label: "upperdir", sub: "container writes, copy-up", kind: upper}
      - {label: "merged view", sub: "what the process sees", kind: merged}
```

## Lab

Labs live in two places: the page data in the module file, and the runnable files in `labs/mNN-short-name/`.

```yaml
labs:
  - id: lab06
    title: "Run booking-api as a production-ready Pod"
    minutes: 60
    folder: labs/m06-booking-pod      # must exist
    env: kind                          # kind | docker | host | kubeadm
    project: P2                        # portfolio project it feeds (optional)
    goal: |                            # md
    done: |                            # md: the acceptance criteria ("done when …")
    peakMemory: "about 3.1 GB"         # measured peak; say how ("docker stats peak during step 5")
    setup: |                           # md: prerequisites and setup commands
    steps:                             # 4–12 numbered steps, exact commands in code blocks
      - title: "Start the cluster"
        body: |                        # md
        expect: |                      # expected output (text) for this step (optional)
    verify: |                          # md: run ./verify.sh, show the PASS lines
    failures:                          # exactly 3 most likely failures
      - {symptom: "…", cause: "…", fix: "…"}
    cleanup: |                         # md: exact commands; cost warning if anything is in the cloud
    reflection: "One question."
```

The lab folder contains `README.md`, `starter/`, `solution/`, `verify.sh`, `verify.ps1` (wraps WSL), `expected-output.txt`, `cleanup.sh`, and `kind-config.yaml` for kind labs. Break-fix labs add `break.sh` and a sealed `answers.md` (base64 of the answers between `-----BEGIN SEALED-----` and `-----END SEALED-----`, decoded with `./unseal.sh`). `verify.sh` prints one `PASS: …` or `FAIL: …` line per check and ends with `PASS` or `FAIL`; it exits non-zero on failure.

## Drills (troubleshooting simulator)

```yaml
- id: dr-crashloop-env
  title: "booking-api keeps restarting after a config change"
  layer: workload               # workload | network | storage | node | control-plane | traffic
  module: m14
  symptom: |                    # md: the page Neha gets
  ns: seatsaathi-prod
  commands:                     # allowed read-only commands; outputs come from research/recordings/drills/<id>.json
    - "kubectl get pods -n seatsaathi-prod"
    - "kubectl describe pod booking-api-7c9f8d6b5-x2x9z -n seatsaathi-prod"
  cause:                        # the learner picks one
    options:
      - {text: "…", correct: true, why: "…"}
      - {text: "…", correct: false, why: "…"}
  fix: |                        # md: the fix with commands
  prevention: |                 # md
```

## Checkpoint `checkpoints/cpN.yaml`

```yaml
id: cp2
mixed: {modules: [m05, m06, m07, m08], count: 20, minutes: 25}   # the app draws questions from these module quizzes
practical:
  title: "CKAD-style task set"
  minutes: 45
  brief: |            # md: the scenario and the tasks, numbered
  folder: labs/checkpoints/cp2      # optional: setup.sh, grade.sh, solution/
  selfCheck: ["…", "…"]             # what "done" looks like; the result is Self-checked unless grade.sh exists
  rubric: [{criterion: "…", levels: {1: "…", 2: "…", 3: "…", 4: "…"}}]   # optional
walkthrough:
  minutes: 10
  prompt: |           # md: what to explain aloud (spoken troubleshooting walk-through)
  points: ["…"]       # what a strong answer covers
```

## Interview bank `interview/questions-a.yaml`, `interview/questions-b.yaml`

```yaml
questions:
  - id: iq-arch-01                # iq-<cat>-NN
    cat: arch                     # linux | docker | supply | arch | workloads | net | config | sched | security | packaging | troubleshoot | ops
    must: 9                       # the must-include number (1–37) from brief A10, if this is one
    q: "Walk me through what happens after kubectl apply -f deployment.yaml."
    type: scenario                # concept | scenario | yaml | command | design | behavioural
    difficulty: medium            # easy | medium | hard
    freq: high                    # high | medium | low: how often it is asked
    freqNote: "Asked in most platform screens in 2026 reports"   # short basis for freq
    modules: [m05]
    answer: |                     # md model answer, the way a strong candidate says it (with commands/YAML where useful)
    why: |                        # md: why this answer works (what the interviewer is checking)
    followUps:                    # exactly 2
      - {q: "…", a: "…"}
      - {q: "…", a: "…"}
```

## Interview practice `interview/practice.yaml`

```yaml
drills:          # 10 timed scenario drills (10 minutes each; root cause revealed afterwards)
  - {id: sd-registry-move, title: "…", minutes: 10, prompt: "md", clues: ["first hint", "second hint", "third hint"], rootCause: "md", fix: "md", talkTrack: "md: how to talk through it aloud"}
designs:         # 5 design and coding exercises
  - {id: de-dockerfile-review, title: "…", minutes: 10, brief: "md", starter: "optional code", model: "md", rubric: ["what a strong answer includes", "…"]}
mocks:           # 4 mock formats from brief A10
  - {id: screening, title: "Screening", minutes: 30, structure: "md", sections: [{title: "…", minutes: 10, pick: {cats: [arch, workloads], types: [concept], count: 4}}]}
rubric:
  dimensions:    # exactly 5: correctness, method, depth, tradeoffs, communication
    - {id: correctness, name: "Correctness", levels: {1: "…", 2: "…", 3: "…", 4: "…"}}
  examples:      # written examples of a 2 and a 4
    - {score: 2, question: "…", answer: "md", why: "md"}
    - {score: 4, question: "…", answer: "md", why: "md"}
  readiness: "A mean of 3 or more on the troubleshooting and design mocks suggests readiness for platform interviews."
star:            # 4+ behavioural STAR prompts tied to the projects
  - {id: star-incident, theme: "Incident", project: P4, prompt: "md", hints: ["Situation: …", "Task: …", "Action: …", "Result: …"]}
certs: |         # md: CKA/CKAD/CKS guidance (price, version, format, when to book, buy only from the Linux Foundation)
```

## Glossary `glossary.yaml`

```yaml
terms:
  - {term: "EndpointSlice", def: "One-paragraph definition (md inline).", module: m08, aliases: ["endpoint slice"]}   # aliases include US spellings for search (for example "behavior")
```

## Cheat sheets `cheatsheets.yaml`

```yaml
sheets:
  - id: cs-kubectl                # ids listed in tools/lib/extras.mjs CHEATSHEET_IDS
    title: "kubectl: generators, JSONPath and debugging"
    modules: [m05, m14]
    body: |                       # md: tables and code blocks; printable on A4; commands in ```bash blocks one per line
```

## Pages `pages/<id>.yaml`

Common fields: `id`, `title`, `intro` (md), `sections: [{title, body (md)}]` (rendered in order), `diagrams: [...]` (place with `{{diagram:id}}` inside a section body).

- `setup`: workstation set-up. `sections` with OS-specific `tabs: [{label: "Windows 11 (WSL 2)", body: md}, {label: "macOS", body: md}, {label: "Linux", body: md}]` where commands differ.
- `version-matrix`: `rows: [{component, version, role: "taught|exam|lab|tool", checked, source}]` in addition to `versions.yaml`.
- `changes-2026`: `items: [{title, date, area, body (md), action (md), sources: [{title, url, checked}]}]`.
- `ingress-migration`: `sections` (staged migration guide with commands and a rollback plan).
- `flowcharts`: `charts: [{id, title, start: "symptom", diagram: <flow diagram spec>, steps: [{q: "question", yes: "next or fix", no: "next or fix"}]}]` (printable).
- `gallery`: `manifests: [{id, title, kind, module, description (md), yaml, validated: "how it was validated"}]` (30 items; every one passes `kubeconform -strict` for 1.38 and `kubectl apply --dry-run=server` on the 1.38 API server).

## Projects `projects.yaml`

```yaml
projects:
  - id: P1
    title: "Lean, signed images and a Compose stack"
    modules: [m02, m03, m04]
    labs: [lab02, lab03, lab04]
    problem: |          # md
    features: |         # md
    stack: ["Docker Engine 29", "BuildKit", "…"]
    milestones: [{id: p1-m1, title: "…", lab: lab02, items: ["…"]}]
    acceptance: ["…"]   # measurable checks from brief A9
    stretch: ["…"]
    rubric: [{criterion: "…", levels: {1: "…", 2: "…", 3: "…", 4: "…"}}]
    readme: |           # raw Markdown README template (shown as code and downloadable)
    bullets: ["Cut container image size from [X] MB to [Y] MB …"]
    publish: |          # md: what to publish and where
```

## Practice exams `exams.yaml`

```yaml
exams:
  - id: cka-practice            # and ckad-practice
    title: "CKA-style practice exam"
    style: CKA
    minutes: 120
    passPercent: 66
    k8sVersion: "1.37"
    folder: labs/exams/cka-practice   # setup.sh, grade.sh, solutions/
    intro: |                    # md; must say "Practice, not real exam questions"
    setup: |                    # md
    tasks:                      # exactly 16; points add up to 100 and follow the domain weights
      - {id: cka-01, n: 1, domain: CKA-TS, points: 7, title: "…", context: "kubectl config use-context kind-ss-local", task: "md", hints: "md", solution: "md", grade: "what grade.sh checks"}
```

## Drill recordings `research/recordings/drills/<id>.json`

Written by `tools/record/ci-drills.sh` from a real kind cluster:

```json
{"id": "dr-crashloop-env", "recordedAt": "2026-12-24T10:00:00Z", "env": "kind v0.33.0, Kubernetes v1.37.0",
 "vars": {"pod:booking-api": "booking-api-6f9c7d8b9-x2x9z"},
 "outputs": [{"cmd": "kubectl get pods -n seatsaathi-prod", "out": "NAME …"}, {"cmd": "kubectl describe pod booking-api-6f9c7d8b9-x2x9z -n seatsaathi-prod", "out": "…"}]}
```

In `drills.yaml`, `commands` are templates such as `kubectl describe pod {pod:booking-api} -n seatsaathi-prod`; the recorder resolves `{pod:NAME}` to the real Pod name (stored in `vars`), and the simulator shows and accepts the resolved command.

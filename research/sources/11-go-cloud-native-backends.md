# Sources: 11 · Go for Cloud-Native Back Ends

Sources consulted while writing [`prompts/11-go-cloud-native-backends.md`](../../prompts/11-go-cloud-native-backends.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted 23 December 2026. "Date" is the date shown on the page or in the search listing; "n.d." means none was shown. Secondary sources are marked; their facts are in A12 for checking against the official page.

## Go releases and toolchain

1. Go, "Release History". https://go.dev/doc/devel/release. n.d. Go 1.27.0 released 19 Aug 2026 and 1.27.5 on 8 Dec 2026; Go 1.26.0 on 10 Feb 2026 and 1.26.12 on 8 Dec 2026; support for the two newest major releases. Informed A7 and A12 item 1.
2. Go, "Go 1.27 Release Notes". https://go.dev/doc/go1.27. Aug 2026. Generic methods, struct-literal field selectors, the `stdversion` vet check in `go test`, new `go fix` analysers, `go mod tidy` two-block layout, the vet `%w` pointer check, the generally available `goroutineleak` profile, removal of `asynctimerchan`, `encoding/json` on the v2 engine with `encoding/json/v2` and `jsontext`, `nojsonv2` opt-out, `inline` renamed `embed`, the `uuid` package, `crypto/mldsa`, experimental `simd`, HTTP/1 bodies that drain on close, `httptest.NewTestServer`, `synctest.Sleep`, `strings.CutLast`, `database/sql` `RowsColumnScanner`, macOS 13 minimum. Informed M2 to M7, M13, M14, A7 and A12 items 2 to 5.
3. Go, "Go 1.26 Release Notes". https://go.dev/doc/go1.26. Feb 2026. `new` with an expression, self-referential generic constraints, the rewritten `go fix` (its `modernize` analysers) and `//go:fix inline`, `go mod init` defaulting to an older `go` line, pprof's flame-graph default, the Green Tea collector on by default, faster cgo, heap-base randomisation, the experimental goroutine-leak profile, `errors.AsType`, post-quantum TLS key exchanges on by default. Informed M1 to M3, M13, M14 and A12 item 4.
4. Go, "Go 1.25 Release Notes". https://go.dev/doc/go1.25. Aug 2025. `testing/synctest` generally available, experimental `encoding/json/v2`, DWARF 5, more stack-allocated slices. Informed 6.6, 7.3 and A12 item 5.
5. Go Blog, "Go 1.27 is released" (China mirror). https://golang.google.cn/blog/go1.27. Aug 2026. Release announcement. Informed A7.
6. golang-dev mailing list, "Go 1.28 release freeze has started" and related threads. https://groups.google.com/g/golang-dev/c/jWSe53fL_dI. 25 Nov 2026. Freeze from 24 Nov 2026, RC 1 planned for the week of 10 Dec 2026. Informed A7 and A12 item 1.
7. Gopher Guides, "What's Coming in Go 1.28: Early Look at the Draft Release Notes" (secondary). https://www.gopherguides.com/articles/golang-1-28-whats-coming. 30 Nov 2026. Release planned for Feb 2027; inferred composite literals, stricter `string(int)`, an RSS memory profile. Informed A12 item 1.
8. daily.dev, "Go 1.28 Release Candidate is released" (secondary). https://daily.dev/posts/go-1-28-release-candidate-is-released-3pqzyukif. 18 Dec 2026. RC available; draft notes. Informed A12 item 1.
9. Dewiride, "How to Generate a UUID in Go with the uuid Package" (secondary) and Gopher Guides, "The New Standard Library uuid Package in Go 1.27" (secondary). https://devblogs.dewiride.com/blog/how-to-generate-a-uuid-in-go-with-the-uuid-package and https://www.gopherguides.com/articles/golang-uuid-package. 30 Nov 2026. Import path `uuid`, `uuid.New` and `uuid.NewV7`. Informed 3.6, A11 and A12 item 3.
10. Support Tools, "Generic Methods, encoding/json/v2 and uuid" (secondary). https://support.tools/go-1-27-release-generic-methods-json-v2/. 3 Nov 2026. Cross-check of the Go 1.27 headline changes. Informed A4.
11. golangci-lint, "CHANGELOG.md". https://github.com/golangci/golangci-lint/blob/HEAD/CHANGELOG.md. 9 Dec 2026. A December 2026 release with updated linters. Informed A7 and A12 item 6.
12. github/github-mcp-server, pull request 3380, "upgrade golangci-lint to v2.14.0". https://github.com/github/github-mcp-server/pull/3380. 2 Oct 2026. v2.14.0 is the stable 2.x line that reads Go 1.27 export data. Informed A7 and A12 item 6.
13. golangci-lint issue 6643, "go1.27 support". https://github.com/golangci/golangci-lint/issues/6643. 18 Jun 2026. The linter supports Go versions up to the one it was built with. Informed A7 and A12 item 6.
14. Go Blog, "Results from the 2025 Go Developer Survey" (China mirror). https://golang.google.cn/blog/survey2025. 21 Jan 2026. Who uses Go and how; AI-tool use. Informed A3 and A4.
15. InfoWorld, "Go developers meh on AI coding tools: survey". https://www.infoworld.com/article/4121617/go-developers-meh-on-ai-coding-tools-survey.html. 23 Jan 2026. 91% satisfaction with Go; middling satisfaction with AI tools. Informed A3.

## In-browser execution

16. traefik/yaegi README. https://github.com/traefik/yaegi. n.d. Yaegi v1 lists support for Go 1.21 and 1.22. Informed the A7 decision and A12 item 12.
17. Traefik Labs, "Introducing Yaegi v2, the Most Complete Go Interpreter". https://traefik.io/blog/yaegi-v2-traefik-plugins-that-behave-like-compiled-go. 30 Nov 2026. New engine on `go/parser` and `go/types` with embedded standard-library types; about 16 MB of memory per loaded plugin; generics and iterators supported. Informed the A7 decision and A12 item 12.
18. Traefik Labs, "Traefik Proxy 3.8". https://traefik.io/blog/announcing-traefik-proxy-v3-8. 24 Nov 2026. Yaegi v2 ships with Traefik 3.8. Informed A7.

## Libraries and platforms

19. Kubernetes, "Releases". https://kubernetes.io/releases/. n.d. Supported minor releases; 1.38 is the newest. Informed A7 and A12 item 7.
20. versio.io, "Kubernetes latest version and EOL dates" (secondary). https://www.versio.io/en/product-release-end-of-life-eol-linux-foundation-kubernetes.html. 16 Dec 2026. Kubernetes 1.38.0 is the latest as of 18 Dec 2026. Informed A7 and A12 item 7.
21. Kubebuilder, "Releases". https://github.com/kubernetes-sigs/kubebuilder/releases. n.d. v4.16.0 (webhook types renamed, envtest teardown fix, controller-tools v0.22.0); v4.15.0 (Kubernetes 1.36, Go 1.26, controller-runtime v0.24.1). Informed M12, A7 and A12 item 7.
22. Kubernetes Blog, "How the controller-runtime Cache Actually Works". https://kubernetes.io/blog/2026/07/29/controller-runtime-cache-explained/. 29 Jul 2026. Caches, informers and why controllers do not overload the API server. Informed 11.4 and 12.1.
23. controller-runtime repository README. https://github.com/kubernetes-sigs/controller-runtime. n.d. Each minor version is tested with one client-go minor. Informed A12 item 7.
24. OpenTelemetry Blog, "OpenTelemetry Go Logs API and SDK reach release candidate status". https://opentelemetry.io/blog/2026/go-logs-api-sdk-rc/. 31 Aug 2026. Logs API and SDK at RC. Informed 10.3 and A12 item 8.
25. ethersphere/bee, pull request 5701, bump of go.opentelemetry.io/otel/sdk to 1.47.0 (secondary, quoting the release notes). https://github.com/ethersphere/bee/pull/5701. 16 Nov 2026. 1.47.0 contains the first stable Go Logs API and SDK. Informed A12 item 8.
26. Datadog Open Source Hub, "OTel news, July 2026" (secondary). https://opensource.datadoghq.com/otel-news/2026/07/. Jul 2026. First stable release of Go compile-time instrumentation. Informed 10.3 and A12 item 8.
27. Dash0, "OpenTelemetry-Native Logging in Go with otelslog". https://www.dash0.com/guides/opentelemetry-logging-in-go. 2026. How the otelslog bridge correlates slog records with traces. Informed 10.1 and 10.3.
28. jackc/pgx, "Releases", plus dependency-update pull requests quoting the release notes. https://github.com/jackc/pgx/releases, https://github.com/murmur-wu/DevBuildSample/pull/26 and https://github.com/Orinameh/ridego/pull/2. Sep to Nov 2026. pgx 5.12.0 on 30 Oct 2026; 5.11 added `database/sql` type scanning on Go 1.27; minimum Go 1.25. Informed 8.1, A7 and A12 item 9.
29. sqlc, "v1.31.0" changelog. https://docs.sqlc.dev/en/latest/reference/changelog/v1.31.0.html. 19 Apr 2026. Current sqlc line and pgx v5 support. Informed 8.2 and A12 item 9.
30. Go Blog, "Go Protobuf: The new Opaque API". https://go.dev/blog/protobuf-opaque. 16 Dec 2024. Opaque API vs Open Struct API. Informed 9.1 and A12 item 10.
31. Protocol Buffers documentation, "Opaque API FAQ". https://protobuf.dev/reference/go/opaque-faq/. n.d. The Opaque API is the latest Go implementation. Informed 9.1.
32. Buf, "Buf CLI" documentation. https://buf.build/docs/cli/. n.d. Linting, breaking-change detection, generation and workspaces. Informed 9.1.
33. ko, "Migrating from Dockerfile". https://ko.build/advanced/migrating-from-dockerfile/. n.d. ko builds without Docker and uses a non-root distroless base by default. Informed 11.2 and A12 item 11.
34. GoogleContainerTools/distroless README. https://github.com/GoogleContainerTools/distroless/blob/main/README.md. n.d. `gcr.io/distroless/static-debian13` is about 2 MiB. Informed 11.2, the M11 lab check and A12 item 11.

## Job postings and interview guides

35. Citi, "Senior Golang Engineer, GenAI Platforms" (Bengaluru). https://jobs.citi.com/job/bengaluru/senior-golang-engineer-genai-platforms/287/103260197024. 26 Nov 2026. Go microservices, OpenShift or Kubernetes, REST, gRPC and WebSockets, OAuth and JWT, GitOps, Prometheus and Grafana. Informed A4.
36. NetApp, "Senior Backend Engineer (Golang and Kubernetes)" (Bengaluru). https://careers.netapp.com/en/job/bengaluru/senior-backend-engineer-golang-and-kubernetes/27600/103151213472. 11 Nov 2026. Go plus Kubernetes for infrastructure products. Informed A4 titles.
37. Built In, "Golang Developer, Weekday Inc.". https://builtin.com/job/golang-developer/10825137. 27 Aug 2026. Databases, containers, Kubernetes, CI/CD, gRPC and distributed systems. Informed A4.
38. Wipro, "Golang Java Developer". https://careers.wipro.com/job/Golang-Java-Developer/191883-en_US. 18 Dec 2026. A role asking for Go and Java together. Informed A3 and A4.
39. Glassdoor, "19 golang developer jobs in Berlin, December 2026". https://www.glassdoor.com/Job/berlin-golang-developer-jobs-SRCH_IL.0,6_IC2622109_KO7,23.htm. Dec 2026. Includes a cloud role developing Kubernetes operators for lifecycle automation. Informed A4.
40. Glassdoor, "39 golang jobs in Amsterdam, December 2026". https://www.glassdoor.com/Job/%C3%A1msterdam-golang-jobs-SRCH_IL.0,9_IC3064478_KO10,16.htm. Dec 2026. Listing count and Kubernetes experience. Informed A4.
41. Golem.de jobs, "Jobs Golang Berlin". https://jobs.golem.de/softwareentwicklung/jobs/golang-in-berlin. 19 Dec 2026. Go services, GraphQL APIs and WebSockets in logistics. Informed A4.
42. SAP, "Platform Engineer (f/m/d) Go / Java, Berlin". https://jobs.sap.com/en/jobs/744000167237343/platform-engineer-fmd-go-java/. 15 Dec 2026. An associate platform role asking for Go or Java. Informed A3 and A4.
43. Vesterling, "Cloud Platform Engineer, Kubernetes, Go" (Germany). https://www.vesterling.com/job/23502-devops-engineer-kubernetes-go-site-reliability-engineer-heilbronn-bis-100-berlin-bis-100-deutschland-100/. 2 Nov 2026. Remote platform role up to €120,000. Informed the A4 titles.
44. Techscreen, "Golang Interview Questions for Backend Engineers (2026 Guide)". https://www.techscreen.app/articles/golang-interview-questions-2026. 19 Aug 2026. Concurrency dominates; leaking worker pools, channels closed from the wrong side and unexplained races cause rejections. Informed A4 and A10.
45. PracHub, "Golang Interview Questions for Backend Engineers". https://prachub.com/resources/golang-interview-questions-for-backend-engineers-goroutines-channels-interfaces-and-performance. 14 Oct 2026. Bounded, cancellable goroutines, small interfaces, evidence-based performance. Informed A10.
46. Second Talent, "Top 35 Golang Interview Questions and Answers". https://www.secondtalent.com/interview-guide/golang/. 16 Oct 2026. Interviewers expect awareness of Go 1.27 generic methods, json/v2 and the Green Tea collector. Informed A4 and A10.
47. Ryz Labs, "26 Go (Golang) Interview Questions and Answers". https://www.ryzlabs.com/interview-questions/golang. 3 Oct 2026. Slice aliasing, typed nils, iterators, goroutine leaks, GC tuning and graceful shutdown. Informed A10.

## Pack research and other courses

48. Pack research notes, `research/skills-research.md` (sections 4.13 and the ranking table). Local file. 23 Dec 2026. Pay evidence (AmbitionBox via Masai School; 6figr via upGrad), the small Indian Go market (459 Glassdoor listings) and the advice to position Go as a second language. Informed A2 and A3.
49. Docker and Kubernetes course, Part A (`prompts/04-docker-kubernetes.md`, lesson 13.4). Local file. 23 Dec 2026. Hands controller writing in Go to this course; Kubernetes 1.38 as the current version. Informed M11, M12 and the course boundaries.

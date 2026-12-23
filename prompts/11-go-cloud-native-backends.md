# 11 · Go for Cloud-Native Back Ends

> **What this is:** A complete prompt for an AI coding agent. The agent builds `go-cloud-native-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/11-go-cloud-native-backends.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `go-cloud-native-course.html` on a new branch, `go-cloud-native-course` |
| **Length** | 70 sessions of about 60 minutes, about 8 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | C · Senior back-end and data depth (course 3 of 3) |
| **Why it pays** | Self-reported Indian pay for Go averages ₹39.1 LPA versus ₹26.3 LPA for Java (6figr, Nov 2026), and Kubernetes, Docker and Terraform are written in Go. The Indian Go job market is small, so treat Go as a second language. Sources: [upGrad on 6figr data](https://www.upgrad.com/blog/highest-paying-programming-languages-in-india/), [Kubernetes on GitHub](https://github.com/kubernetes/kubernetes) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff engineer who moved from Java to Go years ago and has since built and run Go services in production: high-throughput APIs, message dispatchers, CLIs and Kubernetes operators, with on-call duty and post-incident reviews. You have interviewed many back-end and platform candidates in Bengaluru, Hyderabad, Pune, Amsterdam and Berlin. You teach Go to Java developers by showing what to keep, what to unlearn and what the runtime really does, always with the real output of a real program. Write like a senior reviewer: precise, idiomatic, honest about trade-offs and allergic to guesswork.

### A2. What you are building

"Go for Cloud-Native Back Ends" takes a Java developer to the level of a job-ready Go back-end and platform engineer. The learner writes idiomatic, tested, concurrent Go; builds HTTP and gRPC services with PostgreSQL, observability and graceful shutdown; packages them as small static images; and extends Kubernetes with a controller written in Go. Go is taught as a second back-end language: every idea is mapped from Java first, and the course explains the runtime behaviour (scheduler, garbage collector, escape analysis) that Go interviews probe. The learner builds one fictional platform, Dakiya, piece by piece, from a CLI to an operator-managed system on a local cluster.

| Item | Value |
|---|---|
| Output file | `go-cloud-native-course.html` |
| Storage key | `go-course:v1` |
| Branch name | `go-cloud-native-course` |
| Course length | 70 sessions of about 60 minutes (about 70 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 8 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java gives him static types, interfaces, unit testing and a feel for threads and the Java Memory Model; SQL and PL/SQL transfer directly to `database/sql`, pgx and sqlc; the Java Backend: Spring Boot and Microservices course, if taken first, gives him REST, transactions and microservice patterns to re-express in Go.
- Expected gaps: Go idioms (errors as values, composition instead of inheritance, small interfaces, no DI container); value vs pointer semantics; slices and maps internals; channels, `select` and `context`; reading race reports and profiles; the Kubernetes API machinery behind controllers.
- Market reality: the Indian Go job market is small compared with Java, so the course positions Go as a second language that opens platform, infrastructure and high-scale back-end roles, and several Indian postings ask for Go alongside Java.
- Assumptions: a Windows 11 laptop with WSL 2 and Docker; 16 GB RAM recommended for kind plus the Compose stack (8 GB works if labs start only what they need); VS Code with the Go extension. The iPhone is for reading, quizzes, flashcards and the widgets.
- Budget: free tools only; everything runs locally. VS Code is the default editor; GoLand is optional, under whatever licence JetBrains offers at build time. No Go certification is expected by employers; the optional Kubernetes exams belong to the Docker and Kubernetes course.

### A4. Job-ready outcomes

By the end, the learner can:

1. Explain with code how Go's structs, methods, implicit interfaces, embedding, generics (including generic methods in Go 1.27) and error values replace Java's classes, inheritance, annotations and exceptions.
2. Set up and maintain a Go module: `go.mod` and `go.sum`, workspaces, tool dependencies, `gofmt`, `go vet`, golangci-lint, `go fix` and govulncheck in CI.
3. Predict and explain the behaviour of slices, maps, strings, interface values and `defer` in tricky snippets, the most common source of Go interview questions.
4. Write table-driven tests, fuzz tests, benchmarks compared with benchstat, integration tests with testcontainers-go, and deterministic concurrency tests with `testing/synctest`.
5. Design concurrent code with goroutines, channels, `select`, sync primitives, `context` and errgroup that is race-free (proven with `-race`), leak-free (proven with goleak or the goroutine-leak profile) and cancellable.
6. Build a production-ready HTTP service on `net/http`: routing patterns, middleware, JSON on the v2 engine, validation, timeouts and graceful shutdown.
7. Use PostgreSQL through pgx and sqlc with embedded migrations, safe transactions, retries and a `SKIP LOCKED` outbox.
8. Define APIs in Protocol Buffers with buf, implement gRPC services with interceptors and deadlines, and choose between gRPC, Connect and REST.
9. Instrument services with `log/slog`, Prometheus metrics and OpenTelemetry traces and logs, and diagnose problems from them.
10. Build static, minimal, multi-arch container images (multi-stage, distroless, ko), a cobra CLI and an informer-based client-go tool.
11. Write, test (envtest, kind) and ship a Kubernetes operator with Kubebuilder and controller-runtime: CRD design, reconcile loops, status conditions, finalizers and least-privilege RBAC.
12. Explain the scheduler, the garbage collector and escape analysis, and use pprof, execution traces and PGO to fix measured CPU, memory and latency problems.

Target job titles: in India, Backend Engineer (Go), Software Engineer or SDE-2 (Golang), Platform Engineer, Cloud or Infrastructure Engineer (Go and Kubernetes), Site Reliability Engineer (Go) and Member of Technical Staff (Cloud Native) at product companies, infrastructure vendors and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Backend Engineer (Go), Platform Engineer (Go and Kubernetes), Cloud Developer (Kubernetes operators), Go-Entwickler (m/w/d) in Germany and Software Engineer II in Ireland.

What postings and interviewers check (December 2026): Indian Go postings pair Go microservices with Kubernetes or OpenShift, REST and gRPC, PostgreSQL, MongoDB or Redis, Prometheus and Grafana, OAuth and JWT, and GitOps-style CI/CD; some ask for Go and Java together. Berlin and Amsterdam postings add cloud platforms, testing discipline and Kubernetes operators for lifecycle automation. Go listings are far fewer than Java ones (Glassdoor showed 19 Go developer roles in Berlin and 39 Go roles in Amsterdam in December 2026), which is why Go is a second language here. Interviews concentrate on concurrency (a worker pool that does not leak, closing a channel from the right side, explaining a race), slice and interface semantics, error wrapping, profiling, and machine-coding a concurrent component; recent guides also expect awareness of Go 1.27 changes and the Green Tea garbage collector.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Go for Java developers | 1–16 (16) | Toolchain, modules, style, types, interfaces, generics, iterators, errors, slices, maps, strings | Mixed test; fix three planted bugs (nil interface, slice aliasing, wrapped-error comparison), each proven by a failing-then-passing test, in 45 minutes |
| 2. Testing and concurrency | 17–32 (16) | Tests, fuzzing, benchmarks, goroutines, channels, `select`, sync, races, the memory model, `context`, errgroup, pools, synctest | Mixed test; repair a racy, leaking pipeline so that `-race`, goleak and a synctest timing test pass, in 45 minutes |
| 3. Building services | 33–51 (19) | `net/http`, JSON v2, timeouts, shutdown, pgx, sqlc, migrations, outbox, Protocol Buffers, gRPC, slog, metrics, OpenTelemetry, configuration | Mixed test; add an endpoint end to end (handler, SQL, gRPC call, metric, span) with tests, in 45 minutes |
| 4. Cloud-native Go | 52–60 (9) | Static builds, images, ko, cobra, client-go, informers, controller-runtime, Kubebuilder, envtest | Mixed test; fix a reconciler that hot-loops and lacks a finalizer, in 45 minutes |
| 5. Runtime, performance, security and capstone | 61–70 (10) | Scheduler, GC, escape analysis, pprof, traces, PGO, supply chain, input handling, interview drills | Final test, a 60-minute mock interview and the capstone acceptance checklist |

Session mix (70): 72 lessons in 48 sessions (24 full lessons and 48 lessons of 30 minutes, paired), 14 labs that build the portfolio projects, 3 reviews and 5 checkpoints. Interview practice runs throughout: every lesson ends with "Say this in the interview", every review and checkpoint includes "predict the output" snippets and a 10-minute spoken question, and M14 holds two interview lessons, the capstone lab and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 12 weeks; Standard, 9 a week, about 8 weeks; Intensive, 14 a week (2 every day), about 5 weeks.

### A6. Syllabus

Each module heading counts its lessons, its lab and any review or checkpoint listed. A lesson marked "(30 min)" shares a session with another 30-minute lesson in the same module. Every example targets Go 1.27 on linux/amd64 in WSL 2, shows output recorded from a real run (A7), and has a "From Java" box with the Java 25 equivalent so the learner maps ideas instead of memorising them.

#### M1 · From Java to Go: the toolchain and how Go is written (4 sessions)

Makes a Java developer productive with the Go toolchain on day one and resets expectations about frameworks, classes and exceptions.

- 1.1 Go for Java developers: Go's design goals (simplicity, fast builds, static binaries, built-in concurrency); a mapping table (class to struct and methods, inheritance to composition, exceptions to error values, annotations and DI containers to explicit wiring in `main`, Maven to the `go` command, the JVM to a static binary with its own runtime); what to unlearn; where Go runs (Kubernetes, Docker, Terraform, Prometheus)
- 1.2 Installing Go and the go command (30 min): Go 1.27 in WSL 2 from the official archive, `go run`, `build`, `test`, `install` and `env`, `GOTOOLCHAIN` and the `toolchain` line, the build cache, VS Code with gopls, the Go Playground and its limits
- 1.3 Modules and dependencies (30 min): `go.mod` directives (`module`, `go`, `toolchain`, `require`, `replace`, `tool`, `godebug`), `go.sum` and the checksum database, minimal version selection vs Maven's nearest-wins, `/v2` import paths, `GOPROXY` and `GOPRIVATE`, `go get`, `go mod tidy`, vendoring
- 1.4 Workspaces, tools and code quality (30 min): `go.work` for multi-module work, tool dependencies with `go get -tool` and `go tool`, `gofmt` and goimports, `go vet`, golangci-lint v2 with staticcheck, `go fix` and its `modernize` analysers, govulncheck in a pre-commit script
- 1.5 Packages and idiomatic style (30 min): package names, exported names by capital letter, `internal/`, a `cmd/` layout, why `init()` and package-level state are suspect, import cycles, doc comments and `go doc`, naming (short names, no `Get` prefixes, no stutter), Effective Go and the Code Review Comments
- Lab: "dakctl summary": create the module for a `dakctl` CLI that reads a CSV export of messages and prints counts per tenant and channel, add golangci-lint as a tool dependency and cross-compile; done when `go vet`, golangci-lint and govulncheck are clean and the Windows, macOS and Linux binaries all run on the sample file

#### M2 · Types, structs, interfaces and generics (6 sessions)

Replaces the class hierarchy in the learner's head with small types, implicit interfaces and composition.

- 2.1 Values, types and zero values (30 min): basic types, untyped constants and `iota`, defined types vs aliases, conversions, zero values instead of `null`, pointers without arithmetic, `new` with an expression (Go 1.26), value semantics vs Java references, `==` on structs and arrays
- 2.2 Structs and methods (30 min): struct literals and field tags, methods on any named type, value vs pointer receivers and method sets, constructor functions (`NewDispatcher`), functional options vs config structs, keeping invariants without private constructors
- 2.3 Interfaces satisfied implicitly: small interfaces (`io.Reader`, `io.Writer`, `fmt.Stringer`, `error`), "accept interfaces, return structs", interfaces defined by the consumer, type assertions and type switches, `any`, interface values as (type, value) pairs, the nil-interface trap, interface embedding
- 2.4 Embedding and composition (30 min): struct embedding and promoted methods, why embedding is not inheritance (no virtual dispatch back to the outer type), wrapping a type to add behaviour, embedding an interface for partial fakes, accidental promotion and embedded mutexes
- 2.5 Generics: type parameters and constraints (`any`, `comparable`, `cmp.Ordered`, unions and `~T`), inference, generic types (a typed LRU cache), self-referential constraints (Go 1.26), generic methods (Go 1.27) and why interface methods still cannot have type parameters, when an interface or plain code is clearer, the `slices`, `maps` and `cmp` packages
- 2.6 Iterators (30 min): ranging over integers and functions, `iter.Seq` and `iter.Seq2`, `slices.Collect`, `maps.Keys` and `slices.Sorted`, pull iterators with `iter.Pull`, an iterator over a paginated API, comparison with Java streams
- Lab: "Dakiya's domain model": model channels (SMS, chat, email, push), messages and delivery attempts as structs and small interfaces, and write a generic priority queue and an iterator over paginated templates; done when the provided tests pass, a planted nil-interface bug fails its test before the fix and passes after, and `go vet` is clean
- Review: mixed quiz across M1 and M2, due flashcards, the weakest topic and five "predict the output" snippets

#### M3 · Errors, slices, maps and strings (6 sessions)

Covers the semantics behind most Go bugs and interview questions, each shown with the output of a small real program.

- 3.1 Errors as values: the `error` interface, readable `if err != nil` code, sentinel errors vs error types, wrapping with `%w`, `errors.Is`, `errors.As` and the generic `errors.AsType` (Go 1.26), `errors.Join`, adding context once, translating errors to HTTP or gRPC status at the edge, vet's check for wrapped pointers (Go 1.27), compared with checked exceptions
- 3.2 defer, panic and recover (30 min): defer order and argument evaluation, defer inside loops, closing resources and checking `Close` errors, panics for programmer errors only, `recover` at a request boundary, why panics are not exceptions
- 3.3 Slices in depth: the slice header (pointer, length, capacity), backing arrays, `append` and growth, aliasing bugs, full slice expressions `s[lo:hi:max]`, `copy` and `slices.Clone`, nil vs empty slices (and how JSON encodes each), memory kept alive by small sub-slices, the `slices` package
- 3.4 Maps (30 min): the Swiss-table implementation (Go 1.24), random iteration order, the comma-ok idiom, maps of structs vs pointers, `clear`, why concurrent writes crash the program, `sync.Map` trade-offs, the `maps` package
- 3.5 Strings, bytes and runes (30 min): immutable UTF-8 strings, `byte` vs `rune`, ranging over a string, `len` vs `utf8.RuneCountInString` on Hindi and Telugu text, `strings.Builder` and `bytes.Buffer`, conversion costs, `strings.Cut` and `CutLast` (Go 1.27), SMS segment counts for Unicode messages
- 3.6 The everyday standard library (30 min): `io` and `bufio` streams, `os` and `os.Root` for safe file access (Go 1.24), `time` (monotonic clock, `Asia/Kolkata`, timers), the `uuid` package with time-ordered v7 IDs (Go 1.27), `encoding/csv`, `embed`
- Lab: "Templates and phone numbers": implement template rendering with typed placeholders, an E.164 parser for Indian mobile numbers with wrapped, testable errors, and SMS segment counting for English and Hindi messages; done when the tests pass, a planted slice-aliasing bug is fixed and explained in a comment, and error checks use `errors.Is` or `errors.AsType`
- Checkpoint: mixed test and a practical: fix three planted bugs (a nil interface, slice aliasing, a wrapped error compared with `==`) in a small package, each proven by a failing-then-passing test, in 45 minutes

#### M4 · Testing Go code (4 sessions)

Builds the testing habits Go teams expect in every pull request, using the standard library and a few small tools.

- 4.1 The testing package: `_test.go` files, table-driven tests with `t.Run`, `t.Helper`, `t.Cleanup`, `t.Parallel`, `t.Context` (Go 1.24), `testdata/` and golden files, example tests as documentation, `go test` flags (`-run`, `-count`, `-shuffle`, `-cover`), the `stdversion` vet check that `go test` now runs (Go 1.27)
- 4.2 Test doubles without frameworks (30 min): small interfaces as seams, hand-written fakes, stubs and spies, function fields, `httptest.Server` and `ResponseRecorder`, an injected clock, when a mock generator (gomock, mockery) earns its place
- 4.3 Fuzzing (30 min): fuzz targets, seed corpora, `testdata/fuzz`, minimised failing inputs, finding a parser panic, time-boxed fuzzing in CI, thinking in properties
- 4.4 Benchmarks (30 min): `testing.B` with `b.Loop` (Go 1.24) instead of `b.N`, `ReportAllocs`, sub-benchmarks, benchstat for comparing runs, dead-code elimination and other microbenchmark traps
- 4.5 Integration tests and coverage (30 min): `-short` and build tags, testcontainers-go for PostgreSQL, coverage profiles and `-covermode=atomic`, coverage of integration runs with `GOCOVERDIR`, what coverage cannot tell you
- Lab: "Harden the template engine": add table-driven tests, a fuzz target that finds a planted panic, benchmarks compared with benchstat and a golden-file test; done when the fuzzer finds the panic, the fix makes the saved corpus pass, benchstat reports the speed-up with its p-value, and package coverage is at least 85%

#### M5 · Concurrency fundamentals (6 sessions)

Teaches goroutines, channels and shared memory from first principles, with the race detector always switched on.

- 5.1 Goroutines (30 min): goroutines vs Java platform and virtual threads, small growable stacks, `sync.WaitGroup` and `WaitGroup.Go` (Go 1.25), per-iteration loop variables (Go 1.22), why an unrecovered panic in any goroutine ends the process
- 5.2 Channels: unbuffered vs buffered semantics, send and receive as synchronisation, closing and who closes, `range` over a channel, nil channels, directional types, the channel axioms (send on a closed channel panics, receive from a closed one returns the zero value), "all goroutines are asleep" deadlocks
- 5.3 select and time (30 min): `select` with several ready cases (pseudo-random choice), `default` for non-blocking operations, timeouts with `time.After` vs `time.NewTimer`, unbuffered timer channels (always, since Go 1.27), tickers, disabling cases with nil channels
- 5.4 sync primitives and atomics (30 min): `Mutex` and `RWMutex`, `Once`, `OnceValue` and `OnceFunc`, typed atomics (`atomic.Int64`, `atomic.Pointer`), `sync.Pool`, `sync.Cond` and why it is rare, copied mutexes and vet's copylocks check, a guide to choosing channels or mutexes
- 5.5 Data races and the Go memory model: data races vs race conditions, `-race` builds and reading their reports, happens-before in Go (channel operations, mutexes, `Once`, atomics), why "benign" races are not, the race detector's cost and blind spots, compared with the Java Memory Model
- 5.6 Deadlocks and goroutine leaks (30 min): leak patterns (a blocked send after an early return, a forgotten receiver, an unbounded goroutine per request), the `goroutineleak` profile and its `/debug/pprof/goroutineleak` endpoint (Go 1.27), goleak in tests, `runtime.NumGoroutine` checks
- Lab: "Parallel rendering": render 10,000 messages with a bounded number of goroutines, then find and fix two planted data races with `-race` and one leak with goleak; done when `-race` is clean over 20 runs, the output matches the sequential version and the goroutine count returns to its baseline
- Review: mixed quiz across M3 to M5, due flashcards, the weakest topic and three puzzles in the channel simulator

#### M6 · Concurrency patterns for services (6 sessions)

Turns the primitives into the cancellable, bounded and testable patterns that real Go services use.

- 6.1 context in depth: `context.Context` as the first parameter, `WithCancel`, `WithTimeout`, `WithDeadline`, `WithCancelCause` and `Cause`, `AfterFunc`, `WithoutCancel`, deadlines across HTTP and gRPC calls, values for request-scoped data only, mistakes (contexts stored in structs, ignored `Done`, a fresh background context where the request's context should flow), compared with Java interrupts
- 6.2 errgroup (30 min): `golang.org/x/sync/errgroup`, `WithContext` so that the first error cancels the rest, `SetLimit` for bounded fan-out, collecting results without races, when a plain `WaitGroup` is enough
- 6.3 Worker pools and pipelines: bounded worker pools, pipeline stages joined by channels, fan-out and fan-in, back-pressure from buffer sizes, cancellation through every stage, keeping or restoring order, batching for throughput, shutting down cleanly
- 6.4 Rate limits, retries and duplicate suppression (30 min): token buckets with `golang.org/x/time/rate`, per-provider limits, retries with exponential back-off and jitter bounded by the context, idempotent operations, `singleflight` for duplicate in-flight work
- 6.5 Concurrency-safe state (30 min): a mutex-protected map vs `sync.Map` vs a sharded map (with benchmarks), `atomic.Pointer` for hot-reloaded configuration, copy-on-write snapshots, keeping channels out of public APIs
- 6.6 Testing concurrent code (30 min): `testing/synctest` bubbles with `Test`, `Wait` and `Sleep` (Go 1.27), virtual time for timeouts and retries, `httptest.NewTestServer` on an in-memory network (Go 1.27), stress runs with `-race -count=100`
- Lab: "The Dakiya dispatcher": a worker pool that sends messages to three fake providers with per-provider rate limits, jittered retries, errgroup supervision and cancellation on shutdown; done when a synctest test proves the retry schedule, `-race` is clean, shutdown drains in-flight sends within the deadline and goleak reports no leaks
- Checkpoint: mixed test and a practical: repair a racy, leaking pipeline so that `-race`, goleak and a synctest timing test all pass, in 45 minutes

#### M7 · HTTP services with the standard library (5 sessions)

Builds a production-grade REST service on `net/http`, the default choice for new Go services.

- 7.1 net/http and the ServeMux: `Handler` and `HandlerFunc`, method and wildcard patterns (`POST /v1/messages`, `GET /v1/messages/{id}`), precedence rules, `r.PathValue`, `http.Server` fields, writing headers before the body, compared with Spring MVC controllers, and when chi, Gin or Echo add value
- 7.2 Middleware (30 min): `func(http.Handler) http.Handler`, chaining order, request IDs, access logs, panic recovery, CORS, authentication, compression, request-scoped values through the context
- 7.3 JSON in Go 1.27: `encoding/json` now running on the v2 engine, the new `encoding/json/v2` and `jsontext` packages, behaviour differences (invalid UTF-8, duplicate names, nil slices, `omitempty` vs `omitzero`, case-sensitive matching), options that keep v1 behaviour, streaming large bodies, rejecting unknown fields, the `nojsonv2` opt-out
- 7.4 Validation and errors at the edge (30 min): `http.MaxBytesReader`, decoding then validating (by hand or with a validator package), RFC 9457 problem details, mapping domain errors to status codes in one place, never leaking internal error text
- 7.5 Timeouts, clients and connection reuse (30 min): `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout` and `IdleTimeout`, `http.TimeoutHandler`, one shared `http.Client` with a tuned `Transport`, client timeouts, response bodies that drain on close (Go 1.27), defending against Slowloris
- 7.6 Graceful shutdown and health (30 min): `signal.NotifyContext`, `Server.Shutdown`, draining in-flight requests, stopping background workers in order, readiness vs liveness endpoints, how Kubernetes terminates a Pod (depth in the Docker and Kubernetes course)
- Lab: "dakiya-api": `POST /v1/messages` with an idempotency key and `GET /v1/messages/{id}`, with middleware, JSON size limits, problem details, timeouts and graceful shutdown; done when the handler tests pass, a slow-client test is cut off by `ReadHeaderTimeout`, and SIGTERM during a load test finishes in-flight requests with zero 5xx responses

#### M8 · PostgreSQL from Go (5 sessions)

Connects services to PostgreSQL with type-safe SQL, safe transactions and a reliable outbox.

- 8.1 database/sql and pgx: `sql.DB` as a pool, `Open` vs `PingContext`, `QueryContext` and `Scan`, nullable types vs pointers, closing rows, pool limits, pgx v5's native interface and `pgxpool` vs the `database/sql` adapter, placeholders against SQL injection, batches and `COPY`, compared with JDBC and HikariCP
- 8.2 Type-safe SQL with sqlc (30 min): SQL first and generated Go, `sqlc.yaml` for pgx v5, named parameters, nullable columns, `sqlc vet`, comparison with GORM, ent and JPA, when a query builder helps
- 8.3 Migrations (30 min): goose or Atlas, versioned SQL files embedded with `embed.FS`, running migrations as a job vs at start-up, expand-and-contract changes, testing migrations from an empty database
- 8.4 Transactions and concurrency control (30 min): `BeginTx` with isolation levels, a `WithTx` helper, retrying serialisation failures (SQLSTATE 40001), `SELECT ... FOR UPDATE SKIP LOCKED` as a job queue, cancellation in the middle of a transaction
- 8.5 Testing data code (30 min): testcontainers-go with PostgreSQL, a schema per test vs rolled-back transactions, fixtures, testing error paths, keeping integration tests fast
- Lab: "Store and outbox": persist messages and delivery attempts with sqlc and pgx, add an outbox that two dispatcher instances poll with `SKIP LOCKED`, and embed the migrations; done when the integration tests pass on testcontainers, none of 1,000 messages is sent twice or lost across the two instances, and migrations run cleanly from an empty database
- Review: mixed quiz across M6 to M8, due flashcards, the weakest topic and a timed "find the bug" on a handler that leaks database connections

#### M9 · gRPC and Protocol Buffers (4 sessions)

Adds typed, fast service-to-service APIs and the tooling that keeps them compatible.

- 9.1 Protocol Buffers and buf: proto3 syntax, field numbers and safe evolution, well-known types, `buf.yaml` v2, `buf lint`, `buf breaking` against the main branch, `buf generate` with protoc-gen-go and protoc-gen-go-grpc, the Opaque API vs the Open Struct API in protobuf-go
- 9.2 gRPC services in Go: unary and streaming RPCs, server and client set-up, status codes and error details, deadlines that travel with the call, metadata, keepalives, the health service, server reflection for grpcurl, client-side load balancing in outline
- 9.3 Interceptors and resilience (30 min): unary and stream interceptors for logging, authentication, metrics and panic recovery, retry policies in service config, idempotent methods, deadline budgets across hops
- 9.4 Choosing an RPC style (30 min): ConnectRPC (gRPC, gRPC-Web and the Connect protocol on `net/http`), grpc-gateway for REST clients, gRPC vs REST vs events, browser clients, versioned packages such as `dakiya.templates.v1`
- Lab: "Templates over gRPC": define `dakiya.templates.v1`, enforce `buf lint` and `buf breaking`, implement the server with interceptors and call it from dakiya-api with deadlines; done when buf passes against the previous schema version, grpcurl calls succeed, and a test proves that an expired deadline returns `DEADLINE_EXCEEDED` without doing the work

#### M10 · Observability and configuration (5 sessions)

Makes every service explain itself through logs, metrics and traces, and configurable without code changes; SLOs and alerting belong to the Site Reliability Engineering and Observability course.

- 10.1 Structured logging with log/slog (30 min): `Logger`, `Handler`, attributes and groups, the JSON handler, levels, context-aware calls, `LogValuer` to redact phone numbers and OTPs, slog compared with zap and zerolog
- 10.2 Prometheus metrics (30 min): counters, gauges and histograms (classic and native), labels and cardinality limits, the `promhttp` handler, RED metrics for HTTP and gRPC, Go runtime metrics
- 10.3 OpenTelemetry for Go: tracer, meter and logger providers, `otelhttp` and `otelgrpc` instrumentation, W3C trace-context propagation, the otelslog bridge for trace-correlated logs, OTLP export to a Collector, sampling, compile-time and eBPF-based instrumentation in outline
- 10.4 Configuration (30 min): twelve-factor environment variables, the `flag` package, a typed and validated config struct, secrets from files or the environment and never logged, koanf or Viper in outline, hot reload through `atomic.Pointer`
- 10.5 Debug and build information (30 min): `net/http/pprof` on a separate admin port, `expvar`, version data from `runtime/debug.ReadBuildInfo` and `-ldflags -X`, health and readiness endpoints, what never to expose publicly
- Lab: "Observe Dakiya end to end": add JSON logs with trace IDs, RED metrics and OpenTelemetry traces across dakiya-api, the template service and the dispatcher, exported through a local Collector to Prometheus and Jaeger in Docker Compose; done when one trace spans HTTP, gRPC and the dispatcher, every log line carries a trace ID and no log line contains a phone number
- Checkpoint: mixed test and a practical: add an endpoint end to end (handler, sqlc query, gRPC call, metric and span) with tests in 45 minutes

#### M11 · Containers, CLIs and Kubernetes clients (4 sessions)

Packages Go the way cloud-native teams do and starts talking to the Kubernetes API, the work Go is best known for.

- 11.1 Static binaries and cross-compilation (30 min): `CGO_ENABLED=0`, `GOOS` and `GOARCH`, `-trimpath`, version stamping with `-ldflags`, reproducible builds, binary size, release automation with GoReleaser in outline
- 11.2 Container images for Go: multi-stage Dockerfiles with build caches, `scratch` vs distroless `static-debian13` (CA certificates, time-zone data, a non-root user), ko for Dockerfile-free multi-arch images, image size and start-up time, scanning and SBOMs (depth in the Docker and Kubernetes course)
- 11.3 CLIs with cobra (30 min): commands, flags and persistent flags, the `flag` package for small tools, configuration precedence, shell completion, table and JSON output, `kubectl`-style plugins
- 11.4 client-go: kubeconfig and in-cluster configuration, typed clientsets vs the dynamic client, list and watch, shared informers and listers, rate-limited work queues, leader election, why controllers read from caches instead of the API server
- Lab: "Ship and watch": build dakiya-api with ko and with a distroless Dockerfile and compare size and start-up time, then add a `dakctl watch` command that uses an informer to report Dakiya Pods on a kind cluster; done when both images run as non-root, each is within 5 MB of the binary's size, and `dakctl watch` reports a scaled Deployment within two seconds

#### M12 · Writing a Kubernetes operator (5 sessions)

Teaches the controller pattern by building one, the skill that most often separates Go platform engineers from Go API developers.

- 12.1 controller-runtime: the manager, the shared cache and client, reconcilers, level-triggered reconciliation, owner references and garbage collection, watches and predicates (generation changed), requeue and back-off, concurrency settings, compared with an event listener in Spring
- 12.2 Kubebuilder and CRD design (30 min): scaffolding with Kubebuilder 4, API types and markers, controller-gen, spec vs status, CEL validation rules, defaulting, versioning in outline (CRD concepts are in the Docker and Kubernetes course)
- 12.3 Status, conditions and finalizers (30 min): `metav1.Condition` and `observedGeneration`, idempotent reconcile steps, server-side apply vs update, finalizers for clean-up before deletion, avoiding hot loops caused by status writes
- 12.4 Testing operators (30 min): envtest with a real API server and etcd, table-driven reconcile tests, the fake client and its limits, end-to-end tests on kind, testing deletion and finalizers
- 12.5 Webhooks, RBAC and shipping (30 min): defaulting and validating webhooks (scaffolded as `ChannelDefaulter` and `ChannelValidator` since Kubebuilder 4.16), RBAC markers and least privilege, metrics and health probes, packaging with Kustomize or Helm, upgrades and leader election
- Lab: "The Channel operator": a `Channel` custom resource that runs one dispatcher Deployment per channel with replicas and rate limits from the spec, reports conditions and uses a finalizer to drain the queue before deletion; done when the envtest suites pass and, on kind, creating, scaling and deleting a `Channel` converge within 60 seconds with no lost messages
- Checkpoint: mixed test and a practical: fix a reconciler that hot-loops on its own status updates and lacks a finalizer, proven with envtest, in 45 minutes

#### M13 · The Go runtime and performance (5 sessions)

Explains what the runtime does beneath the code and how to measure before tuning, the topics that decide senior Go interviews.

- 13.1 The scheduler: G, M and P, local and global run queues, work stealing, asynchronous preemption, blocking system calls and the network poller, container-aware `GOMAXPROCS` (Go 1.25), reading `GODEBUG=schedtrace` output, compared with JVM platform and virtual threads
- 13.2 Memory, escape analysis and garbage collection: stack vs heap, escape analysis with `-gcflags=-m`, allocation costs, the concurrent tri-colour mark-and-sweep collector and write barriers, the Green Tea collector (default since Go 1.26), `GOGC` and `GOMEMLIMIT` in containers, `GODEBUG=gctrace=1`
- 13.3 Profiling and tracing: CPU, heap, allocation, goroutine, mutex and block profiles, `go tool pprof` and its flame-graph view, profiling a live service safely, execution traces with `go tool trace`, the flight recorder (Go 1.25), reading a trace for latency problems
- 13.4 Profile-guided optimisation (30 min): `default.pgo`, collecting representative production profiles, measuring the gain with benchstat, build-time cost, keeping profiles fresh
- 13.5 A performance playbook (30 min): measure first, cut allocations (preallocation, `strings.Builder`, avoiding interface boxing, `sync.Pool`), struct field layout, keeping `fmt` and `reflect` off hot paths, bounds-check elimination in outline, knowing when to stop
- Lab: "Diwali OTP spike": load-test the dispatcher at the target rate, profile it, fix two planted hot spots (an allocation-heavy formatter and lock contention), then apply PGO; done when the report shows CPU and allocation profiles before and after, p99 latency and throughput improve by the stated margins, and benchstat confirms each change

#### M14 · Security, capstone and interview readiness (5 sessions)

Closes the gaps reviewers check last, then turns the platform into a portfolio and the knowledge into spoken answers.

- 14.1 Supply-chain security (30 min): govulncheck in CI and why it reports only reachable vulnerabilities, `go.sum` and the checksum database, `GOPROXY`, `GOPRIVATE` and `GOFLAGS=-mod=readonly`, minimal images, SBOMs and image signing in outline
- 14.2 Secure input handling (30 min): path traversal and `os.Root`, SSRF in outbound webhooks, SQL placeholders, `html/template` vs `text/template`, TLS defaults (TLS 1.2 minimum, post-quantum key exchange on by default), constant-time comparison of API keys, secrets in memory and logs
- 14.3 Go interview drill: 30 high-frequency questions answered aloud (slices, maps, interfaces and nil, goroutines, channels, `select`, `context`, GC, escape analysis) with "predict the output" snippets, recorded and self-scored with the A10 rubric
- 14.4 Machine coding and your story: a 60-minute build of a token-bucket rate limiter or a cancellable worker pool with tests, the capstone pitch in 10 minutes, STAR stories about learning Go as a second language, resume bullets with real numbers
- Lab: capstone integration: deploy the whole Dakiya platform to kind with ko-built images and the operator, run the load and failure scripts, run govulncheck and generate SBOMs, then write the README and record the demo
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| Go | 1.27.x (1.27.5 shipped on 8 December 2026); `go 1.27` in every `go.mod`. Go 1.28 is in its release freeze and due in February 2027 |
| Editor | VS Code with the Go extension (gopls and the `dlv` debugger) inside WSL; GoLand optional |
| Quality and security | `gofmt`, `go vet`, golangci-lint v2 (2.14 or later, built with Go 1.27), govulncheck, `go fix` |
| Testing | `testing`, `testing/synctest`, benchstat, goleak, testcontainers-go |
| Data | PostgreSQL in Docker, pgx v5 (5.12 at the time of writing), sqlc, goose or Atlas |
| RPC | protobuf-go, grpc-go, the buf CLI, grpcurl; ConnectRPC optional |
| Observability | `log/slog`, OpenTelemetry Go, the Prometheus Go client; Collector, Prometheus, Grafana and Jaeger in Docker Compose |
| Kubernetes | kind, client-go matching Kubernetes 1.38, controller-runtime, Kubebuilder (4.16 at the time of writing), envtest |
| Containers | Docker Desktop with the WSL 2 back end or Docker Engine in WSL, ko, distroless `static-debian13`, Trivy or Grype, Syft |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a memory cap in `.wslconfig`; install Go from the official archive into `/usr/local/go`, put `$HOME/go/bin` on `PATH`, and install `build-essential` so that `-race` and any cgo builds work; keep code in the Linux file system (`~/dakiya`), not `/mnt/c`; open it with VS Code's WSL extension. macOS: the official installer or Homebrew, with arm64 images built by ko. Linux: the official archive. Show OS tabs only where commands differ (paths, line endings in golden files, signals).

Guardrails: everything runs locally, so the costs are RAM, disk and battery. The Compose stack uses profiles (`db`, `obs`) so that labs start only what they need; publish the capstone's measured memory use; end labs with `docker compose down -v` and `kind delete cluster`. Pushing images is optional; if the learner pushes, use a free public registry and never push secrets. No cloud account is needed; cloud deployment belongs to the AWS Cloud Architecture course.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/` and `solution/` (each a Go module), `verify.sh`, `verify.ps1` (calling WSL) and `expected-output.txt`; shared pieces in `labs/infra/` (Compose file, `fakeprovider`, kind config). Every verify script runs `gofmt -l`, `go vet`, `golangci-lint run`, `go test -race -count=1 ./...` and the lab's own checks (HTTP status codes, goleak, buf, envtest), and ends with PASS or FAIL.

In-browser execution: none for Go, and the app says so. The recommended approach:

- Recorded outputs: the build's example runner executes every program and test with the pinned Go toolchain and stores stdout, stderr, exit code, Go version, OS, architecture and date; lessons show them labelled "Recorded from a real run". Output that varies between runs (scheduling, timing, map order) is labelled "Output varies" and recorded several times.
- Checked predictions: "predict the output" tasks are marked against the recorded output, or against a stated property when the output varies, so the check is real even though nothing runs in the page.
- Runnable files: every example and lab downloads as a module with `go.mod` and tests, and is committed under `labs/`.
- Go Playground (optional, needs internet): the build creates share links for small single-file examples, shown as ordinary links that open go.dev in a new tab, with a note that the code goes to Google's servers and that the Playground has no network access and fakes time.
- Evaluated and rejected: a Go interpreter compiled to WebAssembly. Yaegi v1 lags the language (its README lists Go 1.21 and 1.22), and Yaegi v2 (shipped with Traefik 3.8 in late 2026) is far more complete but builds on `go/types` with embedded standard-library type data and uses about 16 MB of memory per loaded plugin in Traefik, so a WebAssembly build would almost certainly break the 8 MB file limit. An interpreter also cannot show the real scheduler, garbage collector, race detector or escape analysis, which are core topics here. The widgets therefore simulate those behaviours in JavaScript and pair each simulation with recorded output from real programs.

### A8. Interactive widgets for this course

1. Goroutine scheduler (G, M, P) visualiser: Ps as slots with local run queues, Ms as thread lanes and Gs as pills, with presets for CPU-bound loops, many network waits (the netpoller), a blocking system call (the M hands its P to another M), work stealing, preemption and `GOMAXPROCS` of 1, 2 or 4. The learner predicts which goroutine runs next; each step is explained. Simulated with a documented, simplified model, shown beside `schedtrace` lines recorded from real runs.
2. Channel and select simulator: the learner creates goroutines and channels (capacity 0 to N) and steps sends, receives, closes and `select` statements, watching buffer slots and queues of blocked goroutines. It detects deadlock ("all goroutines are asleep") and panics (send on a closed channel) and shows the recorded output of the equivalent real program for every preset. Simulated semantics, checked against recorded runs.
3. Slice append and aliasing visualiser: backing arrays, length and capacity for several slice headers; operations include `append`, re-slicing, full slice expressions, `copy` and `slices.Clone`. The learner predicts printed values before each step. Capacity-growth sequences are recorded from Go 1.27 for several element types; the animation is simulated.
4. Interface value and nil-trap explainer: shows the (type, value) pair inside interface values, comparisons with `nil`, type assertions, and method sets for value and pointer receivers, using the classic `var err error = (*MyErr)(nil)` bug. The learner predicts `true` or `false`; feedback cites the rule. Outputs recorded from real runs.
5. Escape-analysis explainer: snippets next to `go build -gcflags=-m` output recorded from Go 1.27 ("moved to heap", "does not escape", inlining decisions). The learner toggles variants (returning a pointer, converting to an interface, capturing in a closure, a slice of known or unknown size), predicts stack or heap, then sees the compiler's line and allocation counts from recorded benchmarks. Real recorded output.
6. Context-cancellation tree visualiser: the learner builds a tree of contexts (`WithCancel`, `WithTimeout`, `WithoutCancel`, `AfterFunc`) with goroutines attached, then cancels a node or lets a deadline pass, watching propagation, `Cause` values and which goroutines exit or leak because they ignore `Done`. Simulated from the `context` package's documented semantics; every preset matches a test in the labs.
7. Race-condition demonstration: two goroutines increment a shared counter; the learner steps through interleavings of load, add and store and sees lost updates, then the recorded `-race` report of the real program and the recorded results of three fixes (mutex, atomic, channel). Simulated interleavings, real recorded report.
8. Tri-colour garbage-collection visualiser: heap objects as nodes marked white, grey and black step by step, a mutator writing pointers during marking with the write barrier shading objects, then sweeping. Sliders for `GOGC` and `GOMEMLIMIT` show the next-GC target over a recorded allocation trace, with a note on how Green Tea scans by memory span. Simulated marking; pacing numbers from recorded `gctrace` output.
9. HTTP middleware chain builder: the learner orders middleware (request ID, logging, recovery, authentication, CORS, timeout, compression) and sends sample requests (no token, a panicking handler, a slow handler, a CORS preflight), seeing the execution order and response. It warns about bad orders, such as recovery placed inside logging or CORS after authentication. Simulated, matched to the M7 lab's recorded responses.
10. pprof flame-graph explorer: CPU and allocation profiles recorded from the M13 lab before and after the fixes; the learner clicks frames, switches between CPU and allocations, opens a diff view and answers "which function would you fix first?". Real profiles recorded at build time; rendering is in-app.

### A9. Portfolio projects

All four belong to the Dakiya platform, so together they show one coherent cloud-native system written in Go.

#### P1 · dakctl and the message library (M1, M2, M3, M4)

- Problem and features: Dakiya's support team needs a fast cross-platform CLI, and every service needs one shared library for templates, phone numbers, SMS segments and validation. Build `dakctl` (`summary`, `validate`, `render`) on cobra and the library with table-driven tests, fuzz targets and benchmarks, released for Windows, macOS and Linux from a Git tag. Stack: Go 1.27, cobra, golangci-lint, govulncheck, GitHub Actions.
- Acceptance: library coverage of at least 85%; fuzzers run for 60 seconds in CI without failures; a benchstat report for the renderer; three platform binaries from one tag; golangci-lint and govulncheck clean. Stretch: GoReleaser with checksums and SBOMs; a Scoop or Homebrew manifest.
- Publish: README (install, usage, design notes on errors and interfaces), a benchmark table, CI badges.
- Resume bullets: "Built a cross-platform Go CLI and library ([N] packages, [M] tests, [X]% coverage) with fuzz-tested parsers, released for three operating systems from one tag." "Cut template rendering from [A] to [B] ns/op and allocations by [C]%, verified with benchmarks and benchstat."

#### P2 · The Dakiya dispatcher (M5, M6, M8)

- Problem and features: OTPs must reach a provider quickly and only once, even when providers throttle, fail or the dispatcher restarts. Build worker pools per channel, an outbox polled with `SKIP LOCKED`, per-provider rate limits, jittered retries, failover between two SMS providers, graceful draining and metrics. Stack: Go 1.27, pgx v5, sqlc, PostgreSQL, `x/time/rate`, errgroup, testcontainers-go, synctest.
- Acceptance: across 10,000 messages, two instances and random provider failures, no message is sent twice or lost; p99 from enqueue to provider under 2 seconds at the measured sustainable rate (rate and hardware recorded); `-race` and goleak clean; shutdown drains within 10 seconds. Stretch: priority lanes (OTP before promotional); a promotional-message time window.
- Publish: README with a concurrency diagram, a failure-mode table, test evidence and load results.
- Resume bullets: "Built a Go message dispatcher sustaining [N] messages per second at p99 [X] ms with zero duplicate or lost sends across [M] injected failures." "Designed a `SKIP LOCKED` outbox and per-provider rate limiting that kept provider errors below [Y]% during throttling."

#### P3 · Dakiya API and template service (M7, M9, M10)

- Problem and features: client apps need a simple, safe HTTP API; internal callers need fast, typed template rendering; operations needs to see what is happening. Build the REST API (idempotency keys, JSON v2, problem details, timeouts, graceful shutdown), the gRPC template service (buf-enforced compatibility, interceptors, deadlines) and slog, Prometheus and OpenTelemetry across both, in a Compose stack.
- Acceptance: handler and gRPC tests pass; `buf breaking` passes against v1; zero 5xx responses during a rolling restart under load; one trace per request across HTTP, gRPC and the dispatcher; p95 latency recorded at a stated rate. Stretch: a ConnectRPC endpoint for browsers; an OpenAPI document checked in CI.
- Publish: README with API documentation, proto files, a sequence diagram, a dashboard screenshot and load-test results.
- Resume bullets: "Built a Go REST and gRPC platform ([N] endpoints) with idempotency, deadlines and OpenTelemetry tracing, serving [X] requests per second at p95 [Y] ms." "Added buf lint and breaking-change checks to CI, blocking [N] incompatible schema changes."

#### P4 · Capstone: Dakiya on Kubernetes with its operator (M11, M12, M13, M14)

- Problem and features: run the whole platform on a local Kubernetes cluster as a production-like system, with an operator automating channel operations. Build ko images, the `Channel` operator (CRD, reconcile loop, conditions, finalizer, webhooks, RBAC), `dakctl watch`, the observability stack, load and failure scripts, profiling and PGO results, and govulncheck and SBOM reports.
- Acceptance: one command creates the kind cluster and deploys everything; creating, scaling and deleting a `Channel` converges within 60 seconds with no lost messages; killing any one Pod loses no messages; govulncheck reports no reachable vulnerabilities; profiles before and after tuning show the measured gain; the pitch fits in 10 minutes. Stretch: leader election tested with two operator replicas; a conversion webhook for a v2 API; envtest in GitHub Actions.
- Publish: README (overview, architecture diagram, how to run, ADRs, test strategy, performance and failure results, limitations), a 3-minute demo script and dashboards as JSON.
- Resume bullets: "Built a Kubernetes operator in Go with controller-runtime ([N] reconcile paths, envtest-covered) that converges channel changes in under [X] seconds." "Cut dispatcher CPU by [A]% and allocations by [B]% with pprof and PGO, raising throughput from [C] to [D] messages per second."

### A10. Interview preparation

Question bank: at least 165 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports. About a third are "predict the output" snippets with recorded outputs.

| Category | Count |
|---|---|
| Language: types, structs, interfaces, generics | 30 |
| Slices, maps, strings and memory | 20 |
| Errors and API design | 12 |
| Concurrency: goroutines, channels, select, sync, context | 35 |
| Runtime, GC, profiling and performance | 18 |
| Testing and tooling | 12 |
| HTTP, gRPC, data and observability | 18 |
| Containers, Kubernetes and operators | 12 |
| Java-to-Go comparison and behavioural | 8 |

#### Must-include questions

1. How does Go's error handling differ from Java exceptions, and when is `panic` the right tool?
2. Value or pointer receivers: how do you choose, and how does the choice affect which types satisfy an interface?
3. Why can an interface that holds a nil pointer compare unequal to `nil`? Show the bug and the fix.
4. Interfaces are satisfied implicitly. How does that change the way you design packages?
5. How is embedding different from inheritance? What happens when an embedded type's method calls a method the outer type also defines?
6. Explain the slice header. What does a program print after appending to a sub-slice that shares a backing array?
7. How does `append` grow capacity, and why can two slices suddenly stop sharing memory?
8. Why is map iteration order random, and what happens when two goroutines write to the same map?
9. What does `len("नमस्ते")` return, and how do bytes, runes and strings relate?
10. When would you use generics instead of interfaces? What changed with generic methods in Go 1.27?
11. What is the difference between `errors.Is`, `errors.As` and `errors.AsType`, and how do you wrap errors well?
12. When are `defer` arguments evaluated, and what goes wrong with `defer` inside a long loop?
13. What guarantees do unbuffered and buffered channels give?
14. What happens when you send on a closed channel, receive from a closed channel, or use a nil channel?
15. Who should close a channel, and how do you signal completion to many receivers?
16. Write a worker pool with N workers that stops on the first error and cancels the remaining work.
17. How does `select` choose among ready cases, and how do you add a timeout?
18. What is a data race, how does the race detector find one, and what are its limits?
19. Mutex or channel: how do you decide? When is `sync.Map` the right choice?
20. Explain cancellation and deadlines with `context`. Which mistakes do teams make with it?
21. How do goroutines leak, and how do you detect leaks in tests and in production?
22. Explain the G, M and P scheduler model. What happens when a goroutine makes a blocking system call?
23. How does `GOMAXPROCS` behave in a container, and what changed in Go 1.25?
24. How does Go's garbage collector work, and what do `GOGC` and `GOMEMLIMIT` control?
25. What is escape analysis, and how do you find out why a value escapes to the heap?
26. A Go service shows high CPU and growing memory. How do you find the cause?
27. What is profile-guided optimisation, and when is it worth using?
28. How do you make a `net/http` server safe for production (timeouts, limits, graceful shutdown)?
29. What changed in `encoding/json` in Go 1.27, and what would you check before upgrading a service?
30. How do you structure database transactions in Go, and how do you avoid leaking connections?
31. gRPC or REST between internal services: what are the trade-offs, and how do deadlines propagate?
32. How does a Kubernetes controller's reconcile loop work? What does level-triggered mean, and why do you need finalizers?
33. How do you build a minimal, secure container image for a Go service?
34. How do you test time-dependent and concurrent code without sleeps and flaky tests?
35. Coming from Java and Spring, what did you have to unlearn to write idiomatic Go?

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): memory grows steadily after a deploy (a goroutine blocked on a send after an early return); p99 latency spikes under CPU limits (an old toolchain ignoring container limits for `GOMAXPROCS`); Pods `OOMKilled` while the heap looks small (no `GOMEMLIMIT`); "too many open files" (response bodies never closed); a deadlock after adding a mutex inside a callback; duplicate OTPs after a dispatcher restart (no outbox); a JSON field silently empty after an upgrade (case-sensitive matching); a cascade of `DEADLINE_EXCEEDED` errors (no deadline budget); an operator reconciling thousands of times a minute (status writes without a generation predicate); TLS failures in a `scratch` image (no CA certificates).

Design and coding exercises (60 to 90 minutes, with tests): a token-bucket rate limiter; a concurrent web crawler with depth limits and de-duplication; a generic LRU cache safe for concurrent use; a publish-subscribe broker with context cancellation; an in-memory key-value store with TTLs and graceful shutdown. Broader system design lives in the System Design course.

| Mock format | Length | Structure |
|---|---|---|
| Language and concurrency screen | 45 min | Ten "predict the output" snippets (10), a small concurrency task (25), follow-up questions (10) |
| Machine coding | 90 min | Build a rate limiter or worker pool with tests, then extend it when requirements change |
| Back-end deep dive | 60 min | Capstone walkthrough, three decisions drilled (concurrency, data, deployment), one failure story |
| Debugging | 30 min | Two drills using recorded pprof, race or trace output, thinking aloud |
| Behavioural | 30 min | Four STAR stories, including learning Go as a second language |

Rubric, 1 to 4 on each: correctness, idiomatic Go, concurrency safety, testing, production awareness and communication, with written examples of a 2 and a 4. A mean of 3 or more in the machine-coding and deep-dive mocks suggests readiness for SDE-2 Go and platform roles.

Certifications: none matter for Go roles. The Docker and Kubernetes course covers the optional Kubernetes exams, whose operator and API knowledge overlaps with M11 and M12.

### A11. Running scenario, look and extras

Scenario: Dakiya (Hindi for "postman"), a fictional messaging platform from Hyderabad (Financial District) with a second engineering team in Pune (Aundh). It sends OTPs, order and payment updates and promotional messages for Indian apps by SMS, chat, email and push. All providers are local fakes (`fakeprovider`, with configurable latency, error rates and rate limits), never real vendors. Services: `dakiya-api` (REST), `dakiya-templates` (gRPC), `dakiya-dispatch` (worker pools and outbox), `dakctl` (CLI) and `dakiya-operator` (the `Channel` controller). Consistent data: tenants `tn_mandimart` (a grocery app), `tn_safarbus` (bus tickets) and `tn_rupaiyalend` (a lender); message IDs are UUIDv7 values from the standard `uuid` package; template IDs like `tpl_otp_login_v2`; phone numbers from a fixed list of generated test values that fake providers never deliver; and an OTP target of 99% handed to a provider within 2 seconds. Promotional messages follow simplified rules modelled on Indian practice (registered template IDs, a 09:00 to 21:00 IST sending window), labelled as illustrative, not legal guidance. The story escalates: launch week (M7), duplicate OTPs after a restart (M8), a provider throttling storm (M6), a missing trace during an outage (M10), a Diwali OTP spike (M13) and a security review before a bank signs up as a tenant (M14). No real company's internals appear.

Look: accent `#0e7490` (cyan) with a soft tint such as `#ecfeff`, and lighter tuned cyans for the dark theme so that text and buttons pass contrast checks. Motif: a postal round, a route line with stops and a small envelope that moves along it for progress. Diagrams use pills for goroutines, numbered slots for Ps, horizontal lanes for Ms, pipes with buffer cells for channels, a tree for contexts, rounded boxes for services, solid arrows for calls, dashed arrows for asynchronous messages, cylinders for PostgreSQL and a circular arrow for reconcile loops. Do not use the Go logo or gopher artwork; draw neutral, labelled icons.

Cheat sheets: a Java-to-Go phrasebook; the `go` command and `go.mod` directives; formatting, vet and lint; types and zero values; slice and map operations and traps; interfaces and nil; errors; generics syntax; iterators; channel axioms and sync primitives; `context`; `go test` flags (race, fuzz, bench, cover); pprof and trace commands; runtime settings (`GOMAXPROCS`, `GOGC`, `GOMEMLIMIT`, `GODEBUG`); `net/http` server and client settings; JSON v1 and v2 differences; pgx and sqlc; protobuf, buf and gRPC; slog and OpenTelemetry; Dockerfile and ko; client-go, controller-runtime and Kubebuilder markers.

Glossary: at least 120 terms, with Java equivalents where they exist and American spellings as search aliases.

Extra pages: a "What changed from Go 1.22 to 1.27" page listing each change and the lessons that use it (updated if Go 1.28 ships before the build); a "Predict the output" gallery; a standard-library map; an operator reconcile checklist; and a printable production-readiness checklist for Go services.

### A12. Verify at build time

1. The current Go release (1.27.5 on 8 December 2026) and Go 1.28's status: its freeze began on 24 November 2026 and release is expected in February 2027; if it has shipped, check its draft changes (inferred composite-literal types, stricter `string(int)` conversions) and update examples.
2. `encoding/json` in Go 1.27: the v2-backed implementation, the `nojsonv2` opt-out and its planned removal, renamed and removed v2 tag options (`inline` became `embed`), and v1-compatibility options.
3. Go 1.27 language changes (generic methods and their restrictions, struct-literal field selectors) and the `uuid` package's API and import path.
4. Runtime facts: Green Tea as the default collector since 1.26 and removal of its opt-out, the generally available `goroutineleak` profile, container-aware `GOMAXPROCS` from 1.25, the flight recorder API, and unbuffered timer channels.
5. `testing/synctest` (`Test`, `Wait`, and `Sleep` added in 1.27) and `httptest.NewTestServer`.
6. golangci-lint v2's latest release (2.14 or later at the time of writing; it must be built with a Go version at least as new as the module's), govulncheck, and the current `go fix` analyser names.
7. Kubernetes 1.38 (current in December 2026), the matching client-go (v0.38), controller-runtime and Kubebuilder (4.16 at the time of writing; it renamed scaffolded webhook types, for example `ChannelCustomValidator` to `ChannelValidator`), controller-tools, envtest binaries and kind node images.
8. OpenTelemetry Go: SDK version, the Logs API and SDK reaching stable (reported in v1.47.0), the otelslog bridge, the semantic-conventions version, and the status of compile-time instrumentation.
9. pgx (5.12 at the time of writing, minimum Go 1.25), sqlc, goose or Atlas versions, and pgx support for `database/sql`'s new `RowsColumnScanner`.
10. protobuf-go (Opaque API defaults), grpc-go, buf CLI configuration format and ConnectRPC versions.
11. ko's default base image, distroless tags (`static-debian13`), Trivy or Grype and Syft versions, and Docker Desktop's licence terms for personal use.
12. Yaegi v2's language coverage and the size of any WebAssembly build, before reconsidering in-browser Go; the Go Playground's supported versions and share-link behaviour.
13. The Prometheus Go client's version and native-histogram status, and the Go runtime metrics it exports by default.

### A13. Course-specific acceptance checks

- [ ] Every Go example compiles and its tests pass with Go 1.27.x on linux/amd64, with `go vet` and golangci-lint clean; recorded outputs are regenerated by one script that stores the Go version, OS, architecture and date.
- [ ] Every "predict the output" task is checked against output recorded from a real run; nondeterministic examples are labelled "Output varies" and checked by a stated property, never by exact text.
- [ ] Every lab solution passes `go test -race -count=3 ./...` and `govulncheck ./...` with no findings, and every verify script passes on Windows 11 with WSL 2 and on macOS or Linux.
- [ ] The scheduler, channel, slice, escape-analysis, race and GC widgets match recordings under `research/recordings/` (compiler `-m` output, race reports, `schedtrace` and `gctrace` lines), which a script regenerates.
- [ ] The capstone operator passes its envtest suites and an end-to-end kind test in which creating, scaling and deleting a `Channel` converges within 60 seconds and the finalizer drains the queue with no lost messages.
- [ ] Examples use current idioms (ServeMux patterns, `errors.AsType`, range-over-func, `b.Loop`, `WaitGroup.Go`, slog); older idioms such as `ioutil`, `interface{}` where `any` fits, and third-party routers as the default appear only in boxes labelled "Legacy, for reading older code".
- [ ] The interview bank meets the A10 category counts and includes all 35 must-include questions, each with a model answer and two follow-ups.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `go-cloud-native-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `go-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `go-cloud-native-course` with no shared history (`git switch --orphan go-cloud-native-course`), as the other guides in that repository do. Put `go-cloud-native-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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

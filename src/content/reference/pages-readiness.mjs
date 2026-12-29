// Production-readiness checklist (#/reference/readiness), printable. The ten groups are the
// ones the M12 readiness lab (labs/m12-readiness) reviews, in the same order, and the item
// wording follows that lab's readiness files and lessons 3.4, 3.5, 5.3, 8.7, 10.1, 11.4, 11.5,
// 11.7 and 12.1 to 12.5. Shape: { title, intro: md, groups: [{ title, items: [{ text, evidence: md }] }] }.
// The app prints "Evidence:" before each evidence text and shows it as plain text.

export default {
  title: 'Production-readiness checklist',
  intro: `Complete one copy for every service before it takes real traffic, and again after any release that changes how it calls, stores or logs. Tick an item only when its evidence points at something a colleague can check: a file and its lines, a test that passes in \`./mvnw verify\`, a runbook section, a dashboard panel or a recorded run. "We always do that" is not evidence. The [production-readiness lab](#/learn/m12/lab/lab-m12-readiness) completes this checklist for catalogue-service and order-service, where an item can also record why it does not apply, such as client timeouts for a service that makes no outbound calls.`,
  groups: [
    {
      title: 'Timeouts',
      items: [
        {
          text: 'Every outbound HTTP call has a connect timeout and a read timeout, so a dependency that stops answering cannot hold a request thread for ever',
          evidence: `The client settings, for example \`spring.http.serviceclient.paysetu.connect-timeout=1s\` and \`read-timeout=2s\` for an HTTP service group, and a test that stubs the dependency hanging for 10 s and sees the call fail within its budget, as \`TimeoutTest\` does in the readiness lab.`,
        },
        {
          text: 'Timeouts nest: each hop gives up before its caller does, and the budgets add up to less than the user-facing deadline',
          evidence: `A table in the service README with each call's timeout and retries next to the checkout deadline it serves, as worked out in lesson 11.4.`,
        },
        {
          text: 'A request waits at most 2 s for a database connection, and a query has a time limit',
          evidence: `\`spring.datasource.hikari.connection-timeout=2000\` (HikariCP binds milliseconds; its default is 30 s) and a query timeout such as \`spring.jdbc.template.query-timeout=5s\`, plus the pool panel with \`hikaricp_connections_pending\` and \`hikaricp_connections_timeout_total\` from lesson 12.5.`,
        },
        {
          text: 'A Kafka send that the broker does not acknowledge in time fails the request instead of reporting success',
          evidence: `The producer call that waits for the acknowledgement with a bounded time, and a test in which an unacknowledged send answers \`503\`, not \`201\`, as in the HTTP-client and Kafka lab.`,
        },
      ],
    },
    {
      title: 'Retries',
      items: [
        {
          text: 'Only calls that are safe to repeat are retried: reads, and writes that carry an idempotency key; a 4xx is never retried',
          evidence: `The retry declaration next to the call (\`@Retryable\` with \`includes\`, or a Resilience4j retry instance with its retryable exceptions), and a test that sees a \`401\` or a decline reach the dependency exactly once, as \`RetryTest\` does.`,
        },
        {
          text: 'Retries are bounded and spread out: a small maximum, exponential back-off and jitter',
          evidence: `The configured values (\`maxRetries\`, \`delay\`, \`multiplier\` and \`jitter\` on Framework 7's \`@Retryable\`, or \`max-attempts\`, \`wait-duration\` and \`randomized-wait-factor\` in Resilience4j), and the timestamps of the attempts from a test or a trace.`,
        },
        {
          text: 'One layer retries each dependency; the layers above it do not add retries of their own',
          evidence: `A list in the README of every retry on the call path (app, gateway, service, client library), with one retrying layer per dependency and the worst-case number of attempts it implies.`,
        },
        {
          text: 'A circuit breaker stops calls to a dependency that keeps failing or answering slowly, and an open breaker never fails the liveness probe',
          evidence: `The circuit-breaker configuration for the dependency, a test or chaos run that shows the states \`OPEN\`, \`HALF_OPEN\` and \`CLOSED\`, and a liveness group that holds \`livenessState\` only.`,
        },
      ],
    },
    {
      title: 'Idempotency',
      items: [
        {
          text: 'A client that retries a POST with the same `Idempotency-Key` gets the same answer, and the same key with a different body is refused',
          evidence: `A test that sends the request twice and finds one row and the same response, sends the key with another body and gets \`422\`, and sends no key and gets \`400\`, as \`IdempotencyTest\` does.`,
        },
        {
          text: 'The database enforces it: a unique constraint on the key, so a retry that the cache has forgotten still cannot create a second row',
          evidence: `The migration that adds the unique index, built \`CONCURRENTLY\` on a table in use, and the test above running against PostgreSQL rather than a mock.`,
        },
        {
          text: 'Keys travel downstream: every call that charges money or sends a message passes a key on, so the provider performs the operation once',
          evidence: `The client code that sets the header (for PaySetu, the order ID as \`Idempotency-Key\`) and a WireMock journal or test that shows two attempts with one key and one collect created.`,
        },
        {
          text: 'Event consumers are idempotent: a redelivered event changes nothing the second time',
          evidence: `The inbox table or natural key that deduplicates, and a test that delivers one event three times and finds one effect, such as one SMS or one reservation.`,
        },
      ],
    },
    {
      title: 'Probes',
      items: [
        {
          text: 'Liveness checks the process only; readiness includes what the service cannot answer without, such as PostgreSQL',
          evidence: `The two health groups in the configuration (\`management.endpoint.health.group.*\`): liveness includes \`livenessState\`, readiness includes \`readinessState,db\`. A test or run shows readiness answering \`503\` while the database is unreachable and liveness staying \`200\` (\`ProbesTest\`, or the TCP-relay check of lab 3).`,
        },
        {
          text: 'Readiness turns UP only when the service can serve: migrations applied and start-up data loaded',
          evidence: `The start-up code that finishes its loading before Boot publishes readiness, and the first seconds of probe answers from a real start.`,
        },
        {
          text: 'Graceful shutdown lets in-flight requests finish after `SIGTERM`, within a phase timeout sized to the slowest legitimate request',
          evidence: `\`spring.lifecycle.timeout-per-shutdown-phase\` with the platform's grace period above it, and a log of a stop that shows \`Commencing graceful shutdown\` followed by \`Graceful shutdown complete\`.`,
        },
        {
          text: 'Probe timings fit the platform: health checks answer well inside the probe timeout, and a slow start has a startup probe instead of a long liveness delay',
          evidence: `The probe definitions in the Kubernetes manifest or the Compose health check, and the measured time of \`/actuator/health/readiness\` under load (Kubernetes waits 1 s by default).`,
        },
      ],
    },
    {
      title: 'Logs',
      items: [
        {
          text: 'Logs are structured JSON on standard output, one event per line',
          evidence: `\`logging.structured.format.console=ecs\` (or \`logstash\` or \`gelf\`) and a line from a real run that your log tool parses into fields.`,
        },
        {
          text: 'Every line written for a request carries its trace ID and correlation ID, so one request can be followed across services',
          evidence: `A captured log of one request through two services with the same \`traceId\`, and the check from lab 3 that every line has a \`correlationId\`.`,
        },
        {
          text: 'No secrets or personal data in logs: order references and amounts, never tokens, OTPs, UPI IDs, Aadhaar numbers, signatures or keys',
          evidence: `A test that runs a checkout and searches the captured log for the token, the UPI ID and the key, as \`LogPrivacyTest\` does, and no request-logging filter that writes headers.`,
        },
        {
          text: 'Log volume is planned: one INFO line per business event, and DEBUG only for one logger, for a limited time, through the secured `loggers` endpoint',
          evidence: `The level configuration, and the Actuator security rule that limits \`loggers\` to operators.`,
        },
      ],
    },
    {
      title: 'Metrics',
      items: [
        {
          text: 'RED metrics for every endpoint come from histogram buckets, so percentiles can be summed across pods',
          evidence: `\`management.metrics.distribution.percentiles-histogram.http.server.requests=true\`, the \`http_server_requests_seconds_bucket\` series in \`/actuator/prometheus\`, and dashboard panels that apply \`histogram_quantile\` to summed buckets.`,
        },
        {
          text: 'Each business operation has a timer that also times failures, with an `outcome` tag',
          evidence: `The timer in the code (such as \`rasoi.checkout\`) and its buckets for every outcome in a scrape after a test, as checked in the observability lab.`,
        },
        {
          text: 'Every tag is bounded: no order IDs, customer IDs or search text as tag values',
          evidence: `The tag list of each custom meter, and a test that sends 30 different searches and finds a fixed number of series (\`SearchMetricsTest\`).`,
        },
        {
          text: 'Alerts fire on what customers feel, error ratio and latency, and each alert names its runbook',
          evidence: `The alert rules file (in the labs, \`labs/infra/obs/rules/rasoi-red.yml\`) with a \`runbook\` annotation on every alert.`,
        },
      ],
    },
    {
      title: 'Traces',
      items: [
        {
          text: 'Every outgoing call and every message carries `traceparent`, so one order is one trace across services, Kafka and the outbox',
          evidence: `A test that checks the header reaches the downstream service (\`TracePropagationTest\`), and a trace from a real run with spans from every service on the path.`,
        },
        {
          text: 'Spans go to an OpenTelemetry Collector, and the sampling rate is set per environment',
          evidence: `\`management.opentelemetry.otlp.endpoint\` pointing at the Collector and \`management.tracing.sampling.probability\` read from an environment variable, for example 0.1 in production and 1.0 in a load test.`,
        },
        {
          text: 'Span attributes hold no personal data: no phone numbers, UPI IDs, OTPs or tokens',
          evidence: `A review of every custom span attribute and observation key value, recorded in the pull request, and a Collector processor that removes any attribute on a deny list.`,
        },
        {
          text: 'The trace ID is in every log line and in problem-details error responses, so support can quote it',
          evidence: `A log line and a \`5xx\` problem detail from the same failed request, both showing the same trace ID.`,
        },
      ],
    },
    {
      title: 'Runbooks',
      items: [
        {
          text: 'Every alert has a runbook section: what it means for customers, what to look at first, the exact commands, how to mitigate, whom to call',
          evidence: `The runbook file with one heading per alert (for example \`## CheckoutP99Slow\`, anchor \`#checkoutp99slow\`), linked from the alert's \`runbook\` annotation.`,
        },
        {
          text: 'The first steps capture evidence before anyone restarts a pod: a JFR dump and three thread dumps ten seconds apart',
          evidence: `The commands in the runbook (\`jcmd <pid> JFR.dump\`, \`jcmd <pid> Thread.print\`) and a rehearsal on a local service that produced the files.`,
        },
        {
          text: 'Security runbooks exist before they are needed: a leaked secret (revoke and rotate first) and a critical CVE in a dependency',
          evidence: `The rotation procedure with its last record, and the CVE procedure that ends with the SBOM scan confirming the fixed version ships in the image.`,
        },
        {
          text: 'A rollback is written down and has been rehearsed: the previous image by digest, and what to do about migrations already applied',
          evidence: `The rollback steps in the runbook and the date and result of the last rehearsal.`,
        },
      ],
    },
    {
      title: 'Secrets',
      items: [
        {
          text: 'No secret in the repository or the image: keys and passwords come from the environment, a mounted file or a vault',
          evidence: `The configuration line that reads the key from the environment (\`paysetu.signing-key=\${PAYSETU_SIGNING_KEY}\`, with no default), and a secret-scanning run over the repository and its history that finds nothing.`,
        },
        {
          text: 'The service refuses to start without its secrets instead of falling back to a default',
          evidence: `\`@Validated\` configuration properties with \`@NotBlank\` on the key, and a test that starts the context without it and expects the failure, as \`SecretsTest\` does.`,
        },
        {
          text: 'A secret that was ever committed is rotated, because Git history keeps it',
          evidence: `The rotation record: when the new key was deployed and when signatures made with the old key stopped being accepted.`,
        },
        {
          text: 'Secrets do not leak through diagnostics: the Actuator masks values, and heap dumps and JFR recordings are handled as sensitive',
          evidence: `The exposure list without \`env\` and \`heapdump\` for customers, a test that \`/actuator/env\` is refused to them, and secrets passed as mounted files rather than environment variables, which JFR records.`,
        },
      ],
    },
    {
      title: 'Safe migrations',
      items: [
        {
          text: 'Every migration can run while the previous release serves traffic: add first (expand), remove only after the old release is gone (contract)',
          evidence: `The migration files and a lint test that rejects renamed or dropped columns and \`NOT NULL\` columns without a default (\`MigrationLintTest\`).`,
        },
        {
          text: 'Migrations take short locks: `SET lock_timeout` before an `ALTER TABLE`, and indexes built `CONCURRENTLY`, each alone in its file',
          evidence: `The scripts and the lint test, and \`spring.flyway.postgresql.transactional-lock=false\` so that \`CREATE INDEX CONCURRENTLY\` does not wait for Flyway's own transaction.`,
        },
        {
          text: 'Applied migrations are never edited, and every script is applied to real PostgreSQL in the build',
          evidence: `A Testcontainers or CI run that applies every script to PostgreSQL 19 and passes Flyway's checksum validation.`,
        },
        {
          text: 'Large backfills run in batches outside the deploy, and a restore has been tested before any destructive step',
          evidence: `The backfill job with its batch size and pause, and the date of the last restore or point-in-time recovery test.`,
        },
      ],
    },
  ],
};

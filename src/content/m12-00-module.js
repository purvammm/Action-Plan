/* Module 12 registration. Lessons in m12-l1.js … m12-l4.js (12.3 and 12.4 are 30-minute lessons that share
   one session); lab in m12-y-lab.js; quiz, summary, inline cheat sheet, references and the weekly review of
   Modules 10–12 in m12-z-wrap.js. */
COURSE.addModule({
  id: 'm12',
  num: 12,
  phase: 5,
  title: 'Observability and operations',
  sessions: 5,
  intro: `KiranaLoop now runs on real services: the order API \`kl-orders-api\`, the Java function \`kl-place-order\`, the saga \`kl-order-saga\`, the table \`kl-orders\` and the bus \`kl-orders-bus\`, all rebuilt as code in Module 11. One evening a store owner in Bengaluru phones to say that orders "hang" before they are confirmed. Is it every store or one city? The API, the database or the payment step? Since when? Without telemetry you can only guess. This module makes the system answer those questions itself, quickly enough to matter during an incident.

You learn the three signals and how to keep their cost in check. **Metrics** in CloudWatch: namespaces and dimensions, why p99 tells you what the average hides, metric math, alarms that fire on sustained problems and not on noise, composite and anomaly-detection alarms, and business metrics such as \`OrdersPlaced\` written from Java in Embedded Metric Format. **Logs**: log groups, retention and its cost, structured JSON from Java, Logs Insights queries, metric filters, subscription filters and log classes. **Traces** with OpenTelemetry: the AWS Distro for OpenTelemetry, X-Ray as the trace store, Application Signals and SLOs, and why new work no longer uses the X-Ray SDKs. Then safe operations: Systems Manager runbooks, Synthetics canaries, AWS Health and Trusted Advisor, and the observability bills that surprise teams. The lab instruments the order API end to end and proves an injected 3-second payment delay is caught by an alarm and found in a trace.`,
  objectives: [
    'Design CloudWatch metrics with namespaces and low-cardinality dimensions, choose statistics and percentiles, and combine metrics with metric math and Metrics Insights queries.',
    'Build alarms that notify on sustained customer impact (period, evaluation periods, datapoints to alarm, missing data, composite and anomaly-detection alarms, SNS and Lambda actions), and publish business metrics from Java with Embedded Metric Format.',
    'Set log retention and log classes on purpose, write structured JSON logs from Java, and answer incident questions with Logs Insights, metric filters and subscription filters.',
    'Instrument a Java service with OpenTelemetry through ADOT, read a trace in X-Ray, define an SLO in Application Signals, and explain why the X-Ray SDKs and daemon are not used for new work.',
    'Automate safe responses with Systems Manager Automation runbooks, watch endpoints with Synthetics canaries, use AWS Health and the Trusted Advisor checks of a Basic Support account, and estimate and cut the cost of metrics, logs and traces.'
  ],
  lessons: []
});

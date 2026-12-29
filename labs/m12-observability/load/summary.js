// Shared by search.js and checkout.js: one summary line on the console, and results/<label>.txt
// with the same numbers as key=value lines, which verify.sh and the report use.
const fmt = (v) => (v === undefined ? 'n/a' : v.toFixed(1));

export function summarise(data, label, rate, duration) {
  const values = (name) => (data.metrics[name] ? data.metrics[name].values : {});
  const latency = values('http_req_duration{scenario:measure}');
  const requests = values('http_reqs{scenario:measure}').count || 0;
  const failed = 100 * (values('http_req_failed{scenario:measure}').rate || 0);
  const neverSent = values('dropped_iterations{scenario:measure}').count || 0;
  const line = `${label}: ${requests} requests at ${rate}/s for ${duration}, median ${fmt(latency.med)} ms, ` +
    `p95 ${fmt(latency['p(95)'])} ms, p99 ${fmt(latency['p(99)'])} ms, failed ${failed.toFixed(1)}%, never sent ${neverSent}\n`;
  const file = [`label=${label}`, `rate=${rate}`, `duration=${duration}`, `requests=${requests}`,
    `median_ms=${fmt(latency.med)}`, `p95_ms=${fmt(latency['p(95)'])}`, `p99_ms=${fmt(latency['p(99)'])}`,
    `failed_pct=${failed.toFixed(1)}`, `never_sent=${neverSent}`].join('\n') + '\n';
  return { stdout: line, [`results/${label}.txt`]: file };
}

// An open model (lesson 12.5): a fixed arrival rate, whatever the service does. A warm-up phase
// lets the JIT compile the hot path; only the "measure" scenario counts.
export function openModel(rate, warmup, duration) {
  return {
    scenarios: {
      // Enough VUs up front: starting VUs in the middle of a run makes k6 drop iterations.
      warmup: { executor: 'constant-arrival-rate', rate, timeUnit: '1s', duration: warmup,
                preAllocatedVUs: 50, maxVUs: 300, gracefulStop: '0s' },
      measure: { executor: 'constant-arrival-rate', rate, timeUnit: '1s', duration, startTime: warmup,
                 preAllocatedVUs: 50, maxVUs: 300, gracefulStop: '5s' },
    },
    summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
    // Thresholds that always pass make k6 report the "measure" sub-metrics in the summary.
    thresholds: {
      'http_req_duration{scenario:measure}': ['max>=0'],
      'http_req_failed{scenario:measure}': ['rate>=0'],
      'http_reqs{scenario:measure}': ['count>=0'],
      'dropped_iterations{scenario:measure}': ['count>=0'],
    },
  };
}

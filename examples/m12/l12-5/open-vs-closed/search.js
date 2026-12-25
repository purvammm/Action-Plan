import http from 'k6/http';
import { Counter } from 'k6/metrics';

const slow = new Counter('slower_than_1s');

const scenarios = {
  // closed: 5 virtual users, each sends the next request only after the previous answer
  closed: { executor: 'constant-vus', vus: 5, duration: '20s' },
  // open: 200 new requests every second, whatever happened to the earlier ones
  open: { executor: 'constant-arrival-rate', rate: 200, timeUnit: '1s', duration: '20s',
          preAllocatedVUs: 500, maxVUs: 1000 },
};

export const options = {
  scenarios: { search: scenarios[__ENV.MODEL] },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const res = http.get(`http://localhost:${__ENV.PORT}/products/search?q=milk`);
  if (res.timings.duration > 1000) slow.add(1);
}

export function handleSummary(data) {
  const d = data.metrics.http_req_duration.values;
  const n = data.metrics.http_reqs.values.count;
  const slowCount = data.metrics.slower_than_1s ? data.metrics.slower_than_1s.values.count : 0;
  const dropped = data.metrics.dropped_iterations ? data.metrics.dropped_iterations.values.count : 0;
  const ms = (v) => `${Math.round(v)} ms`;
  return { stdout: `${__ENV.LABEL}: ${n} requests, median ${ms(d.med)}, p95 ${ms(d['p(95)'])}, ` +
    `p99 ${ms(d['p(99)'])}, max ${ms(d.max)}, slower than 1 s: ${slowCount}, never sent: ${dropped}\n` };
}

import http from 'k6/http';

// Open model (lesson 12.5) with random, Poisson-like arrivals: four slots per request, each used with
// probability 1/4, so customers arrive in clumps the way real ones do.
export const options = {
  scenarios: {
    checkout: { executor: 'constant-arrival-rate', rate: 4 * Number(__ENV.RATE), timeUnit: '1s',
                duration: __ENV.DURATION || '20s', preAllocatedVUs: 200, maxVUs: 1000 },
  },
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)'],
};

const customers = ['ananya', 'rohan', 'meera'];

export default function () {
  if (Math.random() >= 0.25) return;
  http.post(`http://localhost:${__ENV.PORT}/checkout?customer=${customers[__ITER % 3]}&amountPaise=6000`);
}

export function handleSummary(data) {
  const d = data.metrics.http_req_duration.values;
  const ms = (v) => `${Math.round(v)} ms`;
  return { stdout: `  k6: ${data.metrics.http_reqs.values.count} requests, ${data.metrics.http_req_failed.values.passes} failed; ` +
    `p50 ${ms(d['p(50)'])}, p95 ${ms(d['p(95)'])}, p99 ${ms(d['p(99)'])}\n` };
}

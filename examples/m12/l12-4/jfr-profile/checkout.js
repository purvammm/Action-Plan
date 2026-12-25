import http from 'k6/http';
import { check } from 'k6';

// A 40-line IPL-night basket from Ananya in Baner.
const lines = Array.from({ length: 40 }, (_, i) =>
  ({ sku: `RR-SKU-${String(i + 1).padStart(4, '0')}`, quantity: 1 + (i % 3), paise: 3000 }));
const body = JSON.stringify({ customer: 'ananya', pincode: '411045', coupon: 'IPLFINAL50', lines });

const closed = { executor: 'constant-vus', vus: 16, duration: __ENV.DURATION || '10s' };   // saturate the CPU
const open = { executor: 'constant-arrival-rate', rate: Number(__ENV.RATE || 4000), timeUnit: '1s',
               duration: __ENV.DURATION || '10s', preAllocatedVUs: 50, maxVUs: 400 };   // the same work for both runs

export const options = {
  scenarios: { checkout: __ENV.MODEL === 'closed' ? closed : open },
  summaryTrendStats: ['med', 'p(95)', 'p(99)'],
};

export default function () {
  const res = http.post(`http://localhost:${__ENV.PORT}/checkout/quote`, body,
    { headers: { 'Content-Type': 'application/json' } });
  check(res, { 'status is 200': (r) => r.status === 200 });
}

export function handleSummary(data) {
  const d = data.metrics.http_req_duration.values;
  const r = data.metrics.http_reqs.values;
  const line = `${__ENV.LABEL}: ${r.count} requests (${r.rate.toFixed(0)}/s), ` +
    `median ${d.med.toFixed(1)} ms, p95 ${d['p(95)'].toFixed(1)} ms, p99 ${d['p(99)'].toFixed(1)} ms, ` +
    `failed ${(data.metrics.http_req_failed.values.rate * 100).toFixed(1)}%\n`;
  return __ENV.COUNT_FILE ? { stdout: line, [__ENV.COUNT_FILE]: String(r.count) } : { stdout: line };
}

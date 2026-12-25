import http from 'k6/http';
import { Trend } from 'k6/metrics';

// One duration metric per outcome, so fast rejections and 2-second timeouts are not averaged together.
const outcomes = { ok: new Trend('ok', true), 'pool-timeout': new Trend('pool_timeout', true),
                   shed: new Trend('shed', true), other: new Trend('other', true) };
const customers = ['ananya', 'rohan', 'meera'];

export const options = {
  scenarios: {
    history: { executor: 'constant-arrival-rate', rate: Number(__ENV.RATE), timeUnit: '1s',
               duration: __ENV.DURATION || '10s', preAllocatedVUs: 1000, maxVUs: 4000 },
  },
  summaryTrendStats: ['count', 'p(95)'],
};

export default function () {
  const res = http.get(`http://localhost:${__ENV.PORT}/customers/${customers[__ITER % 3]}/orders`);
  const kind = res.status === 200 ? 'ok' : (outcomes[res.body] ? res.body : 'other');
  outcomes[kind].add(res.timings.duration);
}

export function handleSummary(data) {
  const part = (name, label) => {
    const m = data.metrics[name];
    return m ? `${label} ${m.values.count} (p95 ${Math.round(m.values['p(95)'])} ms)` : `${label} 0`;
  };
  const dropped = data.metrics.dropped_iterations ? data.metrics.dropped_iterations.values.count : 0;
  return { stdout: `  k6: ${data.metrics.http_reqs.values.count} requests at ${__ENV.RATE}/s; ` +
    [part('ok', '200 OK'), part('pool_timeout', 'pool timeouts'), part('shed', 'shed'), part('other', 'other')].join('; ') +
    `; never sent ${dropped}\n` };
}

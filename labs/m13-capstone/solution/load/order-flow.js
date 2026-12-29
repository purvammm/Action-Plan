// The order flow under an open load model: RATE customers arrive every second, whether or not the
// earlier ones have been served (lesson 12.5). Each reads a product, then places an order.
//
//   k6 run -e RATE=50 -e DURATION=60s load/order-flow.js
//   docker run --rm --network rasoi-rush_default -v "$PWD/load:/scripts:ro" grafana/k6:2.4.0 run -e RATE=50 \
//       -e BASE_URL=http://gateway:8080 /scripts/order-flow.js
//
// To find your sustainable rate, run it at 25, 50, 100, 200 ... orders a second and keep the highest
// rate at which place-order p95 stays under 300 ms with no failed checks and no dropped iterations.
import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const RATE = Number(__ENV.RATE || 50);
const DURATION = __ENV.DURATION || '60s';
const WARMUP = __ENV.WARMUP || '30s';           // the JIT compiles the hot paths; not measured
const STORES = ['PNQ-BANER', 'PNQ-KOTHRUD', 'BLR-HSR', 'HYD-GACHI'];
const SKUS = ['RR-SKU-0042', 'RR-SKU-0107', 'RR-SKU-0230', 'RR-SKU-0311', 'RR-SKU-0518', 'RR-SKU-0866'];

const openModel = (startTime, duration) => ({
  executor: 'constant-arrival-rate',              // open model: arrivals do not wait for responses
  rate: RATE,
  timeUnit: '1s',
  startTime,
  duration,
  preAllocatedVUs: Math.max(20, RATE),
  maxVUs: RATE * 10,
});

export const options = {
  scenarios: {
    warmup: openModel('0s', WARMUP),
    order_flow: openModel(WARMUP, DURATION),
  },
  // Only the measured scenario counts; the warm-up is there so the JIT has compiled the hot paths.
  thresholds: {
    'http_req_duration{scenario:order_flow,name:place-order}': ['p(95)<300'],
    'http_req_duration{scenario:order_flow,name:product}': ['p(95)<300'],
    'checks{scenario:order_flow}': ['rate>0.99'],
    'iterations{scenario:order_flow}': ['count>0'],
    'dropped_iterations{scenario:order_flow}': ['count>=0'],   // reported, not judged: see the summary line
  },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const n = exec.scenario.iterationInTest;
  const customer = `load-${n % 5000}`;                // 5,000 customers: far below 10 orders a minute each
  const store = STORES[n % STORES.length];
  const sku = SKUS[Math.floor(n / STORES.length) % SKUS.length];

  const product = http.get(`${BASE}/api/catalogue/products/${sku}`, { tags: { name: 'product' } });
  check(product, { 'product read': (r) => r.status === 200 });

  const order = http.post(`${BASE}/api/orders`,
    JSON.stringify({ customerId: customer, storeCode: store, sku, quantity: 1 + (n % 2), vpa: `${customer}@upi` }),
    {
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(), 'X-Customer-Id': customer },
      tags: { name: 'place-order' },
    });
  check(order, { 'order confirmed': (r) => r.status === 201 && r.json('status') === 'CONFIRMED' });
}

// One line for people, one JSON line (K6_SUMMARY) for system-tests/LoadTest.
export function handleSummary(data) {
  const values = (name) => (data.metrics[name] ? data.metrics[name].values : {});
  const order = values('http_req_duration{scenario:order_flow,name:place-order}');
  const product = values('http_req_duration{scenario:order_flow,name:product}');
  const thresholdsOk = Object.values(data.metrics).every((m) => Object.values(m.thresholds || {}).every((t) => t.ok));
  const summary = {
    rate: RATE, duration: DURATION, warmup: WARMUP, orders: values('iterations{scenario:order_flow}').count || 0,
    dropped: values('dropped_iterations{scenario:order_flow}').count || 0, checksRate: values('checks{scenario:order_flow}').rate || 0,
    orderMed: order.med, orderP95: order['p(95)'], orderP99: order['p(99)'], orderMax: order.max,
    productP95: product['p(95)'], thresholdsOk,
  };
  const ms = (v) => `${Math.round(v || 0)} ms`;
  return {
    stdout: `order flow at ${RATE}/s for ${DURATION} after a ${WARMUP} warm-up: ${summary.orders} orders, place-order median ${ms(order.med)}, `
      + `p95 ${ms(order['p(95)'])}, p99 ${ms(order['p(99)'])}, max ${ms(order.max)}; product read p95 ${ms(product['p(95)'])}; `
      + `checks ${(100 * summary.checksRate).toFixed(2)} %, dropped ${summary.dropped}, thresholds ${thresholdsOk ? 'passed' : 'FAILED'}\n`
      + `K6_SUMMARY ${JSON.stringify(summary)}\n`,
  };
}

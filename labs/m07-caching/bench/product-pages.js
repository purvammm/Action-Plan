// Product pages under a fixed arrival rate (lab 7, step 6). Run it once against the service with
// the page cache off and once with it on, at the same rate, and compare the two lines it prints:
//
//   k6 run -e BASE_URL=http://localhost:8081 -e LABEL=before bench/product-pages.js
//
// Settings with -e: BASE_URL, RATE (requests a second, default 40), WARMUP and DURATION (seconds,
// default 20 and 40), LABEL, and OUT, the directory for LABEL.txt (default the current one). Start
// the service with the benchmark profile, so that an uncached page costs what a month of orders costs.
//
// Before any load, setup() empties the page cache through /actuator/caches and reads the service's
// page counters; teardown() reads them again once every request has finished. The hit ratio
// therefore counts every page read of the run, starting from a cold cache. Latency counts only the
// measured phase: the warm-up sends the same load while the JIT compiles the hot code.
import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { Gauge } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8081';
const RATE = Number(__ENV.RATE || 40);
const WARMUP = Number(__ENV.WARMUP || 20);
const DURATION = Number(__ENV.DURATION || 40);
const LABEL = __ENV.LABEL || 'run';
const OUT = __ENV.OUT || '.';

// Toned milk is on the home screen for the Diwali sale; the rest is the launch-week catalogue.
const HOT = 'RR-SKU-0042';
const SKUS = [
  'RR-SKU-0042', 'RR-SKU-0043', 'RR-SKU-0044', 'RR-SKU-0107', 'RR-SKU-0108', 'RR-SKU-0150', 'RR-SKU-0151',
  'RR-SKU-0230', 'RR-SKU-0231', 'RR-SKU-0232', 'RR-SKU-0233', 'RR-SKU-0311', 'RR-SKU-0312', 'RR-SKU-0313',
  'RR-SKU-0518', 'RR-SKU-0519', 'RR-SKU-0520', 'RR-SKU-0521', 'RR-SKU-0522', 'RR-SKU-0523', 'RR-SKU-0524',
  'RR-SKU-0525', 'RR-SKU-0526', 'RR-SKU-0527', 'RR-SKU-0528', 'RR-SKU-0601', 'RR-SKU-0725', 'RR-SKU-0726',
  'RR-SKU-0727', 'RR-SKU-0866', 'RR-SKU-0867', 'RR-SKU-0901', 'RR-SKU-0902', 'RR-SKU-0903', 'RR-SKU-0904',
  'RR-SKU-0905', 'RR-SKU-0951', 'RR-SKU-0952', 'RR-SKU-0953',
];

// The service's own counters (ProductPages), read before the first request and after the last.
const readsAtStart = new Gauge('page_reads_at_start');
const loadsAtStart = new Gauge('page_loads_at_start');
const readsAtEnd = new Gauge('page_reads_at_end');
const loadsAtEnd = new Gauge('page_loads_at_end');

// An open model: RATE new requests every second, however slowly the service answers. Enough VUs
// up front, because starting VUs in the middle of a run makes k6 skip requests.
const pages = { executor: 'constant-arrival-rate', rate: RATE, timeUnit: '1s', preAllocatedVUs: 20, maxVUs: 200 };

export const options = {
  scenarios: {
    warmup: { ...pages, duration: `${WARMUP}s`, gracefulStop: '0s' },
    measure: { ...pages, duration: `${DURATION}s`, startTime: `${WARMUP}s` },
  },
  discardResponseBodies: true,
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  // Thresholds that always pass make k6 keep the measured phase's own numbers for the summary.
  thresholds: {
    'http_req_duration{scenario:measure}': ['max>=0'],
    'http_req_failed{scenario:measure}': ['rate>=0'],
    'http_reqs{scenario:measure}': ['count>=0'],
    'dropped_iterations{scenario:measure}': ['count>=0'],
  },
};

export default function () {
  // The same sequence on every run: three requests in five for toned milk, the other two walk
  // through the whole catalogue.
  const i = exec.scenario.iterationInTest;
  const sku = i % 5 < 3 ? HOT : SKUS[(2 * Math.floor(i / 5) + (i % 5) - 3) % SKUS.length];
  const res = http.get(`${BASE_URL}/products/${sku}`, { tags: { name: 'GET /products/{sku}' } });
  check(res, { 'status 200': (r) => r.status === 200 });
}

function counter(name) {
  const res = http.get(`${BASE_URL}/actuator/metrics/${name}`, { responseType: 'text', tags: { name: 'counters' } });
  return res.status === 200 ? res.json('measurements.0.value') : NaN;
}

function counters(reads, loads) {
  reads.add(counter('catalogue.product.page.reads'));
  loads.add(counter('catalogue.product.page.loads'));
}

// Every page starts cold, so the hit ratio includes the first read of each product.
export function setup() {
  http.del(`${BASE_URL}/actuator/caches/product-pages`, null, { tags: { name: 'clear cache' } });
  counters(readsAtStart, loadsAtStart);
}

export function teardown() {
  counters(readsAtEnd, loadsAtEnd);
}

// One line on the console, and LABEL.txt with the same numbers as key=value lines for verify.sh.
export function handleSummary(data) {
  const values = (name) => (data.metrics[name] ? data.metrics[name].values : {});
  const gauge = (name) => values(name).value;
  const latency = values('http_req_duration{scenario:measure}');
  const requests = values('http_reqs{scenario:measure}').count || 0;
  const failed = 100 * (values('http_req_failed{scenario:measure}').rate || 0);
  const neverSent = values('dropped_iterations{scenario:measure}').count || 0;
  const reads = gauge('page_reads_at_end') - gauge('page_reads_at_start');
  const loads = gauge('page_loads_at_end') - gauge('page_loads_at_start');
  const hitRatio = reads > 0 ? (100 * (reads - loads)) / reads : NaN;
  const ms = (v) => (v === undefined ? 'n/a' : v.toFixed(1));
  const pct = (v) => (Number.isNaN(v) ? 'n/a' : v.toFixed(1));
  const line = `${LABEL}: ${requests} requests at ${RATE}/s for ${DURATION} s, median ${ms(latency.med)} ms, ` +
    `p95 ${ms(latency['p(95)'])} ms, p99 ${ms(latency['p(99)'])} ms, max ${ms(latency.max)} ms, ` +
    `failed ${failed.toFixed(1)}%, never sent ${neverSent}; hit ratio ${pct(hitRatio)}% over the whole run ` +
    `(${loads} loads from PostgreSQL for ${reads} page reads)\n`;
  const file = [`label=${LABEL}`, `rate=${RATE}`, `duration_s=${DURATION}`, `requests=${requests}`,
    `median_ms=${ms(latency.med)}`, `p95_ms=${ms(latency['p(95)'])}`, `p99_ms=${ms(latency['p(99)'])}`,
    `max_ms=${ms(latency.max)}`, `failed_pct=${failed.toFixed(1)}`, `never_sent=${neverSent}`,
    `page_reads=${reads}`, `page_loads=${loads}`, `hit_ratio_pct=${pct(hitRatio)}`].join('\n') + '\n';
  return { stdout: line, [`${OUT}/${LABEL}.txt`]: file };
}

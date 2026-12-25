// Optional: lab step 3's comparison with k6 (grafana/k6 2.4.0) instead of the Java recorder. With the lab's
// containers running (it puts app3 in slow mode for the run, and back afterwards):
//
//   k6 run k6/lb.js                                  (from starter/)
//   docker run --rm -i --network m03-balance-and-cache_default -e LB=http://haproxy:8080 -e APP3=http://app3:8080 \
//     grafana/k6:2.4.0 run - <k6/lb.js            (from starter/, without installing k6: it joins the lab's network)
//
// LB and APP3 change the addresses. k6 reports, it does not record: results.csv comes only from the recorder.
import http from 'k6/http';

const LB = __ENV.LB || 'http://127.0.0.1:8080';
const APP3 = __ENV.APP3 || 'http://127.0.0.1:8093';
const steady = { executor: 'constant-arrival-rate', rate: 200, timeUnit: '1s', duration: '10s', preAllocatedVUs: 50, maxVUs: 400 };

export const options = {
  scenarios: {
    roundrobin: { ...steady, exec: 'roundRobin' },
    leastconn: { ...steady, exec: 'leastConn', startTime: '12s' },
  },
  // Thresholds that always pass, listed so that the summary shows each scenario's own numbers.
  thresholds: {
    'http_req_duration{scenario:roundrobin}': ['p(95)>=0'],
    'http_req_duration{scenario:leastconn}': ['p(95)>=0'],
    'http_req_failed{scenario:roundrobin}': ['rate>=0'],
    'http_req_failed{scenario:leastconn}': ['rate>=0'],
  },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  http.post(`${APP3}/admin/slow?ms=500`);
}

export function teardown() {
  http.post(`${APP3}/admin/slow?ms=0`);
}

// Uniform ids, where the recorder uses Zipf popularity: with ?cache=off every read costs the same anyway.
const id = () => 1 + Math.floor(Math.random() * 2000);

export function roundRobin() {
  http.get(`${LB}/rr/menus/${id()}?cache=off`);
}

export function leastConn() {
  http.get(`${LB}/menus/${id()}?cache=off`);
}

// Catalogue search during the innings break: an open model at RATE searches a second.
//   k6 run -e RATE=60 -e LABEL=search-before ../load/search.js
import http from 'k6/http';
import { check } from 'k6';
import { openModel, summarise } from './summary.js';

const BASE = __ENV.CATALOGUE_URL || 'http://localhost:8081';
const RATE = Number(__ENV.RATE || 60);
const DURATION = __ENV.DURATION || '30s';
const LABEL = __ENV.LABEL || 'search';
// What customers type: products, Hinglish words and brands without their accents.
const QUERIES = ['paneer', 'milk', 'doodh', 'atta', 'chips', 'cola', 'ice cream', 'cafe', 'bread', 'dahi', 'kulfi', 'nachos'];

export const options = openModel(RATE, __ENV.WARMUP || '10s', DURATION);

export default function () {
  const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  const res = http.get(`${BASE}/products/search?q=${encodeURIComponent(q)}`, { tags: { name: 'GET /products/search' } });
  check(res, { 'status is 200': (r) => r.status === 200 });
}

export function handleSummary(data) {
  return summarise(data, LABEL, RATE, DURATION);
}

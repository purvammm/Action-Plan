// Checkouts during the innings break: an open model at RATE orders a second.
//   k6 run -e RATE=40 -e LABEL=checkout-before ../load/checkout.js
import http from 'k6/http';
import { check } from 'k6';
import { openModel, summarise } from './summary.js';

const BASE = __ENV.ORDER_URL || 'http://localhost:8083';
const RATE = Number(__ENV.RATE || 40);
const DURATION = __ENV.DURATION || '30s';
const LABEL = __ENV.LABEL || 'checkout';
const CUSTOMERS = [
  { customer: 'ananya', storeCode: 'PNQ-BANER', upiId: 'ananya@paysetu' },
  { customer: 'rohan', storeCode: 'BLR-HSR', upiId: 'rohan@paysetu' },
  { customer: 'meera', storeCode: 'HYD-GACHI', upiId: 'meera@paysetu' },
];
const SKUS = ['RR-SKU-0042', 'RR-SKU-0107', 'RR-SKU-0230', 'RR-SKU-0311', 'RR-SKU-0518', 'RR-SKU-0725', 'RR-SKU-0866'];

export const options = openModel(RATE, __ENV.WARMUP || '10s', DURATION);

export default function () {
  const who = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const count = 1 + Math.floor(Math.random() * 4);
  const lines = SKUS.slice().sort(() => Math.random() - 0.5).slice(0, count)
    .map((sku) => ({ sku, quantity: 1 + Math.floor(Math.random() * 3) }));
  const res = http.post(`${BASE}/orders`, JSON.stringify({ ...who, lines }), {
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
    tags: { name: 'POST /orders' },
  });
  check(res, { 'status is 201': (r) => r.status === 201 });
}

export function handleSummary(data) {
  return summarise(data, LABEL, RATE, DURATION);
}

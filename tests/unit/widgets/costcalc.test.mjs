// Unit tests for the cost and latency calculator's arithmetic (GA.costcalc in src/widgets/costcalc.js).
// Prices here are explicit test values, not the dated matrix, so the tests do not change when prices do.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../../../src/widgets/costcalc.js', import.meta.url), 'utf8');
const window = { GA: {} };
vm.runInNewContext(src, { window });
const C = window.GA.costcalc;
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const P = { input: 2, cached_input: 0.1, output: 10 }; // USD per 1M tokens

// 1. One request: 3,500 input tokens (60% cached) and 300 output tokens.
let r = C.requestCost(P, { tokensIn: 3500, tokensOut: 300, cachedShare: 0.6, batchShare: 0 });
close(r.parts.input, (1400 * 2) / 1e6);
close(r.parts.cached, (2100 * 0.1) / 1e6);
close(r.parts.output, (300 * 10) / 1e6);
close(r.usd, 0.00601);

// 2. The launch preset on this price table: 20,000 requests a day for 30 days.
const launch = C.PRESETS.find((p) => p.id === 'launch').s;
let t = C.totals(P, null, { ...launch, days: 30 }, 0.5, 0);
close(t.perDay, 0.00601 * 20000, 1e-9);
close(t.perMonth, 0.00601 * 20000 * 30, 1e-6);
close(t.per1000, 6.01, 1e-9);

// 3. Batch: half the traffic at 50% off costs 75% of the full price.
r = C.requestCost(P, { tokensIn: 1000, tokensOut: 100, cachedShare: 0, batchShare: 0.5, discount: 0.5 });
close(r.usd, ((1000 * 2 + 100 * 10) / 1e6) * 0.75);

// 4. Routing 70% of requests to a model ten times cheaper.
const cheap = { input: 0.2, cached_input: 0.01, output: 1 };
t = C.totals(P, cheap, { requestsPerDay: 1000, tokensIn: 3500, tokensOut: 300, cachedShare: 0.6, batchShare: 0, routeShare: 0.7, days: 30 }, 0, 0);
close(t.perRequest, 0.00601 * 0.3 + 0.000601 * 0.7, 1e-12);

// 5. Discount parsing from the matrix's batch text.
assert.equal(C.batchDiscount({ batch: '50% off (Batch API only; no Flex)' }), 0.5);
assert.equal(C.batchDiscount({ batch: null }), 0);

// 6. Latency budget: 120 ms retrieval + 3 x 250 ms tools + 700 ms TTFT + 300 tokens at 60 tokens/s.
const L = C.latency({ retrievalMs: 120, toolCalls: 3, toolMs: 250, ttftMs: 700, tokensOut: 300, tokensPerSecond: 60 });
close(L.firstVisible, 1570);
close(L.total, 1570 + 5000);

console.log('costcalc: 6 worked examples pass');

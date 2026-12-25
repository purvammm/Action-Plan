// Unit tests for the chunking lab (GA.chunking in src/widgets/chunking.js) on the recorded documents.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../../../src/widgets/chunking.js', import.meta.url), 'utf8');
const rec = JSON.parse(readFileSync(new URL('../../../research/recordings/chunking.json', import.meta.url), 'utf8'));
const tok = JSON.parse(readFileSync(new URL('../../../research/recordings/tokeniser.json', import.meta.url), 'utf8'));
const window = { GA: {} };
vm.runInNewContext(src, { window, TextEncoder });
const K = window.GA.chunking;
const C = K.makeCounter(tok.merges);
const price = rec.docs.find((d) => d.id === 'price-list-2026').text;

// 1. Fixed-size chunks stay within the size, and each overlap is the start of its chunk.
const fx = K.fixed(price, 128, 32, C);
for (const c of fx) {
  assert.ok(K.tokens(c.text, C) <= 128 || !/\s/.test(c.text.trim()), 'fixed chunk too large');
  assert.ok(c.text.startsWith(c.overlap));
}
// 2. Without overlap, fixed chunks concatenate back to the document.
assert.equal(K.fixed(price, 128, 0, C).map((c) => c.text).join(''), price);
// 3. Heading-aware chunking that repeats table headers leaves no table rows without their header...
const ha = K.headingAware(price, 256, { keepTables: true, repeatHeader: true, headings: true }, C);
assert.equal(K.brokenTables(price, ha).reduce((a, b) => a + b, 0), 0);
// ...while fixed-size chunks of the same size cut rows away from the header.
assert.ok(K.brokenTables(price, K.fixed(price, 256, 0, C)).some((x) => x > 0));
// 4. The retrieval check: print hit rates per strategy (they appear in lesson 5.3) and keep the ordering stable.
const res = {};
for (const strategy of ['fixed', 'recursive', 'heading']) {
  res[strategy] = K.check(rec.docs, rec.questions, { strategy, size: 256, overlap: 32, keepTables: true, repeatHeader: true, headings: true }, C, 3).hits;
}
const noHeader = K.check(rec.docs, rec.questions, { strategy: 'heading', size: 256, overlap: 0, keepTables: true, repeatHeader: false, headings: true }, C, 3).hits;
console.log('hits of 10 at 256 tokens:', res, 'heading-aware without repeated headers:', noHeader);
assert.ok(res.heading >= res.fixed, 'heading-aware should not lose to fixed on this set');
console.log('chunking: checks pass');

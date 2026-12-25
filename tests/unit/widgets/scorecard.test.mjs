// Unit tests for the scorecard statistics (GA.scorecard in src/widgets/scorecard.js).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../../../src/widgets/scorecard.js', import.meta.url), 'utf8');
const rec = JSON.parse(readFileSync(new URL('../../../research/recordings/scorecard.json', import.meta.url), 'utf8'));
const window = { GA: {} };
vm.runInNewContext(src, { window });
const S = window.GA.scorecard;
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 1. Cohen's kappa on a hand-worked table: 20 items, both pass 10, both fail 6, human-only pass 1, judge-only pass 3.
const human = [...Array(10).fill(1), ...Array(6).fill(0), 1, 0, 0, 0];
const judge = [...Array(10).fill(1), ...Array(6).fill(0), 0, 1, 1, 1];
const A = S.agreement(human, judge);
close(A.po, 16 / 20);
close(A.pe, (11 / 20) * (13 / 20) + (9 / 20) * (7 / 20));
close(A.kappa, (0.8 - A.pe) / (1 - A.pe));
// 2. Perfect agreement gives kappa 1; all-pass on both sides leaves kappa undefined.
assert.equal(S.agreement([1, 0, 1], [1, 0, 1]).kappa, 1);
assert.equal(S.agreement([1, 1], [1, 1]).kappa, null);
// 3. Bootstrap: identical systems give a zero-width interval at zero; a uniform +1 shift gives exactly +1.
let B = S.bootstrapDiff([1, 0, 1, 0], [1, 0, 1, 0]);
assert.equal(B.lo, 0); assert.equal(B.hi, 0);
B = S.bootstrapDiff([0, 0, 0, 0], [1, 1, 1, 1]);
assert.equal(B.lo, 1); assert.equal(B.hi, 1);
// 4. On the recording, the interval contains the observed difference, and the labelling set has 20 distinct answers.
const x = rec.items.map((i) => (i.answers.v1.judge === 'pass' ? 1 : 0)), y = rec.items.map((i) => (i.answers.v2.judge === 'pass' ? 1 : 0));
B = S.bootstrapDiff(x, y, 2000, 7);
assert.ok(B.lo <= B.mean && B.mean <= B.hi);
const set = S.labelSet(rec.items, 20);
assert.equal(new Set(set.map((s) => s.item + s.v)).size, 20);
console.log(`scorecard: checks pass (recording: v2 - v1 = ${(B.mean * 100).toFixed(1)} points, 95% CI ${(B.lo * 100).toFixed(1)} to ${(B.hi * 100).toFixed(1)}; ${set.filter((s) => !s.judge).length} judge fails in the labelling set)`);

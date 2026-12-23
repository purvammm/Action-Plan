import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Match = require('../../src/lib/match.js');

test('normalise folds case, whitespace, quotes and prompts', () => {
  assert.equal(Match.normalise('  AWS   S3  ls  '), 'aws s3 ls');
  assert.equal(Match.normalise('$ aws sts get-caller-identity'), 'aws sts get-caller-identity');
  assert.equal(Match.normalise('> aws sts get-caller-identity'), 'aws sts get-caller-identity');
  assert.equal(Match.normalise(`aws s3 ls "s3://kl-images"`), Match.normalise("aws s3 ls 's3://kl-images'"));
  assert.equal(Match.normalise('“kl-orders”'), 'kl-orders');
  assert.equal(Match.normalise('`kl-orders`'), 'kl-orders');
});

test('normalise handles trailing slashes, punctuation and spacing around separators', () => {
  assert.equal(Match.normalise('s3://kl-images/'), 's3://kl-images');
  assert.equal(Match.normalise('aws s3 ls s3://kl-images/ --recursive'), 'aws s3 ls s3://kl-images --recursive');
  assert.equal(Match.normalise('10.20.0.0 / 24'), '10.20.0.0/24');
  assert.equal(Match.normalise('10.20.0.0/24.'), '10.20.0.0/24');
  assert.equal(Match.normalise('Key = project , Value = kiranaloop'), 'key=project,value=kiranaloop');
  assert.equal(Match.normalise('ls /'), 'ls /', 'a lone slash is an argument, not a trailing slash');
});

test('normalise turns phone punctuation back into ASCII', () => {
  assert.equal(Match.normalise('aws s3 ls —recursive'), 'aws s3 ls --recursive');
  assert.equal(Match.normalise('kl–orders'), 'kl-orders');
  assert.equal(Match.normalise('aws\u00a0s3'), 'aws s3');
});

test('test accepts exact strings tolerantly and reports the match', () => {
  const r = Match.test('S3://KL-images/', ['s3://kl-images']);
  assert.equal(r.ok, true);
  assert.equal(r.matched, 's3://kl-images');
  assert.equal(Match.test('s3://kl-invoices', ['s3://kl-images']).ok, false);
});

test('regex answers use the re: prefix and are case-insensitive', () => {
  const accept = ['re:^10\\.20\\.0\\.0 ?/ ?24$'];
  assert.equal(Match.test('10.20.0.0/24', accept).ok, true);
  assert.equal(Match.test('10.20.0.0 / 24', accept).ok, true);
  assert.equal(Match.test('10.20.0.0/16', accept).ok, false);
  assert.equal(Match.test('NAT GATEWAY', ['re:^nat gateways?$']).ok, true);
});

test('an invalid regex never matches and never throws', () => {
  assert.equal(Match.test('anything', ['re:(unclosed']).ok, false);
});

test('empty input never matches', () => {
  assert.equal(Match.test('', ['']).ok, false);
  assert.equal(Match.test('   ', ['re:.*']).ok, false);
  assert.equal(Match.test(null, ['x']).ok, false);
});

test('display shows the first plain accepted answer', () => {
  assert.equal(Match.display(['re:^a$', 'alpha', 'beta']), 'alpha');
  assert.equal(Match.display(['re:^a$']), null);
});

test('fill checks every blank against its own variants', () => {
  assert.deepEqual(Match.fill(['Allow', 's3:getobject'], [['Allow'], ['s3:GetObject', 's3:*']]), [true, true]);
  assert.deepEqual(Match.fill(['Deny', ''], [['Allow'], ['s3:GetObject']]), [false, false]);
});

test('order and pairs compare positions', () => {
  assert.deepEqual(Match.order([0, 1, 2], 3), { ok: true, positions: [true, true, true] });
  assert.deepEqual(Match.order([1, 0, 2], 3), { ok: false, positions: [false, false, true] });
  assert.equal(Match.order([], 0).ok, false);
  assert.deepEqual(Match.pairs([0, 1, 2], 3), { ok: true, each: [true, true, true] });
  assert.deepEqual(Match.pairs([0, 2, 1], 3).each, [true, false, false]);
});

test('sameSet ignores order but not membership', () => {
  assert.equal(Match.sameSet([2, 0], [0, 2]), true);
  assert.equal(Match.sameSet([0], [0, 2]), false);
  assert.equal(Match.sameSet([0, 1], [0, 2]), false);
});

// Unit tests for the IAM policy evaluator logic (src/widgets/iam-eval.js).
//   node --test tests/widgets/iam-eval.test.mjs
// The documented cases live in tests/widgets/iam-eval-cases.json: each one names the AWS page and section it comes from,
// and its expected decision is what that page says.
//
// Cross-check with AWS Emulator 1.0.1367 (`aws iam simulate-custom-policy`, run on 24 December 2026 for the identity-only
// cases; the emulator is not authoritative): see the note at the end of this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const IamEval = require(path.join(ROOT, 'src/widgets/iam-eval.js'));
const { CATALOG } = require(path.join(ROOT, 'src/lib/widget-catalog.js'));
const CASES = JSON.parse(fs.readFileSync(path.join(HERE, 'iam-eval-cases.json'), 'utf8')).cases;
const STAGES = ['deny', 'rcp', 'scp', 'resource', 'identity', 'boundary', 'session', 'decision'];

// ------------------------------------------------------------------ documented cases
test('the case file has at least 40 documented cases with sources', () => {
  assert.ok(CASES.length >= 40, `only ${CASES.length} cases`);
  const ids = new Set();
  for (const c of CASES) {
    assert.ok(c.id && !ids.has(c.id), `missing or duplicate id ${c.id}`);
    ids.add(c.id);
    assert.ok(c.title, `${c.id}: title`);
    assert.match(c.source.url, /^https:\/\/docs\.aws\.amazon\.com\//, `${c.id}: source url`);
    assert.ok(c.source.section, `${c.id}: source section`);
    assert.ok(['Allow', 'ExplicitDeny', 'ImplicitDeny'].includes(c.expected.decision), `${c.id}: expected decision`);
  }
});

for (const c of CASES) {
  test(`case ${c.id}: ${c.title}`, () => {
    const r = IamEval.evaluate(c.input);
    assert.equal(r.decision, c.expected.decision, `${c.id}: ${r.explanation}`);
    if (c.expected.decidingPolicyType) assert.equal(r.decidingPolicyType, c.expected.decidingPolicyType, `${c.id}: deciding policy type`);
    assert.deepEqual(r.errors, [], `${c.id}: no input errors`);
  });
}

// ------------------------------------------------------------------ result shape and evaluation order
test('every result follows the documented stage order and ends with a decision step', () => {
  for (const c of CASES) {
    const r = IamEval.evaluate(c.input);
    let last = -1;
    for (const s of r.steps) {
      const i = STAGES.indexOf(s.stage);
      assert.ok(i >= last, `${c.id}: ${s.stage} after ${STAGES[last]}`);
      last = i;
      assert.ok(['deny', 'allow', 'no-match', 'not-applicable', 'implicit-deny'].includes(s.result), `${c.id}: result ${s.result}`);
      assert.ok(s.reason && s.reason.length > 10, `${c.id}: every step explains itself`);
    }
    assert.equal(r.steps.at(-1).stage, 'decision');
    assert.ok(r.explanation.length > 20);
    if (r.decision === 'ExplicitDeny') {
      assert.ok(r.decidingStatement, `${c.id}: an explicit deny names its statement`);
      const p = c.input.policies[r.decidingStatement.policyIndex];
      const doc = typeof p.document === 'string' ? JSON.parse(p.document) : p.document;
      const st = [].concat(doc.Statement)[r.decidingStatement.index];
      assert.equal(st.Effect, 'Deny', `${c.id}: the deciding statement is a Deny`);
    }
    if (r.decision === 'ImplicitDeny') assert.ok(r.missing.length >= 1 && r.missing[0] === r.decidingPolicyType, `${c.id}: missing ${r.missing}`);
  }
});

test('policies given as JSON strings evaluate like objects, and invalid JSON is reported and skipped', () => {
  const c = CASES.find((x) => x.id === 'explicit-deny-overrides-allow');
  const asText = { ...c.input, policies: c.input.policies.map((p) => ({ ...p, document: JSON.stringify(p.document) })) };
  assert.equal(IamEval.evaluate(asText).decision, 'ExplicitDeny');
  const broken = { ...c.input, policies: [{ type: 'identity', name: 'typo', document: '{"Statement": [' }] };
  const r = IamEval.evaluate(broken);
  assert.equal(r.decision, 'ImplicitDeny');
  assert.match(r.errors.join(' '), /typo/);
});

// ------------------------------------------------------------------ presets
const presetIds = Object.keys(CATALOG['iam-eval'].presets);

test('every iam-eval preset in the widget catalogue is implemented', () => {
  for (const id of presetIds) {
    const p = IamEval.presets[id];
    assert.ok(p, `preset ${id} is missing`);
    assert.ok(p.goal && !/\n/.test(p.goal) && p.goal.length < 160, `${id}: one-line learning goal`);
    assert.ok(p.variants.length >= 1, `${id}: variants`);
    assert.ok(p.policies.length >= 1 && p.policies.length <= 5, `${id}: one to five policies`);
    for (const v of p.variants) assert.ok((v.policies || p.policies).length <= 5, `${id}/${v.id}: at most five policies`);
  }
});

test('every preset variant gives its expected decision and deciding policy type', () => {
  for (const id of IamEval.presetIds) {
    for (const v of IamEval.presets[id].variants) {
      const s = IamEval.scenario(id, v.id);
      const r = IamEval.evaluate(s);
      assert.equal(r.decision, v.expected, `${id}/${v.id}: ${r.explanation}`);
      if (v.expectedType) assert.equal(r.decidingPolicyType, v.expectedType, `${id}/${v.id}: deciding type`);
      assert.deepEqual(r.errors, [], `${id}/${v.id}: errors`);
      for (const p of s.policies) assert.equal(IamEval.validatePolicy(p.document, p.type).errors.length, 0, `${id}/${v.id}: ${p.name} is valid`);
    }
  }
});

test('scenario() returns independent copies', () => {
  const a = IamEval.scenario('explicit-deny');
  a.policies[0].document.Statement.pop();
  assert.equal(IamEval.scenario('explicit-deny').policies[0].document.Statement.length, 2);
});

const run = (id, variant) => IamEval.evaluate(IamEval.scenario(id, variant));
const stepOf = (r, stage) => r.steps.find((s) => s.stage === stage);

test('preset condition-sourceip matches lesson m02-l1', () => {
  const out = run('condition-sourceip', 'outside');
  const s = IamEval.scenario('condition-sourceip', 'outside');
  assert.equal(s.request.context['aws:SourceIp'], '49.36.10.20');
  assert.equal(out.decision, 'ExplicitDeny');
  assert.equal(out.decidingStatement.sid, 'DenyOutsideOffice');
  const st = s.policies[0].document.Statement[out.decidingStatement.index];
  assert.deepEqual(st.Condition.NotIpAddress, { 'aws:SourceIp': '203.0.113.0/24' });
  const inside = run('condition-sourceip', 'office');
  assert.equal(inside.decision, 'Allow');
  assert.equal(inside.decidingStatement.sid, 'ReadInvoices');
});

test('preset boundary-gap matches lesson m02-l2', () => {
  const s = IamEval.scenario('boundary-gap', 'put');
  assert.deepEqual(s.policies[0].document.Statement[0].Action, ['dynamodb:PutItem', 'dynamodb:GetItem']);
  assert.match(s.policies[0].document.Statement[0].Resource, /table\/kl-orders$/);
  assert.deepEqual(s.policies[1].document.Statement[0].Action, ['dynamodb:GetItem', 'dynamodb:Query']);
  const r = IamEval.evaluate(s);
  assert.equal(r.decision, 'ImplicitDeny');
  assert.equal(r.decidingStage, 'boundary');
  assert.equal(stepOf(r, 'boundary').result, 'implicit-deny');
});

test('preset cross-account-s3-missing-bucket-policy matches lesson m02-l2', () => {
  const s = IamEval.scenario('cross-account-s3-missing-bucket-policy', 'missing');
  assert.equal(s.request.principal.account, '111122223333');
  assert.match(s.request.principal.arn, /assumed-role\/kl-analytics\//);
  assert.equal(s.request.resource.account, '444455556666');
  assert.match(s.request.resource.arn, /^arn:aws:s3:::kl-invoices-/);
  assert.deepEqual(s.policies.map((p) => p.type), ['identity']);
  assert.equal(IamEval.evaluate(s).decision, 'ImplicitDeny');
  const fixed = IamEval.scenario('cross-account-s3-missing-bucket-policy', 'fixed');
  assert.equal(fixed.policies.length, 2);
  assert.equal(IamEval.evaluate(fixed).decision, 'Allow');
});

test('preset oidc-trust matches lesson m02-l4', () => {
  const s = IamEval.scenario('oidc-trust', 'main');
  const cond = s.policies[0].document.Statement[0].Condition.StringEquals;
  assert.equal(cond['token.actions.githubusercontent.com:sub'], 'repo:purvammm/kiranaloop-platform:ref:refs/heads/main');
  assert.equal(cond['token.actions.githubusercontent.com:aud'], 'sts.amazonaws.com');
  assert.match(s.request.resource.arn, /role\/kl-github-deploy$/);
  assert.equal(run('oidc-trust', 'main').decision, 'Allow');
  const feature = run('oidc-trust', 'feature');
  assert.equal(feature.decision, 'ImplicitDeny');
  assert.equal(feature.decidingPolicyType, 'resource');
});

test('preset secure-transport matches lesson m02-l5', () => {
  const http = run('secure-transport', 'http');
  assert.equal(http.decision, 'ExplicitDeny');
  assert.equal(http.decidingStatement.sid, 'DenyInsecureTransport');
  assert.equal(run('secure-transport', 'https').decision, 'Allow');
});

test('preset scp-region-deny matches the M2 review puzzle', () => {
  const s = IamEval.scenario('scp-region-deny');
  const guard = s.policies.find((p) => p.name === 'kl-region-guardrail').document.Statement[0];
  for (const svc of ['iam:*', 'sts:*', 'organizations:*', 'support:*', 'budgets:*', 'cloudfront:*', 'route53:*']) assert.ok(guard.NotAction.includes(svc), svc);
  assert.deepEqual(guard.Condition.StringNotEquals['aws:RequestedRegion'], ['ap-south-1', 'ap-south-2']);
  assert.ok(s.policies.some((p) => p.name === 'AdministratorAccess'));
  const ec2 = run('scp-region-deny', 'run-us-west-2');
  assert.equal(ec2.decision, 'ExplicitDeny');
  assert.equal(ec2.decidingPolicyType, 'scp');
  assert.equal(run('scp-region-deny', 'create-role').decision, 'Allow');
});

test('preset session-policy matches the M2 review puzzle', () => {
  const s = IamEval.scenario('session-policy');
  assert.match(s.policies.find((p) => p.type === 'session').document.Statement[0].Resource, /kl-invoices-.*\/stores\/ST-PUN-0042\/\*$/);
  assert.equal(run('session-policy', 'inside').decision, 'Allow');
  const out = run('session-policy', 'outside');
  assert.equal(out.decision, 'ImplicitDeny');
  assert.equal(out.decidingPolicyType, 'session');
});

const statements = (s) => s.policies.reduce((n, p) => n + [].concat(p.document.Statement).length, 0);

test('preset cross-account-kms-broken matches the M2 checkpoint: two missing statements and a fixed variant', () => {
  const broken = IamEval.scenario('cross-account-kms-broken', 'broken');
  assert.match(broken.request.principal.arn, /^arn:aws:sts::111122223333:assumed-role\/kl-analytics\//);
  assert.equal(broken.request.action, 'kms:Decrypt');
  assert.equal(broken.request.resource.account, '444455556666');
  assert.ok(broken.policies.some((p) => /kl-reports-x7k2/.test(p.name)));
  assert.ok(broken.policies.some((p) => /alias\/kl-reports/.test(p.name)));
  const r = IamEval.evaluate(broken);
  assert.equal(r.decision, 'ImplicitDeny');
  assert.deepEqual(r.missing, ['resource', 'identity']);
  const fixed = IamEval.scenario('cross-account-kms-broken', 'fixed');
  assert.equal(statements(fixed) - statements(broken), 2, 'exactly two statements were missing');
  const keyStmt = fixed.policies.find((p) => /key policy/.test(p.name)).document.Statement.find((x) => x.Sid === 'AnalyticsRoleDecryptsThroughS3');
  assert.deepEqual(keyStmt.Principal, { AWS: 'arn:aws:iam::111122223333:role/kl-analytics' });
  assert.equal(keyStmt.Condition.StringEquals['kms:ViaService'], 's3.ap-south-1.amazonaws.com');
  const idStmt = fixed.policies.find((p) => p.type === 'identity').document.Statement.find((x) => x.Action === 'kms:Decrypt');
  assert.equal(idStmt.Resource, broken.request.resource.arn);
  assert.equal(IamEval.evaluate(fixed).decision, 'Allow');
  // Each fix alone is not enough.
  const onlyKey = { ...broken, policies: [broken.policies[0], broken.policies[1], fixed.policies[2]] };
  assert.deepEqual(IamEval.evaluate(onlyKey).missing, ['identity']);
  const onlyIdentity = { ...broken, policies: [fixed.policies[0], broken.policies[1], broken.policies[2]] };
  assert.deepEqual(IamEval.evaluate(onlyIdentity).missing, ['resource']);
});

test('preset m02-lab-model reproduces the ten solution predictions of the M2 lab', () => {
  const csv = fs.readFileSync(path.join(ROOT, 'labs/m02-permissions/solution/predictions.csv'), 'utf8').trim().split('\n').slice(1);
  const variants = IamEval.presets['m02-lab-model'].variants;
  assert.equal(variants.length, 10);
  csv.forEach((line, i) => {
    const prediction = line.split(',')[4];
    const r = run('m02-lab-model', variants[i].id);
    assert.equal(r.decision === 'Allow' ? 'Allow' : 'Deny', prediction, `row ${i + 1}: ${line}`);
  });
});

// ------------------------------------------------------------------ validatePolicy
test('validatePolicy explains common mistakes in plain words', () => {
  const v = IamEval.validatePolicy;
  assert.match(v('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"*",}]}').errors[0].message, /not valid JSON.*line 1.*comma after the last item/);
  assert.match(v('').errors[0].message, /empty/);
  assert.match(v({ Statement: [] }).errors[0].message, /empty list/);
  assert.match(v({ Version: '2012-10-17', Statement: [{ Effect: 'allow', Action: 's3:GetObject', Resource: '*' }] }).errors[0].message, /"Allow" or "Deny"/);
  assert.ok(v({ Statement: { Effect: 'Allow', Action: 's3:GetObject', Resource: '*' } }).warnings.some((w) => /policy variables/.test(w.message)));
  const id = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Principal: '*', Action: 's3', Condition: { StringEqual: { a: 'b' } } }] }, 'identity');
  const text = id.errors.map((e) => e.message).join(' | ');
  assert.match(text, /service:Action/);
  assert.match(text, /needs Resource/);
  assert.match(text, /cannot have Principal/);
  assert.match(text, /Unknown condition operator "StringEqual"/);
  const rp = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', NotPrincipal: { AWS: 'arn:aws:iam::111122223333:role/x' }, Action: 's3:*', Resource: '*' }] }, 'resource');
  assert.match(rp.errors.map((e) => e.message).join(' '), /NotPrincipal works only with "Effect": "Deny"/);
  const wild = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::111122223333:role/*' }, Action: 's3:*', Resource: '*' }] }, 'resource');
  assert.match(wild.errors[0].message, /cannot contain wildcards/);
  const rcp = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Principal: { AWS: '111122223333' }, Action: '*', Resource: '*' }] }, 'rcp');
  assert.ok(rcp.errors.length >= 3);
  const scp = v({ Version: '2012-10-17', Statement: [{ Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: '*' }] }, 'scp');
  assert.match(scp.errors[0].message, /SCPs do not support Principal/);
  const trap = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', NotAction: 'iam:*', Resource: '*' }] }, 'identity');
  assert.ok(trap.ok && trap.warnings.some((w) => /every action that is not listed/.test(w.message)));
  const fav = v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: 'ec2:DeleteTags', Resource: '*', Condition: { 'ForAllValues:StringEquals': { 'aws:TagKeys': ['a'] } } }] });
  assert.ok(fav.warnings.some((w) => /Null/.test(w.message)));
  assert.equal(v({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { Service: 'ec2.amazonaws.com' } }] }, 'resource').ok, true);
});

// ------------------------------------------------------------------ matchers
test('wildcards, ARNs and IP ranges follow the documented rules', () => {
  const m = IamEval.matchers;
  assert.ok(m.wildcardMatch('S3:get*', 's3:GetObject', 'action'));
  assert.ok(m.wildcardMatch('iam:*AccessKey*', 'iam:ListAccessKeys', 'action'));
  assert.ok(!m.wildcardMatch('s3:Get?', 's3:GetObject', 'action'));
  assert.ok(m.wildcardMatch('arn:aws:iam::123456789012:u*', 'arn:aws:iam::123456789012:user/Bob', 'resource'), 'a * at the end of a segment may cross the colon');
  assert.ok(m.wildcardMatch('arn:aws:logs:ap-south-1:111122223333:log-group:kl-*', 'arn:aws:logs:ap-south-1:111122223333:log-group:kl-orders:log-stream:abc', 'resource'));
  assert.ok(!m.wildcardMatch('arn:aws:logs:ap-south-1:111122223333:log-group:kl-*-app', 'arn:aws:logs:ap-south-1:111122223333:log-group:kl-x:y-app', 'resource'), 'a * inside a segment does not cross a colon');
  assert.ok(m.arnLike('arn:aws:cloudtrail:ap-south-1:111122223333:trail/kl-trail', 'arn:aws:cloudtrail:*:111122223333:trail/*'));
  assert.ok(!m.arnLike('arn:aws:cloudtrail:ap-south-1:999988887777:trail/kl-trail', 'arn:aws:cloudtrail:*:111122223333:trail/*'));
  assert.ok(!m.arnLike('not-an-arn', 'arn:aws:*:*:*:*'));
  assert.ok(m.ipInCidr('203.0.113.255', '203.0.113.0/24'));
  assert.ok(!m.ipInCidr('203.0.114.0', '203.0.113.0/24'));
  assert.ok(m.ipInCidr('2001:db8:1234:5678:ffff::1', '2001:DB8:1234:5678::/64'));
  assert.ok(!m.ipInCidr('2001:db8:1234:5679::1', '2001:DB8:1234:5678::/64'));
  assert.ok(m.ipInCidr('10.20.10.7', '0.0.0.0/0'));
  assert.ok(!m.ipInCidr('10.20.10.7', '2001:db8::/32'), 'IPv4 never matches an IPv6 range');
  assert.equal(m.parseCidr('203.0.113.0/33'), null);
  assert.equal(m.parseOperator('NullIfExists'), null);
  assert.equal(m.parseOperator('ForAllValues:StringLikeIfExists').set, 'all');
});

test('condition helper: AND across keys, OR across values, NOR for negated operators', () => {
  const ev = IamEval.matchers.evalCondition;
  assert.ok(ev({ StringEquals: { 'aws:RequestedRegion': ['ap-south-1', 'ap-south-2'] } }, { 'aws:RequestedRegion': 'ap-south-2' }).ok);
  assert.ok(!ev({ StringNotEquals: { 'aws:RequestedRegion': ['ap-south-1', 'ap-south-2'] } }, { 'aws:RequestedRegion': 'ap-south-2' }).ok);
  assert.ok(ev({ StringNotEquals: { 'aws:RequestedRegion': ['ap-south-1', 'ap-south-2'] } }, { 'aws:RequestedRegion': 'us-west-2' }).ok);
  assert.ok(!ev({ StringEquals: { a: 'x', b: 'y' } }, { a: 'x', b: 'z' }).ok);
  assert.ok(ev({ Bool: { 'aws:SecureTransport': false } }, { 'aws:SecureTransport': false }).ok);
  assert.ok(ev({ NumericGreaterThanEquals: { n: '10' } }, { n: 10 }).ok);
  assert.ok(!ev({ NumericLessThan: { n: '10' } }, { n: 'ten' }).ok);
  assert.ok(ev({ DateLessThan: { t: '2027-01-01T00:00:00Z' } }, { t: '2026-12-23T10:00:00Z' }).ok);
  assert.ok(ev({ StringLike: { p: 'home/${aws:username}/*' } }, { p: 'home/purvam/x', 'aws:username': 'purvam' }, true).ok);
  assert.ok(ev({ StringEquals: { p: '${*}' } }, { p: '*' }, true).ok, '${*} is a literal asterisk');
});

/* Cross-check against AWS Emulator 1.0.1367 (release 2026.12.23; not authoritative), run on 25 December 2026.
   `aws iam simulate-custom-policy` ran inside one sandbox command, with the emulator started the way tools/run-examples.mjs
   starts it, for the 64 cases that use only identity-based policies and permissions boundaries in one account (the other
   50 cases need resource policies, SCPs, RCPs, session policies or a second account, which the call cannot express).
   The emulator agreed with the documented decision in 61 of 64 cases. The 3 differences are all policy-variable rules where
   the emulator departs from the IAM User Guide, so the cases keep the documented answer:
   - variable-without-version-is-literal: the emulator substitutes ${aws:username} even without "Version": "2012-10-17";
     the guide says variables are then literal text.
   - variable-default-value: the emulator does not support ${key, 'default'}; the guide documents default values.
   - variable-null-with-negated-operator: the emulator treats StringNotEquals against a variable with no value as false;
     the guide says inverted operators match the null value, so the Deny applies.
   This suite does not depend on the emulator. */

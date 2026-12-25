// Unit tests for the VPC packet-path tracer logic (src/widgets/vpc-trace.js): simulated routing logic checked
// against documented behaviour (route priority, stateless NACLs with ephemeral ports, stateful security groups,
// internet and NAT gateways, gateway and interface endpoints) and the expected outcome of every catalogue preset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../../src/widgets/cidr.js');
const V = require('../../src/widgets/vpc-trace.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

const run = (id, scenarioId) => { const m = V.preset(id); return V.traceScenario(m, V.byId(m.scenarios, scenarioId || m.defaultScenario)); };
const one = (m, source, destination, port, extra) => V.trace(m, { source, destination, protocol: 'tcp', port, ...(extra || {}) });

test('every catalogue preset exists, validates and has a default scenario', () => {
  const ids = Object.keys(CATALOG['vpc-trace'].presets);
  assert.equal(ids.length, 10);
  for (const id of ids) {
    assert.ok(V.presets.includes(id), 'preset ' + id);
    const m = V.preset(id);
    assert.deepEqual(V.validate(m), [], id);
    assert.ok(V.byId(m.scenarios, m.defaultScenario), id + ' default scenario');
    for (const s of m.scenarios) {
      const r = V.traceScenario(m, s);
      assert.equal(r.error, null, id + '/' + s.id);
      for (const l of r.legs) for (const st of l.steps) {
        assert.ok(st.hop > 0 && st.component && st.check && st.matched && st.explanation, id + '/' + s.id + ' step shape');
        assert.ok(st.result === 'pass' || st.result === 'fail');
      }
    }
  }
  assert.equal(V.preset('nope').id, 'kl-3tier');
});

test('longest prefix match: 0.0.0.0/0 vs local vs a more specific /24', () => {
  const m = V.preset('kl-3tier');
  m.gateways.push({ id: 'tgw-kl', type: 'tgw' }, { id: 'pcx-kl', type: 'pcx', peerCidr: '10.21.0.0/16' });
  const rt = { id: 'rtb-test', routes: [{ dest: '10.20.0.0/16', target: 'local' }, { dest: '0.0.0.0/0', target: 'igw-kl' }, { dest: '10.21.0.0/16', target: 'tgw-kl' }, { dest: '10.21.5.0/24', target: 'pcx-kl' }] };
  assert.equal(V.lookup(m, rt, '10.21.5.9').winner.target, 'pcx-kl');
  assert.equal(V.lookup(m, rt, '10.21.6.1').winner.target, 'tgw-kl');
  assert.equal(V.lookup(m, rt, '10.20.11.15').winner.target, 'local');
  assert.equal(V.lookup(m, rt, '8.8.8.8').winner.target, 'igw-kl');
  assert.equal(V.lookup(m, rt, '10.21.5.9').matching.length, 3, 'three candidates contain it');
  assert.equal(V.lookup(m, { routes: [{ dest: '10.20.0.0/16', target: 'local' }] }, '203.0.113.50').winner, null);
});

test('route priority: a prefix list beats the default route; ties go to static, then prefix list, then propagated', () => {
  const m = V.preset('kl-3tier');
  m.gateways.push({ id: 'nat-kl-a', type: 'nat', subnet: 'kl-public-a', ip: '10.20.0.10', publicIp: '192.0.2.40' }, { id: 'vgw-kl', type: 'vgw' });
  const s3 = '52.219.64.10';
  const withDefault = { routes: [{ dest: '10.20.0.0/16', target: 'local' }, { dest: '0.0.0.0/0', target: 'nat-kl-a' }, { dest: 'pl-78a54011', target: 'vpce-kl-s3' }] };
  const L = V.lookup(m, withDefault, s3);
  assert.equal(L.winner.target, 'vpce-kl-s3');
  assert.equal(L.winner.via, '52.219.64.0/22');
  assert.equal(L.winner.prefix, 22);
  assert.equal(V.lookup(m, withDefault, '203.0.113.50').winner.target, 'nat-kl-a');
  const tieStatic = { routes: [{ dest: 'pl-78a54011', target: 'vpce-kl-s3' }, { dest: '52.219.64.0/22', target: 'igw-kl' }] };
  assert.equal(V.lookup(m, tieStatic, s3).winner.target, 'igw-kl', 'same length: static wins');
  assert.equal(V.lookup(m, tieStatic, s3).tie, true);
  const moreSpecific = { routes: [{ dest: 'pl-78a54011', target: 'vpce-kl-s3' }, { dest: '52.219.64.0/24', target: 'nat-kl-a' }] };
  assert.equal(V.lookup(m, moreSpecific, s3).winner.target, 'nat-kl-a', 'more specific always wins');
  const tiePropagated = { routes: [{ dest: '52.219.64.0/22', target: 'vgw-kl', propagated: true }, { dest: 'pl-78a54011', target: 'vpce-kl-s3' }] };
  assert.equal(V.lookup(m, tiePropagated, s3).winner.target, 'vpce-kl-s3', 'prefix list beats propagated');
  const off = { routes: [{ dest: 'pl-78a54011', target: 'vpce-kl-s3', off: true }, { dest: '0.0.0.0/0', target: 'igw-kl' }] };
  assert.equal(V.lookup(m, off, s3).winner.target, 'igw-kl', 'a deleted route is ignored');
});

test('NACL rule order: lowest number first, first match wins, default * deny', () => {
  const acl = { id: 'acl-x', outbound: [{ rule: 100, proto: 'tcp', ports: '443', cidr: '0.0.0.0/0', action: 'allow' }, { rule: 90, proto: 'tcp', ports: '443', cidr: '203.0.113.0/24', action: 'deny' }, { rule: 80, proto: 'tcp', ports: '443', cidr: '198.51.100.0/24', action: 'deny', off: true }] };
  assert.deepEqual([V.evalNacl(acl, 'outbound', 'tcp', 443, '203.0.113.50').action, V.evalNacl(acl, 'outbound', 'tcp', 443, '203.0.113.50').rule], ['deny', 90]);
  assert.equal(V.evalNacl(acl, 'outbound', 'tcp', 443, '198.51.100.1').rule, 100, 'disabled rule 80 is skipped');
  assert.deepEqual([V.evalNacl(acl, 'outbound', 'tcp', 80, '198.51.100.1').action, V.evalNacl(acl, 'outbound', 'tcp', 80, '198.51.100.1').rule], ['deny', '*']);
  assert.equal(V.evalNacl(acl, 'inbound', 'tcp', 443, '198.51.100.1').rule, '*', 'inbound list is separate (empty)');
  assert.equal(V.evalNacl({ inbound: [{ rule: 100, proto: 'all', ports: 'all', cidr: '0.0.0.0/0', action: 'allow' }] }, 'inbound', 'udp', 53, '10.0.0.1').action, 'allow');
  assert.equal(V.evalNacl(acl, 'outbound', 'udp', 443, '198.51.100.1').rule, '*', 'protocol must match');
});

test('ephemeral ports on the return path (nacl-ephemeral-block)', () => {
  const r = run('nacl-ephemeral-block').legs[0];
  assert.equal(r.arrived, true, 'the request reaches the database');
  assert.equal(r.ok, false);
  const inbound = r.steps.find((s) => s.dir === 'request' && s.component.includes('acl-data'));
  assert.equal(inbound.matched, 'rule 100', 'inbound 5432 from the app subnets is allowed');
  const b = r.blocked;
  assert.equal(b.dir, 'reply');
  assert.equal(b.kind, 'nacl');
  assert.equal(b.matched, 'rule * (deny all)');
  assert.match(b.explanation, /^NACL acl-data outbound rule \* \(deny all\) blocks TCP to 1024–65535 \(the reply to 10\.20\.10\.15 port 41000\)/);
  assert.match(b.explanation, /allow TCP 1024–65535 to 10\.20\.10\.0\/23/);
  const m = V.preset('nacl-ephemeral-block');
  assert.ok(V.addNaclRule(m, 'acl-data', 'outbound', { rule: 110, proto: 'tcp', ports: '1024-65535', cidr: '10.20.10.0/23', action: 'allow' }).ok);
  assert.equal(one(m, 'app-a', 'db', 5432).ok, true, 'fixed with the ephemeral range');
  const narrow = V.preset('nacl-ephemeral-block');
  V.addNaclRule(narrow, 'acl-data', 'outbound', { rule: 110, proto: 'tcp', ports: '32768-60999', cidr: '10.20.10.0/23', action: 'allow' });
  assert.equal(one(narrow, 'app-a', 'db', 5432).ok, true, 'Linux port 41000 fits 32768-60999');
  assert.equal(one(narrow, 'app-a', 'db', 5432, { sourcePort: 1500 }).ok, false, 'a client using port 1500 is dropped');
});

test('stateful security groups: replies pass without matching rules', () => {
  const r = run('kl-3tier', 'app-db').legs[0];
  assert.equal(r.ok, true);
  const dbOut = r.steps.find((s) => s.dir === 'reply' && s.kind === 'sg' && s.component.includes('kl-db-sg'));
  assert.equal(dbOut.result, 'pass');
  assert.equal(dbOut.matched, 'connection tracking (stateful)');
  assert.match(dbOut.explanation, /none of its outbound rules would allow this packet on its own/);
  assert.deepEqual(V.byId(V.preset('kl-3tier').securityGroups, 'kl-db-sg').outbound, [], 'kl-db-sg has no outbound rules');
  const appIn = r.steps.find((s) => s.dir === 'reply' && s.kind === 'sg' && s.component.includes('kl-app-sg'));
  assert.match(appIn.explanation, /tracks the connection it allowed out/);
});
test('security group references match members of the referenced group', () => {
  const ok = run('kl-3tier', 'alb-app').legs[0];
  assert.equal(ok.ok, true);
  assert.equal(ok.steps.find((s) => s.kind === 'sg' && s.dir === 'request' && s.check.startsWith('Inbound')).matched, 'inbound TCP 8080 from kl-alb-sg');
  const m = V.preset('kl-3tier');
  m.instances.push({ id: 'worker', name: 'batch worker', kind: 'app', subnet: 'kl-app-a', ip: '10.20.10.30', securityGroups: ['kl-app-sg'] });
  V.byId(m.securityGroups, 'kl-app-sg').outbound.push({ proto: 'tcp', ports: '8080', peer: 'kl-app-sg' });
  const r = one(m, 'worker', 'app-a', 8080);
  assert.equal(r.blocked.kind, 'sg');
  assert.match(r.blocked.explanation, /allows TCP 8080, but only from kl-alb-sg/);
  assert.equal(r.steps.filter((s) => s.matched === 'not evaluated (same subnet)').length, 1, 'same subnet: no NACL');
  assert.ok(V.addSgRule(m, 'kl-app-sg', 'inbound', { proto: 'tcp', ports: '8080', peer: 'kl-app-sg' }).ok);
  const r2 = one(m, 'worker', 'app-a', 8080);
  assert.equal(r2.ok, true);
  assert.equal(r2.steps.filter((s) => s.matched === 'not evaluated (same subnet)').length, 2);
});

test('an internet gateway needs a public IPv4 address', () => {
  const m = V.preset('private-to-internet-no-nat');
  V.setAssociation(m, 'kl-app-b', 'routeTable', 'rtb-public');
  const r = one(m, 'app-b', 'internet-host', 443);
  assert.equal(r.blocked.kind, 'igw');
  assert.equal(r.blocked.matched, 'no public IPv4 address');
  assert.match(r.blocked.explanation, /public IPv4 address or an Elastic IP/);
  V.setPublicIp(m, 'app-b', true);
  const r2 = one(m, 'app-b', 'internet-host', 443);
  assert.equal(r2.ok, true);
  assert.ok(r2.steps.some((s) => s.kind === 'igw' && s.matched === '10.20.11.15 → 192.0.2.103'));
  const s3 = one(m, 'app-b', 's3', 443);
  assert.equal(s3.blocked.kind, 'policy', 'the bucket policy denies requests that skip the endpoint');
  assert.equal(s3.blocked.matched, 'statement DenyOutsideEndpoint (explicit deny)');
  const phone = run('kl-3tier', 'phone-app').legs[0];
  assert.equal(phone.blocked.matched, 'no public IPv4 address');
});

test('a NAT gateway translates and the reply returns to its ephemeral port', () => {
  const m = V.preset('private-to-internet-no-nat');
  const added = V.addNat(m, 'kl-public-b');
  assert.equal(added.id, 'nat-kl-b');
  assert.ok(V.addRoute(m, 'rtb-private', '0.0.0.0/0', 'nat-kl-b').ok);
  const r = one(m, 'app-b', 'internet-host', 443);
  assert.equal(r.ok, true, r.summary);
  assert.ok(r.steps.some((s) => s.kind === 'nat' && s.matched === '10.20.11.15:41000 → 10.20.1.10:30044'));
  assert.ok(r.steps.some((s) => s.kind === 'igw' && s.matched === '10.20.1.10 → 192.0.2.40'));
  const natIn = r.steps.find((s) => s.dir === 'reply' && s.kind === 'nacl' && s.component.includes('kl-public-b') && s.check.startsWith('Inbound'));
  assert.equal(natIn.matched, 'rule 120', 'public NACL allows 1024-65535 back to the NAT gateway');
  assert.ok(r.steps.find((s) => s.kind === 'route' && s.dir === 'request').candidates.some((c) => c.winner && c.target === 'nat-kl-b'));
  V.removeGateway(m, 'nat-kl-b');
  const gone = one(m, 'app-b', 'internet-host', 443);
  assert.match(gone.blocked.matched, /blackhole/);
  const inPrivate = V.preset('private-to-internet-no-nat');
  V.addNat(inPrivate, 'kl-app-a');
  V.addRoute(inPrivate, 'rtb-private', '0.0.0.0/0', 'nat-kl-a');
  const natNacl = one(inPrivate, 'app-b', 'internet-host', 443).blocked;
  assert.equal(natNacl.kind, 'nacl', 'the NAT gateway\'s subnet NACL is checked on the way in');
  assert.match(natNacl.component, /acl-app \(subnet kl-app-a\)/);
  const isolated = V.preset('private-to-internet-no-nat');
  const open = { rule: 100, proto: 'all', ports: 'all', cidr: '0.0.0.0/0', action: 'allow' };
  isolated.nacls.push({ id: 'acl-open', inbound: [open], outbound: [{ ...open }] });
  V.setAssociation(isolated, 'kl-data-a', 'nacl', 'acl-open');
  V.addNat(isolated, 'kl-data-a');
  V.addRoute(isolated, 'rtb-private', '0.0.0.0/0', 'nat-kl-a');
  const bad = one(isolated, 'app-b', 'internet-host', 443);
  assert.equal(bad.blocked.kind, 'route');
  assert.match(bad.blocked.component, /rtb-isolated/);
  assert.match(bad.blocked.explanation, /public subnet whose route table sends 0\.0\.0\.0\/0 to an internet gateway/);
});

test('gateway endpoint policy: implicit and explicit deny', () => {
  const m = V.preset('private-to-s3-gateway');
  V.byId(m.externals, 's3').request.resourceAccount = '444455556666';
  const r = one(m, 'app-b', 's3', 443);
  assert.equal(r.blocked.kind, 'policy');
  assert.equal(r.blocked.matched, 'no statement allows it (implicit deny)');
  assert.match(r.blocked.explanation, /aws:ResourceAccount = 111122223333 is not met \(this request has 444455556666\)/);
  const m2 = V.preset('private-to-s3-gateway');
  V.byId(m2.gateways, 'vpce-kl-s3').policy.Statement.push({ Sid: 'NoUploads', Effect: 'Deny', Principal: '*', Action: 's3:PutObject', Resource: '*' });
  assert.equal(one(m2, 'app-b', 's3', 443).blocked.matched, 'statement NoUploads (explicit deny)');
  V.setStatementActive(m2, 'vpce-kl-s3', 2, false);
  assert.equal(one(m2, 'app-b', 's3', 443).ok, true, 'statement switched off');
  V.setFullAccess(m, 'vpce-kl-s3', true);
  assert.equal(one(m, 'app-b', 's3', 443).ok, true, 'full-access policy');
  assert.equal(V.evalPolicy(null, { action: 's3:GetObject', resource: '*' }).decision, 'allow');
});

test('interface endpoint: private DNS, its own security group, then the endpoint policy', () => {
  const r = run('kl-3tier', 'app-secrets').legs[0];
  assert.equal(r.ok, true);
  assert.equal(r.steps[0].kind, 'dns');
  assert.match(r.steps[0].matched, /→ 10\.20\.10\.200$/);
  assert.equal(r.steps.find((s) => s.dir === 'request' && s.kind === 'sg' && s.component.includes('kl-vpce-sg')).matched, 'inbound TCP 443 from kl-app-sg');
  assert.equal(r.steps.find((s) => s.kind === 'policy').matched, 'default full-access policy');
  const m = V.preset('kl-3tier');
  V.setGatewayActive(m, 'vpce-kl-secrets', false);
  const r2 = one(m, 'app-a', 'secrets', 443);
  assert.match(r2.steps[0].matched, /15\.206\.0\.10/);
  assert.equal(r2.ok, false);
});

test('blackhole routes, IPv6 egress-only gateways and input errors', () => {
  const m = V.preset('private-to-internet-no-nat');
  V.byId(m.routeTables, 'rtb-private').routes.push({ dest: '0.0.0.0/0', target: 'blackhole' });
  assert.match(one(m, 'app-b', 'internet-host', 443).blocked.matched, /blackhole/);
  const v6 = V.preset('private-to-internet-no-nat');
  v6.gateways.push({ id: 'eigw-kl', type: 'eigw' });
  V.byId(v6.instances, 'app-b').ipv6 = '2001:db8:1234:1a0b::15';
  v6.externals.push({ id: 'v6-host', name: 'IPv6 internet host', kind: 'internet', ip: '203.0.113.60', ipv6: '2001:db8:ffff::50' });
  assert.ok(V.addRoute(v6, 'rtb-private', '::/0', 'eigw-kl').ok);
  assert.equal(one(v6, 'app-b', 'v6-host', 443, { ipv6: true }).blocked.kind, 'sg', 'an IPv4-only 0.0.0.0/0 rule does not cover IPv6');
  assert.ok(V.addSgRule(v6, 'kl-app-sg', 'outbound', { proto: 'all', ports: 'all', peer: '::/0' }).ok);
  V.addNaclRule(v6, 'acl-app', 'outbound', { rule: 130, proto: 'tcp', ports: '443', cidr: '::/0', action: 'allow' });
  V.addNaclRule(v6, 'acl-app', 'inbound', { rule: 130, proto: 'tcp', ports: '1024-65535', cidr: '::/0', action: 'allow' });
  const out = one(v6, 'app-b', 'v6-host', 443, { ipv6: true });
  assert.equal(out.ok, true, out.summary);
  assert.ok(out.steps.some((s) => s.kind === 'eigw'));
  V.setGatewayActive(v6, 'igw-kl', false);
  const inbound = one(v6, 'v6-host', 'app-b', 8080, { ipv6: true });
  assert.equal(inbound.blocked.matched, 'inbound connections blocked');
  const k = V.preset('kl-3tier');
  assert.match(one(k, 'nobody', 'db', 5432).error, /Unknown source/);
  assert.match(one(k, 'db', 'db', 5432).error, /other than the source/);
  assert.match(one(k, 'app-a', 'db', 70000).error, /port/);
  assert.match(one(k, 'phone', 'internet-host', 443).error, /inside the VPC/);
  assert.match(one(k, 's3', 'app-a', 443).error, /cannot start connections/);
});

test('editing helpers validate their input', () => {
  const m = V.preset('kl-3tier');
  assert.match(V.addRoute(m, 'rtb-private', '10.20.0.0/16', 'local').error, /local route/);
  assert.match(V.addRoute(m, 'rtb-private', 'ten', 'igw-kl').error, /not a CIDR/);
  assert.match(V.addRoute(m, 'rtb-private', '0.0.0.0/0', 'vpce-kl-s3').error, /prefix list/);
  assert.match(V.addRoute(m, 'rtb-public', '0.0.0.0/0', 'igw-kl').error, /already has an active route/);
  assert.match(V.addRoute(m, 'rtb-private', '10.20.30.0/24', 'igw-kl').error, /Inside the VPC range/);
  assert.match(V.setRouteActive(m, 'rtb-private', 0, false).error, /local route/);
  assert.match(V.addNaclRule(m, 'acl-app', 'inbound', { rule: 100, proto: 'tcp', ports: '22', cidr: '0.0.0.0/0' }).error, /already has inbound rule 100/);
  assert.match(V.addNaclRule(m, 'acl-app', 'inbound', { rule: 90, proto: 'tcp', ports: 'abc', cidr: '0.0.0.0/0' }).error, /port/);
  assert.match(V.addNaclRule(m, 'acl-app', 'inbound', { rule: 40000, proto: 'tcp', ports: '22', cidr: '0.0.0.0/0' }).error, /1 to 32766/);
  assert.match(V.addSgRule(m, 'kl-app-sg', 'inbound', { proto: 'tcp', ports: '22', peer: 'office' }).error, /CIDR block, a security group/);
  assert.match(V.addNat(V.preset('kl-3tier'), 'kl-nowhere').error, /Unknown subnet/);
  assert.equal(V.cover(['10.20.10.0/24', '10.20.11.0/24']), '10.20.10.0/23');
  assert.equal(V.cover(['10.20.0.0/24', '10.20.1.0/24']), '10.20.0.0/23');
});

test('preset outcomes: kl-3tier, private-to-s3-gateway, private-to-internet-no-nat, internet-to-alb-to-app', () => {
  assert.equal(run('kl-3tier').ok, true);
  const s3 = run('private-to-s3-gateway').legs[0];
  assert.equal(s3.ok, true);
  const route = s3.steps.find((s) => s.kind === 'route' && s.dir === 'request');
  assert.equal(route.matched, 'pl-78a54011 → vpce-kl-s3 (entry 52.219.64.0/22)');
  assert.deepEqual(s3.steps.filter((s) => s.kind === 'policy').map((s) => s.matched), ['statement KiranaLoopBucketsOnly', 'no statement denies it']);
  const nn = V.preset('private-to-internet-no-nat');
  const r = V.traceScenario(nn, V.byId(nn.scenarios, nn.defaultScenario)).legs[0];
  assert.equal(r.query.source, 'app-b');
  assert.equal(V.byId(nn.instances, 'app-b').ip, '10.20.11.15');
  assert.equal(V.byId(nn.subnets, 'kl-app-b').az, 'ap-south-1b');
  assert.equal(r.blocked.kind, 'route');
  assert.equal(r.blocked.component, 'Route table rtb-private (subnet kl-app-b)');
  assert.match(r.blocked.explanation, /There is no 0\.0\.0\.0\/0 route \(to a NAT gateway or an internet gateway\)/);
  const viaEndpoint = one(nn, 'app-b', 's3', 443);
  assert.equal(viaEndpoint.ok, true, 'S3 is reached through the gateway endpoint route instead');
  const two = run('internet-to-alb-to-app');
  assert.equal(two.legs.length, 2);
  assert.ok(two.ok);
  assert.ok(two.legs[0].steps.some((s) => s.kind === 'igw' && s.matched === '192.0.2.10 → 10.20.0.37'));
});

test('preset outcomes: sg-healthcheck-block, missing-route, checkpoint-faults', () => {
  const hc = run('sg-healthcheck-block').legs[0];
  assert.equal(hc.blocked.kind, 'sg');
  assert.equal(hc.blocked.dir, 'request');
  assert.match(hc.blocked.component, /kl-app-sg/);
  assert.match(hc.blocked.explanation, /"TCP 443 from kl-alb-sg" in kl-app-sg matches the source but not TCP 8080/);
  const mr = V.preset('missing-route');
  const r = one(mr, 'app-b', 's3', 443);
  assert.equal(r.blocked.kind, 'route');
  assert.equal(r.blocked.matched, 'no matching route');
  const idx = V.byId(mr.routeTables, 'rtb-private').routes.findIndex((x) => x.dest === 'pl-78a54011');
  assert.ok(V.setRouteActive(mr, 'rtb-private', idx, true).ok);
  assert.equal(one(mr, 'app-b', 's3', 443).ok, true);
  const cp = V.preset('checkpoint-faults');
  const res = V.traceScenario(cp, V.byId(cp.scenarios, cp.defaultScenario));
  assert.equal(res.legs[0].blocked.kind, 'route');
  assert.equal(res.legs[0].blocked.dir, 'reply');
  assert.match(res.legs[0].blocked.explanation, /No route in rtb-public matches 198\.51\.100\.23/);
  assert.equal(res.legs[1].blocked.kind, 'sg');
  assert.match(res.legs[1].blocked.component, /kl-app-sg/);
  V.addRoute(cp, 'rtb-public', '0.0.0.0/0', 'igw-kl');
  V.addSgRule(cp, 'kl-app-sg', 'inbound', { proto: 'tcp', ports: '8080', peer: 'kl-alb-sg' });
  assert.equal(V.traceScenario(cp, V.byId(cp.scenarios, cp.defaultScenario)).ok, true, 'both faults fixed');
});

test('preset outcomes: puzzle-1 and puzzle-2 match their revealed answers', () => {
  const p1 = V.preset('puzzle-1');
  assert.ok(p1.puzzle && p1.puzzle.prompt && p1.puzzle.answer);
  const a = one(p1, 'app-b', 'dynamodb', 443);
  assert.equal(a.blocked.hop, 3);
  assert.equal(a.blocked.dir, 'request');
  assert.match(a.blocked.explanation, /^NACL acl-app outbound rule \* \(deny all\) blocks TCP 443 to 52\.94\.20\.15/);
  assert.match(p1.puzzle.answer, /^Hop 3, on the request: network ACL acl-app/);
  V.addNaclRule(p1, 'acl-app', 'outbound', { rule: 130, proto: 'tcp', ports: '443', cidr: '0.0.0.0/0', action: 'allow' });
  const b = one(p1, 'app-b', 'dynamodb', 443);
  assert.equal(b.blocked.dir, 'reply');
  assert.match(b.blocked.explanation, /^NACL acl-app inbound rule \* \(deny all\) blocks TCP to 1024–65535 from 52\.94\.20\.15/);
  V.addNaclRule(p1, 'acl-app', 'inbound', { rule: 120, proto: 'tcp', ports: '1024-65535', cidr: '0.0.0.0/0', action: 'allow' });
  assert.equal(one(p1, 'app-b', 'dynamodb', 443).ok, true);
  const p2 = V.preset('puzzle-2');
  const res = V.traceScenario(p2, V.byId(p2.scenarios, p2.defaultScenario));
  assert.equal(res.legs[0].ok, true, 'ap-south-1a passes');
  assert.equal(res.legs[1].blocked.hop, 8);
  assert.equal(res.legs[1].blocked.dir, 'reply');
  assert.match(res.legs[1].blocked.explanation, /^NACL acl-app-b outbound rule \* \(deny all\) blocks TCP to 1024–65535 \(the reply to 10\.20\.1\.37 port 27344\)/);
  assert.match(p2.puzzle.answer, /Connection 2, hop 8, on the reply/);
  V.setAssociation(p2, 'kl-app-b', 'nacl', 'acl-app');
  assert.equal(V.traceScenario(p2, V.byId(p2.scenarios, p2.defaultScenario)).ok, true, 'fixed by the association');
});

test('predictions are scored against the first blocked hop', () => {
  const blocked = run('nacl-ephemeral-block');
  assert.equal(V.scorePrediction(blocked, { outcome: 'fail', where: 'nacl', dir: 'reply' }).correct, true);
  const wrongWhere = V.scorePrediction(blocked, { outcome: 'fail', where: 'sg' });
  assert.equal(wrongWhere.correct, false);
  assert.equal(wrongWhere.outcomeCorrect, true);
  assert.match(wrongWhere.text, /a network ACL on the reply/);
  assert.equal(V.scorePrediction(blocked, { outcome: 'pass' }).correct, false);
  assert.equal(V.scorePrediction(run('kl-3tier'), { outcome: 'pass' }).correct, true);
  assert.equal(V.category({ kind: 'nat' }), 'gateway');
});

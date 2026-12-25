// Unit tests for the CIDR planner logic (src/widgets/cidr.js): real calculations, checked against the AWS rules
// on https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html and .../vpc-cidr-blocks.html.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Cidr = require('../../src/widgets/cidr.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

test('parses and formats IPv4 and IPv6 CIDR blocks', () => {
  assert.equal(Cidr.toString('10.20.0.0/16'), '10.20.0.0/16');
  const c = Cidr.parse('100.68.0.18/18');
  assert.equal(c.canonical, false, 'host bits set');
  assert.equal(Cidr.toString(c), '100.68.0.0/18', 'AWS canonical form');
  assert.equal(Cidr.toString('2001:0db8:1234:1a00:0000:0000:0000:0000/56'), '2001:db8:1234:1a00::/56');
  assert.equal(Cidr.formatIp(6, Cidr.parseIp('2001:db8:0:0:1:0:0:1').n), '2001:db8::1:0:0:1', 'RFC 5952: first longest zero run');
  assert.equal(Cidr.formatIp(6, Cidr.parseIp('2001:db8:0:1:1:1:1:1').n), '2001:db8:0:1:1:1:1:1', 'a single zero group stays');
  assert.equal(Cidr.formatIp(6, Cidr.parseIp('::').n), '::');
  assert.equal(Cidr.formatIp(6, Cidr.parseIp('::ffff:10.20.0.1').n), '::ffff:a14:1');
  for (const bad of ['10.20.0.0', '10.20.0/16', '256.0.0.0/8', '10.020.0.0/16', '10.20.0.0/33', '2001:db8::1::/64', 'kl-vpc', '']) {
    assert.throws(() => Cidr.parse(bad), /./, bad);
  }
  assert.throws(() => Cidr.parse('10.20.0.0'), /prefix length/);
});

test('reserved addresses: a /24 has 251 usable, a /28 has 11, a /16 has 65,531', () => {
  const s = Cidr.info('10.20.10.0/24');
  assert.equal(s.total, 256);
  assert.equal(s.usable, 251);
  assert.deepEqual(s.reserved.map((r) => r.ip), ['10.20.10.0', '10.20.10.1', '10.20.10.2', '10.20.10.3', '10.20.10.255']);
  assert.deepEqual(s.reserved.map((r) => r.role), ['network', 'router', 'dns', 'future', 'broadcast']);
  assert.equal(s.first, '10.20.10.4');
  assert.equal(s.lastUsable, '10.20.10.254');
  assert.equal(s.mask, '255.255.255.0');
  const t = Cidr.info('10.20.0.16/28');
  assert.equal(t.total, 16);
  assert.equal(t.usable, 11);
  assert.deepEqual(t.reserved.map((r) => r.ip), ['10.20.0.16', '10.20.0.17', '10.20.0.18', '10.20.0.19', '10.20.0.31']);
  assert.equal(Cidr.info('10.20.0.0/16').usable, 65531);
  assert.match(Cidr.reserved('10.20.0.0/24', { vpc: '10.20.0.0/16' })[2].label, /Amazon DNS server/);
});

test('IPv6 subnets also lose five addresses', () => {
  const s = Cidr.info('2001:db8:1234:1a00::/64');
  assert.deepEqual(s.reserved.map((r) => r.ip), ['2001:db8:1234:1a00::', '2001:db8:1234:1a00::1', '2001:db8:1234:1a00::2', '2001:db8:1234:1a00::3', '2001:db8:1234:1a00:ffff:ffff:ffff:ffff']);
  assert.equal(s.usable, (1n << 64n) - 5n);
});

test('VPC size limits: IPv4 /16 to /28, IPv6 /44 to /60 in /4 steps', () => {
  assert.ok(Cidr.checkVpc('10.20.0.0/16').ok);
  const big = Cidr.checkVpc('10.0.0.0/15');
  assert.equal(big.ok, false);
  assert.match(big.errors[0], /at most a \/16/);
  assert.ok(Cidr.checkVpc('10.20.0.0/28').ok);
  assert.match(Cidr.checkVpc('10.20.0.0/29').errors[0], /\/28 \(16 addresses\) or larger/);
  for (const bad of ['127.0.0.0/16', '169.254.0.0/16', '224.0.0.0/16', '0.0.0.0/16']) assert.equal(Cidr.checkVpc(bad).ok, false, bad);
  const docker = Cidr.checkVpc('172.17.0.0/16');
  assert.ok(docker.ok);
  assert.match(docker.warnings.join(' '), /172\.17\.0\.0\/16/);
  assert.match(Cidr.checkVpc('172.31.0.0/16').notes.join(' '), /default VPC/);
  assert.match(Cidr.checkVpc('52.10.0.0/16').warnings.join(' '), /publicly routable/);
  assert.ok(Cidr.checkVpc('2001:db8:1234:1a00::/56').ok);
  assert.ok(Cidr.checkVpc('2001:db8:1230::/44').ok);
  assert.equal(Cidr.checkVpc('2001:db8:1234:1a00::/64').ok, false);
  assert.equal(Cidr.checkVpc('2001:db8:1234:1a00::/58').ok, false);
  assert.match(Cidr.checkVpc('10.20.0.5/16').warnings[0], /10\.20\.0\.0\/16/);
});

test('subnet size limits: IPv4 /16 to /28 inside the VPC, IPv6 /44 to /64 in /4 steps', () => {
  assert.ok(Cidr.checkSubnet('10.20.0.0/28', '10.20.0.0/16').ok);
  assert.equal(Cidr.checkSubnet('10.20.0.0/29', '10.20.0.0/16').ok, false);
  assert.match(Cidr.checkSubnet('10.21.0.0/24', '10.20.0.0/16').errors[0], /not inside/);
  assert.ok(Cidr.checkSubnet('2001:db8:1234:1a05::/64', '2001:db8:1234:1a00::/56').ok);
  assert.ok(Cidr.checkSubnet('2001:db8:1234:1a00::/60', '2001:db8:1234:1a00::/56').ok);
  assert.equal(Cidr.checkSubnet('2001:db8:1234:1a00::/62', '2001:db8:1234:1a00::/56').ok, false);
  assert.equal(Cidr.checkSubnet('2001:db8:1234:1a00::/68', '2001:db8:1234:1a00::/56').ok, false);
  assert.equal(Cidr.checkSubnet('10.20.0.0/24', '2001:db8:1234:1a00::/56').ok, false);
});

test('RFC 1918 and RFC 6598 checks', () => {
  assert.equal(Cidr.classify('10.20.0.0/16').kind, 'rfc1918');
  assert.ok(Cidr.isRfc1918('172.31.0.0/16'));
  assert.ok(Cidr.isRfc1918('192.168.40.0/22'));
  assert.equal(Cidr.isRfc1918('172.32.0.0/16'), false);
  assert.equal(Cidr.classify('172.32.0.0/16').kind, 'public');
  assert.ok(Cidr.isRfc6598('100.64.0.0/16'));
  assert.equal(Cidr.isRfc6598('100.128.0.0/16'), false);
  assert.equal(Cidr.classify('203.0.113.0/24').kind, 'documentation');
  assert.equal(Cidr.classify('10.0.0.0/7').kind, 'mixed');
  assert.equal(Cidr.classify('2001:db8::/32').kind, 'documentation');
});

test('overlaps: adjacent blocks do not overlap, contained blocks do', () => {
  assert.equal(Cidr.overlaps('10.20.0.0/16', '10.21.0.0/16'), false);
  assert.equal(Cidr.relation('10.20.0.0/16', '10.21.0.0/16'), 'adjacent');
  assert.equal(Cidr.relation('10.20.0.0/24', '10.20.1.0/24'), 'adjacent');
  assert.equal(Cidr.overlaps('10.20.0.0/24', '10.20.1.0/24'), false);
  assert.equal(Cidr.overlaps('10.20.0.0/16', '10.20.128.0/17'), true);
  assert.equal(Cidr.relation('10.20.0.0/16', '10.20.128.0/17'), 'contains');
  assert.equal(Cidr.relation('10.20.128.0/17', '10.20.0.0/16'), 'inside');
  assert.equal(Cidr.relation('10.20.0.0/16', '10.20.0.0/16'), 'same');
  assert.equal(Cidr.relation('10.20.0.0/16', '10.40.0.0/16'), 'disjoint');
  assert.equal(Cidr.overlaps('192.168.0.0/16', '192.168.40.0/22'), true);
  assert.equal(Cidr.overlaps('10.20.0.0/16', '2001:db8::/32'), false);
  assert.ok(Cidr.contains('10.20.0.0/16', '10.20.11.15'));
  assert.equal(Cidr.contains('10.20.10.0/24', '10.20.11.15'), false);
  const r = Cidr.findOverlaps([
    { label: 'kl-vpc', cidr: '10.20.0.0/16' },
    { label: 'Distributor', cidr: '10.20.128.0/17' },
    { label: 'Next VPC', cidr: '10.21.0.0/16' },
    { label: 'Warehouse', cidr: '192.168.40.0/22' },
    { label: 'Typo', cidr: '10.300.0.0/16' }
  ]);
  assert.equal(r.overlapCount, 1);
  const bad = r.pairs.find((p) => p.overlap);
  assert.deepEqual([bad.a, bad.b, bad.relation], ['kl-vpc', 'Distributor', 'contains']);
  const adj = r.pairs.find((p) => !p.overlap);
  assert.deepEqual([adj.a, adj.b, adj.relation], ['kl-vpc', 'Next VPC', 'adjacent']);
  assert.match(adj.text, /do not overlap/);
  assert.equal(r.invalid.length, 1);
});

test('kl-vpc preset: the six subnets of contract section 15', () => {
  const p = Cidr.plan(Cidr.presetPlanOptions(Cidr.preset('kl-vpc')));
  assert.ok(p.ok, p.errors.join('; '));
  assert.deepEqual(p.subnets.map((s) => [s.name, s.az, s.cidr]), [
    ['kl-public-a', 'ap-south-1a', '10.20.0.0/24'], ['kl-public-b', 'ap-south-1b', '10.20.1.0/24'],
    ['kl-app-a', 'ap-south-1a', '10.20.10.0/24'], ['kl-app-b', 'ap-south-1b', '10.20.11.0/24'],
    ['kl-data-a', 'ap-south-1a', '10.20.20.0/24'], ['kl-data-b', 'ap-south-1b', '10.20.21.0/24']
  ]);
  assert.ok(p.subnets.every((s) => s.usable === 251 && s.reserved.length === 5));
  assert.equal(p.freeTotal, 65536 - 6 * 256);
  assert.ok(p.free.includes('10.20.128.0/17'));
  assert.ok(p.free.includes('10.20.2.0/23'));
});

test('small-vpc preset: nine subnets from a /24 are /28s with 11 usable each', () => {
  const p = Cidr.plan(Cidr.presetPlanOptions(Cidr.preset('small-vpc')));
  assert.ok(p.ok, p.errors.join('; '));
  assert.equal(p.subnets.length, 9);
  assert.equal(p.prefix, 28);
  assert.ok(p.subnets.every((s) => s.prefix === 28 && s.usable === 11));
  assert.equal(p.subnets[0].cidr, '10.20.0.0/28');
  assert.equal(p.subnets[8].cidr, '10.20.0.128/28');
  assert.deepEqual(p.subnets.map((s) => s.az).slice(0, 3), ['ap-south-1a', 'ap-south-1b', 'ap-south-1c']);
  assert.match(p.warnings.join(' '), /private \(app\)" needs 200 addresses per subnet, but a \/28 has only 11 usable/);
  assert.deepEqual(p.free, ['10.20.0.144/28', '10.20.0.160/27', '10.20.0.192/26']);
  assert.equal(p.freeTotal, 112);
  const hosts = Cidr.plan({ ...Cidr.presetPlanOptions(Cidr.preset('small-vpc')), mode: 'hosts' });
  assert.equal(hosts.ok, false, 'three /24 app subnets cannot fit in a /24');
});

test('equal split is aligned and inside the VPC', () => {
  const p = Cidr.plan({ vpc: '10.0.0.0/16', azs: Cidr.azNames('ap-south-1', 2), tiers: [{ name: 'public' }, { name: 'private' }, { name: 'isolated' }], mode: 'equal', prefix: 'auto' });
  assert.ok(p.ok);
  assert.equal(p.prefix, 19);
  assert.deepEqual(p.subnets.map((s) => s.cidr), ['10.0.0.0/19', '10.0.32.0/19', '10.0.64.0/19', '10.0.96.0/19', '10.0.128.0/19', '10.0.160.0/19']);
  for (const s of p.subnets) {
    const c = Cidr.parse(s.cidr);
    assert.equal(c.n % Cidr.size(c), 0n, s.cidr + ' aligned');
    assert.ok(Cidr.contains('10.0.0.0/16', s.cidr));
  }
  for (let i = 0; i < p.subnets.length; i += 1) for (let j = i + 1; j < p.subnets.length; j += 1) assert.equal(Cidr.overlaps(p.subnets[i].cidr, p.subnets[j].cidr), false);
});

test('split by host count: smallest subnet that fits, largest first, aligned', () => {
  assert.equal(Cidr.prefixForHosts(0), 28);
  assert.equal(Cidr.prefixForHosts(11), 28);
  assert.equal(Cidr.prefixForHosts(12), 27);
  assert.equal(Cidr.prefixForHosts(251), 24);
  assert.equal(Cidr.prefixForHosts(252), 23);
  assert.equal(Cidr.prefixForHosts(65531), 16);
  assert.equal(Cidr.prefixForHosts(65532), null);
  const p = Cidr.plan({ vpc: '10.30.0.0/20', azs: ['ap-south-1a', 'ap-south-1b'], tiers: [{ name: 'db', hosts: 20 }, { name: 'web', hosts: 500 }, { name: 'app', hosts: 200 }], mode: 'hosts' });
  assert.ok(p.ok, p.errors.join('; '));
  assert.deepEqual(p.subnets.map((s) => s.name + ' ' + s.cidr), [
    'db-a 10.30.6.0/27', 'db-b 10.30.6.32/27', 'web-a 10.30.0.0/23', 'web-b 10.30.2.0/23', 'app-a 10.30.4.0/24', 'app-b 10.30.5.0/24'
  ]);
  for (const s of p.subnets) { const c = Cidr.parse(s.cidr); assert.equal(c.n % Cidr.size(c), 0n); }
  assert.ok(p.subnets.every((s) => s.usable >= ({ db: 20, web: 500, app: 200 })[s.tier]));
});

test('plan errors explain what does not fit', () => {
  const tiers3 = [{ name: 'public' }, { name: 'private' }, { name: 'isolated' }];
  const azs3 = Cidr.azNames('ap-south-1', 3);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/24', azs: azs3, tiers: tiers3, mode: 'equal', prefix: 26 }).errors[0], /need 576 addresses/);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/27', azs: azs3, tiers: tiers3, mode: 'equal', prefix: 'auto' }).errors[0], /do not fit/);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/16', azs: ['ap-south-1a'], tiers: [{ name: 'app', start: '10.20.10.128' }], mode: 'equal', prefix: 24 }).errors[0], /use 10\.20\.10\.0 or 10\.20\.11\.0/);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/16', azs: ['ap-south-1a', 'ap-south-1b'], tiers: [{ name: 'app', start: '10.20.255.0' }], mode: 'equal', prefix: 24 }).errors[0], /outside the VPC/);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/16', azs: ['ap-south-1a'], tiers: [{ name: 'a', start: '10.20.0.0' }, { name: 'b', start: '10.20.0.0' }], mode: 'equal', prefix: 24 }).errors[0], /overlaps/);
  assert.match(Cidr.plan({ vpc: '10.20.0.0/24', azs: ['ap-south-1a'], tiers: [{ name: 'big', hosts: 1000 }], mode: 'hosts' }).errors[0], /larger than the \/24 VPC/);
  assert.equal(Cidr.plan({ vpc: '10.0.0.0/8', azs: ['ap-south-1a'], tiers: [{ name: 'x' }] }).ok, false);
});

test('IPv6: /64 subnets from a /56 by index', () => {
  assert.equal(Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 0), '2001:db8:1234:1a00::/64');
  assert.equal(Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 1), '2001:db8:1234:1a01::/64');
  assert.equal(Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 10), '2001:db8:1234:1a0a::/64');
  assert.equal(Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 255), '2001:db8:1234:1aff::/64');
  assert.throws(() => Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 256), /out of range/);
  assert.throws(() => Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', -1), /out of range/);
  assert.throws(() => Cidr.ipv6Subnet('2001:db8:1234:1a00::/56', 1.5), /whole number/);
  assert.throws(() => Cidr.ipv6Subnet('10.20.0.0/16', 0), /IPv6 block/);
  assert.equal(Cidr.ipv6Count('2001:db8:1234:1a00::/56'), 256n);
  const p = Cidr.plan(Cidr.presetPlanOptions(Cidr.preset('ipv6-dual-stack')));
  assert.ok(p.ok, p.errors.join('; '));
  assert.deepEqual(p.subnets.map((s) => s.ipv6), ['00', '01', '02', '03', '04', '05'].map((x) => `2001:db8:1234:1a${x}::/64`));
  assert.match(Cidr.planCsv(p).split('\r\n')[0], /IPv6 CIDR$/);
  const tooMany = Cidr.plan({ ...Cidr.presetPlanOptions(Cidr.preset('ipv6-dual-stack')), ipv6: { cidr: '2001:db8:1234:1a00::/56', start: 252 } });
  assert.match(tooMany.errors[0], /do not fit/);
});

test('binary view shows where the network bits end', () => {
  const b = Cidr.binary('10.20.0.0/16');
  assert.equal(b.network, '0000101000010100');
  assert.equal(b.host, '0000000000000000');
  assert.equal(b.groups.join('.'), '00001010.00010100.00000000.00000000');
  assert.equal(Cidr.binary('10.20.11.15').groups.join('.'), '00001010.00010100.00001011.00001111');
  assert.equal(Cidr.binary('2001:db8:1234:1a00::/56').network.length, 56);
});

test('CSV export quotes cells that need it', () => {
  const p = Cidr.plan(Cidr.presetPlanOptions(Cidr.preset('kl-vpc')));
  const lines = Cidr.planCsv(p).trim().split('\r\n');
  assert.equal(lines[0], 'Subnet,AZ,Tier,CIDR,Usable addresses,Reserved addresses');
  assert.equal(lines[1], 'kl-public-a,ap-south-1a,public,10.20.0.0/24,251,10.20.0.0 network; 10.20.0.1 router; 10.20.0.2 dns; 10.20.0.3 future; 10.20.0.255 broadcast');
  assert.equal(lines.length, 7);
  assert.equal(Cidr.toCsv(['a', 'b'], [['x,y', 'say "hi"']]), 'a,b\r\n"x,y","say ""hi"""\r\n');
});

test('free blocks and non-overlapping suggestions', () => {
  assert.deepEqual(Cidr.freeBlocks('10.0.0.0/24', ['10.0.0.0/26']).map(Cidr.toString), ['10.0.0.64/26', '10.0.0.128/25']);
  assert.equal(Cidr.suggest(16, ['10.0.0.0/16']), '10.1.0.0/16');
  assert.equal(Cidr.suggest(16, ['10.20.0.0/16', '10.21.0.0/16', '10.20.128.0/17'], { after: '10.20.0.0/16' }), '10.22.0.0/16');
  assert.equal(Cidr.firstFit('10.20.0.0/24', 26, ['10.20.0.0/26', '10.20.0.128/26']).n, Cidr.parse('10.20.0.64/26').n);
});

test('every catalogue preset is implemented and plans cleanly', () => {
  const ids = Object.keys(CATALOG['cidr-planner'].presets);
  assert.ok(ids.length >= 4);
  for (const id of ids) {
    assert.ok(Cidr.presets[id], 'preset ' + id);
    const p = Cidr.plan(Cidr.presetPlanOptions(Cidr.preset(id)));
    assert.ok(p.ok, id + ': ' + p.errors.join('; '));
  }
  const ov = Cidr.preset('overlap-onprem');
  const r = Cidr.findOverlaps([{ label: 'kl-vpc', cidr: ov.vpc }].concat(ov.others));
  assert.equal(r.overlapCount, 1, 'the distributor range overlaps kl-vpc');
  const kl = Cidr.preset('kl-vpc');
  assert.equal(Cidr.findOverlaps([{ label: 'kl-vpc', cidr: kl.vpc }].concat(kl.others)).overlapCount, 0);
});

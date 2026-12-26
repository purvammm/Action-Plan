// Unit tests for the DynamoDB access-pattern modeller logic (src/widgets/ddb-model.js): capacity maths from the
// documented 4 KB / 1 KB rules, item sizes, Query vs Scan planning for every kl-orders lab pattern, filters that do
// not reduce consumed capacity, sparse GSI membership, GSI write amplification, 1 MB pages, partition skew and presets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const D = require('../../src/widgets/ddb-model.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

const KB = 1024;
const find = (a, id) => a.patterns.find((p) => p.id === id);
const writeOf = (a, id) => a.writes.find((w) => w.id === id);

test('read units: 4 KB blocks, 1 strong, 0.5 eventual, 2 transactional (documented examples)', () => {
  assert.equal(D.readUnits(4.5 * KB, 'strong'), 2);
  assert.equal(D.readUnits(4.5 * KB, 'eventual'), 1);
  assert.equal(D.readUnits(4.5 * KB, 'transactional'), 4);
  assert.equal(D.readUnits(3500, 'strong'), 1); // a 3,500-byte item costs the same as 4 KB
  assert.equal(D.readUnits(8 * KB, 'strong'), 2);
  assert.equal(D.readUnits(8 * KB, 'eventual'), 1);
  assert.equal(D.readUnits(8 * KB, 'transactional'), 4);
  assert.equal(D.readUnits(10 * KB, 'strong'), 3); // 10 KB rounds to 12 KB
  assert.equal(D.readUnits(40.8 * KB, 'strong'), 11); // a Query of 40.8 KB rounds to 44 KB
  assert.equal(D.readUnits(0, 'eventual'), 0.5); // reading a missing item still consumes capacity
});

test('write units: 1 KB blocks, doubled for transactions; GSI amplification; 400 KB limit', () => {
  assert.equal(D.writeUnits(3.5 * KB), 4);
  assert.equal(D.writeUnits(500), 1);
  assert.equal(D.writeUnits(1.6 * KB), 2);
  assert.equal(D.writeUnits(2 * KB), 2);
  assert.equal(D.writeUnits(2 * KB, true), 4);
  assert.equal(D.writeUnits(500, true), 2);
  const r = D.requestUnits({ kind: 'write', bytes: 900, gsis: [{ entryBytes: 300, change: 'put' }, { entryBytes: 1500, change: 'key' }, { entryBytes: 800, change: 'none' }] });
  assert.equal(r.table, 1);
  assert.equal(r.index, 1 + 2 * 2); // a new index entry is one write; an index key change is a delete and a put
  assert.equal(r.units, 6);
  assert.equal(D.requestUnits({ kind: 'write', bytes: 3.5 * KB, transactional: true }).units, 8);
  assert.equal(D.requestUnits({ kind: 'read', bytes: 4.5 * KB, mode: 'strong' }).units, 2);
  assert.equal(D.requestUnits({ kind: 'write', bytes: 401 * KB }).overLimit, true);
  assert.equal(D.requestUnits({ kind: 'write', bytes: 400 * KB }).overLimit, false);
  assert.equal(D.LIMITS.itemMaxBytes, 400 * KB);
  assert.equal(D.LIMITS.partitionRcu, 3000);
  assert.equal(D.LIMITS.partitionWcu, 1000);
});

test('item size follows the documented rules (names + values, numbers, lists and maps, UTF-8)', () => {
  assert.equal(D.itemBytes({ a: 'abc' }), 4);
  assert.equal(D.itemBytes({ n: 1840 }), 1 + 3); // significant digits 184: 2 bytes + 1
  assert.equal(D.numberBytes(0.5), 2);
  assert.equal(D.numberBytes(1234567), 5);
  assert.equal(D.utf8Bytes('₹'), 3);
  assert.equal(D.itemBytes({ l: [1, 'ab'] }), 1 + 3 + (2 + 1) + (2 + 1));
  assert.equal(D.itemBytes({ m: { q: 2 } }), 1 + 3 + (1 + 2 + 1));
  assert.equal(D.itemBytes({ ok: true, x: null }), 3 + 2);
});

test('every catalogue preset exists and validates without errors', () => {
  const ids = Object.keys(CATALOG['ddb-modeller'].presets);
  assert.deepEqual(ids.slice().sort(), D.presets.slice().sort());
  for (const id of ids) {
    const a = D.analyse(D.preset(id));
    assert.deepEqual(a.issues.filter((x) => x.level === 'error'), [], id);
    for (const p of a.patterns) assert.ok(p.steps.length >= 2 && p.op && p.request, id + '/' + p.id + ' explains itself');
  }
  const blank = D.analyse(D.preset('blank'));
  assert.equal(blank.sample.items.length, 0);
  assert.equal(blank.patterns.length, 0);
});

test('kl-orders sample items use the contract keys (section 15)', () => {
  const a = D.analyse(D.preset('kl-orders'));
  const items = a.sample.items;
  const order = items.find((i) => i.orderId === 'ORD-2026-000187');
  assert.equal(order.PK, 'STORE#ST-PUN-0042');
  assert.equal(order.SK, 'ORDER#2026-12-23#ORD-2026-000187');
  assert.equal(order.GSI1PK, 'ORDER#ORD-2026-000187');
  assert.equal(order.GSI1SK, 'ORDER');
  assert.ok(items.some((i) => i.PK === 'STORE#ST-PUN-0042' && i.SK === 'PROFILE' && i.storeName));
  const atta = items.find((i) => i.PK === 'STORE#ST-PUN-0042' && i.SK === 'STOCK#PR-ATTA-5KG');
  assert.ok(atta && atta.qty >= atta.reorderLevel && atta.GSI2PK === undefined);
  const toor = items.find((i) => i.PK === 'STORE#ST-PUN-0042' && i.SK === 'STOCK#PR-TOOR-1KG');
  assert.equal(toor.GSI2PK, 'LOWSTOCK#ST-PUN-0042');
  assert.ok(/^ST-(PUN|HYD|BLR)-\d{4}$/.test(order.storeId));
  for (const it of items) assert.ok(D.itemBytes(it) < D.LIMITS.itemMaxBytes);
});

test('Query vs Scan: all six kl-orders lab patterns are a GetItem or a Query with no filter', () => {
  const a = D.analyse(D.preset('kl-orders'));
  const expect = {
    'store-profile': ['GetItem', 'table'],
    'orders-by-date': ['Query', 'table'],
    'order-by-id': ['Query', 'GSI1'],
    'stock-list': ['Query', 'table'],
    'stock-item': ['GetItem', 'table'],
    'low-stock': ['Query', 'GSI2']
  };
  for (const [id, [op, index]] of Object.entries(expect)) {
    const p = find(a, id);
    assert.equal(p.op, op, id);
    assert.equal(p.index, index, id);
    assert.ok(!p.flags.includes('scan') && !p.flags.includes('filter') && !p.flags.includes('mixed'), id + ' flags ' + p.flags);
    assert.ok(p.itemsReturned >= 1, id + ' returns items');
  }
  const byDate = find(a, 'orders-by-date');
  assert.deepEqual(byDate.sk, { op: 'between', value: 'ORDER#2026-12-01', value2: 'ORDER#2026-12-23~' });
  assert.equal(byDate.itemsRead, byDate.itemsReturned);
  assert.equal(find(a, 'stock-list').sk.op, 'begins_with');
  assert.equal(find(a, 'stock-list').itemsReturned, 12);
  const one = find(a, 'stock-item');
  assert.equal(one.rcu, 1); // strongly consistent GetItem of an item under 4 KB
  const low = find(a, 'low-stock');
  assert.ok(low.sparse, 'the qty < reorderLevel condition is answered by sparse membership');
  assert.ok(low.returned.every((e) => e.qty < e.reorderLevel));
  // Query cost: the read sizes are summed, then rounded up to 4 KB
  assert.equal(byDate.rcu, D.readUnits(byDate.bytesRead, 'eventual'));
});

test('Scan detection: the status-keyed table loses the store and order-ID patterns', () => {
  const a = D.analyse(D.preset('hot-partition'));
  assert.equal(find(a, 'orders-by-status').op, 'Query');
  for (const id of ['orders-by-date', 'order-by-id']) {
    const p = find(a, id);
    assert.equal(p.op, 'Scan', id);
    assert.ok(p.flags.includes('scan') && p.flags.includes('filter'), id);
    assert.equal(p.itemsRead, a.sample.items.length, 'a Scan reads every item');
    assert.ok(p.projected.pages > 100 && p.rcuProjected > p.rcu, 'the projected Scan reads many 1 MB pages');
  }
  assert.ok(find(a, 'order-by-id').itemsReturned === 1);
});

test('a filter on a non-key attribute does not reduce consumed read units', () => {
  const m = D.preset('kl-orders');
  m.patterns.push({ id: 'placed', name: 'Placed orders for a store', entity: 'order', consistency: 'eventual', perSec: 1,
    where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'orderDate', op: 'between', value: '2026-12-01', value2: '2026-12-23' }, { attr: 'status', op: 'eq', value: 'PLACED' }] });
  const a = D.analyse(m);
  const f = find(a, 'placed'), plain = find(a, 'orders-by-date');
  assert.equal(f.op, 'Query');
  assert.ok(f.flags.includes('filter'));
  assert.equal(f.rcu, plain.rcu);
  assert.equal(f.itemsRead, plain.itemsRead);
  assert.ok(f.itemsReturned < f.itemsRead);
  assert.ok(f.returned.every((e) => e.status === 'PLACED'));
});

test('checkpoint: both new patterns need a Scan until the model solution is applied', () => {
  const m = D.preset('checkpoint-new-patterns');
  const before = D.analyse(m);
  assert.equal(find(before, 'dist-deliveries').op, 'Scan');
  assert.equal(find(before, 'store-slots').op, 'Scan');
  const solved = D.solve(m);
  assert.ok(solved.gsis.some((g) => g.name === 'GSI3'));
  const after = D.analyse(solved);
  assert.deepEqual(after.issues.filter((x) => x.level === 'error'), []);
  const d = find(after, 'dist-deliveries'), s = find(after, 'store-slots');
  assert.equal(d.op, 'Query');
  assert.equal(d.index, 'GSI3');
  assert.equal(s.op, 'Query');
  assert.equal(s.index, 'table');
  assert.deepEqual(s.sk, { op: 'begins_with', value: 'SLOT#2026-12-24#' });
  for (const p of [d, s]) assert.deepEqual(p.flags, [], p.id);
  assert.equal(d.itemsReturned, find(before, 'dist-deliveries').itemsReturned);
  assert.equal(s.itemsReturned, 3);
  for (const id of ['store-profile', 'orders-by-date', 'order-by-id', 'stock-list', 'stock-item', 'low-stock']) assert.notEqual(find(after, id).op, 'Scan', id);
  assert.equal(find(D.analyse(m), 'store-slots').op, 'Scan', 'solve() does not change the original model');
});

test('sparse index membership: GSI2 holds exactly the stock items below their reorder level', () => {
  const a = D.analyse(D.preset('kl-orders'));
  const stock = a.sample.items.filter((i) => i.type === 'STOCK');
  const low = stock.filter((i) => i.qty < i.reorderLevel);
  const gsi2 = a.data.indexes.GSI2;
  assert.equal(gsi2.length, low.length);
  assert.ok(gsi2.length > 0 && gsi2.length < stock.length);
  assert.ok(gsi2.every((e) => e.qty < e.reorderLevel && e.GSI2PK.startsWith('LOWSTOCK#')));
  assert.ok(a.sample.items.filter((i) => i.type !== 'STOCK').every((i) => i.GSI2PK === undefined));
  // INCLUDE projection: keys plus productName, qty, reorderLevel only
  assert.deepEqual(Object.keys(gsi2[0]).sort(), ['GSI2PK', 'GSI2SK', 'PK', 'SK', 'productName', 'qty', 'reorderLevel'].sort());
  // without the sparse condition every stock item would be in the index and the pattern would need a filter
  const m = D.preset('kl-orders');
  delete m.entities.find((e) => e.id === 'stock').sparse;
  const b = D.analyse(m);
  assert.equal(b.data.indexes.GSI2.length, stock.length);
  const lowB = find(b, 'low-stock');
  assert.ok(lowB.flags.includes('filter'));
});

test('GSI write amplification and key changes', () => {
  const a = D.analyse(D.preset('kl-orders'));
  const put = writeOf(a, 'new-order');
  assert.equal(put.table, 1);
  assert.equal(put.gsi.GSI1, 1); // the new order also lands in GSI1
  assert.equal(put.gsi.GSI2, 0);
  assert.equal(put.wcu, 2);
  const packed = writeOf(a, 'order-packed');
  assert.equal(packed.table, 1);
  assert.equal(packed.gsi.GSI1, 1); // ALL projection: a projected attribute changed, one index write
  const dec = writeOf(a, 'stock-decrement');
  assert.ok(dec.gsi.GSI2 > 0 && dec.gsi.GSI2 < 1, 'only items in or entering the sparse index cost an index write');
  assert.ok(dec.gsiKinds.GSI2.put > 0, 'some items enter the low-stock index');
  const h = D.analyse(D.preset('hot-partition'));
  const move = writeOf(h, 'order-packed');
  assert.equal(move.table, 2); // the status is in the partition key: delete + put
  assert.ok(move.flags.includes('key-change'));
  const m = D.preset('kl-orders');
  m.writes[0].transactional = true;
  assert.equal(writeOf(D.analyse(m), 'new-order').table, 2);
});

test('GSIs are eventually consistent only; missing projections force extra reads', () => {
  const m = D.preset('kl-orders');
  m.patterns.find((p) => p.id === 'order-by-id').consistency = 'strong';
  const a = D.analyse(m);
  const p = find(a, 'order-by-id');
  assert.equal(p.index, 'GSI1');
  assert.ok(p.flags.includes('gsi-consistency'));
  assert.equal(p.rcu, 0.5);
  // KEYS_ONLY GSI2: reading the attributes again costs more than querying the store partition with a filter
  const k = D.preset('kl-orders');
  k.gsis.find((g) => g.name === 'GSI2').projection = 'KEYS_ONLY';
  const low = find(D.analyse(k), 'low-stock');
  assert.equal(low.index, 'table');
  assert.ok(low.flags.includes('filter'));
  assert.ok(low.candidates.find((c) => c.index === 'GSI2').fetch > 0);
  // when only the GSI can answer, the missing projection is flagged and paid for with BatchGetItem reads
  const s = D.solve(D.preset('checkpoint-new-patterns'));
  const full = find(D.analyse(s), 'dist-deliveries');
  s.gsis.find((g) => g.name === 'GSI3').include = ['storeId', 'status', 'totalInr', 'deliveryDate'];
  const part = find(D.analyse(s), 'dist-deliveries');
  assert.equal(part.index, 'GSI3');
  assert.ok(part.flags.includes('fetch'));
  assert.ok(part.rcu > full.rcu && part.fetchRcu > 0);
});

test('1 MB pages: a Query or Scan stops a page at 1 MB', () => {
  const big = Array.from({ length: 7 }, () => ({ _bytes: 300 * KB }));
  const pages = D.paginate(big);
  assert.deepEqual(pages.map((p) => p.count), [3, 3, 1]);
  assert.equal(D.paginate([]).length, 1);
});

test('skew: the status key puts every new order in one hot partition; kl-orders spreads writes', () => {
  const h = D.analyse(D.preset('hot-partition'));
  const table = h.skew.indexes.find((x) => x.index === 'table');
  const placed = table.rows.find((r) => r.key === 'STATUS#PLACED');
  assert.ok(placed.wcu > D.LIMITS.partitionWcu, 'STATUS#PLACED takes ' + placed.wcu);
  assert.ok(placed.hot);
  assert.ok(h.skew.warnings.some((w) => w.key === 'STATUS#PLACED'));
  assert.equal(table.items[0].key, 'STATUS#DELIVERED', 'most items sit in another partition: items and writes are skewed differently');
  const k = D.analyse(D.preset('kl-orders'));
  assert.deepEqual(k.skew.warnings, []);
  const top = k.skew.indexes.find((x) => x.index === 'table').rows[0];
  assert.equal(top.key, 'STORE#ST-PUN-0042');
  assert.ok(top.wcu < D.LIMITS.partitionWcu && top.rcu < D.LIMITS.partitionRcu);
  const dist = D.keyDistribution('STATUS#{status}', (a) => ({ kind: 'fixed', value: 'PLACED' }));
  assert.deepEqual(dist.named, [{ key: 'STATUS#PLACED', share: 1 }]);
  const stores = D.keyDistribution('STORE#{storeId}', () => ({ kind: 'pool', size: 25000, hot: { 'ST-PUN-0042': 5 } }));
  assert.ok(Math.abs(stores.named[0].share - 5 / 25004) < 1e-12);
  assert.equal(stores.typical.count, 24999);
  assert.equal(D.keyDistribution('ORDER#{orderId}', () => ({ kind: 'unique' })).unique, true);
});

test('validation catches unknown template attributes, duplicate keys and too many GSIs', () => {
  const m = D.preset('kl-orders');
  m.entities.find((e) => e.id === 'order').keys.SK = 'ORDER#{orderNumber}';
  assert.ok(D.validate(m).some((x) => x.level === 'error' && /orderNumber/.test(x.text)));
  const c = D.preset('kl-orders');
  c.entities.find((e) => e.id === 'order').keys.SK = 'ORDER';
  const a = D.analyse(c);
  assert.ok(a.issues.some((x) => x.level === 'error' && /same primary key/.test(x.text)));
  const g = D.preset('blank');
  for (let i = 1; i <= 6; i += 1) g.gsis.push({ name: 'GSI' + i, pk: 'GSI' + i + 'PK', sk: 'GSI' + i + 'SK', projection: 'ALL' });
  assert.ok(D.validate(g).some((x) => x.level === 'error' && /at most 5 GSIs/.test(x.text)));
});

test('blank model: entities and patterns added through the helpers run', () => {
  const m = D.preset('blank');
  m.entities.push(D.newEntity(m, 'order'));
  const p = D.newPattern(m);
  p.where = [{ attr: 'orderId', op: 'eq', value: 'ORD-2026-000187' }];
  m.patterns.push(p);
  let a = D.analyse(m);
  assert.equal(a.patterns[0].op, 'GetItem');
  m.patterns.push({ id: 'p2', name: 'Orders for a store', entity: 'order', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }], perSec: 5 });
  a = D.analyse(m);
  assert.equal(a.patterns[1].op, 'Scan');
  m.gsis.push(D.newGsi(m));
  m.entities[0].keys.GSI1PK = 'STORE#{storeId}';
  m.entities[0].keys.GSI1SK = 'ORDER#{orderDate}#{orderId}';
  a = D.analyse(m);
  assert.equal(a.patterns[1].op, 'Query');
  assert.equal(a.patterns[1].index, 'GSI1');
});

test('editing helpers keep key templates and sparse conditions in step with the key schema', () => {
  const m = D.preset('kl-orders');
  const before = D.analyse(m);
  assert.deepEqual(D.setKeyName(m, 'table', 'sk', 'sk1'), { ok: true, changed: true });
  assert.equal(m.table.sk, 'sk1');
  assert.ok(m.entities.every((e) => e.keys.sk1 && e.keys.SK === undefined), 'templates move to the new name');
  const renamed = D.analyse(m);
  assert.deepEqual(renamed.issues.filter((x) => x.level === 'error'), []);
  assert.deepEqual(renamed.patterns.map((p) => [p.op, p.index, p.rcu]), before.patterns.map((p) => [p.op, p.index, p.rcu]));
  assert.equal(D.setKeyName(m, 'table', 'pk', 'GSI1PK').ok, false, 'a name used by another key is refused');
  assert.equal(D.setKeyName(m, 'table', 'pk', '').ok, false, 'the partition key needs a name');
  assert.equal(D.setKeyName(m, 'table', 'pk', 'my key').ok, false, 'invalid names are refused');
  assert.equal(D.setKeyName(m, 'GSI9', 'pk', 'X').ok, false);
  assert.equal(D.setKeyName(m, 'table', 'sk', 'sk1').changed, false);
  // removing the table sort key drops its templates: orders now collide on PK alone
  D.setKeyName(m, 'table', 'sk', '');
  assert.equal(m.table.sk, '');
  assert.ok(D.analyse(m).issues.some((x) => x.level === 'error' && /same primary key/.test(x.text)));

  const g = D.preset('kl-orders');
  assert.equal(D.renameGsi(g, 'GSI2', 'LowStock').ok, true);
  assert.ok(g.entities.find((e) => e.id === 'stock').sparse.LowStock && !g.entities.find((e) => e.id === 'stock').sparse.GSI2);
  const low = D.analyse(g).patterns.find((p) => p.id === 'low-stock');
  assert.equal(low.index, 'LowStock');
  assert.ok(low.sparse);
  assert.equal(D.renameGsi(g, 'GSI1', 'LowStock').ok, false, 'names stay unique');
  assert.equal(D.renameGsi(g, 'GSI1', 'table').ok, false);
  assert.equal(D.removeGsi(g, 'GSI1').ok, true);
  assert.ok(g.entities.every((e) => e.keys.GSI1PK === undefined && e.keys.GSI1SK === undefined));
  assert.equal(D.analyse(g).patterns.find((p) => p.id === 'order-by-id').op, 'Scan', 'without GSI1 the order-by-ID pattern needs a Scan');
  assert.equal(D.removeGsi(g, 'GSI1').ok, false);

  const r = D.preset('kl-orders');
  assert.deepEqual(D.removeEntity(r, 'order'), { ok: true, patterns: 2, writes: 2 });
  assert.ok(!r.entities.some((e) => e.id === 'order') && !r.patterns.some((p) => p.entity === 'order') && !r.writes.some((w) => w.entity === 'order'));
  assert.deepEqual(D.analyse(r).issues.filter((x) => x.level === 'error'), []);
  assert.equal(D.removeEntity(r, 'order').ok, false);
});

test('monthly on-demand estimate only when prices are supplied', () => {
  assert.equal(D.analyse(D.preset('kl-orders')).money, null);
  const prices = { 'ddb.ondemand.rru.million': { usd: 0.1 }, 'ddb.ondemand.wru.million': { usd: 0.5 }, 'ddb.storage.gbmonth': { usd: 0.25 } };
  const a = D.analyse(D.preset('kl-orders'), { prices });
  const s = 30 * 24 * 3600;
  const reads = a.patterns.reduce((t, p) => t + p.perSec * p.rcu * s, 0);
  assert.ok(Math.abs(a.money.readUnits - reads) < 1e-6);
  assert.ok(Math.abs(a.money.readUsd - reads / 1e6 * 0.1) < 1e-6);
  assert.ok(a.money.writeUsd > 0 && a.money.storageUsd > 0 && a.money.gsiGb > 0);
});

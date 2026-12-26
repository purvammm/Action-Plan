/* DynamoDB access-pattern modeller logic for the 'ddb-modeller' widget (A8 item 5). No DOM.
   Global `DdbModel` in the browser, module.exports in Node.
   analyse(model) generates sample KiranaLoop items from the entity key templates, builds the table and GSI views,
   plans every access pattern (GetItem, Query or Scan), runs it on the sample (key condition, sort order, 1 MB pages,
   filters), computes read and write units, estimates partition load at peak and, when prices are passed in, an
   on-demand monthly estimate. Simulated storage; the capacity maths follows the documented rules.

   Numbers encoded here, checked on 23 Dec 2026 in the Amazon DynamoDB Developer Guide
   (https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/):
   - read-write-operations.html: a strongly consistent read of up to 4 KB = 1 read unit, eventually consistent = 0.5,
     transactional = 2; a write of up to 1 KB = 1 write unit, transactional = 2 (prepare + commit). GetItem rounds the
     item up to 4 KB; Query sums the sizes of the items it reads, then rounds up to 4 KB; Scan charges every item it
     evaluates; a read of a missing item still consumes a unit; UpdateItem charges the larger of the before and after
     sizes; a failed conditional write still consumes write units.
   - on-demand-capacity-mode.html: read and write request units use the same 4 KB and 1 KB sizes.
   - burst-adaptive-capacity.html: one partition serves at most 3,000 read units and 1,000 write units per second;
     adaptive capacity can split an item collection by sort key, but not when writes follow an increasing sort key,
     and never in a table with a local secondary index.
   - GSI.html: GSI reads are eventually consistent only; index updates cost one write for a new or removed index
     entry, two writes when an index key changes (delete + put), one write when only projected attributes change and
     nothing when the index is untouched; an index entry holds the table keys, the index keys and the projected
     attributes (plus 100 bytes of storage overhead); a Query returns at most 1 MB.
   - LSI.html: up to five LSIs per table; with an LSI each partition key value (item collection) is limited to 10 GB.
   - bp-indexes-general-sparse-indexes.html: only items that have the index key attributes appear in a GSI (sparse).
   - Query.FilterExpression.html, Scan.html, Query.Pagination.html: a filter is applied after the items are read, so it
     does not reduce consumed capacity; each Query or Scan page reads at most 1 MB before the filter (LastEvaluatedKey).
   - HowItWorks.NamingRulesDataTypes.html: maximum item size 400 KB; partition key value up to 2,048 bytes, sort key
     value up to 1,024 bytes. CapacityUnitCalculations.html: item size = attribute names + values (UTF-8 strings,
     numbers about 1 byte per two significant digits + 1, Boolean and null 1 byte, list and map 3 bytes + 1 per element).
   - ServiceQuotas.html: 20 GSIs per table by default (this modeller allows five), 5 LSIs.
   Modelling assumptions (stated in the UI): transactional writes double the table units, index updates are counted
   once; partition load at peak uses the pools below (for example 25,000 stores, the busiest takes 5x an average
   store); monthly estimates assume the average rates run for 30 days. */
(function (root) {
  'use strict';

  var KB = 1024;
  var MB = 1024 * 1024;
  var GB = 1024 * 1024 * 1024;
  var LIMITS = {
    itemMaxBytes: 400 * KB,
    pkMaxBytes: 2048,
    skMaxBytes: 1024,
    readUnitBytes: 4 * KB,
    writeUnitBytes: KB,
    pageBytes: MB,
    partitionRcu: 3000,
    partitionWcu: 1000,
    lsiCollectionBytes: 10 * GB,
    maxGsis: 5,
    gsiQuota: 20,
    lsiQuota: 5,
    storageOverheadBytes: 100,
    secondsPerMonth: 30 * 24 * 3600
  };
  var HIGH = '~'; // 0x7E sorts after every character used in these keys, so PREFIX~ closes a range

  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function byId(list, id) {
    list = list || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function rng(seed) { // mulberry32, deterministic
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  function round(x, d) { var f = Math.pow(10, d || 0); return Math.round(x * f) / f; }
  function fmtNum(n, d) {
    if (!isNum(n)) return String(n);
    var r = round(n, d == null ? 0 : d);
    var parts = String(Math.abs(r)).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (r < 0 ? '-' : '') + parts.join('.');
  }
  function fmtUnits(u) { return u >= 100 ? fmtNum(u, 0) : u >= 10 ? fmtNum(u, 1) : fmtNum(u, 2).replace(/\.?0+$/, '') || '0'; }
  function fmtBytes(b) {
    if (b < KB) return fmtNum(b) + ' bytes';
    if (b < MB) return fmtNum(b / KB, b < 10 * KB ? 1 : 0) + ' KB';
    if (b < GB) return fmtNum(b / MB, b < 10 * MB ? 1 : 0) + ' MB';
    return fmtNum(b / GB, b < 10 * GB ? 1 : 0) + ' GB';
  }

  // ------------------------------------------------------------------ item sizes and capacity units
  function utf8Bytes(s) {
    s = String(s == null ? '' : s);
    var n = 0;
    for (var i = 0; i < s.length; i += 1) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i += 1; }
      else n += 3;
    }
    return n;
  }
  function numberBytes(x) {
    var s = Math.abs(x).toExponential(); // d.ddddde+n: the significant digits without leading or trailing zeros
    var digits = s.split('e')[0].replace('.', '').replace(/0+$/, '') || '0';
    return Math.ceil(digits.length / 2) + 1;
  }
  function valueBytes(v) {
    if (v === null || v === undefined || typeof v === 'boolean') return 1;
    if (typeof v === 'number') return numberBytes(v);
    if (typeof v === 'string') return utf8Bytes(v);
    if (Array.isArray(v)) return 3 + v.reduce(function (s, e) { return s + valueBytes(e) + 1; }, 0);
    if (typeof v === 'object') {
      return 3 + Object.keys(v).reduce(function (s, k) { return s + utf8Bytes(k) + valueBytes(v[k]) + 1; }, 0);
    }
    return utf8Bytes(String(v));
  }
  /* Size of an item as DynamoDB counts it: attribute names plus values. Keys starting with "_" are internal. */
  function itemBytes(item) {
    if (!item) return 0;
    var n = 0;
    Object.keys(item).forEach(function (k) { if (k.charAt(0) !== '_' && item[k] !== undefined) n += utf8Bytes(k) + valueBytes(item[k]); });
    return n;
  }
  /* mode: 'eventual' | 'strong' | 'transactional'. Sizes round up to the next 4 KB; at least one block is charged. */
  function readUnits(bytes, mode) {
    var blocks = Math.max(1, Math.ceil((bytes || 0) / LIMITS.readUnitBytes));
    return blocks * (mode === 'strong' ? 1 : mode === 'transactional' ? 2 : 0.5);
  }
  function writeUnits(bytes, transactional) {
    var blocks = Math.max(1, Math.ceil((bytes || 0) / LIMITS.writeUnitBytes));
    return blocks * (transactional ? 2 : 1);
  }
  /* The calculator panel: one request of a given size. gsis: [{ entryBytes, change: 'put'|'key'|'projected'|'none' }] */
  function requestUnits(req) {
    req = req || {};
    var bytes = Math.max(0, Number(req.bytes) || 0);
    var out = { bytes: bytes, overLimit: bytes > LIMITS.itemMaxBytes, notes: [] };
    if (req.kind === 'write') {
      var tx = !!req.transactional;
      out.table = writeUnits(bytes, tx);
      out.index = 0;
      (req.gsis || []).forEach(function (g) {
        var u = writeUnits(Number(g.entryBytes) || 0, false);
        if (g.change === 'key') out.index += 2 * u;
        else if (g.change === 'none') out.index += 0;
        else out.index += u;
      });
      out.units = out.table + out.index;
      out.unitName = 'write';
    } else {
      out.units = readUnits(bytes, req.mode || 'eventual');
      out.table = out.units;
      out.index = 0;
      out.unitName = 'read';
    }
    if (out.overLimit) out.notes.push('An item larger than 400 KB cannot be stored; DynamoDB rejects the write. Keep large documents in S3 and store a pointer.');
    return out;
  }

  // ------------------------------------------------------------------ key templates
  var TPL_RE = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
  function parseTemplate(t) {
    var out = [];
    var s = String(t == null ? '' : t);
    var last = 0, m;
    TPL_RE.lastIndex = 0;
    while ((m = TPL_RE.exec(s))) {
      if (m.index > last) out.push({ lit: s.slice(last, m.index) });
      out.push({ attr: m[1] });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ lit: s.slice(last) });
    return out;
  }
  function templateAttrs(t) { return parseTemplate(t).filter(function (x) { return x.attr; }).map(function (x) { return x.attr; }); }
  function fillTemplate(t, values) {
    if (t == null || t === '') return null;
    var toks = parseTemplate(t), s = '';
    for (var i = 0; i < toks.length; i += 1) {
      if (toks[i].lit != null) s += toks[i].lit;
      else {
        var v = values[toks[i].attr];
        if (v === undefined || v === null || v === '') return null;
        s += String(v);
      }
    }
    return s;
  }

  // ------------------------------------------------------------------ KiranaLoop sample data (fictional)
  var STORES = [
    { storeId: 'ST-PUN-0042', storeName: 'Sharma Kirana Stores', ownerName: 'Anil Sharma', area: 'Kothrud', city: 'Pune', plan: 'plus', joinedOn: '2026-11-02' },
    { storeId: 'ST-PUN-0107', storeName: 'Deshmukh General Stores', ownerName: 'Sunita Deshmukh', area: 'Hadapsar', city: 'Pune', plan: 'basic', joinedOn: '2026-11-05' },
    { storeId: 'ST-PUN-0233', storeName: 'Patil Provisions', ownerName: 'Rahul Patil', area: 'Aundh', city: 'Pune', plan: 'basic', joinedOn: '2026-11-19' },
    { storeId: 'ST-HYD-0015', storeName: 'Reddy Kirana', ownerName: 'Lakshmi Reddy', area: 'Kukatpally', city: 'Hyderabad', plan: 'plus', joinedOn: '2026-11-03' },
    { storeId: 'ST-HYD-0088', storeName: 'Irfan Daily Needs', ownerName: 'Mohammed Irfan', area: 'Ameerpet', city: 'Hyderabad', plan: 'basic', joinedOn: '2026-11-11' },
    { storeId: 'ST-HYD-0140', storeName: 'Rao Provision Mart', ownerName: 'Kiran Rao', area: 'Gachibowli', city: 'Hyderabad', plan: 'basic', joinedOn: '2026-11-24' },
    { storeId: 'ST-BLR-0009', storeName: 'Gowda Stores', ownerName: 'Manjunath Gowda', area: 'Jayanagar', city: 'Bengaluru', plan: 'plus', joinedOn: '2026-11-04' },
    { storeId: 'ST-BLR-0076', storeName: 'Nair Fresh Mart', ownerName: 'Priya Nair', area: 'Whitefield', city: 'Bengaluru', plan: 'basic', joinedOn: '2026-11-16' }
  ];
  var DISTRIBUTORS = [
    { distributorId: 'DS-PUN-0003', distributorName: 'Deccan Wholesale Traders', contactName: 'Vikram Joshi', city: 'Pune' },
    { distributorId: 'DS-HYD-0007', distributorName: 'Golconda Distributors', contactName: 'Farah Siddiqui', city: 'Hyderabad' },
    { distributorId: 'DS-BLR-0011', distributorName: 'Lalbagh Wholesale', contactName: 'Ramesh Hegde', city: 'Bengaluru' }
  ];
  var CITY_DIST = { Pune: 'DS-PUN-0003', Hyderabad: 'DS-HYD-0007', Bengaluru: 'DS-BLR-0011' };
  var PRODUCTS = [
    { productId: 'PR-ATTA-5KG', productName: 'Whole wheat atta, 5 kg', unit: 'bag', priceInr: 265, reorderLevel: 12 },
    { productId: 'PR-RICE-10KG', productName: 'Sona masoori rice, 10 kg', unit: 'bag', priceInr: 690, reorderLevel: 8 },
    { productId: 'PR-TOOR-1KG', productName: 'Toor dal, 1 kg', unit: 'packet', priceInr: 165, reorderLevel: 15 },
    { productId: 'PR-OIL-1L', productName: 'Sunflower oil, 1 litre', unit: 'pouch', priceInr: 155, reorderLevel: 20 },
    { productId: 'PR-SUGAR-1KG', productName: 'Sugar, 1 kg', unit: 'packet', priceInr: 48, reorderLevel: 25 },
    { productId: 'PR-TEA-500G', productName: 'Tea leaves, 500 g', unit: 'packet', priceInr: 260, reorderLevel: 10 },
    { productId: 'PR-SALT-1KG', productName: 'Iodised salt, 1 kg', unit: 'packet', priceInr: 28, reorderLevel: 20 },
    { productId: 'PR-POHA-1KG', productName: 'Poha, 1 kg', unit: 'packet', priceInr: 70, reorderLevel: 10 },
    { productId: 'PR-BESAN-1KG', productName: 'Besan, 1 kg', unit: 'packet', priceInr: 110, reorderLevel: 10 },
    { productId: 'PR-GHEE-500ML', productName: 'Ghee, 500 ml', unit: 'tin', priceInr: 330, reorderLevel: 6 },
    { productId: 'PR-JAGGERY-1KG', productName: 'Jaggery, 1 kg', unit: 'block', priceInr: 75, reorderLevel: 8 },
    { productId: 'PR-RAVA-1KG', productName: 'Rava, 1 kg', unit: 'packet', priceInr: 60, reorderLevel: 10 }
  ];
  var SLOT_TIMES = ['07:00-09:00', '11:00-13:00', '16:00-18:00'];

  /* Entity kinds the learner can add. attrs: stored attributes (besides the key attributes and "type").
     projected: item count used for scale estimates (KiranaLoop's growth plan: 25,000 stores, one year of orders). */
  var KINDS = {
    store: { label: 'Store profile', type: 'STORE', attrs: ['storeId', 'storeName', 'ownerName', 'area', 'city', 'plan', 'joinedOn'], projected: 25000,
      keys: { PK: 'STORE#{storeId}', SK: 'PROFILE' } },
    distributor: { label: 'Distributor', type: 'DISTRIBUTOR', attrs: ['distributorId', 'distributorName', 'contactName', 'city'], projected: 400,
      keys: { PK: 'DIST#{distributorId}', SK: 'PROFILE' } },
    order: { label: 'Order', type: 'ORDER', attrs: ['orderId', 'storeId', 'orderDate', 'placedAt', 'status', 'totalInr', 'distributorId', 'deliveryDate', 'lines'], projected: 9000000,
      keys: { PK: 'ORDER#{orderId}', SK: 'ORDER' } },
    stock: { label: 'Stock item', type: 'STOCK', attrs: ['storeId', 'productId', 'productName', 'qty', 'reorderLevel', 'unit', 'updatedAt'], projected: 15000000,
      keys: { PK: 'STOCK#{storeId}#{productId}', SK: 'STOCK' } },
    slot: { label: 'Delivery slot', type: 'SLOT', attrs: ['slotId', 'storeId', 'distributorId', 'slotDate', 'slotTime', 'capacity', 'booked'], projected: 27000000,
      keys: { PK: 'SLOT#{slotId}', SK: 'SLOT' } }
  };
  var NUMERIC = { totalInr: 1, qty: 1, reorderLevel: 1, capacity: 1, booked: 1 };
  var ATTR_LABEL = {
    storeId: 'store ID', storeName: 'store name', ownerName: 'owner name', area: 'area', city: 'city', plan: 'plan', joinedOn: 'joined on',
    distributorId: 'distributor ID', distributorName: 'distributor name', contactName: 'contact name',
    orderId: 'order ID', orderDate: 'order date', placedAt: 'placed at', status: 'status', totalInr: 'total (₹)', deliveryDate: 'delivery date', lines: 'order lines',
    productId: 'product ID', productName: 'product name', qty: 'quantity', reorderLevel: 'reorder level', unit: 'unit', updatedAt: 'updated at',
    slotId: 'slot ID', slotDate: 'slot date', slotTime: 'slot time', capacity: 'capacity', booked: 'booked'
  };

  function seedFor(kind) { var s = 7; for (var i = 0; i < kind.length; i += 1) s = (s * 31 + kind.charCodeAt(i)) >>> 0; return s; }
  function dec(d) { return '2026-12-' + pad(d, 2); }
  function addDay(date, n) { var d = Number(date.slice(8, 10)) + n; return d <= 31 ? dec(d) : '2027-01-' + pad(d - 31, 2); }

  function genStores() { return STORES.map(clone); }
  function genDistributors() { return DISTRIBUTORS.map(clone); }
  function genOrders() {
    var rand = rng(seedFor('order'));
    var list = [];
    for (var d = 1; d <= 23; d += 1) {
      STORES.forEach(function (s, si) {
        var n = (rand() < 0.5 ? 1 : 0) + (rand() < 0.35 ? 1 : 0) + (si === 0 ? 1 : 0);
        if (d === 23 && si === 0) n = Math.max(n, 1);
        for (var k = 0; k < n; k += 1) {
          var mins = 9 * 60 + Math.floor(rand() * 11 * 60);
          var secs = Math.floor(rand() * 60);
          if (d === 23 && si === 0 && k === 0) { mins = 9 * 60 + 12; secs = 5; }
          list.push({ store: s, date: dec(d), time: pad(Math.floor(mins / 60), 2) + ':' + pad(mins % 60, 2) + ':' + pad(secs, 2), r: rand() });
        }
      });
    }
    list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
    var target = -1;
    for (var i = 0; i < list.length; i += 1) if (list[i].date === dec(23) && list[i].store.storeId === 'ST-PUN-0042') { target = i; break; }
    if (target > 186) { list = list.slice(target - 186); target = 186; }
    var start = 187 - target;
    var statusRand = rng(seedFor('order-status'));
    return list.map(function (o, idx) {
      var lr = rng(seedFor('lines') + idx);
      var nLines = 3 + Math.floor(lr() * 5);
      var picked = [], lines = [], total = 0;
      while (picked.length < nLines) {
        var p = PRODUCTS[Math.floor(lr() * PRODUCTS.length)];
        if (picked.indexOf(p) < 0) picked.push(p);
      }
      picked.forEach(function (p) { var q = 2 + Math.floor(lr() * 18); lines.push({ productId: p.productId, qty: q, priceInr: p.priceInr }); total += q * p.priceInr; });
      var day = Number(o.date.slice(8, 10));
      var sr = statusRand();
      var status = day <= 20 ? (sr < 0.05 ? 'CANCELLED' : 'DELIVERED') : day <= 22 ? (sr < 0.5 ? 'DELIVERED' : 'OUT_FOR_DELIVERY') : (sr < 0.6 ? 'PLACED' : 'PACKED');
      return {
        orderId: 'ORD-2026-' + pad(start + idx, 6), storeId: o.store.storeId, orderDate: o.date, placedAt: o.date + 'T' + o.time + '+05:30',
        status: status, totalInr: total, distributorId: CITY_DIST[o.store.city], deliveryDate: addDay(o.date, o.r < 0.7 ? 1 : 2), lines: lines
      };
    });
  }
  function genStock() {
    var rand = rng(seedFor('stock'));
    var out = [];
    STORES.forEach(function (s, si) {
      PRODUCTS.forEach(function (p) {
        var qty = Math.floor(rand() * 60);
        if (si === 0) {
          if (p.productId === 'PR-ATTA-5KG') qty = 34;
          if (p.productId === 'PR-TOOR-1KG') qty = 3;
          if (p.productId === 'PR-GHEE-500ML') qty = 2;
        }
        out.push({ storeId: s.storeId, productId: p.productId, productName: p.productName, qty: qty, reorderLevel: p.reorderLevel, unit: p.unit,
          updatedAt: dec(16 + Math.floor(rand() * 8)) + 'T' + pad(8 + Math.floor(rand() * 12), 2) + ':' + pad(Math.floor(rand() * 60), 2) + ':00+05:30' });
      });
    });
    return out;
  }
  function genSlots() {
    var rand = rng(seedFor('slot'));
    var out = [];
    STORES.forEach(function (s) {
      for (var d = 24; d <= 30; d += 1) {
        SLOT_TIMES.forEach(function (t, k) {
          var cap = 6;
          out.push({ slotId: 'SL-' + s.storeId.slice(3) + '-' + pad(12, 2) + pad(d, 2) + '-' + (k + 1), storeId: s.storeId, distributorId: CITY_DIST[s.city],
            slotDate: dec(d), slotTime: t, capacity: cap, booked: Math.floor(rand() * (cap + 1)) });
        });
      }
    });
    return out;
  }
  var GENERATORS = { store: genStores, distributor: genDistributors, order: genOrders, stock: genStock, slot: genSlots };
  var RAW_CACHE = {};
  function rawItems(kind) {
    if (!RAW_CACHE[kind]) RAW_CACHE[kind] = GENERATORS[kind] ? GENERATORS[kind]() : [];
    return RAW_CACHE[kind];
  }

  /* Pools describe how many distinct values an attribute takes across the whole KiranaLoop fleet (not the sample)
     and which values are busier. They drive the partition-load estimate. */
  var POOLS = {
    storeId: { size: 25000, hot: { 'ST-PUN-0042': 5 }, label: 'stores' },
    productId: { size: 600, hot: { 'PR-ATTA-5KG': 4 }, label: 'products' },
    distributorId: { size: 400, hot: { 'DS-PUN-0003': 3 }, label: 'distributors' },
    status: { values: { DELIVERED: 0.82, PLACED: 0.06, OUT_FOR_DELIVERY: 0.05, PACKED: 0.04, CANCELLED: 0.03 }, label: 'statuses' },
    city: { values: { Pune: 0.4, Hyderabad: 0.35, Bengaluru: 0.25 }, label: 'cities' },
    plan: { values: { basic: 0.7, plus: 0.3 }, label: 'plans' },
    slotTime: { values: { '07:00-09:00': 0.4, '11:00-13:00': 0.3, '16:00-18:00': 0.3 }, label: 'slot times' },
    orderDate: { size: 365, label: 'days' }, deliveryDate: { size: 365, label: 'days' }, slotDate: { size: 365, label: 'days' },
    joinedOn: { size: 365, label: 'days' }, unit: { size: 6, label: 'units' },
    orderId: { unique: true }, slotId: { unique: true }, placedAt: { unique: true }, updatedAt: { unique: true }
  };

  // ------------------------------------------------------------------ conditions
  var OPS = {
    eq: 'equals', begins_with: 'begins with', between: 'between', ge: 'on or after (>=)', le: 'on or before (<=)', lt: 'less than', gt: 'greater than', ne: 'not equal to'
  };
  function cmp(a, b) {
    if (isNum(a) && !isNum(b) && b !== '' && b != null && isFinite(Number(b))) b = Number(b);
    if (isNum(a) && isNum(b)) return a < b ? -1 : a > b ? 1 : 0;
    a = String(a); b = String(b);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function condMatch(item, c) {
    var v = item[c.attr];
    if (v === undefined || v === null) return false;
    var w = c.attr2 ? item[c.attr2] : c.value;
    if (c.attr2 && (w === undefined || w === null)) return false;
    switch (c.op) {
      case 'eq': return cmp(v, w) === 0;
      case 'ne': return cmp(v, w) !== 0;
      case 'begins_with': return String(v).indexOf(String(w)) === 0;
      case 'between': return cmp(v, c.value) >= 0 && cmp(v, c.value2) <= 0;
      case 'ge': return cmp(v, w) >= 0;
      case 'le': return cmp(v, w) <= 0;
      case 'gt': return cmp(v, w) > 0;
      case 'lt': return cmp(v, w) < 0;
      default: return false;
    }
  }
  function condText(c) {
    if (!c) return '';
    if (c.attr2) return c.attr + ' ' + ({ lt: '<', le: '<=', gt: '>', ge: '>=', eq: '=', ne: '<>' }[c.op] || c.op) + ' ' + c.attr2;
    if (c.op === 'between') return c.attr + ' between ' + c.value + ' and ' + c.value2;
    if (c.op === 'begins_with') return 'begins_with(' + c.attr + ', ' + c.value + ')';
    return c.attr + ' ' + ({ eq: '=', ne: '<>', ge: '>=', le: '<=', gt: '>', lt: '<' }[c.op] || c.op) + ' ' + c.value;
  }
  function sameCond(a, b) {
    if (!a || !b) return false;
    return a.attr === b.attr && a.op === b.op && (a.attr2 || '') === (b.attr2 || '') && (a.attr2 ? true : String(a.value) === String(b.value) && String(a.value2 || '') === String(b.value2 || ''));
  }

  // ------------------------------------------------------------------ the model
  function kindOf(entity) { return KINDS[entity.kind] || null; }
  function keyAttrNames(model) {
    var names = [model.table.pk];
    if (model.table.sk) names.push(model.table.sk);
    (model.gsis || []).forEach(function (g) { names.push(g.pk); if (g.sk) names.push(g.sk); });
    return names;
  }
  function entityAttrs(entity) { var k = kindOf(entity); return k ? k.attrs.slice() : []; }

  /* Validation: returns [{ level: 'error'|'warn', where, text }]. */
  function validate(model) {
    var out = [];
    function err(where, text) { out.push({ level: 'error', where: where, text: text }); }
    function warn(where, text) { out.push({ level: 'warn', where: where, text: text }); }
    if (!model || !model.table) { err('table', 'The model has no table.'); return out; }
    if (!model.table.pk) err('table', 'The table needs a partition key attribute name.');
    var seen = {};
    keyAttrNames(model).forEach(function (n) {
      if (!n) return;
      if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(n)) err('keys', 'Key attribute name "' + n + '" is not valid: use letters, digits and underscores.');
      if (seen[n]) err('keys', 'The key attribute name ' + n + ' is used twice; each table and index key needs its own attribute.');
      seen[n] = true;
    });
    var gsis = model.gsis || [];
    if (gsis.length > LIMITS.maxGsis) err('gsis', 'This modeller allows at most ' + LIMITS.maxGsis + ' GSIs (DynamoDB allows ' + LIMITS.gsiQuota + ' per table by default).');
    var gnames = {};
    gsis.forEach(function (g) {
      if (!g.name) err('gsis', 'Every GSI needs a name.');
      if (gnames[g.name]) err('gsis', 'Two GSIs are called ' + g.name + '.');
      gnames[g.name] = true;
      if (!g.pk) err('gsis', g.name + ' needs a partition key attribute.');
      if (g.projection === 'INCLUDE' && !(g.include || []).length) warn('gsis', g.name + ' uses INCLUDE but lists no attributes, so it behaves like KEYS_ONLY.');
      var used = (model.entities || []).some(function (e) { return e.keys && e.keys[g.pk]; });
      if (!used) warn('gsis', g.name + ' is empty: no entity sets ' + g.pk + ', so no item appears in it.');
    });
    var eids = {};
    (model.entities || []).forEach(function (e) {
      var label = e.name || e.id;
      if (eids[e.id]) err('entity:' + e.id, 'Two entities share the id ' + e.id + '.');
      eids[e.id] = true;
      if (!kindOf(e)) { err('entity:' + e.id, label + ': unknown entity kind "' + e.kind + '".'); return; }
      var keys = e.keys || {};
      if (!keys[model.table.pk]) err('entity:' + e.id, label + ' needs a template for the table partition key ' + model.table.pk + '.');
      if (model.table.sk && !keys[model.table.sk]) err('entity:' + e.id, label + ' needs a template for the table sort key ' + model.table.sk + '.');
      var attrs = entityAttrs(e);
      Object.keys(keys).forEach(function (ka) {
        if (keyAttrNames(model).indexOf(ka) < 0) { warn('entity:' + e.id, label + ' has a template for ' + ka + ', which is not a table or index key; it is ignored.'); return; }
        templateAttrs(keys[ka]).forEach(function (a) {
          if (attrs.indexOf(a) < 0) err('entity:' + e.id, label + ': the template for ' + ka + ' uses {' + a + '}, which ' + label + ' items do not have. Available: ' + attrs.join(', ') + '.');
        });
      });
      gsis.forEach(function (g) {
        if (keys[g.pk] && g.sk && !keys[g.sk]) warn('entity:' + e.id, label + ' sets ' + g.pk + ' but not ' + g.sk + ', so its items never appear in ' + g.name + ' (both index keys are needed).');
      });
      Object.keys(e.sparse || {}).forEach(function (gname) {
        var c = e.sparse[gname];
        if (!gnames[gname]) warn('entity:' + e.id, label + ' has a sparse condition for ' + gname + ', which does not exist.');
        if (c && attrs.indexOf(c.attr) < 0) err('entity:' + e.id, label + ': the sparse condition uses ' + c.attr + ', which ' + label + ' items do not have.');
        if (c && c.attr2 && attrs.indexOf(c.attr2) < 0) err('entity:' + e.id, label + ': the sparse condition uses ' + c.attr2 + ', which ' + label + ' items do not have.');
      });
    });
    (model.patterns || []).forEach(function (p) {
      var e = byId(model.entities, p.entity);
      if (!e) { err('pattern:' + p.id, (p.name || p.id) + ' refers to an entity that is not in the model.'); return; }
      var attrs = entityAttrs(e);
      (p.where || []).forEach(function (c) {
        if (attrs.indexOf(c.attr) < 0) err('pattern:' + p.id, (p.name || p.id) + ': ' + (e.name || e.id) + ' items have no attribute ' + c.attr + '.');
        if (c.attr2 && attrs.indexOf(c.attr2) < 0) err('pattern:' + p.id, (p.name || p.id) + ': ' + (e.name || e.id) + ' items have no attribute ' + c.attr2 + '.');
        if (!OPS[c.op]) err('pattern:' + p.id, (p.name || p.id) + ': unknown operator ' + c.op + '.');
        if (c.op === 'between' && !c.attr2 && (c.value === '' || c.value == null || c.value2 === '' || c.value2 == null)) err('pattern:' + p.id, (p.name || p.id) + ': between needs two values.');
        if (c.op !== 'between' && !c.attr2 && (c.value === '' || c.value == null)) err('pattern:' + p.id, (p.name || p.id) + ': the condition on ' + c.attr + ' needs a value.');
      });
    });
    (model.writes || []).forEach(function (w) {
      if (!byId(model.entities, w.entity)) err('write:' + w.id, (w.name || w.id) + ' writes an entity that is not in the model.');
    });
    return out;
  }

  // ------------------------------------------------------------------ sample items and index views
  function keyItem(model, entity, raw) {
    var keys = entity.keys || {};
    var kind = kindOf(entity);
    var item = {};
    var pkv = fillTemplate(keys[model.table.pk], raw);
    if (pkv != null) item[model.table.pk] = pkv;
    if (model.table.sk) { var skv = fillTemplate(keys[model.table.sk], raw); if (skv != null) item[model.table.sk] = skv; }
    (model.gsis || []).forEach(function (g) {
      var sparse = entity.sparse && entity.sparse[g.name];
      if (sparse && !condMatch(raw, sparse)) return;
      var gp = fillTemplate(keys[g.pk], raw);
      if (gp == null) return;
      var gs = null;
      if (g.sk) { gs = fillTemplate(keys[g.sk], raw); if (gs == null) return; }
      item[g.pk] = gp;
      if (g.sk) item[g.sk] = gs;
    });
    item.type = kind ? kind.type : String(entity.kind || '').toUpperCase();
    (kind ? kind.attrs : Object.keys(raw)).forEach(function (a) { if (raw[a] !== undefined) item[a] = raw[a]; });
    Object.defineProperty(item, '_entity', { value: entity.id, enumerable: false });
    Object.defineProperty(item, '_raw', { value: raw, enumerable: false });
    return item;
  }
  function indexEntry(model, g, item) {
    if (item[g.pk] == null || (g.sk && item[g.sk] == null)) return null;
    var e;
    if (g.projection === 'ALL') {
      e = {};
      Object.keys(item).forEach(function (k) { e[k] = item[k]; });
    } else {
      e = {};
      [model.table.pk, model.table.sk, g.pk, g.sk].forEach(function (k) { if (k && item[k] !== undefined) e[k] = item[k]; });
      if (g.projection === 'INCLUDE') (g.include || []).forEach(function (k) { if (item[k] !== undefined) e[k] = item[k]; });
    }
    Object.defineProperty(e, '_entity', { value: item._entity, enumerable: false });
    Object.defineProperty(e, '_item', { value: item, enumerable: false });
    return e;
  }
  function projectedAttrs(model, g) {
    if (!g || g.projection === 'ALL') return null; // null = everything
    var list = [model.table.pk, model.table.sk, g.pk, g.sk].filter(Boolean);
    if (g.projection === 'INCLUDE') list = list.concat(g.include || []);
    return list;
  }
  function sortEntries(list, pk, sk) {
    return list.sort(function (a, b) {
      var c = cmp(a[pk], b[pk]);
      if (c) return c;
      return sk ? cmp(a[sk] == null ? '' : a[sk], b[sk] == null ? '' : b[sk]) : 0;
    });
  }
  function buildData(model) {
    var items = [], byEntity = {}, collisions = [], oversize = [], longKeys = [];
    var seenKeys = {};
    (model.entities || []).forEach(function (e) {
      if (!kindOf(e)) return;
      byEntity[e.id] = [];
      rawItems(e.kind).forEach(function (raw) {
        var it = keyItem(model, e, raw);
        if (it[model.table.pk] == null || (model.table.sk && it[model.table.sk] == null)) return;
        var b = itemBytes(it);
        Object.defineProperty(it, '_bytes', { value: b, enumerable: false, writable: true });
        var pk = it[model.table.pk], sk = model.table.sk ? it[model.table.sk] : '';
        var key = pk + '\u0000' + sk;
        if (seenKeys[key]) {
          if (collisions.length < 6) collisions.push({ pk: pk, sk: sk, entity: e.id, other: seenKeys[key] });
          return;
        }
        seenKeys[key] = e.id;
        if (b > LIMITS.itemMaxBytes) oversize.push({ entity: e.id, bytes: b });
        if (utf8Bytes(pk) > LIMITS.pkMaxBytes || (sk && utf8Bytes(sk) > LIMITS.skMaxBytes)) longKeys.push({ entity: e.id, pk: pk, sk: sk });
        items.push(it);
        byEntity[e.id].push(it);
      });
    });
    var indexes = { table: sortEntries(items.slice(), model.table.pk, model.table.sk) };
    var entryBytes = {};
    (model.gsis || []).forEach(function (g) {
      var list = [];
      items.forEach(function (it) {
        var en = indexEntry(model, g, it);
        if (en) { Object.defineProperty(en, '_bytes', { value: itemBytes(en), enumerable: false }); list.push(en); }
      });
      indexes[g.name] = sortEntries(list, g.pk, g.sk);
    });
    return { items: items, byEntity: byEntity, indexes: indexes, collisions: collisions, oversize: oversize, longKeys: longKeys, entryBytes: entryBytes };
  }

  // ------------------------------------------------------------------ planning and running access patterns
  function indexDef(model, name) {
    if (name === 'table') return { name: 'table', pk: model.table.pk, sk: model.table.sk || '', projection: 'ALL', isTable: true };
    var g = byId((model.gsis || []).map(function (x) { return Object.assign({ id: x.name }, x); }), name);
    return g ? { name: g.name, pk: g.pk, sk: g.sk || '', projection: g.projection || 'ALL', include: g.include || [], isTable: false } : null;
  }
  function skMatch(v, sc) {
    if (!sc) return true;
    if (v === undefined || v === null) return false;
    switch (sc.op) {
      case 'eq': return cmp(v, sc.value) === 0;
      case 'begins_with': return String(v).indexOf(sc.value) === 0;
      case 'between': return cmp(v, sc.value) >= 0 && cmp(v, sc.value2) <= 0;
      case 'ge': return cmp(v, sc.value) >= 0;
      case 'le': return cmp(v, sc.value) <= 0;
      default: return false;
    }
  }
  /* Works out the key condition an index can serve for a pattern, or null if its partition key cannot be built. */
  function keyConditionFor(model, entity, idx, pattern) {
    var keys = entity.keys || {};
    var pkT = keys[idx.pk];
    if (!pkT) return null;
    if (!idx.isTable && idx.sk && !keys[idx.sk]) return null;
    var where = pattern.where || [];
    var used = [];
    function eqFor(a) {
      for (var i = 0; i < where.length; i += 1) if (where[i].attr === a && where[i].op === 'eq' && !where[i].attr2) return i;
      return -1;
    }
    var vals = {};
    var pkAttrs = templateAttrs(pkT);
    for (var i = 0; i < pkAttrs.length; i += 1) {
      var wi = eqFor(pkAttrs[i]);
      if (wi < 0) return { ok: false, missing: pkAttrs[i], pkTemplate: pkT };
      vals[pkAttrs[i]] = where[wi].value;
      if (used.indexOf(wi) < 0) used.push(wi);
    }
    var pkValue = fillTemplate(pkT, vals);
    var sk = null;
    if (idx.sk && keys[idx.sk]) {
      var toks = parseTemplate(keys[idx.sk]);
      var prefix = '', done = false;
      for (var t = 0; t < toks.length && !done; t += 1) {
        var tok = toks[t];
        var last = t === toks.length - 1;
        if (tok.lit != null) { prefix += tok.lit; continue; }
        var ci = -1;
        for (var j = 0; j < where.length; j += 1) if (where[j].attr === tok.attr && !where[j].attr2 && used.indexOf(j) < 0) { ci = j; break; }
        if (ci < 0) {
          var eqAgain = eqFor(tok.attr); // the same attribute may also appear in the partition key
          if (eqAgain >= 0) { prefix += String(where[eqAgain].value); continue; }
          sk = prefix ? { op: 'begins_with', value: prefix } : null;
          done = true;
          break;
        }
        var c = where[ci];
        if (c.op === 'eq') { prefix += String(c.value); used.push(ci); continue; }
        used.push(ci);
        if (c.op === 'begins_with') sk = { op: 'begins_with', value: prefix + c.value };
        else if (c.op === 'between') sk = { op: 'between', value: prefix + c.value, value2: prefix + c.value2 + (last ? '' : HIGH) };
        else if (c.op === 'ge') sk = prefix ? { op: 'between', value: prefix + c.value, value2: prefix + HIGH } : { op: 'ge', value: String(c.value) };
        else if (c.op === 'le') sk = prefix ? { op: 'between', value: prefix, value2: prefix + c.value + (last ? '' : HIGH) } : { op: 'le', value: String(c.value) + (last ? '' : HIGH) };
        else { used.pop(); sk = prefix ? { op: 'begins_with', value: prefix } : null; }
        done = true;
      }
      if (!done) sk = { op: 'eq', value: prefix };
    }
    var remaining = [];
    where.forEach(function (c, k) { if (used.indexOf(k) < 0) remaining.push(c); });
    var sparseUsed = null;
    if (!idx.isTable && entity.sparse && entity.sparse[idx.name]) {
      var sc = entity.sparse[idx.name];
      remaining = remaining.filter(function (c) { if (!sparseUsed && sameCond(c, sc)) { sparseUsed = c; return false; } return true; });
    }
    var getItem = idx.isTable && !remaining.length && (!model.table.sk || !!(sk && sk.op === 'eq'));
    return { ok: true, pkAttr: idx.pk, pkValue: pkValue, skAttr: idx.sk || '', sk: sk, filters: remaining, sparse: sparseUsed, getItem: getItem };
  }
  function paginate(entries) {
    var pages = [], cur = { bytes: 0, count: 0 };
    entries.forEach(function (e) {
      var b = e._bytes != null ? e._bytes : itemBytes(e);
      if (cur.count > 0 && cur.bytes + b > LIMITS.pageBytes) { pages.push(cur); cur = { bytes: 0, count: 0 }; }
      cur.bytes += b;
      cur.count += 1;
    });
    pages.push(cur);
    return pages;
  }
  function sumBytes(list) { return list.reduce(function (s, e) { return s + (e._bytes != null ? e._bytes : itemBytes(e)); }, 0); }
  function skText(skAttr, sk) {
    if (!sk) return '';
    if (sk.op === 'eq') return skAttr + ' = ' + sk.value;
    if (sk.op === 'begins_with') return 'begins_with(' + skAttr + ', ' + sk.value + ')';
    if (sk.op === 'between') return skAttr + ' BETWEEN ' + sk.value + ' AND ' + sk.value2;
    if (sk.op === 'ge') return skAttr + ' >= ' + sk.value;
    if (sk.op === 'le') return skAttr + ' <= ' + sk.value;
    return '';
  }
  function requestText(model, plan) {
    var t = model.table.name || 'table';
    if (plan.op === 'Scan') {
      var f = plan.filters.map(condText).join(' AND ');
      return 'Scan  TableName=' + t + (f ? '\nFilterExpression: ' + f : '');
    }
    var lines = [];
    if (plan.op === 'GetItem') {
      lines.push('GetItem  TableName=' + t + (plan.consistency === 'strong' ? '  ConsistentRead=true' : ''));
      lines.push('Key: ' + model.table.pk + ' = ' + plan.pkValue + (model.table.sk ? ', ' + model.table.sk + ' = ' + plan.sk.value : ''));
      return lines.join('\n');
    }
    lines.push('Query  TableName=' + t + (plan.index !== 'table' ? '  IndexName=' + plan.index : '') + (plan.consistency === 'strong' && plan.index === 'table' ? '  ConsistentRead=true' : ''));
    lines.push('KeyConditionExpression: ' + plan.pkAttr + ' = ' + plan.pkValue + (plan.sk ? ' AND ' + skText(plan.skAttr, plan.sk) : ''));
    if (plan.filters.length) lines.push('FilterExpression: ' + plan.filters.map(condText).join(' AND '));
    return lines.join('\n');
  }
  function unitWord(mode) { return mode === 'strong' ? 'strongly consistent' : mode === 'transactional' ? 'transactional' : 'eventually consistent'; }

  function runPlan(model, data, entity, idx, kc, pattern) {
    var mode = pattern.consistency || 'eventual';
    var entries = data.indexes[idx.name] || [];
    var part = entries.filter(function (e) { return e[kc.pkAttr] === kc.pkValue; });
    var read = part.filter(function (e) { return skMatch(e[kc.skAttr], kc.sk); });
    var effMode = mode;
    if (!idx.isTable && mode !== 'eventual') effMode = 'eventual';
    var pages = paginate(read);
    var rcu = 0;
    pages.forEach(function (pg) { rcu += readUnits(pg.bytes, effMode); });
    var bytes = sumBytes(read);
    var ofEntity = read.filter(function (e) { return e._entity === entity.id; });
    var returned = ofEntity.filter(function (e) {
      var full = e._item || e;
      return kc.filters.every(function (c) { return condMatch(full, c); });
    });
    return { read: read, part: part, pages: pages, rcu: rcu, bytes: bytes, ofEntity: ofEntity, returned: returned, mode: effMode };
  }

  /* Attributes the caller needs (or a filter uses) that the index does not project. */
  function needsFetch(model, idx, pattern, kc) {
    if (idx.isTable || idx.projection === 'ALL') return [];
    var proj = projectedAttrs(model, idx);
    var needs = pattern.needs && pattern.needs !== 'all' ? pattern.needs : null;
    var entity = byId(model.entities, pattern.entity);
    var wanted = needs || entityAttrs(entity);
    var missing = wanted.filter(function (a) { return proj.indexOf(a) < 0; });
    (kc.filters || []).forEach(function (c) { [c.attr, c.attr2].forEach(function (a) { if (a && proj.indexOf(a) < 0 && missing.indexOf(a) < 0) missing.push(a); }); });
    return missing;
  }

  function projectedTableBytes(model, data) {
    var total = 0, items = 0, byEntity = {};
    (model.entities || []).forEach(function (e) {
      var list = data.byEntity[e.id] || [];
      if (!list.length) return;
      var avg = sumBytes(list) / list.length;
      var n = e.projected != null ? e.projected : (kindOf(e) || {}).projected || list.length;
      byEntity[e.id] = { items: n, bytes: n * avg, avg: avg };
      total += n * avg;
      items += n;
    });
    return { bytes: total, items: items, byEntity: byEntity };
  }

  function planPattern(model, data, pattern) {
    var entity = byId(model.entities, pattern.entity);
    var mode = pattern.consistency || 'eventual';
    var res = { id: pattern.id, name: pattern.name || pattern.id, entity: pattern.entity, consistency: mode, perSec: Number(pattern.perSec) || 0, flags: [], steps: [], candidates: [] };
    if (!entity) { res.error = 'Unknown entity'; return res; }
    var idxNames = ['table'].concat((model.gsis || []).map(function (g) { return g.name; }));
    var cands = [];
    var why = [];
    idxNames.forEach(function (n) {
      var idx = indexDef(model, n);
      var kc = keyConditionFor(model, entity, idx, pattern);
      if (!kc) { why.push({ index: n, text: (entity.name || entity.id) + ' items are not in ' + (n === 'table' ? 'the table' : n) + '.' }); return; }
      if (!kc.ok) { why.push({ index: n, text: (n === 'table' ? 'Table' : n) + ' partition key ' + idx.pk + ' = ' + kc.pkTemplate + ' needs {' + kc.missing + '}, which this pattern does not fix with "equals".' }); return; }
      var run = runPlan(model, data, entity, idx, kc, pattern);
      cands.push({ idx: idx, kc: kc, run: run, fetch: needsFetch(model, idx, pattern, kc) });
    });
    res.whyNot = why;
    var best = null;
    function score(c) {
      var s = c.run.rcu;
      if (c.fetch.length) s += c.run.returned.length * readUnits(4096, mode);
      if (mode !== 'eventual' && !c.idx.isTable) s += 1e6; // GSIs cannot give strong or transactional reads
      return s;
    }
    cands.forEach(function (c) {
      if (!best) { best = c; return; }
      var a = score(c), b = score(best);
      if (a < b - 1e-9 || (Math.abs(a - b) < 1e-9 && (c.kc.filters.length < best.kc.filters.length || (c.kc.filters.length === best.kc.filters.length && c.idx.isTable && !best.idx.isTable)))) best = c;
    });
    res.candidates = cands.map(function (c) { return { index: c.idx.name, rcu: c.run.rcu, read: c.run.read.length, filters: c.kc.filters.length, fetch: c.fetch.length, chosen: c === best }; });
    var proj = projectedTableBytes(model, data);
    var f = mode === 'strong' ? 1 : mode === 'transactional' ? 2 : 0.5;
    if (!best) {
      // Scan: read every item in the table, filter afterwards
      var all = data.indexes.table;
      var pages = paginate(all);
      var rcu = 0;
      pages.forEach(function (pg) { rcu += readUnits(pg.bytes, mode === 'transactional' ? 'strong' : mode); });
      var ret = all.filter(function (e) { return e._entity === entity.id && (pattern.where || []).every(function (c) { return condMatch(e, c); }); });
      res.op = 'Scan';
      res.index = 'table';
      res.filters = (pattern.where || []).slice();
      res.itemsRead = all.length;
      res.itemsReturned = ret.length;
      res.bytesRead = sumBytes(all);
      res.pages = pages.length;
      res.rcu = rcu;
      res.returned = ret.slice(0, 8);
      res.flags.push('scan');
      if (res.filters.length) res.flags.push('filter');
      var pBytes = proj.bytes;
      res.projected = { items: proj.items, bytes: pBytes, pages: Math.max(1, Math.ceil(pBytes / LIMITS.pageBytes)), rcu: Math.max(1, Math.ceil(pBytes / LIMITS.readUnitBytes)) * (mode === 'strong' || mode === 'transactional' ? 1 : 0.5) };
      res.rcuProjected = res.projected.rcu;
      res.request = requestText(model, { op: 'Scan', filters: res.filters });
      res.steps.push('No index can answer this with a Query. ' + why.map(function (w) { return w.text; }).join(' '));
      res.steps.push('So DynamoDB would need a Scan: it reads every item in ' + (model.table.name || 'the table') + ' (' + fmtNum(all.length) + ' sample items, ' + fmtBytes(res.bytesRead) + ', ' + pages.length + ' page' + (pages.length === 1 ? '' : 's') + ' of up to 1 MB) and the filter keeps ' + fmtNum(ret.length) + '. You pay for everything read: ' + fmtUnits(rcu) + ' read units (' + unitWord(mode === 'transactional' ? 'strong' : mode) + ').');
      res.steps.push('At the projected volume (' + fmtNum(proj.items) + ' items, about ' + fmtBytes(pBytes) + ') the same Scan reads about ' + fmtNum(res.projected.pages) + ' pages and ' + fmtNum(res.projected.rcu) + ' read units every time it runs. Add a GSI, or change the keys, so this pattern becomes a Query.');
      if (mode === 'transactional') res.steps.push('Transactional reads (TransactGetItems) work only on individual items, so a Scan cannot be transactional; the cost above uses strongly consistent reads.');
      return res;
    }
    var idx = best.idx, kc = best.kc, run = best.run;
    res.index = idx.name;
    res.op = kc.getItem ? 'GetItem' : 'Query';
    res.pkAttr = kc.pkAttr;
    res.pkValue = kc.pkValue;
    res.skAttr = kc.skAttr;
    res.sk = kc.sk;
    res.filters = kc.filters.slice();
    res.sparse = kc.sparse;
    res.itemsRead = run.read.length;
    res.itemsReturned = run.returned.length;
    res.bytesRead = run.bytes;
    res.pages = run.pages.length;
    res.rcu = run.rcu;
    res.returned = run.returned.slice(0, 8);
    res.request = requestText(model, { op: res.op, index: idx.name, pkAttr: kc.pkAttr, pkValue: kc.pkValue, skAttr: kc.skAttr, sk: kc.sk, filters: kc.filters, consistency: mode });
    var where = idx.isTable ? 'the table' : idx.name;
    if (res.op === 'GetItem') {
      res.rcu = readUnits(run.read.length ? run.bytes : 0, mode);
      res.steps.push('The pattern fixes every part of the primary key, so it is a GetItem on the table: ' + model.table.pk + ' = ' + kc.pkValue + (model.table.sk ? ', ' + model.table.sk + ' = ' + kc.sk.value : '') + '.');
      res.steps.push(run.read.length ? 'The item is ' + fmtBytes(run.bytes) + '; reads round up to 4 KB, so it costs ' + fmtUnits(res.rcu) + ' read unit' + (res.rcu === 1 ? '' : 's') + ' (' + unitWord(mode) + ').' : 'No item has this key in the sample; a read of a missing item still costs ' + fmtUnits(res.rcu) + ' read unit' + (res.rcu === 1 ? '' : 's') + '.');
    } else {
      res.steps.push('Query on ' + where + ': ' + kc.pkAttr + ' = ' + kc.pkValue + (kc.sk ? ' and ' + skText(kc.skAttr, kc.sk) : '') + '.');
      if (kc.sparse) res.steps.push(idx.name + ' is sparse: only ' + (entity.name || entity.id) + ' items where ' + condText(kc.sparse) + ' have ' + idx.pk + ', so the condition costs nothing to check. The index holds ' + fmtNum((data.indexes[idx.name] || []).length) + ' of ' + fmtNum(data.items.length) + ' sample items.');
      res.steps.push('It reads ' + fmtNum(run.read.length) + ' ' + (idx.isTable ? 'item' : 'index entr') + (run.read.length === 1 ? (idx.isTable ? '' : 'y') : (idx.isTable ? 's' : 'ies')) + ' (' + fmtBytes(run.bytes) + (run.pages.length > 1 ? ', ' + run.pages.length + ' pages of up to 1 MB' : ', one page') + '). A Query adds the sizes, then rounds up to 4 KB: ' + fmtUnits(run.rcu) + ' read unit' + (run.rcu === 1 ? '' : 's') + ' (' + unitWord(run.mode) + ').');
      if (run.pages.length > 1) res.flags.push('pages');
    }
    if (mode !== 'eventual' && !idx.isTable) {
      res.flags.push('gsi-consistency');
      res.steps.push('You asked for ' + unitWord(mode) + ' reads, but GSIs support only eventually consistent reads. The result may miss a write from the last moment; read the table if you need the latest value.');
    }
    if (mode === 'transactional' && res.op === 'Query') res.steps.push('Transactional reads (TransactGetItems) work on individual items, not Queries; the cost uses strongly consistent reads.');
    var mixed = run.read.length - run.ofEntity.length;
    if (mixed > 0) {
      res.flags.push('mixed');
      res.steps.push(fmtNum(mixed) + ' of the items read belong to other entities that share this partition key. Add a sort key prefix (for example ' + (kindOf(entity).type) + '#) to the sort key template so the key condition reads only ' + (entity.name || entity.id) + ' items.');
    }
    if (kc.filters.length) {
      res.flags.push('filter');
      res.steps.push('Filter on non-key attribute' + (kc.filters.length > 1 ? 's' : '') + ' ' + kc.filters.map(condText).join(' and ') + ': DynamoDB reads first and filters afterwards, so the filter does not reduce the read units. ' + fmtNum(run.ofEntity.length - run.returned.length) + ' of ' + fmtNum(run.ofEntity.length) + ' items are discarded.');
    }
    if (best.fetch.length) {
      res.flags.push('fetch');
      var extra = 0;
      run.returned.forEach(function (e) { extra += readUnits((e._item || e)._bytes || itemBytes(e._item || e), mode === 'transactional' ? 'strong' : mode); });
      res.fetchRcu = extra;
      res.rcu += extra;
      res.steps.push(idx.name + ' does not project ' + best.fetch.join(', ') + '. A GSI cannot fetch from the table, so the application reads each of the ' + fmtNum(run.returned.length) + ' items again with BatchGetItem (each rounded up to 4 KB): +' + fmtUnits(extra) + ' read units. Project those attributes into ' + idx.name + ' to avoid this.');
    }
    res.rcuProjected = res.rcu;
    res.steps.push('Total per call: ' + fmtUnits(res.rcu) + ' read unit' + (res.rcu === 1 ? '' : 's') + ' (the same number of read request units in on-demand mode). At ' + fmtNum(res.perSec) + ' calls a second that is ' + fmtUnits(res.rcu * res.perSec) + ' read units a second.');
    return res;
  }

  // ------------------------------------------------------------------ writes (table and GSI write amplification)
  function applySet(raw, set) {
    var out = clone(raw);
    Object.keys(set || {}).forEach(function (k) {
      var v = set[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        var base = isNum(out[k]) ? out[k] : 0;
        var n = base + (Number(v.add) || 0);
        if (v.min != null) n = Math.max(v.min, n);
        out[k] = n;
      } else out[k] = v;
    });
    return out;
  }
  function primaryKeyOf(model, item) { return item ? String(item[model.table.pk]) + '\u0000' + String(model.table.sk ? item[model.table.sk] : '') : ''; }
  function gsiChange(model, g, before, after) {
    var eb = before ? indexEntry(model, g, before) : null;
    var ea = after ? indexEntry(model, g, after) : null;
    if (!eb && !ea) return { writes: 0, units: 0, kind: 'none' };
    if (!eb && ea) return { writes: 1, units: writeUnits(itemBytes(ea)), kind: 'put' };
    if (eb && !ea) return { writes: 1, units: writeUnits(itemBytes(eb)), kind: 'remove' };
    var keyChanged = eb[g.pk] !== ea[g.pk] || (g.sk && eb[g.sk] !== ea[g.sk]) || primaryKeyOf(model, eb) !== primaryKeyOf(model, ea);
    if (keyChanged) return { writes: 2, units: writeUnits(itemBytes(eb)) + writeUnits(itemBytes(ea)), kind: 'key' };
    if (JSON.stringify(eb) !== JSON.stringify(ea)) return { writes: 1, units: writeUnits(itemBytes(ea)), kind: 'projected' };
    return { writes: 0, units: 0, kind: 'unchanged' };
  }
  function analyseWrite(model, data, w) {
    var entity = byId(model.entities, w.entity);
    var res = { id: w.id, name: w.name || w.id, entity: w.entity, op: w.op || 'put', perSec: Number(w.perSec) || 0, transactional: !!w.transactional, steps: [], flags: [] };
    var list = entity ? (data.byEntity[entity.id] || []) : [];
    if (!entity || !list.length) { res.error = 'No sample items for this write.'; res.wcu = 0; res.table = 0; res.gsi = {}; return res; }
    var tableU = 0, gsiU = {}, gsiW = {}, keyChanges = 0, bytesAfter = 0, moveDel = 0, movePut = 0, inPlace = 0;
    (model.gsis || []).forEach(function (g) { gsiU[g.name] = 0; gsiW[g.name] = 0; });
    var kinds = {};
    list.forEach(function (it) {
      var raw = w.from ? applySet(it._raw, w.from) : it._raw;
      var afterRaw = applySet(raw, w.set);
      var after = keyItem(model, entity, afterRaw);
      var before = res.op === 'put' ? null : (w.from ? keyItem(model, entity, raw) : it);
      var ab = itemBytes(after);
      bytesAfter += ab;
      var u;
      if (!before) { u = writeUnits(ab, res.transactional); inPlace += u; }
      else if (primaryKeyOf(model, before) !== primaryKeyOf(model, after)) {
        var du = writeUnits(itemBytes(before), res.transactional), pu = writeUnits(ab, res.transactional);
        u = du + pu; moveDel += du; movePut += pu; keyChanges += 1;
      } else { u = writeUnits(Math.max(itemBytes(before), ab), res.transactional); inPlace += u; }
      tableU += u;
      (model.gsis || []).forEach(function (g) {
        var ch = gsiChange(model, g, before, after);
        gsiU[g.name] += ch.units;
        gsiW[g.name] += ch.writes;
        kinds[g.name] = kinds[g.name] || {};
        kinds[g.name][ch.kind] = (kinds[g.name][ch.kind] || 0) + 1;
      });
    });
    var n = list.length;
    res.itemBytes = bytesAfter / n;
    res.table = tableU / n;
    res.gsi = {};
    var gsiTotal = 0;
    (model.gsis || []).forEach(function (g) { res.gsi[g.name] = gsiU[g.name] / n; gsiTotal += res.gsi[g.name]; });
    res.gsiKinds = kinds;
    res.wcu = res.table + gsiTotal;
    res.keyChangeShare = keyChanges / n;
    res.split = { inPlace: inPlace / n, moveDel: moveDel / n, movePut: movePut / n };
    var what = res.op === 'put' ? 'PutItem of a new ' + (entity.name || entity.id) : 'UpdateItem on ' + (entity.name || entity.id) + ' items (' +
      (w.from ? Object.keys(w.from).map(function (k) { return k + ' ' + w.from[k] + ' to ' + (w.set && w.set[k] != null ? w.set[k] : w.from[k]); }).join(', ') :
        Object.keys(w.set || {}).map(function (k) { var v = w.set[k]; return k + (v && typeof v === 'object' ? (v.add >= 0 ? ' + ' : ' − ') + Math.abs(v.add) : ' = ' + v); }).join(', ')) + ')';
    res.steps.push(what + ': the item is about ' + fmtBytes(Math.round(res.itemBytes)) + ', and writes round up to 1 KB, so the table write costs ' + fmtUnits(res.table) + ' write unit' + (res.table === 1 ? '' : 's') + (res.transactional ? ' (doubled for a transaction: prepare and commit)' : '') + '.');
    if (keyChanges) {
      res.flags.push('key-change');
      res.steps.push('This update changes the primary key for ' + Math.round(100 * keyChanges / n) + '% of items. A key cannot be updated in place, so each one is a DeleteItem plus a PutItem: two writes, often in two different partitions.');
    }
    (model.gsis || []).forEach(function (g) {
      var k = kinds[g.name] || {};
      if (!res.gsi[g.name]) {
        if (k.unchanged) res.steps.push(g.name + ': nothing it projects changes, so no index write.');
        return;
      }
      var parts = [];
      if (k.put) parts.push(Math.round(100 * k.put / n) + '% gain an index entry (1 write)');
      if (k.remove) parts.push(Math.round(100 * k.remove / n) + '% lose their entry (1 write)');
      if (k.key) parts.push(Math.round(100 * k.key / n) + '% change an index key (2 writes: delete and put)');
      if (k.projected) parts.push(Math.round(100 * k.projected / n) + '% change a projected attribute (1 write)');
      if (k.unchanged) parts.push(Math.round(100 * k.unchanged / n) + '% leave the entry unchanged (no write)');
      if (k.none) parts.push(Math.round(100 * k.none / n) + '% are not in the index (no write)');
      res.steps.push(g.name + ': ' + parts.join('; ') + '. Average ' + fmtUnits(res.gsi[g.name]) + ' write units per request.');
    });
    if (gsiTotal > 0) res.flags.push('amplified');
    res.steps.push('Total ' + fmtUnits(res.wcu) + ' write units per request (the same number of write request units on demand); at ' + fmtNum(res.perSec) + ' a second that is ' + fmtUnits(res.wcu * res.perSec) + ' write units a second.' + (w.conditional ? ' A conditional write that fails still consumes these units.' : ''));
    return res;
  }

  // ------------------------------------------------------------------ partition load (pools) and skew
  function poolSpec(model, attr, fixed) {
    if (fixed && fixed.hasOwnProperty(attr)) {
      var v = fixed[attr];
      if (v !== null && typeof v !== 'object') return { kind: 'fixed', value: String(v) };
    }
    var p = (model.pools && model.pools[attr]) || POOLS[attr];
    if (!p) return { kind: 'pool', size: 1000, hot: {}, label: 'values' };
    if (p.unique) return { kind: 'unique' };
    if (p.values) return { kind: 'values', weights: p.values, label: p.label };
    return { kind: 'pool', size: p.size, hot: p.hot || {}, label: p.label };
  }
  /* Distribution of a key template over its partition key values: { named: [{ key, share }], others, otherShare }. */
  function keyDistribution(template, specOf) {
    var attrs = templateAttrs(template);
    var combos = [{ vals: {}, share: 1 }];
    var othersCount = 1, unique = false;
    attrs.forEach(function (a) {
      var sp = specOf(a);
      var named;
      if (sp.kind === 'fixed') { named = [{ v: sp.value, s: 1 }]; }
      else if (sp.kind === 'unique') { unique = true; named = []; }
      else if (sp.kind === 'values') {
        named = Object.keys(sp.weights).map(function (k) { return { v: k, s: sp.weights[k] }; });
        var tot = named.reduce(function (s, x) { return s + x.s; }, 0) || 1;
        named.forEach(function (x) { x.s /= tot; });
      } else {
        var hot = Object.keys(sp.hot || {});
        var W = hot.reduce(function (s, k) { return s + sp.hot[k]; }, 0) + Math.max(0, sp.size - hot.length);
        named = hot.map(function (k) { return { v: k, s: sp.hot[k] / W }; });
        named.push({ v: null, s: 1 / W, count: Math.max(0, sp.size - hot.length) }); // a typical value
      }
      var next = [];
      combos.forEach(function (c) {
        named.forEach(function (x) {
          var vals = Object.assign({}, c.vals);
          vals[a] = x.v;
          next.push({ vals: vals, share: c.share * x.s, typical: c.typical || x.v === null, count: (c.count || 1) * (x.v === null ? x.count : 1) });
        });
      });
      combos = next;
    });
    if (unique) return { named: [], unique: true, total: 1 };
    var out = { named: [], typical: null, unique: false };
    combos.forEach(function (c) {
      if (c.typical) {
        if (!out.typical || c.share > out.typical.share) out.typical = { share: c.share, count: c.count, vals: c.vals };
      } else out.named.push({ key: fillTemplate(template, c.vals), share: c.share });
    });
    return out;
  }
  function typicalLabel(template, vals) {
    var t = String(template);
    templateAttrs(template).forEach(function (a) { if (vals[a] != null) t = t.replace('{' + a + '}', vals[a]); });
    return t;
  }
  function analyseSkew(model, data, patterns, writes) {
    var peak = (model.peak && Number(model.peak.factor)) || 1;
    var idxNames = ['table'].concat((model.gsis || []).map(function (g) { return g.name; }));
    var out = { peak: peak, peakLabel: (model.peak && model.peak.label) || 'Peak', indexes: [], warnings: [], scans: [] };
    idxNames.forEach(function (n) {
      var idx = indexDef(model, n);
      var rows = {};
      var typical = [];
      var spreads = [];
      function addRow(key, field, v) {
        rows[key] = rows[key] || { key: key, wcu: 0, rcu: 0 };
        rows[key][field] += v;
      }
      function addDist(template, fixed, rate, source, field) {
        if (!rate) return;
        var dist = keyDistribution(template, function (a) { return poolSpec(model, a, fixed); });
        if (dist.unique) { spreads.push({ source: source, kind: field === 'wcu' ? 'write' : 'read', rate: rate }); return; }
        dist.named.forEach(function (x) { addRow(x.key, field, rate * x.share); });
        if (dist.typical) typical.push({ label: typicalLabel(template, dist.typical.vals), wcu: field === 'wcu' ? rate * dist.typical.share : 0, rcu: field === 'rcu' ? rate * dist.typical.share : 0, count: dist.typical.count });
      }
      writes.forEach(function (w) {
        var e = byId(model.entities, w.entity);
        if (!e || !e.keys || !e.keys[idx.pk]) return;
        var def = byId(model.writes, w.id) || {};
        var set = def.set || {}, from = def.from || {};
        var pkT = e.keys[idx.pk];
        var base = w.perSec * peak;
        if (w.op === 'put') { addDist(pkT, set, base * (n === 'table' ? w.table : (w.gsi[n] || 0)), w.name, 'wcu'); return; }
        var before = Object.assign({}, from), after = Object.assign({}, from);
        Object.keys(set).forEach(function (k) { if (set[k] !== null && typeof set[k] !== 'object') after[k] = set[k]; });
        if (n === 'table') {
          addDist(pkT, before, base * w.split.inPlace, w.name, 'wcu');
          addDist(pkT, before, base * w.split.moveDel, w.name, 'wcu'); // the delete hits the old key
          addDist(pkT, after, base * w.split.movePut, w.name, 'wcu');  // the put lands on the new key
        } else addDist(pkT, after, base * (w.gsi[n] || 0), w.name, 'wcu');
      });
      patterns.forEach(function (p) {
        if (p.op === 'Scan' && n === 'table') { out.scans.push({ name: p.name, rcuPerSec: p.perSec * peak * (p.rcuProjected || p.rcu) }); return; }
        if (p.index !== n || p.op === 'Scan') return;
        var e = byId(model.entities, p.entity);
        var rate = p.perSec * peak * p.rcu;
        var dist = keyDistribution(e.keys[idx.pk], function (a) { return poolSpec(model, a, null); });
        if (dist.unique) { spreads.push({ source: p.name, kind: 'read', rate: rate }); return; }
        dist.named.forEach(function (x) { addRow(x.key, 'rcu', rate * x.share); });
        if (dist.typical) typical.push({ label: typicalLabel(e.keys[idx.pk], dist.typical.vals), wcu: 0, rcu: rate * dist.typical.share, count: dist.typical.count });
      });
      var list = Object.keys(rows).map(function (k) { return rows[k]; });
      // a typical key: merge the typical contributions with the same label
      var typ = {};
      typical.forEach(function (t) { typ[t.label] = typ[t.label] || { key: t.label, wcu: 0, rcu: 0, typical: true, count: t.count }; typ[t.label].wcu += t.wcu; typ[t.label].rcu += t.rcu; typ[t.label].count = Math.max(typ[t.label].count, t.count); });
      Object.keys(typ).forEach(function (k) { list.push(typ[k]); });
      // items in the sample per partition key value
      var counts = {};
      (data.indexes[n] || []).forEach(function (en) { var k = en[idx.pk]; counts[k] = counts[k] || { count: 0, bytes: 0 }; counts[k].count += 1; counts[k].bytes += en._bytes || 0; });
      list.forEach(function (r) { var c = counts[r.key]; r.items = c ? c.count : 0; r.bytes = c ? c.bytes : 0; r.load = Math.max(r.wcu / LIMITS.partitionWcu, r.rcu / LIMITS.partitionRcu); r.hot = r.wcu > LIMITS.partitionWcu || r.rcu > LIMITS.partitionRcu; });
      list.sort(function (a, b) { return b.load - a.load || b.items - a.items; });
      var itemsTop = Object.keys(counts).map(function (k) { return { key: k, count: counts[k].count, bytes: counts[k].bytes }; }).sort(function (a, b) { return b.count - a.count || cmp(a.key, b.key); });
      var entry = { index: n, pkAttr: idx.pk, rows: list.slice(0, 8), spreads: spreads, items: itemsTop.slice(0, 8), keys: itemsTop.length, entries: (data.indexes[n] || []).length };
      list.forEach(function (r) {
        if (!r.hot) return;
        var what = r.wcu > LIMITS.partitionWcu ? fmtNum(r.wcu) + ' write units a second (limit ' + fmtNum(LIMITS.partitionWcu) + ')' : fmtNum(r.rcu) + ' read units a second (limit ' + fmtNum(LIMITS.partitionRcu) + ')';
        out.warnings.push({ index: n, key: r.key, text: (n === 'table' ? 'Table' : n) + ' partition ' + r.key + ' takes ' + what + ' at the ' + out.peakLabel.toLowerCase() + '. One partition cannot go above that, so requests are throttled. Use a partition key with many values that spreads the load (or add a shard suffix such as #0 to #9).' });
      });
      out.indexes.push(entry);
    });
    // largest item collection at the projected volume (matters only with an LSI: 10 GB cap)
    var coll = {};
    (model.entities || []).forEach(function (e) {
      var list = data.byEntity[e.id] || [];
      if (!list.length || !e.keys || !e.keys[model.table.pk]) return;
      var avg = sumBytes(list) / list.length;
      var n = e.projected != null ? e.projected : (kindOf(e) || {}).projected || list.length;
      var dist = keyDistribution(e.keys[model.table.pk], function (a) { return poolSpec(model, a, null); });
      if (dist.unique) return;
      dist.named.forEach(function (x) { coll[x.key] = (coll[x.key] || 0) + n * avg * x.share; });
      if (dist.typical) { var tl = typicalLabel(e.keys[model.table.pk], dist.typical.vals); coll[tl] = (coll[tl] || 0) + n * avg * dist.typical.share; }
    });
    var maxKey = null, maxBytes = 0;
    Object.keys(coll).forEach(function (k) { if (coll[k] > maxBytes) { maxBytes = coll[k]; maxKey = k; } });
    out.collection = { key: maxKey, bytes: maxBytes, overLsi: maxBytes > LIMITS.lsiCollectionBytes };
    return out;
  }

  // ------------------------------------------------------------------ totals and money
  function priceUsd(prices, id) { var p = prices && prices[id]; return p && isNum(p.usd) ? p.usd : null; }
  function monthly(model, data, patterns, writes, prices) {
    var rru = priceUsd(prices, 'ddb.ondemand.rru.million');
    var wru = priceUsd(prices, 'ddb.ondemand.wru.million');
    if (rru == null || wru == null) return null;
    var storage = priceUsd(prices, 'ddb.storage.gbmonth');
    var s = LIMITS.secondsPerMonth;
    var reads = patterns.reduce(function (t, p) { return t + p.perSec * (p.rcuProjected != null ? p.rcuProjected : p.rcu) * s; }, 0);
    var wr = writes.reduce(function (t, w) { return t + w.perSec * (w.wcu || 0) * s; }, 0);
    var proj = projectedTableBytes(model, data);
    var tableBytes = proj.bytes + proj.items * LIMITS.storageOverheadBytes;
    var gsiBytes = 0;
    (model.gsis || []).forEach(function (g) {
      (model.entities || []).forEach(function (e) {
        var list = data.byEntity[e.id] || [];
        if (!list.length) return;
        var entries = list.map(function (it) { return indexEntry(model, g, it); }).filter(Boolean);
        if (!entries.length) return;
        var share = entries.length / list.length;
        var avg = sumBytes(entries) / entries.length;
        var n = (proj.byEntity[e.id] || {}).items || 0;
        gsiBytes += n * share * (avg + LIMITS.storageOverheadBytes);
      });
    });
    var out = {
      readUnits: reads, writeUnits: wr, readUsd: reads / 1e6 * rru, writeUsd: wr / 1e6 * wru,
      tableGb: tableBytes / GB, gsiGb: gsiBytes / GB, storageUsd: storage == null ? null : (tableBytes + gsiBytes) / GB * storage,
      ids: ['ddb.ondemand.rru.million', 'ddb.ondemand.wru.million'].concat(storage == null ? [] : ['ddb.storage.gbmonth'])
    };
    out.totalUsd = out.readUsd + out.writeUsd + (out.storageUsd || 0);
    return out;
  }

  /* The whole analysis. opts: { prices } (COURSE.facts.prices). */
  function analyse(model, opts) {
    opts = opts || {};
    var issues = validate(model);
    var errors = issues.filter(function (x) { return x.level === 'error'; });
    var data = buildData(model);
    data.collisions.forEach(function (c) {
      issues.push({ level: 'error', where: 'entity:' + c.entity, text: 'Two items have the same primary key ' + c.pk + (c.sk ? ' / ' + c.sk : '') + ' (' + c.other + ' and ' + c.entity + '). The second write would replace the first: make the keys unique, for example by adding an ID to the sort key.' });
    });
    data.oversize.slice(0, 3).forEach(function (o) { issues.push({ level: 'error', where: 'entity:' + o.entity, text: 'An item is ' + fmtBytes(o.bytes) + ', above the 400 KB item limit.' }); });
    data.longKeys.slice(0, 3).forEach(function (o) { issues.push({ level: 'error', where: 'entity:' + o.entity, text: 'A key value is too long (partition key at most 2,048 bytes, sort key at most 1,024 bytes).' }); });
    var patterns = (model.patterns || []).map(function (p) {
      if (errors.some(function (e) { return e.where === 'pattern:' + p.id || e.where === 'entity:' + p.entity; })) return { id: p.id, name: p.name || p.id, entity: p.entity, error: 'Fix the problems listed above first.', flags: [], steps: [], perSec: Number(p.perSec) || 0, rcu: 0 };
      return planPattern(model, data, p);
    });
    var writes = (model.writes || []).map(function (w) { return analyseWrite(model, data, w); });
    var okPatterns = patterns.filter(function (p) { return !p.error; });
    var skew = analyseSkew(model, data, okPatterns, writes.filter(function (w) { return !w.error; }));
    var totals = {
      rcu: okPatterns.reduce(function (s, p) { return s + p.perSec * (p.rcuProjected != null ? p.rcuProjected : p.rcu); }, 0),
      wcu: writes.reduce(function (s, w) { return s + w.perSec * (w.wcu || 0); }, 0)
    };
    totals.rcuPeak = totals.rcu * skew.peak;
    totals.wcuPeak = totals.wcu * skew.peak;
    var counts = {};
    Object.keys(data.byEntity).forEach(function (k) { counts[k] = data.byEntity[k].length; });
    var indexes = [{ name: 'table', pk: model.table.pk, sk: model.table.sk || '', projection: 'ALL', entries: data.indexes.table.length, bytes: sumBytes(data.indexes.table) }]
      .concat((model.gsis || []).map(function (g) { var l = data.indexes[g.name] || []; return { name: g.name, pk: g.pk, sk: g.sk || '', projection: g.projection || 'ALL', include: g.include || [], entries: l.length, bytes: sumBytes(l) }; }));
    return {
      issues: issues, ok: !issues.some(function (x) { return x.level === 'error'; }),
      sample: { items: data.items, counts: counts, bytes: sumBytes(data.items) },
      indexes: indexes, data: data, patterns: patterns, writes: writes, skew: skew, totals: totals,
      scale: projectedTableBytes(model, data), money: monthly(model, data, okPatterns, writes, opts.prices)
    };
  }

  // ------------------------------------------------------------------ presets
  var BASE_WRITES = [
    { id: 'new-order', name: 'New order', entity: 'order', op: 'put', perSec: 200, set: { status: 'PLACED', orderDate: '2026-12-23' } },
    { id: 'order-packed', name: 'Order packed', entity: 'order', op: 'update', perSec: 200, from: { status: 'PLACED' }, set: { status: 'PACKED' } },
    { id: 'stock-decrement', name: 'Stock decrement (conditional)', entity: 'stock', op: 'update', perSec: 800, set: { qty: { add: -4, min: 0 } }, conditional: true }
  ];
  var PEAK = { factor: 6, label: 'Festival sale peak' };
  function klOrders() {
    return {
      id: 'kl-orders', title: 'kl-orders: the KiranaLoop single table',
      intro: 'Stores, orders and stock in one table. GSI1 finds an order by its ID; the sparse GSI2 holds only stock items below their reorder level. All six lab access patterns run as Queries or GetItems.',
      table: { name: 'kl-orders', pk: 'PK', sk: 'SK' },
      gsis: [
        { name: 'GSI1', pk: 'GSI1PK', sk: 'GSI1SK', projection: 'ALL' },
        { name: 'GSI2', pk: 'GSI2PK', sk: 'GSI2SK', projection: 'INCLUDE', include: ['productName', 'qty', 'reorderLevel'] }
      ],
      entities: [
        { id: 'store', kind: 'store', name: 'Store profile', keys: { PK: 'STORE#{storeId}', SK: 'PROFILE' } },
        { id: 'order', kind: 'order', name: 'Order', keys: { PK: 'STORE#{storeId}', SK: 'ORDER#{orderDate}#{orderId}', GSI1PK: 'ORDER#{orderId}', GSI1SK: 'ORDER' } },
        { id: 'stock', kind: 'stock', name: 'Stock item', keys: { PK: 'STORE#{storeId}', SK: 'STOCK#{productId}', GSI2PK: 'LOWSTOCK#{storeId}', GSI2SK: 'STOCK#{productId}' },
          sparse: { GSI2: { attr: 'qty', op: 'lt', attr2: 'reorderLevel' } } }
      ],
      patterns: [
        { id: 'store-profile', name: 'Store profile', entity: 'store', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }], consistency: 'eventual', perSec: 50 },
        { id: 'orders-by-date', name: 'Orders for a store by date range', entity: 'order', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'orderDate', op: 'between', value: '2026-12-01', value2: '2026-12-23' }], consistency: 'eventual', perSec: 20 },
        { id: 'order-by-id', name: 'Order by ID', entity: 'order', where: [{ attr: 'orderId', op: 'eq', value: 'ORD-2026-000187' }], consistency: 'eventual', perSec: 120 },
        { id: 'stock-list', name: 'Stock list for a store', entity: 'stock', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }], consistency: 'eventual', perSec: 40 },
        { id: 'stock-item', name: 'One stock item', entity: 'stock', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'productId', op: 'eq', value: 'PR-ATTA-5KG' }], consistency: 'strong', perSec: 200 },
        { id: 'low-stock', name: 'Low-stock items for a store', entity: 'stock', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'qty', op: 'lt', attr2: 'reorderLevel' }], needs: ['productName', 'qty', 'reorderLevel'], consistency: 'eventual', perSec: 5 }
      ],
      writes: clone(BASE_WRITES), peak: clone(PEAK)
    };
  }
  function hotPartition() {
    return {
      id: 'hot-partition', title: 'A table keyed on order status',
      intro: 'Orders are stored under STATUS#{status}. It looks tidy, but every new order starts as PLACED, so one partition takes almost every write during a sale, and the store and order-ID patterns lose their keys.',
      table: { name: 'kl-orders-by-status', pk: 'PK', sk: 'SK' },
      gsis: [],
      entities: [
        { id: 'order', kind: 'order', name: 'Order', keys: { PK: 'STATUS#{status}', SK: 'ORDER#{orderDate}#{orderId}' } }
      ],
      patterns: [
        { id: 'orders-by-status', name: 'Orders waiting to be packed', entity: 'order', where: [{ attr: 'status', op: 'eq', value: 'PLACED' }], consistency: 'eventual', perSec: 10 },
        { id: 'orders-by-date', name: 'Orders for a store by date range', entity: 'order', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'orderDate', op: 'between', value: '2026-12-01', value2: '2026-12-23' }], consistency: 'eventual', perSec: 20 },
        { id: 'order-by-id', name: 'Order by ID', entity: 'order', where: [{ attr: 'orderId', op: 'eq', value: 'ORD-2026-000187' }], consistency: 'eventual', perSec: 120 }
      ],
      writes: clone(BASE_WRITES.slice(0, 2)), peak: clone(PEAK)
    };
  }
  function checkpoint() {
    var m = klOrders();
    m.id = 'checkpoint-new-patterns';
    m.title = 'Phase 3 checkpoint: two new access patterns';
    m.intro = 'The kl-orders design plus delivery slots. Two new patterns arrive: orders for a distributor by delivery date, and delivery slots for a store by day. Both need a Scan today. Change the keys or add a GSI so both become Queries, then compare with the model solution.';
    m.entities.push({ id: 'slot', kind: 'slot', name: 'Delivery slot', keys: { PK: 'SLOT#{slotId}', SK: 'SLOT' } });
    m.patterns.push(
      { id: 'dist-deliveries', name: 'Orders for a distributor by delivery date', entity: 'order', where: [{ attr: 'distributorId', op: 'eq', value: 'DS-PUN-0003' }, { attr: 'deliveryDate', op: 'eq', value: '2026-12-23' }], needs: ['orderId', 'storeId', 'status', 'totalInr', 'deliveryDate'], consistency: 'eventual', perSec: 10, isNew: true },
      { id: 'store-slots', name: 'Delivery slots for a store by day', entity: 'slot', where: [{ attr: 'storeId', op: 'eq', value: 'ST-PUN-0042' }, { attr: 'slotDate', op: 'eq', value: '2026-12-24' }], consistency: 'eventual', perSec: 30, isNew: true }
    );
    m.writes.push({ id: 'slot-booking', name: 'Slot booking', entity: 'slot', op: 'update', perSec: 40, set: { booked: { add: 1 } }, conditional: true });
    m.solution = {
      text: 'Slots: store them in the store\'s item collection, PK = STORE#{storeId} and SK = SLOT#{slotDate}#{slotTime}, so "slots for a store by day" is a Query with begins_with(SK, SLOT#2026-12-24#). Distributor deliveries: add GSI3 with GSI3PK = DIST#{distributorId} and GSI3SK = DELIVERY#{deliveryDate}#{orderId} on orders, projecting only what the delivery list shows (INCLUDE orderId, storeId, status, totalInr, deliveryDate). A distributor serves many stores, but with 400 distributors the busiest GSI3 partition stays far below 1,000 write units a second. Optional: make GSI3 sparse by writing GSI3PK only until the order is delivered, which keeps the index small.',
      apply: function (model) {
        var s = byId(model.entities, 'slot');
        if (s) s.keys = { PK: 'STORE#{storeId}', SK: 'SLOT#{slotDate}#{slotTime}' };
        var o = byId(model.entities, 'order');
        if (!(model.gsis || []).some(function (g) { return g.name === 'GSI3'; })) model.gsis.push({ name: 'GSI3', pk: 'GSI3PK', sk: 'GSI3SK', projection: 'INCLUDE', include: ['orderId', 'storeId', 'status', 'totalInr', 'deliveryDate'] });
        if (o) { o.keys.GSI3PK = 'DIST#{distributorId}'; o.keys.GSI3SK = 'DELIVERY#{deliveryDate}#{orderId}'; }
        return model;
      }
    };
    return m;
  }
  function blank() {
    return {
      id: 'blank', title: 'A blank model',
      intro: 'Start from an empty table: add entities, write their key templates, add GSIs and list the access patterns. Every pattern runs as soon as it is complete.',
      table: { name: 'my-table', pk: 'PK', sk: 'SK' }, gsis: [], entities: [], patterns: [], writes: [], peak: clone(PEAK)
    };
  }
  var PRESETS = { 'kl-orders': klOrders, 'hot-partition': hotPartition, 'checkpoint-new-patterns': checkpoint, 'blank': blank };
  function preset(id) {
    var f = PRESETS[id] || PRESETS['kl-orders'];
    var m = f();
    var sol = m.solution;
    var out = clone(m);
    if (sol) out.solution = { text: sol.text, apply: sol.apply };
    return out;
  }
  function solve(model) {
    var p = PRESETS[model.id] && PRESETS[model.id]();
    if (!p || !p.solution) return null;
    return p.solution.apply(cloneModel(model));
  }
  function cloneModel(model) {
    var sol = model.solution;
    var out = clone(Object.assign({}, model, { solution: undefined }));
    if (sol) out.solution = sol;
    return out;
  }

  /* Helpers the UI uses to add things with sensible defaults. */
  function newEntity(model, kind) {
    var k = KINDS[kind];
    if (!k) return null;
    var id = kind, n = 2;
    while (byId(model.entities, id)) { id = kind + n; n += 1; }
    var keys = {};
    keys[model.table.pk] = k.keys.PK;
    if (model.table.sk) keys[model.table.sk] = k.keys.SK;
    return { id: id, kind: kind, name: k.label, keys: keys };
  }
  function newGsi(model) {
    for (var i = 1; i <= 20; i += 1) {
      var name = 'GSI' + i;
      if (!(model.gsis || []).some(function (g) { return g.name === name; })) return { name: name, pk: name + 'PK', sk: name + 'SK', projection: 'ALL', include: [] };
    }
    return null;
  }
  function newPattern(model) {
    var e = (model.entities || [])[0];
    var id = 'p1', n = 1;
    while (byId(model.patterns, id)) { n += 1; id = 'p' + n; }
    var attrs = e ? entityAttrs(e) : [];
    var first = attrs[0] || '';
    var sample = e ? rawItems(e.kind)[0] : null;
    return { id: id, name: 'New access pattern', entity: e ? e.id : '', where: first ? [{ attr: first, op: 'eq', value: sample ? String(sample[first]) : '' }] : [], consistency: 'eventual', perSec: 10 };
  }
  function exampleValue(entity, attr) {
    var raw = entity ? rawItems(entity.kind) : [];
    for (var i = 0; i < raw.length; i += 1) if (raw[i][attr] !== undefined && typeof raw[i][attr] !== 'object') return String(raw[i][attr]);
    return '';
  }

  /* Editing helpers for the UI. They change the model in place and keep the entity key templates and sparse
     conditions in step with the key schema. Each returns { ok, error? }. */
  var NAME_RE = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function gsiByName(model, name) {
    var list = model.gsis || [];
    for (var i = 0; i < list.length; i += 1) if (list[i].name === name) return list[i];
    return null;
  }
  /* Renames a key attribute: target 'table' or a GSI name, part 'pk' or 'sk'. An empty sort key name removes the
     sort key (and the templates written for it). */
  function setKeyName(model, target, part, name) {
    name = String(name == null ? '' : name).trim();
    var holder = target === 'table' ? model.table : gsiByName(model, target);
    if (!holder || (part !== 'pk' && part !== 'sk')) return { ok: false, error: 'There is no index called ' + target + '.' };
    var old = holder[part] || '';
    if (name === old) return { ok: true, changed: false };
    var what = (target === 'table' ? 'The table' : target) + (part === 'pk' ? ' partition key' : ' sort key');
    if (!name && part === 'pk') return { ok: false, error: what + ' needs an attribute name.' };
    if (name && !NAME_RE.test(name)) return { ok: false, error: what + ': "' + name + '" is not a valid attribute name. Use letters, digits and underscores, starting with a letter.' };
    if (name && keyAttrNames(model).indexOf(name) >= 0) return { ok: false, error: what + ': ' + name + ' is already used by another key. Each table and index key needs its own attribute.' };
    (model.entities || []).forEach(function (e) {
      if (!old || !has(e.keys, old)) return;
      if (name) e.keys[name] = e.keys[old];
      delete e.keys[old];
    });
    holder[part] = name;
    return { ok: true, changed: true };
  }
  function renameGsi(model, from, to) {
    to = String(to == null ? '' : to).trim();
    var g = gsiByName(model, from);
    if (!g) return { ok: false, error: 'There is no index called ' + from + '.' };
    if (to === from) return { ok: true, changed: false };
    if (!to || !NAME_RE.test(to)) return { ok: false, error: 'An index name uses letters, digits and underscores, starting with a letter.' };
    if (to === 'table' || gsiByName(model, to)) return { ok: false, error: 'The name ' + to + ' is already taken.' };
    (model.entities || []).forEach(function (e) {
      if (!has(e.sparse, from)) return;
      e.sparse[to] = e.sparse[from];
      delete e.sparse[from];
    });
    g.name = to;
    return { ok: true, changed: true };
  }
  function removeGsi(model, name) {
    var g = gsiByName(model, name);
    if (!g) return { ok: false, error: 'There is no index called ' + name + '.' };
    model.gsis.splice(model.gsis.indexOf(g), 1);
    (model.entities || []).forEach(function (e) {
      [g.pk, g.sk].forEach(function (k) { if (k && has(e.keys, k)) delete e.keys[k]; });
      if (has(e.sparse, name)) delete e.sparse[name];
    });
    return { ok: true };
  }
  /* Removes an entity together with the access patterns and writes that use it. */
  function removeEntity(model, id) {
    var e = byId(model.entities, id);
    if (!e) return { ok: false, error: 'There is no entity ' + id + '.' };
    model.entities.splice(model.entities.indexOf(e), 1);
    var p0 = (model.patterns || []).length, w0 = (model.writes || []).length;
    model.patterns = (model.patterns || []).filter(function (p) { return p.entity !== id; });
    model.writes = (model.writes || []).filter(function (w) { return w.entity !== id; });
    return { ok: true, patterns: p0 - model.patterns.length, writes: w0 - model.writes.length };
  }

  var api = {
    LIMITS: LIMITS, KINDS: KINDS, OPS: OPS, POOLS: POOLS, NUMERIC: NUMERIC, ATTR_LABEL: ATTR_LABEL,
    utf8Bytes: utf8Bytes, numberBytes: numberBytes, valueBytes: valueBytes, itemBytes: itemBytes,
    readUnits: readUnits, writeUnits: writeUnits, requestUnits: requestUnits,
    parseTemplate: parseTemplate, templateAttrs: templateAttrs, fillTemplate: fillTemplate,
    condMatch: condMatch, condText: condText, entityAttrs: entityAttrs,
    validate: validate, buildData: buildData, planPattern: planPattern, analyseWrite: analyseWrite, keyDistribution: keyDistribution, paginate: paginate,
    analyse: analyse, preset: preset, presets: Object.keys(PRESETS), solve: solve, cloneModel: cloneModel,
    newEntity: newEntity, newGsi: newGsi, newPattern: newPattern, exampleValue: exampleValue, rawItems: rawItems,
    setKeyName: setKeyName, renameGsi: renameGsi, removeGsi: removeGsi, removeEntity: removeEntity,
    fmt: { num: fmtNum, units: fmtUnits, bytes: fmtBytes }, byId: byId
  };
  root.DdbModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* CIDR and subnet planning logic for the 'cidr-planner' widget (A8 item 3). Real calculations, no DOM.
   Global `Cidr` in the browser, module.exports in Node. Addresses are BigInt internally (IPv4 and IPv6).
   AWS rules used here (checked on 23 December 2026):
   - IPv4 VPC and subnet blocks: /16 to /28. Every subnet loses five addresses: the network address,
     +1 (VPC router), +2 (DNS), +3 (future use) and the last address (broadcast is not supported in a VPC).
   - IPv6: an Amazon-provided VPC block is a /56; VPC IPv6 blocks can be /44 to /60 and subnet blocks /44 to /64,
     both in steps of /4 (/64 is the usual subnet size). The first four and the last IPv6 address of a subnet
     are reserved as well.
   - VPCs cannot use 0.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16 or 224.0.0.0/4; avoid 172.17.0.0/16.
   Sources: https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
            https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html */
(function (root) {
  'use strict';

  function CidrError(message) { var e = new Error(message); e.name = 'CidrError'; return e; }

  function bitsOf(v) { return v === 6 ? 128 : 32; }
  function pow2(n) { return BigInt(1) << BigInt(n); }
  var ZERO = BigInt(0), ONE = BigInt(1);

  // ------------------------------------------------------------------ numbers
  function groupDigits(s) {
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? '-' : '') + s + out;
  }
  // 65536 -> '65,536'; works for Number and BigInt.
  function fmtCount(x) {
    if (typeof x === 'bigint') return groupDigits(x.toString());
    if (typeof x === 'number' && isFinite(x)) return groupDigits(String(Math.round(x)));
    return String(x);
  }

  // ------------------------------------------------------------------ parsing and formatting
  function parseIPv4(s) {
    var parts = s.split('.');
    if (parts.length !== 4) throw CidrError('"' + s + '" is not an IPv4 address: it needs four numbers separated by dots, such as 10.20.0.0.');
    var n = ZERO;
    for (var i = 0; i < 4; i += 1) {
      var p = parts[i];
      if (!/^\d{1,3}$/.test(p) || parseInt(p, 10) > 255) throw CidrError('"' + s + '" is not an IPv4 address: "' + p + '" is not a number from 0 to 255.');
      if (p.length > 1 && p.charAt(0) === '0') throw CidrError('"' + s + '": the leading zero in "' + p + '" is ambiguous; write ' + parseInt(p, 10) + '.');
      n = (n << BigInt(8)) | BigInt(parseInt(p, 10));
    }
    return n;
  }

  function parseIPv6(s) {
    var str = s.toLowerCase();
    if (str.indexOf('%') >= 0) throw CidrError('"' + s + '": zone indexes such as %eth0 are not supported.');
    var tail4 = null;
    var m = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(str);
    if (m) { tail4 = parseIPv4(m[2]); str = m[1] + '0:0'; }
    var halves = str.split('::');
    if (halves.length > 2) throw CidrError('"' + s + '" is not an IPv6 address: "::" may appear only once.');
    var head = halves[0] ? halves[0].split(':') : [];
    var groups;
    if (halves.length === 1) {
      if (head.length !== 8) throw CidrError('"' + s + '" is not an IPv6 address: it needs eight groups, or "::" for a run of zero groups.');
      groups = head;
    } else {
      var tail = halves[1] ? halves[1].split(':') : [];
      var missing = 8 - head.length - tail.length;
      if (missing < 1) throw CidrError('"' + s + '" is not an IPv6 address: too many groups.');
      groups = head.concat(new Array(missing).fill('0'), tail);
    }
    var n = ZERO;
    for (var i = 0; i < groups.length; i += 1) {
      if (!/^[0-9a-f]{1,4}$/.test(groups[i])) throw CidrError('"' + s + '" is not an IPv6 address: "' + groups[i] + '" is not a group of one to four hexadecimal digits.');
      n = (n << BigInt(16)) | BigInt(parseInt(groups[i], 16));
    }
    if (tail4 !== null) n = (n >> BigInt(32) << BigInt(32)) | tail4;
    return n;
  }

  // parseIp('10.20.11.15') -> { v: 4, n: 168037135n }
  function parseIp(input) {
    var s = String(input == null ? '' : input).trim();
    if (!s) throw CidrError('Enter an IP address.');
    if (s.indexOf(':') >= 0) return { v: 6, n: parseIPv6(s) };
    return { v: 4, n: parseIPv4(s) };
  }

  function formatIPv4(n) {
    var out = [];
    for (var i = 3; i >= 0; i -= 1) out.push(String(Number((n >> BigInt(i * 8)) & BigInt(255))));
    return out.join('.');
  }

  // RFC 5952: lower case, no leading zeros, the longest run of two or more zero groups becomes "::".
  function formatIPv6(n) {
    var g = [];
    for (var i = 7; i >= 0; i -= 1) g.push(Number((n >> BigInt(i * 16)) & BigInt(0xffff)).toString(16));
    var bestStart = -1, bestLen = 0;
    for (var j = 0; j < 8;) {
      if (g[j] === '0') {
        var k = j;
        while (k < 8 && g[k] === '0') k += 1;
        if (k - j > bestLen) { bestStart = j; bestLen = k - j; }
        j = k;
      } else j += 1;
    }
    if (bestLen < 2) return g.join(':');
    return g.slice(0, bestStart).join(':') + '::' + g.slice(bestStart + bestLen).join(':');
  }

  function formatIp(v, n) { return v === 6 ? formatIPv6(n) : formatIPv4(n); }

  function maskOf(v, prefix) {
    var bits = bitsOf(v);
    return (pow2(bits) - ONE) ^ (pow2(bits - prefix) - ONE);
  }

  // parse('10.20.0.0/16') -> { v, n (network address), prefix, bits, canonical, input }.
  // Host bits are cleared the way AWS does it (100.68.0.18/18 becomes 100.68.0.0/18, canonical: false).
  function parse(input) {
    if (input && typeof input === 'object' && input.v && typeof input.n === 'bigint') return input;
    var s = String(input == null ? '' : input).trim();
    if (!s) throw CidrError('Enter a CIDR block such as 10.20.0.0/16.');
    var slash = s.indexOf('/');
    if (slash < 0) throw CidrError('"' + s + '" has no prefix length: add one, such as /16.');
    var ip = parseIp(s.slice(0, slash));
    var pre = s.slice(slash + 1).trim();
    var bits = bitsOf(ip.v);
    if (!/^\d{1,3}$/.test(pre) || parseInt(pre, 10) > bits) throw CidrError('"/' + pre + '" is not a prefix length for IPv' + ip.v + ' (0 to ' + bits + ').');
    var prefix = parseInt(pre, 10);
    var net = ip.n & maskOf(ip.v, prefix);
    return { v: ip.v, n: net, prefix: prefix, bits: bits, canonical: net === ip.n, input: s };
  }

  // A CIDR block or a single address (a single address becomes a /32 or /128).
  function parseAny(input) {
    if (input && typeof input === 'object' && input.v && typeof input.n === 'bigint') return input;
    var s = String(input == null ? '' : input).trim();
    if (s.indexOf('/') >= 0) return parse(s);
    var ip = parseIp(s);
    var bits = bitsOf(ip.v);
    return { v: ip.v, n: ip.n, prefix: bits, bits: bits, canonical: true, input: s };
  }

  function make(v, n, prefix) { return { v: v, n: n, prefix: prefix, bits: bitsOf(v), canonical: true, input: '' }; }
  function toString(x) { var c = parseAny(x); return formatIp(c.v, c.n) + '/' + c.prefix; }
  function normalise(x) { return toString(parse(x)); }
  function isValid(x) { try { parse(x); return true; } catch (e) { return false; } }

  function size(x) { var c = parseAny(x); return pow2(c.bits - c.prefix); }
  function lastN(c) { return c.n + pow2(c.bits - c.prefix) - ONE; }

  // ------------------------------------------------------------------ relations
  // contains(a, b): b (a block or an address) lies entirely inside a.
  function contains(a, b) {
    var A = parseAny(a), B = parseAny(b);
    if (A.v !== B.v || B.prefix < A.prefix) return false;
    return (B.n & maskOf(A.v, A.prefix)) === A.n;
  }
  // Two CIDR blocks either nest or are disjoint, so overlap means one contains the other.
  function overlaps(a, b) {
    var A = parseAny(a), B = parseAny(b);
    if (A.v !== B.v) return false;
    return contains(A, B) || contains(B, A);
  }
  // 'same' | 'contains' (a holds b) | 'inside' (a lies in b) | 'adjacent' | 'disjoint' | 'different-family'
  function relation(a, b) {
    var A = parseAny(a), B = parseAny(b);
    if (A.v !== B.v) return 'different-family';
    if (A.n === B.n && A.prefix === B.prefix) return 'same';
    if (contains(A, B)) return 'contains';
    if (contains(B, A)) return 'inside';
    if (lastN(A) + ONE === B.n || lastN(B) + ONE === A.n) return 'adjacent';
    return 'disjoint';
  }

  // entries: [{ label, cidr }] -> { pairs: [{ a, b, relation, overlap, text }], invalid: [{ label, cidr, error }] }
  // Pairs are reported when they overlap or touch (adjacent), so a learner can see why adjacent is safe.
  function findOverlaps(entries) {
    var ok = [], invalid = [];
    (entries || []).forEach(function (e, i) {
      var label = (e && e.label) || ('Range ' + (i + 1));
      try { ok.push({ label: label, cidr: normalise(e.cidr), c: parse(e.cidr) }); } catch (err) { invalid.push({ label: label, cidr: e && e.cidr, error: err.message }); }
    });
    var pairs = [];
    for (var i = 0; i < ok.length; i += 1) {
      for (var j = i + 1; j < ok.length; j += 1) {
        var a = ok[i], b = ok[j];
        var rel = relation(a.c, b.c);
        if (rel === 'disjoint' || rel === 'different-family') continue;
        var A = a.label + ' (' + a.cidr + ')', Bl = b.label + ' (' + b.cidr + ')';
        var text;
        if (rel === 'same') text = A + ' and ' + Bl + ' are the same range: neither side can route to the other.';
        else if (rel === 'contains') text = Bl + ' lies inside ' + A + ': addresses in it are ambiguous, so peering, VPN or Transit Gateway routes between them cannot work.';
        else if (rel === 'inside') text = A + ' lies inside ' + Bl + ': addresses in it are ambiguous, so peering, VPN or Transit Gateway routes between them cannot work.';
        else text = A + ' and ' + Bl + ' are adjacent: they touch but do not overlap, so they can be connected.';
        pairs.push({ a: a.label, aCidr: a.cidr, b: b.label, bCidr: b.cidr, relation: rel, overlap: rel !== 'adjacent', text: text });
      }
    }
    return { pairs: pairs, invalid: invalid, overlapCount: pairs.filter(function (p) { return p.overlap; }).length };
  }

  // ------------------------------------------------------------------ address kinds
  var V4_KINDS = [
    ['10.0.0.0/8', 'rfc1918', 'RFC 1918 private range'],
    ['172.16.0.0/12', 'rfc1918', 'RFC 1918 private range'],
    ['192.168.0.0/16', 'rfc1918', 'RFC 1918 private range'],
    ['100.64.0.0/10', 'rfc6598', 'RFC 6598 shared address space'],
    ['192.0.2.0/24', 'documentation', 'Documentation range (TEST-NET-1)'],
    ['198.51.100.0/24', 'documentation', 'Documentation range (TEST-NET-2)'],
    ['203.0.113.0/24', 'documentation', 'Documentation range (TEST-NET-3)'],
    ['0.0.0.0/8', 'reserved', '"This network" range'],
    ['127.0.0.0/8', 'loopback', 'Loopback range'],
    ['169.254.0.0/16', 'link-local', 'Link-local range'],
    ['224.0.0.0/4', 'multicast', 'Multicast range'],
    ['240.0.0.0/4', 'reserved', 'Reserved range']
  ];
  var V6_KINDS = [
    ['2001:db8::/32', 'documentation', 'IPv6 documentation prefix'],
    ['fc00::/7', 'ula', 'IPv6 unique local range'],
    ['fe80::/10', 'link-local', 'IPv6 link-local range'],
    ['ff00::/8', 'multicast', 'IPv6 multicast range'],
    ['::1/128', 'loopback', 'IPv6 loopback'],
    ['2000::/3', 'global', 'IPv6 global unicast (public)']
  ];
  function classify(x) {
    var c = parseAny(x);
    var table = c.v === 6 ? V6_KINDS : V4_KINDS;
    for (var i = 0; i < table.length; i += 1) {
      if (contains(table[i][0], c)) return { kind: table[i][1], label: table[i][2], within: table[i][0], rfc1918: table[i][1] === 'rfc1918', rfc6598: table[i][1] === 'rfc6598', private: table[i][1] === 'rfc1918' || table[i][1] === 'rfc6598' || table[i][1] === 'ula' };
    }
    for (var j = 0; j < table.length; j += 1) {
      if (overlaps(table[j][0], c)) return { kind: 'mixed', label: 'Partly ' + table[j][2] + ', partly other addresses', within: null, rfc1918: false, rfc6598: false, private: false };
    }
    return { kind: c.v === 6 ? 'global' : 'public', label: c.v === 6 ? 'IPv6 address outside the global unicast range' : 'Publicly routable range', within: null, rfc1918: false, rfc6598: false, private: false };
  }
  function isRfc1918(x) { return classify(x).rfc1918; }
  function isRfc6598(x) { return classify(x).rfc6598; }

  // ------------------------------------------------------------------ AWS checks
  var FORBIDDEN_V4 = [
    ['0.0.0.0/8', 'the "this network" range'],
    ['127.0.0.0/8', 'the loopback range'],
    ['169.254.0.0/16', 'the link-local range'],
    ['224.0.0.0/4', 'the multicast range']
  ];

  // checkVpc('10.20.0.0/16') -> { ok, errors, warnings, notes, cidr, kind }
  function checkVpc(x) {
    var out = { ok: false, errors: [], warnings: [], notes: [], cidr: null, kind: null, v: null };
    var c;
    try { c = parse(x); } catch (e) { out.errors.push(e.message); return out; }
    out.cidr = toString(c);
    out.v = c.v;
    out.kind = classify(c);
    if (!c.canonical) out.warnings.push('AWS stores this block as ' + out.cidr + ' (the host bits after /' + c.prefix + ' become zero).');
    if (c.v === 4) {
      if (c.prefix < 16) out.errors.push('A VPC IPv4 block can be at most a /16 (65,536 addresses); a /' + c.prefix + ' is larger. Use a /16, or add more CIDR blocks to the VPC later.');
      if (c.prefix > 28) out.errors.push('A VPC IPv4 block must be a /28 (16 addresses) or larger; a /' + c.prefix + ' is smaller.');
      FORBIDDEN_V4.forEach(function (f) { if (overlaps(c, f[0])) out.errors.push('AWS does not allow ' + f[0] + ' (' + f[1] + ') in a VPC.'); });
      if (overlaps(c, '172.17.0.0/16')) out.warnings.push('Some AWS services, such as AWS Cloud9 and Amazon SageMaker AI, use 172.17.0.0/16; avoid it to prevent address conflicts.');
      if (overlaps(c, '172.31.0.0/16')) out.notes.push('The default VPC in every Region uses 172.31.0.0/16, so most organisations keep it out of their own plans.');
      if (overlaps(c, '198.19.0.0/16')) out.notes.push('AWS restricts 198.19.0.0/16 when you add secondary CIDR blocks.');
      if (out.kind.kind === 'rfc1918') out.notes.push(out.kind.label + ' (' + out.kind.within + '), as AWS recommends.');
      else if (out.kind.kind === 'rfc6598') out.notes.push('RFC 6598 shared address space (100.64.0.0/10): allowed in a VPC, and often used for container or secondary ranges.');
      else if (out.kind.kind === 'documentation') out.warnings.push(out.kind.label + ': fine for examples, not for a real network.');
      else if (out.kind.kind === 'public' || out.kind.kind === 'mixed') out.warnings.push('This range is publicly routable. Use it only if your organisation owns it (for example through BYOIP); otherwise the real internet hosts in it become unreachable from the VPC.');
    } else {
      if (c.prefix < 44 || c.prefix > 60 || c.prefix % 4 !== 0) out.errors.push('A VPC IPv6 block must be /44 to /60 in steps of /4 (/44, /48, /52, /56 or /60); an Amazon-provided block is a /56.');
      if (out.kind.kind === 'documentation') out.notes.push('2001:db8::/32 is the documentation prefix. An Amazon-provided /56 comes from Amazon\'s pool; you cannot choose it.');
      else if (out.kind.kind !== 'global') out.warnings.push(out.kind.label + ': not a global unicast range.');
    }
    out.ok = out.errors.length === 0;
    return out;
  }

  // checkSubnet('10.20.10.0/24', '10.20.0.0/16') -> { ok, errors, warnings }
  function checkSubnet(x, vpc) {
    var out = { ok: false, errors: [], warnings: [], cidr: null };
    var c;
    try { c = parse(x); } catch (e) { out.errors.push(e.message); return out; }
    out.cidr = toString(c);
    if (!c.canonical) out.warnings.push('AWS stores this block as ' + out.cidr + '.');
    if (c.v === 4 && (c.prefix < 16 || c.prefix > 28)) out.errors.push('An IPv4 subnet must be /16 to /28; /' + c.prefix + ' is outside that range.');
    if (c.v === 6 && (c.prefix < 44 || c.prefix > 64 || c.prefix % 4 !== 0)) out.errors.push('An IPv6 subnet must be /44 to /64 in steps of /4 (/64 is the usual size).');
    if (vpc) {
      var V;
      try { V = parse(vpc); } catch (e) { out.errors.push('VPC block: ' + e.message); }
      if (V && V.v !== c.v) out.errors.push('The subnet is IPv' + c.v + ' but the VPC block is IPv' + V.v + '.');
      else if (V && !contains(V, c)) out.errors.push(out.cidr + ' is not inside the VPC block ' + toString(V) + '.');
    }
    out.ok = out.errors.length === 0;
    return out;
  }

  // ------------------------------------------------------------------ subnet details
  // The five addresses AWS reserves in every subnet.
  function reserved(x, opts) {
    var c = parse(x);
    var total = pow2(c.bits - c.prefix);
    if (total < BigInt(8)) return [];
    var last = c.n + total - ONE;
    var isVpcBase = false;
    if (opts && opts.vpc) { try { isVpcBase = parse(opts.vpc).n === c.n; } catch (e) { isVpcBase = false; } }
    if (c.v === 4) {
      return [
        { ip: formatIp(4, c.n), role: 'network', label: 'Network address' },
        { ip: formatIp(4, c.n + ONE), role: 'router', label: 'VPC router' },
        { ip: formatIp(4, c.n + BigInt(2)), role: 'dns', label: isVpcBase ? 'Amazon DNS server (VPC base + 2)' : 'Reserved for DNS (the Amazon DNS server is the VPC base + 2)' },
        { ip: formatIp(4, c.n + BigInt(3)), role: 'future', label: 'Reserved for future use' },
        { ip: formatIp(4, last), role: 'broadcast', label: 'Broadcast address (a VPC does not support broadcast)' }
      ];
    }
    return [
      { ip: formatIp(6, c.n), role: 'base', label: 'Subnet base (reserved)' },
      { ip: formatIp(6, c.n + ONE), role: 'router', label: 'VPC router' },
      { ip: formatIp(6, c.n + BigInt(2)), role: 'reserved', label: 'Reserved by AWS' },
      { ip: formatIp(6, c.n + BigInt(3)), role: 'reserved', label: 'Reserved by AWS' },
      { ip: formatIp(6, last), role: 'last', label: 'Last address (reserved)' }
    ];
  }

  // info('10.20.0.0/24') -> { cidr, v, prefix, network, broadcast, first, lastUsable, last, total, usable, reserved, mask }
  // total and usable are Numbers for IPv4 and BigInts for IPv6.
  function info(x, opts) {
    var c = parse(x);
    var total = pow2(c.bits - c.prefix);
    var last = c.n + total - ONE;
    var hasUsable = total > BigInt(5);
    return {
      cidr: toString(c), v: c.v, prefix: c.prefix, canonical: c.canonical,
      network: formatIp(c.v, c.n), last: formatIp(c.v, last),
      broadcast: c.v === 4 ? formatIp(4, last) : null,
      first: hasUsable ? formatIp(c.v, c.n + BigInt(4)) : null,
      lastUsable: hasUsable ? formatIp(c.v, last - ONE) : null,
      total: c.v === 4 ? Number(total) : total,
      usable: c.v === 4 ? Math.max(0, Number(total) - 5) : (hasUsable ? total - BigInt(5) : ZERO),
      reserved: reserved(c, opts),
      mask: c.v === 4 ? formatIp(4, maskOf(4, c.prefix)) : null,
      hostBits: c.bits - c.prefix
    };
  }

  // Smallest IPv4 subnet (largest prefix, /16 to /28) whose usable addresses (size - 5) cover `hosts`; null if none.
  function prefixForHosts(hosts) {
    var h = Math.max(0, Math.ceil(Number(hosts) || 0));
    for (var p = 28; p >= 16; p -= 1) if (Math.pow(2, 32 - p) - 5 >= h) return p;
    return null;
  }

  // ------------------------------------------------------------------ allocation helpers
  function alignUp(x, sz) { return ((x + sz - ONE) / sz) * sz; }

  // First aligned free block of /prefix inside `within`, at or after `from` (an address BigInt), avoiding `taken`.
  function firstFit(within, prefix, taken, from) {
    var W = parse(within);
    var sz = pow2(W.bits - prefix);
    var end = W.n + pow2(W.bits - W.prefix);
    var list = (taken || []).map(parseAny).filter(function (t) { return t.v === W.v; })
      .sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; });
    var cand = alignUp(from && from > W.n ? from : W.n, sz);
    var guard = 0;
    while (cand + sz <= end && guard < 100000) {
      guard += 1;
      var c = make(W.v, cand, prefix);
      var clash = null;
      for (var i = 0; i < list.length; i += 1) if (overlaps(list[i], c)) { clash = list[i]; break; }
      if (!clash) return c;
      var next = clash.n + pow2(clash.bits - clash.prefix);
      cand = alignUp(next > cand ? next : cand + ONE, sz);
    }
    return null;
  }

  // Maximal aligned blocks of `within` that no block in `taken` touches.
  function freeBlocks(within, taken) {
    var W = parse(within);
    var list = (taken || []).map(parseAny).filter(function (t) { return t.v === W.v; });
    var out = [];
    function walk(c) {
      var any = false;
      for (var i = 0; i < list.length; i += 1) {
        if (contains(list[i], c)) return;
        if (overlaps(list[i], c)) any = true;
      }
      if (!any) { out.push(c); return; }
      if (c.prefix >= c.bits) return;
      var half = pow2(c.bits - c.prefix - 1);
      walk(make(c.v, c.n, c.prefix + 1));
      walk(make(c.v, c.n + half, c.prefix + 1));
    }
    walk(W);
    return out;
  }

  // The first /prefix in `pool` (default 10.0.0.0/8) that overlaps none of `avoid`; searching starts after
  // `opts.after` (a CIDR) when given and wraps round to the start of the pool.
  function suggest(prefix, avoid, opts) {
    opts = opts || {};
    var pool = parse(opts.pool || '10.0.0.0/8');
    var p = Number(prefix);
    if (!(p >= pool.prefix && p <= pool.bits)) return null;
    var taken = [];
    (avoid || []).forEach(function (a) { try { taken.push(parse(a)); } catch (e) { /* invalid entries are ignored */ } });
    var from = null;
    if (opts.after) { try { var A = parse(opts.after); from = A.n + pow2(A.bits - A.prefix); } catch (e) { from = null; } }
    var c = firstFit(pool, p, taken, from) || firstFit(pool, p, taken, null);
    return c ? toString(c) : null;
  }

  // ipv6Subnet('2001:db8:1234:1a00::/56', 1) -> '2001:db8:1234:1a01::/64'
  function ipv6Subnet(block, index, newPrefix) {
    var b = parse(block);
    if (b.v !== 6) throw CidrError('IPv6 allocation needs an IPv6 block, such as 2001:db8:1234:1a00::/56.');
    var np = newPrefix == null ? 64 : Number(newPrefix);
    if (!(np > b.prefix && np <= 128)) throw CidrError('A /' + np + ' cannot be allocated from a /' + b.prefix + '.');
    var count = pow2(np - b.prefix);
    var num = typeof index === 'bigint' ? Number(index) : Number(index);
    if (!isFinite(num) || Math.floor(num) !== num) throw CidrError('The index must be a whole number from 0 to ' + (count - ONE) + '.');
    var idx = typeof index === 'bigint' ? index : BigInt(num);
    if (idx < ZERO || idx >= count) throw CidrError('Index ' + idx + ' is out of range: a /' + b.prefix + ' holds ' + fmtCount(count) + ' /' + np + ' subnets (0 to ' + fmtCount(count - ONE) + ').');
    return formatIp(6, b.n + (idx << BigInt(128 - np))) + '/' + np;
  }
  function ipv6Count(block, newPrefix) {
    var b = parse(block);
    var np = newPrefix == null ? 64 : Number(newPrefix);
    return np > b.prefix ? pow2(np - b.prefix) : ZERO;
  }

  // binary('10.20.0.0/16') -> { bits, prefix, groups, network, host }. IPv4 groups are octets, IPv6 groups are 16 bits.
  function binary(x) {
    var c = parseAny(x);
    var s = c.n.toString(2);
    while (s.length < c.bits) s = '0' + s;
    var gs = c.v === 4 ? 8 : 16;
    var groups = [];
    for (var i = 0; i < c.bits; i += gs) groups.push(s.slice(i, i + gs));
    return { v: c.v, bits: s, prefix: c.prefix, groups: groups, groupSize: gs, network: s.slice(0, c.prefix), host: s.slice(c.prefix) };
  }

  // ------------------------------------------------------------------ the planner
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'tier'; }
  function azSuffix(az, i) {
    var m = /(\d[a-z])$/i.exec(String(az || ''));
    if (m) return m[1].slice(1).toLowerCase();
    return String.fromCharCode(97 + (i % 26));
  }
  function subnetName(prefix, tier, az, ai) { return (prefix || '') + (tier.short ? slug(tier.short) : slug(tier.name)) + '-' + azSuffix(az, ai); }
  function azNames(region, count) {
    var out = [];
    for (var i = 0; i < count; i += 1) out.push((region || 'ap-south-1') + String.fromCharCode(97 + i));
    return out;
  }

  /* plan({ vpc, azs, tiers: [{ name, short?, hosts?, start? }], mode: 'equal'|'hosts', prefix: 'auto'|16..28,
            namePrefix?, ipv6?: { cidr, start?, prefix? } })
     equal: every subnet gets the same size (auto = the largest size that fits every AZ and tier).
     hosts: each tier gets the smallest subnet whose usable addresses (size - 5) cover its host count.
     A tier with `start` is placed there (its AZ subnets follow one another); other subnets go into the first aligned
     free block (largest first in hosts mode). Results are listed tier by tier, AZ by AZ. */
  function plan(opts) {
    opts = opts || {};
    var out = { ok: false, errors: [], warnings: [], notes: [], vpc: null, vpcCheck: null, subnets: [], free: [], freeTotal: 0, usedTotal: 0, mode: opts.mode === 'hosts' ? 'hosts' : 'equal', prefix: null, ipv6: null };
    var vc = checkVpc(opts.vpc);
    out.vpcCheck = vc;
    if (!vc.ok) { out.errors = vc.errors.slice(); return out; }
    var vpc = parse(opts.vpc);
    if (vpc.v !== 4) { out.errors.push('Plan the subnets from the VPC\'s IPv4 block; add IPv6 /64s with the IPv6 option.'); return out; }
    out.vpc = info(vpc);
    var azs = (opts.azs || []).filter(Boolean);
    var tiers = (opts.tiers || []).filter(function (t) { return t && String(t.name || '').trim(); });
    if (!azs.length) out.errors.push('Choose at least one Availability Zone.');
    if (!tiers.length) out.errors.push('Add at least one tier.');
    if (out.errors.length) return out;
    var n = azs.length * tiers.length;
    var vpcSize = Number(pow2(32 - vpc.prefix));

    var prefixes = [];
    if (out.mode === 'equal') {
      var p;
      if (opts.prefix === 'auto' || opts.prefix == null || opts.prefix === '') {
        p = vpc.prefix + Math.ceil(Math.log2(n));
        if (p > 28) {
          out.errors.push(n + ' subnets do not fit in ' + toString(vpc) + ': even at the smallest size, /28 (16 addresses), they need ' + fmtCount(n * 16) + ' addresses and the VPC has ' + fmtCount(vpcSize) + '. Use a larger VPC block, fewer tiers or fewer AZs.');
          return out;
        }
      } else {
        p = parseInt(opts.prefix, 10);
        if (!(p >= 16 && p <= 28)) { out.errors.push('Subnets must be /16 to /28.'); return out; }
        if (p < vpc.prefix) { out.errors.push('A /' + p + ' subnet is larger than the /' + vpc.prefix + ' VPC.'); return out; }
        if (n * Math.pow(2, 32 - p) > vpcSize) {
          out.errors.push(n + ' subnets of /' + p + ' need ' + fmtCount(n * Math.pow(2, 32 - p)) + ' addresses, but ' + toString(vpc) + ' has ' + fmtCount(vpcSize) + '. Choose a smaller subnet size or a larger VPC.');
          return out;
        }
      }
      out.prefix = p;
      tiers.forEach(function () { prefixes.push(p); });
    } else {
      tiers.forEach(function (t) {
        var tp = prefixForHosts(t.hosts);
        if (tp === null) out.errors.push('Tier "' + t.name + '" needs ' + fmtCount(Number(t.hosts)) + ' addresses per subnet; the largest subnet, a /16, has 65,531 usable.');
        else if (tp < vpc.prefix) out.errors.push('Tier "' + t.name + '" needs a /' + tp + ' per subnet, which is larger than the /' + vpc.prefix + ' VPC.');
        prefixes.push(tp);
      });
      if (out.errors.length) return out;
    }

    var allocated = [];
    // 1) tiers with a fixed start address
    tiers.forEach(function (t, ti) {
      if (!t.start || out.errors.length) return;
      var st;
      try { st = parseIp(t.start); } catch (e) { out.errors.push('Tier "' + t.name + '" start: ' + e.message); return; }
      if (st.v !== 4) { out.errors.push('Tier "' + t.name + '": the start must be an IPv4 address.'); return; }
      var sz = pow2(32 - prefixes[ti]);
      if (st.n % sz !== ZERO) {
        var down = st.n - (st.n % sz);
        out.errors.push('Tier "' + t.name + '": ' + t.start + ' is not a valid start for /' + prefixes[ti] + ' subnets (they start on multiples of ' + fmtCount(sz) + ' addresses); use ' + formatIp(4, down) + ' or ' + formatIp(4, down + sz) + '.');
        return;
      }
      azs.forEach(function (az, ai) {
        if (out.errors.length) return;
        var c = make(4, st.n + BigInt(ai) * sz, prefixes[ti]);
        if (!contains(vpc, c)) { out.errors.push('Tier "' + t.name + '": the subnet for ' + az + ' (' + toString(c) + ') falls outside the VPC ' + toString(vpc) + '.'); return; }
        var clash = allocated.filter(function (a) { return overlaps(a.c, c); })[0];
        if (clash) { out.errors.push('Tier "' + t.name + '": ' + toString(c) + ' overlaps ' + toString(clash.c) + ' (' + clash.tier.name + ', ' + clash.az + ').'); return; }
        allocated.push({ c: c, ti: ti, ai: ai, tier: t, az: az });
      });
    });
    if (out.errors.length) return out;

    // 2) every other subnet: first aligned free block (largest first when sizing by host count)
    var rest = [];
    tiers.forEach(function (t, ti) { if (!t.start) azs.forEach(function (az, ai) { rest.push({ ti: ti, ai: ai, tier: t, az: az, prefix: prefixes[ti] }); }); });
    if (out.mode === 'hosts') rest.sort(function (a, b) { return a.prefix - b.prefix || a.ti - b.ti || a.ai - b.ai; });
    for (var r = 0; r < rest.length; r += 1) {
      var q = rest[r];
      var c = firstFit(vpc, q.prefix, allocated.map(function (a) { return a.c; }), null);
      if (!c) {
        var usedSoFar = allocated.reduce(function (s, a) { return s + Number(pow2(32 - a.c.prefix)); }, 0);
        out.errors.push('No room for tier "' + q.tier.name + '" in ' + q.az + ': it needs a /' + q.prefix + ' (' + fmtCount(Math.pow(2, 32 - q.prefix)) + ' addresses) and ' + fmtCount(vpcSize - usedSoFar) + ' addresses are left, with no aligned free /' + q.prefix + '. Use smaller subnets or a larger VPC.');
        return out;
      }
      allocated.push({ c: c, ti: q.ti, ai: q.ai, tier: q.tier, az: q.az });
    }
    allocated.sort(function (a, b) { return a.ti - b.ti || a.ai - b.ai; });

    // 3) optional IPv6: one /64 (or opts.ipv6.prefix) per subnet, by index in display order
    var v6 = null;
    if (opts.ipv6 && opts.ipv6.cidr) {
      var c6 = checkVpc(opts.ipv6.cidr);
      if (!c6.ok || c6.v !== 6) { out.errors.push('IPv6 block: ' + (c6.errors[0] || 'enter an IPv6 block such as 2001:db8:1234:1a00::/56.')); return out; }
      var b6 = parse(opts.ipv6.cidr);
      var p6 = opts.ipv6.prefix ? Number(opts.ipv6.prefix) : 64;
      var start6 = Math.max(0, Math.floor(Number(opts.ipv6.start) || 0));
      var cap = Number(ipv6Count(b6, p6));
      if (start6 + allocated.length > cap) { out.errors.push('IPv6: ' + allocated.length + ' subnets from index ' + start6 + ' do not fit; a /' + b6.prefix + ' holds ' + fmtCount(cap) + ' /' + p6 + 's (indexes 0 to ' + fmtCount(cap - 1) + ').'); return out; }
      v6 = allocated.map(function (a, i) { return { cidr: ipv6Subnet(b6, start6 + i, p6), index: start6 + i }; });
      out.ipv6 = { cidr: toString(b6), prefix: p6, count: cap, start: start6, notes: c6.notes.concat(c6.warnings) };
    }

    out.subnets = allocated.map(function (a, i) {
      var inf = info(a.c, { vpc: vpc });
      return { name: subnetName(opts.namePrefix, a.tier, a.az, a.ai), tier: a.tier.name, az: a.az, cidr: inf.cidr, prefix: a.c.prefix,
        total: inf.total, usable: inf.usable, first: inf.first, lastUsable: inf.lastUsable, reserved: inf.reserved,
        ipv6: v6 ? v6[i].cidr : null, ipv6Index: v6 ? v6[i].index : null };
    });
    tiers.forEach(function (t, ti) {
      var need = Math.ceil(Number(t.hosts) || 0);
      var usable = Math.pow(2, 32 - prefixes[ti]) - 5;
      if (need > usable) out.warnings.push('Tier "' + t.name + '" needs ' + fmtCount(need) + ' addresses per subnet, but a /' + prefixes[ti] + ' has only ' + fmtCount(usable) + ' usable.');
    });
    out.usedTotal = allocated.reduce(function (s, a) { return s + Number(pow2(32 - a.c.prefix)); }, 0);
    out.freeTotal = vpcSize - out.usedTotal;
    out.free = freeBlocks(vpc, allocated.map(function (a) { return a.c; })).map(toString);
    if (vc.warnings.length) out.warnings = vc.warnings.concat(out.warnings);
    out.notes = vc.notes.slice();
    out.ok = true;
    return out;
  }

  // ------------------------------------------------------------------ CSV
  function csvCell(v) { var s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function toCsv(header, rows) { return [header].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n'; }
  function planCsv(p) {
    var hasV6 = p.subnets.some(function (s) { return s.ipv6; });
    var header = ['Subnet', 'AZ', 'Tier', 'CIDR', 'Usable addresses', 'Reserved addresses'];
    if (hasV6) header.push('IPv6 CIDR');
    var rows = p.subnets.map(function (s) {
      var row = [s.name, s.az, s.tier, s.cidr, String(s.usable), s.reserved.map(function (x) { return x.ip + ' ' + x.role; }).join('; ')];
      if (hasV6) row.push(s.ipv6 || '');
      return row;
    });
    return toCsv(header, rows);
  }

  // ------------------------------------------------------------------ presets (catalogue: cidr-planner)
  var KL_OTHERS = [
    { label: 'Default VPC (every Region)', cidr: '172.31.0.0/16' },
    { label: 'Pune warehouse (on-premises)', cidr: '192.168.40.0/22' },
    { label: 'Next KiranaLoop VPC (planned)', cidr: '10.21.0.0/16' }
  ];
  var KL_TIERS = [
    { name: 'public', short: 'public', hosts: 50, start: '10.20.0.0' },
    { name: 'private (app)', short: 'app', hosts: 200, start: '10.20.10.0' },
    { name: 'isolated (data)', short: 'data', hosts: 20, start: '10.20.20.0' }
  ];
  var PRESETS = {
    'kl-vpc': {
      title: 'KiranaLoop kl-vpc', vpc: '10.20.0.0/16', region: 'ap-south-1', azCount: 2, mode: 'equal', prefix: 24, namePrefix: 'kl-',
      tiers: KL_TIERS, others: KL_OTHERS, ipv6: null, binary: false,
      intro: 'kl-vpc uses /24 subnets placed on readable boundaries: the third number is 0–1 for public, 10–11 for app and 20–21 for data, one per AZ.'
    },
    'overlap-onprem': {
      title: 'Overlap with a distributor\'s network', vpc: '10.20.0.0/16', region: 'ap-south-1', azCount: 2, mode: 'equal', prefix: 24, namePrefix: 'kl-',
      tiers: KL_TIERS,
      others: [{ label: 'Distributor DS-HYD-0007 (on-premises)', cidr: '10.20.128.0/17' }].concat(KL_OTHERS),
      ipv6: null, binary: false,
      intro: 'The distributor DS-HYD-0007 uses 10.20.128.0/17 on its own network. A VPN or Transit Gateway route to it would point into kl-vpc\'s own range.'
    },
    'ipv6-dual-stack': {
      title: 'Dual-stack kl-vpc', vpc: '10.20.0.0/16', region: 'ap-south-1', azCount: 2, mode: 'equal', prefix: 24, namePrefix: 'kl-',
      tiers: KL_TIERS, others: KL_OTHERS, ipv6: { cidr: '2001:db8:1234:1a00::/56', start: 0 }, binary: false,
      intro: 'An Amazon-provided /56 holds 256 /64 subnets (indexes 0 to 255). This preset uses the documentation prefix 2001:db8::/32; AWS assigns the real /56.'
    },
    'small-vpc': {
      title: 'A /24 VPC that is too small', vpc: '10.20.0.0/24', region: 'ap-south-1', azCount: 3, mode: 'equal', prefix: 'auto', namePrefix: 'kl-',
      tiers: [
        { name: 'public', short: 'public', hosts: 20 },
        { name: 'private (app)', short: 'app', hosts: 200 },
        { name: 'isolated (data)', short: 'data', hosts: 20 }
      ],
      others: [], ipv6: null, binary: false,
      intro: 'Three tiers in three AZs need nine subnets. Try sizing by host count to see what the app tier really needs.'
    }
  };
  function preset(id) {
    var p = PRESETS[id] || PRESETS['kl-vpc'];
    return JSON.parse(JSON.stringify(p));
  }
  // The plan() options for a preset (AZ names from the region and AZ count).
  function presetPlanOptions(p) {
    return { vpc: p.vpc, azs: azNames(p.region, p.azCount), tiers: p.tiers, mode: p.mode, prefix: p.prefix, namePrefix: p.namePrefix, ipv6: p.ipv6 };
  }

  var api = {
    parse: parse, parseAny: parseAny, parseIp: parseIp, formatIp: formatIp, toString: toString, normalise: normalise, isValid: isValid,
    size: size, contains: contains, overlaps: overlaps, relation: relation, findOverlaps: findOverlaps,
    classify: classify, isRfc1918: isRfc1918, isRfc6598: isRfc6598, checkVpc: checkVpc, checkSubnet: checkSubnet,
    info: info, reserved: reserved, prefixForHosts: prefixForHosts, firstFit: firstFit, freeBlocks: freeBlocks, suggest: suggest,
    ipv6Subnet: ipv6Subnet, ipv6Count: ipv6Count, binary: binary, plan: plan, azNames: azNames, toCsv: toCsv, planCsv: planCsv,
    fmtCount: fmtCount, presets: PRESETS, preset: preset, presetPlanOptions: presetPlanOptions
  };
  root.Cidr = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

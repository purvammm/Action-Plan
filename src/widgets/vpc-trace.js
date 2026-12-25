/* VPC packet-path tracer logic for the 'vpc-trace' widget (A8 item 2). Simulated routing logic, no DOM.
   Global `VpcTrace` in the browser, module.exports in Node; uses the global `Cidr` (src/widgets/cidr.js).
   trace(model, { source, destination, protocol, port, sourcePort }) returns hop-by-hop steps for the request and
   the reply: { ok, arrived, blocked, steps: [{ hop, dir, kind, component, check, result, matched, explanation, at }] }.
   Documented behaviour it follows (checked on 23 December 2026, docs.aws.amazon.com/vpc):
   - Routes: longest prefix match first; with equal prefixes static routes beat prefix-list routes, which beat
     propagated routes (route-tables-priority.html). Gateway endpoint routes use the service's prefix list.
   - Network ACLs are stateless: rules in ascending number, first match wins, final * rule denies; they apply where
     traffic crosses a subnet boundary, in both directions, so replies to ephemeral ports (1024-65535) need rules.
   - Security groups are stateful and allow-only; sources and destinations can be CIDRs, security groups (members'
     private addresses) or prefix lists. Replies to allowed connections are always allowed.
   - An internet gateway translates IPv4 one to one, so an interface needs a public IPv4 address or Elastic IP.
     A NAT gateway (public subnet, Elastic IP) rewrites the source to its own address and a port in 1024-65535.
   - Endpoint policies never grant access; a deny or a missing allow stops the request.
   Simplified: one VPC CIDR, no IGW ingress routing, no middlebox routes, IAM identity policies not evaluated. */
(function (root) {
  'use strict';
  var Cidr = root.Cidr;
  if (!Cidr && typeof require === 'function') { try { Cidr = require('./cidr.js'); } catch (e) { Cidr = null; } }

  var EPHEMERAL = '1024–65535';
  var DEFAULT_SPORT = 41000;
  var NAT_PORT = 30044;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function arr(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
  function byId(list, id) {
    list = list || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function firstSentence(s) { var m = /^(.*?[.!?])(\s|$)/.exec(String(s || '')); return m ? m[1] : String(s || ''); }

  // ------------------------------------------------------------------ protocols, ports, addresses
  function normProto(p) {
    var s = String(p == null ? 'all' : p).toLowerCase().trim();
    if (s === '-1' || s === 'all' || s === '*' || s === '') return 'all';
    if (s === '6') return 'tcp';
    if (s === '17') return 'udp';
    if (s === '1') return 'icmp';
    return s;
  }
  function parsePorts(spec) {
    if (spec == null || spec === '') return { all: true, from: 0, to: 65535 };
    var s = String(spec).trim().toLowerCase();
    if (s === 'all' || s === '-1' || s === '*' || s === '0-65535') return { all: true, from: 0, to: 65535 };
    var m = /^(\d{1,5})\s*(?:[-–]\s*(\d{1,5}))?$/.exec(s);
    if (!m) return null;
    var from = parseInt(m[1], 10), to = m[2] != null ? parseInt(m[2], 10) : from;
    if (from > 65535 || to > 65535 || from > to) return null;
    return { all: false, from: from, to: to };
  }
  function portsLabel(spec) {
    var p = parsePorts(spec);
    if (!p) return String(spec);
    if (p.all) return 'all ports';
    return p.from === p.to ? String(p.from) : p.from + '–' + p.to;
  }
  function trafficLabel(proto, ports) {
    var p = normProto(proto);
    if (p === 'all') return 'all traffic';
    if (p === 'icmp') return 'ICMP';
    return p.toUpperCase() + ' ' + portsLabel(ports);
  }
  function protoMatch(ruleProto, proto) { var r = normProto(ruleProto); return r === 'all' || r === normProto(proto); }
  function portMatch(rule, proto, port) {
    if (normProto(rule.proto) === 'all' || normProto(proto) === 'icmp') return true;
    var p = parsePorts(rule.ports);
    return !!p && (p.all || (port >= p.from && port <= p.to));
  }
  function ipFamily(ip) { try { return Cidr.parseIp(ip).v; } catch (e) { return 0; } }
  function cidrHas(cidr, ip) { try { return Cidr.contains(cidr, ip); } catch (e) { return false; } }
  function prefixLen(cidr) { try { return Cidr.parse(cidr).prefix; } catch (e) { return -1; } }

  // The smallest CIDR that covers every block in the list (10.20.10.0/24 + 10.20.11.0/24 -> 10.20.10.0/23).
  function cover(cidrs) {
    var cs = arr(cidrs).map(function (c) { return Cidr.parse(c); });
    if (!cs.length) return null;
    var p = Math.min.apply(null, cs.map(function (c) { return c.prefix; }));
    for (; p >= 0; p -= 1) {
      var shift = BigInt(cs[0].bits - p);
      var head = cs[0].n >> shift;
      if (cs.every(function (c) { return c.v === cs[0].v && (c.n >> shift) === head; })) return Cidr.formatIp(cs[0].v, head << shift) + '/' + p;
    }
    return null;
  }

  // ------------------------------------------------------------------ prefix lists, security groups, NACLs
  function prefixList(model, id) { return byId(model.prefixLists, id); }
  // The most specific entry of prefix list `id` that contains ip, or null.
  function plMatch(model, id, ip) {
    var pl = prefixList(model, id);
    if (!pl) return null;
    var best = null;
    arr(pl.cidrs).forEach(function (c) { if (cidrHas(c, ip) && (!best || prefixLen(c) > prefixLen(best))) best = c; });
    return best;
  }
  function isSgId(model, id) { return !!byId(model.securityGroups, id); }
  function peerLabel(model, peer) {
    var pl = /^pl-/.test(String(peer)) ? prefixList(model, peer) : null;
    return pl ? peer + ' (' + pl.name + ')' : String(peer);
  }
  function sgRuleLabel(model, r, dir) { return trafficLabel(r.proto, r.ports) + (dir === 'inbound' ? ' from ' : ' to ') + peerLabel(model, r.peer); }
  function naclRuleLabel(r) { return 'rule ' + r.rule + ': ' + trafficLabel(r.proto, r.ports) + ' ' + r.cidr + ' ' + (r.action === 'deny' ? 'deny' : 'allow'); }

  function peerMatches(model, peer, ip, peerSgs) {
    peer = String(peer || '').trim();
    if (/^pl-/.test(peer)) return !!plMatch(model, peer, ip);
    if (isSgId(model, peer)) return !!(peerSgs && peerSgs.indexOf(peer) >= 0);
    return cidrHas(peer, ip);
  }
  // Security groups: the union of the allow rules of every group on the interface.
  function evalSg(model, sgIds, dir, proto, port, ip, peerSgs) {
    var near = [];
    for (var i = 0; i < sgIds.length; i += 1) {
      var sg = byId(model.securityGroups, sgIds[i]);
      if (!sg) continue;
      var rules = arr(sg[dir]);
      for (var j = 0; j < rules.length; j += 1) {
        var r = rules[j];
        if (!r || r.off) continue;
        var trafficOk = protoMatch(r.proto, proto) && portMatch(r, proto, port);
        var peerOk = peerMatches(model, r.peer, ip, peerSgs);
        if (trafficOk && peerOk) return { allowed: true, sg: sg.id, rule: r };
        if (trafficOk || peerOk) near.push({ sg: sg.id, rule: r, trafficOk: trafficOk, peerOk: peerOk });
      }
    }
    return { allowed: false, near: near };
  }
  function naclRules(nacl, dir) {
    return arr(nacl && nacl[dir]).filter(function (r) { return r && !r.off; }).slice().sort(function (a, b) { return a.rule - b.rule; });
  }
  // First matching rule by ascending number; no match means the final * rule (deny).
  function evalNacl(nacl, dir, proto, port, ip) {
    var rules = naclRules(nacl, dir);
    for (var i = 0; i < rules.length; i += 1) {
      var r = rules[i];
      if (protoMatch(r.proto, proto) && portMatch(r, proto, port) && cidrHas(r.cidr, ip)) return { action: r.action === 'deny' ? 'deny' : 'allow', rule: r.rule, r: r, checked: rules.slice(0, i + 1) };
    }
    return { action: 'deny', rule: '*', r: null, checked: rules };
  }
  // ------------------------------------------------------------------ routes
  var ROUTE_RANK = { 'static': 0, 'prefix-list': 1, 'propagated': 2 };
  function gatewayFor(model, target) { return byId(model.gateways, target); }
  function routeLabel(c) { return c.dest + ' → ' + c.target + (c.type === 'prefix-list' && c.via ? ' (entry ' + c.via + ')' : ''); }

  // Longest prefix match over the active routes of one route table.
  function lookup(model, rt, ip) {
    var fam = ipFamily(ip);
    var candidates = arr(rt && rt.routes).filter(function (r) { return r && !r.off; }).map(function (r) {
      var dest = String(r.dest);
      if (/^pl-/.test(dest)) {
        var via = plMatch(model, dest, ip);
        return { dest: dest, target: r.target, type: 'prefix-list', matches: !!via, prefix: via ? prefixLen(via) : null, via: via };
      }
      var fam2 = 0;
      try { fam2 = Cidr.parse(dest).v; } catch (e) { fam2 = 0; }
      var ok = fam2 === fam && cidrHas(dest, ip);
      return { dest: dest, target: r.target, type: r.propagated ? 'propagated' : 'static', matches: ok, prefix: prefixLen(dest), via: null };
    });
    var matching = candidates.filter(function (c) { return c.matches; }).sort(function (a, b) {
      return (b.prefix - a.prefix) || (ROUTE_RANK[a.type] - ROUTE_RANK[b.type]);
    });
    var winner = matching[0] || null;
    var tie = !!(winner && matching[1] && matching[1].prefix === winner.prefix);
    return { candidates: candidates, matching: matching, winner: winner, tie: tie };
  }

  // ------------------------------------------------------------------ policies (endpoint and resource policies)
  function wild(p, ci) {
    return new RegExp('^' + String(p).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', ci ? 'i' : '');
  }
  function anyMatch(patterns, value, ci) { return arr(patterns).some(function (p) { return wild(p, ci).test(String(value == null ? '' : value)); }); }
  var NEGATED = /^(StringNotEquals|StringNotEqualsIgnoreCase|StringNotLike|ArnNotEquals|ArnNotLike)$/;
  function lowerKeys(o) { var out = {}; Object.keys(o || {}).forEach(function (k) { if (o[k] != null) out[k.toLowerCase()] = o[k]; }); return out; }

  // One condition key test. A missing key is false, except for negated operators (true) and ...IfExists (true).
  function condTrue(op, key, values, ctx) {
    var base = op.replace(/IfExists$/, '');
    var ifExists = base !== op;
    var k = String(key).toLowerCase();
    var has = Object.prototype.hasOwnProperty.call(ctx, k);
    if (base === 'Null') { var wantMissing = String(arr(values)[0]).toLowerCase() === 'true'; return wantMissing ? !has : has; }
    if (!has) return ifExists || NEGATED.test(base);
    var actual = String(ctx[k]);
    var vals = arr(values).map(String);
    switch (base) {
      case 'StringEquals': case 'ArnEquals': return vals.indexOf(actual) >= 0;
      case 'StringEqualsIgnoreCase': return vals.some(function (v) { return v.toLowerCase() === actual.toLowerCase(); });
      case 'StringNotEquals': case 'ArnNotEquals': return vals.indexOf(actual) < 0;
      case 'StringNotEqualsIgnoreCase': return !vals.some(function (v) { return v.toLowerCase() === actual.toLowerCase(); });
      case 'StringLike': case 'ArnLike': return vals.some(function (v) { return wild(v).test(actual); });
      case 'StringNotLike': case 'ArnNotLike': return !vals.some(function (v) { return wild(v).test(actual); });
      case 'Bool': return vals.some(function (v) { return v.toLowerCase() === actual.toLowerCase(); });
      default: return false;
    }
  }
  function stmtParts(st, ctx) {
    var act = st.Action != null ? anyMatch(st.Action, ctx.action, true) : st.NotAction != null ? !anyMatch(st.NotAction, ctx.action, true) : false;
    var res = st.Resource != null ? anyMatch(st.Resource, ctx.resource) : st.NotResource != null ? !anyMatch(st.NotResource, ctx.resource) : true;
    var pr = true;
    if (st.Principal != null && st.Principal !== '*' && !(st.Principal && st.Principal.AWS === '*')) pr = anyMatch(arr(st.Principal.AWS || st.Principal), ctx.principal || '');
    var cond = st.Condition || {};
    var failed = [];
    Object.keys(cond).forEach(function (op) {
      Object.keys(cond[op] || {}).forEach(function (key) { if (!condTrue(op, key, cond[op][key], ctx)) failed.push({ op: op, key: key, values: arr(cond[op][key]) }); });
    });
    return { action: act, resource: res, principal: pr, condition: failed.length === 0, failed: failed };
  }
  // evalPolicy(null) is the default full-access policy. Explicit deny wins; then any allow; else implicit deny.
  function evalPolicy(policy, request) {
    if (!policy) return { decision: 'allow', sid: null, near: [] };
    var ctx = lowerKeys(request);
    var stmts = arr(policy.Statement);
    var allow = null, near = [];
    for (var i = 0; i < stmts.length; i += 1) {
      var st = stmts[i];
      if (!st || st.off) continue;
      var p = stmtParts(st, ctx);
      var applies = p.action && p.resource && p.principal && p.condition;
      var sid = st.Sid || ('statement ' + (i + 1));
      if (applies && st.Effect === 'Deny') return { decision: 'deny', sid: sid, statement: st, near: [] };
      if (applies && !allow) allow = { sid: sid, statement: st };
      if (!applies && st.Effect !== 'Deny' && p.action) near.push({ sid: sid, parts: p });
    }
    if (allow) return { decision: 'allow', sid: allow.sid, statement: allow.statement, near: [] };
    return { decision: 'implicit-deny', sid: null, near: near };
  }
  // ------------------------------------------------------------------ step helpers
  function addStep(T, s) {
    var st = { hop: T.res.steps.length + 1, dir: s.dir, kind: s.kind, component: s.component, check: s.check,
      result: s.ok === false ? 'fail' : 'pass', matched: s.matched || '', explanation: s.explanation || '', at: s.at || null };
    if (s.candidates) st.candidates = s.candidates;
    T.res.steps.push(st);
    if (st.result === 'fail' && !T.res.blocked) T.res.blocked = st;
    return st.result === 'pass';
  }

  // Suggested CIDR for a fix: the tier of the subnet holding ip (both app subnets -> 10.20.10.0/23), else the internet.
  function suggestPeer(model, ip) {
    var sn = arr(model.subnets).filter(function (s) { return cidrHas(s.cidr, ip); })[0];
    if (sn) return cover(arr(model.subnets).filter(function (s) { return s.tier === sn.tier; }).map(function (s) { return s.cidr; })) || sn.cidr;
    var pl = arr(model.prefixLists).filter(function (p) { return arr(p.cidrs).some(function (c) { return cidrHas(c, ip); }); })[0];
    if (pl) return '0.0.0.0/0 (or the ranges in ' + pl.id + ': ' + arr(pl.cidrs).join(', ') + ')';
    return ipFamily(ip) === 6 ? '::/0' : '0.0.0.0/0';
  }
  function whyPeer(model, peer, ip) {
    peer = String(peer);
    if (/^pl-/.test(peer)) return ' (its entry ' + plMatch(model, peer, ip) + ' contains ' + ip + ')';
    if (isSgId(model, peer)) return ' (the other end is a member of ' + peer + ')';
    if (peer === '0.0.0.0/0' || peer === '::/0') return ' (' + peer + ' matches every address)';
    return ' (' + ip + ' is inside ' + peer + ')';
  }
  function rulesList(model, sgIds, dir) {
    var parts = [];
    sgIds.forEach(function (id) {
      var sg = byId(model.securityGroups, id);
      var rs = sg ? arr(sg[dir]).filter(function (r) { return r && !r.off; }) : [];
      parts.push(id + ': ' + (rs.length ? rs.map(function (r) { return sgRuleLabel(model, r, dir); }).join(', ') : 'none'));
    });
    return parts.join('; ') || 'none';
  }
  function nearHint(model, near, dir, traffic) {
    return arr(near).slice(0, 2).map(function (n) {
      var label = sgRuleLabel(model, n.rule, dir);
      if (n.peerOk) return ' The rule "' + label + '" in ' + n.sg + ' matches the ' + (dir === 'inbound' ? 'source' : 'destination') + ' but not ' + traffic + '.';
      return ' The rule "' + label + '" in ' + n.sg + ' allows ' + traffic + ', but only ' + (dir === 'inbound' ? 'from ' : 'to ') + peerLabel(model, n.rule.peer) + '.';
    }).join('');
  }

  function sgCheck(T, e, sgDir, port, ip, peerSgs, peerText) {
    var m = T.model;
    var traffic = trafficLabel(T.proto, port);
    var r = evalSg(m, e.sgs, sgDir, T.proto, port, ip, peerSgs);
    var word = sgDir === 'outbound' ? ' to ' : ' from ';
    var check = (sgDir === 'outbound' ? 'Outbound ' : 'Inbound ') + traffic + word + peerText;
    var comp = 'Security group ' + (r.allowed ? r.sg : (e.sgs.join(', ') || '(none)')) + ' on ' + e.name;
    if (r.allowed) {
      return addStep(T, { dir: 'request', kind: 'sg', component: comp, check: check, matched: sgDir + ' ' + sgRuleLabel(m, r.rule, sgDir),
        explanation: r.sg + ' allows ' + sgDir + ' ' + sgRuleLabel(m, r.rule, sgDir) + whyPeer(m, r.rule.peer, ip) + '. Security groups are stateful, so the reply will be allowed automatically.', at: e.at });
    }
    return addStep(T, { ok: false, dir: 'request', kind: 'sg', component: comp, check: check, matched: 'no matching rule (implicit deny)',
      explanation: 'Security group ' + (e.sgs.join(', ') || '(none)') + ' has no ' + sgDir + ' rule that allows ' + traffic + word + peerText + ', so the packet is dropped' + (sgDir === 'outbound' ? ' before it leaves ' : ' at ') + e.name + '. Security groups hold only allow rules; anything they do not allow is dropped. ' + (sgDir === 'outbound' ? 'Outbound' : 'Inbound') + ' rules: ' + rulesList(m, e.sgs, sgDir) + '.' + nearHint(m, r.near, sgDir, traffic), at: e.at });
  }

  // The reply side of a security group: stateful, so always allowed; says whether the rules alone would have allowed it.
  function sgStateful(T, e, sgDir, port, ip) {
    var names = e.sgs.join(', ') || '(none)';
    var alone = evalSg(T.model, e.sgs, sgDir, T.proto, port, ip, null).allowed;
    var text = sgDir === 'outbound'
      ? names + ' is stateful: it tracks the connection it allowed in, so the reply leaves without an outbound rule' + (alone ? '.' : ' (none of its outbound rules would allow this packet on its own).')
      : names + ' is stateful: it tracks the connection it allowed out, so the reply comes back in without an inbound rule' + (alone ? '.' : ' (none of its inbound rules would allow this packet on its own).');
    return addStep(T, { dir: 'reply', kind: 'sg', component: 'Security group ' + names + ' on ' + e.name, check: (sgDir === 'outbound' ? 'Outbound' : 'Inbound') + ' reply ' + trafficLabel(T.proto, port) + (sgDir === 'outbound' ? ' to ' : ' from ') + ip,
      matched: 'connection tracking (stateful)', explanation: text, at: e.at });
  }

  function naclStep(T, dir, subnet, naclDir, port, ip, isReply, replyTo) {
    var m = T.model;
    var nacl = byId(m.nacls, subnet.nacl);
    var comp = 'Network ACL ' + subnet.nacl + ' (subnet ' + subnet.id + ')';
    var at = { type: 'subnet', id: subnet.id };
    var traffic = trafficLabel(T.proto, port);
    var check = (naclDir === 'outbound' ? 'Outbound ' : 'Inbound ') + (isReply ? 'reply ' : '') + traffic + (naclDir === 'outbound' ? ' to ' : ' from ') + ip;
    if (!nacl) return addStep(T, { ok: false, dir: dir, kind: 'nacl', component: comp, check: check, matched: 'missing network ACL', explanation: 'Subnet ' + subnet.id + ' points at a network ACL that does not exist in this model.', at: at });
    var r = evalNacl(nacl, naclDir, T.proto, port, ip);
    var icmp = T.proto === 'icmp';
    if (r.action === 'allow') {
      return addStep(T, { dir: dir, kind: 'nacl', component: comp, check: check, matched: 'rule ' + r.rule,
        explanation: 'Rules are checked from the lowest number and the first match decides: ' + naclRuleLabel(r.r) + ' matches, so the packet passes.' +
          (isReply && !icmp ? ' NACLs are stateless, so the reply needs this rule: it goes to the client\'s ephemeral port ' + port + ' (clients use ports in ' + EPHEMERAL + ').' : ''), at: at });
    }
    var P = icmp ? 'ICMP' : T.proto.toUpperCase();
    var what;
    if (isReply && !icmp) what = P + ' to ' + EPHEMERAL + (naclDir === 'inbound' ? ' from ' + ip : '') + ' (the reply to ' + (replyTo || ip) + ' port ' + port + ')';
    else if (icmp) what = 'ICMP ' + (naclDir === 'outbound' ? 'to ' : 'from ') + ip;
    else what = P + ' ' + port + (naclDir === 'outbound' ? ' to ' : ' from ') + ip;
    var ruleText = r.rule === '*' ? 'rule * (deny all)' : 'rule ' + r.rule + ' (deny)';
    var why = r.rule === '*'
      ? ' Rules are checked from the lowest number; none of them matches (' + (r.checked.length ? r.checked.map(naclRuleLabel).join('; ') : 'the list is empty') + '), so the final * rule denies it.'
      : ' Rules are checked from the lowest number, and this deny comes before any allow that would match.';
    var fix = isReply && !icmp
      ? ' NACLs are stateless, so replies need their own rule: allow ' + P + ' ' + EPHEMERAL + (naclDir === 'outbound' ? ' to ' : ' from ') + suggestPeer(m, ip) + '.'
      : ' To fix it, add an allow for ' + (icmp ? 'ICMP' : P + ' ' + port) + (naclDir === 'outbound' ? ' to ' : ' from ') + suggestPeer(m, ip) + ' with a number lower than any deny that matches.';
    return addStep(T, { ok: false, dir: dir, kind: 'nacl', component: comp, check: check, matched: ruleText,
      explanation: 'NACL ' + nacl.id + ' ' + naclDir + ' ' + ruleText + ' blocks ' + what + '.' + why + fix, at: at });
  }

  function sameSubnetStep(T, dir, subnet) {
    return addStep(T, { dir: dir, kind: 'nacl', component: 'Network ACL ' + subnet.nacl + ' (subnet ' + subnet.id + ')', check: 'Crosses the subnet boundary?', matched: 'not evaluated (same subnet)',
      explanation: 'Both ends are in ' + subnet.id + ', so the packet never leaves the subnet and no network ACL is checked.', at: { type: 'subnet', id: subnet.id } });
  }
  function routeStep(T, dir, subnet, ip, hint) {
    var m = T.model;
    var rt = byId(m.routeTables, subnet.routeTable);
    var comp = 'Route table ' + subnet.routeTable + ' (subnet ' + subnet.id + ')';
    var at = { type: 'route', id: subnet.id };
    var check = 'Route for ' + ip;
    if (!rt) { addStep(T, { ok: false, dir: dir, kind: 'route', component: comp, check: check, matched: 'missing route table', explanation: 'Subnet ' + subnet.id + ' points at a route table that does not exist in this model.', at: at }); return null; }
    var L = lookup(m, rt, ip);
    var cands = L.candidates.map(function (c) { return { dest: c.dest, target: c.target, type: c.type, matches: c.matches, prefix: c.prefix, via: c.via, winner: c === L.winner }; });
    var all = L.candidates.length ? L.candidates.map(function (c) { return c.dest + ' → ' + c.target; }).join('; ') : 'none';
    if (!L.winner) {
      var noDefault = ipFamily(ip) === 4 && !L.candidates.some(function (c) { return c.dest === '0.0.0.0/0'; });
      addStep(T, { ok: false, dir: dir, kind: 'route', component: comp, check: check, matched: 'no matching route', candidates: cands,
        explanation: 'No route in ' + rt.id + ' matches ' + ip + ', so the VPC router drops the packet. Routes: ' + all + '.' + (noDefault ? ' There is no 0.0.0.0/0 route (to a NAT gateway or an internet gateway).' : '') + (hint ? ' ' + hint : ''), at: at });
      return null;
    }
    var w = L.winner;
    var g = w.target === 'local' ? null : gatewayFor(m, w.target);
    if (w.target === 'blackhole' || (w.target !== 'local' && (!g || g.off))) {
      addStep(T, { ok: false, dir: dir, kind: 'route', component: comp, check: check, matched: w.dest + ' → ' + w.target + ' (blackhole)', candidates: cands,
        explanation: 'The most specific match for ' + ip + ' is ' + w.dest + ' → ' + w.target + ', but ' + (w.target === 'blackhole' ? 'that route is a blackhole' : w.target + ' no longer exists, so the route is a blackhole') + ' and the packet is dropped.', at: at });
      return null;
    }
    var list = L.matching.map(function (c) { return c.dest + ' → ' + c.target + ' (/' + c.prefix + (c.via ? ' via ' + c.via : '') + ')'; }).join(', ');
    var tieText = L.tie ? ' Two routes have the same prefix length; ' + (w.type === 'static' ? 'a static route beats a prefix-list or propagated route.' : 'a prefix-list route beats a propagated route.') : '';
    addStep(T, { dir: dir, kind: 'route', component: comp, check: check, matched: routeLabel(w), candidates: cands,
      explanation: 'Longest prefix match for ' + ip + ': ' + (L.matching.length > 1 ? 'the routes that contain it are ' + list + ', and the most specific wins: ' : 'only one route contains it: ') + routeLabel(w) + '.' + tieText +
        (w.type === 'prefix-list' ? ' A prefix-list route competes with the length of the entry that matched.' : ''), at: at });
    return w;
  }

  function nearPolicyHint(near, ctx) {
    var c = lowerKeys(ctx);
    return arr(near).slice(0, 2).map(function (n) {
      var why = [];
      if (!n.parts.resource) why.push('its Resource does not match ' + ctx.resource);
      if (!n.parts.principal) why.push('its Principal does not match');
      n.parts.failed.forEach(function (f) {
        var actual = c[String(f.key).toLowerCase()];
        why.push('its condition ' + f.op + ' ' + f.key + ' = ' + f.values.join(' or ') + ' is not met' + (actual != null ? ' (this request has ' + actual + ')' : ' (the key is missing)'));
      });
      return why.length ? ' Statement ' + n.sid + ' matches the action, but ' + why.join(' and ') + '.' : '';
    }).join('');
  }

  function policyStep(T, kind, holder, ctx) {
    var policy = kind === 'endpoint' ? holder.policy : holder.resourcePolicy;
    var r = evalPolicy(policy, ctx);
    var reqText = ctx.action + ' on ' + ctx.resource;
    var name = kind === 'endpoint' ? 'Endpoint policy of ' + holder.id : (holder.resourcePolicyName || 'Resource policy') + ' of ' + holder.name;
    var at = kind === 'endpoint' ? { type: 'gateway', id: holder.id } : { type: 'external', id: holder.id };
    var check = 'Allows ' + reqText + '?';
    if (r.decision === 'deny') {
      return addStep(T, { ok: false, dir: 'request', kind: 'policy', component: name, check: check, matched: 'statement ' + r.sid + ' (explicit deny)',
        explanation: name + ' statement ' + r.sid + ' explicitly denies ' + reqText + '. An explicit deny overrides every allow.' + nearPolicyHint([{ sid: r.sid, parts: { resource: true, principal: true, failed: [] } }], ctx), at: at });
    }
    if (kind === 'resource') {
      return addStep(T, { dir: 'request', kind: 'policy', component: name, check: check, matched: r.decision === 'allow' ? 'statement ' + r.sid + ' (allow)' : 'no statement denies it',
        explanation: 'No statement in the ' + (holder.resourcePolicyName || 'resource policy').toLowerCase() + ' denies ' + reqText + (r.decision === 'allow' ? ', and statement ' + r.sid + ' allows it' : '') +
          '. Within the same account the caller\'s IAM policy can allow the rest (IAM is not modelled here; use the IAM policy evaluator).', at: at });
    }
    if (r.decision === 'allow') {
      return addStep(T, { dir: 'request', kind: 'policy', component: name, check: check, matched: r.sid ? 'statement ' + r.sid : 'default full-access policy',
        explanation: (r.sid ? 'Statement ' + r.sid + ' of the endpoint policy allows ' + reqText : 'The endpoint has the default policy, which allows every request') +
          '. An endpoint policy never grants access on its own: the caller\'s IAM policy and the resource policy must allow it too.', at: at });
    }
    return addStep(T, { ok: false, dir: 'request', kind: 'policy', component: name, check: check, matched: 'no statement allows it (implicit deny)',
      explanation: 'The endpoint policy of ' + holder.id + ' has no statement that allows ' + reqText + ', so the endpoint refuses the request (implicit deny).' + nearPolicyHint(r.near, ctx), at: at });
  }

  function deliver(T, dir, e, text) {
    return addStep(T, { dir: dir, kind: 'deliver', component: e.name, check: dir === 'request' ? 'Request arrives' : 'Reply arrives', matched: dir === 'request' ? 'delivered' : 'connection works', explanation: text, at: e.at });
  }

  function requestContext(T, extra) {
    var req = (T.dst.ext && T.dst.ext.request) || {};
    var acct = (T.model.vpc && T.model.vpc.account) || '111122223333';
    var ctx = { action: req.action || '*', resource: req.resource || '*', principal: 'arn:aws:sts::' + acct + ':assumed-role/kl-app-role/' + T.src.id, 'aws:PrincipalAccount': acct, 'aws:SecureTransport': 'true' };
    if (req.resourceAccount) ctx['aws:ResourceAccount'] = req.resourceAccount;
    if (extra && extra.sourceVpce) ctx['aws:SourceVpce'] = extra.sourceVpce;
    if (extra && extra.sourceVpc) ctx['aws:SourceVpc'] = extra.sourceVpc;
    if (extra && extra.sourceIp) ctx['aws:SourceIp'] = extra.sourceIp;
    return ctx;
  }

  // The far end outside the VPC receives the request (after an internet gateway or NAT gateway).
  function externalReceive(T, ip, seenAs) {
    var d = T.dst;
    if (d.kind === 'onprem' || d.kind === 'peer') {
      return addStep(T, { ok: false, dir: 'request', kind: 'deliver', component: d.name, check: 'Reachable over the internet?', matched: 'private address, not routed on the internet',
        explanation: ip + ' is a private address, and the internet does not route private addresses, so the packet never reaches ' + d.name + '. Use a Site-to-Site VPN, a transit gateway or peering with a route for ' + (d.ext.cidr || ip) + ' (lesson 3.6).', at: d.at });
    }
    if (d.kind === 'aws') {
      if (d.ext.resourcePolicy && !policyStep(T, 'resource', d.ext, requestContext(T, { sourceIp: seenAs }))) return false;
      return deliver(T, 'request', d, d.name + ' receives the request from the public address ' + seenAs + ' over the internet path. It did not come through an endpoint, so conditions on aws:SourceVpce cannot match.');
    }
    return deliver(T, 'request', d, d.name + ' (' + ip + ') receives the request from ' + seenAs + '. What happens beyond the VPC is not modelled.');
  }
  // ------------------------------------------------------------------ flows: source inside the VPC
  function svcName(s) { return { s3: 'Amazon S3', dynamodb: 'Amazon DynamoDB', secretsmanager: 'AWS Secrets Manager' }[s] || s; }
  function findEni(model, ip) {
    var inst = arr(model.instances).filter(function (i) { return i.ip === ip; })[0];
    if (inst) return endpoint(model, inst.id);
    var out = null;
    arr(model.gateways).forEach(function (g) {
      if (g.off || g.type !== 'interface-endpoint') return;
      arr(g.enis).forEach(function (e) { if (!out && e.ip === ip) out = endpointEni(model, g, e); });
    });
    return out;
  }
  function endpointEni(model, g, e) {
    return { id: g.id + '@' + e.subnet, name: 'endpoint ' + g.id + ' (interface in ' + e.subnet + ')', kind: 'endpoint-eni', inVpc: true, ip: e.ip,
      subnet: byId(model.subnets, e.subnet), sgs: arr(g.securityGroups), gateway: g, at: { type: 'eni', id: g.id, subnet: e.subnet } };
  }

  function fromVpc(T) {
    var m = T.model, src = T.src, dst = T.dst;
    var dIp = null, dEni = null, viaEndpoint = null;
    if (dst.inVpc) { dIp = T.v6 ? dst.ipv6 : dst.ip; dEni = dst; }
    else if (dst.kind === 'aws') {
      var ep = dst.ext.privateEndpoint ? gatewayFor(m, dst.ext.privateEndpoint) : null;
      var host = dst.ext.host || dst.name;
      if (ep && !ep.off && ep.type === 'interface-endpoint' && ep.privateDns !== false && arr(ep.enis).length) {
        var e = arr(ep.enis).filter(function (x) { var sn = byId(m.subnets, x.subnet); return sn && sn.az === src.subnet.az; })[0] || ep.enis[0];
        viaEndpoint = ep;
        dEni = endpointEni(m, ep, e);
        dIp = e.ip;
        addStep(T, { dir: 'request', kind: 'dns', component: 'Amazon DNS (Route 53 Resolver)', check: 'Resolve ' + host, matched: host + ' → ' + dIp,
          explanation: 'Private DNS is on for the interface endpoint ' + ep.id + ', so ' + host + ' resolves to ' + dIp + ', the endpoint\'s network interface in ' + e.subnet + '. The request stays inside the VPC on the local route.', at: src.at });
      } else {
        dIp = T.v6 ? dst.ipv6 : dst.ip;
        addStep(T, { dir: 'request', kind: 'dns', component: 'Amazon DNS (Route 53 Resolver)', check: 'Resolve ' + host, matched: host + ' → ' + dIp,
          explanation: host + ' resolves to a public ' + svcName(dst.ext.service) + ' address, ' + dIp + (dst.ext.privateEndpoint ? ' (there is no interface endpoint with private DNS for it)' : '') + '. A gateway endpoint does not change DNS: the route table decides the path.', at: src.at });
      }
    } else dIp = T.v6 ? dst.ipv6 : dst.ip;
    if (!dIp) { addStep(T, { ok: false, dir: 'request', kind: 'deliver', component: dst.name, check: 'Address', matched: 'no address', explanation: dst.name + ' has no ' + (T.v6 ? 'IPv6' : 'IPv4') + ' address in this model.', at: dst.at }); return; }
    T.dIp = dIp;
    var dLabel = dIp + ' (' + (dEni ? dEni.name : dst.name) + ')';
    if (!sgCheck(T, src, 'outbound', T.port, dIp, dEni ? dEni.sgs : null, dLabel)) return;
    var same = !!(dEni && dEni.subnet && dEni.subnet.id === src.subnet.id);
    if (same) sameSubnetStep(T, 'request', src.subnet);
    else if (!naclStep(T, 'request', src.subnet, 'outbound', T.port, dIp, false)) return;
    var w = routeStep(T, 'request', src.subnet, dIp);
    if (!w) return;
    if (w.target === 'local') { localPath(T, dEni, dIp, viaEndpoint, same); return; }
    var g = gatewayFor(m, w.target);
    if (g.type === 'igw') igwOut(T, g, dIp);
    else if (g.type === 'nat') natOut(T, g, dIp);
    else if (g.type === 'gateway-endpoint') gwEndpointOut(T, g, dIp);
    else if (g.type === 'eigw') eigwOut(T, g, dIp);
    else if (g.type === 'tgw' || g.type === 'vgw') tgwOut(T, g, dIp);
    else if (g.type === 'pcx') pcxOut(T, g, dIp);
    else addStep(T, { ok: false, dir: 'request', kind: 'route', component: 'Route target ' + g.id, check: 'Forward', matched: 'unsupported target', explanation: 'This simulator does not model targets of type ' + g.type + '.', at: { type: 'gateway', id: g.id } });
  }

  function localPath(T, dEni, dIp, viaEndpoint, same) {
    var m = T.model, src = T.src;
    if (!dEni) dEni = findEni(m, dIp);
    if (!dEni) { addStep(T, { ok: false, dir: 'request', kind: 'deliver', component: 'VPC router', check: 'Interface with ' + dIp, matched: 'no network interface', explanation: 'The local route covers ' + dIp + ', but no network interface in ' + m.vpc.id + ' has that address, so the packet is dropped.', at: T.dst.at }); return; }
    var sLabel = src.ip + ' (' + src.name + (src.sgs.length ? ', member of ' + src.sgs.join(', ') : '') + ')';
    if (!same && !naclStep(T, 'request', dEni.subnet, 'inbound', T.port, src.ip, false)) return;
    if (!sgCheck(T, dEni, 'inbound', T.port, src.ip, src.sgs, sLabel)) return;
    if (viaEndpoint) {
      if (!policyStep(T, 'endpoint', viaEndpoint, requestContext(T, { sourceVpce: viaEndpoint.id, sourceVpc: m.vpc.id }))) return;
      deliver(T, 'request', T.dst, svcName(T.dst.ext.service) + ' receives the request through ' + viaEndpoint.id + '. The caller\'s IAM permissions are not modelled here.');
    } else deliver(T, 'request', dEni, dEni.name + ' receives ' + trafficLabel(T.proto, T.port) + ' from ' + src.ip + '.');
    T.res.arrived = true;
    sgStateful(T, dEni, 'outbound', T.sport, src.ip);
    if (same) sameSubnetStep(T, 'reply', dEni.subnet);
    else if (!naclStep(T, 'reply', dEni.subnet, 'outbound', T.sport, src.ip, true)) return;
    var back = routeStep(T, 'reply', dEni.subnet, src.ip);
    if (!back) return;
    if (back.target !== 'local') { addStep(T, { ok: false, dir: 'reply', kind: 'route', component: 'Route table ' + dEni.subnet.routeTable, check: 'Reply path', matched: routeLabel(back), explanation: 'The reply to ' + src.ip + ' would leave through ' + back.target + ' instead of the local route, so it never reaches ' + src.name + '.', at: { type: 'route', id: dEni.subnet.id } }); return; }
    if (!same && !naclStep(T, 'reply', src.subnet, 'inbound', T.sport, dIp, true, src.ip)) return;
    sgStateful(T, src, 'inbound', T.sport, dIp);
    deliver(T, 'reply', src, src.name + ' receives the reply on port ' + T.sport + '. The connection works in both directions.');
    T.res.ok = true;
  }

  function replyIn(T, dIp, viaText) {
    var src = T.src;
    if (!naclStep(T, 'reply', src.subnet, 'inbound', T.sport, dIp, true, src.ip)) return;
    sgStateful(T, src, 'inbound', T.sport, dIp);
    deliver(T, 'reply', src, src.name + ' receives the reply' + (viaText || '') + '. The connection works in both directions.');
    T.res.ok = true;
  }
  function igwOut(T, g, dIp) {
    var src = T.src;
    var v6 = ipFamily(dIp) === 6;
    var at = { type: 'gateway', id: g.id };
    if (!v6 && !src.publicIp) {
      addStep(T, { ok: false, dir: 'request', kind: 'igw', component: 'Internet gateway ' + g.id, check: 'Public IPv4 address for ' + src.ip + '?', matched: 'no public IPv4 address',
        explanation: 'The internet gateway ' + g.id + ' only carries IPv4 traffic for interfaces that have a public IPv4 address or an Elastic IP, which it translates one to one. ' + src.name + ' (' + src.ip + ') has none, so the packet is dropped. Private subnets reach the internet through a NAT gateway instead.', at: at });
      return;
    }
    var seenAs = v6 ? src.ipv6 : src.publicIp;
    addStep(T, { dir: 'request', kind: 'igw', component: 'Internet gateway ' + g.id, check: v6 ? 'Forward IPv6' : 'Translate ' + src.ip, matched: v6 ? 'no translation (IPv6)' : src.ip + ' → ' + src.publicIp,
      explanation: v6 ? 'IPv6 addresses are globally unique, so ' + g.id + ' forwards the packet without translation.' : g.id + ' translates the source ' + src.ip + ' to the public address ' + src.publicIp + ' and sends the packet to the internet.', at: at });
    if (!externalReceive(T, dIp, seenAs)) return;
    T.res.arrived = true;
    addStep(T, { dir: 'reply', kind: 'igw', component: 'Internet gateway ' + g.id, check: 'Translate the reply', matched: v6 ? 'no translation (IPv6)' : src.publicIp + ' → ' + src.ip,
      explanation: 'The reply comes back to ' + seenAs + (v6 ? '' : '; ' + g.id + ' translates it to ' + src.ip) + ' and delivers it into the VPC.', at: at });
    replyIn(T, dIp);
  }

  function natOut(T, g, dIp) {
    var m = T.model, src = T.src;
    var natSubnet = byId(m.subnets, g.subnet);
    var at = { type: 'gateway', id: g.id };
    if (!natSubnet) { addStep(T, { ok: false, dir: 'request', kind: 'nat', component: 'NAT gateway ' + g.id, check: 'Subnet', matched: 'missing subnet', explanation: g.id + ' is not in a subnet of this model.', at: at }); return; }
    var same = natSubnet.id === src.subnet.id;
    if (!same && !naclStep(T, 'request', natSubnet, 'inbound', T.port, src.ip, false)) return;
    addStep(T, { dir: 'request', kind: 'nat', component: 'NAT gateway ' + g.id + ' (subnet ' + natSubnet.id + ')', check: 'Translate ' + src.ip + ':' + T.sport, matched: src.ip + ':' + T.sport + ' → ' + g.ip + ':' + NAT_PORT,
      explanation: g.id + ' replaces the source ' + src.ip + ':' + T.sport + ' with its own private address ' + g.ip + ' and a port it chooses (' + NAT_PORT + ', from ' + EPHEMERAL + '), and records the translation. A NAT gateway has no security group; its subnet\'s network ACL applies.', at: at });
    if (!naclStep(T, 'request', natSubnet, 'outbound', T.port, dIp, false)) return;
    var w = routeStep(T, 'request', natSubnet, dIp, 'A NAT gateway must sit in a public subnet whose route table sends 0.0.0.0/0 to an internet gateway.');
    if (!w) return;
    var ig = w.target === 'local' ? null : gatewayFor(m, w.target);
    if (!ig || ig.type !== 'igw') {
      addStep(T, { ok: false, dir: 'request', kind: 'nat', component: 'NAT gateway ' + g.id, check: 'Path to the internet', matched: routeLabel(w), explanation: 'The NAT gateway\'s subnet sends ' + dIp + ' to ' + w.target + ' rather than to an internet gateway, so the packet cannot reach the internet.', at: at });
      return;
    }
    var igAt = { type: 'gateway', id: ig.id };
    if (!g.publicIp) {
      addStep(T, { ok: false, dir: 'request', kind: 'igw', component: 'Internet gateway ' + ig.id, check: 'Elastic IP of ' + g.id + '?', matched: 'no Elastic IP', explanation: g.id + ' has no Elastic IP (a private NAT gateway), so the internet gateway drops its traffic.', at: igAt });
      return;
    }
    addStep(T, { dir: 'request', kind: 'igw', component: 'Internet gateway ' + ig.id, check: 'Translate ' + g.ip, matched: g.ip + ' → ' + g.publicIp, explanation: ig.id + ' translates the NAT gateway\'s address ' + g.ip + ' to its Elastic IP ' + g.publicIp + ' and sends the packet to the internet.', at: igAt });
    if (!externalReceive(T, dIp, g.publicIp)) return;
    T.res.arrived = true;
    addStep(T, { dir: 'reply', kind: 'igw', component: 'Internet gateway ' + ig.id, check: 'Translate the reply', matched: g.publicIp + ' → ' + g.ip, explanation: 'The reply comes back to the Elastic IP ' + g.publicIp + '; ' + ig.id + ' translates it to the NAT gateway\'s address ' + g.ip + '.', at: igAt });
    if (!naclStep(T, 'reply', natSubnet, 'inbound', NAT_PORT, dIp, true, g.ip)) return;
    addStep(T, { dir: 'reply', kind: 'nat', component: 'NAT gateway ' + g.id, check: 'Reverse translation', matched: g.ip + ':' + NAT_PORT + ' → ' + src.ip + ':' + T.sport, explanation: g.id + ' finds the connection in its translation table and rewrites the destination back to ' + src.ip + ':' + T.sport + '.', at: at });
    if (!same) {
      if (!naclStep(T, 'reply', natSubnet, 'outbound', T.sport, src.ip, true)) return;
      var back = routeStep(T, 'reply', natSubnet, src.ip);
      if (!back) return;
    }
    replyIn(T, dIp, ' through ' + g.id);
  }

  function gwEndpointOut(T, g, dIp) {
    var m = T.model, d = T.dst;
    var at = { type: 'gateway', id: g.id };
    if (!d.ext || d.ext.service !== g.service) {
      addStep(T, { ok: false, dir: 'request', kind: 'endpoint', component: 'Gateway endpoint ' + g.id, check: 'Service', matched: 'wrong service', explanation: g.id + ' only reaches ' + svcName(g.service) + '.', at: at });
      return;
    }
    addStep(T, { dir: 'request', kind: 'endpoint', component: 'Gateway endpoint ' + g.id + ' (' + svcName(g.service) + ')', check: 'Carry the request to ' + svcName(g.service), matched: g.id,
      explanation: g.id + ' carries the request to ' + svcName(g.service) + ' over the AWS network, still addressed to ' + dIp + '. A gateway endpoint has no network interface and no security group; its route entry is the endpoint.', at: at });
    var ctx = requestContext(T, { sourceVpce: g.id, sourceVpc: m.vpc.id });
    if (!policyStep(T, 'endpoint', g, ctx)) return;
    if (d.ext.resourcePolicy && !policyStep(T, 'resource', d.ext, ctx)) return;
    deliver(T, 'request', d, d.name + ' receives the request through ' + g.id + ' (aws:SourceVpce = ' + g.id + '). The caller\'s IAM permissions are not modelled here.');
    T.res.arrived = true;
    addStep(T, { dir: 'reply', kind: 'endpoint', component: 'Gateway endpoint ' + g.id, check: 'Carry the response back', matched: g.id, explanation: 'The response comes back through ' + g.id + ' from ' + dIp + '.', at: at });
    replyIn(T, dIp, ' through ' + g.id);
  }

  function eigwOut(T, g, dIp) {
    var at = { type: 'gateway', id: g.id };
    if (ipFamily(dIp) !== 6) { addStep(T, { ok: false, dir: 'request', kind: 'eigw', component: 'Egress-only internet gateway ' + g.id, check: 'IPv6?', matched: 'IPv4 not supported', explanation: 'An egress-only internet gateway carries IPv6 only.', at: at }); return; }
    addStep(T, { dir: 'request', kind: 'eigw', component: 'Egress-only internet gateway ' + g.id, check: 'Outbound IPv6', matched: g.id, explanation: g.id + ' forwards outbound IPv6 and will let only the replies to this connection back in.', at: at });
    if (!externalReceive(T, dIp, T.src.ipv6)) return;
    T.res.arrived = true;
    addStep(T, { dir: 'reply', kind: 'eigw', component: 'Egress-only internet gateway ' + g.id, check: 'Reply to an outbound connection', matched: 'allowed (reply)', explanation: 'The reply belongs to a connection started inside the VPC, so ' + g.id + ' lets it in.', at: at });
    replyIn(T, dIp);
  }

  function tgwOut(T, g, dIp) {
    var d = T.dst, at = { type: 'gateway', id: g.id };
    var label = (g.type === 'vgw' ? 'Virtual private gateway ' : 'Transit gateway ') + g.id;
    if (g.reaches && !arr(g.reaches).some(function (c) { return cidrHas(c, dIp); })) {
      addStep(T, { ok: false, dir: 'request', kind: 'tgw', component: label, check: 'Route to ' + dIp, matched: 'no route', explanation: label + ' has no route to ' + dIp + ' (it reaches ' + arr(g.reaches).join(', ') + ').', at: at });
      return;
    }
    addStep(T, { dir: 'request', kind: 'tgw', component: label, check: 'Forward to ' + dIp, matched: g.attachment || g.id,
      explanation: label + ' forwards the packet' + (g.attachment ? ' over ' + g.attachment : '') + '. Simplified: its own route tables and the far side\'s firewalls are not modelled.', at: at });
    deliver(T, 'request', d, d.name + ' (' + dIp + ') receives the request.');
    T.res.arrived = true;
    addStep(T, { dir: 'reply', kind: 'tgw', component: label, check: 'Reply back into the VPC', matched: g.id, explanation: 'The reply returns through ' + g.id + ' into the VPC.', at: at });
    replyIn(T, dIp, ' through ' + g.id);
  }

  function pcxOut(T, g, dIp) {
    var d = T.dst, at = { type: 'gateway', id: g.id };
    addStep(T, { dir: 'request', kind: 'pcx', component: 'Peering connection ' + g.id, check: 'Deliver to the peer VPC', matched: g.id + (g.peerCidr ? ' → ' + g.peerCidr : ''),
      explanation: g.id + ' delivers the packet to the peer VPC' + (g.peerCidr ? ' (' + g.peerCidr + ')' : '') + '. The peer\'s security groups and network ACLs are not modelled.', at: at });
    deliver(T, 'request', d, d.name + ' (' + dIp + ') receives the request.');
    T.res.arrived = true;
    if (g.returnRoute === false) {
      addStep(T, { ok: false, dir: 'reply', kind: 'route', component: 'Peer VPC route table', check: 'Route back to ' + T.src.ip, matched: 'no route', explanation: 'The peer VPC has no route back to ' + T.model.vpc.cidr + ' through ' + g.id + ', so the reply is dropped. Peering needs a route on both sides.', at: at });
      return;
    }
    addStep(T, { dir: 'reply', kind: 'pcx', component: 'Peering connection ' + g.id, check: 'Reply back into the VPC', matched: g.id, explanation: 'The peer routes the reply back through ' + g.id + '.', at: at });
    replyIn(T, dIp, ' through ' + g.id);
  }
  // ------------------------------------------------------------------ flows: an internet client starts the connection
  function fromInternet(T) {
    var m = T.model, src = T.src, dst = T.dst;
    var v6 = !!T.v6;
    var igw = arr(m.gateways).filter(function (g) { return g.type === 'igw' && !g.off; })[0];
    var eigw = arr(m.gateways).filter(function (g) { return g.type === 'eigw' && !g.off; })[0];
    var target = v6 ? dst.ipv6 : dst.publicIp;
    var sIp = v6 ? src.ipv6 : src.ip;
    var igAt = igw ? { type: 'gateway', id: igw.id } : (eigw ? { type: 'gateway', id: eigw.id } : { type: 'vpc' });
    if (!igw) {
      addStep(T, { ok: false, dir: 'request', kind: eigw && v6 ? 'eigw' : 'igw', component: eigw && v6 ? 'Egress-only internet gateway ' + eigw.id : 'Internet gateway', check: 'Way in from the internet', matched: eigw && v6 ? 'inbound connections blocked' : 'no internet gateway',
        explanation: eigw && v6 ? eigw.id + ' only lets in replies to connections started inside the VPC, so a connection from the internet is dropped.' : m.vpc.id + ' has no internet gateway, so nothing on the internet can reach it.', at: igAt });
      return;
    }
    if (!target) {
      addStep(T, { ok: false, dir: 'request', kind: 'igw', component: 'Internet gateway ' + igw.id, check: 'Public address for ' + dst.name + '?', matched: v6 ? 'no IPv6 address' : 'no public IPv4 address',
        explanation: dst.name + ' (' + dst.ip + ') has no ' + (v6 ? 'IPv6' : 'public IPv4') + ' address, so the internet cannot address it. Internet traffic should go to the load balancer, whose nodes have public addresses in the public subnets.', at: igAt });
      return;
    }
    T.dIp = dst.ip;
    addStep(T, { dir: 'request', kind: 'igw', component: 'Internet gateway ' + igw.id, check: 'Translate ' + target, matched: v6 ? 'no translation (IPv6)' : target + ' → ' + dst.ip,
      explanation: src.name + ' connects to ' + target + '. ' + (v6 ? igw.id + ' forwards IPv6 without translation' : igw.id + ' translates the destination to the private address ' + dst.ip) + ' and delivers the packet into the VPC (inbound traffic does not use the subnet\'s route table).', at: igAt });
    if (!naclStep(T, 'request', dst.subnet, 'inbound', T.port, sIp, false)) return;
    if (!sgCheck(T, dst, 'inbound', T.port, sIp, null, sIp + ' (' + src.name + ')')) return;
    deliver(T, 'request', dst, dst.name + ' receives ' + trafficLabel(T.proto, T.port) + ' from ' + sIp + '.');
    T.res.arrived = true;
    sgStateful(T, dst, 'outbound', T.sport, sIp);
    if (!naclStep(T, 'reply', dst.subnet, 'outbound', T.sport, sIp, true)) return;
    var back = routeStep(T, 'reply', dst.subnet, sIp, 'Without a 0.0.0.0/0 route to the internet gateway this subnet is not public, so it cannot answer internet clients.');
    if (!back) return;
    var bg = back.target === 'local' ? null : gatewayFor(m, back.target);
    if (!bg || bg.type !== 'igw') {
      addStep(T, { ok: false, dir: 'reply', kind: 'route', component: 'Route table ' + dst.subnet.routeTable + ' (subnet ' + dst.subnet.id + ')', check: 'Reply path to ' + sIp, matched: routeLabel(back),
        explanation: 'The reply to ' + sIp + ' would leave through ' + back.target + ', not through the internet gateway that delivered the request, so it is dropped (asymmetric routing: a NAT gateway only forwards replies to connections it started).', at: { type: 'route', id: dst.subnet.id } });
      return;
    }
    addStep(T, { dir: 'reply', kind: 'igw', component: 'Internet gateway ' + bg.id, check: 'Translate the reply', matched: v6 ? 'no translation (IPv6)' : dst.ip + ' → ' + target,
      explanation: bg.id + (v6 ? ' forwards the reply.' : ' translates the source ' + dst.ip + ' back to ' + target + ' and sends the reply to ' + sIp + '.'), at: { type: 'gateway', id: bg.id } });
    deliver(T, 'reply', src, src.name + ' receives the reply on its port ' + T.sport + '. The connection works in both directions.');
    T.res.ok = true;
  }

  // ------------------------------------------------------------------ public entry points
  function endpoint(model, id) {
    var inst = byId(model.instances, id);
    if (inst) {
      return { id: inst.id, name: inst.name || inst.id, kind: inst.kind || 'instance', inVpc: true, ip: inst.ip, ipv6: inst.ipv6 || null, publicIp: inst.publicIp || null,
        subnet: byId(model.subnets, inst.subnet), sgs: arr(inst.securityGroups), sourcePort: inst.sourcePort, ref: inst, at: { type: 'instance', id: inst.id } };
    }
    var ext = byId(model.externals, id);
    if (ext) return { id: ext.id, name: ext.name || ext.id, kind: ext.kind, inVpc: false, client: ext.kind === 'internet', ip: ext.ip, ipv6: ext.ipv6 || null, sourcePort: ext.sourcePort, ext: ext, sgs: [], at: { type: 'external', id: ext.id } };
    return null;
  }

  function trace(model, q) {
    q = q || {};
    var res = { query: null, steps: [], ok: false, arrived: false, blocked: null, summary: '', error: null };
    function bad(msg) { res.error = msg; res.summary = msg; return res; }
    if (!Cidr) return bad('The CIDR library (Cidr) is not loaded.');
    var src = endpoint(model, q.source), dst = endpoint(model, q.destination);
    if (!src) return bad('Unknown source "' + q.source + '".');
    if (!dst) return bad('Unknown destination "' + q.destination + '".');
    if (src.id === dst.id) return bad('Pick a destination other than the source.');
    if (!src.inVpc && !src.client) return bad(src.name + ' cannot start connections in this simulator; pick a resource in the VPC or an internet client as the source.');
    if (!src.inVpc && !dst.inVpc) return bad('One end must be inside the VPC.');
    if (src.inVpc && !src.subnet) return bad(src.name + ' is not in a subnet of this model.');
    if (dst.inVpc && !dst.subnet) return bad(dst.name + ' is not in a subnet of this model.');
    var proto = normProto(q.protocol || 'tcp');
    if (proto === 'all') proto = 'tcp';
    if (['tcp', 'udp', 'icmp'].indexOf(proto) < 0) return bad('Pick TCP, UDP or ICMP.');
    var port = proto === 'icmp' ? 0 : Number(q.port);
    if (proto !== 'icmp' && !(Math.floor(port) === port && port >= 1 && port <= 65535)) return bad('Enter a destination port from 1 to 65535.');
    var sport = Number(q.sourcePort) || src.sourcePort || DEFAULT_SPORT;
    res.query = { source: src.id, destination: dst.id, protocol: proto, port: port, sourcePort: sport, label: q.label || '' };
    var T = { model: model, res: res, proto: proto, port: port, sport: sport, src: src, dst: dst, v6: !!q.ipv6 };
    if (src.inVpc) fromVpc(T); else fromInternet(T);
    if (res.ok) res.summary = 'Delivered both ways: the request reaches ' + dst.name + ' and the reply returns to ' + src.name + '.';
    else if (res.blocked) res.summary = (res.blocked.dir === 'reply' ? 'The request arrives, but the reply is dropped at hop ' : 'Blocked on the request at hop ') + res.blocked.hop + ': ' + firstSentence(res.blocked.explanation);
    return res;
  }

  // A scenario is one or more connections (legs), for example phone -> load balancer, then load balancer -> app.
  function traceScenario(model, scenario) {
    var legs = arr(scenario && scenario.legs ? scenario.legs : scenario).map(function (leg, i) {
      var r = trace(model, leg);
      r.leg = i;
      r.label = leg.label || '';
      return r;
    });
    var first = null;
    legs.forEach(function (l) { if (!first && (l.blocked || l.error)) first = l; });
    return { label: (scenario && scenario.label) || '', legs: legs, ok: legs.length > 0 && legs.every(function (l) { return l.ok; }), firstBlocked: first && first.blocked ? { leg: first.leg, step: first.blocked } : null, error: first && first.error ? first.error : null };
  }

  // ------------------------------------------------------------------ predictions
  var CATEGORY = { sg: 'sg', nacl: 'nacl', route: 'route', igw: 'gateway', nat: 'gateway', eigw: 'gateway', tgw: 'gateway', pcx: 'gateway', endpoint: 'gateway', policy: 'policy', dns: 'other', deliver: 'other' };
  var CATEGORY_LABELS = { sg: 'a security group', nacl: 'a network ACL', route: 'a route table', gateway: 'a gateway or endpoint', policy: 'an endpoint or resource policy', other: 'somewhere else (for example no interface has the address)' };
  function category(step) { return CATEGORY[step && step.kind] || 'other'; }
  // prediction: { outcome: 'pass'|'fail', where?: category, dir?: 'request'|'reply' }; result: trace() or traceScenario().
  function scorePrediction(result, pred) {
    pred = pred || {};
    var fb = result && result.legs ? (result.firstBlocked && result.firstBlocked.step) : (result && result.blocked);
    var actual = fb ? 'fail' : 'pass';
    var out = { actual: actual, outcomeCorrect: pred.outcome === actual, whereCorrect: null, dirCorrect: null, correct: false, text: '' };
    if (fb && pred.outcome === 'fail') {
      out.whereCorrect = !pred.where || pred.where === category(fb);
      out.dirCorrect = !pred.dir || pred.dir === fb.dir;
    }
    out.correct = out.outcomeCorrect && out.whereCorrect !== false && out.dirCorrect !== false;
    var where = fb ? CATEGORY_LABELS[category(fb)] + ' on the ' + fb.dir : '';
    if (!out.outcomeCorrect) out.text = actual === 'pass' ? 'Not this time: every hop allows it, in both directions.' : 'Not this time: it is blocked at hop ' + fb.hop + ', by ' + where + '.';
    else if (actual === 'pass') out.text = 'Correct: every hop allows it, in both directions.';
    else if (out.correct) out.text = 'Correct: it is blocked by ' + where + ' (hop ' + fb.hop + ').';
    else out.text = 'Right that it is blocked, but the block is ' + where + ' (hop ' + fb.hop + ').';
    return out;
  }
  // ------------------------------------------------------------------ editing (the widget's edit panel); each returns { ok, error }
  function ok(extra) { var r = { ok: true, error: null }; if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); return r; }
  function no(msg) { return { ok: false, error: msg }; }
  function validCidr(s) { try { Cidr.parse(s); return true; } catch (e) { return false; } }
  function cleanPorts(proto, ports) {
    if (proto === 'all' || proto === 'icmp') return 'all';
    var p = parsePorts(ports);
    return p.all ? 'all' : (p.from === p.to ? String(p.from) : p.from + '-' + p.to);
  }
  function checkTraffic(proto, ports) {
    var pr = normProto(proto);
    if (['tcp', 'udp', 'icmp', 'all'].indexOf(pr) < 0) return no('Pick TCP, UDP, ICMP or all traffic.');
    if (pr !== 'all' && pr !== 'icmp' && !parsePorts(ports)) return no('Enter a port or a range, such as 443 or 1024-65535.');
    return ok({ proto: pr, ports: cleanPorts(pr, ports) });
  }

  function addRoute(model, rtId, dest, target) {
    var rt = byId(model.routeTables, rtId);
    if (!rt) return no('Unknown route table ' + rtId + '.');
    dest = String(dest || '').trim();
    target = String(target || '').trim();
    if (!dest) return no('Enter a destination: a CIDR block such as 0.0.0.0/0, or a prefix list ID.');
    if (/^pl-/.test(dest)) { if (!prefixList(model, dest)) return no('There is no prefix list ' + dest + ' in this model.'); }
    else if (!validCidr(dest)) return no('"' + dest + '" is not a CIDR block.');
    else dest = Cidr.normalise(dest);
    if (target === 'local') return no('The local route comes with the VPC; it cannot be added.');
    var g = gatewayFor(model, target);
    if (!g || g.off || g.type === 'interface-endpoint') return no('Pick a target: an internet gateway, NAT gateway, gateway endpoint, transit gateway or peering connection.');
    if (g.type === 'gateway-endpoint' && dest !== g.prefixList) return no('A gateway endpoint route always uses its service\'s prefix list (' + g.prefixList + ').');
    if (!/^pl-/.test(dest) && Cidr.contains(model.vpc.cidr, dest)) return no('Inside the VPC range AWS accepts more specific routes only to network interfaces or appliance endpoints, which this simulator does not model.');
    if (arr(rt.routes).some(function (r) { return !r.off && r.dest === dest; })) return no(rtId + ' already has an active route for ' + dest + '.');
    var old = arr(rt.routes).filter(function (r) { return r.off && r.dest === dest && r.target === target; })[0];
    if (old) { delete old.off; return ok(); }
    rt.routes.push({ dest: dest, target: target, added: true });
    return ok();
  }
  function setRouteActive(model, rtId, index, on) {
    var rt = byId(model.routeTables, rtId);
    var r = rt && rt.routes[index];
    if (!r) return no('Unknown route.');
    if (r.target === 'local') return no('The local route cannot be removed.');
    if (on) {
      if (rt.routes.some(function (x, i) { return i !== index && !x.off && x.dest === r.dest; })) return no('Another active route already uses ' + r.dest + '.');
      delete r.off;
    } else r.off = true;
    return ok();
  }
  function removeRoute(model, rtId, index) {
    var rt = byId(model.routeTables, rtId);
    if (!rt || !rt.routes[index] || rt.routes[index].target === 'local') return no('That route cannot be removed.');
    rt.routes.splice(index, 1);
    return ok();
  }

  function addNaclRule(model, naclId, dir, rule) {
    var n = byId(model.nacls, naclId);
    if (!n) return no('Unknown network ACL ' + naclId + '.');
    if (dir !== 'inbound' && dir !== 'outbound') return no('Pick inbound or outbound.');
    rule = rule || {};
    var num = Number(rule.rule);
    if (!(Math.floor(num) === num && num >= 1 && num <= 32766)) return no('Rule numbers run from 1 to 32766.');
    if (arr(n[dir]).some(function (r) { return r.rule === num; })) return no(naclId + ' already has ' + dir + ' rule ' + num + '.');
    var t = checkTraffic(rule.proto, rule.ports);
    if (!t.ok) return t;
    if (!validCidr(rule.cidr)) return no('Enter a CIDR block, such as 10.20.10.0/23 or 0.0.0.0/0.');
    n[dir] = arr(n[dir]).concat([{ rule: num, proto: t.proto, ports: t.ports, cidr: Cidr.normalise(rule.cidr), action: rule.action === 'deny' ? 'deny' : 'allow', added: true }]);
    return ok();
  }
  function findNaclRule(model, naclId, dir, num) { var n = byId(model.nacls, naclId); return n ? arr(n[dir]).filter(function (r) { return r.rule === Number(num); })[0] || null : null; }
  function setNaclRuleActive(model, naclId, dir, num, on) {
    var r = findNaclRule(model, naclId, dir, num);
    if (!r) return no('Unknown rule.');
    if (on) delete r.off; else r.off = true;
    return ok();
  }
  function removeNaclRule(model, naclId, dir, num) {
    var n = byId(model.nacls, naclId);
    if (!n || !findNaclRule(model, naclId, dir, num)) return no('Unknown rule.');
    n[dir] = n[dir].filter(function (r) { return r.rule !== Number(num); });
    return ok();
  }

  function addSgRule(model, sgId, dir, rule) {
    var sg = byId(model.securityGroups, sgId);
    if (!sg) return no('Unknown security group ' + sgId + '.');
    if (dir !== 'inbound' && dir !== 'outbound') return no('Pick inbound or outbound.');
    rule = rule || {};
    var t = checkTraffic(rule.proto, rule.ports);
    if (!t.ok) return t;
    var peer = String(rule.peer || '').trim();
    if (/^pl-/.test(peer)) { if (!prefixList(model, peer)) return no('There is no prefix list ' + peer + ' in this model.'); }
    else if (!isSgId(model, peer)) { if (!validCidr(peer)) return no('Enter a CIDR block, a security group (such as kl-alb-sg) or a prefix list ID.'); peer = Cidr.normalise(peer); }
    sg[dir] = arr(sg[dir]).concat([{ proto: t.proto, ports: t.ports, peer: peer, added: true }]);
    return ok();
  }
  function setSgRuleActive(model, sgId, dir, index, on) {
    var sg = byId(model.securityGroups, sgId);
    var r = sg && arr(sg[dir])[index];
    if (!r) return no('Unknown rule.');
    if (on) delete r.off; else r.off = true;
    return ok();
  }
  function removeSgRule(model, sgId, dir, index) {
    var sg = byId(model.securityGroups, sgId);
    if (!sg || !arr(sg[dir])[index]) return no('Unknown rule.');
    sg[dir].splice(index, 1);
    return ok();
  }

  function setAssociation(model, subnetId, kind, id) {
    var sn = byId(model.subnets, subnetId);
    if (!sn) return no('Unknown subnet ' + subnetId + '.');
    if (kind === 'routeTable' && !byId(model.routeTables, id)) return no('Unknown route table ' + id + '.');
    if (kind === 'nacl' && !byId(model.nacls, id)) return no('Unknown network ACL ' + id + '.');
    if (kind !== 'routeTable' && kind !== 'nacl') return no('Pick a route table or a network ACL.');
    sn[kind] = id;
    return ok();
  }
  function addNat(model, subnetId) {
    var sn = byId(model.subnets, subnetId);
    if (!sn) return no('Unknown subnet ' + subnetId + '.');
    if (arr(model.gateways).some(function (g) { return g.type === 'nat' && g.subnet === subnetId; })) return no('There is already a NAT gateway in ' + subnetId + '.');
    var letter = (/([a-z])$/.exec(sn.az || '') || [null, 'x'])[1];
    var id = 'nat-kl-' + letter, k = 2;
    while (byId(model.gateways, id)) { id = 'nat-kl-' + letter + k; k += 1; }
    var nats = arr(model.gateways).filter(function (g) { return g.type === 'nat'; }).length;
    var ip = Cidr.formatIp(4, Cidr.parse(sn.cidr).n + BigInt(10));
    model.gateways = arr(model.gateways).concat([{ id: id, type: 'nat', subnet: subnetId, ip: ip, publicIp: '192.0.2.' + (40 + nats), added: true }]);
    return ok({ id: id });
  }
  function removeGateway(model, id) {
    if (!byId(model.gateways, id)) return no('Unknown gateway ' + id + '.');
    model.gateways = model.gateways.filter(function (g) { return g.id !== id; });
    return ok();
  }
  function setGatewayActive(model, id, on) {
    var g = byId(model.gateways, id);
    if (!g) return no('Unknown gateway ' + id + '.');
    if (on) delete g.off; else g.off = true;
    return ok();
  }
  function setPublicIp(model, instanceId, on) {
    var inst = byId(model.instances, instanceId);
    if (!inst) return no('Unknown resource ' + instanceId + '.');
    if (on) inst.publicIp = inst.publicIp || inst.spareIp || ('192.0.2.' + (100 + model.instances.indexOf(inst)));
    else { if (inst.publicIp) inst.spareIp = inst.publicIp; inst.publicIp = null; }
    return ok();
  }
  function setStatementActive(model, holderId, index, on) {
    var h = byId(model.gateways, holderId) || byId(model.externals, holderId);
    var pol = h && (h.policy || h.resourcePolicy);
    var st = pol && arr(pol.Statement)[index];
    if (!st) return no('Unknown statement.');
    if (on) delete st.off; else st.off = true;
    return ok();
  }
  function setFullAccess(model, gwId, on) {
    var g = byId(model.gateways, gwId);
    if (!g) return no('Unknown endpoint ' + gwId + '.');
    if (on) { if (g.policy) { g.policyBackup = g.policy; g.policy = null; } }
    else if (g.policyBackup) { g.policy = g.policyBackup; delete g.policyBackup; }
    return ok();
  }
  // ------------------------------------------------------------------ model checks (used by the tests for every preset)
  function validate(model) {
    var p = [];
    if (!model || !model.vpc || !validCidr(model.vpc.cidr)) return ['The model needs a VPC with a valid CIDR block.'];
    var seen = {};
    ['subnets', 'routeTables', 'nacls', 'securityGroups', 'gateways', 'instances', 'externals', 'prefixLists'].forEach(function (k) {
      arr(model[k]).forEach(function (x) { if (!x.id) p.push(k + ': an entry has no id'); else if (seen[x.id]) p.push('Duplicate id ' + x.id); seen[x.id] = k; });
    });
    var subs = arr(model.subnets);
    subs.forEach(function (s, i) {
      var c = Cidr.checkSubnet(s.cidr, model.vpc.cidr);
      if (!c.ok) p.push(s.id + ': ' + c.errors.join(' '));
      if (arr(model.azs).indexOf(s.az) < 0) p.push(s.id + ': unknown AZ ' + s.az);
      if (!byId(model.routeTables, s.routeTable)) p.push(s.id + ': unknown route table ' + s.routeTable);
      if (!byId(model.nacls, s.nacl)) p.push(s.id + ': unknown network ACL ' + s.nacl);
      for (var j = i + 1; j < subs.length; j += 1) if (Cidr.overlaps(s.cidr, subs[j].cidr)) p.push(s.id + ' overlaps ' + subs[j].id);
    });
    arr(model.routeTables).forEach(function (rt) {
      var hasLocal = arr(rt.routes).some(function (r) { return r.target === 'local' && r.dest === Cidr.normalise(model.vpc.cidr); });
      if (!hasLocal) p.push(rt.id + ': no local route for ' + model.vpc.cidr);
      arr(rt.routes).forEach(function (r) {
        if (/^pl-/.test(r.dest)) { if (!prefixList(model, r.dest)) p.push(rt.id + ': unknown prefix list ' + r.dest); }
        else if (!validCidr(r.dest)) p.push(rt.id + ': bad destination ' + r.dest);
        if (r.target !== 'local' && r.target !== 'blackhole' && !gatewayFor(model, r.target)) p.push(rt.id + ': unknown target ' + r.target);
      });
    });
    arr(model.nacls).forEach(function (n) {
      ['inbound', 'outbound'].forEach(function (dir) {
        var nums = {};
        arr(n[dir]).forEach(function (r) {
          if (nums[r.rule]) p.push(n.id + ' ' + dir + ': duplicate rule ' + r.rule);
          nums[r.rule] = true;
          if (!(r.rule >= 1 && r.rule <= 32766)) p.push(n.id + ' ' + dir + ': rule number ' + r.rule);
          if (!checkTraffic(r.proto, r.ports).ok) p.push(n.id + ' ' + dir + ' rule ' + r.rule + ': bad protocol or ports');
          if (!validCidr(r.cidr)) p.push(n.id + ' ' + dir + ' rule ' + r.rule + ': bad CIDR');
        });
      });
    });
    arr(model.securityGroups).forEach(function (sg) {
      ['inbound', 'outbound'].forEach(function (dir) {
        arr(sg[dir]).forEach(function (r, i) {
          if (!checkTraffic(r.proto, r.ports).ok) p.push(sg.id + ' ' + dir + ' rule ' + (i + 1) + ': bad protocol or ports');
          var peer = String(r.peer || '');
          if (!(prefixList(model, peer) || isSgId(model, peer) || validCidr(peer))) p.push(sg.id + ' ' + dir + ' rule ' + (i + 1) + ': unknown peer ' + peer);
        });
      });
    });
    function checkEni(owner, subnetId, ip, sgs) {
      var sn = byId(model.subnets, subnetId);
      if (!sn) { p.push(owner + ': unknown subnet ' + subnetId); return; }
      if (!cidrHas(sn.cidr, ip)) p.push(owner + ': ' + ip + ' is outside ' + sn.cidr);
      else if (Cidr.reserved(sn.cidr).some(function (x) { return x.ip === ip; })) p.push(owner + ': ' + ip + ' is one of the five reserved addresses');
      arr(sgs).forEach(function (id) { if (!isSgId(model, id)) p.push(owner + ': unknown security group ' + id); });
    }
    var ips = {};
    arr(model.instances).forEach(function (i) {
      checkEni(i.id, i.subnet, i.ip, i.securityGroups);
      if (ips[i.ip]) p.push('Duplicate address ' + i.ip);
      ips[i.ip] = true;
    });
    arr(model.gateways).forEach(function (g) {
      if (g.type === 'interface-endpoint') arr(g.enis).forEach(function (e) { checkEni(g.id, e.subnet, e.ip, g.securityGroups); });
      if (g.type === 'nat') checkEni(g.id, g.subnet, g.ip, []);
      if (g.type === 'gateway-endpoint' && !prefixList(model, g.prefixList)) p.push(g.id + ': unknown prefix list ' + g.prefixList);
    });
    arr(model.externals).forEach(function (x) { if (!ipFamily(x.ip)) p.push(x.id + ': bad address ' + x.ip); });
    arr(model.scenarios).forEach(function (s) {
      arr(s.legs).forEach(function (l) {
        if (!endpoint(model, l.source)) p.push('scenario ' + s.id + ': unknown source ' + l.source);
        if (!endpoint(model, l.destination)) p.push('scenario ' + s.id + ': unknown destination ' + l.destination);
      });
    });
    if (model.defaultScenario && !byId(model.scenarios, model.defaultScenario)) p.push('Unknown default scenario ' + model.defaultScenario);
    return p;
  }

  // ------------------------------------------------------------------ the KiranaLoop model (contract section 15)
  var ACCOUNT = '111122223333';
  var S3_PL = 'pl-78a54011';   // com.amazonaws.ap-south-1.s3 (AWS-managed prefix list)
  var DDB_PL = 'pl-66a7420f';  // com.amazonaws.ap-south-1.dynamodb
  function nr(rule, proto, ports, cidr, action) { return { rule: rule, proto: proto, ports: ports, cidr: cidr, action: action }; }
  function sr(proto, ports, peer) { return { proto: proto, ports: ports, peer: peer }; }
  function leg(source, destination, port, label) { return { source: source, destination: destination, protocol: 'tcp', port: port, label: label || '' }; }

  function base() {
    return {
      id: 'kl-3tier',
      title: 'KiranaLoop VPC (kl-vpc)',
      vpc: { id: 'kl-vpc', cidr: '10.20.0.0/16', region: 'ap-south-1', account: ACCOUNT },
      azs: ['ap-south-1a', 'ap-south-1b'],
      subnets: [
        { id: 'kl-public-a', az: 'ap-south-1a', tier: 'public', cidr: '10.20.0.0/24', routeTable: 'rtb-public', nacl: 'acl-public' },
        { id: 'kl-public-b', az: 'ap-south-1b', tier: 'public', cidr: '10.20.1.0/24', routeTable: 'rtb-public', nacl: 'acl-public' },
        { id: 'kl-app-a', az: 'ap-south-1a', tier: 'private', cidr: '10.20.10.0/24', routeTable: 'rtb-private', nacl: 'acl-app' },
        { id: 'kl-app-b', az: 'ap-south-1b', tier: 'private', cidr: '10.20.11.0/24', routeTable: 'rtb-private', nacl: 'acl-app' },
        { id: 'kl-data-a', az: 'ap-south-1a', tier: 'isolated', cidr: '10.20.20.0/24', routeTable: 'rtb-isolated', nacl: 'acl-data' },
        { id: 'kl-data-b', az: 'ap-south-1b', tier: 'isolated', cidr: '10.20.21.0/24', routeTable: 'rtb-isolated', nacl: 'acl-data' }
      ],
      routeTables: [
        { id: 'rtb-public', routes: [{ dest: '10.20.0.0/16', target: 'local' }, { dest: '0.0.0.0/0', target: 'igw-kl' }] },
        { id: 'rtb-private', routes: [{ dest: '10.20.0.0/16', target: 'local' }, { dest: S3_PL, target: 'vpce-kl-s3' }, { dest: DDB_PL, target: 'vpce-kl-ddb' }] },
        { id: 'rtb-isolated', routes: [{ dest: '10.20.0.0/16', target: 'local' }] }
      ],
      // A subset of the ap-south-1 ranges that AWS publishes in ip-ranges.json (retrieved 24 December 2026).
      prefixLists: [
        { id: S3_PL, name: 'com.amazonaws.ap-south-1.s3', cidrs: ['3.5.208.0/22', '3.5.212.0/23', '16.12.36.0/22', '16.12.40.0/23', '52.219.62.0/23', '52.219.64.0/22', '52.219.156.0/22', '52.219.160.0/23'] },
        { id: DDB_PL, name: 'com.amazonaws.ap-south-1.dynamodb', cidrs: ['35.71.100.0/24', '52.94.20.0/24'] }
      ],
      nacls: [
        { id: 'acl-public',
          inbound: [nr(100, 'tcp', '443', '0.0.0.0/0', 'allow'), nr(110, 'tcp', '80', '0.0.0.0/0', 'allow'), nr(120, 'tcp', '1024-65535', '0.0.0.0/0', 'allow')],
          outbound: [nr(100, 'tcp', '1024-65535', '0.0.0.0/0', 'allow'), nr(110, 'tcp', '8080', '10.20.10.0/23', 'allow'), nr(120, 'tcp', '443', '0.0.0.0/0', 'allow')] },
        { id: 'acl-app',
          inbound: [nr(100, 'tcp', '8080', '10.20.0.0/23', 'allow'), nr(110, 'tcp', '1024-65535', '0.0.0.0/0', 'allow')],
          outbound: [nr(100, 'tcp', '1024-65535', '10.20.0.0/23', 'allow'), nr(110, 'tcp', '5432', '10.20.20.0/23', 'allow'), nr(120, 'tcp', '443', '0.0.0.0/0', 'allow')] },
        { id: 'acl-data',
          inbound: [nr(100, 'tcp', '5432', '10.20.10.0/23', 'allow')],
          outbound: [nr(100, 'tcp', '1024-65535', '10.20.10.0/23', 'allow')] }
      ],
      securityGroups: [
        { id: 'kl-alb-sg', desc: 'Load balancer', inbound: [sr('tcp', '443', '0.0.0.0/0'), sr('tcp', '80', '0.0.0.0/0')], outbound: [sr('tcp', '8080', 'kl-app-sg')] },
        { id: 'kl-app-sg', desc: 'Catalogue and order services', inbound: [sr('tcp', '8080', 'kl-alb-sg')],
          outbound: [sr('tcp', '5432', 'kl-db-sg'), sr('tcp', '443', S3_PL), sr('tcp', '443', DDB_PL), sr('tcp', '443', 'kl-vpce-sg')] },
        { id: 'kl-db-sg', desc: 'Database', inbound: [sr('tcp', '5432', 'kl-app-sg')], outbound: [] },
        { id: 'kl-vpce-sg', desc: 'Interface endpoints', inbound: [sr('tcp', '443', 'kl-app-sg')], outbound: [] }
      ],
      gateways: [
        { id: 'igw-kl', type: 'igw' },
        { id: 'vpce-kl-s3', type: 'gateway-endpoint', service: 's3', prefixList: S3_PL, policy: { Version: '2012-10-17', Statement: [
          { Sid: 'KiranaLoopBucketsOnly', Effect: 'Allow', Principal: '*', Action: ['s3:GetObject', 's3:PutObject', 's3:ListBucket'], Resource: '*', Condition: { StringEquals: { 'aws:ResourceAccount': ACCOUNT } } },
          { Sid: 'EcrImageLayers', Effect: 'Allow', Principal: '*', Action: 's3:GetObject', Resource: 'arn:aws:s3:::prod-ap-south-1-starport-layer-bucket/*' }] } },
        { id: 'vpce-kl-ddb', type: 'gateway-endpoint', service: 'dynamodb', prefixList: DDB_PL, policy: { Version: '2012-10-17', Statement: [
          { Sid: 'KlTablesOnly', Effect: 'Allow', Principal: '*', Action: ['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:DeleteItem', 'dynamodb:Query', 'dynamodb:BatchGetItem', 'dynamodb:BatchWriteItem'], Resource: ['arn:aws:dynamodb:ap-south-1:' + ACCOUNT + ':table/kl-*', 'arn:aws:dynamodb:ap-south-1:' + ACCOUNT + ':table/kl-*/index/*'] }] } },
        { id: 'vpce-kl-secrets', type: 'interface-endpoint', service: 'secretsmanager', privateDns: true, securityGroups: ['kl-vpce-sg'],
          enis: [{ subnet: 'kl-app-a', ip: '10.20.10.200' }, { subnet: 'kl-app-b', ip: '10.20.11.200' }], policy: null }
      ],
      instances: [
        { id: 'alb-a', name: 'load balancer node (1a)', kind: 'alb', subnet: 'kl-public-a', ip: '10.20.0.37', publicIp: '192.0.2.10', securityGroups: ['kl-alb-sg'], sourcePort: 18210 },
        { id: 'alb-b', name: 'load balancer node (1b)', kind: 'alb', subnet: 'kl-public-b', ip: '10.20.1.37', publicIp: '192.0.2.11', securityGroups: ['kl-alb-sg'], sourcePort: 27344 },
        { id: 'app-a', name: 'catalogue service (1a)', kind: 'app', subnet: 'kl-app-a', ip: '10.20.10.15', securityGroups: ['kl-app-sg'], sourcePort: 41000 },
        { id: 'app-b', name: 'catalogue service (1b)', kind: 'app', subnet: 'kl-app-b', ip: '10.20.11.15', securityGroups: ['kl-app-sg'], sourcePort: 41000 },
        { id: 'db', name: 'database (RDS for PostgreSQL)', kind: 'db', subnet: 'kl-data-a', ip: '10.20.20.25', securityGroups: ['kl-db-sg'], sourcePort: 45000 }
      ],
      externals: [
        { id: 'phone', name: 'store owner\'s phone', kind: 'internet', ip: '198.51.100.23', sourcePort: 51544 },
        { id: 'internet-host', name: 'internet host (partner API)', kind: 'internet', ip: '203.0.113.50', sourcePort: 52000 },
        { id: 's3', name: 'Amazon S3 (kl-invoices bucket)', kind: 'aws', service: 's3', ip: '52.219.64.10', host: 's3.ap-south-1.amazonaws.com',
          request: { action: 's3:PutObject', resource: 'arn:aws:s3:::kl-invoices-x7k2/ORD-2026-000187.pdf', resourceAccount: ACCOUNT },
          resourcePolicyName: 'Bucket policy', resourcePolicy: { Version: '2012-10-17', Statement: [
            { Sid: 'DenyOutsideEndpoint', Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: ['arn:aws:s3:::kl-invoices-x7k2', 'arn:aws:s3:::kl-invoices-x7k2/*'], Condition: { StringNotEquals: { 'aws:SourceVpce': 'vpce-kl-s3' } } }] } },
        { id: 'dynamodb', name: 'Amazon DynamoDB (kl-orders table)', kind: 'aws', service: 'dynamodb', ip: '52.94.20.15', host: 'dynamodb.ap-south-1.amazonaws.com',
          request: { action: 'dynamodb:PutItem', resource: 'arn:aws:dynamodb:ap-south-1:' + ACCOUNT + ':table/kl-orders', resourceAccount: ACCOUNT } },
        { id: 'secrets', name: 'AWS Secrets Manager (kl/orders/db)', kind: 'aws', service: 'secretsmanager', ip: '15.206.0.10', host: 'secretsmanager.ap-south-1.amazonaws.com', privateEndpoint: 'vpce-kl-secrets',
          request: { action: 'secretsmanager:GetSecretValue', resource: 'arn:aws:secretsmanager:ap-south-1:' + ACCOUNT + ':secret:kl/orders/db', resourceAccount: ACCOUNT } },
        { id: 'warehouse', name: 'Pune warehouse (on-premises)', kind: 'onprem', ip: '192.168.41.17', cidr: '192.168.40.0/22' }
      ],
      scenarios: [
        { id: 'phone-alb', label: 'Phone → load balancer (HTTPS 443)', legs: [leg('phone', 'alb-a', 443)] },
        { id: 'alb-app', label: 'Load balancer → catalogue service (8080)', legs: [leg('alb-a', 'app-a', 8080)] },
        { id: 'app-db', label: 'Catalogue service → database (5432)', legs: [leg('app-a', 'db', 5432)] },
        { id: 'app-s3', label: 'Catalogue service → S3 (upload an invoice)', legs: [leg('app-b', 's3', 443)] },
        { id: 'app-ddb', label: 'Catalogue service → DynamoDB (write a cart)', legs: [leg('app-b', 'dynamodb', 443)] },
        { id: 'app-secrets', label: 'Catalogue service → Secrets Manager (interface endpoint)', legs: [leg('app-a', 'secrets', 443)] },
        { id: 'app-internet', label: 'Catalogue service → internet host (443)', legs: [leg('app-b', 'internet-host', 443)] },
        { id: 'app-warehouse', label: 'Catalogue service → Pune warehouse (on-premises)', legs: [leg('app-a', 'warehouse', 443)] },
        { id: 'phone-app', label: 'Phone → catalogue service directly (8080)', legs: [leg('phone', 'app-a', 8080)] }
      ],
      defaultScenario: 'phone-alb',
      intro: 'The KiranaLoop VPC: load balancer nodes in the public subnets, the catalogue service in the private (app) subnets and the database in the isolated (data) subnets. It has an internet gateway, gateway endpoints for S3 and DynamoDB, an interface endpoint for Secrets Manager and no NAT gateway.',
      puzzle: null
    };
  }
  // ------------------------------------------------------------------ presets (catalogue: vpc-trace)
  function setDefault(m, s) { m.scenarios = [s].concat(arr(m.scenarios).filter(function (x) { return x.id !== s.id; })); m.defaultScenario = s.id; }
  var PRESETS = {
    'kl-3tier': function () { return base(); },
    'private-to-s3-gateway': function () {
      var m = base();
      m.defaultScenario = 'app-s3';
      m.intro = 'The catalogue service uploads an invoice PDF to the kl-invoices bucket. Watch which route wins at the route table, then the endpoint policy and the bucket policy.';
      return m;
    },
    'private-to-internet-no-nat': function () {
      var m = base();
      byId(m.securityGroups, 'kl-app-sg').outbound = [sr('all', 'all', '0.0.0.0/0')];
      m.defaultScenario = 'app-internet';
      m.intro = 'The catalogue service (10.20.11.15, private subnet in ap-south-1b) calls an internet address. kl-app-sg still has its default outbound rule (all traffic to 0.0.0.0/0); lesson 3.3 tightens it. Then trace the S3 upload, which uses the gateway endpoint.';
      return m;
    },
    'internet-to-alb-to-app': function () {
      var m = base();
      setDefault(m, { id: 'phone-alb-app', label: 'Phone → load balancer → catalogue service', legs: [
        leg('phone', 'alb-a', 443, 'Connection 1: phone → load balancer (HTTPS 443)'),
        leg('alb-a', 'app-a', 8080, 'Connection 2: load balancer node → catalogue service (8080)')] });
      m.intro = 'Two connections: the phone to the load balancer on 443, then the load balancer node to the catalogue service on 8080. The load balancer is a proxy, so the second connection starts at its node, from the node\'s own address.';
      return m;
    },
    'nacl-ephemeral-block': function () {
      var m = base();
      byId(m.nacls, 'acl-data').outbound = [nr(100, 'tcp', '5432', '10.20.10.0/23', 'allow')];
      m.defaultScenario = 'app-db';
      m.intro = 'The catalogue service (10.20.10.15) connects to the database (10.20.20.25) on 5432. The data subnets\' network ACL got its outbound list by copying the inbound rule.';
      return m;
    },
    'sg-healthcheck-block': function () {
      var m = base();
      byId(m.securityGroups, 'kl-app-sg').inbound = [sr('tcp', '443', 'kl-alb-sg')];
      setDefault(m, { id: 'health-a', label: 'Health check: load balancer → catalogue service (GET /health on 8080)', legs: [leg('alb-a', 'app-a', 8080, 'Health check from the load balancer node in ap-south-1a')] });
      m.intro = 'The load balancer checks GET /health on port 8080 of each catalogue service instance, from its nodes in the public subnets.';
      return m;
    },
    'missing-route': function () {
      var m = base();
      byId(m.routeTables, 'rtb-private').routes.forEach(function (r) { if (r.dest === S3_PL) r.off = true; });
      m.defaultScenario = 'app-s3';
      m.intro = 'The S3 gateway endpoint route has been removed from rtb-private (it shows unticked in the editor).';
      return m;
    },
    'puzzle-1': function () {
      var m = base();
      var acl = byId(m.nacls, 'acl-app');
      acl.inbound = [nr(100, 'tcp', '8080', '10.20.0.0/23', 'allow'), nr(110, 'tcp', '1024-65535', '10.20.0.0/16', 'allow')];
      acl.outbound = [nr(100, 'tcp', '1024-65535', '10.20.0.0/23', 'allow'), nr(110, 'tcp', '5432', '10.20.20.0/23', 'allow'), nr(120, 'tcp', '443', '10.20.0.0/16', 'allow')];
      m.defaultScenario = 'app-ddb';
      m.intro = 'Review puzzle 1. The hop-by-hop trace stays hidden until you reveal it: inspect the configuration below, fix it in the editor and trace again.';
      m.puzzle = {
        prompt: 'The catalogue service in the private subnet cannot write carts to DynamoDB. Find the exact route or rule that blocks it, say which hop it is on, and fix it.',
        answer: 'Hop 3, on the request: network ACL acl-app (subnet kl-app-b), outbound rule * (deny all). Rule 120 was "tightened" to allow TCP 443 only to 10.20.0.0/16, but a gateway endpoint does not change the destination: DynamoDB is still 52.94.20.15, outside the VPC range. Fix: allow TCP 443 outbound to 0.0.0.0/0 (or to the DynamoDB ranges in pl-66a7420f; NACLs cannot reference prefix lists). Inbound rule 110 has the same mistake, so the reply to port 41000 is dropped next: allow TCP 1024-65535 inbound from the same ranges.'
      };
      return m;
    },
    'puzzle-2': function () {
      var m = base();
      m.nacls.push({ id: 'acl-app-b',
        inbound: [nr(100, 'tcp', '8080', '10.20.0.0/23', 'allow'), nr(110, 'tcp', '1024-65535', '0.0.0.0/0', 'allow')],
        outbound: [nr(110, 'tcp', '5432', '10.20.20.0/23', 'allow'), nr(120, 'tcp', '443', '0.0.0.0/0', 'allow')] });
      byId(m.subnets, 'kl-app-b').nacl = 'acl-app-b';
      setDefault(m, { id: 'health-both', label: 'Load balancer health checks in both AZs (GET /health on 8080)', legs: [
        leg('alb-a', 'app-a', 8080, 'Connection 1: health check of the target in ap-south-1a'),
        leg('alb-b', 'app-b', 8080, 'Connection 2: health check of the target in ap-south-1b')] });
      m.intro = 'Review puzzle 2. The hop-by-hop trace stays hidden until you reveal it: compare the two AZs in the configuration below, fix the difference and trace again.';
      m.puzzle = {
        prompt: 'The load balancer\'s health checks pass for the app in ap-south-1a and fail in ap-south-1b. Find what is different about the second AZ and fix it.',
        answer: 'Connection 2, hop 8, on the reply: subnet kl-app-b uses its own network ACL, acl-app-b, while kl-app-a uses acl-app. The health check reaches the app (inbound rule 100 allows 8080 from 10.20.0.0/23), but acl-app-b has no outbound rule for the reply to the load balancer node\'s ephemeral port, so outbound rule * (deny all) drops it. Fix: associate kl-app-b with acl-app, or add an outbound allow for TCP 1024-65535 to 10.20.0.0/23 in acl-app-b.'
      };
      return m;
    },
    'checkpoint-faults': function () {
      var m = base();
      var rt = byId(m.routeTables, 'rtb-public');
      rt.routes = rt.routes.filter(function (r) { return r.dest !== '0.0.0.0/0'; });
      byId(m.securityGroups, 'kl-app-sg').inbound = [sr('tcp', '8080', 'kl-app-sg')];
      setDefault(m, { id: 'storefront', label: 'Storefront: phone → load balancer, and the health check', legs: [
        leg('phone', 'alb-a', 443, 'Connection 1: phone → load balancer (HTTPS 443)'),
        leg('alb-a', 'app-a', 8080, 'Connection 2: health check, load balancer node → catalogue service (8080)')] });
      m.intro = 'Phase 2 checkpoint: the storefront path has two injected faults. Trace both connections, find each blocking route or rule, fix it in the editor and trace again until both connections work.';
      m.checkpoint = { faults: 2 };
      return m;
    }
  };
  function preset(id) {
    var known = Object.prototype.hasOwnProperty.call(PRESETS, id);
    var m = PRESETS[known ? id : 'kl-3tier']();
    m.id = known ? id : 'kl-3tier';
    return m;
  }
  function listSources(model) {
    return arr(model.instances).map(function (i) { return { id: i.id, name: i.name, ip: i.ip, inVpc: true }; })
      .concat(arr(model.externals).filter(function (x) { return x.kind === 'internet'; }).map(function (x) { return { id: x.id, name: x.name, ip: x.ip, inVpc: false }; }));
  }
  function listDestinations(model) {
    return arr(model.instances).map(function (i) { return { id: i.id, name: i.name, ip: i.ip, inVpc: true }; })
      .concat(arr(model.externals).map(function (x) { return { id: x.id, name: x.name, ip: x.ip, inVpc: false }; }));
  }
  function defaultPort(model, destId) {
    var d = byId(model.instances, destId);
    if (d) return { alb: 443, app: 8080, db: 5432 }[d.kind] || 443;
    return 443;
  }

  var api = {
    trace: trace, traceScenario: traceScenario, scorePrediction: scorePrediction, category: category, CATEGORY_LABELS: CATEGORY_LABELS,
    lookup: lookup, evalNacl: evalNacl, evalSg: evalSg, evalPolicy: evalPolicy, validate: validate, clone: clone, byId: byId,
    preset: preset, presets: Object.keys(PRESETS), listSources: listSources, listDestinations: listDestinations, defaultPort: defaultPort,
    addRoute: addRoute, setRouteActive: setRouteActive, removeRoute: removeRoute,
    addNaclRule: addNaclRule, setNaclRuleActive: setNaclRuleActive, removeNaclRule: removeNaclRule,
    addSgRule: addSgRule, setSgRuleActive: setSgRuleActive, removeSgRule: removeSgRule,
    setAssociation: setAssociation, addNat: addNat, removeGateway: removeGateway, setGatewayActive: setGatewayActive,
    setPublicIp: setPublicIp, setStatementActive: setStatementActive, setFullAccess: setFullAccess,
    labels: { traffic: trafficLabel, ports: portsLabel, naclRule: naclRuleLabel, sgRule: sgRuleLabel, peer: peerLabel, route: routeLabel, service: svcName },
    parsePorts: parsePorts, cover: cover, EPHEMERAL: EPHEMERAL
  };
  root.VpcTrace = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

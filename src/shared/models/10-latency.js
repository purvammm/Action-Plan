// SDModels.latency: request-path latency waterfall, "Simulated" (docs/MODELS.md §3 and §11).
// One API request (or a page of parallel requests) from a phone to the SangamOne API: DNS, TCP, TLS (or QUIC),
// the network legs, load balancer, service, cache and database. Each hop has a p50 and a p99 from the table
// below; totals come from a seeded Monte Carlo run that samples every hop from a log-normal distribution with
// that p50 and p99, so tails combine the way they do in practice (they do not simply add up).
(function (root) {
  'use strict';

  // Latency table (milliseconds, p50) with tail multipliers (p99 ÷ p50). The network figures mirror the
  // lat-* entries of src/content/facts-tech.yaml (checked against that file on 25 December 2026: lat-same-zone-rtt,
  // lat-mum-hyd-rtt, lat-mum-fra-rtt); server-side times are the model's documented assumptions.
  const TABLE = {
    sameZoneRtt: { p50: 0.3, tail: 3, fact: 'lat-same-zone-rtt', label: 'round trip inside one zone' },
    metroRtt: { p50: 2, tail: 1.5, fact: null, label: 'round trip across one city (metro fibre)' },
    mumHydRtt: { p50: 13.5, tail: 1.5, fact: 'lat-mum-hyd-rtt', label: 'Mumbai ↔ Hyderabad round trip' },
    mumFraRtt: { p50: 128, tail: 1.3, fact: 'lat-mum-fra-rtt', label: 'Mumbai ↔ Frankfurt round trip' },
    resolver: { p50: 20, tail: 4, fact: null, label: 'recursive DNS lookup at the resolver (answer not in its cache)' },
    lb: { p50: 0.3, tail: 3, fact: null, label: 'L7 load balancer processing' },
    service: { p50: 5, tail: 6, fact: null, label: 'service work (parsing, logic, serialisation)' },
    cacheOp: { p50: 0.2, tail: 4, fact: null, label: 'Valkey GET' },
    dbRead: { p50: 2.5, tail: 8, fact: null, label: 'PostgreSQL primary-key read' },
  };
  const REGIONS = {
    'same-city': { rtt: 'metroRtt', client: 'Mumbai', label: 'same city (client and servers in Mumbai)' },
    'mumbai-hyderabad': { rtt: 'mumHydRtt', client: 'Hyderabad', label: 'Mumbai ↔ Hyderabad (client in Hyderabad, servers in Mumbai)' },
    'mumbai-frankfurt': { rtt: 'mumFraRtt', client: 'Frankfurt', label: 'Mumbai ↔ Frankfurt (client in Frankfurt, servers in Mumbai)' },
  };
  const H1_CONNECTIONS = 6;   // browsers open at most 6 HTTP/1.1 connections per origin

  const PARAMS = [
    { key: 'http', type: 'enum', default: '2', options: ['1.1', '2', '3'], help: 'HTTP version: 1.1 and 2 run over TCP + TLS 1.3; 3 runs over QUIC' },
    { key: 'reuse', type: 'bool', default: false, help: 'an open connection is reused: no DNS, TCP or TLS' },
    { key: 'zeroRtt', type: 'bool', default: false, help: 'TLS 1.3 / QUIC 0-RTT resumption: the request goes with the first flight' },
    { key: 'dnsCached', type: 'bool', default: false, help: 'the phone already has the DNS answer' },
    { key: 'cacheHit', type: 'bool', default: true, help: 'the service finds the value in Valkey; false adds a database read' },
    { key: 'region', type: 'enum', default: 'same-city', options: Object.keys(REGIONS), help: 'where the client is relative to the Mumbai servers' },
    { key: 'edge', type: 'bool', default: false, help: 'TLS ends at a CDN edge in the client\'s city, which keeps warm connections to the origin' },
    { key: 'lastMileMs', type: 'number', default: 15, min: 0, max: 200, help: 'round trip of the access network (phone to the operator), added to every client round trip' },
    { key: 'requests', type: 'int', default: 1, min: 1, max: 24, help: 'requests sent in parallel to the same origin (HTTP/1.1 uses up to 6 connections)' },
    { key: 'samples', type: 'int', default: 10000, min: 500, max: 50000, help: 'Monte Carlo samples for the totals' },
    { key: 'seed', type: 'int', default: 7, help: 'random seed for the samples' },
  ];

  const LN99 = 2.3263478740408408;   // z-score of the 99th percentile
  const sigmaOf = (tail) => Math.log(Math.max(1, tail)) / LN99;

  function core() { return root.SDModels.core; }

  // ---------------------------------------------------------------- model
  /** The hops for a config: rows with p50/p99 and the sampling plan for the Monte Carlo run. */
  function plan(cfg) {
    const c = core();
    const T = TABLE;
    const region = REGIONS[cfg.region];
    const regionRtt = T[region.rtt];
    const lastMile = cfg.lastMileMs;
    // Round trip from the client to whatever terminates TLS (the origin, or a CDN edge in the client's city).
    // The access network adds jitter, so every client round trip uses a tail multiplier of 1.5.
    const clientRtt = { p50: lastMile + (cfg.edge ? T.metroRtt.p50 : regionRtt.p50), tail: 1.5 };
    const originRtt = cfg.edge ? { p50: regionRtt.p50, tail: regionRtt.tail } : null;
    const h3 = cfg.http === '3';
    const fresh = !cfg.reuse;
    const rows = [];
    const ms = (x) => c.fmtDuration(x);
    const add = (row) => { rows.push(row); return row; };

    // DNS
    if (fresh && !cfg.dnsCached) {
      const p50 = lastMile + T.resolver.p50;
      add({ id: 'dns', hop: 'dns', label: 'DNS lookup', p50, tail: T.resolver.tail,
        text: `DNS: the phone asks its resolver for api.sangam.example and the resolver looks it up: ${ms(p50)} at p50 (${ms(lastMile)} to reach the resolver plus ${ms(T.resolver.p50)} of lookups).` });
    } else {
      add({ id: 'dns', hop: 'dns', label: 'DNS lookup', p50: 0, tail: 1, skipped: true,
        text: cfg.reuse ? 'DNS: skipped, because the connection is already open.' : 'DNS: skipped, because the phone has the answer cached (within its TTL).' });
    }
    // Connection set-up
    const rttText = cfg.edge ? `${ms(clientRtt.p50)} to the CDN edge in ${region.client} and back`
      : cfg.region === 'same-city' ? `${ms(clientRtt.p50)} between the phone and the Mumbai servers` : `${ms(clientRtt.p50)} from ${region.client} to Mumbai and back`;
    if (!fresh) {
      add({ id: 'connect', hop: 'connect', label: h3 ? 'QUIC handshake' : 'TCP + TLS handshakes', p50: 0, tail: 1, skipped: true,
        text: 'Handshakes: skipped, because the request reuses an open connection (keep-alive or a pooled HTTP/2 or HTTP/3 connection).' });
    } else if (h3) {
      if (cfg.zeroRtt) add({ id: 'quic', hop: 'connect', label: 'QUIC handshake (0-RTT)', p50: 0, tail: 1, rtts: 0,
        text: 'QUIC with 0-RTT: the phone resumes an earlier session and sends the request in its first flight, so the handshake costs no extra round trip (safe only for requests that can be replayed, such as GETs).' });
      else add({ id: 'quic', hop: 'connect', label: 'QUIC handshake (transport + TLS 1.3)', p50: clientRtt.p50, tail: clientRtt.tail, rtts: 1, rtt: clientRtt,
        text: `QUIC handshake: transport and TLS 1.3 together in one round trip (${rttText}).` });
    } else {
      add({ id: 'tcp', hop: 'connect', label: 'TCP handshake', p50: clientRtt.p50, tail: clientRtt.tail, rtts: 1, rtt: clientRtt,
        text: `TCP handshake: one round trip (${rttText}) for SYN and SYN-ACK; the ACK travels with the next packet.` });
      if (cfg.zeroRtt) add({ id: 'tls', hop: 'connect', label: 'TLS 1.3 (0-RTT)', p50: 0, tail: 1, rtts: 0,
        text: 'TLS 1.3 with 0-RTT: the request travels as early data with the ClientHello, so TLS adds no round trip (replay-safe requests only).' });
      else add({ id: 'tls', hop: 'connect', label: 'TLS 1.3 handshake', p50: clientRtt.p50, tail: clientRtt.tail, rtts: 1, rtt: clientRtt,
        text: `TLS 1.3 handshake: one more round trip (${rttText}) before the request can be sent.` });
    }
    // One request: network legs, then the server side.
    const legP50 = clientRtt.p50 / 2 + (originRtt ? originRtt.p50 / 2 : 0);
    const lb = T.lb.p50 + T.sameZoneRtt.p50;
    const cacheMs = T.cacheOp.p50 + T.sameZoneRtt.p50;
    const dbMs = T.dbRead.p50 + T.sameZoneRtt.p50;
    const req = [
      { id: 'up', hop: 'network', label: 'Request travels', p50: legP50, tail: originRtt ? originRtt.tail : clientRtt.tail,
        text: originRtt ? `The request reaches the edge in ${ms(clientRtt.p50 / 2)} and travels on a warm connection to Mumbai in ${ms(originRtt.p50 / 2)}.`
          : `The request takes half a round trip (${ms(clientRtt.p50 / 2)}) to reach the load balancer.` },
      { id: 'lb', hop: 'lb', label: 'Load balancer', p50: lb, tail: T.lb.tail, text: `Load balancer: ${ms(lb)} to pick a server and forward the request (including the hop inside the zone).` },
      { id: 'service', hop: 'service', label: 'Service', p50: T.service.p50, tail: T.service.tail,
        text: `Service: ${ms(T.service.p50)} of work at p50 and ${ms(T.service.p50 * T.service.tail)} at p99 (garbage collection, queueing, noisy neighbours).` },
      { id: 'cache', hop: 'cache', label: cfg.cacheHit ? 'Cache hit' : 'Cache miss', p50: cacheMs, tail: T.cacheOp.tail,
        text: cfg.cacheHit ? `Cache hit in Valkey: ${ms(cacheMs)} including the round trip inside the zone.` : `Cache miss: Valkey answers in ${ms(cacheMs)} that it does not have the key.` },
    ];
    if (!cfg.cacheHit) req.push({ id: 'db', hop: 'db', label: 'Database read', p50: dbMs, tail: T.dbRead.tail,
      text: `Database: the service reads PostgreSQL by primary key: ${ms(dbMs)} at p50, ${ms(T.dbRead.p50 * T.dbRead.tail + T.sameZoneRtt.p50)} at p99 (then refills the cache).` });
    req.push({ id: 'down', hop: 'network', label: 'Response travels', p50: legP50, tail: originRtt ? originRtt.tail : clientRtt.tail,
      text: `The response travels back in ${ms(legP50)}.` });
    for (const r of req) add(r);
    // Rounds of parallel requests
    const n = cfg.requests;
    const perRound = cfg.http === '1.1' ? Math.min(n, H1_CONNECTIONS) : n;
    const rounds = Math.ceil(n / perRound);
    const roundP50 = req.reduce((s, r) => s + r.p50, 0);
    if (rounds > 1) {
      add({ id: 'rounds', hop: 'rounds', label: `${rounds - 1} more round${rounds > 2 ? 's' : ''} of requests`, p50: (rounds - 1) * roundP50, tail: 1.5,
        text: `HTTP/1.1 sends one request at a time per connection and the browser opens at most ${H1_CONNECTIONS}, so ${n} requests need ${rounds} rounds; HTTP/2 and HTTP/3 would send all ${n} at once on one connection.` });
    }
    for (const r of rows) r.p99 = r.p50 * r.tail;
    return { rows, req, clientRtt, originRtt, rounds, perRound, n, regionLabel: region.label };
  }

  function sampler(rand) {
    let spare = null;
    const normal = () => {
      if (spare != null) { const s = spare; spare = null; return s; }
      const u1 = 1 - rand(), u2 = rand();
      const r = Math.sqrt(-2 * Math.log(u1));
      spare = r * Math.sin(2 * Math.PI * u2);
      return r * Math.cos(2 * Math.PI * u2);
    };
    return (p50, tail) => (p50 <= 0 ? 0 : p50 * Math.exp(sigmaOf(tail) * normal()));
  }

  /** Monte Carlo totals: { p50, p99, p999, mean } of the whole request (all rounds). */
  function simulate(cfg, p) {
    const c = core();
    const rand = c.rng(cfg.seed);
    const draw = sampler(rand);
    const pre = p.rows.filter((r) => ['dns', 'connect'].includes(r.hop) && !r.skipped);
    const totals = new Float64Array(cfg.samples);
    // HTTP/1.1 opens up to 6 connections in parallel: each connection's handshakes are sampled, and the page
    // waits for the slowest of them; HTTP/2 and HTTP/3 use one connection.
    const conns = cfg.http === '1.1' ? p.perRound : 1;
    for (let i = 0; i < cfg.samples; i++) {
      let t = 0;
      let connect = 0;
      for (let k = 0; k < conns; k++) {
        let x = 0;
        for (const r of pre) if (r.hop === 'connect') x += draw(r.p50, r.tail);
        connect = Math.max(connect, x);
      }
      for (const r of pre) if (r.hop === 'dns') t += draw(r.p50, r.tail);
      t += connect;
      let left = p.n;
      while (left > 0) {
        const inRound = Math.min(left, p.perRound);
        let slowest = 0;
        for (let k = 0; k < inRound; k++) {
          let x = 0;
          for (const r of p.req) x += draw(r.p50, r.tail);
          if (x > slowest) slowest = x;
        }
        t += slowest;
        left -= inRound;
      }
      totals[i] = t;
    }
    const sorted = Array.from(totals).sort((a, b) => a - b);
    const at = (q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
    return { p50: at(0.5), p99: at(0.99), p999: at(0.999), mean: c.sum(sorted) / sorted.length };
  }

  /**
   * compute(config) → { config, warnings, rows, totals: { p50, p99, p999, mean, sumP50, sumP99 }, dominant, dominantTail,
   * roundTrips, rtt, spec (a DIAGRAMS.md timeline spec), log, assumptions }.
   */
  function compute(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'latency');
    const p = plan(cfg);
    // Lay the rows out on a p50 timeline; the network legs share one row with two segments.
    let t = 0;
    const timelineRows = [];
    let networkRow = null;
    for (const r of p.rows) {
      r.start = t;
      r.end = t + r.p50;
      t = r.end;
      if (r.skipped) continue;
      if (r.hop === 'network') {
        const seg = { start: r.start, end: r.end, label: r.id === 'up' ? 'request' : 'response', tone: 'accent' };
        if (!networkRow) { networkRow = { label: p.originRtt ? 'Network (edge + origin)' : 'Network (1 round trip)', segments: [seg] }; timelineRows.push(networkRow); }
        else networkRow.segments.push(seg);
        continue;
      }
      timelineRows.push({ label: r.label, start: r.start, end: r.end, tone: r.hop === 'db' ? 'warn' : r.hop === 'connect' || r.hop === 'dns' ? 'muted' : r.hop === 'rounds' ? 'hot' : 'default' });
    }
    const sim = simulate(cfg, p);
    const sumP50 = p.rows.reduce((s, r) => s + r.p50, 0);
    const sumP99 = p.rows.reduce((s, r) => s + r.p99, 0);
    // Dominant hop: the group with the largest share of the p50 timeline (network legs counted together).
    const groups = new Map();
    for (const r of p.rows) {
      if (r.skipped || !r.p50) continue;
      const g = groups.get(r.hop) || { hop: r.hop, label: HOP_LABELS[r.hop], p50: 0, p99: 0 };
      g.p50 += r.p50; g.p99 += r.p99;
      groups.set(r.hop, g);
    }
    const list = [...groups.values()];
    const dominant = list.reduce((a, b) => (b.p50 > a.p50 ? b : a), list[0]);
    dominant.share = sumP50 ? dominant.p50 / sumP50 : 0;
    const tailOf = (g) => g.p99 - g.p50;
    const dominantTail = list.reduce((a, b) => (tailOf(b) > tailOf(a) ? b : a), list[0]);
    const roundTrips = p.rows.reduce((s, r) => s + (r.rtts || 0), 0) + p.rounds;
    const ms = (x) => c.fmtDuration(x);
    const log = p.rows.map((r) => r.text);
    log.push(`Total: ${ms(sim.p50)} at p50 and ${ms(sim.p99)} at p99 over ${c.fmtNum(cfg.samples)} simulated requests; the largest part is ${dominant.label.toLowerCase()} (${c.fmtPct(dominant.share)} of the p50 path). Adding every hop's p99 would give ${ms(sumP99)}, more than the real p99, because hops rarely hit their tails in the same request.`);
    const spec = {
      id: 'latency-waterfall', kind: 'timeline', unit: 'ms',
      title: `Request path at p50: ${cfg.http === '3' ? 'HTTP/3' : `HTTP/${cfg.http}`}, ${p.regionLabel}`,
      alt: `A waterfall of one ${cfg.reuse ? 'warm' : 'cold'} request over ${cfg.http === '3' ? 'HTTP/3' : `HTTP/${cfg.http}`} for ${p.regionLabel}: ${p.rows.filter((r) => !r.skipped && r.p50 > 0).map((r) => `${r.label} ${ms(r.p50)}`).join(', ')}. The total is ${ms(sim.p50)} at p50 and ${ms(sim.p99)} at p99; ${dominant.label.toLowerCase()} is the largest part.`,
      rows: timelineRows,
      marks: [{ at: Math.round(sumP50 * 10) / 10, label: `p50 path ${ms(sumP50)}` }],
    };
    const assumptions = [
      `Round trips: ${Object.values(TABLE).filter((x) => /round trip/.test(x.label)).map((x) => `${x.label} ${ms(x.p50)}`).join('; ')}; access network ${ms(cfg.lastMileMs)} on top of every client round trip (from facts-tech.yaml lat-* entries, checked 25 December 2026).`,
      `Server side (model assumptions): load balancer ${ms(TABLE.lb.p50)}, service ${ms(TABLE.service.p50)}, Valkey GET ${ms(TABLE.cacheOp.p50)}, PostgreSQL primary-key read ${ms(TABLE.dbRead.p50)}, plus ${ms(TABLE.sameZoneRtt.p50)} for each hop inside the zone.`,
      'Tails: each hop is log-normal with p99 = p50 × its tail multiplier (network 1.3–1.5, DNS 4, load balancer 3, service 6, cache 4, database 8); the totals are percentiles of the sum over the simulated requests.',
      'Bandwidth, packet loss, TCP slow start and server queueing under load are left out (simplified).',
    ];
    return {
      config: cfg, warnings,
      rows: p.rows.map((r) => ({ id: r.id, hop: r.hop, label: r.label, start: r.start, end: r.end, p50: r.p50, p99: r.p99, skipped: !!r.skipped, text: r.text })),
      totals: { p50: sim.p50, p99: sim.p99, p999: sim.p999, mean: sim.mean, sumP50, sumP99 },
      dominant: { hop: dominant.hop, label: dominant.label, p50: dominant.p50, share: dominant.share },
      dominantTail: { hop: dominantTail.hop, label: dominantTail.label, excess: tailOf(dominantTail) },
      roundTrips, rounds: p.rounds, rtt: { client: p.clientRtt.p50, origin: p.originRtt ? p.originRtt.p50 : null },
      spec, log, assumptions,
    };
  }
  const HOP_LABELS = { dns: 'DNS', connect: 'Connection set-up', network: 'Network travel', lb: 'Load balancer', service: 'Service', cache: 'Cache', db: 'Database', rounds: 'Extra request rounds' };

  // ---------------------------------------------------------------- step-wise API (reveal one hop at a time)
  /** create(config) → state; step(state) reveals the next hop; run(state) reveals all; snapshot(state) → plain data. */
  function create(config) {
    const result = compute(config);
    return { model: 'latency', config: result.config, warnings: result.warnings, result, shown: 0, done: false, log: [] };
  }
  function step(state) {
    const rows = state.result.rows;
    if (state.shown >= rows.length) { state.done = true; return null; }
    const r = rows[state.shown++];
    const ev = { i: state.shown - 1, hop: r.hop, id: r.id, t: r.end, text: r.text };
    state.log.push(ev);
    if (state.shown >= rows.length) state.done = true;
    return ev;
  }
  function run(state) {
    const out = [];
    let e;
    while ((e = step(state))) out.push(e);
    return out;
  }
  function snapshot(state) {
    const rows = state.result.rows.slice(0, state.shown);
    return {
      model: 'latency', done: state.done, rows, elapsed: rows.length ? rows[rows.length - 1].end : 0,
      totals: state.done ? state.result.totals : null, dominant: state.done ? state.result.dominant : null,
      log: state.log.map((e) => e.text),
    };
  }

  const api = { version: 1, params: PARAMS, table: TABLE, regions: REGIONS, compute, create, step, run, snapshot };
  root.SDModels = Object.assign(root.SDModels || {}, { latency: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

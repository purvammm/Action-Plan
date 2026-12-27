/* Queue and retry simulator logic for the 'queue-sim' widget (A8 item 7). No DOM.
   Global `QueueSim` in the browser, module.exports in Node.
   simulate(config) runs a discrete-event simulation of one Amazon SQS queue (standard or FIFO) and its dead-letter
   queue: a producer that sends (and sometimes resends) messages, one to four worker processes or a Lambda event
   source mapping, an optional idempotency store, and an optional fix and DLQ redrive at the end. Every moment (all
   events at one simulated time) is explained in words and comes with a snapshot of the producer, the visible messages,
   the in-flight messages, the consumers, the DLQ, the deleted messages, the idempotency store and the side effects.
   outcome() and scorePrediction() compare the learner's prediction for one message with what happened.

   Documented behaviour it follows (checked on 26 Dec 2026; sources in research/modules/queue-sim.md):
   - A receive hides a message for the visibility timeout (default 30 s, 0 s to 12 h) and returns a new receipt handle;
     ApproximateReceiveCount counts the receives. A message that is not deleted becomes visible again when the timeout
     ends, and the same or another consumer can receive it. SQS knows nothing about processing.
   - DeleteMessage must use the most recent receipt handle: an old one "succeeds" but the message might not be deleted
     (this simulation shows that unsafe case: not deleted). On a FIFO queue a delete after the visibility timeout
     expired fails with an error.
   - ChangeMessageVisibility (the heartbeat option) restarts the timeout from the moment of the call.
   - Redrive policy: when a receive would make the receive count exceed maxReceiveCount (1 to 1,000), SQS moves the
     message to the dead-letter queue instead; it keeps its message ID. Standard queues move a message received 3 or
     more times to the back of the queue (when there is no redrive policy, or maxReceiveCount is above 3).
   - Redrive (StartMessageMoveTask) moves DLQ messages back, oldest first, as new messages with a new message ID.
   - Standard queues: at-least-once delivery and best-effort order. A deleted message can on rare occasions be
     returned again when a server holding a copy missed the delete (the scenario option `extraCopy`).
   - FIFO queues: strict order within a message group; while a group has a message in flight no later message of
     that group is returned; one receive takes as many messages of one group as it can (up to 10), then other
     groups; a send that repeats a deduplication ID within 5 minutes is accepted but not stored.
   - Lambda event source mapping: the poller receives a batch (up to 10 here), invokes the function once, and deletes
     the batch when the function succeeds. If the function throws or times out, every message of the batch becomes
     visible again after the visibility timeout, the ones already processed included. With ReportBatchItemFailures the
     function returns the failed message IDs and Lambda deletes the rest; an exception still fails the whole batch;
     on a FIFO queue the function stops at the first failure and reports it and every later message.
   - AWS guidance shown as warnings: visibility timeout at least six times the function timeout (the mapping is
     refused if the function timeout is longer); maxReceiveCount at least 5 for Lambda consumers.
   Simplified, and said so in the widget: one Lambda poller hands out one batch at a time (AWS starts with five and
   returned messages can be split across batches); no retention expiry, delay queues or in-flight quotas; workers
   take one message per receive; times are exact, not approximate. */
(function (root) {
  'use strict';

  var RULES = {
    visibilityDefault: 30,
    visibilityMax: 43200,
    maxReceiveMin: 1,
    maxReceiveMax: 1000,
    dedupWindowS: 300,
    receiveMax: 10,
    backOfQueueAfter: 3,
    lambdaVisibilityFactor: 6,
    lambdaMinMaxReceive: 5,
    redriveGapS: 10,
    horizonS: 900,
    maxMoments: 300,
    maxConsumers: 4,
    maxLambdaPollers: 3
  };
  // Events at the same time run in this order: a consumer that finishes exactly when the timeout ends deletes in time.
  var KIND_ORDER = { send: 0, finish: 1, heartbeat: 2, expire: 3, ghost: 4, fix: 5, redrive: 6 };
  var TITLES = {
    send: 'Sent', resend: 'Sent again', drop: 'Duplicate send dropped', receive: 'Received', redeliver: 'Received again', empty: 'Nothing to receive',
    done: 'Processed and deleted', skip: 'Duplicate skipped', fail: 'Failed', crashAfter: 'Crashed after the work', expire: 'Visible again',
    heartbeat: 'Timeout extended', dlq: 'Moved to the DLQ', ghost: 'Delivered again', fix: 'Consumer fixed', redrive: 'Redriven',
    stale: 'Old receipt handle', batch: 'Batch handled', batchFail: 'Batch failed', back: 'Back of the queue', order: 'Out of order', end: 'End of the run'
  };
  var LETTERS = 'ABCD';

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function num(v, d) { var n = Number(v); return v === '' || v === null || v === undefined || !isFinite(n) ? d : n; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function rt(x) { return Math.round(x * 1000) / 1000; }
  function fmt(n, d) {
    var p = Math.pow(10, d || 0);
    var r = Math.round(n * p) / p;
    var s = String(Math.abs(r)).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (r < 0 ? '-' : '') + s.join('.');
  }
  function sec(t) { return fmt(t, t % 1 ? (Math.round(t * 10) % 10 ? 1 : 0) : 0) + ' s'; }
  // A point in simulated time: m:ss (durations use sec()).
  function clock(t) {
    var m = Math.floor(t / 60 + 1e-9), r = rt(t - m * 60);
    var whole = Math.floor(r + 1e-9), frac = Math.round((r - whole) * 10);
    if (frac === 10) { whole += 1; frac = 0; }
    return m + ':' + pad2(whole) + (frac ? '.' + frac : '');
  }
  function plural(n, one, many) { return fmt(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : fmt(n) + ' times'; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function listText(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function baseName(n) { return String(n || '').replace(/\.fifo$/, ''); }
  function queueName(n, fifo) { return fifo ? baseName(n) + '.fifo' : baseName(n); }

  // ------------------------------------------------------------------ configuration
  function normalise(input) {
    var cfg = clone(input || {});
    var issues = [];
    var q = cfg.queue || {}, co = cfg.consumer || {};
    var fifo = q.type === 'fifo';
    var c = {
      title: String(cfg.title || ''),
      producer: String(cfg.producer || 'Order API'),
      queue: {
        type: fifo ? 'fifo' : 'standard',
        name: queueName(q.name || 'kl-inventory-q', fifo),
        dlq: queueName(q.dlq || 'kl-inventory-dlq', fifo),
        visibility: Math.round(num(q.visibility, RULES.visibilityDefault) * 10) / 10,
        maxReceiveCount: q.maxReceiveCount === null || q.maxReceiveCount === undefined || q.maxReceiveCount === '' || Number(q.maxReceiveCount) === 0 ? 0 : Math.round(num(q.maxReceiveCount, 3))
      },
      consumer: {
        kind: co.kind === 'lambda' ? 'lambda' : 'worker',
        count: Math.round(num(co.count, 2)),
        processing: Math.round(num(co.processing, 3) * 10) / 10,
        heartbeat: !!co.heartbeat,
        batchSize: Math.round(num(co.batchSize, 10)),
        partial: !!co.partial,
        catchErrors: co.catchErrors !== false,
        functionTimeout: Math.round(num(co.functionTimeout, 5) * 10) / 10,
        functionName: String(co.functionName || 'kl-inventory-reserve'),
        names: Array.isArray(co.names) ? co.names.map(String) : null
      },
      idempotency: !!cfg.idempotency,
      redrive: !!cfg.redrive,
      effect: { text: String((cfg.effect && cfg.effect.text) || 'processes {label}'), amount: num(cfg.effect && cfg.effect.amount, 0), unit: String((cfg.effect && cfg.effect.unit) || '') },
      store: String(cfg.store || 'the idempotency table'),
      messages: []
    };
    var Q = c.queue, C = c.consumer;
    if (Q.visibility < 1) { issues.push({ level: 'warn', text: 'A visibility timeout of 0 makes a received message visible again at once. This simulation hides it for at least 1 second.' }); Q.visibility = 1; }
    if (Q.visibility > RULES.visibilityMax) { issues.push({ level: 'error', text: 'The visibility timeout can be at most 43,200 seconds (12 hours). Using 43,200.' }); Q.visibility = RULES.visibilityMax; }
    if (Q.maxReceiveCount && (Q.maxReceiveCount < RULES.maxReceiveMin || Q.maxReceiveCount > RULES.maxReceiveMax)) {
      Q.maxReceiveCount = clamp(Q.maxReceiveCount, RULES.maxReceiveMin, RULES.maxReceiveMax);
      issues.push({ level: 'error', text: 'maxReceiveCount must be between 1 and 1,000. Using ' + fmt(Q.maxReceiveCount) + '.' });
    }
    var maxC = C.kind === 'lambda' ? RULES.maxLambdaPollers : RULES.maxConsumers;
    if (C.count < 1 || C.count > maxC) { C.count = clamp(C.count, 1, maxC); issues.push({ level: 'warn', text: 'This simulation runs 1 to ' + maxC + (C.kind === 'lambda' ? ' Lambda batches at a time' : ' workers') + '. Using ' + C.count + '.' }); }
    if (C.processing < 0.1) { C.processing = 0.1; issues.push({ level: 'warn', text: 'Processing takes at least 0.1 seconds in this simulation.' }); }
    if (C.processing > 3600) { C.processing = 3600; issues.push({ level: 'warn', text: 'Processing time capped at 3,600 seconds.' }); }
    if (C.kind === 'lambda') {
      if (C.batchSize < 1 || C.batchSize > RULES.receiveMax) { C.batchSize = clamp(C.batchSize, 1, RULES.receiveMax); issues.push({ level: 'warn', text: 'This simulation uses batches of 1 to 10 messages (larger batches on a standard queue need a batching window). Using ' + C.batchSize + '.' }); }
      if (C.functionTimeout < 1) C.functionTimeout = 1;
      if (C.functionTimeout > 900) C.functionTimeout = 900;
      if (C.functionTimeout > Q.visibility) issues.push({ level: 'error', text: 'Lambda refuses an event source mapping whose function timeout (' + sec(C.functionTimeout) + ') is longer than the queue\'s visibility timeout (' + sec(Q.visibility) + '). This run goes ahead to show why: messages can become visible again while the function still works on them.' });
      else if (Q.visibility < RULES.lambdaVisibilityFactor * C.functionTimeout) issues.push({ level: 'warn', text: 'AWS recommends a visibility timeout of at least six times the function timeout (' + sec(RULES.lambdaVisibilityFactor * C.functionTimeout) + ' here), plus any batching window.' });
      if (Q.maxReceiveCount && Q.maxReceiveCount < RULES.lambdaMinMaxReceive) issues.push({ level: 'warn', text: 'For a Lambda consumer AWS recommends maxReceiveCount of at least 5, so a throttled batch does not push good messages into the DLQ.' });
    }
    (Array.isArray(cfg.messages) ? cfg.messages : []).forEach(function (m, i) {
      var sends = (Array.isArray(m.sends) && m.sends.length ? m.sends : [0]).map(function (s) {
        return typeof s === 'object' && s ? { at: Math.max(0, rt(num(s.at, 0))), note: String(s.note || '') } : { at: Math.max(0, rt(num(s, 0))), note: '' };
      });
      c.messages.push({
        ref: String(m.ref || 'm' + (i + 1)),
        label: String(m.label || 'Message ' + (i + 1)),
        chip: String(m.chip || m.label || 'm' + (i + 1)).slice(0, 12),
        what: m.what === undefined || m.what === null ? 'OrderPlaced' : String(m.what),
        key: String(m.key || 'OrderPlaced#' + (m.label || 'm' + (i + 1))),
        group: String(m.group || 'ST-PUN-0042'),
        step: m.step ? Math.round(num(m.step, 0)) : 0,
        dedupId: String(m.dedupId || m.key || m.ref || 'm' + (i + 1)),
        sends: sends,
        plan: Array.isArray(m.plan) && m.plan.length ? m.plan.map(function (p) { return p === 'fail' || p === 'crash-after' ? p : 'ok'; }) : ['ok'],
        slow: Array.isArray(m.slow) ? m.slow.map(function (x) { return Math.max(0.1, num(x, C.processing)); }) : [],
        failText: String(m.failText || ''),
        effectText: String(m.effectText || ''),
        extraCopy: m.extraCopy ? Math.max(0.5, num(m.extraCopy, 3)) : 0,
        index: i
      });
    });
    if (!c.messages.length) issues.push({ level: 'error', text: 'The scenario has no messages.' });
    return { cfg: c, issues: issues };
  }

  // ------------------------------------------------------------------ the simulation
  function simulate(input) {
    var norm = normalise(input);
    var c = norm.cfg, Q = c.queue, C = c.consumer;
    var fifo = Q.type === 'fifo', V = Q.visibility, MRC = Q.maxReceiveCount, lambda = C.kind === 'lambda';
    var defs = {};
    c.messages.forEach(function (d) { defs[d.ref] = d; });
    var msgs = {}, list = [], nextId = 1, seq = 0, evSeq = 0, jobSeq = 0, dlqSeq = 0;
    var events = [];
    var dedup = {}, dropped = [];
    var store = {}, storeList = [];
    var refs = {}, ghosted = {};
    c.messages.forEach(function (d) {
      refs[d.ref] = { ref: d.ref, label: d.label, sends: 0, stored: 0, dropped: 0, receives: 0, processed: 0, failed: 0, effects: 0, skipped: 0, ids: [], story: [], outOfOrder: 0 };
    });
    var attempts = {};
    var counters = { sent: 0, stored: 0, dropped: 0, redriven: 0, received: 0, processed: 0, failed: 0, effects: 0, duplicates: 0, skipped: 0, deleted: 0, movedToDlq: 0, staleDeletes: 0 };
    var consumers = [];
    for (var ci = 0; ci < C.count; ci += 1) consumers.push({ idx: ci, name: consumerName(c, ci), busy: false, idleSince: 0, job: null });
    var fixed = false, phase = 1, phase1 = null, phase1Index = 0, truncated = false, lastT = 0, blockedKey = '';
    var moments = [];
    var entries = null, sendsNow = [], expiredNow = [], dlqNow = [];
    var fx = {};

    function push(t, kind, data) { events.push({ t: rt(t), kind: kind, o: KIND_ORDER[kind], s: evSeq++, data: data || {} }); }
    function nextEventIndex() {
      var bi = -1;
      for (var i = 0; i < events.length; i += 1) {
        var e = events[i];
        if (bi < 0) { bi = i; continue; }
        var b = events[bi];
        if (e.t < b.t || (e.t === b.t && (e.o < b.o || (e.o === b.o && e.s < b.s)))) bi = i;
      }
      return bi;
    }
    function say(kind, text, ids, refList) { entries.push({ kind: kind, text: text, ids: ids || [], refs: refList || [] }); }
    function effectOf(d, label) { return d.effectText || c.effect.text.replace('{label}', label || d.label); }
    function inQueue(m) { return m.state === 'visible' || m.state === 'inflight'; }
    function holderName(m) { return m.holder === null || m.holder === undefined ? null : consumers[m.holder].name; }
    function idsText(ms) { return rangeText(ms.map(function (m) { return m.id; })); }
    function receiveOrder(a, b) {
      var ab = a.back !== null ? 1 : 0, bb = b.back !== null ? 1 : 0;
      if (ab !== bb) return ab - bb;
      if (ab) return a.back - b.back || a.seq - b.seq;
      return a.seq - b.seq;
    }

    function newMessage(d, t, how) {
      var id = 'msg-' + pad2(nextId++);
      var m = { id: id, ref: d.ref, state: 'visible', recv: 0, handle: 0, until: null, holder: null, seq: seq++, enq: t, back: null,
        copy: refs[d.ref].ids.length + 1, how: how || 'send', from: null, dlqAt: null, dlqSeq: 0, deletedAt: null, deletedBy: null };
      msgs[id] = m;
      list.push(m);
      refs[d.ref].ids.push(id);
      return m;
    }

    // ---- producer
    function onSend(ev, t) {
      var d = defs[ev.data.ref], r = refs[d.ref], k = ev.data.k, note = ev.data.note;
      counters.sent += 1; r.sends += 1;
      var what = (d.what ? d.what + ' for ' : '') + d.label;
      var lead = 'The ' + c.producer + ' sends ' + what + (k > 0 ? ' again' + (note ? ' (' + note + ')' : '') : fifo ? ' with message group ' + d.group + ' and deduplication ID ' + d.dedupId : '') + '.';
      if (fifo) {
        var prev = dedup[d.dedupId];
        if (prev && t - prev.at < RULES.dedupWindowS) {
          counters.dropped += 1; r.dropped += 1;
          dropped.push({ ref: d.ref, chip: d.chip, at: t, of: prev.id, key: 'send:' + d.ref + ':' + k });
          say('drop', lead + ' The deduplication ID ' + d.dedupId + ' was used ' + sec(rt(t - prev.at)) + ' ago, within the 5-minute deduplication interval, so SQS accepts the call and returns the first message\'s ID (' + prev.id + ') but stores nothing new.', [prev.id], [d.ref]);
          return;
        }
      }
      var m = newMessage(d, t, 'send');
      m.from = 'send:' + d.ref + ':' + k;
      if (fifo) dedup[d.dedupId] = { at: t, id: m.id };
      counters.stored += 1; r.stored += 1;
      if (k === 0 && !note) { sendsNow.push({ m: m, d: d, lead: lead }); return; }
      say(k > 0 ? 'resend' : 'send', lead + (k > 0 && !fifo ? ' A standard queue has no deduplication, so this is a second message, ' + m.id + ', with its own message ID; only the content is the same.'
        : ' SQS stores it as ' + m.id + ' and acknowledges the send.'), [m.id], [d.ref]);
    }
    function flushSends() {
      if (!sendsNow.length) return;
      var list2 = sendsNow;
      sendsNow = [];
      if (list2.length < 3) { list2.forEach(function (x) { say('send', x.lead + ' SQS stores it as ' + x.m.id + ' and acknowledges the send.', [x.m.id], [x.d.ref]); }); return; }
      var d0 = list2[0].d;
      say('send', 'The ' + c.producer + ' sends ' + (d0.what ? d0.what + ' for ' : '') + rangeText(list2.map(function (x) { return x.d.label; })) + '. SQS stores them as ' + idsText(list2.map(function (x) { return x.m; })) + ' and acknowledges each send.',
        list2.map(function (x) { return x.m.id; }), list2.map(function (x) { return x.d.ref; }));
    }

    // ---- receiving
    function moveToDlq(m, t) {
      m.state = 'dlq'; m.holder = null; m.until = null; m.dlqAt = t; m.dlqSeq = dlqSeq++;
      counters.movedToDlq += 1;
      dlqNow.push(m);
    }
    function flushDlq() {
      if (!dlqNow.length) return;
      var ms = dlqNow;
      dlqNow = [];
      var one = ms.length === 1, m0 = ms[0];
      var innocent = ms.filter(function (x) { return refs[x.ref].failed === 0; });
      say('dlq', 'The next receive would make ' + (one ? m0.id + ' (' + defs[m0.ref].label + ')' : idsText(ms)) + ' receive number ' + (m0.recv + 1) + ', more than maxReceiveCount ' + MRC + ', so SQS moves ' + (one ? 'it' : 'them') + ' to ' + Q.dlq + ' instead of delivering ' + (one ? 'it' : 'them') +
        ' again. ' + (one ? 'It keeps its' : 'They keep their') + ' message ID' + (fifo ? '' : (one ? ' and its' : ' and their') + ' original enqueue time') + ', and the DeadLetterQueueSourceArn attribute names ' + Q.name + '.' +
        (innocent.length ? ' ' + (innocent.length === 1 ? innocent[0].id + ' never failed itself' : idsText(innocent) + ' never failed themselves') + ': every receive counts, also when a message comes back because another message of its batch failed.' : ''),
        ms.map(function (x) { return x.id; }), ms.map(function (x) { return x.ref; }));
    }
    function visibleList() { return list.filter(function (m) { return m.state === 'visible'; }).sort(receiveOrder); }
    function lockedGroups() {
      var g = {};
      list.forEach(function (m) { if (m.state === 'inflight') g[defs[m.ref].group] = true; });
      return g;
    }
    function take(max, t) {
      var out = [];
      if (!fifo) {
        var vis = visibleList();
        for (var i = 0; i < vis.length && out.length < max; i += 1) {
          var m = vis[i];
          if (MRC && m.recv >= MRC) { moveToDlq(m, t); continue; }
          out.push(m);
        }
        return out;
      }
      var locked = lockedGroups();
      var groups = [], seen = {};
      visibleList().forEach(function (m) { var g = defs[m.ref].group; if (!seen[g]) { seen[g] = true; groups.push(g); } });
      for (var gi = 0; gi < groups.length && out.length < max; gi += 1) {
        var g = groups[gi];
        if (locked[g]) continue;
        var inG = visibleList().filter(function (m) { return defs[m.ref].group === g; });
        for (var j = 0; j < inG.length && out.length < max; j += 1) {
          var mm = inG[j];
          if (MRC && mm.recv >= MRC) { moveToDlq(mm, t); continue; }
          out.push(mm);
        }
      }
      return out;
    }
    function hide(m, t, cons) {
      m.state = 'inflight';
      m.recv += 1;
      m.handle += 1;
      m.until = rt(t + V);
      m.holder = cons.idx;
      m.back = m.back;
      counters.received += 1;
      refs[m.ref].receives += 1;
      push(m.until, 'expire', { id: m.id, handle: m.handle });
    }
    function planOf(d, n) {
      if (fixed) return 'ok';
      return d.plan[Math.min(n - 1, d.plan.length - 1)] || 'ok';
    }
    function durationOf(d, n) {
      if (!fixed && d.slow.length >= n) return d.slow[n - 1];
      return C.processing;
    }
    function blockedText(names) {
      var vis = visibleList();
      if (!fifo || !vis.length) return '';
      var locked = lockedGroups();
      var waiting = vis.filter(function (m) { return locked[defs[m.ref].group]; });
      if (waiting.length !== vis.length) return '';
      var gs = [];
      waiting.forEach(function (m) { var g = defs[m.ref].group; if (gs.indexOf(g) < 0) gs.push(g); });
      return listText(names) + ' poll' + (names.length === 1 ? 's' : '') + ' but receive' + (names.length === 1 ? 's' : '') + ' nothing: ' + listText(waiting.map(function (m) { return defs[m.ref].chip + ' (' + m.id + ')'; })) + (waiting.length === 1 ? ' waits' : ' wait') +
        ' because ' + (gs.length === 1 ? 'group ' + gs[0] + ' has' : 'groups ' + listText(gs) + ' each have') + ' a message in flight. A FIFO queue returns no later message of a group until the earlier one is deleted or visible again.';
    }
    function receive(cons, t) {
      var max = lambda ? C.batchSize : 1;
      var got = take(max, t);
      if (!got.length) return false;
      got.forEach(function (m) { hide(m, t, cons); });
      var job = { id: ++jobSeq, start: t, ids: got.map(function (m) { return m.id; }), handles: {}, untils: {}, recvs: {}, records: [], end: t };
      got.forEach(function (m) { job.handles[m.id] = m.handle; job.untils[m.id] = m.until; job.recvs[m.id] = m.recv; });
      cons.busy = true;
      cons.job = job;
      if (!lambda) {
        var m = got[0], d = defs[m.ref];
        var n = (attempts[d.ref] || 0) + 1;
        attempts[d.ref] = n;
        job.attempt = n;
        job.outcome = planOf(d, n);
        var dur = durationOf(d, n);
        job.end = rt(t + dur);
        push(job.end, 'finish', { c: cons.idx, job: job.id });
        if (C.heartbeat && V / 2 < dur) push(t + V / 2, 'heartbeat', { c: cons.idx, job: job.id, id: m.id });
        var again = m.recv > 1;
        say(again ? 'redeliver' : 'receive', cons.name + ' receives ' + m.id + ' (' + d.label + ')' + (again ? ' again' : '') + ': ApproximateReceiveCount ' + m.recv + ', receipt handle ' + m.handle + (again ? ' (a new one; the message ID is the same)' : '') +
          '. SQS hides it for the visibility timeout (' + sec(V) + '), until ' + clock(m.until) + '.' + (dur > V && !C.heartbeat ? ' This attempt will take ' + sec(dur) + ', longer than the timeout.' : ''), [m.id], [m.ref]);
        return true;
      }
      // Lambda: one invocation for the whole batch; the handler takes the records in order
      var stop = false, used = 0, complete = 'ok';
      for (var i = 0; i < got.length; i += 1) {
        var gm = got[i], gd = defs[gm.ref];
        if (stop) { job.records.push({ id: gm.id, ref: gm.ref, processed: false, reported: false }); continue; }
        if (used + C.processing > C.functionTimeout + 1e-9) {
          complete = 'timeout'; stop = true;
          job.records.push({ id: gm.id, ref: gm.ref, processed: false, reported: false });
          continue;
        }
        var an = (attempts[gd.ref] || 0) + 1;
        attempts[gd.ref] = an;
        used = rt(used + C.processing);
        var out = planOf(gd, an) === 'fail' ? 'fail' : 'ok';
        var rec = { id: gm.id, ref: gm.ref, processed: true, outcome: out, attempt: an, reported: false };
        job.records.push(rec);
        if (out === 'fail') {
          if (!C.partial || !C.catchErrors) { complete = 'error'; stop = true; }
          else { rec.reported = true; if (fifo) stop = true; }
        }
      }
      // on a FIFO queue a partial batch response also reports every message after the first failure
      if (fifo && C.partial && C.catchErrors && complete === 'ok') job.records.forEach(function (r) { if (!r.processed) r.reported = true; });
      job.complete = complete;
      job.end = rt(t + (complete === 'timeout' ? C.functionTimeout : Math.max(used, C.processing)));
      push(job.end, 'finish', { c: cons.idx, job: job.id });
      var counts = got.map(function (x) { return x.recv; });
      var allSame = counts.every(function (x) { return x === counts[0]; });
      var again2 = got.some(function (x) { return x.recv > 1; });
      say(again2 ? 'redeliver' : 'receive', 'Lambda\'s poller receives ' + (got.length > 1 ? 'a batch of ' + plural(got.length, 'message') + ', ' + idsText(got) + (again2 ? ', again' : '') : got[0].id + (again2 ? ' again' : '')) + ' (' + (allSame ? 'receive count ' + counts[0] + (got.length > 1 ? ' each' : '') : 'receive counts ' + counts.join(', ')) + '), and invokes ' + C.functionName + ' once with ' + (got.length > 1 ? 'the whole batch' : 'it') +
        '. SQS hides ' + (got.length > 1 ? 'them' : 'it') + ' until ' + clock(rt(t + V)) + '.', job.ids, got.map(function (x) { return x.ref; }));
      return true;
    }
    function poll(t) {
      var idle = consumers.filter(function (x) { return !x.busy; }).sort(function (a, b) { return a.idleSince - b.idleSince || a.idx - b.idx; });
      var empty = [];
      idle.forEach(function (cons) { if (!receive(cons, t)) empty.push(cons.name); });
      flushDlq();
      var bt = empty.length ? blockedText(empty) : '';
      var key = bt ? empty.join(',') + '|' + visibleList().map(function (m) { return m.id; }).join(',') : '';
      if (bt && key !== blockedKey) say('empty', bt, [], []);
      blockedKey = key;
    }

    // ---- effects and the idempotency store
    // Returns { applied, dup, clause } where clause is a verb phrase ("adds ...").
    function applyEffect(d, t, m) {
      var r = refs[d.ref];
      if (c.idempotency) {
        if (store[d.key] !== undefined) {
          r.skipped += 1; counters.skipped += 1;
          return { applied: false, clause: 'finds ' + d.key + ' already in ' + c.store + ', so the conditional write fails and the transaction changes nothing: a duplicate, safely skipped' };
        }
        store[d.key] = t;
        storeList.push({ key: d.key, at: t, by: m.id, ref: d.ref });
      }
      r.effects += 1; counters.effects += 1;
      fx[d.ref] = r.effects;
      var dup = r.effects > 1;
      if (dup) counters.duplicates += 1;
      var clause = c.idempotency ? 'finds no ' + d.key + ' in ' + c.store + ', so one transaction writes the key and ' + effectOf(d) : effectOf(d) + (dup ? ': side effect number ' + r.effects + ' for ' + d.label + ', a duplicate' : '');
      if (d.step) {
        var earlier = c.messages.filter(function (o) { return o.group === d.group && o.step && o.step < d.step && refs[o.ref].effects === 0; });
        if (earlier.length) {
          r.outOfOrder += 1;
          clause += '. That is out of order: ' + listText(earlier.map(function (o) { return o.label; })) + ', sent earlier for the same store, ' + (earlier.length === 1 ? 'has' : 'have') + ' not been applied yet';
        }
      }
      return { applied: true, dup: dup, clause: clause };
    }
    // Returns 'deleted' | 'stale' | 'gone' | 'error'
    function deleteMessage(m, handle, until, t) {
      var expired = t > until + 1e-9;
      if (m.state === 'deleted') return fifo && expired ? 'error' : 'gone';
      if (m.state === 'dlq' || m.state === 'moved') return 'gone';
      if (m.handle !== handle) { counters.staleDeletes += 1; return fifo ? 'error' : 'stale'; }
      if (fifo && expired) return 'error';
      m.state = 'deleted'; m.deletedAt = t; m.holder = null; m.until = null;
      counters.deleted += 1;
      var d = defs[m.ref];
      if (d.extraCopy && !fifo && !ghosted[d.ref]) { ghosted[d.ref] = true; push(t + d.extraCopy, 'ghost', { id: m.id }); }
      return 'deleted';
    }
    function deleteText(res, m, handle, subject, name) {
      if (res === 'deleted') return subject + ' deletes ' + m.id + ' with receipt handle ' + handle + '.';
      var call = subject + ' calls DeleteMessage with receipt handle ' + handle;
      if (res === 'stale') return call + ', but ' + m.id + ' has been received again since (handle ' + m.handle + (holderName(m) ? ', ' + holderName(m) : '') + '). SQS answers success, yet the message might not be deleted; in this run it is not, and nothing tells ' + name + '.';
      if (res === 'gone') return call + '. SQS answers success, but ' + m.id + ' is already ' + (m.state === 'dlq' ? 'in the DLQ' : 'deleted' + (m.deletedBy && m.deletedBy !== name ? ' by ' + m.deletedBy : '')) + ', so nothing happens. ' + name + ' cannot tell that its work was a duplicate.';
      return call + ' after the visibility timeout of that receive ended. On a FIFO queue the call fails with an error, so ' + name + ' learns it was too slow' + (m.state === 'deleted' ? '' : ', and ' + m.id + ' stays in the queue') + '.';
    }

    // ---- finishing work
    function onFinish(ev, t) {
      var cons = consumers[ev.data.c], job = cons.job;
      if (!job || job.id !== ev.data.job) return;
      cons.busy = false; cons.idleSince = t; cons.job = null;
      if (lambda) { finishLambda(cons, job, t); return; }
      var m = msgs[job.ids[0]], d = defs[m.ref], r = refs[d.ref], h = job.handles[m.id];
      counters.processed += 1; r.processed += 1;
      var current = m.state === 'inflight' && m.handle === h;
      var st = { n: r.processed, by: cons.name, msg: m.id, recv: job.recvs[m.id], result: '' };
      if (job.outcome === 'fail') {
        counters.failed += 1; r.failed += 1;
        st.result = 'failed';
        r.story.push(st);
        say('fail', cons.name + ' crashes while working on ' + m.id + ' (' + d.label + '), before DeleteMessage' + (d.failText ? ': ' + d.failText : '') + '.' +
          ' Nothing tells SQS: ' + (current ? m.id + ' stays hidden until its visibility timeout ends at ' + clock(m.until) + '.' : 'the message is visible again already.') + ' ' + cons.name + ' restarts and polls again.', [m.id], [m.ref]);
        return;
      }
      var e = applyEffect(d, t, m);
      st.result = e.applied ? (e.dup ? 'duplicate effect' : 'effect') : 'skipped';
      var lead = cons.name + ' finishes ' + m.id + ' (' + d.label + ')' + (current ? '' : ', still on receive ' + job.recvs[m.id]) + ': it ' + e.clause + '.';
      if (job.outcome === 'crash-after') {
        st.deleted = 'no';
        r.story.push(st);
        say(e.applied ? 'crashAfter' : 'skip', lead + ' Then it crashes before DeleteMessage, so ' + m.id + ' comes back after its visibility timeout.', [m.id], [m.ref]);
        return;
      }
      var res = deleteMessage(m, h, job.untils[m.id], t);
      if (res === 'deleted') m.deletedBy = cons.name;
      st.deleted = res;
      r.story.push(st);
      say(res !== 'deleted' ? 'stale' : e.applied ? 'done' : 'skip', lead + ' ' + deleteText(res, m, h, 'It', cons.name), [m.id], [m.ref]);
    }
    function finishLambda(cons, job, t) {
      var done = [], failedRecs = [], skipped = [], dups = [], unprocessed = [], ooo = [];
      job.records.forEach(function (rec) {
        var m = msgs[rec.id], d = defs[rec.ref], r = refs[rec.ref];
        if (!rec.processed) { unprocessed.push(rec); return; }
        counters.processed += 1; r.processed += 1;
        var st = { n: r.processed, by: cons.name, msg: m.id, recv: job.recvs[m.id], result: '' };
        rec.st = st;
        r.story.push(st);
        if (rec.outcome === 'fail') { counters.failed += 1; r.failed += 1; st.result = 'failed'; failedRecs.push(rec); return; }
        var before = r.outOfOrder;
        var e = applyEffect(d, t, m);
        st.result = e.applied ? (e.dup ? 'duplicate effect' : 'effect') : 'skipped';
        if (!e.applied) skipped.push(d); else { done.push(d); if (e.dup) dups.push(d); if (r.outOfOrder > before) ooo.push(d.chip); }
      });
      var parts = [];
      var fn = C.functionName;
      if (done.length) {
        parts.push(fn + ' ' + (done.every(function (d) { return !d.effectText; }) ? c.effect.text.replace('{label}', rangeText(done.map(function (d) { return d.label; }))) : listText(done.map(function (d) { return effectOf(d); }))) +
          (dups.length ? '; for ' + (dups.length === done.length ? (dups.length === 1 ? 'it' : 'all ' + dups.length) : dups.length + ' of them') + ' this is a repeat, so ' + (dups.length === 1 ? 'that side effect is a duplicate' : 'those side effects are duplicates') : '') + '.');
      }
      if (skipped.length) parts.push('For ' + rangeText(skipped.map(function (d) { return d.label; })) + ' the conditional write finds the idempotency key already in ' + c.store + ', so nothing changes.');
      failedRecs.forEach(function (rec) { var d = defs[rec.ref]; parts.push(d.label + ' fails' + (d.failText ? ': ' + d.failText : '') + '.'); });
      if (ooo.length) parts.push('Out of order for ' + listText(ooo) + ': an earlier change for the same store has not been applied yet.');
      var deleteIds = [];
      var n = job.records.length;
      if (job.complete === 'timeout') {
        parts.push('The batch takes longer than the function timeout (' + sec(C.functionTimeout) + '): Lambda stops the invocation and treats the whole batch as failed. It deletes nothing; all ' + plural(n, 'message') + ' become visible again when the visibility timeout ends.');
      } else if (job.complete === 'error') {
        parts.push((C.partial ? 'The exception escapes the handler, and even with ReportBatchItemFailures an exception fails the whole batch.' : 'The exception escapes the handler and there are no partial batch responses, so Lambda treats the whole batch as failed.') +
          ' It deletes nothing: ' + (n > 1 ? 'all ' + plural(n, 'message') : 'the message') + (done.length || skipped.length ? ', including the ' + fmt(done.length + skipped.length) + ' that the function handled successfully,' : '') + ' become' + (n > 1 ? '' : 's') + ' visible again when the visibility timeout ends' + (unprocessed.length ? '; the handler never reached the last ' + plural(unprocessed.length, 'message') : '') + '.');
      } else {
        var reported = job.records.filter(function (rec) { return rec.reported; });
        if (reported.length) {
          parts.push('The function returns batchItemFailures with ' + (reported.length === 1 ? 'the message ID of ' + reported[0].id : plural(reported.length, 'message ID')) + (fifo && unprocessed.length ? ' (on a FIFO queue it stops at the first failure and also reports the ' + plural(unprocessed.length, 'message') + ' after it, to keep the order)' : '') +
            '. ' + (n > reported.length ? 'Lambda deletes the other ' + plural(n - reported.length, 'message') + '; only ' : 'Lambda deletes nothing; ') + (reported.length === 1 ? reported[0].id + ' comes' : 'the reported ones come') + ' back after the visibility timeout.');
        } else parts.push('It returns an empty batchItemFailures list (complete success), so Lambda deletes ' + (n > 1 ? 'the whole batch' : 'the message') + '.');
        job.records.forEach(function (rec) { if (!rec.reported) deleteIds.push(rec.id); });
      }
      deleteIds.forEach(function (id) {
        var m = msgs[id], h = job.handles[id];
        var res = deleteMessage(m, h, job.untils[id], t);
        if (res === 'deleted') m.deletedBy = cons.name;
        var rec = job.records.filter(function (x) { return x.id === id; })[0];
        if (rec && rec.st) rec.st.deleted = res;
        if (res !== 'deleted') parts.push(deleteText(res, m, h, 'Lambda', 'Lambda'));
      });
      say(job.complete === 'ok' && !failedRecs.length ? 'batch' : 'batchFail', parts.join(' '), job.ids, job.records.map(function (x) { return x.ref; }));
    }

    function onExpire(ev, t) {
      var m = msgs[ev.data.id];
      if (!m || m.state !== 'inflight' || m.handle !== ev.data.handle || Math.abs(m.until - t) > 1e-9) return;
      var who = holderName(m);
      var hc = m.holder !== null ? consumers[m.holder] : null;
      var still = !!(hc && hc.busy && hc.job && hc.job.handles[m.id] === m.handle);
      m.state = 'visible'; m.until = null; m.holder = null;
      var toBack = false;
      if (!fifo && m.recv >= RULES.backOfQueueAfter && (!MRC || MRC > RULES.backOfQueueAfter) && m.back === null) { m.back = t; toBack = true; }
      expiredNow.push({ m: m, still: still, who: who, toBack: toBack });
    }
    function flushExpired() {
      if (!expiredNow.length) return;
      var xs = expiredNow;
      expiredNow = [];
      var plain = xs.filter(function (x) { return !x.still; }), busy = xs.filter(function (x) { return x.still; });
      busy.forEach(function (x) {
        say('expire', 'The visibility timeout of ' + x.m.id + ' (' + defs[x.m.ref].label + ') ends while ' + x.who + ' is still working on it. SQS cannot tell: the message is visible again in ' + Q.name + ', and any consumer can receive it.', [x.m.id], [x.m.ref]);
      });
      if (plain.length) {
        var ms = plain.map(function (x) { return x.m; });
        var counts = ms.map(function (m) { return m.recv; });
        var same = counts.every(function (k) { return k === counts[0]; });
        say('expire', plain.length === 1 ? 'The visibility timeout of ' + ms[0].id + ' (' + defs[ms[0].ref].label + ') ends: the message is visible again in ' + Q.name + ', after ' + plural(ms[0].recv, 'receive') + ' so far.'
          : 'The visibility timeout of ' + idsText(ms) + ' (' + plain.length + ' messages) ends: they are visible again in ' + Q.name + (same ? ', after ' + plural(counts[0], 'receive') + ' each so far.' : '.'), ms.map(function (m) { return m.id; }), ms.map(function (m) { return m.ref; }));
      }
      var back = xs.filter(function (x) { return x.toBack; });
      var fresh = list.filter(function (o) { return o.state === 'visible' && o.back === null; });
      if (back.length && fresh.length) {
        say('back', (back.length === 1 ? back[0].m.id + ' has' : idsText(back.map(function (x) { return x.m; })) + ' have') + ' been received ' + back[0].m.recv + ' times, so SQS moves ' + (back.length === 1 ? 'it' : 'them') + ' to the back of the queue, behind ' + idsText(fresh) + ' (a standard queue does this for messages received 3 or more times).',
          back.map(function (x) { return x.m.id; }), back.map(function (x) { return x.m.ref; }));
      }
    }
    function onHeartbeat(ev, t) {
      var cons = consumers[ev.data.c], job = cons.job, m = msgs[ev.data.id];
      if (!job || job.id !== ev.data.job || !m || m.state !== 'inflight' || m.handle !== job.handles[m.id]) return;
      m.until = rt(t + V);
      job.untils[m.id] = m.until;
      push(m.until, 'expire', { id: m.id, handle: m.handle });
      if (t + V / 2 < job.end) push(t + V / 2, 'heartbeat', { c: cons.idx, job: job.id, id: m.id });
      say('heartbeat', cons.name + ' is still working on ' + m.id + ', so it calls ChangeMessageVisibility with ' + sec(V) + ': the timeout restarts from now, and the message stays hidden until ' + clock(m.until) + '.', [m.id], [m.ref]);
    }
    function onGhost(ev, t) {
      var m = msgs[ev.data.id];
      if (!m || m.state !== 'deleted') return;
      m.state = 'visible'; m.back = null; m.until = null; m.holder = null; m.how = 'copy';
      say('ghost', 'SQS returns ' + m.id + ' (' + defs[m.ref].label + ') again, ' + sec(rt(t - m.deletedAt)) + ' after it was deleted: one of the servers that store a copy was unavailable when the delete arrived, so its copy survived. This is rare, and it is why a standard queue promises at-least-once delivery.', [m.id], [m.ref]);
    }
    function onFix() {
      fixed = true;
      var bad = c.messages.filter(function (d) { return d.plan.indexOf('fail') >= 0 || d.slow.length; }).map(function (d) { return d.label; });
      say('fix', 'The cause is fixed and the new consumer code is deployed' + (bad.length ? ': ' + listText(bad) + ' can now be processed' : '') + '.', [], []);
    }
    function onRedrive(ev, t) {
      var inDlq = list.filter(function (m) { return m.state === 'dlq'; }).sort(function (a, b) { return a.dlqAt - b.dlqAt || a.dlqSeq - b.dlqSeq; });
      if (!inDlq.length) return;
      var made = [];
      inDlq.forEach(function (m) {
        m.state = 'moved';
        var nm = newMessage(defs[m.ref], t, 'redrive');
        nm.from = m.id;
        counters.redriven += 1;
        made.push(nm);
      });
      say('redrive', 'StartMessageMoveTask moves ' + (inDlq.length === 1 ? inDlq[0].id : plural(inDlq.length, 'message') + ', ' + idsText(inDlq) + ',') + ' from ' + Q.dlq + ' back to ' + Q.name + (inDlq.length > 1 ? ', oldest first' : '') + '. Redriven messages are new messages: ' + (made.length === 1 ? made[0].id + ' has' : idsText(made) + ' have') + ' a new message ID, a new enqueue time and a receive count that starts again.',
        made.map(function (m) { return m.id; }), inDlq.map(function (m) { return m.ref; }));
    }

    var HANDLERS = { send: onSend, finish: onFinish, expire: onExpire, heartbeat: onHeartbeat, ghost: onGhost, fix: onFix, redrive: onRedrive };

    // ---- snapshots
    function snapshot(t) {
      var s = { t: t, pending: [], dropped: dropped.map(function (x) { return { ref: x.ref, chip: x.chip, at: x.at, of: x.of, key: x.key }; }), visible: [], inflight: [], consumers: [], dlq: [], deleted: [],
        store: storeList.map(function (x) { return { key: x.key, at: x.at, by: x.by, ref: x.ref }; }), effects: clone(fx), counters: clone(counters) };
      events.filter(function (e) { return e.kind === 'send'; }).sort(function (a, b) { return a.t - b.t || a.s - b.s; })
        .forEach(function (e) { s.pending.push({ ref: e.data.ref, chip: defs[e.data.ref].chip, at: e.t, again: e.data.k > 0, key: 'send:' + e.data.ref + ':' + e.data.k }); });
      function card(m) {
        return { id: m.id, ref: m.ref, chip: defs[m.ref].chip, recv: m.recv, until: m.until, handle: m.handle, holder: holderName(m), group: defs[m.ref].group, from: m.from, how: m.how, copy: m.copy, back: m.back !== null };
      }
      visibleList().forEach(function (m) { s.visible.push(card(m)); });
      list.filter(function (m) { return m.state === 'inflight'; }).sort(function (a, b) { return a.seq - b.seq; }).forEach(function (m) { s.inflight.push(card(m)); });
      list.filter(function (m) { return m.state === 'dlq'; }).sort(function (a, b) { return a.dlqAt - b.dlqAt || a.dlqSeq - b.dlqSeq; }).forEach(function (m) { s.dlq.push(card(m)); });
      list.filter(function (m) { return m.state === 'deleted'; }).sort(function (a, b) { return a.deletedAt - b.deletedAt || a.seq - b.seq; }).forEach(function (m) { s.deleted.push(card(m)); });
      consumers.forEach(function (x) {
        var job = x.job;
        var w = { name: x.name, busy: x.busy, ids: [], until: null };
        if (job) {
          w.ids = job.ids.map(function (id) { var m = msgs[id]; return { id: id, chip: defs[m.ref].chip, handle: job.handles[id], stale: m.handle !== job.handles[id] || m.state !== 'inflight' }; });
          w.until = job.end;
        }
        s.consumers.push(w);
      });
      return s;
    }
    function titleOf(es) {
      var kinds = [];
      es.forEach(function (e) { var tt = TITLES[e.kind] || e.kind; if (kinds.indexOf(tt) < 0) kinds.push(tt); });
      return kinds.slice(0, 3).join(' · ') + (kinds.length > 3 ? ' …' : '');
    }
    function outcomeNow() {
      var out = {};
      Object.keys(refs).forEach(function (k) {
        var r = refs[k];
        var where = 'deleted';
        r.ids.forEach(function (id) { if (msgs[id].state === 'dlq') where = 'dlq'; });
        if (where !== 'dlq') r.ids.forEach(function (id) { if (inQueue(msgs[id])) where = 'queue'; });
        out[k] = { ref: k, label: r.label, where: where, processed: r.processed, effects: r.effects, receives: r.receives, failed: r.failed, skipped: r.skipped, sends: r.sends, dropped: r.dropped, stored: r.stored,
          ids: r.ids.slice(), story: clone(r.story), outOfOrder: r.outOfOrder,
          states: r.ids.map(function (id) { return { id: id, state: msgs[id].state, recv: msgs[id].recv, how: msgs[id].how }; }) };
      });
      return { t: lastT, refs: out, counters: clone(counters), inDlq: list.filter(function (m) { return m.state === 'dlq'; }).length,
        inQueue: list.filter(function (m) { return inQueue(m); }).length };
    }

    c.messages.forEach(function (d) { d.sends.forEach(function (s, k) { push(s.at, 'send', { ref: d.ref, k: k, note: s.note }); }); });
    moments.push({ t: 0, title: 'Before the run', text: setupText(c), entries: [], snap: snapshot(0), phase: 1, start: true });

    for (;;) {
      if (!events.length) {
        if (phase === 1) {
          phase1 = outcomeNow();
          phase1Index = moments.length - 1;
          if (c.redrive && phase1.inDlq) {
            phase = 2;
            var ta = rt(lastT + RULES.redriveGapS);
            push(ta, 'fix', {});
            push(ta, 'redrive', {});
            continue;
          }
        }
        break;
      }
      var t = events[nextEventIndex()].t;
      if (t > RULES.horizonS || moments.length >= RULES.maxMoments) { truncated = true; break; }
      entries = [];
      var guard = 0;
      while (events.length && events[nextEventIndex()].t === t && guard < 5000) {
        var ev = events.splice(nextEventIndex(), 1)[0];
        HANDLERS[ev.kind](ev, t);
        guard += 1;
      }
      flushSends();
      flushExpired();
      poll(t);
      if (entries.length) {
        lastT = t;
        moments.push({ t: t, title: titleOf(entries), entries: entries, text: entries.map(function (e) { return e.text; }).join(' '), snap: snapshot(t), phase: phase });
      }
    }
    if (!phase1) { phase1 = outcomeNow(); phase1Index = moments.length - 1; }
    var final = outcomeNow();
    var endText = endSummary(c, final, truncated, phase === 2);
    moments.push({ t: lastT, title: TITLES.end, entries: [{ kind: 'end', text: endText, ids: [], refs: [] }], text: endText, snap: snapshot(lastT), phase: phase, end: true });
    return { cfg: c, issues: norm.issues, moments: moments, phase1: phase1, phase1Index: phase1Index, final: final, truncated: truncated, redriven: phase === 2, rules: RULES };
  }

  function rangeText(labels) {
    if (labels.length <= 2) return listText(labels);
    var nums = labels.map(function (l) { var m = /^(.*?)(\d+)$/.exec(l); return m ? { p: m[1], n: Number(m[2]), w: m[2].length } : null; });
    var consecutive = nums.every(function (x, i) { return x && x.p === nums[0].p && (i === 0 || x.n === nums[i - 1].n + 1); });
    if (consecutive) return labels[0] + ' to ' + labels[labels.length - 1];
    return listText(labels);
  }

  function consumerName(c, i) {
    var C = c.consumer;
    if (C.names && C.names[i]) return C.names[i];
    if (C.kind === 'lambda') return C.count === 1 ? 'Lambda (' + C.functionName + ')' : 'Lambda batch ' + (i + 1);
    return 'Worker ' + LETTERS.charAt(i);
  }

  function setupText(c) {
    var Q = c.queue, C = c.consumer;
    var parts = [];
    parts.push(Q.name + ' is a ' + (Q.type === 'fifo' ? 'FIFO' : 'standard') + ' queue with a visibility timeout of ' + sec(Q.visibility) + (Q.maxReceiveCount ? ' and a redrive policy to ' + Q.dlq + ' (maxReceiveCount ' + Q.maxReceiveCount + ').' : ' and no redrive policy, so there is no dead-letter queue.'));
    if (C.kind === 'lambda') parts.push('An event source mapping polls it for ' + C.functionName + ' in batches of up to ' + C.batchSize + ', ' + sec(C.processing) + ' per message, function timeout ' + sec(C.functionTimeout) + (C.partial ? ', with partial batch responses (ReportBatchItemFailures)' + (C.catchErrors ? '' : ', but the handler lets exceptions escape') : ', without partial batch responses') + '.');
    else parts.push(plural(C.count, 'worker') + ' poll' + (C.count === 1 ? 's' : '') + ' it, one message at a time, ' + sec(C.processing) + ' per message' + (C.heartbeat ? ', extending the visibility timeout while they work' : '') + '.');
    parts.push(c.idempotency ? 'Consumers record each idempotency key in ' + c.store + ' in the same transaction as the side effect.' : 'There is no idempotency store.');
    var n = c.messages.reduce(function (s, d) { return s + d.sends.length; }, 0);
    parts.push('The ' + c.producer + ' will make ' + plural(n, 'send') + '. Predict, then press Play or Step.');
    return parts.join(' ');
  }

  function endSummary(c, o, truncated, redriven) {
    var parts = [];
    var cn = o.counters;
    parts.push((truncated ? 'The run stops at ' + clock(o.t) + ', the end of this simulation, with work still going on. ' : 'Nothing is left to do at ' + clock(o.t) + '. ') +
      plural(cn.sent, 'send') + (cn.dropped ? ' (' + cn.dropped + ' dropped as duplicates)' : '') + ', ' + plural(cn.received, 'receive') + ', ' + plural(cn.processed, 'processing attempt') + (cn.failed ? ' (' + cn.failed + ' failed)' : '') + ', ' +
      plural(cn.effects, 'side effect') + (cn.duplicates ? ' (' + cn.duplicates + ' of them duplicates)' : '') + (cn.skipped ? ', ' + plural(cn.skipped, 'duplicate') + ' skipped by the idempotency store' : '') + '.');
    if (o.inDlq) parts.push(plural(o.inDlq, 'message') + ' ' + (o.inDlq === 1 ? 'is' : 'are') + ' in ' + c.queue.dlq + '.');
    if (o.inQueue) parts.push(plural(o.inQueue, 'message') + ' ' + (o.inQueue === 1 ? 'is' : 'are') + ' still in ' + c.queue.name + (c.queue.maxReceiveCount ? '' : ': without a redrive policy a failing message keeps coming back until its retention period ends (4 days by default)') + '.');
    if (redriven) parts.push('The redrive gave the DLQ\'s messages a second chance after the fix.');
    return parts.join(' ');
  }

  // ------------------------------------------------------------------ outcomes and predictions
  function category(o) {
    if (!o) return null;
    if (o.where === 'dlq') return 'dlq';
    if (o.where === 'queue') return 'queue';
    return o.processed <= 1 ? 'once' : 'more';
  }
  var WHERE_TEXT = { deleted: 'deleted from the queue', dlq: 'in the dead-letter queue', queue: 'still in the queue when the run ends' };
  var END_TEXT = { deleted: 'was deleted', dlq: 'ended in the dead-letter queue', queue: 'was still in the queue when the run ended' };
  var SAID_TEXT = { deleted: 'then deleted', dlq: 'then the DLQ', queue: 'still in the queue at the end' };
  var EXPECTED_TEXT = { deleted: 'expected it to be deleted', dlq: 'expected it to end in the DLQ', queue: 'expected it to stay in the queue' };
  var CATEGORY_TEXT = { once: 'Processed once', more: 'Processed more than once', dlq: 'In the DLQ', queue: 'Still in the queue' };

  function outcome(res, ref, which) {
    var src = which === 'final' ? res.final : res.phase1;
    return src && src.refs[ref] ? src.refs[ref] : null;
  }

  function storyText(o) {
    if (!o || !o.story.length) return 'No consumer processed it.';
    return o.story.map(function (s) {
      var r = s.result === 'failed' ? 'failed' : s.result === 'skipped' ? 'found the idempotency key and changed nothing' : s.result === 'duplicate effect' ? 'ran the side effect again' : 'ran the side effect';
      var d = s.deleted === 'deleted' ? ', then deleted it' : s.deleted === 'stale' ? ', then its delete used an old receipt handle' : s.deleted === 'gone' ? ', then deleted nothing (already gone)' : s.deleted === 'error' ? ', then its delete failed' : s.deleted === 'no' ? ', then crashed before deleting' : '';
      return 'attempt ' + s.n + ' (' + s.by + ', ' + s.msg + ', receive ' + s.recv + ') ' + r + d;
    }).join('; ') + '.';
  }

  /* pred = { ref, count, where: 'deleted' | 'dlq' | 'queue', ask: 'processed' | 'effects' } */
  function scorePrediction(res, pred) {
    pred = pred || {};
    var o = outcome(res, pred.ref);
    if (!o) return null;
    var ask = pred.ask === 'effects' ? 'effects' : 'processed';
    var actualCount = o[ask];
    var count = pred.count === '' || pred.count === null || pred.count === undefined ? null : Math.round(Number(pred.count));
    var countOk = count !== null && isFinite(count) ? count === actualCount : null;
    var whereOk = pred.where ? pred.where === o.where : null;
    var actual = (ask === 'effects' ? 'The side effect happened ' + times(o.effects) + ', and the message ' : 'It was processed ' + times(o.processed) + ', and it ') + END_TEXT[o.where] + '.';
    var said = pred.where ? EXPECTED_TEXT[pred.where] : '';
    var text;
    if (countOk && whereOk) text = 'Right on both counts. ' + actual;
    else if (countOk === false && whereOk === false) text = 'Not this time. You said ' + times(count) + ' and ' + said + '. ' + actual;
    else if (countOk === false) text = 'Right about where it ends, but you said ' + times(count) + '. ' + actual;
    else if (whereOk === false) text = 'Right about the number (' + times(actualCount) + '), but you ' + said + '. ' + actual;
    else text = actual;
    return { ask: ask, countOk: countOk, whereOk: whereOk, correct: !!(countOk && whereOk), actual: { count: actualCount, where: o.where, processed: o.processed, effects: o.effects, receives: o.receives, category: category(o) }, text: text, story: storyText(o) };
  }

  // ------------------------------------------------------------------ presets
  var EFFECT_UNITS = { text: 'adds the order\'s 4 bags of atta to ST-PUN-0042\'s units sold', amount: 4, unit: 'bags' };
  var PRESETS = {
    'standard-retry': {
      title: 'A consumer fails once, then succeeds on the retry',
      intro: 'The order API sends OrderPlaced for ORD-2026-000187 to kl-inventory-q, a standard queue with the default 30-second visibility timeout and a DLQ after 3 receives. Two inventory workers poll it. The first attempt crashes before DeleteMessage; the second one works.',
      predict: { ref: 'o187', ask: 'processed' },
      cfg: {
        producer: 'order API',
        queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 30, maxReceiveCount: 3 },
        consumer: { kind: 'worker', count: 2, processing: 3 },
        effect: EFFECT_UNITS,
        messages: [{ ref: 'o187', label: 'ORD-2026-000187', chip: 'ORD-187', key: 'OrderPlaced#ORD-2026-000187', sends: [0], plan: ['fail', 'ok'], failText: '' }]
      }
    },
    'visibility-too-short': {
      title: 'A visibility timeout shorter than the processing time',
      intro: 'kl-inventory-q keeps the default visibility timeout of 30 seconds. Two inventory workers count each order in the store\'s units sold after a call to the distributor\'s stock API. For ORD-2026-000187 that call takes 45 seconds the first time; later calls take the usual 5 seconds.',
      predict: { ref: 'o187', ask: 'processed' },
      cfg: {
        producer: 'order API',
        queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 30, maxReceiveCount: 3 },
        consumer: { kind: 'worker', count: 2, processing: 5 },
        effect: EFFECT_UNITS,
        messages: [{ ref: 'o187', label: 'ORD-2026-000187', chip: 'ORD-187', key: 'OrderPlaced#ORD-2026-000187', sends: [0], slow: [45] }]
      }
    },
    'poison-dlq': {
      title: 'A poison message and the dead-letter queue',
      intro: 'A malformed OrderPlaced for ORD-2026-000187 (it has no items) reaches kl-inventory-q, whose redrive policy moves a message to kl-inventory-dlq after maxReceiveCount 3. The inventory worker crashes on it every time. Afterwards, switch on "Fix the consumer, then redrive" to move it back.',
      predict: { ref: 'o187', ask: 'processed' },
      cfg: {
        producer: 'order API',
        queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 30, maxReceiveCount: 3 },
        consumer: { kind: 'worker', count: 1, processing: 2 },
        effect: EFFECT_UNITS,
        messages: [{ ref: 'o187', label: 'ORD-2026-000187', chip: 'ORD-187', key: 'OrderPlaced#ORD-2026-000187', sends: [0], plan: ['fail'], failText: 'the message has no items' }]
      }
    },
    'fifo-groups': {
      title: 'FIFO message groups per store',
      intro: 'Status changes go to kl-order-status.fifo with the store ID as the message group and a deduplication ID that names the change. Pune (ST-PUN-0042) sends PLACED, PACKED, PACKED again (a producer retry within 5 minutes) and OUT_FOR_DELIVERY for ORD-2026-000187; Hyderabad (ST-HYD-0115) sends PLACED and PACKED for ORD-2026-000188. Three workers poll, 4 seconds per message. The first attempt at Pune\'s PLACED crashes, so that message is stuck until its visibility timeout ends.',
      predict: { ref: 'p2', ask: 'processed' },
      cfg: {
        producer: 'order service',
        queue: { type: 'fifo', name: 'kl-order-status', dlq: 'kl-order-status-dlq', visibility: 30, maxReceiveCount: 3 },
        consumer: { kind: 'worker', count: 3, processing: 4 },
        effect: { text: 'applies {label}', amount: 0, unit: '' },
        messages: [
          { ref: 'p1', what: '', label: 'PLACED for ORD-2026-000187', chip: 'PUN PLACED', key: 'ORD-2026-000187#PLACED', group: 'ST-PUN-0042', step: 1, dedupId: 'ORD-2026-000187-PLACED', sends: [0], plan: ['fail', 'ok'], effectText: 'sets ORD-2026-000187 to PLACED' },
          { ref: 'h1', what: '', label: 'PLACED for ORD-2026-000188', chip: 'HYD PLACED', key: 'ORD-2026-000188#PLACED', group: 'ST-HYD-0115', step: 1, dedupId: 'ORD-2026-000188-PLACED', sends: [0], effectText: 'sets ORD-2026-000188 to PLACED' },
          { ref: 'p2', what: '', label: 'PACKED for ORD-2026-000187', chip: 'PUN PACKED', key: 'ORD-2026-000187#PACKED', group: 'ST-PUN-0042', step: 2, dedupId: 'ORD-2026-000187-PACKED', sends: [1, { at: 2, note: 'its first call timed out, so it sends the same change again' }], effectText: 'sets ORD-2026-000187 to PACKED' },
          { ref: 'h2', what: '', label: 'PACKED for ORD-2026-000188', chip: 'HYD PACKED', key: 'ORD-2026-000188#PACKED', group: 'ST-HYD-0115', step: 2, dedupId: 'ORD-2026-000188-PACKED', sends: [2], effectText: 'sets ORD-2026-000188 to PACKED' },
          { ref: 'p3', what: '', label: 'OUT_FOR_DELIVERY for ORD-2026-000187', chip: 'PUN OUT', key: 'ORD-2026-000187#OUT_FOR_DELIVERY', group: 'ST-PUN-0042', step: 3, dedupId: 'ORD-2026-000187-OUT', sends: [3], effectText: 'sets ORD-2026-000187 to OUT_FOR_DELIVERY' }
        ]
      }
    },
    'idempotent-consumer': {
      title: 'Duplicates and an idempotency store',
      intro: 'OrderPlaced for ORD-2026-000187 (eventId evt-ORD-2026-000187-placed) reaches kl-inventory-q twice: the publisher retried after a timeout, so the second copy is a new message with the same eventId. SQS will also return the first copy once more after it is deleted, the rare at-least-once duplicate, so the message is delivered three times. Two inventory workers add the order\'s 4 bags of atta to the units sold and the distributor\'s pick list. With the idempotency store on, a worker writes the key OrderPlaced#ORD-2026-000187 with a conditional write in the same transaction as that effect.',
      predict: { ref: 'o187', ask: 'effects' },
      lever: 'idempotency',
      cfg: {
        producer: 'publisher',
        queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 30, maxReceiveCount: 3 },
        consumer: { kind: 'worker', count: 2, processing: 2 },
        idempotency: true,
        store: 'kl-orders',
        effect: { text: 'adds the order\'s 4 bags of atta to the units sold and the pick list', amount: 4, unit: 'bags' },
        messages: [{ ref: 'o187', label: 'ORD-2026-000187', chip: 'ORD-187', key: 'OrderPlaced#ORD-2026-000187', dedupId: 'evt-ORD-2026-000187-placed', sends: [0, { at: 1, note: 'it timed out waiting for the first answer and retried' }], extraCopy: 3 }]
      }
    },
    'partial-batch': {
      title: 'A Lambda batch of ten with one bad message',
      intro: 'Ten OrderPlaced messages, ORD-2026-000187 to ORD-2026-000196, wait in kl-inventory-q: visibility timeout 30 seconds (six times the 5-second function timeout), DLQ after 5 receives (the minimum AWS recommends for Lambda). The event source mapping hands kl-inventory-reserve one batch of ten. The function reserves stock for each message in order; ORD-2026-000196, the last, has no quantity and throws every time. Run it without partial batch responses, then with ReportBatchItemFailures.',
      predict: { ref: 'o187', ask: 'processed' },
      lever: 'partial',
      cfg: {
        producer: 'order API',
        queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 30, maxReceiveCount: 5 },
        consumer: { kind: 'lambda', count: 1, processing: 0.2, batchSize: 10, partial: false, catchErrors: true, functionTimeout: 5, functionName: 'kl-inventory-reserve' },
        effect: { text: 'reserves 2 bags of atta for {label}', amount: 2, unit: 'bags' },
        messages: (function () {
          var out = [];
          for (var n = 187; n <= 196; n += 1) {
            out.push({ ref: 'o' + n, label: 'ORD-2026-000' + n, chip: 'ORD-' + n, key: 'OrderPlaced#ORD-2026-000' + n, sends: [0], plan: n === 196 ? ['fail'] : ['ok'], failText: n === 196 ? 'qty is missing, so the handler throws' : '' });
          }
          return out;
        })()
      }
    }
  };
  function preset(id) {
    var p = PRESETS[id] || PRESETS['standard-retry'];
    return { id: PRESETS[id] ? id : 'standard-retry', title: p.title, intro: p.intro, predict: clone(p.predict), lever: p.lever || null, cfg: clone(p.cfg) };
  }

  var api = {
    RULES: RULES, simulate: simulate, normalise: normalise, outcome: outcome, scorePrediction: scorePrediction, category: category,
    CATEGORY_TEXT: CATEGORY_TEXT, WHERE_TEXT: WHERE_TEXT, END_TEXT: END_TEXT, SAID_TEXT: SAID_TEXT, preset: preset, presets: Object.keys(PRESETS), fmt: fmt, sec: sec, clock: clock, times: times, queueName: queueName
  };
  root.QueueSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

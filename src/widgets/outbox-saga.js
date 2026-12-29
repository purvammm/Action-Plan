// Outbox and saga simulator (lesson 11.6). Ananya's order goes through the place-order saga of
// labs/m11-saga: the outbox, the relay, Kafka, inventory-service, payment-service, PaySetu and the
// compensations. The learner injects a crash after commit, a duplicate and a payment timeout, chooses which
// idempotency guards exist, predicts, and steps through a deterministic simulation that applies the lab's
// chaos-test invariants. The model and its cross-check are documented in research/models/outbox-saga.md.
{
  const ID = 'outbox-saga';
  // ---------------------------------------------------------------- the model
  // A discrete-event simulation of labs/m11-saga's solution: PlaceOrderSaga, StockService, Inbox,
  // OutboxRelay with RelayChaos, PaymentController/PaymentService and the PaySetu sandbox. Times are
  // the lab's test settings (relay poll 50 ms, read timeout 1 s, retries after 200 and 400 ms, payment
  // deadline 3 s, sweeper every 500 ms). Documented in research/models/outbox-saga.md.
  const T = { poll: 50, deliver: 20, copy: 40, http: 30, slow: 1500, readTimeout: 1000, waits: [200, 400], attempts: 3, late: 1000, veryLate: 6000, deadline: 3000, sweep: 500 };
  const FINAL = ['COMPLETED', 'CANCELLED', 'REFUNDED'];

  function simulate(plan) {
    const G = { inbox: true, state: true, keys: true, trace: true, ...(plan.guards || {}) };
    const F = plan.faults;
    const rec = !!plan.record;
    const steps = [];
    // --- state
    const orders = new Map();
    const sagas = new Map();
    const sagaLog = [];
    const outbox = { order: [], inventory: [], payment: [] };
    const inbox = { order: new Set(), inventory: new Set() };
    const stock = new Map(Object.entries(plan.stock).map(([k, v]) => [k, { onHand: v, reserved: 0 }]));
    const stockBefore = new Map([...stock].map(([k, v]) => [k, { ...v }]));
    const reservations = new Map();
    const keys = new Map();
    const payments = new Map();
    const kafka = { 'order-events': [], 'inventory-events': [], 'payment-events': [] };
    const seqInTopic = { 'order-events': 0, 'inventory-events': 0, 'payment-events': 0 };
    const paysetu = { byKey: new Map(), debits: new Map(), refunds: new Map(), n: 0 };
    const counters = { relayCrashes: 0, rowsResent: 0, duplicates: 0, timeouts: 0, pending: 0, declines: 0, outOfStock: 0, events: 0 };
    let eventN = 0;
    // --- traces (Micrometer Tracing in the lab): the trace that each piece of work joined, per order.
    // A trace ID travels in the rows that store a traceparent (saga, outbox, payment) and in record headers.
    const spans = new Map();
    let traceN = 0;
    const newTrace = () => `x${++traceN}`;
    function span(id, service, trace) {
      let s = spans.get(id);
      if (!s) spans.set(id, (s = { traces: new Set(), services: new Set(), n: 0 }));
      s.traces.add(trace);
      s.services.add(service);
      s.n++;
    }
    // --- a binary heap of timed actions; ties keep insertion order
    const heap = [];
    let seq = 0;
    const less = (a, b) => a.t < b.t || (a.t === b.t && a.n < b.n);
    function at(t, fn) {
      heap.push({ t, n: seq++, fn });
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!less(heap[i], heap[p])) break;
        [heap[i], heap[p]] = [heap[p], heap[i]];
        i = p;
      }
    }
    function pop() {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && less(heap[l], heap[m])) m = l;
          if (r < heap.length && less(heap[r], heap[m])) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      return top;
    }
    const money = (o) => `₹${o.total}`;
    function snap() {
      const one = plan.orders[0].id;
      const o = orders.get(one);
      const s = sagas.get(one);
      const p = payments.get(one);
      const sp = spans.get(one);
      return {
        traces: sp ? sp.traces.size : 0,
        spans: sp ? sp.n : 0,
        services: sp ? [...sp.services] : [],
        saga: s ? s.state : '—',
        order: o ? o.status : '—',
        outbox: Object.fromEntries(Object.entries(outbox).map(([k, rows]) => [k, rows.map((r) => ({ type: r.type, published: r.published }))])),
        kafka: Object.fromEntries(Object.entries(kafka).map(([k, rs]) => [k, rs.map((r) => ({ offset: r.offset, type: r.type, eventId: r.eventId, copy: r.copy, resent: r.resent }))])),
        inbox: { order: inbox.order.size, inventory: inbox.inventory.size },
        stock: Object.fromEntries([...stock].map(([k, v]) => [k, { ...v }])),
        reservations: (reservations.get(one) || []).map((r) => r.status),
        payment: p ? { status: p.status, key: !!p.key } : null,
        keys: [...keys].map(([k, v]) => ({ key: k.split(':')[0], status: v.status })),
        debits: [...(paysetu.debits.get(one) || [])],
        refunds: [...(paysetu.refunds.get(one) || [])],
      };
    }
    function log(t, actor, title, text) {
      if (rec) steps.push({ t, actor, title, text, snap: snap() });
    }
    // --- outbox and relays (OutboxRelay + RelayChaos)
    const relays = { order: { scheduled: false, batches: 0 }, inventory: { scheduled: false, batches: 0 }, payment: { scheduled: false, batches: 0 } };
    const SERVICE = { order: 'order-service', inventory: 'inventory-service', payment: 'payment-service' };
    // `trace` is the writer's current trace: Outbox.add stores it with the row as its traceparent.
    function addOutbox(svc, topic, key, type, t, trace) {
      outbox[svc].push({ id: outbox[svc].length + 1, eventId: `e${++eventN}`, topic, key, type, published: false, sent: 0, trace });
      wake(svc, t);
    }
    function wake(svc, t) {
      const r = relays[svc];
      if (r.scheduled) return;
      r.scheduled = true;
      const next = Math.floor(t / T.poll) * T.poll + T.poll;
      at(next, () => poll(svc, next));
    }
    function poll(svc, t) {
      const r = relays[svc];
      r.scheduled = false;
      const batch = outbox[svc].filter((x) => !x.published).slice(0, 100);
      if (!batch.length) return;
      r.batches++;
      for (const row of batch) publish(row, t, svc);
      const names = batch.map((b) => b.type).join(', ');
      const traceNote = G.trace ? '' : ' The relay sends from its own thread without the row\'s traceparent, so each record starts a new trace: the work it causes is cut off from the order\'s trace.';
      if (F.relayCrash(svc, r.batches, batch)) {
        counters.relayCrashes++;
        counters.rowsResent += batch.length;
        log(t, `${svc}-relay`, `${SERVICE[svc]}'s relay crashes after the ack`, `The relay sent ${names} and Kafka acknowledged ${batch.length > 1 ? 'them' : 'it'}. Then the relay died before \`update outbox set published_at = now()\` committed, so the row${batch.length > 1 ? 's stay' : ' stays'} unpublished. The record is in Kafka anyway, and the next poll will send it again: a resend, never a loss.${traceNote}`);
        wake(svc, t);
        return;
      }
      batch.forEach((row) => (row.published = true));
      log(t, `${svc}-relay`, `${SERVICE[svc]}'s relay publishes ${names}`, `The relay locks the unpublished rows (\`for update skip locked\`), sends each with the order ID as the key, waits for Kafka's acknowledgement, then marks ${batch.length > 1 ? 'them' : 'it'} published in the same transaction.${batch.some((b) => b.sent > 1) ? ' This is the resend after the crash: the same event ID, at a new offset.' : ''}${traceNote || ' Each record carries the trace stored with its row in a `traceparent` header.'}`);
    }
    const CONSUMERS = { 'order-events': ['inventory'], 'inventory-events': ['sagaInventory'], 'payment-events': ['sagaPayment'] };
    function publish(row, t, svc) {
      row.sent++;
      // OutboxRelay continues the trace stored with the row (the lab's step 5); without that, a new trace.
      const trace = G.trace && row.trace ? row.trace : newTrace();
      span(row.key, SERVICE[svc], trace);
      append({ key: row.key, type: row.type, eventId: row.eventId, topic: row.topic, resent: row.sent > 1, trace }, t);
    }
    // A record lands on its topic and goes to the consumers. Like the lab's Duplicator, the fault counts every
    // record the topic receives (resends and earlier copies included) and may publish an exact copy of it.
    function append(r, t) {
      r.offset = kafka[r.topic].length;
      kafka[r.topic].push(r);
      for (const c of CONSUMERS[r.topic]) at(t + T.deliver, () => deliver(c, r, t + T.deliver));
      seqInTopic[r.topic]++;
      if (F.duplicate(r.topic, r, seqInTopic[r.topic])) {
        counters.duplicates++;
        at(t + T.copy, () => append({ ...r, copy: true, resent: false }, t + T.copy));
      }
    }
    // --- consumers. Each topic has 3 partitions and each listener 3 threads (the lab's partitions(3) and
    // concurrency = "3"): the order ID picks the partition, and each partition's records are handled one at
    // a time, in offset order. One order's records therefore never overtake each other.
    const PARTITIONS = 3;
    const partitionOf = (key) => {
      let x = 0;
      for (let i = 0; i < key.length; i++) x = (x * 31 + key.charCodeAt(i)) >>> 0;
      return x % PARTITIONS;
    };
    const lanes = () => Array.from({ length: PARTITIONS }, () => ({ busy: false, queue: [] }));
    const consumers = { inventory: lanes(), sagaInventory: lanes(), sagaPayment: lanes() };
    function deliver(name, r, t) {
      const p = partitionOf(r.key);
      const c = consumers[name][p];
      c.queue.push(r);
      if (!c.busy) next(name, p, t);
    }
    function next(name, p, t) {
      const c = consumers[name][p];
      const r = c.queue.shift();
      if (!r) {
        c.busy = false;
        return;
      }
      c.busy = true;
      const done = (tEnd) => at(tEnd, () => next(name, p, tEnd));
      // The listener's observation continues the trace in the record's traceparent header, duplicates included.
      span(r.key, name === 'inventory' ? 'inventory-service' : 'order-service', r.trace);
      if (name === 'inventory') onOrderEvent(r, t, done);
      else if (name === 'sagaInventory') onInventoryEvent(r, t, done);
      else onPaymentEvent(r, t, done);
    }
    const label = (r) => `${r.type} (offset ${r.offset}${r.copy ? ', a duplicate copy' : r.resent ? ', resent' : ''})`;
    function firstTime(consumer, r, t, actor) {
      if (!G.inbox) return true;
      if (inbox[consumer].has(r.eventId)) {
        log(t, actor, `${SERVICE[consumer === 'order' ? 'order' : 'inventory']} skips ${label(r)}`, `The inbox already holds event ID \`${r.eventId}\` for this consumer: \`insert into inbox ... on conflict do nothing\` changed 0 rows, so the work is skipped. A Kafka offset cannot do this job: the copy has a new offset.`);
        return false;
      }
      inbox[consumer].add(r.eventId);
      return true;
    }
    // --- inventory-service (OrderEventsListener + StockService)
    function onOrderEvent(r, t, done) {
      if (!firstTime('inventory', r, t, 'inventory')) return done(t);
      const o = orders.get(r.key);
      if (r.type === 'OrderPlaced') reserve(o, r, t);
      else if (r.type === 'OrderConfirmed') confirm(o, r, t);
      else if (r.type === 'OrderCancelled') release(o, r, t);
      done(t);
    }
    const stockKey = (o) => `${o.store}/${o.sku}`;
    function reserve(o, r, t) {
      const rows = reservations.get(o.id) || [];
      if (G.state && rows.length) {
        log(t, 'inventory', 'inventory-service ignores a repeat OrderPlaced', `\`insert into reservation ... on conflict do nothing\` changed 0 rows: this order was handled before, so nothing is reserved again.`);
        return;
      }
      const s = stock.get(stockKey(o));
      const row = { status: 'NEW', qty: o.qty, store: o.store, sku: o.sku };
      rows.push(row);
      reservations.set(o.id, rows);
      if (s.onHand - s.reserved >= o.qty) {
        s.reserved += o.qty;
        row.status = 'RESERVED';
        addOutbox('inventory', 'inventory-events', o.id, 'StockReserved', t, r.trace);
        log(t, 'inventory', `inventory-service reserves ${o.qty} × ${o.sku}`, `${label(r)}: one local transaction${G.inbox ? ' records the event in the inbox,' : ''} ${rows.length > 1 ? `adds a **second** reservation for the same order (no unique key stops it), ` : 'inserts the reservation, '}runs \`update stock set reserved = reserved + ${o.qty} where ... and on_hand - reserved >= ${o.qty}\` and writes StockReserved to its outbox.`);
      } else {
        row.status = 'REJECTED';
        row.rejected = true;
        counters.outOfStock++;
        addOutbox('inventory', 'inventory-events', o.id, 'StockReservationFailed', t, r.trace);
        log(t, 'inventory', 'inventory-service rejects the reservation', `Only ${s.onHand - s.reserved} left at ${o.store}: the conditional UPDATE changed 0 rows, so the reservation is REJECTED and StockReservationFailed goes to the outbox.`);
      }
    }
    function held(o) {
      const rows = reservations.get(o.id) || [];
      return G.state ? rows.filter((x) => x.status === 'RESERVED') : rows;
    }
    function confirm(o, r, t) {
      const rows = held(o);
      for (const x of rows) {
        x.status = 'CONFIRMED';
        const s = stock.get(stockKey(o));
        s.onHand -= x.qty;
        s.reserved -= x.qty;
      }
      log(t, 'inventory', rows.length ? 'inventory-service confirms: the units leave the shelf' : 'inventory-service has nothing to confirm', rows.length ? `${label(r)}: ${G.state ? '`update reservation set status = \'CONFIRMED\' where order_id = ? and status = \'RESERVED\'`' : 'without a status check, every reservation row of the order'} → ${rows.length} row${rows.length > 1 ? 's' : ''}; \`on_hand\` and \`reserved\` drop by ${rows.reduce((a, x) => a + x.qty, 0)}.` : `${label(r)}: no reservation is still RESERVED, so the conditional update changes nothing. Confirming twice is harmless.`);
    }
    function release(o, r, t) {
      const rows = held(o);
      for (const x of rows) {
        x.status = 'RELEASED';
        stock.get(stockKey(o)).reserved -= x.qty;
      }
      log(t, 'inventory', rows.length ? 'inventory-service releases the stock (the compensation)' : 'inventory-service has nothing to release', rows.length ? `${label(r)}: ${G.state ? 'the RESERVED reservation becomes RELEASED' : 'without a status check, every reservation row of the order is released'} and \`reserved\` drops by ${rows.reduce((a, x) => a + x.qty, 0)}: the units are back on sale.` : `${label(r)}: no reservation is still RESERVED (it was rejected, or released before), so nothing changes.`);
    }
    // --- order-service: the orchestrator (PlaceOrderSaga)
    function move(id, from, to, why, t) {
      const s = sagas.get(id);
      if (G.state && s.state !== from) return false;
      sagaLog.push({ t, id, from: s.state, to, why });
      s.state = to;
      return true;
    }
    function finish(id, status, type, t, trace) {
      orders.get(id).status = status;
      addOutbox('order', 'order-events', id, type, t, trace);
    }
    function complete(id, from, why, t, trace) {
      const before = sagas.get(id).state;
      if (!move(id, from, 'COMPLETED', why, t)) return false;
      finish(id, 'CONFIRMED', 'OrderConfirmed', t, trace);
      log(t, 'order', `The saga moves ${before} → COMPLETED`, `${why}. ${G.state ? `\`update saga set state = 'COMPLETED' where order_id = ? and state = '${from}'\` changed 1 row` : `Without a state check, \`update saga set state = 'COMPLETED' where order_id = ?\` always changes the row`}; the order becomes CONFIRMED and OrderConfirmed goes to the outbox in the same transaction.`);
      return true;
    }
    function compensate(id, from, why, t, trace) {
      const before = sagas.get(id).state;
      if (move(id, from, 'COMPENSATING', why, t)) {
        finish(id, 'CANCELLED', 'OrderCancelled', t, trace);
        move(id, 'COMPENSATING', 'CANCELLED', 'stock release requested; order cancelled', t);
        log(t, 'order', `The saga compensates: ${before} → COMPENSATING → CANCELLED`, `${why}. The order is cancelled and OrderCancelled goes to the outbox in the same transaction, so inventory-service will release the stock even if this process dies now.`);
        return true;
      }
      return false;
    }
    function onInventoryEvent(r, t, done) {
      const id = r.key;
      if (!firstTime('order', r, t, 'order')) return done(t);
      if (r.type === 'StockReservationFailed') {
        if (move(id, 'STARTED', 'CANCELLED', 'out of stock', t)) {
          finish(id, 'CANCELLED', 'OrderCancelled', t, r.trace);
          log(t, 'order', 'The saga moves STARTED → CANCELLED', `${label(r)}: out of stock, so the order is cancelled; nothing was reserved or charged, so there is nothing to compensate.`);
        } else log(t, 'order', 'The saga ignores StockReservationFailed', `The saga is ${sagas.get(id).state}, not STARTED: the conditional update moved nothing.`);
        return done(t);
      }
      const before = sagas.get(id).state;
      if (!move(id, 'STARTED', 'STOCK_RESERVED', 'stock reserved', t)) {
        log(t, 'order', `The saga ignores ${label(r)}`, `\`update saga set state = 'STOCK_RESERVED' where order_id = ? and state = 'STARTED'\` changed 0 rows: the saga is already ${before}. So no second charge.`);
        return done(t);
      }
      log(t, 'order', `The saga moves ${before} → STOCK_RESERVED and charges`, `${label(r)}${G.state ? '' : before !== 'STARTED' ? `: without a state check the saga moves from ${before} again` : ''}. The pivot comes next: order-service calls \`POST /payments\` on payment-service${G.keys ? ' with `Idempotency-Key` = a UUID derived from "charge:" and the order ID' : ' without an idempotency key'}.`);
      charge(id, t, done, r.trace);
    }
    function onPaymentEvent(r, t, done) {
      const id = r.key;
      if (!firstTime('order', r, t, 'order')) return done(t);
      if (complete(id, 'PAYMENT_PENDING', 'PaymentCaptured after a pending payment', t, r.trace)) return done(t);
      const before = sagas.get(id).state;
      if (move(id, 'CANCELLED', 'REFUNDING', 'PaymentCaptured after the saga gave up: refund', t)) {
        log(t, 'order', 'The saga moves CANCELLED → REFUNDING', `${label(r)}: PaySetu captured after the saga gave up, so the money must go back. A late reply is handled from a terminal state.`);
        refund(id, t, done, r.trace);
        return;
      }
      log(t, 'order', `The saga ignores ${label(r)}`, `The saga is ${before}: neither PAYMENT_PENDING nor CANCELLED, so the conditional updates move nothing.`);
      done(t);
    }
    // --- payment-service (PaymentController.once, PaymentService) and PaySetu (PaySetuSandbox)
    function charge(id, t, done, trace) {
      const o = orders.get(id);
      const key = G.keys ? `charge:${id}` : null;
      // POST /payments carries the caller's trace (RestClient and server observations).
      span(id, 'payment-service', trace);
      if (key && keys.has(key)) {
        const k = keys.get(key);
        if (k.status === 'COMPLETED') {
          log(t + T.http, 'payment', 'payment-service replays the stored answer', `The \`Idempotency-Key\` was claimed before: payment-service returns the stored response (${k.response.status}) with \`Idempotent-Replayed: true\` and calls nobody.`);
          return afterCharge(id, k.response, t + T.http, done, trace);
        }
        log(t + T.http, 'payment', 'payment-service answers 409: in progress', 'The key is claimed and the first request is still running, so this one gets `409` with `Retry-After`; it does not charge again.');
        return done(t + T.http);
      }
      if (key) keys.set(key, { status: 'IN_PROGRESS' });
      attempt(1, t + T.http);
      function attempt(n, ta) {
        const a = paysetuCharge(o, key, ta);
        if (a.delay > T.readTimeout) {
          counters.timeouts++;
          log(ta, 'paysetu', `Attempt ${n}: PaySetu gets the charge${key ? '' : ', without a key'}`, a.text);
          at(ta + T.readTimeout, () => {
            const tt = ta + T.readTimeout;
            if (n < T.attempts) {
              const wait = T.waits[n - 1];
              log(tt, 'payment', `Attempt ${n}: no answer within 1 s`, `payment-service's read timeout fires after 1 s: the outcome is unknown, not failed. Resilience4j retries in about ${wait} ms (±50 % jitter in the lab)${key ? ', with the same key' : ', and no key tells PaySetu that it is the same payment'}.`);
              at(tt + wait, () => attempt(n + 1, tt + wait));
            } else {
              log(tt, 'payment', `Attempt ${n}: no answer within 1 s, retries used up`, `All ${T.attempts} attempts timed out, so payment-service records the payment as PENDING: unknown, never "failed", because PaySetu may have taken the money.`);
              settle(null, tt, 'PENDING');
            }
          });
        } else {
          log(ta, 'paysetu', `Attempt ${n}: PaySetu answers ${a.status}`, a.text);
          at(ta + a.delay, () => settle(a, ta + a.delay, a.status));
        }
      }
      function settle(a, tf, status) {
        const prev = payments.get(id);
        // The payment row stores the traceparent of the request that inserted it.
        payments.set(id, { status, chargeId: a ? a.chargeId : prev ? prev.chargeId : null, key, trace: prev ? prev.trace : trace });
        const response = { status, chargeId: a ? a.chargeId : null };
        if (key) keys.set(key, { status: 'COMPLETED', response });
        afterCharge(id, response, tf, done, trace);
      }
    }
    function paysetuCharge(o, key, ta) {
      const slow = F.slow(o);
      const delay = slow ? T.slow : T.http;
      if (key && paysetu.byKey.has(key)) {
        const known = paysetu.byKey.get(key);
        return { ...known, delay: T.http, text: `PaySetu knows the key and returns its stored answer, ${known.status}, at once: no second debit.` };
      }
      const kind = plan.answer(o);
      const chargeId = `PSU-${++paysetu.n}`;
      let a;
      if (kind === 'declined') {
        counters.declines++;
        a = { status: 'DECLINED', chargeId: null, text: 'PaySetu declines the payment (402): a correct business answer, never retried.' };
      } else if (kind === 'late' || kind === 'very-late') {
        counters.pending++;
        const after = kind === 'late' ? T.late : T.veryLate;
        at(ta + after, () => lateCapture(o, key, chargeId, ta + after, kind === 'late' ? 1 : 2));
        a = { status: 'PENDING', chargeId, text: `PaySetu accepts a UPI collect request (202 PENDING, ${chargeId}); it will capture ${after / 1000} s later and call the webhook${kind === 'late' ? '' : ' twice'}.` };
      } else {
        debit(o.id, chargeId);
        a = { status: 'CAPTURED', chargeId, text: `PaySetu debits ${money(o)} from ${o.customer}'s account (${chargeId}) and answers CAPTURED.` };
      }
      if (key) paysetu.byKey.set(key, { status: a.status, chargeId: a.chargeId });
      if (slow) a.text = `${a.text.replace(/ and answers CAPTURED\.$/, '.')} Its answer takes 1.5 s.`;
      return { ...a, delay };
    }
    function debit(id, chargeId) {
      if (!paysetu.debits.has(id)) paysetu.debits.set(id, []);
      paysetu.debits.get(id).push(chargeId);
    }
    function lateCapture(o, key, chargeId, t, times) {
      debit(o.id, chargeId);
      if (key) paysetu.byKey.set(key, { status: 'CAPTURED', chargeId });
      log(t, 'paysetu', `PaySetu captures ${chargeId} late`, `${o.customer}'s bank approves the collect request: PaySetu debits ${money(o)} and sends its signed webhook${times > 1 ? ', twice, as providers sometimes do' : ''}.`);
      for (let i = 0; i < times; i++) at(t + T.http + i * 100, () => webhook(o, chargeId, t + T.http + i * 100, i));
    }
    function webhook(o, chargeId, t, i) {
      const p = payments.get(o.id);
      if (!p) {
        log(t, 'payment', 'payment-service gets a webhook it cannot match yet', 'No payment row exists yet (the charge is still retrying), so `update payment ... where status = \'PENDING\'` changes nothing. PaySetu considers it delivered.');
        return;
      }
      if (G.state && p.status !== 'PENDING') {
        log(t, 'payment', `payment-service ignores webhook ${i + 1}`, `\`update payment set status = 'CAPTURED' where order_id = ? and status = 'PENDING'\` changed 0 rows: the payment is already ${p.status}. No second PaymentCaptured.`);
        return;
      }
      p.status = 'CAPTURED';
      p.chargeId = chargeId;
      // PaymentService.captured continues the trace stored with the payment, then writes the event.
      span(o.id, 'payment-service', p.trace);
      addOutbox('payment', 'payment-events', o.id, 'PaymentCaptured', t, p.trace);
      log(t, 'payment', `payment-service records the capture (webhook ${i + 1})`, `${G.state ? 'The payment moves PENDING → CAPTURED' : 'Without a state check the payment is set to CAPTURED again'} and PaymentCaptured goes to payment-service's outbox in the same transaction, with a new event ID.`);
    }
    function paymentStatus(id, t, trace) {
      span(id, 'payment-service', trace);
      const p = payments.get(id);
      if (!p || p.status !== 'PENDING') return p ? p.status : 'NONE';
      if (!p.key) return 'PENDING';
      const known = paysetu.byKey.get(p.key);
      if (known && known.status === 'CAPTURED') {
        p.status = 'CAPTURED';
        p.chargeId = known.chargeId;
        span(id, 'payment-service', p.trace);
        addOutbox('payment', 'payment-events', id, 'PaymentCaptured', t, p.trace);
      }
      return p.status;
    }
    function afterCharge(id, a, t, done, trace) {
      if (a.status === 'CAPTURED') complete(id, 'STOCK_RESERVED', 'PaySetu captured the payment', t, trace);
      else if (a.status === 'DECLINED') compensate(id, 'STOCK_RESERVED', 'payment declined', t, trace);
      else {
        const before = sagas.get(id).state;
        if (move(id, 'STOCK_RESERVED', 'PAYMENT_PENDING', `no final answer from PaySetu, deadline ${T.deadline / 1000} s`, t)) {
          sagas.get(id).deadline = t + T.deadline;
          log(t, 'order', `The saga moves ${before} → PAYMENT_PENDING`, `No final answer yet. The saga stores a deadline ${T.deadline / 1000} s ahead (the lab's test setting; production uses 10 minutes) and waits for PaySetu's webhook or the sweeper.`);
          ensureSweep(t);
        } else log(t, 'order', 'The saga keeps its state', `The saga is ${before}; the conditional update to PAYMENT_PENDING moved nothing.`);
      }
      done(t);
    }
    function refund(id, t, done, trace) {
      const key = G.keys ? `refund:${id}` : null;
      const o = orders.get(id);
      span(id, 'payment-service', trace);
      const finishRefund = (tf) => {
        if (move(id, 'REFUNDING', 'REFUNDED', 'refunded through PaySetu', tf)) log(tf, 'order', 'The saga moves REFUNDING → REFUNDED', 'Stock released and money returned: the saga ends in a final state that makes sense.');
        done(tf);
      };
      if (key && keys.has(key) && keys.get(key).status === 'COMPLETED') {
        log(t + T.http, 'payment', 'payment-service replays the stored refund', 'The refund\'s `Idempotency-Key` was used before: the stored answer comes back and PaySetu is not called.');
        return finishRefund(t + T.http);
      }
      if (key) keys.set(key, { status: 'IN_PROGRESS' });
      const p = payments.get(id);
      if (!p || (G.state && p.status !== 'CAPTURED')) {
        if (key) keys.set(key, { status: 'COMPLETED', response: { status: p ? p.status : 'NONE' } });
        log(t + T.http, 'payment', 'payment-service has nothing to refund', `The payment is ${p ? p.status : 'missing'}, not CAPTURED, so no money moves.`);
        return finishRefund(t + T.http);
      }
      let text;
      if (key && paysetu.byKey.has(key)) text = 'PaySetu knows the refund key and returns its stored answer: no second refund.';
      else {
        if (!paysetu.refunds.has(id)) paysetu.refunds.set(id, []);
        const rid = `PSU-R-${++paysetu.n}`;
        paysetu.refunds.get(id).push(rid);
        if (key) paysetu.byKey.set(key, { status: 'REFUNDED', chargeId: rid });
        text = `PaySetu refunds ${money(o)} to ${o.customer} (${rid}).`;
      }
      p.status = 'REFUNDED';
      if (key) keys.set(key, { status: 'COMPLETED', response: { status: 'REFUNDED' } });
      log(t + 2 * T.http, 'paysetu', 'The refund (the compensation for the capture)', `${text} payment-service marks the payment REFUNDED.`);
      finishRefund(t + 2 * T.http);
    }
    let sweepAt = -1;
    function ensureSweep(t) {
      if (sweepAt > t) return;
      sweepAt = Math.floor(t / T.sweep) * T.sweep + T.sweep;
      const ts = sweepAt;
      at(ts, () => sweep(ts));
    }
    function sweep(t) {
      let waiting = false;
      for (const [id, s] of sagas) {
        if (s.state !== 'PAYMENT_PENDING') continue;
        if (s.deadline > t) {
          waiting = true;
          continue;
        }
        // The sweeper continues the trace stored with the saga row.
        span(id, 'order-service', s.trace);
        const st = paymentStatus(id, t, s.trace);
        if (st === 'CAPTURED') complete(id, 'PAYMENT_PENDING', 'Sweeper: past the deadline, PaySetu says CAPTURED', t, s.trace);
        else compensate(id, 'PAYMENT_PENDING', `Sweeper: the deadline has passed and ${payments.get(id).key ? 'PaySetu\'s status API says PENDING' : 'without a key payment-service cannot ask PaySetu, so the status is still PENDING'}`, t, s.trace);
      }
      if (waiting) ensureSweep(t);
    }
    // --- the orders arrive (POST /orders → PlaceOrderSaga.start)
    for (const o of plan.orders) {
      at(o.at, () => {
        // The chaos test sends each order with a traceparent of its own, as a gateway would.
        const trace = `T-${o.id}`;
        orders.set(o.id, { ...o, status: 'PENDING', trace });
        sagas.set(o.id, { state: 'STARTED', deadline: null, trace });
        span(o.id, 'order-service', trace);
        addOutbox('order', 'order-events', o.id, 'OrderPlaced', o.at, trace);
        log(o.at, 'order', 'order-service commits the order (T1)', `\`POST /orders\` for ${o.customer}'s ${o.id}: ${o.qty} × ${o.sku} at ${o.store}, ${money(o)}. One local transaction inserts the order (PENDING), its saga row (STARTED) and OrderPlaced in the outbox, then answers 202. Nothing is sent to Kafka yet: a crash right after this commit loses nothing.`);
      });
    }
    let guard = 0;
    while (heap.length) {
      const e = pop();
      e.fn();
      if (++guard > 400000) throw new Error('the simulation did not settle');
    }
    counters.events = guard;
    return { steps, result: verdict() };

    function verdict() {
      const ids = plan.orders.map((o) => o.id);
      const per = ids.map((id) => {
        const s = sagas.get(id).state;
        const d = (paysetu.debits.get(id) || []).length;
        const rf = (paysetu.refunds.get(id) || []).length;
        const rows = reservations.get(id) || [];
        const want = s === 'COMPLETED' ? ['CONFIRMED'] : ['RELEASED', 'REJECTED'];
        // ChaosTest: one connected trace from the traceparent it sent, covering order-, inventory- and
        // payment-service (only the first two when the stock was rejected, because nothing was charged).
        // The model remembers the rejection itself: without state checks a release can relabel the row.
        const sp = spans.get(id) || { traces: new Set(), services: new Set(), n: 0 };
        const rejected = rows.length > 0 && rows.every((x) => x.rejected);
        const needs = rejected ? ['order-service', 'inventory-service'] : ['order-service', 'inventory-service', 'payment-service'];
        const traceOk = sp.traces.size === 1 && sp.traces.has(orders.get(id).trace) && needs.every((x) => sp.services.has(x));
        return { id, saga: s, order: orders.get(id).status, debits: d, refunds: rf, reservations: rows.map((x) => x.status), final: FINAL.includes(s), statusOk: (s === 'COMPLETED' ? 'CONFIRMED' : 'CANCELLED') === orders.get(id).status, moneyOk: d - rf === (s === 'COMPLETED' ? 1 : 0), reservationOk: rows.length === 1 && want.includes(rows[0].status), traces: sp.traces.size, spans: sp.n, services: [...sp.services], traceOk };
      });
      const sold = new Map();
      for (const id of ids) for (const x of reservations.get(id) || []) if (x.status === 'CONFIRMED') sold.set(`${x.store}/${x.sku}`, (sold.get(`${x.store}/${x.sku}`) || 0) + x.qty);
      const stockRows = [...stock].map(([k, v]) => ({ row: k, before: stockBefore.get(k), after: { ...v }, sold: sold.get(k) || 0, ok: stockBefore.get(k).onHand - v.onHand === (sold.get(k) || 0) && v.reserved === stockBefore.get(k).reserved }));
      const pendingRows = Object.values(outbox).reduce((a, rows) => a + rows.filter((x) => !x.published).length, 0);
      const count = (f) => per.filter(f).length;
      return {
        per,
        stockRows,
        sagaLog,
        counters,
        outcomes: { COMPLETED: count((p) => p.saga === 'COMPLETED'), CANCELLED: count((p) => p.saga === 'CANCELLED'), REFUNDED: count((p) => p.saga === 'REFUNDED'), other: count((p) => !p.final) },
        compensations: sagaLog.filter((x) => x.to === 'COMPENSATING').length,
        checks: [
          { id: 'charged-twice', label: 'No order charged twice', bad: count((p) => p.debits > 1), lab: 'orders PaySetu debited more than once' },
          { id: 'refunded-twice', label: 'No order refunded twice', bad: count((p) => p.refunds > 1), lab: 'orders refunded more than once' },
          { id: 'money', label: 'Money matches the outcome (debits − refunds = 1 if completed, else 0)', bad: count((p) => !p.moneyOk), lab: 'orders whose money does not match their outcome' },
          { id: 'final', label: 'Every order ends in a final state', bad: count((p) => !p.final), lab: 'orders not in a final state' },
          { id: 'status', label: 'The order\'s status agrees with its saga', bad: count((p) => !p.statusOk), lab: 'orders whose status disagrees with their saga' },
          { id: 'reservation', label: 'One reservation per order, matching the outcome', bad: count((p) => !p.reservationOk), lab: 'orders whose reservation does not match their outcome' },
          { id: 'stock', label: 'Stock is consistent: units sold = confirmed reservations, reserved back where it started', bad: stockRows.filter((x) => !x.ok).length, lab: 'store/SKU rows where stock and reservations disagree' },
          { id: 'outbox', label: 'Every outbox drained', bad: pendingRows, lab: 'unpublished outbox rows' },
          { id: 'trace', label: 'One connected trace per order', bad: count((p) => !p.traceOk), lab: 'orders that are not one connected trace' },
        ],
      };
    }
  }

  // The lab's ChaosTest mix: 1,000 orders whose number decides the payer, the store and the quantity.
  function labMix(n = 1000) {
    const stores = [['PNQ', 'PNQ-BANER'], ['BLR', 'BLR-HSR'], ['HYD', 'HYD-GACHI'], ['PNQ', 'PNQ-KOTHRUD']];
    const skus = ['RR-SKU-0042', 'RR-SKU-0107', 'RR-SKU-0230', 'RR-SKU-0311'];
    const price = { 'RR-SKU-0042': 30, 'RR-SKU-0107': 95, 'RR-SKU-0230': 55, 'RR-SKU-0311': 45, 'RR-SKU-0725': 249 };
    const orders = [];
    for (let i = 1; i <= n; i++) {
      let store = stores[i % 4];
      let sku = skus[i % 4 === 0 ? Math.floor(i / 4) % 4 : i % 4];
      let qty = 1 + (i % 3);
      if (i % 30 === 5) {
        store = stores[2];
        sku = 'RR-SKU-0725';
        qty = 1;
      }
      const vpa = i % 20 === 3 ? 'slow.payer@upi' : i % 25 === 7 ? 'late.payer@upi' : i % 50 === 11 ? 'very.late.payer@upi' : i % 40 === 17 ? 'blocked.payer@upi' : 'ananya@upi';
      orders.push({ id: `RR-${store[0]}-2027-${String(272000 + i).padStart(6, '0')}`, customer: 'Ananya', vpa, store: store[1], sku, qty, total: (price[sku] * qty).toFixed(2), at: i * 10 });
    }
    const stock = {};
    for (const s of stores) for (const k of [...skus, 'RR-SKU-0725']) stock[`${s[1]}/${k}`] = s[1] === 'HYD-GACHI' && k === 'RR-SKU-0725' ? 20 : 5000;
    const answer = (o) => ({ 'blocked.payer@upi': 'declined', 'late.payer@upi': 'late', 'very.late.payer@upi': 'very-late' })[o.vpa] || 'captured';
    return { orders, stock, answer, faults: { relayCrash: (svc, batch) => batch % 7 === 0, duplicate: (topic, r, k) => k % 10 === 0, slow: (o) => o.vpa === 'slow.payer@upi' } };
  }

  const ORDER = { id: 'RR-PNQ-2027-000123', customer: 'Ananya', store: 'PNQ-BANER', sku: 'RR-SKU-0042', qty: 2, total: '60.00', at: 0 };
  const ANSWERS = [
    ['captured', 'Captures at once (ananya@upi)'],
    ['declined', 'Declines (blocked.payer@upi)'],
    ['late', 'Pending, captured 1 s later (late.payer@upi)'],
    ['very-late', 'Pending, captured after the 3 s deadline (very.late.payer@upi)'],
  ];
  const DUPS = [
    ['none', 'No duplicate'],
    ['reserved', 'StockReserved arrives twice (before the payment)'],
    ['final', 'The final event arrives twice (OrderConfirmed or OrderCancelled)'],
  ];
  const GUARDS = [
    ['inbox', 'Inbox in every consumer', 'Each consumer records the event ID in an `inbox` table in the same transaction and skips IDs it has seen.'],
    ['state', 'State checks', 'Conditional updates: saga moves `where state = ?`, reservations `on conflict do nothing` and only from `RESERVED`, payments captured only from `PENDING`, refunds only of `CAPTURED`.'],
    ['keys', 'Idempotency keys', 'One `Idempotency-Key` per charge and per refund, claimed by payment-service before any work and passed on to PaySetu, which answers a repeat with the stored result.'],
    ['trace', 'Trace context through the outbox', 'The relay continues the `traceparent` stored with each outbox row, so every record, consumer and HTTP call joins the order\'s trace (the lab\'s step 5; lesson 11.7).'],
  ];
  const DEFAULTS = { answer: 'captured', crash: false, dup: 'none', timeout: true, guards: { inbox: true, state: true, keys: false, trace: true } };
  const vpaFor = { captured: 'ananya@upi', declined: 'blocked.payer@upi', late: 'late.payer@upi', 'very-late': 'very.late.payer@upi' };

  function singlePlan(s) {
    return {
      orders: [{ ...ORDER, vpa: vpaFor[s.answer] }],
      stock: { 'PNQ-BANER/RR-SKU-0042': 10 },
      guards: s.guards,
      record: true,
      answer: () => s.answer,
      faults: {
        relayCrash: (svc, n) => s.crash && svc === 'order' && n === 1,
        duplicate: (topic, r) => !r.copy && !r.resent && ((s.dup === 'reserved' && r.type === 'StockReserved') || (s.dup === 'final' && (r.type === 'OrderConfirmed' || r.type === 'OrderCancelled'))),
        slow: () => s.timeout,
      },
    };
  }

  const ACTOR_BOX = { order: 'order', 'order-relay': 'order', inventory: 'inventory', 'inventory-relay': 'inventory', payment: 'payment', 'payment-relay': 'payment', paysetu: 'paysetu' };
  const BOXES = [
    ['order', 'order-service', 'orders, saga, outbox'],
    ['kafka', 'Kafka', 'order-, inventory-, payment-events'],
    ['inventory', 'inventory-service', 'stock, reservations, outbox'],
    ['payment', 'payment-service', 'payments, keys, outbox'],
    ['paysetu', 'PaySetu', 'UPI provider (sandbox)'],
  ];

  Widgets.register(ID, {
    title: 'Outbox and saga simulator',
    source: 'Simulated with a documented model of labs/m11-saga, cross-checked against its chaos test (research/models/outbox-saga.md)',
    model: { simulate, labMix, singlePlan, T },
    mount(el, ctx) {
      const { h } = ctx;
      const uid = U.uid('saga');
      const saved = ctx.load() || {};
      const s = { ...DEFAULTS, ...saved, guards: { ...DEFAULTS.guards, ...(saved.guards || {}) } };
      let stepper = null;

      const answerSel = h('select', { id: `${uid}-ans` }, ANSWERS.map(([v, t]) => h('option', { value: v, text: t, selected: v === s.answer })));
      const crashBox = h('input', { type: 'checkbox', id: `${uid}-crash`, checked: s.crash });
      const dupSel = h('select', { id: `${uid}-dup` }, DUPS.map(([v, t]) => h('option', { value: v, text: t, selected: v === s.dup })));
      const timeoutBox = h('input', { type: 'checkbox', id: `${uid}-timeout`, checked: s.timeout });
      const guardBoxes = GUARDS.map(([k]) => h('input', { type: 'checkbox', id: `${uid}-g-${k}`, 'data-g': k, checked: !!s.guards[k] }));
      const allOn = h('button', { type: 'button', class: 'btn btn-sm', text: 'All guards on' });
      const allOff = h('button', { type: 'button', class: 'btn btn-sm', text: 'All guards off' });
      const q = (name, legend, options) => h('fieldset', { class: 'w-saga-fs', 'data-q': name }, h('legend', { text: legend }), h('div', { class: 'w-saga-choices' }, options.map(([v, t]) => h('label', { class: 'w-saga-choice' }, h('input', { type: 'radio', name: `${uid}-${name}`, value: v, on: { change: clearReveal } }), h('span', { text: t })))));
      const predict = h('div', { class: 'w-saga-predict-rows' }, q('debits', 'How many times does PaySetu debit Ananya\'s account?', [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3 or more']]), q('saga', 'Where does the saga end?', [['COMPLETED', 'COMPLETED'], ['CANCELLED', 'CANCELLED'], ['REFUNDED', 'REFUNDED'], ['other', 'Not in a final state']]), q('stock', 'Do stock and reservations add up at the end?', [['yes', 'Yes'], ['no', 'No']]));
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Run the order');
      const feedback = h('div', { class: 'w-saga-feedback', 'aria-live': 'polite' });
      const flow = h('ol', { class: 'w-saga-flow', 'aria-label': 'Where the current step happens' });
      const cards = h('div', { class: 'w-saga-cards' });
      const checks = h('div', { class: 'w-saga-checks', hidden: true });
      const reveal = h('section', { class: 'w-saga-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Step through the run' }));
      const mixOut = h('div', { class: 'w-saga-mix-out', 'aria-live': 'polite' });
      const mixBtn = h('button', { type: 'button', class: 'btn' }, ctx.icon('flask'), 'Run the 1,000 orders of the lab\'s chaos test');

      function read() {
        s.answer = answerSel.value;
        s.crash = crashBox.checked;
        s.dup = dupSel.value;
        s.timeout = timeoutBox.checked;
        for (const b of guardBoxes) s.guards[b.dataset.g] = b.checked;
        ctx.save({ answer: s.answer, crash: s.crash, dup: s.dup, timeout: s.timeout, guards: { ...s.guards } });
      }
      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-saga-feedback';
        reveal.hidden = true;
        mixOut.replaceChildren();
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }
      for (const c of [answerSel, crashBox, dupSel, timeoutBox, ...guardBoxes]) c.addEventListener('change', () => { read(); clearReveal(); });
      allOn.addEventListener('click', () => { guardBoxes.forEach((b) => (b.checked = true)); read(); clearReveal(); ctx.announce('All four guards are on.'); });
      allOff.addEventListener('click', () => { guardBoxes.forEach((b) => (b.checked = false)); read(); clearReveal(); ctx.announce('All four guards are off.'); });

      const answerOf = (name) => predict.querySelector(`input[name="${uid}-${name}"]:checked`)?.value ?? null;

      function drawFlow(actor) {
        const on = ACTOR_BOX[actor];
        const kafkaOn = /-relay$/.test(actor);
        flow.replaceChildren(...BOXES.map(([k, name, sub]) => {
          const active = k === on || (k === 'kafka' && kafkaOn);
          return h('li', { class: ['w-saga-box', `is-${k}`, active ? 'on' : ''], 'aria-current': active ? 'step' : null }, h('strong', { text: name }), h('span', { class: 'small', text: sub }), active ? h('span', { class: 'w-saga-now', text: 'now' }) : null);
        }));
      }
      const yesNo = (b) => (b ? 'published' : 'pending');
      const outboxRows = (rows) => (rows.length ? rows.map((r) => `${r.type} (${yesNo(r.published)})`).join(', ') : 'empty');
      const ids = (n) => `${n} event ID${n === 1 ? '' : 's'}`;
      function cardRows(snap) {
        const st = snap.stock['PNQ-BANER/RR-SKU-0042'];
        return [
          ['order', 'order-service', [['saga', snap.saga], ['order', snap.order], ['outbox', outboxRows(snap.outbox.order)], ['inbox', ids(snap.inbox.order)]]],
          ['kafka', 'Kafka', Object.entries(snap.kafka).map(([topic, rs]) => [topic, rs.length ? rs.map((r) => `${r.offset} ${r.type}${r.copy ? ' (copy)' : r.resent ? ' (resent)' : ''}`).join(', ') : 'no records'])],
          ['inventory', 'inventory-service', [['stock at PNQ-BANER', `on_hand ${st.onHand}, reserved ${st.reserved}`], ['reservations', snap.reservations.length ? snap.reservations.join(', ') : 'none'], ['outbox', outboxRows(snap.outbox.inventory)], ['inbox', ids(snap.inbox.inventory)]]],
          ['payment', 'payment-service', [['payment', snap.payment ? `${snap.payment.status}${snap.payment.key ? '' : ', no key'}` : 'none'], ['idempotency keys', snap.keys.length ? snap.keys.map((k) => `${k.key}: ${k.status}`).join(', ') : 'none'], ['outbox', outboxRows(snap.outbox.payment)]]],
          ['paysetu', 'PaySetu', [['debits', snap.debits.length ? `${snap.debits.length}: ${snap.debits.join(', ')}` : '0'], ['refunds', snap.refunds.length ? `${snap.refunds.length}: ${snap.refunds.join(', ')}` : '0']]],
          ['trace', 'Tracing', [['traces', snap.traces === 1 ? '1, the order\'s own' : `${snap.traces} separate traces`], ['spans', String(snap.spans)], ['services', snap.services.map((x) => x.replace(/-service$/, '')).join(', ') || 'none']]],
        ];
      }
      function drawCards(snap, prevSnap) {
        const prev = prevSnap ? Object.fromEntries(cardRows(prevSnap).map(([k, , rows]) => [k, JSON.stringify(rows)])) : null;
        cards.replaceChildren(
          ...cardRows(snap).map(([k, title, rows]) => {
            const changed = prev && prev[k] !== JSON.stringify(rows);
            return h('div', { class: ['w-saga-card', `is-${k}`, changed ? 'changed' : ''] }, h('h5', null, title, changed ? h('span', { class: 'w-saga-changed', text: 'changed' }) : null), h('dl', null, rows.map(([dt, dd]) => [h('dt', { text: dt }), h('dd', { text: dd })])));
          }),
        );
      }
      function drawChecks(result) {
        const p = result.per[0];
        const detail = {
          'charged-twice': `${p.debits} debit${p.debits === 1 ? '' : 's'}`,
          'refunded-twice': `${p.refunds} refund${p.refunds === 1 ? '' : 's'}`,
          money: `${p.debits} − ${p.refunds} = ${p.debits - p.refunds}; the saga is ${p.saga}`,
          final: p.saga,
          status: `order ${p.order}, saga ${p.saga}`,
          reservation: p.reservations.length ? p.reservations.join(', ') : 'none',
          stock: result.stockRows.map((r) => `on_hand ${r.before.onHand} → ${r.after.onHand}, sold ${r.sold}; reserved ${r.before.reserved} → ${r.after.reserved}`).join('; '),
          outbox: result.checks.find((c) => c.id === 'outbox').bad ? `${result.checks.find((c) => c.id === 'outbox').bad} unpublished` : 'all published',
          trace: `${p.traces === 1 ? '1 trace' : `${p.traces} traces`}, ${p.spans} spans, in ${p.services.join(', ')}`,
        };
        const bad = result.checks.filter((c) => c.bad).length;
        checks.replaceChildren(
          h('h5', { text: `The lab's invariants: ${bad ? `${bad} of ${result.checks.length} broken` : `all ${result.checks.length} hold`}` }),
          h('ul', { class: 'w-saga-checklist' }, result.checks.map((c) => h('li', { class: c.bad ? 'bad' : 'ok' }, ctx.icon(c.bad ? 'close' : 'check'), h('span', null, h('strong', { text: `${c.bad ? 'FAIL' : 'PASS'} ` }), c.label, h('span', { class: 'small muted', text: ` (${detail[c.id]})` }))))),
        );
      }
      function run() {
        const d = answerOf('debits');
        const sg = answerOf('saga');
        const sk = answerOf('stock');
        if (d === null || sg === null || sk === null) {
          feedback.className = 'w-saga-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Answer all three questions first: commit to a prediction before you see the run.' }));
          ctx.announce('Answer all three questions first.');
          return;
        }
        read();
        const { steps, result } = simulate(singlePlan(s));
        const p = result.per[0];
        const realD = String(Math.min(3, p.debits));
        const realS = p.final ? p.saga : 'other';
        const stockOk = !result.checks.find((c) => c.id === 'stock').bad && !result.checks.find((c) => c.id === 'reservation').bad;
        const items = [
          { ok: d === realD, html: ctx.inline(`Debits: ${d === realD ? 'right' : 'not quite'}. PaySetu debited Ananya **${p.debits}** time${p.debits === 1 ? '' : 's'}${p.refunds ? ` and refunded ${p.refunds}` : ''}.`) },
          { ok: sg === realS, html: ctx.inline(`Saga: ${sg === realS ? 'right' : 'not quite'}. It ended **${p.saga}**${p.final ? '' : ', which is not a final state'}.`) },
          { ok: (sk === 'yes') === stockOk, html: ctx.inline(`Stock: ${(sk === 'yes') === stockOk ? 'right' : 'not quite'}. ${stockOk ? 'Stock and the reservation agree with the outcome.' : `They do not: reservations ${p.reservations.join(', ') || 'none'}, ${result.stockRows.map((r) => `on_hand ${r.after.onHand}, reserved ${r.after.reserved}`).join('')}.`}`) },
        ];
        const right = items.filter((x) => x.ok).length;
        const broken = result.checks.filter((c) => c.bad);
        feedback.className = `w-saga-feedback ${right === 3 ? 'ok' : 'bad'}`;
        feedback.replaceChildren(...items.map((x) => h('p', { class: ['w-saga-verdict', x.ok ? 'ok' : 'bad'] }, ctx.icon(x.ok ? 'check' : 'close'), h('span', { html: x.html }))), h('p', { html: ctx.inline(broken.length ? `${broken.length} of the lab's invariants break: ${broken.map((c) => c.label.toLowerCase()).join('; ')}. Step through the run to see where.` : 'Every invariant of the lab\'s chaos test holds. Step through the run to see which guard absorbed each fault.') }));
        ctx.announce(`${right} of 3 predictions right.`);
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        const show = (i) => {
          if (i < 0) {
            drawFlow('');
            cards.replaceChildren(h('p', { class: 'small muted', text: 'The services\' tables appear as you step.' }));
            checks.hidden = true;
            return;
          }
          drawFlow(steps[i].actor);
          drawCards(steps[i].snap, i > 0 ? steps[i - 1].snap : null);
          checks.hidden = i < steps.length - 1;
        };
        stepper = ctx.stepper({
          label: 'Replay of the simulated order',
          intervalMs: 1700,
          onReset: () => show(-1),
          steps: steps.map((st, i) => ({ title: `t = ${(st.t / 1000).toFixed(2)} s · ${st.title}`, explain: st.text + (i === steps.length - 1 ? ' End of the run: see the invariants below.' : ''), run: () => show(i) })),
        });
        drawChecks(result);
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', text: `${steps.length} steps, simulated times. Play, Step or the right arrow key moves on; R resets. A "changed" label marks the tables the step touched.` }), stepper, flow, cards, checks);
        show(-1);
        reveal.hidden = false;
      }
      runBtn.addEventListener('click', run);

      mixBtn.addEventListener('click', () => {
        read();
        const mix = labMix(1000);
        const t0 = performance.now();
        const { result } = simulate({ ...mix, guards: { ...s.guards }, record: false });
        const ms = Math.round(performance.now() - t0);
        const c = result.counters;
        const on = GUARDS.every(([k]) => s.guards[k]);
        const lab = { COMPLETED: 946, CANCELLED: 34, REFUNDED: 20 };
        mixOut.replaceChildren(
          h('p', { class: 'small', text: `Guards: ${GUARDS.map(([k, name]) => `${name} ${s.guards[k] ? 'on' : 'off'}`).join(', ')}. Simulated in ${ms} ms in this browser.` }),
          h('div', { class: 'w-saga-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Saga outcomes, model and lab' }, h('table', { class: 'w-saga-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Saga outcome' }), h('th', { scope: 'col', text: 'Model' }), h('th', { scope: 'col', text: 'Lab solution, recorded' }))), h('tbody', null, ['COMPLETED', 'CANCELLED', 'REFUNDED'].map((k) => h('tr', null, h('th', { scope: 'row', text: k }), h('td', { class: 'num', text: String(result.outcomes[k]) }), h('td', { class: 'num', text: String(lab[k]) }))), h('tr', null, h('th', { scope: 'row', text: 'not final' }), h('td', { class: 'num', text: String(result.outcomes.other) }), h('td', { class: 'num', text: '0' }))))),
          h('p', { class: 'small', text: `Faults injected: ${c.relayCrashes} relay crashes (${c.rowsResent} rows sent twice), ${c.duplicates} duplicate copies, ${c.timeouts} PaySetu timeouts, ${c.pending} pending payments, ${c.declines} declines, ${c.outOfStock} out of stock; ${result.compensations} sagas compensated. The lab's solution run, every guard on, recorded 72 relay crashes (419 rows sent twice), 385 duplicate deliveries, 50 timeouts, 60 late payments, 20 declines, 14 out of stock and 40 compensations.${on ? ' Only the crash count is far off: the model\'s relays send in more, smaller batches than the real ones, so "every 7th batch" comes round more often.' : ''}` }),
          h('ul', { class: 'w-saga-checklist' }, result.checks.map((x) => h('li', { class: x.bad ? 'bad' : 'ok' }, ctx.icon(x.bad ? 'close' : 'check'), h('span', null, h('strong', { text: `${x.bad ? 'FAIL' : 'PASS'} ` }), `${x.bad} ${x.lab}`)))),
          h('p', { class: 'small muted', text: on ? 'With all four guards on, the model ends as the lab\'s verify.sh solution run did: the same outcomes, every invariant held, and 1,000 of 1,000 orders one connected trace.' : 'Switch all four guards on to compare with the lab\'s solution. With only the key guard off, the model debits the 50 slow payers more than once, as the lab\'s untouched starter did; with only the trace guard off, no order is one connected trace, as in the starter\'s run before step 5.' }),
        );
        ctx.announce('The 1,000-order chaos mix has run.');
      });

      el.append(
        h('p', { class: 'w-saga-intro', html: ctx.inline('Ananya places `RR-PNQ-2027-000123`: 2 × `RR-SKU-0042` at Baner, ₹60.00, through the place-order saga of the lab: order-service writes the order and `OrderPlaced` to its outbox, a relay publishes to Kafka, inventory-service reserves, payment-service charges PaySetu, and compensations undo what a failure leaves behind. Inject faults, choose which of the lab\'s guards exist, predict, then step through.') }),
        h('section', { class: 'w-saga-setup', 'aria-labelledby': `${uid}-s1` }, h('h4', { id: `${uid}-s1`, text: '1. Choose the faults and the guards' }),
          h('div', { class: 'w-saga-grid' },
            h('fieldset', { class: 'w-saga-group' }, h('legend', { text: 'PaySetu and the faults' }),
              h('div', { class: 'field' }, h('label', { for: `${uid}-ans`, text: 'PaySetu\'s answer' }), answerSel),
              h('label', { class: 'check w-saga-toggle', for: `${uid}-crash` }, crashBox, h('span', null, h('strong', { text: 'Crash after commit. ' }), 'order-service\'s outbox relay dies after Kafka acknowledged OrderPlaced and before its own commit, so the restarted relay sends it again.')),
              h('div', { class: 'field' }, h('label', { for: `${uid}-dup`, text: 'Duplicate delivery (an exact copy: same key, value and event ID)' }), dupSel),
              h('label', { class: 'check w-saga-toggle', for: `${uid}-timeout` }, timeoutBox, h('span', null, h('strong', { text: 'Payment timeout. ' }), 'PaySetu does the work at once but answers after 1.5 s, past payment-service\'s 1 s read timeout, so Resilience4j retries.'))),
            h('fieldset', { class: 'w-saga-group' }, h('legend', { text: 'Guards from the lab\'s solution' }), h('div', { class: 'btn-row w-saga-all' }, allOn, allOff), GUARDS.map(([k, name, desc], i) => h('label', { class: 'check w-saga-toggle', for: guardBoxes[i].id }, guardBoxes[i], h('span', null, h('strong', { text: `${name}. ` }), h('span', { html: ctx.inline(desc) }))))))),
        h('section', { class: 'w-saga-predict', 'aria-labelledby': `${uid}-s2` }, h('h4', { id: `${uid}-s2`, text: '2. Predict' }), predict, h('div', { class: 'btn-row' }, runBtn), feedback),
        reveal,
        h('details', { class: 'acc w-saga-mix' }, h('summary', { text: 'Cross-check: the lab\'s 1,000-order chaos test through this model' }), h('div', { class: 'acc-body' }, h('p', { class: 'small', html: ctx.inline('`ChaosTest` decides each order\'s payer, store and quantity by its number, crashes every relay on every 7th batch after the Kafka ack and duplicates every 10th record of each topic. This runs the same mix through the model with the guards chosen above and applies the test\'s invariants.') }), h('div', { class: 'btn-row' }, mixBtn), mixOut)),
        h('p', { class: 'small muted w-saga-meta', text: 'Model of labs/m11-saga (solution) with the lab\'s test timings: relay poll 50 ms, read timeout 1 s, retries after 200 and 400 ms, payment deadline 3 s, sweeper every 500 ms. Sources and the cross-check: research/models/outbox-saga.md.' }),
      );
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}

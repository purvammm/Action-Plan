// Unit tests for the queue and retry simulator logic (src/widgets/queue-sim.js): every catalogue preset reproduces
// what lessons 8.3, 9.1 and 9.5 say about it, and the documented SQS and Lambda rules hold as invariants (a message
// in flight is never received, receive counts, the move to the DLQ after maxReceiveCount, old receipt handles,
// FIFO order, groups and deduplication, at-least-once copies, partial batch responses, redrive, the idempotency store).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Q = require('../../src/widgets/queue-sim.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

// run(preset, overrides): deep-merges plain objects (queue, consumer) and replaces everything else
function run(id, over) {
  const p = Q.preset(id);
  const cfg = p.cfg;
  for (const [k, v] of Object.entries(over || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) cfg[k] = Object.assign(cfg[k] || {}, v);
    else cfg[k] = v;
  }
  return Q.simulate(cfg);
}
const out = (r, ref, which) => Q.outcome(r, ref, which);
const entriesOf = (r, kind) => r.moments.flatMap((m) => m.entries.filter((e) => e.kind === kind).map((e) => Object.assign({ t: m.t }, e)));
const momentAt = (r, t) => r.moments.filter((m) => m.t === t && !m.end && !m.start);

test('every catalogue preset exists, runs without errors and explains every moment', () => {
  const ids = Object.keys(CATALOG['queue-sim'].presets);
  assert.deepEqual(ids.slice().sort(), Q.presets.slice().sort());
  for (const id of ids) {
    const p = Q.preset(id);
    const r = Q.simulate(p.cfg);
    assert.deepEqual(r.issues.filter((x) => x.level === 'error'), [], id);
    assert.ok(r.moments.length >= 4, id);
    assert.ok(r.moments[0].start && r.moments[r.moments.length - 1].end, id + ': first and last moments');
    for (const m of r.moments) assert.ok(typeof m.text === 'string' && m.text.length > 30, id + ' at ' + m.t + ' explains the moment');
    assert.ok(out(r, p.predict.ref), id + ': the prediction message exists');
    assert.equal(r.truncated, false, id + ' finishes inside the run');
    // times never go backwards
    for (let i = 1; i < r.moments.length; i += 1) assert.ok(r.moments[i].t >= r.moments[i - 1].t, id);
  }
});

test('before the run nothing has happened: every send is pending', () => {
  for (const id of Q.presets) {
    const r = Q.simulate(Q.preset(id).cfg);
    const s = r.moments[0].snap;
    const sends = r.cfg.messages.reduce((n, d) => n + d.sends.length, 0);
    assert.equal(s.pending.length, sends, id);
    assert.equal(s.visible.length + s.inflight.length + s.dlq.length + s.deleted.length, 0, id);
    assert.equal(s.counters.sent, 0, id);
  }
});

test('standard-retry (9.1): fails once, comes back after the visibility timeout with receive count 2, then deleted', () => {
  const r = run('standard-retry');
  const o = out(r, 'o187');
  assert.deepEqual([o.where, o.processed, o.receives, o.effects, o.failed], ['deleted', 2, 2, 1, 1]);
  const rec = entriesOf(r, 'receive').concat(entriesOf(r, 'redeliver'));
  assert.equal(rec.length, 2);
  assert.equal(rec[0].t, 0);
  assert.match(rec[0].text, /^Worker A receives msg-01 .*ApproximateReceiveCount 1, receipt handle 1/);
  assert.equal(rec[1].t, 30, 'visible again exactly when the 30-second timeout ends');
  assert.match(rec[1].text, /^Worker B receives msg-01 .* again: ApproximateReceiveCount 2, receipt handle 2/);
  assert.match(entriesOf(r, 'fail')[0].text, /crashes .* before DeleteMessage/);
  assert.match(entriesOf(r, 'done')[0].text, /deletes msg-01 with receipt handle 2/);
  assert.deepEqual(o.ids, ['msg-01'], 'the same message ID both times');
});

test('visibility-too-short (9.1): a second consumer starts on the same message and the order is counted twice', () => {
  const r = run('visibility-too-short');
  const o = out(r, 'o187');
  assert.deepEqual([o.where, o.processed, o.receives, o.effects], ['deleted', 2, 2, 2]);
  assert.equal(r.final.counters.duplicates, 1);
  const exp = entriesOf(r, 'expire');
  assert.equal(exp[0].t, 30);
  assert.match(exp[0].text, /while Worker A is still working on it/);
  // during A's 45-second call the message was received again by B at 30 s
  const s31 = momentAt(r, 30)[0].snap;
  assert.equal(s31.inflight[0].holder, 'Worker B');
  assert.ok(s31.consumers[0].busy && s31.consumers[0].ids[0].stale, 'Worker A still works on an old receive');
  // Worker A's late delete uses receipt handle 1 and deletes nothing
  const late = entriesOf(r, 'stale');
  assert.equal(late.length, 1);
  assert.equal(late[0].t, 45);
  assert.match(late[0].text, /receipt handle 1\. SQS answers success/);
  // the fixes: a timeout above the slowest attempt, a heartbeat, or an idempotent consumer
  const longer = out(run('visibility-too-short', { queue: { visibility: 60 } }), 'o187');
  assert.deepEqual([longer.processed, longer.effects], [1, 1]);
  const hb = run('visibility-too-short', { consumer: { heartbeat: true } });
  assert.deepEqual([out(hb, 'o187').processed, out(hb, 'o187').effects], [1, 1]);
  assert.ok(entriesOf(hb, 'heartbeat').length >= 2);
  const idem = out(run('visibility-too-short', { idempotency: true }), 'o187');
  assert.deepEqual([idem.processed, idem.effects, idem.skipped], [2, 1, 1]);
});

test('poison-dlq (9.1): fails on every receive and moves to the DLQ after maxReceiveCount 3', () => {
  const r = run('poison-dlq');
  const o = out(r, 'o187');
  assert.deepEqual([o.where, o.processed, o.failed, o.receives, o.effects], ['dlq', 3, 3, 3, 0]);
  const dl = entriesOf(r, 'dlq');
  assert.equal(dl.length, 1);
  assert.equal(dl[0].t, 90, 'moved when the third timeout ends and a fourth receive is attempted');
  assert.match(dl[0].text, /receive number 4, more than maxReceiveCount 3/);
  assert.match(dl[0].text, /DeadLetterQueueSourceArn/);
  assert.equal(r.moments[r.moments.length - 1].snap.dlq[0].id, 'msg-01', 'it keeps its message ID in the DLQ');
  // the redrive after the fix: a new message with a new ID and a fresh receive count, processed once and deleted
  const f = run('poison-dlq', { redrive: true });
  assert.equal(out(f, 'o187').where, 'dlq', 'the prediction is about the run before the redrive');
  const fin = out(f, 'o187', 'final');
  assert.deepEqual([fin.where, fin.processed, fin.effects, fin.ids.join(',')], ['deleted', 4, 1, 'msg-01,msg-02']);
  const red = entriesOf(f, 'redrive')[0];
  assert.match(red.text, /StartMessageMoveTask moves msg-01 .* new message ID/);
  const after = f.moments.find((m) => m.entries.some((e) => e.kind === 'receive' && /msg-02/.test(e.text)));
  assert.match(after.text, /msg-02 \(ORD-2026-000187\): ApproximateReceiveCount 1/);
  assert.ok(f.phase1Index < f.moments.length - 1);
  // with maxReceiveCount 1 a single failure parks it; without a redrive policy it keeps coming back
  assert.equal(out(run('poison-dlq', { queue: { maxReceiveCount: 1 } }), 'o187').processed, 1);
  const none = run('poison-dlq', { queue: { maxReceiveCount: 0 } });
  assert.equal(none.truncated, true);
  assert.equal(out(none, 'o187').where, 'queue');
  assert.ok(out(none, 'o187').processed > 20);
});

test('fifo-groups (9.1, 9.5): order within a group, parallel groups, a stuck message blocks only its store, resend deduplicated', () => {
  const r = run('fifo-groups');
  // the producer retry of PACKED within 5 minutes is accepted but not stored
  assert.equal(r.final.counters.sent, 6);
  assert.equal(r.final.counters.stored, 5);
  assert.equal(r.final.counters.dropped, 1);
  assert.match(entriesOf(r, 'drop')[0].text, /within the 5-minute deduplication interval/);
  const p2 = out(r, 'p2');
  assert.deepEqual([p2.where, p2.processed, p2.effects, p2.sends, p2.dropped], ['deleted', 1, 1, 2, 1]);
  // at 0 s two groups run in parallel and the third worker gets nothing
  const s0 = momentAt(r, 0)[0].snap;
  assert.deepEqual(s0.inflight.map((m) => m.group).sort(), ['ST-HYD-0115', 'ST-PUN-0042']);
  assert.equal(s0.consumers[2].busy, false);
  assert.match(entriesOf(r, 'empty')[0].text, /^Worker C polls but receives nothing/);
  // effects in each store happen in the order sent, and Hyderabad finishes while Pune's first message is stuck
  const doneAt = {};
  r.moments.forEach((m) => m.entries.forEach((e) => { if (e.kind === 'done') e.refs.forEach((ref) => { doneAt[ref] = m.t; }); }));
  assert.ok(doneAt.p1 < doneAt.p2 && doneAt.p2 < doneAt.p3, JSON.stringify(doneAt));
  assert.ok(doneAt.h1 < doneAt.h2);
  assert.ok(doneAt.h2 < 30 && doneAt.p1 > 30, 'Hyderabad is done before Pune\'s stuck message comes back at 30 s');
  // while Pune's PLACED was in flight no later Pune message was received
  for (const m of r.moments) {
    const pun = m.snap.inflight.filter((x) => x.group === 'ST-PUN-0042');
    assert.ok(pun.length <= 1, 'at ' + m.t + ' two Pune messages were in flight');
  }
  assert.equal(r.final.counters.duplicates, 0);
  assert.ok(Object.values(r.final.refs).every((x) => x.outOfOrder === 0));
  // the same traffic on a standard queue: no deduplication and out-of-order effects
  const st = run('fifo-groups', { queue: { type: 'standard' } });
  assert.equal(st.cfg.queue.name, 'kl-order-status');
  assert.equal(out(st, 'p2').processed, 2);
  assert.equal(out(st, 'p2').effects, 2);
  assert.ok(out(st, 'p2').outOfOrder >= 1);
  assert.match(st.moments.map((m) => m.text).join(' '), /out of order/);
});

test('idempotent-consumer (9.1, 9.5): three deliveries, the side effect once with the store and three times without', () => {
  const r = run('idempotent-consumer');
  const o = out(r, 'o187');
  assert.deepEqual([o.where, o.receives, o.processed, o.effects, o.skipped], ['deleted', 3, 3, 1, 2]);
  assert.ok(o.states.every((x) => x.state === 'deleted'), 'every copy is deleted');
  assert.equal(r.final.inDlq, 0, 'no copy ends in the DLQ');
  const last = r.moments[r.moments.length - 1].snap;
  assert.deepEqual(last.store.map((x) => x.key), ['OrderPlaced#ORD-2026-000187']);
  // the first copy writes the record and the effect, then is deleted (lesson 9.1's model answer)
  const first = entriesOf(r, 'done')[0];
  assert.match(first.text, /msg-01 .* one transaction writes the key and adds/);
  assert.match(first.text, /deletes msg-01/);
  assert.match(entriesOf(r, 'ghost')[0].text, /at-least-once delivery/);
  const off = run('idempotent-consumer', { idempotency: false });
  const o2 = out(off, 'o187');
  assert.deepEqual([o2.receives, o2.processed, o2.effects], [3, 3, 3], 'the queue delivered three times in both runs');
  assert.equal(off.final.counters.duplicates, 2);
  // FIFO deduplicates the publisher's resend and never adds a copy
  const ff = out(run('idempotent-consumer', { queue: { type: 'fifo' }, idempotency: false }), 'o187');
  assert.deepEqual([ff.dropped, ff.processed, ff.effects], [1, 1, 1]);
});

test('partial-batch (8.3, 9.1): without partial batch responses the whole batch returns; with them only the failure', () => {
  const r = run('partial-batch');
  for (let n = 187; n <= 195; n += 1) {
    const o = out(r, 'o' + n);
    assert.deepEqual([o.where, o.processed, o.effects, o.receives], ['dlq', 5, 5, 5], 'ORD-2026-000' + n);
  }
  const bad = out(r, 'o196');
  assert.deepEqual([bad.where, bad.processed, bad.failed], ['dlq', 5, 5]);
  assert.equal(r.final.inDlq, 10, 'all ten, good ones included, end in the DLQ');
  assert.equal(r.final.counters.duplicates, 36);
  assert.match(entriesOf(r, 'batchFail')[0].text, /treats the whole batch as failed/);
  const p = run('partial-batch', { consumer: { partial: true } });
  for (let n = 187; n <= 195; n += 1) assert.deepEqual([out(p, 'o' + n).where, out(p, 'o' + n).processed], ['deleted', 1]);
  assert.deepEqual([out(p, 'o196').where, out(p, 'o196').processed], ['dlq', 5]);
  assert.equal(p.final.inDlq, 1);
  assert.equal(p.final.counters.duplicates, 0);
  assert.match(entriesOf(p, 'batchFail')[0].text, /batchItemFailures with the message ID of msg-10\. Lambda deletes the other 9 messages/);
  // ReportBatchItemFailures does not help when the exception escapes the handler
  const esc = run('partial-batch', { consumer: { partial: true, catchErrors: false } });
  assert.equal(out(esc, 'o187').processed, 5);
  assert.equal(esc.final.inDlq, 10);
  // the documented guidance appears as warnings
  assert.ok(run('partial-batch', { queue: { maxReceiveCount: 3 } }).issues.some((x) => /at least 5/.test(x.text)));
  assert.ok(run('partial-batch', { queue: { visibility: 20 } }).issues.some((x) => /six times the function timeout/.test(x.text)));
  assert.ok(run('partial-batch', { queue: { visibility: 4 } }).issues.some((x) => x.level === 'error' && /refuses/.test(x.text)));
});

test('a batch that runs past the function timeout fails completely', () => {
  const r = run('partial-batch', { consumer: { processing: 0.6, partial: true } });
  const t = entriesOf(r, 'batchFail')[0];
  assert.equal(t.t, 5);
  assert.match(t.text, /longer than the function timeout/);
  assert.ok(r.final.inDlq >= 2, 'the messages beyond the timeout never succeed');
});

test('FIFO partial batch responses stop at the first failure and report every later message', () => {
  const p = Q.preset('partial-batch').cfg;
  p.queue.type = 'fifo';
  p.consumer.partial = true;
  // move the bad message to the middle of the batch
  const bad = p.messages.pop();
  p.messages.splice(4, 0, bad);
  const r = Q.simulate(p);
  const first = entriesOf(r, 'batchFail')[0];
  assert.match(first.text, /stops at the first failure and also reports the 5 messages after it/);
  assert.deepEqual([out(r, 'o190').processed, out(r, 'o190').where], [1, 'deleted'], 'messages before the failure are processed and deleted');
  // the messages behind the poison message come back with it on every receive, unprocessed, and their receive
  // count grows too: they reach maxReceiveCount with it and are parked in the DLQ without ever being processed
  const behind = out(r, 'o191');
  assert.deepEqual([behind.processed, behind.receives, behind.where], [0, 5, 'dlq']);
  assert.equal(r.final.inDlq, 6);
  assert.match(entriesOf(r, 'dlq')[0].text, /never failed themselves: every receive counts/);
});

test('invariant: a message in flight is never received again before its visibility timeout ends', () => {
  const runs = Q.presets.map((id) => run(id)).concat([run('visibility-too-short', { consumer: { count: 4 } }), run('partial-batch', { consumer: { partial: true, count: 2 } }), run('fifo-groups', { queue: { type: 'standard' } })]);
  for (const r of runs) {
    const V = r.cfg.queue.visibility;
    const last = {};
    r.moments.forEach((m) => {
      m.entries.filter((e) => e.kind === 'receive' || e.kind === 'redeliver').forEach((e) => {
        e.ids.forEach((id) => {
          if (last[id] !== undefined) {
            // a later receive needs the timeout to have ended, a delete-and-copy, or a redrive (new ID)
            const ghost = r.moments.some((x) => x.t > last[id] && x.t <= m.t && x.entries.some((g) => g.kind === 'ghost' && g.ids.includes(id)));
            assert.ok(ghost || m.t - last[id] >= V - 1e-9, r.cfg.queue.name + ': ' + id + ' received at ' + last[id] + ' and again at ' + m.t);
          }
          last[id] = m.t;
        });
      });
      // the same message is never both visible and in flight
      const vis = new Set(m.snap.visible.map((x) => x.id));
      m.snap.inflight.forEach((x) => assert.ok(!vis.has(x.id)));
    });
  }
});

test('invariant: messages reach the DLQ only when a receive would exceed maxReceiveCount', () => {
  for (const [id, over] of [['poison-dlq', {}], ['partial-batch', {}], ['partial-batch', { consumer: { partial: true } }], ['poison-dlq', { queue: { maxReceiveCount: 2 } }], ['fifo-groups', { queue: { maxReceiveCount: 1 } }]]) {
    const r = run(id, over);
    const mrc = r.cfg.queue.maxReceiveCount;
    for (const m of r.moments) for (const d of m.snap.dlq) assert.equal(d.recv, mrc, id + ' ' + d.id);
  }
  // FIFO with maxReceiveCount 1: Pune's PLACED is parked after its single failed receive, and Pune's next message moves up
  const f = run('fifo-groups', { queue: { maxReceiveCount: 1 } });
  assert.equal(out(f, 'p1').where, 'dlq');
  assert.equal(out(f, 'p2').where, 'deleted');
});

test('old receipt handles: success without a delete on standard queues, an error on FIFO queues', () => {
  // three workers and a slow first call: A's delete arrives while B still holds the message
  const c = Q.preset('visibility-too-short').cfg;
  c.messages[0].slow = [45, 20];
  const r = Q.simulate(c);
  const st = entriesOf(r, 'stale').find((e) => /has been received again since/.test(e.text));
  assert.ok(st, 'a stale handle while another consumer holds the message');
  assert.match(st.text, /might not be deleted; in this run it is not/);
  assert.equal(out(r, 'o187').where, 'deleted', 'B deletes it with the newest handle');
  const fifo = run('visibility-too-short', { queue: { type: 'fifo' } });
  assert.match(entriesOf(fifo, 'stale')[0].text, /On a FIFO queue the call fails with an error/);
});

test('standard queues move a message received three times to the back of the queue', () => {
  // msg-01 fails every time; msg-02 keeps the only worker busy from 25 to 35 s; msg-03 arrives at 29 s
  const c = {
    queue: { type: 'standard', name: 'kl-inventory-q', dlq: 'kl-inventory-dlq', visibility: 10, maxReceiveCount: 5 },
    consumer: { kind: 'worker', count: 1, processing: 1 },
    messages: [
      { ref: 'bad', label: 'ORD-2026-000187', chip: 'ORD-187', sends: [0], plan: ['fail'] },
      { ref: 'busy', label: 'ORD-2026-000188', chip: 'ORD-188', sends: [25], slow: [10] },
      { ref: 'late', label: 'ORD-2026-000189', chip: 'ORD-189', sends: [29] }
    ]
  };
  const r = Q.simulate(c);
  const back = entriesOf(r, 'back');
  assert.equal(back.length, 1);
  assert.equal(back[0].t, 30);
  assert.match(back[0].text, /msg-01 has been received 3 times, so SQS moves it to the back of the queue, behind msg-03/);
  const s35 = momentAt(r, 35)[0].snap;
  assert.ok(s35.inflight.some((m) => m.id === 'msg-03'), 'the fresh message is received first');
  assert.ok(s35.visible.some((m) => m.id === 'msg-01' && m.back));
  // FIFO queues never reorder
  c.queue.type = 'fifo';
  assert.equal(entriesOf(Q.simulate(c), 'back').length, 0);
});

test('FIFO deduplication lasts 5 minutes; content and order are otherwise kept', () => {
  const c = {
    queue: { type: 'fifo', name: 'kl-order-status', dlq: 'kl-order-status-dlq', visibility: 30, maxReceiveCount: 3 },
    consumer: { kind: 'worker', count: 1, processing: 1 },
    messages: [{ ref: 'a', label: 'PACKED for ORD-2026-000187', chip: 'PACKED', what: '', dedupId: 'ORD-2026-000187-PACKED', sends: [0, 299, 301] }]
  };
  const r = Q.simulate(c);
  assert.equal(r.final.counters.dropped, 1, 'the resend at 299 s is dropped');
  assert.equal(r.final.counters.stored, 2, 'the resend at 301 s, after the interval, is stored');
  assert.equal(r.cfg.queue.name, 'kl-order-status.fifo');
  assert.equal(r.cfg.queue.dlq, 'kl-order-status-dlq.fifo');
});

test('at-least-once copies happen only on standard queues', () => {
  const s = run('idempotent-consumer');
  assert.equal(entriesOf(s, 'ghost').length, 1);
  const f = run('idempotent-consumer', { queue: { type: 'fifo' } });
  assert.equal(entriesOf(f, 'ghost').length, 0);
});

test('a crash after the side effect but before DeleteMessage brings the work back', () => {
  const c = {
    queue: { type: 'standard', visibility: 30, maxReceiveCount: 3 },
    consumer: { kind: 'worker', count: 1, processing: 2 },
    effect: { text: 'counts {label}' },
    messages: [{ ref: 'o', label: 'ORD-2026-000187', sends: [0], plan: ['crash-after', 'ok'] }]
  };
  const r = Q.simulate(c);
  assert.deepEqual([out(r, 'o').processed, out(r, 'o').effects, out(r, 'o').where], [2, 2, 'deleted']);
  assert.match(entriesOf(r, 'crashAfter')[0].text, /crashes before DeleteMessage/);
  c.idempotency = true;
  assert.equal(out(Q.simulate(c), 'o').effects, 1);
});

test('predictions are scored on the count and on where the message ends', () => {
  const r = run('standard-retry');
  const right = Q.scorePrediction(r, { ref: 'o187', count: 2, where: 'deleted' });
  assert.equal(right.correct, true);
  assert.equal(right.actual.category, 'more');
  const wrongCount = Q.scorePrediction(r, { ref: 'o187', count: 1, where: 'deleted' });
  assert.deepEqual([wrongCount.countOk, wrongCount.whereOk, wrongCount.correct], [false, true, false]);
  assert.match(wrongCount.text, /^Right about where it ends, but you said once\. It was processed twice, and it was deleted\.$/);
  const both = Q.scorePrediction(run('poison-dlq'), { ref: 'o187', count: 1, where: 'deleted' });
  assert.match(both.text, /^Not this time/);
  assert.equal(both.actual.category, 'dlq');
  const fx = Q.scorePrediction(run('idempotent-consumer'), { ref: 'o187', count: 1, where: 'deleted', ask: 'effects' });
  assert.equal(fx.correct, true);
  assert.match(fx.text, /The side effect happened once, and the message was deleted\./);
  const wh = Q.scorePrediction(run('poison-dlq'), { ref: 'o187', count: 3, where: 'deleted' });
  assert.match(wh.text, /^Right about the number \(3 times\), but you expected it to be deleted\. It was processed 3 times, and it ended in the dead-letter queue\.$/);
  assert.equal(Q.category(out(run('fifo-groups'), 'p2')), 'once');
  assert.match(right.story, /attempt 1 \(Worker A, msg-01, receive 1\) failed; attempt 2 \(Worker B, msg-01, receive 2\) ran the side effect, then deleted it\./);
});

test('validation, limits and determinism', () => {
  const a = Q.simulate(Object.assign(Q.preset('standard-retry').cfg, { queue: { visibility: 50000, maxReceiveCount: 2000 } }));
  assert.equal(a.cfg.queue.visibility, 43200);
  assert.equal(a.cfg.queue.maxReceiveCount, 1000);
  assert.equal(a.issues.filter((x) => x.level === 'error').length, 2);
  const z = Q.simulate(Object.assign(Q.preset('standard-retry').cfg, { queue: { visibility: 0, maxReceiveCount: 3 } }));
  assert.equal(z.cfg.queue.visibility, 1);
  assert.ok(z.issues.some((x) => /visible again at once/.test(x.text)));
  const many = run('standard-retry', { consumer: { count: 9 } });
  assert.equal(many.cfg.consumer.count, 4);
  assert.equal(Q.simulate({}).issues[0].level, 'error');
  assert.equal(JSON.stringify(run('fifo-groups')), JSON.stringify(run('fifo-groups')));
  assert.equal(Q.clock(30), '0:30');
  assert.equal(Q.clock(150.2), '2:30.2');
  assert.equal(Q.sec(0.2), '0.2 s');
});

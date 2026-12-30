// Unit tests for the agent trace viewer (GA.tracer in src/widgets/tracer.js): cost arithmetic with worked
// examples, and checks against research/recordings/tracer.json (span trees, GenAI attributes, planted labels and
// the feedback for every pick in every root-cause task).
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const url = (p) => new URL(`../../../${p}`, import.meta.url);
const src = readFileSync(url('src/widgets/tracer.js'), 'utf8');
const rec = JSON.parse(readFileSync(url('research/recordings/tracer.json'), 'utf8'));
const window = { GA: {} };
vm.runInNewContext(src, { window });
const X = window.GA.tracer;
const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const T = Object.fromEntries(rec.traces.map((t) => [t.id, t]));

// 1. Worked examples. A model call with 3,031 tokens in and 34 out, at USD 0.10 and 0.50 per million:
//    3,031 x 0.10 / 1e6 + 34 x 0.50 / 1e6 = 0.0003031 + 0.0000170 = USD 0.0003201.
const chat = { a: { 'gen_ai.operation.name': 'chat', 'gen_ai.usage.input_tokens': 3031, 'gen_ai.usage.output_tokens': 34 } };
close(X.costOf(chat, { input: 0.10, output: 0.50 }), 0.0003201);
// At USD 2 and 10 per million the same call costs 3,031 x 2 / 1e6 + 34 x 10 / 1e6 = USD 0.006402.
close(X.costOf(chat, { input: 2, output: 10 }), 0.006402);
// A tool span has no model cost, and no price means no cost.
assert.equal(X.costOf({ a: { 'gen_ai.operation.name': 'execute_tool' } }, { input: 1, output: 1 }), null);
assert.equal(X.costOf(chat, null), null);
// A toy trace: root, a turn, two model calls and a tool call under the turn.
const toy = { spans: [
  ['conversation', 'INTERNAL', null, 0, 100, 'OK', '', {}, {}],
  ['invoke_agent', 'INTERNAL', 0, 0, 100, 'OK', '', { 'gen_ai.operation.name': 'invoke_agent', 'gen_ai.usage.input_tokens': 300, 'gen_ai.usage.output_tokens': 30 }, {}],
  ['chat m', 'CLIENT', 1, 0, 40, 'OK', '', { 'gen_ai.operation.name': 'chat', 'gen_ai.usage.input_tokens': 100, 'gen_ai.usage.output_tokens': 10 }, {}],
  ['execute_tool t', 'INTERNAL', 1, 40, 5, 'ERROR', 'x', { 'gen_ai.operation.name': 'execute_tool' }, {}],
  ['chat m', 'CLIENT', 1, 45, 55, 'OK', '', { 'gen_ai.operation.name': 'chat', 'gen_ai.usage.input_tokens': 200, 'gen_ai.usage.output_tokens': 20, 'pravah.planted': 'scripted' }, {}],
] };
assert.deepEqual(Array.from(X.depths(toy)), [0, 1, 2, 2, 2]);
const tt = X.totals(toy, { input: 1, output: 2 });
// The turn's own usage sums are not counted again: 300 tokens in from the two calls, cost (300 x 1 + 30 x 2) / 1e6.
assert.equal(tt.calls, 2); assert.equal(tt.scripted, 1); assert.equal(tt.input, 300); assert.equal(tt.output, 30);
close(tt.usd, 0.00036); assert.equal(tt.tools, 1); assert.equal(tt.errors, 1); assert.equal(tt.ms, 100);

// 2. The recording: span trees in the OpenTelemetry GenAI shape.
assert.equal(rec.traces.length, 6);
for (const t of rec.traces) {
  assert.equal(t.spans[0][2], null, `${t.id}: the first span is the root`);
  t.spans.forEach((s, i) => { if (i) assert.ok(s[2] != null && s[2] < i, `${t.id} ${i}: a parent starts earlier`); });
  let planted = 0;
  t.spans.forEach((_, i) => {
    const s = X.span(t, i);
    if (X.isChat(s)) {
      for (const k of ['gen_ai.provider.name', 'gen_ai.request.model', 'gen_ai.usage.input_tokens', 'gen_ai.usage.output_tokens']) assert.ok(k in s.a, `${t.id} ${i}: ${k}`);
      if (s.a['pravah.planted']) { planted++; assert.equal(s.dur < 1000, true, 'a scripted reply takes no model time'); }
    }
    if (s.a['gen_ai.operation.name'] === 'execute_tool') assert.ok(s.a['gen_ai.tool.name'], `${t.id} ${i}: gen_ai.tool.name`);
  });
  // Lab 7's turn span carries the sum of its model calls: the totals agree with it.
  if (t.lab === 7) assert.equal(X.totals(t, null).input, X.span(t, 1).a['gen_ai.usage.input_tokens']);
  if (!t.planted) assert.equal(planted, 0, `${t.id}: a recorded run has no scripted step`);
  else assert.equal(planted, t.planted.scripted.length, `${t.id}: every scripted step is labelled`);
}
// The missing-approval run replays recorded replies only, and its write has no approval span under it.
const ap = T['planted-approval'];
assert.equal(ap.planted.scripted.length, 0);
const write = X.span(ap, ap.task.accept[0]);
assert.equal(write.a['pravah.tool.writes'], true); assert.equal(write.a['pravah.approval.required'], false);
assert.ok(!ap.spans.some((s) => s[0].startsWith('pravah.approval')));
// The loop's planted calls are identical and grow the prompt each time.
const lp = T['planted-loop'];
const loopCalls = lp.spans.map((_, i) => X.span(lp, i)).filter((s) => X.isChat(s) && s.a['pravah.planted']);
const ins = loopCalls.map((s) => s.a['gen_ai.usage.input_tokens']);
assert.ok(ins.every((x, k) => k === 0 || x > ins[k - 1]), 'every repeat re-reads a longer prompt');

// 3. Feedback for every possible pick in every task: the accepted spans are correct, everything else is not.
for (const t of rec.traces.filter((x) => x.task)) {
  const verdicts = new Set();
  t.spans.forEach((_, i) => {
    const r = X.judge(t, i);
    verdicts.add(r.verdict);
    assert.equal(r.verdict === 'correct', t.task.accept.includes(i), `${t.id} ${i}`);
    assert.ok(r.text && r.text.length > 20);
  });
  assert.ok(verdicts.has('late') || verdicts.has('near'), `${t.id}: wrong picks get feedback`);
  assert.equal(X.judge(t, 0).verdict, 'container', `${t.id}: the root covers everything`);
}
assert.equal(X.judge(T['real-m7-12'], 3), null, 'a recorded run has no task');
// 4. Size budget.
const kb = statSync(url('research/recordings/tracer.json')).size / 1024;
assert.ok(kb < 150, `recording is ${kb.toFixed(0)} KB`);
const m = X.totals(T['planted-loop'], { input: 0.10, output: 0.50 });
console.log(`tracer: checks pass (${rec.traces.length} traces, ${rec.traces.reduce((n, t) => n + t.spans.length, 0)} spans, ${kb.toFixed(0)} KB; the planted loop: ${m.calls} model calls, ${m.input} tokens in, USD ${m.usd.toFixed(5)} at USD 0.10 / 0.50 per 1M)`);

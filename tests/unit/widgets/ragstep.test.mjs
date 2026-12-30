// Unit tests for the RAG pipeline step-through (GA.ragstep in src/widgets/ragstep.js), with worked examples and
// checks against research/recordings/ragstep.json: the context of every variant follows from its recorded scores,
// recall and MRR recomputed here equal lab 6's, and every shown answer obeys lab 5's status rule.
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const url = (p) => new URL(`../../../${p}`, import.meta.url);
const src = readFileSync(url('src/widgets/ragstep.js'), 'utf8');
const rec = JSON.parse(readFileSync(url('research/recordings/ragstep.json'), 'utf8'));
const window = { GA: {} };
vm.runInNewContext(src, { window });
const R = window.GA.ragstep;
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const plain = (x) => JSON.parse(JSON.stringify(x));     // arrays made inside the vm context have another prototype

// 1. Worked examples. A table piece counts as its section, a Hindi document as its English source.
assert.equal(R.sectionOf('price-list-2026#price-table/3'), 'price-list-2026#price-table');
assert.equal(R.sectionOf('warranty-v2.hi#summary'), 'warranty-v2#summary');
// Two must-cite sections, one of them in the first two chunks: recall@2 = 0.5; at k = 1 it is 0.
assert.equal(R.recallAt(['a#x', 'b#y/2', 'c#z'], ['b#y', 'd#w'], 2), 0.5);
assert.equal(R.recallAt(['a#x', 'b#y/2'], ['b#y'], 1), 0);
// The first labelled chunk at rank 3 gives MRR 1/3; none within k gives 0.
close(R.reciprocalRank(['a#x', 'b#y/2', 'c#z'], ['c#z'], 3), 1 / 3);
assert.equal(R.reciprocalRank(['a#x', 'b#y'], ['c#z'], 2), 0);
// The reranker's order: highest score first, a tie broken by chunk id, as lab 6's retrieve() sorts (-score, id).
const toy = { chunks: [['b#1', 0, '', null], ['a#1', 0, '', null], ['c#1', 0, '', null]] };
assert.deepEqual(R.rerankOrder(toy, [[0, 0.5], [1, 0.5], [2, 0.9]], 3), [2, 1, 0]);
assert.deepEqual(R.rerankOrder(toy, [[0, 0.5], [1, 0.5], [2, 0.9]], 2), [2, 1]);
// A reply that is not JSON does not parse; lab 5's shape does.
assert.equal(R.parseAnswer('Sorry, I cannot help.'), null);
assert.equal(R.parseAnswer('{"citations": [], "answer": "Not in the documents."}').answer, 'Not in the documents.');

// 2. The recording: contexts, recall and MRR.
let variants = 0, answered = 0, retrievalOnly = 0;
const ids = (q, vid) => R.contextOf(rec, q, vid).map((c) => rec.chunks[c][0]);
for (const q of rec.questions) {
  assert.ok(q.variants.full && q.variants['no-reranker'], `${q.id}: full and no-reranker variants`);
  for (const [vid, v] of Object.entries(q.variants)) {
    variants++;
    assert.deepEqual(R.contextOf(rec, q, vid), v.context, `${q.id} ${vid}: context from the recorded scores`);
    assert.equal(v.context.length, v.k);
    const got = ids(q, vid);
    close(R.recallAt(got, q.must, v.k), v.metrics.recall, 1e-4);      // the recording keeps 4 decimals
    close(R.reciprocalRank(got, q.must, v.k), v.metrics.mrr, 1e-4);
    if (!v.answer) { retrievalOnly++; assert.ok(rec.gaps.variants.includes(`${q.id}:${vid}`), `${q.id} ${vid} is a listed gap`); continue; }
    // 3. Answers: the status rule of lab 5 (answered needs every quote verified; a decline starts with the decline text).
    const a = rec.answers[v.answer], j = rec.verdicts[v.answer];
    const last = a.attempts[a.attempts.length - 1];
    const parsed = R.parseAnswer(last.raw);
    const shown = R.shownAnswer(rec, a);
    if (a.status === 'answered') {
      answered++;
      assert.ok(parsed && parsed.citations.length === last.checks.length && last.checks.every(Boolean), `${q.id} ${vid}: verified citations`);
      assert.equal(shown.text, parsed.answer.trim());
      // 4. Faithfulness is the share of sentences the judge marked supported.
      close(j.faith, j.claims.filter((c) => c.ok).length / j.claims.length);
    } else if (a.status === 'not_in_documents') {
      assert.ok(parsed.answer.trim().toLowerCase().startsWith(rec.decline.toLowerCase()));
      assert.equal(j.faith, null); assert.equal(j.verdict, 'decline');
    } else {
      assert.equal(a.status, 'unsupported');
      assert.equal(shown.text, rec.fallback);
      assert.ok(a.attempts.some((at) => at.checks.some((ok) => !ok)), 'a hand-over follows a failed quote');
      assert.equal(j.verdict, 'hand-over');
    }
    assert.ok(a.attempts.length <= 3 && a.repairs <= 1);
  }
}
// 5. Differences in words, compared with the full pipeline (these sentences appear in the widget).
const Q = Object.fromEntries(rec.questions.map((q) => [q.id, q]));
assert.deepEqual(plain(R.differences(rec, Q['RQ-001'], 'no-rewrite')), ['same prompt, same answer']);
assert.deepEqual(plain(R.differences(rec, Q['RQ-016'], 'no-reranker')), ['hand-over → answered', 'quotes verified 0/2 → 1/1', 'faithfulness not judged → 1.00', 'judge hand-over → correct']);
assert.deepEqual(plain(R.differences(rec, Q['RQ-023'], 'no-reranker').slice(0, 1)), ['recall 0.00 → 1.00']);
assert.ok(R.differences(rec, Q['RQ-023'], 'no-rewrite').includes('other chunks; answer not recorded'));
// 6. The trap: without the date filter the superseded cover table reaches the prompt first.
const nd = ids(Q['RQ-012'], 'no-date-filter');
const doc = (cid) => rec.docs[rec.chunks.find((c) => c[0] === cid)[1]];
assert.equal(nd[0], 'warranty-v1#coverage-periods');
assert.ok(doc(nd[0]).to <= rec.today, 'the first chunk is superseded');
assert.ok(ids(Q['RQ-012'], 'full').every((c) => !(doc(c).to && doc(c).to <= rec.today)), 'the date filter keeps it out');
// 7. Size budget.
const kb = statSync(url('research/recordings/ragstep.json')).size / 1024;
assert.ok(kb < 150, `recording is ${kb.toFixed(0)} KB`);
console.log(`ragstep: checks pass (${rec.questions.length} questions, ${variants} variants, ${answered} answered, ${retrievalOnly} retrieval only, ${kb.toFixed(0)} KB)`);

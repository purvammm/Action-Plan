// Unit tests for the RAG pipeline step-through (GA.ragstep in src/widgets/ragstep.js), with worked examples and
// checks against research/recordings/ragstep.json: every variant is complete, the context of every variant follows
// from its recorded scores, recall and MRR recomputed here equal lab 6's, every shown answer obeys lab 5's status
// rule, and the differences the widget names (recall, citations, verdict, and the stages where they change) are right.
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
// Citations of two shown answers, in words: added, dropped or swapped chunks; the same set in another order is no change.
assert.equal(R.citeChange(['a#1'], ['a#1', 'b#2']), 'also cites b#2');
assert.equal(R.citeChange(['a#1', 'b#2'], ['b#2']), 'no longer cites a#1');
assert.equal(R.citeChange(['a#1', 'b#2'], ['c#3']), 'cites c#3 instead of a#1 and b#2');
assert.equal(R.citeChange(['a#1', 'b#2'], ['b#2', 'a#1']), null);
// A repair turn that rescued an answer is part of its status; a hand-over always follows a failed repair.
assert.equal(R.statusText({ status: 'answered', repairs: 1 }), 'answered after a repair');
assert.equal(R.statusText({ status: 'unsupported', repairs: 1 }), 'hand-over');
assert.equal(R.statusText({ status: 'not_in_documents', repairs: 0 }), 'declined');

// 2. The recording is whole: no variant without its answer and verdicts, and the widget's check finds nothing.
assert.deepEqual(plain(R.problems(rec)), []);
assert.equal(rec.gaps, undefined, 'no list of unrecorded variants');
// A damaged copy is refused with the reason (the widget then shows one message instead of a partial pipeline).
const broken = JSON.parse(JSON.stringify(rec));
const k3 = broken.questions.find((q) => q.id === 'RQ-023').variants.k3;
delete broken.answers[k3.answer];
delete broken.questions.find((q) => q.id === 'RQ-044').stages.s1;
const found = plain(R.problems(broken));
assert.ok(found.includes('RQ-023 k3: answer missing'), found.join('; '));
assert.ok(found.some((p) => p.startsWith('RQ-044 ') && p.endsWith('retrieval stages missing')), found.join('; '));
assert.deepEqual(plain(R.problems(null)), ['the recording is missing']);

// 3. Contexts, recall and MRR, and lab 5's status rule for every answer.
let variants = 0;
const count = { answered: 0, not_in_documents: 0, unsupported: 0 };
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
    const a = rec.answers[v.answer], j = rec.verdicts[v.answer];
    assert.ok(a && j, `${q.id} ${vid}: answer and verdicts recorded`);
    count[a.status]++;
    const last = a.attempts[a.attempts.length - 1];
    const parsed = R.parseAnswer(last.raw);
    const shown = R.shownAnswer(rec, a);
    const s = R.summary(rec, q, vid);
    assert.equal(s.quotes, last.checks.length, 'quotes are counted in the final reply');
    if (a.status === 'answered') {
      // Answered needs every quote of the final reply verified; faithfulness is the share of supported sentences.
      assert.ok(parsed && parsed.citations.length === last.checks.length && last.checks.every(Boolean), `${q.id} ${vid}: verified citations`);
      assert.equal(shown.text, parsed.answer.trim());
      assert.equal(s.verified, s.quotes);
      assert.deepEqual(plain(s.cited), [...new Set(parsed.citations.map((c) => c.chunk_id))]);
      close(j.faith, j.claims.filter((c) => c.ok).length / j.claims.length);
    } else if (a.status === 'not_in_documents') {
      assert.ok(parsed.answer.trim().toLowerCase().startsWith(rec.decline.toLowerCase()));
      assert.equal(j.faith, null); assert.equal(j.verdict, 'decline'); assert.equal(s.cited.length, 0);
    } else {
      assert.equal(a.status, 'unsupported');
      assert.equal(shown.text, rec.fallback);
      assert.ok(a.attempts.some((at) => at.checks.some((ok) => !ok)), 'a hand-over follows a failed quote');
      assert.equal(j.verdict, 'hand-over'); assert.equal(s.cited.length, 0);
    }
    assert.ok(a.attempts.length <= 3 && a.repairs <= 1);
    // 4. Every variant names how it differs from the full pipeline, and the stages it changes follow from that.
    const diff = plain(R.differences(rec, q, vid)), ch = plain(R.stageChanges(rec, q, vid));
    assert.equal(ch.length, 8);
    if (vid === 'full') { assert.deepEqual(diff, []); assert.ok(ch.every((x) => !x)); continue; }
    assert.ok(diff.length >= 1 && diff.every((x) => !/not recorded|retrieval only/.test(x)), `${q.id} ${vid}: ${diff}`);
    const full = R.summary(rec, q, 'full');
    if (diff[0] === 'same prompt, same answer') assert.ok(ch.slice(4).every((x) => !x), `${q.id} ${vid}: nothing changes from the prompt on`);
    if (s.recall !== full.recall) assert.ok(ch[4] && diff.some((x) => x.startsWith('recall ')), `${q.id} ${vid}: recall`);
    if (s.verdict !== full.verdict) assert.ok(ch[7] && diff.includes(`judge ${full.verdict} → ${s.verdict}`), `${q.id} ${vid}: verdict`);
    if (s.cited.join() !== full.cited.join() && s.status === 'answered' && full.status === 'answered') assert.ok(ch[6] && diff.some((x) => /cites /.test(x)), `${q.id} ${vid}: citations`);
  }
}
assert.equal(variants, 31);

// 5. Differences in words, compared with the full pipeline (these sentences appear in the widget).
const Q = Object.fromEntries(rec.questions.map((q) => [q.id, q]));
assert.deepEqual(plain(R.differences(rec, Q['RQ-001'], 'no-rewrite')), ['same prompt, same answer']);
assert.deepEqual(plain(R.differences(rec, Q['RQ-016'], 'no-reranker')), ['hand-over → answered', 'faithfulness not judged → 1.00', 'judge hand-over → correct']);
assert.deepEqual(plain(R.differences(rec, Q['RQ-023'], 'no-reranker').slice(0, 1)), ['recall 0.00 → 1.00']);
assert.deepEqual(plain(R.differences(rec, Q['RQ-023'], 'no-rewrite')), ['also cites warranty-v2#claims', 'judge incorrect → correct']);
assert.ok(R.differences(rec, Q['RQ-044'], 'no-rewrite').includes('judge partial → incorrect'));
assert.deepEqual(plain(R.differences(rec, Q['RQ-012'], 'k3')), ['answered → answered after a repair', 'cites warranty-v2.hi#summary instead of warranty-v2#coverage-periods and warranty-v2#summary']);
// Where: switching BM25 off on the exact-code question changes the legs, the fusion and the reranker's candidates,
// but not the prompt; k = 3 on the price question changes everything from the prompt on.
assert.deepEqual(plain(R.stageChanges(rec, Q['RQ-001'], 'vectors-only')), [false, true, true, true, false, false, false, false]);
assert.deepEqual(plain(R.stageChanges(rec, Q['RQ-016'], 'k3')), [false, false, false, false, true, true, true, true]);
// 6. The trap: without the date filter the superseded cover table reaches the prompt first.
const nd = ids(Q['RQ-012'], 'no-date-filter');
const doc = (cid) => rec.docs[rec.chunks.find((c) => c[0] === cid)[1]];
assert.equal(nd[0], 'warranty-v1#coverage-periods');
assert.ok(doc(nd[0]).to <= rec.today, 'the first chunk is superseded');
assert.ok(ids(Q['RQ-012'], 'full').every((c) => !(doc(c).to && doc(c).to <= rec.today)), 'the date filter keeps it out');
// 7. Size budget.
const kb = statSync(url('research/recordings/ragstep.json')).size / 1024;
assert.ok(kb < 150, `recording is ${kb.toFixed(0)} KB`);
console.log(`ragstep: checks pass (${rec.questions.length} questions, ${variants} variants: ${count.answered} answered, ${count.not_in_documents} declined, ${count.unsupported} hand-over; ${kb.toFixed(0)} KB)`);

// Pipeline tests: Markdown, content loading, every validator rule (each on a broken copy of the fixture
// course in tests/fixtures/content), recording hashes, the example runner and the lab-doc generator.
//   node --test tests/unit/pipeline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as yaml from 'js-yaml';
import { loadContent, tabSha, exampleSha, folderDigest, exampleLayout, runSha, labFiles, ROOT } from '../../tools/lib/content.mjs';
import { createMarkdown, parseConfig, textOf } from '../../tools/lib/markdown.mjs';
import { validate } from '../../tools/validate.mjs';
import { DEFAULT_PROFILE, matchesOnly } from '../../tools/lib/rules.mjs';
import { outputValue } from '../../tools/lib/rules-render.mjs';
import { stripCode, wordCount } from '../../tools/lib/text.mjs';
import {
  compareOutput, compareRun, maskDigits, normaliseOutput, surefireSummary, tailLines, clipLines, isMaven, inlineFileName, collectRuns,
} from '../../tools/lib/examples.mjs';
import { toGithubMarkdown, plannedReadmes } from '../../tools/gen-lab-docs.mjs';

const FIXTURE = path.join(ROOT, 'tests', 'fixtures', 'content');
const TMP = path.join(os.tmpdir(), 'sd-pipeline-tests');
fs.mkdirSync(TMP, { recursive: true });

// ---------------------------------------------------------------- helpers
function copyFixture() {
  const dir = fs.mkdtempSync(path.join(TMP, 'fx-'));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  return dir;
}
const file = (root, rel) => path.join(root, rel);
function edit(root, rel, fn) {
  const f = file(root, rel);
  const d = yaml.load(fs.readFileSync(f, 'utf8'));
  const r = fn(d);
  fs.writeFileSync(f, yaml.dump(r === undefined ? d : r, { lineWidth: -1, noRefs: true }));
}
function replaceIn(root, rel, from, to) {
  const f = file(root, rel);
  const s = fs.readFileSync(f, 'utf8');
  assert.ok(s.includes(from), `${rel} does not contain ${from}`);
  fs.writeFileSync(f, s.replace(from, to));
}
function issuesFor(mutate, { dev = false } = {}) {
  const root = copyFixture();
  try {
    mutate(root);
    return validate(loadContent({ dev, root }), { dev });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
const show = (issues) => issues.map((i) => `  ${i.level} ${i.rule} ${i.file} [${i.id}] ${i.msg}`).join('\n') || '  (none)';
function expectIssue(issues, { level = 'error', rule, file: f, id, msg }) {
  const hit = issues.find((i) => i.level === level && (!rule || i.rule === rule) && (!f || i.file === f) && (!id || i.id === id) && (!msg || msg.test(i.msg)));
  assert.ok(hit, `expected a${level === 'error' ? 'n error' : ' warning'}${rule ? ` (${rule})` : ''}${msg ? ` matching ${msg}` : ''}; got:\n${show(issues)}`);
}
const L1 = 'src/content/m01/l1.yaml', L2 = 'src/content/m01/l2.yaml', L3 = 'src/content/m01/l3.yaml', MC = 'src/content/m02/l1.yaml';
const M1 = 'src/content/m01/module.yaml', M2 = 'src/content/m02/module.yaml', LAB = 'src/content/m01/lab.yaml';
const REV = 'src/content/m01/review.yaml', CK = 'src/content/m02/checkpoint.yaml', COURSE = 'src/content/course.yaml';
const QS = 'src/content/interview/questions-core.yaml', PROFILE = 'validator-profile.yaml';

// ---------------------------------------------------------------- Markdown
test('markdown: callouts of every kind', () => {
  const md = createMarkdown({});
  for (const [marker, cls, title] of [['TIP', 'tip', 'Tip'], ['WATCH', 'watch', 'Watch out'], ['INTERVIEW', 'interview', 'Interview'], ['PROD', 'prod', 'In production'], ['NOTE', 'note', 'Note']]) {
    const html = md.block(`> [!${marker}]\n> Start with **cache-aside**.`);
    assert.match(html, new RegExp(`<aside class="callout callout-${cls}" role="note"><p class="callout-title">${title}</p><p>Start with <strong>cache-aside</strong>.</p></aside>`));
  }
  assert.match(md.block('> A plain quote'), /^<blockquote>/);
});

test('markdown: console fences separate prompt, command and output', () => {
  const html = createMarkdown({}).block('```console\n$ curl -s localhost:9090/metrics\n# HELP up Target up\nup 1\nPS> Get-Date\n```');
  assert.match(html, /<pre class="terminal" data-lang="console">/);
  assert.match(html, /<span class="t-prompt">\$ <\/span><span class="t-cmd">curl -s localhost:9090\/metrics<\/span>/);
  assert.match(html, /<span class="t-out"># HELP up Target up<\/span>/, '# lines are output, not a root prompt');
  assert.match(html, /<span class="t-prompt">PS&gt; <\/span><span class="t-cmd">Get-Date<\/span>/);
  assert.match(createMarkdown({}).block('```java\nint x = 1 < 2 ? 1 : 0;\n```'), /<pre class="code" data-lang="java"><code>int x = 1 &lt; 2/);
});

test('markdown: block embeds become placeholders and the following Markdown still renders', () => {
  const md = createMarkdown({});
  const html = md.block('Before\n{{diagram:x-a}}\nText *after* it.\n\n{{widget:estimator preset=sangamlink label="Peak QPS" n=3 on=true}}');
  assert.match(html, /<div class="sd-embed sd-diagram" data-diagram="x-a"><\/div>/);
  assert.match(html, /<p>Text <em>after<\/em> it\.<\/p>/);
  assert.match(html, /data-widget="estimator" data-config="\{&quot;preset&quot;:&quot;sangamlink&quot;,&quot;label&quot;:&quot;Peak QPS&quot;,&quot;n&quot;:3,&quot;on&quot;:true\}"/);
  assert.ok(md.refs.diagrams.has('x-a'));
  assert.deepEqual(parseConfig('a=1 b="two words" c=false d=x'), { a: 1, b: 'two words', c: false, d: 'x' });
  // Inside a list item the embed stays in the item
  assert.match(md.block('- one\n\n  {{diagram:x-b}}\n\n- two'), /<li><p>one<\/p>\n<div class="sd-embed sd-diagram" data-diagram="x-b"><\/div><\/li>/);
});

test('markdown: embeds inside code are left alone', () => {
  const facts = new Map([['f1', { id: 'f1', value: '24.72 billion', unit: 'transactions', source: 'NPCI', checked: '2026-12-23' }]]);
  const md = createMarkdown({ facts });
  const html = md.block('```text\n{{diagram:in-fence}}\n{{fact:f1}}\n```\nInline `{{fact:f1}}` and {{fact:f1}}.');
  assert.match(html, /<code>\{\{diagram:in-fence\}\}\n\{\{fact:f1\}\}<\/code>/);
  assert.match(html, /<code>\{\{fact:f1\}\}<\/code> and <span class="sd-fact" data-fact="f1"><strong>24\.72 billion transactions<\/strong>/);
  assert.ok(!md.refs.diagrams.has('in-fence'));
});

test('markdown: facts, lesson links and terms resolve; missing ones are marked', () => {
  const md = createMarkdown({
    facts: new Map([['f1', { value: '72.5 million', unit: 'viewers', period: 'FY26', source: 'JioStar', checked: '2026-12-23' }]]),
    lessons: new Map([['m03-l4', { num: '3.4', title: 'Caching patterns', module: 'm03' }]]),
    terms: new Map([['qps', { term: 'QPS' }]]),
  });
  const html = md.inline('{{fact:f1}} {{lesson:m03-l4}} {{term:qps}} {{fact:nope}} {{lesson:m99-l1}}');
  assert.match(html, /<strong>72\.5 million viewers<\/strong> \(FY26\) <span class="sd-fact-src">\(JioStar, checked 2026-12-23\)<\/span>/);
  assert.match(html, /<a class="sd-xref" href="#\/learn\/m03\/m03-l4">3\.4 Caching patterns<\/a>/);
  assert.match(html, /<a class="sd-term" href="#\/glossary\/qps">QPS<\/a>/);
  assert.match(html, /class="sd-fact sd-missing" data-fact="nope"/);
  assert.match(html, /class="sd-xref sd-missing"/);
});

test('markdown: tables are wrapped, links get rel, headings get unique ids, rev-hide blocks', () => {
  const md = createMarkdown({});
  const t = md.block('| A | B |\n|:--|--:|\n| 1 | 2 |');
  assert.match(t, /^<div class="table-wrap" tabindex="0"><table><thead><tr><th style="text-align:left">A<\/th><th style="text-align:right">B<\/th>/);
  const l = md.block('[docs](https://valkey.io/topics/lru-cache/) and [route](#/learn/m03)');
  assert.match(l, /<a href="https:\/\/valkey\.io\/topics\/lru-cache\/" target="_blank" rel="noopener noreferrer" class="ext">docs<\/a>/);
  assert.match(l, /<a href="#\/learn\/m03">route<\/a>/);
  const h = md.block('### Where caches live\n\ntext\n\n### Where caches live');
  assert.match(h, /<h3 id="where-caches-live">/);
  assert.match(h, /<h3 id="where-caches-live-2">/);
  const r = md.block('::: rev-hide\nLong **detail**\n:::\nAfter *it*.');
  assert.match(r, /<div class="rev-hide"><p>Long <strong>detail<\/strong><\/p>\n<\/div><p>After <em>it<\/em>\.<\/p>/);
  assert.match(md.block('::: rev-hide\nNever closed'), /<\/div>/, 'an unclosed block is closed');
  assert.equal(textOf('<p>A &amp; <b>B</b></p>'), 'A & B');
});

// ---------------------------------------------------------------- loading
test('content: the fixture loads without issues and builds COURSE', () => {
  const L = loadContent({ root: FIXTURE });
  assert.deepEqual(L.issues, []);
  assert.equal(L.root, FIXTURE);
  const C = L.course;
  assert.equal(C.meta.counts.sessions, 6);
  assert.equal(C.meta.counts.lessons, 4);
  assert.equal(C.meta.counts.walkthroughs, 1);
  assert.equal(C.meta.counts.mc, 1);
  assert.equal(C.meta.counts.cards, 8);
  assert.match(C.lessons['m01-l1'].simple, /^<p>Divide/);
  assert.match(C.lessons['m01-l1'].how, /data-diagram="m01-l1-path"/);
  assert.equal(C.lessons['m01-l1'].quick[0].q, 'Average QPS for 8.64 million requests a day?');
  assert.match(C.lessons['m01-l3'].design.levels.senior, /<p>/);
  assert.equal(C.lessons['m01-l3'].design.rubric.api.four, 'Both endpoints with status codes');
  const hello = C.lessons['m01-l1'].example.tabs.find((t) => t.id === 'hello');
  assert.match(hello.code, /public class Hello/);
  assert.equal(hello.recorded.stale, false);
  assert.equal(C.lessons['m02-l1'].example.recorded.summary, 'Tests run: 3, Failures: 0, Errors: 0, Skipped: 0');
  assert.ok(C.lessons['m02-l1'].example.files[0].code.includes('final class LruCache'));
  assert.deepEqual(C.labs['m01-lab'].fileList, ['labs/m01-fixture-lab/README.md', 'labs/m01-fixture-lab/expected-output.txt', 'labs/m01-fixture-lab/starter/estimates.csv', 'labs/m01-fixture-lab/verify.ps1', 'labs/m01-fixture-lab/verify.sh']);
  assert.ok(C.files['labs/mc/01-lru-cache/PROMPT.md']);
  assert.ok(C.search.some((s) => s.k === 'Walkthrough' && s.r === '#/learn/m01/m01-l3'));
  assert.ok(C.search.some((s) => s.k === 'Glossary' && s.t === 'QPS'));
  assert.equal(C.interview.formats[0].id, 'hld-sde2');
  assert.ok(!JSON.stringify(C).includes('"_file"'), 'COURSE has no _file keys');
  assert.ok(L.raw.files[COURSE] && L.raw.banks.questions.length === 3);
});

test('content: the default root is this repository', () => {
  const L = loadContent({ dev: true });
  assert.equal(L.root, ROOT);
  assert.ok(L.course.sessions.length >= 1);
  assert.equal(L.course.meta.dev, true);
});

test('content: lab files honour `files` (paths relative to the root or the lab folder, folders expanded)', () => {
  assert.deepEqual(labFiles({ dir: 'labs/m01-fixture-lab', files: ['starter', 'labs/m01-fixture-lab/verify.sh', 'missing.txt'] }, FIXTURE),
    ['labs/m01-fixture-lab/starter/estimates.csv', 'labs/m01-fixture-lab/verify.sh']);
  assert.ok(!labFiles({ dir: 'labs/mc/01-lru-cache' }, FIXTURE).some((f) => f.includes('/solution/')), 'solution/ is not offered by default');
});

// ---------------------------------------------------------------- hashes and layout
test('tabSha is stable (a change would mark every recording stale)', () => {
  const tab = { id: 'x', run: { cmd: 'java X.java' } };
  assert.equal(tabSha(tab, 'class X {}'), 'b28089e56006761d', 'same value as the original { code, commands, run } hash');
  assert.equal(tabSha(tab, 'class X {}', 'abc'), '3b786746099b2b2a');
  assert.equal(tabSha({ code: 'echo hi', commands: [{ cmd: 'ls' }] }), tabSha({ code: 'echo hi', commands: [{ cmd: 'ls' }] }));
  assert.notEqual(tabSha(tab, 'class X {}'), tabSha(tab, 'class X { }'));
});

test('exampleSha covers the copied folder; runSha covers the solution folder', () => {
  const root = copyFixture();
  try {
    const tab = { id: 'hello', source: 'examples/m01/l1/hello/Hello.java', run: { cmd: 'java Hello.java', compare: 'digits' } };
    const before = exampleSha(tab, root);
    assert.equal(before, exampleSha(tab, FIXTURE), 'independent of where the root is');
    const digest = folderDigest('examples/m01/l1/hello', root);
    fs.writeFileSync(file(root, 'examples/m01/l1/hello/NOTES.md'), 'docs do not count\n');
    assert.equal(folderDigest('examples/m01/l1/hello', root), digest, 'Markdown files are not part of the digest');
    fs.writeFileSync(file(root, 'examples/m01/l1/hello/greeting.txt'), 'another team\n');
    assert.notEqual(exampleSha(tab, root), before, 'a helper file change makes the recording stale');
    const run = { cmd: './mvnw -q -B verify', cwd: 'labs/mc/01-lru-cache/solution' };
    const r1 = runSha(run, root);
    fs.appendFileSync(file(root, 'labs/mc/01-lru-cache/solution/src/main/java/example/sangam/lru/LruCache.java'), '\n');
    assert.notEqual(runSha(run, root), r1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('exampleLayout: the example folder is copied; cwd is relative to the copy, the source or the repository', () => {
  assert.deepEqual(exampleLayout({ source: 'examples/m01/l1/hello/Hello.java', run: { cmd: 'x' } }, FIXTURE), { copyDir: 'examples/m01/l1/hello', runDir: '' });
  assert.deepEqual(exampleLayout({ run: { cmd: 'x', cwd: 'labs/mc/01-lru-cache/solution' } }, FIXTURE), { copyDir: 'labs/mc/01-lru-cache/solution', runDir: '' });
  assert.deepEqual(exampleLayout({ source: 'labs/mc/01-lru-cache/solution/src/main/java/example/sangam/lru/LruCache.java', run: { cmd: './mvnw verify', cwd: 'solution' } }, FIXTURE),
    { copyDir: 'labs/mc/01-lru-cache', runDir: 'solution' });
  assert.match(exampleLayout({ source: 'examples/m01/l1/hello/Hello.java', run: { cmd: 'x', cwd: 'nowhere' } }, FIXTURE).error, /is not a folder/);
  assert.match(exampleLayout({ run: { cmd: 'x', cwd: 'src/content' } }, FIXTURE).error, /outside examples\/ and labs\//);
  assert.deepEqual(exampleLayout({ commands: [{ cmd: 'ls' }] }, FIXTURE), { copyDir: null, runDir: '' });
});

// ---------------------------------------------------------------- the fixture is clean
test('validator: the fixture course validates clean (no errors, no warnings) in full and dev mode', () => {
  for (const dev of [false, true]) {
    const issues = validate(loadContent({ dev, root: FIXTURE }), { dev });
    assert.deepEqual(issues, [], show(issues));
  }
});

test('validator: CLI exit codes, --only and --json', () => {
  const ok = spawnSync(process.execPath, ['tools/validate.mjs', '--root', FIXTURE], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /no errors, no warnings/);
  const root = copyFixture();
  try {
    edit(root, L1, (d) => { delete d.mistakes; });
    edit(root, L2, (d) => { d.label = 'Optional'; });
    const bad = spawnSync(process.execPath, ['tools/validate.mjs', '--root', root, '--json', '--only', 'm01-l1'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(bad.status, 1);
    const issues = JSON.parse(bad.stdout);
    assert.ok(issues.length >= 1 && issues.every((i) => i.file === L1), 'only m01-l1 issues are reported');
    assert.ok(issues.some((i) => /mistakes/.test(i.msg)));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
  assert.ok(matchesOnly('m03', { id: 'm03-l4' }) && matchesOnly('m03-l4', { id: 'm03-l4-hld' }) && matchesOnly('l4.yaml', { file: 'src/content/m03/l4.yaml' }));
  assert.ok(!matchesOnly('m03-l4', { id: 'm03-l5' }));
});

test('validator: the real course loads; pages not written yet are warnings in --dev and errors in full builds', () => {
  const t0 = Date.now();
  const dev = validate(loadContent({ dev: true }), { dev: true });
  // The target is under 5 s with warm diagram renders; this bound only catches a hang (first renders are slower).
  assert.ok(Date.now() - t0 < 20000, 'the whole course validates in seconds');
  assert.ok(!dev.some((i) => i.rule === 'validator'), show(dev.filter((i) => i.rule === 'validator')));
  for (const i of dev.filter((x) => x.rule === 'missing')) assert.equal(i.level, 'warn', `${i.file}: ${i.msg}`);
  for (const i of validate(loadContent({ dev: false }), { dev: false }).filter((x) => x.rule === 'missing')) assert.equal(i.level, 'error', `${i.file}: ${i.msg}`);
  assert.equal(DEFAULT_PROFILE.sessions, 90);
});

// ---------------------------------------------------------------- every rule fires on a broken copy
const CASES = [
  // Lesson anatomy (AUTHORING §3–§5)
  ['anatomy: a missing part', (r) => edit(r, L1, (d) => { delete d.mistakes; }), { rule: 'anatomy', file: L1, msg: /^mistakes: missing/ }],
  ['anatomy: mistakes 3–6', (r) => edit(r, L1, (d) => { d.mistakes = d.mistakes.slice(0, 2); }), { rule: 'anatomy', msg: /mistakes: 2 items; a lesson has 3–6/ }],
  ['anatomy: exactly 2 follow-ups', (r) => edit(r, L1, (d) => { d.interview.followups.pop(); }), { msg: /interview\.followups: 1 follow-up; give exactly 2/ }],
  ['anatomy: 2–4 cards', (r) => edit(r, L1, (d) => { d.recall.cards = d.recall.cards.slice(0, 1); }), { msg: /recall\.cards: 1 card; a lesson has 2–4 flashcards/ }],
  ['cards: a flashcard without a side', (r) => edit(r, L1, (d) => { delete d.recall.cards[1].back; }), { rule: 'cards', msg: /recall\.cards\[1\]\.back: missing: a flashcard needs both sides/ }],
  ['anatomy: exactly 3 quick questions', (r) => edit(r, L1, (d) => { d.quick.pop(); }), { msg: /quick: 2 questions; quick .* has exactly 3/ }],
  ['anatomy: 1–3 references', (r) => edit(r, L1, (d) => { d.references = [1, 2, 3, 4].map(() => ({ ...d.references[0] })); }), { msg: /references: 4 references; a lesson lists 1–3/ }],
  ['anatomy: 1–4 try-it tasks', (r) => edit(r, L1, (d) => { d.tryit = [0, 1, 2, 3, 4].map((i) => ({ ...d.tryit[0], id: `t${i}` })); }), { msg: /tryit: 5 questions; tryit .* has at most 4/ }],
  ['anatomy: analogy limit', (r) => edit(r, L1, (d) => { delete d.analogy.limit; }), { msg: /analogy\.limit: missing/ }],
  ['anatomy: minutes match course.yaml', (r) => edit(r, L1, (d) => { d.minutes = 60; }), { msg: /minutes: 60; course\.yaml gives m01-l1 30 minutes/ }],
  ['anatomy: label values', (r) => edit(r, L1, (d) => { d.label = 'Optional'; }), { msg: /label: "Optional"; use one of "Core", "High priority", "Good to know"/ }],
  ['anatomy: kind matches course.yaml', (r) => edit(r, L1, (d) => { d.kind = 'walkthrough'; }), { msg: /kind: "walkthrough"; course\.yaml lists m01-l1 as kind: concept/ }],
  ['ids: the id matches the file name', (r) => edit(r, L1, (d) => { d.id = 'm01-l9'; }), { rule: 'ids', msg: /id: "m01-l9" does not match the file name/ }],
  ['anatomy: num is a quoted string that matches', (r) => edit(r, L1, (d) => { d.num = 1.1; }), { msg: /num: write it as a quoted string/ }],
  ['refs: prerequisites exist', (r) => edit(r, L2, (d) => { d.prereqs = ['m09-l1']; }), { rule: 'refs', msg: /prereqs\[0\]: "m09-l1" is not a lesson id/ }],
  ['order: parts in the B4 order (warning)', (r) => edit(r, L1, (d) => { const { quick, ...rest } = d; return { quick, ...rest }; }), { level: 'warn', rule: 'order', msg: /parts are out of order/ }],
  ['anatomy: title differs from course.yaml (warning)', (r) => edit(r, L1, (d) => { d.title = 'Something else'; }), { level: 'warn', msg: /title: "Something else" differs from course\.yaml/ }],
  ['fields: unknown fields with a suggestion (warning)', (r) => edit(r, L1, (d) => { d.mistake = d.mistakes; }), { level: 'warn', rule: 'fields', msg: /^mistake: unknown field \(did you mean mistakes\?\); the build ignores it/ }],
  ['fields: unknown design and tab fields (warning)', (r) => { edit(r, L3, (d) => { d.design.tradeoff = 'x'; }); edit(r, L1, (d) => { d.example.tabs[0].run.cwdir = '.'; }); }, { level: 'warn', rule: 'fields', msg: /design\.tradeoff: unknown field \(did you mean tradeoffs\?\)/ }],
  ['length: word counts when enabled (warning)', (r) => edit(r, PROFILE, (d) => { d.words = true; }), { level: 'warn', rule: 'length', msg: /how: about \d+ words; a 30-minute lesson has about 800–1,300/ }],
  // Examples
  ['examples: a runnable tab needs a recording', (r) => fs.rmSync(file(r, 'generated/examples/m01-l1.json')), { rule: 'examples', msg: /example\.tabs\[0\] \(hello\): no recorded output: run node tools\/run-examples\.mjs --only m01-l1/ }],
  ['examples: a stale recording', (r) => replaceIn(r, 'examples/m01/l1/hello/Hello.java', 'Average reads', 'Mean reads'), { rule: 'examples', msg: /hello\): the recording is out of date/ }],
  ['examples: a failed recorded run', (r) => { const f = file(r, 'generated/examples/m01-l2.json'); const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.sum.exitCode = 1; fs.writeFileSync(f, JSON.stringify(j)); }, { msg: /the recorded run exited with 1 \(expected 0\)/ }],
  ['examples: illustrative tabs explain why', (r) => edit(r, L2, (d) => { delete d.example.tabs[1].note; }), { msg: /example\.tabs\[1\] \(compose\)\.note: an illustrative tab says in note why/ }],
  ['examples: config tabs name a runnable tab', (r) => edit(r, L1, (d) => { d.example.tabs[1].usedBy = 'compose'; }), { msg: /usedBy: "compose" is not a tab on this page/ }],
  ['examples: every tab is runnable, illustrative or config', (r) => edit(r, L2, (d) => { delete d.example.tabs[1].status; }), { msg: /is neither runnable nor labelled/ }],
  ['examples: sources exist', (r) => edit(r, L1, (d) => { d.example.tabs[0].source = 'examples/m01/l1/hello/Missing.java'; }), { rule: 'examples', msg: /source: file not found: examples\/m01\/l1\/hello\/Missing\.java/ }],
  ['examples: compare modes', (r) => edit(r, L1, (d) => { d.example.tabs[0].run.compare = 'fuzzy'; }), { msg: /run\.compare: "fuzzy" is not one of/ }],
  ['examples: 1–4 tabs', (r) => edit(r, L2, (d) => { d.example.tabs = []; }), { msg: /example\.tabs: 0 tabs; a worked example has 1–4 tabs/ }],
  ['examples: orphan recordings (warning)', (r) => { const f = file(r, 'generated/examples/m01-l1.json'); const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.gone = j.hello; fs.writeFileSync(f, JSON.stringify(j)); }, { level: 'warn', msg: /recorded output for "gone", which is no longer a runnable tab/ }],
  // Walkthrough (A13)
  ['walkthrough: requirements', (r) => edit(r, L3, (d) => { delete d.design.requirements; }), { rule: 'walkthrough', msg: /design\.requirements: missing/ }],
  ['walkthrough: estimates need inputs or a preset', (r) => edit(r, L3, (d) => { delete d.design.estimates.preset; }), { rule: 'walkthrough', msg: /design\.estimates: needs inputs/ }],
  ['walkthrough: estimates need expect', (r) => edit(r, L3, (d) => { delete d.design.estimates.expect; }), { msg: /design\.estimates\.expect: missing/ }],
  ['walkthrough: api', (r) => edit(r, L3, (d) => { d.design.api = ''; }), { msg: /design\.api: missing/ }],
  ['walkthrough: data model', (r) => edit(r, L3, (d) => { delete d.design.data; }), { msg: /design\.data: missing/ }],
  ['walkthrough: diagram exists', (r) => edit(r, L3, (d) => { d.design.diagram = 'm01-l3-nope'; }), { rule: 'refs', msg: /design\.diagram: "m01-l3-nope" is not a diagram id/ }],
  ['walkthrough: diagram is kind arch', (r) => edit(r, L3, (d) => { d.design.diagram = 'm02-l1-class'; }), { rule: 'refs', msg: /is a class diagram; this needs kind: arch/ }],
  ['walkthrough: at least two deep dives', (r) => edit(r, L3, (d) => { d.design.deepdives.pop(); }), { msg: /design\.deepdives: 1 deep dive; a walkthrough has 2–3/ }],
  ['walkthrough: failures', (r) => edit(r, L3, (d) => { delete d.design.failures; }), { msg: /design\.failures: missing: failure handling/ }],
  ['walkthrough: trade-offs', (r) => edit(r, L3, (d) => { delete d.design.tradeoffs; }), { msg: /design\.tradeoffs: missing/ }],
  ['walkthrough: SDE-1, SDE-2 and senior expectations', (r) => edit(r, L3, (d) => { delete d.design.levels.senior; }), { msg: /design\.levels\.senior: missing/ }],
  ['walkthrough: example.sde2 and senior', (r) => edit(r, L3, (d) => { delete d.example.senior; }), { msg: /example\.senior: missing/ }],
  ['walkthrough: the first try-it is a design task', (r) => edit(r, L3, (d) => { d.tryit.reverse(); }), { msg: /tryit\[0\]: the first Try it task of a walkthrough is type: design/ }],
  ['walkthrough: assist value', (r) => edit(r, L3, (d) => { d.assist = 'guided'; }), { msg: /assist: "guided"; use worked/ }],
  ['walkthrough: assist partial needs a learner deep dive', (r) => edit(r, L3, (d) => { d.assist = 'partial'; }), { msg: /assist: partial pages ask the learner to complete at least one deep dive/ }],
  ['walkthrough: assist follows the module (warning)', (r) => edit(r, L3, (d) => { d.assist = 'independent'; }), { level: 'warn', msg: /help fades by module: m01 walkthroughs are worked/ }],
  ['rubric: eight dimensions with two and four', (r) => edit(r, L3, (d) => { delete d.design.rubric.communication; d.design.rubric.api = { two: 'x' }; }), { rule: 'rubric', msg: /design\.rubric\.communication: missing/ }],
  ['rubric: four is required', (r) => edit(r, L3, (d) => { d.design.rubric.api = { two: 'x' }; }), { rule: 'rubric', msg: /design\.rubric\.api\.four: missing/ }],
  ['walkthrough: continues points at a walkthrough', (r) => edit(r, L3, (d) => { d.continues = 'm01-l1'; }), { rule: 'refs', msg: /continues: "m01-l1" is not a walkthrough/ }],
  // Estimates (A13)
  ['estimates: expect values are recomputed (2%)', (r) => edit(r, L3, (d) => { d.design.estimates.expect.peakReadQps = 500; }), { rule: 'estimates', msg: /design\.estimates\.expect\.peakReadQps: the page expects 500 but the estimator computes 347\.222/ }],
  ['estimates: unknown output names', (r) => edit(r, L3, (d) => { d.design.estimates.expect.peakQPS = 350; }), { rule: 'estimates', msg: /"peakQPS" is not an estimator output/ }],
  ['estimates: expect values are numbers', (r) => edit(r, L3, (d) => { d.design.estimates.expect.servers = '2 servers'; }), { rule: 'estimates', msg: /must be a plain number/ }],
  ['estimates: prompt estimates are recomputed', (r) => edit(r, 'src/content/interview/prompts.yaml', (d) => { d[0].estimate.expect.peakQps = 120; }), { rule: 'estimates', id: 'pr-fixture-otp', msg: /expects 120 but the estimator computes 185\.185/ }],
  ['estimates: estimate questions name an output', (r) => edit(r, M1, (d) => { d.quiz[7].ask = 'peakTraffic'; }), { rule: 'estimates', msg: /quiz\[7\] \(m01-q08\)\.ask: "peakTraffic" is not an estimator output/ }],
  ['estimates: presets exist', (r) => edit(r, L3, (d) => { d.design.estimates.preset = 'nope'; }), { rule: 'estimates', msg: /design\.estimates\.preset: "nope" is not a preset/ }],
  ['estimates: unknown input names (warning)', (r) => edit(r, 'src/content/interview/prompts.yaml', (d) => { d[0].estimate.inputs.peakfactor = 4; }), { level: 'warn', rule: 'estimates', msg: /"peakfactor" is not an estimator input/ }],
  ['estimates: without the estimator, one warning and name checks', (r) => { fs.rmSync(file(r, 'src/shared/estimator.js')); edit(r, L3, (d) => { d.design.estimates.expect.peakQPS = 1; }); }, { rule: 'estimates', msg: /"peakQPS" is not an estimator output \(MODELS\.md §2/ }],
  ['estimates: the missing-estimator warning', (r) => fs.rmSync(file(r, 'src/shared/estimator.js')), { level: 'warn', rule: 'estimates', file: 'src/shared/estimator.js', msg: /not recomputed/ }],
  // Machine coding (AUTHORING §5)
  ['mc: problem matches the table', (r) => edit(r, MC, (d) => { d.mc.problem = 'mc02'; }), { rule: 'mc', msg: /mc\.problem: "mc02" is not in the machine-coding table/ }],
  ['mc: dir matches the table', (r) => edit(r, MC, (d) => { d.mc.dir = 'labs/mc/01-lru'; }), { rule: 'mc', msg: /mc\.dir: "labs\/mc\/01-lru" should be labs\/mc\/01-lru-cache/ }],
  ['mc: folder files', (r) => fs.rmSync(file(r, 'labs/mc/01-lru-cache/RUBRIC.md')), { rule: 'mc', msg: /labs\/mc\/01-lru-cache\/RUBRIC\.md is missing/ }],
  ['mc: starter folder', (r) => fs.rmSync(file(r, 'labs/mc/01-lru-cache/starter'), { recursive: true }), { rule: 'mc', msg: /starter\/ is missing/ }],
  ['mc: example files exist', (r) => edit(r, MC, (d) => { d.example.files[0].path = 'labs/mc/01-lru-cache/solution/Nope.java'; }), { rule: 'mc', msg: /example\.files\[0\]\.path: solution file not found/ }],
  ['mc: class and sequence diagrams', (r) => edit(r, MC, (d) => { d.how.diagrams.reverse(); }), { rule: 'refs', msg: /how\.diagrams\[0\]: "m02-l1-seq" is a seq diagram; this needs kind: class/ }],
  ['mc: the first try-it is code', (r) => edit(r, MC, (d) => { d.tryit.reverse(); }), { rule: 'mc', msg: /tryit\[0\]: the first Try it task of a machine-coding page is type: code/ }],
  ['mc: the solution run has a recording', (r) => fs.rmSync(file(r, 'generated/examples/m02-l1.json')), { rule: 'examples', msg: /example\.run: no recorded test output/ }],
  ['mc: concurrency analysis for shared state', (r) => edit(r, MC, (d) => { delete d.how.concurrency; }), { rule: 'mc', msg: /how\.concurrency: missing: the thread-safety analysis/ }],
  ['mc: timebox', (r) => edit(r, MC, (d) => { d.mc.timebox = 45; }), { rule: 'mc', msg: /mc\.timebox: 45; the timed build is 60 minutes/ }],
  ['mc: expected summary matches the recorded run (warning)', (r) => edit(r, MC, (d) => { d.tryit[0].expect = 'Tests run: 12, Failures: 0, Errors: 0'; }), { level: 'warn', msg: /says "Tests run: 12.*recorded solution run reports "Tests run: 3/ }],
  ['mc: the starter has a failing test (warning)', (r) => fs.rmSync(file(r, 'labs/mc/01-lru-cache/starter/src/test'), { recursive: true }), { level: 'warn', rule: 'mc', msg: /starter\/ has no \*Test\.java/ }],
  ['mc: mvnw is executable (warning)', (r) => fs.chmodSync(file(r, 'labs/mc/01-lru-cache/solution/mvnw'), 0o644), { level: 'warn', msg: /mvnw is not executable/ }],
  // Questions (AUTHORING §6)
  ['questions: single has exactly one correct', (r) => edit(r, L1, (d) => { d.tryit[0].options[1].correct = true; }), { rule: 'questions', msg: /tryit\[0\] \(t1\)\.options: 2 options marked correct; a single question has exactly one/ }],
  ['questions: multi has two or more correct', (r) => edit(r, L1, (d) => { delete d.quick[2].options[1].correct; }), { rule: 'questions', msg: /quick\[2\] \(q3\)\.options: 1 option marked correct; a multi question has two or more/ }],
  ['questions: every option has why', (r) => edit(r, L1, (d) => { delete d.quick[0].options[1].why; }), { rule: 'questions', msg: /quick\[0\] \(q1\)\.options\[1\]\.why: missing: every option says why/ }],
  ['questions: order has 3 or more items', (r) => edit(r, M1, (d) => { d.quiz[3].items = d.quiz[3].items.slice(0, 2); }), { msg: /quiz\[3\] \(m01-q04\)\.items: needs at least 3 items/ }],
  ['questions: match has 3 or more pairs', (r) => edit(r, M1, (d) => { d.quiz[4].pairs.pop(); }), { msg: /quiz\[4\] \(m01-q05\)\.pairs: needs at least 3 pairs/ }],
  ['questions: text needs accept or a pattern that compiles', (r) => edit(r, L1, (d) => { delete d.quick[1].accept; d.quick[1].pattern = '(peak'; }), { msg: /quick\[1\] \(q2\)\.pattern: does not compile as a JavaScript regex/ }],
  ['questions: text needs accept', (r) => edit(r, L1, (d) => { delete d.quick[1].accept; }), { msg: /quick\[1\] \(q2\)\.accept: needs accept/ }],
  ['questions: number needs answer and tolerance', (r) => edit(r, L1, (d) => { delete d.tryit[1].tolerance; }), { msg: /tryit\[1\] \(t2\)\.tolerance: needs/ }],
  ['questions: number answer is a number', (r) => edit(r, L1, (d) => { d.tryit[1].answer = 'about 230'; }), { msg: /tryit\[1\] \(t2\)\.answer: must be a number/ }],
  ['questions: estimate needs ask', (r) => edit(r, M1, (d) => { delete d.quiz[7].ask; }), { msg: /quiz\[7\] \(m01-q08\)\.ask: missing/ }],
  ['questions: open needs model and checklist', (r) => edit(r, L2, (d) => { delete d.tryit[0].model; }), { msg: /tryit\[0\] \(t1\)\.model: missing: the model answer/ }],
  ['questions: design needs a checklist', (r) => edit(r, L3, (d) => { delete d.tryit[0].checklist; }), { msg: /tryit\[0\] \(t1\)\.checklist: missing/ }],
  ['questions: code needs expect and an existing starter', (r) => edit(r, MC, (d) => { delete d.tryit[0].expect; d.tryit[0].starter = 'labs/mc/nope'; }), { msg: /tryit\[0\] \(t1\)\.expect: missing/ }],
  ['questions: code starter exists', (r) => edit(r, MC, (d) => { d.tryit[0].starter = 'labs/mc/nope'; }), { msg: /tryit\[0\] \(t1\)\.starter: labs\/mc\/nope does not exist/ }],
  ['questions: ids unique within a page', (r) => edit(r, L1, (d) => { d.quick[1].id = 'q1'; }), { msg: /quick\[1\] \(q1\)\.id: duplicate question id "q1" in this page/ }],
  ['questions: known types', (r) => edit(r, L1, (d) => { d.quick[1].type = 'essay'; }), { msg: /quick\[1\] \(q2\)\.type: "essay" is not one of/ }],
  ['questions: task hints', (r) => edit(r, L1, (d) => { d.tryit[0].task = 'guess'; }), { msg: /tryit\[0\] \(t1\)\.task: "guess" is not one of/ }],
  ['module quiz: 10–15 questions', (r) => edit(r, M1, (d) => { d.quiz.pop(); }), { msg: /quiz: 9 questions; the module quiz \(10–15 questions\) needs at least 10/ }],
  ['module quiz: at least two non-single types', (r) => edit(r, M2, (d) => { d.quiz = d.quiz.map((q, i) => ({ id: `m02-q${i}`, type: 'single', q: 'Which?', options: [{ text: 'A', correct: true, why: 'Because.' }, { text: 'B', why: 'Not.' }] })); }), { rule: 'questions', msg: /quiz: uses only single besides single; mix in at least two other types/ }],
  ['review quiz: at least 8', (r) => edit(r, REV, (d) => { d.quiz.pop(); }), { msg: /quiz: 7 questions; the review quiz .* needs at least 8/ }],
  ['checkpoint test: at least 10', (r) => edit(r, CK, (d) => { d.test.questions.pop(); }), { msg: /test\.questions: 9 questions; the checkpoint test .* needs at least 10/ }],
  // Modules
  ['module: objectives 4–7', (r) => edit(r, M1, (d) => { d.objectives = d.objectives.slice(0, 3); }), { rule: 'module', msg: /objectives: 3 objectives; "By the end of this module you can" has 4–7 items/ }],
  ['module: cheat-sheet ids exist', (r) => edit(r, M1, (d) => { d.cheatsheets = ['cs-nope']; }), { rule: 'refs', msg: /cheatsheets\[0\]: "cs-nope" is not a cheat-sheet id/ }],
  ['module: 2–5 references', (r) => edit(r, M1, (d) => { d.references = d.references.slice(0, 1); }), { msg: /references: 1 reference; a module ends with 2–5/ }],
  ['module: relies for the LLD-first module', (r) => edit(r, PROFILE, (d) => { d.relies = { m02: 2 }; }), { rule: 'module', msg: /relies: missing; m02 lists the 2 earlier lessons/ }],
  // Sessions (course.yaml)
  ['sessions: every session is 60 minutes', (r) => edit(r, COURSE, (d) => { d.sessions[2].minutes = 45; }), { rule: 'sessions', msg: /sessions\[2\] \(s03\)\.minutes: 45; every session is 60 minutes/ }],
  ['sessions: two 30-minute lessons per shared session', (r) => edit(r, COURSE, (d) => { d.sessions[0].items = ['m01-l1']; d.sessions[1].items = ['m01-l3', 'm01-l2']; }), { rule: 'sessions', msg: /sessions\[0\] \(s01\)\.items: lesson minutes add up to 30/ }],
  ['sessions: items exist', (r) => edit(r, COURSE, (d) => { d.sessions[2].items = ['m01-lab2']; }), { rule: 'sessions', msg: /"m01-lab2" is not a lesson, lab, review or checkpoint in course\.yaml/ }],
  ['sessions: every lesson in exactly one session', (r) => edit(r, COURSE, (d) => { d.sessions[4].items = ['m02-l1', 'm01-l1']; }), { rule: 'sessions', msg: /"m01-l1" appears in 2 sessions \(s01, s05\)/ }],
  ['sessions: orders are permutations', (r) => edit(r, COURSE, (d) => { d.orders.lldFirst = ['s01', 's01', 's02', 's03', 's04']; }), { rule: 'sessions', msg: /orders\.lldFirst: must be a permutation of all 6 sessions; duplicates: s01; missing: s05, s06/ }],
  ['sessions: session count from the profile', (r) => edit(r, PROFILE, (d) => { d.sessions = 7; }), { rule: 'sessions', msg: /sessions: 6 sessions; the course has 7/ }],
  ['sessions: phase sizes from the brief', (r) => edit(r, PROFILE, (d) => { d.phases = [5]; }), { rule: 'sessions', msg: /phases\[0\] \(p1\)\.sessions: 6 sessions; BRIEF A5 gives phase 1 5 sessions/ }],
  ['sessions: session kinds mix', (r) => edit(r, PROFILE, (d) => { d.sessionKinds.lab = 2; }), { rule: 'sessions', msg: /1 lab session; BRIEF A5 has 2/ }],
  ['sessions: the session kind matches its items', (r) => edit(r, COURSE, (d) => { d.sessions[1].kind = 'lesson'; }), { rule: 'sessions', msg: /"m01-l3" is a walkthrough page, but this is a lesson session/ }],
  ['sessions: paces', (r) => edit(r, COURSE, (d) => { d.paces.standard.sun = 3; }), { rule: 'sessions', msg: /paces\.standard: 10 sessions a week; BRIEF A5 says 9/ }],
  // Ids
  ['ids: unique across kinds', (r) => edit(r, 'src/content/reference/glossary.yaml', (d) => { d[2].id = 'm01-l1'; }), { rule: 'ids', msg: /duplicate id "m01-l1": this glossary term has the same id as the lesson/ }],
  ['ids: diagram ids unique across files', (r) => edit(r, L2, (d) => { d.diagrams = [{ id: 'm01-l1-path', kind: 'bars', title: 'Copy', alt: 'A copy.' }]; }), { rule: 'ids', msg: /duplicate id "m01-l1-path": this diagram has the same id as the diagram in src\/content\/m01\/l1\.yaml/ }],
  ['ids: presets unique', (r) => edit(r, L1, (d) => { d.presets = [{ id: 'fixture-link', title: 'Again', inputs: { dau: 1 } }]; }), { rule: 'ids', msg: /duplicate id "fixture-link"/ }],
  ['ids: lower case with hyphens', (r) => edit(r, QS, (d) => { d[0].id = 'iq-Fixture_Peak'; }), { rule: 'ids', msg: /"iq-Fixture_Peak" must be lower case letters, digits and hyphens/ }],
  // Embeds
  ['embeds: diagrams resolve', (r) => replaceIn(r, L1, '{{diagram:m01-l1-path}}', '{{diagram:m01-l1-nope}}\n\n  {{diagram:m01-l1-path}}'), { rule: 'embeds', msg: /\{\{diagram:m01-l1-nope\}\}: no diagram with this id/ }],
  ['embeds: widget names', (r) => replaceIn(r, L1, '{{widget:estimator preset=fixture-link}}', '{{widget:cache-simulator}}'), { rule: 'embeds', msg: /\{\{widget:cache-simulator\}\}: unknown widget/ }],
  ['embeds: estimator presets', (r) => replaceIn(r, L1, '{{widget:estimator preset=fixture-link}}', '{{widget:estimator preset=nope}}'), { rule: 'embeds', msg: /"nope" is not a preset/ }],
  ['embeds: facts resolve', (r) => replaceIn(r, L1, '{{fact:fixture-upi-volume}}', '{{fact:upi-nope}}'), { rule: 'embeds', msg: /\{\{fact:upi-nope\}\}: no fact with this id/ }],
  ['embeds: missing facts are warnings in --dev', (r) => replaceIn(r, L1, '{{fact:fixture-upi-volume}}', '{{fact:upi-nope}}'), { level: 'warn', rule: 'embeds', msg: /an error in a full build/ }, { dev: true }],
  ['embeds: lesson links resolve', (r) => replaceIn(r, L1, '{{lesson:m01-l2}}', '{{lesson:m09-l1}}'), { rule: 'embeds', msg: /\{\{lesson:m09-l1\}\}: not a lesson id/ }],
  ['embeds: glossary terms resolve', (r) => replaceIn(r, L1, '{{term:qps}}', '{{term:rps}}'), { rule: 'embeds', msg: /\{\{term:rps\}\}: no glossary term with this id/ }],
  ['embeds: block embeds sit on a line of their own', (r) => replaceIn(r, L1, '  {{diagram:m01-l1-path}}', '  See {{diagram:m01-l1-path}} here.'), { rule: 'embeds', msg: /works only on a line of its own/ }],
  ['embeds: unknown and malformed embeds', (r) => replaceIn(r, L1, 'Round early', 'Round {{figure:x}} and {{fact: spaced}} early'), { rule: 'embeds', msg: /\{\{figure:x\}\} is not processed: unknown embed/ }],
  ['embeds: module summaries are checked too', (r) => edit(r, M1, (d) => { d.summary += '\n{{fact:upi-nope}}\n'; }), { rule: 'embeds', file: M1, msg: /\{\{fact:upi-nope\}\}: no fact with this id/ }],
  ['embeds: plain-text fields do not process embeds', (r) => edit(r, LAB, (d) => { d.steps[0].title = 'Read {{lesson:m01-l1}}'; }), { rule: 'embeds', msg: /this field is plain text/ }],
  ['embeds: diagrams from another file (warning)', (r) => edit(r, L2, (d) => { d.how += '\n{{diagram:m01-l1-path}}\n'; }), { level: 'warn', rule: 'embeds', msg: /is defined in src\/content\/m01\/l1\.yaml/ }],
  ['links: links are https', (r) => replaceIn(r, L2, 'Compression often', 'See [the guide](http://sangam.example/guide). Compression often'), { rule: 'links', msg: /link to "http:\/\/sangam\.example\/guide": links must be https:\/\/ URLs or #\/ routes/ }],
  ['links: url fields are https', (r) => edit(r, L1, (d) => { d.references[0].url = 'http://docs.oracle.com/'; }), { rule: 'links', msg: /"http:\/\/docs\.oracle\.com\/" must be an https:\/\/ URL/ }],
  ['html: no raw scripts or handlers', (r) => replaceIn(r, L2, 'Compression often', '<script>alert(1)</script> Compression often'), { rule: 'html', msg: /raw <script> in content/ }],
  ['links: images are data URLs', (r) => replaceIn(r, L2, 'Compression often', '![chart](https://sangam.example/chart.png) Compression often'), { rule: 'links', msg: /the page cannot load external images/ }],
  // Diagrams
  ['diagrams: SDDiagram.validate messages', (r) => edit(r, L1, (d) => { d.diagrams[0].edges.push({ from: 'app', to: 'cache' }); }), { rule: 'diagrams', msg: /edge 4 points to missing node "cache" \(SDDiagram\.validate\)/ }],
  ['diagrams: rendering must not throw', (r) => edit(r, L1, (d) => { delete d.diagrams[0].nodes; delete d.diagrams[0].edges; }), { rule: 'diagrams', msg: /render at width 960 threw: arch diagram without nodes/ }],
  ['diagrams: alt and title', (r) => edit(r, L1, (d) => { delete d.diagrams[0].alt; }), { rule: 'diagrams', msg: /diagrams \(m01-l1-path\)\.alt: missing/ }],
  ['diagrams: known kinds', (r) => edit(r, L1, (d) => { d.diagrams[0].kind = 'flow'; }), { rule: 'diagrams', msg: /kind: "flow"; use one of/ }],
  ['diagrams: without the renderer, one warning and field checks', (r) => { fs.rmSync(file(r, 'src/shared/diagram.js')); edit(r, L1, (d) => { delete d.diagrams[0].title; }); }, { rule: 'diagrams', msg: /\.title: missing/ }],
  ['diagrams: the missing-renderer warning', (r) => fs.rmSync(file(r, 'src/shared/diagram.js')), { level: 'warn', rule: 'diagrams', file: 'src/shared/diagram.js', msg: /checked only for id, kind, title and alt/ }],
  ['diagrams: unused specs (warning)', (r) => edit(r, L2, (d) => { d.diagrams = [{ id: 'm01-l2-unused', kind: 'bars', title: 'Unused', alt: 'Not shown.' }]; }), { level: 'warn', rule: 'diagrams', msg: /defined but never shown/ }],
  ['diagrams: ids start with the page id (warning)', (r) => edit(r, L2, (d) => { d.diagrams = [{ id: 'storage-bars', kind: 'bars', title: 'Bars', alt: 'Bars.' }]; d.how += '\n{{diagram:storage-bars}}\n'; }), { level: 'warn', rule: 'diagrams', msg: /id should start with the page id \(m01-l2-…/ }],
  ['diagrams: walkthrough diagrams need ids', (r) => edit(r, L2, (d) => { d.diagrams = [{ kind: 'bars', title: 'No id', alt: 'x' }]; }), { rule: 'diagrams', msg: /a diagram without id/ }],
  ['shared: a renderer that fails to load is named in the warning', (r) => fs.writeFileSync(file(r, 'src/shared/diagram.js'), 'throw new Error("half written");'), { level: 'warn', rule: 'diagrams', msg: /the diagram renderer is there but did not define SDDiagram\.render/ }],
  ['shared: scripts that do not load', (r) => fs.writeFileSync(file(r, 'src/shared/zz-broken.js'), 'this is not javascript ('), { rule: 'shared', file: 'src/shared/zz-broken.js', msg: /does not load as a classic script/ }],
  // Labs (AUTHORING §10)
  ['lab: exactly three failures', (r) => edit(r, LAB, (d) => { d.failures.pop(); }), { rule: 'lab', msg: /failures: 2 failures; a lab lists exactly the 3 most likely failures/ }],
  ['lab: at least one step', (r) => edit(r, LAB, (d) => { d.steps = []; }), { rule: 'lab', msg: /steps: missing: at least one numbered step/ }],
  ['lab: fields present', (r) => edit(r, LAB, (d) => { delete d.memory; }), { rule: 'lab', msg: /memory: missing/ }],
  ['lab: folder files', (r) => fs.rmSync(file(r, 'labs/m01-fixture-lab/verify.ps1')), { rule: 'lab', msg: /labs\/m01-fixture-lab\/verify\.ps1 is missing/ }],
  ['lab: compose labs clean up with down -v', (r) => fs.writeFileSync(file(r, 'labs/m01-fixture-lab/compose.yaml'), 'services: {}\n'), { rule: 'lab', msg: /compose\.yaml exists, so the clean-up ends with docker compose down -v/ }],
  ['lab: code labs ship a solution', (r) => fs.writeFileSync(file(r, 'labs/m01-fixture-lab/starter/Check.java'), 'class Check {}\n'), { rule: 'lab', msg: /solution\/ is missing; labs that involve code ship a solution/ }],
  ['lab: evidence exists (error in full builds)', (r) => fs.rmSync(file(r, 'research/runs/m01-lab.txt')), { rule: 'lab', msg: /evidence: research\/runs\/m01-lab\.txt does not exist yet/ }],
  ['lab: evidence is a warning in --dev', (r) => fs.rmSync(file(r, 'research/runs/m01-lab.txt')), { level: 'warn', rule: 'lab', msg: /evidence: research\/runs\/m01-lab\.txt does not exist yet/ }, { dev: true }],
  ['lab: files entries exist', (r) => edit(r, LAB, (d) => { d.files = ['starter/nope.csv']; }), { rule: 'lab', msg: /files\[0\]: starter\/nope\.csv does not exist/ }],
  // Reviews and checkpoints (AUTHORING §11)
  ['review: mini-round fields', (r) => edit(r, REV, (d) => { delete d.miniround.model; }), { rule: 'review', msg: /miniround\.model: missing/ }],
  ['checkpoint: practical rubric', (r) => edit(r, CK, (d) => { delete d.practical.rubric.hld; }), { rule: 'rubric', msg: /practical\.rubric\.hld: missing/ }],
  ['checkpoint: phase matches the module', (r) => edit(r, CK, (d) => { d.phase = 2; }), { rule: 'checkpoint', msg: /phase: 2; m02 is in phase 1/ }],
  ['checkpoint: test minutes', (r) => edit(r, CK, (d) => { delete d.test.minutes; }), { rule: 'checkpoint', msg: /test\.minutes: missing/ }],
  // Banks (AUTHORING §12)
  ['banks: two follow-ups', (r) => edit(r, QS, (d) => { d[0].followups.pop(); }), { rule: 'banks', msg: /followups: 1 follow-up; give exactly 2/ }],
  ['banks: answer and why', (r) => edit(r, QS, (d) => { delete d[0].why; }), { rule: 'banks', id: 'iq-fixture-peak', msg: /why: missing: why the model answer works/ }],
  ['banks: valid type, level, difficulty, frequency', (r) => edit(r, QS, (d) => { d[0].level = 'L5'; }), { rule: 'banks', msg: /level: "L5"; use one of "SDE-1", "SDE-2", "senior"/ }],
  ['banks: must-include numbers appear exactly once', (r) => edit(r, QS, (d) => { d[1].must = 2; }), { rule: 'banks', msg: /must-include question 2 appears 2 times/ }],
  ['banks: every must-include number is present', (r) => edit(r, QS, (d) => { delete d[0].must; }), { rule: 'banks', msg: /must-include questions missing: 2/ }],
  ['banks: category counts', (r) => edit(r, PROFILE, (d) => { d.bank.categories.method = 2; }), { rule: 'banks', msg: /category method has 1 of 2 questions/ }],
  ['banks: category counts are warnings in --dev', (r) => edit(r, PROFILE, (d) => { d.bank.categories.method = 2; }), { level: 'warn', rule: 'banks', msg: /category method has 1 of 2 questions/ }, { dev: true }],
  ['banks: total questions', (r) => edit(r, PROFILE, (d) => { d.bank.total = 4; }), { rule: 'banks', msg: /3 interview questions; the bank needs at least 4/ }],
  ['banks: categories are known', (r) => edit(r, QS, (d) => { d[2].category = 'stories'; }), { rule: 'banks', msg: /category: "stories"; use one of/ }],
  ['banks: prompts have SDE-2 and senior answers', (r) => edit(r, 'src/content/interview/prompts.yaml', (d) => { delete d[0].senior; }), { rule: 'banks', msg: /senior: missing: the senior model answer/ }],
  ['banks: prompt count', (r) => edit(r, PROFILE, (d) => { d.prompts = 2; }), { rule: 'banks', msg: /1 prompt; the mock bank needs at least 2/ }],
  ['banks: drill count and lessons', (r) => edit(r, 'src/content/interview/drills.yaml', (d) => { d[0].lessons = ['m07-l1']; }), { rule: 'banks', msg: /lessons\[0\]: "m07-l1" is not a lesson id/ }],
  ['banks: glossary size', (r) => edit(r, PROFILE, (d) => { d.glossary = 120; }), { rule: 'banks', msg: /3 glossary terms; the glossary needs at least 120/ }],
  ['banks: glossary definitions and see links', (r) => edit(r, 'src/content/reference/glossary.yaml', (d) => { delete d[0].def; d[1].see = ['nope']; }), { rule: 'banks', msg: /def: missing: the definition/ }],
  ['banks: glossary see ids exist', (r) => edit(r, 'src/content/reference/glossary.yaml', (d) => { d[1].see = ['nope']; }), { rule: 'banks', msg: /see\[0\]: "nope" is not a glossary id/ }],
  ['banks: projects p1–p4 with their fields', (r) => edit(r, 'src/content/projects/p1.yaml', (d) => { delete d.bullets; }), { rule: 'banks', msg: /bullets: missing: a list/ }],
  ['banks: projects listed in the profile exist', (r) => edit(r, PROFILE, (d) => { d.projects = ['p1', 'p2']; }), { rule: 'banks', msg: /project P2 is not written yet/ }],
  ['banks: cheat sheets have a body', (r) => edit(r, 'src/content/reference/cheatsheets/cs-fixture-method.yaml', (d) => { delete d.body; }), { rule: 'banks', msg: /body: missing \(md\): the sheet itself/ }],
  ['facts: source, url and check date', (r) => edit(r, 'src/content/facts.yaml', (d) => { d[0].checked = '23 Dec 2026'; }), { rule: 'facts', msg: /checked: "23 Dec 2026" must be a date like 2026-12-23/ }],
  ['banks: interview meta present', (r) => fs.rmSync(file(r, 'src/content/interview/formats.yaml')), { rule: 'banks', msg: /COURSE\.interview\.formats is not written yet/ }],
  ['banks: calibration answers', (r) => edit(r, 'src/content/reference/calibration.yaml', (d) => { delete d.answers.senior; }), { rule: 'banks', msg: /answers\.senior: missing/ }],
  // Text
  ['placeholders: TODO and friends', (r) => replaceIn(r, L1, 'Round early', 'TODO round early'), { rule: 'placeholders', msg: /placeholder text "TODO"/ }],
  ['placeholders: lorem ipsum', (r) => edit(r, M1, (d) => { d.summary = 'Lorem ipsum dolor sit amet.'; }), { rule: 'placeholders', msg: /placeholder text "lorem ipsum"/ }],
  ['placeholders: coming soon', (r) => edit(r, L2, (d) => { d.deeper = 'Details coming soon.'; }), { rule: 'placeholders', msg: /placeholder text "coming soon"/ }],
  ['placeholders: copied "..." from the guide', (r) => edit(r, L2, (d) => { d.production = '...'; }), { rule: 'placeholders', msg: /"\.\.\." is a placeholder/ }],
  ['placeholders: the word placeholder', (r) => edit(r, L2, (d) => { d.production = 'This section is a placeholder for now.'; }), { rule: 'placeholders', msg: /placeholder text "placeholder"/ }],
  ['placeholders: [N] brackets outside project templates', (r) => edit(r, L2, (d) => { d.production = 'Teams cut storage by [N]% with compression.'; }), { rule: 'placeholders', msg: /fill-in bracket "\[N\]"/ }],
  ['placeholders: in code shown on the page', (r) => replaceIn(r, 'examples/m01/l1/hello/Hello.java', 'long start', '// FIXME tidy\n        long start'), { rule: 'placeholders', msg: /placeholder "FIXME" in the code shown on the page/ }],
  ['style: banned filler words (warning)', (r) => edit(r, L2, (d) => { d.production = 'Teams leverage tiered storage.'; }), { level: 'warn', rule: 'style', msg: /filler word "leverage"/ }],
  ['spelling: US spellings (warning)', (r) => edit(r, L2, (d) => { d.production = 'Teams optimize storage and analyze growth.'; }), { level: 'warn', rule: 'spelling', msg: /US spelling "optimize"/ }],
  ['style: exclamation marks in lessons (warning)', (r) => edit(r, L2, (d) => { d.production = 'Storage is cheap!'; }), { level: 'warn', rule: 'style', msg: /exclamation mark/ }],
  ['style: e-mail addresses use sangam.example (warning)', (r) => edit(r, L2, (d) => { d.production = 'Ask kavya@gmail.com for the numbers.'; }), { level: 'warn', rule: 'style', msg: /e-mail address "kavya@gmail\.com"/ }],
  ['markdown: unbalanced ::: blocks', (r) => edit(r, L2, (d) => { d.production = '::: rev-hide\nNot closed'; }), { rule: 'markdown', msg: /unbalanced ::: blocks/ }],
  // Files and pages
  ['missing: pages not written (error in full builds)', (r) => fs.rmSync(file(r, L2)), { rule: 'missing', file: L2, msg: /concept page 1\.2 not written yet/ }],
  ['missing: pages not written are warnings in --dev', (r) => fs.rmSync(file(r, L2)), { level: 'warn', rule: 'missing', file: L2 }, { dev: true }],
  ['missing: module, lab, review and checkpoint pages', (r) => fs.rmSync(file(r, REV)), { rule: 'missing', msg: /review page not written yet: create src\/content\/m01\/review\.yaml/ }],
  ['files: YAML files the build does not read (warning)', (r) => fs.writeFileSync(file(r, 'src/content/m01/notes.yaml'), 'a: 1\n'), { level: 'warn', rule: 'files', msg: /this file is not read by the build/ }],
  ['files: empty page files', (r) => fs.writeFileSync(file(r, L2), ''), { rule: 'files', msg: /the file is empty/ }],
  ['yaml: syntax errors', (r) => fs.writeFileSync(file(r, L2), 'id: m01-l2\n  bad: [indent\n'), { rule: 'yaml', file: L2, msg: /^YAML:/ }],
  ['anatomy: Markdown fields are text', (r) => edit(r, L1, (d) => { d.how = { text: 'an object' }; }), { rule: 'anatomy', msg: /how: must be Markdown text \(a block scalar, field: \|\), not a mapping/ }],
  ['shape: wrong field types are reported, not crashes', (r) => edit(r, 'src/content/projects/p1.yaml', (d) => { d.features = 'not a list'; }), { rule: 'shape', id: 'p1', msg: /could not be processed/ }],
];

for (const [name, mutate, expected, opts] of CASES) {
  test(`rule fires: ${name}`, () => expectIssue(issuesFor(mutate, opts), expected));
}

test('validator: a broken copy reports no crash of any check', () => {
  const issues = issuesFor((r) => {
    edit(r, L1, (d) => { d.mistakes = 'not a list'; d.quick = { not: 'a list' }; d.recall = 'x'; d.example = []; });
    edit(r, L3, (d) => { d.design = 'not a mapping'; d.tryit = 'x'; });
    edit(r, QS, (d) => { d.push('just a string'); });
  });
  assert.ok(!issues.some((i) => i.rule === 'validator'), show(issues.filter((i) => i.rule === 'validator')));
});

// ---------------------------------------------------------------- estimator helpers
test('outputValue reads plain, nested, indexed and { value } outputs', () => {
  const r = { peakQps: 350, costBreakdown: { servers: 12000 }, storageByYear: [1, 2, 3], servers: { value: 4, formula: 'x' } };
  assert.equal(outputValue(r, 'peakQps'), 350);
  assert.equal(outputValue(r, 'costBreakdown.servers'), 12000);
  assert.equal(outputValue(r, 'storageByYear[2]'), 3);
  assert.equal(outputValue(r, 'storageByYear.1'), 2);
  assert.equal(outputValue(r, 'servers'), 4);
  assert.equal(outputValue({ outputs: { writeQps: 5 } }, 'writeQps'), 5);
  assert.equal(outputValue(r, 'nope'), undefined);
});

test('text helpers: code is excluded from prose and word counts', () => {
  assert.equal(stripCode('a `TODO` b\n```\nTODO\n```\nc').includes('TODO'), false);
  assert.equal(wordCount('One two three.\n\n```java\nint x = 1;\n```\n| a | b |'), 5);
});

// ---------------------------------------------------------------- runner helpers
test('runner: compare modes exact, digits and none', () => {
  assert.ok(compareOutput('a\nb', 'a\nb', 'exact').ok);
  assert.ok(compareOutput('a  \nb\n\n', 'a\nb', 'exact').ok, 'trailing spaces and blank lines do not count');
  const d = compareOutput('took 12 ms\nok', 'took 15 ms\nok', 'exact');
  assert.deepEqual([d.ok, d.line, d.recorded, d.fresh], [false, 1, 'took 12 ms', 'took 15 ms']);
  assert.ok(compareOutput('took 12 ms\nok', 'took 15 ms\nok', 'digits').ok);
  assert.ok(compareOutput('1.25 s', '10.5 s', 'digits').ok, '# replaces each run of digits');
  assert.equal(compareOutput('took 12 ms', 'took ms', 'digits').ok, false);
  assert.ok(compareOutput('anything', 'else', 'none').ok);
  assert.equal(maskDigits('p99 120 ms at 40,000 QPS'), 'p# # ms at #,# QPS');
  assert.deepEqual(compareRun({ output: 'x', exitCode: 0 }, { output: 'x', exitCode: 1 }, 'none'), ['exit code 1, recorded 0']);
  const cmds = (o) => ({ exitCode: 0, commands: [{ cmd: 'ls', output: o, exitCode: 0 }] });
  assert.match(compareRun(cmds('a'), cmds('b'), 'exact')[0], /command 1 \(ls\) output differs at line 1/);
  assert.deepEqual(compareRun({ output: '', exitCode: 0, summary: 'Tests run: 3' }, { output: '', exitCode: 0, summary: 'Tests run: 3' }, 'digits'), []);
  assert.match(compareRun({ output: '', exitCode: 0, summary: 'Tests run: 3' }, { output: '', exitCode: 0, summary: 'Tests run: 2' }, 'digits')[0], /test summary/);
});

test('runner: output normalisation', () => {
  const work = path.join(TMP, 'norm-work');
  const out = normaliseOutput('\x1b[32mPASS\x1b[0m   \r\nprogress 10%\rprogress 100%\nat ' + work + '/src/A.java\n\n\n', { workDir: work, pageId: 'm04-l7' });
  assert.equal(out, 'PASS\nprogress 100%\nat ~/sangam/m04-l7/src/A.java');
});

test('runner: Maven detection, inline file names, tails and Surefire summaries', () => {
  assert.ok(isMaven('./mvnw -q -B verify') && isMaven('cd solution && mvn test') && !isMaven('java Mvnw.java'));
  assert.equal(inlineFileName({ id: 'x', lang: 'java', code: 'import a.b;\npublic final class Ring {}' }), 'Ring.java');
  assert.equal(inlineFileName({ id: 'q', lang: 'sql', code: 'select 1' }), 'q.sql');
  assert.equal(inlineFileName({ id: 'q', lang: 'bash', run: { file: 'go.sh' } }), 'go.sh');
  assert.equal(tailLines('1\n2\n3\n4', 2), '[… 2 earlier lines not shown]\n3\n4');
  assert.equal(clipLines(Array.from({ length: 10 }, (_, i) => i).join('\n'), 4), '0\n1\n2\n[… 6 lines not shown …]\n9');
  const dir = fs.mkdtempSync(path.join(TMP, 'sf-'));
  try {
    fs.mkdirSync(path.join(dir, 'a', 'target', 'surefire-reports'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'b', 'target', 'surefire-reports'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'a/target/surefire-reports/TEST-A.xml'), '<testsuite name="A" tests="5" errors="0" skipped="1" failures="1">');
    fs.writeFileSync(path.join(dir, 'b/target/surefire-reports/TEST-B.xml'), '<testsuite tests="7" failures="0" errors="2" skipped="0" name="B">');
    assert.equal(surefireSummary(dir).line, 'Tests run: 12, Failures: 1, Errors: 2, Skipped: 1');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.equal(surefireSummary(path.join(TMP, 'none'), '[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.1 s').line, 'Tests run: 4, Failures: 0, Errors: 0, Skipped: 0');
});

test('runner: collects code, console and machine-coding runs from the fixture', () => {
  const runs = collectRuns(loadContent({ dev: true, root: FIXTURE }));
  assert.deepEqual(runs.map((r) => `${r.pageId}:${r.tabId}:${r.kind}`), ['m01-l1:hello:code', 'm01-l1:shell:console', 'm01-l2:sum:code', 'm02-l1:run:mc']);
  const mc = runs.find((r) => r.kind === 'mc');
  assert.ok(mc.maven && mc.compare === 'digits' && mc.layout.copyDir === 'labs/mc/01-lru-cache/solution');
  assert.equal(collectRuns(loadContent({ dev: true, root: FIXTURE }), { only: 'm01' }).length, 3);
});

test('runner: --check re-runs the fixture examples and matches the recordings', () => {
  const r = spawnSync(process.execPath, ['tools/run-examples.mjs', '--root', FIXTURE, '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /4 ok, 0 failed \(compared with the recordings\)/);
});

test('runner: records into generated/examples, skips service tabs without the wrapper, and never runs in the repository', async () => {
  const root = copyFixture();
  try {
    fs.rmSync(file(root, 'generated'), { recursive: true });
    const r = spawnSync(process.execPath, ['tools/run-examples.mjs', '--root', root, '--only', 'm01-l1'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const rec = JSON.parse(fs.readFileSync(file(root, 'generated/examples/m01-l1.json'), 'utf8'));
    assert.deepEqual(Object.keys(rec), ['hello', 'shell']);
    assert.equal(rec.shell.commands[2].output, '~/sangam/m01-l1');
    assert.equal(rec.hello.sha, exampleSha(loadContent({ dev: true, root }).raw.pages['m01-l1'].data.example.tabs[0], root));
    const { execute } = await import('../../tools/run-examples.mjs');
    const item = (services, cmd) => ({ pageId: 'm01-l1', tabId: 'svc', kind: 'code', layout: { copyDir: null, runDir: '' }, services, run: { cmd }, tab: {}, timeout: 30, expectExit: 0, sha: 'x' });
    const saved = process.env.SD_WITH_SERVICES;
    try {
      process.env.SD_WITH_SERVICES = path.join(root, 'no-such-wrapper.sh');
      const skipped = await execute(item(['valkey'], 'true'), { root });
      assert.equal(skipped.status, 'skipped');
      assert.match(skipped.reason, /needs valkey; .*no-such-wrapper\.sh is not there yet/);
      // A stand-in wrapper with the docs/ENV.md interface: <services> -- <command…>, exports the variables.
      const fake = path.join(root, 'fake-with-services.sh');
      fs.writeFileSync(fake, '#!/usr/bin/env bash\nservices="$1"; shift; [ "$1" = "--" ] && shift\necho "starting $services on a free port" >&2\nexport VALKEY_HOST=localhost VALKEY_PORT=46379\n"$@"\n', { mode: 0o755 });
      process.env.SD_WITH_SERVICES = fake;
      const ran = await execute(item(['valkey'], 'echo "valkey at $VALKEY_HOST:$VALKEY_PORT"'), { root });
      assert.equal(ran.status, 'ok', JSON.stringify(ran));
      assert.equal(ran.result.output, 'valkey at localhost:46379', 'only the command output is recorded, not the wrapper log');
      assert.match(ran.log, /starting valkey on a free port/);
    } finally { if (saved === undefined) delete process.env.SD_WITH_SERVICES; else process.env.SD_WITH_SERVICES = saved; }
    const prev = process.env.SD_RUN_DIR;
    process.env.SD_RUN_DIR = path.join(ROOT, 'generated', 'tmp-run');
    try {
      const res = await execute({ pageId: 'x', tabId: 'y', kind: 'code', layout: { copyDir: null, runDir: '' }, services: [], run: { cmd: 'true' }, tab: {} }, { root });
      assert.equal(res.status, 'failed');
      assert.match(res.reason, /inside the repository/);
    } finally { if (prev === undefined) delete process.env.SD_RUN_DIR; else process.env.SD_RUN_DIR = prev; }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- lab docs
test('gen-lab-docs: the fixture READMEs are up to date and embeds become GitHub Markdown', () => {
  const loaded = loadContent({ dev: true, root: FIXTURE });
  for (const p of plannedReadmes(loaded)) {
    const current = fs.readFileSync(file(FIXTURE, p.path), 'utf8');
    if (p.mode === 'generated') assert.equal(current, p.text, `${p.path} is out of date: run node tools/gen-lab-docs.mjs --root tests/fixtures/content`);
  }
  const md = toGithubMarkdown('See {{lesson:m01-l1}} and {{fact:fixture-upi-volume}} and {{term:qps}}.\n\n::: rev-hide\nHidden\n:::\n\n{{diagram:m01-l1-path}}\n\n{{widget:estimator preset=fixture-link}}\n\n> [!WATCH]\n> Careful.\n\n```text\n{{lesson:m01-l1}}\n```', loaded);
  assert.match(md, /See lesson 1\.1, \*Requests per second from daily users\* and 24\.72 billion transactions \(November 2026; NPCI via ETBFSI, checked 2026-12-23\) and QPS\./);
  assert.ok(!md.includes(':::'));
  assert.match(md, /> \*\*Diagram: From users to requests\.\*\* Users send requests/);
  assert.match(md, /> The course app has an interactive estimation calculator for this step\./);
  assert.match(md, /> \[!WARNING\]\n> Careful\./);
  assert.match(md, /```text\n\{\{lesson:m01-l1\}\}\n```/, 'code is left alone');
});

test('gen-lab-docs: --check fails on an out-of-date README', () => {
  const root = copyFixture();
  try {
    edit(root, LAB, (d) => { d.reflection = 'What would you estimate differently next time?'; });
    const r = spawnSync(process.execPath, ['tools/gen-lab-docs.mjs', '--root', root, '--check'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /labs\/m01-fixture-lab\/README\.md \(out of date/);
    const w = spawnSync(process.execPath, ['tools/gen-lab-docs.mjs', '--root', root], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(w.status, 0, w.stdout + w.stderr);
    assert.match(fs.readFileSync(file(root, 'labs/m01-fixture-lab/README.md'), 'utf8'), /What would you estimate differently next time\?/);
    assert.equal(spawnSync(process.execPath, ['tools/gen-lab-docs.mjs', '--root', root, '--check'], { cwd: ROOT, encoding: 'utf8' }).status, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

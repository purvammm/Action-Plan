// Unit tests for the content renderers: src/app/40-md.js (MD), 41-highlight.js (HL), 42-diagram.js (Diagram),
// 43-blocks.js (Blocks) and 44-zip.js (Zip). Run: node --test tests/unit/renderers.test.mjs
// The files are loaded into one node:vm context (as the browser runs them, in filename order) with a fake
// COURSE; a tiny fake DOM is used only for Blocks.hydrate/unmount bookkeeping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['src/lib/tokens.js', 'src/lib/widget-catalog.js', 'src/app/40-md.js', 'src/app/41-highlight.js',
  'src/app/42-diagram.js', 'src/app/43-blocks.js', 'src/app/44-zip.js'];

const FACTS = {
  checkedOn: '2026-12-23', region: 'ap-south-1', currency: 'USD',
  prices: {
    'vpc.nat.zonal.hour': { label: 'NAT gateway (zonal), per hour', usd: 0.056, unit: 'per hour', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/vpc/pricing/' },
    'vpc.nat.zonal.gb': { label: 'NAT gateway data processing', usd: 0.056, unit: 'per GB', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/vpc/pricing/' },
    's3.glacier-ir.gbmonth': { label: 'S3 Glacier Instant Retrieval', usd: 0.005, unit: 'per GB-month', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/s3/pricing/' },
  },
  versions: { cdkLib: { value: '2.279.0', checked: '2026-12-23', src: 'https://github.com/aws/aws-cdk/releases' }, python: { value: '3.12.13' }, jdk: { value: '25.0.1' } },
  values: { saa: { minutes: { value: 130, checked: '2026-12-23', src: 'https://aws.amazon.com/certification/' } }, plainNumber: 42 },
};
const OUTPUTS = {
  'm06-l5-ls': { out: '$ aws s3 ls\n2026-12-23 10:00:00 kl-invoices-abc\n', exit: 0, ranAt: '2026-12-23', tools: 'AWS CLI 2.44.7 · AWS Emulator 1.0.1367' },
  'm02-l4-deny': { out: 'An error occurred (AccessDenied)\n', exit: 254, ranAt: '2026-12-23', tools: 'AWS CLI 2.44.7' },
  'm02-l4-surprise': { out: 'boom\n', exit: 1, ranAt: '2026-12-23', tools: 'x' },
  'm06-l5-long': { out: Array.from({ length: 45 }, (_, i) => `line ${i + 1}`).join('\n'), exit: 0, ranAt: '2026-12-23', tools: 't' },
};

// console.error calls from the renderers (they log and fall back instead of throwing) are collected here.
const errors = [];
const quietConsole = { log: console.log, warn: console.warn, info: console.info, error: (...a) => errors.push(a.map(String).join(' ')) };
function load() {
  const sb = vm.createContext({ console: quietConsole });
  sb.COURSE = {
    facts: FACTS, outputs: OUTPUTS,
    modules: [{ id: 'm03', lessons: [{ id: 'm03-l2', num: '3.2', title: 'Subnets, route tables and gateways' }] }],
    glossary: [{ term: 'NAT gateway', def: 'A managed service that lets **private** subnets reach the internet.', aka: ['NAT GW'] }],
  };
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
  vm.runInContext('globalThis.__api = { MD, HL, Diagram, Blocks, Zip, Tokens };', sb);
  return { sb, ...sb.__api };
}
const { sb, MD, HL, Diagram, Blocks, Zip, Tokens } = load();

// The fake ctx behaves like App.mdContext().
const ctx = {
  price: (id) => FACTS.prices[id] || null,
  cost: (expr) => Tokens.evalCost(expr, FACTS.prices),
  fact: (key) => Tokens.getFact(FACTS, key),
  lesson: (id) => (id === 'm03-l2' ? { id, num: '3.2', title: 'Subnets, route tables and gateways', hash: '#/learn/m03/l2', href: '#/learn/m03/l2' } : null),
  term: (name) => (name.toLowerCase() === 'nat gateway' ? { term: 'NAT gateway', def: 'A managed service that lets **private** subnets reach the internet.' } : null),
  link: (h) => h,
};

// ------------------------------------------------------------------ helpers
const ENT = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/;
// A small XML well-formedness check (balanced tags, quoted attributes, no stray < or &, no duplicate attributes).
function xmlProblem(xml) {
  const re = /<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[A-Za-z_:][\w:.-]*(?:="[^"<]*")?)*)\s*(\/?)>|([^<]+)|(<)/g;
  const stack = [];
  let m;
  while ((m = re.exec(xml))) {
    if (m[6]) return `stray "<" at ${m.index}: ${xml.slice(m.index, m.index + 40)}`;
    if (m[5] !== undefined) { if (ENT.test(m[5])) return 'unescaped & in text'; continue; }
    if (m[0].startsWith('<!--')) continue;
    const [, close, name, attrs, self] = m;
    if (ENT.test(attrs)) return `unescaped & in an attribute of <${name}>`;
    const names = [...attrs.replace(/="[^"]*"/g, '').matchAll(/([A-Za-z_:][\w:.-]*)/g)].map((x) => x[1]);
    if (new Set(names).size !== names.length) return `duplicate attribute in <${name}>`;
    if (close) { const top = stack.pop(); if (top !== name) return `</${name}> closes <${top}>`; } else if (!self) stack.push(name);
  }
  return stack.length ? `unclosed <${stack.join('>, <')}>` : '';
}
const hasXmllint = spawnSync('xmllint', ['--version']).status === 0;
function xmllintProblem(xml) {
  if (!hasXmllint) return '';
  const r = spawnSync('xmllint', ['--noout', '-'], { input: xml });
  return r.status === 0 ? '' : String(r.stderr).slice(0, 400);
}
function svgOf(html) { const m = /<svg[\s\S]*<\/svg>/.exec(html); return m ? m[0] : ''; }
function unescapeHtml(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); }
function textOfHl(html) { return unescapeHtml(html.replace(/<span class="hl-[a-z]+">|<\/span>/g, '')); }

// ------------------------------------------------------------------ MD
test('MD: paragraphs, emphasis, code, links, lists, headings, tables, fences, quotes', () => {
  const src = `
    First **bold** and *italic* with \`code\`.

    Second paragraph with [docs](https://docs.aws.amazon.com/vpc/) and [a lesson](#/learn/m03/l2).

    ### Route tables
    - one
      - nested
    - two

    1. first
    2. second

    #### Details here

    | Gateway | Cost |
    |---|---:|
    | NAT | **paid** |

    \`\`\`bash
    aws s3 ls --region ap-south-1
    \`\`\`

    > A short quotation.`;
  const html = MD.render(src, ctx, { idPrefix: 'm03-l2' });
  assert.match(html, /^<div class="md">/);
  assert.match(html, /<p>First <strong>bold<\/strong> and <em>italic<\/em> with <code class="md-code">code<\/code>\.<\/p>/);
  assert.match(html, /<a class="md-link md-ext" href="https:\/\/docs\.aws\.amazon\.com\/vpc\/" target="_blank" rel="noopener noreferrer">docs<svg class="md-ext-icon"[^>]*aria-hidden="true"[^>]*><path d="[^"]+"\/><\/svg><span class="visually-hidden"> \(opens in a new tab\)<\/span><\/a>/);
  assert.match(html, /<a class="md-link" href="#\/learn\/m03\/l2">a lesson<\/a>/);
  assert.match(html, /<h3 id="m03-l2-route-tables">Route tables<\/h3>/);
  assert.match(html, /<h4 id="m03-l2-details-here">Details here<\/h4>/);
  assert.match(html, /<ul><li>one<ul><li>nested<\/li><\/ul><\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
  assert.match(html, /<div class="table-wrap md-table-wrap" role="region" tabindex="0"[^>]*><table class="tbl md-table"><thead><tr><th scope="col">Gateway<\/th><th scope="col" class="md-ta-right">Cost<\/th>/);
  assert.match(html, /<td class="md-ta-right"><strong>paid<\/strong><\/td>/);
  assert.match(html, /<pre class="md-pre" tabindex="0"><code class="hl" data-lang="bash"><span class="hl-fn">aws<\/span>/);
  assert.match(html, /<blockquote class="md-quote"><p>A short quotation\.<\/p><\/blockquote>/);
  assert.deepEqual(JSON.parse(JSON.stringify(MD.headings(src, { idPrefix: 'm03-l2' }))), [
    { id: 'm03-l2-route-tables', text: 'Route tables', level: 3 }, { id: 'm03-l2-details-here', text: 'Details here', level: 4 }]);
  assert.equal(xmlProblem(html), '');
});

test('MD: escapes HTML and blocks script links (XSS attempts)', () => {
  const evil = '<script>alert(1)</script> <img src=x onerror="alert(2)"> [x](javascript:alert(3)) [y](https://a.example/"onmouseover="alert(4)) **<b>**\n\n```html\n<script>alert(5)</script>\n```\n\n| <i>h</i> |\n|---|\n| <svg onload=alert(6)> |';
  for (const html of [MD.render(evil, ctx), MD.render(evil), MD.inline(evil, ctx)]) {
    assert.doesNotMatch(html, /<script|<img|<svg|<i>|<b>|href="javascript:|onerror="|"onmouseover/i);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  }
  assert.match(MD.render('[x](javascript:alert(3))', ctx), /class="md-badlink"/);
  assert.equal(MD.text('<b>bold</b> **x**'), '<b>bold</b> x');
});

test('MD: inline and text', () => {
  assert.equal(MD.inline('Use **one** Region', ctx), 'Use <strong>one</strong> Region');
  assert.doesNotMatch(MD.inline('a\n\nb', ctx), /<p>/);
  assert.equal(MD.text('### Title\n\nSome *text* with [a link](https://x.example) and {{kbd:Ctrl+K}}.'), 'Title Some text with a link and Ctrl+K.');
  assert.equal(MD.render(''), '');
  assert.equal(MD.render(null), '');
  assert.doesNotThrow(() => MD.render({ odd: true }));
});

test('MD tokens: price, cost, fact, lesson, term, kbd and unknown tokens', () => {
  const price = MD.inline('{{price:vpc.nat.zonal.hour}}', ctx);
  assert.match(price, /USD 0\.056 per hour/);
  assert.match(price, /<a class="md-src" href="https:\/\/aws\.amazon\.com\/vpc\/pricing\/" target="_blank" rel="noopener noreferrer"[^>]*>\(ap-south-1, checked 23 Dec 2026\)/);
  const cost = MD.inline('{{cost:vpc.nat.zonal.hour * 730}}', ctx);
  assert.match(cost, /USD 40\.88/);
  assert.match(cost, /NAT gateway \(zonal\), per hour<span class="visually-hidden"> pricing page \(opens in a new tab\)/);
  assert.match(MD.inline('{{cost:s3.glacier-ir.gbmonth * 100 - 0.1}}', ctx), /USD 0\.4\b/);
  assert.match(MD.inline('{{fact:versions.cdkLib}}', ctx), /<span class="md-fact" title="Checked 23 Dec 2026[^"]*">2\.279\.0<\/span>/);
  assert.match(MD.inline('{{fact:values.saa.minutes}} minutes', ctx), />130<\/span> minutes/);
  assert.match(MD.inline('{{fact:values.plainNumber}}', ctx), />42</);
  assert.equal(MD.inline('{{lesson:m03-l2}}', ctx), '<a class="md-lesson" href="#/learn/m03/l2">3.2 Subnets, route tables and gateways</a>');
  const term = MD.inline('{{term:NAT gateway}}', ctx);
  assert.match(term, /href="#\/reference\/glossary\?term=NAT%20gateway"/);
  assert.match(term, /title="A managed service that lets private subnets reach the internet\."/);
  assert.equal(MD.inline('{{kbd:Ctrl+K}}', ctx), '<span class="md-keys"><kbd class="kbd">Ctrl</kbd><span class="md-keys-plus">+</span><kbd class="kbd">K</kbd></span>');
  for (const [tok, label] of [['{{price:nope.hour}}', 'price: nope.hour'], ['{{cost:nope * 2}}', 'cost: nope * 2'], ['{{fact:values.none}}', 'fact: values.none'],
    ['{{lesson:m99-l9}}', 'lesson: m99-l9'], ['{{wat:x}}', 'token: {{wat:x}}'], ['{{cost:1 +}}', 'cost: 1 +']]) {
    let html;
    assert.doesNotThrow(() => { html = MD.inline(tok, ctx); }, tok);
    assert.match(html, new RegExp('<span class="md-unknown"[^>]*>\\[unknown ' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\]</span>'), tok);
  }
  // A term the glossary does not define (yet) reads as plain text, not as an error; the validator catches it.
  assert.equal(MD.inline('{{term:Nothing}}', ctx), '<span class="md-term-missing">Nothing</span>');
  assert.equal(MD.inline('{{term:Nothing <b>}}', ctx), '<span class="md-term-missing">Nothing &lt;b&gt;</span>');
});

test('MD tokens without ctx fall back to COURSE (facts, modules, glossary)', () => {
  assert.match(MD.inline('{{price:vpc.nat.zonal.hour}}'), /USD 0\.056 per hour .*checked 23 Dec 2026/);
  assert.match(MD.inline('{{cost:vpc.nat.zonal.hour * 730}}'), /USD 40\.88/);
  assert.match(MD.inline('{{fact:values.saa.minutes}}'), />130</);
  assert.match(MD.inline('{{lesson:m03-l2}}'), /href="#\/learn\/m03\/l2">3\.2 Subnets/);
  assert.match(MD.inline('{{term:NAT GW}}'), /glossary\?term=NAT%20gateway/);
  assert.equal(MD.text('{{price:vpc.nat.zonal.hour}} and {{lesson:m03-l2}}'), 'USD 0.056 per hour and 3.2 Subnets, route tables and gateways');
  assert.match(MD.render('{{price:vpc.nat.zonal.hour}}', null, { plain: true }), /<p>USD 0\.056 per hour<\/p>/);
});

// ------------------------------------------------------------------ HL
const SAMPLES = {
  bash: ['#!/usr/bin/env bash\nset -euo pipefail\nREGION="${AWS_REGION:-ap-south-1}" # default\naws s3api create-bucket --bucket "kl-invoices-$KL_SUFFIX" --region "$REGION" | jq -r \'.Location\'\ncat > policy.json <<\'EOF\'\n{ "Version": "2012-10-17" }\nEOF\nfor f in *.sh; do echo "$f"; done',
    ['hl-com', 'hl-fn', 'hl-type', 'hl-var', 'hl-str', 'hl-kw', 'hl-op']],
  console: ['$ aws s3 ls\n2026-12-23 10:00:00 kl-invoices-abc\n$ echo "done"', ['hl-prompt', 'hl-fn', 'hl-str']],
  powershell: ['# comment\n$env:AWS_REGION = "ap-south-1"\nGet-Content -Path .\\policy.json | ConvertFrom-Json\nif ($x -eq 5) { Write-Host "five" }', ['hl-com', 'hl-var', 'hl-fn', 'hl-type', 'hl-kw', 'hl-op', 'hl-num', 'hl-str']],
  json: ['{ "Effect": "Allow", "Action": ["s3:GetObject"], "Max": 5, "On": true, "X": null }', ['hl-fn', 'hl-str', 'hl-num', 'hl-kw', 'hl-op']],
  yaml: ['---\nResources:\n  KlBucket: # bucket\n    Type: AWS::S3::Bucket\n    Properties:\n      BucketName: !Sub "kl-${AWS::AccountId}"\n      Versioning: true\n      Count: 3\n      Tags:\n        - Key: project', ['hl-kw', 'hl-fn', 'hl-com', 'hl-type', 'hl-str', 'hl-num', 'hl-op']],
  java: ['package com.kiranaloop.catalogue;\n/** Doc */\n@SuppressWarnings("unused")\npublic final class App {\n  public static void main(String[] args) { long n = 10_000L; System.out.println("Hello " + n); }\n}', ['hl-kw', 'hl-com', 'hl-type', 'hl-str', 'hl-num', 'hl-fn', 'hl-op']],
  python: ['import boto3\n@dataclass\nclass Order:\n    def total(self, items) -> float:\n        """Doc."""\n        return sum(i["qty"] for i in items)  # c\nprint(f"ok", 0x1F, True)', ['hl-kw', 'hl-type', 'hl-fn', 'hl-var', 'hl-str', 'hl-com', 'hl-num']],
  javascript: ['// js\nimport fs from \'node:fs\';\nconst x = { a: 1, b: `t ${y}` };\nasync function run(n) { return await fetch("u" + n); }', ['hl-com', 'hl-kw', 'hl-str', 'hl-num', 'hl-fn', 'hl-op']],
  typescript: ['interface Order { id: string; qty: number }\nexport type Id = string;\nconst f = (o: Order): boolean => o.qty > 0;', ['hl-kw', 'hl-type', 'hl-op', 'hl-num']],
  sql: ["-- orders\nSELECT o.id, COUNT(*) AS n, 'it''s' FROM \"orders\" o WHERE o.total::numeric > $1 LIMIT 10;", ['hl-com', 'hl-kw', 'hl-fn', 'hl-str', 'hl-var', 'hl-type', 'hl-num', 'hl-op']],
  xml: ['<?xml version="1.0"?>\n<!-- pom -->\n<project xmlns="http://maven.apache.org/POM/4.0.0">\n  <artifactId>kl-catalogue</artifactId> &amp;\n</project>', ['hl-com', 'hl-kw', 'hl-type', 'hl-str', 'hl-op', 'hl-num']],
  dockerfile: ['# syntax\nFROM eclipse-temurin:25-jre AS run\nCOPY --from=build /src/app.jar app.jar\nENV PORT=8080 V=${VERSION}\nEXPOSE 8080\nCMD ["java", "-jar", "app.jar"]', ['hl-com', 'hl-kw', 'hl-type', 'hl-var', 'hl-num', 'hl-str']],
  hcl: ['# tf\nresource "aws_s3_bucket" "kl" {\n  bucket = "kl-${var.suffix}"\n  count  = 2\n}\nvariable "s" { type = string }', ['hl-com', 'hl-kw', 'hl-str', 'hl-var', 'hl-fn', 'hl-num', 'hl-type', 'hl-op']],
  ini: ['# config\n[default]\nregion = ap-south-1\noutput=json\nenabled = true\nport = 8080\nname = "kl" # inline', ['hl-com', 'hl-type', 'hl-fn', 'hl-op', 'hl-kw', 'hl-num', 'hl-str']],
  text: ['<b>plain & "text"</b>', []],
};

test('HL: every language highlights, keeps the text and escapes it', () => {
  for (const [lang, [code, classes]] of Object.entries(SAMPLES)) {
    const html = HL.highlight(code, lang);
    assert.equal(textOfHl(html), code, `${lang}: text survives`);
    assert.doesNotMatch(html.replace(/<span class="hl-[a-z]+">|<\/span>/g, ''), /</, `${lang}: no raw markup`);
    for (const c of classes) assert.ok(html.includes(`class="${c}"`), `${lang}: has ${c}`);
    assert.equal(xmlProblem(`<code>${html}</code>`), '', lang);
  }
  assert.equal(HL.highlight('<script>alert(1)</script>', 'text'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.match(HL.highlight('echo "<img src=x onerror=alert(1)>"', 'bash'), /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal(HL.normalize('yml'), 'yaml');
  assert.equal(HL.normalize('PS1'), 'powershell');
  assert.equal(HL.label('typescript'), 'TypeScript');
  assert.equal(HL.label('toml'), 'TOML');
  assert.deepEqual(errors, [], 'no renderer errors were logged');
});

test('HL: never throws on odd input', () => {
  const odd = [null, undefined, 42, '', '"unterminated', "'''", '<<EOF\nno end', '/* open', '\u0000\u0001\uffff', 'x'.repeat(100000), '$(((', '${', '<a b="', '```'];
  for (const lang of HL.languages.concat(['nope', '', null])) {
    for (const code of odd) {
      let out;
      assert.doesNotThrow(() => { out = HL.highlight(code, lang); }, `${lang}`);
      assert.equal(typeof out, 'string');
      assert.equal(textOfHl(out), code == null ? '' : String(code));
    }
  }
});

test('HL: 10,000 lines highlight in under 50 ms', () => {
  const make = (code) => { const lines = code.split('\n'); const a = []; while (a.length < 10000) a.push(...lines); return a.slice(0, 10000).join('\n'); };
  for (const lang of ['bash', 'json', 'java', 'yaml', 'python', 'sql', 'typescript']) {
    const code = make(SAMPLES[lang][0]);
    HL.highlight(code, lang);
    let best = Infinity;
    for (let i = 0; i < 5; i += 1) { const t = performance.now(); HL.highlight(code, lang); best = Math.min(best, performance.now() - t); }
    assert.ok(best < 50, `${lang}: ${best.toFixed(1)} ms for 10,000 lines`);
  }
});

// ------------------------------------------------------------------ Diagram
const GRID = { type: 'diagram', id: 'm03-l2-d1', title: 'A public and a private subnet', desc: 'The internet gateway connects the VPC to the internet; the load balancer in the public subnet forwards HTTPS to the catalogue service in the private subnet.',
  w: 4, h: 3,
  groups: [{ label: 'VPC 10.20.0.0/16', from: [1, 0], to: [3, 2], kind: 'vpc' }, { label: 'Public subnet · AZ a', from: [1, 0], to: [1, 2], kind: 'public' },
    { label: 'Private subnet · AZ a', from: [2, 0], to: [3, 2], kind: 'private' }],
  nodes: [{ id: 'user', label: 'Store owner', icon: 'user', at: [0, 1] }, { id: 'igw', label: 'Internet gateway', icon: 'gateway', at: [1, 0] },
    { id: 'alb', label: 'Load balancer', sub: 'HTTPS 443', icon: 'lb', at: [1, 1] }, { id: 'app', label: 'Catalogue service', sub: '10.20.11.15:8080', icon: 'server', at: [2, 1], tone: 'accent' },
    { id: 'db', label: 'Orders database', icon: 'db', at: [3, 2], tone: 'ok' }, { id: 'old', label: 'Old path', at: [3, 0], tone: 'bad' }],
  edges: [{ from: 'user', to: 'alb', label: 'HTTPS' }, { from: 'alb', to: 'app', label: '8080', style: 'dashed' }, { from: 'app', to: 'db', label: '5432', dir: '<->' },
    { from: 'igw', to: 'old', style: 'dotted', dir: '--' }, { from: 'user', to: 'app', label: 'blocked' }] };
const SEQ = { type: 'diagram', kind: 'sequence', id: 'm02-l3-d1', title: 'AssumeRole', desc: 'GitHub Actions exchanges an OIDC token for temporary credentials, then calls S3.',
  actors: ['GitHub Actions', 'AWS STS', 'IAM role', 'S3'],
  steps: [{ from: 0, to: 1, label: 'AssumeRoleWithWebIdentity (OIDC token)' }, { from: 1, to: 0, label: 'temporary credentials (1 h)', style: 'dashed' },
    { from: 0, to: 3, label: 'PutObject signed with SigV4' }, { note: 'STS checks the trust policy first', at: 1 }, { from: 3, to: 3, label: 'checks the bucket policy' }, { note: 'Spans two actors', at: [1, 2] }] };
const STACK = { type: 'diagram', kind: 'stack', id: 'm01-l1-d1', title: 'Shared responsibility', desc: 'Who manages each layer for EC2 and Lambda.',
  legend: { customer: 'You', aws: 'AWS' },
  columns: [{ title: 'EC2', layers: [{ label: 'Data and IAM', owner: 'customer' }, { label: 'Guest OS patching', owner: 'customer' }, { label: 'Hypervisor', owner: 'aws' }, { label: 'Facilities', owner: 'aws' }] },
    { title: 'Lambda', layers: [{ label: 'Data, IAM and code', owner: 'customer' }, { label: 'Runtime patching', owner: 'aws' }, { label: 'Facilities', owner: 'aws' }] },
    { title: 'Shared example', layers: [{ label: 'Configuration', owner: 'shared' }] }] };

function checkDiagram(spec, html) {
  assert.doesNotMatch(html, /dg-error/, `${spec.id}: drawn`);
  const svg = svgOf(html);
  assert.ok(svg, `${spec.id}: has an svg`);
  assert.equal(xmlProblem(html), '', `${spec.id}: well-formed`);
  assert.equal(xmllintProblem(svg), '', `${spec.id}: xmllint`);
  assert.match(svg, /^<svg class="dg-svg" xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+" width="\d+" height="\d+" role="img" aria-labelledby="([^"]+)"/);
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${spec.id}: unique ids`);
  const labelled = /aria-labelledby="([^"]+)"/.exec(svg)[1].split(' ');
  assert.equal(labelled.length, 2);
  assert.match(svg, new RegExp(`<title id="${labelled[0]}">${spec.title}</title><desc id="${labelled[1]}">`));
  for (const ref of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref[1]), `${spec.id}: reference #${ref[1]} exists`);
  const noRefs = svg.replace(/\s(?:fill|stroke|marker-start|marker-end)="url\(#[^)]+\)"/g, '');
  assert.doesNotMatch(noRefs, /\s(?:fill|stroke|color|stop-color)="/, `${spec.id}: no colour attributes`);
  assert.doesNotMatch(noRefs, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, `${spec.id}: no colour literals`);
  assert.doesNotMatch(svg, /style="[^"]*(?:fill|stroke|color|background)/, `${spec.id}: no colour in style`);
  const [, w] = /viewBox="0 0 (\d+) \d+"/.exec(svg);
  const [, minW] = /min-width:(\d+)px/.exec(svg);
  assert.ok(Number(minW) >= Number(w) * 11 / 12 - 1, `${spec.id}: min-width keeps 12 px text at 11 px or more`);
  assert.match(html, /<div class="dg-scroll" tabindex="0" role="group" aria-label="Diagram: [^"]+">/);
  assert.match(html, /<details class="dg-details"><summary>Text description<\/summary>/);
  assert.match(html, /<div class="visually-hidden">/);
  return svg;
}

test('Diagram: grid with groups, tones, edge styles and directions', () => {
  const html = Diagram.render(GRID);
  const svg = checkDiagram(GRID, html);
  assert.equal((svg.match(/class="dg-group dg-g-/g) || []).length, 3);
  assert.equal((svg.match(/class="dg-node /g) || []).length, 6);
  assert.equal((svg.match(/class="dg-edge /g) || []).length, 5);
  assert.match(svg, /dg-edge-dashed/);
  assert.match(svg, /dg-edge-dotted/);
  assert.match(svg, /marker-start="url\(#[^)]+-at\)" ?|marker-end="url\(#[^)]+-ah\)" marker-start/);
  assert.match(svg, /dg-tone-accent/);
  assert.match(svg, /dg-mark-ok/);
  assert.match(svg, /dg-boxnode/);
  assert.match(html, /Store owner to Load balancer: HTTPS/);
  assert.match(html, /Between Catalogue service and Orders database \(both directions\): 5432/);
  assert.match(html, /Internet gateway linked with Old path \(dotted line\)/);
  assert.match(html, /Catalogue service \(10\.20\.11\.15:8080\) \(highlighted\)/);
  const again = Diagram.render(GRID);
  const ids1 = [...svgOf(html).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const ids2 = [...svgOf(again).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids1.filter((x) => ids2.includes(x)).length, 0, 'two renders on one page use different ids');
});

test('Diagram: every icon, group kind and tone renders', () => {
  assert.equal(Diagram.icons.length, 51);
  const nodes = Diagram.icons.map((icon, i) => ({ id: 'n' + i, label: icon, icon, at: [i % 6, Math.floor(i / 6)], tone: Diagram.tones[i % Diagram.tones.length] }));
  const groups = Diagram.groupKinds.map((kind, i) => ({ label: kind, kind, from: [0, i], to: [5, i] }));
  const spec = { id: 'icons', title: 'Icons', desc: 'Every icon.', w: 6, h: 10, nodes, groups };
  const svg = checkDiagram(spec, Diagram.render(spec));
  assert.equal((svg.match(/<g class="dg-icon"/g) || []).length, 51);
  for (const k of Diagram.groupKinds) assert.ok(svg.includes(`dg-g-${k}`), k);
  for (const name of Diagram.icons) assert.equal(xmlProblem(Diagram.icon(name)), '', name);
});

test('Diagram: sequence with numbered steps, notes and a self message', () => {
  const html = Diagram.render(SEQ);
  const svg = checkDiagram(SEQ, html);
  assert.equal((svg.match(/class="dg-life"/g) || []).length, 4);
  assert.equal((svg.match(/class="dg-num"/g) || []).length, 4);
  assert.equal((svg.match(/class="dg-note-g"/g) || []).length, 2);
  for (const n of [1, 2, 3, 4]) assert.match(svg, new RegExp(`text-anchor="middle">${n}</text>`));
  assert.match(html, /Step 1: GitHub Actions to AWS STS: AssumeRoleWithWebIdentity \(OIDC token\)/);
  assert.match(html, /Step 2: AWS STS to GitHub Actions: temporary credentials \(1 h\) \(dashed arrow\)/);
  assert.match(html, /Step 4: S3 to itself/);
  assert.match(html, /Note at AWS STS: STS checks the trust policy first/);
});

test('Diagram: stack with owners, patterns and legend', () => {
  const html = Diagram.render(STACK);
  const svg = checkDiagram(STACK, html);
  assert.equal((svg.match(/class="dg-layer /g) || []).length, 8);
  assert.match(svg, /<pattern id="[^"]+"/);
  assert.equal((svg.match(/class="dg-legend-item /g) || []).length, 3);
  assert.match(svg, />You<\/text>/);
  assert.match(svg, />AWS<\/text>/);
  assert.match(svg, />Shared<\/text>/);
  assert.match(html, /EC2: Data and IAM \(You\); Guest OS patching \(You\); Hypervisor \(AWS\); Facilities \(AWS\)/);
  assert.match(html, /Legend: You \(striped blocks\), AWS \(solid blocks\), Shared \(dotted blocks\)\./);
});

test('Diagram: invalid specs render an error box and never throw', () => {
  const bad = [null, undefined, 42, 'x', [], {}, { kind: 'pie' }, { w: 2, h: 2 }, { w: 2, h: 2, nodes: [] }, { w: 0, h: 2, nodes: [{ id: 'a', at: [0, 0] }] },
    { w: 2, h: 1, nodes: [{ id: 'a', at: [5, 0] }] }, { w: 2, h: 1, nodes: [{ id: 'a', at: [0, 0] }, { id: 'a', at: [1, 0] }] },
    { w: 2, h: 1, nodes: [{ id: 'a', at: [0, 0] }, { id: 'b', at: [0, 0] }] }, { w: 2, h: 1, nodes: [{ id: 'a', at: [0, 0] }], edges: [{ from: 'a', to: 'zz' }] },
    { w: 2, h: 1, nodes: [{ id: 'a', at: [0, 0] }], groups: [{ label: 'g', from: [0, 0], to: [9, 9] }] }, { w: 2, h: 1, nodes: [{ id: 'a', at: [0, 0] }], edges: 'nope' },
    { kind: 'sequence', actors: [], steps: [] }, { kind: 'sequence', actors: ['a'], steps: [{ from: 0, to: 4 }] }, { kind: 'sequence', actors: ['a'], steps: [{ note: 'x', at: 7 }] },
    { kind: 'sequence', actors: ['a'] }, { kind: 'stack' }, { kind: 'stack', columns: [{ title: 'x' }] }, { kind: 'stack', columns: [{ title: 'x', layers: [null] }] }];
  for (const spec of bad) {
    let html;
    assert.doesNotThrow(() => { html = Diagram.render(spec); }, JSON.stringify(spec));
    assert.match(html, /^<div class="dg dg-error" role="note">/, JSON.stringify(spec));
    assert.equal(xmlProblem(html), '');
  }
  assert.ok(Diagram.validate({ id: 'x', title: 't', desc: 'd', w: 1, h: 1, nodes: [{ id: 'a', label: 'A', at: [0, 0], icon: 'unicorn' }] }).warnings.some((w) => /unknown icon/.test(w)));
  assert.doesNotMatch(Diagram.render({ id: 'x', title: 'Lenient', desc: 'd', w: 1, h: 1, nodes: [{ id: 'a', label: 'A', at: [0, 0], icon: 'unicorn' }] }), /dg-error/);
  const tricky = { id: 'esc', title: 'Title with <b>&amp; "quotes"</b>', desc: '<script>x</script>', w: 1, h: 1, nodes: [{ id: 'a', label: '<img src=x>', sub: '& more', at: [0, 0], icon: 'box' }] };
  const html = Diagram.render(tricky);
  assert.equal(xmlProblem(html), '');
  assert.doesNotMatch(html, /<script|<img|<b>/);
});

// ------------------------------------------------------------------ Blocks
test('Blocks: md strings and objects, tables, callouts, diagrams, widgets, steps, unknown types', () => {
  const html = Blocks.render([
    '### Intro\n\nPlain **md** string.',
    { type: 'md', md: 'An md object with {{lesson:m03-l2}}.' },
    { type: 'table', caption: 'NAT options and {{price:vpc.nat.zonal.hour}}', head: ['Option', 'Cost'], rows: [['Zonal NAT', '{{price:vpc.nat.zonal.hour}}'], ['Short row']] },
    ...['tip', 'warn', 'interview', 'prod', 'note', 'cost'].map((kind) => ({ type: 'callout', kind, title: kind === 'tip' ? 'Use *one* Region' : undefined, md: `A ${kind} callout.` })),
    Object.assign({ caption: 'Traffic enters through the load balancer.' }, GRID),
    { type: 'widget', widget: 'iam-eval', preset: 'explicit-deny', caption: 'Try the **deny**.' },
    { type: 'widget', widget: 'not-in-catalogue', preset: 'x' },
    { type: 'steps', items: ['Open the console.', 'Run `aws sts get-caller-identity`.', 'Check the output.'] },
    { type: 'nope' }, null, false,
  ], ctx, { idPrefix: 't' });
  assert.equal(xmlProblem(html.replace(/<br>/g, '<br/>')), '');
  assert.match(html, /<h3 id="t-intro">Intro<\/h3>/);
  assert.match(html, /<a class="md-lesson" href="#\/learn\/m03\/l2">3\.2 Subnets/);
  assert.match(html, /<div class="blk blk-table"><p class="blk-table-cap" id="(blk\d+-cap)">NAT options and <span class="md-price"[\s\S]*?<\/p><div class="table-wrap" role="region" tabindex="0" aria-labelledby="\1"><table class="tbl" aria-labelledby="\1">/);
  assert.match(html, /<thead><tr><th scope="col">Option<\/th><th scope="col">Cost<\/th><\/tr><\/thead>/);
  assert.match(html, /<tr><td>Short row<\/td><td><\/td><\/tr>/);
  for (const [kind, label] of [['tip', 'Tip:'], ['warn', 'Watch out'], ['interview', 'Interview'], ['prod', 'In production'], ['note', 'Note'], ['cost', 'Cost']]) {
    assert.match(html, new RegExp(`<div class="blk blk-callout blk-callout-${kind}" role="note"><p class="blk-callout-head"><svg[^>]*aria-hidden="true"[\\s\\S]*?<span class="blk-callout-label">${label}</span>`), kind);
  }
  assert.match(html, /<span class="blk-callout-title">Use <em>one<\/em> Region<\/span>/);
  assert.match(html, /<figure class="blk blk-diagram" id="fig-m03-l2-d1"><figcaption class="blk-figcap blk-figcap-top"><span class="blk-figcap-title">A public and a private subnet<\/span> <span class="blk-figcap-text">Traffic enters through the load balancer\.<\/span><\/figcaption><div class="dg dg-grid"/);
  assert.match(html, /<span class="blk-widget-title">IAM policy evaluator<\/span><span class="badge badge-info blk-sim">Simulation<\/span>/);
  assert.match(html, /<div class="blk-widget" data-widget="iam-eval" data-preset="explicit-deny">/);
  assert.match(html, /<figcaption class="blk-figcap">Try the <strong>deny<\/strong>\.<\/figcaption>/);
  assert.match(html, /data-widget="not-in-catalogue" data-preset="x"/);
  assert.equal((html.match(/<li class="blk-step">/g) || []).length, 3);
  assert.match(html, /<li class="blk-step"><div class="blk-step-body"><div class="md">Run <code class="md-code">aws sts get-caller-identity<\/code>\.<\/div><\/div><\/li>/);
  assert.match(html, /<div class="blk blk-unknown" role="note">Unknown block type "nope"/);
  assert.equal(Blocks.render('Just **one** string'), '<div class="md"><p>Just <strong>one</strong> string</p></div>');
  assert.equal(Blocks.render(null), '');
  assert.deepEqual(errors, []);
});

test('Blocks: code blocks with real output, exit codes, missing output, illustrative, files', () => {
  const real = Blocks.renderCode({ lang: 'bash', code: 'aws s3 ls\n', run: { id: 'm06-l5-ls', env: 'emulator' }, caption: 'Lists the **buckets**.' }, ctx);
  assert.match(real, /<span class="blk-lang">Bash<\/span><span class="badge badge-ok blk-status">Real output<\/span><span class="blk-meta">AWS Emulator · ran 23 Dec 2026<\/span>/);
  assert.match(real, /<button type="button" class="btn btn-sm btn-ghost blk-copy" data-blk-copy aria-label="Copy Bash code">/);
  assert.match(real, /<pre class="blk-pre" tabindex="0" aria-label="Bash code"><code class="hl" data-lang="bash"><span class="hl-fn">aws<\/span> s3 ls<\/code><\/pre>/);
  assert.match(real, /<span class="blk-tl blk-tl-cmd"><span class="blk-tp">\$ <\/span><span class="blk-tc">aws s3 ls<\/span><\/span>\n<span class="blk-tl">2026-12-23 10:00:00 kl-invoices-abc<\/span>/);
  assert.match(real, /<p class="blk-tools">AWS CLI 2\.44\.7 · AWS Emulator 1\.0\.1367<\/p>/);
  assert.match(real, /<p class="blk-caption">Lists the <strong>buckets<\/strong>\.<\/p>/);
  assert.doesNotMatch(real, /exit code/);
  assert.match(Blocks.renderCode({ lang: 'bash', code: 'x', run: { id: 'm02-l4-deny', env: 'emulator', expectExit: 'nonzero' } }, ctx), /<span class="badge badge-muted blk-exit">exit code 254 \(expected\)<\/span>/);
  assert.match(Blocks.renderCode({ lang: 'bash', code: 'x', run: { id: 'm02-l4-surprise', env: 'bash' } }, ctx), /<span class="badge badge-warn blk-exit">exit code 1<\/span>/);
  const missing = Blocks.renderCode({ lang: 'python', code: 'print(1)', run: { id: 'nope', env: 'python', emulator: true } }, ctx);
  assert.match(missing, /Output not captured yet<\/span><span class="blk-meta">Python 3\.12 \+ AWS Emulator<\/span>/);
  assert.match(missing, /<div class="blk-out blk-out-missing"><p>Output not captured yet\.<\/p><\/div>/);
  const ill = Blocks.renderCode({ lang: 'powershell', code: 'aws s3 ls', illustrative: 'PowerShell variant of the bash tab, which was run', output: 'bucket-a' }, ctx);
  assert.match(ill, /<span class="badge badge-muted blk-status">Illustrative \(not run\)<\/span>/);
  assert.match(ill, /<p class="blk-reason"><span class="blk-reason-label">Not run:<\/span> PowerShell variant of the bash tab, which was run<\/p>/);
  assert.match(ill, /<span class="blk-out-title">Expected output \(not run\)<\/span>/);
  assert.doesNotMatch(ill, /Real output/);
  const file = Blocks.renderCode({ lang: 'json', code: '{"a": 1}', file: 'policy.json' }, ctx);
  assert.match(file, /<div class="blk-file"><svg[^>]*>[\s\S]*?<\/svg><span class="blk-file-name">policy\.json<\/span><\/div>/);
  assert.match(file, /aria-label="Copy policy\.json"/);
  const long = Blocks.renderCode({ lang: 'bash', code: 'seq 45', run: { id: 'm06-l5-long', env: 'bash' } }, ctx);
  assert.match(long, /<pre class="blk-term is-collapsed" id="(blk\d+-out)"[\s\S]*<button type="button" class="btn btn-sm blk-more" data-blk-more aria-controls="\1" aria-expanded="false" data-lines="45">Show all 45 lines<\/button>/);
  assert.match(long, /line 30<\/span><span class="blk-more-lines" hidden>\n<span class="blk-tl">line 31<\/span>[\s\S]*line 45<\/span><\/span><\/code>/, 'lines after 30 are hidden until "Show all"');
  assert.equal(Blocks.envLabel({ env: 'java' }), 'Java 25');
  assert.equal(Blocks.envLabel({ env: 'bash' }), 'local bash');
  assert.equal(Blocks.envLabel({ env: 'node' }), 'Node.js');
  const lab = Blocks.render({ lang: 'bash', code: 'bash verify.sh', illustrative: 'fixture' }, ctx);
  assert.match(lab, /^<div class="blk blk-code blk-illustrative" data-lang="bash">/, 'typeless lab code blocks render as code');
  const evil = Blocks.renderCode({ lang: 'text', code: '<script>alert(1)</script>', illustrative: '<b>x</b>', file: '"><img src=x>' }, ctx);
  assert.match(evil, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(evil, /Not run:<\/span> &lt;b&gt;x&lt;\/b&gt;/);
  assert.doesNotMatch(evil, /<script|<b>|<img/);
  assert.equal(xmlProblem(evil), '');
});

test('Blocks: worked example with ARIA tabs, intro and after', () => {
  const ex = { title: 'Create a versioned bucket', intro: 'Run it in **WSL 2**.', after: 'Notice the `Status`.', tabs: [
    { label: 'bash', lang: 'bash', code: 'aws s3api put-bucket-versioning --bucket b', run: { id: 'm06-l5-ls', env: 'emulator' } },
    { lang: 'powershell', code: 'aws s3api put-bucket-versioning `\n  --bucket b', illustrative: 'PowerShell variant of the bash tab, which was run' },
    { lang: 'json', code: '{}', file: 'config.json' }] };
  const html = Blocks.renderExample(ex, ctx, { level: 3 });
  assert.equal(xmlProblem(html), '');
  assert.match(html, /^<section class="blk blk-example" aria-labelledby="(blk\d+-ex)-h"><h3 class="blk-example-title" id="\1-h">Create a versioned bucket<\/h3>/);
  assert.match(html, /<div class="blk-example-intro"><div class="md"><p>Run it in <strong>WSL 2<\/strong>\.<\/p><\/div><\/div>/);
  assert.match(html, /<div class="tabs blk-tablist" role="tablist" aria-label="Create a versioned bucket: variants">/);
  const tabs = [...html.matchAll(/<button type="button" class="tab" role="tab" id="([^"]+)" aria-controls="([^"]+)" aria-selected="(true|false)" tabindex="(0|-1)">([^<]+)<\/button>/g)];
  assert.deepEqual(tabs.map((t) => [t[3], t[4], t[5]]), [['true', '0', 'bash'], ['false', '-1', 'PowerShell'], ['false', '-1', 'config.json']]);
  for (const [i, t] of tabs.entries()) {
    assert.match(html, new RegExp(`<div class="tabpanel blk-tabpanel" role="tabpanel" id="${t[2]}" aria-labelledby="${t[1]}"${i ? ' hidden' : ''}>`));
  }
  assert.match(html, /<div class="blk-example-after"><div class="md"><p>Notice the <code class="md-code">Status<\/code>\.<\/p><\/div><\/div><\/section>$/);
  const single = Blocks.renderExample({ title: 'One tab', tabs: [{ lang: 'bash', code: 'ls', illustrative: 'x' }] }, ctx);
  assert.doesNotMatch(single, /role="tablist"/);
  assert.match(Blocks.render([{ type: 'example', title: 'Typed', tabs: [{ lang: 'bash', code: 'ls', illustrative: 'x' }] }], ctx), /blk-example/);
});

test('Blocks: headings match the rendered ids; commandText strips prompts and output', () => {
  const blocks = ['### Setup\n\ntext', { type: 'callout', kind: 'tip', md: '#### Setup' }, { type: 'steps', items: ['### Step heading'] }, { type: 'md', md: '### Setup' }];
  const html = Blocks.render(blocks, ctx, { idPrefix: 'p' });
  const hs = JSON.parse(JSON.stringify(Blocks.headings(blocks, { idPrefix: 'p' })));
  assert.deepEqual(hs.map((h) => h.id), ['p-setup', 'p-setup-2', 'p-step-heading', 'p-setup-3']);
  for (const h of hs) assert.ok(html.includes(`id="${h.id}"`), h.id);
  assert.equal(Blocks.commandText('aws s3 ls\naws s3 mb s3://x'), 'aws s3 ls\naws s3 mb s3://x');
  assert.equal(Blocks.commandText('$ aws s3 ls\n2026-12-23 kl-x\n$ aws s3api get-bucket-versioning \\\n    --bucket kl-x\n{\n  "Status": "Enabled"\n}'),
    'aws s3 ls\naws s3api get-bucket-versioning \\\n    --bucket kl-x');
  assert.equal(Blocks.commandText("$ cat > policy.json <<'EOF'\n{ \"a\": 1 }\nEOF\n$ jq . policy.json\n{\n  \"a\": 1\n}"), "cat > policy.json <<'EOF'\n{ \"a\": 1 }\nEOF\njq . policy.json");
  assert.equal(Blocks.commandText('PS C:\\> aws s3 ls `\n  --region ap-south-1\noutput'), 'aws s3 ls `\n  --region ap-south-1');
});

test('Blocks.hydrate mounts widgets once and Blocks.unmount destroys them', () => {
  const calls = [];
  let destroyed = 0;
  sb.Widgets = { mount: (id, el, opts) => { calls.push([id, opts.preset]); return { destroy() { destroyed += 1; } }; } };
  const el = (attrs) => ({ attrs: { ...attrs }, innerHTML: 'fallback', getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); }, removeAttribute(k) { delete this.attrs[k]; }, matches: () => false });
  const w1 = el({ 'data-widget': 'iam-eval', 'data-preset': 'explicit-deny' });
  const w2 = el({ 'data-widget': 'vpc-trace' });
  const listeners = [];
  const root = { querySelectorAll: () => [w1, w2], addEventListener: (t) => listeners.push(t), contains: (x) => x === w1 || x === w2, matches: () => false };
  Blocks.hydrate(root);
  Blocks.hydrate(root);
  assert.deepEqual(calls, [['iam-eval', 'explicit-deny'], ['vpc-trace', undefined]]);
  assert.deepEqual(listeners, ['click', 'keydown']);
  assert.equal(w1.attrs['data-mounted'], '1');
  assert.equal(w1.innerHTML, '');
  assert.equal(Blocks.mounted(), 2);
  Blocks.unmount({ contains: (x) => x === w1 });
  assert.equal(destroyed, 1);
  assert.equal(Blocks.mounted(), 1);
  Blocks.unmount(root);
  assert.equal(destroyed, 2);
  assert.equal(Blocks.mounted(), 0);
  assert.equal(w2.attrs['data-mounted'], undefined);
  delete sb.Widgets;
  assert.doesNotThrow(() => Blocks.hydrate(null));
});

// ------------------------------------------------------------------ Zip
const hasUnzip = spawnSync('unzip', ['-v']).status === 0;
test('Zip: CRC-32 and UTF-8 helpers', () => {
  assert.equal(Zip.crc32(Zip.utf8('123456789')), 0xcbf43926);
  assert.equal(Zip.crc32(new Uint8Array(0)), 0);
  assert.deepEqual([...Zip.utf8('₹ é 😀')], [...Buffer.from('₹ é 😀', 'utf8')]);
});

test('Zip.build round trip through unzip', { skip: hasUnzip ? false : 'unzip is not installed' }, () => {
  const bin = new Uint8Array(256).map((_, i) => i);
  const files = [
    { name: 'README.md', data: '# Lab m03\n\nBuild the KiranaLoop VPC.\n' },
    { name: 'labs/m03-vpc/verify.sh', data: '#!/usr/bin/env bash\nset -euo pipefail\necho "PASS vpc exists"\n' },
    { name: 'starter\\notes.txt', data: 'Windows-style path' },
    { name: 'data/bytes.bin', data: bin },
    { name: 'data/buffer.bin', data: bin.buffer },
    { name: 'ünïcode/₹-price.txt', data: 'Rupee ₹ and emoji 😀' },
    { name: 'empty.txt', data: '' },
    { name: 'folder/', data: '' },
    { name: '../../escape.txt', data: 'stays inside' },
  ];
  const zip = Zip.build(files, { date: new Date(2026, 11, 23, 18, 30, 0) });
  assert.ok(zip.length > 0);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-zip-'));
  try {
    const file = path.join(dir, 'lab.zip');
    fs.writeFileSync(file, zip);
    const test = execFileSync('unzip', ['-t', file], { encoding: 'utf8' });
    assert.match(test, /No errors detected/);
    const list = execFileSync('unzip', ['-l', file], { encoding: 'utf8' });
    for (const n of ['README.md', 'labs/m03-vpc/verify.sh', 'starter/notes.txt', 'data/bytes.bin', 'data/buffer.bin', 'ünïcode/₹-price.txt', 'empty.txt', 'folder/', 'escape.txt']) {
      assert.ok(list.includes(n), `listed: ${n}\n${list}`);
    }
    assert.match(list, /12-23-2026 18:30/);
    assert.match(list, /\s9 files/);
    const p = (n) => execFileSync('unzip', ['-p', file, n]);
    assert.equal(p('README.md').toString('utf8'), files[0].data);
    assert.equal(p('labs/m03-vpc/verify.sh').toString('utf8'), files[1].data);
    assert.equal(p('ünïcode/₹-price.txt').toString('utf8'), 'Rupee ₹ and emoji 😀');
    assert.deepEqual([...p('data/bytes.bin')], [...bin]);
    assert.deepEqual([...p('data/buffer.bin')], [...bin]);
    assert.equal(p('escape.txt').toString('utf8'), 'stays inside');
    const out = path.join(dir, 'x');
    execFileSync('unzip', ['-q', file, '-d', out]);
    assert.equal(fs.statSync(path.join(out, 'labs/m03-vpc/verify.sh')).mode & 0o777, 0o755);
    assert.equal(fs.statSync(path.join(out, 'README.md')).mode & 0o777, 0o644);
    assert.ok(fs.statSync(path.join(out, 'folder')).isDirectory());
    assert.ok(!fs.existsSync(path.join(dir, 'escape.txt')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const one = Zip.build({ 'a.txt': 'x' });
  assert.equal(new DataView(one.buffer).getUint32(0, true), 0x04034b50);
  assert.equal(new DataView(one.buffer).getUint32(one.length - 22, true), 0x06054b50);
  assert.equal(Zip.build([]).length, 22);
});

// Unit tests for the diagram renderer (src/shared/diagram.js, DIAGRAMS.md).
//   node --test tests/unit/diagram.test.mjs
// Fixtures: tests/unit/diagram-fixtures.yaml (valid specs of every kind and broken specs with the messages
// they must produce). The visual check is tools/diagram-gallery.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = path.join(ROOT, 'src', 'shared', 'diagram.js');
await import(pathToFileURL(FILE).href);
const D = globalThis.SDDiagram;
const FX = yaml.load(fs.readFileSync(path.join(ROOT, 'tests', 'unit', 'diagram-fixtures.yaml'), 'utf8'));
const VALID = FX.valid;
const BROKEN = FX.broken;
const WIDTHS = [960, 360];

/** Minimal XML well-formedness check: balanced tags, quoted attributes, known entities, no stray "<" or "&". */
function wellFormed(xml) {
  const stack = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|<!--[\s\S]*?-->|([^<]+)/g;
  let m;
  let pos = 0;
  while ((m = re.exec(xml))) {
    if (m.index !== pos) return `unexpected markup at ${pos}: ${xml.slice(pos, pos + 40)}`;
    pos = re.lastIndex;
    if (m[5] != null) {
      const bad = m[5].match(/&(?!(?:amp|lt|gt|quot|#39|#\d+|#x[0-9a-f]+);)/i);
      if (bad) return `bare & in text near "${m[5].slice(0, 40)}"`;
      continue;
    }
    if (m[2] == null) continue;
    for (const a of (m[3] || '').matchAll(/="([^"]*)"/g)) if (/&(?!(?:amp|lt|gt|quot|#39|#\d+);)/.test(a[1])) return `bare & in attribute ${a[0]}`;
    if (m[1]) { if (stack.pop() !== m[2]) return `</${m[2]}> does not close the open element`; }
    else if (!m[4]) stack.push(m[2]);
  }
  if (pos !== xml.length) return `unparsed markup at ${pos}: ${xml.slice(pos, pos + 40)}`;
  return stack.length ? `unclosed <${stack[stack.length - 1]}>` : '';
}
const ids = (svg) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
function info(svg) {
  const vb = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
  const min = svg.match(/data-min-width="(\d+)"/);
  const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
  return { w: Number(vb[3]), h: Number(vb[4]), minWidth: min ? Number(min[1]) : 0, minFont: sizes.length ? Math.min(...sizes) : Infinity, layout: (svg.match(/data-layout="([^"]*)"/) || [])[1] || '' };
}

test('API: kinds, node types and helpers', () => {
  assert.deepEqual([...D.kinds], ['arch', 'seq', 'state', 'class', 'bars', 'timeline', 'grid', 'ring', 'stack', 'tree', 'raw']);
  const types = ['client', 'user', 'dns', 'cdn', 'lb', 'gateway', 'service', 'worker', 'scheduler', 'cache', 'db', 'objstore', 'search', 'queue', 'log', 'external', 'box', 'note'];
  assert.deepEqual(Object.keys(D.nodeTypes).sort(), types.slice().sort());
  for (const t of types) {
    const n = D.nodeTypes[t];
    assert.equal(n.type, t);
    assert.ok(n.name && n.desc && n.desc.length < 90 && /\.$/.test(n.desc), `${t} has a display name and a one-line description`);
    assert.ok(n.w > 30 && n.h > 30, `${t} has a default size`);
  }
  assert.equal(D.shapes, D.nodeTypes);
  for (const fn of ['render', 'validate', 'measure', 'shape', 'arrow', 'defs', 'nodeSize']) assert.equal(typeof D[fn], 'function', fn);
});

test('every valid fixture validates without errors', () => {
  for (const spec of VALID) assert.deepEqual(D.validate(spec), [], `${spec.id} should be valid`);
});

test('every valid fixture renders at 960 and 360 px as well-formed, accessible SVG', () => {
  for (const spec of VALID) for (const width of WIDTHS) {
    const svg = D.render(spec, { width });
    const where = `${spec.id} @${width}`;
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, where);
    assert.equal(wellFormed(svg), '', where);
    assert.match(svg, /\srole="img"/, where);
    assert.match(svg, /\swidth="100%"/, where);
    assert.match(svg, /style="max-width:[\d.]+px"/, where);
    const lab = svg.match(/aria-labelledby="([^"]+)"/)[1].split(' ');
    assert.deepEqual(lab, [`${spec.id}-title`, `${spec.id}-desc`], where);
    assert.ok(svg.includes(`<title id="${spec.id}-title">`) && svg.includes(`<desc id="${spec.id}-desc">`), where);
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    assert.ok(svg.includes(`>${esc(spec.title)}</title>`), `${where}: title text`);
    assert.ok(svg.includes(`>${esc(spec.alt.trim())}</desc>`) || svg.includes(`>${esc(spec.alt)}</desc>`), `${where}: alt text`);
    assert.ok(!/<script|\son\w+=/i.test(svg), `${where}: no scripts or handlers`);
    assert.ok(!/(fill|stroke)="#/.test(svg), `${where}: colours come from variables`);
  }
});

test('element ids are unique within each SVG and prefixed with the spec id', () => {
  for (const spec of VALID) for (const width of WIDTHS) {
    const svg = D.render(spec, { width });
    const list = ids(svg);
    assert.equal(new Set(list).size, list.length, `${spec.id} @${width}: duplicate ids ${list}`);
    for (const id of list) assert.ok(id.startsWith(`${spec.id}-`), `${spec.id}: id ${id} is not prefixed`);
  }
  const a = D.render(VALID[0], { width: 600, uid: 'two' });
  assert.ok(ids(a).every((id) => id.startsWith(`${VALID[0].id}-two-`)), 'uid option keeps two copies of a diagram apart');
});

test('effective text stays at 11 px or more at the chosen width', () => {
  for (const spec of VALID) for (const width of [960, 680, 560, 420, 360, 320]) {
    const i = info(D.render(spec, { width }));
    const shown = i.minWidth > width ? i.minWidth : Math.min(width, i.w);   // the page scrolls when data-min-width > width
    const eff = (i.minFont * shown) / i.w;
    if (spec.kind === 'raw') continue;  // raw drawings use the author's sizes
    assert.ok(i.minFont >= 12, `${spec.id}: nominal text is 12 px or more (found ${i.minFont})`);
    assert.ok(eff >= 11 - 1e-6, `${spec.id} @${width}: effective text ${eff.toFixed(2)} px (natural ${i.w}, min-width ${i.minWidth})`);
  }
});

test('narrow widths: arch and state transpose, scroll keeps the layout, charts stack, trees indent', () => {
  const hld = VALID.find((s) => s.id === 'fx-hld-sangamlink');
  assert.match(info(D.render(hld, { width: 1400 })).layout, /^(wide|compact)$/, 'wide screens keep the authored orientation');
  assert.match(info(D.render(hld, { width: 360 })).layout, /transposed/);
  const palette = VALID.find((s) => s.id === 'fx-arch-palette');
  const p = info(D.render(palette, { width: 360 }));
  assert.doesNotMatch(p.layout, /transposed/);
  assert.ok(p.minWidth > 360, 'narrow: scroll signals data-min-width');
  assert.equal(info(D.render(VALID.find((s) => s.id === 'fx-latency-log'), { width: 360 })).layout, 'stacked');
  assert.equal(info(D.render(VALID.find((s) => s.id === 'fx-trie'), { width: 360 })).layout, 'indented');
  const states = VALID.find((s) => s.id === 'fx-payment-states');
  const t = D.render(Object.assign({}, states, { narrow: 'scroll' }), { width: 360 });
  assert.doesNotMatch(info(t).layout, /transposed/);
});

test('output is deterministic, also in a fresh script context', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(FILE, 'utf8'), ctx, { filename: FILE });
  for (const spec of VALID) for (const width of WIDTHS) {
    const a = D.render(spec, { width });
    assert.equal(D.render(JSON.parse(JSON.stringify(spec)), { width }), a, `${spec.id} @${width} twice`);
    ctx.__spec = JSON.stringify(spec);
    const b = vm.runInContext(`SDDiagram.render(JSON.parse(__spec), { width: ${width} })`, ctx);
    assert.equal(b, a, `${spec.id} @${width} in another context`);
  }
});

test('validation catches every broken fixture with a precise message', () => {
  for (const b of BROKEN) {
    const msgs = D.validate(b.spec);
    assert.ok(msgs.length, `${JSON.stringify(b.spec).slice(0, 80)} should fail`);
    for (const want of b.expect) assert.ok(msgs.some((m) => m.includes(want)), `expected "${want}" in:\n  ${msgs.join('\n  ')}`);
    for (const m of msgs) assert.equal(typeof m, 'string');
  }
  const spec = { id: 'm01-l7-hld', kind: 'arch', title: 'T', alt: 'A.', nodes: [{ id: 'user', type: 'client', label: 'Phone', at: [0, 0] }, { id: 'lb', type: 'lb', label: 'LB', at: [1, 0] }, { id: 'api', type: 'service', label: 'API', at: [2, 0] }], edges: [{ from: 'user', to: 'lb' }, { from: 'lb', to: 'api' }, { from: 'api', to: 'dbx' }] };
  assert.deepEqual(D.validate(spec), ['m01-l7-hld: edge 3 (api → dbx) points to missing node "dbx"']);
  const warned = D.validate(VALID.find((s) => s.id === 'fx-arch-palette'), { warnings: true });
  assert.ok(warned.some((w) => typeof w === 'object' && w.level === 'warn' && /scroll/.test(w.msg)), 'warnings are opt-in objects');
});

test('broken specs never break rendering, except unsafe raw SVG and unknown kinds', () => {
  for (const b of BROKEN) {
    const onlyColours = b.spec.kind === 'raw' && D.validate(b.spec).every((m) => m.includes('use only var(--d-'));
    if ((b.spec.kind === 'raw' && !onlyColours) || !D.kinds.includes(b.spec.kind)) { assert.throws(() => D.render(b.spec, { width: 600 })); continue; }
    const svg = D.render(b.spec, { width: 600 });
    assert.equal(wellFormed(svg), '', JSON.stringify(b.spec).slice(0, 60));
  }
  assert.throws(() => D.render(null), /spec must be an object/);
});

test('raw SVG: clean drawings keep their content and get title, desc and style', () => {
  const raw = VALID.find((s) => s.kind === 'raw');
  const svg = D.render(raw, { width: 400 });
  assert.match(svg, /viewBox="0 0 360 120"/);
  assert.ok(svg.includes('Server B (+40 ms)') && svg.includes('<style>') && svg.includes('.d-text'));
  for (const bad of ['<svg viewBox="0 0 9 9"><set attributeName="href" to="javascript:x"/></svg>', '<svg viewBox="0 0 9 9"><use xlink:href="other.svg#a"/></svg>', '<svg viewBox="0 0 9 9"><image href="data:image/png;base64,AA"/></svg>', '<svg viewBox="0 0 9 9"><style>@import url(x.css);</style></svg>']) {
    assert.ok(D.validate({ id: 'r', kind: 'raw', title: 'T', alt: 'A.', svg: bad }).length, bad);
    assert.throws(() => D.render({ id: 'r', kind: 'raw', title: 'T', alt: 'A.', svg: bad }), /not drawn/);
  }
  assert.deepEqual(D.validate({ id: 'r', kind: 'raw', title: 'T', alt: 'A.', svg: '<svg viewBox="0 0 9 9"><text x="1" y="5" class="d-text">one = two, fill: 80%</text><path d="M0 0H9" class="d-line" marker-end="url(#r-m)"/></svg>' }), []);
});

test('never colour alone: hot items get a dashed halo and a marker; legends name the tones', () => {
  const pay = D.render(VALID.find((s) => s.id === 'fx-payments-hld'), { width: 960 });
  assert.match(pay, /d-tone-hot/);
  assert.match(pay, /class="d-halo"/);
  assert.match(pay, /class="d-mk"/);
  const geo = D.render(VALID.find((s) => s.id === 'fx-geohash'), { width: 600 });
  for (const t of ['query cell', 'neighbour, searched too', 'surge: too many riders']) assert.ok(geo.includes(`>${t}</text>`), t);
});

test('canvas helpers: shape, arrow, defs and nodeSize', () => {
  for (const t of Object.keys(D.nodeTypes)) {
    const s = D.shape(t, 10, 20, 140, 64, { label: 'Redirect service', sub: '12 pods', tone: 'accent', badge: '×3' });
    assert.equal(wellFormed(s), '', t);
    assert.match(s, /^<g class="d-node/, t);
    assert.ok(s.includes('Redirect') && s.includes('×3'), t);
  }
  assert.match(D.shape('nonsense', 0, 0, 80, 40, { label: 'x' }), /d-box/);
  const a = D.arrow(0, 0, 200, 0, { kind: 'event', label: '40K QPS', tone: 'hot', step: 2 });
  assert.equal(wellFormed(a), '');
  assert.match(a, /d-dash/);
  assert.ok(a.includes('40K QPS') && a.includes('>2</text>'));
  const d1 = D.defs('canvas-a'), d2 = D.defs('canvas-b');
  assert.equal(wellFormed(d1), '');
  assert.match(d1, /^<defs><style>/);
  const i1 = ids(d1), i2 = ids(d2);
  assert.ok(i1.length >= 8 && i1.every((id) => id.startsWith('canvas-a-')));
  assert.equal(new Set(i1).size, i1.length);
  assert.ok(i1.every((id) => !i2.includes(id)), 'two prefixes never clash');
  for (const id of ['canvas-a-arrow', 'canvas-a-arrow-accent', 'canvas-a-tri', 'canvas-a-diamond', 'canvas-a-diamond-o', 'canvas-a-grid']) assert.ok(i1.includes(id), id);
  const n = D.nodeSize('service', { label: 'Redirect service', sub: '12 pods, stateless' });
  assert.ok(n.w >= D.measure('Redirect service', 13.5, 600) + 20 && n.h >= 44);
});

test('measure: deterministic, pessimistic and proportional', () => {
  assert.equal(D.measure('Redirect service', 13.5, 600), D.measure('Redirect service', 13.5, 600));
  assert.ok(Math.abs(D.measure('PostgreSQL', 26) - 2 * D.measure('PostgreSQL', 13)) < 1e-9);
  assert.ok(D.measure('PostgreSQL', 13, 700) > D.measure('PostgreSQL', 13, 400));
  assert.ok(D.measure('abc', 12) < D.measure('abcd', 12));
  // Chromium's Noto Sans widths (the widest common UI font here): the estimate must not be smaller.
  const noto400 = { 'Redirect service': 0.4614, PostgreSQL: 0.5476, 'miss ≈ 4K QPS': 0.5121 };   // em per character, canvas measureText
  for (const [t, emPerChar] of Object.entries(noto400)) assert.ok(D.measure(t, 100) >= emPerChar * [...t].length * 100 * 0.995, t);
  assert.ok(D.measure('漢字', 10) >= 20 && D.measure('😀', 10) >= 12, 'wide scripts and emoji are counted wide');
});

test('labels wrap to two balanced lines before the node grows', () => {
  const w = D._internal.wrapText('L7 load balancer', { size: 13.5, weight: 600, prefW: 80, maxW: 200, maxLines: 2 });
  assert.deepEqual(w.lines, ['L7 load', 'balancer']);
  const forced = D._internal.wrapText('Phone\\nbrowser', { size: 13.5, weight: 600, prefW: 200, maxW: 200, maxLines: 2 });
  assert.deepEqual(forced.lines, ['Phone', 'browser'], 'a literal \\n forces a break');
  assert.equal(D._internal.wrapText('x'.repeat(80), { size: 13.5, prefW: 100, maxW: 120, maxLines: 2 }).fits, false);
});

test('values are formatted in readable units', () => {
  const fv = D._internal.fmtValue;
  assert.equal(fv(120000000, 'ns'), '120 ms');
  assert.equal(fv(20000, 'ns'), '20 µs');
  assert.equal(fv(1, 'ns'), '1 ns');
  assert.equal(fv(2500000000, 'B'), '2.5 GB');
  assert.equal(fv(150000, 'QPS'), '150,000 QPS');
  assert.equal(fv(45, '%'), '45%');
});

test('rendering 200 typical specs takes under a second', () => {
  const specs = [];
  for (let i = 0; i < 200; i++) { const s = JSON.parse(JSON.stringify(VALID[i % VALID.length])); s.id = `${s.id}-${i}`; specs.push(s); }
  const t0 = performance.now();
  for (const s of specs) D.render(s, { width: 680 });
  const ms = performance.now() - t0;
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});

test('the validator context (tools/lib/shared.mjs) loads the renderer as a classic script', async () => {
  const { loadShared } = await import(pathToFileURL(path.join(ROOT, 'tools', 'lib', 'shared.mjs')).href);
  const sh = loadShared(ROOT);
  assert.deepEqual(sh.errors.filter((e) => /diagram/.test(e.file)), []);
  assert.ok(sh.has('SDDiagram.render') && sh.has('SDDiagram.validate'));
  const svg = sh.call('SDDiagram.render', VALID[0], { width: 360 });
  assert.equal(svg, D.render(VALID[0], { width: 360 }));
  assert.deepEqual(sh.call('SDDiagram.validate', VALID[0]), []);
});

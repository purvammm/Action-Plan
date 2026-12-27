// Unit tests for the diagram renderer (src/app/40-diagram.js).
//
// Every fixture in tests/unit/diagram-fixtures.json, and every diagram in src/content when js-yaml is available
// (NODE_PATH from /root/.cache/tools/env.sh), is rendered at the widths the app shows it at: 274 px (a 320 px phone),
// 336 px (390 px phone), 628 px (1024 px laptop with the sidebar) and 684 px (lesson column on a wide screen).
// Checks: valid accessible SVG; no font below 12 px and no frame wider than the width it is shown at (so text renders
// at its nominal size); text inside the frame; for flows, nodes inside the frame, no overlapping nodes, edge labels
// that cover no node and no other label, edges that do not run through other nodes, words never cut mid-word, and
// left-to-right, banded or top-to-bottom layout chosen as documented.
//
//   node tests/unit/diagram.test.mjs            (exit code 1 on any failure)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const window = {};
vm.runInNewContext(readFileSync(path.join(root, 'src/app/40-diagram.js'), 'utf8'), { window });
const D = window.GA.diagram;

const fixtures = JSON.parse(readFileSync(path.join(root, 'tests/unit/diagram-fixtures.json'), 'utf8')).map((s) => ['fixture', s]);
const content = [];
try {
  const yaml = createRequire(import.meta.url)('js-yaml');
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.ya?ml$/.test(f)) {
        let doc = null;
        try { doc = yaml.load(readFileSync(p, 'utf8')); } catch (e) { continue; } // a writer's file mid-edit
        for (const s of (doc && doc.diagrams) || []) if (s && s.type) content.push([path.relative(root, p), s]);
      }
    }
  };
  walk(path.join(root, 'src/content'));
} catch (e) {
  console.log('note: js-yaml not found, so only the fixtures are checked (source /root/.cache/tools/env.sh first)');
}

const WIDTHS = [[274, true], [336, true], [628, false], [684, false]];
let failures = 0, checks = 0;
const fail = (where, msg) => { failures++; if (failures <= 60) console.log(`FAIL ${where}: ${msg}`); };
const inset = (r, d) => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d });
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (p, r) => p[0] > r.x && p[0] < r.x + r.w && p[1] > r.y && p[1] < r.y + r.h;

/** Sample points along an SVG path made of M, L, C and Q commands (absolute coordinates, as the renderer writes them). */
function samplePath(d) {
  const toks = d.match(/[MLCQ]|-?\d+(?:\.\d+)?/g) || [];
  const pts = [];
  let i = 0, cur = [0, 0], cmd = null;
  const num = () => Number(toks[i++]);
  while (i < toks.length) {
    if (/[MLCQ]/.test(toks[i])) cmd = toks[i++];
    if (cmd === 'M') { cur = [num(), num()]; pts.push(cur); }
    else if (cmd === 'L') { const p = [num(), num()]; for (let t = 0.1; t <= 1.0001; t += 0.1) pts.push([cur[0] + (p[0] - cur[0]) * t, cur[1] + (p[1] - cur[1]) * t]); cur = p; }
    else if (cmd === 'Q') { const c = [num(), num()], p = [num(), num()]; for (let t = 0.1; t <= 1.0001; t += 0.1) { const u = 1 - t; pts.push([u * u * cur[0] + 2 * u * t * c[0] + t * t * p[0], u * u * cur[1] + 2 * u * t * c[1] + t * t * p[1]]); } cur = p; }
    else if (cmd === 'C') { const c1 = [num(), num()], c2 = [num(), num()], p = [num(), num()]; for (let t = 0.05; t <= 1.0001; t += 0.05) { const u = 1 - t; pts.push([u * u * u * cur[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p[0], u * u * u * cur[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p[1]]); } cur = p; }
    else i++;
  }
  return pts;
}

function checkSvg(where, svg, width) {
  checks++;
  if (!/^<svg\b/.test(svg)) { fail(where, 'output does not start with <svg'); return; }
  if (/NaN|undefined|Infinity/.test(svg)) fail(where, 'NaN, undefined or Infinity in the SVG');
  if (!/role="img"/.test(svg)) fail(where, 'missing role="img"');
  const lab = /aria-labelledby="([^"]+) ([^"]+)"/.exec(svg);
  if (!lab || !svg.includes(`<title id="${lab[1]}">`) || !svg.includes(`<desc id="${lab[2]}">`)) fail(where, 'title/desc not linked by aria-labelledby');
  const vb = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);
  if (!vb) { fail(where, 'no viewBox'); return; }
  const W = Number(vb[1]), H = Number(vb[2]);
  if (W > width + 0.5) fail(where, `frame ${W} px wide is shown in ${width} px, so text would shrink below its size`);
  for (const m of svg.matchAll(/font-size="([\d.]+)"/g)) if (Number(m[1]) < 12) { fail(where, `font-size ${m[1]} below 12`); break; }
  // text extents (rotated text excluded)
  for (const m of svg.matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)" font-size="([\d.]+)"([^>]*)>([^<]*)<\/text>/g)) {
    const [, xs, ys, fs, rest, raw] = m;
    if (/transform=/.test(rest)) continue;
    const txt = raw.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const bold = /font-weight="(\d+)"/.exec(rest);
    const w = D.textWidth(txt, Number(fs), bold && Number(bold[1]) >= 600);
    const anchor = (/text-anchor="(\w+)"/.exec(rest) || [])[1] || 'start';
    const x = Number(xs), x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    if (x0 < -1 || x0 + w > W + 1) { fail(where, `text "${txt}" runs outside the frame (${Math.round(x0)}..${Math.round(x0 + w)} of ${W})`); break; }
    if (Number(ys) < 0 || Number(ys) > H) { fail(where, `text "${txt}" outside the frame vertically`); break; }
  }
}

function checkFlow(where, spec, width, narrow) {
  checks++;
  const F = D.layoutFlow(spec, { narrow, width });
  if (F.empty) return F;
  const nums = [F.W, F.H, ...F.nodes.flatMap((n) => [n.x, n.y, n.w, n.h]), ...F.labels.flatMap((l) => [l.x, l.y, l.w, l.h])];
  if (nums.some((v) => !Number.isFinite(v))) { fail(where, 'non-finite geometry'); return F; }
  if (narrow && F.dir !== 'tb') fail(where, `narrow layout is ${F.dir}, expected tb`);
  if (spec.direction === 'tb' && F.dir !== 'tb') fail(where, 'direction tb ignored');
  for (const n of F.nodes) {
    if (n.x < -0.5 || n.y < -0.5 || n.x + n.w > F.W + 0.5 || n.y + n.h > F.H + 0.5) fail(where, `node ${n.id} outside the frame`);
    // words are never cut mid-word unless one word is wider than the whole diagram
    const c = n.c;
    const label = String(n.node.label == null ? '' : n.node.label).replace(/\s+/g, ' ').trim();
    const cutOk = /\S{26,}/.test(label);
    let at = 0;
    for (let i = 0; i < c.lines.length && !cutOk; i++) {
      const line = c.lines[i];
      if (!label.startsWith(line, at)) { fail(where, `node ${n.id}: lines do not reproduce "${label}"`); break; }
      at += line.length;
      if (at >= label.length) break;
      if (label[at] === ' ') at++;
      else if (!/[-/._:]$/.test(line)) { fail(where, `node ${n.id}: "${label}" cut mid-word after "${line}"`); break; }
    }
    for (const l of c.lines) if (D.textWidth(l, c.fs, true) > c.tw + 0.5) { fail(where, `node ${n.id}: line "${l}" wider than its node`); break; }
  }
  for (let i = 0; i < F.nodes.length; i++) for (let j = i + 1; j < F.nodes.length; j++) {
    if (overlaps(F.nodes[i], F.nodes[j])) fail(where, `nodes ${F.nodes[i].id} and ${F.nodes[j].id} overlap`);
  }
  for (const l of F.labels) {
    for (const n of F.nodes) if (overlaps(inset(l, 1), n)) fail(where, `label "${l.text}" covers node ${n.id}`);
    if (l.x < -0.5 || l.x + l.w > F.W + 0.5) fail(where, `label "${l.text}" outside the frame`);
  }
  for (let i = 0; i < F.labels.length; i++) for (let j = i + 1; j < F.labels.length; j++) {
    if (overlaps(inset(F.labels[i], 1), F.labels[j])) fail(where, `labels "${F.labels[i].text}" and "${F.labels[j].text}" overlap`);
  }
  for (const e of F.edges) {
    if (e.from === e.to) continue;
    const pts = samplePath(e.d);
    for (const n of F.nodes) {
      if (n.id === e.from || n.id === e.to) continue;
      const r = inset(n, 3);
      if (pts.some((p) => inside(p, r))) { fail(where, `edge ${e.from}->${e.to} runs through node ${n.id}`); break; }
    }
  }
  return F;
}

for (const [src, spec] of [...fixtures, ...content]) {
  for (const [width, narrow] of WIDTHS) {
    const where = `${src} ${spec.id} (${spec.type}) at ${width}px`;
    let svg = '';
    try { svg = D.render(spec, { narrow, width }); } catch (e) { fail(where, `render threw ${e.stack}`); continue; }
    checkSvg(where, svg, width);
    if (spec.type === 'flow') { try { checkFlow(where, spec, width, narrow); } catch (e) { fail(where, `layout threw ${e.stack}`); } }
  }
  // without a width the old contract still holds: narrow frames are about 340 px, wide ones at most 760 px
  for (const narrow of [true, false]) {
    const svg = D.render(spec, { narrow });
    const W = Number((/viewBox="0 0 ([\d.]+)/.exec(svg) || [])[1] || 0);
    if (spec.type !== 'svg' && W > (narrow ? 340 : 760) + 0.5) fail(`${src} ${spec.id}`, `default ${narrow ? 'narrow' : 'wide'} frame is ${W} px`);
  }
}

// Layout choices on specific fixtures
const fx = Object.fromEntries(fixtures.map(([, s]) => [s.id, s]));
const L = (id, width, narrow) => D.layoutFlow(fx[id], { width, narrow });
assert.equal(L('fx-fanout4', 684, false).dir, 'lr', 'four branches fit left to right on a wide screen');
assert.equal(L('fx-fanout4', 274, true).rows[2].length, 4, 'four short branches sit side by side on a 320 px phone');
assert.ok(L('fx-fanout6', 274, true).rows.length > 3, 'six long branches are split into several rows on a phone');
assert.equal(L('fx-chain9', 684, false).dir, 'bands', 'a nine-step chain wraps into bands on a wide screen');
assert.equal(L('fx-tb', 684, false).dir, 'tb', 'direction tb is kept on a wide screen');
assert.equal(L('fx-agentloop', 274, true).rows.length, 5, 'the agent loop keeps one row per rank on a phone');
assert.equal(L('fx-tb', 274, true).rows[1].length, 3, 'three parallel checks stay side by side on a 320 px phone');
assert.ok(L('fx-tb', 274, true).nodes.every((n) => n.c.fs >= 12), 'labels never below 12 px');
// text width estimates stay at or above the measured Noto Sans widths (Chromium, 650 weight): never too optimistic
assert.ok(D.textWidth('Approval', 13, true) >= 57.3, 'bold width estimate');
assert.ok(D.textWidth('preferences', 12, false) >= 66, 'regular width estimate');
// wrapping prefers spaces, then delimiters, and cuts a word only when nothing else fits
assert.equal(JSON.stringify(D.wrap('Answer or hand-over', 60, 13, true)), JSON.stringify(['Answer', 'or hand-', 'over']));
assert.equal(JSON.stringify(D.wrap('labs/m05-pravah/verify.sh', 80, 12, false)), JSON.stringify(['labs/m05-', 'pravah/', 'verify.sh']));

console.log(`diagram renderer: ${fixtures.length} fixtures and ${content.length} content diagrams at ${WIDTHS.length} widths; ${checks} checks; ${failures} failure(s)`);
if (failures) process.exit(1);

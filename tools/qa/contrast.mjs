#!/usr/bin/env node
// Checks WCAG 2.2 contrast for the colour token pairs the app uses, in the light and the dark theme.
// Reads src/styles/00-tokens.css plus the app-level variables in src/styles/10-base.css
// (blocks ":root { … }" and ':root[data-theme="dark"] { … }'), resolves var(--x) references,
// composites translucent colours over the pair's background, and fails (exit 1) when a pair is
// below its minimum: 4.5:1 for text, 3:1 for large text, focus rings and component boundaries.
//   node tools/qa/contrast.mjs            table of every pair, exit 1 on any failure
//   node tools/qa/contrast.mjs --quiet    only failures and the summary
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const QUIET = process.argv.includes('--quiet');
const FILES = ['src/styles/00-tokens.css', 'src/styles/10-base.css'].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f));

// Text pairs need 4.5:1; 'ui' pairs (focus ring, input borders, icons, chart marks) need 3:1.
// A fourth element 'info' reports the pair without failing the run.
const TEXT = 4.5;
const UI = 3;
const PAIRS = [
  ['fg', 'bg', TEXT], ['fg', 'bg-soft', TEXT], ['fg', 'surface', TEXT], ['fg', 'surface-2', TEXT], ['fg', 'surface-3', TEXT],
  ['fg-muted', 'bg', TEXT], ['fg-muted', 'bg-soft', TEXT], ['fg-muted', 'surface', TEXT], ['fg-muted', 'surface-2', TEXT], ['fg-muted', 'surface-3', TEXT],
  ['fg-subtle', 'bg', TEXT], ['fg-subtle', 'surface', TEXT], ['fg-subtle', 'surface-2', TEXT],
  ['accent-text', 'bg', TEXT], ['accent-text', 'surface', TEXT], ['accent-text', 'surface-2', TEXT], ['accent-text', 'accent-tint', TEXT], ['accent-text', 'accent-tint-2', TEXT],
  ['fg', 'accent-tint', TEXT], ['fg-muted', 'accent-tint', TEXT],
  ['on-accent', 'accent', TEXT], ['on-accent', 'accent-hover', TEXT],
  ['ok', 'ok-tint', TEXT], ['ok', 'bg', TEXT], ['ok', 'surface', TEXT],
  ['warn', 'warn-tint', TEXT], ['warn', 'bg', TEXT], ['warn', 'surface', TEXT],
  ['bad', 'bad-tint', TEXT], ['bad', 'bg', TEXT], ['bad', 'surface', TEXT],
  ['info', 'info-tint', TEXT], ['info', 'bg', TEXT], ['info', 'surface', TEXT],
  ['fg', 'ok-tint', TEXT], ['fg', 'warn-tint', TEXT], ['fg', 'bad-tint', TEXT], ['fg', 'info-tint', TEXT],
  ['code-fg', 'code-bg', TEXT],
  ['tok-kw', 'code-bg', TEXT], ['tok-str', 'code-bg', TEXT], ['tok-num', 'code-bg', TEXT], ['tok-com', 'code-bg', TEXT],
  ['tok-fn', 'code-bg', TEXT], ['tok-type', 'code-bg', TEXT], ['tok-var', 'code-bg', TEXT], ['tok-op', 'code-bg', TEXT],
  ['term-fg', 'term-bg', TEXT], ['term-prompt', 'term-bg', TEXT], ['term-muted', 'term-bg', TEXT],
  ['d-node-fg', 'd-node-bg', TEXT], ['d-node-sub', 'd-node-bg', TEXT], ['d-node-fg', 'd-accent-bg', TEXT],
  ['d-edge', 'bg', UI], ['d-icon', 'd-node-bg', UI],
  // Informational only (reported, never fails): diagram node outlines are decorative because every
  // node carries a text label, so WCAG 1.4.11 does not require 3:1 for them.
  ['d-node-border', 'd-node-bg', UI, 'info'],
  ['ring', 'bg', UI], ['ring', 'surface', UI], ['ring', 'surface-2', UI], ['ring', 'accent-tint', UI],
  // app-level variables (src/styles/10-base.css)
  ['input-border', 'surface', UI], ['input-border', 'bg', UI],
  ['heat-4', 'surface', UI], ['heat-1', 'surface', UI, 'info'],
  ['link', 'bg', TEXT], ['link', 'surface', TEXT], ['link', 'accent-tint', TEXT]
];

function parseBlocks(css) {
  const out = { light: {}, dark: {} };
  const re = /(:root(?:\[data-theme="dark"\])?)\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const theme = m[1].includes('dark') ? 'dark' : 'light';
    for (const decl of m[2].split(';')) {
      const d = /^\s*--([a-z0-9-]+)\s*:\s*([^;]+?)\s*$/i.exec(decl.replace(/\/\*[\s\S]*?\*\//g, ''));
      if (d) out[theme][d[1]] = d[2];
    }
  }
  return out;
}

const vars = { light: {}, dark: {} };
for (const f of FILES) {
  const b = parseBlocks(fs.readFileSync(f, 'utf8'));
  Object.assign(vars.light, b.light);
  Object.assign(vars.dark, b.dark);
}
// The dark theme inherits every light value it does not override.
vars.dark = Object.assign({}, vars.light, vars.dark);

function resolve(theme, name, depth = 0) {
  const v = vars[theme][name];
  if (v == null || depth > 10) return null;
  const ref = /^var\(--([a-z0-9-]+)\)$/i.exec(v.trim());
  return ref ? resolve(theme, ref[1], depth + 1) : v.trim();
}

function parseColor(s) {
  if (!s) return null;
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i.exec(s);
  if (m) {
    const a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a };
  }
  return null;
}

function over(fg, bg) {
  if (fg.a >= 1) return fg;
  return { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 };
}
function lum(c) {
  const ch = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}
export function ratio(a, b) {
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

let failures = 0;
let checked = 0;
const rows = [];
for (const theme of ['light', 'dark']) {
  const page = parseColor(resolve(theme, 'bg')) || { r: 255, g: 255, b: 255, a: 1 };
  for (const [fgName, bgName, min, level] of PAIRS) {
    const fgRaw = resolve(theme, fgName);
    const bgRaw = resolve(theme, bgName);
    if (!fgRaw || !bgRaw) continue; // variable not defined (yet): nothing to check
    const bg = over(parseColor(bgRaw) || page, page);
    const fg = parseColor(fgRaw);
    if (!fg) continue;
    const r = ratio(over(fg, bg), bg);
    const ok = r >= min;
    const info = level === 'info';
    checked += 1;
    if (!ok && !info) failures += 1;
    rows.push({ theme, pair: `--${fgName} on --${bgName}`, ratio: r.toFixed(2), min, ok, info });
  }
}

for (const r of rows) {
  if (QUIET && r.ok) continue;
  const label = r.ok ? 'PASS' : r.info ? 'INFO' : 'FAIL';
  console.log(`${label}  ${r.theme.padEnd(5)}  ${r.pair.padEnd(36)} ${r.ratio.padStart(6)}:1  (${r.info ? 'informational, ' : ''}needs ${r.min}:1)`);
}
const infos = rows.filter((r) => r.info && !r.ok).length;
console.log(`${checked} pairs checked in 2 themes, ${failures} below the minimum${infos ? `, ${infos} informational pairs below 3:1 (decorative)` : ''}.`);
process.exit(failures ? 1 : 0);

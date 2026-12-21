// Checks WCAG contrast for the colour pairs the interface uses, in light and dark themes.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../load.mjs';

const css = fs.readFileSync(path.join(ROOT, 'src/styles-1.css'), 'utf8');
const vars = (block) => Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const light = vars(css.slice(css.indexOf(':root {'), css.indexOf('@media (prefers-color-scheme: dark)')));
const dark = vars(css.slice(css.indexOf(':root[data-theme="dark"]'), css.indexOf('* { box-sizing')));
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const text = [['ink', 'paper'], ['ink-2', 'paper'], ['ink-2', 'paper-2'], ['ink-2', 'paper-3'], ['teal', 'paper'], ['teal', 'paper-2'], ['on-teal', 'teal'], ['teal', 'teal-2'],
  ['apricot-ink', 'paper'], ['apricot-ink', 'paper-2'], ['apricot-ink', 'apricot-2'], ['rose', 'paper'], ['rose', 'rose-2'], ['ink', 'rose-2'], ['paper', 'rose'],
  ['ink', 'apricot-2'], ['ink', 'paper-3'], ['ink', 'teal-2']];
const nonText = [['focus', 'paper'], ['horizon', 'paper'], ['line', 'paper']];
let fail = 0;
for (const [name, v] of [['light', light], ['dark', dark]]) {
  const rows = text.map(([a, b]) => [a, b, ratio(v[a], v[b]), 4.5]).concat(nonText.map(([a, b]) => [a, b, ratio(v[a], v[b]), a === 'line' ? 1 : 3]));
  const low = rows.filter((r) => r[2] < r[3]);
  fail += low.length;
  const min = Math.min(...rows.filter((r) => r[3] === 4.5).map((r) => r[2]));
  console.log(`${name}: ${rows.length} pairs checked, lowest text contrast ${min.toFixed(2)}:1` + (low.length ? `, BELOW: ${low.map((r) => `${r[0]}/${r[1]} ${r[2].toFixed(2)}`).join(', ')}` : ''));
}
process.exit(fail ? 1 : 0);

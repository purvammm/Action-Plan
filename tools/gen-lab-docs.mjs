#!/usr/bin/env node
// Generates each lab folder's README.md from src/content/mNN/lab.yaml (AUTHORING §10), and a README.md
// index for each machine-coding folder that has none (labs/mc/NN-problem, AUTHORING §5).
//
//   node tools/gen-lab-docs.mjs              write the READMEs that changed
//   node tools/gen-lab-docs.mjs --check      exit 1 when a README is out of date (or an index is missing)
//   node tools/gen-lab-docs.mjs --only m03   one lab (lab id, module id or folder name)
//   node tools/gen-lab-docs.mjs --root <dir> another content root (tests)
//
// Course embeds become plain GitHub Markdown: {{lesson:…}} → the lesson number and title, {{fact:…}} → the
// figure with its source and date, {{term:…}} → the term, {{diagram:…}} → its title and description,
// {{widget:…}} → a note that the course app has the interactive version; callouts map to GitHub alerts.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadContent, ROOT } from './lib/content.mjs';
import { mapOutsideFences } from './lib/text.mjs';

const WIDGET_NAMES = {
  estimator: 'estimation calculator', latency: 'latency waterfall', 'lb-sim': 'load-balancer simulator', 'cache-sim': 'cache simulator',
  ring: 'consistent-hashing ring', quorum: 'quorum simulator', shards: 'shard hot-spot simulator', 'rate-limiter': 'rate-limiter simulator',
  canvas: 'design canvas', mock: 'timed mock round',
};
const ALERTS = { TIP: 'TIP', NOTE: 'NOTE', WATCH: 'WARNING', WARNING: 'WARNING', PROD: 'IMPORTANT', INTERVIEW: 'NOTE' };
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

/** Course Markdown → GitHub Markdown for a README. */
export function toGithubMarkdown(src, loaded) {
  if (src == null) return '';
  const outline = new Map();
  for (const m of loaded.raw.course.modules || []) for (const l of m.lessons || []) outline.set(l.id, l);
  const facts = new Map(loaded.facts.filter((f) => f && f.id).map((f) => [f.id, f]));
  const terms = new Map(((loaded.raw.banks.glossary) || []).filter((g) => isObj(g.data)).map((g) => [g.data.id, g.data]));
  const inline = (line) => line
    .replace(/\{\{lesson:([\w-]+)\}\}/g, (_, id) => { const l = outline.get(id); return l ? `lesson ${l.num}, *${l.title}*` : id; })
    .replace(/\{\{fact:([\w-]+)\}\}/g, (_, id) => {
      const f = facts.get(id);
      if (!f) return id;
      const when = [f.period, [f.source, f.checked ? `checked ${f.checked}` : ''].filter(Boolean).join(', ')].filter(Boolean).join('; ');
      return `${f.value}${f.unit ? ` ${f.unit}` : ''}${when ? ` (${when})` : ''}`;
    })
    .replace(/\{\{term:([\w-]+)\}\}/g, (_, id) => (terms.get(id) ? terms.get(id).term : id));
  const out = mapOutsideFences(String(src), (line) => {
    let m;
    if (/^\s*:::\s*(rev-hide|rev-only)?\s*$/.test(line)) return '';
    if ((m = /^(\s*)\{\{diagram:([\w-]+)\}\}\s*$/.exec(line))) {
      const d = loaded.diagrams[m[2]];
      return d ? `${m[1]}> **Diagram: ${d.title}.** ${String(d.alt || '').replace(/\s+/g, ' ').trim()}` : `${m[1]}> **Diagram:** see the lab page in the course.`;
    }
    if ((m = /^(\s*)\{\{widget:([\w-]+)[^}]*\}\}\s*$/.exec(line))) return `${m[1]}> The course app has an interactive ${WIDGET_NAMES[m[2]] || m[2]} for this step.`;
    if ((m = /^(\s*>\s*)\[!([A-Z]+)\](.*)$/.exec(line))) return `${m[1]}[!${ALERTS[m[2]] || 'NOTE'}]${m[3]}`;
    return inline(line);
  });
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

/** The README text for one lab page. */
export function labReadme(lab, file, loaded) {
  const md = (s) => toGithubMarkdown(s, loaded);
  const mod = (loaded.raw.course.modules || []).find((m) => m.id === lab.module) || {};
  const parts = [`<!-- Generated from ${file} by tools/gen-lab-docs.mjs; edit the YAML -->`, `# ${lab.title}`];
  const meta = [mod.num != null ? `Module ${mod.num}, *${mod.title}*` : null, lab.minutes ? `${lab.minutes} minutes` : null, lab.memory ? `Memory: ${lab.memory}` : null].filter(Boolean);
  if (meta.length) parts.push(meta.join(' · '));
  const section = (title, body) => { if (body != null && String(body).trim()) parts.push(`## ${title}`, md(body)); };
  section('Goal', lab.goal);
  section('Set-up', lab.setup);
  if (Array.isArray(lab.steps) && lab.steps.length) {
    parts.push('## Steps');
    lab.steps.forEach((s, i) => { if (isObj(s)) parts.push(`### ${i + 1}. ${s.title}`, md(s.body)); });
  }
  section('Expected output', lab.expected);
  const dir = String(lab.dir || '').replace(/\/+$/, '');
  if (dir && fs.existsSync(path.join(loaded.root, dir, 'expected-output.txt'))) parts.push('The full expected output is in [`expected-output.txt`](expected-output.txt).');
  section('Verify', lab.verify);
  section('Done when', lab.done);
  if (Array.isArray(lab.failures) && lab.failures.length) {
    parts.push('## If something goes wrong');
    for (const f of lab.failures) if (isObj(f)) parts.push(`### ${md(f.symptom)}`, `**Cause:** ${md(f.cause)}`, `**Fix:** ${md(f.fix)}`);
  }
  section('Clean-up', lab.cleanup);
  section('Reflection', lab.reflection);
  return parts.join('\n\n') + '\n';
}

/** The README index for a machine-coding folder (only written when the folder has none). */
export function mcReadme(page, file, loaded) {
  const dir = String(page.mc.dir).replace(/\/+$/, '');
  const has = (p) => fs.existsSync(path.join(loaded.root, dir, p));
  const rows = [
    ['PROMPT.md', 'The problem as an interviewer gives it'],
    ['starter/', 'Your starting point for the timed build'],
    ['solution/', 'The model solution: a Maven project with tests'],
    ['DESIGN.md', 'Class and sequence diagrams with notes'],
    ['RUBRIC.md', 'The machine-coding rubric applied to this problem'],
  ].filter(([p]) => has(p));
  const run = isObj(page.example) && isObj(page.example.run) && page.example.run.cmd ? page.example.run.cmd : './mvnw -q -B verify';
  const parts = [
    `<!-- Created by tools/gen-lab-docs.mjs from ${file} because this folder had no README; edit it freely -->`,
    `# ${page.title} (${page.mc.problem})`,
    `Lesson ${page.num} of the course${page.mc.timebox ? ` · timed build: ${page.mc.timebox} minutes` : ''}.`,
    '| Path | Contents |\n|---|---|\n' + rows.map(([p, what]) => `| [${p}](${p}) | ${what} |`).join('\n'),
  ];
  if (has('solution')) parts.push('## Run the tests', '```bash\ncd solution\n' + run + '\n```');
  return parts.join('\n\n') + '\n';
}

/** Every README this tool owns: [{ path (root-relative), text, mode: 'generated'|'index', source }]. */
export function plannedReadmes(loaded, { only = null } = {}) {
  const out = [];
  const match = (...keys) => !only || keys.some((k) => k && (k === only || String(k).startsWith(`${only}-`) || String(k).includes(only)));
  for (const m of loaded.raw.course.modules || []) {
    const page = m.lab && loaded.raw.pages[m.lab];
    if (!page || !isObj(page.data) || typeof page.data.dir !== 'string') continue;
    const dir = page.data.dir.replace(/\/+$/, '');
    if (!match(m.lab, m.id, dir)) continue;
    out.push({ path: `${dir}/README.md`, text: labReadme(page.data, page.file, loaded), mode: 'generated', source: page.file, dirExists: fs.existsSync(path.join(loaded.root, dir)) });
  }
  for (const [id, page] of Object.entries(loaded.raw.pages)) {
    const d = page.data;
    if (!isObj(d) || d.kind !== 'mc' || !isObj(d.mc) || typeof d.mc.dir !== 'string') continue;
    const dir = d.mc.dir.replace(/\/+$/, '');
    if (!match(id, dir, d.mc.problem)) continue;
    out.push({ path: `${dir}/README.md`, text: mcReadme(d, page.file, loaded), mode: 'index', source: page.file, dirExists: fs.existsSync(path.join(loaded.root, dir)) });
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const args = { check: false, only: null, root: ROOT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--only') args.only = argv[++i];
    else if (argv[i] === '--root') args.root = path.resolve(argv[++i]);
    else if (argv[i] === '--help' || argv[i] === '-h') { const lines = fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1); console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); return; }
    else { console.error(`Unknown argument ${argv[i]}`); process.exit(2); }
  }
  const loaded = loadContent({ dev: true, root: args.root });
  const plans = plannedReadmes(loaded, { only: args.only });
  const stale = [], written = [], skipped = [];
  for (const p of plans) {
    const abs = path.join(args.root, p.path);
    if (!p.dirExists) { skipped.push(`${p.path} (the folder does not exist yet)`); continue; }
    const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    if (p.mode === 'index' && current != null) continue;   // indexes are only created, never overwritten
    if (current === p.text) continue;
    if (p.mode === 'generated' && current != null && !current.startsWith('<!-- Generated from')) {
      // A hand-written README in a lab folder: the lab YAML is the source, so it is replaced (and reported).
      console.warn(`note: ${p.path} was not generated by this tool; it is replaced with the version from ${p.source}`);
    }
    if (args.check) stale.push(`${p.path} (${current == null ? 'missing' : 'out of date'}; generated from ${p.source})`);
    else { fs.writeFileSync(abs, p.text); written.push(p.path); }
  }
  for (const s of skipped) console.log(`skipped ${s}`);
  if (args.check) {
    if (stale.length) { console.log(`✗ ${stale.length} README file(s) need regenerating; run node tools/gen-lab-docs.mjs:\n  ${stale.join('\n  ')}`); process.exitCode = 1; }
    else console.log(`✓ ${plans.length - skipped.length} lab and machine-coding README file(s) are up to date`);
  } else {
    for (const w of written) console.log(`wrote ${w}`);
    console.log(`✓ ${written.length} written, ${plans.length - written.length - skipped.length} already up to date${skipped.length ? `, ${skipped.length} skipped` : ''}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();

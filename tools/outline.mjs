#!/usr/bin/env node
// Prints a compact outline of a module, so writers of quizzes, labs, reviews and interview questions can see
// what the lessons teach without reading every content file:
//   node tools/outline.mjs m07            lessons: title, minutes, exam tasks, "in simple words", headings,
//                                         tables (captions and first column), mistakes, flashcards, quick questions
//   node tools/outline.mjs m07 --brief    titles, headings and flashcards only
//   node tools/outline.mjs m07 --ids      every id in the module (lessons, runs, diagrams, questions)
import { loadContent } from './load-content.mjs';

const args = process.argv.slice(2);
const mid = args.find((a) => /^m\d\d$/.test(a));
const BRIEF = args.includes('--brief');
const IDS = args.includes('--ids');
if (!mid) { console.error('usage: node tools/outline.mjs mNN [--brief|--ids]'); process.exit(2); }

const C = loadContent();
const m = C.modules.find((x) => x.id === mid);
if (!m) { console.error(`module ${mid} not found`); process.exit(1); }

const flat = (v) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const blocks = (b) => (Array.isArray(b) ? b : b ? [b] : []);

console.log(`# ${m.id} · Module ${m.num}: ${m.title} (${m.sessions} sessions, phase ${m.phase})`);
if (!BRIEF && m.objectives) m.objectives.forEach((o) => console.log(`  objective: ${o}`));
const parts = ['lab', 'review', 'checkpoint', 'quiz', 'summary', 'cheatsheet', 'references'].filter((k) => m[k] && (!Array.isArray(m[k]) || m[k].length));
console.log(`  has: ${parts.join(', ') || 'lessons only'}`);

for (const l of m.lessons || []) {
  console.log(`\n## ${l.id} · ${l.num} ${l.title} (${l.minutes} min, ${l.label}; exam ${(l.exam || []).join(', ')}; prereqs ${(l.prereqs || []).join(', ')})`);
  if (IDS) {
    const ids = [];
    const visit = (v) => {
      if (Array.isArray(v)) return v.forEach(visit);
      if (!v || typeof v !== 'object') return;
      if (v.type === 'diagram' && v.id) ids.push(`diagram ${v.id}`);
      if (v.run && v.run.id) ids.push(`run ${v.run.id}`);
      if (v.type === 'widget') ids.push(`widget ${v.widget}/${v.preset}`);
      Object.values(v).forEach(visit);
    };
    visit(l);
    (l.quick || []).forEach((q) => ids.push(`quick ${q.id}`));
    console.log('  ' + ids.join('\n  '));
    continue;
  }
  if (!BRIEF) console.log(`  simple: ${cut(flat(l.simple), 400)}`);
  for (const b of blocks(l.how)) {
    if (typeof b === 'string' || (b && b.type === 'md')) {
      const md = typeof b === 'string' ? b : b.md;
      for (const line of md.split('\n')) if (/^#{3,4} /.test(line)) console.log(`  ${line.replace(/^#+ /, '- ')}`);
    } else if (b && b.type === 'table' && !BRIEF) {
      console.log(`  table: ${b.caption || ''} [${b.head.join(' | ')}] rows: ${b.rows.map((r) => flat(String(r[0]))).join('; ')}`);
    } else if (b && b.type === 'diagram' && !BRIEF) {
      console.log(`  diagram ${b.id}: ${b.title}`);
    } else if (b && b.type === 'widget') {
      console.log(`  widget ${b.widget}/${b.preset}`);
    }
  }
  if (!BRIEF) (l.examples || []).forEach((e) => console.log(`  example: ${e.title}`));
  if (!BRIEF) (l.mistakes || []).forEach((x) => console.log(`  mistake: ${cut(flat(x.mistake), 160)}`));
  ((l.recall && l.recall.cards) || []).forEach((c) => console.log(`  card: ${cut(flat(c.front), 120)} → ${cut(flat(c.back), 160)}`));
  if (!BRIEF) (l.quick || []).forEach((q) => console.log(`  quick (${q.type}): ${cut(flat(q.stem), 180)}`));
  if (!BRIEF && l.interview) console.log(`  interview: ${cut(flat(l.interview.answer), 300)}`);
}
if (m.lab && !IDS) console.log(`\n## lab ${m.lab.id}: ${m.lab.title}\n  goal: ${cut(flat(m.lab.goal), 500)}\n  done: ${cut(flat(m.lab.done), 400)}\n  steps: ${(m.lab.steps || []).map((s) => s.title).join(' / ')}`);
if (m.quiz && m.quiz.length && !IDS) console.log(`\n## quiz: ${m.quiz.length} questions (${[...new Set(m.quiz.map((q) => q.type))].join(', ')})`);

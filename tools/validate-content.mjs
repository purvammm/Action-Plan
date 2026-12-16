// Content checks: completeness of all 60 days, valid references, routine time ranges, duplicate detection.
// Usage: node tools/validate-content.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src', 'data');
const ctx = { window: {} };
ctx.window.window = ctx.window;
vm.createContext(ctx.window);
for (const f of readdirSync(dataDir).filter((x) => x.endsWith('.js')).sort()) vm.runInContext(readFileSync(join(dataDir, f), 'utf8'), ctx.window, { filename: f });
const D = ctx.window.AOB.data;

const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);
const nonEmpty = (v) => (Array.isArray(v) ? v.length > 0 && v.every((x) => String(x).trim()) : typeof v === 'string' && v.trim().length > 0);

// ----- Days -----
const days = D.days;
if (days.length !== 60) err('Expected 60 days, found ' + days.length);
const seen = new Set();
for (const d of days) {
  if (seen.has(d.day)) err('Duplicate day ' + d.day); seen.add(d.day);
  for (const k of ['theme', 'objective', 'lesson', 'explanation', 'affirmations', 'reflection', 'action', 'actionMini', 'mistake', 'difficulty', 'review', 'takeaway']) if (!nonEmpty(d[k])) err(`Day ${d.day}: missing ${k}`);
  const f = d.feature || {};
  for (const k of ['title', 'what', 'why', 'how', 'duration', 'example', 'struggle', 'mini']) if (!nonEmpty(f[k])) err(`Day ${d.day}: feature missing ${k}`);
  if (!Array.isArray(f.how) || f.how.length < 3) err(`Day ${d.day}: feature.how should have at least 3 steps`);
  if (!d.meditation || !D.meditations.find((m) => m.id === d.meditation.script)) err(`Day ${d.day}: bad meditation script`);
  if (d.meditation && d.meditation.deepScript && !D.meditations.find((m) => m.id === d.meditation.deepScript)) err(`Day ${d.day}: bad deep meditation script`);
  if (!d.meditation || !nonEmpty(d.meditation.focus)) err(`Day ${d.day}: meditation focus missing`);
  if (!D.micro[d.micro]) err(`Day ${d.day}: unknown micro ${d.micro}`);
  if (!D.bedtime[d.bedtime]) err(`Day ${d.day}: unknown bedtime ${d.bedtime}`);
  if (!d.journal || !D.journalSections.find((s) => s.id === d.journal.section) || !nonEmpty(d.journal.prompt)) err(`Day ${d.day}: bad journal`);
  if (d.affirmations.length < 2) warn(`Day ${d.day}: fewer than 2 affirmations`);
  if (d.reflection.length < 2) warn(`Day ${d.day}: fewer than 2 reflection questions`);
  if (D.reviewDays.includes(d.day) && !d.reviewDay) err(`Day ${d.day}: should be flagged reviewDay`);
  if (!D.reviewDays.includes(d.day) && d.reviewDay) err(`Day ${d.day}: flagged reviewDay but not in reviewDays`);
  if (f.link && !/^#\//.test(f.link.to)) err(`Day ${d.day}: bad link ${f.link.to}`);
}
for (let n = 1; n <= 60; n++) if (!seen.has(n)) err('Missing day ' + n);

// ----- Routine totals per mode (dedicated practice time) -----
function minutes(item, d, mode) {
  if (item.id === 'm-meditate' && d.meditation) { if (mode === 'std' && d.meditation.std) return d.meditation.std; if (mode === 'deep' && d.meditation.deep) return d.meditation.deep; }
  if (item.id === 'm-feature' && d.feature.minutes && typeof d.feature.minutes[mode] === 'number') return d.feature.minutes[mode];
  return item.minutes[mode];
}
const ranges = { min: [5, 10], std: [25, 35], deep: [45, 60] };
const totals = { min: [], std: [], deep: [] };
for (const d of days) for (const mode of Object.keys(ranges)) {
  let t = 0;
  for (const it of D.items) {
    if (!(mode in it.minutes) || it.realWorld) continue;
    if (it.requires === 'revision' && !d.revision) continue;
    if (it.optionalIn && it.optionalIn.includes(mode)) continue;
    t += minutes(it, d, mode);
  }
  totals[mode].push(t);
  const [a, b] = ranges[mode];
  if (t < a || t > b) err(`Day ${d.day}: ${mode} total ${t} min outside ${a}–${b}`);
}

// ----- Tokens -----
const allowed = new Set(Object.keys(D.fallbacks).concat(['name', 'obstacle', 'response', 'control']));
const tokenRe = /\{\{(\w+)\}\}/g;
const scan = (obj, where) => { const s = JSON.stringify(obj); let m; while ((m = tokenRe.exec(s))) if (!allowed.has(m[1])) err(`${where}: unknown token {{${m[1]}}}`); };
scan(D.days, 'days'); scan(D.practices, 'practices'); scan(D.micro, 'micro'); scan(D.bedtime, 'bedtime'); scan(D.meditations, 'meditations'); scan(D.help, 'help'); scan(D.faq, 'faq');

// ----- Sources referenced -----
const srcIds = new Set(D.sources.map((s) => s.id));
if (srcIds.size !== D.sources.length) err('Duplicate source ids');
const refd = new Set();
const collect = (arr) => arr.forEach((x) => (x.sources || []).forEach((id) => refd.add(id)));
collect(Object.values(D.practices)); collect(Object.values(D.micro)); collect(Object.values(D.bedtime)); collect(D.techniques);
for (const id of refd) if (!srcIds.has(id)) err('Unknown source id referenced: ' + id);
for (const s of D.sources) for (const k of ['title', 'author', 'type', 'contribution', 'practices', 'limits', 'access']) if (!nonEmpty(s[k])) err(`Source ${s.id}: missing ${k}`);
for (const s of D.sources) if (!s.url && !s.ref) err(`Source ${s.id}: needs url or ref`);

// ----- Techniques -----
const techFields = ['what', 'origin', 'purpose', 'traditional', 'mechanism', 'support', 'limits', 'mistakes', 'when', 'howLong', 'frequency', 'example', 'helping', 'modify', 'include'];
const techIds = new Set();
for (const t of D.techniques) {
  if (techIds.has(t.id)) err('Duplicate technique ' + t.id); techIds.add(t.id);
  for (const k of techFields) if (!nonEmpty(t[k])) err(`Technique ${t.id}: missing ${k}`);
  if (!['core', 'recommended', 'situational', 'experimental', 'low', 'caution'].includes(t.cls)) err(`Technique ${t.id}: bad cls`);
  if (!t.ev || !Object.keys(t.ev).length) err(`Technique ${t.id}: no evidence labels`);
}
const requiredTech = ['law-of-assumption', 'law-of-attraction', 'living-in-the-end', 'feeling-wish-fulfilled', 'sats', 'first-person-visualisation', 'mental-rehearsal', 'inner-conversations', 'mental-diet', 'revision', 'lullaby', 'congratulatory-scene', 'imaginal-conversations', 'self-concept', 'identity-manifestation', 'future-self-visualisation', 'acting-as-if', 'persistence', 'detachment', 'inspired-action', 'scripting', 'future-self-journaling', 'gratitude-journaling', 'affirmations', 'robotic-affirmations', 'mirror-work', '369', '55x5', 'future-letter', 'evidence-journaling', 'belief-identification', 'cognitive-reframing', 'success-visualisation', 'manifestation-lists', 'vision-boards', 'mindfulness', 'breath-awareness', 'body-scan', 'guided-visualisation', 'loving-kindness', 'acceptance', 'emotional-release', 'self-compassion', 'emotional-awareness', 'present-moment', 'relaxation-sleep', 'intrusive-thoughts', 'outcome-anxiety', 'mental-contrasting', 'woop', 'implementation-intentions', 'identity-habits', 'meaningful-action', 'opportunity-recognition', 'environment-design', 'habit-stacking', 'progress-monitoring', 'weekly-reflection'];
for (const id of requiredTech) if (!techIds.has(id)) err('Missing technique: ' + id);

// ----- Struggles, help, FAQ, meditations -----
for (const s of D.struggles) for (const k of ['means', 'appears', 'recognise', 'example', 'respond', 'exercise', 'short', 'professional']) if (!nonEmpty(s[k])) err(`Struggle ${s.id}: missing ${k}`);
for (const s of D.struggles) if (s.help && !D.help.find((x) => x.id === s.help)) err(`Struggle ${s.id}: unknown help ${s.help}`);
for (const s of D.struggles) for (const p of s.practices || []) if (!techIds.has(p)) err(`Struggle ${s.id}: unknown technique ${p}`);
for (const a of D.assessment) if (!D.struggles.find((s) => s.id === a.id)) err('Assessment item without struggle: ' + a.id);
if (D.help.length !== 17) err('Expected 17 help situations, found ' + D.help.length);
for (const x of D.help) { for (const k of ['happening', 'reassurance', 'ground', 'journal', 'next', 'avoid']) if (!nonEmpty(x[k])) err(`Help ${x.id}: missing ${k}`); if (!x.exercise || !nonEmpty(x.exercise.steps)) err(`Help ${x.id}: missing exercise`); if (x.meditation && !D.meditations.find((m) => m.id === x.meditation)) err(`Help ${x.id}: bad meditation`); }
if (D.faq.length < 26) err('Expected at least 26 FAQ entries, found ' + D.faq.length);
const reqMed = ['grounding-3', 'morning-5', 'mindfulness-10', 'self-concept-10', 'future-self-10', 'manifestation-15', 'emotional-reset', 'doubt', 'gratitude', 'self-compassion', 'evening-relax', 'sats-bedtime'];
for (const id of reqMed) if (!D.meditations.find((m) => m.id === id)) err('Missing meditation ' + id);
for (const m of D.meditations) for (const k of ['posture', 'preparation', 'breathing', 'focus', 'wandering', 'sleepy', 'finish']) if (!nonEmpty(m[k])) err(`Meditation ${m.id}: missing ${k}`);
for (const m of D.meditations) if (!m.steps || m.steps.length < 8) err(`Meditation ${m.id}: too few steps`);

// ----- Repetition check across days -----
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3);
const jacc = (a, b) => { const A = new Set(a), B = new Set(b); let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i || 1); };
for (const field of ['lesson', 'takeaway', 'mistake', 'difficulty', 'objective', 'theme']) {
  const vals = days.map((d) => ({ n: d.day, w: norm(d[field]) }));
  for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) { const s = jacc(vals[i].w, vals[j].w); if (s > 0.6) warn(`Similar ${field}: Day ${vals[i].n} and Day ${vals[j].n} (${s.toFixed(2)})`); }
}
const titles = days.map((d) => d.feature.title.toLowerCase());
titles.forEach((t, i) => { if (titles.indexOf(t) !== i) err('Duplicate feature title: ' + t); });

// ----- Feature duration text must match the minutes the routine actually uses -----
const featItem = D.items.find((i) => i.id === 'm-feature');
for (const d of days) {
  const txt = d.feature.duration;
  for (const [label, mode] of [['Minimum', 'min'], ['Standard', 'std'], ['Deep', 'deep']]) {
    const m = new RegExp(label + '\\s+(\\d+)\\s*min').exec(txt);
    if (!m) { err(`Day ${d.day}: feature.duration lacks "${label} N min"`); continue; }
    const actual = minutes(featItem, d, mode);
    if (Number(m[1]) !== actual) err(`Day ${d.day}: feature.duration says ${label} ${m[1]} min but routine uses ${actual}`);
  }
}

const summ = (a) => `${Math.min(...a)}–${Math.max(...a)}`;
console.log(`Days: ${days.length} · Techniques: ${D.techniques.length} · Struggles: ${D.struggles.length} · Help: ${D.help.length} · FAQ: ${D.faq.length} · Conflicts: ${D.conflicts.length} · Meditations: ${D.meditations.length} · Sources: ${D.sources.length}`);
console.log(`Routine totals (min): Minimum ${summ(totals.min)} · Standard ${summ(totals.std)} · Deep ${summ(totals.deep)}`);
const featureCounts = {}; days.forEach((d) => { featureCounts[d.micro] = (featureCounts[d.micro] || 0) + 1; });
console.log('Micro-practice variety:', Object.keys(featureCounts).length, 'variants; bedtime variety:', new Set(days.map((d) => d.bedtime)).size, 'variants; meditation scripts used:', new Set(days.map((d) => d.meditation.script)).size);
if (warnings.length) { console.log('\nWarnings (' + warnings.length + '):'); warnings.forEach((w) => console.log('  - ' + w)); }
if (errors.length) { console.log('\nERRORS (' + errors.length + '):'); errors.forEach((e) => console.log('  - ' + e)); process.exit(1); }
console.log('\nAll content checks passed.');

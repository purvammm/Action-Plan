// Validation for content outside the modules: interview bank, glossary, cheat
// sheets, projects, practice exams, drills, checkpoints and extra pages.
// Missing files are warnings while the course is being written and errors with --strict.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, validateQuestion } from './content.mjs';

export const INTERVIEW_CATS = {
  linux: { name: 'Linux and container internals', count: 16 },
  docker: { name: 'Docker images, builds and runtime', count: 20 },
  supply: { name: 'Supply-chain security', count: 10 },
  arch: { name: 'Kubernetes architecture and API', count: 18 },
  workloads: { name: 'Pods and workloads', count: 22 },
  net: { name: 'Networking, DNS and traffic', count: 22 },
  config: { name: 'Configuration and storage', count: 14 },
  sched: { name: 'Scheduling and autoscaling', count: 14 },
  security: { name: 'Security', count: 14 },
  packaging: { name: 'Helm, Kustomize and operators', count: 8 },
  troubleshoot: { name: 'Troubleshooting scenarios', count: 12 },
  ops: { name: 'Cluster operations and managed Kubernetes', count: 10 },
};
export const CHEATSHEET_IDS = ['cs-linux', 'cs-dockerfile', 'cs-docker-compose', 'cs-kubectl', 'cs-pod-fields', 'cs-probes', 'cs-services', 'cs-gateway', 'cs-netpol', 'cs-storage', 'cs-scheduling', 'cs-autoscalers', 'cs-rbac', 'cs-pod-security', 'cs-helm-kustomize', 'cs-troubleshooting', 'cs-kubeadm-etcd', 'cs-exam-day'];
export const PAGE_IDS = ['setup', 'version-matrix', 'changes-2026', 'ingress-migration', 'flowcharts', 'gallery'];
const TYPES = ['concept', 'scenario', 'yaml', 'command', 'design', 'behavioural'];
const isUrl = (u) => /^https:\/\/\S+$/.test(String(u || ''));

export function validateExtras(all, errs, warn) {
  const missing = (what) => warn.push(`${what}: not written yet`);
  const lessonIds = new Set(Object.values(all.modules).flatMap((m) => (m.lessons || []).map((l) => l.id)));
  const moduleIds = new Set(Object.keys(all.course.modules));

  // ---------------------------------------------------------- interview bank
  const qs = Object.entries(all.interview || {}).filter(([k]) => k.startsWith('questions')).flatMap(([, v]) => v?.questions || []);
  if (!qs.length) missing('interview/questions-*.yaml');
  else {
    const ids = new Set();
    const byCat = {};
    const musts = new Set();
    for (const q of qs) {
      const w = `interview ${q.id || '?'}`;
      if (!q.id || ids.has(q.id)) errs.push(`${w}: missing or duplicate id`);
      ids.add(q.id);
      if (!INTERVIEW_CATS[q.cat]) errs.push(`${w}: cat must be one of ${Object.keys(INTERVIEW_CATS).join(', ')}`);
      byCat[q.cat] = (byCat[q.cat] || 0) + 1;
      if (!TYPES.includes(q.type)) errs.push(`${w}: type must be one of ${TYPES.join(', ')}`);
      if (!['easy', 'medium', 'hard'].includes(q.difficulty)) errs.push(`${w}: difficulty must be easy, medium or hard`);
      if (!['high', 'medium', 'low'].includes(q.freq)) errs.push(`${w}: freq must be high, medium or low`);
      for (const k of ['q', 'answer', 'why']) if (!q[k]) errs.push(`${w}: ${k} missing`);
      if (!Array.isArray(q.followUps) || q.followUps.length !== 2 || q.followUps.some((f) => !f.q || !f.a)) errs.push(`${w}: exactly 2 followUps with q and a`);
      for (const m of q.modules || []) if (!moduleIds.has(m)) errs.push(`${w}: unknown module ${m}`);
      if (q.must) { if (musts.has(q.must)) errs.push(`${w}: must-include #${q.must} used twice`); musts.add(q.must); }
    }
    for (const [c, def] of Object.entries(INTERVIEW_CATS)) if ((byCat[c] || 0) < def.count) errs.push(`interview: category ${c} has ${byCat[c] || 0} questions, needs ${def.count}`);
    for (let i = 1; i <= 37; i++) if (!musts.has(i)) errs.push(`interview: must-include question #${i} is missing`);
    if (qs.length < 180) errs.push(`interview: ${qs.length} questions, needs 180+`);
  }
  const pr = all.interview?.practice;
  if (!pr) missing('interview/practice.yaml');
  else {
    if ((pr.drills || []).length < 10) errs.push('interview/practice.yaml: needs 10 scenario drills');
    for (const d of pr.drills || []) for (const k of ['id', 'title', 'prompt', 'clues', 'rootCause', 'fix', 'talkTrack']) if (!d[k]) errs.push(`practice drill ${d.id}: ${k} missing`);
    if ((pr.designs || []).length < 5) errs.push('interview/practice.yaml: needs 5 design exercises');
    for (const d of pr.designs || []) for (const k of ['id', 'title', 'minutes', 'brief', 'model', 'rubric']) if (!d[k]) errs.push(`design ${d.id}: ${k} missing`);
    if ((pr.mocks || []).length < 4) errs.push('interview/practice.yaml: needs 4 mock formats');
    if (!pr.rubric || (pr.rubric.dimensions || []).length !== 5) errs.push('interview/practice.yaml: rubric needs 5 dimensions');
    else {
      for (const d of pr.rubric.dimensions) for (const lv of [1, 2, 3, 4]) if (!d.levels?.[lv]) errs.push(`rubric ${d.id}: level ${lv} missing`);
      const sc = (pr.rubric.examples || []).map((x) => x.score);
      if (!sc.includes(2) || !sc.includes(4)) errs.push('rubric: written examples of a 2 and a 4 are required');
    }
    if ((pr.star || []).length < 4) errs.push('interview/practice.yaml: needs 4+ STAR prompts');
  }

  // ---------------------------------------------------------- glossary
  const terms = all.glossary?.terms || [];
  if (!terms.length) missing('glossary.yaml');
  else {
    if (terms.length < 150) errs.push(`glossary: ${terms.length} terms, needs 150+`);
    const seen = new Set();
    for (const t of terms) {
      if (!t.term || !t.def) errs.push(`glossary ${t.term || '?'}: term and def required`);
      const k = String(t.term).toLowerCase();
      if (seen.has(k)) errs.push(`glossary: duplicate term ${t.term}`);
      seen.add(k);
      if (!moduleIds.has(t.module)) errs.push(`glossary ${t.term}: module must be a module id`);
    }
  }

  // ---------------------------------------------------------- cheat sheets
  const sheets = all.cheatsheets?.sheets || [];
  if (!sheets.length) missing('cheatsheets.yaml');
  else {
    const ids = new Set(sheets.map((s) => s.id));
    for (const id of CHEATSHEET_IDS) if (!ids.has(id)) errs.push(`cheatsheets: ${id} missing`);
    for (const s of sheets) if (!s.title || !s.body) errs.push(`cheatsheet ${s.id}: title and body required`);
  }

  // ---------------------------------------------------------- pages
  for (const id of PAGE_IDS) {
    const p = all.pages?.[id];
    if (!p) { missing(`pages/${id}.yaml`); continue; }
    if (!p.title) errs.push(`pages/${id}: title required`);
    if (id === 'changes-2026') for (const it of p.items || []) if (!(it.sources || []).length || it.sources.some((s) => !isUrl(s.url) || !s.checked)) errs.push(`changes-2026 "${it.title}": every item needs sources with url and checked date`);
    if (id === 'gallery' && (p.manifests || []).length < 30) errs.push(`gallery: ${(p.manifests || []).length} manifests, needs 30`);
  }

  // ---------------------------------------------------------- projects
  const projects = all.projects?.projects || [];
  if (!projects.length) missing('projects.yaml');
  else for (const id of ['P1', 'P2', 'P3', 'P4']) {
    const p = projects.find((x) => x.id === id);
    if (!p) { errs.push(`projects: ${id} missing`); continue; }
    for (const k of ['title', 'problem', 'features', 'stack', 'milestones', 'acceptance', 'rubric', 'readme', 'bullets', 'publish']) if (!p[k] || (Array.isArray(p[k]) && !p[k].length)) errs.push(`project ${id}: ${k} missing`);
  }

  // ---------------------------------------------------------- practice exams
  const exams = all.exams?.exams || [];
  if (!exams.length) missing('exams.yaml');
  else {
    if (exams.length !== 2) errs.push('exams: exactly 2 practice exams expected');
    for (const ex of exams) {
      if ((ex.tasks || []).length !== 16) errs.push(`exam ${ex.id}: 16 tasks expected (has ${(ex.tasks || []).length})`);
      if (ex.folder && !existsSync(join(ROOT, ex.folder))) errs.push(`exam ${ex.id}: folder ${ex.folder} missing`);
      for (const t of ex.tasks || []) for (const k of ['id', 'domain', 'points', 'title', 'task', 'solution']) if (t[k] == null) errs.push(`exam ${ex.id} task ${t.id}: ${k} missing`);
    }
  }

  // ---------------------------------------------------------- drills
  const drills = all.drills?.drills || [];
  if (!drills.length) missing('drills.yaml');
  else {
    if (drills.length < 24) errs.push(`drills: ${drills.length} states, needs 24`);
    for (const d of drills) {
      for (const k of ['id', 'title', 'layer', 'symptom', 'commands', 'cause', 'fix', 'prevention']) if (!d[k]) errs.push(`drill ${d.id}: ${k} missing`);
      if (d.cause) validateQuestion({ id: d.id, q: 'cause', type: 'single', options: d.cause.options }, 'drill', errs, warn, null);
    }
  }

  // ---------------------------------------------------------- checkpoints
  const cps = all.checkpoints?.checkpoints || [];
  if (!cps.length) missing('checkpoints/cp*.yaml');
  else for (const id of Object.keys(all.course.checkpoints)) {
    const c = cps.find((x) => x.id === id);
    if (!c) { errs.push(`checkpoints: ${id} missing`); continue; }
    if (!c.mixed || !c.practical || !c.walkthrough) errs.push(`checkpoint ${id}: mixed, practical and walkthrough required`);
    for (const m of c.mixed?.modules || []) if (!moduleIds.has(m)) errs.push(`checkpoint ${id}: unknown module ${m}`);
  }
  void lessonIds;
}

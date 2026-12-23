/* Test fixture (not course content): module 2 with two paired 30-minute lessons, a lab, a weekly review
   and the phase 1 checkpoint, so every session kind appears in the plan. */
const q2 = (id, stem, lesson) => ({ id, type: 'single', stem, difficulty: 2, lesson,
  options: [{ text: 'Right', correct: true, why: 'Fixture right.' }, { text: 'Wrong', correct: false, why: 'Fixture wrong.' }, { text: 'Also wrong', correct: false, why: 'Fixture wrong.' }] });
const l2 = (n, title, minutes) => ({
  id: 'm02-l' + n, num: '2.' + n, title, minutes, label: n === 4 ? 'High priority' : 'Core', prereqs: [], exam: ['1.1'],
  simple: 'Fixture simple words for ' + title + '.', analogy: { text: 'Fixture analogy.', limit: 'Fixture limit.' }, how: 'Fixture how.',
  examples: [], tryIt: [], mistakes: [{ mistake: 'M1', fix: 'F1' }, { mistake: 'M2', fix: 'F2' }], production: 'P', deeper: 'D',
  interview: { answer: 'A', followups: [{ q: 'Q1?', a: 'A1' }, { q: 'Q2?', a: 'A2' }] },
  recall: { line: 'Recall ' + n, cards: [{ front: 'IAM card ' + n + ' front', back: 'IAM card ' + n + ' back' }, { front: 'IAM card ' + n + ' second', back: 'Second back' }] },
  quick: [q2('m02-l' + n + '-q1', 'IAM quick ' + n + ' one?', 'm02-l' + n), q2('m02-l' + n + '-q2', 'IAM quick ' + n + ' two?', 'm02-l' + n), q2('m02-l' + n + '-q3', 'IAM quick ' + n + ' three?', 'm02-l' + n)],
  refs: [{ title: 'IAM User Guide', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html' }]
});
COURSE.addModule({
  id: 'm02', num: 2, phase: 1, title: 'IAM, KMS and secrets', sessions: 6,
  intro: 'Fixture introduction to identity and access.',
  objectives: ['Read a policy', 'Assume a role', 'Encrypt with KMS', 'Store a secret'],
  lessons: [l2(1, 'Users, groups and roles', 60), l2(2, 'Policy structure', 30), l2(3, 'Policy evaluation order', 30), l2(4, 'KMS and Secrets Manager', 60)],
  lab: { id: 'm02-lab', title: 'Least-privilege roles', minutes: 60, project: 'P1', milestone: 'M2 identity', billing: { hourly: true, warning: 'Fixture warning.', timerMinutes: 50 },
    goal: 'G', done: 'D', ran: 'R', setup: 'S', steps: [{ title: 'One' }, { title: 'Two' }], verify: { code: { lang: 'bash', code: 'bash verify.sh', illustrative: 'fixture' } },
    failures: [], cleanup: { code: { lang: 'bash', code: 'bash cleanup.sh', illustrative: 'fixture' } }, cost: { items: [], sessionHours: 1 }, reflection: 'R?', folder: 'labs/m02-iam' },
  review: { id: 'm02-review', title: 'Weekly review: modules 1 and 2', covers: ['m01', 'm02'], steps: ['Redo the **two** questions you missed most.', 'Explain the evaluation order aloud.'], quiz: { count: 12, from: ['m01', 'm02'] }, focus: 'Fixture focus.' },
  checkpoint: { id: 'm02-checkpoint', title: 'Phase 1 checkpoint', test: [q2('m02-cp-q01', 'Checkpoint one?', 'm02-l1'), q2('m02-cp-q02', 'Checkpoint two?', 'm02-l3')],
    practical: { title: 'Predict ten allow or deny outcomes', brief: 'Fixture brief.', checklist: ['All ten match'], model: 'Fixture model.' } },
  quiz: [q2('m02-q01', 'IAM quiz one?', 'm02-l1'), q2('m02-q02', 'IAM quiz two?', 'm02-l2'), q2('m02-q03', 'IAM quiz three?', 'm02-l4')],
  summary: 'Fixture summary.', cheatsheet: { ref: 'iam' }, references: []
});
COURSE.addCheatsheet({ id: 'iam', title: 'IAM evaluation and condition keys', module: 'm02', blocks: 'Fixture IAM cheat sheet.' });
COURSE.addGlossary([
  { term: 'Region', def: 'A separate geographic area with several Availability Zones.', module: 'm01', aka: ['AWS Region'] },
  { term: 'Availability Zone', def: 'One or more data centres with independent power and networking.', module: 'm01', aka: ['AZ'] },
  { term: 'IAM role', def: 'An identity with permissions that is assumed for temporary credentials.', module: 'm02' }
]);
COURSE.addCommands([
  { group: 'STS', cmd: 'aws sts get-caller-identity', what: 'Shows which identity the CLI is using.', module: 'm01' },
  { group: 'IAM', cmd: 'aws iam list-roles', what: 'Lists the roles in the account.', module: 'm02' }
]);
COURSE.addInterview([
  { id: 'iv-iam-01', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common', must: 3, q: 'What is the difference between a trust policy and a permission policy?', answer: 'Fixture answer.', followups: [], why: 'Fixture why.' },
  { id: 'iv-network-01', cat: 'network', module: 'm01', type: 'concept', difficulty: 2, freq: 'common', q: 'What makes a subnet public?', answer: 'Fixture answer.', followups: [], why: 'Fixture why.' }
]);
COURSE.addSaa([
  { id: 'saa1-001', set: 'exam1', domain: 1, task: '1.1', type: 'single', stem: 'A company needs least-privilege access for a fixture workload.', keywords: ['least-privilege'],
    options: [{ text: 'Use a role', correct: true, why: 'Fixture.' }, { text: 'Use root', correct: false, why: 'Fixture.' }, { text: 'Share keys', correct: false, why: 'Fixture.' }, { text: 'Disable MFA', correct: false, why: 'Fixture.' }], explain: 'Fixture rule.', lessons: ['m02-l1'] },
  { id: 'saad-1-01', set: 'drill', domain: 1, task: '1.1', type: 'single', stem: 'A fixture drill about policies.', keywords: ['policies'],
    options: [{ text: 'Right', correct: true, why: 'Fixture.' }, { text: 'Wrong', correct: false, why: 'Fixture.' }, { text: 'Wrong', correct: false, why: 'Fixture.' }, { text: 'Wrong', correct: false, why: 'Fixture.' }], explain: 'Fixture rule.', lessons: ['m02-l2'] }
]);
COURSE.addProject({ id: 'p1', title: 'KiranaLoop storefront platform', modules: ['m01', 'm02'], problem: 'Fixture problem statement.', features: [], stack: [],
  milestones: [{ module: 'm01', title: 'M1 account', items: ['Budget alarms'] }], acceptance: [], stretch: [], publish: [], bullets: [], rubric: [], readme: 'Fixture README.' });
